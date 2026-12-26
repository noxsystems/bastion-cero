import { AIR, joinScreens, screen } from "./level.ts";

const rows = joinScreens([
  // The belts of the forge, with nobody around yet.
  screen(["...............W....", "............======..", "..P.....S...a.....E."], "###>>>>#############"),
  // The long carpet: a rider, and a place to let it go by.
  screen(["...........A........", AIR, AIR, "......======........", "................H..e"]),
  // Up and down the steps of the guard. Something waits up and back.
  screen([".U..................", "===.................", ".........Y..........", "....########........", "....########........", "..############......", "..%%#########$.a.E.."]),
  // A belt that brings the spawn, and a platform over it.
  screen(["......-------.......", "....C....R...d...Q.."], "##########<<<<<#####"),
  // Everything at once: the platform over the gap, and the blades after it.
  screen(["............L.......", "..........====......", AIR, ".....-------........", "...B.........!!!.M.e"], "#######...##########"),
  // The last rest.
  screen(["...F................", "..====........====..", "..........C....D...."]),
  screen(["G..................."]),
]);

/** Last stage: short, with every enemy and every way to move once more, and the king. Symbols as in `level.ts`. */
export const THRONE_LEVEL = rows.with(11, rows[10]!.replace(/[<>]/g, "#"));
