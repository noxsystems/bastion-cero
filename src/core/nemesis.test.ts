import { describe, expect, it } from "vitest";
import { ARENA_WIDTH } from "./boss.ts";
import type { Attack } from "./enemies.ts";
import { damageNemesis, NEMESES, nemesisBox, nemesisPose, spawnNemesis, stepNemesis, type NemesisState } from "./nemesis.ts";
import { HEROES, type Hero } from "./weapons.ts";

const arena = { left: 1000, floor: 320 };
const inside = (x: number) => x > arena.left && x < arena.left + ARENA_WIDTH;

function fight(hero: Hero, playerX: number, ms: number, from: Partial<NemesisState> = {}) {
  let state: NemesisState = { ...spawnNemesis(hero, arena), ...from };
  const attacks: Attack[] = [];
  const trail: NemesisState[] = [];
  for (let t = 0; t < ms; t += 16) {
    const next = stepNemesis(state, { x: playerX, y: 292 }, arena, 16);
    state = next.state;
    attacks.push(...next.attacks);
    trail.push(state);
  }
  return { state, attacks, trail };
}

describe("nemesis", () => {
  it("is a different one for each hero", () => {
    expect(new Set(HEROES.map((hero) => NEMESES[hero].name)).size).toBe(3);
  });

  it.each(HEROES)("of %s announces every strike and ends its pattern exhausted", (hero) => {
    const { trail } = fight(hero, 1200, 12_000);
    const modes = trail.map((s) => s.mode).filter((mode, i, all) => mode !== all[i - 1]);
    modes.forEach((mode, i) => {
      if (mode === "strike") expect(modes[i - 1]).toBe("windup");
      if (mode === "open") expect(modes[i - 1]).toBe("strike");
    });
    expect(modes.filter((mode) => mode === "open").length).toBeGreaterThan(0);
    expect(trail.every((s) => inside(s.x))).toBe(true);
  });

  it("Cenit lunges across the floor, low enough to jump over", () => {
    const { trail } = fight("sunrev", 1100, 4000);
    const lunge = trail.filter((s) => s.mode === "strike" && s.attack === "main");
    expect(lunge[0]!.x - lunge.at(-1)!.x).toBeGreaterThan(150);
    expect(nemesisBox(lunge[0]!).height).toBeLessThan(50);
    expect(nemesisBox(trail[0]!).height).toBeGreaterThan(60);
  });

  it("Cenit calls a ray of light over the player and others around", () => {
    const { attacks } = fight("sunrev", 1200, 12_000);
    const rays = attacks.filter((a) => a.look === "ray");
    expect(rays.length).toBeGreaterThanOrEqual(4);
    expect(rays.some((a) => Math.abs(a.x - 1200) < 1)).toBe(true);
    expect(rays.every((a) => inside(a.x) && a.vy > 0)).toBe(true);
  });

  it("Ferula throws flasks that break and drinks life, never above the maximum", () => {
    const { attacks, state } = fight("magda", 1200, 12_000, { health: 40 });
    const flasks = attacks.filter((a) => a.look === "flask");
    expect(flasks.length).toBeGreaterThanOrEqual(3);
    expect(flasks.every((a) => a.blastRadius > 0)).toBe(true);
    expect(state.health).toBeGreaterThan(40);
    expect(fight("magda", 1200, 12_000).state.health).toBe(NEMESES.magda.health);
  });

  it("Argos shoots a fan of arrows and reappears on the far side", () => {
    const { attacks, trail } = fight("sibila", 1500, 12_000);
    expect(attacks.filter((a) => a.look === "arrow").length).toBeGreaterThanOrEqual(6);
    const jumps = trail.filter((s, i) => i > 0 && Math.abs(s.x - trail[i - 1]!.x) > 100);
    expect(jumps.length).toBeGreaterThan(0);
    expect(jumps.every((s) => s.x < arena.left + ARENA_WIDTH / 2)).toBe(true);
  });

  it("takes double damage when exhausted and falls for good", () => {
    const start = spawnNemesis("sunrev", arena);
    expect(damageNemesis(start, 10).health).toBe(start.health - 10);
    expect(damageNemesis({ ...start, mode: "open" }, 10).health).toBe(start.health - 20);
    const dead = damageNemesis({ ...start, health: 1 }, 10);
    expect(dead).toMatchObject({ health: 0, mode: "defeated" });
    expect(damageNemesis(dead, 10)).toBe(dead);
    expect(stepNemesis(dead, { x: 1200, y: 292 }, arena, 16)).toEqual({ state: dead, attacks: [] });
  });

  it("shows a pose for each mode", () => {
    const state = spawnNemesis("sibila", arena);
    expect(nemesisPose({ ...state, mode: "windup" }, 0)).toEqual({ sheet: "fight", frame: 1 });
    expect(nemesisPose({ ...state, mode: "strike" }, 0)).toEqual({ sheet: "fight", frame: 2 });
    expect(nemesisPose({ ...state, mode: "open" }, 0)).toEqual({ sheet: "fight", frame: 4 });
    expect(nemesisPose({ ...state, mode: "defeated" }, 0)).toEqual({ sheet: "move", frame: 4 });
    expect(nemesisPose({ ...state, moved: 2 }, 0).sheet).toBe("move");
    expect(nemesisPose({ ...state, moved: 0 }, 0)).toEqual({ sheet: "fight", frame: 0 });
  });
});
