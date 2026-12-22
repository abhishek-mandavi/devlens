export type EdgeKind = "import" | "re-export" | "dynamic-import";

export type ImportStatus = "resolved" | "external" | "excluded" | "unresolved";

export interface FrameworkAdapter {
  readonly name: string;
  classifyFile(relativePath: string, sourceFile: import("typescript").SourceFile): string | null;
}

export interface ParsedFile {
  path: string;
  folder: string;
  language: "typescript" | "javascript";
  lines: number;
  hash: string;
  moduleKind: "module" | "script";
  frameworkRole: string | null;
  fanIn: number;
  fanOut: number;
}

export interface DependencyEdge {
  source: string;
  target: string;
  kind: EdgeKind;
}

export interface ImportCoverage {
  source: string;
  specifier: string;
  kind: EdgeKind;
  status: ImportStatus;
  target?: string;
  reason?: string;
}

export interface SkippedFile {
  path: string;
  reason: string;
  details?: string;
}

export interface ParseResult {
  version: 1;
  root: string;
  adapter: string;
  filesFound: number;
  filesParsed: number;
  filesSkipped: number;
  files: ParsedFile[];
  edges: DependencyEdge[];
  skippedFiles: SkippedFile[];
  coverage: {
    importsSeen: number;
    resolved: number;
    external: number;
    excluded: number;
    unresolved: number;
    imports: ImportCoverage[];
  };
}

export interface ParseOptions {
  adapter?: FrameworkAdapter;
  excludedPaths?: string[];
}
