import { describe, expect, it } from "vitest";
import { BOSSES, spawnStageBoss, stepStageBoss, type BossKind, type StageBossState } from "../bosses.ts";
import { STAGES } from "../stages.ts";
import { arena, danger, flyAll, HERO, jumpArc, KINDS, LEFT, moves, phaseHealths, STEP_MS, wholePattern, type Flying } from "./testing.ts";

/** One way the fight can go: where the hero is, and the boss answering to that hero. */
interface Course {
  readonly column: number;
  readonly air: number;
  readonly state: StageBossState;
  readonly flying: readonly Flying[];
}

/** Courses followed at once. Fewer only makes the proof harder to pass. */
const COURSES = 150;
/** Far more than any pattern lasts: a boss that stops taking turns fails here instead of hanging the tests. */
const LONGEST_MS = 120_000;

/**
 * The boss aims at a hero who moves, not at one who stands still. Each course is a whole
 * fight that really happens, so a single one that ends unhurt proves there is a way.
 * It goes on until the boss is in its turn number `turns` in all of them. Returns the attacks they went through,
 * or nothing if nobody is left.
 */
function outlast(kind: BossKind, startX: number, health: number, pace: number, turns: number, arc: readonly number[]): Set<string> | undefined {
  const struck = new Set<string>();
  let courses: Course[] = [
    { column: Math.round((startX - LEFT) / HERO.stride), air: 0, state: { ...spawnStageBoss(kind, arena), health }, flying: [] },
  ];
  for (let t = 0; t < 16_000 || courses.some(({ state }) => state.turn < turns); t += STEP_MS) {
    if (t > LONGEST_MS) throw new Error(`${kind} never got to turn ${turns}: stuck in turn ${courses[0]?.state.turn}, with ${health} of health`);
    const next = new Map<number, Course>();
    for (const { column, air, state, flying } of courses) {
      const player = { x: LEFT + column * HERO.stride, y: arena.floor - arc[air]! - HERO.height / 2 };
      const { state: after, attacks } = stepStageBoss(state, player, arena, STEP_MS * pace);
      const around = flyAll(flying, attacks, STEP_MS * pace);
      const hurt = danger(after, around);
      for (const [to, step] of moves(column, air, arc)) {
        const place = to * arc.length + step;
        if (next.has(place) || hurt(LEFT + to * HERO.stride, arena.floor - arc[step]!)) continue;
        next.set(place, { column: to, air: step, state: after, flying: around });
      }
    }
    if (next.size === 0) return undefined;
    const all = [...next.values()].sort((a, b) => a.column - b.column || a.air - b.air);
    const every = Math.max(1, all.length / COURSES);
    if (all[0]!.state.mode === "strike") struck.add(all[0]!.state.attack);
    courses = Array.from({ length: Math.min(COURSES, all.length) }, (_, i) => all[Math.floor(i * every)]!);
  }
  return struck;
}

/** The usual gravity, and the one of the stage where the boss waits when it has its own. */
const FIGHTS = KINDS.flatMap((kind) => [...new Set([1, STAGES.find(({ boss }) => boss === kind)?.gravity ?? 1])].map((gravity) => ({ kind, gravity })));

it("proves the astronomer with the gravity of the observatory", () => {
  expect(FIGHTS).toContainEqual({ kind: "astronomer", gravity: 0.5 });
});

describe.each(FIGHTS)("a hero on the move against $kind with gravity $gravity", ({ kind, gravity }) => {
  const arc = jumpArc(gravity);
  // The first and the hardest difficulty.
  it.each(phaseHealths(kind).flatMap((phase) => [1, 1.25].map((pace) => ({ ...phase, pace }))))(
    "gets away unhurt from the whole pattern under $below of the health at pace $pace",
    ({ health, pattern, pace }) => {
      expect(BOSSES[kind].health).toBeGreaterThan(health);
      const ends = [1030, 1200, 1400].map((x) => ({ x, struck: outlast(kind, x, health, pace, wholePattern(pattern), arc) }));
      expect(ends.filter(({ struck }) => !struck).map(({ x }) => x)).toEqual([]);
      for (const { struck } of ends) expect([...struck!].sort()).toEqual([...new Set(pattern)].sort());
    },
    60_000,
  );
});
