"use client";

import { GraphCanvas } from "@/components/graph-canvas";
import { GraphSelectionProvider } from "@/components/graph-selection";
import { Shell } from "@/components/shell";
import { useGraphSelection } from "@/components/graph-selection";
import { categoriesForFramework } from "@/lib/framework-taxonomy.mts";
import type { DependencyEdge, ParsedFile, ParsedRoute } from "@/lib/parser/types.mts";

export function RepositoryMapWorkspace({
  files,
  edges,
  routes,
  framework,
  importsSeen,
  importsResolved,
  importsUnresolved,
}: {
  files: ParsedFile[];
  edges: DependencyEdge[];
  routes: ParsedRoute[];
  framework: string;
  importsSeen: number;
  importsResolved: number;
  importsUnresolved: number;
}) {
  const coverage = importsSeen === 0 ? 100 : Math.round((importsResolved / importsSeen) * 100);
  const partial = importsUnresolved > 0;
  const typeScriptCount = files.filter((file) => file.language === "typescript").length;
  const javaScriptCount = files.length - typeScriptCount;
  const roleCounts = new Map<string, number>();
  for (const file of files) {
    if (file.frameworkRole) roleCounts.set(file.frameworkRole, (roleCounts.get(file.frameworkRole) ?? 0) + 1);
  }
  const categories = categoriesForFramework(framework, { typescript: typeScriptCount, javascript: javaScriptCount }, roleCounts);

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
                {categories.map((category, index) => (
                  <CategoryRow key={category.role} role={category.role} color={`var(--kind-${(index % 4) + 1})`} label={category.label} count={category.count} />
                ))}
                <div className="mt-3 border-t border-line px-1 pt-2 text-[0.62rem] text-fg-muted">
                  <p className="flex justify-between"><span>Files</span><span className="font-mono">{files.length}</span></p>
                  <p className="mt-1 flex justify-between"><span>Dependencies</span><span className="font-mono">{edges.length}</span></p>
                </div>
              </div>
            </>
          )}
          map={<GraphCanvas files={files} edges={edges} />}
          detail={(
            <RouteTable routes={routes} importsSeen={importsSeen} importsResolved={importsResolved} importsUnresolved={importsUnresolved} />
          )}
        />
      </div>
    </GraphSelectionProvider>
  );
}

function CategoryRow({ role, color, label, count }: { role: string; color: string; label: string; count: number }) {
  const { categoryFilter, setCategoryFilter } = useGraphSelection();
  const selected = categoryFilter === role;
  return (
    <button type="button" aria-pressed={selected} onClick={() => setCategoryFilter(selected ? null : role)} className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-xs ${selected ? "text-fg" : "text-fg-muted hover:text-fg"}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: color }} />
      <span>{label}</span>
      <span className="ml-auto font-mono text-[0.65rem]">{count}</span>
    </button>
  );
}

function RouteTable({ routes, importsSeen, importsResolved, importsUnresolved }: {
  routes: ParsedRoute[];
  importsSeen: number;
  importsResolved: number;
  importsUnresolved: number;
}) {
  const { setSelectedId } = useGraphSelection();
  return (
    <div className="p-3">
      <h2 className="text-xs font-medium text-fg-muted">Routes <span className="font-mono">{routes.length}</span></h2>
      {routes.length === 0 ? (
        <p className="mt-3 text-xs text-fg-muted">No exact routes extracted.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[0.65rem]">
            <thead><tr className="border-b border-line text-fg-muted"><th className="py-1 pr-2 font-medium">Method</th><th className="py-1 pr-2 font-medium">Path</th></tr></thead>
            <tbody>
              {routes.map((route) => (
                <tr key={`${route.file}\0${route.method}\0${route.path}`} className="border-b border-line/60">
                  <td className="py-1.5 pr-2 align-top font-mono text-fg-muted">{route.method}</td>
                  <td className="py-1.5 align-top">
                    <button type="button" title={route.file} onClick={() => setSelectedId(`file:${route.file}`)} className="text-left font-mono text-fg hover:text-accent">{route.path}</button>
                    <div className="mt-0.5 truncate font-mono text-[0.58rem] text-fg-muted">{route.file}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 border-t border-line pt-3 text-[0.65rem] text-fg-muted">
        <p className="flex justify-between"><span>Resolved imports</span><span className="font-mono">{importsResolved}/{importsSeen}</span></p>
        <p className="mt-1 flex justify-between"><span>Unresolved</span><span className="font-mono">{importsUnresolved}</span></p>
      </div>
    </div>
  );
}
