"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";

/** Returns an existing membership or creates the user's first workspace. */
export async function ensureCurrentUserOrganization(): Promise<string> {
  const { userId, orgId } = await auth();
  if (!userId) throw new Error("Sign in before creating a workspace.");
  if (orgId) return orgId;

  const clerk = await clerkClient();
  const memberships = await clerk.users.getOrganizationMembershipList({
    userId,
    limit: 1,
  });
  const existingOrganizationId = memberships.data[0]?.organization.id;
  if (existingOrganizationId) return existingOrganizationId;

  const organization = await clerk.organizations.createOrganization({
    name: "My workspace",
    createdBy: userId,
  });
  return organization.id;
}
