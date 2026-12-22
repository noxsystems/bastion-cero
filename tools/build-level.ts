/** Turns the generated level art into game images. Usage: pnpm level:build */
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import sharp, { type Sharp } from "sharp";
import { ART_DETAIL } from "../src/core/art.ts";
import { BACKDROPS } from "../src/core/stages.ts";
import { buildSheet, crop, removeKey, type Bitmap } from "./sheet.ts";

const SOURCE = "assets-src/level";
const BACKGROUNDS = "assets-src/backgrounds";
const OUTPUT = "public/level";
const VIEW_HEIGHT = 360 * ART_DETAIL;
const TILE = 32 * ART_DETAIL;

async function load(path: string): Promise<Bitmap> {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
}

function image({ data, width, height }: Bitmap): Sharp {
  return sharp(Buffer.from(data), { raw: { width, height, channels: 4 } });
}

/** Mixes the art with the colour of the dusk haze, so heroes stand out in front. */
function fade(bitmap: Bitmap, amount: number): Bitmap {
  const haze = [150, 132, 158];
  const data = bitmap.data.map((value, i) => (i % 4 === 3 ? value : value + (haze[i % 4]! - value) * amount));
  return { ...bitmap, data };
}

await mkdir(OUTPUT, { recursive: true });
await sharp(`${SOURCE}/sky.png`).resize({ height: VIEW_HEIGHT }).webp({ quality: 90 }).toFile(`${OUTPUT}/sky.webp`);
for (const [name, haze] of [["castle", 0], ["ruins", 0.5]] as const) {
  const layer = image(fade(removeKey(await load(`${SOURCE}/${name}.png`)), haze));
  await layer.resize({ height: VIEW_HEIGHT }).webp({ quality: 90 }).toFile(`${OUTPUT}/${name}.webp`);
}

for (const name of BACKDROPS) {
  const source = `${BACKGROUNDS}/${name}.png`;
  if (existsSync(source)) await sharp(source).resize({ height: VIEW_HEIGHT }).webp({ quality: 85 }).toFile(`${OUTPUT}/${name}.webp`);
  else console.warn(`Missing background: ${name}`);
}

// The gear sun is cut from the approved scene, with a soft edge that melts into the sky.
const sun = { x: 540, y: 108, radius: 80 };
const size = sun.radius * 2;
const mask = Buffer.from(
  `<svg width="${size}" height="${size}"><radialGradient id="g"><stop offset="0.88" stop-color="#fff"/>` +
    `<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<circle cx="${sun.radius}" cy="${sun.radius}" r="${sun.radius}" fill="url(#g)"/></svg>`,
);
const disc = await sharp("assets-src/concepts/scene-v2.png")
  .extract({ left: sun.x - sun.radius, top: sun.y - sun.radius, width: size, height: size })
  .ensureAlpha()
  .composite([{ input: mask, blend: "dest-in" }])
  .png()
  .toBuffer();
await sharp(disc).resize(72 * ART_DETAIL, 72 * ART_DETAIL).webp({ quality: 95 }).toFile(`${OUTPUT}/sun.webp`);

// Each drawn block covers two tiles, so the stones keep their detail.
const art = await load(`${SOURCE}/tiles.png`);
const cell = Math.floor(art.width / 6);
const scaled = (index: number, height: number) => buildSheet(crop(art, index * cell, cell), 1, height).sheet;
const block = TILE * 2;
const strip = await Promise.all(
  [
    { index: 0, height: block, top: 0 },
    { index: 1, height: block, top: 0 },
    { index: 2, height: block, top: 0 },
    { index: 3, height: 24 * ART_DETAIL, top: 0 },
    { index: 4, height: 30 * ART_DETAIL, top: TILE - 30 * ART_DETAIL },
  ].map(async ({ index, height, top }, column) => ({
    input: await image(scaled(index, height)).resize(block, height, { fit: "fill", kernel: "nearest" }).png().toBuffer(),
    left: column * block,
    top,
  })),
);
// Ice is the stone of the floor, frozen: only its light is kept, under a bright, smooth edge.
function freeze(bitmap: Bitmap): Bitmap {
  const [deep, bright] = [[38, 84, 128], [226, 248, 255]];
  const data = bitmap.data.map((_, i, all) => {
    // The art fades at the sides, and ice would show a seam there.
    if (i % 4 === 3) return 255;
    const pixel = i - (i % 4);
    const row = Math.floor(pixel / 4 / bitmap.width);
    if (row < 5 * ART_DETAIL) return [240, 253, 255][i % 4]! - row * 4;
    const light = Math.min(1, ((all[pixel]! + all[pixel + 1]! + all[pixel + 2]!) / 3 / 255) * 1.7);
    return deep[i % 4]! + (bright[i % 4]! - deep[i % 4]!) * light;
  });
  return { ...bitmap, data };
}
const svg = (width: number, height: number, shapes: string) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" shape-rendering="crispEdges">${shapes}</svg>`);
const floorArt = await image(scaled(0, block)).resize(block, block, { fit: "fill", kernel: "nearest" }).raw().toBuffer();
const frozen = freeze({ data: new Uint8ClampedArray(floorArt), width: block, height: block });
const shine = svg(block, TILE, [[10, 26], [16, 32], [74, 40], [104, 22]]
  .map(([x, y]) => `<path d="M${x} ${y! + 14}l12 -14h4l-12 14z" fill="#fff" opacity="0.75"/>`).join(""));
