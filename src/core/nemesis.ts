import type { Facing } from "./aim.ts";
import { ARENA_WIDTH, type Arena } from "./boss.ts";
import { bomb, type Attack } from "./enemies.ts";
import type { Point } from "./vitals.ts";
import type { Hero } from "./weapons.ts";

export type NemesisKind = "cenit" | "ferula" | "argos";

interface NemesisSpec {
  readonly kind: NemesisKind;
  readonly name: string;
  readonly health: number;
  /** Distance to the player it looks for between attacks. */
  readonly distance: number;
  readonly speed: number;
}

/** Each hero meets the opposite of what they are. */
export const NEMESES: Record<Hero, NemesisSpec> = {
  sunrev: { kind: "cenit", name: "CENIT", health: 110, distance: 230, speed: 110 },
  magda: { kind: "ferula", name: "DOCTOR FÉRULA", health: 110, distance: 130, speed: 90 },
  sibila: { kind: "argos", name: "ARGOS", health: 80, distance: 300, speed: 130 },
};

export interface NemesisState {
  readonly hero: Hero;
  readonly x: number;
  readonly health: number;
  readonly facing: Facing;
  readonly mode: "idle" | "windup" | "strike" | "open" | "defeated";
  readonly attack: "main" | "special";
  readonly timer: number;
  readonly turn: number;
  /** Horizontal pixels moved in the last step. */
  readonly moved: number;
}

const PATTERN = ["main", "main", "special"] as const;
const TIMES = { idle: 750, windup: 560, open: 1700 };
const STRIKE_MS: Record<NemesisKind, number> = { cenit: 620, ferula: 380, argos: 260 };
const LUNGE: Partial<Record<NemesisKind, number>> = { cenit: 470, ferula: 330 };
const ANGRY_PACE = 1.3;
const MARGIN = 40;
const BOX = { width: 30, height: 70, low: 42 };
const CHEST = 44;
const RAYS = 4;
const ARROW = { speed: 360, fan: 11 };
const DRINK = 8;

export function spawnNemesis(hero: Hero, arena: Arena): NemesisState {
  return {
    hero, x: arena.left + ARENA_WIDTH - 130, health: NEMESES[hero].health, facing: -1,
    mode: "idle", attack: "main", timer: 1000, turn: 0, moved: 0,
  };
}

/** Lunges are low, so there is always room to jump over them. */
export function nemesisBox({ mode, attack }: NemesisState): { width: number; height: number } {
  const low = mode === "open" || (mode === "strike" && attack === "main");
  return { width: BOX.width, height: low ? BOX.low : BOX.height };
}

export function damageNemesis(state: NemesisState, amount: number): NemesisState {
  if (state.mode === "defeated") return state;
  const health = Math.max(0, state.health - amount * (state.mode === "open" ? 2 : 1));
  return health === 0 ? { ...state, health, mode: "defeated", timer: 0, moved: 0 } : { ...state, health };
}

/** `player` is the centre of the body. */
export function stepNemesis(
  state: NemesisState,
  player: Point,
  arena: Arena,
  deltaMs: number,
): { state: NemesisState; attacks: Attack[] } {
  if (state.mode === "defeated") return { state, attacks: [] };
  const spec = NEMESES[state.hero];
  const pace = state.health < spec.health / 2 ? ANGRY_PACE : 1;
  const timer = state.timer - deltaMs * pace;
  const seconds = deltaMs / 1000;
  const towards: Facing = player.x < state.x ? -1 : 1;

  switch (state.mode) {
    case "idle": {
      if (timer <= 0) {
        const attack = PATTERN[state.turn % PATTERN.length] ?? "main";
        return only({ ...state, facing: towards, attack, mode: "windup", timer: TIMES.windup, moved: 0 });
      }
      const gap = Math.abs(player.x - state.x) - spec.distance;
      const step = Math.abs(gap) < 12 ? 0 : Math.sign(gap) * towards * spec.speed * pace * seconds;
      return only({ ...move(state, step, arena), facing: towards, timer });
    }
    case "windup": {
      if (timer > 0) return only({ ...state, timer });
      const striking: NemesisState = { ...state, mode: "strike", timer: STRIKE_MS[spec.kind], turn: state.turn + 1 };
      return state.attack === "main" ? { state: striking, attacks: spec.kind === "argos" ? fan(striking, player, arena, 3) : [] } : special(striking, player, arena);
    }
    case "strike": {
      if (timer <= 0) {
        const tired = state.attack === "special";
        return only({ ...state, mode: tired ? "open" : "idle", timer: tired ? TIMES.open : TIMES.idle, moved: 0 });
      }
      const lunge = state.attack === "main" ? (LUNGE[spec.kind] ?? 0) : 0;
      return only({ ...move(state, state.facing * lunge * pace * seconds, arena), timer });
    }
    case "open":
      return only(timer <= 0 ? { ...state, mode: "idle", timer: TIMES.idle } : { ...state, timer });
  }
}

