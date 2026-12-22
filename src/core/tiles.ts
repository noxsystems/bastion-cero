/** Tiles per row of `level/tiles.png`. Every drawn block is two tiles wide. */
const COLUMNS = 10;
const FLOOR = 0;
const WALL = 2;
const GEAR = 4;
const LEDGE = 6;
const SPIKES = 8;
/** On the third row, a tile high. */
const ICE = 2 * COLUMNS;
const BELT = 2 * COLUMNS + 2;

export const SOLID_TILES: readonly number[] = [
  ...[FLOOR, WALL, GEAR].flatMap((column) => [column, column + 1, column + COLUMNS, column + COLUMNS + 1]),
  ICE, ICE + 1, BELT, BELT + 1,
];

/** Stone that shots bring down. */
export function isBreakable(symbol: string | undefined): boolean {
  return symbol === "%" || symbol === "$";
}

/** Stone, ice and belts: whatever stops bodies and shots. */
export function isSolid(symbol: string | undefined): boolean {
  return symbol === "#" || isBreakable(symbol) || symbol === "~" || symbol === "<" || symbol === ">";
}

export function isLedge(index: number): boolean {
  return index === LEDGE || index === LEDGE + 1;
}

/** Picture for one cell of the text map, or -1 for air. */
export function tileIndex(rows: readonly string[], x: number, y: number): number {
  const side = x % 2;
  switch (rows[y]?.[x]) {
    case "=":
      return LEDGE + side;
    case "^":
      return SPIKES + side;
    case "~":
      return ICE + side;
    // The way it moves is drawn over it.
    case "<":
    case ">":
      return BELT + side;
    case "%":
    case "$":
    case "#": {
      let depth = 0;
      while (isSolid(rows[y - depth - 1]?.[x])) depth++;
      const below = (depth % 2) * COLUMNS;
      if (depth < 2) return FLOOR + side + below;
      // A gear now and then breaks the repetition of the wall.
      return (Math.floor(x / 2) % 5 === 2 ? GEAR : WALL) + side + below;
    }
    default:
      return -1;
  }
}
