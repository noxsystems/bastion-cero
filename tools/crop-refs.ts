/** Cuts one reference image per figure out of the approved campaign lineups. Usage: node tools/crop-refs.ts */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const LINEUPS = {
  "enemies-v2": ["enemies/gargoyle", "enemies/rider", "enemies/spawn", "enemies/lookout"],
  "bosses-v1": ["bosses/bellringer", "bosses/ossuary", "bosses/armorer"],
  "bosses-v2": ["bosses/jouster", "bosses/frost", "bosses/smith"],
  "bosses-v3": ["bosses/chimera", "bosses/astronomer", "bosses/king"],
};

await mkdir("assets-src/bosses", { recursive: true });
for (const [lineup, figures] of Object.entries(LINEUPS)) {
  const source = sharp(`assets-src/concepts/${lineup}.png`);
  const { width, height } = await source.metadata();
  const cell = Math.floor(width / figures.length);
  for (const [i, figure] of figures.entries())
    await source.clone().extract({ left: i * cell, top: 0, width: cell, height }).toFile(`assets-src/${figure}-ref.png`);
}
