import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { InviteCode } from "@/components/InviteCode";
import { EmptyState } from "@/components/EmptyState";
import { EmptyRowScene, ProjectorBeamScene } from "@/components/Scenes";
import { Poster } from "@/components/Poster";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { Notice } from "@/components/FormError";
import { BackLink, SectionHeader } from "@/components/SectionHeader";
import { RestoreShowButton } from "@/components/RestoreShowButton";
import { AdderBadge } from "@/components/AdderBadge";
import { WatchNext, type SavedWatchNext } from "@/components/WatchNext";
import { ClubNameEditor } from "@/components/ClubNameEditor";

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
  added_by: string | null; // null: added by someone who deleted their account
  archived_at: string | null;
  archived_by: string | null;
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
    .select("tmdb_id, added_by, archived_at, archived_by, shows(name, poster_path, number_of_seasons, number_of_episodes)")
    .eq("club_id", club.id)
    .order("added_at", { ascending: false })
    .returns<ClubShow[]>();
  // On the bill vs. the "Watched together" shelf (archived, most recently removed first).
  const shows = (showRows ?? []).filter((s) => !s.archived_at);
  const shelf = (showRows ?? [])
    .filter((s) => s.archived_at)
    .sort((a, b) => b.archived_at!.localeCompare(a.archived_at!));

  // Saved AI picks (RLS: members only). Generated on demand via the Refresh button, never on page load.
  const { data: savedPicks } = await supabase
    .from("club_recommendations")
    .select("result, model, generated_at")
    .eq("club_id", club.id)
    .maybeSingle<SavedWatchNext>();
  const renderedAt = new Date().getTime(); // for "updated 3 hr ago"; the client takes over after a refresh

  const isHost = club.club_members.some((m) => m.user_id === userId && m.role === "owner");
  // Names for "Added by" / "Removed by". Someone who has left the club can't be looked up.
  const memberById = new Map(club.club_members.map((m) => [m.user_id, m.profiles]));
  const nameOf = (id: string | null) =>
    !id ? null : id === userId ? "you" : (memberById.get(id)?.display_name ?? "a former member");
  const members = [...club.club_members].sort((a, b) => (a.role === "owner" ? -1 : b.role === "owner" ? 1 : 0));

  return (
    <>
      <BackLink href="/clubs">Clubs</BackLink>

      <header className="glow mt-4">
        <div className="marquee text-center">
          <p className="eyebrow">Club presents</p>
          <p className="mt-3 text-5xl drop-shadow-[0_0_18px_rgb(242_181_68/0.5)]">{club.emoji}</p>
          <ClubNameEditor clubId={club.id} name={club.name} isHost={isHost} />
          <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-muted">
            <Icon name="users" className="size-4 text-reel" />
            {members.length} in the audience · {shows.length} {shows.length === 1 ? "show" : "shows"}
          </p>
        </div>
      </header>

      {(isNew || joined) && (
        <div className="mt-4">
          <Notice>{isNew ? "🎉 Your club is open! Hand out the ticket below." : "🎉 You're in. Find a seat."}</Notice>
        </div>
      )}

      <section className="mt-10">
        <SectionHeader
          eyebrow="Now showing"
          icon="film"
          title="On the bill"
          action={
            shows.length > 0 && (
              <Link href={`/clubs/${club.id}/add`} className="btn btn-soft min-h-10 px-4 text-sm">
                <Icon name="plus" className="size-4" /> Add
              </Link>
            )
          }
        />

        {shows.length === 0 ? (
          <EmptyState
            scene={<ProjectorBeamScene />}
            title="Nothing's playing yet"
            action={
              <Link href={`/clubs/${club.id}/add`} className="btn btn-primary w-full">
                <Icon name="plus" /> Add a show
              </Link>
            }
          >
            Add a show to start the reel.
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
            {shows.map(({ tmdb_id, added_by, shows: show }) =>
              show ? (
                <li key={tmdb_id} className="group relative">
                  <AdderBadge
                    name={nameOf(added_by) ?? "a former member"}
                    avatar={added_by ? (memberById.get(added_by)?.avatar_emoji ?? null) : null}
                  />
                  <Link href={`/shows/${tmdb_id}?club=${club.id}`} className="block rounded-lg outline-none">
                    <Poster path={show.poster_path} title={show.name} />
                    <p className="mt-2.5 line-clamp-2 text-sm font-semibold leading-snug">{show.name}</p>
                    <p className="text-xs text-muted">
                      {show.number_of_seasons} {show.number_of_seasons === 1 ? "season" : "seasons"} · {show.number_of_episodes} eps
                    </p>
                  </Link>
                </li>
              ) : null,
            )}
          </ul>
        )}
      </section>

      {shows.length > 0 && (
        <section className="mt-10">
          <SectionHeader eyebrow="Coming up" icon="popcorn" title="What should we watch next?" />
          <WatchNext
            clubId={club.id}
            initial={savedPicks ?? null}
            members={club.club_members.map((m) => ({
              id: m.user_id,
              name: m.profiles?.display_name ?? "New friend",
              avatar: m.profiles?.avatar_emoji ?? null,
            }))}
            onBill={shows.map((s) => s.tmdb_id)}
            now={renderedAt}
          />
        </section>
      )}

      <section className="mt-10">
        <SectionHeader eyebrow="Box office" icon="ticket" title="Invite friends" />
        {members.length === 1 ? (
          <EmptyState scene={<EmptyRowScene />} title="Save a seat for a friend">
            It&apos;s a private screening for one so far. Hand out the ticket below.
            <div className="mt-5 text-left">
              <InviteCode code={club.invite_code} clubName={club.name} />
            </div>
          </EmptyState>
        ) : (
          <InviteCode code={club.invite_code} clubName={club.name} />
        )}
      </section>

      <section className="mt-10">
        <SectionHeader eyebrow="Tonight's audience" icon="users" title={`The audience · ${members.length}`} />
        <ul className="divide-y divide-cream/8 overflow-hidden rounded-2xl bg-coal/90 ring-1 ring-cream/8">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 px-4 py-3">
              <Avatar value={m.profiles?.avatar_emoji} />
              <span className="flex-1 font-semibold">
                {m.profiles?.display_name ?? "New friend"}
                {m.user_id === userId && <span className="font-normal text-muted"> (you)</span>}
              </span>
              {m.role === "owner" && (
                <span className="flex items-center gap-1 rounded-full bg-amber/12 px-2.5 py-1 text-[0.65rem] font-bold tracking-[0.15em] text-amber uppercase ring-1 ring-amber/30">
                  <Icon name="crown" className="size-3" /> Host
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {shelf.length > 0 && (
        <section className="mt-12">
          <SectionHeader eyebrow="The archive" icon="film" title="Watched together" />
          <p className="-mt-2 mb-4 text-sm text-muted">
            Off the bill, but every log, rating and review is still here.
            {!isHost && " Only the host can bring a show back."}
          </p>
          <ul className="grid grid-cols-3 gap-x-3 gap-y-5">
            {shelf.map(({ tmdb_id, archived_by, shows: show }) =>
              show ? (
                <li key={tmdb_id} className="group">
                  <Link href={`/shows/${tmdb_id}?club=${club.id}`} className="block rounded-lg outline-none">
                    <div className="opacity-75 grayscale-[35%] transition group-hover:opacity-100 group-hover:grayscale-0">
                      <Poster path={show.poster_path} title={show.name} size="w185" />
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-cream/85">{show.name}</p>
                  </Link>
                  <p className="mt-0.5 truncate text-[0.7rem] text-cream/55">
                    {archived_by ? `Removed by ${nameOf(archived_by)}` : "Removed"}
                  </p>
                  {isHost && (
                    <div className="mt-2">
                      <RestoreShowButton clubId={club.id} tmdbId={tmdb_id} />
                    </div>
                  )}
                </li>
              ) : null,
            )}
          </ul>
        </section>
      )}
    </>
  );
}
