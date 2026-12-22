import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AnalyzeRepositoryForm } from "@/components/analyze-repository-form";

type AnalysisRow = {
  id: string;
  status: "queued" | "running" | "completed" | "failed";
  commit_sha: string | null;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  project: { name: string; repository_url: string } | null;
};

const stateLabel: Record<AnalysisRow["status"], string> = {
  queued: "Queued",
  running: "Parsing",
  completed: "Complete",
  failed: "Failed",
};

const stateColor: Record<AnalysisRow["status"], string> = {
  queued: "bg-fg-muted",
  running: "bg-accent",
  completed: "bg-incoming",
  failed: "bg-[var(--kind-3)]",
};

function relativeTime(value: string | null) {
  if (!value) return "—";

  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (elapsedSeconds < 60) return "just now";
  if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)}m ago`;
  if (elapsedSeconds < 86_400) return `${Math.floor(elapsedSeconds / 3600)}h ago`;
  return `${Math.floor(elapsedSeconds / 86_400)}d ago`;
}

function isStale(analysis: AnalysisRow) {
  return analysis.status !== "completed" && analysis.status !== "failed" &&
    Date.now() - new Date(analysis.created_at).getTime() > 5 * 60 * 1000;
}

function repositoryLabel(project: AnalysisRow["project"]) {
  if (!project) return "Unknown repository";

  try {
    const segments = new URL(project.repository_url).pathname.split("/").filter(Boolean);
    if (segments.length >= 2) {
      return `${segments.at(-2)}/${segments.at(-1)?.replace(/\.git$/, "")}`;
    }
  } catch {
    // Keep the project name when its repository URL is unavailable or invalid.
  }

  return project.name;
}

export default async function WorkspacePage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("analyses")
    .select(
      "id, status, commit_sha, error_message, created_at, started_at, completed_at, project:projects(name, repository_url)",
    )
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <section className="mx-auto w-full max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="border-l-2 border-[var(--kind-3)] py-2 pl-3">
          <h1 className="text-sm font-medium">Analyses are unavailable</h1>
          <p className="mt-1 text-xs text-fg-muted">
            The analysis list could not be loaded. Try refreshing the page.
          </p>
        </div>
      </section>
    );
  }

  const analyses = (data ?? []) as unknown as AnalysisRow[];

  return (
    <section className="mx-auto min-h-full w-full max-w-[1500px] px-4 pb-12 pt-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-line pb-3">
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="text-base font-semibold tracking-tight sm:text-lg">Analyses</h1>
          <span className="shrink-0 text-xs text-fg-muted">
            {analyses.length} {analyses.length === 1 ? "analysis" : "analyses"}
          </span>
        </div>
      </div>

      <div className="mb-5 max-w-3xl">
        <AnalyzeRepositoryForm />
      </div>

      {analyses.length === 0 ? (
        <div className="border border-line bg-surface px-5 py-12 sm:px-8">
          <div className="max-w-sm">
            <span
              aria-hidden="true"
              className="mb-4 block h-px w-8 bg-accent"
            />
            <h2 className="text-sm font-medium">No analyses yet</h2>
            <p className="mt-1.5 text-xs leading-5 text-fg-muted">
              Repository analyses for this team will appear here with their status and commit details.
            </p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-sm border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] table-fixed border-collapse text-left text-xs">
              <colgroup>
                <col className="w-[33%]" />
                <col className="w-[31%]" />
                <col className="w-[12%]" />
                <col className="w-[12%]" />
                <col className="w-[12%]" />
              </colgroup>
              <thead>
                <tr className="bg-raised/70 text-fg-muted">
                  <th className="border-b border-line px-3 py-2.5 font-medium">Repository</th>
                  <th className="border-b border-line px-3 py-2.5 font-medium">State</th>
                  <th className="border-b border-line px-3 py-2.5 font-medium">Commit</th>
                  <th className="border-b border-line px-3 py-2.5 font-medium">Started</th>
                  <th className="border-b border-line px-3 py-2.5 font-medium">Finished</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {analyses.map((analysis) => {
                  const startedAt = analysis.started_at ?? analysis.created_at;
                  return (
                    <tr key={analysis.id} className="group align-top hover:bg-raised/50">
                      <td className="px-3 py-3">
                        <a
                          className="block truncate font-mono text-[0.72rem] text-fg decoration-line underline-offset-4 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                          href={analysis.project?.repository_url ?? undefined}
                          target="_blank"
                          rel="noreferrer"
                          title={analysis.project?.repository_url ?? "Repository unavailable"}
                        >
                          {repositoryLabel(analysis.project)}
                        </a>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className={`mt-[0.3rem] size-1.5 shrink-0 rounded-full ${stateColor[analysis.status]}`}
                          />
                          <div className="min-w-0">
                            <a href={`/analyses/${analysis.id}/progress`} className="text-fg hover:text-accent hover:underline">
                              {isStale(analysis)
                                ? "Stale"
                                : stateLabel[analysis.status]}
                            </a>
                            {analysis.error_message && (
                              <p className="mt-1 max-w-[32rem] text-[0.68rem] leading-4 text-fg-muted">
                                {analysis.error_message}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[0.7rem] text-fg-muted">
                        {analysis.commit_sha ? analysis.commit_sha.slice(0, 7) : "—"}
                      </td>
                      <td className="px-3 py-3 text-fg-muted">
                        <time dateTime={startedAt} title={new Date(startedAt).toLocaleString()}>
                          {relativeTime(startedAt)}
                        </time>
                      </td>
                      <td className="px-3 py-3 text-fg-muted">
                        {analysis.completed_at ? (
                          <time
                            dateTime={analysis.completed_at}
                            title={new Date(analysis.completed_at).toLocaleString()}
                          >
                            {relativeTime(analysis.completed_at)}
                          </time>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
