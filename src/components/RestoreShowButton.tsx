"use client";

import { useState, useTransition } from "react";
import { restoreClubShow } from "@/lib/actions/shows";
import { Icon } from "./Icon";

/** Host-only: puts an archived show back on the bill. */
export function RestoreShowButton({
  clubId,
  tmdbId,
  className = "btn btn-soft min-h-9 w-full px-3 text-xs",
  label = "Restore",
}: {
  clubId: string;
  tmdbId: number;
  className?: string;
  label?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await restoreClubShow(clubId, tmdbId);
            if (!result.ok) setError(result.error);
          })
        }
        className={className}
      >
        <Icon name="arrowLeft" className="size-3.5 rotate-90" /> {pending ? "Restoring…" : label}
      </button>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-[#ffb3b5]">
          {error}
        </p>
      )}
    </>
  );
}
