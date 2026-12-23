import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseRepository } from "../lib/parser/parse.mts";

interface CliArguments {
  directory: string;
  output?: string;
}

function usage() {
  return "Usage: npm run parse -- <repository-directory> [--out <typed-output.ts>]";
}

function readArguments(values: string[]): CliArguments {
  let directory: string | undefined;
  let output: string | undefined;

  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (value === "--out") {
      const next = values[index + 1];
      if (!next) throw new Error("--out requires a file path.");
      output = path.resolve(next);
      index += 1;
    } else if (value === "--help" || value === "-h") {
      console.log(usage());
      process.exit(0);
    } else if (value.startsWith("-")) {
      throw new Error(`Unknown option: ${value}`);
    } else if (directory) {
      throw new Error(`Unexpected extra directory: ${value}`);
    } else {
      directory = value;
    }
  }

  if (!directory) throw new Error(usage());
  if (output && ![".ts", ".mts"].includes(path.extname(output).toLowerCase())) {
    throw new Error("The output path must end in .ts or .mts so it remains typed data.");
  }

  return { directory: path.resolve(directory), output };
}

function printSummary(result: Awaited<ReturnType<typeof parseRepository>>) {
  const folders = new Set(result.files.map((file) => file.folder));
  const reExports = result.coverage.imports.filter((item) => item.kind === "re-export");
  const resolvedReExports = reExports.filter((item) => item.status === "resolved");
  console.log(`Repository: ${result.root}`);
  console.log(`Files found: ${result.filesFound}`);
  console.log(`Files parsed: ${result.filesParsed}`);
  console.log(`Files skipped: ${result.filesSkipped}`);
  console.log(`Folders: ${folders.size}`);
  console.log(`Edges: ${result.edges.length}`);
  console.log(
    `Imports and requires: ${result.coverage.importsSeen} seen; ${result.coverage.resolved} resolved; ${result.coverage.external} external; ${result.coverage.excluded} excluded; ${result.coverage.unresolved} unresolved`,
  );
  console.log(`Re-exports: ${reExports.length} found; ${resolvedReExports.length} resolved`);

  if (result.skippedFiles.length > 0) {
    console.log("Skipped files:");
    for (const skipped of result.skippedFiles) {
      console.log(`  ${skipped.path}: ${skipped.reason}${skipped.details ? ` (${skipped.details})` : ""}`);
    }
  }
  const excludedImports = result.coverage.imports.filter((entry) => entry.status === "excluded");
  if (excludedImports.length > 0) {
    const excludedReasons = new Map<string, number>();
    for (const item of excludedImports) {
      const reason = item.reason ?? "unspecified";
      excludedReasons.set(reason, (excludedReasons.get(reason) ?? 0) + 1);
    }
    console.log("Excluded imports by reason:");
    for (const [reason, count] of [...excludedReasons.entries()].sort(([left], [right]) => left.localeCompare(right))) {
      console.log(`  ${reason}: ${count}`);
    }
  }
  if (result.coverage.unresolved > 0) {
    console.log("Unresolved imports:");
    for (const item of result.coverage.imports.filter((entry) => entry.status === "unresolved")) {
      console.log(`  ${item.source} -> ${JSON.stringify(item.specifier)}: ${item.reason}`);
    }
  }
}

try {
  const args = readArguments(process.argv.slice(2));
  const result = await parseRepository(args.directory, {
    excludedPaths: args.output ? [args.output] : [],
  });
  printSummary(result);

  if (args.output) {
    await mkdir(path.dirname(args.output), { recursive: true });
    const contents = `export const parseResult = ${JSON.stringify(result, null, 2)} as const;\n\nexport type ParseResult = typeof parseResult;\n`;
    await writeFile(args.output, contents, "utf8");
    console.log(`Typed result written to: ${args.output}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
