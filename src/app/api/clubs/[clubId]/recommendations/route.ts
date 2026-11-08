import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { askClaudeForWatchNext, WATCH_NEXT_MODEL, WatchNextError } from "@/lib/claude";
import { searchShows } from "@/lib/tmdb";
import { normalizeWatchNext, pickTmdbMatch, type WatchNextResult } from "@/lib/watch-next";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COOLDOWN_MS = 60_000; // one fresh set of picks per club per minute

export const maxDuration = 90; // the Claude call can take a while

type TasteData = {
  members: { id: string; name: string }[];
  shows: { tmdb_id: number; name: string; year: number | null; members: { avg_rating: number | null }[] }[];
  snippets: unknown[];
};

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** POST /api/clubs/:clubId/recommendations → asks Claude for fresh picks, saves them, returns them. */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  if (!UUID_RE.test(clubId)) return fail("That club doesn't exist.", 404);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return fail("Please sign in again.", 401);

  // RLS: only members can see the club or its saved picks.
  const [{ data: club }, { data: existing }] = await Promise.all([
    supabase.from("clubs").select("id").eq("id", clubId).maybeSingle(),
    supabase.from("club_recommendations").select("generated_at").eq("club_id", clubId).maybeSingle(),
  ]);
  if (!club) return fail("You're not in that club.", 404);
  if (existing && Date.now() - new Date(existing.generated_at).getTime() < COOLDOWN_MS) {
    return fail("These picks are brand new. Give it a minute before refreshing.", 429);
  }

  // Only data every member may see (see migration 0006): per-show averages + unlocked review snippets.
  const { data: taste, error: tasteError } = await supabase.rpc("club_taste_data", { p_club_id: clubId });
  if (tasteError || !taste) {
    console.error("[watch-next] taste data:", tasteError);
    return fail("Couldn't read the club's ratings. Try again?", 500);
  }
  const data = taste as TasteData;
  const hasRatings = data.shows.some((s) => s.members.some((m) => m.avg_rating !== null));
  if (!hasRatings) {
    return fail("Rate a few episodes first so Claude has something to go on.", 422);
  }

  let result: WatchNextResult;
  try {
    const raw = await askClaudeForWatchNext(data);
    const picks = normalizeWatchNext(raw, data.members.map((m) => m.id));

    // Find each pick on TMDB for its poster and an id to add it with. A miss just means no poster/button.
    const recommendations = await Promise.all(
      picks.recommendations.map(async (rec) => {
        try {
          const match = pickTmdbMatch(await searchShows(rec.title), rec.title, rec.year);
          return {
            ...rec,
            title: match?.name ?? rec.title,
            year: rec.year ?? (match?.year ? Number(match.year) : null),
            tmdb_id: match?.id ?? null,
            poster_path: match?.poster_path ?? null,
          };
        } catch (err) {
          console.error("[watch-next] TMDB lookup failed for", rec.title, err);
          return { ...rec, tmdb_id: null, poster_path: null };
        }
      }),
    );
    result = { ...picks, recommendations };
  } catch (err) {
    if (err instanceof WatchNextError) return fail(err.userMessage, err.status);
    console.error("[watch-next] unexpected:", err);
    return fail("Something went wrong getting recommendations. Try again?", 500);
  }

  // Members can only read this table; the server writes it, so nobody can post fake "AI" picks.
  const row = { club_id: clubId, result, model: WATCH_NEXT_MODEL, generated_by: userId, generated_at: new Date().toISOString() };
  const { error: saveError } = await createAdminClient().from("club_recommendations").upsert(row, { onConflict: "club_id" });
  if (saveError) {
    // Still show the picks; they just won't be there on the next page load.
    console.error("[watch-next] save failed:", saveError);
  }

  return NextResponse.json({ recommendation: { result, model: row.model, generated_at: row.generated_at } });
}
