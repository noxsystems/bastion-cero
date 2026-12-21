import { describe, expect, it } from "vitest";
import { CASTLE_LEVEL } from "./level.ts";

const count = (symbol: string) => CASTLE_LEVEL.join("").split(symbol).length - 1;
const at = (x: number, y: number) => CASTLE_LEVEL[y]?.[x] ?? ".";

describe("castle level", () => {
  it("is a full grid of twelve rows", () => {
    expect(CASTLE_LEVEL).toHaveLength(12);
    expect(new Set(CASTLE_LEVEL.map((row) => row.length))).toEqual(new Set([200]));
  });

  it("has one start, two checkpoints, one boss room and every box and enemy", () => {
    expect([count("P"), count("C"), count("G")]).toEqual([1, 2, 1]);
    for (const symbol of "SLFRVDUEBAM") expect(count(symbol), symbol).toBeGreaterThan(0);
  });

  it("stands everything but ravens on something", () => {
    CASTLE_LEVEL.forEach((row, y) => {
      [...row].forEach((symbol, x) => {
        if ("PCSLFRVDUEBM^".includes(symbol)) expect("#=", `${symbol} at ${x},${y}`).toContain(at(x, y + 1));
      });
    });
  });

  it("has no gap wider than three tiles", () => {
    const widest = Math.max(...(CASTLE_LEVEL[10]?.match(/\.+/g) ?? []).map((gap) => gap.length));
    expect(widest).toBe(3);
  });

  it("ends in a boss room one screen wide", () => {
    expect(CASTLE_LEVEL[9]?.indexOf("G")).toBe(180);
  });
});
