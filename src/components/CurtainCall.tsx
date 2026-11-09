"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./Icon";

export type Celebration =
  | { kind: "season"; seasonNumber: number; showName: string; episodes: number; avgRating: number | null }
  | { kind: "show"; showName: string; episodes: number; avgRating: number | null };

/**
 * The screen fades to black and a marquee title card flickers on: "END OF SEASON 1", or "THE END"
 * for the whole show. A modal <dialog>, so Esc and focus work; animations stop under reduced motion.
 */
export function CurtainCall({ celebration, onClose }: { celebration: Celebration | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (celebration && !dialog.open) dialog.showModal();
    if (!celebration && dialog.open) dialog.close();
  }, [celebration]);

  const isShow = celebration?.kind === "show";
  const eyebrow = isShow ? "Fin" : "That's a wrap";
  const title = !celebration ? "" : isShow ? "The End" : `End of Season ${celebration.seasonNumber}`;

  return (
    <dialog ref={ref} className="curtain-call" aria-labelledby="curtain-title" onClose={onClose}>
      {celebration && (
        <div className="relative flex min-h-full flex-col items-center justify-center overflow-hidden px-6 py-16 text-center">
          {/* the projector's last light, falling from above */}
          <div
            className="beam-breathe pointer-events-none absolute inset-x-0 top-0 h-[70%]"
            style={{
              background:
                "radial-gradient(60% 80% at 50% 0%, rgb(242 181 68 / 0.16), transparent 70%), conic-gradient(from 180deg at 50% -10%, transparent 160deg, rgb(242 181 68 / 0.07) 175deg, rgb(242 181 68 / 0.07) 185deg, transparent 200deg)",
            }}
            aria-hidden
          />

          <div className="title-card-in relative w-full max-w-sm">
            <div className="marquee px-6 py-9">
              <p className="eyebrow">{eyebrow}</p>
              <h2
                id="curtain-title"
                className="display animate-flicker mt-3 text-[3.4rem] leading-[0.9] text-cream drop-shadow-[0_0_18px_rgb(242_181_68/0.35)]"
              >
                {celebration.kind === "season" ? (
                  <>
                    End of Season
                    <span className="mt-1 block text-[5rem] leading-none text-amber">{celebration.seasonNumber}</span>
                  </>
                ) : (
                  title
                )}
              </h2>
              <p className="mt-4 text-sm text-cream/85">{celebration.showName}</p>
              <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-muted tabular-nums">
                {celebration.episodes} {celebration.episodes === 1 ? "episode" : "episodes"}
                {celebration.avgRating !== null && (
                  <>
                    <span aria-hidden>·</span>
                    <Icon name="star" className="size-3.5 fill-amber text-amber" />
                    your average {celebration.avgRating.toFixed(1)}
                  </>
                )}
              </p>
            </div>
          </div>

          <button type="button" autoFocus onClick={onClose} className="fade-up-late btn btn-primary relative mt-10 min-w-48">
            <Icon name="film" /> Roll credits
          </button>
        </div>
      )}
    </dialog>
  );
}
