import { describe, expect, it } from "vitest";
import { INVULNERABLE_MS, MAX_LIVES, addLife, addShield, fall, heal, hit, isInvulnerable, newVitals, reachCheckpoint, withMaxHealth, type Vitals } from "./vitals.ts";

const start = { x: 10, y: 20 };

describe("vitals", () => {
  it("starts with three lives and full health", () => {
    expect(newVitals(3, start)).toMatchObject({ lives: 3, health: 3, checkpoint: start });
  });

  it("ignores damage while invulnerable and takes it again right after", () => {
    const first = hit(newVitals(3, start), 1000);
    expect(first.outcome).toBe("hurt");
    expect(first.vitals.health).toBe(2);
    const during = hit(first.vitals, 1000 + INVULNERABLE_MS - 1);
    expect(during).toEqual({ outcome: "ignored", vitals: first.vitals });
    expect(isInvulnerable(first.vitals, 1000 + INVULNERABLE_MS)).toBe(false);
    expect(hit(first.vitals, 1000 + INVULNERABLE_MS).vitals.health).toBe(1);
  });

  it("loses a life at zero health and returns with full health at the checkpoint", () => {
    const moved = reachCheckpoint(newVitals(1, start), { x: 300, y: 40 });
    const { outcome, vitals } = hit(moved, 500);
    expect(outcome).toBe("lifeLost");
    expect(vitals).toMatchObject({ lives: 2, health: 1, checkpoint: { x: 300, y: 40 } });
    expect(isInvulnerable(vitals, 501)).toBe(true);
  });

  it("loses a life when falling, even while invulnerable", () => {
    const hurt = hit(newVitals(3, start), 0).vitals;
    expect(fall(hurt, 1)).toMatchObject({ outcome: "lifeLost", vitals: { lives: 2, health: 3 } });
  });

  it("ends the run on the third lost life", () => {
    let vitals: Vitals = newVitals(3, start);
    const outcomes = [1, 2, 3].map((now) => {
      const result = fall(vitals, now);
      vitals = result.vitals;
      return result.outcome;
    });
    expect(outcomes).toEqual(["lifeLost", "lifeLost", "gameOver"]);
    expect(vitals).toMatchObject({ lives: 0, health: 0 });
  });

  it("never moves the checkpoint backwards", () => {
    const far = reachCheckpoint(newVitals(3, start), { x: 300, y: 40 });
    expect(reachCheckpoint(far, { x: 100, y: 40 })).toBe(far);
  });

  it("spends the shield before health, one hit each", () => {
    let vitals = addShield(newVitals(3, start));
    const outcomes = [0, 1, 2].map((n) => {
      const result = hit(vitals, n * INVULNERABLE_MS);
      vitals = result.vitals;
      return [result.outcome, vitals.shield, vitals.health];
    });
    expect(outcomes).toEqual([["blocked", 1, 3], ["blocked", 0, 3], ["hurt", 0, 2]]);
  });

  it("does not stack shields and loses them with the life", () => {
    const shielded = addShield(addShield(newVitals(3, start)));
    expect(shielded.shield).toBe(2);
    expect(fall(shielded, 0).vitals.shield).toBe(0);
  });

  it("adds lives up to the limit", () => {
    let vitals = addLife(newVitals(3, start));
    expect(vitals.lives).toBe(4);
    for (let i = 0; i < 20; i++) vitals = addLife(vitals);
    expect(vitals.lives).toBe(MAX_LIVES);
  });

  it("heals without passing the maximum", () => {
    const full = newVitals(5, start);
    expect(heal(full)).toBe(full);
    expect(heal(hit(full, 0).vitals).health).toBe(5);
  });

  it("changes hero with full health and keeps lives and checkpoint", () => {
    const worn = fall(reachCheckpoint(newVitals(3, start), { x: 99, y: 1 }), 0).vitals;
    expect(withMaxHealth(worn, 5)).toMatchObject({ health: 5, maxHealth: 5, lives: 2, checkpoint: { x: 99, y: 1 } });
  });
});
