import Link from "next/link";
import { requireProfile } from "@/lib/supabase/server";
import { loadClubData } from "@/lib/home-data";
import { activityFeed, continueWatching, homeStatus } from "@/lib/home-feed";
import { Icon } from "@/components/Icon";
import { SectionHeader } from "@/components/SectionHeader";
import { Avatar } from "@/components/Avatar";
import { EmptyState } from "@/components/EmptyState";
import { CurtainScene } from "@/components/Scenes";
import { ActivityFeed, ContinueWatchingRow, StatusLine } from "@/components/HomeFeed";

export default async function HomePage() {
  const { supabase, profile, userId } = await requireProfile();
  const { clubs, people, shows, episodes, watches, ratings } = await loadClubData(supabase);

  const ctx = { me: userId, clubs, episodes, watches };
  const cont = continueWatching(ctx);
  const status = homeStatus(ctx, cont);
  const feed = activityFeed(ctx, 8);
  const now = new Date().getTime();

  return (
    <>
      <header className="mb-8">
        <div className="flex items-center gap-3">
          <Avatar value={profile.avatar_emoji} className="size-12 ring-amber/50" />
          <div className="min-w-0">
            <p className="text-sm text-muted">Good evening,</p>
            <h1 className="display truncate text-3xl">{profile.display_name}</h1>
          </div>
        </div>
        {status.kind !== "no-clubs" && <StatusLine status={status} />}
      </header>

      {!clubs.length ? (
        <EmptyState
          as="h2"
          scene={<CurtainScene />}
          title="The house is dark"
          action={
            <div className="grid grid-cols-2 gap-3">
              <Link href="/clubs/new" className="btn btn-primary">
                <Icon name="plus" /> New club
              </Link>
              <Link href="/clubs?join=1" className="btn btn-soft">
                <Icon name="ticket" /> Join
              </Link>
            </div>
          }
        >
          Start a club for your friends, or join one with a ticket code. Your shows and their activity will play here.
        </EmptyState>
      ) : (
        <>
          {cont.length > 0 && (
            <section aria-labelledby="continue-title" className="mb-10">
              <SectionHeader eyebrow="Up next" icon="tv" title={<span id="continue-title">Continue watching</span>} />
              <ContinueWatchingRow items={cont} shows={shows} />
            </section>
          )}

          <section aria-labelledby="audience-title">
            <SectionHeader eyebrow="Tonight's audience" icon="users" title={<span id="audience-title">Latest activity</span>} />
            <ActivityFeed feed={feed} me={userId} people={people} shows={shows} clubs={clubs} ratings={ratings} now={now} />
          </section>
        </>
      )}
    </>
  );
}
