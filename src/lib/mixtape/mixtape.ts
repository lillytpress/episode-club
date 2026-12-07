// Pure helpers for Show Mixtape (only node:crypto, so they're unit-testable with plain `node --test`).

import { createHash } from "node:crypto";
import { splitArtists } from "./spotify-match.ts";

/** Everything Claude sees about the show. Series-level only: no season or episode synopses. */
export type MixtapeInput = {
  title: string;
  genres: string[];
  /** "2007–2015", "2022–present", or "2022". */
  years: string | null;
  overview: string | null;
};

/** What Claude returns (shape-checked by structured outputs). */
export type RawMixtape = {
  title: string;
  tagline: string;
  songs: { title: string; artist: string; reason: string }[];
};

export type MixtapeTrack = {
  title: string;
  artist: string;
  reason: string;
  /** null when Spotify had no match or couldn't be reached: the UI shows a plain search link instead. */
  spotify: {
    id: string;
    url: string;
    album: string;
    albumArt: { url: string; width: number | null; height: number | null } | null;
  } | null;
};

/** What we save (show_mixtapes row) and render. */
export type Mixtape = {
  id: string;
  title: string;
  tagline: string;
  tracks: MixtapeTrack[];
  created_by: string | null;
  created_at: string;
};

export const TAPE_LENGTH = 12;
export const ASK_FOR = 16; // extra picks so misses and filtered songs still leave a full tape
export const MIN_TRACKS = 8; // fewer than this and it's not much of a tape: don't save it
export const MAX_PER_ARTIST = 2;
export const REMIXES_PER_DAY = 3;
export const MAX_REASON_WORDS = 14;

/** "2007–2015" / "2022–present" / "2022" / null. */
export function yearsAired(first: string | null | undefined, last: string | null | undefined, ongoing: boolean): string | null {
  const a = first?.slice(0, 4);
  const b = last?.slice(0, 4);
  if (!a) return null;
  if (ongoing) return `${a}–present`;
  if (!b || b === a) return a;
  return `${a}–${b}`;
}

/**
 * Cache key: the exact model, system prompt and input. Any change to the show's TMDB data, the
 * rules, or the example playlists produces a new hash, so the next "Make the mixtape" regenerates.
 */
export function hashInput(model: string, system: string, input: MixtapeInput): string {
  const canonical = JSON.stringify([model, system, input.title, input.genres, input.years, input.overview]);
  return createHash("sha256").update(canonical).digest("hex");
}

// ── Spoiler filter: character names ──────────────────────────────────

// Words in TMDB character credits that aren't names ("Self", "Man in Hallway", "Dr.").
const NOT_NAMES = new Set(
  "self himself herself themselves narrator voice voices uncredited additional man woman boy girl guy lady kid child baby young old older younger mr mrs ms miss dr doctor nurse officer detective agent guard waiter waitress receptionist secretary bartender driver host the and of in at on a an with jr sr ii iii junior senior".split(
    " ",
  ),
);

const HONORIFICS = new Set(["mr", "mrs", "ms", "miss", "dr"]);

/**
 * Name words to block, from TMDB's top-billed character credits. Full names plus each first/last
 * name, skipping generic role words, initials, and words that are part of the show's own title
 * (a literal nod to "The Sopranos" shouldn't trip on "Tony Soprano").
 */
export function characterNameTerms(characters: readonly string[], showTitle: string): string[] {
  const title = showTitle.toLowerCase();
  const terms = new Set<string>();
  for (const credit of characters) {
    for (const part of credit.split(/\s*\/\s*|\s*\(|\)/)) {
      const name = part.replace(/['"‘’“”]/g, " ").replace(/\s+/g, " ").trim();
      if (!name) continue;
      // "Man in Hallway", "Guard at Gate": a role description, not a name.
      const first = name.split(" ")[0].replace(/[.,]$/, "").toLowerCase();
      // (Honorifics are fine: "Ms. Casey" is a name.)
      const roleWord = NOT_NAMES.has(first) && !HONORIFICS.has(first);
      if (/\s(in|at|of|on|with|from|for|the)\s/.test(` ${name} `) || roleWord) continue;
      const words = name.split(" ").filter((w) => /^[A-Z][\p{L}-]{2,}$/u.test(w.replace(/[.,]$/, "")));
      if (words.length >= 2) terms.add(words.join(" "));
      for (const w of words) {
        const word = w.replace(/[.,]$/, "");
        if (NOT_NAMES.has(word.toLowerCase()) || title.includes(word.toLowerCase())) continue;
        terms.add(word);
      }
    }
  }
  return [...terms];
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Case-sensitive whole-word check, so "Mark Scout" blocks "Mark" but not "a mark" or "Marks". */
export function mentionsName(text: string, terms: readonly string[]): boolean {
  if (terms.length === 0) return false;
  const re = new RegExp(`(?<![\\p{L}])(?:${terms.map(escapeRe).join("|")})(?![\\p{L}])`, "u");
  return re.test(text);
}

// ── Cleaning Claude's picks ──────────────────────────────────────────

const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);
const songKey = (title: string, artist: string) =>
  `${title}|${artist}`.toLowerCase().replace(/[^a-z0-9|]+/g, "");

/**
 * Keeps only songs we can trust: non-empty, not duplicated, no character names in the reason, and
 * at most MAX_PER_ARTIST per artist (each credited artist on a collab counts). Title or tagline that
 * names a character falls back to something safe.
 */
export function normalizeMixtape(raw: RawMixtape, showTitle: string, nameTerms: readonly string[]): RawMixtape {
  const seen = new Set<string>();
  const perArtist = new Map<string, number>();
  const songs: RawMixtape["songs"] = [];
  for (const s of raw.songs) {
    const title = clean(s.title, 200);
    const artist = clean(s.artist, 200);
    const reason = clean(s.reason, 160);
    if (!title || !artist) continue;
    const key = songKey(title, artist);
    if (seen.has(key)) continue;
    if (mentionsName(reason, nameTerms)) continue;
    if (reason.split(" ").length > MAX_REASON_WORDS) continue; // the brief: reasons under 15 words
    const artists = splitArtists(artist).map((a) => a.toLowerCase());
    if (artists.some((a) => (perArtist.get(a) ?? 0) >= MAX_PER_ARTIST)) continue;
    seen.add(key);
    for (const a of artists) perArtist.set(a, (perArtist.get(a) ?? 0) + 1);
    songs.push({ title, artist, reason });
  }

  let title = clean(raw.title, 80);
  let tagline = clean(raw.tagline, 200);
  if (!title || mentionsName(title, nameTerms)) title = `${showTitle}, on tape`;
  if (mentionsName(tagline, nameTerms)) tagline = "";
  return { title, tagline, songs };
}

export type MatchResult =
  | { status: "matched"; track: NonNullable<MixtapeTrack["spotify"]> }
  | { status: "missing" } // Spotify answered: no such song (often a made-up one)
  | { status: "error" }; // Spotify couldn't be asked: keep the song with a search link

/**
 * Picks the final tape in Claude's order: songs Spotify found, plus songs Spotify couldn't be
 * asked about (shown with a search link). Songs Spotify says don't exist are dropped.
 */
export function assembleTracks(songs: RawMixtape["songs"], matches: readonly MatchResult[]): MixtapeTrack[] {
  const tracks: MixtapeTrack[] = [];
  songs.forEach((s, i) => {
    const m = matches[i];
    if (!m || m.status === "missing" || tracks.length >= TAPE_LENGTH) return;
    tracks.push({ ...s, spotify: m.status === "matched" ? m.track : null });
  });
  return tracks;
}
