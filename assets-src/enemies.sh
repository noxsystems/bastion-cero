#!/usr/bin/env bash
# Generates the enemy sheets from their approved references. Existing files are
# kept: delete one and run this again to redraw it.
cd "$(dirname "$0")/.."
base="Create a wide 3:1 sprite sheet of exactly the same enemy as the reference, identical design, colors, proportions and 16-bit pixel density. One single horizontal row of equal-width cells, side view facing LEFT, the enemy centered in its cell with a wide empty margin on both sides so nothing touches a neighbour. Draw it small enough for that. Same scale in every cell, feet on the same ground line. Cell 1 is the pose of the reference, used to measure scale. Each cell shows one single complete body, never a ghost or repeated limb. Clear body movement between frames. Flat solid #FF00FF background, no magenta or pink in the enemy, no motion blur, no effects, no blood, no text, no grid lines, no shadows."

draw() { # name, frames
  local output=assets-src/enemies/$1.png
  [ -e "$output" ] && return
  assets-src/generate.sh "assets-src/enemies/$1-ref.png" "$output" "$base $2" || echo "FAILED $output"
}

draw squire "Exactly 8 cells: 1 standing; 2 to 5 a looping heavy 4-frame walk cycle, alternating the front leg; 6 wind-up: leaning back, shoulder ram pulled back, pistons glowing bright; 7 charging: whole body lunging forward behind the shoulder ram, one leg stretched behind; 8 defeated: collapsed on the ground, lights off." &
draw crossbow "Exactly 6 cells: 1 standing with the crossbow arm forward; 2 the same with a small breathing sway; 3 taking aim: leaning in, scope eye glowing bright; 4 just fired: recoil, bow limbs open, no bolt loaded; 5 reloading: crossbow arm lowered, other hand pulling the string; 6 defeated: collapsed on the ground, lights off." &
draw raven "Exactly 7 cells, all airborne at the same height except the last: 1 flying with wings up; 2 wings level; 3 wings down; 4 wings level again; 5 wind-up: hovering with the body pulled back and claws open, eye glowing bright; 6 diving diagonally down to the left with wings folded back and beak first; 7 defeated: broken on the ground with wings spread, eye off." &
draw bomber "Exactly 6 cells: 1 standing holding the bomb with both hands; 2 the same with a small breathing sway; 3 wind-up: bomb raised overhead with both hands, furnace glowing bright; 4 throwing: arms stretched forward, empty hands, no bomb; 5 taking a new bomb out of the furnace on his back; 6 defeated: collapsed on the ground, lights off, no bomb." &
wait
ls -la assets-src/enemies
