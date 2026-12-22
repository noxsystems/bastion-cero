import { expect, it } from "vitest";
import { TEST_LEVEL } from "./level.ts";
import { isLedge, isSolid, SOLID_TILES, tileIndex } from "./tiles.ts";

const rows = ["..^^", "====", "....", "####", "####", "####"];
const at = (x: number, y: number) => tileIndex(rows, x, y);

it("draws the bright floor edge only where nothing solid is above", () => {
  expect([at(0, 3), at(1, 3), at(2, 3)]).toEqual([0, 1, 0]);
  expect([at(0, 4), at(1, 4)]).toEqual([10, 11]);
  expect(at(0, 5)).not.toBe(at(0, 3));
});

it("tells apart air, ledges, spikes and solid stone", () => {
  expect(at(0, 0)).toBe(-1);
  expect([at(2, 0), at(3, 0)]).toEqual([8, 9]);
  expect(isLedge(at(0, 1))).toBe(true);
  expect(SOLID_TILES).not.toContain(at(0, 1));
  expect(SOLID_TILES).not.toContain(at(2, 0));
  for (const y of [3, 4, 5]) expect(SOLID_TILES).toContain(at(1, y));
});

it("covers every solid cell of the level and nothing else", () => {
  TEST_LEVEL.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      expect(SOLID_TILES.includes(tileIndex(TEST_LEVEL, x, y))).toBe(symbol === "#");
    });
  });
});

it("draws ice and belts as solid floor, with stone going on under them", () => {
  const floor = ["~~<>", "####", "####"];
  const top = [0, 1, 2, 3].map((x) => tileIndex(floor, x, 0));
  // Four pictures of their own, besides the two of the floor.
  expect(new Set([...top, 0, 1]).size).toBe(6);
  for (const index of top) expect(SOLID_TILES).toContain(index);
  expect(tileIndex(floor, 0, 1)).toBe(tileIndex(["####", "####"], 0, 1));
  expect(["#", "~", "<", ">", "=", "-", "|", "!", undefined].map(isSolid)).toEqual([true, true, true, true, false, false, false, false, false]);
});

it("leaves rails and blades out of the floor: they draw themselves", () => {
  expect(["-", "|", "!"].map((symbol) => tileIndex([symbol], 0, 0))).toEqual([-1, -1, -1]);
});
