export interface Difficulty {
  readonly name: string;
  /** Growth level of the hero that opens it. */
  readonly level: number;
  /** Multipliers over the first difficulty. */
  readonly health: number;
  readonly pace: number;
  readonly score: number;
  readonly cards: number;
}

export const DIFFICULTIES: readonly [Difficulty, ...Difficulty[]] = [
  { name: "PEREGRINO", level: 0, health: 1, pace: 1, score: 1, cards: 1 },
  { name: "PENITENTE", level: 2, health: 1.5, pace: 1.12, score: 1.5, cards: 2 },
  { name: "ECLIPSE", level: 5, health: 2.2, pace: 1.25, score: 2, cards: 3 },
];

export function isOpen(difficulty: Difficulty, level: number): boolean {
  return level >= difficulty.level;
}
