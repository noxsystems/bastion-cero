import { ENEMY_SPECS, type EnemyKind, type EnemyState } from "./enemies.ts";

/** Frames in each enemy sheet. Frame 0 is the standing pose, the last one the defeat. */
export const ENEMY_FRAMES: Record<EnemyKind, number> = { squire: 8, crossbow: 6, raven: 7, bomber: 6 };

export const DEFEATED_FRAME: Record<EnemyKind, number> = { squire: 7, crossbow: 5, raven: 6, bomber: 5 };

const FIRED_MS = 180;
const RELOAD_MS = 700;

export function enemyFrame({ kind, mode, timer }: EnemyState, now: number): number {
  const loop = (first: number, count: number, frameMs: number) => first + (Math.floor(now / frameMs) % count);
  switch (kind) {
    case "squire":
      if (mode === "windup") return 5;
      if (mode === "attack") return 6;
      return mode === "recover" ? 0 : loop(1, 4, 150);
    case "raven":
      if (mode === "windup") return 4;
      return mode === "attack" ? 5 : loop(0, 4, 90);
    case "crossbow":
    case "bomber": {
      if (mode === "windup") return 2;
      // The rest after an attack starts with the full timer.
      const sinceShot = ENEMY_SPECS[kind].restMs - timer;
      if (sinceShot < FIRED_MS) return 3;
      return sinceShot < RELOAD_MS ? 4 : loop(0, 2, 500);
    }
  }
}
