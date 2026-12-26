"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function ContinueAnalysis({ repositoryUrl }: { repositoryUrl: string }) {
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    fetch("/api/analyses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ repositoryUrl }),
    })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok || typeof result !== "object" || result === null || !("analysisId" in result) || typeof result.analysisId !== "string") {
          const message = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string"
            ? result.error
            : "The analysis could not be started.";
          throw new Error(message);
        }
        router.replace(`/analyses/${result.analysisId}/progress`);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "The analysis could not be started."));
  }, [repositoryUrl, router]);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6">
      <p className="font-mono text-[0.68rem] uppercase tracking-widest text-fg-muted">Starting analysis</p>
      <h1 className="mt-3 text-2xl font-medium tracking-tight">{error ? "Couldn’t start this repository" : "Preparing your repository map…"}</h1>
      <p className="mt-3 break-all font-mono text-xs text-fg-muted">{repositoryUrl}</p>
      {error ? <><p role="alert" className="mt-5 text-sm text-[var(--kind-3)]">{error}</p><a className="mt-5 w-fit text-sm text-accent underline underline-offset-4" href="/home">Continue to your workspace</a></> : <p className="mt-5 text-sm text-fg-muted">Your analysis will open as soon as it starts.</p>}
    </main>
  );
}
