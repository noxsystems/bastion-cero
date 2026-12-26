import type { Facing } from "./aim.ts";
import { ARENA_WIDTH, type Arena } from "./boss.ts";
import { ATTACKS, within, type AttackName, type Lunge } from "./bosses/attacks.ts";
import { BOSSES, type BossKind, type Phase } from "./bosses/specs.ts";
import type { Attack } from "./enemies.ts";
import type { Point } from "./vitals.ts";

export { BOSSES, type BossKind } from "./bosses/specs.ts";

/** One body in the room. Only the Chimera has a second one. */
export interface BossBody {
  readonly beast?: "lion" | "goat";
  readonly x: number;
  /** Height above the floor during a leap. */
  readonly lift: number;
  readonly facing: Facing;
  /** Horizontal pixels moved in the last step. */
  readonly moved: number;
}

/** The body here is the one whose turn it is to attack. */
export interface StageBossState extends BossBody {
  readonly kind: BossKind;
  readonly health: number;
  readonly mode: "idle" | "windup" | "strike" | "open" | "defeated";
  readonly attack: AttackName;
  /** Throws or lunges done in the current attack. */
  readonly beat: number;
  readonly timer: number;
  /** Attacks done so far, to walk through the pattern. */
  readonly turn: number;
  /** The way of the body during a strike, if it moves. */
  readonly lunge?: Lunge & { readonly from: number };
  /** The body that waits for its turn. */
  readonly twin?: BossBody;
}

const TIMES = { first: 1200, idle: 800, windup: 650, open: 1900 };
const POST = 110;
/** Between a body and the wall. The hero does not fit there. */
const WALL_GAP = 18;
/** The waiting beast stays this much farther from the player. */
const TWIN_AWAY = 90;
const DROP_SPEED = 420;

export function spawnStageBoss(kind: BossKind, arena: Arena): StageBossState {
  // A wide body stands farther from the wall, so nobody is crushed behind it.
  const post = Math.max(POST, BOSSES[kind].size.width + 56);
  return {
    kind, x: arena.left + ARENA_WIDTH - post, lift: 0, health: BOSSES[kind].health, facing: -1,
    mode: "idle", attack: BOSSES[kind].phases[0].pattern[0] ?? "clapper", beat: 0, timer: TIMES.first, turn: 0, moved: 0,
  };
}

/** `share` is the part of the health left, from 0 to 1. */
export function phaseAt(phases: readonly [Phase, ...Phase[]], share: number): Phase {
  return phases.findLast(({ below }) => share < below) ?? phases[0];
}

function phaseOf({ kind, health }: StageBossState): Phase {
  return phaseAt(BOSSES[kind].phases, health / BOSSES[kind].health);
}

/** Hit boxes, with their centres. The first one belongs to whoever attacks. */
export function bodiesOf(state: StageBossState, arena: Arena): (Point & { width: number; height: number })[] {
  const { size, low = size, splitScale = 1 } = BOSSES[state.kind];
  const { twin } = state;
  const scale = twin ? splitScale : 1;
  const box = ({ x, lift }: BossBody, { width, height }: typeof size) =>
    ({ x, y: arena.floor - lift - (height * scale) / 2, width: width * scale, height: height * scale });
  const body = box(state, state.lunge ? low : size);
  return twin ? [body, box(twin, size)] : [body];
}

export function damageStageBoss(state: StageBossState, amount: number): StageBossState {
  if (state.mode === "defeated") return state;
  const health = Math.max(0, state.health - amount * weakness(state));
  return health === 0 ? { ...state, health, mode: "defeated", timer: 0, moved: 0, lunge: undefined } : { ...state, health };
}

/** Exhausted it takes double. The King guards himself at the end, except while his furnace is open. */
function weakness(state: StageBossState): number {
  if (state.mode === "open") return 2;
  const { sheet, frame } = stageBossPose(state, 0);
  return phaseOf(state).guarded && !(sheet === "fight" && frame === FURNACE) ? 0.5 : 1;
}

/** `player` is the centre of the body. */
export function stepStageBoss(
  state: StageBossState,
  player: Point,
  arena: Arena,
  deltaMs: number,
): { state: StageBossState; attacks: Attack[] } {
  if (state.mode === "defeated") return only(state.lift > 0 ? { ...state, lift: Math.max(0, state.lift - (DROP_SPEED * deltaMs) / 1000) } : state);
  const spec = BOSSES[state.kind];
  const { pace, pattern, split } = phaseOf(state);
  const timer = state.timer - deltaMs * pace;
  const { beats, beatMs, launch, lunge, land } = ATTACKS[state.attack];
  const reach = (spec.speed * pace * deltaMs) / 1000;
  const margin = marginOf(state);
  const twin = state.twin && state.mode !== "open" ? roam(state.twin, player, arena, spec.distance + TWIN_AWAY, reach, margin) : state.twin;

  switch (state.mode) {
    case "idle": {
      if (split && !state.twin) return only(divide(state));
      if (timer <= 0) {
        const turn = nextTurn(state, pattern);
        const attack = pattern[turn % pattern.length] ?? state.attack;
        return only({ ...state, twin, facing: towards(player, state), attack, turn, mode: "windup", beat: 0, timer: TIMES.windup, moved: 0 });
      }
      return only({ ...state, ...roam(state, player, arena, spec.distance, reach, margin), twin, timer });
    }
    case "windup": {
      if (timer > 0) return only({ ...state, twin, timer });
      const beat = state.beat + 1;
      const striking: StageBossState = { ...state, twin, mode: "strike", beat, timer: beatMs, turn: beat === 1 ? state.turn + 1 : state.turn };
      if (!lunge) return { state: striking, attacks: launch?.(striking, arena, player) ?? [] };
      const way = lunge(striking, arena, player);
      const to = within(way.to, arena, margin);
      // Cut short by a wall, it runs just as fast. A leap always takes the same time.
      const ms = way.height > 0 ? way.ms : (way.ms * Math.abs(to - state.x)) / Math.abs(way.to - state.x);
      return only({ ...striking, facing: to < state.x ? -1 : 1, timer: ms, lunge: { ...way, to, ms, from: state.x } });
    }
    case "strike": {
      if (timer > 0) return only({ ...state, ...(state.lunge && along(state, state.lunge, timer)), twin, timer });
      if (state.lunge) {
        const landed: StageBossState = { ...state, twin, x: state.lunge.to, lift: 0, moved: 0, lunge: undefined };
        // The blow of the fall is still part of the strike.
        if (land) return { state: { ...landed, timer: beatMs }, attacks: land(landed, arena, player) };
        return only(finish(landed, player));
      }
      if (!lunge && state.beat < beats) {
        const again: StageBossState = { ...state, twin, beat: state.beat + 1, timer: beatMs };
        return { state: again, attacks: launch?.(again, arena, player) ?? [] };
      }
      return only(finish({ ...state, twin }, player));
    }
    case "open":
      return only(timer > 0 ? { ...state, timer } : rest(state));
  }
}

