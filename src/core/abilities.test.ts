import { describe, expect, it } from "vitest";
import { blink, burn, COOLDOWN_MS, secondsLeft, technique } from "./abilities.ts";
import { ENEMY_KINDS } from "./enemies.ts";

const open = { solid: () => false, supports: () => false };
const size = { width: 2000, height: 384 };

describe("blink", () => {
  it("travels 120 px along the aim", () => {
    expect(blink({ x: 100, y: 320 }, { x: 1, y: 0 }, open, size)).toEqual({ x: 220, y: 320 });
    expect(blink({ x: 500, y: 320 }, { x: 0, y: -1 }, open, size)).toEqual({ x: 500, y: 200 });
  });

  it("never ends inside a wall", () => {
    const wall = { ...open, solid: (x: number) => x >= 200 && x < 260 };
    const { x } = blink({ x: 100, y: 320 }, { x: 1, y: 0 }, wall, size);
    expect(x).toBeGreaterThan(100);
    expect(x + 12).toBeLessThanOrEqual(200);
  });

  it("never leaves the map", () => {
    expect(blink({ x: 40, y: 320 }, { x: -1, y: 0 }, open, size).x).toBeGreaterThanOrEqual(12);
    expect(blink({ x: 1990, y: 320 }, { x: 1, y: 0 }, open, size).x).toBeLessThanOrEqual(1990);
  });

  it("stays put when there is no room", () => {
    const closed = { ...open, solid: () => true };
    expect(blink({ x: 100, y: 320 }, { x: 1, y: 0 }, closed, size)).toEqual({ x: 100, y: 320 });
  });
});

describe("technique", () => {
  it("copies each enemy with its own attack, forward from the player", () => {
    const looks = ENEMY_KINDS.map((kind) => technique(kind, { x: 100, y: 320 }, 1).map((a) => a.look));
    expect(looks).toEqual([["charge"], ["bolt", "bolt", "bolt"], ["feather", "feather", "feather"], ["bomb"], ["axe"], ["orb"], ["ride"], ["swipe"]]);
    for (const kind of ENEMY_KINDS) {
      expect(technique(kind, { x: 100, y: 320 }, 1).every((a) => a.vx > 0 || a.x > 100)).toBe(true);
      expect(technique(kind, { x: 100, y: 320 }, -1).every((a) => a.vx < 0 || a.x < 100)).toBe(true);
    }
  });

  it("throws the axe of the lookout in an arc", () => {
    const [axe] = technique("lookout", { x: 100, y: 320 }, 1);
    expect(axe!.vy).toBeLessThan(0);
    expect(axe!.gravity).toBeGreaterThan(0);
  });

  it("shoots the orb straight, and runs through everyone farther than the squire", () => {
    const one = (kind: "gargoyle" | "rider" | "spawn" | "squire") => technique(kind, { x: 100, y: 320 }, 1)[0]!;
    expect(one("gargoyle")).toMatchObject({ vy: 0, gravity: 0 });
    expect(one("rider").pierces).toBe(true);
    expect(one("rider").range).toBeGreaterThan(one("squire").range);
  });

  it("swings the arm of the spawn close, but harder than any other copy", () => {
    const [swipe] = technique("spawn", { x: 100, y: 320 }, 1);
    expect(swipe!.range).toBeLessThan(150);
    const others = ENEMY_KINDS.filter((kind) => kind !== "spawn").flatMap((kind) => technique(kind, { x: 100, y: 320 }, 1));
    expect(swipe!.damage).toBeGreaterThan(Math.max(...others.map(({ damage }) => damage)));
  });
});

it("counts whole seconds left on the cooldown", () => {
  expect(COOLDOWN_MS).toEqual({ sunrev: 6000, magda: 12000, sibila: 8000 });
  expect(secondsLeft(6000, 0)).toBe(6);
  expect(secondsLeft(6000, 5999)).toBe(1);
  expect(secondsLeft(6000, 6000)).toBe(0);
});

describe("burn", () => {
  const total = (ms: number, frame: number) => {
    let fire = { leftMs: ms, tickMs: 450 };
    let ticks = 0;
    while (fire.leftMs > 0) {
      const next = burn(fire, frame, 450);
      ticks += next.ticks;
      fire = next;
    }
    return ticks;
  };

  it("hurts the same whatever the frame rate", () => {
    for (const ms of [1000, 2200, 3000]) for (const frame of [4, 16, 64, 700, 5000]) expect(total(ms, frame), `${ms} by ${frame}`).toBe(Math.floor(ms / 450));
  });
});
