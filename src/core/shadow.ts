import type { Facing } from "./aim.ts";
import { sees, type EnemyKind, type EnemyState } from "./enemies.ts";
import type { Point } from "./vitals.ts";

/** The player, by their feet, as the shadow sees them. */
export interface Leader extends Point {
  readonly facing: Facing;
}

/** Always the same side: swapping it on every turn made the shadow cross the player. */
const BESIDE = 44;
/** Height over the feet of the player of those that do not stand on the ground. */
const ABOVE: Partial<Record<EnemyKind, number>> = { raven: 104, gargoyle: 40 };
const SPEED = { x: 330, y: 480 };

/** A shadow is not solid: it glides beside the player over gaps and walls. */
export function followPlayer(state: EnemyState, leader: Leader, deltaMs: number): EnemyState {
  const seconds = deltaMs / 1000;
  const goal = { x: leader.x - BESIDE, y: leader.y - (ABOVE[state.kind] ?? 0) };
  const x = approach(state.x, goal.x, SPEED.x * seconds);
  const y = approach(state.y, goal.y, SPEED.y * seconds);
  return {
    ...state, x, y, homeY: y, vy: 0, facing: leader.facing, moved: x - state.x,
    mode: "idle", timer: Math.max(0, state.timer - deltaMs),
  };
}

/** Once an attack begins it is finished, even if the enemy is gone. */
export function wantsToFight(state: EnemyState, target: Point | undefined): boolean {
  if (state.mode !== "idle") return true;
  return state.timer === 0 && target !== undefined && sees(state, target);
}

function approach(from: number, to: number, step: number): number {
  return Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step;
}
