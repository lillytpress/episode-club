"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { saveEpisodeWatch } from "@/lib/actions/watches";
import { REVIEW_MAX } from "@/lib/reviews";
import { computeProgress, episodeKey, episodeLabel, raceStandings } from "@/lib/progress";
import { useLiveRefresh } from "@/lib/use-live-refresh";
import { BottomSheet } from "./BottomSheet";
import { ClubReviews, type ClubReview } from "./ClubReviews";
import { FormError } from "./FormError";
import { Icon } from "./Icon";
import { StarRating, Stars } from "./StarRating";
import { WhosWhere, type BoardMember } from "./WhosWhere";

export type TrackerSeason = { season_number: number; name: string; episode_count: number };
export type TrackerEpisode = {
  season_number: number;
  episode_number: number;
  name: string;
  air_date: string | null;
  runtime: number | null;
};
export type TrackerWatch = { season_number: number; episode_number: number; rating: number | null; review: string | null };

export type ClubContext = {
  id: string;
  name: string;
  emoji: string;
  otherClubs: { id: string; name: string; emoji: string }[];
  members: (BoardMember & { watched: string[] })[];
  /** Clubmates' reviews you've unlocked (RLS never sends the others). */
  reviews: ClubReview[];
  /** Episode key → how many clubmate reviews are locked for you. */
  hidden: Record<string, number>;
};

type Entry = { rating: number | null; review: string | null };
type Draft = { watched: boolean; rating: number | null; review: string };

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const formatDate = (iso: string) => dateFmt.format(new Date(`${iso}T00:00:00Z`));

function episodeMeta(ep: TrackerEpisode, today: string) {
  const upcoming = !!ep.air_date && ep.air_date > today;
  const parts = [
    ep.air_date ? (upcoming ? `Airs ${formatDate(ep.air_date)}` : formatDate(ep.air_date)) : null,
    ep.runtime ? `${ep.runtime}m` : null,
  ];
  return { upcoming, meta: parts.filter(Boolean).join(" · ") };
}

