import { Suspense } from "react";
import { OrganizationProfile } from "@clerk/nextjs";

export default function OrganizationSettingsPage() {
  return (
    <main className="min-h-[calc(100vh-4rem)] p-5 md:p-8">
      <div className="mx-auto max-w-4xl">
        <p className="mb-4 font-mono text-xs text-fg-muted">WORKSPACE / MEMBERS</p>
        <Suspense fallback={<div className="rounded border border-line bg-surface p-6 text-sm text-fg-muted">Loading organization…</div>}>
          <OrganizationProfile />
        </Suspense>
      </div>
    </main>
  );
}
