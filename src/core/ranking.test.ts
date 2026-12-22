import { describe, expect, it } from "vitest";
import { addRecord, parseRanking, RANKING_SIZE, rankFor, type RankingRecord } from "./ranking.ts";

const record = (score: number, name = "AAA"): RankingRecord => ({ name, score, hero: "magda", won: false });
const full = Array.from({ length: RANKING_SIZE }, (_, i) => record(1000 - i * 100));

describe("rankFor", () => {
  it("gives the place a score would take", () => {
    expect(rankFor([], 100)).toBe(1);
    expect(rankFor([record(500), record(300)], 400)).toBe(2);
  });

  it("puts a tie below the older record", () => {
    expect(rankFor([record(500)], 500)).toBe(2);
  });

  it("leaves out zero and what does not fit in a full table", () => {
    expect(rankFor([], 0)).toBeUndefined();
    expect(rankFor(full, full.at(-1)!.score)).toBeUndefined();
    expect(rankFor(full, full.at(-1)!.score + 1)).toBe(RANKING_SIZE);
  });
});

describe("addRecord", () => {
  it("keeps the table sorted and at its size", () => {
    const next = addRecord(full, record(950, "NEW"));
    expect(next).toHaveLength(RANKING_SIZE);
    expect(next[1]?.name).toBe("NEW");
    expect(next.map((r) => r.score)).toEqual(next.map((r) => r.score).toSorted((a, b) => b - a));
  });

  it("does not change the table when the score does not enter", () => {
    expect(addRecord(full, record(1))).toEqual(full);
  });
});

describe("parseRanking", () => {
  it("reads back what was stored", () => {
    expect(parseRanking(JSON.stringify(full))).toEqual(full);
  });

  it("starts empty with missing or broken data", () => {
    for (const raw of [null, "", "{", "null", "3", '{"a":1}']) expect(parseRanking(raw)).toEqual([]);
  });

  it("drops the broken records and sorts the rest", () => {
    const raw = JSON.stringify([
      record(100), null, { name: "AAA" }, record(-5), { ...record(5), hero: "goku" }, { ...record(5), name: "<b>" },
      { ...record(5), score: "9" }, record(900),
    ]);
    expect(parseRanking(raw)).toEqual([record(900), record(100)]);
  });
});
