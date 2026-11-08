"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./Icon";

/**
 * A modal sheet that slides up from the bottom. Built on <dialog> so focus trapping,
 * Esc-to-close and the top layer (above the bottom nav) come for free.
 */
export function BottomSheet({
  open,
  onClose,
  labelledBy,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={onClose}
      // A click that lands on the dialog itself (not its panel) is a click on the backdrop.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="sheet mx-auto mt-auto mb-0 w-full max-w-md bg-transparent p-0 text-cream"
    >
      <div
        className="relative max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-coal px-5 pt-3 shadow-card ring-1 ring-cream/10"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)" }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-cream/20" aria-hidden />
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 grid size-10 place-items-center rounded-full text-muted transition hover:bg-cream/10 hover:text-cream focus-visible:ring-2 focus-visible:ring-amber focus-visible:outline-none"
        >
          <Icon name="plus" className="size-5 rotate-45" label="Close" />
        </button>
        {children}
      </div>
    </dialog>
  );
}
