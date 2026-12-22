export type Wave = "square" | "triangle" | "sawtooth" | "noise";

/** One tone that slides from a pitch to another. For noise, the pitch is the filter. */
export interface Voice {
  readonly wave: Wave;
  readonly from: number;
  readonly to: number;
  readonly ms: number;
  readonly gain: number;
  readonly delay?: number;
}

const tune = (pitches: readonly number[], every: number, ms: number, gain = 0.14): Voice[] =>
  pitches.map((pitch, i) => ({ wave: "square", from: pitch, to: pitch, ms, gain, delay: i * every }));

export const SOUNDS = {
  move: [{ wave: "square", from: 330, to: 330, ms: 40, gain: 0.08 }],
  confirm: tune([440, 660], 60, 90, 0.1),
  jump: [{ wave: "square", from: 190, to: 460, ms: 130, gain: 0.1 }],
  land: [{ wave: "noise", from: 500, to: 200, ms: 50, gain: 0.08 }],
  slash: [{ wave: "noise", from: 3800, to: 900, ms: 110, gain: 0.16 }, { wave: "sawtooth", from: 700, to: 260, ms: 80, gain: 0.05 }],
  shot: [{ wave: "square", from: 720, to: 180, ms: 70, gain: 0.07 }, { wave: "noise", from: 2600, to: 800, ms: 45, gain: 0.08 }],
  spread: [{ wave: "square", from: 540, to: 140, ms: 120, gain: 0.09 }, { wave: "noise", from: 3000, to: 600, ms: 90, gain: 0.1 }],
  laser: [{ wave: "sawtooth", from: 1500, to: 320, ms: 190, gain: 0.09 }],
  flame: [{ wave: "noise", from: 900, to: 400, ms: 110, gain: 0.09 }],
  rocket: [{ wave: "noise", from: 400, to: 1800, ms: 280, gain: 0.12 }, { wave: "triangle", from: 140, to: 70, ms: 200, gain: 0.16 }],
  hit: [{ wave: "square", from: 260, to: 160, ms: 40, gain: 0.05 }],
  explosion: [{ wave: "noise", from: 1400, to: 80, ms: 480, gain: 0.3 }, { wave: "triangle", from: 120, to: 35, ms: 380, gain: 0.3 }],
  hurt: [{ wave: "sawtooth", from: 420, to: 110, ms: 220, gain: 0.14 }, { wave: "noise", from: 1200, to: 300, ms: 120, gain: 0.12 }],
  death: [{ wave: "square", from: 440, to: 55, ms: 750, gain: 0.14 }, { wave: "noise", from: 900, to: 90, ms: 600, gain: 0.12 }],
  defeat: [{ wave: "square", from: 340, to: 70, ms: 180, gain: 0.09 }, { wave: "noise", from: 1800, to: 200, ms: 200, gain: 0.12 }],
  relic: tune([523, 659, 784], 65, 110),
  card: tune([880, 1175], 70, 130, 0.09),
  level: tune([523, 659, 784, 1047, 1319], 85, 170),
  ability: [{ wave: "sawtooth", from: 110, to: 660, ms: 320, gain: 0.1 }, { wave: "noise", from: 400, to: 3000, ms: 320, gain: 0.07 }],
  crumble: [{ wave: "noise", from: 700, to: 90, ms: 340, gain: 0.2 }],
  achievement: tune([659, 784, 988, 1319], 90, 160, 0.1),
  secret: tune([784, 740, 622, 440, 415, 659, 831, 1047], 75, 110, 0.09),
  warning: tune([196, 196], 150, 110, 0.13),
  victory: tune([294, 370, 440, 587, 440, 587, 740], 130, 220, 0.15),
  gameOver: tune([294, 277, 262, 220, 147], 210, 330, 0.14),
} as const satisfies Record<string, readonly Voice[]>;

export type SoundName = keyof typeof SOUNDS;
