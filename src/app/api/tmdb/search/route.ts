import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { searchShows, TmdbError } from "@/lib/tmdb";

/** GET /api/tmdb/search?q=… → TV results. The TMDB token stays on the server. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 1 || q.length > 100) return NextResponse.json({ results: [] });

  try {
    return NextResponse.json({ results: await searchShows(q) });
  } catch (err) {
    console.error("[tmdb search]", err);
    const status = err instanceof TmdbError && err.status === 429 ? 429 : 502;
    return NextResponse.json(
      { error: status === 429 ? "TMDB is busy. Try again in a moment." : "Couldn't reach TMDB right now." },
      { status },
    );
  }
}
