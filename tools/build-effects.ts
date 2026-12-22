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
/** Simple shapes, drawn here. Each one: its size in game pixels and its content. */
const OUTLINE = "#2a1420";
const line = (d: string, colour: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d: string, colour: string, outline = 0) =>
  `<path d="${d}" fill="${colour}" stroke="${OUTLINE}" stroke-width="${outline}" stroke-linejoin="round"/>`;
const arc = "M4 3 Q13 12 4 21";
/** Bones of an open hand that falls palm down: wrist, back and fingers. */
const bones = ["M20 3 V13", "M9 17 L4 26 L6 35", "M15 18 L13 28 L14 37", "M21 18 L22 29 L21 38", "M27 17 L31 27 L29 36", "M30 14 L37 20 L37 28"];
const palm = "M12 11 Q20 7 29 11 L31 18 Q20 23 9 19 Z";
const flames = "M2 13 Q4 6 8 10 Q10 1 15 9 Q19 3 23 9 Q27 0 31 8 Q36 3 38 10 Q42 6 44 13 Z";
const SHAPES: Record<string, { width: number; height: number; content: string }> = {
  // One note of a sound ring: an arc that opens to the right, bright inside a dark edge.
  sound: { width: 14, height: 24, content: line(arc, "#2a1420", 6) + line(arc, "#ffb03c", 4) + line(arc, "#fff3c4", 1.8) },
  hand: {
    width: 42, height: 42,
    content: bones.map((d) => line(d, OUTLINE, 7)).join("") + shape(palm, "#d8c08c", 2)
      + bones.map((d) => line(d, "#d8c08c", 4) + line(d, "#fff0c8", 1.4)).join("") + line("M14 14 H27", "#b8863c", 3),
  },
  icicle: {
    width: 18, height: 40,
    content: shape("M2 2 H16 L13 17 L9 38 L5 16 Z", "#8fd4f4", 2) + shape("M5 4 H9 L9 30 L7 15 Z", "#effcff"),
  },
  // Flies to the right, with its tail behind.
  ember: {
    width: 24, height: 16,
    content: shape("M1 8 Q9 1 16 2 A6 6 0 0 1 16 14 Q9 15 1 8 Z", "#e8481c", 1.6) + shape("M7 8 Q12 4 16 4.5 A3.5 3.5 0 0 1 16 11.5 Q12 12 7 8 Z", "#ffb03c")
      + `<circle cx="17" cy="8" r="2.2" fill="#fff3c4"/>`,
  },
  puddle: {
    width: 46, height: 18,
    content: shape(flames, "#e8481c", 1.4) + shape("M8 13 Q11 7 15 12 Q19 7 23 12 Q27 5 31 11 Q35 8 38 13 Z", "#ffb03c")
      + `<ellipse cx="23" cy="14" rx="22" ry="3.4" fill="#ffb03c" stroke="${OUTLINE}" stroke-width="1"/><ellipse cx="23" cy="13.6" rx="15" ry="1.6" fill="#fff3c4"/>`,
  },
  sphere: {
    width: 20, height: 20,
    content: `<circle cx="10" cy="10" r="8.6" fill="#b8782c" stroke="${OUTLINE}" stroke-width="2"/><circle cx="8.6" cy="8.4" r="5.4" fill="#f0b850"/>
      <circle cx="7" cy="6.8" r="2.2" fill="#fff3c4"/>${line("M2.5 12 Q10 17 17.5 12", "#6a3c1c", 1.4)}`,
  },
};
for (const [name, { width, height, content }] of Object.entries(SHAPES)) {
  const drawing = `<svg width="${width * ART_DETAIL}" height="${height * ART_DETAIL}" viewBox="0 0 ${width} ${height}">${content}</svg>`;
  await sharp(Buffer.from(drawing)).png().toFile(`${OUTPUT}/attack-${name}.png`);
}
console.log("Effects built");
