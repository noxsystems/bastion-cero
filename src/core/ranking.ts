import { isInitials } from "./initials.ts";
import { HEROES, type Hero } from "./weapons.ts";

export interface RankingRecord {
  readonly name: string;
  readonly score: number;
  readonly hero: Hero;
  readonly won: boolean;
}

export const RANKING_SIZE = 8;

/** Place from 1, or undefined when the score does not enter the table. */
export function rankFor(ranking: readonly RankingRecord[], score: number): number | undefined {
  if (score <= 0) return undefined;
  const above = ranking.filter((record) => record.score >= score).length;
  return above < RANKING_SIZE ? above + 1 : undefined;
}

export function addRecord(ranking: readonly RankingRecord[], record: RankingRecord): readonly RankingRecord[] {
  const rank = rankFor(ranking, record.score);
  return rank === undefined ? ranking : ranking.toSpliced(rank - 1, 0, record).slice(0, RANKING_SIZE);
}

/** Anyone can edit the browser storage, so only well-formed records are kept. */
export function parseRanking(raw: string | null): readonly RankingRecord[] {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "");
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.filter(isRecord).reduce<readonly RankingRecord[]>(addRecord, []);
}

function isRecord(value: unknown): value is RankingRecord {
  if (typeof value !== "object" || value === null) return false;
  const { name, score, hero, won } = value as Partial<Record<keyof RankingRecord, unknown>>;
  return (
    typeof name === "string" && isInitials(name) && Number.isSafeInteger(score) &&
    HEROES.some((known) => known === hero) && typeof won === "boolean"
  );
}
