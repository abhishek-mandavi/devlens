"use client";

import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
  type OnNodesChange,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createGraphModel, visibleRowsPerPanel, type ModuleGroup } from "@/lib/graph/model.mts";
import { parseResult } from "@/data/phase-04-preview.mts";
import type { ParsedFile } from "@/lib/parser/types.mts";

type ModuleNodeData = {
  module: ModuleGroup;
  selected: boolean;
  dimmed: boolean;
};

type PanelNodeData = ModuleNodeData & {
  visibleStart: number;
  visibleCount: number;
  onScroll: (id: string, direction: -1 | 1) => void;
};

type FileNodeData = {
  module: ModuleGroup;
  file: ParsedFile;
  selected: boolean;
  dimmed: boolean;
  onScroll: (id: string, direction: -1 | 1) => void;
};

type ModuleNode = Node<ModuleNodeData, "module">;
type PanelNode = Node<PanelNodeData, "panel">;
type FileNode = Node<FileNodeData, "file">;
type CanvasNode = ModuleNode | PanelNode | FileNode;
type CanvasEdge = Edge<{ count: number }>;

function languageSwatch(language: ParsedFile["language"]) {
  return language === "typescript" ? "bg-[var(--kind-1)]" : "bg-[var(--kind-4)]";
}

function moduleClass(selected: boolean, dimmed: boolean) {
  return `relative h-full w-full overflow-visible border bg-surface text-left ${
    selected ? "border-accent" : "border-line"
  } ${dimmed ? "opacity-25" : "opacity-100"}`;
}

function ModuleNodeView({ data }: NodeProps<ModuleNode>) {
  const { module } = data;
  return (
    <div className={moduleClass(data.selected, data.dimmed)}>
      <Handle
        type="target"
        position={Position.Left}
        id="target"
        isConnectable={false}
        className="!size-1.5 !border !border-line !bg-canvas"
      />
      <button
        type="button"
        className="nodrag flex h-full w-full flex-col justify-between px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
        aria-label={`Open ${module.label}, ${module.files.length} files, fan-in ${module.fanIn}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${languageSwatch(module.language)}`} />
          <span className="truncate font-mono text-[0.68rem] text-fg">{module.label}</span>
        </span>
        <span className="flex justify-between gap-2 font-mono text-[0.59rem] text-fg-muted">
          <span>{module.files.length} files</span>
          <span>in {module.fanIn} / out {module.fanOut}</span>
        </span>
      </button>
      <span className="node-drag-handle absolute right-1 top-1 z-10 select-none px-1 font-mono text-[0.65rem] text-fg-muted" aria-label={`Drag ${module.label}`}>
        ⠿
      </span>
      <Handle
        type="source"
        position={Position.Right}
        id="source"
        isConnectable={false}
        className="!size-1.5 !border !border-line !bg-canvas"
      />
    </div>
  );
}

