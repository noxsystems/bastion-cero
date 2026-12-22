import { describe, expect, it } from "vitest";
import { buildSheet, figuresOf, removeKey, repaint, strideOf, weave, type Bitmap } from "./sheet.ts";

type Rgba = [number, number, number, number];
const KEY: Rgba = [255, 0, 255, 255];
const RUST: Rgba = [140, 80, 40, 255];

function paint(width: number, height: number, at: (x: number, y: number) => Rgba): Bitmap {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 4);
  return { data, width, height };
}

const pixel = (b: Bitmap, x: number, y: number) =>
  Array.from(b.data.slice((y * b.width + x) * 4, (y * b.width + x) * 4 + 4));

describe("removeKey", () => {
  it("clears the magenta background and keeps sprite colours", () => {
    const out = removeKey(paint(2, 1, (x) => (x === 0 ? KEY : RUST)));
    expect(pixel(out, 0, 0)).toEqual([0, 0, 0, 0]);
    expect(pixel(out, 1, 0)).toEqual(RUST);
  });

  it("removes the magenta fringe from blended edge pixels", () => {
    // Half black outline, half background.
    const [r, g, b, a] = pixel(removeKey(paint(1, 1, () => [128, 0, 128, 255])), 0, 0);
    expect([r, g, b]).toEqual([0, 0, 0]);
    expect(a).toBe(127);
  });
});

describe("figuresOf", () => {
  it("cuts between figures wherever they were drawn, keeping the loose pieces of each one", () => {
    // Three figures that no equal cells would respect. The second one has a piece 2px away.
    const spans = [[2, 9], [20, 34], [37, 39], [50, 58]] as const;
    const source = paint(60, 10, (x, y) => (y > 2 && y < 8 && spans.some(([from, to]) => x >= from && x <= to) ? RUST : KEY));
    expect(figuresOf(source, 3).map(({ width }) => width)).toEqual([8, 20, 9]);
  });

  it("rejects a sheet with fewer figures than expected", () => {
    expect(() => figuresOf(paint(20, 4, (x) => (x > 4 && x < 9 ? RUST : KEY)), 2)).toThrow("1 of 2");
  });
});

