import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { Stars } from "./StarRating";
import type { BoardMember } from "./WhosWhere";

export type ClubReview = { userId: string; key: string; rating: number | null; review: string | null };

/**
 * Clubmates' ratings + reviews under an episode. Locked episodes get a blurred placeholder: the real
 * reviews were never sent (RLS), so the blur is decorative skeleton lines, not hidden text.
 */
export function ClubReviews({
  reviews,
  hiddenCount,
  unlocked,
  members,
  onUnlock,
}: {
  reviews: ClubReview[];
  hiddenCount: number;
  unlocked: boolean;
  members: Map<string, BoardMember>;
  onUnlock: () => void;
}) {
  // If you just un-logged an episode, the reviews you had are hidden again until the server catches up.
  const locked = unlocked ? hiddenCount : hiddenCount + reviews.length;
  const visible = unlocked ? reviews : [];
  if (locked === 0 && visible.length === 0) return null;

  return (
    <div className="space-y-2 px-4 pb-3 pl-16">
      {visible.map((r) => {
        const m = members.get(r.userId);
        return (
          <div key={r.userId} className="rounded-xl bg-coal-2/80 px-3 py-2 ring-1 ring-cream/8">
            <div className="flex items-center gap-2 text-xs">
              <Avatar value={m?.avatar} className="size-6" emojiSize="text-sm" />
              <span className="min-w-0 truncate font-semibold">{m?.name ?? "Clubmate"}</span>
              {r.rating && <Stars value={r.rating} />}
            </div>
            {r.review && <p className="mt-1.5 line-clamp-4 text-sm whitespace-pre-line text-cream/90">{r.review}</p>}
          </div>
        );
      })}

      {locked > 0 &&
        (unlocked ? (
          // You've just logged it; the unlocked reviews arrive with the next refresh.
          <p className="flex items-center gap-2 text-xs text-muted" role="status">
            <Icon name="lock" className="size-3.5 animate-pulse" /> Unlocking {locked} {locked === 1 ? "review" : "reviews"}…
          </p>
        ) : (
          <button
            type="button"
            onClick={onUnlock}
            className="relative block w-full overflow-hidden rounded-xl bg-coal-2/80 text-left ring-1 ring-cream/8 outline-none focus-visible:ring-2 focus-visible:ring-amber"
          >
            <span className="block space-y-1.5 px-3 py-2.5 blur-[3px] select-none" aria-hidden>
              <span className="flex items-center gap-2">
                <span className="size-5 rounded-full bg-cream/20" />
                <span className="h-2 w-16 rounded bg-cream/20" />
                <span className="h-2 w-12 rounded bg-amber/40" />
              </span>
              <span className="block h-2 w-11/12 rounded bg-cream/15" />
              <span className="block h-2 w-2/3 rounded bg-cream/15" />
            </span>
            <span className="absolute inset-0 flex items-center justify-center gap-2 bg-ink/35 text-xs font-semibold">
              <Icon name="lock" className="size-3.5 text-amber" />
              <span className="text-cream">Watch to unlock</span>
              <span className="text-muted">
                · {locked} {locked === 1 ? "review" : "reviews"} hidden
              </span>
            </span>
          </button>
        ))}
    </div>
  );
}
