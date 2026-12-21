import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { OrganizationBootstrap } from "@/components/organization-bootstrap";
import { WorkspaceHeader } from "@/components/workspace-header";

async function WorkspaceContent({ children }: { children: React.ReactNode }) {
  const { orgId, orgSlug } = await auth();

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <OrganizationBootstrap />
      <WorkspaceHeader organization={orgId ? orgSlug ?? "workspace" : null} />
      <main>{children}</main>
    </div>
  );
}

export default function WorkspaceLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-canvas p-6 text-sm text-fg-muted">Loading workspace…</div>}
    >
      <WorkspaceContent>{children}</WorkspaceContent>
    </Suspense>
  );
}
