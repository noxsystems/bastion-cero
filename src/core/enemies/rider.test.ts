import { describe, expect, it } from "vitest";
import { DIFFICULTIES } from "../difficulty.ts";
import { centre, ENEMY_SPECS, spawnEnemy, step, type EnemyState, type World } from "../enemies.ts";
import { HERO_STATS } from "../heroes.ts";
import type { Point } from "../vitals.ts";

/** Floor at y=320 from x=0 to x=2000, a wall at x=1200 and a gap from 1600. */
const world: World = {
  solid: (x, y) => (y >= 320 && x >= 0 && x < 1600) || (x >= 1200 && x < 1232 && y >= 200),
  supports: (x, y) => world.solid(x, y),
};
const rider = (x: number) => spawnEnemy("rider", { x, y: 320 });

function simulate(start: EnemyState, target: Point | undefined, ms: number, delta = 16) {
  const trail = [start];
  for (let t = 0; t < ms; t += delta) trail.push(step(trail.at(-1)!, target, world, delta).state);
  return trail;
}
const during = (trail: EnemyState[], mode: EnemyState["mode"]) => trail.filter((s) => s.mode === mode);

describe("rider", () => {
  it("waits for the player to come near", () => {
    const trail = simulate(rider(500), { x: 1100, y: 290 }, 5000);
    expect(trail.every(({ x, mode }) => x === 500 && mode === "idle")).toBe(true);
  });

  it("announces every charge standing still", () => {
    const trail = simulate(rider(500), { x: 300, y: 290 }, 8000);
    const starts = trail.filter((s, i) => s.mode === "attack" && trail[i - 1]?.mode !== "attack");
    const warnings = trail.filter((s, i) => s.mode === "windup" && trail[i - 1]?.mode !== "windup");
    expect(starts.length).toBeGreaterThanOrEqual(2);
    expect(warnings.length).toBeGreaterThanOrEqual(starts.length);
    const first = during(trail.slice(0, 60), "windup");
    expect(first.length * 16).toBeGreaterThanOrEqual(ENEMY_SPECS.rider.windupMs);
    expect(new Set(first.map(({ x }) => x)).size).toBe(1);
  });

  it("gallops past the player in a straight line, then turns around and comes back", () => {
    const target = { x: 300, y: 290 };
    const trail = simulate(rider(500), target, 6000);
    expect(new Set(trail.map(({ y }) => y))).toEqual(new Set([320]));
    const passed = trail.findIndex(({ x }) => x < target.x - 100);
    expect(passed).toBeGreaterThan(0);
    expect(trail.slice(passed).some(({ x }) => x > target.x + 100)).toBe(true);
    // One run never changes direction.
    const run = trail.slice(0, passed);
    expect(run.every((s, i) => i === 0 || s.x <= run[i - 1]!.x)).toBe(true);
  });

  it("does not follow a player who changes place during the charge", () => {
    const charging = during(simulate(rider(500), { x: 300, y: 290 }, 700), "attack")[0]!;
    const end = during(simulate(charging, { x: 900, y: 290 }, 2000), "recover")[0]!;
    expect(end.x).toBeLessThan(200);
  });

  it("brakes before a wall and before a gap", () => {
    const half = ENEMY_SPECS.rider.width / 2;
    const wall = simulate(rider(1000), { x: 1150, y: 290 }, 3000);
    expect(Math.max(...wall.map(({ x }) => x))).toBeLessThanOrEqual(1200 - half);
    expect(during(wall, "recover").length).toBeGreaterThan(0);
    const gap = simulate(rider(1400), { x: 1560, y: 290 }, 3000);
    expect(Math.max(...gap.map(({ x }) => x))).toBeLessThanOrEqual(1600 - half);
    expect(during(gap, "recover").length).toBeGreaterThan(0);
  });

  it("ignores a player far above", () => {
    expect(during(simulate(rider(500), { x: 400, y: 150 }, 3000), "windup")).toHaveLength(0);
  });

  /** Boxes on both sides, which is stricter than the round contact of the game. */
  function survives(hero: { from: number; speed: number; jumpAt: number }, pace: number): boolean {
    const { width, height } = ENEMY_SPECS.rider;
    let state: EnemyState = { ...rider(700), mode: "attack", aim: { x: hero.from, y: 292 } };
    let x = hero.from;
    let feet = 320;
    let vy = 0;
    for (let t = 0; t < 3000; t += 8) {
      if (t === hero.jumpAt) vy = -430;
      x += hero.speed * 0.008;
      if (vy !== 0 || feet < 320) {
        vy += 1100 * 0.008;
        feet = Math.min(320, feet + vy * 0.008);
        if (feet === 320) vy = 0;
      }
      state = step(state, { x, y: feet - 28 }, world, 8 * pace).state;
      const middle = centre(state);
      if (Math.abs(middle.x - x) < (width + 24) / 2 && Math.abs(middle.y - (feet - 28)) < (height + 56) / 2) return false;
      if (state.mode === "recover" && state.x < x - 60) return true;
    }
    return false;
  }

  it("can be jumped by the slowest hero, standing or running at it, with time to spare", () => {
    const slowest = Math.min(...Object.values(HERO_STATS).map(({ speed }) => speed));
    const moments = Array.from({ length: 200 }, (_, i) => i * 8);
    for (const { name, pace } of DIFFICULTIES)
      for (const speed of [0, slowest]) {
        const good = moments.filter((jumpAt) => survives({ from: 400, speed, jumpAt }, pace));
        expect(good.length * 8, `${name} at ${speed}`).toBeGreaterThanOrEqual(120);
      }
  });

  it("hits whoever does not jump", () => {
    expect(survives({ from: 400, speed: 0, jumpAt: -1 }, 1)).toBe(false);
  });
});
