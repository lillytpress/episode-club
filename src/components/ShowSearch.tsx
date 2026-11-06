"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { addShowToClub } from "@/lib/actions/shows";
import type { ShowSearchHit } from "@/lib/tmdb-map";
import { Poster } from "./Poster";
import { FormError } from "./FormError";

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
      <div className="sticky z-10 -mx-4 bg-cream/90 px-4 pb-3 pt-1 backdrop-blur" style={{ top: "env(safe-area-inset-top, 0px)" }}>
        <label htmlFor="show-search" className="sr-only">Search TV shows</label>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl" aria-hidden>🔎</span>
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
        <div className="card mt-2 text-center">
          <p className="text-5xl">📺</p>
          <p className="mt-2 font-display text-lg">What&apos;s the club watching?</p>
          <p className="text-cocoa-soft">Search for a show to add it.</p>
        </div>
      )}

      {hasQuery && status === "loading" && results.length === 0 && (
        <p className="mt-6 text-center font-display text-lg text-cocoa-soft" role="status">📡 Tuning in…</p>
      )}

      {hasQuery && status === "done" && results.length === 0 && (
        <div className="card mt-2 text-center">
          <p className="text-5xl">🙈</p>
          <p className="mt-2 font-display text-lg">No shows found</p>
          <p className="text-cocoa-soft">Try a different spelling?</p>
        </div>
      )}

      {hasQuery && results.length > 0 && (
        <ul className={`mt-2 grid grid-cols-2 gap-4 transition-opacity sm:grid-cols-3 ${status === "loading" ? "opacity-60" : ""}`}>
          {results.map((show) => {
            const isAdded = added.has(show.id);
            const isAdding = addingId === show.id;
            return (
              <li key={show.id} className="flex flex-col rounded-3xl bg-white/85 p-2.5 shadow-soft ring-1 ring-cocoa/5">
                <Poster path={show.poster_path} title={show.name} />
                <p className="mt-2 line-clamp-2 px-0.5 font-display text-base leading-tight">{show.name}</p>
                <p className="px-0.5 text-sm text-cocoa-soft">{show.year ?? "—"}</p>
                <div className="mt-auto pt-2.5">
                  <button
                    type="button"
                    onClick={() => add(show)}
                    disabled={isAdded || addingId !== null}
                    className={`btn min-h-10 w-full text-base ${isAdded ? "bg-mint text-cocoa disabled:opacity-100" : "btn-primary"}`}
                    aria-label={isAdded ? `${show.name} is in the club` : `Add ${show.name} to the club`}
                  >
                    {isAdded ? "In club ✓" : isAdding ? "Adding…" : "＋ Add"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {added.size > existingIds.length && (
        <Link href={`/clubs/${clubId}`} className="btn btn-soft mt-6 w-full">Done, back to club →</Link>
      )}
    </div>
  );
}
