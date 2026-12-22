import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import { fallbackAdapter } from "./adapter.mts";
import type {
  DependencyEdge,
  EdgeKind,
  ImportCoverage,
  ParseOptions,
  ParseResult,
  ParsedFile,
  SkippedFile,
} from "./types.mts";

const sourceExtensions = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"]);
const excludedDirectories = new Set([
  ".git",
  ".next",
  ".turbo",
  ".cache",
  "node_modules",
  "dist",
  "build",
  "out",
  "coverage",
]);

interface ImportOccurrence {
  specifier: string;
  kind: EdgeKind;
  excludedReason?: string;
}

interface ImportResolution {
  status: ImportCoverage["status"];
  target?: string;
  reason?: string;
}

function normalizeRelativePath(value: string) {
  return value.split(path.sep).join("/");
}

function canonicalPath(value: string) {
  const absolute = path.resolve(value);
  return process.platform === "win32" ? absolute.toLowerCase() : absolute;
}

function isWithinRoot(root: string, target: string) {
  const relative = path.relative(root, target);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function isDeliberatelyExcluded(relativePath: string) {
  return relativePath.split(/[\\/]/).some((segment) => excludedDirectories.has(segment));
}

function scriptKindFor(filePath: string): ts.ScriptKind {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".tsx") return ts.ScriptKind.TSX;
  if (extension === ".jsx") return ts.ScriptKind.JSX;
  if ([".js", ".mjs", ".cjs"].includes(extension)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function languageFor(filePath: string): ParsedFile["language"] {
  return [".js", ".jsx", ".mjs", ".cjs"].includes(path.extname(filePath).toLowerCase())
    ? "javascript"
    : "typescript";
}

function lineCount(source: string) {
  if (source.length === 0) return 0;
  const lineBreaks = source.match(/\r\n|\r|\n/g)?.length ?? 0;
  return lineBreaks + (/[\r\n]$/.test(source) ? 0 : 1);
}

function flattenDiagnostic(diagnostic: ts.Diagnostic) {
  return ts.flattenDiagnosticMessageText(diagnostic.messageText, " ");
}

function loadCompilerOptions(root: string): ts.CompilerOptions {
  const defaults: ts.CompilerOptions = {
    allowJs: true,
    checkJs: false,
    jsx: ts.JsxEmit.Preserve,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    resolveJsonModule: true,
    target: ts.ScriptTarget.Latest,
  };
  const configPath = ts.findConfigFile(root, ts.sys.fileExists, "tsconfig.json");
  if (!configPath) return defaults;

  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  if (config.error) {
    throw new Error(`Could not read ${path.relative(root, configPath)}: ${flattenDiagnostic(config.error)}`);
  }
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(configPath));
  if (parsed.errors.length > 0) {
    const details = parsed.errors.map(flattenDiagnostic).join("; ");
    throw new Error(`Could not parse ${path.relative(root, configPath)}: ${details}`);
  }

  return { ...defaults, ...parsed.options, allowJs: true };
}

async function findSourceFiles(root: string) {
  const found: string[] = [];
  const pending = [root];

  while (pending.length > 0) {
    const directory = pending.pop();
    if (!directory) continue;
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));

    for (const entry of entries) {
      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!excludedDirectories.has(entry.name)) pending.push(absolutePath);
        continue;
      }
      if (!entry.isFile()) continue;
      if (sourceExtensions.has(path.extname(entry.name).toLowerCase())) found.push(absolutePath);
    }
  }

  return found.sort((left, right) => left.localeCompare(right));
}

function collectImports(sourceFile: ts.SourceFile): ImportOccurrence[] {
  const occurrences: ImportOccurrence[] = [];
  const addLiteral = (specifier: ts.Expression | undefined, kind: EdgeKind) => {
    if (specifier && ts.isStringLiteralLike(specifier)) {
      occurrences.push({ specifier: specifier.text, kind });
    } else {
      occurrences.push({
        specifier: "<non-literal>",
        kind,
        excludedReason: "dynamic_import_requires_a_literal_string",
      });
    }
  };

  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) {
      addLiteral(node.moduleSpecifier, "import");
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      addLiteral(node.moduleSpecifier, "re-export");
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      addLiteral(node.arguments[0], "dynamic-import");
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return occurrences;
}

