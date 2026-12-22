/** The code of the arcades. On a gamepad, B and A arrive as the keys they press in a menu. */
const CODE: readonly (readonly string[])[] = [
  ["ArrowUp"], ["ArrowUp"], ["ArrowDown"], ["ArrowDown"], ["ArrowLeft"], ["ArrowRight"], ["ArrowLeft"], ["ArrowRight"],
  ["KeyB", "Escape"], ["KeyA", "Enter"],
];
export const CODE_LENGTH = CODE.length;

/** Steps already right after pressing `code`, from `step`. It is complete at `CODE_LENGTH`. */
export function followCode(step: number, code: string): number {
  if (CODE[step]?.includes(code)) return step + 1;
  if (code !== "ArrowUp") return 0;
  // A third "up" still leaves two good ones.
  return step === 2 ? 2 : 1;
}
