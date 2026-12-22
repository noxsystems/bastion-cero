import { ARENA_WIDTH, type Arena } from "../boss.ts";
import type { StageBossState } from "../bosses.ts";
import { bomb, type Attack } from "../enemies.ts";
import type { Point } from "../vitals.ts";

export type AttackName =
  | "clapper" | "toll" | "doubleToll"
  | "crush" | "tripleCrush" | "clap"
  | "axe" | "volley" | "cannon" | "longCannon"
  | "charge" | "doubleCharge"
  | "halberd" | "icicles" | "doubleIcicles"
  | "hammer" | "doubleHammer" | "pour"
  | "pounce" | "rush" | "doublePounce"
  | "orbit" | "barrage" | "longBarrage"
  | "scepter" | "bolts" | "decree" | "fireFan" | "rays";

/** Where the body itself goes, and how high in the middle of the way. */
export interface Lunge {
  readonly to: number;
  readonly height: number;
  readonly ms: number;
}

export interface AttackSpec {
  /** Frames of the `fight` sheet for the warning and the strike. */
  readonly poses: readonly [windup: number, strike: number];
  /** Leaves the boss exhausted. */
  readonly tires: boolean;
  /** How many times it throws or lunges. */
  readonly beats: number;
  /** Time after each throw or, between two lunges, the warning of the next one. */
  readonly beatMs: number;
  readonly launch?: (state: StageBossState, arena: Arena, player: Point) => Attack[];
  readonly lunge?: (state: StageBossState, arena: Arena, player: Point) => Lunge;
}

const SWING = [1, 2] as const;
const SPECIAL = [1, 3] as const;

export const ATTACKS: Record<AttackName, AttackSpec> = {
  clapper: { poses: SWING, tires: false, beats: 1, beatMs: 380, launch: wave },
  toll: { poses: SPECIAL, tires: true, beats: 1, beatMs: 700, launch: rings },
  doubleToll: { poses: SPECIAL, tires: true, beats: 2, beatMs: 1200, launch: rings },

  crush: { poses: SPECIAL, tires: false, beats: 1, beatMs: 1250, launch: crush },
  tripleCrush: { poses: SPECIAL, tires: false, beats: 3, beatMs: 850, launch: crush },
  clap: { poses: SWING, tires: true, beats: 1, beatMs: 1900, launch: clap },

  axe: { poses: SWING, tires: false, beats: 1, beatMs: 380, launch: wave },
  volley: { poses: SPECIAL, tires: false, beats: 1, beatMs: 420, launch: (state, arena, player) => fan(state, arena, player, BOLTS) },
  cannon: { poses: [3, 3], tires: true, beats: 3, beatMs: 480, launch: cannonball },
  longCannon: { poses: [3, 3], tires: true, beats: 5, beatMs: 480, launch: cannonball },

  charge: { poses: SWING, tires: false, beats: 1, beatMs: 600, lunge: charge },
  doubleCharge: { poses: [3, 2], tires: true, beats: 2, beatMs: 600, lunge: charge },

  halberd: { poses: SWING, tires: false, beats: 1, beatMs: 380, launch: wave },
  icicles: { poses: SPECIAL, tires: true, beats: 1, beatMs: 1300, launch: icicles },
  doubleIcicles: { poses: SPECIAL, tires: true, beats: 2, beatMs: 1000, launch: icicles },

  hammer: { poses: SWING, tires: false, beats: 1, beatMs: 420, launch: waves },
  doubleHammer: { poses: SWING, tires: false, beats: 2, beatMs: 1100, launch: waves },
  pour: { poses: SPECIAL, tires: true, beats: 1, beatMs: 1000, launch: pour },

  pounce: { poses: SWING, tires: false, beats: 1, beatMs: 600, lunge: pounce },
  rush: { poses: [3, 2], tires: false, beats: 1, beatMs: 600, lunge: rush },
  doublePounce: { poses: SWING, tires: true, beats: 2, beatMs: 520, lunge: pounce },

  orbit: { poses: SWING, tires: false, beats: 1, beatMs: 2200, launch: orbit },
  barrage: { poses: SPECIAL, tires: true, beats: 5, beatMs: 640, launch: throwSphere },
  longBarrage: { poses: SPECIAL, tires: true, beats: 7, beatMs: 680, launch: throwSphere },

  scepter: { poses: SWING, tires: false, beats: 1, beatMs: 420, launch: wave },
  bolts: { poses: SWING, tires: false, beats: 1, beatMs: 420, launch: (state, arena, player) => fan(state, arena, player, BOLTS) },
  decree: {
    poses: SWING, tires: true, beats: 2, beatMs: 650,
    launch: (state, arena, player) => (state.beat === 1 ? wave(state, arena) : fan(state, arena, player, BOLTS)),
  },
  fireFan: { poses: [3, 3], tires: false, beats: 1, beatMs: 600, launch: (state, arena, player) => fan(state, arena, player, FIRE) },
  rays: { poses: [3, 3], tires: true, beats: 1, beatMs: 1300, launch: rays },
};

