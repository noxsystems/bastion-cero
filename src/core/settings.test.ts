import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, parseSettings, turnVolume, VOLUME_STEPS } from "./settings.ts";

describe("settings", () => {
  it("starts loud, shaking and in a window", () => {
    expect(DEFAULT_SETTINGS).toEqual({ music: VOLUME_STEPS, effects: VOLUME_STEPS, shake: true, fullscreen: false });
  });

  it("moves each volume by one step and stops at both ends", () => {
    const quieter = turnVolume(DEFAULT_SETTINGS, "music", -1);
    expect(quieter).toEqual({ ...DEFAULT_SETTINGS, music: VOLUME_STEPS - 1 });
    expect(turnVolume(DEFAULT_SETTINGS, "effects", 1)).toEqual(DEFAULT_SETTINGS);
    expect(turnVolume({ ...DEFAULT_SETTINGS, effects: 0 }, "effects", -1).effects).toBe(0);
  });

  it("reads back what it saved", () => {
    const saved = { music: 3, effects: 0, shake: false, fullscreen: true };
    expect(parseSettings(JSON.stringify(saved))).toEqual(saved);
  });

  it("starts as the device prefers until the player chooses", () => {
    const phone = { ...DEFAULT_SETTINGS, fullscreen: true };
    expect(parseSettings(null, phone)).toEqual(phone);
    expect(parseSettings('{"music":4}', phone)).toEqual({ ...phone, music: 4 });
    expect(parseSettings('{"fullscreen":false}', phone).fullscreen).toBe(false);
  });

  it("replaces only what is missing or broken", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("nonsense")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("null")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('{"music":99,"effects":4,"shake":"no","fullscreen":1}')).toEqual({ ...DEFAULT_SETTINGS, effects: 4 });
    expect(parseSettings('{"music":2.5,"effects":-1}')).toEqual(DEFAULT_SETTINGS);
  });
});
