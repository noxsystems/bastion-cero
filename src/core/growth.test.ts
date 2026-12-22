import { describe, expect, it } from "vitest";
import { SHADOW_MS, SLOW_MS } from "./abilities.ts";
import {
  addCards, cardDrop, cardsFor, growthOf, levelOf, MAX_LEVEL, NO_GROWTH, parseGrowth, powerOf, BURN_MS,
} from "./growth.ts";

const costs = (upTo: number) => Array.from({ length: upTo }, (_, level) => cardsFor(level + 1) - cardsFor(level));

describe("levels", () => {
  it("starts at zero and rises exactly when the cards are enough", () => {
    expect(levelOf(0)).toBe(0);
    for (const level of [1, MAX_LEVEL, MAX_LEVEL + 3]) {
      expect(levelOf(cardsFor(level) - 1)).toBe(level - 1);
      expect(levelOf(cardsFor(level))).toBe(level);
    }
  });

  it("costs more every time, and much more above the maximum", () => {
    const all = costs(MAX_LEVEL + 6);
    all.slice(1).forEach((cost, i) => expect(cost).toBeGreaterThan(all[i]!));
    expect(all[MAX_LEVEL]! - all[MAX_LEVEL - 1]!).toBeGreaterThan(all[1]! - all[0]!);
  });

  it("reports the progress towards the next level", () => {
    const cards = cardsFor(2) + 1;
    expect(growthOf(cards)).toEqual({ level: 2, have: 1, need: cardsFor(3) - cardsFor(2), maxed: false });
    expect(growthOf(cardsFor(MAX_LEVEL)).maxed).toBe(true);
  });
});

describe("powerOf", () => {
  it("changes nothing without cards", () => {
    expect(powerOf("sunrev", 0)).toMatchObject({ ms: SHADOW_MS, mastered: false });
    expect(powerOf("sibila", 0)).toMatchObject({ ms: SLOW_MS, mastered: false });
    expect(powerOf("magda", 0)).toMatchObject({ ms: BURN_MS, mastered: false });
  });

  it("lasts longer with each level, also above the maximum", () => {
    for (const hero of ["sunrev", "magda", "sibila"] as const)
      for (let level = 1; level <= MAX_LEVEL + 3; level++)
        expect(powerOf(hero, cardsFor(level)).ms).toBeGreaterThan(powerOf(hero, cardsFor(level - 1)).ms);
  });

  it("widens the grenade", () => {
    expect(powerOf("magda", cardsFor(1)).radius).toBeGreaterThan(powerOf("magda", 0).radius);
  });

  it("unlocks the mastery at the maximum", () => {
    expect(powerOf("sunrev", cardsFor(MAX_LEVEL) - 1).mastered).toBe(false);
    expect(powerOf("sunrev", cardsFor(MAX_LEVEL)).mastered).toBe(true);
  });
});

describe("saved cards", () => {
  it("drops one card every four defeats", () => {
    expect([1, 2, 3, 4, 5, 8].map(cardDrop)).toEqual([0, 0, 0, 1, 0, 1]);
  });

  it("adds only to one hero", () => {
    expect(addCards(NO_GROWTH, "magda", 3)).toEqual({ ...NO_GROWTH, magda: 3 });
  });

  it("reads back what was stored", () => {
    const growth = { sunrev: 4, magda: 0, sibila: 31 };
    expect(parseGrowth(JSON.stringify(growth))).toEqual(growth);
  });

  it("ignores missing or broken data", () => {
    for (const raw of [null, "", "{", "null", "[]", "7"]) expect(parseGrowth(raw)).toEqual(NO_GROWTH);
    expect(parseGrowth('{"sunrev":-2,"magda":"9","sibila":1.5}')).toEqual(NO_GROWTH);
    expect(parseGrowth('{"sunrev":1e300,"magda":2}')).toEqual({ ...NO_GROWTH, magda: 2 });
  });
});
