import { describe, expect, it } from "vitest";
import { ARENA_WIDTH, BOSS_HEALTH, damageBoss, spawnBoss, stepBoss, type BossState } from "./boss.ts";
import type { Attack } from "./enemies.ts";

const arena = { left: 1000, floor: 320 };
const start = () => spawnBoss(arena);

function fight(from: BossState, playerX: number, ms: number) {
  let state = from;
  const attacks: { at: number; attack: Attack }[] = [];
  const trail: BossState[] = [];
  for (let t = 0; t < ms; t += 16) {
    const next = stepBoss(state, { x: playerX, y: 290 }, arena, 16);
    state = next.state;
    attacks.push(...next.attacks.map((attack) => ({ at: t, attack })));
    trail.push(state);
  }
  return { state, attacks, trail };
}

describe("gatekeeper", () => {
  it("announces every attack before it lands and rests with the core open after it", () => {
    const { trail, attacks } = fight(start(), 1100, 12_000);
    const modes = trail.map((s) => s.mode).filter((mode, i, all) => mode !== all[i - 1]);
    expect(modes.slice(0, 7)).toEqual(["idle", "windup", "strike", "open", "idle", "windup", "strike"]);
    expect(attacks.length).toBeGreaterThan(0);
    const firstStrike = trail.findIndex((s) => s.mode === "strike");
    expect(attacks[0]!.at / 16).toBeGreaterThanOrEqual(firstStrike - 1);
  });

  it("alternates ground waves towards the player and falling rocks", () => {
    const { attacks } = fight(start(), 1100, 12_000);
    const waves = attacks.filter(({ attack }) => attack.look === "wave");
    const rocks = attacks.filter(({ attack }) => attack.look === "rock");
    expect(waves.length).toBeGreaterThan(0);
    expect(waves.every(({ attack }) => attack.vx < 0 && attack.y > 290)).toBe(true);
    expect(rocks.length).toBeGreaterThanOrEqual(4);
    expect(rocks.some(({ attack }) => Math.abs(attack.x - 1100) < 1)).toBe(true);
    expect(rocks.every(({ attack }) => attack.x > arena.left && attack.x < arena.left + ARENA_WIDTH)).toBe(true);
  });

  it("only leaps below half health, high enough to run under, and lands on the other side", () => {
    const leaps = (state: BossState) => fight(state, 1100, 6000).trail.filter((s) => s.attack === "leap" && s.mode === "strike");
    expect(leaps(start())).toHaveLength(0);
    const angry = leaps({ ...start(), health: BOSS_HEALTH / 2 - 1 });
    expect(angry.length).toBeGreaterThan(0);
    const middle = angry.filter((s) => Math.abs(s.x - (arena.left + ARENA_WIDTH / 2)) < 60);
    expect(middle.length).toBeGreaterThan(0);
    expect(middle.every((s) => s.lift > 100)).toBe(true);
    const xs = angry.map((s) => s.x);
    expect(Math.min(...xs)).toBeGreaterThan(arena.left);
    expect(Math.max(...xs)).toBeLessThan(arena.left + ARENA_WIDTH);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(200);
  });

  it("sends a wave to each side when the leap lands", () => {
    const { attacks, trail } = fight({ ...start(), health: 20, turn: 1 }, 1100, 3500);
    const waves = attacks.filter(({ attack }) => attack.look === "wave");
    expect(waves.map(({ attack }) => Math.sign(attack.vx)).sort()).toEqual([-1, 1]);
    expect(trail.at(-1)!.lift).toBe(0);
  });

  it("takes double damage with the core open and half with it closed", () => {
    expect(damageBoss({ ...start(), mode: "open" }, 10).health).toBe(BOSS_HEALTH - 20);
    expect(damageBoss(start(), 10).health).toBe(BOSS_HEALTH - 5);
  });

  it("falls for good at zero health", () => {
    const dead = damageBoss({ ...start(), health: 3, mode: "open" }, 10);
    expect(dead).toMatchObject({ health: 0, mode: "defeated" });
    const later = fight(dead, 1100, 5000);
    expect(later.state.mode).toBe("defeated");
    expect(later.attacks).toHaveLength(0);
    expect(damageBoss(dead, 10)).toBe(dead);
  });
});
