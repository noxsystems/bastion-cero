import { describe, expect, it } from "vitest";
import { ARENA_WIDTH } from "./boss.ts";
import { ATTACKS } from "./bosses/attacks.ts";
import { BOSSES, damageStageBoss, marginOf, phaseAt, spawnStageBoss, stageBossPose, stepStageBoss } from "./bosses.ts";
import type { Phase } from "./bosses/specs.ts";
import {
  arena, changes, COLUMNS, danger, fight, flyAll, HERO, JUMP, KINDS, LEFT, moves, phaseHealths, STEP_MS, wholePattern, type Flying, type Moment,
} from "./bosses/testing.ts";

const HALF = BOSSES.bellringer.health / 2;

describe.each(KINDS)("stage boss %s", (kind) => {
  it("announces every attack", () => {
    const modes = changes(fight(kind, 1200, 15_000)).map(({ mode }) => mode);
    expect(modes).toContain("strike");
    modes.forEach((mode, i) => {
      if (mode === "strike") expect(modes[i - 1]).toBe("windup");
    });
  });

  it("only throws or lunges when it strikes", () => {
    const trail = fight(kind, 1200, 15_000);
    expect(trail.some(({ attacks, state }) => attacks.length > 0 || state.lunge)).toBe(true);
    expect(trail.filter(({ state }) => state.mode !== "strike").every(({ state }) => !state.lunge && state.lift === 0)).toBe(true);
    expect(trail.filter(({ state }) => state.mode !== "strike").every(({ attacks }) => attacks.length === 0)).toBe(true);
  });

  it("stays in its room and looks for its distance", () => {
    for (const playerX of [1020, 1320, 1620]) {
      const trail = fight(kind, playerX, 8000);
      expect(trail.every(({ state: { x } }) => x > arena.left && x < arena.left + ARENA_WIDTH)).toBe(true);
    }
    const { distance } = BOSSES[kind];
    // The room ends before the distance some of them would like.
    const wanted = Math.min(distance, ARENA_WIDTH - marginOf({ kind }) - 40);
    const trail = fight(kind, 1040, 40_000).map(({ state }) => ({ ...state, error: Math.abs(Math.abs(state.x - 1040) - wanted) }));
    trail.slice(1).forEach(({ mode, moved, error }, i) => {
      if (mode === "idle" && moved !== 0) expect(error).toBeLessThan(trail[i]!.error);
    });
    // Those that lunge leave their place with every attack.
    if (!trail.some(({ lunge }) => lunge)) expect(trail.at(-1)!.error).toBeLessThan(16);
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

describe("patterns", () => {
  const all = KINDS.flatMap((kind) => BOSSES[kind].phases.map(({ below, pattern }) => ({ kind, below, pattern })));

  it.each(all)("$kind never repeats an attack in a row under $below of the health, and tires every four or less", ({ pattern }) => {
    expect(pattern.length).toBeGreaterThanOrEqual(4);
    expect(pattern.length).toBeLessThanOrEqual(7);
    pattern.forEach((attack, i) => {
      expect(attack).not.toBe(pattern[(i + 1) % pattern.length]);
      expect([0, 1, 2, 3].some((ahead) => ATTACKS[pattern[(i + ahead) % pattern.length]!].tires)).toBe(true);
    });
  });

  it.each(KINDS)("%s shows a new attack from the start and both by the end, with their own poses", (kind) => {
    const fresh = BOSSES[kind].phases.map(({ pattern }) => [...new Set(pattern.filter((attack) => ATTACKS[attack].sheet === "extra"))]);
    expect(fresh[0]!.length).toBeGreaterThanOrEqual(1);
    expect(fresh.at(-1)).toHaveLength(2);
    expect(fresh.at(-1)!.map((attack) => ATTACKS[attack].poses).sort()).toEqual([[1, 2], [3, 4]]);
  });

  it("does not repeat the last attack when the phase changes either", () => {
    const { health, phases } = BOSSES.bellringer;
    const [{ pattern: before }, { pattern: after }] = phases as readonly [Phase, Phase];
    // Every place of the first pattern where the second one goes on with the same attack.
    const turns = before.flatMap((attack, i) => Array.from({ length: after.length }, (_, lap) => ({ attack, turn: i + 1 + lap * before.length })))
      .filter(({ attack, turn }) => after[turn % after.length] === attack);
    expect(turns.length).toBeGreaterThan(0);
    for (const { attack, turn } of turns)
      expect(fight("bellringer", 1200, 1400, { attack, turn, health: health / 2 - 1 }).find(({ state }) => state.mode === "windup")!.state.attack).not.toBe(attack);
  });
});

describe.each([["bellringer", "bellDrop"], ["smith", "anvilLeap"]] as const)("the fall of %s", (kind, attack) => {
  it("shows the leap in the air and a crouch once on the floor", () => {
    const state = { ...spawnStageBoss(kind, arena), mode: "strike" as const, attack };
    const lunge = { from: 1200, to: 1300, height: 120, ms: 900 };
    expect(stageBossPose({ ...state, lift: 60, lunge }, 0)).toEqual({ sheet: "extra", frame: 2 });
    expect(stageBossPose(state, 0)).toEqual({ sheet: "extra", frame: 1 });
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

/** The places one step away from each place: its column times the length of a jump, plus the moment of the jump. */
const NEXT = Array.from({ length: (COLUMNS + 1) * JUMP.length }, (_, place) =>
  moves(Math.floor(place / JUMP.length), place % JUMP.length).map(([to, step]) => to * JUMP.length + step));

/**
 * Follows every place the hero can be, walking and jumping, and forgets those that touch
 * the boss or an attack. `idle` never moves. Returns whether someone reaches the end unhurt.
 */
function survives(trail: readonly Moment[], startX: number, idle = false): boolean {
  let places = new Uint8Array((COLUMNS + 1) * JUMP.length);
  places[Math.round((startX - LEFT) / HERO.stride) * JUMP.length] = 1;
  let flying: Flying[] = [];
  for (const { state, attacks } of trail) {
    flying = flyAll(flying, attacks);
    const hurt = danger(state, flying);
    const next = new Uint8Array(places.length);
    const seen = new Uint8Array(places.length);
    let someone = false;
    for (let place = 0; place < places.length; place++) {
      if (!places[place]) continue;
      for (const index of idle ? [place] : NEXT[place]!) {
        if (seen[index]) continue;
        seen[index] = 1;
        if (hurt(LEFT + Math.floor(index / JUMP.length) * HERO.stride, arena.floor - JUMP[index % JUMP.length]!)) continue;
        next[index] = 1;
        someone = true;
      }
    }
    if (!someone) return false;
    places = next;
  }
  return true;
}

describe.each(KINDS)("the attacks of %s", (kind) => {
  const starts = [1030, 1100, 1200, 1300, 1400, 1600];
  const phases = phaseHealths(kind);
  /** As long as the whole pattern and the start of the next round. */
  const whole = (x: number, health: number, pattern: readonly string[]) => {
    const trail = fight(kind, x, 60_000, { health });
    const end = trail.findIndex(({ state }) => state.turn >= wholePattern(pattern));
    expect(end * STEP_MS).toBeGreaterThan(11_000);
    return trail.slice(0, end);
  };

  it.each(phases)("are all in the proofs under $below of the health", ({ health, pattern }) => {
    for (const x of starts) {
      const strikes = changes(whole(x, health, pattern)).filter(({ mode }) => mode === "strike");
      expect([...new Set(strikes.map(({ attack }) => attack))].sort()).toEqual([...new Set(pattern)].sort());
    }
  });

  it.each(phases)("can always be dodged under $below of the health", ({ health, pattern }) => {
    expect(starts.filter((x) => !survives(whole(x, health, pattern), x))).toEqual([]);
  }, 30_000);

  it.each(phases)("hurt who stands still under $below of the health", ({ health }) => {
    expect(starts.filter((x) => survives(fight(kind, x, 11_000, { health }), x, true))).toEqual([]);
  });
});
