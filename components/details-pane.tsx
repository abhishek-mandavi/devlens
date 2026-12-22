"use client";

import { useMemo, useState } from "react";
import { parseResult } from "@/data/phase-04-preview.mts";
import { foldModules, type ModuleGroup } from "@/lib/graph/model.mts";
import { walkDependencies, type WalkDirection } from "@/lib/graph/insights.mts";
import type { ParsedFile } from "@/lib/parser/types.mts";
import { useGraphSelection } from "@/components/graph-selection";

function repositoryName(root: string) {
  const folderName = root.split(/[\\/]/).filter(Boolean).at(-1) ?? "Repository";
  return folderName.replace(/^devlens-phase\d+-/i, "").replace(/-[a-f\d]{32}$/i, "");
}

function fileKind(file: ParsedFile) {
  return file.frameworkRole ?? "Unclassified";
}

function PathButton({
  path,
  count,
  modules,
}: {
  path: string;
  count?: number;
  modules: readonly ModuleGroup[];
}) {
  const { hoveredId, setHoveredId, setSelectedId } = useGraphSelection();
  const hoveredModule = modules.find((folderGroup) => folderGroup.id === hoveredId);
  const highlighted = hoveredId === `file:${path}` || hoveredModule?.files.some((file) => file.path === path) === true;

  return (
    <button
      type="button"
      onClick={() => setSelectedId(`file:${path}`)}
      onMouseEnter={() => setHoveredId(`file:${path}`)}
      onMouseLeave={() => setHoveredId(null)}
      className={`flex w-full min-w-0 items-center gap-2 px-2 py-1 text-left font-mono text-[0.62rem] ${
        highlighted ? "bg-raised text-fg" : "text-fg-muted hover:bg-raised hover:text-fg"
      }`}
      title={path}
    >
      <span className="min-w-0 flex-1 truncate">{path}</span>
      {count !== undefined && <span className="shrink-0 text-fg-muted">{count}</span>}
    </button>
  );
}

function Summary({ modules }: { modules: readonly ModuleGroup[] }) {
  const incomingByFile = useMemo(() => {
    const incoming = new Map<string, Set<string>>();
    for (const edge of parseResult.edges) {
      const sources = incoming.get(edge.target) ?? new Set<string>();
      sources.add(edge.source);
      incoming.set(edge.target, sources);
    }
    return incoming;
  }, []);
  const mostDependedOn = [...incomingByFile.entries()]
    .map(([path, sources]) => ({ path, count: sources.size }))
    .sort((left, right) => right.count - left.count || left.path.localeCompare(right.path))
    .slice(0, 8);
  const unreferenced = parseResult.files.filter((file) => !incomingByFile.has(file.path));
  const routes = parseResult.files.filter((file) => /route|page/i.test(file.frameworkRole ?? ""));
  const framework = parseResult.adapter === "fallback" ? "Not detected" : parseResult.adapter;

  return (
    <div className="space-y-4 p-3">
      <section>
        <p className="font-mono text-[0.58rem] uppercase tracking-wide text-fg-muted">Repository</p>
        <h3 className="mt-1 break-words text-sm font-medium text-fg">{repositoryName(parseResult.root)}</h3>
        <p className="mt-1 text-[0.68rem] text-fg-muted">Framework: {framework}</p>
      </section>

      <section className="grid grid-cols-2 gap-2 border-y border-line py-2 text-[0.65rem]">
        <div><span className="text-fg-muted">Files</span><strong className="float-right font-mono text-fg">{parseResult.filesParsed}</strong></div>
        <div><span className="text-fg-muted">Imports</span><strong className="float-right font-mono text-fg">{parseResult.coverage.importsSeen}</strong></div>
        <div><span className="text-fg-muted">Routes</span><strong className="float-right font-mono text-fg">{routes.length}</strong></div>
        <div><span className="text-fg-muted">Unclassified</span><strong className="float-right font-mono text-fg">{parseResult.files.filter((file) => file.frameworkRole === null).length}</strong></div>
      </section>

      <section>
        <h3 className="mb-1 text-[0.65rem] font-medium text-fg">Most depended on</h3>
        <div className="divide-y divide-line/70">
          {mostDependedOn.map(({ path, count }) => <PathButton key={path} path={path} count={count} modules={modules} />)}
          {mostDependedOn.length === 0 && <p className="px-2 py-1 text-[0.62rem] text-fg-muted">No resolved imports.</p>}
        </div>
      </section>

      <section>
        <h3 className="mb-1 text-[0.65rem] font-medium text-fg">Nothing imports these <span className="font-mono text-fg-muted">({unreferenced.length})</span></h3>
        <div className="max-h-64 divide-y divide-line/70 overflow-y-auto">
          {unreferenced.map((file) => <PathButton key={file.path} path={file.path} modules={modules} />)}
        </div>
      </section>
    </div>
  );
}

