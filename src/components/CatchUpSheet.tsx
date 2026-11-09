"use client";

import { useState } from "react";
import { episodeKey, episodeLabel, episodesThrough, type EpisodeRef } from "@/lib/progress";
import { BottomSheet } from "./BottomSheet";
import { Icon } from "./Icon";

type Ep = EpisodeRef & { name: string };
type Season = { season_number: number; name: string };

/** "I'm already on…": pick a season, then an episode by title, then confirm the batch. */
export function CatchUpSheet({
  open,
  onClose,
  seasons,
  episodes,
  watchedKeys,
  initial,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  seasons: Season[];
  episodes: Ep[];
  watchedKeys: ReadonlySet<string>;
  initial: EpisodeRef | null;
  onConfirm: (target: EpisodeRef) => void;
}) {
  // Regular seasons that have episodes listed. Specials can't be caught up to.
  const regular = seasons.filter((s) => s.season_number > 0 && episodes.some((e) => e.season_number === s.season_number));
  const first = initial ?? episodes.find((e) => e.season_number > 0) ?? null;

  const [season, setSeason] = useState(first?.season_number ?? regular[0]?.season_number ?? 1);
  const [episode, setEpisode] = useState(first?.episode_number ?? 1);
  const [confirming, setConfirming] = useState(false);

  const inSeason = episodes.filter((e) => e.season_number === season);
  const target = inSeason.find((e) => e.episode_number === episode) ?? inSeason[0];
  const range = target ? episodesThrough(episodes, target) : [];
  const already = range.filter((e) => watchedKeys.has(episodeKey(e))).length;
  const firstInRange = range[0];

  function close() {
    setConfirming(false);
    onClose();
  }

  return (
    <BottomSheet open={open} onClose={close} labelledBy="catch-up-title">
      <p className="eyebrow">Catch me up</p>
      <h2 id="catch-up-title" className="display mt-1 text-3xl">
        {confirming ? "Roll the reel forward?" : "Where are you up to?"}
      </h2>

      {!confirming || !target ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (target) setConfirming(true);
          }}
        >
          <p className="mt-1 text-sm text-muted">
            Pick the last episode you&apos;ve seen. Everything before it gets marked watched, with no ratings.
          </p>

          <label htmlFor="catch-up-season" className="label mt-5">
            Season
          </label>
          <select
            id="catch-up-season"
            className="input"
            value={season}
            onChange={(e) => {
              const next = Number(e.target.value);
              setSeason(next);
              setEpisode(episodes.find((ep) => ep.season_number === next)?.episode_number ?? 1);
            }}
          >
            {regular.map((s) => (
              <option key={s.season_number} value={s.season_number}>
                {s.name || `Season ${s.season_number}`}
              </option>
            ))}
          </select>

          <label htmlFor="catch-up-episode" className="label mt-4">
            Episode
          </label>
          <select
            id="catch-up-episode"
            className="input"
            value={target?.episode_number ?? ""}
            onChange={(e) => setEpisode(Number(e.target.value))}
          >
            {inSeason.map((e) => (
              <option key={e.episode_number} value={e.episode_number}>
                E{e.episode_number} · {e.name || `Episode ${e.episode_number}`}
              </option>
            ))}
          </select>

          <div className="mt-6 flex gap-3">
            <button type="button" onClick={close} className="btn btn-soft flex-1">
              Cancel
            </button>
            <button type="submit" disabled={!target} className="btn btn-primary flex-[2]">
              Next <Icon name="arrowRight" className="size-4" />
            </button>
          </div>
        </form>
      ) : (
        <div>
          <p className="mt-3 text-lg leading-snug">
            Mark{" "}
            <span className="font-semibold text-amber">
              {firstInRange && range.length > 1 ? `${episodeLabel(firstInRange)} through ${episodeLabel(target)}` : episodeLabel(target)}
            </span>{" "}
            as watched?{" "}
            <span className="text-muted tabular-nums">
              ({range.length} {range.length === 1 ? "episode" : "episodes"})
            </span>
          </p>
          <ul className="mt-3 space-y-1.5 text-sm text-muted">
            <li className="flex gap-2">
              <Icon name="check" className="mt-0.5 size-4 text-reel" /> No stars or reviews get added. Rate favorites later if you like.
            </li>
            {already > 0 && (
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 size-4 text-reel" />
                {already} you&apos;ve already logged {already === 1 ? "stays" : "stay"} exactly as {already === 1 ? "it is" : "they are"}.
              </li>
            )}
            <li className="flex gap-2">
              <Icon name="check" className="mt-0.5 size-4 text-reel" /> Specials are skipped.
            </li>
          </ul>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setConfirming(false)} className="btn btn-soft flex-1">
              Back
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => {
                setConfirming(false);
                onConfirm(target);
              }}
              className="btn btn-primary flex-[2]"
            >
              Mark watched
            </button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
