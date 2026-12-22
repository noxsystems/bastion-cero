import { addRecord, parseRanking, type RankingRecord } from "../core/ranking.ts";

const RANKING = "bastion-cero.ranking";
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
    console.warn(`Could not save ${item}`, error);
  }
}
