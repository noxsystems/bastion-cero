#!/usr/bin/env bash
# Draws the concept lineups of the campaign enemies and bosses (S22, S23) for the user to approve.
# Existing files are kept: delete one and run this again to redraw it.
cd "$(dirname "$0")/.."
style="Use the attached image only as the reference for 16-bit pixel density, dark outline, shading, rusted medieval-machine look and scale of detail; do not copy its characters. Original designs for our game Bastion Cero: a somber gothic castle in an ash desert where a machine that believes it is king turned people into mechanical knights."
rules="Wide 3:1 image, one single horizontal row of equal-width cells, each figure complete, centered in its cell with an empty margin so nothing touches a neighbour, side view facing LEFT, resting on the same ground line. Every human figure has exactly two arms and two legs, clearly visible. Flat solid #FF00FF background, no magenta or pink in the figures, no text, no grid lines, no shadows, no blood."

draw() { # output, reference, prompt
  [ -e "$1" ] && return
  assets-src/generate.sh "$2" "$1" "$style $3 $rules" || { echo "FAILED $1"; return 1; }
}
jobs_started=()
draw assets-src/concepts/enemies-v2.png assets-src/concepts/enemies-v1.png "Draw exactly 4 enemies in 4 cells: 1 gargoyle turret: a crouched stone gargoyle bolted to a rusted rotating iron base, a short cannon barrel in its open mouth, cyan eyes; 2 steam rider: an armored rider with a short spear on a mechanical horse with a boiler chest, chimney and four piston legs; 3 spawn: a hunched alchemical mutant, pale green swollen flesh held by brass clamps and glass tubes, one oversized arm; 4 window lookout: a thin hooded peasant with a cyan lens eye, holding a throwing axe over the shoulder, full body." & jobs_started+=($!)
draw assets-src/concepts/bosses-v1.png assets-src/concepts/boss-v2.png "Draw exactly 3 huge bosses in 3 cells: 1 the Bell Ringer: a tall gaunt woman in a tattered verdigris dress, a great cracked bronze bell covering her head and shoulders like a hood, holding a long iron clapper as a mace; 2 the Ossuary: a towering hooded skeleton torso of bones and cables rising from a cart-sized iron reliquary, with two giant bone-and-iron hands raised in front; 3 the Master Armorer: a broad armored man with a rack of swords, axes and a cannon on his back, one mechanical arm ending in a weapon socket fitted with a big axe." & jobs_started+=($!)
draw assets-src/concepts/bosses-v2.png assets-src/concepts/boss-v2.png "Draw exactly 3 huge bosses in 3 cells: 1 the Jouster: a heavy crimson and black knight with a very tall crested helm riding a large armored steam horse, lance held upright; 2 the Frost Lady: a tall regal adult woman in pale blue frozen plate armor and a long ragged ice cape, a crown of icicles, a frosted halberd, white mist coils on her back tank; 3 the Smith: an enormous muscular man with a leather apron and a welded iron mask, a crucible of glowing orange molten metal on his back, a giant forge hammer." & jobs_started+=($!)
draw assets-src/concepts/bosses-v3.png assets-src/concepts/boss-v2.png "Draw exactly 3 huge bosses in 3 cells: 1 the Chimera: one large four-legged alchemical beast with two heads, a rusted iron lion and a pale green goat, joined along a glowing brass seam where it can split in two; 2 the Astronomer: a tall thin robed man floating just above the ground, midnight blue robe with brass star charts, a brass armillary sphere instead of a head, small metal spheres orbiting close to him; 3 the Machine King: a colossal king of black iron and tarnished gold fused to a walking throne of gears, a jagged crown like a broken castle wall, a white-hot furnace heart behind his ribs, one hand holding a scepter." & jobs_started+=($!)
status=0
for job in "${jobs_started[@]}"; do wait "$job" || status=1; done
ls -la assets-src/concepts/enemies-v2.png assets-src/concepts/bosses-v*.png
exit $status
