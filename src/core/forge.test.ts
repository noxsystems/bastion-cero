import { describe, expect, it } from "vitest";
import { FORGE_LEVEL } from "./forge.ts";
import { TILE } from "./level.ts";
import { railsOf } from "./platforms.ts";

const first = (symbols: string) => Math.min(...FORGE_LEVEL.map((row) => row.search(new RegExp(`[${symbols}]`))).filter((x) => x >= 0));

describe("forge level", () => {
  it("shows both belts alone first, then with spikes, then with enemies", () => {
    expect(Math.max(first("<"), first(">"))).toBeLessThan(first("\\^") - 6);
    expect(FORGE_LEVEL[10]!.indexOf(".")).toBeGreaterThan(first("\\^"));
    expect(first("\\^")).toBeLessThan(first("EBAMWead"));
  });

  it("has belts on the floor and high above it", () => {
    expect(FORGE_LEVEL.filter((row) => /[<>]/.test(row)).length).toBeGreaterThanOrEqual(4);
    expect(FORGE_LEVEL[11]).not.toMatch(/[<>]/);
  });

  it("has belts towards a gap and belts back to one", () => {
    expect(FORGE_LEVEL.some((row) => />\.{2,3}/.test(row))).toBe(true);
    expect(FORGE_LEVEL.some((row) => /\.{2,3}</.test(row))).toBe(true);
  });

  it("keeps room to jump over spikes: no ceiling lower than four tiles above them", () => {
    FORGE_LEVEL.forEach((row, y) => {
      for (const { index } of row.matchAll(/\^/g))
        for (let up = 1; up <= 4; up++) expect("#<>", `over ${index},${y}`).not.toContain(FORGE_LEVEL[y - up]?.[index] ?? ".");
    });
  });

  it("shows the blades alone on stone, and then on a belt", () => {
    const blades = [...FORGE_LEVEL[9]!.matchAll(/!+/g)].map(({ index }) => index);
    expect(blades.length).toBeGreaterThanOrEqual(2);
    expect(FORGE_LEVEL[10]![blades[0]!]).toBe("#");
    expect(first("EBAMWYHQead") - blades[0]!).toBeGreaterThanOrEqual(10);
    expect("<>").toContain(FORGE_LEVEL[10]![blades.at(-1)!]);
  });

  it("shows a platform over firm ground, and then over a pit", () => {
    const [intro, pit] = railsOf(FORGE_LEVEL);
    const under = (x = 0) => FORGE_LEVEL[10]![x / TILE];
    expect(under(intro?.from.x)).toBe("#");
    expect(under(pit?.from.x)).toBe("-");
    expect(pit!.from.x).toBeGreaterThan(intro!.to.x);
  });

  it("has a gargoyle and a rider, with sixteen tiles of open floor for it", () => {
    expect(first("Y")).toBeLessThan(first("H"));
    const rider = FORGE_LEVEL[9]!.indexOf("H");
    expect(rider).toBeGreaterThan(0);
    const left = Math.max(...["#", "%", "$"].map((wall) => FORGE_LEVEL[9]!.lastIndexOf(wall, rider)));
    const right = rider + FORGE_LEVEL[9]!.slice(rider).search(/[#%$]/);
    expect(right - left - 1).toBeGreaterThanOrEqual(16);
    expect(FORGE_LEVEL[10]!.slice(left + 1, right)).not.toMatch(/[.-]/);
  });
});
