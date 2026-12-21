#!/usr/bin/env bash
# Generates level 1 art and the enemy concepts, four at a time. Existing files are
# kept: delete one and run this again to redraw it.
cd "$(dirname "$0")/.."
scene=assets-src/concepts/scene-v2.png
layer="Use the attached scene only as the reference for style, palette, lighting and pixel density. Draw ONE separate parallax layer for the game, 3:1 wide, side view, no characters, no text, no frame. The left and right edges must match so the image can repeat horizontally."
key="Everything that is not part of this layer is flat solid #FF00FF. No magenta or pink inside the artwork."

draw() { # output, reference, prompt
  [ -e "$1" ] && return
  while [ "$(jobs -rp | wc -l)" -ge 4 ]; do wait -n; done
  { assets-src/generate.sh "$2" "$1" "$3" || echo "FAILED $1"; } &
}

draw assets-src/level/sky.png $scene "$layer Layer: only the dusk sky, purple and orange clouds, hazy horizon, filling the whole image. Do NOT draw the sun, buildings or dunes."
draw assets-src/level/castle.png $scene "$layer Layer: only the distant colossal ruined castle and its aqueducts on hazy dunes, bottom aligned, low contrast, mid-tone, faint sky-blue windows. $key"
draw assets-src/level/ruins.png $scene "$layer Layer: only the middle-distance ruins on dunes: broken arches, a kneeling knight statue, a leaning torn banner, bottom aligned, soft contrast, darker than the castle but much softer than the playable ground. $key"
draw assets-src/level/tiles.png $scene "Use the attached scene only as the style reference. Draw a tileset as one horizontal row of exactly 6 separate square blocks of identical size, equally spaced with wide gaps: 1 stone floor block with a bright worn top edge, its left and right sides tile seamlessly; 2 inner stone wall block that tiles seamlessly on all sides; 3 the same inner wall block with an embedded rusted gear; 4 thin stone ledge occupying only the top third of its square, sides tile seamlessly; 5 a row of rusted iron spikes filling the bottom half of its square; 6 a small checkpoint brazier with a cold sky-blue flame. Flat solid #FF00FF background, no magenta in the artwork, no text, no shadows."
draw assets-src/concepts/enemies-v1.png assets-src/concepts/cast-v4.png "The attached lineup shows our heroes, only as the reference for pixel density, outline and shading. Draw a lineup of exactly 4 original ENEMIES, side view facing LEFT, widely spaced on the same ground line, all humans or beasts of a medieval castle rebuilt with rusted technology and cold sky-blue lights: 1 squire: a hunched armored footman with a piston-driven shoulder ram and a dented shield; 2 crossbowman: a thin hooded archer whose arm is a mechanical crossbow with a glowing scope eye; 3 raven: a mechanical crow with blade feathers, flying; 4 bomber: a stout armored man with a furnace on his back, holding a round black bomb. Clear different silhouettes readable at 60 pixels tall. Flat solid #FF00FF background, no magenta in the characters, no text, no shadows."
draw assets-src/concepts/boss-v1.png assets-src/concepts/cast-v4.png "The attached lineup shows our heroes, only as the reference for pixel density, outline and shading. Draw exactly one original BOSS, side view facing LEFT, full body: the Gatekeeper, a colossal knight fused with a castle gate, three times the height of a hero. His torso is an iron portcullis with a cold sky-blue furnace core behind the bars, one arm is a giant chained drawbridge used as a hammer, the other holds a tower shield made of a broken wall, his helmet is a small ruined watchtower with one glowing eye slit. Rusted gears and cables hold the stone together. Intimidating, clear silhouette, the core reads as the weak point. Flat solid #FF00FF background, no magenta in the character, no text, no shadows."
wait
ls -la assets-src/level assets-src/concepts/enemies-v1.png assets-src/concepts/boss-v1.png
