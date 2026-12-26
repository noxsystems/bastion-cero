import { describe, expect, it } from "vitest";
import { TILE } from "./level.ts";
import { railsOf } from "./platforms.ts";
import { THRONE_LEVEL } from "./throne.ts";

const SCREEN = 20;
const places = (symbols: string) =>
  THRONE_LEVEL.flatMap((row, y) => [...row].flatMap((symbol, x) => (symbols.includes(symbol) ? [{ symbol, x, y }] : []))).sort((a, b) => a.x - b.x);

describe("throne level", () => {
  it("is short: six or seven screens", () => {
    expect([6, 7]).toContain(THRONE_LEVEL[0]!.length / SCREEN);
  });

  it("brings back every kind of enemy", () => {
    for (const symbol of "EBAMWYHQ") expect(places(symbol).length, symbol).toBeGreaterThan(0);
  });

  it("brings them in small groups: never more than three on a screen, nor two riders, gargoyles or spawns", () => {
    for (let left = 0; left < THRONE_LEVEL[0]!.length; left += SCREEN)
      expect(places("EBAMWYHQead").filter(({ x }) => x >= left && x < left + SCREEN).length, `from ${left}`).toBeLessThanOrEqual(3);
    for (const symbol of "YHQ") expect(places(symbol), symbol).toHaveLength(1);
  });

  it("rests before the king, on a screen with a checkpoint and nobody else", () => {
    const boss = places("G")[0]!.x;
    const quiet = places("CEBAMWYHQead^!").filter(({ x }) => x >= boss - SCREEN && x < boss);
    expect(quiet.map(({ symbol }) => symbol)).toEqual(["C"]);
  });

  it("gives the rider sixteen tiles of open floor", () => {
    const rider = places("H")[0]!.x;
    const lane = THRONE_LEVEL[9]!.replace(/[^#]/g, ".").split("#").reduce(({ from, best }, part) => ({ from: from + part.length + 1, best: rider >= from && rider < from + part.length ? part.length : best }), { from: 0, best: 0 }).best;
    expect(lane).toBeGreaterThanOrEqual(16);
  });

  it("hides one extra life and gives weapons and protection", () => {
    expect(places("U")).toHaveLength(1);
    expect(places("SLFR").length).toBeGreaterThanOrEqual(2);
    expect(places("D").length).toBeGreaterThan(0);
  });

  it("hides the life off the way: up and back from the steps", () => {
    const { x, y } = places("U")[0]!;
    const row = THRONE_LEVEL[y + 3]!;
    expect(y).toBeLessThanOrEqual(3);
    expect(row.indexOf("#", x), "the steps come later").toBeGreaterThan(x);
  });

  it("sums up the campaign: belts and platforms, each one safe first", () => {
    const belts = [...THRONE_LEVEL[10]!.matchAll(/<+|>+/g)].map(({ index }) => index);
    expect(belts).toHaveLength(2);
    expect(places("EBAMWYHQead^!").filter(({ x }) => Math.abs(x - belts[0]!) < 8)).toEqual([]);
    const rails = railsOf(THRONE_LEVEL);
    expect(rails).toHaveLength(2);
    const under = rails.map(({ from, to }) => THRONE_LEVEL[10]!.slice(from.x / TILE, to.x / TILE + 3));
    expect(under[0]).not.toContain(".");
    expect(under[1]).toContain("...");
    expect(THRONE_LEVEL[11]).toMatch(/^[#.]+$/);
  });
});
