import { useId } from "react";

/**
 * Original line-art scenes for empty states: thin cream strokes with projector-amber light.
 * Decorative only (aria-hidden); the heading and text next to them carry the meaning.
 */

const base = "mx-auto h-auto w-full max-w-[16rem] overflow-visible";
const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** A projector throwing an empty beam at a blank screen. */
export function ProjectorBeamScene() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "") + "beam";
  return (
    <svg viewBox="0 0 260 130" className={base} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="rgb(242 181 68)" stopOpacity="0.55" />
          <stop offset="1" stopColor="rgb(242 181 68)" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      {/* beam */}
      <path className="beam-breathe" d="M62 62 L214 18 L214 104 Z" fill={`url(#${id})`} />
      {/* blank screen */}
      <g className="text-cream/35" {...line}>
        <rect x="200" y="14" width="44" height="94" rx="2" />
        <path d="M222 108 V120 M210 120 H234" />
      </g>
      {/* dust in the light */}
      <g className="text-amber/70" fill="currentColor">
        <circle cx="120" cy="52" r="1" />
        <circle cx="150" cy="70" r="0.8" />
        <circle cx="176" cy="40" r="1.1" />
        <circle cx="98" cy="66" r="0.7" />
        <circle cx="190" cy="82" r="0.8" />
      </g>
      {/* projector: body, two reels, lens */}
      <g className="text-cream/45" {...line}>
        <rect x="16" y="52" width="40" height="26" rx="3" />
        <circle cx="26" cy="38" r="12" />
        <circle cx="48" cy="38" r="9" />
        <circle cx="26" cy="38" r="2" />
        <circle cx="48" cy="38" r="1.6" />
        <path d="M22 78 L18 96 M50 78 L54 96 M14 96 H58" />
      </g>
      <g className="text-amber" {...line}>
        <path d="M56 58 H62 V68 H56" />
      </g>
    </svg>
  );
}

/** A row of cinema seats: yours lit, the next one saved for a friend. */
export function EmptyRowScene() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "") + "spot";
  const seat = (x: number, cls: string, dashed = false) => (
    <g transform={`translate(${x} 34)`} className={cls} {...line} strokeDasharray={dashed ? "3 3" : undefined}>
      <path d="M5 40 V16 a11 11 0 0 1 11-11 h10 a11 11 0 0 1 11 11 V40" />
      <rect x="1" y="40" width="40" height="11" rx="3" />
      <path d="M8 51 V62 M34 51 V62" />
    </g>
  );
  return (
    <svg viewBox="0 0 260 110" className={base} aria-hidden>
      <defs>
        <radialGradient id={id} cx="0.5" cy="0" r="1">
          <stop offset="0" stopColor="rgb(242 181 68)" stopOpacity="0.28" />
          <stop offset="1" stopColor="rgb(242 181 68)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="94" cy="64" rx="56" ry="44" fill={`url(#${id})`} className="beam-breathe" />
      {seat(8, "text-cream/20")}
      {seat(56, "text-amber")}
      {seat(104, "text-amber/80", true)}
      {seat(152, "text-cream/20")}
      {seat(200, "text-cream/20")}
      {/* the saved seat's little ticket */}
      <g className="text-amber" {...line}>
        <rect x="114" y="18" width="22" height="13" rx="2" />
        <path d="M125 14 v-6 M121 24.5 h8 M125 20.5 v8" />
      </g>
      <path d="M0 99 H260" className="text-cream/15" {...line} />
    </svg>
  );
}

/** Closed stage curtains: the house is dark. */
export function CurtainScene() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "") + "gap";
  return (
    <svg viewBox="0 0 260 120" className={base} aria-hidden>
      <defs>
        <radialGradient id={id} cx="0.5" cy="1" r="0.8">
          <stop offset="0" stopColor="rgb(242 181 68)" stopOpacity="0.35" />
          <stop offset="1" stopColor="rgb(242 181 68)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="116" y="16" width="28" height="92" fill={`url(#${id})`} className="beam-breathe" />
      <g className="text-seat-bright/70" {...line}>
        {/* left curtain folds */}
        <path d="M34 16 C40 50 36 80 30 108 M58 16 C64 50 62 84 56 108 M84 16 C90 52 92 84 88 108 M112 16 C116 50 120 84 126 108" />
        {/* right curtain folds */}
        <path d="M226 16 C220 50 224 80 230 108 M202 16 C196 50 198 84 204 108 M176 16 C170 52 168 84 172 108 M148 16 C144 50 140 84 134 108" />
      </g>
      <g className="text-cream/40" {...line}>
        <path d="M22 16 H238" />
        <path d="M22 16 C70 34 190 34 238 16" />
        <path d="M14 108 H246" />
      </g>
    </svg>
  );
}

/** A film reel with a short strip unspooling. */
export function ReelScene() {
  const holes = [0, 72, 144, 216, 288].map((deg) => {
    const r = (deg * Math.PI) / 180;
    return <circle key={deg} cx={80 + Math.cos(r) * 20} cy={60 + Math.sin(r) * 20} r="7" />;
  });
  return (
    <svg viewBox="0 0 260 120" className={base} aria-hidden>
      <g className="text-amber" {...line}>
        <circle cx="80" cy="60" r="40" />
        <circle cx="80" cy="60" r="3" />
        {holes}
      </g>
      <g className="text-cream/35" {...line}>
        <path d="M112 84 C140 100 170 98 200 86 C218 79 232 82 246 92" />
        <path d="M118 96 C144 110 174 108 204 96 C220 90 232 92 244 100" />
        {[136, 156, 176, 196, 216].map((x) => (
          <path key={x} d={`M${x} ${x < 190 ? 94 : 90} v5`} />
        ))}
      </g>
    </svg>
  );
}

/** A retro TV showing static: no signal. */
export function StaticTvScene() {
  return (
    <svg viewBox="0 0 260 130" className={base} aria-hidden>
      <g className="text-cream/45" {...line}>
        <path d="M112 22 L130 38 L152 14" />
        <rect x="70" y="38" width="120" height="78" rx="14" />
        <path d="M92 116 L86 126 M168 116 L174 126" />
      </g>
      <rect x="84" y="50" width="76" height="54" rx="8" className="fill-cream/[0.04] text-amber/60" {...line} />
      <g className="text-cream/30" {...line} strokeWidth={1.2}>
        <path d="M90 60 h18 M114 60 h30 M92 68 h40 M138 68 h16 M90 76 h12 M108 76 h36 M96 84 h28 M130 84 h24 M90 92 h20 M116 92 h22" />
      </g>
      <g className="text-amber" {...line}>
        <circle cx="175" cy="62" r="4" />
        <circle cx="175" cy="78" r="4" />
      </g>
    </svg>
  );
}
