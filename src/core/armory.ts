import { AIR, joinScreens, screen } from "./level.ts";

/** Fourth stage: floor blades and gargoyles among the racks. Symbols as in `level.ts`. */
export const ARMORY_LEVEL = joinScreens([
  // The blades, first on a shelf nobody can reach, then on the way.
  screen([".............!!.....", "............====....", AIR, "..P................."]),
  screen(["......!!......S.a.E."]),
  // A gargoyle that shoots at the wall.
  screen([".......##...........", ".......##.......Y..."]),
  // Racks over the blades: wait below or climb.
  screen(["........A...........", AIR, AIR, "..........BL........", ".........======.....", AIR, "....====.......====.", "......!!!!..E.!!!..e"]),
  // The first tower. Whoever looks back after coming down finds what it keeps.
  screen(["................Y...", "..............######", "..............######", "...........#####....", "..C....d...$####U..."]),
  screen([".......A............", AIR, "..====....====......", AIR, AIR, "....!!!......E.B.a.."], "##########...#######"),
  // Workshops: blades in the tunnel or a gargoyle on the roof.
  screen([".........Y..........", "......##########....", "...==...............", "...E......!!!..d.a.."]),
  screen(["............A.......", AIR, AIR, AIR, "......##......%%....", "..C..a##.!!!!.%%..M."]),
  screen([".........Y..........", "........====........", AIR, "..====........====..", "V...d......E.......e"], "#####...######...###"),
  screen(["......====..........", "..!!!!.....Y..!!!!dE"]),
  // Rest before the boss, on the master's dais.
  screen(["..........C.........", "......########......", ".D....########..R..."]),
  screen(["G..................."]),
]);
