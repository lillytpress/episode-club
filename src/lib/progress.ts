// Pure watch-progress helpers (no imports, so they're unit-testable with plain `node --test`).

export type EpisodeRef = { season_number: number; episode_number: number };

export const episodeKey = (e: EpisodeRef) => `${e.season_number}-${e.episode_number}`;

export const episodeLabel = (e: EpisodeRef) => `S${e.season_number} E${e.episode_number}`;

const byOrder = (a: EpisodeRef, b: EpisodeRef) =>
  a.season_number - b.season_number || a.episode_number - b.episode_number;

export type Progress = {
  total: number;
  watched: number;
  left: number;
  /** The episode to watch next, or null when caught up (or the show has no episodes). */
  next: EpisodeRef | null;
  /** The furthest episode watched, in show order, or null if none. */
  furthest: EpisodeRef | null;
};

/**
 * Progress over the regular seasons (Specials / season 0 don't count).
 * "Next" is the first unwatched episode after the furthest one you've watched,
 * falling back to the earliest unwatched episode if you've seen the finale but skipped some.
 */
export function computeProgress(episodes: EpisodeRef[], watchedKeys: ReadonlySet<string>): Progress {
  const regular = episodes.filter((e) => e.season_number > 0).sort(byOrder);
  let watched = 0;
  let lastWatched = -1;
  regular.forEach((e, i) => {
    if (watchedKeys.has(episodeKey(e))) {
      watched++;
      lastWatched = i;
    }
  });

  const unwatched = (e: EpisodeRef) => !watchedKeys.has(episodeKey(e));
  const next = regular.slice(lastWatched + 1).find(unwatched) ?? regular.find(unwatched) ?? null;

  return {
    total: regular.length,
    watched,
    left: regular.length - watched,
    next,
    furthest: lastWatched >= 0 ? regular[lastWatched] : null,
  };
}

// ── Club race ───────────────────────────────────────────────

export type Racer = { id: string; name: string; watchedKeys: ReadonlySet<string> };
export type Standing = { id: string; name: string; progress: Progress; percent: number };

export type RaceSummary =
  | { kind: "solo" } // only one member
  | { kind: "not-started" } // nobody has logged anything
  | { kind: "same-page"; episode: EpisodeRef } // everyone's latest logged episode is the same one
  | { kind: "ahead"; leader: string; trailer: string; gap: number }
  | { kind: "level"; watched: number }; // same count, different spots

/** Members sorted furthest-along first (ties broken by name, so the order is stable). */
export function raceStandings(episodes: EpisodeRef[], racers: Racer[]): Standing[] {
  return racers
    .map((r) => {
      const progress = computeProgress(episodes, r.watchedKeys);
      const percent = progress.total ? Math.round((progress.watched / progress.total) * 100) : 0;
      return { id: r.id, name: r.name, progress, percent };
    })
    .sort((a, b) => b.progress.watched - a.progress.watched || a.name.localeCompare(b.name));
}

export function raceSummary(standings: Standing[]): RaceSummary {
  if (standings.length < 2) return { kind: "solo" };
  const furthest = standings.map((s) => s.progress.furthest);
  if (furthest.every((f) => f === null)) return { kind: "not-started" };

  const first = furthest[0];
  if (first && furthest.every((f) => f && episodeKey(f) === episodeKey(first))) {
    return { kind: "same-page", episode: first };
  }

  const leader = standings[0];
  const trailer = standings[standings.length - 1];
  const gap = leader.progress.watched - trailer.progress.watched;
  return gap > 0
    ? { kind: "ahead", leader: leader.name, trailer: trailer.name, gap }
    : { kind: "level", watched: leader.progress.watched };
}

// ── Finishing moments ───────────────────────────────────────

/**
 * Did logging `ep` just finish its season, or the whole show? Only true on the transition
 * (the episode wasn't watched before), and never for Specials.
 */
export function finishedByLogging(
  episodes: EpisodeRef[],
  watchedBefore: ReadonlySet<string>,
  ep: EpisodeRef,
): { season: boolean; show: boolean } {
  const none = { season: false, show: false };
  if (ep.season_number <= 0 || watchedBefore.has(episodeKey(ep))) return none;
  const after = new Set(watchedBefore).add(episodeKey(ep));
  const regular = episodes.filter((e) => e.season_number > 0);
  const season = regular.filter((e) => e.season_number === ep.season_number);
  return {
    season: season.length > 0 && season.every((e) => after.has(episodeKey(e))),
    show: regular.length > 0 && regular.every((e) => after.has(episodeKey(e))),
  };
}

/** Regular-season episodes from S1 E1 up to and including `target`, in order (Specials skipped). */
export function episodesThrough<T extends EpisodeRef>(episodes: T[], target: EpisodeRef): T[] {
  return episodes
    .filter((e) => e.season_number > 0 && byOrder(e, target) <= 0)
    .sort(byOrder);
}
