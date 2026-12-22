import type { Facing } from "./aim.ts";
import { TILE } from "./level.ts";
import type { Point } from "./vitals.ts";

export const ENEMY_KINDS = ["squire", "crossbow", "raven", "bomber", "lookout"] as const;
export type EnemyKind = (typeof ENEMY_KINDS)[number];

export interface World {
  solid(x: number, y: number): boolean;
  /** Solid ground or a one-way platform. */
  supports(x: number, y: number): boolean;
}

/** Something thrown by an enemy, or by one of Sunrev's shadows. */
export interface Attack {
  readonly look: "bolt" | "feather" | "bomb" | "charge" | "wave" | "rock" | "ray" | "flask" | "arrow" | "sound" | "axe" | "hand" | "icicle" | "ember" | "puddle" | "sphere";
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
  /** Hangs out of sight for a while, over a mark on the floor that tells where it will fall. */
  readonly mark?: { readonly ms: number; readonly floor: number };
  /** Instead of breaking on the floor it stays there, still or sliding. */
  readonly landing?: { readonly look: Attack["look"]; readonly y: number; readonly vx: number; readonly ms: number };
  /** Turns around a point while it moves away from it. `flat` squashes the ring; `range` is how far it opens. */
  readonly orbit?: { readonly x: number; readonly y: number; readonly angle: number; readonly spin: number; readonly open: number; readonly flat: number };
}

/** Hit radius of each attack, whatever its picture measures. */
export const ATTACK_RADIUS: Record<Attack["look"], number> = {
  bolt: 2, feather: 3, bomb: 6, charge: 14, wave: 12, rock: 11, ray: 8, flask: 7, arrow: 3, sound: 8, axe: 8,
  hand: 16, icicle: 8, ember: 6, puddle: 20, sphere: 8,
};

/** Where an attack is on its way. */
export interface Flight {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly travelled: number;
  readonly ms: number;
  /** When it reached the floor, if it stays there. */
  readonly landedAt?: number;
}

export function takeOff({ x, y, vx, vy }: Attack): Flight {
  return { x, y, vx, vy, travelled: 0, ms: 0 };
}

/** Still over its mark. */
export function isHanging({ mark }: Attack, { ms }: Flight): boolean {
  return mark !== undefined && ms <= mark.ms;
}

export function lookOf({ look, landing }: Attack, { landedAt }: Flight): Attack["look"] {
  return landing && landedAt !== undefined ? landing.look : look;
}

export function isSpent({ range, landing }: Attack, { travelled, ms, landedAt }: Flight): boolean {
  return landing && landedAt !== undefined ? ms - landedAt >= landing.ms : travelled >= range;
}

/** Advances an attack. Walls and whoever it hits are up to the caller. */
export function fly(attack: Attack, flight: Flight, seconds: number): Flight {
  const { landing, orbit } = attack;
  const ms = flight.ms + seconds * 1000;
  if (isHanging(attack, { ...flight, ms })) return { ...flight, ms };
  if (orbit) {
    const travelled = flight.travelled + orbit.open * seconds;
    const angle = orbit.angle + (orbit.spin * ms) / 1000;
    return { ...flight, ms, travelled, x: orbit.x + Math.cos(angle) * travelled, y: orbit.y + Math.sin(angle) * travelled * orbit.flat };
  }
  if (landing && flight.landedAt !== undefined) return { ...flight, ms, x: flight.x + landing.vx * seconds };
  const vy = flight.vy + attack.gravity * seconds;
  const next = {
    x: flight.x + flight.vx * seconds, y: flight.y + vy * seconds, vx: flight.vx, vy,
    travelled: flight.travelled + Math.hypot(flight.vx, vy) * seconds, ms,
  };
  return landing && vy > 0 && next.y >= landing.y ? { ...next, y: landing.y, vx: landing.vx, vy: 0, landedAt: ms } : next;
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
  /** Fall speed. Only squires leave the ground. */
  readonly vy: number;
  /** Horizontal pixels moved in the last step. */
  readonly moved: number;
  /** Side of the player where a raven hovers. */
  readonly side: Facing;
  /** It fights from a window and ducks behind it between attacks. */
  readonly window: boolean;
}

