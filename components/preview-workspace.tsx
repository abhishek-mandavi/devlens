"use client";

import { parseResult } from "@/data/phase-04-preview.mts";
import { DetailsPane } from "@/components/details-pane";
import { GraphSelectionProvider } from "@/components/graph-selection";
import { useGraphSelection } from "@/components/graph-selection";
import { GraphCanvas } from "@/components/graph-canvas";
import { InsightsPanel } from "@/components/insights-panel";
import { Shell } from "@/components/shell";

function CategoryRail() {
  const { categoryFilter, setCategoryFilter } = useGraphSelection();
  const typeScriptFiles = parseResult.files.filter((file) => file.language === "typescript").length;
  const javaScriptFiles = parseResult.files.length - typeScriptFiles;

  return (
    <>
      <div className="border-b border-line px-3 py-2.5">
        <h2 className="text-xs font-medium text-fg-muted">File categories</h2>
      </div>
      <div className="px-2 py-2">
        {([
          { id: "typescript", label: "TypeScript", count: typeScriptFiles, color: "var(--kind-1)" },
          { id: "javascript", label: "JavaScript", count: javaScriptFiles, color: "var(--kind-4)" },
        ] as const).map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={categoryFilter === category.id}
            onClick={() => setCategoryFilter(categoryFilter === category.id ? null : category.id)}
            className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-xs ${categoryFilter === category.id ? "bg-raised text-fg" : "text-fg-muted hover:bg-raised hover:text-fg"}`}
          >
            <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: category.color }} />
            <span>{category.label}</span>
            <span className="ml-auto font-mono text-[0.65rem]">{category.count}</span>
          </button>
        ))}
      </div>
      <InsightsPanel />
    </>
  );
}

export function PreviewWorkspace() {
  return (
    <GraphSelectionProvider>
      <Shell
        rail={<CategoryRail />}
        map={<GraphCanvas />}
        detail={<DetailsPane />}
      />
    </GraphSelectionProvider>
  );
}
