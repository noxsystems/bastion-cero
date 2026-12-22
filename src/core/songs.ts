/** Original music, written as sixteenth notes: `A4` plays, `-` holds, `.` rests. */
export interface Song {
  readonly bpm: number;
  readonly lead: string;
  readonly arpeggio: string;
  readonly bass: string;
  /** `K` kick, `S` snare, `H` hi-hat. */
  readonly drums: string;
}

export interface Note {
  readonly step: number;
  readonly steps: number;
  readonly name: string;
}

const SEMITONES: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };

export function frequency(name: string): number {
  const [, letter = "", accidental, octave] = /^([A-G])(#|b)?(\d)$/.exec(name) ?? [];
  const semitone = SEMITONES[letter];
  if (semitone === undefined) throw new Error(`Not a note: ${name}`);
  const shift = accidental === "#" ? 1 : accidental === "b" ? -1 : 0;
  return 440 * 2 ** ((semitone + shift) / 12 + Number(octave) - 4);
}

export function notesOf(track: string): Note[] {
  const notes: Note[] = [];
  track.trim().split(/\s+/).forEach((token, step) => {
    const last = notes.at(-1);
    if (token === "-" && last) notes[notes.length - 1] = { ...last, steps: step - last.step + 1 };
    else if (token !== "." && token !== "-") notes.push({ step, steps: 1, name: token });
  });
  return notes;
}

type Chord = readonly [root: string, third: string, fifth: string];
const Dm: Chord = ["D", "F", "A"];
const Bb: Chord = ["Bb", "D", "F"];
const Gm: Chord = ["G", "Bb", "D"];
const C: Chord = ["C", "E", "G"];
const A: Chord = ["A", "C#", "E"];
const Eb: Chord = ["Eb", "G", "Bb"];
const Em: Chord = ["E", "G", "B"];
const F: Chord = ["F", "A", "C"];
const Am: Chord = ["A", "C", "E"];
const B: Chord = ["B", "D#", "F#"];
const Cm: Chord = ["C", "Eb", "G"];
const Ab: Chord = ["Ab", "C", "Eb"];
const Fm: Chord = ["F", "Ab", "C"];
const G: Chord = ["G", "B", "D"];

const REST = Array(16).fill(".").join(" ");

/** Galloping bass: long, short, short. */
const gallop = ([root]: Chord) => Array(4).fill(`${root}2 . ${root}2 ${root}2`).join(" ");
const march = ([root, , fifth]: Chord) => `${root}2 - - . ${root}2 - . . ${fifth}2 - - . ${root}2 - . .`;
const broken = ([root, third, fifth]: Chord) => Array(4).fill(`${root}4 ${third}4 ${fifth}4 ${third}4`).join(" ");
const slow = ([root, third, fifth]: Chord) => `${root}4 . . . ${third}4 . . . ${fifth}4 . . . ${third}4 . . .`;
/** A bell far below, and its echo. */
const toll = ([root, , fifth]: Chord) => `${root}2 - - - - - - - - - . . ${fifth}2 - . .`;
const drip = ([root, third, fifth]: Chord) => `${root}4 . . ${fifth}4 . . ${third}5 . . . ${fifth}4 . . . ${third}4 .`;
const hammer = ([root]: Chord) => `${root}2 ${root}2 . ${root}2 . ${root}2 ${root}2 . ${root}2 . ${root}2 ${root}2 . ${root}3 . ${root}2`;
const anvil = ([root, third, fifth]: Chord) => Array(2).fill(`${root}4 . ${fifth}4 ${root}5 . ${fifth}4 ${third}4 .`).join(" ");
const pound = ([root]: Chord) => Array(4).fill(`${root}2 ${root}2 ${root}3 ${root}2`).join(" ");
const blaze = ([root, third, fifth]: Chord) => Array(4).fill(`${fifth}5 ${third}5 ${root}5 ${third}5`).join(" ");
const all = (part: (chord: Chord) => string, chords: readonly Chord[]) => chords.map(part).join(" ");
const times = (bar: string, count: number) => Array(count).fill(bar).join(" ");

const TITLE = [Dm, Bb, Gm, A, Dm, Bb, C, A];
const CASTLE = [Dm, Dm, Bb, C, Dm, Gm, A, A, Bb, C, Dm, Dm, Gm, Bb, A, A];
const BOSS = [Dm, Eb, Dm, Eb, Dm, Bb, Gm, A];
const DEPTHS = [Em, Em, F, Em, Am, Em, C, B, Em, F, Am, C, Em, Am, F, B];
const IRON = [Cm, Cm, Ab, Bb, Cm, Fm, G, G, Ab, Bb, Cm, Cm, Fm, Ab, G, G];
const KING = [Dm, Dm, Eb, Dm, Bb, Gm, Eb, A, Dm, Eb, Gm, Bb, Dm, Eb, A, A];

export const SONGS = {
  title: {
    bpm: 76,
    lead: [
      "D5 - - - - - . . A4 - - - F4 - - -", "D5 - - - C5 - - - Bb4 - - - - - . .",
      "G4 - - - A4 - Bb4 - D5 - - - - - . .", "C#5 - - - - - . . A4 - - - - - . .",
      "D5 - - - E5 - F5 - A5 - - - - - . .", "G5 - F5 - D5 - - - Bb4 - - - - - . .",
      "C5 - - - E5 - - - G5 - - - E5 - - -", "A4 - - - - - - - - - - - . . . .",
    ].join(" "),
    arpeggio: all(slow, TITLE),
    bass: all(march, TITLE),
    drums: times(REST, TITLE.length),
  },
  castle: {
    bpm: 126,
    lead: [
      "D4 - . D4 F4 - A4 - G4 - F4 - E4 - F4 -", "D4 - - - . . A3 - D4 - E4 - F4 - G4 -",
      "F4 - . F4 D4 - F4 - Bb4 - A4 - G4 - F4 -", "E4 - - - G4 - - - C5 - - - Bb4 - A4 -",
      "A4 - . A4 D5 - A4 - F4 - G4 - A4 - . .", "Bb4 - A4 - G4 - F4 - G4 - - - D4 - - -",
      "E4 - . E4 A4 - G4 - E4 - C#4 - E4 - G4 -", "A4 - - - - - - - . . . . . . . .",
      "D5 - - - C5 - Bb4 - F4 - - - Bb4 - - -", "C5 - - - Bb4 - A4 - G4 - - - E4 - - -",
      "F4 - A4 - D5 - - - C5 - A4 - F4 - A4 -", "D5 - - - - - . . A4 - C5 - D5 - E5 -",
      "D5 - . D5 Bb4 - G4 - Bb4 - D5 - G5 - - -", "F5 - . F5 D5 - Bb4 - D5 - F5 - Bb5 - - -",
      "A5 - - - G5 - E5 - C#5 - - - E5 - - -", "A4 - - - - - - - . . . . A3 - C#4 -",
    ].join(" "),
    arpeggio: all(broken, CASTLE),
    bass: all(gallop, CASTLE),
    drums: times("K . H . S . H . K K H . S . H H", CASTLE.length),
  },
  boss: {
    bpm: 158,
    lead: [
      "D5 . D5 . Eb5 - D5 - A4 . A4 . D5 - . .", "G5 - F5 - Eb5 - D5 - Eb5 - - - Bb4 - - -",
      "D5 . D5 . F5 - Eb5 - D5 . C5 . A4 - . .", "Bb4 - Eb5 - G5 - Bb5 - A5 - G5 - Eb5 - G5 -",
      "A5 - - - F5 - D5 - A5 - - - F5 - D5 -", "Bb5 - A5 - F5 - D5 - Bb4 - D5 - F5 - - -",
      "G5 . G5 . Bb5 - G5 - D5 . D5 . G5 - F5 -", "E5 - C#5 - A4 - C#5 - E5 - G5 - A5 - - -",
    ].join(" "),
    arpeggio: all(broken, BOSS),
    bass: all(gallop, BOSS),
    drums: times("K H K H S H K H K H K K S H S S", BOSS.length),
  },
  /** Dark and slow-burning, for the underground and the ruins. */
  depths: {
    bpm: 84,
    lead: [
      "E4 - - - - - - - G4 - - - F#4 - - -", "E4 - - - - - . . B3 - - - - - . .",
      "F4 - - - - - A4 - - - C5 - - - . .", "B4 - - - - - - - G4 - - - . . . .",
      "A4 - - - C5 - - - E5 - - - D5 - C5 -", "B4 - - - - - G4 - E4 - - - - - . .",
      "G4 - - - E4 - - - C4 - - - E4 - G4 -", "F#4 - - - - - - - D#4 - - - - - . .",
      "E5 - - - - - D5 - B4 - - - G4 - - -", "A4 - - - C5 - - - F5 - - - E5 - C5 -",
      "E5 - - - - - C5 - A4 - - - - - . .", "G4 - C5 - E5 - - - D5 - C5 - G4 - - -",
      "B4 - - - - - - - E4 - G4 - B4 - - -", "C5 - - - B4 - A4 - E4 - - - - - . .",
      "F4 - - - A4 - - - C5 - - - A4 - F4 -", "D#4 - - - F#4 - - - B4 - - - - - . .",
    ].join(" "),
    arpeggio: all(drip, DEPTHS),
    bass: all(toll, DEPTHS),
    drums: `${times("K . . . . . . . . . . . H . . .", 8)} ${times("K . . . H . . . S . . . H . . K", 8)}`,
  },
  /** Driving, for the forge, the armory and the ice. */
  iron: {
    bpm: 140,
    lead: [
      "C4 . C4 Eb4 . C4 G4 - - . F4 . Eb4 - C4 .", "C4 . C4 Eb4 . F4 G4 - - - . . Bb4 - G4 -",
      "Ab4 . Ab4 C5 . Ab4 Eb4 - - . F4 . G4 - Ab4 .", "Bb4 . Bb4 D5 . Bb4 F4 - - - D4 - F4 - Bb4 -",
      "C5 . C5 Eb5 . C5 G4 - - . Bb4 . C5 - G4 .", "Ab4 . Ab4 C5 . F5 - - Eb5 - C5 - Ab4 - F4 -",
      "G4 . G4 B4 . D5 - - B4 - G4 - D4 - F4 -", "G4 - - - - - - - . . . . G4 . B4 .",
      "C5 - - - Eb5 - - - Ab5 - - - G5 - Eb5 -", "D5 - - - F5 - - - Bb5 - - - Ab5 - F5 -",
      "G5 - . G5 Eb5 - C5 - G4 - C5 - Eb5 - G5 -", "C5 - - - - - . . G4 . C5 . D5 . Eb5 .",
      "F5 . F5 C5 . Ab4 C5 - F5 - Eb5 - C5 - Ab4 -", "Ab4 . C5 Eb5 . Ab5 G5 - Eb5 - C5 - D5 - Eb5 -",
      "D5 . D5 B4 . G4 B4 - D5 - F5 - G5 - - -", "G4 . G4 . G4 . G4 G4 B4 . B4 . D5 . F5 .",
    ].join(" "),
    arpeggio: all(anvil, IRON),
    bass: all(hammer, IRON),
    drums: times("K . S K . K S . K . S K H K S H", IRON.length),
  },
  /** The last fight, more furious than any other. */
  king: {
    bpm: 176,
    lead: [
      "D5 . D5 D5 F5 . D5 . A5 - G5 - F5 - E5 -", "D5 . D5 D5 A4 . D5 . F5 - - - E5 - D5 -",
      "Eb5 . Eb5 Eb5 G5 . Eb5 . Bb5 - A5 - G5 - Eb5 -", "D5 - - - A5 - - - D6 - - - A5 - F5 -",
      "Bb5 . Bb5 F5 . D5 F5 - Bb5 - A5 - F5 - D5 -", "G5 . G5 D5 . Bb4 D5 - G5 - F5 - D5 - Bb4 -",
      "Eb5 - G5 - Bb5 - - - A5 - G5 - Eb5 - G5 -", "A5 - - - G5 - E5 - C#5 - E5 - A4 - C#5 -",
      "D6 - - - C6 - A5 - F5 - A5 - D6 - - -", "Eb6 - - - D6 - Bb5 - G5 - Bb5 - Eb6 - - -",
      "D6 . D6 Bb5 . G5 Bb5 - D6 - Bb5 - G5 - D5 -", "F5 - Bb5 - D6 - F5 - Bb5 - D6 - C6 - Bb5 -",
      "A5 . A5 A5 F5 . D5 . A5 . A5 A5 F5 . D5 .", "Bb5 . Bb5 Bb5 G5 . Eb5 . Bb5 . Bb5 Bb5 G5 . Eb5 .",
      "C#5 - E5 - G5 - A5 - C#6 - A5 - G5 - E5 -", "A5 A5 . A5 . A5 A5 . A4 - C#5 - E5 - G5 -",
    ].join(" "),
    arpeggio: all(blaze, KING),
    bass: all(pound, KING),
    drums: times("K H K K S H K K K K S H K S S S", KING.length),
  },
} as const satisfies Record<string, Song>;

export type SongName = keyof typeof SONGS;
