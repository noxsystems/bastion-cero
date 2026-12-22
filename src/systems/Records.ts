import { addCards, parseGrowth, type GrowthCards } from "../core/growth.ts";
import { addRecord, parseRanking, type RankingRecord } from "../core/ranking.ts";
import type { Hero } from "../core/weapons.ts";

const RANKING = "bastion-cero.ranking";
const GROWTH = "bastion-cero.growth";
const MUTED = "bastion-cero.muted";
const NAME = "bastion-cero.name";

export function loadRanking(): readonly RankingRecord[] {
  return parseRanking(read(RANKING));
}

export function lastName(): string | null {
  return read(NAME);
}

export function saveRecord(record: RankingRecord): void {
  write(RANKING, JSON.stringify(addRecord(loadRanking(), record)));
  write(NAME, record.name);
}

export function loadGrowth(): GrowthCards {
  return parseGrowth(read(GROWTH));
}

export function saveCards(hero: Hero, cards: number): void {
  write(GROWTH, JSON.stringify(addCards(loadGrowth(), hero, cards)));
}

export function loadMuted(): boolean {
  return read(MUTED) === "yes";
}

export function saveMuted(muted: boolean): void {
  write(MUTED, muted ? "yes" : "no");
}

function read(item: string): string | null {
  try {
    return localStorage.getItem(item);
  } catch {
    return null;
  }
}

function write(item: string, value: string): void {
  try {
    localStorage.setItem(item, value);
  } catch (error) {
    // The browser may forbid or fill the storage; the game goes on without it.
    console.warn("Could not save", item, error);
  }
}
