import type { AttackName } from "./attacks.ts";

export type BossKind =
  | "bellringer" | "ossuary" | "armorer" | "jouster" | "frost" | "smith" | "chimera" | "astronomer" | "king";

export interface Phase {
  /** Begins under this share of the health. The first one is there from the start. */
  readonly below: number;
  readonly pace: number;
  /** Never the same attack twice in a row, and one that tires at least every four. */
  readonly pattern: readonly AttackName[];
  /** From here on there are two smaller bodies that take turns. */
  readonly split?: boolean;
  /** Takes half the damage unless its furnace is open. */
  readonly guarded?: boolean;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

interface BossSpec {
  readonly name: string;
  readonly health: number;
  readonly size: Size;
  /** The body during a lunge, low enough to jump over or run under. */
  readonly low?: Size;
  /** Scale of each body after the split. */
  readonly splitScale?: number;
  /** Pixels to move the drawing forward, when the weapon in front leaves the body behind its centre. */
  readonly artShift?: number;
  readonly speed: number;
  /** Distance to the player it looks for between attacks. */
  readonly distance: number;
  readonly phases: readonly [Phase, ...Phase[]];
}

/** The bosses after the Gatekeeper, in the order of the campaign. Boxes leave out weapons, capes and plumes. */
export const BOSSES: Record<BossKind, BossSpec> = {
  bellringer: {
    name: "LA CAMPANERA", health: 200, size: { width: 44, height: 104 }, speed: 80, distance: 200,
    phases: [
      { below: 1, pace: 1, pattern: ["clapper", "bellDrop", "toll", "clapper", "chimes", "toll"] },
      { below: 0.5, pace: 1.3, pattern: ["clapper", "bellDrop", "doubleToll", "chimes", "clapper", "doubleToll"] },
    ],
  },
  ossuary: {
    name: "EL OSARIO", health: 225, size: { width: 92, height: 126 }, artShift: 14, speed: 55, distance: 230,
    phases: [
      { below: 1, pace: 1, pattern: ["crush", "skulls", "clap", "crush", "spine", "clap"] },
      { below: 0.5, pace: 1.2, pattern: ["tripleCrush", "skulls", "clap", "spine", "clap"] },
    ],
  },
  armorer: {
    name: "EL MAESTRO ARMERO", health: 250, size: { width: 60, height: 112 }, artShift: 14, speed: 75, distance: 230,
    phases: [
      { below: 1, pace: 1, pattern: ["axe", "spears", "cannon", "volley", "boomerang", "cannon"] },
      { below: 0.5, pace: 1.25, pattern: ["spears", "axe", "longCannon", "boomerang", "volley", "longCannon"] },
    ],
  },
  jouster: {
    // Looks for the far wall, to charge from there.
    name: "EL JUSTADOR", health: 270, size: { width: 92, height: 108 }, low: { width: 100, height: 54 }, speed: 130, distance: 640,
    phases: [
      { below: 1, pace: 1, pattern: ["charge", "stomp", "doubleCharge", "joustLeap", "charge", "doubleCharge"] },
      { below: 0.5, pace: 1.2, pattern: ["charge", "doubleCharge", "joustLeap", "stomp", "doubleCharge"] },
    ],
  },
  frost: {
    name: "LA DAMA DE ESCARCHA", health: 295, size: { width: 42, height: 114 }, speed: 95, distance: 220,
    phases: [
      { below: 1, pace: 1, pattern: ["halberd", "snowball", "icicles", "halberd", "iceSpikes", "icicles"] },
      { below: 0.5, pace: 1.25, pattern: ["halberd", "doubleIcicles", "snowball", "iceSpikes", "doubleIcicles"] },
    ],
  },
  smith: {
    name: "EL HERRERO", health: 320, size: { width: 74, height: 126 }, artShift: 14, speed: 65, distance: 190,
    phases: [
      { below: 1, pace: 1, pattern: ["hammer", "anvilLeap", "pour", "hammer", "geysers", "pour"] },
      { below: 0.5, pace: 1.2, pattern: ["doubleHammer", "pour", "anvilLeap", "geysers", "pour"] },
    ],
  },
  chimera: {
    name: "LA QUIMERA", health: 345, size: { width: 88, height: 84 }, low: { width: 88, height: 54 }, splitScale: 0.72, speed: 105, distance: 210,
    phases: [
      { below: 1, pace: 1, pattern: ["pounce", "rush", "doublePounce", "venom", "rush", "doublePounce", "roar"] },
      { below: 0.5, pace: 1.1, pattern: ["venom", "pounce", "rush", "doublePounce", "roar", "rush", "doublePounce"], split: true },
    ],
  },
  astronomer: {
    name: "EL ASTRÓNOMO", health: 375, size: { width: 48, height: 116 }, speed: 70, distance: 240,
    phases: [
      { below: 1, pace: 1, pattern: ["orbit", "barrage", "comets", "counterOrbit", "barrage"] },
      { below: 0.5, pace: 1.25, pattern: ["orbit", "comets", "longBarrage", "counterOrbit", "longBarrage"] },
    ],
  },
  king: {
    name: "EL REY MÁQUINA", health: 420, size: { width: 112, height: 160 }, speed: 45, distance: 240,
    phases: [
      { below: 1, pace: 1, pattern: ["scepter", "bolts", "decree", "gears", "bolts", "decree"] },
      { below: 0.66, pace: 1.1, pattern: ["fireFan", "pillars", "rays", "pillars", "fireFan", "rays"] },
      { below: 0.33, pace: 1.3, pattern: ["scepter", "fireFan", "gears", "rays", "bolts", "pillars", "rays"], guarded: true },
    ],
  },
};
