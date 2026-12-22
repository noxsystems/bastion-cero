import { describe, expect, it } from "vitest";
import { ENEMY_SPECS, type EnemyKind } from "./enemies.ts";
import { CASTLE_LEVEL, TILE } from "./level.ts";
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
    expect(map.join("")).toMatch(/^[.#=^PCTSLFRVDUGNeadEBAMWYHQ!]+$/);
  });

  it("has one start and one boss room, a screen wide, at the end", () => {
    expect(map.join("").match(/[PG]/g)?.sort()).toEqual(["G", "P"]);
    expect(map[9]!.indexOf("G")).toBe(map[9]!.length - 20);
  });

  it("stands everything but ravens on something", () => {
    map.forEach((row, y) => {
      [...row].forEach((symbol, x) => {
        if ("PCSLFRVDUEBMWYHQ^!".includes(symbol)) expect("#=", `${symbol} at ${x},${y}`).toContain(map[y + 1]?.[x] ?? ".");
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

const KINDS: Record<string, EnemyKind> = { E: "squire", B: "crossbow", A: "raven", M: "bomber", W: "lookout", Y: "gargoyle", H: "rider", Q: "spawn" };

/** What the stages after the first two promise. */
describe.each(STAGES.slice(2))("the later map of $name", ({ map, gravity = 1 }) => {
  const at = (x: number, y: number) => map[y]?.[x] ?? ".";
  const places = (symbols: string) =>
    map.flatMap((row, y) => [...row].flatMap((symbol, x) => (symbols.includes(symbol) ? [{ symbol, x, y }] : []))).sort((a, b) => a.x - b.x);
  const boss = places("G")[0]!.x;

  it("has no nemesis, and two checkpoints or more, the last one on the screen before the boss", () => {
    const checkpoints = places("C");
    expect(places("N")).toHaveLength(0);
    expect(checkpoints.length).toBeGreaterThanOrEqual(2);
    expect(checkpoints.at(-1)!.x).toBeGreaterThanOrEqual(boss - 20);
  });

  it("brings the hero back out of sight of every enemy", () => {
    for (const { x } of places("PC"))
      for (const enemy of places(Object.keys(KINDS).join("")))
        expect(Math.abs(enemy.x - x) * TILE, `${x} seen by ${enemy.symbol} at ${enemy.x}`).toBeGreaterThan(ENEMY_SPECS[KINDS[enemy.symbol]!].sight);
  });

  it("leaves the boss room empty", () => {
    expect(map.slice(0, 10).map((row) => row.slice(boss)).join("").replaceAll(".", "")).toBe("G");
    expect(map.slice(10).map((row) => row.slice(boss)).join("")).toMatch(/^#+$/);
  });

  // A squire from behind appears over the floor, a little outside the view.
  it("has no wall where an ambush from behind appears", () => {
    for (const { x } of places("e")) for (let back = 5; back <= 12; back++) expect(at(x - back, 9), `ambush at ${x}`).not.toBe("#");
  });

  it("never asks to cross more than eight blades at once", () => {
    for (const row of map) expect(row).not.toMatch(/!{9}/);
  });

  // Moving platforms and low gravity reach farther than this.
  it.skipIf(gravity !== 1 || /[|-]/.test(map.join("")))("lets the hero reach every box, every checkpoint and the boss room", () => {
    const stands = (x: number, y: number) => "#=~<>".includes(at(x, y + 1)) && !"#=~<>^".includes(at(x, y));
    // Two tiles up, a gap of three across, any drop.
    const start = places("P")[0]!;
    const seen = new Set([`${start.x},${start.y}`]);
    const queue: { x: number; y: number }[] = [start];
    for (const { x, y } of queue)
      for (let nextX = x - 4; nextX <= x + 4; nextX++)
        for (let nextY = y - 2; nextY <= 10; nextY++) {
          if (seen.has(`${nextX},${nextY}`) || !stands(nextX, nextY)) continue;
          seen.add(`${nextX},${nextY}`);
          queue.push({ x: nextX, y: nextY });
        }
    for (const { symbol, x, y } of places("SLFRVDUCG")) expect(seen.has(`${x},${y}`), `${symbol} at ${x},${y}`).toBe(true);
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
