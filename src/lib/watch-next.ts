// Pure helpers for "What should we watch next?" (no imports, so they're unit-testable with plain `node --test`).

/** What the AI returns (already shape-checked by structured outputs). */
export type RawWatchNext = {
  summary: string;
  members: { member_id: string; profile: string }[];
  pairs: { member_a: string; member_b: string; score: number }[];
  recommendations: { title: string; year: number | null; reason: string }[];
};

export type Recommendation = {
  title: string;
  year: number | null;
  reason: string;
  tmdb_id: number | null;
  poster_path: string | null;
};

/** What we save and render. */
export type WatchNextResult = {
  summary: string;
  members: { member_id: string; profile: string }[];
  pairs: { member_a: string; member_b: string; score: number }[];
  recommendations: Recommendation[];
};

const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);

/**
 * Keeps only what we can trust and render: known member ids, one profile per member,
 * one score per pair (clamped to 0–100), and at most three recommendations.
 */
export function normalizeWatchNext(raw: RawWatchNext, memberIds: readonly string[]): Omit<WatchNextResult, "recommendations"> & {
  recommendations: Omit<Recommendation, "tmdb_id" | "poster_path">[];
} {
  const known = new Set(memberIds);

  const seenMembers = new Set<string>();
  const members = raw.members.filter((m) => {
    if (!known.has(m.member_id) || seenMembers.has(m.member_id) || !m.profile.trim()) return false;
    seenMembers.add(m.member_id);
    return true;
  }).map((m) => ({ member_id: m.member_id, profile: clean(m.profile, 200) }));

  const seenPairs = new Set<string>();
  const pairs = raw.pairs
    .filter((p) => {
      if (!known.has(p.member_a) || !known.has(p.member_b) || p.member_a === p.member_b) return false;
      const key = [p.member_a, p.member_b].sort().join("|");
      if (seenPairs.has(key) || !Number.isFinite(p.score)) return false;
      seenPairs.add(key);
      return true;
    })
    .map((p) => ({ ...p, score: Math.min(100, Math.max(0, Math.round(p.score))) }))
    .sort((a, b) => b.score - a.score);

  const seenTitles = new Set<string>();
  const recommendations = raw.recommendations
    .filter((r) => {
      const key = r.title.trim().toLowerCase();
      if (!key || seenTitles.has(key)) return false;
      seenTitles.add(key);
      return true;
    })
    .slice(0, 3)
    .map((r) => ({
      title: clean(r.title, 120),
      year: Number.isInteger(r.year) && r.year! > 1900 && r.year! < 2200 ? r.year : null,
      reason: clean(r.reason, 400),
    }));

  return { summary: clean(raw.summary, 600), members, pairs, recommendations };
}

export type TmdbHit = { id: number; name: string; year: string | null; poster_path: string | null };

/** Best TMDB match for a recommended title: exact name + year, then year, then exact name, then TMDB's top hit. */
export function pickTmdbMatch(hits: TmdbHit[], title: string, year: number | null): TmdbHit | null {
  if (hits.length === 0) return null;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const t = norm(title);
  const y = year ? String(year) : null;
  return (
    hits.find((h) => norm(h.name) === t && y && h.year === y) ??
    hits.find((h) => y && h.year === y && norm(h.name).includes(t)) ??
    hits.find((h) => norm(h.name) === t) ??
    hits[0]
  );
}

/** "just now", "5 min ago", "3 hr ago", "2 days ago". */
export function formatAgo(iso: string, now: number): string {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
