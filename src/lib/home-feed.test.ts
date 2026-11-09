import { test } from "node:test";
import assert from "node:assert/strict";
import { activityFeed, continueWatching, homeStatus, nowShowing, timeAgo, type HomeClub, type HomeWatch } from "./home-feed.ts";

const eps = (n: number) => Array.from({ length: n }, (_, i) => ({ season_number: 1, episode_number: i + 1 }));
const w = (userId: string, tmdbId: number, ep: number, at: string, batch: string | null = null): HomeWatch => ({
  userId, tmdbId, season_number: 1, episode_number: ep, watchedAt: at, catchUpBatch: batch,
});

const club: HomeClub = {
  id: "c1",
  name: "Girls Night",
  members: [
    { id: "me", name: "Me", joinedAt: "2026-01-01T00:00:00Z" },
    { id: "u2", name: "Two", joinedAt: "2026-01-02T00:00:00Z" },
  ],
  shows: [
    { tmdbId: 1, name: "Severance", addedBy: "u2", addedAt: "2026-02-02T00:00:00Z" },
    { tmdbId: 2, name: "Girls", addedBy: "me", addedAt: "2026-02-01T00:00:00Z" },
  ],
};
const episodes = new Map([[1, eps(9)], [2, eps(3)]]);

test("no clubs / no shows", () => {
  assert.equal(homeStatus({ me: "me", clubs: [], episodes, watches: [] }).kind, "no-clubs");
  assert.equal(homeStatus({ me: "me", clubs: [{ ...club, shows: [] }], episodes, watches: [] }).kind, "no-shows");
});

test("behind beats everything else, biggest gap wins", () => {
  const watches = [w("u2", 1, 1, "a"), w("u2", 1, 2, "b"), w("me", 2, 1, "c"), w("u2", 2, 1, "c")];
  const s = homeStatus({ me: "me", clubs: [club], episodes, watches });
  assert.deepEqual(s, { kind: "behind", show: "Severance", tmdbId: 1, clubId: "c1", gap: 2 });
});

test("same page, then ahead", () => {
  const same = homeStatus({ me: "me", clubs: [club], episodes, watches: [w("me", 2, 1, "a"), w("u2", 2, 1, "b")] });
  assert.equal(same.kind, "same-page");
  const ahead = homeStatus({ me: "me", clubs: [club], episodes, watches: [w("me", 1, 1, "a")] });
  assert.equal(ahead.kind, "ahead");
});

test("continue watching: started first, finished dropped", () => {
  const watches = [...eps(3).map((e) => w("me", 2, e.episode_number, "z")), w("me", 1, 1, "2026-03-01T00:00:00Z")];
  const items = continueWatching({ me: "me", clubs: [club], episodes, watches });
  assert.deepEqual(items.map((i) => [i.tmdbId, i.next.episode_number, i.watched, i.total]), [[1, 2, 1, 9]]);
});

test("now showing follows the latest log", () => {
  assert.equal(nowShowing(club, [])?.name, "Severance");
  assert.equal(nowShowing(club, [w("u2", 2, 1, "2026-05-01T00:00:00Z")])?.name, "Girls");
});

test("feed collapses catch-up batches and skips the founder's join", () => {
  const watches = [w("u2", 1, 1, "2026-04-01T00:00:00Z", "b1"), w("u2", 1, 2, "2026-04-01T00:00:00Z", "b1"), w("me", 1, 3, "2026-04-02T00:00:00Z")];
  const feed = activityFeed({ me: "me", clubs: [club], episodes, watches });
  assert.deepEqual(feed.map((e) => e.kind), ["logged", "caught-up", "added", "added", "joined"]);
  const caught = feed[1];
  assert.ok(caught.kind === "caught-up" && caught.count === 2 && caught.episode.episode_number === 2);
});

test("a sitting of logs collapses into one event; a later sitting doesn't", () => {
  const watches = [
    w("u2", 1, 1, "2026-04-01T20:00:00Z"),
    w("u2", 1, 2, "2026-04-01T21:00:00Z"),
    w("u2", 1, 3, "2026-04-01T22:30:00Z"),
    w("u2", 1, 4, "2026-04-03T20:00:00Z"),
  ];
  const logged = activityFeed({ me: "me", clubs: [club], episodes, watches }).filter((e) => e.kind === "logged");
  assert.deepEqual(logged.map((e) => e.kind === "logged" && [e.count, e.episode.episode_number, e.at]), [
    [1, 4, "2026-04-03T20:00:00Z"],
    [3, 3, "2026-04-01T22:30:00Z"],
  ]);
});

test("timeAgo", () => {
  const now = Date.parse("2026-11-08T12:00:00Z");
  assert.equal(timeAgo("2026-11-08T10:00:00Z", now), "2h ago");
  assert.equal(timeAgo("2026-11-08T11:59:30Z", now), "just now");
  assert.equal(timeAgo("2026-11-05T12:00:00Z", now), "3d ago");
});
