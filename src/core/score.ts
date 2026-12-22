import type { EnemyKind } from "./enemies.ts";

export const ENEMY_POINTS: Record<EnemyKind, number> = { squire: 100, crossbow: 150, raven: 150, bomber: 200, lookout: 150, gargoyle: 250, rider: 300, spawn: 300 };
export const BOSS_POINTS = 2000;
export const NEMESIS_POINTS = 1000;
export const LIFE_BONUS = 500;

/** Score after beating a boss. `factor` comes from the difficulty. */
export function bossScore(score: number, factor = 1): number {
  return score + factor * BOSS_POINTS;
}

/** Final score after beating the last boss, with the lives left. */
export function victoryScore(score: number, lives: number, factor = 1): number {
  return bossScore(score, factor) + factor * lives * LIFE_BONUS;
}

export function formatScore(score: number): string {
  return String(score).padStart(6, "0");
}
