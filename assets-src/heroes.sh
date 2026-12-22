#!/usr/bin/env bash
# Generates the missing hero sheets, four at a time. Existing files are kept:
# delete a sheet and run this again to redraw it, or set HEROES_OUT to draw a
# whole new set in another folder and compare before replacing.
cd "$(dirname "$0")/.."
export HEROES_OUT=${HEROES_OUT:-assets-src}
mkdir -p "$HEROES_OUT"/{sunrev,magda,sibila}

declare -A LOOK=(
  [sunrev]="Sunrev, a young man: same black hood and cloak, round eclipse mask with golden ring, exactly one straight longsword held in one hand; when moving it always trails low behind him."
  [magda]="Magda Trueno, a slim athletic woman in her early twenties: same long silver braid, white medic coat with green cross, backpack with glowing green vials, heavy machine gun with ammo belt held with both hands."
  [sibila]="Sibila, a slim athletic woman in her early twenties: same dark indigo hood and cape, glowing sky-blue round mechanical eye without any beam, ray or light line coming out of it, empty hands. Do NOT draw the drone in this sheet."
)
declare -A ATTACK=(
  [sunrev]="Exactly 7 cells: 1 idle; 2 wind-up with the sword pulled back over the shoulder; 3 lunge with the sword stretched straight forward; 4 follow-through with the sword low in front; 5 sword stretched diagonally up and forward; 6 sword raised straight up overhead; 7 low lunge with the sword stretched diagonally down and forward."
  [magda]="Exactly 6 cells: 1 idle; 2 firing the machine gun straight forward; 3 the same shot with recoil pushing her back; 4 aiming the gun diagonally up and forward; 5 aiming the gun straight up overhead; 6 aiming the gun diagonally down and forward."
  [sibila]="Exactly 6 cells: 1 idle; 2 arm extended pointing straight forward, commanding her drone; 3 the same command with open palm and body leaning forward; 4 arm pointing diagonally up and forward; 5 arm pointing straight up; 6 arm pointing diagonally down and forward."
)

prompt() {
  local hero=$1 sheet=$2 frames
  case $sheet in
    walk) frames="Exactly 7 cells: 1 idle, then a smooth looping 6-frame relaxed walk cycle with upright torso: right foot contact, weight down, passing, left foot contact, weight down, passing. Alternate the front leg clearly; arms, hair and cloth sway." ;;
    run) frames="Exactly 7 cells: 1 idle, then a smooth looping 6-frame fast run cycle leaning forward: right foot contact, push, airborne with knees apart, left foot contact, push, airborne. Alternate the front leg clearly; hair and cloth stream behind." ;;
    jump) frames="Exactly 8 cells: 1 idle; 2 crouched, about to jump; 3 taking off with the body stretched upward; 4 to 7 a forward somersault with the body tucked in a tight ball, rotated clockwise 0, 90, 180 and 270 degrees, so cell 6 is upside down; 8 falling feet first with cloth lifted. The tucked ball is about half the standing height." ;;
    moves) frames="Exactly 5 cells: 1 idle; 2 idle breathing with a small sway; 3 crouching low on one knee at about 60 percent of standing height, ready to attack forward; 4 landing with bent knees; 5 recoiling backwards from a hit." ;;
    attack) frames=${ATTACK[$hero]} ;;
    death) frames="Exactly 5 cells: 1 idle; 2 struck, body arched back; 3 falling to the knees; 4 collapsing forward; 5 lying flat on the ground, face down, unconscious. No blood." ;;
  esac
  echo "Create a wide 3:1 sprite sheet of exactly the same character: ${LOOK[$hero]} Keep identical outfit, colors, proportions and 16-bit pixel density. One single horizontal row of equal-width cells, side view facing right, the character centered in its cell with a wide empty margin on both sides so nothing touches a neighbour. Draw the character small enough for that. Same scale in every cell, feet on the same ground line. Cell 1 is always the standing idle pose of the reference, used to measure scale. Each cell shows one single complete body with exactly one weapon at most, never a ghost or repeated limb. Clear body movement between frames. Flat solid #FF00FF background, no magenta or pink in the character, no motion blur, no effects, no muzzle flash, no text, no grid lines, no shadows. $frames"
}

draw() {
  local hero=$1 sheet=$2 output=$HEROES_OUT/$1/$2.png
  [ -e "$output" ] && return
  assets-src/generate.sh "assets-src/$hero/ref.png" "$output" "$(prompt "$hero" "$sheet")" || echo "FAILED $output"
}

drone() {
  [ -e "$HEROES_OUT/sibila/drone.png" ] && return
  assets-src/generate.sh assets-src/sibila/ref.png "$HEROES_OUT/sibila/drone.png" "Create a sprite sheet of ONLY the small spherical drone floating next to the woman, without the woman. Same design, colors and pixel density, facing right. One horizontal row of exactly 4 equal-width cells with wide empty margins, same size and height in every cell: 1 hovering; 2 hovering with the antenna and legs slightly moved; 3 eye charging, brighter; 4 firing pose with the eye wide open. Flat solid #FF00FF background, no magenta or pink in the drone, no beam, no text, no grid lines, no shadows." || echo "FAILED drone"
}

jobs=()
for sheet in walk run jump moves attack death; do jobs+=("sunrev $sheet" "magda $sheet" "sibila $sheet"); done
drone &
for job in "${jobs[@]}"; do
  while [ "$(jobs -rp | wc -l)" -ge 4 ]; do wait -n; done
  draw $job &
done
wait
# Six frames between those of the run. They need the finished run as reference.
between() {
  local hero=$1 output=$HEROES_OUT/$1/run-between.png
  [ -e "$output" ] && return
  assets-src/generate.sh "$HEROES_OUT/$hero/run.png" "$output" "It is a sprite sheet of ${LOOK[$hero]} Cell 1 is the standing idle pose, cells 2 to 7 are a looping 6-frame run. Create a new wide 3:1 sprite sheet with the six IN-BETWEEN frames that make this same run twice as smooth. Exactly 7 equal-width cells in one horizontal row, side view facing right. Cell 1: the same standing idle pose, unchanged, used to measure scale. Cell 2: the pose halfway between reference cells 2 and 3. Cell 3: halfway between 3 and 4. Cell 4: halfway between 4 and 5. Cell 5: halfway between 5 and 6. Cell 6: halfway between 6 and 7. Cell 7: halfway between 7 and 2, closing the loop. Each in-between has legs, arms, hair and cloth at the midpoint of its two neighbours, with the same leg in front as its neighbours. Keep the identical character, outfit, colors, proportions, forward lean, head size, scale and 16-bit pixel density of the reference; the weapon keeps the same size and grip. Every cell shows one single complete body, centered, with an empty margin so nothing touches a neighbour. Flat solid #FF00FF background, no magenta or pink in the character, no motion blur, no effects, no text, no grid lines, no shadows." || echo "FAILED $output"
}
for hero in sunrev magda sibila; do between $hero & done
wait
ls "$HEROES_OUT"/{sunrev,magda,sibila}
