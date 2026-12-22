import { EMPTY_ARSENAL, type Arsenal } from "./arsenal.ts";
import { newVitals, type Point, type Vitals } from "./vitals.ts";

/** What a hero takes from one stage to the next. */
export interface Progress {
  readonly score: number;
  readonly lives: number;
  readonly arsenal: Arsenal;
  /** Enemies defeated, which decide when a card drops. */
  readonly defeats: number;
  /** Cards won in this run. */
  readonly gained: number;
  /** Only with two players. */
  readonly partner?: Partner;
}

/** What the second player keeps apart. */
export interface Partner {
  readonly lives: number;
  readonly arsenal: Arsenal;
}

export interface Run extends Progress {
  /** Position in the campaign, from 0. */
  readonly stage: number;
}

const NOWHERE = { x: 0, y: 0 };

export function startRun(stage = 0, lives = newVitals(1, NOWHERE).lives): Run {
  return { stage, score: 0, lives, arsenal: EMPTY_ARSENAL, defeats: 0, gained: 0 };
}

/** The run after beating a stage, or nothing when that was the last of `count`. */
export function nextStage({ stage }: Run, progress: Progress, count: number): Run | undefined {
  return stage + 1 < count ? { ...progress, stage: stage + 1 } : undefined;
}

/** Whoever ran out of lives comes back with one in the next stage. */
export function rested(lives: number): number {
  return Math.max(1, lives);
}

/** Full health at the start of the stage, with the lives left. */
export function vitalsFor(run: Pick<Run, "lives">, maxHealth: number, start: Point): Vitals {
  return { ...newVitals(maxHealth, start), lives: run.lives };
}
