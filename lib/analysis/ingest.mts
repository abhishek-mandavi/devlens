import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchPublicGitHubRepository, parseGitHubRepositoryUrl, type GitHubRepository } from "@/lib/repositories/github.mts";
import { parseRepository } from "@/lib/parser/parse.mts";
import type { DependencyEdge, ImportCoverage, ParseResult, SkippedFile } from "@/lib/parser/types.mts";

const insertBatchSize = 400;

type AnalysisStage = "fetching" | "selecting" | "parsing" | "storing";

export class AnalysisRunError extends Error {
  readonly analysisId: string;
  readonly stage: AnalysisStage;

  constructor(analysisId: string, stage: AnalysisStage, cause: unknown) {
    const details = cause instanceof Error ? cause.message : "Unexpected failure.";
    super(`Analysis failed during ${stage}: ${details}`, { cause });
    this.name = "AnalysisRunError";
    this.analysisId = analysisId;
    this.stage = stage;
  }
}

function throwIfError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

async function updateStage(
  supabase: SupabaseClient,
  analysisId: string,
  stage: AnalysisStage | "completed",
  message: string,
) {
  const status = stage === "completed" ? "completed" : "running";
  const { error } = await supabase
    .from("analyses")
    .update({ stage, stage_message: message, status })
    .eq("id", analysisId);
  throwIfError(error);
}

async function insertBatches<Row>(rows: readonly Row[], insertBatch: (batch: Row[]) => Promise<void>) {
  for (let start = 0; start < rows.length; start += insertBatchSize) {
    await insertBatch(rows.slice(start, start + insertBatchSize));
  }
}

function fileRows(parsed: ParseResult, organizationId: string, analysisId: string) {
  return parsed.files.map((file) => ({
    organization_id: organizationId,
    analysis_id: analysisId,
    path: file.path,
    folder: file.folder,
    line_count: file.lines,
    content_hash: file.hash,
    language: file.language,
    module_kind: file.moduleKind,
    framework_role: file.frameworkRole,
    commonjs_exports: file.commonJsExports,
    fan_in: file.fanIn,
    fan_out: file.fanOut,
  }));
}

function edgeRows(edges: readonly DependencyEdge[], organizationId: string, analysisId: string, fileIds: ReadonlyMap<string, string>) {
  return edges.map((edge) => {
    const sourceFileId = fileIds.get(edge.source);
    const targetFileId = fileIds.get(edge.target);
    if (!sourceFileId || !targetFileId) throw new Error(`Parser edge points to an unstored file: ${edge.source} -> ${edge.target}`);
    return {
      organization_id: organizationId,
      analysis_id: analysisId,
      source_file_id: sourceFileId,
      target_file_id: targetFileId,
      kind: edge.kind,
    };
  });
}

function coverageRows(imports: readonly ImportCoverage[], organizationId: string, analysisId: string, fileIds: ReadonlyMap<string, string>) {
  return imports.map((item) => {
    const sourceFileId = fileIds.get(item.source);
    if (!sourceFileId) throw new Error(`Parser coverage points to an unstored source file: ${item.source}`);
    const targetFileId = item.target ? fileIds.get(item.target) : null;
    if (item.status === "resolved" && !targetFileId) {
      throw new Error(`Parser coverage resolved to an unstored target file: ${item.target ?? "unknown"}`);
    }
    return {
      organization_id: organizationId,
      analysis_id: analysisId,
      source_file_id: sourceFileId,
      target_file_id: targetFileId,
      specifier: item.specifier,
      kind: item.kind,
      status: item.status,
      reason: item.reason ?? null,
    };
  });
}

function skippedRows(files: readonly SkippedFile[], organizationId: string, analysisId: string) {
  return files.map((file) => ({
    organization_id: organizationId,
    analysis_id: analysisId,
    path: file.path,
    reason: file.reason,
    details: file.details ?? null,
  }));
}

function routeRows(routes: ParseResult["routes"], organizationId: string, analysisId: string, fileIds: ReadonlyMap<string, string>) {
  return routes.map((route) => {
    const fileId = fileIds.get(route.file);
    if (!fileId) throw new Error(`Parser route points to an unstored file: ${route.file}`);
    return { organization_id: organizationId, analysis_id: analysisId, file_id: fileId, method: route.method, path: route.path };
  });
}

async function storeParseResult(
  supabase: SupabaseClient,
  parsed: ParseResult,
  organizationId: string,
  analysisId: string,
) {
  const fileIds = new Map<string, string>();
  const rows = fileRows(parsed, organizationId, analysisId);
  await insertBatches(rows, async (batch) => {
    const { data, error } = await supabase.from("files").insert(batch).select("id,path");
    throwIfError(error);
    for (const row of data ?? []) fileIds.set(row.path, row.id);
  });
  if (fileIds.size !== parsed.files.length) throw new Error("Not all parsed files were stored.");

  const edges = edgeRows(parsed.edges, organizationId, analysisId, fileIds);
  await insertBatches(edges, async (batch) => {
    const { error } = await supabase.from("edges").insert(batch);
    throwIfError(error);
  });

  const coverage = coverageRows(parsed.coverage.imports, organizationId, analysisId, fileIds);
  await insertBatches(coverage, async (batch) => {
    const { error } = await supabase.from("import_coverage").insert(batch);
    throwIfError(error);
  });

  const skipped = skippedRows(parsed.skippedFiles, organizationId, analysisId);
  await insertBatches(skipped, async (batch) => {
    const { error } = await supabase.from("analysis_skipped_files").insert(batch);
    throwIfError(error);
  });

  const routes = routeRows(parsed.routes, organizationId, analysisId, fileIds);
  await insertBatches(routes, async (batch) => {
    const { error } = await supabase.from("routes").insert(batch);
    throwIfError(error);
  });

  const { error } = await supabase
    .from("analyses")
    .update({
      parser_version: parsed.version,
      parser_adapter: parsed.adapter,
      files_found: parsed.filesFound,
      files_parsed: parsed.filesParsed,
      files_skipped: parsed.filesSkipped,
      imports_seen: parsed.coverage.importsSeen,
      imports_resolved: parsed.coverage.resolved,
      imports_external: parsed.coverage.external,
      imports_excluded: parsed.coverage.excluded,
      imports_unresolved: parsed.coverage.unresolved,
    })
    .eq("id", analysisId);
  throwIfError(error);
}

