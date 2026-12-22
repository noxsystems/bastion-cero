/** What the tests of the bosses share. The game never imports it. */
import { ARENA_WIDTH } from "../boss.ts";
import { ATTACK_RADIUS, fly, isSpent, lookOf, takeOff, type Attack, type Flight } from "../enemies.ts";
import { BOSSES, bodiesOf, spawnStageBoss, stepStageBoss, type BossKind, type StageBossState } from "../bosses.ts";

export const STEP_MS = 32;
export const arena = { left: 1000, floor: 320 };
export const KINDS = Object.keys(BOSSES) as BossKind[];

export interface Moment {
  readonly state: StageBossState;
  readonly attacks: Attack[];
}

/** One fight against a player who stands still. */
export function fight(kind: BossKind, playerX: number, ms: number, from: Partial<StageBossState> = {}, stepMs = STEP_MS): Moment[] {
  let state: StageBossState = { ...spawnStageBoss(kind, arena), ...from };
  const trail: Moment[] = [];
  for (let t = 0; t < ms; t += stepMs) {
    const next = stepStageBoss(state, { x: playerX, y: 292 }, arena, stepMs);
    state = next.state;
    trail.push(next);
  }
  return trail;
}

/** Each mode the boss goes through, once. */
export function changes(trail: readonly Moment[]): StageBossState[] {
  return trail.map(({ state }) => state).filter((state, i, all) => state.mode !== all[i - 1]?.mode);
}

export function phaseHealths(kind: BossKind): { below: number; health: number }[] {
  return BOSSES[kind].phases.map(({ below }) => ({ below, health: BOSSES[kind].health * below - 1 }));
}

/** The slowest hero, as PlayScene moves it. */
export const HERO = { width: 24, height: 56, stride: (188 * STEP_MS) / 1000, up: 430, gravity: 1100 };
export const LEFT = arena.left + HERO.width / 2;
export const COLUMNS = Math.floor((ARENA_WIDTH - HERO.width) / HERO.stride);
/** Height of the feet in each step of a full jump, with a part of the usual gravity. The first one is standing. */
export function jumpArc(share = 1): number[] {
  const gravity = HERO.gravity * share;
  return Array.from({ length: Math.ceil((2 * HERO.up) / gravity / (STEP_MS / 1000)) }, (_, i) => {
    const t = (i * STEP_MS) / 1000;
    return HERO.up * t - (gravity * t * t) / 2;
  });
}
export const JUMP = jumpArc();

/** Room to spare: nobody dodges to the exact pixel. */
const SPARE = 4;
/** The top of the head in the highest jump of the campaign, the one of the observatory. */
const HIGHEST = arena.floor - Math.max(...jumpArc(0.5)) - HERO.height;

export interface Flying {
  readonly attack: Attack;
  readonly flight: Flight;
  /** Blows up in this step. */
  readonly blast: boolean;
}

/** Everything in the air or on the floor, one step later. */
export function flyAll(flying: readonly Flying[], thrown: readonly Attack[], stepMs = STEP_MS): Flying[] {
  return [...flying.filter(({ blast }) => !blast), ...thrown.map((attack) => ({ attack, flight: takeOff(attack), blast: false }))]
    .map(({ attack, flight }) => {
      const next = fly(attack, flight, stepMs / 1000);
      return { attack, flight: next, blast: attack.blastRadius > 0 && next.y >= arena.floor };
    })
    .filter(({ attack, flight, blast }) => blast || (flight.y < arena.floor && !isSpent(attack, flight)));
}

/** Says who is touched by the boss or by an attack. `x` and `feet` place the hero. */
export function danger(state: StageBossState, flying: readonly Flying[]): (x: number, feet: number) => boolean {
  const near = flying.filter(({ flight }) => flight.y > HIGHEST - 40);
  const bodies = bodiesOf(state, arena);
  return (x, feet) => {
    const y = feet - HERO.height / 2;
    return (
      bodies.some((body) => Math.abs(x - body.x) < (HERO.width + body.width) / 2 && Math.abs(y - body.y) < (HERO.height + body.height) / 2) ||
      near.some(({ attack, flight, blast }) => {
        const dx = Math.max(Math.abs(flight.x - x) - HERO.width / 2, 0);
        const dy = Math.max(Math.abs(flight.y - y) - HERO.height / 2, 0);
        return Math.hypot(dx, dy) <= (blast ? attack.blastRadius : ATTACK_RADIUS[lookOf(attack, flight)]) + SPARE;
      })
    );
  };
}

/** Every step a hero can take from one place: walk or stand, and start a jump when on the floor. */
export function moves(column: number, air: number, arc: readonly number[] = JUMP): [column: number, air: number][] {
  return [0, -1, 1]
    .filter((walk) => column + walk >= 0 && column + walk <= COLUMNS)
    .flatMap((walk) => (air > 0 ? [(air + 1) % arc.length] : [0, 1]).map((step): [number, number] => [column + walk, step]));
}