function pathAliasMatches(specifier: string, options: ts.CompilerOptions) {
  return Object.keys(options.paths ?? {}).some((pattern) => {
    const wildcardIndex = pattern.indexOf("*");
    if (wildcardIndex < 0) return pattern === specifier;
    const prefix = pattern.slice(0, wildcardIndex);
    const suffix = pattern.slice(wildcardIndex + 1);
    return specifier.startsWith(prefix) && specifier.endsWith(suffix);
  });
}

function resolveImport(
  root: string,
  importer: string,
  specifier: string,
  compilerOptions: ts.CompilerOptions,
  candidateFiles: ReadonlyMap<string, string>,
): ImportResolution {
  const resolvedModule = ts.resolveModuleName(specifier, importer, compilerOptions, ts.sys).resolvedModule;
  if (resolvedModule) {
    const absoluteTarget = path.resolve(resolvedModule.resolvedFileName);
    if (!isWithinRoot(root, absoluteTarget)) {
      return { status: "external", reason: "resolved_outside_repository" };
    }

    const relativeTarget = normalizeRelativePath(path.relative(root, absoluteTarget));
    if (isDeliberatelyExcluded(relativeTarget)) {
      return { status: "excluded", reason: "target_is_in_an_excluded_directory" };
    }

    const candidate = candidateFiles.get(canonicalPath(absoluteTarget));
    if (!candidate) {
      return { status: "excluded", reason: "target_is_not_a_supported_source_file" };
    }
    return { status: "resolved", target: candidate };
  }

  if (specifier.startsWith(".") || path.isAbsolute(specifier)) {
    const exactPath = path.resolve(path.dirname(importer), specifier);
    try {
      if (statSyncIsFile(exactPath)) {
        const relativeTarget = normalizeRelativePath(path.relative(root, exactPath));
        return {
          status: "excluded",
          reason: isDeliberatelyExcluded(relativeTarget)
            ? "target_is_in_an_excluded_directory"
            : "target_is_not_a_supported_source_file",
        };
      }
    } catch {
      // A missing exact path is reported below as unresolved.
    }
    return { status: "unresolved", reason: "relative_module_not_found" };
  }

  if (pathAliasMatches(specifier, compilerOptions)) {
    return { status: "unresolved", reason: "configured_path_alias_not_found" };
  }

  return { status: "external", reason: "package_or_external_module" };
}

function statSyncIsFile(filePath: string) {
  try {
    return ts.sys.fileExists(filePath) && !ts.sys.directoryExists(filePath);
  } catch {
    return false;
  }
}

function getModuleKind(sourceFile: ts.SourceFile): ParsedFile["moduleKind"] {
  return ts.isExternalModule(sourceFile) ? "module" : "script";
}

