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
await sharp({ create: { width: block * 5, height: block, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(strip)
  .png()
  .toFile(`${OUTPUT}/tiles.png`);
await image(scaled(5, 48 * ART_DETAIL)).png().toFile(`${OUTPUT}/brazier.png`);
console.log("Level art built");
