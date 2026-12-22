import { describe, expect, it } from "vitest";
import { CASTLE_LEVEL } from "./level.ts";
import { STAGES } from "./stages.ts";

const count = (symbol: string) => CASTLE_LEVEL.join("").split(symbol).length - 1;

/** What every map of the campaign must respect. */
describe.each(STAGES.map(({ name, map }) => ({ name, map })))("the map of $name", ({ map }) => {
  it("is a full grid of twelve rows made of whole screens", () => {
    expect(map).toHaveLength(12);
    expect(new Set(map.map((row) => row.length)).size).toBe(1);
    expect(map[0]!.length % 20).toBe(0);
  });

  it("uses only known symbols", () => {
    expect(map.join("")).toMatch(/^[.#=^PCTSLFRVDUGNeadEBAMWYHQ]+$/);
  });

  it("has one start and one boss room, a screen wide, at the end", () => {
    expect(map.join("").match(/[PG]/g)?.sort()).toEqual(["G", "P"]);
    expect(map[9]!.indexOf("G")).toBe(map[9]!.length - 20);
  });

  it("stands everything but ravens on something", () => {
    map.forEach((row, y) => {
      [...row].forEach((symbol, x) => {
        if ("PCSLFRVDUEBMWYHQ^".includes(symbol)) expect("#=", `${symbol} at ${x},${y}`).toContain(map[y + 1]?.[x] ?? ".");
      });
    });
  });

  it("has no gap wider than three tiles", () => {
    expect(Math.max(...(map[10]!.match(/\.+/g) ?? []).map((gap) => gap.length))).toBeLessThanOrEqual(3);
  });

  it("has no ambush closer than six tiles to a duel", () => {
    for (const start of [...map[9]!.matchAll(/[GN]/g)].map(({ index }) => index))
      for (const row of map) expect(row.slice(start - 6, start + 20)).not.toMatch(/[ead]/);
  });
});

describe("castle level", () => {
  it("is fifteen screens long", () => {
    expect(new Set(CASTLE_LEVEL.map((row) => row.length))).toEqual(new Set([300]));
  });

  it("has one start, three checkpoints, one boss room and every box and enemy", () => {
    expect([count("P"), count("C"), count("G")]).toEqual([1, 3, 1]);
    for (const symbol of "SLFRVDUEBAM") expect(count(symbol), symbol).toBeGreaterThan(0);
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
