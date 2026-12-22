"use client";

import { parseResult } from "@/data/phase-04-preview.mts";
import { DetailsPane } from "@/components/details-pane";
import { GraphSelectionProvider } from "@/components/graph-selection";
import { GraphCanvas } from "@/components/graph-canvas";
import { Shell } from "@/components/shell";

export function PreviewWorkspace() {
  const typeScriptFiles = parseResult.files.filter((file) => file.language === "typescript").length;
  const javaScriptFiles = parseResult.files.length - typeScriptFiles;

  return (
    <GraphSelectionProvider>
      <Shell
        rail={
          <div>
            <div className="border-b border-line px-3 py-2.5">
              <h2 className="text-xs font-medium text-fg-muted">File categories</h2>
            </div>
            <div className="px-2 py-2">
              <div className="flex items-center gap-2 px-2 py-1.5 text-xs">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--kind-1)]" />
                <span>TypeScript</span>
                <span className="ml-auto font-mono text-[0.65rem] text-fg-muted">{typeScriptFiles}</span>
              </div>
              <div className="flex items-center gap-2 px-2 py-1.5 text-xs">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--kind-4)]" />
                <span>JavaScript</span>
                <span className="ml-auto font-mono text-[0.65rem] text-fg-muted">{javaScriptFiles}</span>
              </div>
            </div>
          </div>
        }
        map={<GraphCanvas />}
        detail={<DetailsPane />}
      />
    </GraphSelectionProvider>
  );
}
