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