interface EnemySpec {
  readonly width: number;
  readonly height: number;
  readonly health: number;
  readonly sight: number;
  readonly windupMs: number;
  readonly restMs: number;
}

/** `exposedMs` is how long a lookout stays in sight after its throw. */
export const ENEMY_SPECS: Record<EnemyKind, EnemySpec> & { readonly lookout: { readonly exposedMs: number } } = {
  squire: { width: 28, height: 52, health: 8, sight: 200, windupMs: 300, restMs: 600 },
  crossbow: { width: 26, height: 52, health: 6, sight: 340, windupMs: 400, restMs: 1400 },
  raven: { width: 34, height: 24, health: 5, sight: 180, windupMs: 250, restMs: 1200 },
  bomber: { width: 34, height: 56, health: 10, sight: 300, windupMs: 500, restMs: 2200 },
  lookout: { width: 28, height: 52, health: 6, sight: 300, windupMs: 600, restMs: 1300, exposedMs: 900 },
};

const SAME_HEIGHT = 48;
/** Distance at which enemies start following the player, before attacking. */
const NOTICE = 420;
const CHASE = 100;
const LEAP = { speed: 155, up: 430, gravity: 1100 };
const HOVER = { offset: 120, speed: 150 };
/** Shooters keep the player between these distances. */
const RANGE: Partial<Record<EnemyKind, { near: number; far: number; speed: number }>> = {
  crossbow: { near: 120, far: 240, speed: 65 },
  bomber: { near: 150, far: 260, speed: 42 },
};
const PATROL = 50;
const CHARGE = 260;
const CHARGE_MS = 700;
const DIVE = 300;
const DIVE_MS = 900;
const CLIMB = 120;
const BOLT_SPEED = 320;
const THROW_GRAVITY = 700;
const BOMB_FLIGHT = 0.9;
const AXE_FLIGHT = 0.8;
/** A lookout does not lean out onto someone standing right in front of its window. */
const IN_FRONT = 44;

export function spawnEnemy(kind: EnemyKind, feet: Point, summoned = false): EnemyState {
  const window = kind === "lookout" && !summoned;
  return { window, kind, x: feet.x, y: feet.y, homeY: feet.y, facing: -1, mode: "idle", timer: 0, aim: feet, vy: 0, moved: 0, side: 1 };
}

/** Behind its window it is out of the fight: nothing hits it, aims at it or is hurt by it. */
export function hides(state: EnemyState): boolean {
  return state.window && state.mode === "idle";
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
  if (state.kind === "squire" && !grounded(state, world)) return only(airborne({ ...state, timer }, seconds, world));

  switch (state.mode) {
    case "idle": {
      if (timer === 0 && target && sees(state, target)) {
        const facing = target.x < state.x ? -1 : 1;
        return only({ ...state, facing, mode: "windup", timer: spec.windupMs, aim: target });
      }
      return only(roam({ ...state, timer, moved: 0 }, target, seconds, world));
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
      if (state.window && timer === 0) return only({ ...state, mode: "idle", timer: spec.restMs });
      return only(timer === 0 || state.kind === "raven" ? { ...state, mode: "idle", timer: state.kind === "raven" ? spec.restMs : 0, side: state.side === 1 ? -1 : 1 } : { ...state, timer });
    }
  }
}

function only(state: EnemyState) {
  return { state, attacks: [] };
}

/** Whether the target is close enough, and at the right height, to attack it. */
export function sees(state: EnemyState, target: Point): boolean {
  const { x, y } = centre(state);
  if (Math.abs(target.x - x) > ENEMY_SPECS[state.kind].sight) return false;
  if (state.window && Math.abs(target.x - x) < IN_FRONT && Math.abs(target.y - y) < SAME_HEIGHT) return false;
  if (state.kind === "squire") return Math.abs(target.y - y) < SAME_HEIGHT;
  return state.kind !== "raven" || target.y > y;
}

function attack(state: EnemyState): { state: EnemyState; attacks: Attack[] } {
  const rested: EnemyState = { ...state, mode: "idle", timer: ENEMY_SPECS[state.kind].restMs };
  const from = centre(state);
  if (state.kind === "crossbow") return { state: rested, attacks: [bolt(from, state.aim)] };
  if (state.kind === "bomber") return { state: rested, attacks: [bomb({ x: from.x, y: from.y - 24 }, state.aim)] };
  if (state.kind === "lookout") {
    return { state: { ...state, mode: "recover", timer: ENEMY_SPECS.lookout.exposedMs }, attacks: [axe({ x: from.x, y: from.y - 20 }, state.aim)] };
  }
  return only({ ...state, mode: "attack", timer: state.kind === "squire" ? CHARGE_MS : DIVE_MS });
}

