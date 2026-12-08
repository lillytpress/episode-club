// Pure helpers for the home page: Continue Watching, the status line, "Now showing" and the activity feed.
// No imports beyond ./progress, so they're unit-testable with plain `node --test`.

import { computeProgress, episodeKey, raceStandings, raceSummary, type EpisodeRef } from "./progress.ts";

const byOrder = (a: EpisodeRef, b: EpisodeRef) =>
  a.season_number - b.season_number || a.episode_number - b.episode_number;

export type HomeClub = {
  id: string;
  name: string;
  members: { id: string; name: string; joinedAt: string }[];
  /** Shows still on the bill (not archived), newest first. */
  shows: { tmdbId: number; name: string; addedBy: string | null; addedAt: string }[];
};

export type HomeWatch = EpisodeRef & {
  userId: string;
  tmdbId: number;
  watchedAt: string;
  catchUpBatch: string | null;
};

type Ctx = {
  me: string;
  clubs: HomeClub[];
  /** Regular + special episodes per show (specials are ignored by the progress helpers). */
  episodes: Map<number, EpisodeRef[]>;
  watches: HomeWatch[];
};

// ── Watch-key index ──────────────────────────────────────────

function keysByUserShow(watches: HomeWatch[]) {
  const map = new Map<string, Set<string>>();
  for (const w of watches) {
    const k = `${w.userId}:${w.tmdbId}`;
    let set = map.get(k);
    if (!set) map.set(k, (set = new Set()));
    set.add(episodeKey(w));
  }
  return (userId: string, tmdbId: number) => map.get(`${userId}:${tmdbId}`) ?? new Set<string>();
}

// ── Continue Watching ────────────────────────────────────────

export type ContinueItem = {
  tmdbId: number;
  clubId: string;
  next: EpisodeRef;
  watched: number;
  total: number;
  lastWatchedAt: string | null;
};

/**
 * Every show on any of my clubs' bills that I haven't finished, one card per show.
 * Shows I've started come first (most recently watched first), then ones I haven't begun (newest added first).
 * `clubId` is the club that most recently added it (or, if I've started it, where I'd most likely discuss it).
 */
export function continueWatching({ me, clubs, episodes, watches }: Ctx): ContinueItem[] {
  const keysOf = keysByUserShow(watches);
  const lastMine = new Map<number, string>();
  for (const w of watches) {
    if (w.userId !== me) continue;
    const prev = lastMine.get(w.tmdbId);
    if (!prev || w.watchedAt > prev) lastMine.set(w.tmdbId, w.watchedAt);
  }

  const seen = new Map<number, { clubId: string; addedAt: string }>();
  for (const club of clubs) {
    for (const s of club.shows) {
      const prev = seen.get(s.tmdbId);
      if (!prev || s.addedAt > prev.addedAt) seen.set(s.tmdbId, { clubId: club.id, addedAt: s.addedAt });
    }
  }

  const items: ContinueItem[] = [];
  for (const [tmdbId, { clubId }] of seen) {
    const p = computeProgress(episodes.get(tmdbId) ?? [], keysOf(me, tmdbId));
    if (!p.next) continue; // caught up, or no episode listings yet
    items.push({ tmdbId, clubId, next: p.next, watched: p.watched, total: p.total, lastWatchedAt: lastMine.get(tmdbId) ?? null });
  }

  return items
    .sort((a, b) => {
      if (a.lastWatchedAt && b.lastWatchedAt) return b.lastWatchedAt.localeCompare(a.lastWatchedAt);
      if (a.lastWatchedAt || b.lastWatchedAt) return a.lastWatchedAt ? -1 : 1;
      return seen.get(b.tmdbId)!.addedAt.localeCompare(seen.get(a.tmdbId)!.addedAt);
    });
}

// ── Status line ──────────────────────────────────────────────

