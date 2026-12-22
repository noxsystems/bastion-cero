import { describe, expect, it } from "vitest";
import { ARENA_WIDTH } from "../boss.ts";
import type { Attack } from "../enemies.ts";
import { bodiesOf, BOSSES, damageStageBoss, spawnStageBoss, stageBossPose, stepStageBoss, type BossKind, type StageBossState } from "../bosses.ts";
import { arena, changes, fight, KINDS, STEP_MS } from "./testing.ts";

const PLAYER = 1200;
const LONG = 30_000;

/** What the boss throws in each of its strikes, by the name of the attack. */
function thrown(kind: BossKind, share = 1): Map<string, { state: StageBossState; attacks: Attack[] }[]> {
  const strikes = new Map<string, { state: StageBossState; attacks: Attack[] }[]>();
  for (const moment of fight(kind, PLAYER, LONG, { health: BOSSES[kind].health * share }))
    if (moment.attacks.length > 0) strikes.set(moment.state.attack, [...(strikes.get(moment.state.attack) ?? []), moment]);
  return strikes;
}

/** Attacks that leave the boss exhausted. */
function tiring(kind: BossKind, share = 1): string[] {
  const seen = changes(fight(kind, PLAYER, LONG, { health: BOSSES[kind].health * share }));
  return [...new Set(seen.filter(({ mode }) => mode === "open").map(({ attack }) => attack))];
}

const looks = (attacks: readonly Attack[]) => [...new Set(attacks.map(({ look }) => look))];
const first = (kind: BossKind, attack: string, share = 1) => thrown(kind, share).get(attack)![0]!;

describe("the campaign of bosses", () => {
  it("grows gently in health from the Bell Ringer to the King", () => {
    const healths = KINDS.map((kind) => BOSSES[kind].health);
    expect(healths[0]).toBe(200);
    expect(healths.at(-1)).toBe(420);
    healths.slice(1).forEach((health, i) => {
      expect(health - healths[i]!).toBeGreaterThan(0);
      expect(health - healths[i]!).toBeLessThanOrEqual(50);
    });
  });

  it.each(KINDS)("%s has moments of exhaustion in every phase", (kind) => {
    for (const { below } of BOSSES[kind].phases) expect(tiring(kind, below - 0.01)).not.toEqual([]);
  });
});

describe("El Osario", () => {
  it("drops one hand over the player, with its shadow on the floor first", () => {
    const { attacks } = first("ossuary", "crush");
    expect(attacks).toHaveLength(1);
    expect(attacks[0]).toMatchObject({ look: "hand", x: PLAYER, vx: 0, mark: { floor: arena.floor } });
    expect(attacks[0]!.mark!.ms).toBeGreaterThanOrEqual(400);
  });

  it("drops both hands at the sides and closes them on the centre, and only that tires him", () => {
    const { attacks } = first("ossuary", "clap");
    expect(attacks).toHaveLength(2);
    const [left, right] = attacks;
    expect(left!.x - arena.left).toBeLessThan(40);
    expect(arena.left + ARENA_WIDTH - right!.x).toBeLessThan(40);
    expect(left!.landing!.vx).toBeGreaterThan(0);
    expect(right!.landing!.vx).toBe(-left!.landing!.vx);
    const end = left!.x + (left!.landing!.vx * left!.landing!.ms) / 1000;
    expect(Math.abs(end - (arena.left + ARENA_WIDTH / 2))).toBeLessThan(24);
    expect(tiring("ossuary")).toEqual(["clap"]);
  });
});

describe("El Maestro Armero", () => {
  it("changes weapon every turn: axe, bolts and cannon", () => {
    const turns = changes(fight("armorer", PLAYER, LONG)).filter(({ mode }) => mode === "windup").map(({ attack }) => attack);
    turns.slice(1).forEach((attack, i) => expect(attack).not.toBe(turns[i]));
    expect(new Set(turns).size).toBe(3);
    expect(looks(first("armorer", "axe").attacks)).toEqual(["wave"]);
    expect(looks(first("armorer", "volley").attacks)).toEqual(["bolt"]);
    expect(first("armorer", "volley").attacks.length).toBeGreaterThanOrEqual(3);
    const ball = first("armorer", "cannon").attacks[0]!;
    expect(ball.look).toBe("bomb");
    expect(ball.gravity).toBeGreaterThan(0);
    expect(ball.vy).toBeLessThan(0);
  });

  it("is exhausted only after the cannon", () => {
    expect(tiring("armorer")).toEqual(["cannon"]);
    expect(tiring("armorer", 0.4)).toEqual(["longCannon"]);
  });
});

