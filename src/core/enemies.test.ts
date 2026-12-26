import { describe, expect, it } from "vitest";
import { ENEMY_SPECS, fly, hides, isBuried, isHanging, isSpent, spawnEnemy, step, takeOff, type Attack, type EnemyKind, type EnemyState, type Flight, type World } from "./enemies.ts";
import { DIFFICULTIES } from "./difficulty.ts";
import type { Point } from "./vitals.ts";
import { fire, HEROES } from "./weapons.ts";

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

describe("lookout", () => {
  const near = { x: 150, y: 290 };

  it("stays hidden in its window until the player is close", () => {
    const { state, attacks } = simulate(at("lookout", 300), { x: 900, y: 290 }, 5000);
    expect(hides(state)).toBe(true);
    expect(attacks).toHaveLength(0);
  });

  it("never leaves its window", () => {
    const { trail } = simulate(at("lookout", 300), near, 12_000);
    expect(new Set(trail.map(({ x, y }) => `${x},${y}`))).toEqual(new Set(["300,320"]));
  });

  it("leans out, warns, throws an axe in an arc to where the player was and hides again", () => {
    const warned = simulate(at("lookout", 300), near, 16).state;
    expect(warned.mode).toBe("windup");
    expect(hides(warned)).toBe(false);
    const { attacks, trail } = simulate(warned, { x: 500, y: 100 }, 4000);
    const axe = attacks[0]!;
    expect(axe).toMatchObject({ look: "axe", blastRadius: 0 });
    expect(axe.vy).toBeLessThan(0);
    // Time to come down to the height of the player.
    const flight = (-axe.vy + Math.sqrt(axe.vy ** 2 + 2 * axe.gravity * (near.y - axe.y))) / axe.gravity;
    expect(axe.x + axe.vx * flight).toBeCloseTo(near.x, 0);
    expect(trail.some(hides)).toBe(true);
  });

  it("warns for 400 ms or more even at the fastest pace", () => {
    const fastest = Math.max(...DIFFICULTIES.map(({ pace }) => pace));
    expect(ENEMY_SPECS.lookout.windupMs / fastest).toBeGreaterThanOrEqual(400);
  });

  it("stays out long enough for every hero to beat it with their own weapon", () => {
    const { trail } = simulate(at("lookout", 300), near, 3000);
    const exposedMs = trail.findIndex((s, i) => i > 0 && hides(s)) * 16;
    for (const hero of HEROES) {
      const { cooldownMs, shots } = fire(hero, "normal", { x: 1, y: 0 });
      const needed = Math.ceil(ENEMY_SPECS.lookout.health / shots[0]!.damage) * cooldownMs;
      expect(exposedMs, hero).toBeGreaterThan(needed * 1.5);
    }
  });

  it("does not lean out onto a player standing in front of the window", () => {
    expect(simulate(at("lookout", 300), { x: 310, y: 290 }, 3000).trail.every(hides)).toBe(true);
  });

  it("has no window when Sunrev summons it, so it never hides", () => {
    const { trail, attacks } = simulate(spawnEnemy("lookout", { x: 300, y: 320 }, true), { x: 310, y: 290 }, 6000);
    expect(trail.some(hides)).toBe(false);
    expect(attacks.length).toBeGreaterThan(1);
  });

  it("is the only one that hides", () => {
    for (const kind of ["squire", "crossbow", "raven", "bomber"] as const) expect(hides(at(kind, 300))).toBe(false);
  });
});

describe("gargoyle", () => {
  const near = { x: 120, y: 290 };

  it("never moves nor leaves, whatever the player does", () => {
    for (const target of [near, { x: 310, y: 290 }, { x: 600, y: 100 }, undefined]) {
      const { trail } = simulate(at("gargoyle", 300), target, 12_000);
      expect(new Set(trail.map(({ x, y }) => `${x},${y}`))).toEqual(new Set(["300,320"]));
    }
  });

  it("turns to face the player, also while it rests", () => {
    const resting = { ...at("gargoyle", 300), timer: 60_000 };
    expect(simulate(resting, { x: 500, y: 290 }, 32).state.facing).toBe(1);
    expect(simulate(resting, { x: 100, y: 290 }, 32).state.facing).toBe(-1);
  });

  it("charges and then shoots where the player was, from the mouth of the cannon", () => {
    const warned = simulate(at("gargoyle", 300), near, 16).state;
    expect(warned.mode).toBe("windup");
    expect(simulate(warned, { x: 100, y: 0 }, ENEMY_SPECS.gargoyle.windupMs - 32).attacks).toHaveLength(0);
    const { attacks } = simulate(warned, { x: 500, y: 0 }, ENEMY_SPECS.gargoyle.windupMs + 32);
    expect(attacks).toHaveLength(1);
    const orb = attacks[0]!;
    expect(orb).toMatchObject({ look: "orb", gravity: 0 });
    expect(orb.x).toBeLessThan(300);
    const flight = (near.x - orb.x) / orb.vx;
    expect(flight).toBeGreaterThan(0);
    expect(orb.y + orb.vy * flight).toBeCloseTo(near.y, 0);
  });

  it("is tougher than the crossbow and slower to fire", () => {
    const { gargoyle, crossbow } = ENEMY_SPECS;
    expect(gargoyle.health).toBeGreaterThan(crossbow.health);
    expect(gargoyle.windupMs).toBeGreaterThan(crossbow.windupMs);
    expect(gargoyle.windupMs + gargoyle.restMs).toBeGreaterThan(crossbow.windupMs + crossbow.restMs);
  });
});

