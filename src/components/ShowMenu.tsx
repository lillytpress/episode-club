"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { archiveClubShow } from "@/lib/actions/shows";
import type { ShelfReason } from "@/lib/shelf";
import { BottomSheet } from "./BottomSheet";
import { FormError } from "./FormError";
import { Icon } from "./Icon";

/** The ⋯ menu on a show page: finish or drop. Only rendered for the club host or whoever added the show. */
export function ShowMenu({ clubId, tmdbId, showName }: { clubId: string; tmdbId: number; showName: string }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState<ShelfReason | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const wrapRef = useRef<HTMLDivElement>(null);

  // Close the menu on an outside tap or Esc.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  function shelve(reason: ShelfReason) {
    setError(null);
    startTransition(async () => {
      const result = await archiveClubShow(clubId, tmdbId, reason);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setConfirming(null);
      router.push(`/clubs/${clubId}`);
    });
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        className="grid size-10 place-items-center rounded-full text-muted ring-1 ring-cream/10 transition hover:bg-cream/5 hover:text-cream focus-visible:ring-2 focus-visible:ring-amber focus-visible:outline-none"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" role="img" aria-label="Show options">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute top-12 right-0 z-30 w-52 overflow-hidden rounded-xl bg-coal-2 py-1 shadow-card ring-1 ring-cream/12"
        >
          <button
            type="button"
            role="menuitem"
            autoFocus
            onClick={() => {
              setMenuOpen(false);
              setError(null);
              setConfirming("finished");
            }}
            className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-semibold text-amber transition outline-none hover:bg-cream/5 focus-visible:bg-cream/5"
          >
            <Icon name="clapper" className="size-4" /> We finished it
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              setError(null);
              setConfirming("dropped");
            }}
            className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-semibold text-seat-bright transition outline-none hover:bg-cream/5 focus-visible:bg-cream/5"
          >
            <Icon name="logout" className="size-4" /> Drop it
          </button>
        </div>
      )}

      <BottomSheet open={!!confirming} onClose={() => setConfirming(null)} labelledBy="remove-show-title">
        <p className="eyebrow">{confirming === "finished" ? "That's a wrap" : "Strike the set"}</p>
        <h2 id="remove-show-title" className="display mt-1 text-3xl text-balance">
          {confirming === "finished" ? `Mark ${showName} as finished?` : `Drop ${showName} for everyone in the club?`}
        </h2>
        <p className="mt-2 text-sm text-muted">
          It moves to the <span className="text-cream">Watched together</span> shelf
          {confirming === "finished" ? " with a “The End” stamp" : ", marked as dropped"}. Everyone&apos;s episode logs,
          ratings and reviews are kept, and the host can bring it back any time.
          {confirming === "finished" && " If a new season comes out, we'll flag it on the shelf."}
        </p>
        {error && (
          <div className="mt-4">
            <FormError message={error} />
          </div>
        )}
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => setConfirming(null)} className="btn btn-soft flex-1">
            {confirming === "finished" ? "Not yet" : "Keep it"}
          </button>
          <button
            type="button"
            onClick={() => confirming && shelve(confirming)}
            disabled={pending}
            className="btn btn-primary flex-[2]"
          >
            {pending ? "Moving…" : confirming === "finished" ? "We finished it" : "Drop it"}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
