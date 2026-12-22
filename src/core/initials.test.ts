import { describe, expect, it } from "vitest";
import { erase, isInitials, moveCursor, newInitials, turnLetter, typeLetter } from "./initials.ts";

describe("initials", () => {
  it("starts from the last name used", () => {
    expect(newInitials("JVH")).toEqual({ letters: "JVH", cursor: 0 });
    expect(newInitials("nope")).toEqual({ letters: "AAA", cursor: 0 });
    expect(newInitials(null)).toEqual({ letters: "AAA", cursor: 0 });
  });

  it("types over the letters and stays on the last one", () => {
    let entry = newInitials(null);
    for (const letter of ["s", "O", "l", "x"]) entry = typeLetter(entry, letter);
    expect(entry).toEqual({ letters: "SOX", cursor: 2 });
  });

  it("ignores what is not a letter", () => {
    const entry = newInitials(null);
    for (const key of ["1", " ", "Enter", "ñ"]) expect(typeLetter(entry, key)).toBe(entry);
  });

  it("turns the letter both ways and wraps around", () => {
    expect(turnLetter(newInitials(null), 1).letters).toBe("BAA");
    expect(turnLetter(newInitials(null), -1).letters).toBe("ZAA");
  });

  it("keeps the cursor inside", () => {
    expect(moveCursor(newInitials(null), -1).cursor).toBe(0);
    expect(moveCursor(moveCursor(moveCursor(newInitials(null), 1), 1), 1).cursor).toBe(2);
  });

  it("erases the letter before the cursor", () => {
    expect(erase({ letters: "XYZ", cursor: 2 })).toEqual({ letters: "XAZ", cursor: 1 });
    expect(erase({ letters: "XYZ", cursor: 0 })).toEqual({ letters: "AYZ", cursor: 0 });
  });

  it("accepts exactly three capital letters", () => {
    expect(isInitials("ABC")).toBe(true);
    for (const name of ["AB", "ABCD", "abc", "A1C"]) expect(isInitials(name)).toBe(false);
  });
});
