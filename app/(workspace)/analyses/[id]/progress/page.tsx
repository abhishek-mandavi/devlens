import { notFound } from "next/navigation";
import { AnalysisProgress } from "@/components/analysis-progress";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ProgressAnalysis = {
  id: string;
  status: "queued" | "running" | "completed" | "failed";
  stage: string;
  stage_message: string;
  failed_stage: string | null;
  error_message: string | null;
  commit_sha: string | null;
  project: { name: string; repository_url: string } | null;
};

export default async function AnalysisProgressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("analyses")
    .select("id,status,stage,stage_message,failed_stage,error_message,commit_sha,project:projects(name,repository_url)")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Could not load analysis progress: ${error.message}`);
  if (!data) notFound();

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-5 border-b border-line pb-3">
        <p className="font-mono text-[0.68rem] uppercase tracking-wide text-fg-muted">Analysis / Progress</p>
        <h1 className="mt-2 truncate font-mono text-sm font-semibold">
          {(data as unknown as ProgressAnalysis).project?.repository_url ?? "Repository"}
        </h1>
      </div>
      <AnalysisProgress analysis={(data as unknown as ProgressAnalysis)} />
    </section>
  );
}
