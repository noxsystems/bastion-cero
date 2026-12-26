import type { Point } from "./vitals.ts";

export const WEAPONS = ["normal", "spread", "laser", "flame", "rocket"] as const;
export type Weapon = (typeof WEAPONS)[number];

export const HEROES = ["sunrev", "magda", "sibila"] as const;
export type Hero = (typeof HEROES)[number];

export interface Shot {
  readonly velocity: Point;
  readonly damage: number;
  /** Distance in pixels before the shot fades. */
  readonly range: number;
  /** Goes through enemies, hitting each one once. */
  readonly pierces: boolean;
  readonly blastRadius: number;
  readonly homing: boolean;
}

interface WeaponSpec {
  readonly cooldownMs: number;
  readonly damage: number;
  readonly speed: number;
  readonly range: number;
  readonly angles: readonly number[];
  readonly pierces: boolean;
  readonly blastRadius: number;
}

interface HeroStyle {
  readonly cooldown: number;
  readonly damage: number;
  readonly homing: boolean;
}

const STRAIGHT = [0];
/** Farther than the screen is wide: these shots end on something or off screen. */
const FULL = 800;

const WEAPON_SPECS: Record<Weapon, WeaponSpec> = {
  normal: { cooldownMs: 220, damage: 2, speed: 460, range: FULL, angles: STRAIGHT, pierces: false, blastRadius: 0 },
  spread: { cooldownMs: 320, damage: 1.5, speed: 420, range: FULL, angles: [-24, -12, 0, 12, 24], pierces: false, blastRadius: 0 },
  laser: { cooldownMs: 420, damage: 4, speed: 900, range: FULL, angles: STRAIGHT, pierces: true, blastRadius: 0 },
  flame: { cooldownMs: 80, damage: 1, speed: 260, range: 110, angles: STRAIGHT, pierces: true, blastRadius: 0 },
  rocket: { cooldownMs: 800, damage: 8, speed: 340, range: FULL, angles: STRAIGHT, pierces: false, blastRadius: 60 },
};

const HERO_STYLES: Record<Hero, HeroStyle> = {
  sunrev: { cooldown: 1.2, damage: 2, homing: false },
  magda: { cooldown: 0.6, damage: 0.75, homing: false },
  sibila: { cooldown: 1, damage: 0.9, homing: true },
};

/** Without a power-up the sword does not throw anything: it cuts what is near. */
const SWORD_REACH = 104;
/** Hit radius of the slash, almost as big as its picture. */
export const SLASH_RADIUS = 20;

export function fire(hero: Hero, weapon: Weapon, aim: Point): { cooldownMs: number; shots: Shot[] } {
  const spec = WEAPON_SPECS[weapon];
  const style = HERO_STYLES[hero];
  const slash = hero === "sunrev" && weapon === "normal";
  return {
    cooldownMs: spec.cooldownMs * style.cooldown,
    shots: spec.angles.map((degrees) => ({
      velocity: rotate(aim, degrees, spec.speed),
      damage: spec.damage * style.damage,
      range: slash ? SWORD_REACH : spec.range,
      pierces: spec.pierces || slash,
      blastRadius: spec.blastRadius,
      homing: style.homing,
    })),
  };
}

function rotate(direction: Point, degrees: number, length: number): Point {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians) * length;
  const sin = Math.sin(radians) * length;
  return { x: direction.x * cos - direction.y * sin, y: direction.x * sin + direction.y * cos };
}
