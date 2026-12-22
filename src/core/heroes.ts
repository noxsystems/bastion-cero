import type { Hero } from "./weapons.ts";

export interface HeroInfo {
  readonly name: string;
  readonly fullName: string;
  readonly health: number;
  readonly speed: number;
  readonly weapon: string;
  readonly ability: string;
  readonly about: string;
  /** What the ability gains at the maximum growth. */
  readonly mastery: string;
}

export const HERO_STATS: Record<Hero, HeroInfo> = {
  sunrev: {
    name: "SUNREV", fullName: "SUNREV", health: 3, speed: 195, weapon: "ESPADA", ability: "SOMBRA",
    about: "Copia al último enemigo vencido. Mantén la tecla para invocar su sombra.",
    mastery: "Invoca al Guardián",
  },
  magda: {
    name: "MAGDA", fullName: "MAGDA TRUENO", health: 5, speed: 167, weapon: "AMETRALLADORA", ability: "GRANADA",
    about: "Quema a los enemigos cercanos, borra sus disparos y recupera salud.",
    mastery: "Absorbe vida al golpear",
  },
  sibila: {
    name: "SIBILA", fullName: "SIBILA", health: 2, speed: 225, weapon: "DRON", ability: "PRESAGIO",
    about: "Frena el tiempo, revela cada ataque y se teletransporta.",
    mastery: "Apunta a varios a la vez",
  },
};
