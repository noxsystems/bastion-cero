/** How much of a text is on the screen. Its lines come one at a time. */
export interface Telling {
  readonly lines: number;
  readonly elapsedMs: number;
}

/** Time to read a line before the next one comes. */
export const LINE_MS = 2200;

export function newTelling(lines: number): Telling {
  return { lines, elapsedMs: 0 };
}

export function shown({ lines, elapsedMs }: Telling): number {
  return Math.min(lines, 1 + Math.floor(elapsedMs / LINE_MS));
}

export function advance(telling: Telling, ms: number): Telling {
  return { ...telling, elapsedMs: telling.elapsedMs + ms };
}

/** A key or a click: shows every line, or returns nothing when they were all there and the game goes on. */
export function press(telling: Telling): Telling | undefined {
  return shown(telling) < telling.lines ? { ...telling, elapsedMs: telling.lines * LINE_MS } : undefined;
}
