import { describe, expect, it } from "vitest";
import { CATACOMBS_LEVEL } from "./catacombs.ts";
import { TILE } from "./level.ts";
import { PLATFORM, platformAt, railsOf } from "./platforms.ts";

const rails = railsOf(CATACOMBS_LEVEL);
const first = (symbols: string) => Math.min(...CATACOMBS_LEVEL.map((row) => row.search(new RegExp(`[${symbols}]`))).filter((x) => x >= 0));
const lifts = rails.filter(({ from, to }) => from.x === to.x);

describe("catacombs level", () => {
  it("shows a platform alone first, over firm ground, and then over a pit without enemies", () => {
    const [intro, pit] = rails.toSorted((a, b) => a.from.x - b.from.x);
    const under = (x: number) => CATACOMBS_LEVEL[10]![x / TILE];
    expect([under(intro!.from.x), under(intro!.to.x)]).toEqual(["#", "#"]);
    expect(under(pit!.from.x)).toBe("-");
    expect(first("EBAMWead") * TILE).toBeGreaterThan(pit!.to.x + PLATFORM.width + 6 * TILE);
  });

  it("has platforms across and platforms up and down", () => {
    expect(lifts.length).toBeGreaterThanOrEqual(3);
    expect(rails.length - lifts.length).toBeGreaterThanOrEqual(5);
  });

  it("changes platforms in the air at a moment when both wait side by side", () => {
    const lift = lifts.at(-1)!;
    const raft = rails.filter(({ from, to }) => from.x < to.x && to.x < lift.from.x).toSorted((a, b) => b.to.x - a.to.x)[0]!;
    const period = 2 * (((raft.to.x - raft.from.x) / PLATFORM.speed) * 1000 + PLATFORM.waitMs);
    // The raft reaches its end as the lift reaches the bottom, and both wait there.
    for (const ms of [period / 2, period / 2 + PLATFORM.waitMs - 1, period * 7.5]) {
      const [a, b] = [platformAt(raft, ms), platformAt(lift, ms)];
      expect(b.x - a.x - PLATFORM.width).toBeLessThanOrEqual(TILE);
      expect(b.y).toBeCloseTo(a.y);
    }
  });

  it("keeps one surprise for later: a few blades between a checkpoint and a lift, away from where one waits for it", () => {
    const floor = CATACOMBS_LEVEL[9]!;
    expect(floor.match(/!+/g)).toEqual(["!!"]);
    const blades = floor.indexOf("!");
    expect(blades - floor.lastIndexOf("C", blades)).toBeGreaterThanOrEqual(3);
    expect(floor.indexOf("|", blades) - blades).toBeGreaterThanOrEqual(5);
    expect(blades).toBeGreaterThan(60);
  });
});
