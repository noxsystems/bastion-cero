#!/usr/bin/env bash
# Generates the campaign enemy and boss sheets from the approved designs, four at a time.
# Existing files are kept: delete one and run this again to redraw it.
cd "$(dirname "$0")/.."
node tools/crop-refs.ts || exit 1
rules="One single horizontal row of exactly 5 equal-width cells, side view facing LEFT, the figure centered in its cell, drawn small enough to leave an empty margin on both sides so nothing touches or crosses into a neighbour cell, not even weapons, capes or plumes. Same scale in every cell, resting on the same ground line. Cell 1 is the standing pose of the reference, used to measure scale. Each cell shows one single complete figure with the same number of limbs as the reference. Flat solid #FF00FF background, no magenta or pink in the figure, no motion blur, no effects, no projectiles, no blood, no text, no grid lines, no shadows."
same="Create a wide 3:1 sprite sheet of exactly the same character as the reference: identical design, colors, proportions and 16-bit pixel density."

declare -A FIGHT=(
  [bellringer]="2 wind-up: the iron clapper raised high behind her; 3 strike: the clapper swung down to the ground in front; 4 ringing: standing upright, arms spread, the bell tilted back; 5 exhausted: down on one knee leaning on the clapper."
  [ossuary]="2 wind-up: both giant hands raised high above the head; 3 smash: both hands slammed down on the ground in front; 4 grabbing: one hand stretched far forward, fingers open; 5 exhausted: torso slumped over the edge of the cart, hands hanging, eyes dark."
  [armorer]="2 wind-up: axe arm raised high behind; 3 chop: axe swung down in front; 4 shooting: leaning forward, the cannon on his back aimed ahead over the shoulder; 5 exhausted: down on one knee, axe resting on the ground."
  [jouster]="2 wind-up: horse rearing slightly back, lance lowered to horizontal; 3 charge: horse in full gallop, lance thrust forward; 4 horse standing on its hind legs, front legs raised; 5 exhausted: horse with bent legs and lowered head, rider slumped, lance tip on the ground."
  [frost]="2 wind-up: halberd raised with both hands above the head; 3 strike: halberd swung down in front; 4 casting: free hand stretched up, open palm; 5 exhausted: down on one knee leaning on the halberd."
  [smith]="2 wind-up: hammer raised high above the head with both hands; 3 strike: hammer slammed on the ground in front; 4 pouring: body bent forward, the crucible on his back tilted over the shoulder; 5 exhausted: down on one knee, both hands on the hammer handle, the crucible dark."
  [chimera]="2 wind-up: crouched low ready to leap; 3 leaping forward with claws out; 4 goat head raised and roaring upward while the lion head bites forward; 5 exhausted: lying down on its belly, both heads low."
  [astronomer]="2 wind-up: both arms gathered at the chest, spheres close to the body; 3 casting: both arms thrown forward, hands open; 4 calling: both arms raised to the sky, the armillary head glowing brighter; 5 exhausted: sunk down on one knee on the ground, head dim, spheres fallen beside the feet."
  [king]="2 wind-up: scepter raised high; 3 strike: scepter swung down in front; 4 furnace open: arms spread wide, the ribs open and the white-hot heart exposed; 5 exhausted: slumped forward on the walking throne, heart dim orange."
)
declare -A MOVE=(
  [ossuary]="the cart rolling, wheels turned a little more in each cell, hands reaching for the ground in alternation"
  [jouster]="the horse trotting, alternating its legs clearly"
  [chimera]="the beast prowling on four legs, alternating them clearly"
  [astronomer]="floating forward just above the ground, robe waving"
  [king]="the throne walking on its mechanical legs, heavy steps, alternating them clearly"
)
declare -A ENEMY=(
  [gargoyle]="2 charging: head pulled back, eyes and cannon mouth glowing; 3 firing: head thrust forward, cannon mouth bright, wings opened; 4 resting: head lowered, eyes dim; 5 destroyed: a heap of broken stone and bent iron, the cannon barrel on top, same base."
  [rider]="2 gallop with the legs gathered under the body; 3 gallop with the legs stretched out; 4 charge: galloping with the spear lowered horizontally ahead; 5 defeated: horse and rider collapsed on the ground, lights off."
  [spawn]="2 lurching step with the left leg in front; 3 lurching step with the right leg in front; 4 attack: the oversized arm raised and swung forward; 5 defeated: collapsed face down on the ground, tubes empty."
  [lookout]="2 wind-up: axe pulled far back behind the head; 3 throw: throwing arm stretched forward with the empty hand open; 4 ducking: crouched very low hiding, arms over the head; 5 defeated: collapsed on the ground, face down, lens dark."
)

draw() { # reference, output, frames
  [ -e "$2" ] || assets-src/generate.sh "$1" "$2" "$same Exactly 5 cells: 1 standing; $3 $rules" || echo "FAILED $2"
}
slot() { while [ "$(jobs -rp | wc -l)" -ge 4 ]; do wait -n; done; }
expected=()
for name in lookout gargoyle rider spawn; do
  slot; expected+=("assets-src/enemies/$name.png")
  draw "assets-src/enemies/$name-ref.png" "assets-src/enemies/$name.png" "${ENEMY[$name]}" &
done
for name in bellringer ossuary armorer jouster frost smith chimera astronomer king; do
  walk=${MOVE[$name]:-"a looping determined walk cycle, alternating the front leg clearly"}
  slot; expected+=("assets-src/bosses/$name-fight.png")
  draw "assets-src/bosses/$name-ref.png" "assets-src/bosses/$name-fight.png" "${FIGHT[$name]}" &
  slot; expected+=("assets-src/bosses/$name-move.png")
  draw "assets-src/bosses/$name-ref.png" "assets-src/bosses/$name-move.png" "2 to 4 $walk; 5 defeated: collapsed on the ground, broken, all lights off." &
done
wait
missing=0
for file in "${expected[@]}"; do [ -s "$file" ] || { echo "MISSING $file"; missing=1; }; done
exit $missing