export type HomeStatus =
  | { kind: "no-clubs" }
  | { kind: "no-shows" }
  | { kind: "behind"; show: string; tmdbId: number; clubId: string; gap: number }
  | { kind: "same-page"; show: string; tmdbId: number; clubId: string; clubName: string }
  | { kind: "ahead"; show: string; tmdbId: number; clubId: string; gap: number }
  | { kind: "up-next"; show: string; tmdbId: number; clubId: string; episode: EpisodeRef }
  | { kind: "all-caught-up" };

/**
 * One line for the greeting, most useful first:
 * how far behind I am (biggest gap) → a club that's all on the same page → how far ahead I am → my next episode.
 */
export function homeStatus(ctx: Ctx, cont: ContinueItem[] = continueWatching(ctx)): HomeStatus {
  const { me, clubs, episodes, watches } = ctx;
  if (!clubs.length) return { kind: "no-clubs" };
  if (!clubs.some((c) => c.shows.length)) return { kind: "no-shows" };

  const keysOf = keysByUserShow(watches);
  let behind: Extract<HomeStatus, { kind: "behind" }> | null = null;
  let ahead: Extract<HomeStatus, { kind: "ahead" }> | null = null;
  let samePage: Extract<HomeStatus, { kind: "same-page" }> | null = null;

  for (const club of clubs) {
    if (club.members.length < 2) continue;
    for (const show of club.shows) {
      const eps = episodes.get(show.tmdbId) ?? [];
      const standings = raceStandings(
        eps,
        club.members.map((m) => ({ id: m.id, name: m.name, watchedKeys: keysOf(m.id, show.tmdbId) })),
      );
      const mine = standings.find((s) => s.id === me);
      if (!mine) continue;
      const top = standings[0].progress.watched;
      const others = standings.filter((s) => s.id !== me);
      const nextBest = Math.max(...others.map((s) => s.progress.watched));
      const base = { show: show.name, tmdbId: show.tmdbId, clubId: club.id };

      const gapBehind = top - mine.progress.watched;
      if (gapBehind > 0 && (!behind || gapBehind > behind.gap)) behind = { kind: "behind", ...base, gap: gapBehind };

      const gapAhead = mine.progress.watched - nextBest;
      if (gapAhead > 0 && (!ahead || gapAhead > ahead.gap)) ahead = { kind: "ahead", ...base, gap: gapAhead };

      if (!samePage && raceSummary(standings).kind === "same-page") {
        samePage = { kind: "same-page", ...base, clubName: club.name };
      }
    }
  }

  if (behind) return behind;
  if (samePage) return samePage;
  if (ahead) return ahead;
  const first = cont[0];
  if (first) {
    const name = clubs.flatMap((c) => c.shows).find((s) => s.tmdbId === first.tmdbId)?.name ?? "";
    return { kind: "up-next", show: name, tmdbId: first.tmdbId, clubId: first.clubId, episode: first.next };
  }
  return { kind: "all-caught-up" };
}

// ── Now showing (per club) ───────────────────────────────────

/** The club's most recently active show: latest episode logged by any member, else the newest show added. */
export function nowShowing(club: HomeClub, watches: HomeWatch[]): HomeClub["shows"][number] | null {
  if (!club.shows.length) return null;
  const memberIds = new Set(club.members.map((m) => m.id));
  const latest = new Map<number, string>();
  for (const s of club.shows) latest.set(s.tmdbId, s.addedAt);
  for (const w of watches) {
    if (!memberIds.has(w.userId)) continue;
    const prev = latest.get(w.tmdbId);
    if (prev !== undefined && w.watchedAt > prev) latest.set(w.tmdbId, w.watchedAt);
  }
  return [...club.shows].sort((a, b) => latest.get(b.tmdbId)!.localeCompare(latest.get(a.tmdbId)!))[0];
}

// ── Activity feed ────────────────────────────────────────────

export type FeedEvent =
  /** `count` > 1 means a sitting: several episodes of one show logged within a few hours, `episode` the furthest. */
  | { kind: "logged"; at: string; userId: string; tmdbId: number; clubId: string; episode: EpisodeRef; count: number }
  | { kind: "caught-up"; at: string; userId: string; tmdbId: number; clubId: string; episode: EpisodeRef; count: number }
  | { kind: "added"; at: string; userId: string | null; tmdbId: number; clubId: string } // null: deleted account
  | { kind: "joined"; at: string; userId: string; clubId: string };

