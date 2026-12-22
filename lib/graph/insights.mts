import type { DependencyEdge, ParsedFile } from "@/lib/parser/types.mts";

export type WalkDirection = "incoming" | "outgoing";
export type InsightKind = "unreferenced" | "high-fan-in" | "cycles" | "long-files";

export interface InsightGroup {
  kind: InsightKind;
  sentence: string;
  paths: string[];
}

export const insightSentences: Record<InsightKind, string> = {
  unreferenced: "No other parsed file imports these files; recognized framework entry points are excluded.",
  "high-fan-in": "These files receive substantially more imports than the repository average.",
  cycles: "These files participate in an import cycle.",
  "long-files": "These files contain more than 500 lines.",
};

export function walkDependencies(
  edges: readonly DependencyEdge[],
  start: string,
  direction: WalkDirection,
  depthLimit = 2,
) {
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    const from = direction === "outgoing" ? edge.source : edge.target;
    const to = direction === "outgoing" ? edge.target : edge.source;
    adjacency.set(from, [...(adjacency.get(from) ?? []), to]);
  }

  const visited = new Set([start]);
  const result: string[] = [];
  let frontier = [start];
  for (let depth = 0; depth < depthLimit && frontier.length > 0; depth += 1) {
    const nextFrontier: string[] = [];
    for (const current of frontier) {
      for (const neighbor of adjacency.get(current) ?? []) {
        if (visited.has(neighbor)) continue;
        visited.add(neighbor);
        result.push(neighbor);
        nextFrontier.push(neighbor);
      }
    }
    frontier = nextFrontier;
  }
  return result;
}

function isFrameworkEntryPoint(file: ParsedFile) {
  const role = file.frameworkRole?.toLowerCase() ?? "";
  if (["route", "page", "layout", "middleware", "config"].some((word) => role.includes(word))) return true;
  const parts = file.path.split("/");
  const basename = parts.at(-1)?.replace(/\.(?:[cm]?[jt]sx?)$/i, "").toLowerCase() ?? "";
  const parentParts = parts.slice(0, -1).map((part) => part.toLowerCase());
  const inPagesDirectory = parentParts.includes("pages");
  const inRoutesDirectory = parentParts.includes("routes");
  const inAppDirectory = parentParts.includes("app");
  const appEntry = /^(?:page|route|layout|template|loading|error|not-found|global-error|default)$/.test(basename);
  return inPagesDirectory || inRoutesDirectory || (inAppDirectory && appEntry) ||
    /^(?:page|route|layout|middleware|config)$/.test(basename) || basename.endsWith(".config");
}

function cycleComponents(files: readonly ParsedFile[], edges: readonly DependencyEdge[]) {
  const adjacency = new Map<string, string[]>();
  const reverse = new Map<string, string[]>();
  for (const file of files) {
    adjacency.set(file.path, []);
    reverse.set(file.path, []);
  }
  for (const edge of edges) {
    adjacency.get(edge.source)?.push(edge.target);
    reverse.get(edge.target)?.push(edge.source);
  }
  for (const neighbors of adjacency.values()) neighbors.sort();
  for (const neighbors of reverse.values()) neighbors.sort();

  const visited = new Set<string>();
  const finishOrder: string[] = [];
  for (const start of adjacency.keys()) {
    if (visited.has(start)) continue;
    visited.add(start);
    const stack = [{ path: start, index: 0 }];
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const neighbors = adjacency.get(frame.path) ?? [];
      if (frame.index < neighbors.length) {
        const next = neighbors[frame.index];
        frame.index += 1;
        if (!visited.has(next)) {
          visited.add(next);
          stack.push({ path: next, index: 0 });
        }
      } else {
        finishOrder.push(frame.path);
        stack.pop();
      }
    }
  }

  const assigned = new Set<string>();
  const cycles: string[][] = [];
  for (const start of finishOrder.reverse()) {
    if (assigned.has(start)) continue;
    const component: string[] = [];
    const stack = [start];
    assigned.add(start);
    while (stack.length > 0) {
      const current = stack.pop();
      if (current === undefined) continue;
      component.push(current);
      for (const next of reverse.get(current) ?? []) {
        if (assigned.has(next)) continue;
        assigned.add(next);
        stack.push(next);
      }
    }
    const selfLoop = component.length === 1 && (adjacency.get(start) ?? []).includes(start);
    if (component.length > 1 || selfLoop) cycles.push(component.sort());
  }
  return cycles.sort((left, right) => left[0].localeCompare(right[0]));
}

export function findInsights(files: readonly ParsedFile[], edges: readonly DependencyEdge[]): InsightGroup[] {
  const incoming = new Map<string, Set<string>>();
  for (const edge of edges) {
    const sources = incoming.get(edge.target) ?? new Set<string>();
    sources.add(edge.source);
    incoming.set(edge.target, sources);
  }

  const importedCounts = files.map((file) => incoming.get(file.path)?.size ?? 0);
  const average = importedCounts.length === 0
    ? 0
    : importedCounts.reduce((sum, count) => sum + count, 0) / importedCounts.length;
  const variance = importedCounts.length === 0
    ? 0
    : importedCounts.reduce((sum, count) => sum + (count - average) ** 2, 0) / importedCounts.length;
  const highThreshold = Math.max(5, Math.ceil(average + Math.sqrt(variance) * 2));

  const cyclePaths = cycleComponents(files, edges).flat();
  return [
    {
      kind: "unreferenced",
      sentence: insightSentences.unreferenced,
      paths: files.filter((file) => !incoming.has(file.path) && !isFrameworkEntryPoint(file)).map((file) => file.path).sort(),
    },
    {
      kind: "high-fan-in",
      sentence: insightSentences["high-fan-in"],
      paths: files.filter((file) => (incoming.get(file.path)?.size ?? 0) >= highThreshold && highThreshold > 0)
        .map((file) => file.path)
        .sort((left, right) => (incoming.get(right)?.size ?? 0) - (incoming.get(left)?.size ?? 0) || left.localeCompare(right)),
    },
    { kind: "cycles", sentence: insightSentences.cycles, paths: cyclePaths },
    {
      kind: "long-files",
      sentence: insightSentences["long-files"],
      paths: files.filter((file) => file.lines > 500).map((file) => file.path).sort(),
    },
  ];
}
