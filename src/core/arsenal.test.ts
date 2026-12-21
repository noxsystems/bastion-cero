import { expect, it } from "vitest";
import { EMPTY_ARSENAL, inHand, pickUp, spare, swap } from "./arsenal.ts";

it("starts with the hero's own weapon and nothing to swap to", () => {
  expect(inHand(EMPTY_ARSENAL)).toBe("normal");
  expect(spare(EMPTY_ARSENAL)).toBeUndefined();
  expect(swap(EMPTY_ARSENAL)).toBe(EMPTY_ARSENAL);
});

it("puts a picked weapon in hand and swaps back and forth with the own one", () => {
  const laser = pickUp("laser");
  expect([inHand(laser), spare(laser)]).toEqual(["laser", "normal"]);
  const own = swap(laser);
  expect([inHand(own), spare(own)]).toEqual(["normal", "laser"]);
  expect(swap(own)).toEqual(laser);
});

it("replaces only the special weapon with the next box", () => {
  const flame = pickUp("flame");
  expect([inHand(flame), spare(flame)]).toEqual(["flame", "normal"]);
});
