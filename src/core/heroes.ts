import type { Hero } from "./weapons.ts";

export const HERO_STATS: Record<Hero, { readonly name: string; readonly health: number; readonly speed: number }> = {
  sunrev: { name: "SUNREV", health: 3, speed: 170 },
  magda: { name: "MAGDA", health: 5, speed: 145 },
  sibila: { name: "SIBILA", health: 2, speed: 195 },
};
