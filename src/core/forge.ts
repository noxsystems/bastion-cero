import { AIR, joinScreens, screen } from "./level.ts";

const rows = joinScreens([
  // One belt that helps and one that does not.
  screen(["............F.......", "...........##.......", "..P........##......."], "#####>>>>>>##<<<<<##"),
  // Blades alone, and a belt that brings back to them whoever stops.
  screen(["!!.......^^......Ea."], "###<<<<<<<<<<<######"),
  // Towards a gap, and back to it.
  screen(["....A...............", AIR, AIR, AIR, AIR, ".................daB"], "###>>>>>>>...###<<<<"),
  // A belt in the air, or the way under it.
  screen([".................A..", AIR, ".........E.V........", "........>>>>>>>>....", AIR, "....##..............", ".M..#$.......E......"]),
  // Up the loading ramps, with a gargoyle on the last one.
  screen(["............A.......", AIR, "..................Y.", ".............<<<<<##", ".............#######", "........<<<<<#######", "...C....############"]),
  screen([".........A..........", "........B..........B", "###...>>>>>...<<<<<#", "###...#####...######", "###...#####...######", "###...#####...######"], "###...#####...######"),
  // A platform towards the prize, over firm ground. Down there runs a rider, faster still on the long belt.
  screen(["...............U..A.", "...........<<<<<<...", AIR, "###..------.........", "###.................", "#####...............", "#####.........d..H.e"]),
  // The long belt: everything comes faster.
  screen(["...............A....", AIR, AIR, AIR, AIR, "....^^..E..%%...a.^^"], "#>>>>>>>>>>>>>>>>>>>"),
  // Blades on a belt that goes back to the gap.
  screen(["........A...........", AIR, AIR, AIR, AIR, ".................B..", "............!!.E.##."], ">>>>>>...<<<<<<<####"),
  // A pit only the platform crosses.
  screen([".......M............", "......<<<<......A...", "....B...............", "...##...............", "..a##...E..........."], "###########-------##"),
  screen(["....A...............", AIR, AIR, "..........D.........", ".........===........", ".....S..............", "....===.............", "........Ee......C..."]),
  screen(["G..................."]),
]);

/** Seventh stage: belts that never stop. Symbols as in `level.ts`. */
export const FORGE_LEVEL = rows.with(11, rows[10]!.replace(/[<>]/g, "#").replaceAll("-", "."));
