import Link from "next/link";
import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";
import { ThemeControl } from "@/components/theme-control";

export function WorkspaceHeader({ organization }: { organization: string | null }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-canvas/95 px-4 backdrop-blur md:px-6">
      <div className="flex min-w-0 items-center gap-5">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded bg-accent font-mono text-xs text-accent-fg">D</span>
          <span>DevLens</span>
        </Link>
        <span className="hidden h-5 w-px bg-line sm:block" />
        {organization ? (
          <OrganizationSwitcher
            hidePersonal
            afterSelectOrganizationUrl="/"
            afterCreateOrganizationUrl="/"
            appearance={{
              elements: {
                rootBox: "min-w-0",
                organizationSwitcherTrigger: "max-w-56 border-0 bg-transparent px-2 text-xs hover:bg-raised",
              },
            }}
          />
        ) : (
          <span className="truncate text-xs text-fg-muted">Preparing workspace</span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {organization && (
          <Link
            href="/organization"
            className="hidden h-8 items-center rounded px-2.5 text-xs text-fg-muted hover:bg-raised hover:text-fg sm:inline-flex"
          >
            Members
          </Link>
        )}
        <ThemeControl />
        <UserButton />
      </div>
    </header>
  );
}
