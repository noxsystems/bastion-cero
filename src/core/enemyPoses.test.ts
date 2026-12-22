import { expect, it } from "vitest";
import { ENEMY_KINDS, ENEMY_SPECS, spawnEnemy, type EnemyState } from "./enemies.ts";
import { DEFEATED_FRAME, ENEMY_FRAMES, enemyPose } from "./enemyPoses.ts";

const enemyFrame = (state: EnemyState, now: number) => enemyPose(state, now).frame;

const state = (kind: (typeof ENEMY_KINDS)[number], change: Partial<EnemyState> = {}): EnemyState => ({
  ...spawnEnemy(kind, { x: 0, y: 0 }), ...change,
});

it("shows a warning frame that no other state uses", () => {
  for (const kind of ENEMY_KINDS) {
    const warning = enemyFrame(state(kind, { mode: "windup" }), 0);
    for (const mode of ["idle", "attack", "recover"] as const)
      for (let now = 0; now < 2000; now += 50) expect(enemyFrame(state(kind, { mode }), now)).not.toBe(warning);
  }
});

it("shows shooters firing and reloading right after the attack", () => {
  for (const kind of ["crossbow", "bomber"] as const) {
    const { restMs } = ENEMY_SPECS[kind];
    expect(enemyFrame(state(kind, { timer: restMs - 10 }), 0)).toBe(3);
    expect(enemyFrame(state(kind, { timer: restMs - 400 }), 0)).toBe(4);
    expect(enemyFrame(state(kind, { timer: 0 }), 0)).toBeLessThan(2);
  }
});

it("stays inside every sheet and keeps the last frame for defeat", () => {
  for (const kind of ENEMY_KINDS) {
    expect(DEFEATED_FRAME[kind]).toBe(ENEMY_FRAMES[kind] - 1);
    for (const mode of ["idle", "windup", "attack", "recover"] as const)
      for (let now = 0; now < 2000; now += 50)
        expect(enemyFrame(state(kind, { mode, timer: now }), now)).toBeLessThan(DEFEATED_FRAME[kind]);
  }
});

it("walks the shooters with their own sheet, backwards when they back off", () => {
  for (const kind of ["crossbow", "bomber"] as const) {
    const frames = (moved: number) =>
      [0, 150, 300, 450].map((now) => enemyPose(state(kind, { timer: 0, facing: -1, moved }), now));
    expect(frames(-1).map((p) => `${p.sheet}${p.frame}`)).toEqual(["walk1", "walk2", "walk3", "walk4"]);
    expect(frames(1).map((p) => `${p.sheet}${p.frame}`)).toEqual(["walk4", "walk3", "walk2", "walk1"]);
    expect(enemyPose(state(kind, { timer: 0 }), 0).sheet).toBe("base");
  }
});

it("ducks a lookout in its window, but never a summoned one", () => {
  const poses = (summoned: boolean) => {
    const lookout = spawnEnemy("lookout", { x: 0, y: 0 }, summoned);
    return (["idle", "windup", "recover"] as const).map((mode) => enemyPose({ ...lookout, mode, timer: ENEMY_SPECS.lookout.exposedMs }, 0).frame);
  };
  expect(poses(false)).toEqual([3, 1, 2]);
  expect(poses(true)).toEqual([0, 1, 2]);
});