export async function parseRepository(
  directory: string,
  options: ParseOptions = {},
): Promise<ParseResult> {
  const root = path.resolve(directory);
  let rootInfo;
  try {
    rootInfo = await stat(root);
  } catch {
    throw new Error(`Repository directory does not exist: ${root}`);
  }
  if (!rootInfo.isDirectory()) throw new Error(`Repository path is not a directory: ${root}`);

  const adapter = options.adapter ?? fallbackAdapter;
  const compilerOptions = loadCompilerOptions(root);
  const absoluteExclusions = new Set((options.excludedPaths ?? []).map(canonicalPath));
  const discovered = await findSourceFiles(root);
  const candidateFiles = new Map<string, string>();
  const parsedFiles: ParsedFile[] = [];
  const skippedFiles: SkippedFile[] = [];
  const parsedSources: Array<{ absolutePath: string; relativePath: string; sourceFile: ts.SourceFile }> = [];

  for (const absolutePath of discovered) {
    const relativePath = normalizeRelativePath(path.relative(root, absolutePath));
    if (absoluteExclusions.has(canonicalPath(absolutePath))) {
      skippedFiles.push({ path: relativePath, reason: "explicitly_excluded_output_file" });
      continue;
    }
    candidateFiles.set(canonicalPath(absolutePath), relativePath);
  }

  for (const absolutePath of discovered) {
    const relativePath = normalizeRelativePath(path.relative(root, absolutePath));
    if (absoluteExclusions.has(canonicalPath(absolutePath))) continue;

    let source: string;
    try {
      source = await readFile(absolutePath, "utf8");
    } catch (error) {
      skippedFiles.push({
        path: relativePath,
        reason: "file_read_failed",
        details: error instanceof Error ? error.message : String(error),
      });
      candidateFiles.delete(canonicalPath(absolutePath));
      continue;
    }

    const sourceFile = ts.createSourceFile(
      relativePath,
      source,
      ts.ScriptTarget.Latest,
      true,
      scriptKindFor(absolutePath),
    );
    // The compiler exposes parse diagnostics on SourceFile instances at runtime,
    // although its public SourceFile declaration omits the property.
    const parseDiagnostics = (
      sourceFile as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }
    ).parseDiagnostics;
    if (parseDiagnostics.length > 0) {
      skippedFiles.push({
        path: relativePath,
        reason: "syntax_parse_failed",
        details: flattenDiagnostic(parseDiagnostics[0]),
      });
      candidateFiles.delete(canonicalPath(absolutePath));
      continue;
    }

    const folder = path.posix.dirname(relativePath);
    parsedFiles.push({
      path: relativePath,
      folder: folder === "." ? "" : folder,
      language: languageFor(absolutePath),
      lines: lineCount(source),
      hash: createHash("sha256").update(source).digest("hex"),
      moduleKind: getModuleKind(sourceFile),
      frameworkRole: adapter.classifyFile(relativePath, sourceFile),
      fanIn: 0,
      fanOut: 0,
    });
    parsedSources.push({ absolutePath, relativePath, sourceFile });
  }

  const edgesByKey = new Map<string, DependencyEdge>();
  const imports: ImportCoverage[] = [];
  for (const parsed of parsedSources) {
    for (const occurrence of collectImports(parsed.sourceFile)) {
      if (occurrence.excludedReason) {
        imports.push({
          source: parsed.relativePath,
          specifier: occurrence.specifier,
          kind: occurrence.kind,
          status: "excluded",
          reason: occurrence.excludedReason,
        });
        continue;
      }

      const resolution = resolveImport(
        root,
        parsed.absolutePath,
        occurrence.specifier,
        compilerOptions,
        candidateFiles,
      );
      imports.push({
        source: parsed.relativePath,
        specifier: occurrence.specifier,
        kind: occurrence.kind,
        status: resolution.status,
        ...(resolution.target ? { target: resolution.target } : {}),
        ...(resolution.reason ? { reason: resolution.reason } : {}),
      });

      if (resolution.status !== "resolved" || !resolution.target) continue;
      const edgeKey = `${parsed.relativePath}\0${resolution.target}\0${occurrence.kind}`;
      edgesByKey.set(edgeKey, {
        source: parsed.relativePath,
        target: resolution.target,
        kind: occurrence.kind,
      });
    }
  }

  const edges = [...edgesByKey.values()].sort(
    (left, right) =>
      left.source.localeCompare(right.source) ||
      left.target.localeCompare(right.target) ||
      left.kind.localeCompare(right.kind),
  );
  const outgoing = new Map<string, Set<string>>();
  const incoming = new Map<string, Set<string>>();
  for (const edge of edges) {
    outgoing.set(edge.source, (outgoing.get(edge.source) ?? new Set()).add(edge.target));
    incoming.set(edge.target, (incoming.get(edge.target) ?? new Set()).add(edge.source));
  }
  for (const file of parsedFiles) {
    file.fanOut = outgoing.get(file.path)?.size ?? 0;
    file.fanIn = incoming.get(file.path)?.size ?? 0;
  }

  const countStatus = (status: ImportCoverage["status"]) =>
    imports.filter((item) => item.status === status).length;
  return {
    version: 1,
    root,
    adapter: adapter.name,
    filesFound: discovered.length,
    filesParsed: parsedFiles.length,
    filesSkipped: skippedFiles.length,
    files: parsedFiles,
    edges,
    skippedFiles,
    coverage: {
      importsSeen: imports.length,
      resolved: countStatus("resolved"),
      external: countStatus("external"),
      excluded: countStatus("excluded"),
      unresolved: countStatus("unresolved"),
      imports,
    },
  };
}
