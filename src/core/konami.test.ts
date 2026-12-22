import { describe, expect, it } from "vitest";
import { CODE_LENGTH, followCode } from "./konami.ts";

const ARROWS = ["Up", "Up", "Down", "Down", "Left", "Right", "Left", "Right"].map((name) => `Arrow${name}`);
const steps = (...codes: string[]) => codes.reduce(followCode, 0);

describe("the secret code", () => {
  it("is completed with the keyboard or with a gamepad", () => {
    expect(steps(...ARROWS, "KeyB", "KeyA")).toBe(CODE_LENGTH);
    expect(steps(...ARROWS, "Escape", "Enter")).toBe(CODE_LENGTH);
  });

  it("starts over after a mistake, and forgives an extra up", () => {
    expect(steps(...ARROWS, "KeyA")).toBe(0);
    expect(steps("ArrowUp", ...ARROWS, "KeyB", "KeyA")).toBe(CODE_LENGTH);
  });
});
