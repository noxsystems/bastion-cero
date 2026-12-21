/** Pure image steps that turn a generated #FF00FF sheet into a game-ready one. */

export interface Bitmap {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface Sheet {
  sheet: Bitmap;
  frameWidth: number;
  frameHeight: number;
  /** Centre of the source cell, in pixels from the left of the frame. */
  anchorX: number;
}

/** Magenta excess below this is treated as sprite colour, not background spill. */
const SPILL_FLOOR = 24;
const OPAQUE = 128;

/** Unmixes the magenta background, so blended edges lose their fringe. */
export function removeKey(source: Bitmap): Bitmap {
  const data = new Uint8ClampedArray(source.data.length);
  for (let i = 0; i < data.length; i += 4) {
    const r = source.data[i]!;
    const g = source.data[i + 1]!;
    const b = source.data[i + 2]!;
    const spill = Math.min(r, b) - g;
    if (spill <= SPILL_FLOOR) {
      data.set([r, g, b, source.data[i + 3]!], i);
      continue;
    }
    const alpha = 1 - spill / 255;
    if (alpha < 0.05) continue;
    data.set([(r - spill) / alpha, g / alpha, (b - spill) / alpha, alpha * 255], i);
  }
  return { data, width: source.width, height: source.height };
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function boundsOf(image: Bitmap, fromX: number, toX: number): Box | undefined {
  let box: Box | undefined;
  for (let y = 0; y < image.height; y++) {
    for (let x = fromX; x < toX; x++) {
      if (image.data[(y * image.width + x) * 4 + 3]! < OPAQUE) continue;
      const local = x - fromX;
      box ??= { left: local, right: local + 1, top: y, bottom: y + 1 };
      box.left = Math.min(box.left, local);
      box.right = Math.max(box.right, local + 1);
      box.bottom = y + 1;
    }
  }
  return box;
}

/** Averages the source area under one output pixel, weighted by alpha. */
function sample(image: Bitmap, x0: number, y0: number, x1: number, y1: number): number[] {
  let r = 0, g = 0, b = 0, a = 0, area = 0;
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
      const cover = (Math.min(x + 1, x1) - Math.max(x, x0)) * (Math.min(y + 1, y1) - Math.max(y, y0));
      area += cover;
      if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue;
      const i = (y * image.width + x) * 4;
      const weight = cover * image.data[i + 3]!;
      r += image.data[i]! * weight;
      g += image.data[i + 1]! * weight;
      b += image.data[i + 2]! * weight;
      a += weight;
    }
  }
  return a / area < OPAQUE ? [0, 0, 0, 0] : [r / a, g / a, b / a, 255];
}

/**
 * Cuts equal cells and stands every frame on the same ground line. The first
 * frame, a standing pose, is scaled to `height` and sets the scale of the rest.
 * Horizontal position inside the cell is kept.
 */
export function buildSheet(source: Bitmap, frames: number, height: number): Sheet {
  const image = removeKey(source);
  const cell = Math.floor(image.width / frames);
  const boxes = Array.from({ length: frames }, (_, f) => {
    const box = boundsOf(image, f * cell, (f + 1) * cell);
    if (!box) throw new Error(`Frame ${f + 1} is empty`);
    return box;
  });

  const left = Math.min(...boxes.map((b) => b.left));
  const right = Math.max(...boxes.map((b) => b.right));
  const heights = boxes.map((b) => b.bottom - b.top);
  const scale = heights[0]! / height;
  const frameHeight = Math.ceil(Math.max(...heights) / scale);
  const frameWidth = Math.ceil((right - left) / scale);
  const width = frameWidth * frames;
  const data = new Uint8ClampedArray(width * frameHeight * 4);

  boxes.forEach((box, f) => {
    const originX = f * cell + left;
    const originY = box.bottom - frameHeight * scale;
    for (let y = 0; y < frameHeight; y++)
      for (let x = 0; x < frameWidth; x++) {
        const sx = originX + x * scale;
        const sy = originY + y * scale;
        data.set(sample(image, sx, sy, sx + scale, sy + scale), (y * width + f * frameWidth + x) * 4);
      }
  });
  return {
    sheet: { data, width, height: frameHeight },
    frameWidth,
    frameHeight,
    anchorX: Math.round((cell / 2 - left) / scale),
  };
}
