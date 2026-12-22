import { describe, expect, it } from "vitest";
import { directions } from "./stick.ts";

const REACH = 50;
/** Pushes the stick `share` of its reach towards an angle: 0 is right and 90 is down. */
const push = (degrees: number, share = 1) => {
  const angle = (degrees * Math.PI) / 180;
  return directions(Math.cos(angle) * REACH * share, Math.sin(angle) * REACH * share, REACH).join(" ");
};

describe("touch stick", () => {
  it("rests in the middle, so a thumb that only lies there does not move the hero", () => {
    expect(push(0, 0)).toBe("");
    expect(push(0, 0.24)).toBe("");
    expect(push(0, 0.26)).toBe("right");
  });

  it("points in eight directions", () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315].map((angle) => push(angle))).toEqual([
      "right", "right down", "down", "left down", "left", "left up", "up", "right up",
    ]);
  });

  it("forgives a crooked thumb while running", () => {
    expect([-28, 28, 152, 208].map((angle) => push(angle))).toEqual(["right", "right", "left", "left"]);
  });

  it("keeps pointing when the thumb goes past the edge", () => {
    expect(push(180, 4)).toBe("left");
  });
});
