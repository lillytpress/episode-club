import type { AvatarId } from "@/lib/avatars";

/**
 * Original illustrated avatars: flat cinema props on a charcoal disc, cream outlines with projector-amber,
 * velvet-red and film-green accents. Drawn on a 48×48 grid and clipped round by the parent.
 * No gradients or ids, so any number can share a page.
 */

const CREAM = "#f3e9d6";
const AMBER = "#f2b544";
const AMBER_DEEP = "#c98a1e";
const RED = "#ec5a60";
const SEAT = "#a8222b";
const SEAT_DEEP = "#6e1218";
const REEL = "#8fae86";
const TEAL = "#6fb7c9";
const COAL = "#2b231e";
const INK = "#0d0b0a";

const o = { stroke: CREAM, strokeWidth: 1.6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

function starPoints(cx: number, cy: number, R: number, r: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 ? r : R;
    return `${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
}

const ART: Record<AvatarId, { glow: string; art: React.ReactNode }> = {
  popcorn: {
    glow: RED,
    art: (
      <>
        <circle cx="17.5" cy="21" r="3.4" fill={CREAM} />
        <circle cx="30.5" cy="21" r="3.4" fill={CREAM} />
        <circle cx="21.5" cy="17.5" r="3.8" fill={AMBER} />
        <circle cx="27" cy="17.8" r="3.6" fill={CREAM} />
        <circle cx="24" cy="13.8" r="3.3" fill={CREAM} />
        <path d="M14.5 22 H33.5 L30.8 38 H17.2 Z" fill={SEAT} {...o} />
        <path d="M19.6 22 H22.2 L22.5 38 H20.4 Z M25.8 22 H28.4 L27.6 38 H25.5 Z" fill={CREAM} />
      </>
    ),
  },
  "film-reel": {
    glow: AMBER,
    art: (
      <>
        <circle cx="24" cy="24" r="13" fill={AMBER} {...o} />
        <g fill={INK}>
          <circle cx="24" cy="17" r="3" />
          <circle cx="30.66" cy="21.84" r="3" />
          <circle cx="28.11" cy="29.66" r="3" />
          <circle cx="19.89" cy="29.66" r="3" />
          <circle cx="17.34" cy="21.84" r="3" />
        </g>
        <circle cx="24" cy="24" r="1.8" fill={INK} stroke={AMBER_DEEP} />
      </>
    ),
  },
  "retro-tv": {
    glow: REEL,
    art: (
      <>
        <path d="M21 17 L16 10 M27 17 L32 10" {...o} fill="none" />
        <circle cx="16" cy="10" r="1.5" fill={AMBER} />
        <circle cx="32" cy="10" r="1.5" fill={AMBER} />
        <path d="M15.5 36 L14.5 39.5 M32.5 36 L33.5 39.5" {...o} fill="none" />
        <rect x="10.5" y="17" width="27" height="19.5" rx="4" fill={COAL} {...o} />
        <rect x="13.5" y="20" width="16" height="13.5" rx="3" fill={REEL} opacity="0.85" />
        <path d="M15.5 23 Q18 21.6 21 22" stroke={CREAM} strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.8" />
        <circle cx="33.5" cy="23.5" r="1.5" fill={AMBER} />
        <circle cx="33.5" cy="28.5" r="1.5" fill={AMBER} />
      </>
    ),
  },
  clapper: {
    glow: CREAM,
    art: (
      <>
        <rect x="12" y="22" width="24" height="15" rx="1.5" fill={COAL} {...o} />
        <path d="M12.8 22.8 H35.2 V26 H12.8 Z" fill={CREAM} />
        <path d="M15 22.8 H18 L16 26 H13 Z M21 22.8 H24 L22 26 H19 Z M27 22.8 H30 L28 26 H25 Z M33 22.8 H35.2 V23.5 L33.6 26 H31 Z" fill={INK} />
        <g transform="rotate(-16 12 21)">
          <rect x="12" y="16.5" width="24" height="4.5" rx="1" fill={CREAM} {...o} />
          <path d="M15 16.5 H18 L16 21 H13 Z M21 16.5 H24 L22 21 H19 Z M27 16.5 H30 L28 21 H25 Z M33 16.5 H35.5 L34 21 H31 Z" fill={INK} />
        </g>
        <path d="M15.5 30 H26 M15.5 33.5 H22" stroke={CREAM} strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
        <circle cx="31.5" cy="31.5" r="2" fill={AMBER} />
      </>
    ),
  },
  ticket: {
    glow: AMBER,
    art: (
      <g transform="rotate(-14 24 24)">
        <path
          d="M10 17 H38 V21.5 A2.5 2.5 0 0 0 38 26.5 V31 H10 V26.5 A2.5 2.5 0 0 0 10 21.5 Z"
          fill={AMBER}
          stroke={AMBER_DEEP}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M31 18.5 V29.5" stroke={SEAT_DEEP} strokeWidth="1.2" strokeDasharray="1.6 1.6" />
        <polygon points={starPoints(21, 24, 4.6, 2)} fill={SEAT_DEEP} />
      </g>
    ),
  },
  "3d-glasses": {
    glow: TEAL,
    art: (
      <>
        <path d="M10.5 22 L7 18.5 M37.5 22 L41 18.5" {...o} fill="none" />
        <rect x="9.5" y="20" width="13" height="10" rx="2.8" fill={RED} opacity="0.9" {...o} />
        <rect x="25.5" y="20" width="13" height="10" rx="2.8" fill={TEAL} opacity="0.9" {...o} />
        <path d="M22.5 23.5 Q24 21.8 25.5 23.5" {...o} fill="none" />
        <path d="M12 23 L15 22.5" stroke={CREAM} strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
        <path d="M28 23 L31 22.5" stroke={CREAM} strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
      </>
    ),
  },
  "directors-chair": {
    glow: RED,
    art: (
      <>
        <path d="M15.5 29 L32.5 39 M32.5 29 L15.5 39" {...o} fill="none" />
        <path d="M15.5 12.5 V29 M32.5 12.5 V29" {...o} fill="none" />
        <rect x="14" y="14" width="20" height="7" rx="1" fill={SEAT} {...o} />
        <path d="M18 17.5 H30" stroke={CREAM} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        <path d="M11.5 24 H36.5" {...o} fill="none" />
        <rect x="14" y="26.5" width="20" height="3" rx="1" fill={SEAT} {...o} />
      </>
    ),
  },
  spotlight: {
    glow: AMBER,
    art: (
      <>
        <path d="M30.5 15 L46 4 L46 22 Z" fill={AMBER} opacity="0.3" />
        <path d="M22 30 L16.5 39.5 M22 30 L27.5 39.5 M22 30 V39.5" {...o} fill="none" />
        <g transform="rotate(-32 22 24)">
          <rect x="13" y="18" width="16" height="11" rx="2" fill={COAL} {...o} />
          <ellipse cx="29" cy="23.5" rx="2.4" ry="6.2" fill={AMBER} stroke={CREAM} strokeWidth="1.2" />
          <path d="M16.5 21 V26 M19.5 21 V26" stroke={CREAM} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
        </g>
      </>
    ),
  },
  remote: {
    glow: CREAM,
    art: (
      <g transform="rotate(18 24 24)">
        <rect x="18" y="9" width="12" height="30" rx="4" fill={COAL} {...o} />
        <circle cx="24" cy="14.5" r="2.1" fill={RED} />
        <g fill={CREAM}>
          <circle cx="21.5" cy="21" r="1.2" />
          <circle cx="26.5" cy="21" r="1.2" />
          <circle cx="21.5" cy="25" r="1.2" />
          <circle cx="26.5" cy="25" r="1.2" />
          <circle cx="21.5" cy="29" r="1.2" />
          <circle cx="26.5" cy="29" r="1.2" />
        </g>
        <rect x="21" y="32.5" width="6" height="2.5" rx="1.2" fill={AMBER} />
      </g>
    ),
  },
  vhs: {
    glow: SEAT,
    art: (
      <>
        <rect x="9" y="15" width="30" height="19" rx="2" fill={COAL} {...o} />
        <rect x="13" y="17.5" width="22" height="5" rx="1" fill={AMBER} />
        <path d="M15.5 20 H25" stroke={SEAT_DEEP} strokeWidth="1.2" strokeLinecap="round" />
        <rect x="15" y="25" width="18" height="6.5" rx="1.5" fill={INK} stroke={CREAM} strokeWidth="1" strokeOpacity="0.5" />
        <circle cx="19.5" cy="28.2" r="2" fill={CREAM} />
        <circle cx="28.5" cy="28.2" r="2" fill={CREAM} />
        <path d="M19.5 30.2 H28.5" stroke={CREAM} strokeWidth="0.8" opacity="0.6" />
      </>
    ),
  },
  projector: {
    glow: AMBER,
    art: (
      <>
        <path d="M36 27 L47 21 L47 39 L36 32.5 Z" fill={AMBER} opacity="0.3" />
        <path d="M15 35 L13 40 M29 35 L31 40" {...o} fill="none" />
        <circle cx="16" cy="17.5" r="5.5" fill={COAL} {...o} />
        <circle cx="27.5" cy="18.5" r="4.5" fill={COAL} {...o} />
        <circle cx="16" cy="17.5" r="1.3" fill={AMBER} />
        <circle cx="27.5" cy="18.5" r="1.1" fill={AMBER} />
        <rect x="10" y="24" width="23" height="11" rx="2" fill={COAL} {...o} />
        <rect x="33" y="26.5" width="3.5" height="6" rx="1" fill={AMBER} />
        <circle cx="15" cy="29.5" r="1.3" fill={RED} />
      </>
    ),
  },
  megaphone: {
    glow: AMBER,
    art: (
      <>
        <path d="M38 17.5 Q41 24 38 30.5 M41 14.5 Q45.5 24 41 33.5" stroke={AMBER} strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.8" />
        <path d="M19.5 28.5 L18 35" {...o} fill="none" />
        <path d="M14 20.5 L32 13 V35 L14 27.5 Z" fill={AMBER} stroke={AMBER_DEEP} strokeWidth="1.2" strokeLinejoin="round" />
        <ellipse cx="32" cy="24" rx="2.6" ry="11" fill={AMBER_DEEP} {...o} />
        <rect x="9.5" y="20.5" width="4.5" height="7" rx="1.2" fill={CREAM} />
        <path d="M18 21 L27 17.5" stroke={CREAM} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
      </>
    ),
  },
  "movie-camera": {
    glow: REEL,
    art: (
      <>
        <path d="M21 34 L16 41 M21 34 L26 41" {...o} fill="none" />
        <circle cx="16.5" cy="16" r="5" fill={COAL} {...o} />
        <circle cx="26.5" cy="16" r="5" fill={COAL} {...o} />
        <path d="M16.5 12 V20 M12.5 16 H20.5 M26.5 12 V20 M22.5 16 H30.5" stroke={CREAM} strokeWidth="1" opacity="0.55" />
        <rect x="11" y="22" width="20" height="12" rx="2" fill={COAL} {...o} />
        <path d="M31 25 L38 21 V35 L31 31 Z" fill={AMBER} stroke={CREAM} strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="16" cy="28" r="1.6" fill={REEL} />
      </>
    ),
  },
  soda: {
    glow: RED,
    art: (
      <>
        <path d="M26.5 16 L29.5 7.5 H33" stroke={AMBER} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M16 18.5 H32 L30 38 H18 Z" fill={SEAT} {...o} />
        <path d="M17.2 26 H30.8 L30.5 29.5 H17.6 Z" fill={CREAM} />
        <rect x="14.5" y="15.5" width="19" height="3.5" rx="1.6" fill={CREAM} />
      </>
    ),
  },
  masks: {
    glow: AMBER,
    art: (
      <>
        <g transform="translate(29.5 26) rotate(14)">
          <path d="M-8 -9 Q0 -12 8 -9 Q9 3 0 10 Q-9 3 -8 -9 Z" fill={CREAM} stroke={COAL} strokeWidth="1" />
          <path d="M-5 -3.5 Q-3 -5.5 -1.5 -3.5 M1.5 -3.5 Q3 -5.5 5 -3.5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <path d="M-3.5 5 Q0 2 3.5 5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </g>
        <g transform="translate(18.5 21.5) rotate(-14)">
          <path d="M-8 -9 Q0 -12 8 -9 Q9 3 0 10 Q-9 3 -8 -9 Z" fill={AMBER} stroke={COAL} strokeWidth="1" />
          <path d="M-5 -3 Q-3 -5 -1.5 -3 M1.5 -3 Q3 -5 5 -3" stroke={INK} strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <path d="M-4 2.5 Q0 7 4 2.5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </g>
      </>
    ),
  },
  couch: {
    glow: RED,
    art: (
      <>
        <path d="M12 33 V36.5 M36 33 V36.5" {...o} fill="none" />
        <rect x="13" y="16.5" width="22" height="11" rx="3" fill={SEAT_DEEP} {...o} />
        <rect x="10.5" y="25" width="27" height="8" rx="2" fill={SEAT} {...o} />
        <rect x="7.5" y="21.5" width="6" height="11.5" rx="2.5" fill={SEAT} {...o} />
        <rect x="34.5" y="21.5" width="6" height="11.5" rx="2.5" fill={SEAT} {...o} />
        <path d="M24 25.5 V32.5" stroke={CREAM} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
        <circle cx="30" cy="22" r="2.2" fill={AMBER} />
      </>
    ),
  },
  trophy: {
    glow: AMBER,
    art: (
      <>
        <path d="M17 15 H13.5 A3.5 3.5 0 0 0 17 22 M31 15 H34.5 A3.5 3.5 0 0 1 31 22" stroke={AMBER} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M16.5 12.5 H31.5 V19.5 A7.5 7.5 0 0 1 16.5 19.5 Z" fill={AMBER} stroke={AMBER_DEEP} strokeWidth="1.2" strokeLinejoin="round" />
        <rect x="22.4" y="26.5" width="3.2" height="5.5" fill={AMBER_DEEP} />
        <rect x="16.5" y="32" width="15" height="4.5" rx="1" fill={COAL} {...o} />
        <polygon points={starPoints(24, 19, 3.6, 1.6)} fill={CREAM} />
      </>
    ),
  },
  moon: {
    glow: CREAM,
    art: (
      <>
        <path d="M27.5 11 A13.5 13.5 0 1 0 37.5 32 A11 11 0 1 1 27.5 11 Z" fill={AMBER} stroke={AMBER_DEEP} strokeWidth="1" />
        <circle cx="21" cy="27" r="1.6" fill={AMBER_DEEP} opacity="0.6" />
        <circle cx="17" cy="20" r="1.1" fill={AMBER_DEEP} opacity="0.6" />
        <polygon points={starPoints(35, 15, 2.8, 1.1)} fill={CREAM} />
        <circle cx="38.5" cy="23" r="0.9" fill={CREAM} />
        <circle cx="31" cy="9.5" r="0.7" fill={CREAM} />
      </>
    ),
  },
  star: {
    glow: RED,
    art: (
      <>
        <rect x="10" y="10" width="28" height="28" rx="3" fill={COAL} stroke={CREAM} strokeWidth="1.2" strokeOpacity="0.45" />
        <polygon points={starPoints(24, 25, 11, 4.6)} fill={RED} stroke={AMBER} strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="24" cy="25.5" r="2.2" fill={AMBER} />
      </>
    ),
  },
  "film-strip": {
    glow: TEAL,
    art: (
      <g transform="rotate(-24 24 24)">
        <rect x="4" y="16.5" width="40" height="15" fill={COAL} {...o} />
        <g fill={CREAM}>
          {[7, 12, 17, 22, 27, 32, 37].map((x) => (
            <g key={x}>
              <rect x={x} y="17.8" width="2.2" height="1.6" rx="0.4" />
              <rect x={x} y="28.6" width="2.2" height="1.6" rx="0.4" />
            </g>
          ))}
        </g>
        <rect x="8" y="20.5" width="9" height="7" rx="0.8" fill={AMBER} />
        <rect x="19.5" y="20.5" width="9" height="7" rx="0.8" fill={TEAL} />
        <rect x="31" y="20.5" width="9" height="7" rx="0.8" fill={RED} />
      </g>
    ),
  },
};

export function AvatarArt({ id }: { id: AvatarId }) {
  const { glow, art } = ART[id];
  return (
    <svg viewBox="0 0 48 48" className="absolute inset-0 size-full" aria-hidden>
      <circle cx="24" cy="24" r="24" fill="#171311" />
      <circle cx="24" cy="24" r="17" fill={glow} opacity="0.12" />
      {art}
    </svg>
  );
}
