import ts from "typescript";
import type { FrameworkAdapter, FrameworkSource, ParsedRoute } from "../types.mts";

const roleSuffixes: ReadonlyArray<readonly [RegExp, string]> = [
  [/\.controller\.[cm]?[jt]sx?$/i, "Controllers"],
  [/\.service\.[cm]?[jt]sx?$/i, "Services"],
  [/\.module\.[cm]?[jt]sx?$/i, "Modules"],
  [/\.entity\.[cm]?[jt]sx?$/i, "Entities"],
];
const methodDecorators = new Map([
  ["Get", "GET"], ["Post", "POST"], ["Put", "PUT"], ["Patch", "PATCH"],
  ["Delete", "DELETE"], ["Options", "OPTIONS"], ["Head", "HEAD"], ["All", "ALL"],
]);

function decoratorsOf(node: ts.Node) {
  return ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [];
}

function decoratorName(decorator: ts.Decorator) {
  const expression = decorator.expression;
  if (ts.isCallExpression(expression)) {
    return ts.isIdentifier(expression.expression) ? expression.expression.text : null;
  }
  return ts.isIdentifier(expression) ? expression.text : null;
}

function literalDecoratorPath(decorator: ts.Decorator) {
  if (!ts.isCallExpression(decorator.expression)) return "";
  const firstArgument = decorator.expression.arguments[0];
  return firstArgument && ts.isStringLiteralLike(firstArgument) ? firstArgument.text : null;
}

function joinRoutePath(controller: string, method: string) {
  const segments = [controller, method].map((part) => part.replace(/^\/+|\/+$/g, "")).filter(Boolean);
  return `/${segments.join("/")}`;
}

function controllerPrefix(declaration: ts.ClassDeclaration) {
  const controller = decoratorsOf(declaration).find((decorator) => decoratorName(decorator) === "Controller");
  if (!controller) return null;
  return literalDecoratorPath(controller);
}

function methodRoutes(relativePath: string, sourceFile: ts.SourceFile): ParsedRoute[] {
  const routes: ParsedRoute[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isClassDeclaration(node)) {
      const prefix = controllerPrefix(node);
      if (prefix !== null) {
        for (const member of node.members) {
          if (!ts.isMethodDeclaration(member)) continue;
          for (const decorator of decoratorsOf(member)) {
            const name = decoratorName(decorator);
            const method = name ? methodDecorators.get(name) : undefined;
            if (!method) continue;
            const suffix = literalDecoratorPath(decorator);
            if (suffix === null) continue;
            routes.push({ file: relativePath, method, path: joinRoutePath(prefix, suffix) });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return routes;
}

export const nestAdapter: FrameworkAdapter = {
  name: "nestjs",
  detect: (files: readonly FrameworkSource[]) => files.some(({ path }) =>
    roleSuffixes.some(([suffix]) => suffix.test(path.replace(/\\/g, "/"))),
  ),
  classifyFile: (relativePath) =>
    roleSuffixes.find(([suffix]) => suffix.test(relativePath.replace(/\\/g, "/")))?.[1] ?? null,
  extractRoutes: methodRoutes,
};