function FileStructure({ file, modules }: { file: ParsedFile; modules: readonly ModuleGroup[] }) {
  const [walkDirection, setWalkDirection] = useState<WalkDirection | null>(null);
  const imports = [...new Set(parseResult.edges.filter((edge) => edge.source === file.path).map((edge) => edge.target))].sort();
  const dependents = [...new Set(parseResult.edges.filter((edge) => edge.target === file.path).map((edge) => edge.source))].sort();
  const walkPaths = walkDirection ? walkDependencies(parseResult.edges, file.path, walkDirection, 2) : [];
  return (
    <div className="space-y-3 p-3">
      <section>
        <p className="break-all font-mono text-[0.68rem] text-fg">{file.path}</p>
        <p className="mt-1 text-[0.62rem] text-fg-muted">{fileKind(file)} · {file.language} · {file.lines} lines</p>
      </section>
      <section className="flex flex-wrap gap-1.5">
        <button
          type="button"
          aria-pressed={walkDirection === "incoming"}
          onClick={() => setWalkDirection(walkDirection === "incoming" ? null : "incoming")}
          className={`border px-2 py-1 text-[0.6rem] ${walkDirection === "incoming" ? "border-accent text-fg" : "border-line text-fg-muted hover:text-fg"}`}
        >
          Blast radius
        </button>
        <button
          type="button"
          aria-pressed={walkDirection === "outgoing"}
          onClick={() => setWalkDirection(walkDirection === "outgoing" ? null : "outgoing")}
          className={`border px-2 py-1 text-[0.6rem] ${walkDirection === "outgoing" ? "border-accent text-fg" : "border-line text-fg-muted hover:text-fg"}`}
        >
          Dependency chain
        </button>
      </section>
      {walkDirection && (
        <PathList
          title={`${walkDirection === "incoming" ? "Blast radius" : "Dependency chain"} · depth 2 (${walkPaths.length})`}
          paths={walkPaths}
          modules={modules}
        />
      )}
      <PathList title={`Imports (${imports.length})`} paths={imports} modules={modules} />
      <PathList title={`Imported by (${dependents.length})`} paths={dependents} modules={modules} />
    </div>
  );
}

function PathList({ title, paths, modules }: { title: string; paths: string[]; modules: readonly ModuleGroup[] }) {
  return (
    <section>
      <h3 className="mb-1 text-[0.65rem] font-medium text-fg">{title}</h3>
      <div className="divide-y divide-line/70">
        {paths.map((path) => <PathButton key={path} path={path} modules={modules} />)}
        {paths.length === 0 && <p className="px-2 py-1 text-[0.62rem] text-fg-muted">None</p>}
      </div>
    </section>
  );
}

function FolderStructure({ folderGroup, modules }: { folderGroup: ModuleGroup; modules: readonly ModuleGroup[] }) {
  const groups = new Map<string, ParsedFile[]>();
  for (const file of folderGroup.files) {
    const kind = fileKind(file);
    groups.set(kind, [...(groups.get(kind) ?? []), file]);
  }

  return (
    <div className="space-y-3 p-3">
      <section>
        <p className="break-all font-mono text-[0.68rem] text-fg">{folderGroup.folder || "."}</p>
        <p className="mt-1 text-[0.62rem] text-fg-muted">{folderGroup.files.length} files · in {folderGroup.fanIn} · out {folderGroup.fanOut}</p>
      </section>
      <section>
        <h3 className="mb-1 text-[0.65rem] font-medium text-fg">File kinds</h3>
        <div className="space-y-1">
          {[...groups.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([kind, files]) => (
            <div key={kind}>
              <p className="flex justify-between px-2 py-1 text-[0.62rem] text-fg-muted"><span>{kind}</span><span className="font-mono">{files.length}</span></p>
              {files.map((file) => <PathButton key={file.path} path={file.path} modules={modules} />)}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DetailsPane() {
  const { selectedId, tab, setTab } = useGraphSelection();
  const modules = useMemo(() => foldModules(parseResult.files, parseResult.edges), []);
  const selectedFile = selectedId?.startsWith("file:")
    ? parseResult.files.find((file) => `file:${file.path}` === selectedId)
    : undefined;
  const selectedFolder = selectedId?.startsWith("module:")
    ? modules.find((folderGroup) => folderGroup.id === selectedId)
    : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-line px-3 pt-2.5">
        <h2 className="text-xs font-medium text-fg-muted">Details</h2>
        <div className="mt-2 flex gap-4" role="tablist" aria-label="Details sections">
          {(["structure", "explanation"] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={tab === item}
              onClick={() => setTab(item)}
              className={`border-b-2 px-0.5 pb-2 text-[0.65rem] capitalize ${tab === item ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg"}`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto" role="tabpanel">
        {tab === "explanation" ? (
          <p className="px-3 py-4 text-[0.68rem] text-fg-muted">Explanation is not available yet.</p>
        ) : selectedFile ? (
          <FileStructure file={selectedFile} modules={modules} />
        ) : selectedFolder ? (
          <FolderStructure folderGroup={selectedFolder} modules={modules} />
        ) : (
          <Summary modules={modules} />
        )}
      </div>
    </div>
  );
}
