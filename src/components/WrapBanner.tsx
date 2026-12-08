"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { archiveClubShow } from "@/lib/actions/shows";
import { Icon } from "./Icon";

/**
 * Shown on a show page once every member has logged every aired episode. It only suggests:
 * nothing moves to the shelf until the host (or whoever added the show) taps the button.
 */
export function WrapBanner({
  clubId,
  tmdbId,
  showName,
  ended,
  canShelve,
}: {
  clubId: string;
  tmdbId: number;
  showName: string;
  ended: boolean; // no more episodes coming (TMDB "Ended"/"Canceled")
  canShelve: boolean; // host or whoever added it
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function finish() {
    setError(null);
    startTransition(async () => {
      const result = await archiveClubShow(clubId, tmdbId, "finished");
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(`/clubs/${clubId}`);
    });
  }

  return (
    <section
      aria-labelledby="wrap-title"
      className="glow mt-5 rounded-xl bg-coal/90 px-4 py-4 ring-1 ring-amber/30"
    >
      <div className="flex items-start gap-3">
        <Icon name="clapper" className="mt-0.5 size-5 shrink-0 text-amber" />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{ended ? "That's a wrap" : "All caught up"}</p>
          <h2 id="wrap-title" className="mt-1 text-sm font-semibold text-cream">
            {ended
              ? `Everyone in the club has watched all of ${showName}.`
              : `Everyone has seen every episode of ${showName} so far.`}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {ended
              ? "Put it on the Watched together shelf with a “The End” stamp?"
              : "Shelve it until the next season? We'll flag it on the shelf when new episodes are on the way."}
            {!canShelve && " The host or whoever added it can move it."}
          </p>
        </div>
      </div>
      {canShelve && (
        <button type="button" onClick={finish} disabled={pending} className="btn btn-primary mt-4 w-full">
          {pending ? "Moving…" : ended ? "We finished it" : "Shelve until next season"}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-[#ffb3b5]">
          {error}
        </p>
      )}
    </section>
  );
}
