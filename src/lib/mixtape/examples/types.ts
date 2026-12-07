/** A real playlist used as a style example in the mixtape prompt. One per file in this folder. */
export type ExamplePlaylist = {
  /** The film or show the playlist was made for. */
  source: string;
  /** "film" or "show": used in the prompt's framing ("after watching the film …"). */
  kind: "film" | "show";
  /** How the creator describes the playlist, in her own words. */
  description: string;
  /** What to learn from it: the moves the playlist makes. Each becomes one bullet in the prompt. */
  pattern: string[];
  songs: { title: string; artist: string }[];
};
