import { AIR, joinScreens, screen } from "./level.ts";

const rows = joinScreens([
  // Down the entrance steps, or on a platform with nothing to fear below.
  screen(["..P.................", "##########.------...", "##########.....F...."]),
  // The first spawn, in a trench under a bridge. The prize down there is only for the brave.
  screen(["..##==========##....", "..##..........##....", "####........==##....", "####.U..Q.....##...."]),
  screen(["..............S.....", "............====....", ".......Q..........B."]),
  // Flooded cisterns, with a higher road that no spawn can follow. Its first half moves.
  screen(["..........A.........", AIR, "..........V.........", "........====........", AIR, "....-------.====....", "..........E........a"], "#####...#####...####"),
  // Spilled and frozen, with a wall to stop against.
  screen(["..........%%........", "....C.....%%.....Q.."], "#####~~~~~##########"),
  // An altar with a guardian.
  screen(["...........Y........", "......########......", "......########......", "....############....", ".d..###########$..RE"]),
  // Two storeys: the spawn has the tunnel, the archer the roof.
  screen(["............B.......", "....############....", "..==................", "..........Q......e.."]),
  screen(["..A.................", AIR, AIR, AIR, AIR, "........E.......C..."], "####...###...#######"),
  screen(["........====........", "....^^.....Q...a..M."], "#############~~~~~~~"),
  screen(["......A.............", AIR, AIR, "..........E...B.....", "........##########..", "........##########..", "..################..", "d.################.."]),
  // The laboratory, quiet before the boss.
  screen([".....L..............", "....##........##....", "....##...C....##.D.."]),
  screen(["G..................."]),
]);

/** Eighth stage: spawns that split in two among the vats. Symbols as in `level.ts`. */
export const CRYPT_LEVEL = rows.with(11, rows[10]!.replaceAll("~", "#"));
