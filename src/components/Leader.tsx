/** Film countdown leader (3…2…1) used as the loading animation. */
export function Leader({ label = "Loading", size = "size-28" }: { label?: string; size?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3">
      <div className={`relative ${size} overflow-hidden rounded-full bg-[#2a2420] ring-1 ring-cream/20`} aria-hidden>
        {/* sweeping hand */}
        <div className="leader-hand absolute inset-0">
          <div
            className="absolute inset-0 rounded-full"
            style={{ background: "conic-gradient(from 0deg, rgb(242 181 68 / 0.35), transparent 30%)" }}
          />
          <div className="absolute top-0 left-1/2 h-1/2 w-px -translate-x-1/2 bg-amber/80" />
        </div>
        {/* crosshairs and rings */}
        <div className="absolute inset-x-0 top-1/2 h-px bg-cream/25" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-cream/25" />
        <div className="absolute inset-[12%] rounded-full ring-1 ring-cream/40" />
        <div className="absolute inset-[22%] rounded-full ring-1 ring-cream/20" />
        {/* numbers */}
        <div className="absolute inset-0 grid place-items-center font-display text-[2.6em] leading-none text-cream">
          <span className="leader-num col-start-1 row-start-1">3</span>
          <span className="leader-num col-start-1 row-start-1">2</span>
          <span className="leader-num col-start-1 row-start-1">1</span>
        </div>
      </div>
      <span className="eyebrow">{label}…</span>
    </div>
  );
}
