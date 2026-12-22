import sharp from "sharp";
import { expect, it } from "vitest";
import { ART_DETAIL } from "../src/core/art.ts";

const FRAME = 96 * ART_DETAIL;

it("no frame of the explosion is cut by its border", async () => {
  const { data, info } = await sharp("public/effects/blast.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([FRAME * 5, FRAME]);
  const opaque = (x: number, y: number) => (data[(y * info.width + x) * 4 + 3] ?? 0) > 0;
  for (let frame = 0; frame < 5; frame++) {
    const left = frame * FRAME;
    const border = Array.from({ length: FRAME }, (_, i) => [[left + i, 0], [left + i, FRAME - 1], [left, i], [left + FRAME - 1, i]] as const).flat();
    expect(border.filter(([x, y]) => opaque(x, y)), `frame ${frame + 1}`).toEqual([]);
  }
});
