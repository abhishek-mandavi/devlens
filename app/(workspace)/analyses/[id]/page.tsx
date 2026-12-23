import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { RepositoryMapWorkspace } from "@/components/repository-map-workspace";
import type { DependencyEdge, ParsedFile, ParsedRoute } from "@/lib/parser/types.mts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type FileRow = {
  id: string;
  path: string;
  folder: string;
  language: "typescript" | "javascript";
  line_count: number;
  content_hash: string | null;
  module_kind: "module" | "script";
  framework_role: string | null;
  commonjs_exports: string[];
  fan_in: number;
  fan_out: number;
};

type EdgeRow = {
  source_file_id: string;
  target_file_id: string;
  kind: string;
};

type RouteRow = { file_id: string; method: string; path: string };

export default async function AnalysisMapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: analysis, error } = await supabase
    .from("analyses")
    .select("id,status,commit_sha,parser_adapter,files_parsed,imports_seen,imports_resolved,imports_unresolved,project:projects(name,repository_url)")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Could not load repository analysis: ${error.message}`);
  if (!analysis) notFound();
  if (analysis.status !== "completed") redirect(`/analyses/${id}/progress`);

  const [fileResult, edgeResult, routeResult] = await Promise.all([
    supabase
      .from("files")
      .select("id,path,folder,language,line_count,content_hash,module_kind,framework_role,commonjs_exports,fan_in,fan_out")
      .eq("analysis_id", id)
      .order("path")
      .limit(10000),
    supabase
      .from("edges")
      .select("source_file_id,target_file_id,kind")
      .eq("analysis_id", id)
      .limit(10000),
    supabase
      .from("routes")
      .select("file_id,method,path")
      .eq("analysis_id", id)
      .order("path")
      .limit(10000),
  ]);
  if (fileResult.error) throw new Error(`Could not load parsed files: ${fileResult.error.message}`);
  if (edgeResult.error) throw new Error(`Could not load dependency edges: ${edgeResult.error.message}`);
  if (routeResult.error) throw new Error(`Could not load extracted routes: ${routeResult.error.message}`);

  const fileRows = (fileResult.data ?? []) as FileRow[];
  const files: ParsedFile[] = fileRows.map((file) => ({
    path: file.path,
    folder: file.folder,
    language: file.language,
    lines: file.line_count,
    hash: file.content_hash ?? "",
    moduleKind: file.module_kind,
    frameworkRole: file.framework_role,
    commonJsExports: file.commonjs_exports,
    fanIn: file.fan_in,
    fanOut: file.fan_out,
  }));
  const pathById = new Map(fileRows.map((file) => [file.id, file.path]));
  const routes: ParsedRoute[] = ((routeResult.data ?? []) as RouteRow[]).flatMap((route) => {
    const file = pathById.get(route.file_id);
    return file ? [{ file, method: route.method, path: route.path }] : [];
  });
  const validKinds = new Set<DependencyEdge["kind"]>(["import", "re-export", "dynamic-import", "require"]);
  const edges: DependencyEdge[] = ((edgeResult.data ?? []) as EdgeRow[]).flatMap((edge) => {
    const source = pathById.get(edge.source_file_id);
    const target = pathById.get(edge.target_file_id);
    if (!source || !target || !validKinds.has(edge.kind as DependencyEdge["kind"])) return [];
    return [{ source, target, kind: edge.kind as DependencyEdge["kind"] }];
  });

  const projectValue: unknown = analysis.project;
  const projectRow = Array.isArray(projectValue) ? projectValue[0] : projectValue;
  const project = typeof projectRow === "object" && projectRow !== null &&
    "name" in projectRow && typeof projectRow.name === "string" &&
    "repository_url" in projectRow && typeof projectRow.repository_url === "string"
    ? { name: projectRow.name, repository_url: projectRow.repository_url }
    : null;
  const repositoryName = project?.repository_url
    ? new URL(project.repository_url).pathname.split("/").filter(Boolean).slice(-2).join("/").replace(/\.git$/, "")
    : project?.name ?? "Repository";

  return (
    <div className="flex min-h-0 flex-col">
      <header className="flex h-9 shrink-0 items-center gap-3 border-b border-line px-3 text-xs">
        <Link href="/" className="text-fg-muted hover:text-fg">Analyses</Link>
        <span className="text-line">/</span>
        <h1 className="truncate font-mono text-fg">{repositoryName}</h1>
        {analysis.commit_sha && <span className="font-mono text-fg-muted">{analysis.commit_sha.slice(0, 7)}</span>}
        <span className="ml-auto font-mono text-fg-muted">{analysis.files_parsed} files</span>
      </header>
      <RepositoryMapWorkspace
        files={files}
        edges={edges}
        routes={routes}
        framework={analysis.parser_adapter ?? "fallback"}
        importsSeen={analysis.imports_seen}
        importsResolved={analysis.imports_resolved}
        importsUnresolved={analysis.imports_unresolved}
      />
    </div>
  );
}
