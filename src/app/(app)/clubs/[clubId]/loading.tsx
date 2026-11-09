import { PosterGridSkeleton } from "@/components/Skeletons";

/** Club page: the marquee and the poster wall arrive as shimmering placeholders. */
export default function ClubLoading() {
  return (
    <>
      <div className="shimmer h-4 w-16 rounded" aria-hidden />
      <div className="shimmer mt-4 h-52 rounded-2xl ring-1 ring-amber/15" aria-hidden />
      <div className="mt-10" aria-hidden>
        <div className="shimmer h-3 w-28 rounded" />
        <div className="shimmer mt-2 h-7 w-40 rounded" />
      </div>
      <div className="mt-4">
        <PosterGridSkeleton count={4} label="Loading the club" />
      </div>
    </>
  );
}