describe("buildSheet", () => {
  // Two 20x20 cells: an 8x10 body standing at y=4..13, then the same body 3px lower.
  const source = paint(40, 20, (x, y) => {
    const cell = Math.floor(x / 20);
    const top = 4 + cell * 3;
    const inside = x % 20 >= 6 && x % 20 < 14 && y >= top && y < top + 10;
    return inside ? RUST : KEY;
  });

  it("scales every frame to the requested height on a shared ground line", () => {
    const { sheet, frameWidth, frameHeight } = buildSheet(source, 2, 5);
    expect([frameWidth, frameHeight]).toEqual([4, 5]);
    expect([sheet.width, sheet.height]).toEqual([8, 5]);
    for (const x of [0, 3, 4, 7]) {
      expect(pixel(sheet, x, 0)).toEqual(RUST);
      expect(pixel(sheet, x, 4)).toEqual(RUST);
    }
  });

  it("outputs only fully opaque or fully transparent pixels", () => {
    const { sheet } = buildSheet(source, 2, 7);
    const alphas = new Set(sheet.data.filter((_, i) => i % 4 === 3));
    expect([...alphas].every((a) => a === 0 || a === 255)).toBe(true);
  });

  it("rejects a sheet with an empty frame", () => {
    const half = paint(40, 20, (x, y) => (x > 5 && x < 14 && y > 5 && y < 15 ? RUST : KEY));
    expect(() => buildSheet(half, 2, 5)).toThrow("Frame 2 is empty");
  });

  it("keeps one scale and one ground line when frames differ in height", () => {
    // Standing 8x10, then crouched 8x5 on the same floor.
    const mixed = paint(40, 20, (x, y) => {
      const top = x < 20 ? 4 : 9;
      return x % 20 >= 6 && x % 20 < 14 && y >= top && y < 14 ? RUST : KEY;
    });
    const { sheet, frameHeight } = buildSheet(mixed, 2, 10);
    expect(frameHeight).toBe(10);
    expect(pixel(sheet, 0, 0)).toEqual(RUST);
    expect(pixel(sheet, 8, 4)[3]).toBe(0);
    expect(pixel(sheet, 8, 5)).toEqual(RUST);
    expect(pixel(sheet, 8, 9)).toEqual(RUST);
  });

  it("measures scale on the first frame and leaves room for taller ones", () => {
    // Standing 8x10, then an arm raised to 15.
    const raised = paint(40, 20, (x, y) => {
      const top = x < 20 ? 8 : 3;
      return x % 20 >= 6 && x % 20 < 14 && y >= top && y < 18 ? RUST : KEY;
    });
    const { sheet, frameHeight } = buildSheet(raised, 2, 10);
    expect(frameHeight).toBe(15);
    expect(pixel(sheet, 0, 4)[3]).toBe(0);
    expect(pixel(sheet, 0, 5)).toEqual(RUST);
    expect(pixel(sheet, 8, 0)).toEqual(RUST);
  });

  it("reports where the centre of each cell falls, so sheets line up", () => {
    // Body at x=6..13 of a 20px cell: the cell centre is 4px into the frame.
    expect(buildSheet(source, 2, 10).anchorX).toBe(4);
  });

  it("keeps a weapon tip that crosses into the next cell with its owner", () => {
    // First body reaches 3px into the second cell; the second body stands apart.
    const reaching = paint(40, 20, (x, y) => {
      const first = x >= 6 && x < 23 && y >= 4 && y < 14;
      const second = x >= 28 && x < 34 && y >= 4 && y < 14;
      return first || second ? RUST : KEY;
    });
    const { sheet, frameWidth } = buildSheet(reaching, 2, 10);
    expect(frameWidth).toBe(17);
    expect(pixel(sheet, 16, 5)).toEqual(RUST);
    const second = Array.from({ length: 17 }, (_, x) => pixel(sheet, 17 + x, 5)[3]);
    expect(second.filter((a) => a === 255)).toHaveLength(6);
  });

  describe("moving figures", () => {
    // Standing 8x10; then a stride of the same height drawn 3px to the right, and a leap with the legs tucked, 3px to the left.
    const strides = paint(60, 20, (x, y) => {
      const [left, bottom] = [[6, 14], [9, 14], [3, 11]][Math.floor(x / 20)]!;
      return x % 20 >= left! && x % 20 < left! + 8 && y >= 4 && y < bottom! ? RUST : KEY;
    });
    const spans = (vertical: "ground" | "head") => {
      const { sheet, frameWidth, frameHeight } = buildSheet(strides, 3, 10, vertical, true);
      return [1, 2].map((frame) => {
        const xs: number[] = [];
        const ys: number[] = [];
        for (let y = 0; y < frameHeight; y++) for (let x = 0; x < frameWidth; x++) {
          if (!pixel(sheet, frame * frameWidth + x, y)[3]) continue;
          xs.push(x);
          ys.push(y);
        }
        return { left: Math.min(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
      });
    };

    it("keeps the head over the same spot, so the body does not sway", () => {
      const [stride, leap] = spans("ground");
      expect(leap!.left).toBe(stride!.left);
    });

    it("lifts the feet of a leap instead of dropping the head", () => {
      expect(spans("head")).toMatchObject([{ top: 0, bottom: 9 }, { top: 0, bottom: 6 }]);
      expect(spans("ground")[1]).toMatchObject({ top: 3, bottom: 9 });
    });
  });

  it("weaves two sheets of a run, with the heads together", () => {
    const stride = (left: number) => paint(40, 20, (x, y) => (x % 20 >= (x < 20 ? 6 : left) && x % 20 < (x < 20 ? 14 : left + 8) && y >= 4 && y < 14 ? RUST : KEY));
    const [first, second] = [6, 9].map((left) => buildSheet(stride(left), 2, 10, "head", true));
    const { sheet, frameWidth, heads } = weave(first!, second!);
    expect(sheet.width / frameWidth).toBe(3);
    expect(heads[2]).toEqual(heads[1]);
    expect(strideOf(first!)).toBe(10);
  });

  it("alternates the frames of both sheets, after a single standing one", () => {
    const colours = (first: Rgba, second: Rgba) =>
      buildSheet(paint(60, 20, (x, y) => (x % 20 >= 6 && x % 20 < 14 && y >= 4 && y < 14 ? [RUST, first, second][Math.floor(x / 20)]! : KEY)), 3, 10, "head", true);
    const [red, green, blue, white]: Rgba[] = [[200, 20, 20, 255], [20, 200, 20, 255], [20, 20, 200, 255], [240, 240, 240, 255]];
    const { sheet, frameWidth } = weave(colours(red!, blue!), colours(green!, white!));
    const seen = Array.from({ length: sheet.width / frameWidth }, (_, i) => pixel(sheet, i * frameWidth + Math.floor(frameWidth / 2), 5));
    expect(seen).toEqual([RUST, red, green, blue, white]);
  });

  it("repaints a sheet with the colours of another, by their light", () => {
    const built = (dark: Rgba, bright: Rgba) => buildSheet(paint(40, 20, (x, y) => (x % 20 >= 6 && x % 20 < 14 && y >= 4 && y < 14 ? (y < 9 ? dark : bright) : KEY)), 2, 10);
    const model = built([40, 40, 40, 255], [240, 140, 60, 255]);
    const repainted = repaint(built([50, 36, 42, 255], [230, 110, 90, 255]), model);
    expect(pixel(repainted.sheet, 1, 1)).toEqual([40, 40, 40, 255]);
    expect(pixel(repainted.sheet, 1, 8)).toEqual([240, 140, 60, 255]);
  });

  it("can keep the drawn height of flying frames instead of a ground line", () => {
    // The same body, 3px lower in the second cell.
    const { sheet, frameHeight } = buildSheet(source, 2, 10, "drawn");
    expect(frameHeight).toBe(13);
    expect(pixel(sheet, 0, 0)).toEqual(RUST);
    expect(pixel(sheet, 0, 10)[3]).toBe(0);
    expect(pixel(sheet, 8, 2)[3]).toBe(0);
    expect(pixel(sheet, 8, 12)).toEqual(RUST);
  });
});
