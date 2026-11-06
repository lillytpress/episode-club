import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { InviteCode } from "@/components/InviteCode";
import { Poster } from "@/components/Poster";

type Member = {
  user_id: string;
  role: "owner" | "member";
  profiles: { display_name: string | null; avatar_emoji: string } | null;
};

type Club = {
  id: string;
  name: string;
  emoji: string;
  invite_code: string;
  club_members: Member[];
};

type ClubShow = {
  tmdb_id: number;
  shows: { name: string; poster_path: string | null; number_of_seasons: number; number_of_episodes: number } | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ClubHomePage({
  params,
  searchParams,
}: {
  params: Promise<{ clubId: string }>;
  searchParams: Promise<{ new?: string; joined?: string }>;
}) {
  const { clubId } = await params;
  const { new: isNew, joined } = await searchParams;
  if (!UUID_RE.test(clubId)) notFound();

  const { supabase, userId } = await requireProfile();

  // RLS: returns nothing unless you're a member.
  const { data: club } = await supabase
    .from("clubs")
    .select("id, name, emoji, invite_code, club_members(user_id, role, profiles(display_name, avatar_emoji))")
    .eq("id", clubId)
    .maybeSingle<Club>();

  if (!club) notFound();

  const { data: showRows } = await supabase
    .from("club_shows")
    .select("tmdb_id, shows(name, poster_path, number_of_seasons, number_of_episodes)")
    .eq("club_id", club.id)
    .order("added_at", { ascending: false })
    .returns<ClubShow[]>();
  const shows = showRows ?? [];

  const members = [...club.club_members].sort((a, b) => (a.role === "owner" ? -1 : b.role === "owner" ? 1 : 0));

  return (
    <>
      <Link href="/clubs" className="text-sm font-semibold text-cocoa-soft">← Clubs</Link>

      <header className="tv mt-2 bg-peach">
        <div className="tv-screen text-center">
          <p className="text-6xl">{club.emoji}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold">{club.name}</h1>
        </div>
        <div className="tv-knobs" aria-hidden><span /><span /></div>
      </header>

      {(isNew || joined) && (
        <p role="status" className="mt-4 rounded-2xl bg-mint/80 px-4 py-3 text-center font-semibold">
          {isNew ? "🎉 Your club is live! Share the code below." : "🎉 You're in! Welcome to the club."}
        </p>
      )}

      <section className="mt-5">
        <InviteCode code={club.invite_code} clubName={club.name} />
      </section>

      <section className="card mt-5">
        <h2 className="mb-3 font-display text-xl">Members · {members.length}</h2>
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 rounded-2xl bg-cream px-3 py-2">
              <span className="flex size-10 items-center justify-center rounded-xl bg-white text-2xl">
                {m.profiles?.avatar_emoji ?? "📺"}
              </span>
              <span className="flex-1 font-semibold">
                {m.profiles?.display_name ?? "New friend"}
                {m.user_id === userId && <span className="font-normal text-cocoa-soft"> (you)</span>}
              </span>
              {m.role === "owner" && <span className="rounded-full bg-butter px-2.5 py-0.5 text-xs font-bold">👑 host</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl">Now airing 📺</h2>
          {shows.length > 0 && (
            <Link href={`/clubs/${club.id}/add`} className="btn btn-soft min-h-10 px-4 text-base">＋ Add</Link>
          )}
        </div>

        {shows.length === 0 ? (
          <div className="card text-center">
            <p className="text-4xl">📡</p>
            <p className="mt-1 font-display text-lg">Nothing on the telly yet</p>
            <p className="mt-1 mb-4 text-cocoa-soft">Pick the club&apos;s first show.</p>
            <Link href={`/clubs/${club.id}/add`} className="btn btn-primary w-full">＋ Add a show</Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {shows.map(({ tmdb_id, shows: show }) =>
              show ? (
                <li key={tmdb_id} className="rounded-3xl bg-white/85 p-2.5 shadow-soft ring-1 ring-cocoa/5">
                  <Poster path={show.poster_path} title={show.name} />
                  <p className="mt-2 line-clamp-2 px-0.5 font-display text-base leading-tight">{show.name}</p>
                  <p className="px-0.5 text-sm text-cocoa-soft">
                    {show.number_of_seasons} {show.number_of_seasons === 1 ? "season" : "seasons"} · {show.number_of_episodes} eps
                  </p>
                </li>
              ) : null,
            )}
          </ul>
        )}
      </section>
    </>
  );
}
