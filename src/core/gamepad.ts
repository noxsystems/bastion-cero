import type { Action, Code } from "./controls.ts";
import { directions, type Direction } from "./stick.ts";

/** What the browser tells about a gamepad. */
export interface Pad {
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean }[];
}

/** Buttons by their place on the standard layout: 0 is the lower one of the right hand, A on an Xbox pad. */
export const PLAY_BUTTONS: Readonly<Record<number, Action>> = {
  0: "jump", 1: "ability", 2: "shoot", 3: "swap", 4: "walk", 5: "ability", 7: "shoot", 9: "pause",
};
const MENU_BUTTONS: Readonly<Record<number, Code>> = { 0: "Enter", 1: "Escape" };
const START = 9;
const CROSS: readonly (readonly [number, Direction])[] = [[12, "up"], [13, "down"], [14, "left"], [15, "right"]];
/** Worn sticks do not rest in the middle: this much is ignored. */
const DRIFT = 1.4;

/** Start opens the game from the menus and closes the pause. */
export function menuCode(button: number, paused: boolean): Code | undefined {
  return button === START ? (paused ? "Escape" : "Enter") : MENU_BUTTONS[button];
}

export function padDirections({ axes, buttons }: Pad): readonly Direction[] {
  const cross = CROSS.filter(([button]) => buttons[button]?.pressed).map(([, direction]) => direction);
  return cross.length > 0 ? cross : directions(axes[0] ?? 0, axes[1] ?? 0, DRIFT);
}

export function pressedButtons({ buttons }: Pad): number[] {
  return buttons.flatMap(({ pressed }, i) => (pressed ? [i] : []));
}
