import { expect, it } from "vitest";
import { spawnBoss, type BossState } from "./boss.ts";
import { bossPose } from "./bossPoses.ts";

const pose = (change: Partial<BossState>, now = 0) => {
  const { sheet, frame } = bossPose({ ...spawnBoss({ left: 0, floor: 320 }), ...change }, now, 0);
  return `${sheet}:${frame}`;
};

it("announces each attack with its own pose", () => {
  const warnings = (["slam", "leap", "rocks"] as const).map((attack) => pose({ mode: "windup", attack }));
  expect(new Set(warnings).size).toBe(3);
  expect(pose({ mode: "strike", attack: "slam" })).not.toBe(warnings[0]);
  expect(pose({ mode: "strike", attack: "leap" })).not.toBe(warnings[1]);
});

it("shows the open core with a pose of its own", () => {
  const open = pose({ mode: "open" });
  for (const attack of ["slam", "leap", "rocks"] as const)
    for (const mode of ["idle", "windup", "strike"] as const) expect(pose({ mode, attack })).not.toBe(open);
});

it("breaks apart and then stays as a heap", () => {
  const dead = { ...spawnBoss({ left: 0, floor: 320 }), mode: "defeated" as const };
  expect(bossPose(dead, 0, 100)).toEqual({ sheet: "fall", frame: 2 });
  expect(bossPose(dead, 0, 5000)).toEqual({ sheet: "fall", frame: 3 });
});
