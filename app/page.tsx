
import { auth } from "@clerk/nextjs/server";

export default async function WorkspacePage() {
  const { orgId, orgSlug, orgRole } = await auth();

  return (
    <section className="min-h-[calc(100vh-4rem)] p-5 md:p-8">
      {orgId ? (
        <>
          <div className="mb-8 flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-fg-muted">WORKSPACE / OVERVIEW</p>
              <h1 className="mt-2 text-xl font-semibold tracking-tight">{orgSlug ?? "Your workspace"}</h1>
            </div>
            <span className="rounded border border-line bg-surface px-2 py-1 font-mono text-[0.7rem] text-fg-muted">
              {orgRole ?? "member"}
            </span>
          </div>

          <div className="grid min-h-[22rem] place-items-center rounded border border-dashed border-line bg-surface">
            <div className="max-w-sm px-6 text-center">
              <p className="font-mono text-xs text-fg-muted">CODEBASE MAP</p>
              <h2 className="mt-3 text-base font-medium">Your workspace is ready</h2>
              <p className="mt-2 text-sm leading-6 text-fg-muted">
                Repository maps and team work will appear here.
              </p>
            </div>
          </div>
        </>
      ) : (
        <div className="grid min-h-[22rem] place-items-center rounded border border-line bg-surface">
          <p className="text-sm text-fg-muted">Preparing your organization workspace…</p>
        </div>
      )}
    </section>
  );
}
