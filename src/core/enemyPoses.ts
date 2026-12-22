import { ENEMY_SPECS, hides, type EnemyKind, type EnemyState } from "./enemies.ts";

/** Frames in each enemy sheet. Frame 0 is the standing pose, the last one the defeat. */
export const ENEMY_FRAMES: Record<EnemyKind, number> = { squire: 8, crossbow: 6, raven: 7, bomber: 6, lookout: 5, gargoyle: 5, rider: 5, spawn: 5 };

export const DEFEATED_FRAME: Record<EnemyKind, number> = { squire: 7, crossbow: 5, raven: 6, bomber: 5, lookout: 4, gargoyle: 4, rider: 4, spawn: 4 };

const FIRED_MS = 180;
const RELOAD_MS = 700;
/** How long a gargoyle keeps its head down after a shot. */
const COOLING_MS = 1100;
/** How long a lookout keeps the open hand of its throw. */
const THROWN_MS = 350;

export interface EnemyPose {
  /** `walk` exists only for the shooters. The others walk or fly in `base`. */
  readonly sheet: "base" | "walk";
  readonly frame: number;
}

export function enemyPose(state: EnemyState, now: number): EnemyPose {
  const shooter = state.kind === "crossbow" || state.kind === "bomber";
  if (shooter && state.mode === "idle" && state.moved !== 0) {
    const step = Math.floor(now / 150) % 4;
    // Backing off plays the same steps in reverse.
    return { sheet: "walk", frame: Math.sign(state.moved) === state.facing ? 1 + step : 4 - step };
  }
  return { sheet: "base", frame: baseFrame(state, now) };
}

function baseFrame(state: EnemyState, now: number): number {
  const { kind, mode, timer, vy, moved } = state;
  const loop = (first: number, count: number, frameMs: number) => first + (Math.floor(now / frameMs) % count);
  switch (kind) {
    case "squire":
      if (mode === "windup") return 5;
      if (mode === "attack" || vy !== 0) return 6;
      return mode === "recover" ? 0 : loop(1, 4, 150);
    case "raven":
      if (mode === "windup") return 4;
      return mode === "attack" ? 5 : loop(0, 4, 90);
    case "lookout":
      if (hides(state)) return 3;
      if (mode === "windup") return 1;
      return mode === "recover" && ENEMY_SPECS.lookout.exposedMs - timer < THROWN_MS ? 2 : 0;
    case "gargoyle": {
      if (mode === "windup") return 1;
      const sinceShot = ENEMY_SPECS.gargoyle.restMs - timer;
      if (sinceShot < FIRED_MS) return 2;
      return sinceShot < COOLING_MS ? 3 : 0;
    }
    case "rider":
      if (mode === "windup") return 3;
      return mode === "attack" || moved !== 0 ? loop(1, 2, 110) : 0;
    case "spawn":
      if (mode === "windup") return 3;
      return moved !== 0 ? loop(1, 2, state.half ? 150 : 300) : 0;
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
