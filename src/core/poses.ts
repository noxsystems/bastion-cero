import type { Point } from "./vitals.ts";
import type { Hero } from "./weapons.ts";

export type Sheet = "walk" | "run" | "jump" | "moves" | "attack" | "death";

/** Frames in each hero sheet. Frame 0 is always the standing pose. */
export const SHEETS: Record<Hero, Record<Sheet, number>> = {
  sunrev: { walk: 7, run: 13, jump: 8, moves: 5, attack: 7, death: 5 },
  magda: { walk: 7, run: 13, jump: 8, moves: 5, attack: 6, death: 5 },
  sibila: { walk: 7, run: 13, jump: 8, moves: 5, attack: 6, death: 5 },
};

export type HeroSheet = `${Hero}-${Sheet}`;

export interface Motion {
  readonly hero: Hero;
  readonly now: number;
  readonly grounded: boolean;
  readonly moving: boolean;
  readonly walking: boolean;
  readonly crouching: boolean;
  readonly aim: Point;
  readonly airMs: number;
  readonly falling: boolean;
  readonly sinceShotMs: number;
  readonly sinceLandMs: number;
  readonly sinceHurtMs: number;
  readonly sinceDeathMs: number | undefined;
}

export interface Pose {
  readonly sheet: Sheet;
  readonly frame: number;
  /** Pixels to raise the frame, so the spin turns around the body's centre. */
  readonly lift: number;
}

interface Frames {
  readonly crouch: number;
  readonly hurt: number;
  readonly forward: readonly number[];
  readonly forwardMs: number;
  readonly upward: number;
  readonly up: number;
  readonly downward: number;
}

const GUN: Frames = { crouch: 2, hurt: 4, forward: [1, 2], forwardMs: 60, upward: 3, up: 4, downward: 5 };
const SWORD: Frames = { crouch: 2, hurt: 4, forward: [1, 2, 3], forwardMs: 65, upward: 4, up: 5, downward: 6 };

const HURT_MS = 260;
const SHOT_MS = 220;
const LAND_MS = 70;
const TAKE_OFF_MS = 80;
const SPIN_MS = 65;
const SPIN = [3, 4, 5, 6];
const SPIN_LIFT = 14;
const DEATH_MS = 150;

export function pickPose(motion: Motion): Pose {
  const frames = motion.hero === "sunrev" ? SWORD : GUN;
  if (motion.sinceDeathMs !== undefined) {
    return pose("death", 1 + Math.min(3, Math.floor(motion.sinceDeathMs / DEATH_MS)));
  }
  if (motion.sinceHurtMs < HURT_MS) return pose("moves", frames.hurt);
  if (motion.crouching) return pose("moves", frames.crouch);
  if (motion.sinceShotMs < SHOT_MS && !shootsOnTheRun(motion)) return pose("attack", attackFrame(motion, frames));
  if (!motion.grounded) return airborne(motion);
  if (motion.moving) {
    return motion.walking ? pose("walk", cycle(motion.now, 110, 6)) : pose("run", cycle(motion.now, 40, 12));
  }
  if (motion.sinceLandMs < LAND_MS) return pose("jump", 1);
  return pose("moves", Math.floor(motion.now / 600) % 2);
}

function pose(sheet: Sheet, frame: number, lift = 0): Pose {
  return { sheet, frame, lift };
}

function cycle(now: number, frameMs: number, frames: number): number {
  return 1 + (Math.floor(now / frameMs) % frames);
}

/** The running frames already hold the gun forward. The sword has to swing. */
function shootsOnTheRun({ hero, moving, grounded, aim }: Motion): boolean {
  return hero !== "sunrev" && moving && grounded && aim.y === 0;
}

function attackFrame({ aim, sinceShotMs }: Motion, frames: Frames): number {
  if (aim.y > 0) return frames.downward;
  if (aim.y < 0) return aim.x === 0 ? frames.up : frames.upward;
  const step = Math.min(frames.forward.length - 1, Math.floor(sinceShotMs / frames.forwardMs));
  return frames.forward[step] ?? 0;
}

function airborne({ airMs, falling }: Motion): Pose {
  if (airMs < TAKE_OFF_MS) return pose("jump", 2);
  const turn = Math.floor((airMs - TAKE_OFF_MS) / SPIN_MS);
  // One full turn, finished even if the fall has already begun.
  if (falling && turn >= SPIN.length) return pose("jump", 7);
  return pose("jump", SPIN[turn % SPIN.length] ?? 3, SPIN_LIFT);
}
