// "Watched together" shelf: finished vs. dropped, the "That's a wrap" nudge, and new-season flags.
// Pure functions (no server or browser imports), so they're unit-tested and safe anywhere.

export type ShelfReason = "finished" | "dropped";

type Episode = { season_number: number; episode_number: number; air_date: string | null };

const key = (e: { season_number: number; episode_number: number }) => `${e.season_number}-${e.episode_number}`;

/** TMDB statuses that mean no more episodes are coming. */
const ENDED = new Set(["Ended", "Canceled", "Cancelled"]);
export const hasEnded = (status: string | null | undefined) => !!status && ENDED.has(status);

/**
 * Has every member logged every episode that has aired? Specials (season 0) and episodes with no
 * air date don't count. False when nothing has aired yet or the club has no members.
 */
export function everyoneCaughtUp(episodes: Episode[], memberWatched: string[][], today: string): boolean {
  const aired = episodes.filter((e) => e.season_number > 0 && !!e.air_date && e.air_date <= today).map(key);
  if (!aired.length || !memberWatched.length) return false;
  return memberWatched.every((watched) => {
    const set = new Set(watched);
    return aired.every((k) => set.has(k));
  });
}

export type SeasonStatus = { lastAiredSeason: number | null; next: { season: number; airDate: string | null } | null };
export type NewSeason = { season: number; airDate: string | null; aired: boolean };

/**
 * A season the club hasn't seen since they finished. "Aired" wins over "coming": if season 5 is out
 * and season 6 is announced, the badge is about season 5.
 */
export function newSeasonSince(finishedSeason: number | null, status: SeasonStatus | null): NewSeason | null {
  if (finishedSeason == null || !status) return null;
  if (status.lastAiredSeason != null && status.lastAiredSeason > finishedSeason) {
    return { season: status.lastAiredSeason, airDate: null, aired: true };
  }
  if (status.next && status.next.season > finishedSeason) {
    return { season: status.next.season, airDate: status.next.airDate, aired: false };
  }
  return null;
}

/** The club's average episode rating (one decimal), or null with no ratings. */
export function averageRating(ratings: (number | null)[]): number | null {
  const rated = ratings.filter((r): r is number => typeof r === "number");
  if (!rated.length) return null;
  return Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10;
}
