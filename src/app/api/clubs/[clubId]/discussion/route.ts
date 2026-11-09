import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { askClaudeForDiscussionQuestions, DISCUSSION_MODEL, WatchNextError } from "@/lib/claude";
import { episodeLabel } from "@/lib/progress";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COOLDOWN_MS = 30_000; // "New questions" at most twice a minute per club and episode

export const maxDuration = 60;

const EpisodeParams = z.object({
  tmdbId: z.coerce.number().int().positive(),
  season: z.coerce.number().int().min(1),
  episode: z.coerce.number().int().min(0),
});
const PostBody = EpisodeParams.extend({ refresh: z.boolean().optional() });

type Saved = { questions: string[]; model: string; generated_at: string };
type MemberRow = { user_id: string; profiles: { display_name: string | null } | null };

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

async function signedIn() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  return { supabase, userId: claims?.claims?.sub as string | undefined };
}

/** GET /api/clubs/:clubId/discussion?tmdbId=&season=&episode= → the saved questions, if any. Never calls Claude. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  if (!UUID_RE.test(clubId)) return fail("That club doesn't exist.", 404);
  const parsed = EpisodeParams.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return fail("That episode doesn't exist.", 400);
  const { tmdbId, season, episode } = parsed.data;

  const { supabase, userId } = await signedIn();
  if (!userId) return fail("Please sign in again.", 401);

  // RLS: members only.
  const { data, error } = await supabase
    .from("club_discussion_questions")
    .select("questions, model, generated_at")
    .eq("club_id", clubId)
    .eq("tmdb_id", tmdbId)
    .eq("season_number", season)
    .eq("episode_number", episode)
    .maybeSingle<Saved>();
  if (error) {
    console.error("[discussion] read saved:", error);
    return fail("Couldn't load discussion questions.", 500);
  }
  return NextResponse.json({ discussion: data ?? null });
}

/** POST /api/clubs/:clubId/discussion → saved questions, or fresh ones from Claude when there are none (or refresh: true). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  if (!UUID_RE.test(clubId)) return fail("That club doesn't exist.", 404);
  const parsed = PostBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("That episode doesn't exist.", 400);
  const { tmdbId, season, episode, refresh } = parsed.data;

  const { supabase, userId } = await signedIn();
  if (!userId) return fail("Please sign in again.", 401);

  // RLS: only members can see the club, its shows, its member list, and its saved questions.
  const [{ data: link }, { data: memberRows }, { data: existing }, { data: show }, { data: ep }] = await Promise.all([
    supabase.from("club_shows").select("tmdb_id").eq("club_id", clubId).eq("tmdb_id", tmdbId).maybeSingle(),
    supabase.from("club_members").select("user_id, profiles(display_name)").eq("club_id", clubId).returns<MemberRow[]>(),
    supabase
      .from("club_discussion_questions")
      .select("questions, model, generated_at")
      .eq("club_id", clubId)
      .eq("tmdb_id", tmdbId)
      .eq("season_number", season)
      .eq("episode_number", episode)
      .maybeSingle<Saved>(),
    supabase.from("shows").select("name, first_air_date").eq("tmdb_id", tmdbId).maybeSingle(),
    supabase
      .from("episodes")
      .select("name, overview")
      .eq("tmdb_id", tmdbId)
      .eq("season_number", season)
      .eq("episode_number", episode)
      .maybeSingle(),
  ]);
  if (!link || !memberRows?.length) return fail("That show isn't in your club.", 404);
  if (!show || !ep) return fail("That episode doesn't exist.", 404);

  if (existing && !refresh) return NextResponse.json({ discussion: existing });
  if (existing && Date.now() - new Date(existing.generated_at).getTime() < COOLDOWN_MS) {
    return fail("These questions are brand new. Give them a minute before asking for more.", 429);
  }

  // Only once every member has logged this episode: then its ratings and reviews are unlocked for the
  // whole club (migration 0005), so questions quoting them can't leak anything to anyone.
  const memberIds = memberRows.map((m) => m.user_id);
  if (memberIds.length < 2) return fail("Discussion questions need at least two members.", 422);
  const [{ data: watches, error: watchError }, { data: reviews, error: reviewError }] = await Promise.all([
    supabase
      .from("episode_watches")
      .select("user_id")
      .eq("tmdb_id", tmdbId)
      .eq("season_number", season)
      .eq("episode_number", episode)
      .in("user_id", memberIds),
    supabase
      .from("episode_reviews")
      .select("user_id, rating, review")
      .eq("tmdb_id", tmdbId)
      .eq("season_number", season)
      .eq("episode_number", episode)
      .in("user_id", memberIds),
  ]);
  if (watchError || reviewError) {
    console.error("[discussion] episode data:", watchError ?? reviewError);
    return fail("Couldn't read the club's reviews. Try again?", 500);
  }
  const watchedBy = new Set((watches ?? []).map((w) => w.user_id));
  if (!memberIds.every((id) => watchedBy.has(id))) {
    return fail("Questions unlock once everyone has watched this episode.", 409);
  }

  const reviewBy = new Map((reviews ?? []).map((r) => [r.user_id, r]));
  let questions: string[];
  try {
    questions = await askClaudeForDiscussionQuestions({
      show: { name: show.name, year: show.first_air_date ? Number(show.first_air_date.slice(0, 4)) : null },
      episode: {
        label: episodeLabel({ season_number: season, episode_number: episode }),
        title: ep.name || "Untitled",
        synopsis: ep.overview || null,
      },
      members: memberRows.map((m) => {
        const r = reviewBy.get(m.user_id);
        return {
          name: m.profiles?.display_name ?? "A member",
          rating: r?.rating ?? null,
          review: r?.review ? r.review.slice(0, 600) : null,
        };
      }),
      avoid: existing?.questions,
    });
  } catch (err) {
    if (err instanceof WatchNextError) return fail(err.userMessage, err.status);
    console.error("[discussion] unexpected:", err);
    return fail("Something went wrong writing questions. Try again?", 500);
  }

  // Members can only read this table; the server writes it, so nobody can post fake "AI" questions.
  const row = {
    club_id: clubId,
    tmdb_id: tmdbId,
    season_number: season,
    episode_number: episode,
    questions,
    model: DISCUSSION_MODEL,
    generated_by: userId,
    generated_at: new Date().toISOString(),
  };
  const { error: saveError } = await createAdminClient()
    .from("club_discussion_questions")
    .upsert(row, { onConflict: "club_id,tmdb_id,season_number,episode_number" });
  if (saveError) {
    // Still show them; they just won't be there on the next page load.
    console.error("[discussion] save failed:", saveError);
  }

  return NextResponse.json({ discussion: { questions, model: row.model, generated_at: row.generated_at } });
}