describe("El Justador", () => {
  /** Ends of every charge between two moments of exhaustion. */
  const charges = () => {
    const seen = changes(fight("jouster", 1300, LONG));
    return seen.flatMap((state, i) => (state.mode === "strike" ? [{ attack: state.attack, from: state.x, to: seen[i + 1]?.x ?? state.x }] : []));
  };

  it("charges from one end of the room to the other, low enough to jump", () => {
    const [, ...rest] = charges().slice(0, -1);
    expect(rest.length).toBeGreaterThan(3);
    for (const { from, to } of rest) expect(Math.abs(to - from)).toBeGreaterThan(ARENA_WIDTH - 180);
    const charging = fight("jouster", 1300, 6000).find(({ state }) => state.lunge)!.state;
    expect(bodiesOf(charging, arena)[0]!.height).toBeLessThan(65);
  });

  it("charges twice in a row and ends exhausted against the wall", () => {
    const seen = changes(fight("jouster", 1300, LONG));
    const open = seen.findIndex(({ mode }) => mode === "open");
    expect(seen.slice(open - 4, open).map(({ mode, attack }) => `${attack} ${mode}`)).toEqual([
      "doubleCharge windup", "doubleCharge strike", "doubleCharge windup", "doubleCharge strike",
    ]);
    const { x } = seen[open]!;
    expect(Math.min(x - arena.left, arena.left + ARENA_WIDTH - x)).toBeLessThan(70);
    expect(tiring("jouster")).toEqual(["doubleCharge"]);
  });
});

describe("La Dama de Escarcha", () => {
  it("swings a low wave", () => {
    expect(looks(first("frost", "halberd").attacks)).toEqual(["wave"]);
  });

  it("drops marked icicles with room between them, and only that tires her", () => {
    const { attacks } = first("frost", "icicles");
    expect(looks(attacks)).toEqual(["icicle"]);
    expect(attacks.length).toBeGreaterThanOrEqual(4);
    expect(attacks.every(({ mark }) => mark && mark.ms >= 500)).toBe(true);
    const places = attacks.map(({ x }) => x).sort((a, b) => a - b);
    expect(places).toContain(PLAYER);
    places.slice(1).forEach((x, i) => expect(x - places[i]!).toBeGreaterThanOrEqual(80));
    expect(tiring("frost")).toEqual(["icicles"]);
  });
});

describe("El Herrero", () => {
  it("hammers a wave to each side", () => {
    const { attacks } = first("smith", "hammer");
    expect(looks(attacks)).toEqual(["wave"]);
    expect(attacks.map(({ vx }) => Math.sign(vx)).sort()).toEqual([-1, 1]);
  });

  it("pours metal that burns on the floor for a while, with free places between", () => {
    const { attacks } = first("smith", "pour");
    expect(attacks.length).toBeGreaterThanOrEqual(3);
    for (const { look, landing } of attacks) {
      expect(look).toBe("ember");
      expect(landing).toMatchObject({ look: "puddle", vx: 0 });
      expect(landing!.ms).toBeGreaterThanOrEqual(2000);
    }
    expect(tiring("smith")).toEqual(["pour"]);
  });
});