const WAVE = { reach: 60, speed: 230 };
/** Two rings leave the bell at once and part on the way. No ring of a second toll may reach them, or there is no way through. */
const RINGS = { bell: 104, notes: 12, speeds: [170, 130], range: 400 };
const HAND = { height: 14, markMs: 520, staysMs: 260 };
const CLAP = { edge: 24, markMs: 600, speed: 185, gap: 32 };
/** Wide enough to jump over the middle one and under the next. `aside` is where it leaves the body, in the direction it faces. */
const BOLTS = { look: "bolt", count: 3, degrees: 23, speed: 280, aside: 34, height: 92 } as const;
const FIRE = { look: "ember", count: 5, degrees: 28, speed: 220, aside: 20, height: 96 } as const;
const CANNON = { height: 104, blast: 32 };
const CHARGE_SPEED = 410;
const RUSH = { speed: 390, reach: 330 };
const POUNCE = { ms: 900, height: 120 };
const ICICLES = { spacing: 104, markMs: 650 };
const PUDDLES = { spacing: 124, reach: 2, ms: 2600, height: 118 };
const ORBIT = { spheres: 4, spin: 1.7, open: 78, flat: 0.17, height: 68, range: 300 };
const SPHERE = { speed: 260, height: 112, spread: 34 };
const RAYS = { spacing: 118, markMs: 600 };
/** Above the top of the screen. */
const SKY = 0;

/** What every attack has unless it says otherwise. The player always loses one point. */
const PLAIN = { vx: 0, vy: 0, gravity: 0, damage: 0, range: 900, blastRadius: 0, pierces: false } as const;

/** The closest a boss gets to a wall, so its body stays in the room. */
export function within(x: number, arena: Arena, margin: number): number {
  return Math.min(arena.left + ARENA_WIDTH - margin, Math.max(arena.left + margin, x));
}

/** Low enough to jump over. */
function wave({ x, facing }: Pick<StageBossState, "x" | "facing">, arena: Arena): Attack[] {
  return [{ ...PLAIN, look: "wave", x: x + facing * WAVE.reach, y: arena.floor - 12, vx: facing * WAVE.speed, range: ARENA_WIDTH }];
}

function waves({ x }: StageBossState, arena: Arena): Attack[] {
  return ([-1, 1] as const).flatMap((facing) => wave({ x, facing }, arena));
}

function rings({ x }: StageBossState, arena: Arena): Attack[] {
  return RINGS.speeds.flatMap((speed, ring) =>
    Array.from({ length: RINGS.notes }, (_, i) => {
      const angle = ((i + ring / 2) * 2 * Math.PI) / RINGS.notes;
      return { ...PLAIN, look: "sound" as const, x, y: arena.floor - RINGS.bell, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, range: RINGS.range };
    }),
  );
}

/** Falls from above the screen once its mark has been seen. */
function falling(look: Attack["look"], x: number, arena: Arena, ms: number): Attack {
  return { ...PLAIN, look, x, y: SKY, vy: 80, gravity: 900, mark: { ms, floor: arena.floor } };
}

function hand(x: number, arena: Arena, markMs: number, vx: number, ms: number): Attack {
  return { ...falling("hand", x, arena, markMs), pierces: true, landing: { look: "hand", y: arena.floor - HAND.height, vx, ms } };
}

function crush(_state: StageBossState, arena: Arena, player: Point): Attack[] {
  return [hand(within(player.x, arena, 20), arena, HAND.markMs, 0, HAND.staysMs)];
}

