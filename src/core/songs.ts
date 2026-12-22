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

const REST = Array(16).fill(".").join(" ");

/** Galloping bass: long, short, short. */
const gallop = ([root]: Chord) => Array(4).fill(`${root}2 . ${root}2 ${root}2`).join(" ");
const march = ([root, , fifth]: Chord) => `${root}2 - - . ${root}2 - . . ${fifth}2 - - . ${root}2 - . .`;
const broken = ([root, third, fifth]: Chord) => Array(4).fill(`${root}4 ${third}4 ${fifth}4 ${third}4`).join(" ");
const slow = ([root, third, fifth]: Chord) => `${root}4 . . . ${third}4 . . . ${fifth}4 . . . ${third}4 . . .`;
const all = (part: (chord: Chord) => string, chords: readonly Chord[]) => chords.map(part).join(" ");
const times = (bar: string, count: number) => Array(count).fill(bar).join(" ");

const TITLE = [Dm, Bb, Gm, A, Dm, Bb, C, A];
const CASTLE = [Dm, Dm, Bb, C, Dm, Gm, A, A, Bb, C, Dm, Dm, Gm, Bb, A, A];
const BOSS = [Dm, Eb, Dm, Eb, Dm, Bb, Gm, A];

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
} as const satisfies Record<string, Song>;

export type SongName = keyof typeof SONGS;
