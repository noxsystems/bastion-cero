import { describe, expect, it } from "vitest";
import { ARENA_WIDTH } from "./boss.ts";
import {
  BOSSES, damageStageBoss, phaseAt, spawnStageBoss, stageBossPose, stepStageBoss, type BossKind, type StageBossState,
} from "./bosses.ts";
import type { Attack } from "./enemies.ts";

const STEP_MS = 32;
const arena = { left: 1000, floor: 320 };
const KINDS = Object.keys(BOSSES) as BossKind[];
const HALF = BOSSES.bellringer.health / 2;

/** One fight against a player who stands still. */
function fight(kind: BossKind, playerX: number, ms: number, from: Partial<StageBossState> = {}) {
  let state: StageBossState = { ...spawnStageBoss(kind, arena), ...from };
  const trail: { state: StageBossState; attacks: Attack[] }[] = [];
  for (let t = 0; t < ms; t += STEP_MS) {
    const next = stepStageBoss(state, { x: playerX, y: 292 }, arena, STEP_MS);
    state = next.state;
    trail.push(next);
  }
  return trail;
}

/** Each mode the boss goes through, once. */
function changes(trail: ReturnType<typeof fight>): StageBossState[] {
  return trail.map(({ state }) => state).filter((state, i, all) => state.mode !== all[i - 1]?.mode);
}

describe.each(KINDS)("stage boss %s", (kind) => {
  it("announces every attack", () => {
    const modes = changes(fight(kind, 1200, 15_000)).map(({ mode }) => mode);
    expect(modes).toContain("strike");
    modes.forEach((mode, i) => {
      if (mode === "strike") expect(modes[i - 1]).toBe("windup");
    });
  });

  it("throws nothing while it announces", () => {
    const trail = fight(kind, 1200, 15_000);
    expect(trail.some(({ attacks }) => attacks.length > 0)).toBe(true);
    expect(trail.filter(({ state }) => state.mode !== "strike").every(({ attacks }) => attacks.length === 0)).toBe(true);
  });

  it("stays in its room and looks for its distance", () => {
    for (const playerX of [1020, 1320, 1620]) {
      const trail = fight(kind, playerX, 8000);
      expect(trail.every(({ state: { x } }) => x > arena.left && x < arena.left + ARENA_WIDTH)).toBe(true);
    }
    const { distance } = BOSSES[kind];
    expect(Math.abs(Math.abs(fight(kind, 1040, 15_000).at(-1)!.state.x - 1040) - distance)).toBeLessThan(16);
  });

  it("takes double damage only when exhausted, and falls for good", () => {
    const start = spawnStageBoss(kind, arena);
    expect(start.health).toBe(BOSSES[kind].health);
    expect(damageStageBoss(start, 10).health).toBe(start.health - 10);
    expect(damageStageBoss({ ...start, mode: "open" }, 10).health).toBe(start.health - 20);
    const dead = damageStageBoss({ ...start, health: 1 }, 10);
    expect(dead).toMatchObject({ health: 0, mode: "defeated" });
    expect(damageStageBoss(dead, 10)).toBe(dead);
    expect(stepStageBoss(dead, { x: 1200, y: 292 }, arena, STEP_MS)).toEqual({ state: dead, attacks: [] });
  });
});

describe("phases", () => {
  it("begin under a share of the health, as many as the boss has", () => {
    const phases = [1, 0.66, 0.33].map((below) => ({ below, pace: 1, pattern: ["clapper" as const] }));
    const at = (share: number) => phaseAt(phases as [(typeof phases)[0], ...typeof phases], share).below;
    expect([1, 0.67, 0.66, 0.5, 0.33, 0.1].map(at)).toEqual([1, 1, 1, 0.66, 0.66, 0.33]);
  });
});

describe("La Campanera", () => {
  const strikes = (health: number) => fight("bellringer", 1200, 20_000, { health }).filter(({ attacks }) => attacks.length > 0);

  it("has 200 of health", () => {
    expect(BOSSES.bellringer).toMatchObject({ name: "LA CAMPANERA", health: 200 });
  });

  it("strikes the floor and sends one low wave towards the player", () => {
    const { state, attacks } = strikes(200)[0]!;
    expect(attacks).toHaveLength(1);
    expect(attacks[0]).toMatchObject({ look: "wave", y: arena.floor - 12, vy: 0 });
    expect(Math.sign(attacks[0]!.vx)).toBe(state.facing);
  });

  it("tolls rings that open from the bell, and only that leaves her exhausted", () => {
    const tolls = strikes(200).filter(({ attacks }) => attacks[0]!.look === "sound");
    expect(tolls.length).toBeGreaterThan(0);
    for (const { state, attacks } of tolls) {
      expect(attacks.every(({ x, y }) => x === state.x && y < arena.floor - 80)).toBe(true);
      expect(Math.abs(attacks.reduce((sum, { vx }) => sum + vx, 0))).toBeLessThan(1);
    }
    const seen = changes(fight("bellringer", 1200, 15_000));
    expect(seen.some(({ mode }) => mode === "open")).toBe(true);
    seen.forEach(({ mode }, i) => {
      if (seen[i - 1]?.mode === "strike") expect(mode).toBe(seen[i - 1]!.attack === "toll" ? "open" : "idle");
    });
  });

  it("is faster and tolls twice in a row under half her health", () => {
    /** Tolls between two moments of exhaustion, and when the first of those came. */
    const measure = (health: number) => {
      const trail = fight("bellringer", 1200, 20_000, { health });
      const open = trail.findIndex(({ state }) => state.mode === "open");
      return { open, tolls: trail.slice(0, open).filter(({ attacks }) => attacks[0]?.look === "sound").length };
    };
    expect(measure(HALF).tolls).toBe(1);
    expect(measure(HALF - 1).tolls).toBe(2);
    const first = (health: number) => fight("bellringer", 1200, 20_000, { health }).findIndex(({ attacks }) => attacks.length > 0);
    expect(first(HALF - 1)).toBeLessThan(first(HALF));
  });

  it("shows a pose for each mode", () => {
    const state = spawnStageBoss("bellringer", arena);
    expect(stageBossPose(state, 0)).toEqual({ sheet: "fight", frame: 0 });
    expect(stageBossPose({ ...state, mode: "windup" }, 0)).toEqual({ sheet: "fight", frame: 1 });
    expect(stageBossPose({ ...state, mode: "strike", attack: "clapper" }, 0)).toEqual({ sheet: "fight", frame: 2 });
    expect(stageBossPose({ ...state, mode: "strike", attack: "toll" }, 0)).toEqual({ sheet: "fight", frame: 3 });
    expect(stageBossPose({ ...state, mode: "open" }, 0)).toEqual({ sheet: "fight", frame: 4 });
    expect(stageBossPose({ ...state, mode: "defeated" }, 0)).toEqual({ sheet: "move", frame: 4 });
    expect([0, 1, 2, 3].map((i) => stageBossPose({ ...state, moved: 2 }, i * 140).frame)).toEqual([1, 2, 3, 1]);
  });
});

