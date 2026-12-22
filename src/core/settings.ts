/** Volumes go from 0 to this. */
export const VOLUME_STEPS = 10;

export interface Settings {
  readonly music: number;
  readonly effects: number;
  /** The view shakes with explosions. Some players get dizzy. */
  readonly shake: boolean;
  /** What the player chose. The browser leaves the full screen on its own when the page closes. */
  readonly fullscreen: boolean;
}

export type Volume = "music" | "effects";

export const DEFAULT_SETTINGS: Settings = { music: VOLUME_STEPS, effects: VOLUME_STEPS, shake: true, fullscreen: false };

export function turnVolume(settings: Settings, volume: Volume, step: 1 | -1): Settings {
  return { ...settings, [volume]: Math.max(0, Math.min(VOLUME_STEPS, settings[volume] + step)) };
}

/** Anyone can edit the browser storage: whatever is wrong goes back to its default. */
export function parseSettings(raw: string | null, defaults: Settings = DEFAULT_SETTINGS): Settings {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "");
  } catch {
    return defaults;
  }
  if (typeof data !== "object" || data === null) return defaults;
  const stored = data as Partial<Record<keyof Settings, unknown>>;
  const volume = (name: Volume) => {
    const value = stored[name];
    return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= VOLUME_STEPS ? value : defaults[name];
  };
  const choice = (name: "shake" | "fullscreen") => {
    const value = stored[name];
    return typeof value === "boolean" ? value : defaults[name];
  };
  return {
    music: volume("music"),
    effects: volume("effects"),
    shake: choice("shake"),
    fullscreen: choice("fullscreen"),
  };
}
