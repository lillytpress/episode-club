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
import { ClassicPicks } from "@/components/ClassicPicks";
import { ClubNameEditor } from "@/components/ClubNameEditor";
import { LocalDate } from "@/components/LocalDate";
import { getSeasonStatus } from "@/lib/tmdb";
import { averageRating, newSeasonSince, type NewSeason, type ShelfReason } from "@/lib/shelf";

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
  shelf_reason: ShelfReason | null; // null: shelved before finished/dropped existed ("Removed")
  finished_season: number | null;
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
    .select("tmdb_id, added_by, archived_at, archived_by, shelf_reason, finished_season, shows(name, poster_path, number_of_seasons, number_of_episodes)")
    .eq("club_id", club.id)
    .order("added_at", { ascending: false })
    .returns<ClubShow[]>();
  // On the bill vs. the "Watched together" shelf (archived, most recently removed first).
  const shows = (showRows ?? []).filter((s) => !s.archived_at);
  const shelf = (showRows ?? [])
    .filter((s) => s.archived_at)
    .sort((a, b) => b.archived_at!.localeCompare(a.archived_at!));

  // Finished shows: the club's average rating, and whether a new season has come out since.
  const finishedShelf = shelf.filter((s) => s.shelf_reason === "finished");
  const memberIds = club.club_members.map((m) => m.user_id);
  const [ratingRows, seasonStatuses] = await Promise.all([
    finishedShelf.length ? readRatings(supabase, memberIds, finishedShelf.map((s) => s.tmdb_id)) : [],
    Promise.all(finishedShelf.map((s) => getSeasonStatus(s.tmdb_id))), // cached 12h; null if TMDB fails
  ]);
  const shelfAverage = new Map(
    finishedShelf.map((s) => [s.tmdb_id, averageRating(ratingRows.filter((r) => r.tmdb_id === s.tmdb_id).map((r) => r.rating))]),
  );
  const newSeason = new Map<number, NewSeason | null>(
    finishedShelf.map((s, i) => [s.tmdb_id, newSeasonSince(s.finished_season, seasonStatuses[i])]),
  );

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

      {/* Classic TV picks (ClubRec, ECE 386 final project). AI attribution: written with Claude Code (Claude Opus 5.5). */}
      {shows.length > 0 && (
        <section className="mt-10">
          <SectionHeader eyebrow="From the vault" icon="film" title="Classic TV picks" />
          <ClassicPicks
            clubId={club.id}
            members={club.club_members.map((m) => ({
              id: m.user_id,
              name: m.profiles?.display_name ?? "New friend",
              avatar: m.profiles?.avatar_emoji ?? null,
            }))}
            onBill={shows.map((s) => s.tmdb_id)}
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
            Finished and dropped shows. Every log, rating and review is still here.
            {!isHost && " Only the host can bring a show back."}
          </p>
          <ul className="grid grid-cols-3 gap-x-3 gap-y-5">
            {shelf.map(({ tmdb_id, archived_at, archived_by, shelf_reason, shows: show }) => {
              if (!show) return null;
              const finished = shelf_reason === "finished";
              const fresh = newSeason.get(tmdb_id);
              const avg = shelfAverage.get(tmdb_id);
              return (
                <li key={tmdb_id} className="group">
                  <Link href={`/shows/${tmdb_id}?club=${club.id}`} className="block rounded-lg outline-none">
                    <div className="relative">
                      <div
                        className={
                          finished
                            ? "transition group-hover:brightness-110"
                            : "opacity-75 grayscale-[35%] transition group-hover:opacity-100 group-hover:grayscale-0"
                        }
                      >
                        <Poster path={show.poster_path} title={show.name} size="w185" />
                      </div>
                      {finished && (
                        <span
                          aria-hidden
                          className="display pointer-events-none absolute right-1.5 bottom-2 left-1.5 -rotate-6 rounded-sm border-2 border-amber bg-ink/80 py-0.5 text-center text-sm tracking-[0.15em] text-amber shadow-[0_0_14px_rgb(242_181_68/0.35)]"
                        >
                          The End
                        </span>
                      )}
                      {fresh && (
                        <span className="absolute top-1.5 left-1.5 rounded-full bg-seat px-2 py-0.5 text-[0.6rem] font-bold tracking-wider text-cream uppercase shadow-card">
                          {fresh.aired ? "New season" : `S${fresh.season} coming`}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-cream/85">
                      {show.name}
                      {finished && <span className="sr-only"> (finished)</span>}
                    </p>
                  </Link>
                  <p className="mt-0.5 truncate text-[0.7rem] text-cream/55">
                    {finished ? (
                      <>
                        Finished <LocalDate iso={archived_at!} />
                      </>
                    ) : (
                      `${shelf_reason === "dropped" ? "Dropped" : "Removed"}${archived_by ? ` by ${nameOf(archived_by)}` : ""}`
                    )}
                  </p>
                  {finished && avg != null && (
                    <p className="truncate text-[0.7rem] text-cream/55">
                      <span className="text-amber">★ {avg.toFixed(1)}</span> club avg
                    </p>
                  )}
                  {fresh && !fresh.aired && fresh.airDate && (
                    <p className="truncate text-[0.7rem] text-cream/55">
                      Back <LocalDate iso={`${fresh.airDate}T12:00:00Z`} />
                    </p>
                  )}
                  {isHost && (
                    <div className="mt-2">
                      <RestoreShowButton clubId={club.id} tmdbId={tmdb_id} label={fresh?.aired ? "Bring it back" : "Restore"} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

type RatingRow = { tmdb_id: number; rating: number | null };

/** Club members' episode ratings for these shows (RLS: only the reviews you've unlocked), in pages. */
async function readRatings(
  supabase: Awaited<ReturnType<typeof requireProfile>>["supabase"],
  memberIds: string[],
  tmdbIds: number[],
): Promise<RatingRow[]> {
  const rows: RatingRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("episode_reviews")
      .select("tmdb_id, rating")
      .in("user_id", memberIds)
      .in("tmdb_id", tmdbIds)
      .not("rating", "is", null)
      .order("tmdb_id")
      .order("user_id")
      .order("season_number")
      .order("episode_number")
      .range(from, from + 999)
      .returns<RatingRow[]>();
    if (error) {
      console.error("[club page] ratings:", error);
      return rows; // the average is a nice-to-have
    }
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}
