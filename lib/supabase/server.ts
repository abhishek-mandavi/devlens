import "server-only";

import { auth } from "@clerk/nextjs/server";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/** Creates a request-scoped client that forwards the active Clerk session JWT. */
export async function createSupabaseServerClient() {
  const clerkAuth = await auth();

  if (!clerkAuth.userId) {
    throw new Error("A signed-in Clerk session is required to access Supabase.");
  }
  if (!clerkAuth.orgId) {
    throw new Error("An active Clerk organization is required to access Supabase.");
  }

  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    accessToken: async () => {
      const token = await clerkAuth.getToken();
      if (!token) {
        throw new Error("Clerk did not return a session token for Supabase.");
      }
      return token;
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
