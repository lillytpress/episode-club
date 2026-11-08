import { posterUrl } from "@/lib/tmdb-map";
import { Icon } from "./Icon";

/** 2:3 poster with a film-can fallback. Plain <img>: TMDB's CDN already serves sized images. */
export function Poster({ path, title, size = "w342" }: { path: string | null; title: string; size?: "w185" | "w342" }) {
  const src = posterUrl(path, size);
  return (
    <div className="poster-lift relative aspect-[2/3] w-full overflow-hidden bg-coal-2 ring-1 ring-cream/10">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`${title} poster`} loading="lazy" decoding="async" className="size-full object-cover" />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-2 p-3 text-center">
          <Icon name="film" className="size-10 text-muted/60" />
          <span className="display line-clamp-3 text-xl text-muted">{title}</span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 rounded-lg ring-1 ring-inset ring-white/5" aria-hidden />
    </div>
  );
}