function grounded(state: EnemyState, world: World): boolean {
  return state.vy >= 0 && world.supports(state.x, state.y + 1);
}

/** What each enemy does between attacks. */
function roam(state: EnemyState, target: Point | undefined, seconds: number, world: World): EnemyState {
  const { x, y } = centre(state);
  const distance = target ? target.x - x : 0;
  if (!target || Math.abs(distance) > NOTICE) {
    return state.kind === "squire" ? walk(state, PATROL * seconds, world).state : state;
  }
  const facing: Facing = distance < 0 ? -1 : 1;
  const turned = { ...state, facing };

  if (state.kind === "squire") {
    // Standing under or over the player, there is nowhere to run.
    if (Math.abs(distance) < 16) return turned;
    const { state: next, blocked } = walk(turned, CHASE * seconds, world);
    return blocked ? { ...turned, vy: -LEAP.up, y: state.y - 1 } : next;
  }
  if (state.kind === "raven") {
    const goal = target.x + state.side * HOVER.offset;
    const moved = Math.max(-HOVER.speed * seconds, Math.min(HOVER.speed * seconds, goal - x));
    return target.y > y ? { ...turned, x: state.x + moved, moved } : turned;
  }
  const range = RANGE[state.kind];
  if (!range) return turned;
  const away = Math.abs(distance);
  const direction = away < range.near ? -facing : away > range.far ? facing : 0;
  const { state: next, blocked } = walk({ ...state, facing: direction < 0 ? -1 : 1 }, Math.abs(direction) * range.speed * seconds, world);
  return blocked || direction === 0 ? turned : { ...next, facing };
}

/** A jump or a fall. Walls stop the advance until the squire clears them. */
function airborne(state: EnemyState, seconds: number, world: World): EnemyState {
  const vy = Math.min(620, state.vy + LEAP.gravity * seconds);
  const y = state.y + vy * seconds;
  const ahead = state.x + state.facing * LEAP.speed * seconds;
  const front = ahead + (state.facing * ENEMY_SPECS[state.kind].width) / 2;
  const x = world.solid(front, y - 4) ? state.x : ahead;
  const landing = Math.floor(y / TILE) * TILE;
  // Crossing the top of a tile while falling means landing on it.
  if (vy > 0 && landing > state.y - 1 && world.supports(x, landing + 1)) return { ...state, x, y: landing, vy: 0, moved: x - state.x };
  return { ...state, x, y, vy, moved: x - state.x };
}

/** Moves along the floor. Turns back instead of entering a wall or a gap. */
function walk(state: EnemyState, distance: number, world: World): { state: EnemyState; blocked: boolean } {
  const x = state.x + state.facing * distance;
  const front = x + (state.facing * ENEMY_SPECS[state.kind].width) / 2;
  const blocked = world.solid(front, state.y - 8) || !world.supports(front, state.y + 2);
  return blocked
    ? { state: { ...state, facing: state.facing === 1 ? -1 : 1 }, blocked }
    : { state: { ...state, x, moved: x - state.x }, blocked };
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
    gravity: 0, damage: 4, range: 800, blastRadius: 0, pierces: false,
  };
}

/** Solves the throw so it reaches `to` after a fixed flight. */
function lob(from: Point, to: Point, flight: number) {
  return { x: from.x, y: from.y, vx: (to.x - from.x) / flight, vy: (to.y - from.y) / flight - (THROW_GRAVITY * flight) / 2, gravity: THROW_GRAVITY };
}

export function bomb(from: Point, to: Point): Attack {
  return { look: "bomb", ...lob(from, to, BOMB_FLIGHT), damage: 8, range: 1200, blastRadius: 44, pierces: false };
}

export function axe(from: Point, to: Point): Attack {
  return { look: "axe", ...lob(from, to, AXE_FLIGHT), damage: 8, range: 1200, blastRadius: 0, pierces: false };
}
