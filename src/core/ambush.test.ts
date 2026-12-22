import { expect, it } from "vitest";
import { ambushEntry, AMBUSHES } from "./ambush.ts";
import { CASTLE_LEVEL } from "./level.ts";

const view = { left: 1000, right: 1640 };
/** Floor everywhere except a gap from 900 to 1000. */
const world = { solid: () => false, supports: (x: number, y: number) => y >= 320 && !(x >= 900 && x < 1000) };

it("brings squires and ravens in from behind, outside the screen", () => {
  const squire = ambushEntry("e", 1300, view, world, 320);
  expect(squire).toMatchObject({ kind: "squire", from: "behind" });
  expect(squire.feet.x).toBeLessThan(view.left);
  expect(world.supports(squire.feet.x, squire.feet.y + 1)).toBe(true);
  const raven = ambushEntry("a", 1300, view, world, 320);
  expect(raven).toMatchObject({ kind: "raven", from: "behind" });
  expect(raven.feet.x).toBeLessThan(view.left);
  expect(raven.feet.y).toBeLessThan(200);
});

it("drops a squire from above, ahead of the player and over solid ground", () => {
  const drop = ambushEntry("d", 1300, view, world, 320);
  expect(drop).toMatchObject({ kind: "squire", from: "above" });
  expect(drop.feet.x).toBeGreaterThan(1300 + 80);
  expect(drop.feet.x).toBeLessThan(view.right);
  expect(drop.feet.y).toBeLessThan(0);
  expect(world.supports(drop.feet.x, 321)).toBe(true);
});

it("uses every kind of ambush in the castle, but none in the duel rooms or the screen before the boss", () => {
  const all = CASTLE_LEVEL.join("");
  for (const symbol of Object.keys(AMBUSHES)) expect(all).toContain(symbol);
  const ground = CASTLE_LEVEL[9] ?? "";
  const nemesis = ground.indexOf("N");
  const boss = ground.indexOf("G");
  for (const row of CASTLE_LEVEL) expect(row.slice(nemesis, nemesis + 20) + row.slice(boss - 20)).not.toMatch(/[ead]/);
});
