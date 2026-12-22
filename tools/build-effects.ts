/** Turns generated relics, shots and blasts into game images. Usage: pnpm effects:build */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { ART_DETAIL } from "../src/core/art.ts";
import { buildSheet, crop, removeKey, type Bitmap } from "./sheet.ts";

const SOURCE = "assets-src/effects";
const OUTPUT = "public/effects";

/** File, its number of cells, and the name and height in game pixels of each cell used. */
const OBJECTS: { file: string; cells: number; items: Record<number, [name: string, height: number]> }[] = [
  {
    file: "relics", cells: 7,
    items: {
      0: ["relic-spread", 28], 1: ["relic-laser", 30], 2: ["relic-flame", 32], 3: ["relic-rocket", 28],
      4: ["relic-speed", 28], 5: ["relic-shield", 28], 6: ["relic-life", 28],
    },
  },
  {
    file: "shots", cells: 8,
    items: {
      0: ["shot-normal", 8], 1: ["shot-spread", 9], 2: ["shot-laser", 8], 3: ["shot-flame", 22],
      4: ["shot-rocket", 13], 5: ["shot-slash", 44], 6: ["attack-bolt", 7], 7: ["attack-feather", 9],
    },
  },
  { file: "card", cells: 1, items: { 0: ["relic-card", 30] } },
  { file: "nemesis", cells: 3, items: { 0: ["attack-ray", 11], 1: ["attack-flask", 20], 2: ["attack-arrow", 9] } },
  { file: "blasts", cells: 8, items: { 5: ["attack-bomb", 20], 6: ["attack-rock", 28], 7: ["attack-wave", 26] } },
];
const BLAST_FRAME = 96 * ART_DETAIL;

async function load(file: string): Promise<Bitmap> {
  const { data, info } = await sharp(`${SOURCE}/${file}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
}

function image({ data, width, height }: Bitmap) {
  return sharp(Buffer.from(data), { raw: { width, height, channels: 4 } });
}

await mkdir(OUTPUT, { recursive: true });
for (const { file, cells, items } of OBJECTS) {
  const art = await load(file);
  const cell = Math.floor(art.width / cells);
  for (const [index, [name, height]] of Object.entries(items)) {
    const { sheet } = buildSheet(crop(art, Number(index) * cell, cell), 1, height * ART_DETAIL);
    await image(sheet).png().toFile(`${OUTPUT}/${name}.png`);
  }
}

// The explosion keeps its own growth, so its five cells share one scale and centre.
const blasts = removeKey(await load("blasts"));
const cell = Math.floor(blasts.width / 8);
await image(blasts)
  .extract({ left: 0, top: Math.round((blasts.height - cell) / 2), width: cell * 5, height: cell })
  .resize(BLAST_FRAME * 5, BLAST_FRAME)
  .png()
  .toFile(`${OUTPUT}/blast.png`);
// One note of a sound ring: an arc that opens to the right, bright inside a dark edge.
const arc = (colour: string, width: number) =>
  `<path d="M4 3 Q13 12 4 21" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;
const note = `<svg width="${14 * ART_DETAIL}" height="${24 * ART_DETAIL}" viewBox="0 0 14 24">${arc("#2a1420", 6)}${arc("#ffb03c", 4)}${arc("#fff3c4", 1.8)}</svg>`;
await sharp(Buffer.from(note)).png().toFile(`${OUTPUT}/attack-sound.png`);
console.log("Effects built");