export function EpisodeTracker({
  tmdbId,
  userId,
  seasons,
  episodes,
  watches,
  club,
  today,
}: {
  tmdbId: number;
  userId: string;
  seasons: TrackerSeason[];
  episodes: TrackerEpisode[];
  watches: TrackerWatch[];
  club: ClubContext | null;
  today: string;
}) {
  const saved = useMemo(
    () => new Map<string, Entry>(watches.map((w) => [episodeKey(w), { rating: w.rating, review: w.review }])),
    [watches],
  );
  // Changes show instantly; they settle to the server's copy once the save round-trips.
  const [entries, applyOptimistic] = useOptimistic(saved, (state, change: { key: string; entry: Entry | null }) => {
    const next = new Map(state);
    if (change.entry) next.set(change.key, change.entry);
    else next.delete(change.key);
    return next;
  });
  const [, startTransition] = useTransition();

  const myKeys = useMemo(() => new Set(entries.keys()), [entries]);
  const progress = useMemo(() => computeProgress(episodes, myKeys), [episodes, myKeys]);

  // ── Club: live updates, the race board, and reviews per episode ──
  const live = useLiveRefresh(club ? `club:${club.id}:show:${tmdbId}` : null);
  const members = useMemo(() => new Map((club?.members ?? []).map((m) => [m.id, m])), [club]);
  const standings = useMemo(
    () =>
      club
        ? raceStandings(
            episodes,
            // Your own track uses the optimistic copy, so your avatar moves the moment you save.
            club.members.map((m) => ({ id: m.id, name: m.name, watchedKeys: m.id === userId ? myKeys : new Set(m.watched) })),
          )
        : [],
    [club, episodes, myKeys, userId],
  );
  const reviewsByEpisode = useMemo(() => {
    const map = new Map<string, ClubReview[]>();
    for (const r of club?.reviews ?? []) map.set(r.key, [...(map.get(r.key) ?? []), r]);
    return map;
  }, [club]);

  const bySeason = useMemo(() => {
    const groups = new Map<number, TrackerEpisode[]>();
    for (const ep of episodes) {
      const list = groups.get(ep.season_number) ?? [];
      list.push(ep);
      groups.set(ep.season_number, list);
    }
    return groups;
  }, [episodes]);

  // Regular seasons in order, Specials last.
  const orderedSeasons = useMemo(
    () => [...seasons.filter((s) => s.season_number > 0), ...seasons.filter((s) => s.season_number === 0)],
    [seasons],
  );

  const [openSeasons, setOpenSeasons] = useState<Set<number>>(
    () => new Set([progress.next?.season_number ?? orderedSeasons[0]?.season_number ?? 1]),
  );

  // The bottom sheet: which episode is open, the in-progress edit, and any save error.
  const [selected, setSelected] = useState<TrackerEpisode | null>(null);
  const [draft, setDraft] = useState<Draft>({ watched: false, rating: null, review: "" });
  const [error, setError] = useState<string | null>(null);

  function openEpisode(ep: TrackerEpisode) {
    const entry = entries.get(episodeKey(ep));
    setDraft({ watched: !!entry, rating: entry?.rating ?? null, review: entry?.review ?? "" });
    setError(null);
    setSelected(ep);
  }

  function save() {
    if (!selected) return;
    const ep = selected;
    const attempt = draft;
    const review = attempt.review.trim();
    setSelected(null);

    startTransition(async () => {
      applyOptimistic({
        key: episodeKey(ep),
        entry: attempt.watched ? { rating: attempt.rating, review: review || null } : null,
      });
      const result = await saveEpisodeWatch({
        tmdbId,
        season: ep.season_number,
        episode: ep.episode_number,
        watched: attempt.watched,
        rating: attempt.watched ? attempt.rating : null,
        review: attempt.watched ? review : "",
      });
      if (!result.ok) {
        // Put the sheet back with what they typed so nothing is lost.
        setDraft(attempt);
        setError(result.error);
        setSelected(ep);
      }
    });
  }

  const pct = progress.total ? Math.round((progress.watched / progress.total) * 100) : 0;
  const selectedEntry = selected ? entries.get(episodeKey(selected)) : undefined;
  const willDiscard = !draft.watched && !!(selectedEntry?.rating || selectedEntry?.review);

  return (
    <>
      {/* ── Who's where ──────────────────────────────────────── */}
      {club && (
        <>
          <WhosWhere standings={standings} members={members} me={userId} clubId={club.id} live={live} />
          {club.otherClubs.length > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
              Showing {club.emoji} {club.name}. Also watching in:
              {club.otherClubs.map((c) => (
                <Link
                  key={c.id}
                  href={`/shows/${tmdbId}?club=${c.id}`}
                  replace
                  className="rounded-full bg-cream/5 px-2.5 py-1 font-semibold text-cream ring-1 ring-cream/15 hover:bg-cream/10"
                >
                  {c.emoji} {c.name}
                </Link>
              ))}
            </p>
          )}
        </>
      )}

      {/* ── Progress ─────────────────────────────────────────── */}
      <section aria-label="Your progress" className="card mt-6">
        <p className="eyebrow">{progress.next ? "Up next" : progress.total ? "All caught up" : "Your progress"}</p>
        <p className="mt-2 text-lg font-semibold tabular-nums">
          {progress.next && (
            <>
              <span className="display text-3xl text-amber">{episodeLabel(progress.next)}</span>
              <span className="text-muted"> · </span>
            </>
          )}
          {progress.watched} of {progress.total} episodes
          {progress.left > 0 && (
            <>
              <span className="text-muted"> · </span>
              {progress.left} left
            </>
          )}
        </p>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-cream/10"
          role="progressbar"
          aria-label="Episodes watched"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.watched}
        >
          <div
            className="h-full rounded-full bg-amber shadow-[0_0_10px_rgb(242_181_68/0.6)] transition-[width] duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {/* ── Seasons ──────────────────────────────────────────── */}
      <section aria-label="Seasons" className="mt-8 space-y-3">
        {orderedSeasons.length === 0 && (
          <p className="card text-center text-muted">No episode listings for this show yet.</p>
        )}
        {orderedSeasons.map((season) => {
          const eps = bySeason.get(season.season_number) ?? [];
          const seen = eps.filter((e) => entries.has(episodeKey(e))).length;
          const done = eps.length > 0 && seen === eps.length;
          const title = season.season_number === 0 ? "Specials" : season.name || `Season ${season.season_number}`;
          return (
            <details
              key={season.season_number}
              open={openSeasons.has(season.season_number)}
              onToggle={(e) => {
                const isOpen = e.currentTarget.open;
                setOpenSeasons((prev) => {
                  if (prev.has(season.season_number) === isOpen) return prev;
                  const next = new Set(prev);
                  if (isOpen) next.add(season.season_number);
                  else next.delete(season.season_number);
                  return next;
                });
              }}
              className="group/season overflow-hidden rounded-2xl bg-coal/90 shadow-card ring-1 ring-cream/8"
            >
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 outline-none select-none focus-visible:ring-2 focus-visible:ring-amber focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="display block truncate text-2xl">{title}</span>
                  <span className="text-xs text-muted tabular-nums">
                    {eps.length === 0 ? "No episodes listed" : `${seen} of ${eps.length} watched`}
                  </span>
                </span>
                {done && (
                  <span className="flex items-center gap-1 rounded-full bg-reel/15 px-2.5 py-1 text-[0.65rem] font-bold tracking-[0.15em] text-reel uppercase ring-1 ring-reel/35">
                    <Icon name="check" className="size-3" /> Done
                  </span>
                )}
                <Icon
                  name="arrowRight"
                  className="size-4 text-muted transition-transform group-open/season:rotate-90"
                />
              </summary>

              {eps.length > 0 && (
                <ul className="divide-y divide-cream/8 border-t border-cream/8">
                  {eps.map((ep) => {
                    const entry = entries.get(episodeKey(ep));
                    const { upcoming, meta } = episodeMeta(ep, today);
                    const isNext =
                      progress.next?.season_number === ep.season_number &&
                      progress.next.episode_number === ep.episode_number;
                    return (
                      <li key={ep.episode_number}>
                        <button
                          type="button"
                          onClick={() => openEpisode(ep)}
                          className={`flex w-full items-center gap-3 px-4 py-3 text-left transition outline-none hover:bg-cream/5 focus-visible:bg-cream/5 focus-visible:ring-2 focus-visible:ring-amber focus-visible:ring-inset ${
                            isNext ? "bg-amber/6" : ""
                          }`}
                        >
                          <span
                            className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums ring-1 ${
                              entry
                                ? "bg-amber text-ink ring-amber"
                                : isNext
                                  ? "text-amber ring-amber/60"
                                  : "text-muted ring-cream/15"
                            }`}
                          >
                            {entry ? <Icon name="check" className="size-4" label="Watched" /> : ep.episode_number}
                          </span>
                          <span className={`min-w-0 flex-1 ${upcoming && !entry ? "opacity-60" : ""}`}>
                            <span className="block truncate font-semibold">
                              {entry && <span className="text-muted tabular-nums">{ep.episode_number}. </span>}
                              {ep.name || `Episode ${ep.episode_number}`}
                            </span>
                            <span className="flex items-center gap-2 text-xs text-muted">
                              {isNext && <span className="font-semibold text-amber">Up next</span>}
                              {meta && <span className="truncate">{meta}</span>}
                              {entry?.rating && <Stars value={entry.rating} />}
                              {entry?.review && <span className="sr-only">Reviewed</span>}
                            </span>
                          </span>
                        </button>
                        {club && (
                          <ClubReviews
                            reviews={reviewsByEpisode.get(episodeKey(ep)) ?? []}
                            hiddenCount={club.hidden[episodeKey(ep)] ?? 0}
                            unlocked={!!entry}
                            members={members}
                            onUnlock={() => openEpisode(ep)}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </details>
          );
        })}
      </section>

      {/* ── Episode sheet ────────────────────────────────────── */}
      <BottomSheet
        open={!!selected}
        onClose={() => setSelected(null)}
        labelledBy="episode-sheet-title"
      >
        {selected && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <p className="eyebrow">{episodeLabel(selected)}</p>
            <h2 id="episode-sheet-title" className="display mt-1 text-3xl text-balance">
              {selected.name || `Episode ${selected.episode_number}`}
            </h2>
            {episodeMeta(selected, today).meta && (
              <p className="mt-1 text-sm text-muted">{episodeMeta(selected, today).meta}</p>
            )}

            <label className="mt-5 flex min-h-14 cursor-pointer items-center gap-3 rounded-xl bg-coal-2 px-4 ring-1 ring-cream/10 has-[:checked]:ring-amber/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-amber">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={draft.watched}
                onChange={(e) =>
                  setDraft((d) => (e.target.checked ? { ...d, watched: true } : { ...d, watched: false, rating: null }))
                }
              />
              <span className="grid size-7 place-items-center rounded-full text-transparent ring-1 ring-cream/25 transition peer-checked:bg-amber peer-checked:text-ink peer-checked:ring-amber">
                <Icon name="check" className="size-4" />
              </span>
              <span className="flex-1 font-semibold">Watched</span>
            </label>

            <fieldset className="mt-5">
              <legend className="label">Your rating</legend>
              <StarRating
                value={draft.rating}
                onChange={(rating) => setDraft((d) => ({ ...d, rating, watched: d.watched || rating !== null }))}
              />
            </fieldset>

            <div className="mt-5">
              <label htmlFor="episode-review" className="label">
                Review <span className="font-normal tracking-normal normal-case">(optional)</span>
              </label>
              <textarea
                id="episode-review"
                rows={3}
                maxLength={REVIEW_MAX}
                value={draft.review}
                onChange={(e) => {
                  const review = e.target.value;
                  setDraft((d) => ({ ...d, review, watched: d.watched || review.trim() !== "" }));
                }}
                placeholder="What did you think?"
                className="input min-h-24 resize-y py-3"
              />
            </div>

            {willDiscard && (
              <p className="mt-3 text-sm text-muted">Unmarking removes your rating and review for this episode.</p>
            )}

            {error && (
              <div className="mt-4">
                <FormError message={error} />
              </div>
            )}

            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setSelected(null)} className="btn btn-soft flex-1">
                Cancel
              </button>
              <button type="submit" className="btn btn-primary flex-[2]">
                Save
              </button>
            </div>
          </form>
        )}
      </BottomSheet>
    </>
  );
}
