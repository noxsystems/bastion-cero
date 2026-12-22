import type { Hero } from "./weapons.ts";

export interface HeroInfo {
  readonly name: string;
  readonly fullName: string;
  readonly health: number;
  readonly speed: number;
  readonly weapon: string;
  readonly ability: string;
  readonly about: string;
}

export const HERO_STATS: Record<Hero, HeroInfo> = {
  sunrev: {
    name: "SUNREV", fullName: "SUNREV", health: 3, speed: 195, weapon: "ESPADA", ability: "SOMBRA",
    about: "Copia la técnica del último enemigo que venció. Mantén la tecla para invocar su sombra.",
  },
  magda: {
    name: "MAGDA", fullName: "MAGDA TRUENO", health: 5, speed: 167, weapon: "AMETRALLADORA", ability: "GRANADA",
    about: "Golpea a todos los enemigos en pantalla, borra sus disparos y recupera 1 de salud.",
  },
  sibila: {
    name: "SIBILA", fullName: "SIBILA", health: 2, speed: 225, weapon: "DRON", ability: "PRESAGIO",
    about: "Frena el tiempo, revela cada ataque y se teletransporta hacia donde apunta.",
  },
};
