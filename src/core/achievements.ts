import { STAGES } from "./stages.ts";
import { HEROES, WEAPONS } from "./weapons.ts";

/**
 * What a player has done, one word each: `boss:3` beat the boss of stage 3, `ending:magda` won with her.
 * An achievement is a list of them.
 */
export type Fact = string;

export interface Achievement {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly needs: readonly Fact[];
  /** Hidden until it is won. */
  readonly secret?: boolean;
}

export const CROWD = 100;

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "gate", name: "Se abre el portón", about: "Vence al Guardián", needs: ["boss:1"] },
  { id: "half", name: "Media campaña", about: "Vence al jefe del nivel 5", needs: ["boss:5"] },
  { id: "end", name: "Que nadie muera", about: "Termina la campaña", needs: [`boss:${STAGES.length}`] },
  { id: "endings", name: "Tres finales", about: "Termínala con los tres personajes", needs: HEROES.map((hero) => `ending:${hero}`) },
  { id: "mirrors", name: "Frente al espejo", about: "Vence a las tres némesis", needs: HEROES.map((hero) => `nemesis:${hero}`) },
  { id: "clean", name: "Intocable", about: "Vence a un jefe sin que te hieran", needs: ["clean"] },
  { id: "edge", name: "Última vida", about: "Vence a un jefe con una sola vida", needs: ["edge"] },
  { id: "arsenal", name: "Arsenal completo", about: "Toma las cuatro armas especiales", needs: WEAPONS.filter((weapon) => weapon !== "normal").map((weapon) => `weapon:${weapon}`) },
  { id: "crowd", name: "Chatarrero", about: `Derrota a ${CROWD} enemigos en una partida`, needs: ["crowd"] },
  { id: "mastery", name: "Maestría", about: "Lleva a un personaje al nivel 5", needs: ["mastery"] },
  { id: "secret", name: "Pared hueca", about: "Encuentra un secreto", needs: ["secret"] },
  { id: "secrets", name: "Sin paredes", about: "Encuentra el secreto de cada nivel", needs: STAGES.map((_, i) => `secret:${i + 1}`) },
  { id: "together", name: "De a dos", about: "Vence a un jefe con dos jugadores", needs: ["together"] },
  { id: "gentleman", name: "Todo un caballero", about: "Usa el código secreto", needs: ["gentleman"], secret: true },
];

export function isWon({ needs }: Achievement, facts: ReadonlySet<Fact>): boolean {
  return needs.every((fact) => facts.has(fact));
}

/** The facts with the new ones, and the achievements those complete. */
export function learn(facts: ReadonlySet<Fact>, news: readonly Fact[]): { facts: ReadonlySet<Fact>; won: readonly Achievement[] } {
  const known = new Set([...facts, ...news]);
  return { facts: known, won: ACHIEVEMENTS.filter((achievement) => isWon(achievement, known) && !isWon(achievement, facts)) };
}

const KNOWN = new Set(ACHIEVEMENTS.flatMap(({ needs }) => needs));

/** Anyone can edit the browser storage: only facts that mean something are kept. */
export function parseFacts(raw: string | null): ReadonlySet<Fact> {
  try {
    const data: unknown = JSON.parse(raw ?? "");
    return new Set(Array.isArray(data) ? data.filter((fact): fact is Fact => KNOWN.has(fact)) : []);
  } catch {
    return new Set();
  }
}
