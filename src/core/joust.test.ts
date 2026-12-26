import { describe, expect, it } from "vitest";
import { JOUST_LEVEL } from "./joust.ts";

const SCREEN = 20;
const places = (symbols: string) =>
  JOUST_LEVEL.flatMap((row, y) => [...row].flatMap((symbol, x) => (symbols.includes(symbol) ? [{ symbol, x, y }] : []))).sort((a, b) => a.x - b.x);

/** Tiles of open floor around a rider. */
const lane = (x: number) => {
  const open = (at: number) => JOUST_LEVEL[9]![at] !== undefined && JOUST_LEVEL[9]![at] !== "#" && JOUST_LEVEL[10]![at] === "#";
  let left = x;
  let right = x;
  while (open(left - 1)) left--;
  while (open(right + 1)) right++;
  return { left, right, tiles: right - left + 1 };
};

describe("joust level", () => {
  it("is ten to twelve screens long", () => {
    expect(JOUST_LEVEL[0]!.length / SCREEN).toBeGreaterThanOrEqual(10);
    expect(JOUST_LEVEL[0]!.length / SCREEN).toBeLessThanOrEqual(12);
  });

  it("shows the first rider alone, behind a fence that stops it", () => {
    const [first, next] = places("EBAMWYHQead");
    expect(first!.symbol).toBe("H");
    expect(next!.x - first!.x).toBeGreaterThan(SCREEN / 2);
    const fence = lane(first!.x).left - 1;
    expect([JOUST_LEVEL[8]![fence], JOUST_LEVEL[9]![fence]]).toEqual(["#", "#"]);
    // Seen from this side before the hero has to go down.
    expect(first!.x - fence).toBeLessThanOrEqual(13);
    expect(fence).toBeGreaterThan(places("P")[0]!.x + 5);
  });

  it("gives every rider sixteen tiles of open floor, without low ceilings, and never two in one lane", () => {
    const riders = places("H");
    expect(riders.length).toBeGreaterThanOrEqual(4);
    expect(new Set(riders.map(({ x }) => lane(x).left)).size).toBe(riders.length);
    for (const { x } of riders) {
      const { left, right, tiles } = lane(x);
      expect(tiles, `rider at ${x}`).toBeGreaterThanOrEqual(16);
      for (const row of JOUST_LEVEL.slice(0, 9)) expect(row.slice(left, right + 1)).not.toContain("#");
    }
  });

  it("leaves a rider's lane only over a fence or away from its rider", () => {
    for (const { x } of places("H")) {
      const { left } = lane(x);
      if (JOUST_LEVEL[10]![left - 1] === ".") expect(x - left, `rider at ${x}`).toBeGreaterThan(10);
    }
  });

  it("combines riders with others, spikes and stands to climb", () => {
    const riders = places("H");
    for (const symbols of ["EB", "A", "^"]) expect(riders.some(({ x }) => places(symbols).some((other) => Math.abs(other.x - x) < 10)), symbols).toBe(true);
  });

  it("wakes no rider at a checkpoint", () => {
    for (const { x } of places("C")) for (const rider of places("H")) expect(Math.abs(rider.x - x)).toBeGreaterThanOrEqual(13);
  });

  it("hides one extra life and gives weapons", () => {
    expect(places("U")).toHaveLength(1);
    expect(places("SLFR").length).toBeGreaterThanOrEqual(2);
  });

  it("hides the life off the way: up and back from the steps", () => {
    const { x, y } = places("U")[0]!;
    const row = JOUST_LEVEL[y + 5]!;
    expect(y).toBeLessThanOrEqual(3);
    expect(row.indexOf("#", x), "the steps come later").toBeGreaterThan(x);
  });

  it("shows the blades alone, and then in the lanes of the riders", () => {
    const blades = places("!");
    expect(blades.length).toBeGreaterThan(0);
    for (const { symbol, x } of places("EBAMWYHQead")) expect(Math.abs(x - blades[0]!.x), `${symbol} at ${x}`).toBeGreaterThanOrEqual(10);
    const shared = places("H").filter(({ x }) => blades.some((b) => b.x >= lane(x).left && b.x <= lane(x).right));
    expect(shared.length).toBeGreaterThanOrEqual(2);
  });
});
