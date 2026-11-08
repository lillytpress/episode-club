import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import { Icon } from "@/components/Icon";
import { SectionHeader } from "@/components/SectionHeader";
import { Avatar } from "@/components/Avatar";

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
      <header className="mb-8 flex items-center gap-3">
        <Avatar value={profile.avatar_emoji} className="size-12 ring-amber/50" emojiSize="text-2xl" />
        <div className="min-w-0">
          <p className="text-sm text-muted">Good evening,</p>
          <h1 className="display truncate text-3xl">{profile.display_name}</h1>
        </div>
      </header>

      <SectionHeader eyebrow="Now showing" icon="film" title="Your clubs" />

      {!clubs?.length ? (
        <div className="card glow py-8 text-center">
          <Icon name="seat" className="mx-auto size-10 text-amber" />
          <p className="display mt-3 text-3xl">The house is empty</p>
          <p className="mt-1 text-muted">Start a club for your friends, or join one with a ticket code.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4">
          {clubs.map((club) => {
            const count = club.club_members[0]?.count ?? 0;
            return (
              <li key={club.id}>
                <Link
                  href={`/clubs/${club.id}`}
                  className="group block overflow-hidden rounded-xl bg-coal ring-1 ring-cream/10 transition duration-200
                    hover:-translate-y-1 hover:shadow-glow focus-visible:shadow-glow focus-visible:outline-none active:scale-[0.98]"
                >
                  {/* the screen */}
                  <div className="relative grid aspect-[4/3] place-items-center bg-[radial-gradient(closest-side,rgb(242_181_68/0.18),transparent)]">
                    <span className="text-4xl drop-shadow-[0_0_14px_rgb(242_181_68/0.45)]">{club.emoji}</span>
                  </div>
                  <div className="border-t border-cream/8 px-3 py-2.5">
                    <p className="display line-clamp-2 text-xl">{club.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                      <Icon name="users" className="size-3.5 text-reel" />
                      {count} {count === 1 ? "member" : "members"}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Link href="/clubs/new" className="btn btn-primary">
          <Icon name="plus" /> New club
        </Link>
        <Link href="/join" className="btn btn-soft">
          <Icon name="ticket" /> Join
        </Link>
      </div>
    </>
  );
}
