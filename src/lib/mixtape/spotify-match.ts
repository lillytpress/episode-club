// Pure helpers for matching Claude's song picks to Spotify search results.
// No imports, so they're unit-testable with plain `node --test`.

/** Lowercase, strip accents and punctuation, "&" → "and", drop a leading "the". */
export function normalizeName(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the /, "");
}

/** "Jordana, TV Girl" / "Khruangbin & Leon Bridges" / "X feat. Y" → each credited artist. */
export function splitArtists(artist: string): string[] {
  return artist
    .split(/\s*(?:,|;|\s&\s|\sfeat\.?\s|\sft\.?\s|\sfeaturing\s|\swith\s)\s*/i)
    .map((a) => a.trim())
    .filter(Boolean);
}

/** a and b name the same act, allowing small differences ("The Sundays" vs "Sundays", "Mac Demarco"). */
function sameName(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  // Containment only for names long enough not to match by accident ("ivy" inside "ivy league").
  return short.length >= 4 && (` ${long} `).includes(` ${short} `);
}

/** True when any artist Claude credited matches any artist on the Spotify result. */
export function artistMatches(requested: string, resultArtists: readonly string[]): boolean {
  const wanted = [requested, ...splitArtists(requested)].map(normalizeName);
  const got = resultArtists.map(normalizeName);
  return wanted.some((w) => got.some((g) => sameName(w, g)));
}

/** Drop "(Remastered 2009)", " - Live", "[Acoustic]" etc. so versions still match the song. */
function coreTitle(title: string): string {
  return normalizeName(title.replace(/\s*[([].*?[)\]]\s*/g, " ").replace(/\s+-\s+.*$/, ""));
}

/**
 * True when the Spotify title is the requested song, allowing version suffixes on either side.
 * Without this, a plain-query fallback for a made-up song can "find" a different song by the
 * same artist.
 */
export function titleMatches(requested: string, resultTitle: string): boolean {
  const a = coreTitle(requested);
  const b = coreTitle(resultTitle);
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 4 && long.startsWith(short);
}

/** Spotify's field filters choke on quotes; keep the text otherwise as-is. */
const clean = (s: string) => s.replace(/["]/g, " ").replace(/\s+/g, " ").trim();

/** First attempt: fielded search on the song title and the first credited artist. */
export function fieldedQuery(title: string, artist: string): string {
  const first = splitArtists(artist)[0] ?? artist;
  return `track:${clean(title)} artist:${clean(first)}`;
}

/** Retry: a plain keyword search, which is more forgiving of odd titles and featured artists. */
export function plainQuery(title: string, artist: string): string {
  return clean(`${title} ${splitArtists(artist)[0] ?? artist}`);
}

/** The first result that is the right song by the right artist, or null. */
export function pickTrack<T extends { name: string; artists: { name: string }[] }>(
  items: readonly T[],
  title: string,
  artist: string,
): T | null {
  return (
    items.find((t) => artistMatches(artist, t.artists.map((a) => a.name)) && titleMatches(title, t.name)) ?? null
  );
}

/** Album art closest to 300px wide (Spotify lists 640, 300, 64). */
export function pickImage<T extends { url: string; width: number | null; height: number | null }>(
  images: readonly T[] | undefined,
): T | null {
  if (!images?.length) return null;
  return [...images].sort((a, b) => Math.abs((a.width ?? 300) - 300) - Math.abs((b.width ?? 300) - 300))[0];
}

/** A plain Spotify search link, for when matching fails or Spotify is down. */
export function spotifySearchUrl(title: string, artist: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`)}`;
}
