"use client";

import { useRef, useState, useTransition } from "react";
import { renameClub } from "@/lib/actions/clubs";
import { Icon } from "./Icon";

/**
 * The club's marquee title. Hosts get a small pencil that turns it into an inline field with Save and Cancel.
 * (The database only lets the host rename; this just keeps the pencil out of everyone else's way.)
 */
export function ClubNameEditor({ clubId, name: initialName, isHost }: { clubId: string; name: string; isHost: boolean }) {
  const [name, setName] = useState(initialName);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const pencilRef = useRef<HTMLButtonElement>(null);

  if (!editing) {
    // The pencil rides with the last word, so a long name never strands it on a line of its own.
    const split = name.lastIndexOf(" ");
    const [head, last] = split === -1 ? ["", name] : [name.slice(0, split + 1), name.slice(split + 1)];
    return (
      <h1 className="display mt-3 text-5xl">
        {head}
        <span className="whitespace-nowrap">
          {last}
          {isHost && (
          <button
            ref={pencilRef}
            type="button"
            onClick={() => {
              setError(null);
              setEditing(true);
            }}
            className="ml-2 inline-grid size-8 place-items-center rounded-full align-[0.3em] text-muted ring-1 ring-cream/15
              transition hover:text-amber hover:ring-amber/40 focus-visible:text-amber focus-visible:ring-2 focus-visible:ring-amber focus-visible:outline-none"
            aria-label="Rename club"
            title="Rename club"
          >
            <Icon name="pencil" className="size-4" />
          </button>
          )}
        </span>
      </h1>
    );
  }

  function close() {
    setEditing(false);
    setError(null);
    requestAnimationFrame(() => pencilRef.current?.focus());
  }

  return (
    <form
      className="mx-auto mt-3 max-w-xs text-left"
      onSubmit={(e) => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get("name") ?? "");
        startTransition(async () => {
          const result = await renameClub(clubId, value);
          if (result.ok) {
            setName(result.name);
            close();
          } else {
            setError(result.error);
          }
        });
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <h1 className="sr-only">{name}</h1>
      <label htmlFor="club-name" className="label">Club name</label>
      <input
        id="club-name"
        name="name"
        defaultValue={name}
        required
        maxLength={40}
        autoFocus
        autoComplete="off"
        onFocus={(e) => e.currentTarget.select()}
        className="input display h-14 text-center text-3xl"
        aria-invalid={!!error}
        aria-describedby={error ? "club-name-error" : undefined}
      />
      {error && (
        <p id="club-name-error" role="alert" className="mt-2 text-sm font-medium text-[#ffb3b5]">
          {error}
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={close} className="btn btn-soft min-h-10 text-sm" disabled={pending}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary min-h-10 text-sm" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
