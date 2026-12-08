"use client";

import { useState } from "react";
import type { Mixtape as Tape, MixtapeTrack } from "@/lib/mixtape/mixtape";
import { spotifySearchUrl } from "@/lib/mixtape/spotify-match";
import { formatAgo } from "@/lib/watch-next";
import { FormError } from "./FormError";
import { Icon } from "./Icon";
import { SectionHeader } from "./SectionHeader";

const SIDE_LENGTH = 6;

/** "Mixtape" on a show page: a Claude-curated vibe playlist for the club, drawn as a cassette. */
export function Mixtape({
  clubId,
  tmdbId,
  showName,
  userId,
  members,
  initial,
  initialRemixesLeft,
  now: serverNow,
}: {
  clubId: string;
  tmdbId: number;
  showName: string;
  userId: string;
  members: { id: string; name: string }[];
  initial: Tape | null;
  initialRemixesLeft: number;
  now: number;
}) {
  const [tape, setTape] = useState(initial);
  const [remixesLeft, setRemixesLeft] = useState(initialRemixesLeft);
  const [now, setNow] = useState(serverNow);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null); // Spotify track id in the embed

  async function record(remix: boolean) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/clubs/${clubId}/shows/${tmdbId}/mixtape`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ remix }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.mixtape) {
        setError(body?.error ?? "Couldn't make the mixtape right now. Try again in a bit.");
      } else {
        setTape(body.mixtape);
        setRemixesLeft(body.remixesLeft);
        setPlaying(null);
        setNow(Date.now());
      }
    } catch {
      setError("You seem to be offline. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const maker = !tape
    ? null
    : tape.created_by === userId
      ? "you"
      : (members.find((m) => m.id === tape.created_by)?.name ?? "a former member");
  const sides = tape ? [tape.tracks.slice(0, SIDE_LENGTH), tape.tracks.slice(SIDE_LENGTH)] : [];

  return (
    <section className="mt-10" aria-labelledby="mixtape-title">
      <SectionHeader eyebrow="After the credits" title={<span id="mixtape-title">Mixtape</span>} icon="film" />
      <div className="card glow">
        {/* One compact player, pinned to the top of the card while you scroll the tracklist. */}
        {playing && (
          <div className="sticky top-3 z-10 -mx-1 mb-4 rounded-xl bg-coal shadow-card">
            <iframe
              key={playing}
              title="Spotify player"
              src={`https://open.spotify.com/embed/track/${playing}?utm_source=generator&theme=0`}
              width="100%"
              height="80"
              loading="lazy"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              className="block rounded-xl"
            />
          </div>
        )}

        <Cassette
          showName={showName}
          title={tape?.title ?? null}
          tagline={tape?.tagline ?? null}
          spinning={loading || !!playing}
        />

        {loading ? (
          <div className="mt-6" role="status">
            <p className="text-center text-sm text-muted">
              Recording your tape… picking songs and cueing them up on Spotify. This takes about 20 seconds.
            </p>
            <ul className="mt-5 space-y-3" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="flex gap-3">
                  <div className="shimmer size-14 shrink-0 rounded-md" />
                  <div className="flex-1 pt-1">
                    <div className="shimmer h-4 w-1/2 rounded" />
                    <div className="shimmer mt-2 h-3 w-1/3 rounded" />
                    <div className="shimmer mt-2 h-3 w-4/5 rounded" />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : tape ? (
          // One column at every width: the app is a phone-width column even on desktop.
          <div className="mt-6 space-y-6">
            {sides.map((tracks, s) => (
              <div key={s}>
                <p className="eyebrow mb-2 flex items-center gap-2">
                  Side {s === 0 ? "A" : "B"}
                  <span className="h-px flex-1 bg-cream/10" aria-hidden />
                </p>
                <ol className="space-y-1">
                  {tracks.map((t, i) => (
                    <TrackRow
                      key={`${t.title}-${t.artist}`}
                      track={t}
                      number={s * SIDE_LENGTH + i + 1}
                      active={!!t.spotify && playing === t.spotify.id}
                      onPlay={() => t.spotify && setPlaying(t.spotify.id)}
                    />
                  ))}
                </ol>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-6 text-center text-sm text-muted">
            Claude makes a playlist that sounds like {showName} feels: songs from its world next to new ones with
            the same mood. No spoilers, just the vibe.
          </p>
        )}

        {error && (
          <div className="mt-5">
            <FormError message={error} />
          </div>
        )}

        <div className={`mt-6 flex flex-wrap items-center gap-3 ${tape ? "justify-between" : "justify-center"}`}>
          {tape && !loading && (
            <p className="text-xs text-muted">
              Made by {maker} · {formatAgo(tape.created_at, now)}
            </p>
          )}
          {tape ? (
            <button
              type="button"
              onClick={() => record(true)}
              disabled={loading || remixesLeft === 0}
              className="btn btn-soft min-h-10 px-4 text-sm"
            >
              {loading ? (
                "Recording…"
              ) : remixesLeft === 0 ? (
                "No remixes left today"
              ) : (
                <>
                  Remix <span className="font-normal text-muted">· {remixesLeft} left today</span>
                </>
              )}
            </button>
          ) : (
            <button type="button" onClick={() => record(false)} disabled={loading} className="btn btn-primary w-full">
              {loading ? (
                <>
                  <Icon name="film" className="size-4 animate-spin" /> Recording…
                </>
              ) : (
                "Make the mixtape"
              )}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function TrackRow({
  track,
  number,
  active,
  onPlay,
}: {
  track: MixtapeTrack;
  number: number;
  active: boolean;
  onPlay: () => void;
}) {
  const art = track.spotify?.albumArt;
  const link = track.spotify?.url ?? spotifySearchUrl(track.title, track.artist);
  return (
    <li className={`rounded-xl p-2 transition ${active ? "bg-amber/10 ring-1 ring-amber/40" : ""}`}>
      <button
        type="button"
        onClick={onPlay}
        disabled={!track.spotify}
        aria-pressed={track.spotify ? active : undefined}
        aria-label={track.spotify ? `Play ${track.title} by ${track.artist}` : undefined}
        className="group flex w-full items-start gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-amber disabled:cursor-default"
      >
        {/* Album art is square: object-contain so nothing is ever cropped. */}
        <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-md bg-coal-2 ring-1 ring-cream/10">
          {art ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={art.url} alt="" loading="lazy" decoding="async" className="size-full object-contain" />
          ) : (
            <Icon name="film" className="size-6 text-muted/60" />
          )}
          {track.spotify && (
            <span
              className={`absolute inset-0 grid place-items-center bg-ink/55 transition ${active ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}
              aria-hidden
            >
              <PlayGlyph playing={active} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug break-words">
            <span className="mr-1.5 font-normal text-muted tabular-nums">{number}.</span>
            {track.title}
          </span>
          <span className="block text-sm text-cream/80 break-words">{track.artist}</span>
          <span className="mt-1 block text-xs leading-relaxed text-muted">{track.reason}</span>
        </span>
      </button>
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1.5 ml-[4.25rem] inline-flex items-center gap-1 text-xs font-semibold text-reel underline-offset-4 hover:underline"
      >
        {track.spotify ? "Open in Spotify" : "Search on Spotify"}
        <span aria-hidden>↗</span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </li>
  );
}

function PlayGlyph({ playing }: { playing: boolean }) {
  return playing ? (
    <span className="flex h-4 items-end gap-0.5" aria-hidden>
      {[0.6, 1, 0.75].map((h, i) => (
        <span key={i} className="w-1 rounded-sm bg-amber" style={{ height: `${h * 100}%` }} />
      ))}
    </span>
  ) : (
    <svg viewBox="0 0 24 24" className="size-6 text-cream" fill="currentColor" aria-hidden>
      <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />
    </svg>
  );
}

/** The cassette: a coal shell, a paper label (show, tape title, tagline), and a window with two reels. */
function Cassette({
  showName,
  title,
  tagline,
  spinning,
}: {
  showName: string;
  title: string | null;
  tagline: string | null;
  spinning: boolean;
}) {
  return (
    <div className="relative mx-auto max-w-md rounded-2xl bg-coal-2 p-3 shadow-card ring-1 ring-cream/10 sm:p-4">
      {/* corner screws */}
      {["top-2 left-2", "top-2 right-2", "bottom-2 left-2", "bottom-2 right-2"].map((pos) => (
        <span key={pos} className={`absolute ${pos} size-1.5 rounded-full bg-cream/20 ring-1 ring-ink`} aria-hidden />
      ))}

      {/* label */}
      <div className="overflow-hidden rounded-lg bg-paper text-ink">
        <div className="flex h-2" aria-hidden>
          <span className="flex-1 bg-seat" />
          <span className="flex-1 bg-amber" />
          <span className="flex-1 bg-reel" />
        </div>
        <div className="px-4 pt-2.5 pb-3">
          <p className="flex items-center justify-between gap-2 text-[0.65rem] font-bold tracking-[0.2em] text-seat-deep uppercase">
            <span className="min-w-0 truncate">{showName}</span>
            <span className="shrink-0">C-60</span>
          </p>
          <p className="display mt-1 text-[1.7rem] break-words text-ink sm:text-3xl">
            {title ?? "Blank tape"}
          </p>
          <p className="mt-1 min-h-[1.25rem] text-sm leading-snug text-ink/70 italic">
            {tagline ?? (title ? "" : "Waiting for its first song.")}
          </p>
          <div className="mt-2 border-b border-dashed border-ink/25" aria-hidden />
        </div>
      </div>

      {/* tape window */}
      <div className="mx-auto mt-3 flex h-16 max-w-[16rem] items-center justify-between rounded-full bg-ink/80 px-4 ring-1 ring-cream/10" aria-hidden>
        <Reel spinning={spinning} />
        <span className="mx-2 h-6 flex-1 rounded-sm bg-[#3a2a1f] ring-1 ring-black/40" />
        <Reel spinning={spinning} />
      </div>
      <div className="mx-auto mt-2 h-2.5 w-1/2 rounded-t-md bg-cream/8" aria-hidden />
    </div>
  );
}

function Reel({ spinning }: { spinning: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className="size-11 shrink-0">
      <circle cx="20" cy="20" r="18" fill="#3a2a1f" />
      <g className={`reel ${spinning ? "reel-spin" : ""}`}>
        <circle cx="20" cy="20" r="9" fill="var(--color-paper)" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <rect key={deg} x="19" y="11.5" width="2" height="4" rx="1" fill="var(--color-ink)" transform={`rotate(${deg} 20 20)`} />
        ))}
        <circle cx="20" cy="20" r="3" fill="var(--color-ink)" />
      </g>
    </svg>
  );
}
