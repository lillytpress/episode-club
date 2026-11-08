"use client";

import { useRef } from "react";
import { Icon } from "./Icon";

const STARS = [1, 2, 3, 4, 5] as const;

/** Tap a star to rate; tap your current rating again to clear it. Arrow keys move between stars. */
export function StarRating({ value, onChange }: { value: number | null; onChange: (rating: number | null) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: React.KeyboardEvent, n: number) {
    const delta = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const target = Math.min(5, Math.max(1, n + delta));
    onChange(target);
    refs.current[target - 1]?.focus();
  }

  return (
    <div role="radiogroup" aria-label="Rating" className="flex items-center gap-1">
      {STARS.map((n) => {
        const filled = value !== null && n <= value;
        return (
          <button
            key={n}
            ref={(el) => {
              refs.current[n - 1] = el;
            }}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            tabIndex={value === n || (value === null && n === 1) ? 0 : -1}
            onClick={() => onChange(value === n ? null : n)}
            onKeyDown={(e) => onKeyDown(e, n)}
            className="grid size-12 place-items-center rounded-xl transition outline-none focus-visible:ring-2 focus-visible:ring-amber active:scale-90"
          >
            <Icon
              name="star"
              className={`size-8 transition ${filled ? "fill-amber text-amber drop-shadow-[0_0_6px_rgb(242_181_68/0.6)]" : "text-cream/30"}`}
            />
          </button>
        );
      })}
      {value !== null && <span className="ml-2 text-sm text-muted tabular-nums">{value}/5</span>}
    </div>
  );
}

/** Small read-only stars for list rows. */
export function Stars({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-px" role="img" aria-label={`Rated ${value} of 5`}>
      {STARS.map((n) => (
        <Icon key={n} name="star" className={`size-3 ${n <= value ? "fill-amber text-amber" : "text-cream/25"}`} />
      ))}
    </span>
  );
}
