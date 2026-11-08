import { test } from "node:test";
import assert from "node:assert/strict";
import { formatAgo, normalizeWatchNext, pickTmdbMatch } from "./watch-next.ts";

const raw = {
  summary: "  You all love   slow-burn mysteries.\nNobody likes laugh tracks. ",
  members: [
    { member_id: "a", profile: "Twist hunter." },
    { member_id: "a", profile: "Duplicate." },
    { member_id: "ghost", profile: "Not in the club." },
    { member_id: "b", profile: "Comfort-TV loyalist." },
  ],
  pairs: [
    { member_a: "a", member_b: "b", score: 87.6 },
    { member_a: "b", member_b: "a", score: 10 }, // same pair, reversed
    { member_a: "a", member_b: "a", score: 100 }, // self-pair
    { member_a: "a", member_b: "c", score: 140 },
    { member_a: "b", member_b: "c", score: -5 },
  ],
  recommendations: [
    { title: "Dark", year: 2017, reason: "Ana rated Severance 4.8★." },
    { title: "dark ", year: 2017, reason: "Duplicate." },
    { title: "Station Eleven", year: 99, reason: "r2" },
    { title: "The Leftovers", year: null, reason: "r3" },
    { title: "Fourth", year: 2020, reason: "r4" },
  ],
};

test("normalize keeps known members once, tidies whitespace", () => {
  const n = normalizeWatchNext(raw, ["a", "b", "c"]);
  assert.equal(n.summary, "You all love slow-burn mysteries. Nobody likes laugh tracks.");
  assert.deepEqual(n.members.map((m) => m.member_id), ["a", "b"]);
});

test("normalize dedupes unordered pairs, drops self-pairs, clamps and sorts scores", () => {
  const n = normalizeWatchNext(raw, ["a", "b", "c"]);
  assert.deepEqual(n.pairs.map((p) => [p.member_a, p.member_b, p.score]), [["a", "c", 100], ["a", "b", 88], ["b", "c", 0]]);
});

test("normalize keeps three unique recommendations and drops impossible years", () => {
  const n = normalizeWatchNext(raw, ["a", "b", "c"]);
  assert.deepEqual(n.recommendations.map((r) => [r.title, r.year]), [["Dark", 2017], ["Station Eleven", null], ["The Leftovers", null]]);
});

test("pickTmdbMatch prefers exact title + year", () => {
  const hits = [
    { id: 1, name: "Dark Matter", year: "2024", poster_path: null },
    { id: 2, name: "Dark", year: "2017", poster_path: "/d.jpg" },
    { id: 3, name: "Dark", year: "1999", poster_path: null },
  ];
  assert.equal(pickTmdbMatch(hits, "Dark", 2017)?.id, 2);
  assert.equal(pickTmdbMatch(hits, "Dark", null)?.id, 2);
  assert.equal(pickTmdbMatch(hits, "Something Else", null)?.id, 1);
  assert.equal(pickTmdbMatch([], "Dark", 2017), null);
});

test("formatAgo", () => {
  const now = Date.parse("2026-11-08T18:00:00Z");
  assert.equal(formatAgo("2026-11-08T17:59:50Z", now), "just now");
  assert.equal(formatAgo("2026-11-08T17:55:00Z", now), "5 min ago");
  assert.equal(formatAgo("2026-11-08T15:00:00Z", now), "3 hr ago");
  assert.equal(formatAgo("2026-11-07T18:00:00Z", now), "1 day ago");
});
