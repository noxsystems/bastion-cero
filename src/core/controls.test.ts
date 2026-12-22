import { describe, expect, it } from "vitest";
import { BINDINGS } from "./controls.ts";

const codes = (seat: keyof typeof BINDINGS) => Object.values(BINDINGS[seat]).flat();

describe("bindings", () => {
  it.each(["solo", "first", "second"] as const)("no key does two things for %s", (seat) => {
    expect(new Set(codes(seat)).size).toBe(codes(seat).length);
  });

  it("two players never share a key", () => {
    expect(codes("first").filter((code) => codes("second").includes(code))).toEqual([]);
  });
});
