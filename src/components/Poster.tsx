import { posterUrl } from "@/lib/tmdb-map";

/** 2:3 poster with a cozy fallback. Plain <img>: TMDB's CDN already serves sized images. */
export function Poster({ path, title, size = "w342" }: { path: string | null; title: string; size?: "w185" | "w342" }) {
  const src = posterUrl(path, size);
  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-cream-deep ring-1 ring-cocoa/10">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`${title} poster`} loading="lazy" decoding="async" className="size-full object-cover" />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-1 p-2 text-center">
          <span className="text-4xl">📼</span>
          <span className="line-clamp-3 font-display text-sm text-cocoa-soft">{title}</span>
        </div>
      )}
    </div>
  );
}
