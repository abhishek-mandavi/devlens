import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { ThemeControl } from "@/components/theme-control";

export default function SignInPage() {
  return (
    <main className="min-h-screen bg-canvas px-5 py-6 text-fg">
      <header className="mx-auto flex max-w-5xl items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded bg-accent font-mono text-xs text-accent-fg">D</span>
          DevLens
        </Link>
        <ThemeControl />
      </header>
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-5xl place-items-center py-8">
        <Suspense fallback={<div className="text-sm text-fg-muted">Loading sign in…</div>}>
          <SignIn fallbackRedirectUrl="/" signUpFallbackRedirectUrl="/" />
        </Suspense>
      </div>
    </main>
  );
}
