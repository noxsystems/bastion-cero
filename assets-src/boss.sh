#!/usr/bin/env bash
# Generates the boss sheets from the approved reference, plus the walk cycles of
# the shooters. Existing files are kept: delete one and run this again to redraw it.
cd "$(dirname "$0")/.."
rules="One single horizontal row of equal-width cells, side view facing LEFT, the figure centered in its cell with an empty margin on both sides so nothing touches a neighbour. Same scale in every cell, feet on the same ground line. Cell 1 is the standing pose of the reference, used to measure scale. Each cell shows one single complete body with exactly two legs, never a ghost or repeated limb. Flat solid #FF00FF background, no magenta or pink in the figure, no motion blur, no effects, no blood, no text, no grid lines, no shadows."
boss="Create a wide 3:1 sprite sheet of exactly the same colossal knight as the reference: watchtower helmet, portcullis chest with a sky-blue core, drawbridge hammer on chains, broken wall shield, TWO separate armored stone legs. Identical design, colors, proportions and pixel density. $rules"
enemy="Create a wide 3:1 sprite sheet of exactly the same enemy as the reference, identical design, colors, proportions and 16-bit pixel density. $rules"

draw() { # output, reference, prompt
  [ -e "$1" ] && return
  assets-src/generate.sh "$2" "$1" "$3" || echo "FAILED $1"
}

draw assets-src/boss/slam.png assets-src/boss/ref.png "$boss Exactly 4 cells: 1 standing; 2 the same with a small heavy breathing sway; 3 wind-up: the drawbridge hammer raised high behind his head, body leaning back, core glowing orange as a warning; 4 slam: hammer smashed on the ground in front of him, body bent forward, legs wide." &
draw assets-src/boss/leap.png assets-src/boss/ref.png "$boss Exactly 4 cells: 1 standing; 2 crouching deep with both knees bent, about to jump, core glowing orange as a warning; 3 in the air: both knees pulled up, shield and hammer spread, boots pointing down; 4 exhausted: down on one knee, head low, the portcullis chest wide open and the sky-blue core fully exposed and very bright." &
draw assets-src/boss/fall.png assets-src/boss/ref.png "$boss Exactly 4 cells: 1 standing; 2 roaring with the shield raised to the sky and head thrown back, calling rocks from above, core glowing orange as a warning; 3 breaking apart: falling to his knees, stones coming off, core flickering; 4 defeated: a collapsed heap of stones, chains and armor on the ground, helmet on top, all lights off." &
draw assets-src/enemies/crossbow-walk.png assets-src/enemies/crossbow-ref.png "$enemy Exactly 5 cells: 1 standing; 2 to 5 a looping stealthy 4-frame walk cycle with the crossbow kept aimed forward, alternating the front leg clearly." &
wait -n
draw assets-src/enemies/bomber-walk.png assets-src/enemies/bomber-ref.png "$enemy Exactly 5 cells: 1 standing holding the bomb; 2 to 5 a looping heavy waddling 4-frame walk cycle holding the bomb with both hands, alternating the front leg clearly." &
wait
ls -la assets-src/boss assets-src/enemies/*walk*
