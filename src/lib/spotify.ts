import "server-only";
import { fieldedQuery, pickImage, pickTrack, plainQuery } from "./mixtape/spotify-match";

// Spotify search for Show Mixtape. Client Credentials flow: the app's own token, no user login.
// The client secret only ever exists on the server.

const TOKEN_URL = "https://accounts.spotify.com/api/token";
const API = "https://api.spotify.com/v1";
const TOKEN_EARLY_MS = 60_000; // refresh ~60s before Spotify says the token expires
const SEARCH_LIMIT = 5; // Spotify allows up to 10
const TIMEOUT_MS = 8_000;
const MAX_RETRY_AFTER_S = 5; // wait out a short 429 once; anything longer, give up on this song

export type SpotifyTrack = {
  id: string;
  title: string;
  artists: string[];
  album: string;
  albumArt: { url: string; width: number | null; height: number | null } | null;
  /** open.spotify.com link. */
  url: string;
};

/** Spotify couldn't be used for this lookup (not set up, rate-limited, down). Distinct from "no match" (null). */
export class SpotifyError extends Error {
  status: number;
  /** Spotify's JSON "reason", when it sends one. */
  reason?: string;
  constructor(message: string, status: number, reason?: string) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

type ApiTrack = {
  id: string;
  name: string;
  artists: { name: string }[];
  album: { name: string; images?: { url: string; width: number | null; height: number | null }[] };
  external_urls?: { spotify?: string };
};

// ── Token (cached per server instance) ───────────────────────────────

let cached: { token: string; refreshAt: number } | null = null;
let inFlight: Promise<string> | null = null;

async function getToken(): Promise<string> {
  if (cached && Date.now() < cached.refreshAt) return cached.token;
  // A mixtape searches ~16 songs at once: share one token request between them.
  inFlight ??= fetchToken().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function fetchToken(): Promise<string> {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) throw new SpotifyError("Missing SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET in .env.local.", 503);

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    // 400 invalid_client = wrong id/secret. Never log the credentials themselves.
    throw new SpotifyError(`Spotify token ${res.status}: ${body?.error ?? "unknown"}`, res.status === 400 ? 503 : res.status);
  }
  const body = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: body.access_token, refreshAt: Date.now() + body.expires_in * 1000 - TOKEN_EARLY_MS };
  return body.access_token;
}

// ── Search ───────────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Spotify errors look like { error: { status, message, reason? } }. */
async function readError(res: Response) {
  const body = await res.json().catch(() => null);
  const err = body?.error;
  return {
    message: typeof err === "string" ? err : (err?.message as string | undefined),
    reason: (typeof err === "object" ? err?.reason : body?.reason) as string | undefined,
  };
}

async function search(q: string): Promise<ApiTrack[]> {
  const url = new URL(`${API}/search`);
  url.search = new URLSearchParams({
    q,
    type: "track",
    limit: String(SEARCH_LIMIT),
    market: process.env.SPOTIFY_MARKET || "US",
  }).toString();

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${await getToken()}` },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) {
      const body = (await res.json()) as { tracks?: { items?: (ApiTrack | null)[] } };
      return (body.tracks?.items ?? []).filter((t): t is ApiTrack => !!t);
    }

    const { message, reason } = await readError(res);
    if (res.status === 401 && attempt === 0) {
      cached = null; // token revoked or expired early: get a new one and try once more
      continue;
    }
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after") ?? "1");
      console.warn(`[spotify] 429 rate limited (reason: ${reason ?? "none"}, retry-after: ${wait}s)`);
      if (attempt === 0 && Number.isFinite(wait) && wait <= MAX_RETRY_AFTER_S) {
        await sleep(Math.max(wait, 0.5) * 1000);
        continue;
      }
      throw new SpotifyError("Spotify is rate limiting us. Try again in a bit.", 429, reason);
    }
    if ([502, 503, 504].includes(res.status) && attempt === 0) {
      // Spotify sometimes 503s a burst of requests for a moment; one jittered retry clears it.
      console.warn(`[spotify] ${res.status} on search (reason: ${reason ?? "none"}); retrying once`);
      await sleep(300 + Math.random() * 400);
      continue;
    }
    throw new SpotifyError(`Spotify search ${res.status}: ${message ?? "unknown"}`, res.status >= 500 ? 502 : res.status, reason);
  }
}

function toTrack(t: ApiTrack): SpotifyTrack {
  return {
    id: t.id,
    title: t.name,
    artists: t.artists.map((a) => a.name),
    album: t.album.name,
    albumArt: pickImage(t.album.images),
    url: t.external_urls?.spotify ?? `https://open.spotify.com/track/${t.id}`,
  };
}

/**
 * Finds a song on Spotify. Tries a fielded search (track + artist), then once more with a plain
 * query. Accepts the first result by a loosely matching artist whose title is the same song.
 * Returns null when there's no such song; throws SpotifyError when Spotify itself can't be used.
 */
export async function searchTrack(title: string, artist: string): Promise<SpotifyTrack | null> {
  if (!title.trim() || !artist.trim()) return null;
  for (const q of [fieldedQuery(title, artist), plainQuery(title, artist)]) {
    const hit = pickTrack(await search(q), title, artist);
    if (hit) return toTrack(hit);
  }
  return null;
}
