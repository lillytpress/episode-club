import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { episodeKey } from "@/lib/progress";
import { Poster } from "@/components/Poster";
import { BackLink } from "@/components/SectionHeader";
import { ShowMenu } from "@/components/ShowMenu";
import { RestoreShowButton } from "@/components/RestoreShowButton";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { LocalDate } from "@/components/LocalDate";
import { Mixtape } from "@/components/Mixtape";
import { WrapBanner } from "@/components/WrapBanner";
import { everyoneCaughtUp, hasEnded, type ShelfReason } from "@/lib/shelf";
import { REMIXES_PER_DAY, type Mixtape as Tape } from "@/lib/mixtape/mixtape";
import {
  EpisodeTracker,
  type ClubContext,
  type TrackerEpisode,
  type TrackerSeason,
  type TrackerWatch,
} from "@/components/EpisodeTracker";

type Show = {
  tmdb_id: number;
  name: string;
  poster_path: string | null;
  first_air_date: string | null;
  status: string | null;
};

type ClubLink = {
  club_id: string;
  added_by: string | null; // null: added by someone who deleted their account
  added_at: string;
  archived_at: string | null;
  shelf_reason: ShelfReason | null; // null: shelved before finished/dropped existed
  clubs: { id: string; name: string; emoji: string } | null;
};
type MemberRow = { user_id: string; role: "owner" | "member"; profiles: { display_name: string | null; avatar_emoji: string } | null };
type WatchRow = { user_id: string; season_number: number; episode_number: number };
type HiddenRow = { season_number: number; episode_number: number; hidden: number };
type ReviewRow = WatchRow & { rating: number | null; review: string | null };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 1000; // PostgREST's default max rows per request

/** Long-running shows (times members) can pass 1000 rows, so read in pages. */
async function readAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