const ice = await sharp(await image(frozen).extract({ left: 0, top: 0, width: block, height: TILE }).png().toBuffer())
  .composite([{ input: shine }]).png().toBuffer();
/** The housing of a belt, with a roller in each half tile. The band is drawn over it, moving. */
const rollers = Array.from({ length: 4 }, (_, i) => i * 32 + 16)
  .map((x) => `<circle cx="${x}" cy="40" r="11" fill="#6d6470"/><circle cx="${x}" cy="40" r="7" fill="#3a333f"/><circle cx="${x}" cy="40" r="3" fill="#a89a94"/>`);
const belt = svg(block, TILE, `<path d="M0 0h${block}v${TILE}h-${block}z" fill="#29232d"/>${rollers.join("")}` +
  `<path d="M0 56h${block}v8h-${block}z" fill="#574c55"/>`);
await sharp({ create: { width: block * 5, height: block + TILE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([...strip, { input: ice, left: 0, top: block }, { input: belt, left: block, top: block }])
  .png()
  .toFile(`${OUTPUT}/tiles.png`);

const band = sharp(svg(TILE, 24, `<path d="M0 0h${TILE}v24h-${TILE}z" fill="#4a4048"/><path d="M0 0h${TILE}v3h-${TILE}z" fill="#8d7f80"/>` +
  `<path d="M14 5h12l12 8l-12 8h-12l12 -8z" fill="#ffb347"/>`));
await band.clone().png().toFile(`${OUTPUT}/belt-right.png`);
await band.clone().flop().png().toFile(`${OUTPUT}/belt-left.png`);

/** Three tall steel blades, one tile wide. */
const blade = (x: number) => `<path d="M${x} 0l9 18v42h-18v-42z" fill="#8fa0ad"/><path d="M${x} 0v60h-9v-42z" fill="#e9f3f8"/><path d="M${x - 1} 14h2v46h-2z" fill="#5a6873"/>`;
await sharp(svg(TILE, 60, [11, 32, 53].map(blade).join(""))).png().toFile(`${OUTPUT}/blade.png`);

// A platform is a ledge in an iron frame, so nobody takes it for one that stays still.
const width = TILE * 3;
const stone = strip[3]!.input;
const frame = [8, width / 2, width - 8].map((x) => `<circle cx="${x}" cy="15" r="4" fill="#ffb347"/>`).join("");
await sharp({ create: { width: width + TILE, height: 48, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([
    { input: stone, left: 0, top: 0 },
    { input: stone, left: block, top: 0 },
    { input: svg(width, 48, `<path d="M0 8h${width}v14h-${width}z" fill="#3b3540"/><path d="M0 8h${width}v2h-${width}z" fill="#8b8794"/>${frame}`), left: 0, top: 0 },
  ])
  .png()
  .toBuffer()
  .then((wide) => sharp(wide).extract({ left: 0, top: 0, width, height: 48 }).png().toFile(`${OUTPUT}/platform.png`));
await image(scaled(5, 48 * ART_DETAIL)).png().toFile(`${OUTPUT}/brazier.png`);
console.log("Level art built");
