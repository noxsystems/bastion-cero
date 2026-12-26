import { describe, expect, it } from "vitest";
import { TILE } from "./level.ts";
import { OBSERVATORY_LEVEL } from "./observatory.ts";
import { railsOf } from "./platforms.ts";

const ground = OBSERVATORY_LEVEL[10]!;
const gaps = [...ground.matchAll(/\.+/g)].map(({ 0: gap, index }) => ({ x: index, width: gap.length }));
const first = (symbols: string) => Math.min(...OBSERVATORY_LEVEL.map((row) => row.search(new RegExp(`[${symbols}]`))).filter((x) => x >= 0));

describe("observatory level", () => {
  it("asks for a high jump first, where failing costs nothing", () => {
    const wall = OBSERVATORY_LEVEL[9]!.indexOf("#");
    expect(OBSERVATORY_LEVEL.filter((row) => row[wall] === "#").length - 2).toBeGreaterThan(2);
    expect(wall).toBeLessThan(gaps[0]!.x);
    expect(gaps[0]!.x).toBeLessThan(first("EBAMWead"));
  });

  it("then asks for long jumps, the first one with room to spare", () => {
    expect(gaps[0]!.width).toBeGreaterThan(3);
    expect(gaps[0]!.width).toBeLessThan(7);
    expect(gaps.filter(({ width }) => width > 3).length).toBeGreaterThanOrEqual(5);
  });

  it("uses the height: footing on five levels or more", () => {
    const tops = OBSERVATORY_LEVEL.filter((row, y) => y < 10 && [...row].some((symbol, x) => symbol === "=" || (symbol === "#" && OBSERVATORY_LEVEL[y - 1]?.[x] === ".")));
    expect(tops.length).toBeGreaterThanOrEqual(5);
  });

  it("never sends the hero out of the top of the screen to go on", () => {
    expect(first("BMECSLFRVD")).toBeGreaterThan(0);
    for (const row of OBSERVATORY_LEVEL.slice(0, 3)) expect(row).not.toMatch(/[#=]/);
  });

  it("shows the blades alone, and then asks to float over long rows of them", () => {
    const blades = [...OBSERVATORY_LEVEL[9]!.matchAll(/!+/g)].map(({ 0: row, index }) => ({ x: index, width: row.length }));
    expect(blades.length).toBeGreaterThanOrEqual(3);
    expect(first("EBAMWYead") - blades[0]!.x).toBeGreaterThanOrEqual(10);
    // More than anybody jumps with the usual weight.
    for (const { x, width } of blades.slice(1)) expect(width, `blades at ${x}`).toBeGreaterThan(3);
  });

  it("shows a platform over firm ground, then a lift and a raft over the void", () => {
    const [intro, ...later] = railsOf(OBSERVATORY_LEVEL).toSorted((a, b) => a.from.x - b.from.x);
    expect(ground.slice(intro!.from.x / TILE, intro!.to.x / TILE + 3)).toMatch(/^#+$/);
    expect(later.map(({ from, to }) => from.x === to.x)).toEqual([true, false]);
    for (const { from } of later) expect(ground[from.x / TILE]).not.toBe("#");
  });

  it("has gargoyles up high, never two firing at once", () => {
    const gargoyles = OBSERVATORY_LEVEL.flatMap((row, y) => [...row.matchAll(/Y/g)].map(({ index }) => ({ x: index, y }))).sort((a, b) => a.x - b.x);
    expect(gargoyles.length).toBeGreaterThanOrEqual(2);
    for (const { y } of gargoyles) expect(y).toBeLessThan(6);
    gargoyles.forEach(({ x }, i) => expect(i === 0 || x - gargoyles[i - 1]!.x >= 22).toBe(true));
  });
});