describe("La Quimera", () => {
  const trail = (share: number) => fight("chimera", PLAYER, LONG, { health: BOSSES.chimera.health * share });

  it("leaps on the player, and lunges along the floor", () => {
    const seen = trail(1);
    const landing = seen.findIndex(({ state }, i) => state.lift === 0 && (seen[i - 1]?.state.lift ?? 0) > 0);
    expect(Math.abs(seen[landing]!.state.x - PLAYER)).toBeLessThan(4);
    expect(Math.max(...seen.map(({ state }) => state.lift))).toBeGreaterThan(90);
    expect(seen.some(({ state }) => state.attack === "rush" && state.lunge && state.lift === 0)).toBe(true);
    expect(tiring("chimera")).toEqual(["doublePounce"]);
  });

  it("splits under half its health into two smaller beasts that take turns", () => {
    expect(trail(1).every(({ state }) => bodiesOf(state, arena).length === 1)).toBe(true);
    const seen = trail(0.49).slice(1);
    for (const { state } of seen) {
      const bodies = bodiesOf(state, arena);
      expect(bodies).toHaveLength(2);
      for (const { width } of bodies) expect(width).toBeLessThan(BOSSES.chimera.size.width);
      expect(state.twin!.lift).toBe(0);
      expect(state.twin!.beast).not.toBe(state.beast);
    }
    const turns = seen.map(({ state }) => state).filter((state, i, all) => state.mode === "windup" && all[i - 1]?.mode === "idle");
    turns.slice(1).forEach(({ beast }, i) => expect(beast).not.toBe(turns[i]!.beast));
    expect(turns.length).toBeGreaterThan(4);
  });

  it("waits to land before it splits, and both share one health", () => {
    const flying = trail(1).find(({ state }) => state.lift > 60)!.state;
    const hurt = damageStageBoss(flying, BOSSES.chimera.health * 0.6);
    expect(stepStageBoss(hurt, { x: PLAYER, y: 292 }, arena, STEP_MS).state.twin).toBeUndefined();
    const split = trail(0.49).at(-1)!.state;
    expect(damageStageBoss(split, 9999)).toMatchObject({ mode: "defeated", health: 0 });
  });

  it("falls to the floor when beaten in the air", () => {
    let state = damageStageBoss(trail(1).find(({ state }) => state.lift > 60)!.state, 9999);
    for (let i = 0; i < 40; i++) state = stepStageBoss(state, { x: PLAYER, y: 292 }, arena, STEP_MS).state;
    expect(state).toMatchObject({ mode: "defeated", lift: 0 });
  });
});

describe("El Astrónomo", () => {
  it("sends out spheres that turn around him while they open", () => {
    const { state, attacks } = first("astronomer", "orbit");
    expect(looks(attacks)).toEqual(["sphere"]);
    expect(attacks.length).toBeGreaterThanOrEqual(3);
    for (const { orbit } of attacks) {
      expect(orbit).toMatchObject({ x: state.x });
      expect(orbit!.open).toBeGreaterThan(0);
      expect(orbit!.spin).not.toBe(0);
    }
  });

  it("throws them one by one at the player, and only that tires him", () => {
    const throws = thrown("astronomer").get("barrage")!;
    expect(throws.length).toBeGreaterThanOrEqual(4);
    for (const { attacks } of throws) {
      expect(attacks).toHaveLength(1);
      const [{ x, y, vx, vy }] = attacks as [Attack];
      expect(Math.atan2(vy, vx)).toBeCloseTo(Math.atan2(292 - y, PLAYER - x));
    }
    expect(tiring("astronomer")).toEqual(["barrage"]);
  });
});

describe("El Rey Máquina", () => {
  const seenIn = (share: number) => looks([...thrown("king", share).values()].flat().flatMap(({ attacks }) => attacks)).sort();
  const { health } = BOSSES.king;

  it("has three phases, each with its own weapons", () => {
    expect(BOSSES.king.phases).toHaveLength(3);
    expect(seenIn(1)).toEqual(["bolt", "wave"]);
    expect(seenIn(0.6)).toEqual(["ember", "ray"]);
    expect(seenIn(0.3)).toEqual(["bolt", "ember", "ray", "wave"]);
    const paces = BOSSES.king.phases.map(({ pace }) => pace);
    expect(paces).toEqual([...paces].sort());
    expect(paces[2]).toBeGreaterThan(paces[1]!);
  });

  it("marks where the rays fall", () => {
    expect(first("king", "rays", 0.6).attacks.every(({ look, mark }) => look === "ray" && mark)).toBe(true);
  });

  it("only takes whole damage in the last phase with the furnace open", () => {
    const king = { ...spawnStageBoss("king", arena), health: health * 0.3 };
    const loss = (state: StageBossState) => state.health - damageStageBoss(state, 10).health;
    expect(loss(king)).toBeCloseTo(5);
    for (const attack of ["scepter", "bolts"] as const) expect(loss({ ...king, mode: "strike", attack })).toBeCloseTo(5);
    expect(loss({ ...king, mode: "strike", attack: "fireFan" })).toBeCloseTo(10);
    expect(loss({ ...king, mode: "windup", attack: "rays" })).toBeCloseTo(10);
    expect(loss({ ...king, mode: "open" })).toBeCloseTo(20);
    expect(loss({ ...king, health: health * 0.6 })).toBeCloseTo(10);
    expect(stageBossPose({ ...king, mode: "strike", attack: "fireFan" }, 0).frame).toBe(3);
  });
});
