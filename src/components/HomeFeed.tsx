import Link from "next/link";
import { episodeKey, episodeLabel } from "@/lib/progress";
import { timeAgo, type ContinueItem, type FeedEvent, type HomeClub, type HomeStatus } from "@/lib/home-feed";
import type { Person, ShowInfo } from "@/lib/home-data";
import { Icon } from "./Icon";
import { Avatar } from "./Avatar";
import { Poster } from "./Poster";

/** The one-line "where you stand" under the greeting. */
export function StatusLine({ status }: { status: HomeStatus }) {
  const hl = (s: string) => <span className="font-semibold text-amber">{s}</span>;
  const eps = (n: number) => `${n} ${n === 1 ? "episode" : "episodes"}`;
  let body: React.ReactNode;
  let href: string | null = null;
  switch (status.kind) {
    case "no-clubs":
      body = "Pull up a seat: start a club or join one to get the reel rolling.";
      break;
    case "no-shows":
      body = "The screen's blank. Add a show to one of your clubs to start the reel.";
      break;
    case "behind":
      body = <>You&apos;re {eps(status.gap)} behind in {hl(status.show)}.</>;
      href = `/shows/${status.tmdbId}?club=${status.clubId}`;
      break;
    case "same-page":
      body = <>Everyone&apos;s caught up on {hl(status.show)}, time to discuss.</>;
      href = `/shows/${status.tmdbId}?club=${status.clubId}`;
      break;
    case "ahead":
      body = <>You&apos;re {eps(status.gap)} ahead in {hl(status.show)}. Mind the spoilers.</>;
      href = `/shows/${status.tmdbId}?club=${status.clubId}`;
      break;
    case "up-next":
      body = <>Up next: {hl(status.show)} {episodeLabel(status.episode)}.</>;
      href = `/shows/${status.tmdbId}?club=${status.clubId}`;
      break;
    case "all-caught-up":
      body = "You're all caught up. Time to pick something new.";
      break;
  }
  const cls = "mt-4 flex items-center gap-2 rounded-xl bg-coal/70 px-3.5 py-2.5 text-sm text-cream/90 ring-1 ring-cream/8";
  const dot = <span className="size-1.5 shrink-0 rounded-full bg-amber shadow-[0_0_6px_rgb(242_181_68/0.9)]" aria-hidden />;
  return href ? (
    <Link href={href} className={`${cls} transition hover:ring-amber/35`}>
      {dot}
      <span className="min-w-0 flex-1">{body}</span>
      <Icon name="arrowRight" className="size-4 shrink-0 text-muted" />
    </Link>
  ) : (
    <p className={cls}>
      {dot}
      <span className="min-w-0 flex-1">{body}</span>
    </p>
  );
}

/** Horizontal row of poster cards: your next episode in every unfinished show, with a thin progress bar. */
export function ContinueWatchingRow({ items, shows }: { items: ContinueItem[]; shows: Map<number, ShowInfo> }) {
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => {
        const show = shows.get(item.tmdbId);
        if (!show) return null;
        const pct = item.total ? Math.round((item.watched / item.total) * 100) : 0;
        return (
          <li key={item.tmdbId} className="w-[7.25rem] shrink-0 snap-start">
            <Link
              href={`/shows/${item.tmdbId}?club=${item.clubId}`}
              className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-amber"
              aria-label={`${show.name}: next up ${episodeLabel(item.next)}, ${item.watched} of ${item.total} watched`}
            >
              <Poster path={show.poster} title={show.name} size="w185" />
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-cream/10" aria-hidden>
                <div
                  className="h-full rounded-full bg-amber shadow-[0_0_6px_rgb(242_181_68/0.7)]"
                  style={{ width: `${Math.max(pct, item.watched ? 4 : 0)}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs font-bold tracking-wider text-amber">{episodeLabel(item.next)}</p>
              <p className="truncate text-xs text-cream/80">{show.name}</p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Latest events across your clubs. Spoiler-safe: never shows review text. */
export function ActivityFeed({
  feed,
  me,
  people,
  shows,
  clubs,
  ratings,
  now,
}: {
  feed: FeedEvent[];
  me: string;
  people: Map<string, Person>;
  shows: Map<number, ShowInfo>;
  clubs: HomeClub[];
  ratings: Map<string, number>;
  now: number;
}) {
  if (!feed.length) {
    return (
      <p className="rounded-2xl bg-coal/90 px-4 py-5 text-center text-sm text-muted ring-1 ring-cream/8">
        Quiet house tonight. When your clubmates log episodes or add shows, it shows up here.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-cream/8 overflow-hidden rounded-2xl bg-coal/90 ring-1 ring-cream/8">
      {feed.map((e) => (
        <FeedRow
          key={`${e.kind}:${e.userId}:${"tmdbId" in e ? e.tmdbId : ""}:${e.clubId}:${e.at}:${"episode" in e ? episodeKey(e.episode) : ""}`}
          event={e}
          me={me}
          person={e.userId ? people.get(e.userId) : undefined}
          showName={"tmdbId" in e ? (shows.get(e.tmdbId)?.name ?? "a show") : null}
          clubName={clubs.find((c) => c.id === e.clubId)?.name ?? "the club"}
          rating={e.kind === "logged" && e.count === 1 ? ratings.get(`${e.userId}:${e.tmdbId}:${episodeKey(e.episode)}`) : undefined}
          ago={timeAgo(e.at, now)}
        />
      ))}
    </ul>
  );
}

function FeedRow({
  event,
  me,
  person,
  showName,
  clubName,
  rating,
  ago,
}: {
  event: FeedEvent;
  me: string;
  person: { name: string; avatar: string | null } | undefined;
  showName: string | null;
  clubName: string;
  rating: number | undefined;
  ago: string;
}) {
  const who = event.userId === me ? "You" : (person?.name ?? "A former member");
  const b = (s: string) => <span className="font-semibold text-cream">{s}</span>;
  let text: React.ReactNode;
  switch (event.kind) {
    case "logged":
      text =
        event.count > 1 ? (
          <>{b(who)} watched {event.count} episodes of {b(showName!)}, up to {episodeLabel(event.episode)}</>
        ) : (
          <>{b(who)} logged {b(showName!)} {episodeLabel(event.episode)}</>
        );
      break;
    case "caught-up":
      text = <>{b(who)} caught up on {b(showName!)} through {episodeLabel(event.episode)}</>;
      break;
    case "added":
      text = <>{b(who)} added {b(showName!)} to {clubName}</>;
      break;
    case "joined":
      text = <>{b(who)} joined {b(clubName)}</>;
      break;
  }
  const href = event.kind === "joined" ? `/clubs/${event.clubId}` : `/shows/${event.tmdbId}?club=${event.clubId}`;
  return (
    <li>
      <Link href={href} className="flex items-start gap-3 px-4 py-3 transition hover:bg-cream/[0.03] focus-visible:bg-cream/[0.05] focus-visible:outline-none">
        <Avatar value={person?.avatar} className="mt-0.5 size-8" />
        <p className="min-w-0 flex-1 text-sm leading-snug text-cream/75">
          {text}
          {rating ? (
            <>
              {" · "}
              <span className="tracking-tight text-amber" aria-label={`${rating} out of 5 stars`}>
                {"★".repeat(rating)}
              </span>
            </>
          ) : null}
          <span className="text-muted"> · {ago}</span>
        </p>
      </Link>
    </li>
  );
}
