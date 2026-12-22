import { describe, expect, it } from "vitest";
import { FORGE_LEVEL } from "./forge.ts";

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
});
