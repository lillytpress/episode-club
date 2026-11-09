"use client";

import { useEffect, useState } from "react";
import { Avatar } from "./Avatar";

/**
 * Tiny avatar in a poster's corner for whoever added the show. Hover or focus shows their name;
 * on a phone, tap it (it sits outside the poster link, so tapping doesn't open the show).
 */
export function AdderBadge({ name, avatar }: { name: string; avatar: string | null }) {
  const [shown, setShown] = useState(false);

  // A tapped label fades after a moment.
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(false), 2200);
    return () => clearTimeout(t);
  }, [shown]);

  return (
    <div className="group/badge absolute top-1.5 right-1.5 z-10">
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={`Added by ${name}`}
        className="block rounded-full shadow-[0_2px_8px_rgb(0_0_0/0.7)] outline-none focus-visible:ring-2 focus-visible:ring-amber"
      >
        <Avatar value={avatar} className="size-7 ring-2 ring-ink/90" emojiSize="text-sm" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none absolute top-full right-0 mt-1.5 rounded-md bg-ink/95 px-2 py-1 text-[0.7rem] whitespace-nowrap text-cream/90 ring-1 ring-cream/12 transition-opacity duration-150 group-hover/badge:opacity-100 group-focus-within/badge:opacity-100 ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      >
        Added by {name}
      </span>
    </div>
  );
}
