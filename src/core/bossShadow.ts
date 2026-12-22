import type { Facing } from "./aim.ts";
import type { BossState } from "./boss.ts";
import type { Attack } from "./enemies.ts";
import type { Leader } from "./shadow.ts";
import type { Point } from "./vitals.ts";

/** The gatekeeper's shadow, which fights for a Sunrev who reached the maximum. */
export interface BossShadowState extends Pick<BossState, "mode" | "attack"> {
  /** Feet position. */
  readonly x: number;
  readonly y: number;
  readonly facing: Facing;
  readonly timer: number;
}

const BESIDE = 80;
const SPEED = 330;
const REACH = 360;
const TIMES = { idle: 500, windup: 400, strike: 300 };
/** An enemy this high over the floor is out of the hammer's reach. */
const HIGH = 90;
const WAVE = { speed: 380, damage: 14 };
const ROCK = { above: 180, damage: 14 };

export function spawnBossShadow(leader: Leader): BossShadowState {
  return { x: leader.x - BESIDE, y: leader.y, facing: leader.facing, mode: "idle", attack: "slam", timer: 0 };
}

export function stepBossShadow(
  state: BossShadowState,
  leader: Leader,
  target: Point | undefined,
  deltaMs: number,
): { state: BossShadowState; attacks: Attack[] } {
  const timer = Math.max(0, state.timer - deltaMs);
  const reached = target && Math.abs(target.x - state.x) <= REACH ? target : undefined;
  if (state.mode === "idle") {
    const step = (SPEED * deltaMs) / 1000;
    const x = state.x + Math.max(-step, Math.min(step, leader.x - BESIDE - state.x));
    const followed: BossShadowState = { ...state, x, y: leader.y, facing: leader.facing, timer };
    if (timer > 0 || !target || Math.abs(target.x - x) > REACH) return { state: followed, attacks: [] };
    return {
      state: {
        ...followed, facing: target.x < x ? -1 : 1, mode: "windup", timer: TIMES.windup,
        attack: target.y < leader.y - HIGH ? "rocks" : "slam",
      },
      attacks: [],
    };
  }
  if (timer > 0) return { state: { ...state, timer }, attacks: [] };
  if (state.mode === "windup") {
    // The enemy may be gone by now.
    if (!reached) return { state: { ...state, mode: "idle", timer: 0 }, attacks: [] };
    return { state: { ...state, mode: "strike", timer: TIMES.strike }, attacks: [state.attack === "slam" ? wave(state) : rock(reached)] };
  }
  return { state: { ...state, mode: "idle", timer: TIMES.idle }, attacks: [] };
}

function wave({ x, y, facing }: BossShadowState): Attack {
  return {
    look: "wave", x: x + facing * 40, y: y - 14, vx: facing * WAVE.speed, vy: 0,
    gravity: 0, damage: WAVE.damage, range: REACH + 80, blastRadius: 0, pierces: true,
  };
}

function rock({ x, y }: Point): Attack {
  return {
    look: "rock", x, y: y - ROCK.above, vx: 0, vy: 260,
    gravity: 700, damage: ROCK.damage, range: 500, blastRadius: 0, pierces: false,
  };
}
