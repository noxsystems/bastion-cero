import { describe, expect, it } from "vitest";
import { pickUp } from "./arsenal.ts";
import { nextStage, startRun, vitalsFor } from "./run.ts";
import { hit, MAX_LIVES, newVitals } from "./vitals.ts";

const start = { x: 80, y: 320 };

describe("run", () => {
  it("starts on the first stage with nothing gained", () => {
    expect(startRun()).toMatchObject({ stage: 0, score: 0, defeats: 0, gained: 0 });
    expect(vitalsFor(startRun(), 3, start)).toEqual(newVitals(3, start));
  });

  it("carries score, weapon, cards and lives to the next stage", () => {
    const arsenal = pickUp("laser");
    const run = nextStage(startRun(), { score: 900, lives: 2, arsenal, defeats: 7, gained: 4 }, 2);
    expect(run).toEqual({ stage: 1, score: 900, lives: 2, arsenal, defeats: 7, gained: 4 });
    expect(vitalsFor(run!, 3, start).lives).toBe(2);
  });

  it("begins each stage with full health at its own start, far checkpoints forgotten", () => {
    const hurt = hit(newVitals(3, { x: 6000, y: 320 }), 0).vitals;
    const run = nextStage(startRun(), { ...startRun(), lives: hurt.lives }, 2);
    expect(vitalsFor(run!, 3, start)).toEqual({ ...newVitals(3, start), lives: hurt.lives });
  });

  it("keeps the extra lives earned", () => {
    const run = nextStage(startRun(), { ...startRun(), lives: MAX_LIVES }, 2);
    expect(vitalsFor(run!, 3, start).lives).toBe(MAX_LIVES);
  });

  it("has no next stage after the last one", () => {
    expect(nextStage({ ...startRun(), stage: 9 }, startRun(), 10)).toBeUndefined();
  });
});
