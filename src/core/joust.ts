import { AIR, joinScreens, screen } from "./level.ts";

/** Fifth stage: steam riders along the lists. Fences and gaps stop them, spikes do not. Symbols as in `level.ts`. */
export const JOUST_LEVEL = joinScreens([
  // Blades with nobody around, and a stand over them.
  screen([".......S............", "......====......##..", "..P......!!.....##.."]),
  // The first rider crashes into the fence. Then the lane is only for the two of them.
  screen(["..................##", "..........H.......##"]),
  // Stands, with a higher road.
  screen(["...A................", AIR, "..........L.B.......", "........======......", AIR, "...====.......====..", "..........E.......e."]),
  screen(["............B.......", "....====..======....", "....a.........H....."]),
  screen(["##..................", "##.....C.........M.E"], "############...#####"),
  // Spikes across the lane: the rider runs over them.
  screen([".........A..........", AIR, AIR, "......====..........", ".a...^^.......H...e."]),
  // The royal box, the highest place of the field. Its prize is up and back.
  screen([
    "......U.............", ".....====...........", "....A...............", "..........====......", ".........B....E.....",
    "........########....", "........########....", "....%%##########....", ".d..$###########....",
  ]),
  // The riders run over the blades. The hero has the stand.
  screen(["...........A........", AIR, AIR, AIR, ".........======.....", "...C......!!!.....He"]),
  // The broken end of the stands.
  screen(["............A.......", AIR, AIR, ".........R..........", "........====........", AIR, "...====.....====....", "........E.......M..e"], "####...####...######"),
  // The barrier of the lists: a squire over it, and a rider and blades along it.
  screen(["........E...........", "..================..", "....a..!!!!..H......"]),
  screen([".............F......", "##..====....====....", "##.......C......D.V."]),
  screen(["G..................."]),
]);
