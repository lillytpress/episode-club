import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { askClaudeForMixtape, MIXTAPE_MODEL, WatchNextError } from "@/lib/claude";
import { getShowForMixtape } from "@/lib/tmdb";
import { searchTrack } from "@/lib/spotify";
import { MIXTAPE_SYSTEM } from "@/lib/mixtape/prompt";
import {
  assembleTracks,
  characterNameTerms,
  hashInput,
  MIN_TRACKS,
  normalizeMixtape,
  REMIXES_PER_DAY,
  yearsAired,
  type MatchResult,
  type Mixtape,
  type MixtapeInput,
} from "@/lib/mixtape/mixtape";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_MS = 24 * 3600_000;
const COLUMNS = "id, title, tagline, tracks, input_hash, created_by, created_at";

export const maxDuration = 90; // Claude + 16 Spotify lookups

type Params = { params: Promise<{ clubId: string; showId: string }> };
type Row = Mixtape & { input_hash: string };

const PostBody = z.object({ remix: z.boolean().optional() }).nullable();
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const publicTape = (row: Row): Mixtape => ({
  id: row.id,
  title: row.title,
  tagline: row.tagline,
  tracks: row.tracks,
  created_by: row.created_by,
  created_at: row.created_at,
});

async function readContext(clubId: string, tmdbId: number) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) return { userId: null } as const;

  // RLS: only members see the club's shows and its tapes, so a non-member gets nothing back.
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const [linkRes, latestRes, remixRes] = await Promise.all([
    supabase.from("club_shows").select("tmdb_id").eq("club_id", clubId).eq("tmdb_id", tmdbId).maybeSingle(),
    supabase
      .from("show_mixtapes")
      .select(COLUMNS)
      .eq("club_id", clubId)
      .eq("tmdb_id", tmdbId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<Row>(),
    // Not a HEAD request: those report success even when the table is missing.
    supabase
      .from("show_mixtapes")
      .select("id", { count: "exact" })
      .eq("club_id", clubId)
      .eq("tmdb_id", tmdbId)
      .eq("remix", true)
      .gte("created_at", since)
      .limit(1),
  ]);
  const readError = linkRes.error ?? latestRes.error ?? remixRes.error;
  if (readError) {
    console.error("[mixtape] read failed:", readError);
    return { userId, readError } as const;
  }
  return { userId, link: linkRes.data, latest: latestRes.data, remixesUsed: remixRes.count ?? 0 } as const;
}

function parseParams(clubId: string, showId: string) {
  const tmdbId = Number(showId);
  if (!UUID_RE.test(clubId) || !/^\d+$/.test(showId) || !Number.isSafeInteger(tmdbId) || tmdbId <= 0) return null;
  return { clubId, tmdbId };
}

/** GET /api/clubs/:clubId/shows/:showId/mixtape → the newest saved tape (or null). Never calls Claude. */
export async function GET(_request: NextRequest, { params }: Params) {
  const { clubId, showId } = await params;
  const ids = parseParams(clubId, showId);
  if (!ids) return fail("That show isn't in your club.", 404);

  const ctx = await readContext(ids.clubId, ids.tmdbId);
  if (!ctx.userId) return fail("Please sign in again.", 401);
  if (ctx.readError) return fail("Couldn't load the mixtape. Try again?", 500);
  if (!ctx.link) return fail("That show isn't in your club.", 404);
  return NextResponse.json({
    mixtape: ctx.latest ? publicTape(ctx.latest) : null,
    remixesLeft: Math.max(0, REMIXES_PER_DAY - ctx.remixesUsed),
  });
}

/**
 * POST /api/clubs/:clubId/shows/:showId/mixtape → the cached tape when the show's info hasn't changed,
 * otherwise a fresh one from Claude. { remix: true } always makes a new one (3 per show per club per day).
 */
