"use client";

import { useEffect, useState } from "react";
import type { EpisodeRef } from "@/lib/progress";
import { FormError } from "./FormError";
import { Icon } from "./Icon";

type Saved = { questions: string[]; model: string; generated_at: string };

/**
 * Claude's discussion questions for the episode the whole club just watched. Saved per club and
 * episode (migration 0009), so loading the page reads the saved set and never calls the AI.
 */
export function DiscussionQuestions({ clubId, tmdbId, episode }: { clubId: string; tmdbId: number; episode: EpisodeRef }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { season_number: season, episode_number: ep } = episode;

  // Show questions someone in the club already asked for.
  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams({ tmdbId: String(tmdbId), season: String(season), episode: String(ep) });
    fetch(`/api/clubs/${clubId}/discussion?${qs}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!cancelled && body?.discussion) setSaved(body.discussion);
      })
      .catch(() => {})
      .finally(() => !cancelled && setChecking(false));
    return () => {
      cancelled = true;
    };
  }, [clubId, tmdbId, season, ep]);

  async function ask(refresh: boolean) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/clubs/${clubId}/discussion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tmdbId, season, episode: ep, refresh }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.discussion) {
        setError(body?.error ?? "Couldn't get discussion questions right now. Try again in a bit.");
      } else {
        setSaved(body.discussion);
      }
    } catch {
      setError("You seem to be offline. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (checking) return <div className="shimmer mx-auto mt-4 h-10 w-56 rounded-xl" aria-hidden />;

  return (
    <div className="mt-4 text-left">
      {saved && (
        <ol className="space-y-2.5" aria-label="Discussion questions" aria-busy={loading}>
          {saved.questions.map((q, i) => (
            <li
              key={`${saved.generated_at}-${i}`}
              className={`flex gap-3 rounded-xl bg-coal-2 px-3.5 py-3 ring-1 ring-amber/20 shadow-[inset_0_1px_0_rgb(243_233_214/0.04)] transition-opacity ${loading ? "opacity-50" : ""}`}
            >
              <span className="display shrink-0 text-xl text-amber drop-shadow-[0_0_6px_rgb(242_181_68/0.4)]" aria-hidden>
                {i + 1}
              </span>
              <p className="min-w-0 text-sm leading-relaxed text-cream/90">{q}</p>
            </li>
          ))}
        </ol>
      )}

      {error && (
        <div className="mt-3">
          <FormError message={error} />
        </div>
      )}

      <div className={`mt-3 flex items-center gap-3 ${saved ? "justify-between" : "justify-center"}`}>
        {saved && <p className="text-[0.7rem] text-muted">Written by Claude · spoiler-free</p>}
        <button
          type="button"
          onClick={() => ask(!!saved)}
          disabled={loading}
          className={saved ? "btn btn-soft min-h-9 px-3 text-xs" : "btn btn-primary min-h-10 px-4 text-sm"}
        >
          {loading ? (
            <>
              <Icon name="film" className="size-4 animate-spin" /> {saved ? "Thinking…" : "Reading your reviews…"}
            </>
          ) : saved ? (
            "New questions"
          ) : (
            <>
              <Icon name="popcorn" className="size-4" /> Get discussion questions
            </>
          )}
        </button>
      </div>
    </div>
  );
}
