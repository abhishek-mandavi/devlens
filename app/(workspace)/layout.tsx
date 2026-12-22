import { ThemeControl } from "@/components/theme-control";
import {
  OrganizationSwitcher,
  Show,
  SignInButton,
  SignOutButton,
} from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";


// Everything inside the app renders within this shell, always under an
// active organization. No organization yet means first sign-in: /start
// resolves one before the workspace is shown.
export default async function WorkspaceLayout({ children }: LayoutProps<"/">) {
  const { orgId } = await auth();
  if (!orgId) redirect("/start");

  //const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-surface px-3">
        <span className="font-mono text-sm font-semibold tracking-tight">DevLens</span>
        <span className="text-line">/</span>
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-sm bg-[var(--kind-1)] font-mono text-xs text-white"
        >
          ▤
        </span>
        <OrganizationSwitcher
          hidePersonal
          afterSelectOrganizationUrl="/"
          afterCreateOrganizationUrl="/"
          afterLeaveOrganizationUrl="/start"
          appearance={{
            elements: {
              rootBox: "min-w-0",
              organizationSwitcherTrigger:
                "max-w-56 border-0 bg-transparent px-1.5 text-xs hover:bg-raised",
            },
          }}
        />
        <div className="ml-auto flex items-center gap-3">
          <ThemeControl />
          <Show when="signed-in">
            <SignOutButton>
              <button
                type="button"
                className="inline-flex h-8 items-center rounded border border-line bg-surface px-2.5 text-xs text-fg-muted transition-colors hover:border-accent hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Sign out
              </button>
            </SignOutButton>
          </Show>
          <Show when="signed-out">
            <SignInButton>
              <button
                type="button"
                className="inline-flex h-8 items-center rounded border border-line bg-surface px-2.5 text-xs text-fg-muted transition-colors hover:border-accent hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Sign in
              </button>
            </SignInButton>
          </Show>
        </div>
      </header>
      <main className="min-h-0 flex-1">{children}</main>
    </div>
  );
}




// import { Suspense } from "react";
// import { auth } from "@clerk/nextjs/server";
// import { OrganizationBootstrap } from "@/components/organization-bootstrap";
// import { WorkspaceHeader } from "@/components/workspace-header";

// async function WorkspaceContent({ children }: { children: React.ReactNode }) {
//   const { orgId, orgSlug } = await auth();

//   return (
//     <div className="min-h-screen bg-canvas text-fg">
//       <OrganizationBootstrap />
//       <WorkspaceHeader organization={orgId ? orgSlug ?? "workspace" : null} />
//       <main>{children}</main>
//     </div>
//   );
// }

// export default function WorkspaceLayout({ children }: LayoutProps<"/">) {
//   return (
//     <Suspense
//       fallback={<div className="min-h-screen bg-canvas p-6 text-sm text-fg-muted">Loading workspace…</div>}
//     >
//       <WorkspaceContent>{children}</WorkspaceContent>
//     </Suspense>
//   );
// }


