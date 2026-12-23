export type EdgeKind = "import" | "re-export" | "dynamic-import" | "require";

export type ImportStatus = "resolved" | "external" | "excluded" | "unresolved";

export interface FrameworkAdapter {
  readonly name: string;
  detect(files: readonly FrameworkSource[]): boolean;
  classifyFile(relativePath: string, sourceFile: import("typescript").SourceFile): string | null;
  extractRoutes(relativePath: string, sourceFile: import("typescript").SourceFile): ParsedRoute[];
}

export interface FrameworkSource {
  path: string;
  sourceFile: import("typescript").SourceFile;
}

export interface ParsedRoute {
  file: string;
  method: string;
  path: string;
}

export interface ParsedFile {
  path: string;
  folder: string;
  language: "typescript" | "javascript";
  lines: number;
  hash: string;
  moduleKind: "module" | "script";
  frameworkRole: string | null;
  commonJsExports: string[];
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
  version: 2;
  root: string;
  adapter: string;
  filesFound: number;
  filesParsed: number;
  filesSkipped: number;
  files: ParsedFile[];
  routes: ParsedRoute[];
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