export default async function ShowPage({
  params,
  searchParams,
}: {
  params: Promise<{ tmdbId: string }>;
  searchParams: Promise<{ club?: string }>;
}) {
  const { tmdbId: raw } = await params;
  const { club: clubParam } = await searchParams;
  const tmdbId = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(tmdbId) || tmdbId <= 0) notFound();

  const { supabase, userId } = await requireProfile();

  const [{ data: show }, { data: seasons }, episodes, { data: clubLinks }] = await Promise.all([
    supabase
      .from("shows")
      .select("tmdb_id, name, poster_path, first_air_date, status")
      .eq("tmdb_id", tmdbId)
      .maybeSingle<Show>(),
    supabase
      .from("seasons")
      .select("season_number, name, episode_count")
      .eq("tmdb_id", tmdbId)
      .order("season_number")
      .returns<TrackerSeason[]>(),
    readAll<TrackerEpisode>((from, to) =>
      supabase
        .from("episodes")
        .select("season_number, episode_number, name, air_date, runtime")
        .eq("tmdb_id", tmdbId)
        .order("season_number")
        .order("episode_number")
        .range(from, to),
    ),
    // RLS: only clubs you're in. Newest first, so the default is the club that most recently added it.
    supabase
      .from("club_shows")
      .select("club_id, added_by, added_at, archived_at, shelf_reason, clubs(id, name, emoji)")
      .eq("tmdb_id", tmdbId)
      .order("added_at", { ascending: false })
      .returns<ClubLink[]>(),
  ]);

  if (!show) notFound();

  const clubs = (clubLinks ?? []).flatMap((l) => (l.clubs ? [l.clubs] : []));
  const club = clubs.find((c) => clubParam && UUID_RE.test(clubParam) && c.id === clubParam) ?? clubs[0] ?? null;

  const { data: memberRows } = club
    ? await supabase
        .from("club_members")
        .select("user_id, role, profiles(display_name, avatar_emoji)")
        .eq("club_id", club.id)
        .returns<MemberRow[]>()
    : { data: null };
  const memberIds = memberRows?.length ? memberRows.map((m) => m.user_id) : [userId];

  // Remove/restore: the UI mirrors the RLS rules in migration 0008 (the database enforces them).
  const link = club ? (clubLinks ?? []).find((l) => l.club_id === club.id) : undefined;
  const isHost = !!memberRows?.some((m) => m.user_id === userId && m.role === "owner");
  const archived = !!link?.archived_at;
  const canRemove = !!club && !archived && (isHost || link?.added_by === userId);
  // Who put it on the bill. Someone who's since left the club can't be looked up any more.
  const adder = link ? memberRows?.find((m) => m.user_id === link.added_by) : undefined;
  const adderName = !link ? null : link.added_by === userId ? "you" : (adder?.profiles?.display_name ?? "a former member");

  // RLS decides what comes back: everyone's progress, but only the reviews you've unlocked.
  const [watchRows, reviewRows, { data: hiddenRows }] = await Promise.all([
    readAll<WatchRow>((from, to) =>
      supabase
        .from("episode_watches")
        .select("user_id, season_number, episode_number")
        .eq("tmdb_id", tmdbId)
        .in("user_id", memberIds)
        .order("user_id")
        .order("season_number")
        .order("episode_number")
        .range(from, to),
    ),
    readAll<ReviewRow>((from, to) =>
      supabase
        .from("episode_reviews")
        .select("user_id, season_number, episode_number, rating, review")
        .eq("tmdb_id", tmdbId)
        .in("user_id", memberIds)
        .order("user_id")
        .order("season_number")
        .order("episode_number")
        .range(from, to),
    ),
    club
      ? supabase.rpc("club_hidden_review_counts", { p_club_id: club.id, p_tmdb_id: tmdbId })
      : Promise.resolve({ data: null }),
  ]);

  const myReviews = new Map(reviewRows.filter((r) => r.user_id === userId).map((r) => [episodeKey(r), r]));
  const myWatches: TrackerWatch[] = watchRows
    .filter((w) => w.user_id === userId)
    .map((w) => {
      const r = myReviews.get(episodeKey(w));
      return { season_number: w.season_number, episode_number: w.episode_number, rating: r?.rating ?? null, review: r?.review ?? null };
    });

  let clubContext: ClubContext | null = null;
  if (club && memberRows) {
    const watchedBy: Record<string, string[]> = {};
    for (const w of watchRows) (watchedBy[w.user_id] ??= []).push(episodeKey(w));
    clubContext = {
      id: club.id,
      name: club.name,
      emoji: club.emoji,
      otherClubs: clubs.filter((c) => c.id !== club.id),
      members: memberRows.map((m) => ({
        id: m.user_id,
        name: m.profiles?.display_name ?? "New friend",
        avatar: m.profiles?.avatar_emoji ?? null,
        watched: watchedBy[m.user_id] ?? [],
      })),
      reviews: reviewRows
        .filter((r) => r.user_id !== userId)
        .map((r) => ({ userId: r.user_id, key: episodeKey(r), rating: r.rating, review: r.review })),
      hidden: Object.fromEntries(((hiddenRows ?? []) as HiddenRow[]).map((h) => [episodeKey(h), h.hidden])),
    };
  }

  // Mixtape: the newest tape + remixes used in the last day. RLS: members only.
  const now = new Date().getTime(); // for "Made by … 3 hr ago"; the client takes over after a remix
  const [{ data: tape }, { count: remixesUsed }] = link
    ? await Promise.all([
        supabase
          .from("show_mixtapes")
          .select("id, title, tagline, tracks, created_by, created_at")
          .eq("club_id", link.club_id)
          .eq("tmdb_id", tmdbId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle<Tape>(),
        supabase
          .from("show_mixtapes")
          .select("id", { count: "exact" })
          .eq("club_id", link.club_id)
          .eq("tmdb_id", tmdbId)
          .eq("remix", true)
          .gte("created_at", new Date(now - 24 * 3600_000).toISOString())
          .limit(1),
      ])
    : [{ data: null }, { count: 0 }];

  const year = show.first_air_date?.slice(0, 4);
  const today = new Date().toISOString().slice(0, 10); // passed down so server + client agree on "upcoming"
  const ended = hasEnded(show.status);
  // "That's a wrap": everyone in the club has logged every aired episode. Only a suggestion.
  const caughtUp =
    !!clubContext && !!link && !archived && everyoneCaughtUp(episodes, clubContext.members.map((m) => m.watched), today);
  const finished = link?.shelf_reason === "finished";

  return (
    <>
      <BackLink href={club ? `/clubs/${club.id}` : "/clubs"}>{club ? club.name : "Clubs"}</BackLink>

      <header className="relative mt-4 flex items-end gap-4">
        <div className="w-24 shrink-0">
          <Poster path={show.poster_path} title={show.name} size="w185" />
        </div>
        <div className={`min-w-0 pb-1 ${canRemove ? "pr-11" : ""}`}>
          <p className="eyebrow">{!archived ? "Now screening" : finished ? "The End" : "Watched together"}</p>
          <h1 className="display mt-1.5 text-4xl text-balance">{show.name}</h1>
          {(year || show.status) && (
            <p className="mt-1 text-sm text-muted">{[year, show.status].filter(Boolean).join(" · ")}</p>
          )}
          {link && adderName && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-cream/60">
              <Avatar value={adder?.profiles?.avatar_emoji} className="size-5" />
              <span className="min-w-0 truncate">
                Added by {adderName} · <LocalDate iso={link.added_at} />
              </span>
            </p>
          )}
        </div>
        {canRemove && club && (
          <div className="absolute top-0 right-0">
            <ShowMenu clubId={club.id} tmdbId={show.tmdb_id} showName={show.name} />
          </div>
        )}
      </header>

      {archived && club && (
        <div className="mt-5 flex items-center gap-3 rounded-xl bg-coal/90 px-4 py-3 ring-1 ring-cream/10">
          <Icon name={finished ? "clapper" : "film"} className={`size-5 shrink-0 ${finished ? "text-amber" : "text-muted"}`} />
          <p className="min-w-0 flex-1 text-sm text-muted">
            {finished ? "Finished! " : link?.shelf_reason === "dropped" ? "Dropped. " : ""}
            On {club.emoji} {club.name}&apos;s <span className="text-cream">Watched together</span> shelf. Your logs and
            reviews are all still here.
          </p>
          {isHost && (
            <div className="shrink-0">
              <RestoreShowButton clubId={club.id} tmdbId={show.tmdb_id} className="btn btn-soft min-h-9 px-3 text-xs" />
            </div>
          )}
        </div>
      )}

      {caughtUp && club && (
        <WrapBanner
          clubId={club.id}
          tmdbId={show.tmdb_id}
          showName={show.name}
          ended={ended}
          canShelve={canRemove}
        />
      )}

      <EpisodeTracker
        tmdbId={show.tmdb_id}
        showName={show.name}
        userId={userId}
        seasons={seasons ?? []}
        episodes={episodes}
        watches={myWatches}
        club={clubContext}
        today={today}
      />

      {clubContext && link && (
        <Mixtape
          // Remount when switching clubs so state never leaks between them.
          key={clubContext.id}
          clubId={clubContext.id}
          tmdbId={show.tmdb_id}
          showName={show.name}
          userId={userId}
          members={clubContext.members.map((m) => ({ id: m.id, name: m.name }))}
          initial={tape ?? null}
          initialRemixesLeft={Math.max(0, REMIXES_PER_DAY - (remixesUsed ?? 0))}
          now={now}
        />
      )}
    </>
  );
}