/**
 * The latest events across my clubs. A catch-up batch collapses into one "caught up through S1 E8" event,
 * and a sitting (one person logging several episodes of a show within 3 hours) into one "logged 4 episodes" event.
 * Club founders' own "joined" rows are skipped (they started it). Never carries review text.
 */
export function activityFeed({ me, clubs, watches }: Ctx, limit = 8): FeedEvent[] {
  const events: FeedEvent[] = [];

  // Which club a user + show pairing belongs to, for linking. Prefer a club where both are present.
  const clubFor = new Map<string, string>();
  for (const club of clubs) {
    for (const s of club.shows) {
      for (const m of club.members) {
        const k = `${m.id}:${s.tmdbId}`;
        if (!clubFor.has(k)) clubFor.set(k, club.id);
      }
    }
  }

  const batches = new Map<string, HomeWatch[]>();
  const logs: HomeWatch[] = [];
  for (const w of watches) {
    if (w.season_number <= 0 || !clubFor.has(`${w.userId}:${w.tmdbId}`)) continue;
    if (w.catchUpBatch) {
      const list = batches.get(w.catchUpBatch);
      if (list) list.push(w);
      else batches.set(w.catchUpBatch, [w]);
    } else {
      logs.push(w);
    }
  }

  // Newest first; each log joins its person + show's open sitting if it's within 3 hours of that sitting's oldest log.
  const SITTING_MS = 3 * 60 * 60 * 1000;
  const open = new Map<string, { event: Extract<FeedEvent, { kind: "logged" }>; oldest: string }>();
  for (const w of logs.sort((a, b) => b.watchedAt.localeCompare(a.watchedAt))) {
    const k = `${w.userId}:${w.tmdbId}`;
    const sitting = open.get(k);
    if (sitting && Date.parse(sitting.oldest) - Date.parse(w.watchedAt) <= SITTING_MS) {
      sitting.event.count++;
      sitting.oldest = w.watchedAt;
      if (byOrder(w, sitting.event.episode) > 0) sitting.event.episode = w;
      continue;
    }
    const event = { kind: "logged" as const, at: w.watchedAt, userId: w.userId, tmdbId: w.tmdbId, clubId: clubFor.get(k)!, episode: w as EpisodeRef, count: 1 };
    events.push(event);
    open.set(k, { event, oldest: w.watchedAt });
  }
  for (const list of batches.values()) {
    const last = list.reduce((a, b) => (byOrder(b, a) > 0 ? b : a));
    const at = list.reduce((m, w) => (w.watchedAt > m ? w.watchedAt : m), list[0].watchedAt);
    events.push({
      kind: "caught-up",
      at,
      userId: last.userId,
      tmdbId: last.tmdbId,
      clubId: clubFor.get(`${last.userId}:${last.tmdbId}`)!,
      episode: last,
      count: list.length,
    });
  }

  for (const club of clubs) {
    for (const s of club.shows) events.push({ kind: "added", at: s.addedAt, userId: s.addedBy, tmdbId: s.tmdbId, clubId: club.id });
    const founded = club.members.reduce((m, x) => (x.joinedAt < m ? x.joinedAt : m), club.members[0]?.joinedAt ?? "");
    for (const m of club.members) {
      if (m.joinedAt === founded) continue;
      if (m.id === me) continue; // you know you joined
      events.push({ kind: "joined", at: m.joinedAt, userId: m.id, clubId: club.id });
    }
  }

  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

/** "just now", "5m ago", "2h ago", "3d ago", "6w ago". */
export function timeAgo(iso: string, now: number): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  const w = Math.floor(d / 7);
  if (w < 52) return `${w}w ago`;
  return `${Math.floor(d / 365)}y ago`;
}
