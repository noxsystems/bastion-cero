#!/usr/bin/env bash
# Generates the nemesis sheets from the approved lineup. Existing files are kept:
# delete one and run this again to redraw it.
cd "$(dirname "$0")/.."
rules="One single horizontal row of exactly 5 equal-width cells, side view facing LEFT, the figure centered in its cell with an empty margin on both sides so nothing touches or crosses into a neighbour cell; keep weapons close to the body when needed to fit. Same scale in every cell, feet on the same ground line. Cell 1 is the standing pose of the reference, used to measure scale. Each cell shows one single complete body with exactly two arms and two legs. Flat solid #FF00FF background, no magenta or pink in the figure, no motion blur, no effects, no blood, no text, no grid lines, no shadows."
same="Create a wide 3:1 sprite sheet of exactly the same character as the reference: identical design, colors, proportions and 16-bit pixel density."
move="Exactly 5 cells: 1 standing; 2 to 4 a looping determined walk cycle, alternating the front leg clearly; 5 defeated: collapsed on the ground, face down, weapon fallen beside, all lights off."

draw() { # output, reference, prompt
  [ -e "$1" ] && return
  assets-src/generate.sh "$2" "$1" "$3" || { echo "FAILED $1"; return 1; }
}
sheet() { draw "assets-src/nemesis/$1-$2.png" "assets-src/nemesis/$1-ref.png" "$same $3 $rules"; }

(
  failed=0
  sheet cenit fight "Exactly 5 cells: 1 standing; 2 wind-up: crouched low, lance pulled back horizontally at the hip, sun face glowing brighter; 3 lunge: body stretched forward low, lance thrust horizontally ahead; 4 calling light: lance raised straight up with one hand, head up; 5 exhausted: down on one knee leaning on the lance, sun face dim grey." || failed=1
  sheet cenit move "$move" || failed=1
  exit $failed
) &
(
  failed=0
  sheet ferula fight "Exactly 5 cells: 1 standing; 2 wind-up: saw arm raised high behind the head, body leaning back; 3 saw strike: saw arm swung down in front, body bent forward; 4 throwing: the free human hand raised back holding one small glowing red glass flask; 5 exhausted: down on one knee, head low, glass tubes empty and dark." || failed=1
  sheet ferula move "$move" || failed=1
  exit $failed
) &
(
  failed=0
  sheet argos fight "Exactly 5 cells: 1 standing with the bow lowered; 2 wind-up: bow fully drawn aiming ahead, six eyes glowing brighter; 3 release: arrow just gone, string hand open behind; 4 vanishing: crouched low wrapped in the cloak, only the six eyes visible; 5 exhausted: down on one knee, bow lowered, eyes dim." || failed=1
  sheet argos move "$move" || failed=1
  exit $failed
) &
draw assets-src/effects/nemesis.png assets-src/concepts/scene-v2.png "Use the attached scene only as the style reference. Draw exactly 3 objects in one horizontal row of three equal-width cells with wide empty margins, each centered in its cell: 1 a slender white-hot spear of light with a golden edge, horizontal, pointing RIGHT; 2 a small round glass flask full of glowing red fluid with a brass cap; 3 a long bone-colored arrow with a dark barbed metal head and a faint amber glow, horizontal, pointing RIGHT. Crisp 16-bit pixel art with dark outline. Flat solid #FF00FF background, no magenta or pink in the objects, no text, no grid lines, no shadows." &
status=0
for job in $(jobs -p); do wait "$job" || status=1; done
ls -la assets-src/nemesis
exit $status
