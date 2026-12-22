import type { EnemyKind } from "./enemies.ts";

export const ENEMY_POINTS: Record<EnemyKind, number> = { squire: 100, crossbow: 150, raven: 150, bomber: 200 };
export const BOSS_POINTS = 2000;
export const NEMESIS_POINTS = 1000;
export const LIFE_BONUS = 500;

/** Final score after beating the boss. `factor` comes from the difficulty. */
export function victoryScore(score: number, lives: number, factor = 1): number {
  return score + factor * (BOSS_POINTS + lives * LIFE_BONUS);
}

export function formatScore(score: number): string {
  return String(score).padStart(6, "0");
}
