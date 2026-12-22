import { expect, it } from "vitest";
import { SLOW_FACTOR } from "./abilities.ts";
import { BLADES, bladesAt } from "./blades.ts";
import { HERO_STATS } from "./heroes.ts";
import { TILE } from "./level.ts";

const { restMs, warnMs, outMs } = BLADES;
const cycle = restMs + warnMs + outMs;

it("rest first, warn, come out and start again", () => {
  const modes = [restMs / 2, restMs + 1, restMs + warnMs + 1, cycle + restMs / 2].map((ms) => bladesAt(ms).mode);
  expect(modes).toEqual(["rest", "warn", "out", "rest"]);
});

it("always announce themselves for at least half a second", () => {
  let warned = 0;
  for (let ms = 0; ms < cycle * 3; ms += 10) {
    const { mode } = bladesAt(ms);
    if (mode === "out") expect(warned).toBeGreaterThanOrEqual(500);
    else warned = mode === "warn" ? warned + 10 : 0;
  }
});

it("show only the tips before coming out", () => {
  for (let ms = restMs; ms < restMs + warnMs; ms += 10) {
    expect(bladesAt(ms).height).toBeGreaterThan(0);
    expect(bladesAt(ms).height).toBeLessThan(0.4);
  }
  expect(bladesAt(restMs + warnMs + outMs / 2).height).toBe(1);
  expect(bladesAt(restMs / 2).height).toBe(0);
});

it("leave the slowest hero time to run across eight tiles", () => {
  const slowest = Math.min(...Object.values(HERO_STATS).map(({ speed }) => speed));
  expect(((restMs + warnMs) / 1000) * slowest).toBeGreaterThan(8 * TILE);
});

it("are still hidden in slow time when they would already be out", () => {
  const calm = bladesAt((restMs + warnMs + 1) * SLOW_FACTOR);
  expect(calm.mode).toBe("rest");
});
