import { test } from "node:test";
import assert from "node:assert/strict";
import { averageRating, everyoneCaughtUp, hasEnded, newSeasonSince } from "./shelf.ts";

const eps = [
  { season_number: 0, episode_number: 1, air_date: "2020-01-01" }, // special: ignored
  { season_number: 1, episode_number: 1, air_date: "2020-01-01" },
  { season_number: 1, episode_number: 2, air_date: "2020-01-08" },
  { season_number: 2, episode_number: 1, air_date: "2030-01-01" }, // not aired yet: ignored
  { season_number: 2, episode_number: 2, air_date: null }, // no date: ignored
];

test("everyoneCaughtUp: all members logged every aired regular episode", () => {
  assert.equal(everyoneCaughtUp(eps, [["1-1", "1-2"], ["1-2", "1-1", "0-1"]], "2026-12-07"), true);
});

test("everyoneCaughtUp: one member behind", () => {
  assert.equal(everyoneCaughtUp(eps, [["1-1", "1-2"], ["1-1"]], "2026-12-07"), false);
});

test("everyoneCaughtUp: nothing aired or nobody in the club", () => {
  assert.equal(everyoneCaughtUp(eps, [["1-1"]], "2019-01-01"), false);
  assert.equal(everyoneCaughtUp(eps, [], "2026-12-07"), false);
});

test("hasEnded", () => {
  assert.equal(hasEnded("Ended"), true);
  assert.equal(hasEnded("Canceled"), true);
  assert.equal(hasEnded("Returning Series"), false);
  assert.equal(hasEnded(null), false);
});

test("newSeasonSince: a season aired after finishing", () => {
  assert.deepEqual(newSeasonSince(2, { lastAiredSeason: 3, next: { season: 4, airDate: "2027-01-01" } }), {
    season: 3,
    airDate: null,
    aired: true,
  });
});

test("newSeasonSince: next season announced", () => {
  assert.deepEqual(newSeasonSince(2, { lastAiredSeason: 2, next: { season: 3, airDate: "2027-03-01" } }), {
    season: 3,
    airDate: "2027-03-01",
    aired: false,
  });
});

test("newSeasonSince: nothing new, dropped shows, or unknown status", () => {
  assert.equal(newSeasonSince(2, { lastAiredSeason: 2, next: { season: 2, airDate: "2027-01-01" } }), null);
  assert.equal(newSeasonSince(null, { lastAiredSeason: 5, next: null }), null);
  assert.equal(newSeasonSince(2, null), null);
});

test("averageRating", () => {
  assert.equal(averageRating([5, 4, null, 4]), 4.3);
  assert.equal(averageRating([null]), null);
  assert.equal(averageRating([]), null);
});
