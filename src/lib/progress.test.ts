import { test } from "node:test";
import assert from "node:assert/strict";
import { computeProgress, episodeKey, episodeLabel, raceStandings, raceSummary } from "./progress.ts";

// Two seasons of 3 plus a special, deliberately out of order.
const eps = [
  { season_number: 2, episode_number: 1 },
  { season_number: 1, episode_number: 3 },
  { season_number: 0, episode_number: 1 },
  { season_number: 1, episode_number: 1 },
  { season_number: 2, episode_number: 3 },
  { season_number: 1, episode_number: 2 },
  { season_number: 2, episode_number: 2 },
];
const keys = (...ks: string[]) => new Set(ks);

test("nothing watched → S1 E1 next, specials excluded from totals", () => {
  const p = computeProgress(eps, keys());
  assert.deepEqual(p, { total: 6, watched: 0, left: 6, next: { season_number: 1, episode_number: 1 }, furthest: null });
});

test("next is the episode after the furthest watched, crossing seasons", () => {
  const p = computeProgress(eps, keys("1-1", "1-2", "1-3"));
  assert.equal(episodeLabel(p.next!), "S2 E1");
  assert.equal(p.watched, 3);
  assert.equal(p.left, 3);
});

test("skipped episodes don't pull 'next' backwards while there's more ahead", () => {
  const p = computeProgress(eps, keys("1-1", "2-1"));
  assert.equal(episodeLabel(p.next!), "S2 E2");
});

test("watched the finale but skipped some → earliest unwatched", () => {
  const p = computeProgress(eps, keys("1-1", "2-3"));
  assert.equal(episodeLabel(p.next!), "S1 E2");
});

test("watching a special doesn't count toward progress", () => {
  const p = computeProgress(eps, keys("0-1"));
  assert.equal(p.watched, 0);
});

test("all caught up → next is null", () => {
  const all = keys(...eps.map(episodeKey));
  const p = computeProgress(eps, all);
  assert.deepEqual(p, { total: 6, watched: 6, left: 0, next: null, furthest: { season_number: 2, episode_number: 3 } });
});

test("empty show", () => {
  assert.deepEqual(computeProgress([], keys()), { total: 0, watched: 0, left: 0, next: null, furthest: null });
});

// ── race ────────────────────────────────────────────────────
const racer = (name: string, ...ks: string[]) => ({ id: name, name, watchedKeys: keys(...ks) });

test("standings sort furthest first with percent done", () => {
  const s = raceStandings(eps, [racer("Sam", "1-1"), racer("Lilly", "1-1", "1-2", "1-3", "2-1")]);
  assert.deepEqual(s.map((x) => [x.name, x.percent, x.progress.left]), [["Lilly", 67], ["Sam", 17]].map(([n, p]) => [n, p, n === "Lilly" ? 2 : 5]));
});

test("summary: leader is N episodes ahead of the last-place member", () => {
  const s = raceStandings(eps, [racer("Sam", "1-1"), racer("Ana", "1-1", "1-2"), racer("Lilly", "1-1", "1-2", "1-3", "2-1")]);
  assert.deepEqual(raceSummary(s), { kind: "ahead", leader: "Lilly", trailer: "Sam", gap: 3 });
});

test("summary: everyone's latest logged episode matches → same page", () => {
  const s = raceStandings(eps, [racer("Sam", "1-1", "1-2"), racer("Lilly", "1-2")]);
  assert.deepEqual(raceSummary(s), { kind: "same-page", episode: { season_number: 1, episode_number: 2 } });
});

test("summary: same count in different places is level, not same page", () => {
  const s = raceStandings(eps, [racer("Sam", "1-1"), racer("Lilly", "1-2")]);
  assert.deepEqual(raceSummary(s), { kind: "level", watched: 1 });
});

test("summary: someone who hasn't started breaks the same page", () => {
  const s = raceStandings(eps, [racer("Sam", "1-1"), racer("Lilly", "1-1"), racer("Ana")]);
  assert.equal(raceSummary(s).kind, "ahead");
});

test("summary: solo and not-started", () => {
  assert.equal(raceSummary(raceStandings(eps, [racer("Lilly", "1-1")])).kind, "solo");
  assert.equal(raceSummary(raceStandings(eps, [racer("Lilly"), racer("Sam")])).kind, "not-started");
});

// ── finishing moments ───────────────────────────────────────
import { finishedByLogging } from "./progress.ts";
const ep = (s: number, e: number) => ({ season_number: s, episode_number: e });

test("logging a season's last episode finishes the season (not the show)", () => {
  assert.deepEqual(finishedByLogging(eps, keys("1-1", "1-2"), ep(1, 3)), { season: true, show: false });
});

test("the final unwatched episode finishes the show and its season", () => {
  assert.deepEqual(finishedByLogging(eps, keys("1-1", "1-2", "1-3", "2-1", "2-3"), ep(2, 2)), { season: true, show: true });
});

test("no moment for re-logging, partial seasons, or specials", () => {
  assert.deepEqual(finishedByLogging(eps, keys("1-1", "1-2", "1-3"), ep(1, 3)), { season: false, show: false });
  assert.deepEqual(finishedByLogging(eps, keys("1-1"), ep(1, 2)), { season: false, show: false });
  assert.deepEqual(finishedByLogging(eps, keys(), ep(0, 1)), { season: false, show: false });
});

// ── catch me up ─────────────────────────────────────────────
import { episodesThrough } from "./progress.ts";

test("episodesThrough: S1 E1 up to the target, in order, without specials", () => {
  assert.deepEqual(episodesThrough(eps, ep(2, 2)).map(episodeLabel), ["S1 E1", "S1 E2", "S1 E3", "S2 E1", "S2 E2"]);
  assert.deepEqual(episodesThrough(eps, ep(1, 1)).map(episodeLabel), ["S1 E1"]);
});
