import type { Facing } from "../aim.ts";
import { ENEMY_SPECS, NOTICE, sees, walk, type EnemyState, type World } from "../enemies.ts";
import type { Point } from "../vitals.ts";

const GALLOP = 260;
const TROT = 80;
/** How far past the player it runs before braking. A shadow stays close to Sunrev. */
const OVERRUN = { enemy: 180, shadow: 50 };
const BRAKE_MS = 300;

/** Charges in a straight line, runs past, brakes, turns around and comes back. `state.timer` is already counted. */
export function stepRider(state: EnemyState, target: Point | undefined, world: World, seconds: number): EnemyState {
  const { restMs, windupMs, sight } = ENEMY_SPECS.rider;
  const still = { ...state, moved: 0 };
  switch (state.mode) {
    case "idle": {
      if (!target || Math.abs(target.x - state.x) > NOTICE) return still;
      const turned = { ...still, facing: towards(state, target) };
      if (state.timer === 0 && sees(state, target)) return { ...turned, mode: "windup", timer: windupMs, aim: { x: target.x, y: target.y } };
      return Math.abs(target.x - state.x) > sight ? advance(turned, TROT * seconds, world) ?? turned : turned;
    }
    case "windup":
      return state.timer > 0 ? still : { ...still, mode: "attack" };
    case "attack": {
      const past = (state.x - state.aim.x) * state.facing;
      const next = past < (state.summoned ? OVERRUN.shadow : OVERRUN.enemy) && advance(state, GALLOP * seconds, world);
      if (next) return next;
      // A shadow goes straight back to Sunrev's side.
      return { ...still, mode: state.summoned ? "idle" : "recover", timer: restMs };
    }
    case "recover": {
      if (state.timer === 0) return { ...still, mode: "idle", facing: target ? towards(state, target) : state.facing };
      const braking = Math.max(0, state.timer - (restMs - BRAKE_MS)) / BRAKE_MS;
      return (braking > 0 && advance(state, GALLOP * braking * seconds, world)) || still;
    }
    default:
      return still;
  }
}

function towards(state: EnemyState, target: Point): Facing {
  return target.x < state.x ? -1 : 1;
}

/** One stretch forward, or nothing before a wall or a gap. Shadows are not solid: they run over both. */
function advance(state: EnemyState, distance: number, world: World): EnemyState | undefined {
  if (state.summoned) return { ...state, x: state.x + state.facing * distance, moved: state.facing * distance };
  const { state: next, blocked } = walk(state, distance, world);
  return blocked ? undefined : next;
}
