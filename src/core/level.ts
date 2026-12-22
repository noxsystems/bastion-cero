export const TILE = 32;

/**
 * Test level. `#` solid, `=` one-way platform, `^` spikes, `P` start,
 * `C` checkpoint, `T` practice target. Gaps in the floor are a deadly fall.
 * Power-ups: `S` spread, `L` laser, `F` flame, `R` rocket, `V` speed,
 * `D` protection, `U` extra life.
 * `%` cracked stone and `$` stone that hides a secret: solid until shot, see `Level.crack`.
 * They are never on the only way: a level must be winnable without breaking any.
 * `G` left edge of the boss room, one screen wide. `N` the same for the nemesis.
 * Ambushes, set off by walking past: `e` squire from behind, `a` raven from
 * behind, `d` squire dropping from above.
 * Enemies: `E` squire, `B` crossbow, `A` raven, `M` bomber, `W` lookout in its window,
 * `Y` gargoyle, `H` rider, `Q` spawn.
 *
 * Mechanics, for level builders. A jump rises 2 tiles and crosses 3 (`motion.ts`).
 * - `~` ice, in place of a floor `#`. Heroes need up to 3.5 tiles to stop (6.5
 *   with the speed power-up): leave 4 before a gap or spikes.
 * - `<` `>` belt, in place of a floor `#`. Drags 90 px/s that way. The slowest hero
 *   still runs at 98 px/s against it; walking with Shift may not be enough.
 *   Enemies stop at its end instead of falling. No checkpoint on one.
 * - `----` rail of a platform that goes from the left end to the right one and
 *   back: 4 marks or more, 3 tiles wide platform, its top on the top of the
 *   row. `|` in a column does the same up and down, starting above: 2 marks or
 *   more, with the columns at both sides free of walls. 60 px/s, and 0.6 s of
 *   wait at each end. Two rails need a cell between them. Heroes reach it from
 *   2 tiles below and 3 tiles away. Under a low ceiling it leaves them behind.
 * - `!` blade, on the cell above the floor like `^`. Hidden 1.4 s, announced
 *   0.6 s, out 0.9 s, all at once. Up to 8 in a row can be crossed running, and
 *   up to 3 jumped while they are out.
 * - Low gravity is `gravity` in the stage, only for the hero. With 0.5 a jump
 *   rises 5 tiles, so ask for 4, and crosses 9, so ask for 7.
 */
export const TEST_LEVEL = [
  "....................................................................................................................................",
  "....................................................................................................................................",
  "....................................................................................................................................",
  "................U...................................................................................................................",
  "..............====..................................................................................................................",
  "............L...................................====........................................................A.......................",
  "..........====......................................................................................................................",
  "........S.................................====......................................................................................",
  "......====..........##..............................................................................................................",
  "..P.................##..F..T........C...R.T.......D.V...^^^...T.............E...............B...............................M.......",
  "##############################....##########...#####################################################################################",
  "##############################....##########...#####################################################################################",
] as const;

export const AIR = "....................";
const FLOOR = "####################";

/** One screen of level: the rows above the floor, bottom aligned, and the floor. */
export function screen(above: readonly string[], floor = FLOOR): string[] {
  return [...Array.from({ length: 10 - above.length }, () => AIR), ...above, floor, floor];
}

/** Puts the screens of a level side by side. */
export function joinScreens(screens: readonly (readonly string[])[]): readonly string[] {
  return Array.from({ length: 12 }, (_, y) => screens.map((rows) => rows[y]).join(""));
}

export const CASTLE_LEVEL = joinScreens([
  // Desert: each threat appears alone first.
  screen(["............S.......", "..........=====.....", "..P...............E."]),
  screen([".............B......", "...........=====....", "......F............."]),
  screen([".........A..........", AIR, AIR, AIR, ".............L..e..."], "######...###########"),
  // Ruined courtyard.
  screen(["................B...", "......%%.......====.", "......%%....E..a...V"]),
  screen(["..C........M...e..R."]),
  screen(["......A.......A.....", AIR, AIR, "....=====...........", "D....^^^......^^^.a."], "##########...#######"),
  // Broken aqueduct: a higher road over the gaps, for those who look up.
  screen(["........S...........", "......=====.....A...", AIR, "..............====..", "...E......e.......B."], "#####..#######...###"),
  screen(["...A......A.........", AIR, AIR, "......##....##......", "..E...##.B..##..M.e."]),
  // Wall: combined threats, and a hidden life above.
  screen(["................U...", "...............===..", AIR, "...........====.....", AIR, "......====..........", "....E...d....M...e.."]),
  screen(["......B......B......", "......##.....##.....", "......##a.S..#$d.E.."]),
  screen(["..........A.........", AIR, AIR, AIR, "..C....E..a...V....."]),
  // Nemesis duel.
  screen(["N..................."]),
  screen(["......A.....A.......", AIR, AIR, "...====.....====....", "D....^^^......M.^^.e"]),
  screen(["...C......D......L.."], "############...#####"),
  // Boss room.
  screen(["G..................."]),
]);
