"use client";

import { useMemo } from "react";
import { useGraphSelection } from "@/components/graph-selection";
import { findInsights } from "@/lib/graph/insights.mts";
import { parseResult } from "@/data/phase-04-preview.mts";

export function InsightsPanel() {
  const insights = useMemo(() => findInsights(parseResult.files, parseResult.edges), []);
  const { setSelectedId, setHoveredId } = useGraphSelection();

  return (
    <details className="border-t border-line">
      <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-medium text-fg-muted hover:text-fg">
        <span className="mr-2 font-mono">+</span>Insights
      </summary>
      <div className="space-y-3 px-2 pb-3">
        {insights.map((insight) => (
          <section key={insight.kind} className="border-t border-line/70 pt-2">
            <h3 className="px-1 text-[0.62rem] font-medium text-fg">
              {insight.kind === "unreferenced" && "Nothing imports these"}
              {insight.kind === "high-fan-in" && "Frequently imported"}
              {insight.kind === "cycles" && "Import cycles"}
              {insight.kind === "long-files" && "Long files"}
              <span className="ml-1 font-mono text-fg-muted">{insight.paths.length}</span>
            </h3>
            <p className="px-1 pt-1 text-[0.58rem] leading-4 text-fg-muted">{insight.sentence}</p>
            <div className="mt-1 max-h-36 overflow-y-auto">
              {insight.paths.map((path) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => setSelectedId(`file:${path}`)}
                  onMouseEnter={() => setHoveredId(`file:${path}`)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="block w-full truncate px-1 py-1 text-left font-mono text-[0.58rem] text-fg-muted hover:bg-raised hover:text-fg"
                  title={path}
                >
                  {path}
                </button>
              ))}
              {insight.paths.length === 0 && <p className="px-1 py-1 text-[0.58rem] text-fg-muted">None found.</p>}
            </div>
          </section>
        ))}
      </div>
    </details>
  );
}
