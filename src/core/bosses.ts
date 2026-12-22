import type { Facing } from "./aim.ts";
import { ARENA_WIDTH, type Arena } from "./boss.ts";
import type { Attack } from "./enemies.ts";
import type { Point } from "./vitals.ts";

export type BossKind = "bellringer";
type AttackName = "clapper" | "toll" | "doubleToll";

interface Phase {
  /** Begins under this share of the health. The first one is there from the start. */
  readonly below: number;
  readonly pace: number;
  readonly pattern: readonly AttackName[];
}

interface BossSpec {
  readonly name: string;
  readonly health: number;
  readonly size: { readonly width: number; readonly height: number };
  readonly speed: number;
  /** Distance to the player it looks for between attacks. */
  readonly distance: number;
  readonly phases: readonly [Phase, ...Phase[]];
}

/** The bosses after the Gatekeeper. */
export const BOSSES: Record<BossKind, BossSpec> = {
  bellringer: {
    name: "LA CAMPANERA", health: 200, size: { width: 44, height: 104 }, speed: 80, distance: 200,
    phases: [
      { below: 1, pace: 1, pattern: ["clapper", "clapper", "toll"] },
      { below: 0.5, pace: 1.3, pattern: ["clapper", "clapper", "doubleToll"] },
    ],
  },
};

export interface StageBossState {
  readonly kind: BossKind;
  readonly x: number;
  readonly health: number;
  readonly facing: Facing;
  readonly mode: "idle" | "windup" | "strike" | "open" | "defeated";
  readonly attack: AttackName;
  /** Throws done in the current strike. */
  readonly beat: number;
  readonly timer: number;
  /** Attacks done so far, to walk through the pattern. */
  readonly turn: number;
  /** Horizontal pixels moved in the last step. */
  readonly moved: number;
}

interface AttackSpec {
  /** Specials have their own pose and leave the boss exhausted. */
  readonly special: boolean;
  /** How many times it throws, and the time after each one. */
  readonly beats: number;
  readonly beatMs: number;
  readonly launch: (state: StageBossState, arena: Arena) => Attack[];
}

const ATTACKS: Record<AttackName, AttackSpec> = {
  clapper: { special: false, beats: 1, beatMs: 380, launch: wave },
  toll: { special: true, beats: 1, beatMs: 700, launch: rings },
  doubleToll: { special: true, beats: 2, beatMs: 1200, launch: rings },
};

const TIMES = { first: 1200, idle: 800, windup: 650, open: 1900 };
const POST = 110;
const MARGIN = 40;
const WAVE = { reach: 60, speed: 230 };
/** Two rings leave the bell at once and part on the way. No ring of a second toll may reach them, or there is no way through. */
const RINGS = { bell: 104, notes: 12, speeds: [170, 130], range: 400 };

export function spawnStageBoss(kind: BossKind, arena: Arena): StageBossState {
  return {
    kind, x: arena.left + ARENA_WIDTH - POST, health: BOSSES[kind].health, facing: -1,
    mode: "idle", attack: "clapper", beat: 0, timer: TIMES.first, turn: 0, moved: 0,
  };
}

/** `share` is the part of the health left, from 0 to 1. */
export function phaseAt(phases: BossSpec["phases"], share: number): Phase {
  return phases.findLast(({ below }) => share < below) ?? phases[0];
}

export function damageStageBoss(state: StageBossState, amount: number): StageBossState {
  if (state.mode === "defeated") return state;
  const health = Math.max(0, state.health - amount * (state.mode === "open" ? 2 : 1));
  return health === 0 ? { ...state, health, mode: "defeated", timer: 0, moved: 0 } : { ...state, health };
}

/** `player` is the centre of the body. */
export function stepStageBoss(
  state: StageBossState,
  player: Point,
  arena: Arena,
  deltaMs: number,
): { state: StageBossState; attacks: Attack[] } {
  if (state.mode === "defeated") return { state, attacks: [] };
  const spec = BOSSES[state.kind];
  const { pace, pattern } = phaseAt(spec.phases, state.health / spec.health);
  const timer = state.timer - deltaMs * pace;
  const { special, beats, beatMs, launch } = ATTACKS[state.attack];

  switch (state.mode) {
    case "idle": {
      const facing: Facing = player.x < state.x ? -1 : 1;
      if (timer <= 0) {
        const attack = pattern[state.turn % pattern.length] ?? state.attack;
        return only({ ...state, facing, attack, mode: "windup", timer: TIMES.windup, moved: 0 });
      }
      const gap = Math.abs(player.x - state.x) - spec.distance;
      const step = Math.abs(gap) < 12 ? 0 : (Math.sign(gap) * facing * spec.speed * pace * deltaMs) / 1000;
      const x = Math.min(arena.left + ARENA_WIDTH - MARGIN, Math.max(arena.left + MARGIN, state.x + step));
      return only({ ...state, x, moved: x - state.x, facing, timer });
    }
    case "windup":
      if (timer > 0) return only({ ...state, timer });
      return { state: { ...state, mode: "strike", beat: 1, timer: beatMs, turn: state.turn + 1 }, attacks: launch(state, arena) };
    case "strike":
      if (timer > 0) return only({ ...state, timer });
      if (state.beat < beats) return { state: { ...state, beat: state.beat + 1, timer: beatMs }, attacks: launch(state, arena) };
      return only({ ...state, mode: special ? "open" : "idle", timer: special ? TIMES.open : TIMES.idle });
    case "open":
      return only(timer > 0 ? { ...state, timer } : { ...state, mode: "idle", timer: TIMES.idle });
  }
}

/** `fight`: standing, wind-up, strike, special, exhausted. `move`: standing, three steps, defeated. */
export function stageBossPose(state: StageBossState, clock: number): { sheet: "fight" | "move"; frame: number } {
  switch (state.mode) {
    case "idle":
      return state.moved === 0 ? { sheet: "fight", frame: 0 } : { sheet: "move", frame: 1 + (Math.floor(clock / 140) % 3) };
    case "windup":
      return { sheet: "fight", frame: 1 };
    case "strike":
      return { sheet: "fight", frame: ATTACKS[state.attack].special ? 3 : 2 };
    case "open":
      return { sheet: "fight", frame: 4 };
    case "defeated":
      return { sheet: "move", frame: 4 };
  }
}

function only(state: StageBossState) {
  return { state, attacks: [] };
}

/** Low enough to jump over. */
function wave({ x, facing }: StageBossState, arena: Arena): Attack[] {
  return [{
    look: "wave", x: x + facing * WAVE.reach, y: arena.floor - 12, vx: facing * WAVE.speed, vy: 0,
    gravity: 0, damage: 0, range: ARENA_WIDTH, blastRadius: 0, pierces: false,
  }];
}

function rings({ x }: StageBossState, arena: Arena): Attack[] {
  return RINGS.speeds.flatMap((speed, ring) =>
    Array.from({ length: RINGS.notes }, (_, i) => {
      const angle = ((i + ring / 2) * 2 * Math.PI) / RINGS.notes;
      return {
        look: "sound" as const, x, y: arena.floor - RINGS.bell, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        gravity: 0, damage: 0, range: RINGS.range, blastRadius: 0, pierces: false,
      };
    }),
  );
}
