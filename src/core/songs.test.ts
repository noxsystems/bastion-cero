import { describe, expect, it } from "vitest";
import { frequency, notesOf, SONGS } from "./songs.ts";

describe("frequency", () => {
  it("follows equal temperament", () => {
    expect(frequency("A4")).toBeCloseTo(440);
    expect(frequency("A3")).toBeCloseTo(220);
    expect(frequency("C4")).toBeCloseTo(261.63, 1);
    expect(frequency("C#4")).toBeCloseTo(277.18, 1);
    expect(frequency("Bb3")).toBeCloseTo(233.08, 1);
  });

  it("rejects what is not a note", () => {
    for (const name of ["H4", "A", "", "4A"]) expect(() => frequency(name)).toThrow();
  });
});

describe("notesOf", () => {
  it("reads notes, rests and holds", () => {
    expect(notesOf("A4 - . C4")).toEqual([
      { step: 0, steps: 2, name: "A4" },
      { step: 3, steps: 1, name: "C4" },
    ]);
  });
});

describe.each(Object.entries(SONGS))("song %s", (_name, song) => {
  const length = (track: string) => track.trim().split(/\s+/).length;

  it("has every track the same length, in whole bars", () => {
    const sizes = [song.lead, song.arpeggio, song.bass, song.drums].map(length);
    expect(new Set(sizes).size).toBe(1);
    expect(sizes[0]! % 16).toBe(0);
    expect(sizes[0]!).toBeGreaterThanOrEqual(128);
  });

  it("uses only notes that can be played", () => {
    for (const track of [song.lead, song.arpeggio, song.bass]) for (const { name } of notesOf(track)) expect(frequency(name)).toBeGreaterThan(30);
    for (const { name } of notesOf(song.drums)) expect(["K", "S", "H"]).toContain(name);
  });
});

it("gives the boss a faster song of his own", () => {
  expect(SONGS.boss.bpm).toBeGreaterThan(SONGS.castle.bpm);
  expect(SONGS.boss.lead).not.toBe(SONGS.castle.lead);
});

describe("campaign songs", () => {
  const hits = (track: string) => notesOf(track).length / track.trim().split(/\s+/).length;

  it("have a slow and sparse one for the underground", () => {
    expect(SONGS.depths.bpm).toBeLessThan(SONGS.castle.bpm * 0.75);
    expect(hits(SONGS.depths.drums)).toBeLessThan(hits(SONGS.castle.drums) / 2);
  });

  it("have a driving one for iron and ice", () => {
    expect(SONGS.iron.bpm).toBeGreaterThan(SONGS.castle.bpm);
    expect(hits(SONGS.iron.bass)).toBeGreaterThan(0.6);
  });

  it("save the fastest and densest one for the king", () => {
    expect(SONGS.king.bpm).toBeGreaterThan(SONGS.boss.bpm);
    expect(hits(SONGS.king.bass)).toBeGreaterThan(hits(SONGS.boss.bass));
    expect(notesOf(SONGS.king.lead).length).toBeGreaterThan(notesOf(SONGS.boss.lead).length);
  });
});
