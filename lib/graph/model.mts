import dagre from "@dagrejs/dagre";
import type { DependencyEdge, ParsedFile } from "@/lib/parser/types.mts";

const maximumModules = 24;
const minimumFilesPerModule = 2;
export const visibleRowsPerPanel = 8;
const panelHeaderHeight = 58;
const fileRowHeight = 30;
const panelFooterHeight = 28;

export interface ModuleGroup {
  id: string;
  folder: string;
  label: string;
  files: ParsedFile[];
  fanIn: number;
  fanOut: number;
  width: number;
  height: number;
  language: ParsedFile["language"];
}

interface VisibleNodeBase {
  id: string;
  module: ModuleGroup;
  position: { x: number; y: number };
  width: number;
  height: number;
}

export type VisibleNode =
  | (VisibleNodeBase & { kind: "module" })
  | (VisibleNodeBase & { kind: "panel"; visibleStart: number; visibleCount: number })
  | (VisibleNodeBase & { kind: "file"; file: ParsedFile; parentId: string });

export interface VisibleEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle: "source";
  targetHandle: "target";
  count: number;
}

export interface GraphModel {
  modules: ModuleGroup[];
  nodes: VisibleNode[];
  edges: VisibleEdge[];
  edgeCount: number;
}

function folderDepth(folder: string) {
  return folder === "" ? 0 : folder.split("/").length;
}

function parentFolder(folder: string) {
  if (!folder) return null;
  const separator = folder.lastIndexOf("/");
  return separator < 0 ? "" : folder.slice(0, separator);
}

function folderAncestors(folder: string) {
  const ancestors = new Set<string>([folder]);
  let current = folder;
  while (current) {
    const parent = parentFolder(current);
    if (parent === null) break;
    ancestors.add(parent);
    current = parent;
  }
  return [...ancestors];
}

function groupsAtThreshold(files: readonly ParsedFile[], threshold: number) {
  const directories = new Set<string>([""]);
  const groupedFiles = new Map<string, ParsedFile[]>();
  for (const file of files) {
    for (const folder of folderAncestors(file.folder)) directories.add(folder);
    groupedFiles.set(file.folder, [...(groupedFiles.get(file.folder) ?? []), file]);
  }
  for (const directory of directories) {
    if (!groupedFiles.has(directory)) groupedFiles.set(directory, []);
  }

  const deepest = Math.max(0, ...[...directories].map(folderDepth));
  for (let depth = deepest; depth > 0; depth -= 1) {
    const level = [...directories]
      .filter((folder) => folderDepth(folder) === depth)
      .sort((left, right) => left.localeCompare(right));
    const moving = level.filter((folder) => (groupedFiles.get(folder)?.length ?? 0) < threshold);
    for (const folder of moving) {
      const parent = parentFolder(folder);
      if (parent === null) continue;
      groupedFiles.set(parent, [...(groupedFiles.get(parent) ?? []), ...(groupedFiles.get(folder) ?? [])]);
      groupedFiles.delete(folder);
    }
  }

  return [...groupedFiles.entries()]
    .filter(([, folderFiles]) => folderFiles.length > 0)
    .map(([folder, folderFiles]) => ({
      folder,
      files: folderFiles.sort((left, right) => left.path.localeCompare(right.path)),
    }))
    .sort((left, right) => left.folder.localeCompare(right.folder));
}

export function foldModules(
  files: readonly ParsedFile[],
  edges: readonly DependencyEdge[],
): ModuleGroup[] {
  if (files.length === 0) return [];

  let folders = groupsAtThreshold(files, minimumFilesPerModule);
  for (let threshold = minimumFilesPerModule; threshold <= files.length; threshold += 1) {
    folders = groupsAtThreshold(files, threshold);
    const underLimit = folders.length <= maximumModules;
    const noSingletons = folders.every((folder) => folder.files.length >= minimumFilesPerModule);
    if (underLimit && noSingletons) break;
  }

  const initialModules = folders.map(({ folder, files: folderFiles }): ModuleGroup => {
    const memberPaths = new Set(folderFiles.map((file) => file.path));
    const incoming = edges.filter(
      (edge) => memberPaths.has(edge.target) && !memberPaths.has(edge.source),
    );
    const outgoing = edges.filter(
      (edge) => memberPaths.has(edge.source) && !memberPaths.has(edge.target),
    );
    const typescriptCount = folderFiles.filter((file) => file.language === "typescript").length;
    const language = typescriptCount >= folderFiles.length - typescriptCount ? "typescript" : "javascript";
    const label = folder || ".";

    return {
      id: `module:${label}`,
      folder,
      label,
      files: folderFiles,
      fanIn: incoming.length,
      fanOut: outgoing.length,
      width: Math.max(142, Math.min(258, 42 + label.length * 7.1)),
      height: 48 + Math.min(18, incoming.length) * 3.5,
      language,
    };
  });
  const labels = shortestUniqueLabels(initialModules);
  return initialModules.map((folderGroup) => {
    const label = labels.get(folderGroup.id) ?? folderGroup.label;
    return { ...folderGroup, label, width: Math.max(142, Math.min(258, 42 + label.length * 7.1)) };
  });
}

