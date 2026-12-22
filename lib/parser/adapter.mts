import type { FrameworkAdapter } from "./types.mts";

/** Framework knowledge is provided through this boundary; the fallback adds none. */
export const fallbackAdapter: FrameworkAdapter = {
  name: "fallback",
  classifyFile: () => null,
};
