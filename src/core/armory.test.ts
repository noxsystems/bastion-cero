import { describe, expect, it } from "vitest";
import { ARMORY_LEVEL } from "./armory.ts";

const SCREEN = 20;
const places = (symbols: string) =>
  ARMORY_LEVEL.flatMap((row, y) => [...row].flatMap((symbol, x) => (symbols.includes(symbol) ? [{ symbol, x, y }] : []))).sort((a, b) => a.x - b.x);

describe("armory level", () => {
  it("is ten to twelve screens long", () => {
    expect(ARMORY_LEVEL[0]!.length / SCREEN).toBeGreaterThanOrEqual(10);
    expect(ARMORY_LEVEL[0]!.length / SCREEN).toBeLessThanOrEqual(12);
  });

  it("shows the blades first out of reach, high over the way", () => {
    const [first, second] = places("!");
    expect(first!.y).toBeLessThanOrEqual(6);
    expect(second!.y).toBe(first!.y);
  });

  it("then puts them on the way with nobody around", () => {
    const first = places("!").find(({ y }) => y === 9)!;
    for (const { symbol, x } of places("EBAMWYHQead")) expect(Math.abs(x - first.x), `${symbol} at ${x}`).toBeGreaterThanOrEqual(10);
  });

  it("shows the first gargoyle alone, behind a wall that stops its shot", () => {
    const first = places("Y")[0]!;
    const near = places("EBAMWYHQead!^").filter(({ symbol, x }) => symbol !== "Y" && Math.abs(x - first.x) < 10);
    expect(near).toEqual([]);
    expect(ARMORY_LEVEL[9]!.slice(first.x - 10, first.x)).toContain("##");
    expect(ARMORY_LEVEL[8]!.slice(first.x - 10, first.x)).toContain("##");
  });

  it("ends up mixing blades and gargoyles, at more than one height", () => {
    const gargoyles = places("Y");
    expect(gargoyles.some((g) => places("!").some((b) => b.y === 9 && Math.abs(b.x - g.x) < 8))).toBe(true);
    expect(new Set(gargoyles.map(({ y }) => y)).size).toBeGreaterThanOrEqual(3);
  });

  it("never has two gargoyles firing at once", () => {
    places("Y").forEach(({ x }, i, all) => expect(i === 0 || x - all[i - 1]!.x >= 22, `gargoyle at ${x}`).toBe(true));
  });

  it("hides one extra life and gives weapons, speed and protection", () => {
    expect(places("U")).toHaveLength(1);
    expect(places("SLFR").length).toBeGreaterThanOrEqual(2);
    expect([places("V").length, places("D").length].every((count) => count > 0)).toBe(true);
  });
});
