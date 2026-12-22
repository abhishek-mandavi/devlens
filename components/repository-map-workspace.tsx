"use client";

import { GraphCanvas } from "@/components/graph-canvas";
import { GraphSelectionProvider } from "@/components/graph-selection";
import { Shell } from "@/components/shell";
import type { DependencyEdge, ParsedFile } from "@/lib/parser/types.mts";

export function RepositoryMapWorkspace({
  files,
  edges,
  importsSeen,
  importsResolved,
  importsUnresolved,
}: {
  files: ParsedFile[];
  edges: DependencyEdge[];
  importsSeen: number;
  importsResolved: number;
  importsUnresolved: number;
}) {
  const coverage = importsSeen === 0 ? 100 : Math.round((importsResolved / importsSeen) * 100);
  const partial = importsUnresolved > 0;
  const typeScriptCount = files.filter((file) => file.language === "typescript").length;
  const javaScriptCount = files.length - typeScriptCount;

  return (
    <GraphSelectionProvider>
      <div className="flex h-[calc(100dvh-3rem)] min-h-0 flex-col">
        {partial && (
          <details className="shrink-0 border-b border-[var(--outgoing)]/40 bg-surface px-3 py-2 text-xs">
            <summary className="cursor-pointer list-none text-fg">
              <span className="mr-2 text-[var(--outgoing)]">Partial graph</span>
              <span className="font-mono text-fg-muted">{coverage}% resolved · {importsUnresolved} unresolved imports</span>
            </summary>
            <p className="pt-2 text-fg-muted">
              {importsResolved} of {importsSeen} imports resolved to repository files. External packages and unresolved imports are not drawn as edges.
            </p>
          </details>
        )}
        <Shell
          rail={(
            <>
              <div className="border-b border-line px-3 py-2.5">
                <h2 className="text-xs font-medium text-fg-muted">File categories</h2>
              </div>
              <div className="space-y-1 px-2 py-2">
                <CategoryRow color="var(--kind-1)" label="TypeScript" count={typeScriptCount} />
                <CategoryRow color="var(--kind-4)" label="JavaScript" count={javaScriptCount} />
                <div className="mt-3 border-t border-line px-1 pt-2 text-[0.62rem] text-fg-muted">
                  <p className="flex justify-between"><span>Files</span><span className="font-mono">{files.length}</span></p>
                  <p className="mt-1 flex justify-between"><span>Dependencies</span><span className="font-mono">{edges.length}</span></p>
                </div>
              </div>
            </>
          )}
          map={<GraphCanvas files={files} edges={edges} />}
          detail={(
            <div className="p-3">
              <h2 className="text-xs font-medium text-fg-muted">Repository map</h2>
              <p className="mt-3 text-xs leading-5 text-fg-muted">Select a folder or file to highlight its dependencies and dependents.</p>
              <div className="mt-4 border-t border-line pt-3 text-[0.65rem] text-fg-muted">
                <p className="flex justify-between"><span>Resolved imports</span><span className="font-mono">{importsResolved}/{importsSeen}</span></p>
                <p className="mt-1 flex justify-between"><span>Unresolved</span><span className="font-mono">{importsUnresolved}</span></p>
              </div>
            </div>
          )}
        />
      </div>
    </GraphSelectionProvider>
  );
}

function CategoryRow({ color, label, count }: { color: string; label: string; count: number }) {
  return (
    <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-fg-muted">
      <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: color }} />
      <span>{label}</span>
      <span className="ml-auto font-mono text-[0.65rem]">{count}</span>
    </div>
  );
}
