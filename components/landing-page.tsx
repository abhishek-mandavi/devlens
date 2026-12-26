import Link from "next/link";
import { AnalyzeRepositoryForm } from "@/components/analyze-repository-form";
import { ThemeControl } from "@/components/theme-control";

function MapIllustration() {
  return (
    <svg viewBox="0 0 520 340" role="img" aria-label="A diagram of connected code modules" className="landing-map h-auto w-full">
      <path d="M121 91 250 67M121 91l12 154m117-178 135 67m-135-67 3 181m135-114-3 123m-135-9 138 9m-138-9 142-183" />
      <rect x="48" y="64" width="146" height="56" rx="2" />
      <rect x="211" y="38" width="116" height="58" rx="2" />
      <rect x="355" y="116" width="116" height="58" rx="2" />
      <rect x="73" y="218" width="116" height="58" rx="2" />
      <rect x="208" y="218" width="116" height="58" rx="2" />
      <rect x="354" y="218" width="116" height="58" rx="2" />
      <circle cx="121" cy="91" r="4" /><circle cx="269" cy="67" r="4" />
      <circle cx="413" cy="145" r="4" /><circle cx="131" cy="247" r="4" />
      <circle cx="266" cy="247" r="4" /><circle cx="412" cy="247" r="4" />
      <path className="landing-map-detail" d="M65 83h37m-37 12h72m-55 12h50m61-54h50m-50 13h77m-77 13h43m99 49h45m-45 13h64m-64 13h34M91 241h25m-25 12h65m-65 12h42m84-24h41m-41 12h68m-68 12h35m76-24h41m-41 12h66m-66 12h38" />
    </svg>
  );
}

