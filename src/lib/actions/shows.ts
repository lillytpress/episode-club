"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { importShow } from "@/lib/tmdb";

export type AddShowResult = { ok: true; alreadyAdded?: boolean } | { ok: false; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function addShowToClub(clubId: string, tmdbId: number): Promise<AddShowResult> {
  if (!UUID_RE.test(clubId) || !Number.isInteger(tmdbId) || tmdbId <= 0) {
    return { ok: false, error: "That show can't be added." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, error: "Please sign in again." };

  // RLS: only members can see the club. Check before spending TMDB calls.
  const { data: club } = await supabase.from("clubs").select("id").eq("id", clubId).maybeSingle();
  if (!club) return { ok: false, error: "You're not in that club." };

  try {
    await importShow(tmdbId);
  } catch (err) {
    console.error("[addShowToClub] import failed:", err);
    return { ok: false, error: "Couldn't load that show from TMDB. Try again?" };
  }

  const { error } = await supabase.from("club_shows").insert({ club_id: clubId, tmdb_id: tmdbId, added_by: userId });
  if (error?.code === "23505") return { ok: true, alreadyAdded: true };
  if (error) {
    console.error("[addShowToClub] insert failed:", error);
    return { ok: false, error: "Couldn't add it to the club. Try again?" };
  }

  revalidatePath(`/clubs/${clubId}`);
  return { ok: true };
}
