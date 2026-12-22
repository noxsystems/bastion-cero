import { describe, expect, it } from "vitest";
import { ENEMY_KINDS, spawnEnemy, step, type EnemyState } from "./enemies.ts";
import { followPlayer, wantsToFight, type Leader } from "./shadow.ts";

function follow(start: EnemyState, leader: (ms: number) => Leader, ms: number): EnemyState[] {
  const trail = [start];
  for (let t = 0; t < ms; t += 16) trail.push(followPlayer(trail.at(-1)!, leader(t), 16));
  return trail;
}

describe("shadow", () => {
  it("moves the way the player moves and faces the same side", () => {
    for (const kind of ENEMY_KINDS) {
      for (const facing of [1, -1] as const) {
        const trail = follow(spawnEnemy(kind, { x: 500, y: 320 }), (t) => ({ x: 500 + facing * 0.252 * t, y: 320, facing }), 1500);
        const last = trail.at(-1)!;
        expect((last.x - 500) * facing, `${kind} ${facing}`).toBeGreaterThan(200);
        expect(last.facing).toBe(facing);
        const late = trail.slice(40);
        expect(late.every((s, i) => i === 0 || (s.x - late[i - 1]!.x) * facing >= 0)).toBe(true);
      }
    }
  });

  it("never moves against the player when they turn around", () => {
    const beside = follow(spawnEnemy("squire", { x: 456, y: 320 }), () => ({ x: 500, y: 320, facing: 1 }), 500).at(-1)!;
    const turning = follow(beside, (t) => ({ x: 500 - 0.22 * t, y: 320, facing: -1 }), 600);
    expect(turning.every((s, i) => i === 0 || s.x <= turning[i - 1]!.x)).toBe(true);
  });

  it("stays beside the player and goes up and down with them", () => {
    const squire = follow(spawnEnemy("squire", { x: 500, y: 320 }), () => ({ x: 500, y: 192, facing: 1 }), 2000).at(-1)!;
    expect(squire.y).toBe(192);
    expect(Math.abs(squire.x - 500)).toBeGreaterThan(20);
    expect(Math.abs(squire.x - 500)).toBeLessThan(70);
    const raven = follow(spawnEnemy("raven", { x: 500, y: 200 }), () => ({ x: 500, y: 320, facing: 1 }), 2000).at(-1)!;
    expect(raven.y).toBeLessThan(260);
    expect(raven.homeY).toBe(raven.y);
  });

  it("leaves to fight only when rested and an enemy is in reach", () => {
    const resting = { ...spawnEnemy("crossbow", { x: 500, y: 320 }), timer: 300 };
    const ready = { ...resting, timer: 0 };
    const near = { x: 650, y: 290 };
    expect(wantsToFight(ready, near)).toBe(true);
    expect(wantsToFight(resting, near)).toBe(false);
    expect(wantsToFight(ready, { x: 1200, y: 290 })).toBe(false);
    expect(wantsToFight(ready, undefined)).toBe(false);
    expect(wantsToFight({ ...ready, mode: "windup", timer: 200 }, undefined)).toBe(true);
  });

  it("floats a gargoyle beside the player, off the ground", () => {
    const gargoyle = follow(spawnEnemy("gargoyle", { x: 500, y: 320 }, true), () => ({ x: 500, y: 320, facing: 1 }), 2000).at(-1)!;
    expect(gargoyle.y).toBeLessThan(300);
    expect(gargoyle.y).toBeGreaterThan(250);
    expect(Math.abs(gargoyle.x - 500)).toBeLessThan(70);
  });

  it("sends a rider only at nearby enemies, and it returns after a short run", () => {
    const rider = spawnEnemy("rider", { x: 500, y: 320 }, true);
    expect(wantsToFight(rider, { x: 790, y: 290 })).toBe(false);
    expect(wantsToFight(spawnEnemy("rider", { x: 500, y: 320 }), { x: 790, y: 290 })).toBe(true);
    const near = { x: 620, y: 290 };
    expect(wantsToFight(rider, near)).toBe(true);
    // Shadows run over gaps too: there is no floor here.
    const nowhere = { solid: () => false, supports: () => false };
    let state = rider;
    let farthest = 0;
    let ms = 0;
    do {
      state = step(state, near, nowhere, 16).state;
      farthest = Math.max(farthest, state.x - 500);
      ms += 16;
    } while (state.mode !== "idle" && ms < 5000);
    expect(farthest).toBeGreaterThan(120);
    expect(farthest).toBeLessThan(220);
    expect(ms).toBeLessThan(2000);
    // Rested first, so it goes back to the player before charging again.
    expect(wantsToFight(state, near)).toBe(false);
  });
});
