import ts from "typescript";
import type { FrameworkAdapter, FrameworkSource, ParsedRoute } from "../types.mts";

const routeMethods = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const sourceExtensions = /\.(?:[cm]?[jt]sx?)$/i;

function nextRoutePath(relativePath: string, kind: "page" | "route") {
  const normalized = relativePath.replace(/\\/g, "/");
  if (/\.d\.(?:ts|mts|cts)$/i.test(normalized)) return null;
  const segments = normalized.split("/");
  let rootIndex = -1;
  for (let index = 0; index < segments.length - 1; index += 1) {
    if (segments[index] === "app" || segments[index] === "pages") {
      rootIndex = index;
      break;
    }
  }
  if (rootIndex < 0) return null;
  const root = segments[rootIndex];
  const fileName = segments.at(-1)?.replace(sourceExtensions, "") ?? "";
  const isAppConvention = root === "app" && fileName === kind;
  const isPagesApi = root === "pages" && segments[rootIndex + 1] === "api";
  const isPagesIndex = root === "pages" && kind === "page" &&
    (fileName === "index" || fileName !== "_app" && fileName !== "_document" && fileName !== "_error") &&
    !isPagesApi;
  const isPagesApiFile = root === "pages" && kind === "route" && isPagesApi;
  if (!isAppConvention && !isPagesIndex && !isPagesApiFile) return null;
  let routeSegments = segments.slice(rootIndex + 1, -1);
  if (root === "pages" && isPagesIndex && fileName !== "index") routeSegments.push(fileName);
  if (root === "pages" && isPagesApiFile && fileName !== "index") routeSegments.push(fileName);
  if (root === "pages" && routeSegments[0] === "api") routeSegments = routeSegments.slice(1);
  if (routeSegments.some((segment) =>
    segment.startsWith("(.)") || segment.startsWith("(..)") || segment.startsWith("(...)")
  )) return null;
  routeSegments = routeSegments.filter((segment) => !segment.startsWith("@") && !/^\(.*\)$/.test(segment));
  const converted = routeSegments.map((segment) => {
    const optionalCatchAll = /^\[\[\.\.\.(.+)\]\]$/.exec(segment);
    if (optionalCatchAll?.[1]) return `[[...${optionalCatchAll[1]}]]`;
    const catchAll = /^\[\.\.\.(.+)\]$/.exec(segment);
    if (catchAll?.[1]) return `[...${catchAll[1]}]`;
    const dynamic = /^\[(.+)\]$/.exec(segment);
    return dynamic?.[1] ? `[${dynamic[1]}]` : segment;
  });
  return `/${converted.join("/")}`;
}

function hasUseServerDirective(sourceFile: ts.SourceFile) {
  const hasDirective = (statements: readonly ts.Statement[]) => {
    for (const statement of statements) {
      if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) return false;
      if (statement.expression.text === "use server") return true;
      if (!statement.expression.text.startsWith("use ")) return false;
    }
    return false;
  };
  let found = hasDirective(sourceFile.statements);
  const visit = (node: ts.Node) => {
    if (found) return;
    if ((ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) ||
      ts.isMethodDeclaration(node)) && node.body && ts.isBlock(node.body)) found = hasDirective(node.body.statements);
    if (!found) ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

function isHandlerInitializer(initializer: ts.Expression | undefined) {
  return initializer !== undefined && (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer));
}

function exportedMethodNames(sourceFile: ts.SourceFile) {
  const methods = new Set<string>();
  for (const statement of sourceFile.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name &&
      statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) &&
      routeMethods.has(statement.name.text)) methods.add(statement.name.text);
    if (ts.isVariableStatement(statement) &&
      statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && routeMethods.has(declaration.name.text) && isHandlerInitializer(declaration.initializer)) {
          methods.add(declaration.name.text);
        }
      }
    }
  }
  return [...methods].sort();
}

export const nextAdapter: FrameworkAdapter = {
  name: "nextjs",
  detect: (files: readonly FrameworkSource[]) => files.some(({ path }) => {
    const normalized = path.replace(/\\/g, "/");
    return /(^|\/)next\.config\.(?:js|mjs|cjs|ts|mts|cts)$/.test(normalized) ||
      nextRoutePath(normalized, "page") !== null || nextRoutePath(normalized, "route") !== null;
  }),
  classifyFile: (relativePath, sourceFile) => {
    if (nextRoutePath(relativePath, "page")) return "Page routes";
    if (nextRoutePath(relativePath, "route")) return "API endpoints";
    if (hasUseServerDirective(sourceFile)) return "Server actions";
    return null;
  },
  extractRoutes: (relativePath, sourceFile): ParsedRoute[] => {
    const pagePath = nextRoutePath(relativePath, "page");
    if (pagePath) return [{ file: relativePath, method: "GET", path: pagePath }];
    const handlerPath = nextRoutePath(relativePath, "route");
    if (!handlerPath || /(^|\/)pages\/api\//.test(relativePath.replace(/\\/g, "/"))) return [];
    return exportedMethodNames(sourceFile).map((method) => ({ file: relativePath, method, path: handlerPath }));
  },
};
