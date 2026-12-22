import { describe, expect, it } from "vitest";
import { HERO_STATS } from "./heroes.ts";
import { TILE } from "./level.ts";
import {
  BELT_SPEED, dragged, dropMs, GRAVITY, heroSpeed, JUMP, ridesBelts, surfaceOf, surfaceUnder, WALK, type Surface,
} from "./motion.ts";

const FRAME = 1 / 60;
const speeds = Object.values(HERO_STATS).map(({ speed }) => speed);
const slowest = Math.min(...speeds);
const fastest = Math.max(...speeds);

/** Pixels moved in `seconds` holding the same keys. */
function travel(wanted: number, surface: Surface, seconds: number, start = 0): number {
  let speed = start;
  let x = 0;
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    speed = heroSpeed(speed, wanted, surface, FRAME);
    x += speed * FRAME;
  }
  return x;
}

/** A full jump, step by step like the physics does it. */
function leap(gravity: number): { height: number; seconds: number } {
  let [y, vy, steps, height] = [0, -JUMP, 0, 0];
  do {
    vy += GRAVITY * gravity * FRAME;
    y += vy * FRAME;
    steps++;
    height = Math.max(height, -y);
  } while (y < 0);
  return { height, seconds: steps * FRAME };
}

describe("surfaces", () => {
  it("reads ice and belts from the map, and everything else as plain floor", () => {
    expect(["~", "<", ">", "#", "=", undefined].map(surfaceOf)).toEqual(["ice", "left", "right", "plain", "plain", "plain"]);
  });

  it("uses what is under the middle of the feet, or under the foot that still stands", () => {
    const at = (row: string) => (x: number) => row[Math.floor(x / TILE)];
    expect(surfaceUnder(at("#>"), 30, 12, 0)).toBe("plain");
    expect(surfaceUnder(at("#>"), 34, 12, 0)).toBe("right");
    expect(surfaceUnder(at(">."), 36, 12, 0)).toBe("right");
    expect(surfaceUnder(at(".~"), 28, 12, 0)).toBe("ice");
  });
});

describe("plain floor and air", () => {
  it("obeys the keys at once, as always", () => {
    expect(heroSpeed(0, 220, "plain", FRAME)).toBe(220);
    expect(heroSpeed(220, 0, "plain", FRAME)).toBe(0);
    expect(heroSpeed(-220, 220, undefined, FRAME)).toBe(220);
  });
});

describe("ice", () => {
  it("is hard to start on", () => {
    expect(travel(slowest, "ice", 0.25)).toBeLessThan((slowest * 0.25) / 3);
    expect(travel(slowest, "ice", 2)).toBeGreaterThan(slowest);
  });

  it("is hard to stop on, but nobody slides more than four tiles", () => {
    for (const speed of speeds) {
      expect(travel(0, "ice", 3, speed)).toBeGreaterThan(1.5 * TILE);
      expect(travel(0, "ice", 3, speed)).toBeLessThan(4 * TILE);
    }
  });

  it("ends up still, not trembling", () => {
    expect(heroSpeed(1, 0, "ice", FRAME)).toBe(0);
  });
});

describe("belts", () => {
  it("drag whoever is idle", () => {
    expect(travel(0, "right", 1)).toBeCloseTo(BELT_SPEED);
    expect(travel(0, "left", 1)).toBeCloseTo(-BELT_SPEED);
    expect(BELT_SPEED).toBeGreaterThan(60);
  });

  it("slow down the slowest hero but never stop them", () => {
    const against = travel(slowest, "left", 1);
    expect(against).toBeGreaterThan(slowest * 0.45);
    expect(against).toBeLessThan(slowest * 0.6);
  });

  it("beat only the slow walk of the slowest hero", () => {
    expect(travel(slowest * WALK, "left", 1)).toBeLessThan(0);
  });

  const world = {
    solid: (x: number, y: number) => y >= 320 && x < 640 && x >= 0 || x >= 600,
    supports: (x: number, y: number) => y >= 320 && x < 640 && x >= 0,
  };
  it("carry an enemy with the floor", () => {
    expect(dragged({ x: 300, y: 320, width: 28 }, "right", 0.5, world)).toBeCloseTo(300 + BELT_SPEED / 2);
    expect(dragged({ x: 300, y: 320, width: 28 }, "ice", 0.5, world)).toBe(300);
  });

  it("neither push an enemy into a wall nor over an edge", () => {
    expect(dragged({ x: 585, y: 320, width: 28 }, "right", FRAME, world)).toBe(585);
    expect(dragged({ x: 14.5, y: 320, width: 28 }, "left", FRAME, world)).toBe(14.5);
  });

  it("leave alone those who fly or are fixed to the castle", () => {
    expect(["raven", "lookout", "gargoyle"].map(ridesBelts)).toEqual([false, false, false]);
    expect(["squire", "crossbow", "bomber", "rider", "spawn"].every(ridesBelts)).toBe(true);
  });
});

describe("jumps", () => {
  it("clear two tiles with the usual gravity", () => {
    expect(leap(1).height).toBeGreaterThan(2 * TILE);
    expect(leap(1).height).toBeLessThan(3 * TILE);
  });

  it("clear five tiles with half the gravity, and last twice as long", () => {
    expect(leap(0.5).height).toBeGreaterThan(5 * TILE);
    expect(leap(0.5).height).toBeLessThan(5.5 * TILE);
    expect(leap(0.5).seconds / leap(1).seconds).toBeCloseTo(2, 1);
  });

  it("take the slowest hero over the gaps the map guide allows", () => {
    expect(leap(1).seconds * slowest).toBeGreaterThan(4 * TILE);
    expect(leap(0.5).seconds * slowest).toBeGreaterThan(8 * TILE);
    expect(leap(0.5).seconds * fastest).toBeLessThan(13 * TILE);
  });

  it("drop through a ledge as far whatever the gravity", () => {
    const fallen = (gravity: number) => (GRAVITY * gravity * (dropMs(gravity) / 1000) ** 2) / 2;
    expect(dropMs(1)).toBe(220);
    expect(fallen(0.5)).toBeCloseTo(fallen(1));
  });
});
