import { describe, expect, it } from "vitest";
import { TOWER_LEVEL } from "./tower.ts";

const first = (symbols: string) => Math.min(...TOWER_LEVEL.map((row) => row.search(new RegExp(`[${symbols}]`))).filter((x) => x >= 0));

describe("tower level", () => {
  it("shows the ice alone first, then with spikes, then with enemies", () => {
    expect(first("~") + 8).toBeLessThan(first("\\^"));
    expect(TOWER_LEVEL[10]!.search(/\./)).toBeGreaterThan(first("\\^"));
    expect(first("\\^")).toBeLessThan(first("EBAMWead"));
  });

  it("is a tower: ice at several heights", () => {
    expect(TOWER_LEVEL.filter((row) => row.includes("~")).length).toBeGreaterThanOrEqual(4);
  });

  it("puts ice under a good part of the way", () => {
    expect(TOWER_LEVEL.join("").match(/~/g)!.length).toBeGreaterThan(TOWER_LEVEL[0]!.length / 3);
  });

  it("leaves the floor below the ice of stone", () => {
    expect(TOWER_LEVEL[11]).not.toContain("~");
  });

  it("shows blades alone, and then between ice and enemies, always on stone", () => {
    const floor = TOWER_LEVEL[9]!;
    const blades = [...floor.matchAll(/!+/g)].map(({ index }) => index);
    expect(blades.length).toBeGreaterThanOrEqual(3);
    expect(first("EBAMWYead") - blades[0]!).toBeGreaterThanOrEqual(10);
    for (const { index } of floor.matchAll(/!/g)) expect(TOWER_LEVEL[10]![index], `blade at ${index}`).toBe("#");
  });

  it("has a gargoyle guarding the frozen steps", () => {
    const y = TOWER_LEVEL.findIndex((row) => row.includes("Y"));
    expect(TOWER_LEVEL[y + 1]?.[TOWER_LEVEL[y]!.indexOf("Y")]).toBe("~");
  });
});
