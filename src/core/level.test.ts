import { describe, expect, it } from "vitest";
import { CASTLE_LEVEL } from "./level.ts";

const count = (symbol: string) => CASTLE_LEVEL.join("").split(symbol).length - 1;
const at = (x: number, y: number) => CASTLE_LEVEL[y]?.[x] ?? ".";

describe("castle level", () => {
  it("is a full grid of twelve rows", () => {
    expect(CASTLE_LEVEL).toHaveLength(12);
    expect(new Set(CASTLE_LEVEL.map((row) => row.length))).toEqual(new Set([300]));
  });

  it("has one start, three checkpoints, one boss room and every box and enemy", () => {
    expect([count("P"), count("C"), count("G")]).toEqual([1, 3, 1]);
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
    expect(CASTLE_LEVEL[9]?.indexOf("G")).toBe(280);
  });

  it("puts the nemesis past the middle, in a closed room before the last checkpoint", () => {
    const row = CASTLE_LEVEL[9] ?? "";
    const start = row.indexOf("N");
    expect(count("N")).toBe(1);
    expect(start % 20).toBe(0);
    expect(start).toBeGreaterThan(110);
    expect(start).toBeLessThan(row.lastIndexOf("C"));
    const room = CASTLE_LEVEL.map((line) => line.slice(start, start + 20));
    expect(room.join("").replaceAll("#", "").replaceAll(".", "")).toBe("N");
    expect(room[10]).toBe("#".repeat(20));
  });
});
