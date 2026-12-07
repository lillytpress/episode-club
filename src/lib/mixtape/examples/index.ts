// Style examples for the mixtape prompt. Every playlist listed here goes into the Haiku system
// prompt on every request.
//
// To add one: create a new file in this folder that exports an ExamplePlaylist (copy
// paris-texas.ts), then import it and add it to EXAMPLES below. Order here is order in the prompt.
// Keep the total reasonable: each 50-song playlist adds roughly 1k tokens to every request.

import type { ExamplePlaylist } from "./types.ts";
import { parisTexas } from "./paris-texas.ts";

export type { ExamplePlaylist } from "./types.ts";

export const EXAMPLES: readonly ExamplePlaylist[] = [parisTexas];

/** One example as prompt text, framed the way the app's creator asked. */
export function formatExample(ex: ExamplePlaylist): string {
  const songs = ex.songs.map((s, i) => `${i + 1}. ${s.artist} - ${s.title}`).join("\n");
  return `<example_playlist source="${ex.source}">
This is a playlist the app's creator made after watching the ${ex.kind} ${ex.source}. Study how she builds a vibe playlist, then make one for the show in the same way. Do not reuse these songs unless they truly fit the new show.

Her description of the playlist: "${ex.description}"

The pattern:
${ex.pattern.map((p) => `- ${p}`).join("\n")}

${ex.source}, ${ex.songs.length} songs:
${songs}
</example_playlist>`;
}

/** Every example, ready to drop into the system prompt. */
export function examplesForPrompt(examples: readonly ExamplePlaylist[] = EXAMPLES): string {
  return examples.map(formatExample).join("\n\n");
}
