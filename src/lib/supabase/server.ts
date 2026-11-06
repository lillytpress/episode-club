import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseEnv } from "./env";

export async function createClient() {
  const cookieStore = await cookies(); // first, so pages are treated as dynamic (never prerendered)
  const { url, key } = supabaseEnv();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The proxy refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_emoji: string;
};

/** Verified user id + profile for the current request, or null if signed out. Deduped per request. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_emoji")
    .eq("id", userId)
    .maybeSingle<Profile>();
  if (error) console.error("[getSession] profile read failed:", error);

  return { supabase, userId, email: data.claims.email as string | undefined, profile };
});

/** For pages that need a signed-in user with a finished profile. */
export async function requireProfile() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.profile?.display_name) redirect("/onboarding");
  return { ...session, profile: session.profile as Profile & { display_name: string } };
}
