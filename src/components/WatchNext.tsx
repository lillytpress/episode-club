"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { addShowToClub } from "@/lib/actions/shows";
import { formatAgo, type Recommendation, type WatchNextResult } from "@/lib/watch-next";
import { Avatar } from "./Avatar";
import { FormError } from "./FormError";
import { Icon } from "./Icon";
import { Poster } from "./Poster";
import { PosterSkeleton } from "./Skeletons";

export type SavedWatchNext = { result: WatchNextResult; model: string; generated_at: string };
type Member = { id: string; name: string; avatar: string | null };

/** "What should we watch next?": Claude's read on the club's taste, saved so it isn't regenerated on every visit. */
export function WatchNext({
  clubId,
  initial,
  members,
  onBill,
  now: serverNow,
}: {
  clubId: string;
  initial: SavedWatchNext | null;
  members: Member[];
  /** TMDB ids already in the club. */
  onBill: number[];
  now: number;
}) {
  const [saved, setSaved] = useState(initial);
  const [now, setNow] = useState(serverNow);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const byId = new Map(members.map((m) => [m.id, m]));

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/clubs/${clubId}/recommendations`, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.recommendation) {
        setError(body?.error ?? "Couldn't get recommendations right now. Try again in a bit.");
      } else {
        setSaved(body.recommendation);
        setNow(Date.now());
      }
    } catch {
      setError("You seem to be offline. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const result = saved?.result;

  return (
    <div className="card glow">
      {loading && !result ? (
        <ul className="space-y-5" role="status" aria-label="Claude is picking shows">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex gap-4" aria-hidden>
              <div className="w-20 shrink-0">
                <PosterSkeleton lines={0} />
              </div>
              <div className="flex-1 pt-1">
                <div className="shimmer h-4 w-2/3 rounded" />
                <div className="shimmer mt-2.5 h-3 w-full rounded" />
                <div className="shimmer mt-1.5 h-3 w-5/6 rounded" />
              </div>
            </li>
          ))}
        </ul>
      ) : !result ? (
        <div className="text-center">
          <Icon name="popcorn" className="mx-auto size-10 text-amber" />
          <p className="mt-3 text-muted">
            Claude reads everyone&apos;s ratings and suggests three shows the whole club should like.
          </p>
        </div>
      ) : (
        <>
          <p className="text-[0.95rem] leading-relaxed">{result.summary}</p>

          {/* Recommendations */}
          <ul className="mt-6 space-y-5">
            {result.recommendations.map((rec, i) => (
              <RecommendationCard key={`${rec.title}-${i}`} rec={rec} clubId={clubId} onBill={onBill} />
            ))}
          </ul>

          {/* Taste profiles */}
          {result.members.length > 0 && (
            <div className="mt-7">
              <p className="label">Taste profiles</p>
              <ul className="space-y-3">
                {result.members.map((m) => {
                  const member = byId.get(m.member_id);
                  if (!member) return null; // left the club since
                  return (
                    <li key={m.member_id} className="flex items-start gap-3">
                      <Avatar value={member.avatar} className="size-8" emojiSize="text-base" />
                      <p className="min-w-0 text-sm">
                        <span className="font-semibold">{member.name}</span>{" "}
                        <span className="text-cream/80">{m.profile}</span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Compatibility */}
          {result.pairs.length > 0 && (
            <div className="mt-7">
              <p className="label">Compatibility</p>
              <ul className="space-y-3">
                {result.pairs.map((p) => {
                  const a = byId.get(p.member_a);
                  const b = byId.get(p.member_b);
                  if (!a || !b) return null;
                  return (
                    <li key={`${p.member_a}|${p.member_b}`} className="flex items-center gap-3">
                      <span className="flex shrink-0 -space-x-2" aria-hidden>
                        <Avatar value={a.avatar} className="size-7 ring-2 ring-coal" emojiSize="text-sm" />
                        <Avatar value={b.avatar} className="size-7 ring-2 ring-coal" emojiSize="text-sm" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {a.name} &amp; {b.name}
                        </span>
                        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-cream/10" aria-hidden>
                          <span className="block h-full rounded-full bg-amber" style={{ width: `${p.score}%` }} />
                        </span>
                      </span>
                      <span className="w-10 shrink-0 text-right text-sm font-bold tabular-nums text-amber">
                        {p.score}
                        <span className="sr-only"> out of 100</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}

      {error && (
        <div className="mt-5">
          <FormError message={error} />
        </div>
      )}

      <div className={`mt-6 flex items-center gap-3 ${result ? "justify-between" : "justify-center"}`}>
        {saved && (
          <p className="text-xs text-muted">
            Picked by Claude · {formatAgo(saved.generated_at, now)}
          </p>
        )}
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className={result ? "btn btn-soft min-h-10 px-4 text-sm" : "btn btn-primary w-full"}
        >
          {loading ? (
            <>
              <Icon name="film" className="size-4 animate-spin" /> Reading your reviews…
            </>
          ) : result ? (
            "Refresh"
          ) : (
            <>
              <Icon name="star" className="size-4" /> Get picks
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function RecommendationCard({ rec, clubId, onBill }: { rec: Recommendation; clubId: string; onBill: number[] }) {
  const [pending, startTransition] = useTransition();
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inClub = added || (rec.tmdb_id !== null && onBill.includes(rec.tmdb_id));

  function add() {
    if (rec.tmdb_id === null) return;
    const tmdbId = rec.tmdb_id;
    setError(null);
    startTransition(async () => {
      const res = await addShowToClub(clubId, tmdbId);
      if (res.ok) setAdded(true);
      else setError(res.error);
    });
  }

  return (
    <li className="flex gap-4">
      <div className="w-20 shrink-0">
        <Poster path={rec.poster_path} title={rec.title} size="w185" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">
          {rec.title}
          {rec.year && <span className="font-normal text-muted"> ({rec.year})</span>}
        </p>
        <p className="mt-1 text-sm text-cream/80">{rec.reason}</p>
        <div className="mt-2.5">
          {rec.tmdb_id === null ? (
            <p className="text-xs text-muted">Couldn&apos;t find this one on TMDB.</p>
          ) : inClub ? (
            <Link
              href={`/shows/${rec.tmdb_id}?club=${clubId}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-reel"
            >
              <Icon name="check" className="size-4" /> On the bill
            </Link>
          ) : (
            <button type="button" onClick={add} disabled={pending} className="btn btn-soft min-h-10 px-4 text-sm">
              <Icon name="plus" className="size-4" /> {pending ? "Adding…" : "Add to club"}
            </button>
          )}
        </div>
        {error && (
          <div className="mt-2">
            <FormError message={error} />
          </div>
        )}
      </div>
    </li>
  );
}
