import { describe, expect, it } from "vitest";
import type { Attack } from "./enemies.ts";
import { spawnBossShadow, stepBossShadow } from "./bossShadow.ts";

const leader = { x: 500, y: 320, facing: 1 as const };

function run(target: { x: number; y: number } | undefined, ms: number, from = spawnBossShadow(leader)) {
  let state = from;
  const attacks: Attack[] = [];
  const modes = new Set<string>();
  for (let t = 0; t < ms; t += 16) {
    const next = stepBossShadow(state, leader, target, 16);
    state = next.state;
    attacks.push(...next.attacks);
    modes.add(state.mode);
  }
  return { state, attacks, modes };
}

describe("boss shadow", () => {
  it("follows the player and never attacks without a target", () => {
    const { state, attacks } = run(undefined, 3000, { ...spawnBossShadow(leader), x: 0 });
    expect(Math.abs(state.x - leader.x)).toBeLessThan(120);
    expect(attacks).toHaveLength(0);
  });

  it("strikes the floor towards an enemy, after winding up", () => {
    const { attacks, modes } = run({ x: 300, y: 290 }, 4000);
    expect(modes.has("windup")).toBe(true);
    expect(attacks.length).toBeGreaterThan(1);
    expect(attacks.every((a) => a.look === "wave" && a.vx < 0 && a.damage > 0 && a.pierces)).toBe(true);
  });

  it("drops a rock on an enemy in the air", () => {
    const { attacks } = run({ x: 620, y: 160 }, 1200);
    expect(attacks[0]).toMatchObject({ look: "rock", x: 620 });
    expect(attacks[0]!.y).toBeLessThan(160);
    expect(attacks[0]!.damage).toBeGreaterThan(0);
  });

  it("ignores enemies out of reach", () => {
    expect(run({ x: 1400, y: 290 }, 3000).attacks).toHaveLength(0);
  });

  it("gives up the strike when the enemy dies or leaves during the windup", () => {
    for (const later of [undefined, { x: 1400, y: 160 }]) {
      for (const first of [{ x: 620, y: 290 }, { x: 620, y: 160 }]) {
        const winding = run(first, 100).state;
        expect(winding.mode).toBe("windup");
        expect(run(later, 2000, winding).attacks).toHaveLength(0);
      }
    }
  });
});
