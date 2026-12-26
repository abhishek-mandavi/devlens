"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useState, type FormEvent } from "react";

export function AnalyzeRepositoryForm() {
  const { isSignedIn, isLoaded, orgId } = useAuth();
  const router = useRouter();
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (!isLoaded) return;
    if (!isSignedIn) {
      const next = `/start?repositoryUrl=${encodeURIComponent(repositoryUrl)}`;
      router.push(`/sign-in?redirect_url=${encodeURIComponent(next)}`);
      return;
    }
    if (!orgId) {
      router.push(`/start?repositoryUrl=${encodeURIComponent(repositoryUrl)}`);
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/analyses", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ repositoryUrl }),
      });
      const result: unknown = await response.json();
      if (!response.ok || typeof result !== "object" || result === null || !("analysisId" in result) || typeof result.analysisId !== "string") {
        const error = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string"
          ? result.error
          : "The analysis could not be started.";
        setMessage(error);
        return;
      }
      router.push(`/analyses/${result.analysisId}/progress`);
    } catch {
      setMessage("Could not reach DevLens. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="border border-line bg-surface p-3 sm:p-4">
      <label htmlFor="repository-url" className="mb-2 block text-xs font-medium text-fg-muted">
        Analyze a public GitHub repository
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="repository-url"
          type="url"
          required
          inputMode="url"
          autoComplete="url"
          placeholder="https://github.com/owner/repository"
          value={repositoryUrl}
          onChange={(event) => setRepositoryUrl(event.target.value)}
          disabled={submitting}
          className="h-9 min-w-0 flex-1 border border-line bg-canvas px-3 font-mono text-xs text-fg outline-none placeholder:text-fg-muted focus:border-accent disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={submitting}
          className="h-9 shrink-0 border border-accent bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60"
        >
          {submitting ? "Starting…" : "Analyze repository"}
        </button>
      </div>
      {message && <p role="alert" className="mt-2 text-xs text-[var(--kind-3)]">{message}</p>}
      <p className="mt-2 text-[0.68rem] text-fg-muted">Public repositories only. Each repository is analyzed once.</p>
    </form>
  );
}
