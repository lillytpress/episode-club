// Pure TMDB → database mapping helpers (no imports, so they're unit-testable with plain `node --test`).

export type TmdbSearchResult = {
  id: number;
  name: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
};

export type TmdbSeasonSummary = {
  season_number: number;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  air_date?: string | null;
  episode_count?: number;
};

export type TmdbEpisode = {
  episode_number: number;
  season_number: number;
  name?: string;
  overview?: string;
  air_date?: string | null;
  runtime?: number | null;
  still_path?: string | null;
};

export type TmdbShowDetails = {
  id: number;
  name: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  first_air_date?: string | null;
  status?: string;
  number_of_seasons?: number;
  number_of_episodes?: number;
  seasons?: TmdbSeasonSummary[];
};

export type TmdbSeasonDetails = TmdbSeasonSummary & { episodes?: TmdbEpisode[] };

/** TMDB sometimes sends "" for unknown dates; Postgres needs null. */
export function toDate(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

/** append_to_response accepts at most 20 items, so fetch seasons in groups of 20. */
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function mapShow(d: TmdbShowDetails) {
  return {
    tmdb_id: d.id,
    name: d.name,
    original_name: d.original_name ?? null,
    overview: d.overview || null,
    poster_path: d.poster_path ?? null,
    backdrop_path: d.backdrop_path ?? null,
    first_air_date: toDate(d.first_air_date),
    status: d.status ?? null,
    number_of_seasons: d.number_of_seasons ?? 0,
    number_of_episodes: d.number_of_episodes ?? 0,
    refreshed_at: new Date().toISOString(),
  };
}

export function mapSeason(tmdbId: number, s: TmdbSeasonDetails) {
  return {
    tmdb_id: tmdbId,
    season_number: s.season_number,
    name: s.name ?? "",
    overview: s.overview || null,
    poster_path: s.poster_path ?? null,
    air_date: toDate(s.air_date),
    episode_count: s.episodes?.length ?? s.episode_count ?? 0,
  };
}

export function mapEpisodes(tmdbId: number, s: TmdbSeasonDetails) {
  // De-dupe by episode number (TMDB data occasionally repeats one) so the upsert never conflicts with itself.
  const byNumber = new Map<number, TmdbEpisode>();
  for (const e of s.episodes ?? []) byNumber.set(e.episode_number, e);
  return [...byNumber.values()].map((e) => ({
    tmdb_id: tmdbId,
    season_number: s.season_number,
    episode_number: e.episode_number,
    name: e.name ?? "",
    overview: e.overview || null,
    air_date: toDate(e.air_date),
    runtime: e.runtime ?? null,
    still_path: e.still_path ?? null,
  }));
}

export function mapSearchResult(r: TmdbSearchResult) {
  return {
    id: r.id,
    name: r.name,
    year: r.first_air_date?.slice(0, 4) || null,
    poster_path: r.poster_path ?? null,
    overview: r.overview ?? "",
  };
}

export type ShowSearchHit = ReturnType<typeof mapSearchResult>;

/** Safe to call anywhere (client or server): poster images are public URLs, no token involved. */
export function posterUrl(path: string | null | undefined, size: "w185" | "w342" | "w500" = "w342") {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}
