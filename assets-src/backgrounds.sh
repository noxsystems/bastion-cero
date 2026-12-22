#!/usr/bin/env bash
# Generates the background of levels 2 to 10, one image each, four at a time. Existing
# files are kept: delete one and run this again to redraw it.
# Usage: assets-src/backgrounds.sh [name...]   Without names it draws all of them.
cd "$(dirname "$0")/.." || exit 1
scene=assets-src/concepts/scene-v2.png
base="Use the attached scene only as the reference for style, painterly pixel art technique and pixel density. Draw ONE complete opaque background for a side-scrolling level, 3:1 wide, side view, filling the whole image. The left and right edges must match so it repeats horizontally without a visible seam. It stays behind the action: hazy, soft contrast, mid-tone, clearly lighter and calmer than dark characters in front of it. Keep points of interest in the upper two thirds; the lowest quarter is plain mist or shadow, because the playable ground covers it. Gothic, ruined and melancholic, with a few cold sky-blue lights from old machinery. No characters, no text, no frame, no playable platforms. Place:"

declare -A PLACE=(
  [suburb]="the ruined outskirts inside the castle walls at dusk: crooked abandoned timber and stone houses with dark windows, a few lit sky-blue, sagging roofs, laundry ropes, and a cracked bell tower far away. Dusty rose and ochre haze."
  [catacombs]="vast underground catacombs: rows of tall burial niches, bone-lined arches receding into the dark, hanging chains, pale green-grey mist and shafts of dim light from above."
  [armory]="the immense castle armory: tall racks of spears, shields and hanging suits of armor, ribbed vaults, big idle gear mechanisms in the walls, warm brown and steel-grey haze."
  [joust]="an abandoned jousting field in the open air: long wooden stands with torn pennants, striped tents collapsed, a pale overcast golden sky, brass steam pipes venting far away."
  [tower]="the frozen upper tower: huge broken gothic windows open to a snowstorm, frozen waterfalls on the walls, icicles, distant snowy battlements, pale blue and lavender haze."
  [forge]="the Great Forge: gigantic furnaces and crucibles in the distance, chimneys, chains, conveyor machinery silhouettes, a soft ember orange haze with smoke."
  [crypt]="the alchemist's crypt: rows of tall glass vats with murky green liquid and vague shapes, copper pipes, shelves of flasks, damp vaulted stone, sickly green and violet haze."
  [observatory]="a colossal observatory: an open dome showing a deep starry night and a huge moon, giant brass armillary rings and a broken telescope, floating dust, indigo and pale gold haze."
  [throne]="the throne hall of the Machine King: endless columns, tall stained-glass windows with a gear-toothed sun, cables running down the walls like roots toward a distant empty throne, faded crimson and gold haze."
)
order=(suburb catacombs armory joust tower forge crypt observatory throne)
[ $# -gt 0 ] && order=("$@")

mkdir -p assets-src/backgrounds
for name in "${order[@]}"; do
  [ -n "${PLACE[$name]:-}" ] || { echo "Unknown background: $name"; exit 1; }
  file=assets-src/backgrounds/$name.png
  [ -s "$file" ] && continue
  while [ "$(jobs -rp | wc -l)" -ge 4 ]; do wait -n; done
  { assets-src/generate.sh "$scene" "$file" "$base ${PLACE[$name]}" || echo "FAILED $file"; } &
done
wait
missing=0
for name in "${order[@]}"; do [ -s "assets-src/backgrounds/$name.png" ] || { echo "MISSING $name"; missing=1; }; done
exit $missing
