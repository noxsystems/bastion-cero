import { describe, expect, it } from "vitest";
import { ENEMY_KINDS } from "./enemies.ts";
import { BOSS_POINTS, ENEMY_POINTS, formatScore, LIFE_BONUS, victoryScore } from "./score.ts";

describe("score", () => {
  it("rewards every enemy, and the boss more than any of them", () => {
    for (const kind of ENEMY_KINDS) {
      expect(ENEMY_POINTS[kind]).toBeGreaterThan(0);
      expect(BOSS_POINTS).toBeGreaterThan(ENEMY_POINTS[kind]);
    }
  });

  it("adds the boss and every life left on victory", () => {
    expect(victoryScore(1200, 2)).toBe(1200 + BOSS_POINTS + 2 * LIFE_BONUS);
  });

  it("multiplies the final bonus by the difficulty", () => {
    expect(victoryScore(100, 1, 2)).toBe(100 + 2 * (BOSS_POINTS + LIFE_BONUS));
  });

  it("shows six digits", () => {
    expect(formatScore(0)).toBe("000000");
    expect(formatScore(4350)).toBe("004350");
  });
});
