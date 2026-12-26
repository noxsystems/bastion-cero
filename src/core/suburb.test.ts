import { describe, expect, it } from "vitest";
import { AMBUSHES } from "./ambush.ts";
import { ENEMY_SPECS } from "./enemies.ts";
import { CASTLE_LEVEL, TILE } from "./level.ts";
import { SUBURB_LEVEL } from "./suburb.ts";

const SCREEN = 20;
const GROUND = 9;
const at = (x: number, y: number) => SUBURB_LEVEL[y]?.[x] ?? ".";
const stands = (x: number, y: number) => "#=".includes(at(x, y + 1)) && !"#=^".includes(at(x, y));
const places = (symbols: string) =>
  SUBURB_LEVEL.flatMap((row, y) => [...row].flatMap((symbol, x) => (symbols.includes(symbol) ? [{ symbol, x, y }] : []))).sort((a, b) => a.x - b.x);
const windows = places("W");

/** Every cell the hero can stand on from the start: two tiles up, three across, any drop. */
function reachable(): Set<string> {
  const start = places("P")[0]!;
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [start as { x: number; y: number }];
  for (const { x, y } of queue)
    for (let nextX = x - 4; nextX <= x + 4; nextX++)
      for (let nextY = y - 2; nextY <= GROUND; nextY++) {
        if (seen.has(`${nextX},${nextY}`) || !stands(nextX, nextY)) continue;
        seen.add(`${nextX},${nextY}`);
        queue.push({ x: nextX, y: nextY });
      }
  return seen;
}

describe("suburb level", () => {
  it("is about twelve screens long, without a nemesis", () => {
    expect(SUBURB_LEVEL[0]!.length / SCREEN).toBe(12);
    expect(places("N")).toHaveLength(0);
  });

  it("has two checkpoints or more, the last one on the screen before the boss", () => {
    const checkpoints = places("C");
    const boss = places("G")[0]!.x;
    expect(checkpoints.length).toBeGreaterThanOrEqual(2);
    expect(checkpoints.at(-1)!.x).toBeGreaterThanOrEqual(boss - SCREEN);
  });

  it("has every box, enemy and ambush", () => {
    for (const symbol of ["S", "L", "F", "R", "V", "D", "U", "E", "B", "A", "M", "W", ...Object.keys(AMBUSHES)])
      expect(places(symbol).length, symbol).toBeGreaterThan(0);
  });

  it("shows the lookout alone first, and then combined and at different heights", () => {
    const [first] = places("EBAMWead");
    expect(first!.symbol).toBe("W");
    expect(places("EBAMead")[0]!.x - first!.x).toBeGreaterThan(SCREEN / 2);
    expect(windows.some((w) => places("EBAM").some((e) => Math.abs(e.x - w.x) < 10))).toBe(true);
    expect(new Set(windows.map(({ y }) => y)).size).toBeGreaterThanOrEqual(3);
  });

  it("lets the sword reach every window, from footing beside it", () => {
    const footing = reachable();
    for (const { x, y } of windows) expect(footing.has(`${x - 1},${y}`) || footing.has(`${x + 1},${y}`), `window at ${x},${y}`).toBe(true);
  });

  it("lets the hero reach every power-up and the boss room", () => {
    const footing = reachable();
    for (const { symbol, x, y } of places("SLFRVDUCG")) expect(footing.has(`${x},${y}`), `${symbol} at ${x},${y}`).toBe(true);
  });

  it("keeps windows clear of walls, ledges and each other", () => {
    for (const { x, y } of windows)
      for (const side of [-1, 0, 1]) for (const up of [0, 1, 2]) expect("#=^", `window at ${x},${y}`).not.toContain(at(x + side, y - up));
    windows.forEach((w, i) => expect(i === 0 || w.x - windows[i - 1]!.x >= 4).toBe(true));
  });

  it("brings the hero back out of sight of every lookout", () => {
    for (const { x } of places("PC"))
      for (const w of windows) expect(Math.abs(w.x - x) * TILE, `${x} seen from ${w.x}`).toBeGreaterThan(ENEMY_SPECS.lookout.sight);
  });

  it("is a little harder than the castle: more enemies on each screen", () => {
    const density = (map: readonly string[]) => (map.join("").match(/[EBAMWead]/g) ?? []).length / (map[0]!.length / SCREEN);
    expect(density(SUBURB_LEVEL)).toBeGreaterThan(density(CASTLE_LEVEL));
    expect(density(SUBURB_LEVEL)).toBeLessThan(density(CASTLE_LEVEL) * 1.5);
  });

  it("keeps one surprise for the end: a few blades, with nobody ahead", () => {
    const blades = places("!");
    expect(blades.length).toBeGreaterThan(0);
    expect(blades.at(-1)!.x - blades[0]!.x).toBeLessThan(3);
    expect(places("EBAMWead").filter(({ x }) => x > blades[0]!.x - 6)).toEqual([]);
  });
});
