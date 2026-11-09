/**
 * Illustrated avatars: 20 original SVG icons in the midnight-screening style (drawn in components/AvatarArt.tsx).
 * The chosen id is stored in profiles.avatar_emoji (ids stay within its 16-character limit).
 */
export const AVATARS = [
  { id: "popcorn", label: "Popcorn" },
  { id: "film-reel", label: "Film reel" },
  { id: "retro-tv", label: "Retro TV" },
  { id: "clapper", label: "Clapperboard" },
  { id: "ticket", label: "Ticket stub" },
  { id: "3d-glasses", label: "3D glasses" },
  { id: "directors-chair", label: "Director's chair" },
  { id: "spotlight", label: "Spotlight" },
  { id: "remote", label: "Remote" },
  { id: "vhs", label: "VHS tape" },
  { id: "projector", label: "Projector" },
  { id: "megaphone", label: "Megaphone" },
  { id: "movie-camera", label: "Movie camera" },
  { id: "soda", label: "Fountain soda" },
  { id: "masks", label: "Comedy & tragedy" },
  { id: "couch", label: "Binge couch" },
  { id: "trophy", label: "Trophy" },
  { id: "moon", label: "Midnight moon" },
  { id: "star", label: "Walk of fame" },
  { id: "film-strip", label: "Film strip" },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];
export type Avatar = (typeof AVATARS)[number];

export const DEFAULT_AVATAR: AvatarId = "retro-tv";

const BY_ID = new Map<string, Avatar>(AVATARS.map((a) => [a.id, a]));

/**
 * The old TV-character photo avatars, each mapped to an illustrated one so a club's members don't all
 * collapse onto the same default. Mirrors migration 0010; kept so the UI is right before (and after) it runs.
 */
const LEGACY: Record<string, AvatarId> = {
  "sop-tony": "directors-chair",
  "st-eleven": "retro-tv",
  "succ-kendall": "trophy",
  "hacks-deborah": "spotlight",
  "got-dany": "moon",
  "bear-carmy": "soda",
  probst: "megaphone",
  "wed-wednesday": "masks",
  "sham-fiona": "couch",
  "got-tyrion": "film-reel",
  "euph-rue": "3d-glasses",
  "chern-legasov": "projector",
  "succ-shiv": "star",
  "hand-june": "film-strip",
  keoghan: "movie-camera",
  "girls-hannah": "popcorn",
  "andor-cassian": "remote",
  "wl-tanya": "ticket",
  "adults-samir": "vhs",
  "dwts-carrieann": "clapper",
};

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === "string" && BY_ID.has(value);
}

/** Any stored value (new id, old character id, old emoji, nothing) → an illustrated avatar. */
export function resolveAvatar(value: string | null | undefined): Avatar {
  if (value && BY_ID.has(value)) return BY_ID.get(value)!;
  return BY_ID.get((value && LEGACY[value]) || DEFAULT_AVATAR)!;
}
