// Generates the app icon set and iPhone splash screens from one original SVG mark
// (a retro TV with a film reel on its screen, projector-amber on charcoal).
//
//   node scripts/generate-app-icons.mjs
//
// Needs Google Chrome installed (renders each asset headlessly). Writes:
//   src/app/icon.svg, src/app/favicon.ico, src/app/apple-icon.png,
//   public/icons/icon-{192,512}.png, public/icons/icon-maskable-512.png, public/splash/*.png

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ROOT = new URL("..", import.meta.url).pathname;

const INK = "#0d0b0a";
const AMBER = "#f2b544";

/** The mark, drawn on a 512 grid. `scale` shrinks it toward the center (for maskable icons). */
function mark({ scale = 1, background = true } = {}) {
  const reelHoles = [0, 72, 144, 216, 288]
    .map((deg) => {
      const r = ((deg - 90) * Math.PI) / 180;
      return `<circle cx="${(256 + Math.cos(r) * 33).toFixed(1)}" cy="${(286 + Math.sin(r) * 33).toFixed(1)}" r="12.5" fill="${AMBER}"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="room" cx="50%" cy="42%" r="72%">
      <stop offset="0" stop-color="#2b2119"/><stop offset="0.55" stop-color="#171311"/><stop offset="1" stop-color="${INK}"/>
    </radialGradient>
    <radialGradient id="screen" cx="50%" cy="45%" r="70%">
      <stop offset="0" stop-color="${AMBER}" stop-opacity="0.32"/><stop offset="1" stop-color="${AMBER}" stop-opacity="0.04"/>
    </radialGradient>
  </defs>
  ${background ? `<rect width="512" height="512" fill="url(#room)"/>` : ""}
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)" fill="none" stroke="${AMBER}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M200 118 L256 172 L316 100" stroke-width="15"/>
    <circle cx="316" cy="98" r="11" fill="${AMBER}" stroke="none"/>
    <rect x="108" y="172" width="296" height="232" rx="46" stroke-width="17" fill="#171311"/>
    <rect x="142" y="204" width="228" height="168" rx="30" stroke-width="7" fill="url(#screen)" stroke-opacity="0.55"/>
    <circle cx="256" cy="286" r="62" stroke-width="12"/>
    <circle cx="256" cy="286" r="9" fill="${AMBER}" stroke="none"/>
    ${reelHoles.replaceAll("<circle", '<circle stroke="none"')}
    <path d="M170 404 L156 432 M342 404 L356 432" stroke-width="15"/>
  </g>
</svg>`;
}

function render(html, width, height, out) {
  const dir = mkdtempSync(join(tmpdir(), "ec-icon-"));
  const file = join(dir, "page.html");
  writeFileSync(file, html);
  execFileSync(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    `--window-size=${width},${height}`,
    "--virtual-time-budget=5000",
    `--screenshot=${out}`,
    `file://${file}`,
  ], { stdio: "ignore" });
  rmSync(dir, { recursive: true, force: true });
}

const iconPage = (svg, size) =>
  `<!doctype html><html><body style="margin:0;background:${INK}"><div style="width:${size}px;height:${size}px">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</div></body></html>`;

const splashPage = (w, h) => {
  const markSize = Math.round(Math.min(w, h) * 0.34);
  return `<!doctype html><html><head>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&display=block" rel="stylesheet">
</head><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${INK};
  background-image:radial-gradient(90% 55% at 50% 0%, rgba(242,181,68,0.13), transparent 62%);
  display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Bebas Neue',Impact,sans-serif">
  <div style="width:${markSize}px;height:${markSize}px;filter:drop-shadow(0 0 ${Math.round(markSize / 10)}px rgba(242,181,68,0.35))">
    ${mark({ background: false }).replace("<svg ", `<svg width="${markSize}" height="${markSize}" `)}
  </div>
  <div style="margin-top:${Math.round(markSize * 0.16)}px;font-size:${Math.round(markSize * 0.3)}px;letter-spacing:0.06em;color:#f3e9d6;line-height:1">
    EPISODE <span style="color:${AMBER}">CLUB</span>
  </div>
</body></html>`;
};

/** Wraps PNGs into a .ico (the format allows embedded PNG images). */
function pngsToIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const entries = pngs.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4); // color planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

// iPhone portrait splash screens: [pixel width, pixel height, CSS width, CSS height, pixel ratio]
export const SPLASHES = [
  [1320, 2868, 440, 956, 3], // 16 Pro Max
  [1206, 2622, 402, 874, 3], // 16 Pro
  [1290, 2796, 430, 932, 3], // 14 Pro Max, 15 Plus / Pro Max, 16 Plus
  [1179, 2556, 393, 852, 3], // 14 Pro, 15, 15 Pro, 16
  [1284, 2778, 428, 926, 3], // 12/13 Pro Max, 14 Plus
  [1170, 2532, 390, 844, 3], // 12, 13, 14, 12/13 Pro
  [1125, 2436, 375, 812, 3], // X, XS, 11 Pro, 12/13 mini
  [828, 1792, 414, 896, 2], // XR, 11
  [750, 1334, 375, 667, 2], // SE (2nd/3rd gen), 8
];

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(join(ROOT, "public/icons"), { recursive: true });
  mkdirSync(join(ROOT, "public/splash"), { recursive: true });

  writeFileSync(join(ROOT, "src/app/icon.svg"), mark());
  render(iconPage(mark(), 180), 180, 180, join(ROOT, "src/app/apple-icon.png"));
  render(iconPage(mark(), 192), 192, 192, join(ROOT, "public/icons/icon-192.png"));
  render(iconPage(mark(), 512), 512, 512, join(ROOT, "public/icons/icon-512.png"));
  render(iconPage(mark({ scale: 0.74 }), 512), 512, 512, join(ROOT, "public/icons/icon-maskable-512.png"));

  const tmp = mkdtempSync(join(tmpdir(), "ec-ico-"));
  const icoParts = [16, 32, 48].map((size) => {
    const out = join(tmp, `${size}.png`);
    render(iconPage(mark(), size), size, size, out);
    return { size, data: readFileSync(out) };
  });
  // favicon.ico disabled: Next rejects .ico files holding non-RGBA PNGs; icon.svg is the favicon.
  void pngsToIco(icoParts);
  rmSync(tmp, { recursive: true, force: true });

  for (const [w, h] of SPLASHES) render(splashPage(w, h), w, h, join(ROOT, `public/splash/splash-${w}x${h}.png`));
  console.log("Icons and splash screens written.");
}
