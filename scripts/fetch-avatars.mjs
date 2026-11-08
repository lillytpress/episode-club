// Builds src/lib/avatars.json: TV-character avatars with in-character photos from TVmaze.
// Run: node scripts/fetch-avatars.mjs   (no API key needed)
//
// TVmaze's API is CC BY-SA and allows hotlinking its image CDN, with credit (see /about).
// Each roster entry: [id (≤16 chars, stored in profiles.avatar_emoji), show, character-name fragment or {actor}, face].
// face = [centerX, centerY, width] of the face in the photo, normalized 0–1. Measured with Apple Vision face
// detection on TVmaze's "medium" image; the app uses it to center and zoom the face inside the circle.
// If TVmaze swaps a character's photo, re-measure that face or the crop may drift.
// Order is the order shown in the picker (a 5×4 grid): shows are mixed, at most two characters per show.
import { writeFileSync } from "node:fs";

const ROSTER = [
  ["sop-tony", "The Sopranos", "Tony", [0.64, 0.41, 0.66]],
  ["st-eleven", "Stranger Things", "Eleven", [0.51, 0.54, 0.59]],
  ["succ-kendall", "Succession", "Kendall", [0.39, 0.5, 0.74]],
  ["hacks-deborah", "Hacks", "Deborah", [0.64, 0.4, 0.46]],
  ["got-dany", "Game of Thrones", "Daenerys", [0.6, 0.38, 0.55]],
  ["bear-carmy", "The Bear", "Carmen", [0.55, 0.5, 0.51]],
  ["probst", "Survivor", { actor: "Jeff Probst" }, [0.44, 0.22, 0.2]],
  ["wed-wednesday", "Wednesday", "Wednesday", [0.51, 0.25, 0.29]],
  ["sham-fiona", "Shameless", "Fiona", [0.51, 0.28, 0.33]],
  ["got-tyrion", "Game of Thrones", "Tyrion", [0.5, 0.25, 0.33]],
  ["euph-rue", "Euphoria", "Rue", [0.61, 0.37, 0.38]],
  ["chern-legasov", "Chernobyl", "Legasov", [0.47, 0.43, 0.51]],
  ["succ-shiv", "Succession", "Shiv", [0.48, 0.52, 0.56]],
  ["hand-june", "The Handmaid's Tale", "June", [0.5, 0.32, 0.47]],
  ["keoghan", "The Amazing Race", { actor: "Phil Keoghan" }, [0.49, 0.23, 0.26]],
  ["girls-hannah", "Girls", "Hannah", [0.51, 0.49, 0.44]],
  ["andor-cassian", "Andor", "Cassian", [0.3, 0.45, 0.52]],
  ["wl-tanya", "The White Lotus", "Tanya", [0.59, 0.41, 0.54]],
  ["adults-samir", "Adults", "Samir", [0.33, 0.51, 0.78]],
  ["dwts-carrieann", "Dancing with the Stars", { actor: "Carrie Ann Inaba" }, [0.5, 0.5, 0.71]],
];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (;;) {
    const res = await fetch(url);
    if (res.status === 429) { await wait(3000); continue; } // TVmaze rate limit: back off and retry
    if (!res.ok) throw new Error(`TVmaze ${res.status} ${url}`);
    return res.json();
  }
}

const shows = new Map();
const avatars = [];
for (const [id, showName, match, face] of ROSTER) {
  if (id.length > 16) throw new Error(`id too long: ${id}`);
  if (!shows.has(showName)) {
    shows.set(showName, await get(`https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(showName)}&embed=cast`));
    await wait(400);
  }
  const show = shows.get(showName);
  const cast = show._embedded?.cast ?? [];
  const member = typeof match === "string"
    ? cast.find((m) => m.character.name.toLowerCase().includes(match.toLowerCase()))
    : cast.find((m) => m.person.name === match.actor);
  const image = member?.character.image;
  if (!image?.medium) throw new Error(`${id}: no character photo on TVmaze (${show.name})`);
  avatars.push({
    id,
    character: member.character.name,
    show: show.name,
    actor: member.person.name,
    image: image.medium,
    face,
  });
}

writeFileSync(new URL("../src/lib/avatars.json", import.meta.url), JSON.stringify(avatars, null, 2) + "\n");
console.log(`Wrote ${avatars.length} avatars.`);
