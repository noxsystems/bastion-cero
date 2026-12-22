import { describe, expect, it } from "vitest";
import { menuCode, padDirections, pressedButtons, type Pad } from "./gamepad.ts";

const pad = (axes: number[], ...pressed: number[]): Pad => ({
  axes, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })),
});

describe("gamepad", () => {
  it("points with the stick or the cross", () => {
    expect(padDirections(pad([1, 0]))).toEqual(["right"]);
    expect(padDirections(pad([-0.7, -0.7]))).toEqual(["left", "up"]);
    expect(padDirections(pad([0, 0], 13, 15))).toEqual(["down", "right"]);
  });

  it("ignores the drift of a worn stick", () => {
    expect(padDirections(pad([0.3, -0.1]))).toEqual([]);
  });

  it("starts from the menus and leaves the pause with the same button", () => {
    expect([menuCode(9, false), menuCode(9, true), menuCode(0, true), menuCode(1, false)]).toEqual(["Enter", "Escape", "Enter", "Escape"]);
    expect(menuCode(6, false)).toBeUndefined();
  });

  it("lists what is pressed", () => {
    expect(pressedButtons(pad([], 0, 7))).toEqual([0, 7]);
  });
});
