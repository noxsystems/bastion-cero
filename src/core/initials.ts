/** Three-letter name entry, as in the arcades. */
export interface Initials {
  readonly letters: string;
  readonly cursor: number;
}

const LENGTH = 3;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function isInitials(name: string): boolean {
  return /^[A-Z]{3}$/.test(name);
}

export function newInitials(last: string | null): Initials {
  return { letters: last !== null && isInitials(last) ? last : "A".repeat(LENGTH), cursor: 0 };
}

/** `key` may be any keyboard key; only plain letters count. */
export function typeLetter(entry: Initials, key: string): Initials {
  return /^[a-z]$/i.test(key) ? moveCursor(put(entry, entry.cursor, key.toUpperCase()), 1) : entry;
}

export function turnLetter(entry: Initials, step: 1 | -1): Initials {
  const index = ALPHABET.indexOf(entry.letters.charAt(entry.cursor)) + step;
  return put(entry, entry.cursor, ALPHABET.charAt((index + ALPHABET.length) % ALPHABET.length));
}

export function moveCursor(entry: Initials, step: 1 | -1): Initials {
  return { ...entry, cursor: Math.min(LENGTH - 1, Math.max(0, entry.cursor + step)) };
}

export function erase(entry: Initials): Initials {
  const back = moveCursor(entry, -1);
  return put(back, back.cursor, "A");
}

function put(entry: Initials, at: number, letter: string): Initials {
  return { ...entry, letters: entry.letters.slice(0, at) + letter + entry.letters.slice(at + 1) };
}
