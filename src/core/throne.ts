import { AIR, joinScreens, screen } from "./level.ts";

/** Last stage: short, with every enemy once more, and the king. Symbols as in `level.ts`. */
export const THRONE_LEVEL = joinScreens([
  screen(["...............W....", "............======..", "..P.....S...a.....E."]),
  // The long carpet: a rider, and a place to let it go by.
  screen(["...........A........", AIR, AIR, "......======........", "................H..e"]),
  // Up and down the steps of the guard. Something waits up and back.
  screen([".U..................", "===.................", ".........Y..........", "....########........", "....########........", "..############......", "..############.a.E.."]),
  screen(["....C....R...d...Q.."]),
  screen(["............L.......", "..........====......", AIR, "......====..........", "...B.........!!!.M.e"], "#######...##########"),
  // The last rest.
  screen(["...F................", "..====........====..", "..........C....D...."]),
  screen(["G..................."]),
]);
