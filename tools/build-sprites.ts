/** Turns every generated sheet into game sprites. Usage: pnpm sprites:build */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { ART_DETAIL } from "../src/core/art.ts";
import type { BossKind } from "../src/core/bosses.ts";
import { ENEMY_KINDS, type EnemyKind } from "../src/core/enemies.ts";
import { ENEMY_FRAMES } from "../src/core/enemyPoses.ts";
import { NEMESES } from "../src/core/nemesis.ts";
import { SHEETS } from "../src/core/poses.ts";
import { buildSheet, repaint, strideOf, weave, type Sheet } from "./sheet.ts";

/** Standing height in the game, a little over the 56 px body. */
const HERO_HEIGHT = 64;
const DRONE_HEIGHT = 18;

/** Three heroes tall. */
const BOSS_HEIGHT = 190;
/** The bosses after the Gatekeeper. */
const STAGE_BOSS_HEIGHTS: Record<BossKind, number> = {
  bellringer: 130, ossuary: 150, armorer: 130, jouster: 140, frost: 125, smith: 140, chimera: 110, astronomer: 130, king: 190,
};
/** A little over the heroes. */
const NEMESIS_HEIGHT = 74;
/** Argos walks with the bow drawn, higher than the hood. */
const BOW_HEIGHT = 82;
const ENEMY_HEIGHTS: Record<EnemyKind, number> = { squire: 60, crossbow: 64, raven: 46, bomber: 72, lookout: 60, gargoyle: 60, rider: 84, spawn: 68 };

const sheets: { folder: string; sheet: string; frames: number; height: number; id?: string; flying?: boolean; stride?: "walk" | "run" }[] = [
  ...Object.entries(SHEETS).flatMap(([hero, list]) =>
    Object.entries(list).map(([sheet, frames]) => ({ folder: hero, sheet, frames, height: HERO_HEIGHT, ...(sheet === "walk" || sheet === "run" ? { stride: sheet as "walk" | "run" } : {}) })),
  ),
  { folder: "sibila", sheet: "drone", frames: 4, height: DRONE_HEIGHT },
  ...ENEMY_KINDS.map((kind) => ({
    folder: "enemies", sheet: kind, id: `enemy-${kind}`, frames: ENEMY_FRAMES[kind], height: ENEMY_HEIGHTS[kind], flying: kind === "raven",
  })),
  ...(["crossbow", "bomber"] as const).map((kind) => ({
    folder: "enemies", sheet: `${kind}-walk`, id: `enemy-${kind}-walk`, frames: 5, height: ENEMY_HEIGHTS[kind],
  })),
  ...Object.values(NEMESES).flatMap(({ kind }) =>
    ["fight", "move"].map((sheet) => ({
      folder: "nemesis", sheet: `${kind}-${sheet}`, id: `nemesis-${kind}-${sheet}`, frames: 5,
      height: kind === "argos" && sheet === "move" ? BOW_HEIGHT : NEMESIS_HEIGHT,
    })),
  ),
  ...["slam", "leap", "fall"].map((sheet) => ({ folder: "boss", sheet, frames: 4, height: BOSS_HEIGHT })),
  ...Object.entries(STAGE_BOSS_HEIGHTS).flatMap(([kind, height]) =>
    ["fight", "move"].map((sheet) => ({ folder: "bosses", sheet: `${kind}-${sheet}`, id: `boss-${kind}-${sheet}`, frames: 5, height })),
  ),
];

await mkdir("public/sprites", { recursive: true });
await mkdir("src/generated", { recursive: true });
const manifest: Record<string, { frameWidth: number; frameHeight: number; anchorX: number; heads?: Sheet["heads"] }> = {};

async function open(source: string) {
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
}

/** Six frames, and six more drawn between them when their sheet exists. */
async function buildRun(folder: string, height: number): Promise<Sheet> {
  const run = buildSheet(await open(`assets-src/${folder}/run.png`), 7, height, "head", true);
  const extra = `assets-src/${folder}/run-between.png`;
  if (!existsSync(extra)) return run;
  const image = await open(extra);
  const between = (size: number) => buildSheet(image, 7, size, "head", true);
  // Each generated sheet draws the runner a little bigger or smaller next to the standing pose.
  return weave(run, repaint(between((height * strideOf(run)) / strideOf(between(height))), run));
}
for (const { folder, sheet: name, frames, height, flying, stride, id = `${folder}-${name}` } of sheets) {
  const tall = height * ART_DETAIL;
  const { sheet, frameWidth, frameHeight, anchorX, heads } = stride === "run"
    ? await buildRun(folder, tall)
    : buildSheet(await open(`assets-src/${folder}/${name}.png`), frames, tall, flying ? "drawn" : "ground", stride !== undefined);
  await sharp(Buffer.from(sheet.data), { raw: { width: sheet.width, height: sheet.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(`public/sprites/${id}.png`);
  // Only the heroes wear hats.
  manifest[id] = { frameWidth, frameHeight, anchorX, ...(folder in SHEETS && name !== "drone" ? { heads } : {}) };
}
await writeFile("src/generated/sprites.json", `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${sheets.length} sheets built`);
