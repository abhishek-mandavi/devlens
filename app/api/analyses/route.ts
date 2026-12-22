import { auth } from "@clerk/nextjs/server";
import { after } from "next/server";
import { runRepositoryAnalysis, startRepositoryAnalysis } from "@/lib/analysis/ingest.mts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 300;

type AnalysisRequest = { repositoryUrl: string };

function isAnalysisRequest(value: unknown): value is AnalysisRequest {
  return typeof value === "object" && value !== null &&
    "repositoryUrl" in value && typeof value.repositoryUrl === "string";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isAnalysisRequest(body)) {
    return Response.json({ error: "repositoryUrl is required." }, { status: 400 });
  }

  const clerkAuth = await auth();
  if (!clerkAuth.userId || !clerkAuth.orgId) {
    return Response.json({ error: "Sign in and choose an organization before analysing a repository." }, { status: 401 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const result = await startRepositoryAnalysis(
      supabase,
      clerkAuth.orgId,
      clerkAuth.orgSlug ?? null,
      body.repositoryUrl,
    );
    if (!result.existing) {
      const analysisId = result.analysis.id;
      const organizationId = clerkAuth.orgId;
      after(async () => {
        try {
          await runRepositoryAnalysis(supabase, organizationId, analysisId, body.repositoryUrl);
        } catch (error) {
          console.error("Queued repository analysis stopped unexpectedly", { analysisId, error });
        }
      });
    }
    return Response.json({
      analysisId: result.analysis.id,
      status: result.analysis.status,
      stage: result.analysis.stage,
      message: result.analysis.stage_message,
      commitSha: result.analysis.commit_sha,
      existing: result.existing,
    }, { status: result.existing ? 200 : 202 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Repository analysis could not be started.";
    return Response.json({ error: message }, { status: 400 });
  }
}