it("remembers where the player was, although the game passes the player itself, who keeps moving", () => {
  for (const kind of ["gargoyle", "rider", "spawn"] as const) {
    const player = { x: 250, y: 290 };
    const warned = step(at(kind, 300), player, world, 16).state;
    expect(warned.mode, kind).toBe("windup");
    player.x = 900;
    expect(warned.aim, kind).toEqual({ x: 250, y: 290 });
  }
});

it("warns for 400 ms or more even at the fastest pace, with every campaign enemy", () => {
  const fastest = Math.max(...DIFFICULTIES.map(({ pace }) => pace));
  for (const kind of ["lookout", "gargoyle", "rider", "spawn"] as const)
    expect(ENEMY_SPECS[kind].windupMs / fastest, kind).toBeGreaterThanOrEqual(400);
});

it("aims where the player was at the warning, even when the same player object moves on", () => {
  for (const kind of ["crossbow", "raven", "bomber", "gargoyle"] as const) {
    const player = { x: 300, y: 290 };
    const enemy = spawnEnemy(kind, { x: 400, y: kind === "raven" ? 200 : 320 });
    const { state } = step(enemy, player, { solid: () => false, supports: (_x, y) => y >= 320 }, 16);
    expect(state.mode, kind).toBe("windup");
    player.x = 900;
    expect(state.aim, kind).toEqual({ x: 300, y: 290 });
  }
});

describe("the flight of an attack", () => {
  const plain: Attack = { look: "skull", x: 100, y: 200, vx: 0, vy: 0, gravity: 0, damage: 0, range: 900, blastRadius: 0, pierces: false };
  const trail = (attack: Attack, ms: number) => {
    const flights: Flight[] = [takeOff(attack)];
    for (let t = 0; t < ms; t += 10) flights.push(fly(attack, flights.at(-1)!, 0.01));
    return flights;
  };

  it("waits under its mark, springs out of the floor and falls back", () => {
    const spike: Attack = { ...plain, look: "spine", y: 320, vy: -200, gravity: 800, mark: { ms: 500, floor: 320 } };
    const flights = trail(spike, 1100);
    const waiting = flights.filter((flight) => isHanging(spike, flight));
    expect(waiting.length).toBeGreaterThan(45);
    expect(waiting.every(({ x, y }) => x === 100 && y === 320)).toBe(true);
    const out = flights.slice(waiting.length);
    expect(out[0]!.y).toBeLessThan(320);
    expect(Math.min(...out.map(({ y }) => y))).toBeCloseTo(295, -1);
    expect(out.at(-1)!.y).toBeGreaterThanOrEqual(320);
  });

  it("bounces to the same height every time, and goes on", () => {
    const flights = trail({ ...plain, vx: 100, gravity: 1000, bounce: { y: 310, up: 300 } }, 3000);
    expect(flights.every(({ y }) => y <= 310)).toBe(true);
    const tops = flights.filter(({ y }, i) => i > 60 && y < (flights[i - 1]?.y ?? 0) && y <= (flights[i + 1]?.y ?? 0)).map(({ y }) => y);
    expect(tops.length).toBeGreaterThanOrEqual(3);
    for (const top of tops) expect(Math.abs(top - 265)).toBeLessThan(4);
    expect(flights.at(-1)!.x).toBeCloseTo(400, 0);
  });

  it("is pulled back to where it left, and ends there", () => {
    const axe: Attack = { ...plain, vx: 400, pull: -400, range: 400 };
    const flights = trail(axe, 2100);
    expect(Math.max(...flights.map(({ x }) => x))).toBeCloseTo(300, -1);
    const end = flights.find((flight) => isSpent(axe, flight))!;
    expect(Math.abs(end.x - 100)).toBeLessThan(12);
    expect(end.vx).toBeLessThan(0);
  });
});

describe("what comes out of the floor", () => {
  const spike: Attack = {
    look: "spine", x: 100, y: 320, vx: 0, vy: -200, gravity: 800, damage: 0, range: 900, blastRadius: 0, pierces: true,
    mark: { ms: 300, floor: 320 },
  };
  const after = (attack: Attack, ms: number) => {
    let flight = takeOff(attack);
    for (let t = 0; t < ms; t += 16) flight = fly(attack, flight, 0.016);
    return flight;
  };

  it("is over the moment it goes back in, and not before", () => {
    expect(isBuried(spike, after(spike, 200))).toBe(false);
    expect(isBuried(spike, after(spike, 500))).toBe(false);
    expect(isBuried(spike, after(spike, 850))).toBe(true);
  });

  it("does not end what falls from the sky on its mark", () => {
    const rock: Attack = { ...spike, look: "rock", y: 0, vy: 80 };
    expect(isBuried(rock, after(rock, 1500))).toBe(false);
  });
});
