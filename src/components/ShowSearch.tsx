"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { addShowToClub } from "@/lib/actions/shows";
import type { ShowSearchHit } from "@/lib/tmdb-map";
import { Poster } from "./Poster";
import { FormError } from "./FormError";
import { Icon } from "./Icon";
import { Leader } from "./Leader";

type Status = "idle" | "loading" | "done" | "error";

export function ShowSearch({ clubId, existingIds }: { clubId: string; existingIds: number[] }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ShowSearchHit[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<number>>(() => new Set(existingIds));
  const [addingId, setAddingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const abortRef = useRef<AbortController | null>(null);

  // Debounced search: waits 350ms after typing stops, cancels stale requests.
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      abortRef.current?.abort();
      return;
    }
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus("loading");
      try {
        const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Search failed.");
        setResults(body.results);
        setStatus("done");
        setError(null);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setStatus("error");
        setError((err as Error).message);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  function add(show: ShowSearchHit) {
    setAddingId(show.id);
    setError(null);
    startTransition(async () => {
      const result = await addShowToClub(clubId, show.id);
      setAddingId(null);
      if (result.ok) setAdded((prev) => new Set(prev).add(show.id));
      else setError(result.error);
    });
  }

  const hasQuery = query.trim().length > 0;

  return (
    <div>
      <div className="sticky z-10 -mx-4 bg-ink/85 px-4 pb-3 pt-2 backdrop-blur" style={{ top: "env(safe-area-inset-top, 0px)" }}>
        <label htmlFor="show-search" className="sr-only">Search TV shows</label>
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
          <input
            id="show-search"
            type="search"
            autoFocus
            enterKeyHint="search"
            placeholder="Search TV shows…"
            className="input pl-12"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!e.target.value.trim()) {
                setResults([]);
                setStatus("idle");
              }
            }}
          />
        </div>
      </div>

      <FormError message={error} />

      {!hasQuery && (
        <div className="card glow mt-3 py-8 text-center">
          <Icon name="clapper" className="mx-auto size-10 text-amber" />
          <p className="display mt-3 text-3xl">What&apos;s on next?</p>
          <p className="text-muted">Search for a show to put it on the bill.</p>
        </div>
      )}

      {hasQuery && status === "loading" && results.length === 0 && (
        <div className="mt-10">
          <Leader label="Rolling film" size="size-24" />
        </div>
      )}

      {hasQuery && status === "done" && results.length === 0 && (
        <div className="card mt-3 py-8 text-center">
          <Icon name="signal" className="mx-auto size-10 text-muted" />
          <p className="display mt-3 text-3xl">No signal</p>
          <p className="text-muted">Nothing matched. Try a different spelling?</p>
        </div>
      )}

      {hasQuery && results.length > 0 && (
        <ul className={`mt-3 grid grid-cols-2 gap-x-4 gap-y-6 transition-opacity sm:grid-cols-3 ${status === "loading" ? "opacity-60" : ""}`}>
          {results.map((show) => {
            const isAdded = added.has(show.id);
            const isAdding = addingId === show.id;
            return (
              <li key={show.id} className="group flex flex-col">
                <Poster path={show.poster_path} title={show.name} />
                <p className="mt-2.5 line-clamp-2 text-sm font-semibold leading-snug text-cream">{show.name}</p>
                <p className="text-xs text-muted">{show.year ?? "—"}</p>
                <div className="mt-auto pt-2.5">
                  <button
                    type="button"
                    onClick={() => add(show)}
                    disabled={isAdded || addingId !== null}
                    className={`btn min-h-10 w-full text-sm ${isAdded ? "bg-reel/15 text-reel ring-1 ring-reel/40 disabled:opacity-100" : "btn-primary"}`}
                    aria-label={isAdded ? `${show.name} is in the club` : `Add ${show.name} to the club`}
                  >
                    {isAdded ? (
                      <>
                        <Icon name="check" className="size-4" /> On the bill
                      </>
                    ) : isAdding ? (
                      "Adding…"
                    ) : (
                      <>
                        <Icon name="plus" className="size-4" /> Add
                      </>
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {added.size > existingIds.length && (
        <Link href={`/clubs/${clubId}`} className="btn btn-soft mt-8 w-full">Done, back to the club <Icon name="arrowRight" className="size-4" /></Link>
      )}
    </div>
  );
}
