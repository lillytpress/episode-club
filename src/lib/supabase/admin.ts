import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/**
 * Server-only Supabase client using the SECRET key (bypasses RLS).
 * Only use it for trusted server work: writing the TMDB cache, dev-only test users.
 */
export function createAdminClient() {
  const { url } = supabaseEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) {
    throw new Error("Missing SUPABASE_SECRET_KEY in .env.local (Supabase → Project Settings → API Keys → Secret keys).");
  }
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
