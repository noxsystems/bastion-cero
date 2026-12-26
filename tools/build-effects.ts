/** Turns generated relics, shots and blasts into game images. Usage: pnpm effects:build */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { ART_DETAIL } from "../src/core/art.ts";
import { buildSheet, figuresOf, removeKey, type Bitmap } from "./sheet.ts";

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
  {
    file: "boss-thrown", cells: 5,
    items: { 0: ["attack-skull", 24], 1: ["attack-snowball", 34], 2: ["attack-gear", 28], 3: ["attack-bell", 28], 4: ["attack-venom", 20] },
  },
  {
    file: "boss-risen", cells: 5,
    items: { 0: ["attack-spear", 9], 1: ["attack-comet", 20], 2: ["attack-spine", 52], 3: ["attack-frostspike", 52], 4: ["attack-pillar", 84] },
  },
];
const BLAST_FRAME = 96 * ART_DETAIL;
const FAINT = 64;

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
  const figures = figuresOf(art, cells);
  for (const [index, [name, height]] of Object.entries(items)) {
    const { sheet } = buildSheet(figures[Number(index)]!, 1, height * ART_DETAIL);
    await image(sheet).png().toFile(`${OUTPUT}/${name}.png`);
  }
}

// The explosion keeps its own growth: its five figures share one scale, each one in the middle of its frame.
const blasts = await load("blasts");
const cell = Math.floor(blasts.width / 8);
const frames = await Promise.all(figuresOf(blasts, 8).slice(0, 5).map(async (figure, i) => {
  const clean = removeKey(figure);
  // The background is not perfectly flat: what is left of it cannot be seen, but would count as drawing.
  for (let at = 3; at < clean.data.length; at += 4) if (clean.data[at]! < FAINT) clean.data[at] = 0;
  const { data, info } = await image(clean).trim({ background: "#0000", threshold: 0 }).png().toBuffer({ resolveWithObject: true });
  const size = Math.round((info.width * BLAST_FRAME) / cell);
  const input = await sharp(data).resize(size).png().toBuffer({ resolveWithObject: true });
  const middle = (length: number) => Math.round((BLAST_FRAME - length) / 2);
  return { input: input.data, left: i * BLAST_FRAME + middle(input.info.width), top: middle(input.info.height) };
}));
await sharp({ create: { width: BLAST_FRAME * 5, height: BLAST_FRAME, channels: 4, background: "#0000" } }).composite(frames).png().toFile(`${OUTPUT}/blast.png`);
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
