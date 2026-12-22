/** One turn of the floor blades: hidden, announced and out. Every blade of a stage moves at once. */
export const BLADES = { restMs: 1400, warnMs: 600, outMs: 900 };

const RISE_MS = 60;
const FALL_MS = 120;
/** Part of the blade that peeks out as a warning. */
const TIPS = 0.25;

export interface BladeState {
  readonly mode: "rest" | "warn" | "out";
  /** Part of the blade above the floor, from 0 to 1. Only `out` hurts. */
  readonly height: number;
}

export function bladesAt(clockMs: number): BladeState {
  const { restMs, warnMs, outMs } = BLADES;
  const ms = clockMs % (restMs + warnMs + outMs);
  // They sink at the start of the rest, already harmless, but not the first time.
  if (ms < restMs) return { mode: "rest", height: clockMs < restMs ? 0 : Math.max(0, 1 - ms / FALL_MS) };
  const warned = ms - restMs;
  if (warned < warnMs) return { mode: "warn", height: TIPS };
  return { mode: "out", height: Math.min(1, TIPS + ((1 - TIPS) * (warned - warnMs)) / RISE_MS) };
}
