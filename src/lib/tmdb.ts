import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  chunk,
  mapEpisodes,
  mapSearchResult,
  mapSeason,
  mapShow,
  type TmdbSearchResult,
  type TmdbSeasonDetails,
  type TmdbShowDetails,
} from "./tmdb-map";
import type { SeasonStatus } from "./shelf";

const TMDB_API = "https://api.themoviedb.org/3";
const CACHE_HOURS = 24;

export class TmdbError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

/** All TMDB calls go through here, so the read token only ever exists on the server. */
async function tmdbFetch<T>(path: string, params: Record<string, string> = {}, revalidateSeconds = 0): Promise<T> {
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) throw new TmdbError("Missing TMDB_READ_TOKEN in .env.local.", 500);

  const url = new URL(TMDB_API + path);
  for (const [k, v] of Object.entries({ language: "en-US", ...params })) url.searchParams.set(k, v);

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    ...(revalidateSeconds ? { next: { revalidate: revalidateSeconds } } : { cache: "no-store" as const }),
  });
  if (!res.ok) {
    throw new TmdbError(`TMDB ${res.status} for ${path}`, res.status === 401 ? 500 : res.status);
  }
  return res.json() as Promise<T>;
}

export async function searchShows(query: string) {
  const data = await tmdbFetch<{ results: TmdbSearchResult[] }>(
    "/search/tv",
    { query, include_adult: "false", page: "1" },
    60 * 60, // identical searches are cached for an hour
  );
  return data.results.slice(0, 20).map(mapSearchResult);
}

/**
 * Makes sure the show, every season, and every episode are in the database.
 * Skips TMDB entirely if the show was refreshed in the last 24h.
 */
export async function importShow(tmdbId: number) {
  const admin = createAdminClient();

  const { data: cached } = await admin.from("shows").select("refreshed_at").eq("tmdb_id", tmdbId).maybeSingle();
  if (cached && Date.now() - new Date(cached.refreshed_at).getTime() < CACHE_HOURS * 3600_000) return;

  const details = await tmdbFetch<TmdbShowDetails>(`/tv/${tmdbId}`);
  const seasonNumbers = (details.seasons ?? []).map((s) => s.season_number);

  // Fetch full seasons (with episodes) 20 at a time via append_to_response.
  const seasons: TmdbSeasonDetails[] = [];
  for (const group of chunk(seasonNumbers, 20)) {
    const appended = await tmdbFetch<Record<string, unknown>>(`/tv/${tmdbId}`, {
      append_to_response: group.map((n) => `season/${n}`).join(","),
    });
    for (const n of group) {
      const season = appended[`season/${n}`] as TmdbSeasonDetails | undefined;
      // Fall back to the summary if TMDB couldn't return a season's details.
      seasons.push(season ?? details.seasons!.find((s) => s.season_number === n)!);
    }
  }

  const write = async (table: string, rows: object[], onConflict: string) => {
    for (const batch of chunk(rows, 500)) {
      const { error } = await admin.from(table).upsert(batch, { onConflict });
      if (error) throw new Error(`Saving ${table} failed: ${error.message}`);
    }
  };

  // Mark refreshed_at last-ish: if a later step fails, the next add retries the import.
  const show = mapShow(details);
  await write("shows", [{ ...show, refreshed_at: new Date(0).toISOString() }], "tmdb_id");
  await write("seasons", seasons.map((s) => mapSeason(tmdbId, s)), "tmdb_id,season_number");
  await write("episodes", seasons.flatMap((s) => mapEpisodes(tmdbId, s)), "tmdb_id,season_number,episode_number");
  await write("shows", [show], "tmdb_id");
}

type TmdbMixtapeDetails = {
  name: string;
  overview?: string;
  genres?: { name: string }[];
  first_air_date?: string | null;
  last_air_date?: string | null;
  in_production?: boolean;
  aggregate_credits?: { cast?: { order?: number; roles?: { character?: string }[] }[] };
};

/** How many top-billed cast members' character names the mixtape spoiler filter blocks. */
const MIXTAPE_CAST = 40;

/**
 * Series-level facts for Show Mixtape (no season or episode data) plus top-billed character names
 * for the server-side spoiler filter. One TMDB call, cached for a day.
 */
export async function getShowForMixtape(tmdbId: number) {
  const d = await tmdbFetch<TmdbMixtapeDetails>(`/tv/${tmdbId}`, { append_to_response: "aggregate_credits" }, CACHE_HOURS * 3600);
  const cast = [...(d.aggregate_credits?.cast ?? [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999)).slice(0, MIXTAPE_CAST);
  return {
    name: d.name,
    overview: d.overview?.trim() || null,
    genres: (d.genres ?? []).map((g) => g.name).filter(Boolean),
    firstAirDate: d.first_air_date || null,
    lastAirDate: d.last_air_date || null,
    ongoing: !!d.in_production,
    characters: cast.flatMap((c) => (c.roles ?? []).map((r) => r.character ?? "")).filter(Boolean),
  };
}

type TmdbSeasonStatus = {
  last_episode_to_air?: { season_number?: number } | null;
  next_episode_to_air?: { season_number?: number; air_date?: string | null } | null;
};

/**
 * For finished shows on the shelf: the latest season that has aired and the next episode coming, so
 * the club page can flag a new season. One small TMDB call, cached for 12 hours. Null if TMDB fails.
 */
export async function getSeasonStatus(tmdbId: number): Promise<SeasonStatus | null> {
  try {
    const d = await tmdbFetch<TmdbSeasonStatus>(`/tv/${tmdbId}`, {}, 12 * 3600);
    const next = d.next_episode_to_air;
    return {
      lastAiredSeason: d.last_episode_to_air?.season_number ?? null,
      next: next?.season_number != null ? { season: next.season_number, airDate: next.air_date || null } : null,
    };
  } catch (err) {
    console.error(`[getSeasonStatus] ${tmdbId}:`, err);
    return null;
  }
}
