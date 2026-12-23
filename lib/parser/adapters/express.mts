import ts from "typescript";
import type { FrameworkAdapter, FrameworkSource } from "../types.mts";

const directoryRoles = new Map([
  ["controller", "Controllers"], ["controllers", "Controllers"],
  ["route", "Routes"], ["routes", "Routes"],
  ["service", "Services"], ["services", "Services"],
  ["model", "Models"], ["models", "Models"],
  ["middleware", "Middleware"], ["middlewares", "Middleware"],
]);

function importsExpress(sourceFile: ts.SourceFile) {
  let found = false;
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteralLike(node.moduleSpecifier) &&
      node.moduleSpecifier.text === "express") found = true;
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) &&
      node.moduleReference.expression && ts.isStringLiteralLike(node.moduleReference.expression) &&
      node.moduleReference.expression.text === "express") found = true;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "require" &&
      node.arguments[0] && ts.isStringLiteralLike(node.arguments[0]) && node.arguments[0].text === "express") found = true;
    if (!found) ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

function roleForPath(relativePath: string) {
  const directories = relativePath.replace(/\\/g, "/").split("/").slice(0, -1);
  for (let index = directories.length - 1; index >= 0; index -= 1) {
    const role = directoryRoles.get(directories[index]?.toLowerCase() ?? "");
    if (role) return role;
  }
  return null;
}

export const expressAdapter: FrameworkAdapter = {
  name: "express",
  detect: (files: readonly FrameworkSource[]) => files.some(({ sourceFile }) => importsExpress(sourceFile)),
  classifyFile: (relativePath) => roleForPath(relativePath),
  extractRoutes: () => [],
};
