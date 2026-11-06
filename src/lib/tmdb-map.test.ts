import { test } from "node:test";
import assert from "node:assert/strict";
import { chunk, mapEpisodes, mapSeason, mapSearchResult, mapShow, posterUrl, toDate } from "./tmdb-map.ts";

test("toDate keeps ISO dates and nulls blanks", () => {
  assert.equal(toDate("2022-02-18"), "2022-02-18");
  assert.equal(toDate(""), null);
  assert.equal(toDate(undefined), null);
});

test("chunk splits into groups of 20 for append_to_response", () => {
  const groups = chunk([...Array(45).keys()], 20);
  assert.deepEqual(groups.map((g) => g.length), [20, 20, 5]);
});

test("mapShow maps details and blanks", () => {
  const row = mapShow({ id: 1, name: "X", first_air_date: "", number_of_seasons: 2 });
  assert.equal(row.tmdb_id, 1);
  assert.equal(row.first_air_date, null);
  assert.equal(row.number_of_episodes, 0);
});

test("mapSeason counts real episodes; mapEpisodes keeps numbers + titles and de-dupes", () => {
  const season = {
    season_number: 1,
    name: "Season 1",
    episode_count: 9,
    episodes: [
      { season_number: 1, episode_number: 1, name: "Pilot", air_date: "" },
      { season_number: 1, episode_number: 2, name: "Two" },
      { season_number: 1, episode_number: 2, name: "Two (dupe)" },
    ],
  };
  assert.equal(mapSeason(7, season).episode_count, 3);
  const eps = mapEpisodes(7, season);
  assert.deepEqual(eps.map((e) => [e.season_number, e.episode_number, e.name]), [[1, 1, "Pilot"], [1, 2, "Two (dupe)"]]);
  assert.equal(eps[0].air_date, null);
  assert.equal(eps[0].tmdb_id, 7);
});

test("season without episodes maps to empty list", () => {
  assert.deepEqual(mapEpisodes(7, { season_number: 3 }), []);
});

test("search result + poster url", () => {
  const hit = mapSearchResult({ id: 5, name: "S", first_air_date: "2019-01-01", poster_path: "/a.jpg" });
  assert.equal(hit.year, "2019");
  assert.equal(posterUrl(hit.poster_path), "https://image.tmdb.org/t/p/w342/a.jpg");
  assert.equal(posterUrl(null), null);
});
