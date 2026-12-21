import type { Point } from "./vitals.ts";

export interface AimInput {
  readonly left: boolean;
  readonly right: boolean;
  readonly up: boolean;
  readonly down: boolean;
}

export type Facing = 1 | -1;

/** Unit vector for the eight shooting directions. Crouching shoots forward. */
export function aim(input: AimInput, facing: Facing, grounded: boolean): Point {
  const moving = input.left !== input.right;
  const vertical = Number(input.down) - Number(input.up);
  if (vertical === 0) return { x: facing, y: 0 };
  if (!moving) return vertical > 0 && grounded ? { x: facing, y: 0 } : { x: 0, y: vertical };
  return { x: facing * Math.SQRT1_2, y: vertical * Math.SQRT1_2 };
}
