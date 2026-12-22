import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, isWon, learn, parseFacts } from "./achievements.ts";

const ids = (won: readonly { id: string }[]) => won.map(({ id }) => id);

describe("achievements", () => {
  it("are won once, when the last thing they need happens", () => {
    const two = learn(new Set(), ["ending:sunrev", "ending:magda"]);
    expect(ids(two.won)).toEqual([]);
    const three = learn(two.facts, ["ending:sibila"]);
    expect(ids(three.won)).toEqual(["endings"]);
    expect(ids(learn(three.facts, ["ending:sibila"]).won)).toEqual([]);
  });

  it("can be won several at a time", () => {
    expect(ids(learn(new Set(), ["boss:1", "clean"]).won)).toEqual(["gate", "clean"]);
  });

  it("have different names and all of them can be won", () => {
    expect(new Set(ids(ACHIEVEMENTS)).size).toBe(ACHIEVEMENTS.length);
    const all = learn(new Set(), ACHIEVEMENTS.flatMap(({ needs }) => needs)).facts;
    expect(ACHIEVEMENTS.every((achievement) => isWon(achievement, all))).toBe(true);
  });

  it("forgive a broken storage", () => {
    for (const raw of [null, "nonsense", "{}", "3"]) expect(parseFacts(raw).size).toBe(0);
    expect([...parseFacts('["clean","invented",7,"boss:1"]')]).toEqual(["clean", "boss:1"]);
  });
});