/** A new phase brings another pattern, which may go on with the attack just done: that one is skipped. */
function nextTurn({ turn, attack }: StageBossState, pattern: Phase["pattern"]): number {
  return turn > 0 && pattern[turn % pattern.length] === attack ? turn + 1 : turn;
}

/** After a strike: the warning of the next lunge, exhaustion or rest. */
function finish(state: StageBossState, player: Point): StageBossState {
  const { tires, beats, beatMs } = ATTACKS[state.attack];
  if (state.beat < beats) return { ...state, facing: towards(player, state), mode: "windup", timer: beatMs };
  return tires ? { ...state, mode: "open", timer: TIMES.open } : rest(state);
}

interface Pose {
  readonly sheet: "fight" | "move" | "extra";
  readonly frame: number;
}

const EXHAUSTED = 4;
const FURNACE = 3;

/**
 * `fight`: standing, wind-up, strike, special, exhausted. `move`: standing, three steps, defeated.
 * `extra`: standing, and the wind-up and the strike of two attacks.
 */
export function stageBossPose(state: StageBossState, clock: number): Pose {
  const { sheet = "fight", poses: [windup, strike], land } = ATTACKS[state.attack];
  switch (state.mode) {
    case "idle":
      return walkPose(state, clock);
    case "windup":
      return { sheet, frame: windup };
    case "strike":
      // Down from a leap it lands as it crouched to jump.
      return { sheet, frame: land && !state.lunge ? windup : strike };
    case "open":
      return { sheet: "fight", frame: EXHAUSTED };
    case "defeated":
      return { sheet: "move", frame: 4 };
  }
}

/** The beast that waits only walks, but both share the exhaustion and the fall. */
export function twinPose(state: StageBossState, twin: BossBody, clock: number): Pose {
  return state.mode === "open" || state.mode === "defeated" ? stageBossPose(state, clock) : walkPose(twin, clock);
}

function walkPose({ moved }: BossBody, clock: number): Pose {
  return moved === 0 ? { sheet: "fight", frame: 0 } : { sheet: "move", frame: 1 + (Math.floor(clock / 140) % 3) };
}

/** The closest its centre gets to a wall. */
export function marginOf({ kind, twin }: Pick<StageBossState, "kind" | "twin">): number {
  const { size, splitScale = 1 } = BOSSES[kind];
  return (size.width * (twin ? splitScale : 1)) / 2 + WALL_GAP;
}

function only(state: StageBossState) {
  return { state, attacks: [] };
}

function towards(player: Point, { x }: BossBody): Facing {
  return player.x < x ? -1 : 1;
}

/** Walks to its distance from the player, always looking at them. */
function roam(body: BossBody, player: Point, arena: Arena, distance: number, reach: number, margin: number): BossBody {
  const facing = towards(player, body);
  const gap = Math.abs(player.x - body.x) - distance;
  const step = Math.abs(gap) < 12 ? 0 : Math.sign(gap) * facing * reach;
  const x = within(body.x + step, arena, margin);
  return { beast: body.beast, lift: 0, x, moved: x - body.x, facing };
}

/** Where the body is in a lunge. */
function along({ x }: BossBody, { from, to, ms, height }: NonNullable<StageBossState["lunge"]>, timer: number) {
  const done = 1 - timer / ms;
  const next = from + (to - from) * done;
  return { x: next, moved: next - x, lift: 4 * height * done * (1 - done) };
}

/** After an attack the turn goes to the other body, if there is one. */
function rest(state: StageBossState): StageBossState {
  const waiting: StageBossState = { ...state, mode: "idle", timer: TIMES.idle };
  if (!state.twin) return waiting;
  const { beast, x, lift, facing, moved } = state;
  return { ...waiting, ...state.twin, twin: { beast, x, lift, facing, moved } };
}

/** Both come out of the space of the whole one, so they never appear on top of the player. */
function divide(state: StageBossState): StageBossState {
  const { size, splitScale = 1 } = BOSSES[state.kind];
  const aside = (state.facing * size.width * (1 - splitScale)) / 2;
  const twin: BossBody = { beast: "goat", x: state.x - aside, lift: 0, facing: state.facing, moved: 0 };
  return { ...state, beast: "lion", x: state.x + aside, twin };
}
