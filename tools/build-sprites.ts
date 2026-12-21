/** Turns every generated sheet into game sprites. Usage: pnpm sprites:build */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { SHEETS } from "../src/core/poses.ts";
import { buildSheet } from "./sheet.ts";

/** Standing height in the game, a little over the 56 px body. */
const HERO_HEIGHT = 64;
const DRONE_HEIGHT = 18;

const sheets = [
  ...Object.entries(SHEETS).flatMap(([hero, list]) =>
    Object.entries(list).map(([sheet, frames]) => ({ hero, sheet, frames, height: HERO_HEIGHT })),
  ),
  { hero: "sibila", sheet: "drone", frames: 4, height: DRONE_HEIGHT },
];

await mkdir("public/sprites", { recursive: true });
await mkdir("src/generated", { recursive: true });
const manifest: Record<string, { frameWidth: number; frameHeight: number; anchorX: number }> = {};
for (const { hero, sheet: name, frames, height } of sheets) {
  const source = `assets-src/${hero}/${name}.png`;
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const bitmap = { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
  const { sheet, frameWidth, frameHeight, anchorX } = buildSheet(bitmap, frames, height);
  const id = `${hero}-${name}`;
  await sharp(Buffer.from(sheet.data), { raw: { width: sheet.width, height: sheet.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(`public/sprites/${id}.png`);
  manifest[id] = { frameWidth, frameHeight, anchorX };
}
await writeFile("src/generated/sprites.json", `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${sheets.length} sheets built`);