async function failAnalysis(supabase: SupabaseClient, analysisId: string, stage: AnalysisStage, error: unknown) {
  const message = error instanceof Error ? error.message : "Unexpected failure.";
  await supabase.from("files").delete().eq("analysis_id", analysisId);
  await supabase.from("import_coverage").delete().eq("analysis_id", analysisId);
  await supabase.from("analysis_skipped_files").delete().eq("analysis_id", analysisId);
  await supabase.from("routes").delete().eq("analysis_id", analysisId);
  const { error: updateError } = await supabase
    .from("analyses")
    .update({
      status: "failed",
      stage: "failed",
      stage_message: `Failed during ${stage}: ${message}`,
      failed_stage: stage,
      error_message: message.slice(0, 2000),
      completed_at: new Date().toISOString(),
    })
    .eq("id", analysisId);
  throwIfError(updateError);
}

async function runPipeline(
  supabase: SupabaseClient,
  repository: GitHubRepository,
  organizationId: string,
  analysisId: string,
) {
  let stage: AnalysisStage = "fetching";
  let fetched: Awaited<ReturnType<typeof fetchPublicGitHubRepository>> | undefined;
  try {
    const { error: startedError } = await supabase
      .from("analyses")
      .update({ status: "running", started_at: new Date().toISOString(), stage: "fetching", stage_message: "Fetching public repository from GitHub" })
      .eq("id", analysisId);
    throwIfError(startedError);

    fetched = await fetchPublicGitHubRepository(repository, async () => {
      stage = "selecting";
      await updateStage(supabase, analysisId, stage, "Selecting repository files from the downloaded archive");
    });
    const { error: commitError } = await supabase
      .from("analyses")
      .update({ commit_sha: fetched.commitSha })
      .eq("id", analysisId);
    throwIfError(commitError);

    stage = "parsing";
    await updateStage(supabase, analysisId, stage, "Parsing files and resolving imports");
    const parsed = await parseRepository(fetched.root);

    stage = "storing";
    await updateStage(supabase, analysisId, stage, "Storing parsed files, imports, and coverage");
    await storeParseResult(supabase, parsed, organizationId, analysisId);

    await updateStage(supabase, analysisId, "completed", "Analysis complete");
    const { error: completedError } = await supabase
      .from("analyses")
      .update({ completed_at: new Date().toISOString(), failed_stage: null, error_message: null })
      .eq("id", analysisId);
    throwIfError(completedError);
    return fetched.commitSha;
  } catch (error) {
    try {
      await failAnalysis(supabase, analysisId, stage, error);
    } catch (failureError) {
      throw new AnalysisRunError(analysisId, stage, failureError);
    }
    throw new AnalysisRunError(analysisId, stage, error);
  } finally {
    await fetched?.cleanup();
  }
}

export async function startRepositoryAnalysis(
  supabase: SupabaseClient,
  organizationId: string,
  organizationName: string | null,
  repositoryUrl: string,
) {
  const repository = parseGitHubRepositoryUrl(repositoryUrl);
  const { error: organizationError } = await supabase
    .from("organizations")
    .upsert({ id: organizationId, name: organizationName }, { onConflict: "id" });
  throwIfError(organizationError);

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .upsert(
      { organization_id: organizationId, repository_url: repository.url, name: repository.name },
      { onConflict: "organization_id,repository_url" },
    )
    .select("id")
    .single();
  throwIfError(projectError);
  if (!project) throw new Error("The repository record was not returned by Supabase.");

  const findExisting = () => supabase
    .from("analyses")
    .select("id,status,commit_sha,stage,stage_message")
    .eq("project_id", project.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const existing = await findExisting();
  throwIfError(existing.error);
  if (existing.data) return { analysis: existing.data, existing: true };

  const { data: analysis, error: insertError } = await supabase
    .from("analyses")
    .insert({ organization_id: organizationId, project_id: project.id, status: "queued", stage: "queued", stage_message: "Waiting to start" })
    .select("id,status,commit_sha,stage,stage_message")
    .single();
  if (insertError) {
    const raced = await findExisting();
    throwIfError(raced.error);
    if (raced.data) return { analysis: raced.data, existing: true };
    throw new Error(insertError.message);
  }

  return {
    analysis,
    existing: false,
  };
}

/** Runs a newly queued analysis after its start response has reached the browser. */
export async function runRepositoryAnalysis(
  supabase: SupabaseClient,
  organizationId: string,
  analysisId: string,
  repositoryUrl: string,
) {
  const repository = parseGitHubRepositoryUrl(repositoryUrl);
  return runPipeline(supabase, repository, organizationId, analysisId);
}