export async function POST(request: NextRequest, { params }: Params) {
  const { clubId, showId } = await params;
  const ids = parseParams(clubId, showId);
  if (!ids) return fail("That show isn't in your club.", 404);
  const body = PostBody.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("That request didn't make sense.", 400);

  const ctx = await readContext(ids.clubId, ids.tmdbId);
  if (!ctx.userId) return fail("Please sign in again.", 401);
  if (ctx.readError) return fail("Couldn't load the mixtape. Try again?", 500);
  if (!ctx.link) return fail("That show isn't in your club.", 404);
  const { userId, latest } = ctx;
  const remix = !!body.data?.remix && !!latest; // nothing to remix yet → just make the first tape
  const remixesLeft = Math.max(0, REMIXES_PER_DAY - ctx.remixesUsed);
  if (remix && remixesLeft === 0) {
    return fail(`That's ${REMIXES_PER_DAY} remixes today for this show. Try again tomorrow.`, 429);
  }

  // Series-level facts only: no season or episode overviews.
  let show;
  try {
    show = await getShowForMixtape(ids.tmdbId);
  } catch (err) {
    console.error("[mixtape] TMDB:", err);
    if (latest && !remix) return NextResponse.json({ mixtape: publicTape(latest), remixesLeft, cached: true });
    return fail("Couldn't reach TMDB for this show's details. Try again in a bit.", 502);
  }
  const input: MixtapeInput = {
    title: show.name,
    genres: show.genres,
    years: yearsAired(show.firstAirDate, show.lastAirDate, show.ongoing),
    overview: show.overview,
  };
  const inputHash = hashInput(MIXTAPE_MODEL, MIXTAPE_SYSTEM, input);

  if (!remix && latest?.input_hash === inputHash) {
    return NextResponse.json({ mixtape: publicTape(latest), remixesLeft, cached: true });
  }

  let tape;
  try {
    const previous = remix ? { title: latest.title, songs: latest.tracks.map((t) => `${t.title} - ${t.artist}`) } : null;
    const raw = await askClaudeForMixtape(input, previous);
    tape = normalizeMixtape(raw, show.name, characterNameTerms(show.characters, show.name));
    if (tape.songs.length < raw.songs.length) {
      console.info(`[mixtape] kept ${tape.songs.length}/${raw.songs.length} picks after name/artist/duplicate checks`);
    }
  } catch (err) {
    if (err instanceof WatchNextError) return fail(err.userMessage, err.status);
    console.error("[mixtape] unexpected:", err);
    return fail("Something went wrong making the mixtape. Try again?", 500);
  }

  // Match every pick on Spotify at once. A failed lookup keeps the song (shown with a search link);
  // "no such song" drops it, since that's usually a song that doesn't exist.
  const settled = await Promise.allSettled(tape.songs.map((s) => searchTrack(s.title, s.artist)));
  const matches: MatchResult[] = settled.map((r) => {
    if (r.status === "rejected") return { status: "error" };
    if (!r.value) return { status: "missing" };
    const { id, url, album, albumArt } = r.value;
    return { status: "matched", track: { id, url, album, albumArt } };
  });
  const failed = settled.filter((r) => r.status === "rejected");
  if (failed.length) console.warn(`[mixtape] ${failed.length} Spotify lookups failed:`, (failed[0] as PromiseRejectedResult).reason);
  const tracks = assembleTracks(tape.songs, matches);
  if (tracks.length < MIN_TRACKS) {
    console.error(`[mixtape] only ${tracks.length} usable tracks`, matches.map((m) => m.status));
    return fail("Couldn't find enough of those songs. Try again?", 502);
  }

  // Members can only read this table; the server writes it, so nobody can post a fake "AI" tape.
  const { data: saved, error: saveError } = await createAdminClient()
    .from("show_mixtapes")
    .insert({
      club_id: ids.clubId,
      tmdb_id: ids.tmdbId,
      title: tape.title,
      tagline: tape.tagline,
      tracks,
      input_hash: inputHash,
      model: MIXTAPE_MODEL,
      remix,
      created_by: userId,
    })
    .select(COLUMNS)
    .single<Row>();
  if (saveError || !saved) {
    console.error("[mixtape] save failed:", saveError);
    return fail("Made the tape but couldn't save it. Try again?", 500);
  }

  return NextResponse.json({ mixtape: publicTape(saved), remixesLeft: remix ? remixesLeft - 1 : remixesLeft, cached: false });
}
