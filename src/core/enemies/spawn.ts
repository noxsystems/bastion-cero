import type { Facing } from "../aim.ts";
import { centre, NOTICE, sees, specOf, walk, type Attack, type EnemyState, type World } from "../enemies.ts";
import type { Point } from "../vitals.ts";

const LURCH = { whole: 42, half: 88 };
/** The arm: where it starts, how far it goes and what it does to other enemies. */
const ARM = {
  whole: { from: 18, range: 46, damage: 8 },
  half: { from: 10, range: 30, damage: 4 },
  /** A shadow does not walk up to its rival, so it reaches farther. */
  shadow: { from: 18, range: 120, damage: 8 },
};
const ARM_SPEED = 260;
/** The halves jump apart, out of the fight, for as long as the blow that split them can last. */
const HOP = { up: 250, gravity: 1100, distance: 30 };

/** Walks slowly to the player and swings its arm at close range. `state.timer` is already counted. */
export function stepSpawn(state: EnemyState, target: Point | undefined, world: World, seconds: number): { state: EnemyState; attacks: Attack[] } {
  const { restMs, windupMs } = specOf(state);
  const still = { ...state, moved: 0 };
  switch (state.mode) {
    case "born":
      return { state: hop(state, seconds), attacks: [] };
    case "idle": {
      const distance = target ? target.x - state.x : 0;
      if (!target || Math.abs(distance) > NOTICE) return { state: still, attacks: [] };
      const turned: EnemyState = { ...still, facing: distance < 0 ? -1 : 1 };
      if (state.timer === 0 && sees(state, target)) return { state: { ...turned, mode: "windup", timer: windupMs, aim: { x: target.x, y: target.y } }, attacks: [] };
      // Under or over the player there is nowhere to go.
      if (Math.abs(distance) < 16) return { state: turned, attacks: [] };
      const { state: next, blocked } = walk(turned, (state.half ? LURCH.half : LURCH.whole) * seconds, world);
      return { state: blocked ? turned : next, attacks: [] };
    }
    case "windup":
      if (state.timer > 0) return { state: still, attacks: [] };
      return { state: { ...still, mode: "recover", timer: restMs }, attacks: [swing(state)] };
    default:
      return { state: state.timer > 0 ? still : { ...still, mode: "idle" }, attacks: [] };
  }
}

function swing(state: EnemyState): Attack {
  const { from, range, damage } = state.half ? ARM.half : state.summoned ? ARM.shadow : ARM.whole;
  return swipe({ x: state.x + state.facing * from, y: centre(state).y }, state.facing, range, damage);
}

/** The blow of the big arm: a short, straight sweep. */
export function swipe({ x, y }: Point, facing: Facing, range: number, damage: number): Attack {
  return { look: "swipe", x, y, vx: facing * ARM_SPEED, vy: 0, gravity: 0, damage, range, blastRadius: 0, pierces: true };
}

/** What is left when an enemy falls: two halves for a whole spawn, nothing for the rest. */
export function split(state: EnemyState, world: World): EnemyState[] {
  if (state.kind !== "spawn" || state.half || state.summoned) return [];
  return ([-1, 1] as const).map((side) => {
    const half: EnemyState = { ...state, half: true, mode: "born", timer: 0, facing: side, vy: -HOP.up, moved: 0 };
    // Beside a gap or a wall it comes down where it was.
    const room = !walk(half, HOP.distance, world).blocked;
    return { ...half, aim: { x: state.x + (room ? side * HOP.distance : 0), y: state.y } };
  });
}

/** From the body to `aim`, where there is always floor. */
function hop(state: EnemyState, seconds: number): EnemyState {
  const vy = state.vy + HOP.gravity * seconds;
  const y = state.y + vy * seconds;
  if (vy > 0 && y >= state.aim.y) {
    return { ...state, x: state.aim.x, y: state.aim.y, vy: 0, moved: 0, mode: "recover", timer: specOf(state).restMs };
  }
  const step = (HOP.distance * HOP.gravity * seconds) / (2 * HOP.up);
  const left = state.aim.x - state.x;
  return { ...state, x: state.x + Math.sign(left) * Math.min(Math.abs(left), step), y, vy };
}
