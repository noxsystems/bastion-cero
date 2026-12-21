import { describe, expect, it } from "vitest";
import { spawnEnemy, step, type Attack, type EnemyKind, type EnemyState, type World } from "./enemies.ts";
import type { Point } from "./vitals.ts";

/** Floor at y=320 from x=0 to x=1000, with a wall at x=600. */
const world: World = {
  solid: (x, y) => (y >= 320 && x >= 0 && x < 1000) || (x >= 600 && x < 632 && y >= 200),
  supports: (x, y) => y >= 320 && x >= 0 && x < 1000,
};

function simulate(start: EnemyState, target: Point | undefined, ms: number) {
  let state = start;
  const attacks: Attack[] = [];
  const trail: EnemyState[] = [];
  for (let t = 0; t < ms; t += 16) {
    const next = step(state, target, world, 16);
    state = next.state;
    attacks.push(...next.attacks);
    trail.push(state);
  }
  return { state, attacks, trail };
}

const at = (kind: EnemyKind, x: number, y = 320) => spawnEnemy(kind, { x, y });

describe("squire", () => {
  it("patrols and turns at edges and walls", () => {
    const { trail } = simulate(at("squire", 40), undefined, 40_000);
    const xs = trail.map((s) => s.x);
    expect(Math.min(...xs)).toBeGreaterThan(0);
    expect(Math.max(...xs)).toBeLessThan(600);
    expect(new Set(trail.map((s) => s.facing)).size).toBe(2);
  });

  it("charges a player at its height, but not one far above", () => {
    const fastest = (target: Point) => {
      const { trail } = simulate(at("squire", 300), target, 900);
      return Math.max(...trail.slice(1).map((s, i) => Math.abs(s.x - trail[i]!.x)));
    };
    expect(fastest({ x: 420, y: 292 })).toBeGreaterThan(3);
    expect(fastest({ x: 420, y: 150 })).toBeLessThan(2);
  });
});

describe("crossbow", () => {
  it("holds its ground at shooting distance, warns for 400 ms and shoots where the player was", () => {
    const start = at("crossbow", 300);
    const aiming = simulate(start, { x: 100, y: 290 }, 32).state;
    expect(aiming.mode).toBe("windup");
    expect(simulate(aiming, { x: 100, y: 0 }, 352).attacks).toHaveLength(0);
    const { state, attacks } = simulate(aiming, { x: 100, y: 0 }, 480);
    expect(state.x).toBe(300);
    expect(attacks).toHaveLength(1);
    expect(attacks[0]).toMatchObject({ look: "bolt", gravity: 0 });
    expect(attacks[0]!.vx).toBeLessThan(0);
    expect(Math.abs(attacks[0]!.vy)).toBeLessThan(30);
  });

  it("ignores a player out of sight", () => {
    expect(simulate(at("crossbow", 300), { x: 900, y: 290 }, 3000).attacks).toHaveLength(0);
  });
});

describe("chasing", () => {
  it("squire turns around and runs after a player behind it", () => {
    const { trail } = simulate({ ...at("squire", 300), timer: 5000 }, { x: 560, y: 120 + 100 }, 1500);
    expect(trail.at(-1)!.facing).toBe(1);
    expect(trail.at(-1)!.x).toBeGreaterThan(400);
  });

  it("squire jumps a gap and a wall to reach the player", () => {
    const broken: World = {
      solid: (x, y) => (y >= 320 && !(x >= 200 && x < 296)) || (x >= 400 && x < 464 && y >= 256),
      supports: (x, y) => broken.solid(x, y),
    };
    let state: EnemyState = { ...at("squire", 120), timer: 60_000 };
    for (let t = 0; t < 12_000 && (state.x < 520 || state.vy !== 0); t += 16) {
      state = step(state, { x: Math.min(state.x + 200, 700), y: 290 }, broken, 16).state;
    }
    expect(state.x).toBeGreaterThanOrEqual(520);
    expect(state.y).toBe(320);
  });

  it("shooters back off when the player is close and approach when far", () => {
    for (const kind of ["crossbow", "bomber"] as const) {
      const resting = { ...at(kind, 300), timer: 60_000 };
      const close = simulate(resting, { x: 240, y: 290 }, 1000).state;
      expect(close.x).toBeGreaterThan(310);
      expect(close.facing).toBe(-1);
      expect(simulate(resting, { x: 10, y: 290 }, 1000).state.x).toBeLessThan(290);
    }
  });

  it("shooters never back into a gap or a wall", () => {
    const resting = { ...at("crossbow", 40), timer: 60_000 };
    const { state } = simulate(resting, { x: 100, y: 290 }, 5000);
    expect(state.x).toBeGreaterThan(0);
    expect(state.y).toBe(320);
  });

  it("raven follows the player and changes side after each dive", () => {
    const target = { x: 700, y: 290 };
    const { trail } = simulate(at("raven", 400, 160), target, 12_000);
    const dives = trail.filter((s, i) => s.mode === "windup" && trail[i - 1]?.mode !== "windup").map((s) => Math.sign(s.x - target.x));
    expect(dives.length).toBeGreaterThanOrEqual(3);
    expect(new Set(dives)).toEqual(new Set([-1, 1]));
  });
});

describe("raven", () => {
  it("dives at the player and climbs back to its height", () => {
    const { trail } = simulate(at("raven", 300, 160), { x: 340, y: 290 }, 1500);
    expect(Math.max(...trail.map((s) => s.y))).toBeGreaterThan(260);
    const back = simulate(trail.at(-1)!, undefined, 4000).state;
    expect(back.y).toBe(160);
  });
});

describe("bomber", () => {
  it("throws a bomb in an arc that reaches the player", () => {
    const target = { x: 120, y: 290 };
    const bomb = simulate(at("bomber", 300), target, 1000).attacks[0]!;
    expect(bomb).toMatchObject({ look: "bomb" });
    expect(bomb.vy).toBeLessThan(0);
    expect(bomb.blastRadius).toBeGreaterThan(0);
    let { x, y, vy } = bomb;
    for (let t = 0; t < 3 && !(vy > 0 && y >= target.y); t += 0.001) {
      vy += bomb.gravity * 0.001;
      x += bomb.vx * 0.001;
      y += vy * 0.001;
    }
    expect(Math.abs(x - target.x)).toBeLessThan(6);
  });
});
