import { describe, expect, it } from "vitest";
import { ENEMY_SPECS, HALF_SPAWN, hides, spawnEnemy, step, type Attack, type EnemyState, type World } from "../enemies.ts";
import { HERO_STATS } from "../heroes.ts";
import type { Point } from "../vitals.ts";
import { split } from "./spawn.ts";

/** Floor at y=320 from x=0 to x=1000, with a wall at x=600. */
const world: World = {
  solid: (x, y) => (y >= 320 && x >= 0 && x < 1000) || (x >= 600 && x < 632 && y >= 200),
  supports: (x, y) => world.solid(x, y),
};
const spawn = (x: number) => spawnEnemy("spawn", { x, y: 320 });

function simulate(start: EnemyState, target: Point | undefined, ms: number) {
  const trail = [start];
  const attacks: Attack[] = [];
  for (let t = 0; t < ms; t += 16) {
    const next = step(trail.at(-1)!, target, world, 16);
    trail.push(next.state);
    attacks.push(...next.attacks);
  }
  return { trail, attacks, last: trail.at(-1)! };
}
const landed = (state: EnemyState) => simulate(state, undefined, 3000).last;
const reach = (from: number, { x, range }: Attack) => Math.abs(x - from) + range;

describe("spawn", () => {
  it("lurches towards the player, slower than any hero walks", () => {
    const { last } = simulate(spawn(500), { x: 200, y: 290 }, 2000);
    const speed = (500 - last.x) / 2;
    expect(speed).toBeGreaterThan(20);
    expect(speed).toBeLessThan(Math.min(...Object.values(HERO_STATS).map((hero) => hero.speed)) * 0.45);
    expect(last.facing).toBe(-1);
  });

  it("never walks into a gap or a wall", () => {
    expect(simulate(spawn(40), { x: -200, y: 290 }, 5000).last.x).toBeGreaterThan(0);
    expect(simulate(spawn(560), { x: 800, y: 290 }, 5000).last.x).toBeLessThan(600);
  });

  it("swings its arm only at close range, after a warning", () => {
    expect(simulate({ ...spawn(500), timer: 0 }, { x: 350, y: 290 }, 1000).attacks).toHaveLength(0);
    const { trail, attacks } = simulate(spawn(500), { x: 450, y: 290 }, 800);
    const warned = trail.filter(({ mode }) => mode === "windup");
    expect(warned.length * 16).toBeGreaterThanOrEqual(ENEMY_SPECS.spawn.windupMs);
    expect(new Set(warned.map(({ x }) => x)).size).toBe(1);
    expect(attacks).toHaveLength(1);
    expect(attacks[0]).toMatchObject({ look: "swipe", vy: 0, gravity: 0 });
    expect(attacks[0]!.vx).toBeLessThan(0);
    expect(reach(500, attacks[0]!)).toBeGreaterThanOrEqual(50);
  });

  it("gives the slowest hero time to step out of the arm", () => {
    const slowest = Math.min(...Object.values(HERO_STATS).map(({ speed }) => speed));
    for (const start of [spawn(500), { ...spawn(500), half: true }]) {
      const { sight, windupMs } = start.half ? HALF_SPAWN : ENEMY_SPECS.spawn;
      const attack = simulate(start, { x: 500 - sight + 10, y: 290 }, 1000).attacks[0]!;
      // The hit radius and half of the hero are added to the reach.
      expect(sight + (slowest * windupMs) / 1000 / 1.25).toBeGreaterThan(reach(500, attack) + 14 + 12);
    }
  });

  it("splits into two halves, smaller, faster and weaker", () => {
    const halves = split(spawn(300), world);
    expect(halves).toHaveLength(2);
    for (const half of halves) expect(half).toMatchObject({ kind: "spawn", half: true });
    const [left, right] = halves.map(landed);
    expect(right!.x - left!.x).toBeGreaterThan(HALF_SPAWN.width);
    expect([left!.y, right!.y]).toEqual([320, 320]);
    expect(HALF_SPAWN.height).toBeLessThan(ENEMY_SPECS.spawn.height);
    expect(HALF_SPAWN.health * 2).toBeLessThan(ENEMY_SPECS.spawn.health);
    const target = { x: 60, y: 290 };
    const advance = (state: EnemyState) => state.x - simulate(state, target, 500).last.x;
    expect(advance({ ...spawn(300), half: true })).toBeGreaterThan(advance(spawn(300)) * 1.5);
  });

  it("does not split again, and nobody else splits", () => {
    for (const half of split(spawn(300), world)) expect(split(half, world)).toEqual([]);
    expect(split(spawnEnemy("squire", { x: 300, y: 320 }), world)).toEqual([]);
    expect(split(spawnEnemy("spawn", { x: 300, y: 320 }, true), world)).toEqual([]);
  });

  it("keeps the halves out of the fight until the blow that split it is over", () => {
    for (const half of split(spawn(300), world)) {
      const { trail } = simulate(half, { x: 280, y: 290 }, 2000);
      const outMs = trail.findIndex((state) => !hides(state)) * 16;
      // A flame, the slowest shot that goes through, lasts 423 ms.
      expect(outMs).toBeGreaterThanOrEqual(423);
      expect(outMs).toBeLessThan(700);
      // Landing beside the player, it still gives time to react.
      expect(trail.find((state) => !hides(state))!.mode).toBe("recover");
    }
  });

  it("never throws a half into a gap or a wall", () => {
    for (const x of [20, 580, 980]) {
      for (const half of split(spawn(x), world).map(landed)) {
        expect(half.y).toBe(320);
        expect(world.supports(half.x, 321)).toBe(true);
        expect(world.solid(half.x, 310)).toBe(false);
      }
    }
  });
});
