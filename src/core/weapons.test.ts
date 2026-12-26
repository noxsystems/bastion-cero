import { describe, expect, it } from "vitest";
import { fire, HEROES, SLASH_RADIUS, WEAPONS } from "./weapons.ts";

const right = { x: 1, y: 0 };

describe("fire", () => {
  it("shoots one projectile along the aim, except the five-way spread", () => {
    for (const weapon of WEAPONS) {
      const { shots } = fire("magda", weapon, { x: 0, y: -1 });
      expect(shots).toHaveLength(weapon === "spread" ? 5 : 1);
      const middle = shots[Math.floor(shots.length / 2)];
      expect(middle?.velocity.x).toBeCloseTo(0);
      expect(middle?.velocity.y).toBeLessThan(0);
    }
  });

  it("fans the spread evenly around the aim", () => {
    const angles = fire("magda", "spread", right).shots.map((s) => Math.atan2(s.velocity.y, s.velocity.x));
    expect(angles.map((a) => Math.round((a * 180) / Math.PI))).toEqual([-24, -12, 0, 12, 24]);
  });

  it("gives each weapon its own trait", () => {
    const shot = (weapon: (typeof WEAPONS)[number]) => fire("magda", weapon, right).shots[0]!;
    expect(shot("normal")).toMatchObject({ pierces: false, blastRadius: 0 });
    expect(shot("laser").pierces).toBe(true);
    expect(shot("flame").range).toBeLessThan(shot("normal").range / 3);
    expect(shot("rocket").blastRadius).toBeGreaterThan(0);
  });

  it("transforms every weapon into each hero's own", () => {
    for (const weapon of WEAPONS) {
      const [sunrev, magda, sibila] = HEROES.map((hero) => fire(hero, weapon, right));
      // Sword: strong. Machine gun: fast. Drone: seeks its target.
      expect(sunrev!.shots[0]!.damage).toBeGreaterThan(magda!.shots[0]!.damage);
      expect(magda!.cooldownMs).toBeLessThan(sibila!.cooldownMs);
      expect(sibila!.shots.every((s) => s.homing)).toBe(true);
      expect([...sunrev!.shots, ...magda!.shots].some((s) => s.homing)).toBe(false);
    }
  });

  it("lets every shot cross the whole screen, except the sword and the flame", () => {
    const screen = 640;
    for (const hero of HEROES) {
      for (const weapon of WEAPONS) {
        const short = weapon === "flame" || (hero === "sunrev" && weapon === "normal");
        const ranges = fire(hero, weapon, right).shots.map((s) => s.range);
        expect(ranges.every((range) => range > screen), `${hero} ${weapon}`).toBe(!short);
      }
    }
  });

  it("makes the plain sword a close slash that cuts through", () => {
    const slash = fire("sunrev", "normal", right).shots[0]!;
    expect(slash.range).toBeLessThan(120);
    expect(slash.pierces).toBe(true);
  });

  it("lets the sword reach past the body of a boss and cut with its whole drawing", () => {
    expect(fire("sunrev", "normal", right).shots[0]!.range).toBeGreaterThanOrEqual(100);
    // The slash is drawn 44 px tall.
    expect(2 * SLASH_RADIUS).toBeGreaterThanOrEqual(40);
    expect(2 * SLASH_RADIUS).toBeLessThanOrEqual(44);
  });
});
