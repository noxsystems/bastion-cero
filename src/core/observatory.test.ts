import { describe, expect, it } from "vitest";
import { OBSERVATORY_LEVEL } from "./observatory.ts";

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
});
