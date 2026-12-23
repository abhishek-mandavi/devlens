import type { FrameworkAdapter } from "./types.mts";
import { expressAdapter } from "./adapters/express.mts";
import { nestAdapter } from "./adapters/nest.mts";
import { nextAdapter } from "./adapters/next.mts";
import { reactAdapter } from "./adapters/react.mts";

/** The order matters: Next.js is also a React repository. */
export const frameworkAdapters: readonly FrameworkAdapter[] = [
  nextAdapter,
  nestAdapter,
  expressAdapter,
  reactAdapter,
];

/** Framework knowledge is provided through this boundary; the fallback adds none. */
export const fallbackAdapter: FrameworkAdapter = {
  name: "fallback",
  detect: () => true,
  classifyFile: () => null,
  extractRoutes: () => [],
};
