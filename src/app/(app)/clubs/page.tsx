import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";

const FRAME_COLORS = ["bg-peach", "bg-mint", "bg-lavender", "bg-butter", "bg-rose"];

type ClubRow = { id: string; name: string; emoji: string; club_members: { count: number }[] };

export default async function ClubsPage() {
  const { supabase, profile } = await requireProfile();

  // RLS only returns clubs you're a member of.
  const { data: clubs } = await supabase
    .from("clubs")
    .select("id, name, emoji, club_members(count)")
    .order("created_at", { ascending: false })
    .returns<ClubRow[]>();

  return (
    <>
      <header className="mb-6 flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-3xl shadow-soft">
          {profile.avatar_emoji}
        </span>
        <div>
          <p className="text-sm text-cocoa-soft">Welcome back,</p>
          <h1 className="font-display text-2xl font-semibold leading-tight">{profile.display_name}</h1>
        </div>
      </header>

      <h2 className="mb-3 font-display text-xl">Your clubs</h2>

      {!clubs?.length ? (
        <div className="card text-center">
          <p className="text-5xl">🛋️</p>
          <p className="mt-2 font-display text-xl">No clubs yet</p>
          <p className="mt-1 text-cocoa-soft">Start one for your friends, or join with an invite code.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4">
          {clubs.map((club, i) => {
            const count = club.club_members[0]?.count ?? 0;
            return (
              <li key={club.id}>
                <Link href={`/clubs/${club.id}`} className={`tv block ${FRAME_COLORS[i % FRAME_COLORS.length]} transition active:scale-[0.98]`}>
                  <div className="tv-screen flex aspect-[4/3] flex-col items-center justify-center p-3 text-center">
                    <span className="text-4xl">{club.emoji}</span>
                    <span className="mt-1 line-clamp-2 font-display text-base font-medium leading-tight">{club.name}</span>
                  </div>
                  <span className="absolute bottom-2 left-5 text-xs font-semibold text-cocoa/60">
                    {count} {count === 1 ? "member" : "members"}
                  </span>
                  <div className="tv-knobs" aria-hidden><span /><span /></div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Link href="/clubs/new" className="btn btn-primary">＋ New club</Link>
        <Link href="/join" className="btn btn-soft">🎟️ Join</Link>
      </div>
    </>
  );
}
