"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { REVIEW_MAX } from "@/lib/reviews";

export type SaveWatchInput = {
  tmdbId: number;
  season: number;
  episode: number;
  watched: boolean;
  rating: number | null;
  review: string;
};

export type SaveWatchResult = { ok: true } | { ok: false; error: string };

const isNonNegInt = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

export async function saveEpisodeWatch(input: SaveWatchInput): Promise<SaveWatchResult> {
  const { tmdbId, season, episode, watched } = input;
  if (!isNonNegInt(tmdbId) || tmdbId === 0 || !isNonNegInt(season) || !isNonNegInt(episode)) {
    return { ok: false, error: "That episode can't be updated." };
  }
  const rating = input.rating ?? null;
  if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5)) {
    return { ok: false, error: "Ratings are 1 to 5 stars." };
  }
  const review = typeof input.review === "string" ? input.review.trim() : "";
  if (review.length > REVIEW_MAX) return { ok: false, error: `Reviews can be up to ${REVIEW_MAX} characters.` };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, error: "Please sign in again." };

  // One atomic call: marks/unmarks the episode and saves or clears your rating + review. RLS still applies.
  const { error } = await supabase.rpc("log_episode", {
    p_tmdb_id: tmdbId,
    p_season: season,
    p_episode: episode,
    p_watched: watched,
    p_rating: watched ? rating : null,
    p_review: watched ? review : "",
  });

  if (error) {
    console.error("[saveEpisodeWatch] failed:", error);
    return {
      ok: false,
      error: error.code === "23503" ? "That episode isn't in our listings." : "Couldn't save that. Try again?",
    };
  }

  revalidatePath(`/shows/${tmdbId}`);
  return { ok: true };
}

export type CatchUpResult = { ok: true; batchId: string; added: number } | { ok: false; error: string };

/** Marks every regular episode up to and including S{season}E{episode} watched (no ratings). */
export async function catchUpTo(tmdbId: number, season: number, episode: number): Promise<CatchUpResult> {
  if (!isNonNegInt(tmdbId) || tmdbId === 0 || !isNonNegInt(season) || season === 0 || !isNonNegInt(episode)) {
    return { ok: false, error: "Pick an episode from a regular season." };
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, error: "Please sign in again." };

  const { data, error } = await supabase.rpc("catch_up_to", { p_tmdb_id: tmdbId, p_season: season, p_episode: episode });
  if (error || !data) {
    console.error("[catchUpTo] failed:", error);
    return { ok: false, error: error?.code === "P0002" ? "That episode isn't in our listings." : "Couldn't catch you up. Try again?" };
  }
  revalidatePath(`/shows/${tmdbId}`);
  const { batch_id, added } = data as { batch_id: string; added: number };
  return { ok: true, batchId: batch_id, added };
}

/** Removes only the episodes one catch-up batch added (and that haven't been logged since). */
export async function undoCatchUp(tmdbId: number, batchId: string): Promise<SaveWatchResult> {
  if (!isNonNegInt(tmdbId) || !/^[0-9a-f-]{36}$/i.test(batchId)) return { ok: false, error: "Nothing to undo." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("undo_catch_up", { p_batch: batchId });
  if (error) {
    console.error("[undoCatchUp] failed:", error);
    return { ok: false, error: "Couldn't undo that. Try again?" };
  }
  revalidatePath(`/shows/${tmdbId}`);
  return { ok: true };
}
