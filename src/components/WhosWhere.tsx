import Link from "next/link";
import { episodeLabel, raceSummary, type Standing } from "@/lib/progress";
import { Avatar } from "./Avatar";
import { DiscussionQuestions } from "./DiscussionQuestions";
import { Icon } from "./Icon";

export type BoardMember = { id: string; name: string; avatar: string | null };

/** "Who's where": every club member's avatar on a race track toward the finale. */
export function WhosWhere({
  standings,
  members,
  me,
  clubId,
  tmdbId,
  live,
}: {
  standings: Standing[];
  members: Map<string, BoardMember>;
  me: string;
  clubId: string;
  tmdbId: number;
  live: boolean;
}) {
  const summary = raceSummary(standings);

  return (
    <section aria-labelledby="whos-where-title" className="card glow mt-6">
      <div className="flex items-center justify-between gap-3">
        <p id="whos-where-title" className="eyebrow flex items-center gap-2">
          <Icon name="users" className="size-4" /> Who&apos;s where
        </p>
        <span
          className={`flex items-center gap-1.5 text-[0.65rem] font-bold tracking-[0.15em] uppercase ${live ? "text-reel" : "text-muted/70"}`}
          title={live ? "Updates appear as they happen" : "Connecting for live updates…"}
        >
          <span className={`size-1.5 rounded-full ${live ? "bg-reel shadow-[0_0_6px_rgb(143_174_134/0.9)]" : "bg-muted/50"}`} aria-hidden />
          {live ? "Live" : "Offline"}
        </span>
      </div>

      {summary.kind === "same-page" && (
        <div className="bulbs mx-1.5 mt-6 mb-2 rounded-xl bg-ink px-4 py-4 text-center ring-1 ring-amber/40">
          <div role="status">
            <p className="display animate-flicker text-[1.6rem] text-amber drop-shadow-[0_0_10px_rgb(242_181_68/0.45)]">
              Everyone&apos;s on the same page, time to discuss!
            </p>
            <p className="mt-1 text-xs text-cream/80">
              You&apos;ve all logged {episodeLabel(summary.episode)}.
            </p>
          </div>
          <DiscussionQuestions
            key={`${tmdbId}-${episodeLabel(summary.episode)}`}
            clubId={clubId}
            tmdbId={tmdbId}
            episode={summary.episode}
          />
        </div>
      )}

      <ol className="mt-5 space-y-5">
        {standings.map((s) => {
          const member = members.get(s.id);
          const isMe = s.id === me;
          return (
            <li key={s.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-semibold">
                  {s.name}
                  {isMe && <span className="font-normal text-muted"> (you)</span>}
                </span>
                <span className="shrink-0 text-xs text-muted tabular-nums">
                  <span className="font-semibold text-cream">{s.percent}%</span>
                  {" · "}
                  {s.progress.left === 0 && s.progress.total > 0 ? "finished" : `${s.progress.left} left`}
                </span>
              </div>
              {/* The track: avatar rides along at percent done; the flag is the finale. */}
              <div
                className="relative mt-2 h-9"
                role="progressbar"
                aria-label={`${s.name}: ${s.progress.watched} of ${s.progress.total} episodes`}
                aria-valuemin={0}
                aria-valuemax={s.progress.total}
                aria-valuenow={s.progress.watched}
              >
                <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-cream/8" aria-hidden>
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${isMe ? "bg-amber" : "bg-cream/30"}`}
                    style={{ width: `${s.percent}%` }}
                  />
                </div>
                <span
                  className="absolute top-1/2 right-0 -translate-y-1/2 text-base leading-none"
                  aria-hidden
                >
                  🏁
                </span>
                <span
                  className="absolute top-0 transition-[left,translate] duration-500"
                  style={{ left: `${s.percent}%`, translate: `-${s.percent}% 0` }}
                  aria-hidden
                >
                  <Avatar
                    value={member?.avatar}
                    className={`size-9 ${isMe ? "ring-2 ring-amber shadow-[0_0_12px_rgb(242_181_68/0.5)]" : ""}`}
                    emojiSize="text-lg"
                  />
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      <p className="mt-5 border-t border-cream/8 pt-4 text-sm text-muted">
        {summary.kind === "ahead" && (
          <>
            <span className="font-semibold text-cream">{summary.leader}</span> is {summary.gap}{" "}
            {summary.gap === 1 ? "episode" : "episodes"} ahead of{" "}
            <span className="font-semibold text-cream">{summary.trailer}</span>.
          </>
        )}
        {summary.kind === "level" && (
          <>Neck and neck: everyone&apos;s logged {summary.watched} {summary.watched === 1 ? "episode" : "episodes"}.</>
        )}
        {summary.kind === "same-page" && <>Reviews for {episodeLabel(summary.episode)} are unlocked for everyone.</>}
        {summary.kind === "not-started" && <>Nobody&apos;s started yet. Log an episode to take the lead.</>}
        {summary.kind === "solo" && (
          <>
            It&apos;s just you so far.{" "}
            <Link href={`/clubs/${clubId}`} className="link">
              Invite friends
            </Link>{" "}
            to race.
          </>
        )}
      </p>
    </section>
  );
}
