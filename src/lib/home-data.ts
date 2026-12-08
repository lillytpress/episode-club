import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { episodeKey, type EpisodeRef } from "./progress";
import type { HomeClub, HomeWatch } from "./home-feed";

type Profile = { display_name: string | null; avatar_emoji: string } | null;
type ClubRow = {
  id: string;
  name: string;
  emoji: string;
  club_members: { user_id: string; joined_at: string; profiles: Profile }[];
  club_shows: {
    tmdb_id: number;
    added_by: string | null; // null: added by someone who deleted their account
    added_at: string;
    archived_at: string | null;
    shows: { name: string; poster_path: string | null } | null;
  }[];
};
type WatchRow = {
  user_id: string;
  tmdb_id: number;
  season_number: number;
  episode_number: number;
  watched_at: string;
  catch_up_batch: string | null;
};
type RatingRow = { user_id: string; tmdb_id: number; season_number: number; episode_number: number; rating: number };

export type Person = { name: string; avatar: string | null };
export type ShowInfo = { name: string; poster: string | null };

const PAGE = 1000; // PostgREST's default max rows per request

async function readAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

/**
 * Everything Home and Clubs show, read through RLS (only your clubs; only ratings you've unlocked).
 * Review text is never selected, so nothing here can spoil. Pass `full: false` to skip the episode
 * listings and ratings when you only need the club cards.
 */
export async function loadClubData(supabase: SupabaseClient, { full = true }: { full?: boolean } = {}) {
  const { data: clubRows } = await supabase
    .from("clubs")
    .select(
      "id, name, emoji, club_members(user_id, joined_at, profiles(display_name, avatar_emoji)), club_shows(tmdb_id, added_by, added_at, archived_at, shows(name, poster_path))",
    )
    .order("created_at", { ascending: false })
    .returns<ClubRow[]>();
  const rows = clubRows ?? [];

  const people = new Map<string, Person>();
  const shows = new Map<number, ShowInfo>();
  for (const c of rows) {
    for (const m of c.club_members)
      people.set(m.user_id, { name: m.profiles?.display_name ?? "New friend", avatar: m.profiles?.avatar_emoji ?? null });
    for (const s of c.club_shows) if (s.shows) shows.set(s.tmdb_id, { name: s.shows.name, poster: s.shows.poster_path });
  }

  const clubs: (HomeClub & { emoji: string })[] = rows.map((c) => ({
    id: c.id,
    name: c.name,
    emoji: c.emoji,
    members: c.club_members.map((m) => ({ id: m.user_id, name: people.get(m.user_id)!.name, joinedAt: m.joined_at })),
    shows: c.club_shows
      .filter((s) => !s.archived_at && s.shows)
      .sort((a, b) => b.added_at.localeCompare(a.added_at))
      .map((s) => ({ tmdbId: s.tmdb_id, name: s.shows!.name, addedBy: s.added_by, addedAt: s.added_at })),
  }));

  const tmdbIds = [...new Set(clubs.flatMap((c) => c.shows.map((s) => s.tmdbId)))];
  const memberIds = [...people.keys()];

  const [episodeRows, watchRows, ratingRows] = tmdbIds.length
    ? await Promise.all([
        full
          ? readAll<EpisodeRef & { tmdb_id: number }>((from, to) =>
              supabase
                .from("episodes")
                .select("tmdb_id, season_number, episode_number")
                .in("tmdb_id", tmdbIds)
                .gt("season_number", 0)
                .order("tmdb_id")
                .order("season_number")
                .order("episode_number")
                .range(from, to),
            )
          : [],
        readAll<WatchRow>((from, to) =>
          supabase
            .from("episode_watches")
            .select("user_id, tmdb_id, season_number, episode_number, watched_at, catch_up_batch")
            .in("tmdb_id", tmdbIds)
            .in("user_id", memberIds)
            .order("user_id")
            .order("tmdb_id")
            .order("season_number")
            .order("episode_number")
            .range(from, to),
        ),
        full
          ? supabase
              .from("episode_reviews")
              .select("user_id, tmdb_id, season_number, episode_number, rating")
              .in("tmdb_id", tmdbIds)
              .in("user_id", memberIds)
              .not("rating", "is", null)
              .order("updated_at", { ascending: false })
              .limit(500)
              .returns<RatingRow[]>()
              .then((r) => r.data ?? [])
          : [],
      ])
    : [[], [], []];

  const episodes = new Map<number, EpisodeRef[]>();
  for (const e of episodeRows) {
    const list = episodes.get(e.tmdb_id);
    if (list) list.push(e);
    else episodes.set(e.tmdb_id, [e]);
  }
  const watches: HomeWatch[] = watchRows.map((w) => ({
    userId: w.user_id,
    tmdbId: w.tmdb_id,
    season_number: w.season_number,
    episode_number: w.episode_number,
    watchedAt: w.watched_at,
    catchUpBatch: w.catch_up_batch,
  }));
  const ratings = new Map(ratingRows.map((r) => [`${r.user_id}:${r.tmdb_id}:${episodeKey(r)}`, r.rating]));

  return { clubs, people, shows, episodes, watches, ratings };
}
