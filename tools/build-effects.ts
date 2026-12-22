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

const drawn = async (name: string, width: number, height: number, shapes: string) => {
  const svg = `<svg width="${width * ART_DETAIL}" height="${height * ART_DETAIL}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${shapes}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(`${OUTPUT}/${name}.png`);
};
const rect = (x: number, y: number, width: number, height: number, colour: string) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${colour}"/>`;

// The axe of the lookout: a crescent blade on a wooden handle, turning around its middle.
await drawn("attack-axe", 24, 24, [
  `<path d="M4 22 L15 7" stroke="#24141c" stroke-width="5" stroke-linecap="round"/>`,
  `<path d="M4 22 L15 7" stroke="#a8683c" stroke-width="2.5" stroke-linecap="round"/>`,
  `<path d="M8 2 Q21 1 22 16 Q17 12 14 11 Q10 8 8 2 Z" fill="#c9ccd8" stroke="#24141c" stroke-width="1.5"/>`,
  `<path d="M10 3 Q19 4 21 13" fill="none" stroke="#ffffff" stroke-width="1.5"/>`,
].join(""));

// The energy of the gargoyle, flying to the right with a short tail.
await drawn("attack-orb", 26, 14, [
  `<path d="M1 7 L15 1 L15 13 Z" fill="#1d6f9c"/>`, `<path d="M6 7 L16 3 L16 11 Z" fill="#4fd8ff"/>`,
  `<circle cx="18" cy="7" r="6.5" fill="#123047"/>`, `<circle cx="18" cy="7" r="5.5" fill="#4fd8ff"/>`, `<circle cx="19" cy="6" r="3" fill="#f2ffff"/>`,
].join(""));

// The sweep of the big arm of the spawn: a crescent that opens to the right.
await drawn("attack-swipe", 22, 40, [
  `<path d="M3 1 Q30 20 3 39 Q14 20 3 1 Z" fill="#c8e86a" stroke="#2c3a18" stroke-width="1.5"/>`,
  `<path d="M8 6 Q24 20 8 34 Q18 20 8 6 Z" fill="#f8ffd8"/>`,
].join(""));

// What is left of a house wall around a window. The sill is 24 px above the ground, as in Enemy.ts.
const HOUSE = { width: 84, height: 88 };
const COURSE = 8;
const stones = Array.from({ length: HOUSE.height / COURSE }, (_, row) => {
  // The top courses are broken, each one shorter than the one below.
  const missing = [26, 14, 5][row] ?? 0;
  const left = row === 1 ? 6 : missing;
  const right = HOUSE.width - missing;
  const y = row * COURSE;
  const joints = Array.from({ length: 7 }, (_, i) => i * 14 + (row % 2) * 7).filter((x) => x > left + 3 && x < right - 3);
  const lights = [left, ...joints].map((x, i) => rect(x + 1, y + 1, 9, 1, (row + i) % 3 === 0 ? "#8a6f7c" : "#715a69"));
  return rect(left, y, right - left, COURSE, "#574455") + rect(left, y + COURSE - 1, right - left, 1, "#33263a") +
    joints.map((x) => rect(x, y, 1, COURSE, "#33263a")).join("") + lights.join("") +
    rect(left, y, 1, COURSE, "#241a2a") + rect(right - 1, y, 1, COURSE, "#241a2a");
}).join("");
const sill = HOUSE.height - 24;
await drawn("window", HOUSE.width, HOUSE.height, [
  stones,
  rect(12, 13, 60, sill - 13, "#24141c"),
  rect(13, 14, 58, sill - 14, "#8f5a36"), rect(13, 14, 58, 1, "#d09458"), rect(13, 14, 1, sill - 14, "#d09458"),
  rect(17, 18, 50, sill - 18, "#24141c"), rect(18, 19, 48, sill - 19, "#120c18"),
  rect(8, sill - 1, 68, 8, "#24141c"), rect(9, sill, 66, 6, "#a8683c"), rect(9, sill, 66, 2, "#e0a868"),
  rect(14, sill + 7, 4, 5, "#5c3826"), rect(66, sill + 7, 4, 5, "#5c3826"),
].join(""));
console.log("Effects built");
