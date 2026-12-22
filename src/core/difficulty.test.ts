import { describe, expect, it } from "vitest";
import { DIFFICULTIES, isOpen } from "./difficulty.ts";
import { MAX_LEVEL } from "./growth.ts";

describe("difficulty", () => {
  it("leaves the first one as the game was", () => {
    expect(DIFFICULTIES[0]).toMatchObject({ level: 0, health: 1, pace: 1, score: 1, cards: 1 });
  });

  it("gets harder and pays more at each step", () => {
    DIFFICULTIES.slice(1).forEach((next, i) => {
      const before = DIFFICULTIES[i]!;
      for (const trait of ["level", "health", "pace", "score", "cards"] as const) expect(next[trait]).toBeGreaterThan(before[trait]);
    });
  });

  it("opens by growing, all of them by the maximum", () => {
    for (const difficulty of DIFFICULTIES) {
      expect(isOpen(difficulty, difficulty.level)).toBe(true);
      expect(isOpen(difficulty, difficulty.level - 1)).toBe(false);
      expect(isOpen(difficulty, MAX_LEVEL)).toBe(true);
    }
  });
});