function FolderPanelView({ data }: NodeProps<PanelNode>) {
  const { module } = data;
  return (
    <div
      className={moduleClass(data.selected, data.dimmed)}
      onWheel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.deltaY !== 0) data.onScroll(module.id, event.deltaY > 0 ? 1 : -1);
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="target"
        isConnectable={false}
        className="!size-1.5 !border !border-line !bg-canvas"
      />
      <button
        type="button"
        className="nodrag flex h-[58px] w-full flex-col justify-center border-b border-line px-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
        aria-label={`Close ${module.label} panel`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${languageSwatch(module.language)}`} />
          <span className="truncate font-mono text-[0.68rem] text-fg">{module.label}</span>
          <span className="ml-auto shrink-0 text-[0.6rem] text-fg-muted">{module.files.length} files</span>
        </span>
        <span className="mt-1 flex gap-3 pl-3.5 font-mono text-[0.58rem] text-fg-muted">
          <span>in {module.fanIn}</span>
          <span>out {module.fanOut}</span>
        </span>
      </button>
      <span className="node-drag-handle absolute right-1 top-1 z-10 select-none px-1 font-mono text-[0.65rem] text-fg-muted" aria-label={`Drag ${module.label}`}>
        ⠿
      </span>
      {module.files.length > visibleRowsPerPanel && (
        <div className="absolute bottom-0 left-0 right-0 flex h-7 items-center justify-between border-t border-line px-3 font-mono text-[0.58rem] text-fg-muted">
          <span>
            {data.visibleStart + 1}–{data.visibleStart + data.visibleCount} / {module.files.length}
          </span>
          <span>scroll to browse</span>
        </div>
      )}
      <Handle
        type="source"
        position={Position.Right}
        id="source"
        isConnectable={false}
        className="!size-1.5 !border !border-line !bg-canvas"
      />
    </div>
  );
}

function FileRowView({ data }: NodeProps<FileNode>) {
  const parentPrefix = data.module.folder ? `${data.module.folder}/` : "";
  const label = data.file.path.startsWith(parentPrefix)
    ? data.file.path.slice(parentPrefix.length)
    : data.file.path;
  return (
    <div
      className={`relative h-full w-full ${data.dimmed ? "opacity-25" : "opacity-100"}`}
      onWheel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.deltaY !== 0) data.onScroll(data.module.id, event.deltaY > 0 ? 1 : -1);
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="target"
        isConnectable={false}
        className="!size-1.5 !border !border-line !bg-canvas"
      />
      <button
        type="button"
        className={`nodrag flex h-full w-full items-center gap-2 border-b border-line/70 bg-raised px-2 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
          data.selected ? "text-fg" : "text-fg-muted hover:text-fg"
        }`}
        title={data.file.path}
      >
        <span aria-hidden="true" className={`size-1 shrink-0 rounded-full ${languageSwatch(data.file.language)}`} />
        <span className="min-w-0 flex-1 truncate font-mono text-[0.62rem]">{label}</span>
        <span className="shrink-0 font-mono text-[0.55rem] text-fg-muted">
          {data.file.fanIn}/{data.file.fanOut}
        </span>
      </button>
      <Handle
        type="source"
        position={Position.Right}
        id="source"
        isConnectable={false}
        className="!size-1.5 !border !border-line !bg-canvas"
      />
    </div>
  );
}

const nodeTypes = {
  module: ModuleNodeView,
  panel: FolderPanelView,
  file: FileRowView,
};

function GraphFlow() {
  const [expandedFolders, setExpandedFolders] = useState<ReadonlySet<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rowOffsets, setRowOffsets] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [nodePositions, setNodePositions] = useState<ReadonlyMap<string, { x: number; y: number }>>(
    () => new Map(),
  );
  const { fitView, getViewport, viewportInitialized } = useReactFlow<CanvasNode, CanvasEdge>();
  const previousExpansion = useRef("");
  const model = useMemo(
    () => createGraphModel(parseResult.files, parseResult.edges, expandedFolders, rowOffsets),
    [expandedFolders, rowOffsets],
  );

  const toggleFolder = useCallback((id: string) => {
    setExpandedFolders((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSelectedId(id);
  }, []);
  const selectFile = useCallback((path: string) => setSelectedId(`file:${path}`), []);
  const scrollPanel = useCallback((id: string, direction: -1 | 1) => {
    const folderGroup = model.modules.find((candidate) => candidate.id === id);
    if (!folderGroup) return;
    setRowOffsets((current) => {
      const previous = current.get(id) ?? 0;
      const nextOffset = Math.max(
        0,
        Math.min(folderGroup.files.length - visibleRowsPerPanel, previous + direction),
      );
      if (nextOffset === previous) return current;
      const next = new Map(current);
      next.set(id, nextOffset);
      return next;
    });
  }, [model.modules]);
  const activeIds = useMemo(() => {
    if (!selectedId) return null;
    const selectedNode = model.nodes.find((node) => node.id === selectedId);
    const active = new Set<string>([selectedId]);
    if (selectedNode?.kind === "file") active.add(selectedNode.module.id);

    const ownerOf = (id: string) => {
      const node = model.nodes.find((candidate) => candidate.id === id);
      return node?.kind === "file" ? node.module.id : id;
    };
    const touchesSelection = (id: string) =>
      selectedNode?.kind === "file" ? id === selectedId : id === selectedId || ownerOf(id) === selectedId;

    for (const edge of model.edges) {
      if (touchesSelection(edge.source) || touchesSelection(edge.target)) {
        active.add(edge.source);
        active.add(edge.target);
        active.add(ownerOf(edge.source));
        active.add(ownerOf(edge.target));
      }
    }
    return active;
  }, [model.edges, model.nodes, selectedId]);

  const nodes = useMemo<CanvasNode[]>(
    () =>
      model.nodes.map((graphNode) => {
        const isSelected = selectedId === graphNode.id;
        const isDimmed =
          activeIds !== null &&
          !activeIds.has(graphNode.id) &&
          (graphNode.kind === "file" || !activeIds.has(graphNode.module.id));
        const style = { width: graphNode.width, height: graphNode.height };
        if (graphNode.kind === "module") {
          return {
            id: graphNode.id,
            type: "module",
            position: nodePositions.get(graphNode.id) ?? graphNode.position,
            dragHandle: ".node-drag-handle",
            style,
            data: { module: graphNode.module, selected: isSelected, dimmed: isDimmed },
            draggable: true,
          };
        }
        if (graphNode.kind === "panel") {
          return {
            id: graphNode.id,
            type: "panel",
            position: nodePositions.get(graphNode.id) ?? graphNode.position,
            dragHandle: ".node-drag-handle",
            style,
            data: {
              module: graphNode.module,
              selected: isSelected,
              dimmed: isDimmed,
              visibleStart: graphNode.visibleStart,
              visibleCount: graphNode.visibleCount,
              onScroll: scrollPanel,
            },
            draggable: true,
          };
        }
        if (graphNode.kind === "file") {
          return {
            id: graphNode.id,
            type: "file",
            position: graphNode.position,
            parentId: graphNode.parentId,
            extent: "parent",
            style,
            data: {
              module: graphNode.module,
              file: graphNode.file,
              selected: isSelected,
              dimmed: isDimmed,
              onScroll: scrollPanel,
            },
            draggable: false,
          };
        }
        return graphNode;
      }),
    [activeIds, model.nodes, nodePositions, scrollPanel, selectedId],
  );
  const [flowNodes, setFlowNodes, applyFlowNodeChanges] = useNodesState<CanvasNode>(nodes);

  useEffect(() => {
    setFlowNodes(nodes);
  }, [nodes, setFlowNodes]);

  const handleNodesChange = useCallback<OnNodesChange<CanvasNode>>((changes) => {
    applyFlowNodeChanges(changes);
    setNodePositions((current) => {
      const next = new Map(current);
      let changed = false;
      for (const change of changes) {
        if (change.type !== "position" || change.position === undefined) continue;
        const previous = next.get(change.id);
        if (previous && previous.x === change.position.x && previous.y === change.position.y) continue;
        next.set(change.id, change.position);
        changed = true;
      }
      if (!changed) return current;
      return next;
    });
  }, [applyFlowNodeChanges]);

  const edges = useMemo<CanvasEdge[]>(
    () =>
      model.edges.map((edge) => {
        const selectedNode = model.nodes.find((node) => node.id === selectedId);
        const selectedIsFile = selectedNode?.kind === "file";
        const endpointOwner = (id: string) => {
          const endpointNode = model.nodes.find((node) => node.id === id);
          return endpointNode?.kind === "file" ? endpointNode.module.id : id;
        };
        const matchesSelected = (id: string) =>
          selectedIsFile ? id === selectedId : id === selectedId || endpointOwner(id) === selectedId;
        const selectedSource = matchesSelected(edge.source);
        const selectedTarget = matchesSelected(edge.target);
        const active = selectedId === null || selectedSource || selectedTarget;
        const color = selectedSource
          ? "var(--outgoing)"
          : selectedTarget
            ? "var(--incoming)"
            : "var(--edge)";
        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          sourceHandle: edge.sourceHandle,
          targetHandle: edge.targetHandle,
          type: "smoothstep",
          markerEnd: { type: MarkerType.ArrowClosed, color },
          style: { stroke: color, strokeWidth: edge.count > 1 ? 1.5 : 1 },
          className: active ? "map-edge" : "map-edge map-edge-dimmed",
          data: { count: edge.count },
        };
      }),
    [model.edges, model.nodes, selectedId],
  );

  useEffect(() => {
    const currentExpansion = [...expandedFolders].sort().join("\0");
    if (previousExpansion.current === currentExpansion) return;
    previousExpansion.current = currentExpansion;
    if (!viewportInitialized) return;

    const frame = requestAnimationFrame(() => {
      void fitView({ padding: 0.14, maxZoom: getViewport().zoom, duration: 0 });
    });
    return () => cancelAnimationFrame(frame);
  }, [expandedFolders, fitView, getViewport, viewportInitialized]);

  return (
    <ReactFlow<CanvasNode, CanvasEdge>
      nodes={flowNodes}
      onNodesChange={handleNodesChange}
      edges={edges}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.14, maxZoom: 1.15 }}
      minZoom={0.12}
      maxZoom={1.4}
      nodesDraggable
      nodesConnectable={false}
      elementsSelectable={false}
      onNodeClick={(_event, node) => {
        if (node.type === "file") selectFile(node.data.file.path);
        else toggleFolder(node.id);
      }}
      panOnDrag
      zoomOnDoubleClick={false}
      onPaneClick={() => setSelectedId(null)}
      aria-label="Repository dependency map"
    >
      <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="var(--line)" />
      <Controls showInteractive={false} position="bottom-right" />
    </ReactFlow>
  );
}

export function GraphCanvas() {
  return (
    <div className="h-full min-h-[36rem] w-full">
      <ReactFlowProvider>
        <GraphFlow />
      </ReactFlowProvider>
    </div>
  );
}
