/** Dark shimmer placeholders shaped like what's coming: 2:3 posters with a title line or two. */
export function PosterSkeleton({ lines = 2 }: { lines?: 0 | 1 | 2 }) {
  return (
    <div aria-hidden>
      <div className="shimmer aspect-[2/3] w-full rounded-lg ring-1 ring-cream/8" />
      {lines > 0 && <div className="shimmer mt-2.5 h-3.5 w-4/5 rounded" />}
      {lines > 1 && <div className="shimmer mt-1.5 h-3 w-1/2 rounded" />}
    </div>
  );
}

export function PosterGridSkeleton({ count = 4, label = "Loading shows" }: { count?: number; label?: string }) {
  return (
    <div role="status" aria-label={label}>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <PosterSkeleton />
          </li>
        ))}
      </ul>
    </div>
  );
}