export function nemesisPose({ hero, mode, attack, moved }: NemesisState, clock: number): { sheet: "fight" | "move"; frame: number } {
  switch (mode) {
    case "idle":
      return moved === 0 ? { sheet: "fight", frame: 0 } : { sheet: "move", frame: 1 + (Math.floor(clock / 130) % 3) };
    case "windup":
      return { sheet: "fight", frame: attack === "main" ? 1 : 3 };
    case "strike":
      // Only Cenit keeps the raised lance; the others let go of what they threw.
      return { sheet: "fight", frame: attack === "special" && hero === "sunrev" ? 3 : 2 };
    case "open":
      return { sheet: "fight", frame: 4 };
    case "defeated":
      return { sheet: "move", frame: 4 };
  }
}

function only(state: NemesisState) {
  return { state, attacks: [] };
}

function move(state: NemesisState, by: number, arena: Arena): NemesisState {
  const x = Math.min(arena.left + ARENA_WIDTH - MARGIN, Math.max(arena.left + MARGIN, state.x + by));
  return { ...state, x, moved: x - state.x };
}

function special(state: NemesisState, player: Point, arena: Arena): { state: NemesisState; attacks: Attack[] } {
  switch (NEMESES[state.hero].kind) {
    case "cenit":
      return { state, attacks: rays(player, arena) };
    case "ferula": {
      const health = Math.min(NEMESES[state.hero].health, state.health + DRINK);
      const hand = { x: state.x, y: arena.floor - 70 };
      const attacks = [-95, 0, 95].map((aside) => ({ ...bomb(hand, { x: player.x + aside, y: arena.floor - 4 }), look: "flask" as const }));
      return { state: { ...state, health }, attacks };
    }
    case "argos": {
      const far = player.x > arena.left + ARENA_WIDTH / 2 ? arena.left + 70 : arena.left + ARENA_WIDTH - 70;
      const there: NemesisState = { ...state, x: far, facing: player.x < far ? -1 : 1 };
      return { state: there, attacks: fan(there, player, arena, 5) };
    }
  }
}

/** One over the player and the rest spread over the arena. */
function rays(player: Point, arena: Arena): Attack[] {
  const over = Math.min(arena.left + ARENA_WIDTH - 20, Math.max(arena.left + 20, player.x));
  const spread = Array.from({ length: RAYS }, (_, i) => arena.left + ((i + 0.5) * ARENA_WIDTH) / RAYS);
  return [over, ...spread].map((x, i) => ({
    look: "ray" as const, x, y: 10 - i * 24, vx: 0, vy: 120,
    gravity: 420, damage: 0, range: 900, blastRadius: 0, pierces: false,
  }));
}

function fan(state: NemesisState, player: Point, arena: Arena, count: number): Attack[] {
  const from = { x: state.x + state.facing * 20, y: arena.floor - CHEST };
  const straight = Math.atan2(player.y - from.y, player.x - from.x);
  return Array.from({ length: count }, (_, i) => {
    const angle = straight + ((i - (count - 1) / 2) * ARROW.fan * Math.PI) / 180;
    return {
      look: "arrow" as const, x: from.x, y: from.y, vx: Math.cos(angle) * ARROW.speed, vy: Math.sin(angle) * ARROW.speed,
      gravity: 0, damage: 0, range: 800, blastRadius: 0, pierces: false,
    };
  });
}
