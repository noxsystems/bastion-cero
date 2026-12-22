import type { Facing } from "./aim.ts";
import { axe, bolt, bomb, CANNON, orb, type Attack, type EnemyKind, type World } from "./enemies.ts";
import { swipe } from "./enemies/spawn.ts";
import type { Point } from "./vitals.ts";
import type { Hero } from "./weapons.ts";

export const COOLDOWN_MS: Record<Hero, number> = { sunrev: 6000, magda: 12000, sibila: 8000 };
/** Holding the key this long summons instead of using the technique once. */
export const HOLD_MS = 350;
export const SHADOW_MS = 6000;
/** Wait after the gatekeeper leaves before he can be called again. */
export const BOSS_REST_MS = 20_000;
export const SLOW_MS = 2500;
export const SLOW_FACTOR = 0.25;
export const GRENADE_DAMAGE = 12;

const BLINK = 120;
const BODY = { width: 24, height: 56 };

export function secondsLeft(readyAt: number, now: number): number {
  return Math.max(0, Math.ceil((readyAt - now) / 1000));
}

/** Farthest free spot along the aim, up to the blink distance. */
export function blink(feet: Point, aim: Point, world: World, map: { width: number; height: number }): Point {
  for (let distance = BLINK; distance > 0; distance -= 4) {
    const spot = { x: feet.x + aim.x * distance, y: feet.y + aim.y * distance };
    if (fits(spot, world, map)) return spot;
  }
  return feet;
}

function fits({ x, y }: Point, world: World, map: { width: number; height: number }): boolean {
  const left = x - BODY.width / 2;
  const right = x + BODY.width / 2;
  if (left < 0 || right > map.width || y - BODY.height < 0 || y > map.height) return false;
  // Sampled closer than a tile, so no wall fits between two points.
  for (let up = 1; up <= BODY.height; up += 11)
    for (const side of [left, x, right - 0.01]) if (world.solid(side, y - up)) return false;
  return true;
}

/** One use of a copied enemy technique, thrown forward by a shadow. */
export function technique(kind: EnemyKind, feet: Point, facing: Facing): Attack[] {
  const chest = { x: feet.x, y: feet.y - 34 };
  const ahead = (x: number, y: number): Point => ({ x: feet.x + facing * x, y: feet.y + y });
  switch (kind) {
    case "squire":
      return [{
        look: "charge", x: feet.x, y: feet.y - 28, vx: facing * 420, vy: 0,
        gravity: 0, damage: 8, range: 240, blastRadius: 0, pierces: true,
      }];
    case "crossbow":
      return [-52, -34, -16].map((y) => bolt(chest, ahead(120, y)));
    case "raven":
      // Closer together than an enemy is wide, so none slips between them.
      return [80, 106, 132].map((x) => ({
        look: "feather" as const, ...ahead(x, -200), vx: 0, vy: 380,
        gravity: 0, damage: 5, range: 260, blastRadius: 0, pierces: false,
      }));
    case "bomber":
      return [bomb({ x: feet.x, y: feet.y - 48 }, ahead(150, -20))];
    case "lookout":
      return [axe({ x: feet.x, y: feet.y - 48 }, ahead(190, -20))];
    case "gargoyle":
      return [orb(ahead(CANNON.x, -CANNON.y), ahead(150, -CANNON.y))];
    case "rider":
      return [{
        look: "ride", x: feet.x, y: feet.y - 40, vx: facing * 480, vy: 0,
        gravity: 0, damage: 10, range: 420, blastRadius: 0, pierces: true,
      }];
    case "spawn":
      return [swipe(ahead(18, -30), facing, 100, 14)];
  }
}

/** Advances a fire. It never hurts after going out, however long the frame. */
export function burn(
  { leftMs, tickMs }: { readonly leftMs: number; readonly tickMs: number },
  deltaMs: number,
  everyMs: number,
): { leftMs: number; tickMs: number; ticks: number } {
  const untilTick = tickMs - Math.min(deltaMs, leftMs);
  const ticks = untilTick > 0 ? 0 : Math.floor(-untilTick / everyMs) + 1;
  return { leftMs: Math.max(0, leftMs - deltaMs), tickMs: untilTick + ticks * everyMs, ticks };
}
