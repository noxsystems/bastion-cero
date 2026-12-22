import { describe, expect, it } from "vitest";
import { HitFlash } from "./flash.ts";

/** Share of the time spent white, hit every `everyMs` for two seconds. */
function whiteness(everyMs: number): number {
  const flash = new HitFlash();
  let white = 0;
  for (let ms = 0; ms < 2000; ms += 10) {
    if (ms % everyMs === 0) flash.hit();
    if (flash.on) white++;
    flash.update(10);
  }
  return white / 200;
}

describe("the flash of a hit", () => {
  it("is seen at once and ends soon", () => {
    const flash = new HitFlash();
    expect(flash.on).toBe(false);
    flash.hit();
    expect(flash.on).toBe(true);
    flash.update(60);
    expect(flash.on).toBe(false);
  });

  it("lets the picture be seen under constant fire", () => {
    for (const everyMs of [10, 40, 80, 130]) expect(whiteness(everyMs), `a hit every ${everyMs} ms`).toBeLessThan(0.35);
  });

  it("answers every hit of a slow weapon", () => {
    expect(whiteness(400)).toBeGreaterThan(0.1);
  });
});
