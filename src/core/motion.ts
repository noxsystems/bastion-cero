import type { World } from "./enemies.ts";

/** What the feet touch. Belts are named after where they drag. */
export type Surface = "plain" | "ice" | "left" | "right";

/** The gravity of the whole game, set in `main.ts`. */
export const GRAVITY = 1100;
/** Upward speed of a jump, whatever the gravity. */
export const JUMP = 430;
/** Part of the speed kept while walking with Shift. */
export const WALK = 0.45;
/** Under half of the slowest hero's speed, so running against a belt always works. */
export const BELT_SPEED = 90;
/** How fast the speed changes on ice, in pixels per second, every second. */
const ICE_GRIP = 300;
const DROP_MS = 220;

const SURFACES: Record<string, Surface> = { "~": "ice", "<": "left", ">": "right" };

export function surfaceOf(symbol: string | undefined): Surface {
  return SURFACES[symbol ?? ""] ?? "plain";
}

/** The middle of the feet decides. Over an edge, the foot that still stands does. */
export function surfaceUnder(at: (x: number, y: number) => string | undefined, x: number, halfWidth: number, y: number): Surface {
  const under = [x, x - halfWidth, x + halfWidth - 0.01].map((side) => at(side, y));
  return surfaceOf(under.find((symbol) => symbol === "#" || surfaceOf(symbol) !== "plain"));
}

function push(surface: Surface | undefined): number {
  return surface === "right" ? BELT_SPEED : surface === "left" ? -BELT_SPEED : 0;
}

/** Horizontal speed of the hero. `wanted` comes from the keys; without a surface the hero is in the air. */
export function heroSpeed(current: number, wanted: number, surface: Surface | undefined, seconds: number): number {
  if (surface !== "ice") return wanted + push(surface);
  const change = ICE_GRIP * seconds;
  return current + Math.max(-change, Math.min(change, wanted - current));
}

/** Enemies that fly or belong to the castle. The rest stand on the floor. */
const UNMOVED = new Set(["raven", "lookout", "gargoyle"]);

export function ridesBelts(kind: string): boolean {
  return !UNMOVED.has(kind);
}

/** Where a belt leaves an enemy. It never pushes them into a wall nor over an edge. */
export function dragged(
  { x, y, width }: { readonly x: number; readonly y: number; readonly width: number },
  surface: Surface,
  seconds: number,
  world: World,
): number {
  const speed = push(surface);
  if (speed === 0) return x;
  const next = x + speed * seconds;
  const front = next + (Math.sign(speed) * width) / 2;
  return world.solid(front, y - 8) || !world.supports(front, y + 2) ? x : next;
}

/** Time a hero ignores the ledges when dropping, long enough to fall clear of them. */
export function dropMs(gravity: number): number {
  return DROP_MS / Math.sqrt(gravity);
}
