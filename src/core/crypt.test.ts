import { describe, expect, it } from "vitest";
import { CRYPT_LEVEL } from "./crypt.ts";

const SCREEN = 20;
const places = (symbols: string) =>
  CRYPT_LEVEL.flatMap((row, y) => [...row].flatMap((symbol, x) => (symbols.includes(symbol) ? [{ symbol, x, y }] : []))).sort((a, b) => a.x - b.x);

describe("crypt level", () => {
  it("is ten to twelve screens long", () => {
    expect(CRYPT_LEVEL[0]!.length / SCREEN).toBeGreaterThanOrEqual(10);
    expect(CRYPT_LEVEL[0]!.length / SCREEN).toBeLessThanOrEqual(12);
  });

  it("shows the first spawn alone, down in a trench with a bridge over it", () => {
    const [first, next] = places("EBAMWYHQead");
    expect(first!.symbol).toBe("Q");
    expect(next!.x - first!.x).toBeGreaterThan(SCREEN / 2);
    const bridge = CRYPT_LEVEL.findIndex((row) => row[first!.x] === "=");
    expect(first!.y - bridge).toBeGreaterThanOrEqual(3);
    const trench = CRYPT_LEVEL[9]!;
    const left = trench.lastIndexOf("#", first!.x);
    const right = trench.indexOf("#", first!.x);
    expect(CRYPT_LEVEL[bridge]!.slice(left, right + 1)).toMatch(/^#=+#$/);
  });

  it("gives every spawn six tiles of open floor or more", () => {
    for (const { x, y } of places("Q")) {
      const open = (at: number) => CRYPT_LEVEL[y]![at] !== "#" && CRYPT_LEVEL[y + 1]![at] === "#";
      let left = x;
      let right = x;
      while (open(left - 1)) left--;
      while (open(right + 1)) right++;
      expect(right - left + 1, `spawn at ${x}`).toBeGreaterThanOrEqual(6);
    }
  });

  it("puts shooters behind the spawns later, but never two whole spawns together", () => {
    const spawns = places("Q");
    expect(spawns.length).toBeGreaterThanOrEqual(5);
    for (const symbol of ["B", "Y"]) expect(spawns.some(({ x }) => places(symbol).some((other) => other.x > x && other.x - x < 16)), symbol).toBe(true);
    spawns.forEach(({ x }, i) => expect(i === 0 || x - spawns[i - 1]!.x >= SCREEN - 5, `spawn at ${x}`).toBe(true));
  });

  it("hides one extra life and gives weapons", () => {
    expect(places("U")).toHaveLength(1);
    expect(places("SLFR").length).toBeGreaterThanOrEqual(2);
  });
});
