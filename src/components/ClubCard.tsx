import Link from "next/link";
import { posterUrl } from "@/lib/tmdb-map";
import type { Person } from "@/lib/home-data";
import { Icon } from "./Icon";
import { Avatar } from "./Avatar";

/** A club as a card: fanned posters, name, what's on, and who's in the audience. */
export function ClubCard({
  club,
  emoji,
  posters,
  playing,
  members,
  me,
}: {
  club: { id: string; name: string };
  emoji: string;
  posters: { name: string; poster: string | null }[];
  playing: { name: string } | null;
  members: (Person & { id: string })[];
  me: string;
}) {
  return (
    <Link
      href={`/clubs/${club.id}`}
      className="group flex items-center gap-4 rounded-2xl bg-coal/90 p-3 pr-4 shadow-card ring-1 ring-cream/8 transition duration-200
        hover:ring-amber/35 focus-visible:shadow-glow focus-visible:outline-none active:scale-[0.99]"
    >
      <Collage posters={posters} emoji={emoji} />
      <div className="min-w-0 flex-1">
        <p className="display line-clamp-2 text-2xl">{club.name}</p>
        <p className="mt-1 truncate text-xs text-muted">
          {playing ? (
            <>
              Now showing: <span className="font-semibold text-amber">{playing.name}</span>
            </>
          ) : (
            "Nothing on the bill yet"
          )}
        </p>
        <AvatarStack
          people={members}
          me={me}
        />
      </div>
      <Icon name="arrowRight" className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-amber" />
    </Link>
  );
}

/** 1–4 posters fanned like a hand of cards; the club emoji on a glowing screen when nothing's on the bill. */
function Collage({ posters, emoji }: { posters: { name: string; poster: string | null }[]; emoji: string }) {
  if (!posters.length) {
    return (
      <div className="grid h-24 w-[5.5rem] shrink-0 place-items-center rounded-lg bg-[radial-gradient(closest-side,rgb(242_181_68/0.2),transparent)] ring-1 ring-cream/8">
        <span className="text-3xl drop-shadow-[0_0_12px_rgb(242_181_68/0.45)]">{emoji}</span>
      </div>
    );
  }
  // Fan positions, back to front. The newest show sits on top.
  const layouts: Record<number, { x: number; r: number }[]> = {
    1: [{ x: 0, r: 0 }],
    2: [{ x: -9, r: -7 }, { x: 9, r: 6 }],
    3: [{ x: -14, r: -10 }, { x: 14, r: 10 }, { x: 0, r: 0 }],
    4: [{ x: -18, r: -13 }, { x: 18, r: 13 }, { x: -6, r: -4 }, { x: 6, r: 4 }],
  };
  const fan = layouts[posters.length];
  const ordered = [...posters].reverse(); // oldest first = furthest back
  return (
    <div className="relative h-24 w-[5.5rem] shrink-0" aria-hidden>
      {ordered.map((p, i) => {
        const src = posterUrl(p.poster, "w185");
        return (
          <div
            key={i}
            className="absolute top-1/2 left-1/2 aspect-[2/3] h-[5.5rem] overflow-hidden rounded-md bg-coal-2 shadow-[0_6px_14px_-4px_rgb(0_0_0/0.9)] ring-1 ring-cream/15 transition duration-200 group-hover:shadow-glow"
            style={{ transform: `translate(calc(-50% + ${fan[i].x}px), -50%) rotate(${fan[i].r}deg)` }}
          >
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center p-1 text-center">
                <span className="display line-clamp-3 text-[0.7rem] text-muted">{p.name}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function AvatarStack({ people, me }: { people: { id: string; name: string; avatar: string | null }[]; me: string }) {
  const MAX = 4;
  const sorted = [...people].sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : 0));
  const shown = sorted.slice(0, MAX);
  const extra = sorted.length - shown.length;
  return (
    <div className="mt-2 flex items-center gap-2">
      <div className="flex -space-x-2">
        {shown.map((p) => (
          <Avatar key={p.id} value={p.avatar} className="size-6 ring-2 ring-coal" />
        ))}
        {extra > 0 && (
          <span className="relative grid size-6 place-items-center rounded-full bg-coal-2 text-[0.6rem] font-bold text-cream/80 ring-2 ring-coal">
            +{extra}
          </span>
        )}
      </div>
      <span className="text-xs text-muted">
        {people.length} {people.length === 1 ? "member" : "members"}
      </span>
    </div>
  );
}
