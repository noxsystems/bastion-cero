import { describe, expect, it } from "vitest";
import type { World } from "./enemies.ts";
import { TILE } from "./level.ts";
import { GRAVITY, JUMP } from "./motion.ts";
import { carry, PLATFORM, platformAt, railsOf, type Rail, type Rider } from "./platforms.ts";
import type { Point } from "./vitals.ts";

const FRAME = 1 / 60;
const EMPTY: World = { solid: () => false, supports: () => false };
const across: Rail = { from: { x: 0, y: 320 }, to: { x: 320, y: 320 } };
const upright: Rail = { from: { x: 0, y: 128 }, to: { x: 0, y: 320 } };

interface Hero {
  x: number;
  y: number;
  vy: number;
  riding: boolean;
}

/** One physics step of the hero over the platform of a rail. */
function advance(hero: Hero, rail: Rail, step: number, world = EMPTY): { hero: Hero; platform: Point } {
  const before = platformAt(rail, step * FRAME * 1000);
  const platform = platformAt(rail, (step + 1) * FRAME * 1000);
  const vy = hero.vy + GRAVITY * FRAME;
  const y = hero.y + vy * FRAME;
  const rider: Rider = { x: hero.x, y, fromY: hero.y, vy, width: 24, height: 56, onFloor: false, riding: hero.riding };
  const held = carry(rider, before, platform, world);
  return { hero: held ? { ...held, vy: 0, riding: true } : { x: hero.x, y, vy, riding: false }, platform };
}

describe("rails", () => {
  it("run from one end of the marks to the other, the platform inside them", () => {
    expect(railsOf(["....", "------", "...."])).toEqual([{ from: { x: 0, y: 32 }, to: { x: 96, y: 32 } }]);
    expect(railsOf([".|.", ".|.", ".|."])).toEqual([{ from: { x: 0, y: 0 }, to: { x: 0, y: 64 } }]);
    expect(railsOf(["----.-----", ".........."])).toHaveLength(2);
  });

  it("refuse a rail too short to move, or one that enters a wall", () => {
    expect(() => railsOf(["---."])).toThrow(/0,0/);
    expect(() => railsOf([".|.", "..."])).toThrow(/1,0/);
    expect(() => railsOf([".|#", ".|."])).toThrow(/wall/);
    expect(() => railsOf(["|.", "|."])).toThrow(/wall/);
  });
});

describe("platform", () => {
  it("travels between both ends, waits there and comes back", () => {
    const trip = (320 / PLATFORM.speed) * 1000;
    const { waitMs } = PLATFORM;
    expect(platformAt(across, waitMs / 2)).toEqual(across.from);
    expect(platformAt(across, waitMs + trip / 2).x).toBeCloseTo(160);
    expect(platformAt(across, waitMs + trip + waitMs / 2)).toEqual(across.to);
    expect(platformAt(across, 2 * waitMs + trip * 1.5).x).toBeCloseTo(160);
    expect(platformAt(across, 2 * (waitMs + trip) + 1)).toEqual(across.from);
  });
});

describe("carrying", () => {
  it.each([["across", across], ["up and down", upright]])("moves the hero exactly with it, %s", (_name, rail) => {
    let hero: Hero = { x: rail.from.x + 40, y: rail.from.y, vy: 0, riding: true };
    for (let step = 0; step < 1500; step++) {
      const next = advance(hero, rail, step);
      hero = next.hero;
      expect(hero.riding).toBe(true);
      expect(hero.x - next.platform.x).toBeCloseTo(40, 6);
      expect(hero.y).toBe(next.platform.y);
    }
  });

  it("catches a falling hero, from above only", () => {
    let hero: Hero = { x: 48, y: 200, vy: 0, riding: false };
    for (let step = 0; step < 30 && !hero.riding; step++) hero = advance(hero, across, step).hero;
    expect(hero).toMatchObject({ y: 320, riding: true });
    // Jumping from below goes through it.
    hero = { x: 48, y: 340, vy: -JUMP, riding: false };
    for (let step = 0; step < 10; step++) hero = advance(hero, across, step).hero;
    expect(hero.riding).toBe(false);
    expect(hero.y).toBeLessThan(320);
  });

  it("lets go of a hero who jumps, even while it rises", () => {
    const rising = Math.round(((192 / PLATFORM.speed) + (2 * PLATFORM.waitMs) / 1000 + 1) / FRAME);
    const top = platformAt(upright, rising * FRAME * 1000).y;
    const { hero } = advance({ x: 40, y: top, vy: -JUMP, riding: true }, upright, rising);
    expect(hero.riding).toBe(false);
    expect(hero.y).toBeLessThan(top);
  });

  const rider: Rider = { x: 100, y: 320.3, fromY: 320, vy: 18, width: 24, height: 56, onFloor: false, riding: true };

  it("lets the hero slide on it when a wall is in the way", () => {
    const wall: World = { solid: (x) => x >= 112, supports: (x) => x >= 112 };
    expect(carry(rider, { x: 40, y: 320 }, { x: 41, y: 320 }, wall)).toEqual({ x: 100, y: 320 });
    expect(carry(rider, { x: 40, y: 320 }, { x: 39, y: 320 }, wall)).toEqual({ x: 99, y: 320 });
  });

  it("leaves the hero behind rather than crush them against a ceiling", () => {
    const ceiling: World = { solid: (_x, y) => y < 264, supports: (_x, y) => y < 264 };
    expect(carry(rider, { x: 40, y: 320 }, { x: 40, y: 319 }, ceiling)).toBeUndefined();
  });

  it("leaves the hero on the floor or the ledge it goes down through", () => {
    const ledge: World = { solid: () => false, supports: (_x, y) => y >= 320 && y < 352 };
    expect(carry(rider, { x: 40, y: 320 }, { x: 40, y: 321 }, ledge)).toBeUndefined();
  });

  it("does not drag a hero who stands on firm floor next to it", () => {
    const beside = { ...rider, x: 30, y: 320, onFloor: true, riding: false };
    expect(carry(beside, { x: 40, y: 320 }, { x: 41, y: 320 }, EMPTY)).toBeUndefined();
    expect(carry({ ...beside, x: 45 }, { x: 40, y: 320 }, { x: 41, y: 320 }, EMPTY)).toBeDefined();
  });

  it("is within reach of a jump from the floor two tiles below", () => {
    expect(JUMP ** 2 / (2 * GRAVITY)).toBeGreaterThan(2 * TILE);
  });
});
