"use client";

import { useSyncExternalStore } from "react";

/** "Nov 8" (or "Nov 8, 2025" for other years), in the viewer's time zone. The server renders UTC first. */
export function LocalDate({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    () => () => {},
    () => format(iso, undefined),
    () => format(iso, "UTC"),
  );
  return <time dateTime={iso}>{text}</time>;
}

function format(iso: string, timeZone: string | undefined) {
  const date = new Date(iso);
  const thisYear = new Date().getFullYear() === date.getFullYear();
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(thisYear ? {} : { year: "numeric" }),
    timeZone,
  }).format(date);
}
