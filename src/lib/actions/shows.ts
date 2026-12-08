"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { importShow } from "@/lib/tmdb";
import type { ShelfReason } from "@/lib/shelf";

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
  if (error?.code === "23505") {
    // Already in the club, or sitting on the "Watched together" shelf.
    const { data: existing } = await supabase
      .from("club_shows")
      .select("archived_at")
      .eq("club_id", clubId)
      .eq("tmdb_id", tmdbId)
      .maybeSingle();
    if (existing?.archived_at) {
      return { ok: false, error: "That one's on the Watched together shelf. The host can restore it." };
    }
    return { ok: true, alreadyAdded: true };
  }
  if (error) {
    console.error("[addShowToClub] insert failed:", error);
    return { ok: false, error: "Couldn't add it to the club. Try again?" };
  }

  revalidatePath(`/clubs/${clubId}`);
  return { ok: true };
}

export type ShelfResult = { ok: true } | { ok: false; error: string };

/**
 * Moves a show to the club's "Watched together" shelf, as finished or dropped.
 * RLS allows the host or whoever added it.
 */
export async function archiveClubShow(clubId: string, tmdbId: number, reason: ShelfReason): Promise<ShelfResult> {
  if (!UUID_RE.test(clubId) || !Number.isInteger(tmdbId) || tmdbId <= 0) return { ok: false, error: "That show can't be removed." };
  if (reason !== "finished" && reason !== "dropped") return { ok: false, error: "That show can't be removed." };
  const supabase = await createClient();
  if (reason === "finished") {
    // The database notes the latest aired season from the episodes cache, so make sure it's fresh
    // (skipped if refreshed in the last day). A TMDB hiccup shouldn't block finishing.
    await importShow(tmdbId).catch((err) => console.error("[archiveClubShow] refresh failed:", err));
  }
  const { data, error } = await supabase
    .from("club_shows")
    // The database stamps the real time, who did it, and (for finished shows) the season.
    .update({ archived_at: new Date().toISOString(), shelf_reason: reason })
    .eq("club_id", clubId)
    .eq("tmdb_id", tmdbId)
    .is("archived_at", null)
    .select("tmdb_id");
  if (error || !data?.length) {
    if (error) console.error("[archiveClubShow] failed:", error);
    return { ok: false, error: "Only the host or whoever added this show can remove it." };
  }
  revalidatePath(`/clubs/${clubId}`);
  revalidatePath(`/shows/${tmdbId}`);
  return { ok: true };
}

/** Puts an archived show back on the bill. RLS allows only the host. */
export async function restoreClubShow(clubId: string, tmdbId: number): Promise<ShelfResult> {
  if (!UUID_RE.test(clubId) || !Number.isInteger(tmdbId) || tmdbId <= 0) return { ok: false, error: "That show can't be restored." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_shows")
    .update({ archived_at: null })
    .eq("club_id", clubId)
    .eq("tmdb_id", tmdbId)
    .not("archived_at", "is", null)
    .select("tmdb_id");
  if (error || !data?.length) {
    if (error) console.error("[restoreClubShow] failed:", error);
    return { ok: false, error: "Only the club host can restore shows." };
  }
  // Back for a new season? Pull in its episodes (skipped if refreshed in the last day).
  await importShow(tmdbId).catch((err) => console.error("[restoreClubShow] refresh failed:", err));
  revalidatePath(`/clubs/${clubId}`);
  revalidatePath(`/shows/${tmdbId}`);
  return { ok: true };
}
