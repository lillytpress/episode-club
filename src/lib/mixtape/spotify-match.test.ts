import { test } from "node:test";
import assert from "node:assert/strict";
import {
  artistMatches,
  fieldedQuery,
  pickImage,
  pickTrack,
  plainQuery,
  splitArtists,
  titleMatches,
} from "./spotify-match.ts";

const track = (name: string, ...artists: string[]) => ({ name, artists: artists.map((a) => ({ name: a })) });

test("splitArtists handles collabs without splitting band names", () => {
  assert.deepEqual(splitArtists("Jordana, TV Girl"), ["Jordana", "TV Girl"]);
  assert.deepEqual(splitArtists("Khruangbin & Leon Bridges"), ["Khruangbin", "Leon Bridges"]);
  assert.deepEqual(splitArtists("Dana and Alden"), ["Dana and Alden"]);
  assert.deepEqual(splitArtists("Simon & Garfunkel"), ["Simon", "Garfunkel"]);
});

test("artistMatches is loose but not sloppy", () => {
  assert.ok(artistMatches("The Sundays", ["Sundays"]));
  assert.ok(artistMatches("Mac Demarco", ["Mac DeMarco"]));
  assert.ok(artistMatches("Beyonce", ["Beyoncé"]));
  assert.ok(artistMatches("Simon and Garfunkel", ["Simon & Garfunkel"]));
  assert.ok(artistMatches("Lana Del Rey, SYML", ["Lana Del Rey", "SYML"]));
  assert.ok(artistMatches("Khruangbin & Leon Bridges", ["Khruangbin"]));
  assert.ok(!artistMatches("Mazzy Star", ["Hope Sandoval & The Warm Inventions"]));
  assert.ok(!artistMatches("Low", ["Lower Than Atlantis"]));
});

test("titleMatches allows versions but not different songs", () => {
  assert.ok(titleMatches("Fade Into You", "Fade Into You"));
  assert.ok(titleMatches("Rhiannon", "Rhiannon - 2004 Remaster"));
  assert.ok(titleMatches("Cayendo (Side A - Acoustic)", "Cayendo (Side A - Acoustic)"));
  assert.ok(titleMatches("Will I See You Again?", "Will I See You Again"));
  assert.ok(titleMatches("Lover, You Should've Come Over", "Lover, You Should've Come Over"));
  assert.ok(!titleMatches("Glass Harbor Lullaby", "Fade Into You"));
  assert.ok(!titleMatches("Into", "Fade Into You"));
});

test("pickTrack takes the first result by the right artist with the right title", () => {
  const items = [
    track("Fade Into You", "Some Cover Band"),
    track("Fade Into You - Remastered", "Mazzy Star"),
    track("Fade Into You", "Mazzy Star"),
  ];
  assert.equal(pickTrack(items, "Fade Into You", "Mazzy Star"), items[1]);
  assert.equal(pickTrack([track("Fade Into You", "Mazzy Star")], "Glass Harbor Lullaby", "Mazzy Star"), null);
  assert.equal(pickTrack([], "Anything", "Anyone"), null);
});

test("queries use the first credited artist and strip quotes", () => {
  assert.equal(fieldedQuery('Song "X"', "Jordana, TV Girl"), "track:Song X artist:Jordana");
  assert.equal(plainQuery("Texas Sun", "Khruangbin & Leon Bridges"), "Texas Sun Khruangbin");
});

test("pickImage prefers ~300px art", () => {
  const imgs = [
    { url: "640", width: 640, height: 640 },
    { url: "300", width: 300, height: 300 },
    { url: "64", width: 64, height: 64 },
  ];
  assert.equal(pickImage(imgs)?.url, "300");
  assert.equal(pickImage([]), null);
});
