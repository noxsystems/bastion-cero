export type Direction = "left" | "right" | "up" | "down";

/** Share of the reach the thumb must travel before the stick answers. */
const DEAD = 0.25;
/** Sides of a unit push that count. Running straight forgives 30 degrees; looking straight up or down, 22. */
const SIDEWAYS = 0.38;
const UPRIGHT = 0.5;

/** Directions of a touch stick pushed `dx`, `dy` from its middle. Down is positive, as on the screen. */
export function directions(dx: number, dy: number, reach: number): readonly Direction[] {
  const length = Math.hypot(dx, dy);
  if (length < reach * DEAD) return [];
  const pushed: Direction[] = [];
  if (Math.abs(dx) > length * SIDEWAYS) pushed.push(dx < 0 ? "left" : "right");
  if (Math.abs(dy) > length * UPRIGHT) pushed.push(dy < 0 ? "up" : "down");
  return pushed;
}
