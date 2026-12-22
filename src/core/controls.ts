/** What a player can ask for while playing. */
export type Action = "left" | "right" | "up" | "down" | "jump" | "shoot" | "ability" | "walk" | "swap" | "pause" | "mute";

/** Who presses: someone alone, or each of the two that share the keyboard. */
export type Seat = "solo" | "first" | "second";

/** The old number of each key. Phaser still reads it. */
export const KEY_NUMBERS = {
  ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Space: 32, ShiftLeft: 16, Escape: 27, Enter: 13,
  KeyA: 65, KeyC: 67, KeyD: 68, KeyF: 70, KeyG: 71, KeyH: 72, KeyJ: 74, KeyK: 75, KeyL: 76, KeyM: 77, KeyP: 80, KeyQ: 81,
  KeyR: 82, KeyS: 83, KeyU: 85, KeyW: 87, KeyX: 88,
};
export type Code = keyof typeof KEY_NUMBERS;

/** Keys of every action. The first one is what the buttons on the glass and the gamepads press. */
export const BINDINGS: Record<Seat, Record<Action, readonly Code[]>> = {
  solo: {
    left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], up: ["ArrowUp", "KeyW"], down: ["ArrowDown", "KeyS"],
    jump: ["Space", "KeyK"], shoot: ["KeyJ", "KeyX"], ability: ["KeyL", "KeyC"], walk: ["ShiftLeft"], swap: ["KeyQ"],
    pause: ["Escape", "KeyP"], mute: ["KeyM"],
  },
  // The left half of the keyboard.
  first: {
    left: ["KeyA"], right: ["KeyD"], up: ["KeyW"], down: ["KeyS"],
    jump: ["Space", "KeyG"], shoot: ["KeyF"], ability: ["KeyH"], walk: ["ShiftLeft"], swap: ["KeyR"],
    pause: ["Escape", "KeyP"], mute: ["KeyM"],
  },
  // The right half.
  second: {
    left: ["ArrowLeft"], right: ["ArrowRight"], up: ["ArrowUp"], down: ["ArrowDown"],
    jump: ["KeyK"], shoot: ["KeyJ"], ability: ["KeyL"], walk: [], swap: ["KeyU"],
    pause: [], mute: [],
  },
};