function shortestUniqueLabels(modules: readonly ModuleGroup[]) {
  const folders = modules.map((folderGroup) => folderGroup.folder);
  return new Map(
    modules.map((folderGroup) => {
      if (!folderGroup.folder) return [folderGroup.id, "."] as const;
      const segments = folderGroup.folder.split("/");
      let label = folderGroup.folder;
      for (let start = segments.length - 1; start >= 0; start -= 1) {
        const suffix = segments.slice(start).join("/");
        const duplicates = folders.some(
          (folder) => folder !== folderGroup.folder && (folder === suffix || folder.endsWith(`/${suffix}`)),
        );
        if (!duplicates) {
          label = suffix;
          break;
        }
      }
      return [folderGroup.id, label] as const;
    }),
  );
}

export function createGraphModel(
  files: readonly ParsedFile[],
  fileEdges: readonly DependencyEdge[],
  expandedFolders: ReadonlySet<string>,
  rowOffsets: ReadonlyMap<string, number> = new Map(),
): GraphModel {
  const modules = foldModules(files, fileEdges);
  const moduleForFile = new Map<string, ModuleGroup>();
  for (const folderGroup of modules) {
    for (const file of folderGroup.files) moduleForFile.set(file.path, folderGroup);
  }

  const visibleRowsByModule = new Map<string, ParsedFile[]>();
  const dimensions = new Map<string, { width: number; height: number }>();
  for (const folderGroup of modules) {
    const expanded = expandedFolders.has(folderGroup.id);
    const visibleStart = Math.min(
      rowOffsets.get(folderGroup.id) ?? 0,
      Math.max(0, folderGroup.files.length - visibleRowsPerPanel),
    );
    const rows = expanded
      ? folderGroup.files.slice(visibleStart, visibleStart + visibleRowsPerPanel)
      : [];
    visibleRowsByModule.set(folderGroup.id, rows);
    dimensions.set(
      folderGroup.id,
      expanded
        ? {
            width: 258,
            height:
              panelHeaderHeight +
              rows.length * fileRowHeight +
              (folderGroup.files.length > visibleRowsPerPanel ? panelFooterHeight : 0),
          }
        : { width: folderGroup.width, height: folderGroup.height },
    );
  }

  const visibleFileIds = new Map<string, string>();
  for (const folderGroup of modules) {
    const visibleRows = new Set((visibleRowsByModule.get(folderGroup.id) ?? []).map((file) => file.path));
    for (const file of folderGroup.files) {
      visibleFileIds.set(
        file.path,
        visibleRows.has(file.path) ? `file:${file.path}` : folderGroup.id,
      );
    }
  }

  const edgeCounts = new Map<string, VisibleEdge>();
  for (const edge of fileEdges) {
    const source = visibleFileIds.get(edge.source);
    const target = visibleFileIds.get(edge.target);
    if (!source || !target || source === target) continue;
    const key = `${source}\0${target}`;
    const existing = edgeCounts.get(key);
    if (existing) existing.count += 1;
    else {
      edgeCounts.set(key, {
        id: `edge:${edgeCounts.size}`,
        source,
        target,
        sourceHandle: "source",
        targetHandle: "target",
        count: 1,
      });
    }
  }
  const visibleEdges = [...edgeCounts.values()];

  const layoutGraph = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  layoutGraph.setGraph({ rankdir: "LR", ranksep: 118, nodesep: 64, marginx: 40, marginy: 38 });
  for (const folderGroup of modules) {
    const size = dimensions.get(folderGroup.id);
    if (size) layoutGraph.setNode(folderGroup.id, size);
  }
  for (const edge of visibleEdges) {
    const sourceModule = edge.source.startsWith("file:")
      ? moduleForFile.get(edge.source.slice("file:".length))
      : modules.find((folderGroup) => folderGroup.id === edge.source);
    const targetModule = edge.target.startsWith("file:")
      ? moduleForFile.get(edge.target.slice("file:".length))
      : modules.find((folderGroup) => folderGroup.id === edge.target);
    if (sourceModule && targetModule && sourceModule.id !== targetModule.id) {
      layoutGraph.setEdge(sourceModule.id, targetModule.id, { weight: edge.count });
    }
  }
  dagre.layout(layoutGraph);

  const nodes: VisibleNode[] = [];
  for (const folderGroup of modules) {
    const size = dimensions.get(folderGroup.id) ?? { width: folderGroup.width, height: folderGroup.height };
    const position = layoutGraph.node(folderGroup.id) as { x: number; y: number };
    const expanded = expandedFolders.has(folderGroup.id);
    const visibleModule = {
      id: folderGroup.id,
      module: { ...folderGroup, width: size.width, height: size.height },
      position: { x: position.x - size.width / 2, y: position.y - size.height / 2 },
      width: size.width,
      height: size.height,
    };
    if (expanded) {
      nodes.push({
        ...visibleModule,
        kind: "panel",
        visibleStart: Math.min(
          rowOffsets.get(folderGroup.id) ?? 0,
          Math.max(0, folderGroup.files.length - visibleRowsPerPanel),
        ),
        visibleCount: visibleRowsByModule.get(folderGroup.id)?.length ?? 0,
      });
    } else {
      nodes.push({ ...visibleModule, kind: "module" });
    }

    if (!expanded) continue;
    for (const [index, file] of (visibleRowsByModule.get(folderGroup.id) ?? []).entries()) {
      nodes.push({
        id: `file:${file.path}`,
        kind: "file",
        module: folderGroup,
        file,
        position: { x: 7, y: panelHeaderHeight + index * fileRowHeight },
        width: size.width - 14,
        height: fileRowHeight,
        parentId: folderGroup.id,
      });
    }
  }

  return { modules, nodes, edges: visibleEdges, edgeCount: fileEdges.length };
}
