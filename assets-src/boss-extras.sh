#!/usr/bin/env bash
# Generates the sheets of the second set of boss attacks and what they throw, four at a time.
# Existing files are kept: delete one and run this again to redraw it.
cd "$(dirname "$0")/.."
rules="One single horizontal row of exactly 5 equal-width cells, side view facing LEFT, the figure centered in its cell, drawn small enough to leave an empty margin on both sides so nothing touches or crosses into a neighbour cell, not even weapons, capes or plumes. Same scale in every cell, resting on the same ground line. Cell 1 is the standing pose of the reference, used to measure scale. Each cell shows one single complete figure with the same number of limbs as the reference. Flat solid #FF00FF background, no magenta or pink in the figure, no motion blur, no effects, no projectiles, no blood, no text, no grid lines, no shadows."
same="Create a wide 3:1 sprite sheet of exactly the same character as the reference: identical design, colors, proportions and 16-bit pixel density. Strong, readable, very different silhouettes in each cell."

declare -A EXTRA=(
  [bellringer]="2 about to leap: crouched very low, knees bent, clapper held back; 3 in mid-air leap: knees tucked, clapper raised overhead with both hands ready to crash down; 4 calling: head thrown back, clapper pressed against the bell; 5 calling louder: both arms thrown up to the sky, bell swung forward."
  [ossuary]="2 one giant hand pulled far back holding nothing, palm open like a bowler; 3 the same hand swung forward low along the ground after bowling; 4 both fists raised together above the cart; 5 both fists plunged into the ground in front, torso bent down."
  [armorer]="2 arm pulled back over the shoulder with an empty hand ready to throw a spear, body turned; 3 throwing arm stretched straight forward after the throw; 4 body twisted backwards, axe held far behind with one hand at waist height; 5 body untwisted, throwing arm stretched low forward with the hand open and EMPTY, the axe gone."
  [jouster]="2 horse crouched on bent legs gathering strength, rider leaning forward, lance up; 3 horse in a high flying jump, all four legs off the ground and gathered, lance forward; 4 horse rearing very high on its hind legs; 5 horse slamming both front hooves on the ground, head low, rider leaning back."
  [frost]="2 kneeling, halberd held vertically and lifted off the ground with both hands; 3 halberd planted in the ground with both hands, cape lifted; 4 both arms drawn back at one side, body turned, halberd behind; 5 both palms pushed forward low, leaning forward."
  [smith]="2 crouched low with the hammer behind, ready to leap; 3 in mid-air leap, knees tucked, hammer raised overhead with both hands; 4 one boot raised high about to stomp, hammer on the shoulder; 5 boot stomped down on the ground, free fist clenched downwards."
  [chimera]="2 goat head pulled back with swollen throat, lion head low; 3 goat head thrust forward and up with the mouth wide open, spitting; 4 body lowered on the hind legs, both heads inhaling, chest swollen; 5 front legs planted wide, both heads forward roaring with mouths wide open."
  [astronomer]="2 one arm raised straight up with a finger pointing to the sky; 3 the same arm swept down diagonally forward; 4 arms crossed over the chest, spheres gathered in front; 5 arms opened wide to both sides, palms out, robe spread."
  [king]="2 throne leaning back on its legs, free hand pulled far back; 3 throne leaning forward, free hand swung low forward along the ground after rolling something; 4 scepter held vertically with both hands above the head, point down; 5 scepter driven into the ground in front with both hands."
)

draw() { # reference, output, frames
  [ -e "$2" ] || assets-src/generate.sh "$1" "$2" "$3" || echo "FAILED $2"
}
slot() { while [ "$(jobs -rp | wc -l)" -ge 4 ]; do wait -n; done; }
things="Use the reference only for its 16-bit pixel art style, outlines and pixel density. Create a wide 3:1 sheet of game projectiles: one single horizontal row of exactly 5 equal-width cells, one single object centered in each cell with a wide empty margin so nothing touches a neighbour. Dark outline, strong readable silhouette. Flat solid #FF00FF background, no magenta or pink in the objects, no text, no grid lines, no shadows, no characters."
expected=(assets-src/effects/boss-thrown.png assets-src/effects/boss-risen.png)
draw assets-src/effects/shots.png "${expected[0]}" "$things Cells: 1 an old human skull rolling, round, bone colored; 2 a round ball of packed ice and snow, pale blue; 3 a round toothed iron gear, rusty and dangerous, with a plain round red-hot axle hole in the middle; 4 a small cracked bronze bell, mouth down; 5 a round glob of acid green venom." &
draw assets-src/effects/shots.png "${expected[1]}" "$things Cells: 1 a long steel spear, perfectly horizontal, pointing RIGHT; 2 a comet, a golden star with a short fiery tail, perfectly horizontal, flying to the RIGHT; 3 a tall sharp spike made of bones and ribs, vertical, pointing UP; 4 a tall sharp ice crystal spike, vertical, pointing UP; 5 a tall narrow column of fire, vertical, pointing UP." &
for name in bellringer ossuary armorer jouster frost smith chimera astronomer king; do
  slot; expected+=("assets-src/bosses/$name-extra.png")
  draw "assets-src/bosses/$name-ref.png" "assets-src/bosses/$name-extra.png" "$same Exactly 5 cells: 1 standing; ${EXTRA[$name]} $rules" &
done
wait
missing=0
for file in "${expected[@]}"; do [ -s "$file" ] || { echo "MISSING $file"; missing=1; }; done
exit $missing