/** Both hands meet in the middle of the room. */
function clap(_state: StageBossState, arena: Arena): Attack[] {
  const way = (ARENA_WIDTH - CLAP.gap) / 2 - CLAP.edge;
  return ([1, -1] as const).map((side) =>
    hand(arena.left + ARENA_WIDTH / 2 - side * (way + CLAP.gap / 2), arena, CLAP.markMs, side * CLAP.speed, (way / CLAP.speed) * 1000),
  );
}

function fan(
  { x, facing }: StageBossState,
  arena: Arena,
  player: Point,
  { look, count, degrees, speed, aside, height }: typeof BOLTS | typeof FIRE,
): Attack[] {
  const from = { x: x + facing * aside, y: arena.floor - height };
  const straight = Math.atan2(player.y - from.y, player.x - from.x);
  return Array.from({ length: count }, (_, i) => {
    const angle = straight + ((i - (count - 1) / 2) * degrees * Math.PI) / 180;
    return { ...PLAIN, look, ...from, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
  });
}

function cannonball({ x, facing }: StageBossState, arena: Arena, player: Point): Attack[] {
  const mouth = { x: x + facing * 30, y: arena.floor - CANNON.height };
  return [{ ...bomb(mouth, { x: player.x, y: arena.floor }), blastRadius: CANNON.blast }];
}

/** To the wall in front, wherever that is. */
function charge({ x, facing }: StageBossState): Lunge {
  return { to: x + facing * ARENA_WIDTH, height: 0, ms: (ARENA_WIDTH / CHARGE_SPEED) * 1000 };
}

function rush({ x, facing }: StageBossState): Lunge {
  return { to: x + facing * RUSH.reach, height: 0, ms: (RUSH.reach / RUSH.speed) * 1000 };
}

function pounce(_state: StageBossState, _arena: Arena, player: Point): Lunge {
  return { to: player.x, height: POUNCE.height, ms: POUNCE.ms };
}

/** Places on the floor around the player, evenly spread and all inside the room. */
function spread(player: Point, arena: Arena, spacing: number, reach: number): number[] {
  const centre = within(player.x, arena, 12);
  return Array.from({ length: 2 * reach + 1 }, (_, i) => centre + (i - reach) * spacing).filter((x) => within(x, arena, 12) === x);
}

function icicles(_state: StageBossState, arena: Arena, player: Point): Attack[] {
  return spread(player, arena, ICICLES.spacing, 6).map((x) => falling("icicle", x, arena, ICICLES.markMs));
}

function rays(_state: StageBossState, arena: Arena, player: Point): Attack[] {
  return spread(player, arena, RAYS.spacing, 5).map((x) => falling("ray", x, arena, RAYS.markMs));
}

function pour({ x, facing }: StageBossState, arena: Arena, player: Point): Attack[] {
  const crucible = { x: x + facing * 10, y: arena.floor - PUDDLES.height };
  return spread(player, arena, PUDDLES.spacing, PUDDLES.reach).map((place) => ({
    ...bomb(crucible, { x: place, y: arena.floor }),
    look: "ember", damage: 0, blastRadius: 0, pierces: true, landing: { look: "puddle", y: arena.floor - 3, vx: 0, ms: PUDDLES.ms },
  }));
}

/** A ring seen almost from the side, like the ones of a planet. */
function orbit({ x }: StageBossState, arena: Arena): Attack[] {
  const y = arena.floor - ORBIT.height;
  return Array.from({ length: ORBIT.spheres }, (_, i) => ({
    ...PLAIN, look: "sphere" as const, x, y, range: ORBIT.range,
    orbit: { x, y, angle: (i * 2 * Math.PI) / ORBIT.spheres, spin: ORBIT.spin, open: ORBIT.open, flat: ORBIT.flat },
  }));
}

/** From one side of his head and then the other. */
function throwSphere({ x, beat }: StageBossState, arena: Arena, player: Point): Attack[] {
  const from = { x: x + (beat % 2 === 0 ? -1 : 1) * SPHERE.spread, y: arena.floor - SPHERE.height };
  const angle = Math.atan2(player.y - from.y, player.x - from.x);
  return [{ ...PLAIN, look: "sphere", ...from, vx: Math.cos(angle) * SPHERE.speed, vy: Math.sin(angle) * SPHERE.speed }];
}
