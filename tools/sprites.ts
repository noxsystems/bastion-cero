/** Usage: pnpm sprites <input.png> <output.png> <frames> <height> */
import sharp from "sharp";
import { buildSheet } from "./sheet.ts";

const [input, output, framesArg, heightArg] = process.argv.slice(2);
const frames = Number(framesArg);
const height = Number(heightArg);
if (!input || !output || !Number.isInteger(frames) || frames < 1 || !Number.isInteger(height) || height < 1) {
  console.error("Usage: pnpm sprites <input.png> <output.png> <frames> <height>");
  process.exit(1);
}

const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { sheet, frameWidth, frameHeight, anchorX } = buildSheet(
  { data: new Uint8ClampedArray(data), width: info.width, height: info.height },
  frames,
  height,
);
await sharp(Buffer.from(sheet.data), { raw: { width: sheet.width, height: sheet.height, channels: 4 } })
  .png()
  .toFile(output);
console.log(`${output}: ${frames} frames of ${frameWidth}x${frameHeight}, anchor ${anchorX}`);
