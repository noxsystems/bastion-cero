import { describe, expect, it } from "vitest";
import { ENDINGS, PROLOGUES } from "./story.ts";
import { HEROES } from "./weapons.ts";

/** What fits in one line of the story screen. */
const LINE = 74;

describe("story", () => {
  it("has a short text before each of the ten levels", () => {
    expect(PROLOGUES).toHaveLength(10);
    for (const lines of PROLOGUES) {
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(lines.length).toBeLessThanOrEqual(3);
    }
  });

  it("gives each hero a different ending, after the same question of the king", () => {
    const endings = HEROES.map((hero) => ENDINGS[hero]);
    for (const lines of endings) expect(lines[0]).toContain("¿Murió alguien?");
    expect(new Set(endings.map((lines) => lines.slice(1).join(" "))).size).toBe(HEROES.length);
  });

  it("leaves the fate of the entity open in every ending", () => {
    for (const hero of HEROES) {
      expect(ENDINGS[hero].at(-1)).toMatch(/ente/);
      expect(ENDINGS[hero].join(" "), hero).not.toMatch(/ente (no )?(murió|vive|ha muerto)|destruyó al ente/);
    }
  });

  it("fits every line on the screen", () => {
    for (const line of [...PROLOGUES, ...Object.values(ENDINGS)].flat()) expect(line.length, line).toBeLessThanOrEqual(LINE);
  });
});
