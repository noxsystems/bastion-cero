import { SHADOW_MS, SLOW_MS } from "./abilities.ts";
import { HEROES, type Hero } from "./weapons.ts";

/** Growth cards collected by each hero, over every run. */
export type GrowthCards = Readonly<Record<Hero, number>>;

export const NO_GROWTH: GrowthCards = { sunrev: 0, magda: 0, sibila: 0 };
/** Mastery. Levels go on above it, each one much more expensive. */
export const MAX_LEVEL = 5;
export const BOSS_CARDS = 3;
export const NEMESIS_CARDS = 5;
const DEFEATS_PER_CARD = 4;
/** How long Magda's grenade keeps burning. */
export const BURN_MS = 1000;

const FIRST_COST = 3;
const OVER_COST = { first: 12, growth: 1.4 };
const CARD_LIMIT = 100_000;

/** Extra time per level, up to the maximum and above it. */
const POWER: Record<Hero, { ms: number; perLevel: number; perOver: number }> = {
  sunrev: { ms: SHADOW_MS, perLevel: 1000, perOver: 500 },
  magda: { ms: BURN_MS, perLevel: 400, perOver: 200 },
  sibila: { ms: SLOW_MS, perLevel: 300, perOver: 150 },
};
const GRENADE_RADIUS = { base: 280, perLevel: 30 };

function cost(level: number): number {
  return level < MAX_LEVEL ? FIRST_COST + level : Math.round(OVER_COST.first * OVER_COST.growth ** (level - MAX_LEVEL));
}

/** Total cards needed to reach a level. */
export function cardsFor(level: number): number {
  let total = 0;
  for (let from = 0; from < level; from++) total += cost(from);
  return total;
}

export function levelOf(cards: number): number {
  let level = 0;
  while (cards >= cardsFor(level + 1)) level++;
  return level;
}

export function growthOf(cards: number): { level: number; have: number; need: number; maxed: boolean } {
  const level = levelOf(cards);
  return { level, have: cards - cardsFor(level), need: cost(level), maxed: level >= MAX_LEVEL };
}

export interface Power {
  readonly ms: number;
  /** Reach of Magda's grenade. */
  readonly radius: number;
  /** Boss shadow, life drain or several targets, depending on the hero. */
  readonly mastered: boolean;
}

export function powerOf(hero: Hero, cards: number): Power {
  const level = levelOf(cards);
  const { ms, perLevel, perOver } = POWER[hero];
  return {
    ms: ms + Math.min(level, MAX_LEVEL) * perLevel + Math.max(0, level - MAX_LEVEL) * perOver,
    radius: GRENADE_RADIUS.base + level * GRENADE_RADIUS.perLevel,
    mastered: level >= MAX_LEVEL,
  };
}

/** Cards given by the nth defeat of a run. */
export function cardDrop(defeats: number): number {
  return defeats % DEFEATS_PER_CARD === 0 ? 1 : 0;
}

export function addCards(growth: GrowthCards, hero: Hero, cards: number): GrowthCards {
  return { ...growth, [hero]: Math.min(CARD_LIMIT, growth[hero] + cards) };
}

/** Anyone can edit the browser storage: each wrong number counts as zero. */
export function parseGrowth(raw: string | null): GrowthCards {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "");
  } catch {
    return NO_GROWTH;
  }
  if (typeof data !== "object" || data === null) return NO_GROWTH;
  const stored = data as Partial<Record<Hero, unknown>>;
  return HEROES.reduce((growth, hero) => {
    const cards = stored[hero];
    return typeof cards === "number" && Number.isInteger(cards) && cards > 0 && cards <= CARD_LIMIT ? { ...growth, [hero]: cards } : growth;
  }, NO_GROWTH);
}
