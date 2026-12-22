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

/** A full-height slice of the image. */
export function crop({ data, width, height }: Bitmap, left: number, cropWidth: number): Bitmap {
  const out = new Uint8ClampedArray(cropWidth * height * 4);
  for (let y = 0; y < height; y++) {
    const from = (y * width + left) * 4;
    out.set(data.subarray(from, from + cropWidth * 4), y * cropWidth * 4);
  }
  return { data: out, width: cropWidth, height };
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Says which frame owns each opaque pixel. A connected shape belongs whole to the
 * cell holding most of it, so a sword tip never leaks into the next frame. Shapes
 * that join two figures cannot be told apart and are cut at the cell border.
 */
function ownersOf(image: Bitmap, frames: number, cell: number): Int16Array {
  const { width, height, data } = image;
  const owners = new Int16Array(width * height).fill(-1);
  const seen = new Uint8Array(width * height);
  const cellAt = (index: number) => Math.min(frames - 1, Math.floor((index % width) / cell));
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || data[start * 4 + 3]! < OPAQUE) continue;
    const shape = [start];
    const perCell = new Array<number>(frames).fill(0);
    seen[start] = 1;
    for (let i = 0; i < shape.length; i++) {
      const index = shape[i]!;
      const x = index % width;
      perCell[cellAt(index)]!++;
      for (const next of [x > 0 ? index - 1 : -1, x < width - 1 ? index + 1 : -1, index - width, index + width]) {
        if (next < 0 || next >= seen.length || seen[next] || data[next * 4 + 3]! < OPAQUE) continue;
        seen[next] = 1;
        shape.push(next);
      }
    }
    const most = Math.max(...perCell);
    const joined = perCell.filter((count) => count > most / 2).length > 1;
    const owner = perCell.indexOf(most);
    for (const index of shape) owners[index] = joined ? cellAt(index) : owner;
  }
  return owners;
}

/** Bounds of one frame, measured from the left of its cell. */
function boundsOf(image: Bitmap, owners: Int16Array, frame: number, originX: number): Box | undefined {
  let box: Box | undefined;
  for (let index = 0; index < owners.length; index++) {
    if (owners[index] !== frame) continue;
    const local = (index % image.width) - originX;
    const y = Math.floor(index / image.width);
    box ??= { left: local, right: local + 1, top: y, bottom: y + 1 };
    box.left = Math.min(box.left, local);
    box.right = Math.max(box.right, local + 1);
    box.bottom = y + 1;
  }
  return box;
}

/** Share of a figure, from the top, taken as its head. */
const HEAD = 0.1;

/** How far each moving frame was drawn from where most of them hold the head. The standing pose stays. */
function headShifts(owners: Int16Array, width: number, boxes: readonly Box[], cell: number): number[] {
  const heads = boxes.map(({ top, bottom }, frame) => {
    let sum = 0;
    let count = 0;
    for (let index = top * width; index < Math.ceil(top + (bottom - top) * HEAD) * width; index++) {
      if (owners[index] !== frame) continue;
      sum += (index % width) - frame * cell;
      count++;
    }
    return sum / count;
  });
  const moving = heads.slice(1).sort((a, b) => a - b);
  const middle = moving[Math.floor(moving.length / 2)] ?? 0;
  return heads.map((head, frame) => (frame === 0 ? 0 : Math.round(head - middle)));
}

/** Averages the source area under one output pixel, weighted by alpha. */
function sample(image: Bitmap, owners: Int16Array, frame: number, x0: number, y0: number, x1: number, y1: number): number[] {
  let r = 0, g = 0, b = 0, a = 0, area = 0;
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
      const cover = (Math.min(x + 1, x1) - Math.max(x, x0)) * (Math.min(y + 1, y1) - Math.max(y, y0));
      area += cover;
      if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue;
      const owner = owners[y * image.width + x]!;
      if (owner !== -1 && owner !== frame) continue;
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
 * Horizontal position inside the cell is kept. Flying figures use `drawn` to
 * keep their vertical position too. Running figures use `head`: the head stays
 * level and a leap lifts the feet, instead of dropping the body to the ground.
 * `steady` also keeps the head over one spot, against the sway between drawings.
 */
export function buildSheet(source: Bitmap, frames: number, height: number, vertical: "ground" | "drawn" | "head" = "ground", steady = false): Sheet {
  const image = removeKey(source);
  const cell = Math.floor(image.width / frames);
  const owners = ownersOf(image, frames, cell);
  const boxes = Array.from({ length: frames }, (_, f) => {
    const box = boundsOf(image, owners, f, f * cell);
    if (!box) throw new Error(`Frame ${f + 1} is empty`);
    return box;
  });

  const shifts = steady ? headShifts(owners, image.width, boxes, cell) : boxes.map(() => 0);
  const left = Math.min(...boxes.map((b, f) => b.left - shifts[f]!));
  const right = Math.max(...boxes.map((b, f) => b.right - shifts[f]!));
  const heights = boxes.map((b) => b.bottom - b.top);
  const scale = heights[0]! / height;
  const lowest = Math.max(...boxes.map((b) => b.bottom));
  const highest = Math.min(...boxes.map((b) => b.top));
  // Without the standing pose, which is taller than any stride.
  const stride = Math.max(...heights.slice(1));
  const tallest = vertical === "drawn" ? lowest - highest : Math.max(...heights);
  const frameHeight = Math.ceil(tallest / scale);
  const frameWidth = Math.ceil((right - left) / scale);
  const width = frameWidth * frames;
  const data = new Uint8ClampedArray(width * frameHeight * 4);

  boxes.forEach((box, f) => {
    const originX = f * cell + left + shifts[f]!;
    const ground = vertical === "drawn" ? lowest : vertical === "head" && f > 0 ? box.top + stride : box.bottom;
    const originY = ground - frameHeight * scale;
    for (let y = 0; y < frameHeight; y++)
      for (let x = 0; x < frameWidth; x++) {
        const sx = originX + x * scale;
        const sy = originY + y * scale;
        data.set(sample(image, owners, f, sx, sy, sx + scale, sy + scale), (y * width + f * frameWidth + x) * 4);
      }
  });
  return {
    sheet: { data, width, height: frameHeight },
    frameWidth,
    frameHeight,
    anchorX: Math.round((cell / 2 - left) / scale),
  };
}
