import type { Facing } from "./aim.ts";
import type { Point } from "./vitals.ts";

export const ENEMY_KINDS = ["squire", "crossbow", "raven", "bomber"] as const;
export type EnemyKind = (typeof ENEMY_KINDS)[number];

export interface World {
  solid(x: number, y: number): boolean;
  /** Solid ground or a one-way platform. */
  supports(x: number, y: number): boolean;
}

/** Something thrown by an enemy, or by one of Sunrev's shadows. */
export interface Attack {
  readonly look: "bolt" | "feather" | "bomb" | "charge" | "wave" | "rock";
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly gravity: number;
  /** Damage to enemies. The player always loses one point. */
  readonly damage: number;
  readonly range: number;
  readonly blastRadius: number;
  readonly pierces: boolean;
}

export interface EnemyState {
  readonly kind: EnemyKind;
  /** Feet position. */
  readonly x: number;
  readonly y: number;
  readonly homeY: number;
  readonly facing: Facing;
  readonly mode: "idle" | "windup" | "attack" | "recover";
  /** Milliseconds left in the current mode, or before the next attack when idle. */
  readonly timer: number;
  /** Where the player was when the attack was announced. */
  readonly aim: Point;
}

interface EnemySpec {
  readonly width: number;
  readonly height: number;
  readonly health: number;
  readonly sight: number;
  readonly windupMs: number;
  readonly restMs: number;
}

export const ENEMY_SPECS: Record<EnemyKind, EnemySpec> = {
  squire: { width: 28, height: 52, health: 8, sight: 200, windupMs: 300, restMs: 600 },
  crossbow: { width: 26, height: 52, health: 6, sight: 320, windupMs: 400, restMs: 1400 },
  raven: { width: 34, height: 24, health: 5, sight: 180, windupMs: 250, restMs: 1200 },
  bomber: { width: 34, height: 56, health: 10, sight: 300, windupMs: 500, restMs: 2200 },
};

const SAME_HEIGHT = 48;
const PATROL = 50;
const CHARGE = 260;
const CHARGE_MS = 700;
const DIVE = 300;
const DIVE_MS = 900;
const CLIMB = 120;
const BOLT_SPEED = 320;
const BOMB_GRAVITY = 700;
const BOMB_FLIGHT = 0.9;

export function spawnEnemy(kind: EnemyKind, feet: Point): EnemyState {
  return { kind, x: feet.x, y: feet.y, homeY: feet.y, facing: -1, mode: "idle", timer: 0, aim: feet };
}

export function centre(state: EnemyState): Point {
  return { x: state.x, y: state.y - ENEMY_SPECS[state.kind].height / 2 };
}

/** Advances one enemy. `target` is the centre of whoever it fights. */
export function step(
  state: EnemyState,
  target: Point | undefined,
  world: World,
  deltaMs: number,
): { state: EnemyState; attacks: Attack[] } {
  const spec = ENEMY_SPECS[state.kind];
  const timer = Math.max(0, state.timer - deltaMs);
  const seconds = deltaMs / 1000;

  switch (state.mode) {
    case "idle": {
      if (timer === 0 && target && sees(state, target)) {
        const facing = target.x < state.x ? -1 : 1;
        return only({ ...state, facing, mode: "windup", timer: spec.windupMs, aim: target });
      }
      return only(state.kind === "squire" ? walk({ ...state, timer }, PATROL * seconds, world).state : { ...state, timer });
    }
    case "windup":
      return timer > 0 ? only({ ...state, timer }) : attack(state);
    case "attack": {
      if (state.kind === "squire") {
        const moved = walk({ ...state, timer }, CHARGE * seconds, world);
        return only(moved.blocked || timer === 0 ? { ...moved.state, facing: state.facing, mode: "recover", timer: spec.restMs } : moved.state);
      }
      return only(dive({ ...state, timer }, seconds, world));
    }
    case "recover": {
      if (state.kind === "raven" && state.y > state.homeY) {
        return only({ ...state, y: Math.max(state.homeY, state.y - CLIMB * seconds) });
      }
      return only(timer === 0 || state.kind === "raven" ? { ...state, mode: "idle", timer: state.kind === "raven" ? spec.restMs : 0 } : { ...state, timer });
    }
  }
}

function only(state: EnemyState) {
  return { state, attacks: [] };
}

function sees(state: EnemyState, target: Point): boolean {
  const { x, y } = centre(state);
  if (Math.abs(target.x - x) > ENEMY_SPECS[state.kind].sight) return false;
  if (state.kind === "squire") return Math.abs(target.y - y) < SAME_HEIGHT;
  return state.kind !== "raven" || target.y > y;
}

function attack(state: EnemyState): { state: EnemyState; attacks: Attack[] } {
  const rested: EnemyState = { ...state, mode: "idle", timer: ENEMY_SPECS[state.kind].restMs };
  const from = centre(state);
  if (state.kind === "crossbow") return { state: rested, attacks: [bolt(from, state.aim)] };
  if (state.kind === "bomber") return { state: rested, attacks: [bomb({ x: from.x, y: from.y - 24 }, state.aim)] };
  return only({ ...state, mode: "attack", timer: state.kind === "squire" ? CHARGE_MS : DIVE_MS });
}

/** Moves along the floor. Turns back instead of entering a wall or a gap. */
function walk(state: EnemyState, distance: number, world: World): { state: EnemyState; blocked: boolean } {
  const x = state.x + state.facing * distance;
  const front = x + (state.facing * ENEMY_SPECS[state.kind].width) / 2;
  const blocked = world.solid(front, state.y - 8) || !world.supports(front, state.y + 2);
  return blocked
    ? { state: { ...state, facing: state.facing === 1 ? -1 : 1 }, blocked }
    : { state: { ...state, x }, blocked };
}

function dive(state: EnemyState, seconds: number, world: World): EnemyState {
  const from = centre(state);
  const distance = Math.hypot(state.aim.x - from.x, state.aim.y - from.y);
  const travel = DIVE * seconds;
  const x = state.x + ((state.aim.x - from.x) / (distance || 1)) * travel;
  const y = state.y + ((state.aim.y - from.y) / (distance || 1)) * travel;
  const done = distance <= travel || state.timer === 0 || world.solid(x, y);
  return done ? { ...state, mode: "recover", timer: 0 } : { ...state, x, y };
}

export function bolt(from: Point, to: Point): Attack {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return {
    look: "bolt", x: from.x, y: from.y, vx: Math.cos(angle) * BOLT_SPEED, vy: Math.sin(angle) * BOLT_SPEED,
    gravity: 0, damage: 4, range: 460, blastRadius: 0, pierces: false,
  };
}

/** Solves the throw so the bomb lands on `to` after a fixed flight. */
export function bomb(from: Point, to: Point): Attack {
  return {
    look: "bomb", x: from.x, y: from.y, vx: (to.x - from.x) / BOMB_FLIGHT,
    vy: (to.y - from.y) / BOMB_FLIGHT - (BOMB_GRAVITY * BOMB_FLIGHT) / 2,
    gravity: BOMB_GRAVITY, damage: 8, range: 1200, blastRadius: 44, pierces: false,
  };
}
