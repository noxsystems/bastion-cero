import type { Facing } from "./aim.ts";
import type { Attack } from "./enemies.ts";
import type { Point } from "./vitals.ts";

export const BOSS_HEALTH = 200;
export const BOSS_SIZE = { width: 96, height: 176 };
/** One screen: the camera stays still during the fight. */
export const ARENA_WIDTH = 640;

export interface Arena {
  readonly left: number;
  readonly floor: number;
}

type BossAttack = "slam" | "rocks" | "leap";

export interface BossState {
  readonly x: number;
  /** Height above the floor during a leap. */
  readonly lift: number;
  readonly leapFrom: number;
  readonly health: number;
  readonly facing: Facing;
  readonly mode: "idle" | "windup" | "strike" | "open" | "defeated";
  readonly attack: BossAttack;
  readonly timer: number;
  /** Attacks done so far, to walk through the pattern. */
  readonly turn: number;
}

const CALM: readonly BossAttack[] = ["slam", "rocks"];
const ANGRY: readonly BossAttack[] = ["slam", "leap", "rocks"];
const TIMES = { idle: 900, windup: 750, strike: 350, open: 1900 };
const ANGRY_PACE = 1.35;
const LEAP_MS = 1300;
const LEAP_HEIGHT = 190;
/** Where he stands, measured from either end of the arena. */
const POST = 110;
const WAVE_SPEED = 230;
const ROCKS = 5;

export function spawnBoss(arena: Arena): BossState {
  const x = arena.left + ARENA_WIDTH - POST;
  return {
    x, lift: 0, leapFrom: x, health: BOSS_HEALTH, facing: -1,
    mode: "idle", attack: "slam", timer: 1200, turn: 0,
  };
}

export function isAngry({ health }: BossState): boolean {
  return health < BOSS_HEALTH / 2;
}

export function damageBoss(state: BossState, amount: number): BossState {
  if (state.mode === "defeated") return state;
  const health = Math.max(0, state.health - amount * (state.mode === "open" ? 2 : 0.5));
  return health === 0 ? { ...state, health, mode: "defeated", timer: 0 } : { ...state, health };
}

export function stepBoss(
  state: BossState,
  player: Point,
  arena: Arena,
  deltaMs: number,
): { state: BossState; attacks: Attack[] } {
  if (state.mode === "defeated") return { state, attacks: [] };
  const pace = isAngry(state) ? ANGRY_PACE : 1;
  const timer = state.timer - deltaMs * pace;

  if (state.mode === "strike" && state.attack === "leap") return leap(state, arena, timer);
  if (timer > 0) return { state: { ...state, timer }, attacks: [] };

  switch (state.mode) {
    case "idle": {
      const pattern = isAngry(state) ? ANGRY : CALM;
      const attack = pattern[state.turn % pattern.length] ?? "slam";
      const facing = player.x < state.x ? -1 : 1;
      return { state: { ...state, facing, attack, mode: "windup", timer: TIMES.windup }, attacks: [] };
    }
    case "windup": {
      const timer = state.attack === "leap" ? LEAP_MS : TIMES.strike;
      const attacks = state.attack === "slam" ? [wave(state.x, state.facing, arena)] : state.attack === "rocks" ? rocks(player, arena) : [];
      return { state: { ...state, mode: "strike", timer, leapFrom: state.x, turn: state.turn + 1 }, attacks };
    }
    case "strike":
      return { state: { ...state, mode: "open", timer: TIMES.open }, attacks: [] };
    case "open":
      return { state: { ...state, mode: "idle", timer: TIMES.idle }, attacks: [] };
  }
}

/** Crosses to his other post in an arc, so there is room to run under him. */
function leap(state: BossState, arena: Arena, timer: number): { state: BossState; attacks: Attack[] } {
  const left = arena.left + POST;
  const right = arena.left + ARENA_WIDTH - POST;
  const target = state.leapFrom > (left + right) / 2 ? left : right;
  if (timer <= 0) {
    const landed: BossState = { ...state, x: target, lift: 0, mode: "open", timer: TIMES.open };
    return { state: landed, attacks: [wave(target, -1, arena), wave(target, 1, arena)] };
  }
  const progress = 1 - timer / LEAP_MS;
  const x = state.leapFrom + (target - state.leapFrom) * progress;
  return { state: { ...state, x, lift: LEAP_HEIGHT * 4 * progress * (1 - progress), timer }, attacks: [] };
}

function wave(from: number, direction: Facing, arena: Arena): Attack {
  return {
    look: "wave", x: from + direction * 60, y: arena.floor - 12, vx: direction * WAVE_SPEED, vy: 0,
    gravity: 0, damage: 0, range: ARENA_WIDTH, blastRadius: 0, pierces: false,
  };
}

/** One rock over the player and the rest spread over the arena. */
function rocks(player: Point, arena: Arena): Attack[] {
  const spread = Array.from({ length: ROCKS - 1 }, (_, i) => arena.left + ((i + 0.5) * ARENA_WIDTH) / (ROCKS - 1));
  const over = Math.min(arena.left + ARENA_WIDTH - 20, Math.max(arena.left + 20, player.x));
  return [over, ...spread].map((x, i) => ({
    look: "rock" as const, x, y: 12 - i * 26, vx: 0, vy: 40,
    gravity: 420, damage: 0, range: 900, blastRadius: 0, pierces: false,
  }));
}
