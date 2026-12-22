#!/usr/bin/env bash
# Generates power-up relics, shots and explosions. Existing files are kept: delete
# one and run this again to redraw it.
cd "$(dirname "$0")/.."
rules="One single horizontal row of equal-width cells with wide empty margins, each object centered in its cell, same pixel density as the reference, crisp 16-bit pixel art with dark outline. Flat solid #FF00FF background, no magenta or pink in the objects, no text, no letters, no numbers, no grid lines, no shadows."
scene=assets-src/concepts/scene-v2.png

draw() { # output, prompt
  [ -e "$1" ] && return
  assets-src/generate.sh "$scene" "$1" "$2 $rules" || echo "FAILED $1"
}

draw assets-src/effects/relics.png "Use the attached scene only as the style reference: a ruined medieval castle ruled by a machine. Draw exactly 7 small collectible relics made of old bronze and stone with glowing parts, all of similar size, each with a very different silhouette and color readable at 26 pixels: 1 a fan of three red-hot blades spreading out; 2 a long sky-blue crystal held by a bronze claw; 3 an iron lantern with a big orange flame; 4 a stubby bronze rocket with fins; 5 a green winged armored boot; 6 a round blue-lit knight shield; 7 a red mechanical heart with a small gear." &
draw assets-src/effects/shots.png "Use the attached scene only as the style reference. Draw exactly 8 projectiles, all pointing RIGHT: 1 a golden glowing bullet with a short tail; 2 a red-hot metal shard; 3 a long thin horizontal sky-blue laser bolt with a white center; 4 a puff of orange flame; 5 a bronze rocket with a small exhaust flame; 6 a wide golden crescent sword slash, convex side to the right; 7 a dark iron crossbow bolt with a faint blue tip; 8 a sharp dark metal feather." &
draw assets-src/effects/blasts.png "Use the attached scene only as the style reference. Draw exactly 8 objects: 1 to 5 one explosion animation in five steps, from a small white-yellow flash, to a big orange fireball, to dark breaking smoke; 6 a round black iron bomb with a lit fuse; 7 a jagged falling block of castle stone; 8 a low ground shockwave of broken stone and sky-blue energy, moving right, wider than tall." &
draw assets-src/effects/card.png "Use the attached scene only as the style reference. Draw exactly ONE object instead of a row, centered: a tall upright growth card of dark aged parchment with a thick ornate bronze frame, and in the middle a single glowing golden eclipse ring shaped like a gear with a small flame inside. Very simple bold shapes, readable at 28 pixels tall." &
wait
ls -la assets-src/effects
