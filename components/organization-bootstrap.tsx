"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth, useOrganizationList } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { ensureCurrentUserOrganization } from "@/app/actions/organizations";

/** Selects a just-created or invitation-provided membership when no org is active. */
export function OrganizationBootstrap() {
  const { isLoaded: authLoaded, isSignedIn, orgId } = useAuth();
  const { isLoaded: membershipsLoaded, userMemberships, setActive } = useOrganizationList({
    userMemberships: { initialPage: 1, pageSize: 1 },
  });
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoaded || !isSignedIn || orgId || !membershipsLoaded || !setActive || started.current) return;
    started.current = true;

    void (async () => {
      try {
        const organizationId =
          userMemberships.data?.[0]?.organization.id ?? await ensureCurrentUserOrganization();
        await setActive({ organization: organizationId });
        router.refresh();
      } catch {
        setError("We couldn't prepare your organization workspace. Refresh to try again.");
        started.current = false;
      }
    })();
  }, [authLoaded, isSignedIn, orgId, membershipsLoaded, userMemberships.data, setActive, router]);

  return error ? (
    <p role="alert" className="border-b border-line bg-surface px-4 py-2 text-center text-xs text-fg-muted">
      {error}
    </p>
  ) : null;
}
