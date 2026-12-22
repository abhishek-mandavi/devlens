"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useMemo, useRef, useState } from "react";

type Stage = "queued" | "fetching" | "selecting" | "parsing" | "storing" | "completed" | "failed";
type ProgressAnalysis = {
  id: string;
  status: "queued" | "running" | "completed" | "failed";
  stage: string;
  stage_message: string;
  failed_stage: string | null;
  error_message: string | null;
  commit_sha: string | null;
  project: { name: string; repository_url: string } | null;
};

const stages: readonly Stage[] = ["fetching", "selecting", "parsing", "storing", "completed"];

function isStage(stage: unknown): stage is Stage {
  return typeof stage === "string" && ["queued", ...stages, "failed"].includes(stage);
}

export function AnalysisProgress({ analysis }: { analysis: ProgressAnalysis }) {
  const { getToken } = useAuth();
  const router = useRouter();
  const [stage, setStage] = useState<Stage>(isStage(analysis.stage) ? analysis.stage : "queued");
  const [message, setMessage] = useState(analysis.stage_message);
  const [status, setStatus] = useState(analysis.status);
  const [errorMessage, setErrorMessage] = useState(analysis.error_message);
  const [connection, setConnection] = useState("Connecting to live updates");
  const eventsSeen = useRef(0);

  const supabase = useMemo<SupabaseClient>(() => createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    {
      accessToken: async () => {
        const token = await getToken();
        if (!token) throw new Error("Sign in to receive analysis updates.");
        return token;
      },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    },
  ), [getToken]);

  useEffect(() => {
    let active = true;
    const topic = `analysis:${analysis.id}:progress`;
    const channel = supabase.channel(topic, { config: { private: true } });

    channel.on("broadcast", { event: "progress" }, ({ payload }) => {
      eventsSeen.current += 1;
      const data: unknown = payload;
      if (typeof data !== "object" || data === null || !("stage" in data) || !isStage(data.stage)) return;
      setStage(data.stage);
      if ("message" in data && typeof data.message === "string") setMessage(data.message);
      if (data.stage === "failed") setStatus("failed");
      if (data.stage === "completed") setStatus("completed");
    });

    void (async () => {
      try {
        await supabase.realtime.setAuth();
        channel.subscribe((subscriptionStatus) => {
          if (!active) return;
          if (subscriptionStatus === "SUBSCRIBED") setConnection("Live updates connected");
          else if (subscriptionStatus === "CHANNEL_ERROR" || subscriptionStatus === "TIMED_OUT") {
            setConnection("Live updates unavailable");
          }
        });

        const eventCount = eventsSeen.current;
        const { data, error } = await supabase
          .from("analyses")
          .select("status,stage,stage_message,error_message")
          .eq("id", analysis.id)
          .maybeSingle();
        if (!active || error || !data || eventsSeen.current !== eventCount) return;
        if (isStage(data.stage)) setStage(data.stage);
        setMessage(data.stage_message);
        setStatus(data.status);
        setErrorMessage(data.error_message);
      } catch {
        if (active) setConnection("Live updates unavailable");
      }
    })();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [analysis.id, supabase]);

  const currentIndex = stages.indexOf(stage);
  const failed = status === "failed" || stage === "failed";
  const complete = status === "completed" || stage === "completed";

  useEffect(() => {
    if (complete) router.replace(`/analyses/${analysis.id}`);
  }, [analysis.id, complete, router]);

  return (
    <div className="border border-line bg-surface">
      <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-3">
        <div>
          <h2 className="text-sm font-medium">{failed ? "Analysis failed" : complete ? "Analysis complete" : "Building repository map"}</h2>
          <p className="mt-1 text-xs text-fg-muted">{connection}</p>
        </div>
        <span className={`size-2 mt-1 rounded-full ${failed ? "bg-[var(--kind-3)]" : complete ? "bg-incoming" : "bg-accent"}`} />
      </div>

      <ol className="divide-y divide-line">
        {stages.map((item, index) => {
          const itemIndex = index;
          const passed = complete || (!failed && currentIndex > itemIndex);
          const current = !failed && !complete && stage === item;
          const waiting = !passed && !current;
          return (
            <li key={item} className="flex items-center gap-3 px-4 py-3">
              <span className={`grid size-5 shrink-0 place-items-center rounded-full border font-mono text-[0.62rem] ${
                passed ? "border-incoming text-incoming" : current ? "border-accent text-accent" : "border-line text-fg-muted"
              }`} aria-hidden="true">
                {passed ? "✓" : current ? "·" : String(index + 1)}
              </span>
              <span className={`font-mono text-xs capitalize ${waiting ? "text-fg-muted" : "text-fg"}`}>{item}</span>
              {current && <span className="ml-auto truncate text-xs text-fg-muted">{message}</span>}
              {failed && analysis.failed_stage === item && <span className="ml-auto text-xs text-[var(--kind-3)]">Failed here</span>}
            </li>
          );
        })}
      </ol>

      {failed && (
        <div className="border-t border-line px-4 py-3">
          <p className="text-xs font-medium text-[var(--kind-3)]">{message}</p>
          {errorMessage && <p className="mt-1 break-words text-xs text-fg-muted">{errorMessage}</p>}
          {!analysis.failed_stage && <p className="mt-1 text-xs text-fg-muted">The run stopped without recording its failed stage. The dashboard will mark it stale.</p>}
        </div>
      )}
      {complete && (
        <div className="border-t border-line px-4 py-3 text-xs text-fg-muted">
          {analysis.commit_sha ? <span className="font-mono">Commit {analysis.commit_sha.slice(0, 7)}</span> : "Opening the repository map…"}
          <Link href={`/analyses/${analysis.id}`} className="ml-4 text-accent hover:underline">Open map</Link>
        </div>
      )}
    </div>
  );
}
