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
});
