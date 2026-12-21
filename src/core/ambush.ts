import type { EnemyKind, World } from "./enemies.ts";
import type { Point } from "./vitals.ts";

export interface Ambush {
  readonly kind: EnemyKind;
  readonly from: "behind" | "above";
}

/** Map symbols that set off an ambush when the player walks past them. */
export const AMBUSHES: Record<string, Ambush> = {
  e: { kind: "squire", from: "behind" },
  a: { kind: "raven", from: "behind" },
  d: { kind: "squire", from: "above" },
};

/** Time between the warning on screen and the attack. */
export const AMBUSH_WARNING_MS = 800;

const OUTSIDE = 40;
const RAVEN_HEIGHT = 160;
const DROP_AHEAD = 150;

/** Where the enemy appears, always on or over firm ground. */
export function ambushEntry(
  symbol: string,
  playerX: number,
  view: { readonly left: number; readonly right: number },
  world: World,
  floor: number,
): Ambush & { readonly feet: Point } {
  const ambush = AMBUSHES[symbol] ?? { kind: "squire", from: "behind" };
  if (ambush.kind === "raven") return { ...ambush, feet: { x: view.left - OUTSIDE, y: RAVEN_HEIGHT } };
  const above = ambush.from === "above";
  const wanted = above ? Math.min(playerX + DROP_AHEAD, view.right - OUTSIDE) : view.left - OUTSIDE;
  const firm = (x: number) => world.supports(x - 14, floor + 1) && world.supports(x + 14, floor + 1);
  // Behind the player it looks further back, above it looks closer.
  let x = wanted;
  for (let shift = 0; shift < 200 && !firm(x); shift += 8) x = wanted - shift;
  return { ...ambush, feet: { x, y: above ? -10 : floor } };
}
