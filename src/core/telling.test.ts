import { describe, expect, it } from "vitest";
import { advance, LINE_MS, newTelling, press, shown } from "./telling.ts";

describe("telling", () => {
  it("shows the lines one at a time", () => {
    const start = newTelling(3);
    expect(shown(start)).toBe(1);
    expect(shown(advance(start, LINE_MS - 1))).toBe(1);
    expect(shown(advance(start, LINE_MS))).toBe(2);
    expect(shown(advance(advance(start, LINE_MS), LINE_MS))).toBe(3);
  });

  it("never shows more lines than there are", () => {
    expect(shown(advance(newTelling(2), LINE_MS * 50))).toBe(2);
    expect(shown(newTelling(0))).toBe(0);
  });

  it("shows every line with one press and goes on with the next", () => {
    const all = press(newTelling(3));
    expect(all && shown(all)).toBe(3);
    expect(all && press(all)).toBeUndefined();
  });

  it("goes on with the first press once every line came by itself", () => {
    expect(press(advance(newTelling(2), LINE_MS))).toBeUndefined();
  });

  it("goes on at once with nothing to tell", () => {
    expect(press(newTelling(0))).toBeUndefined();
  });
});
