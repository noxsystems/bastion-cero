import type { World } from "./enemies.ts";
import { TILE } from "./level.ts";
import { isSolid } from "./tiles.ts";
import type { Point } from "./vitals.ts";

/** Slow enough that dropping through one going down always works. */
export const PLATFORM = { width: 3 * TILE, speed: 60, waitMs: 600 };

/** Both ends of the trip, as the top left corner of the platform. */
export interface Rail {
  readonly from: Point;
  readonly to: Point;
}

/** The hero after a physics step, before the platforms have their say. */
export interface Rider {
  /** Middle of the feet. */
  readonly x: number;
  readonly y: number;
  /** Height of the feet before the step. */
  readonly fromY: number;
  readonly vy: number;
  readonly width: number;
  readonly height: number;
  /** Already held by the floor or by a ledge. */
  readonly onFloor: boolean;
  /** Was on this platform before the step. */
  readonly riding: boolean;
}

/** Reads the `-` and `|` marks. A rail that cannot work is a mistake in the map. */
export function railsOf(rows: readonly string[]): Rail[] {
  const at = (x: number, y: number) => rows[y]?.[x];
  const rails: Rail[] = [];
  const fail = (x: number, y: number, why: string) => {
    throw new Error(`The rail at ${x},${y} ${why}`);
  };
  rows.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      if (symbol === "-" && at(x - 1, y) !== "-") {
        let end = x;
        while (at(end + 1, y) === "-") end++;
        const width = PLATFORM.width / TILE;
        if (end - x + 1 <= width) fail(x, y, `needs more than ${width} marks`);
        rails.push({ from: { x: x * TILE, y: y * TILE }, to: { x: (end + 1 - width) * TILE, y: y * TILE } });
      }
      if (symbol === "|" && at(x, y - 1) !== "|") {
        let end = y;
        while (at(x, end + 1) === "|") end++;
        if (end === y) fail(x, y, "needs more than 1 mark");
        for (let i = y; i <= end; i++)
          for (const side of [at(x - 1, i), at(x + 1, i)]) if (side === undefined || isSolid(side)) fail(x, y, "is too close to a wall");
        const left = (x + 0.5) * TILE - PLATFORM.width / 2;
        rails.push({ from: { x: left, y: y * TILE }, to: { x: left, y: end * TILE } });
      }
    });
  });
  return rails;
}

/** Top left corner of the platform. It starts at the left or upper end and waits at both. */
export function platformAt({ from, to }: Rail, clockMs: number): Point {
  const { speed, waitMs } = PLATFORM;
  const tripMs = (Math.hypot(to.x - from.x, to.y - from.y) / speed) * 1000;
  const half = tripMs + waitMs;
  const ms = clockMs % (2 * half);
  const share = Math.min(1, Math.max(0, (ms % half) - waitMs) / tripMs);
  const way = ms < half ? share : 1 - share;
  return { x: from.x + (to.x - from.x) * way, y: from.y + (to.y - from.y) * way };
}

/** Feet of a hero held by a platform that moved from `before` to `now`, or nothing when it does not hold them. */
export function carry(rider: Rider, before: Point, now: Point, world: World): Point | undefined {
  const { x, y, fromY, vy, width, riding } = rider;
  const half = width / 2;
  // Next to firm floor, only the middle of the feet counts.
  const reach = rider.onFloor ? 0 : half;
  if (x + reach <= before.x || x - reach >= before.x + PLATFORM.width) return undefined;
  const landed = fromY <= before.y + 0.5 && y >= now.y;
  if (!landed && !(riding && vy >= 0)) return undefined;

  // Going down, whatever floor it crosses keeps the hero.
  const floor = Math.floor(now.y / TILE) * TILE;
  if (floor >= fromY && floor < now.y && [x - half, x + half - 0.01].some((side) => world.supports(side, floor + 1))) return undefined;

  if (!fits(rider, x, now.y, world)) return undefined;
  const moved = x + (riding ? now.x - before.x : 0);
  return { x: fits(rider, moved, now.y, world) ? moved : x, y: now.y };
}

function fits({ width, height }: Rider, x: number, feet: number, world: World): boolean {
  // Sampled closer than a tile, so no wall fits between two points.
  for (let up = 1; up < height + 10; up += 10)
    for (const side of [x - width / 2, x, x + width / 2 - 0.01]) if (world.solid(side, feet - Math.min(up, height))) return false;
  return true;
}