function FlowIllustration() {
  return (
    <svg viewBox="0 0 520 290" role="img" aria-label="Source files resolving into a dependency graph" className="landing-flow h-auto w-full">
      <rect x="24" y="37" width="134" height="50" rx="2" /><rect x="24" y="120" width="134" height="50" rx="2" /><rect x="24" y="203" width="134" height="50" rx="2" />
      <path d="M158 62h74m-74 83h74m-74 83h74M232 62v166m0-83h80m0 0 72-64m-72 64 72 64" />
      <rect x="312" y="120" width="90" height="50" rx="2" /><rect x="374" y="42" width="122" height="45" rx="2" /><rect x="374" y="203" width="122" height="45" rx="2" />
      <path className="landing-flow-detail" d="M43 56h68m-68 12h91m-91 71h54m-54 12h82m-82 12h65m-65 71h74m-74 12h91M329 138h55m-55 14h40m30-98h58m-58 13h81m-81 13h38m-38 131h72m-72 13h51" />
      <circle cx="232" cy="145" r="5" />
    </svg>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas text-fg">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1140px] items-center gap-3 px-6">
          <span aria-hidden="true" className="grid size-7 place-items-center rounded-sm bg-[var(--kind-1)] font-mono text-xs text-white">⌑</span>
          <span className="font-mono text-sm font-semibold tracking-tight">DevLens</span>
          <div className="ml-auto flex items-center gap-3">
            <ThemeControl />
            <Link href="/sign-in" className="inline-flex h-8 items-center border border-line bg-surface px-3 text-xs text-fg-muted hover:border-accent hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Sign in <span aria-hidden="true" className="ml-2 text-accent">↗</span></Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1140px] px-6">
        <section className="landing-hero grid min-h-[calc(100svh-3.5rem)] items-center gap-12 py-20 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
          <div className="max-w-xl">
            <p className="mb-6 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-fg-muted">See how the code connects</p>
            <h1 className="max-w-[12ch] text-[clamp(2.8rem,6.4vw,5.7rem)] font-semibold leading-[1.02] tracking-[-0.065em]">A map of the code you shipped.</h1>
            <p className="mt-7 max-w-[46ch] text-sm leading-6 text-fg-muted sm:text-base sm:leading-7">Follow real imports through a repository and see what depends on what. The map comes from parsing the code, so every line has a source.</p>
            <div className="mt-9 max-w-[42rem]"><AnalyzeRepositoryForm /></div>
          </div>
          <div className="landing-figure min-w-0 border border-line bg-surface p-4 sm:p-7"><MapIllustration /><div className="mt-4 flex items-center gap-2 border-t border-line pt-3 font-mono text-[0.62rem] text-fg-muted"><span className="size-1.5 rounded-full bg-incoming" /> resolved import <span className="ml-auto">source → dependency</span></div></div>
        </section>

        <section className="landing-section grid gap-12 border-t border-line py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div><p className="mb-4 font-mono text-[0.65rem] uppercase tracking-widest text-fg-muted">01 / What it does</p><h2 className="max-w-[13ch] text-4xl font-medium leading-[1.08] tracking-[-0.05em] sm:text-5xl">Make structure visible.</h2></div>
          <div className="grid gap-10 sm:grid-cols-2 sm:gap-12"><p className="max-w-[46ch] text-sm leading-6 text-fg-muted">Folders fold into a map. Open one to see its files, then select a file to follow what it imports and what imports it.</p><p className="max-w-[46ch] text-sm leading-6 text-fg-muted">Trace the paths around a change, inspect repository coverage, and ask for an explanation grounded in a file and its real neighbours.</p></div>
        </section>

        <section className="landing-section grid items-center gap-12 border-t border-line py-24 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <div><p className="mb-4 font-mono text-[0.65rem] uppercase tracking-widest text-fg-muted">02 / How it works</p><h2 className="max-w-[13ch] text-4xl font-medium leading-[1.08] tracking-[-0.05em] sm:text-5xl">Parsed first. Explained second.</h2><p className="mt-6 max-w-[46ch] text-sm leading-6 text-fg-muted">A parser resolves imports to files. Graph calculations follow those edges. AI can explain what the map found, but never decides what connects.</p></div>
          <div className="landing-figure border border-line bg-surface p-4 sm:p-7"><FlowIllustration /><div className="mt-3 border-t border-line pt-3 font-mono text-[0.62rem] text-fg-muted">source files <span className="px-2 text-accent">→</span> resolved edges <span className="px-2 text-accent">→</span> map</div></div>
        </section>

        <section className="landing-section border-t border-line py-24">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20"><div><p className="mb-4 font-mono text-[0.65rem] uppercase tracking-widest text-fg-muted">03 / Frameworks</p><h2 className="max-w-[13ch] text-4xl font-medium leading-[1.08] tracking-[-0.05em] sm:text-5xl">Made for the JavaScript ecosystem.</h2></div><div><p className="max-w-[46ch] text-sm leading-6 text-fg-muted">Import maps cover TypeScript and JavaScript. Framework adapters identify routes where syntax makes the full route recoverable.</p><div className="mt-8 grid grid-cols-2 border-l border-t border-line sm:grid-cols-4">{["TypeScript", "JavaScript", "Next.js", "React", "NestJS", "Express"].map((name) => <div key={name} className="border-b border-r border-line px-3 py-4 font-mono text-xs text-fg">{name}</div>)}</div></div></div>
        </section>

        <section className="landing-section border-t border-line py-24">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20"><div><p className="mb-4 font-mono text-[0.65rem] uppercase tracking-widest text-fg-muted">04 / What it leaves out</p><h2 className="max-w-[13ch] text-4xl font-medium leading-[1.08] tracking-[-0.05em] sm:text-5xl">A map, not a verdict.</h2></div><div><p className="max-w-[46ch] text-sm leading-6 text-fg-muted">No scores or code review. No guessed links, private repositories, or languages the parser can’t resolve. If an edge can’t be proven from the code, it isn’t drawn.</p><p className="mt-5 max-w-[46ch] text-sm leading-6 text-fg-muted">That boundary keeps the map useful: you can inspect where each connection came from, and see what the parser skipped.</p></div></div>
        </section>
      </main>
      <footer className="border-t border-line"><div className="mx-auto flex max-w-[1140px] items-center justify-between px-6 py-7 text-[0.68rem] text-fg-muted"><span className="font-mono">DevLens</span><span>Understand the shape of what you ship.</span></div></footer>
    </div>
  );
}
