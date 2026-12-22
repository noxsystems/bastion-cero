import { describe, expect, it } from "vitest";
import { pickPose, SHEETS, type Motion } from "./poses.ts";
import { HEROES } from "./weapons.ts";

const still: Motion = {
  hero: "magda", now: 0, grounded: true, moving: false, walking: false, crouching: false, sinceShotMs: Infinity,
  aim: { x: 1, y: 0 }, airMs: 0, falling: false, sinceLandMs: Infinity, sinceHurtMs: Infinity, sinceDeathMs: undefined,
};
const D = Math.SQRT1_2;

/** Every frame shown over a stretch of time, without repeats in a row. */
function frames(motion: Partial<Motion>, clock: keyof Motion, ms: number): string[] {
  const seen: string[] = [];
  for (let t = 0; t <= ms; t += 10) {
    const { sheet, frame } = pickPose({ ...still, ...motion, [clock]: t });
    if (seen.at(-1) !== `${sheet}${frame}`) seen.push(`${sheet}${frame}`);
  }
  return seen;
}

describe("pickPose", () => {
  it("loops six frames when walking and twelve when running", () => {
    const loop = (sheet: string, count = 6) => [...Array.from({ length: count }, (_, i) => i + 1), 1].map((f) => sheet + f);
    expect(frames({ moving: true }, "now", 2000).slice(0, 13)).toEqual(loop("run", 12));
    expect(frames({ moving: true, walking: true }, "now", 2000).slice(0, 7)).toEqual(loop("walk"));
  });

  it("runs twice as smooth, not twice as fast", () => {
    const at = (now: number) => pickPose({ ...still, moving: true, now }).frame;
    expect([at(39), at(40), at(479), at(480)]).toEqual([1, 2, 12, 1]);
  });

  it("takes off, spins a full turn and then falls", () => {
    expect(frames({ grounded: false }, "airMs", 330)).toEqual(["jump2", "jump3", "jump4", "jump5", "jump6"]);
    expect(pickPose({ ...still, grounded: false, airMs: 500, falling: true })).toMatchObject({ sheet: "jump", frame: 7 });
  });

  it("plays death once and stays down, above any other state", () => {
    expect(frames({ sinceHurtMs: 0, crouching: true }, "sinceDeathMs", 3000)).toEqual(["death1", "death2", "death3", "death4"]);
  });

  it("points the weapon where the player aims", () => {
    const aimed = (x: number, y: number) => pickPose({ ...still, sinceShotMs: 0, aim: { x, y } }).frame;
    const poses = [aimed(1, 0), aimed(D, -D), aimed(0, -1), aimed(D, D)];
    expect(new Set(poses).size).toBe(4);
    expect(aimed(-D, -D)).toBe(aimed(D, -D));
  });

  it("swings Sunrev's sword through three frames", () => {
    expect(frames({ hero: "sunrev" }, "sinceShotMs", 200)).toEqual(["attack1", "attack2", "attack3"]);
  });

  it("shows damage and crouching", () => {
    for (const hero of HEROES) {
      const hurt = pickPose({ ...still, hero, sinceHurtMs: 0 });
      const crouch = pickPose({ ...still, hero, crouching: true });
      expect([hurt.sheet, crouch.sheet]).toEqual(["moves", "moves"]);
      expect(hurt.frame).not.toBe(crouch.frame);
    }
  });

  it("never asks for a frame the sheet does not have", () => {
    for (const hero of HEROES)
      for (let t = 0; t < 2000; t += 10)
        for (const motion of [
          { now: t }, { now: t, moving: true }, { airMs: t, grounded: false }, { sinceShotMs: t }, { sinceDeathMs: t },
        ]) {
          const { sheet, frame } = pickPose({ ...still, hero, ...motion });
          expect(frame).toBeLessThan(SHEETS[hero][sheet]);
        }
  });
});
