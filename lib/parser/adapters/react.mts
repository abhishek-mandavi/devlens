import ts from "typescript";
import type { FrameworkAdapter, FrameworkSource } from "../types.mts";

function importsReact(sourceFile: ts.SourceFile) {
  return sourceFile.statements.some((statement) => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return false;
    return statement.moduleSpecifier.text === "react" || statement.moduleSpecifier.text.startsWith("react/");
  });
}

function hasJsx(sourceFile: ts.SourceFile) {
  let found = false;
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) found = true;
    if (!found) ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

function hasCallNamed(sourceFile: ts.SourceFile, name: string) {
  let found = false;
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name) found = true;
    if (!found) ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

export const reactAdapter: FrameworkAdapter = {
  name: "react",
  detect: (files: readonly FrameworkSource[]) => files.some(({ sourceFile }) => importsReact(sourceFile)),
  classifyFile: (_relativePath, sourceFile) => {
    if (!importsReact(sourceFile)) return null;
    if (hasCallNamed(sourceFile, "createContext")) return "Contexts";
    if (hasCallNamed(sourceFile, "useState") || hasCallNamed(sourceFile, "useEffect")) return "Hooks";
    if (hasJsx(sourceFile)) return "Components";
    return null;
  },
  extractRoutes: () => [],
};
