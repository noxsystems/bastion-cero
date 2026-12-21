export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Vitals {
  readonly lives: number;
  readonly health: number;
  readonly maxHealth: number;
  readonly invulnerableUntil: number;
  readonly checkpoint: Point;
}

type Outcome = "ignored" | "hurt" | "lifeLost" | "gameOver";

export interface DamageResult {
  readonly outcome: Outcome;
  readonly vitals: Vitals;
}

const LIVES = 3;
export const INVULNERABLE_MS = 1500;

export function newVitals(maxHealth: number, checkpoint: Point): Vitals {
  return { lives: LIVES, health: maxHealth, maxHealth, invulnerableUntil: 0, checkpoint };
}

export function isInvulnerable(vitals: Vitals, now: number): boolean {
  return now < vitals.invulnerableUntil;
}

/** One point of damage from an enemy or a trap. */
export function hit(vitals: Vitals, now: number): DamageResult {
  if (vitals.lives === 0 || isInvulnerable(vitals, now)) return { outcome: "ignored", vitals };
  if (vitals.health <= 1) return loseLife(vitals, now);
  return {
    outcome: "hurt",
    vitals: { ...vitals, health: vitals.health - 1, invulnerableUntil: now + INVULNERABLE_MS },
  };
}

/** Falling out of the level costs a life whatever the health. */
export function fall(vitals: Vitals, now: number): DamageResult {
  return vitals.lives === 0 ? { outcome: "ignored", vitals } : loseLife(vitals, now);
}

export function reachCheckpoint(vitals: Vitals, checkpoint: Point): Vitals {
  return checkpoint.x > vitals.checkpoint.x ? { ...vitals, checkpoint } : vitals;
}

function loseLife(vitals: Vitals, now: number): DamageResult {
  const lives = vitals.lives - 1;
  if (lives === 0) return { outcome: "gameOver", vitals: { ...vitals, lives, health: 0 } };
  return {
    outcome: "lifeLost",
    vitals: { ...vitals, lives, health: vitals.maxHealth, invulnerableUntil: now + INVULNERABLE_MS },
  };
}
