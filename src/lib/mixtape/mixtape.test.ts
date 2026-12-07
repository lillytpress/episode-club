import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assembleTracks,
  characterNameTerms,
  hashInput,
  mentionsName,
  normalizeMixtape,
  TAPE_LENGTH,
  yearsAired,
  type MatchResult,
} from "./mixtape.ts";

// Real top-billed credits from TMDB.
const SEVERANCE = ["Mark Scout", "Helly Riggs", "Seth Milchick", "Dylan George", "Harmony Cobel", "Ms. Casey", "Irving Bailiff", "Man in Hallway / Shadow Mark", "Self"];
const SOPRANOS = ["Tony Soprano", "Carmela Soprano", "Corrado 'Junior' Soprano", "Jennifer Melfi", "A.J. Soprano", "Janet Petit, R.N."];

test("yearsAired", () => {
  assert.equal(yearsAired("2007-07-19", "2015-05-17", false), "2007–2015");
  assert.equal(yearsAired("2022-02-17", "2025-03-20", true), "2022–present");
  assert.equal(yearsAired("2020-01-01", "2020-03-01", false), "2020");
  assert.equal(yearsAired(null, null, false), null);
});

test("hash changes with the show, the prompt or the model, and only then", () => {
  const input = { title: "Severance", genres: ["Drama"], years: "2022–present", overview: "Office workers." };
  const h = hashInput("m", "sys", input);
  assert.equal(h, hashInput("m", "sys", { ...input }));
  assert.notEqual(h, hashInput("m", "sys", { ...input, overview: "Changed." }));
  assert.notEqual(h, hashInput("m", "sys2", input));
  assert.notEqual(h, hashInput("m2", "sys", input));
});

test("character name terms: full names and parts, minus role words and the show's own title", () => {
  const sev = characterNameTerms(SEVERANCE, "Severance");
  for (const t of ["Mark Scout", "Mark", "Scout", "Helly", "Milchick", "Cobel", "Casey", "Irving"]) assert.ok(sev.includes(t), t);
  for (const t of ["Self", "Man", "Hallway", "Ms", "Shadow Mark"]) assert.ok(!sev.includes(t) || t === "Shadow Mark", t);
  const sop = characterNameTerms(SOPRANOS, "The Sopranos");
  assert.ok(sop.includes("Tony") && sop.includes("Carmela") && sop.includes("Melfi"));
  assert.ok(!sop.includes("Soprano"), "words from the show title stay allowed (literal nods)");
  assert.ok(!sop.includes("Junior"), "role-ish words are skipped");
});

test("mentionsName is whole-word and case-sensitive", () => {
  const terms = characterNameTerms(SEVERANCE, "Severance");
  assert.ok(mentionsName("For Mark, splitting in two", terms));
  assert.ok(mentionsName("Cobel's cold hallways", terms));
  assert.ok(!mentionsName("Leaves a mark on you", terms));
  assert.ok(!mentionsName("Marks the end of the workday", terms));
  assert.ok(!mentionsName("Fluorescent dread and tidy desks", terms));
});

test("normalize drops names in reasons, duplicates and a third song by one artist; fixes unsafe titles", () => {
  const terms = characterNameTerms(SEVERANCE, "Severance");
  const out = normalizeMixtape(
    {
      title: "Mark's Outie Hours",
      tagline: "Helly wants out.",
      songs: [
        { title: "Song A", artist: "Mac DeMarco", reason: "Woozy and soft" },
        { title: "Song B", artist: "Mac DeMarco, Someone", reason: "Hazy" },
        { title: "Song C", artist: "Mac DeMarco", reason: "Third one, cut" },
        { title: "Song A", artist: "Mac Demarco", reason: "Duplicate" },
        { title: "Song D", artist: "Beach House", reason: "Like Milchick's smile" },
        { title: "Song E", artist: "Someone", reason: "Fine" },
        { title: "Too Wordy", artist: "Other", reason: "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen" },
        { title: "  ", artist: "Nobody", reason: "Empty title" },
      ],
    },
    "Severance",
    terms,
  );
  assert.deepEqual(out.songs.map((s) => s.title), ["Song A", "Song B", "Song E"]);
  assert.equal(out.title, "Severance, on tape");
  assert.equal(out.tagline, "");
});

test("assembleTracks keeps matches and lookup errors in order, drops missing songs, caps at 12", () => {
  const songs = Array.from({ length: 16 }, (_, i) => ({ title: `S${i}`, artist: `A${i}`, reason: "r" }));
  const track = { id: "x", url: "https://open.spotify.com/track/x", album: "Al", albumArt: null };
  const matches: MatchResult[] = songs.map((_, i) =>
    i === 1 ? { status: "missing" } : i === 2 ? { status: "error" } : { status: "matched", track },
  );
  const out = assembleTracks(songs, matches);
  assert.equal(out.length, TAPE_LENGTH);
  assert.deepEqual(out.slice(0, 3).map((t) => t.title), ["S0", "S2", "S3"]);
  assert.equal(out[1].spotify, null, "lookup error keeps the song with a search link");
  assert.ok(out[0].spotify);
});