/** The slowest hero, as PlayScene moves it. Radii as in Attacks. */
const HERO = { width: 24, height: 56, stride: (188 * STEP_MS) / 1000, up: 430, gravity: 1100 };
const RADIUS: Partial<Record<Attack["look"], number>> = { wave: 12, sound: 8 };
const COLUMNS = Math.floor((ARENA_WIDTH - HERO.width) / HERO.stride);
/** Height of the feet in each step of a full jump. The first one is standing. */
const JUMP = Array.from({ length: Math.ceil((2 * HERO.up) / HERO.gravity / (STEP_MS / 1000)) }, (_, i) => {
  const t = (i * STEP_MS) / 1000;
  return HERO.up * t - (HERO.gravity * t * t) / 2;
});

/** Room to spare: nobody dodges to the exact pixel. */
const SPARE = 4;

/**
 * Follows every place the hero can be, walking and jumping, and forgets those that touch
 * the boss or an attack. `idle` never moves. Returns whether someone reaches the end unhurt.
 */
function survives(trail: ReturnType<typeof fight>, startX: number, kind: BossKind, idle = false): boolean {
  const { size } = BOSSES[kind];
  const left = arena.left + HERO.width / 2;
  const seconds = STEP_MS / 1000;
  const highest = arena.floor - Math.max(...JUMP) - HERO.height;
  let places = new Uint8Array((COLUMNS + 1) * JUMP.length);
  places[Math.round((startX - left) / HERO.stride) * JUMP.length] = 1;
  let flying: { attack: Attack; x: number; y: number; travelled: number }[] = [];
  for (const { state, attacks } of trail) {
    flying = [...flying, ...attacks.map((attack) => ({ attack, x: attack.x, y: attack.y, travelled: 0 }))]
      .map(({ attack, x, y, travelled }) => ({
        attack, x: x + attack.vx * seconds, y: y + attack.vy * seconds, travelled: travelled + Math.hypot(attack.vx, attack.vy) * seconds,
      }))
      .filter(({ attack, y, travelled }) => y < arena.floor && travelled < attack.range);
    const near = flying.filter(({ y }) => y > highest - 20);
    const hurt = (x: number, feet: number) =>
      (Math.abs(x - state.x) < (HERO.width + size.width) / 2 && feet > arena.floor - size.height) ||
      near.some((f) => {
        const dx = Math.max(Math.abs(f.x - x) - HERO.width / 2, 0);
        const dy = Math.max(Math.abs(f.y - (feet - HERO.height / 2)) - HERO.height / 2, 0);
        return Math.hypot(dx, dy) <= RADIUS[f.attack.look]! + SPARE;
      });
    const next = new Uint8Array(places.length);
    let someone = false;
    for (let place = 0; place < places.length; place++) {
      if (!places[place]) continue;
      const column = Math.floor(place / JUMP.length);
      const air = place % JUMP.length;
      for (const walk of idle ? [0] : [-1, 0, 1]) {
        if (column + walk < 0 || column + walk > COLUMNS) continue;
        for (const step of air > 0 ? [(air + 1) % JUMP.length] : idle ? [0] : [0, 1]) {
          const to = (column + walk) * JUMP.length + step;
          if (next[to] || hurt(left + (column + walk) * HERO.stride, arena.floor - JUMP[step]!)) continue;
          next[to] = 1;
          someone = true;
        }
      }
    }
    if (!someone) return false;
    places = next;
  }
  return true;
}

describe.each(KINDS)("the attacks of %s", (kind) => {
  const starts = [1030, 1100, 1200, 1300, 1400, 1600];
  const phases = BOSSES[kind].phases.map(({ below }) => ({ below, health: BOSSES[kind].health * below - 1 }));

  it.each(phases)("can always be dodged under $below of the health", ({ health }) => {
    // Long enough for a whole pattern and the start of the next one.
    expect(starts.filter((x) => !survives(fight(kind, x, 11_000, { health }), x, kind))).toEqual([]);
  }, 30_000);

  it.each(phases)("hurt who stands still under $below of the health", ({ health }) => {
    expect(starts.filter((x) => survives(fight(kind, x, 11_000, { health }), x, kind, true))).toEqual([]);
  });
});
