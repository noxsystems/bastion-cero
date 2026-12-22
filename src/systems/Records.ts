import { parseFacts, type Fact } from "../core/achievements.ts";
import { addCards, parseGrowth, type GrowthCards } from "../core/growth.ts";
import { addRecord, parseRanking, type RankingRecord } from "../core/ranking.ts";
import { DEFAULT_SETTINGS, parseSettings, type Settings } from "../core/settings.ts";
import type { Hero } from "../core/weapons.ts";
import { TOUCH } from "./device.ts";

const RANKING = "bastion-cero.ranking";
const GROWTH = "bastion-cero.growth";
const MUTED = "bastion-cero.muted";
const NAME = "bastion-cero.name";
const SETTINGS = "bastion-cero.settings";
const FACTS = "bastion-cero.facts";

/** What the browser refused to store. It lasts until the page closes. */
const unsaved = new Map<string, string>();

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

export function loadSettings(): Settings {
  // The bars of a phone browser take a good part of its small screen.
  return parseSettings(read(SETTINGS), { ...DEFAULT_SETTINGS, fullscreen: TOUCH });
}

export function saveSettings(settings: Settings): void {
  write(SETTINGS, JSON.stringify(settings));
}

export function loadFacts(): ReadonlySet<Fact> {
  return parseFacts(read(FACTS));
}

export function saveFacts(facts: ReadonlySet<Fact>): void {
  write(FACTS, JSON.stringify([...facts]));
}

function read(item: string): string | null {
  const kept = unsaved.get(item);
  if (kept !== undefined) return kept;
  try {
    return localStorage.getItem(item);
  } catch {
    return null;
  }
}

function write(item: string, value: string): void {
  try {
    localStorage.setItem(item, value);
    unsaved.delete(item);
  } catch (error) {
    // The browser may forbid or fill the storage; the game goes on without it.
    unsaved.set(item, value);
    console.warn("Could not save", item, error);
  }
}
