/** Played with fingers: a phone or a tablet. A laptop with a touch screen still counts as a computer. */
export const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** Chooses the words of a hint for the device at hand. */
export function hint(keys: string, touch: string): string {
  return TOUCH ? touch : keys;
}
