import { expect, it } from "vitest";
import { aim, type AimInput } from "./aim.ts";

const idle: AimInput = { left: false, right: false, up: false, down: false };
const D = Math.SQRT1_2;

it.each([
  ["idle, facing right", idle, 1, true, 1, 0],
  ["idle, facing left", idle, -1, true, -1, 0],
  ["up", { ...idle, up: true }, 1, true, 0, -1],
  ["up and right", { ...idle, up: true, right: true }, 1, true, D, -D],
  ["up and left", { ...idle, up: true, left: true }, -1, true, -D, -D],
  ["running and down", { ...idle, down: true, right: true }, 1, true, D, D],
  ["down in the air", { ...idle, down: true }, 1, false, 0, 1],
  ["crouched on the ground", { ...idle, down: true }, -1, true, -1, 0],
] as const)("aims %s", (_name, input, facing, grounded, x, y) => {
  const direction = aim(input, facing, grounded);
  expect(direction.x).toBeCloseTo(x);
  expect(direction.y).toBeCloseTo(y);
});
