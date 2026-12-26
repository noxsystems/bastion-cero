import { describe, expect, it } from "vitest";
import { ENEMY_SPECS, type EnemyKind } from "./enemies.ts";
import { CASTLE_LEVEL, TILE } from "./level.ts";
import { PLATFORM, platformAt, railsOf, type Rail } from "./platforms.ts";
import { STAGES } from "./stages.ts";
import { isSolid } from "./tiles.ts";

const SCREEN = 20;
const GROUND = 9;
/** Everything that holds a hero, apart from moving platforms. */
const FOOTING = "#=~<>%$";

interface Cell {
  readonly x: number;
  readonly y: number;
}

/** Cells a jump can ask for. */
function jumpOf(gravity = 1) {
  return gravity < 1 ? { up: 4, gap: 7 } : { up: 2, gap: 3 };
}

/** Cells of every `symbols` in the map, from left to right. */
function find(map: readonly string[], symbols: string): (Cell & { symbol: string })[] {
  return map.flatMap((row, y) => [...row].flatMap((symbol, x) => (symbols.includes(symbol) ? [{ symbol, x, y }] : []))).sort((a, b) => a.x - b.x);
}

/** Cells of someone standing on a platform, all along its way. */
function ride({ from, to }: Rail): Cell[] {
  const cells: Cell[] = [];
  for (let x = from.x; x <= to.x + PLATFORM.width - TILE; x += TILE)
    for (let y = from.y; y <= to.y; y += TILE) cells.push({ x: x / TILE, y: y / TILE - 1 });
  return cells;
}

/** Whether two platforms are ever, for a moment, within a jump of each other. */
function meet(a: Rail, b: Rail, { up, gap }: ReturnType<typeof jumpOf>): boolean {
  for (let ms = 0; ms < 60_000; ms += 100) {
    const [p, q] = [platformAt(a, ms), platformAt(b, ms)];
    if (Math.abs(p.x - q.x) - PLATFORM.width <= gap * TILE && p.y - q.y <= up * TILE) return true;
  }
  return false;
}

/** Every cell a hero can stand on from the start: with a jump over whatever is between, any drop, or a platform. */
function reachable(map: readonly string[], gravity?: number): Set<string> {
  const jump = jumpOf(gravity);
  const at = (x: number, y: number) => map[y]?.[x] ?? ".";
  const stands = ({ x, y }: Cell) => FOOTING.includes(at(x, y + 1)) && !isSolid(at(x, y)) && at(x, y) !== "^";
  /** Room for the head and the feet over every column of the way, at some height the jump reaches. */
  const clear = (from: Cell, to: Cell) => {
    const [left, right] = [Math.min(from.x, to.x), Math.max(from.x, to.x)];
    for (let y = Math.min(from.y, to.y); y >= from.y - jump.up; y--)
      if (Array.from({ length: right - left + 1 }, (_, i) => left + i).every((x) => !isSolid(at(x, y)) && !isSolid(at(x, y - 1)))) return true;
    return false;
  };
  const rails = railsOf(map);
  const rides = rails.map(ride);
  const seen = new Map<string, Cell & { rail?: number }>();
  const queue: (Cell & { rail?: number })[] = [];
  const add = (cell: Cell, rail?: number) => {
    const key = `${cell.x},${cell.y}`;
    if (seen.has(key)) return;
    const found = { ...cell, rail };
    seen.set(key, found);
    queue.push(found);
  };
  add(find(map, "P")[0]!);
  for (const from of queue) {
    const near = (to: Cell) => Math.abs(to.x - from.x) <= jump.gap + 1 && from.y - to.y <= jump.up && clear(from, to);
    for (let x = from.x - jump.gap - 1; x <= from.x + jump.gap + 1; x++)
      for (let y = from.y - jump.up; y <= GROUND; y++) if (stands({ x, y }) && near({ x, y })) add({ x, y });
    rides.forEach((cells, i) => {
      const other = from.rail === undefined ? undefined : rails[from.rail];
      if (from.rail === i || !cells.some(near) || (other && !meet(other, rails[i]!, jump))) return;
      for (const cell of cells) add(cell, i);
    });
  }
  return new Set(seen.keys());
}

const count = (symbol: string) => CASTLE_LEVEL.join("").split(symbol).length - 1;

/** What every map of the campaign must respect. */
describe.each(STAGES.map(({ name, map, gravity }) => ({ name, map, gravity })))("the map of $name", ({ map, gravity }) => {
  const at = (x: number, y: number) => map[y]?.[x] ?? ".";
  const jump = jumpOf(gravity);

  it("is a full grid of twelve rows made of whole screens", () => {
    expect(map).toHaveLength(12);
    expect(new Set(map.map((row) => row.length)).size).toBe(1);
    expect(map[0]!.length % 20).toBe(0);
  });

  it("uses only known symbols", () => {
    expect(map.join("")).toMatch(/^[.#=^PCTSLFRVDUGNeadEBAMWYHQ!~<>|%$-]+$/);
  });

  it("has one start and one boss room, a screen wide, at the end", () => {
    expect(map.join("").match(/[PG]/g)?.sort()).toEqual(["G", "P"]);
    expect(map[9]!.indexOf("G")).toBe(map[9]!.length - 20);
  });

  it("keeps the boss room empty, over a plain floor", () => {
    const room = map.map((row) => row.slice(-SCREEN));
    expect(room.slice(0, 10).join("").replaceAll(".", "")).toBe("G");
    expect(new Set(room.slice(10).join(""))).toEqual(new Set("#"));
  });

  it("stands everything but ravens on something", () => {
    map.forEach((row, y) => {
      [...row].forEach((symbol, x) => {
        if ("PCSLFRVDUEBMWYHQ^!".includes(symbol)) expect(FOOTING, `${symbol} at ${x},${y}`).toContain(at(x, y + 1));
      });
    });
  });

  it("has no gap wider than a jump, unless a platform crosses it", () => {
    const rides = new Set(railsOf(map).flatMap((rail) => ride(rail).map(({ x }) => x)));
    // Ledges over a pit only count where jumps reach them from far away.
    const held = (x: number) => rides.has(x) || isSolid(at(x, 10)) || (gravity !== undefined && map.some((row) => row[x] === "="));
    const columns = Array.from(map[10]!, (_, x) => (held(x) ? "#" : ".")).join("");
    expect(Math.max(...(columns.match(/\.+/g) ?? []).map((gap) => gap.length), 0)).toBeLessThanOrEqual(jump.gap);
  });

  it("lets the hero reach every power-up, checkpoint and the boss room", () => {
    const footing = reachable(map, gravity);
    for (const { symbol, x, y } of find(map, "SLFRVDUCG")) expect(footing.has(`${x},${y}`), `${symbol} at ${x},${y}`).toBe(true);
  });

  it("can be crossed whether its cracked stones stand or not", () => {
    const broken = reachable(map.map((row) => row.replace(/[%$]/g, ".")), gravity);
    for (const { symbol, x, y } of find(map, "CG")) expect(broken.has(`${x},${y}`), `${symbol} at ${x},${y}`).toBe(true);
  });

  it("hides one secret, and cracked stones that carry nobody", () => {
    expect(find(map, "$")).toHaveLength(1);
    expect(find(map, "%").length).toBeGreaterThan(0);
    for (const { symbol, x, y } of find(map, "%$")) expect("PCSLFRVDUEBMWYHQ^!", `${symbol} at ${x},${y}`).not.toContain(at(x, y - 1));
  });

  it("draws each platform once: none under another at the bottom of the map", () => {
    expect(map[11]).not.toMatch(/[-|]/);
  });

  it("leaves room to stop on ice before a gap or spikes", () => {
    map.forEach((row, y) => {
      for (const { 0: ice, index } of row.matchAll(/~+/g)) {
        const above = map[y - 1]!.slice(index, index + ice.length);
        const end = at(index + ice.length, y);
        // From one danger to the next, or to the end of the ice when there is a fall after it.
        const runs = above.split(/\^+/);
        runs.forEach((run, i) => {
          const danger = i < runs.length - 1 || (!isSolid(end) && !isSolid(at(index + ice.length, y - 1)));
          if (danger && (i > 0 || run.length > 0)) expect(run.length, `ice at ${index},${y}`).toBeGreaterThanOrEqual(4);
        });
      }
    });
  });

  it("lays no ledge on the floor: the floor under it would stop holding anyone", () => {
    for (const { x, y } of find(map, "=")) expect(isSolid(at(x, y + 1)), `ledge at ${x},${y}`).toBe(false);
  });

  it("has no checkpoint on a belt", () => {
    for (const { x, y } of find(map, "C")) expect("<>", `C at ${x},${y}`).not.toContain(at(x, y + 1));
  });

  it("has no ambush closer than six tiles to a duel", () => {
    for (const start of [...map[9]!.matchAll(/[GN]/g)].map(({ index }) => index))
      for (const row of map) expect(row.slice(start - 6, start + 20)).not.toMatch(/[ead]/);
  });
});

const KINDS: Record<string, EnemyKind> = { E: "squire", B: "crossbow", A: "raven", M: "bomber", W: "lookout", Y: "gargoyle", H: "rider", Q: "spawn" };

/** What the stages after the first two promise. */
describe.each(STAGES.slice(2))("the later map of $name", ({ map, gravity = 1 }) => {
  const at = (x: number, y: number) => map[y]?.[x] ?? ".";
  const places = (symbols: string) =>
    map.flatMap((row, y) => [...row].flatMap((symbol, x) => (symbols.includes(symbol) ? [{ symbol, x, y }] : []))).sort((a, b) => a.x - b.x);
  const boss = places("G")[0]!.x;

  it("has no nemesis, and two checkpoints or more, the last one on the screen before the boss", () => {
    const checkpoints = places("C");
    expect(places("N")).toHaveLength(0);
    expect(checkpoints.length).toBeGreaterThanOrEqual(2);
    expect(checkpoints.at(-1)!.x).toBeGreaterThanOrEqual(boss - 20);
  });

  it("brings the hero back out of sight of every enemy", () => {
    for (const { x } of places("PC"))
      for (const enemy of places(Object.keys(KINDS).join("")))
        expect(Math.abs(enemy.x - x) * TILE, `${x} seen by ${enemy.symbol} at ${enemy.x}`).toBeGreaterThan(ENEMY_SPECS[KINDS[enemy.symbol]!].sight);
  });

  it("leaves the boss room empty", () => {
    expect(map.slice(0, 10).map((row) => row.slice(boss)).join("").replaceAll(".", "")).toBe("G");
    expect(map.slice(10).map((row) => row.slice(boss)).join("")).toMatch(/^#+$/);
  });

  // A squire from behind appears over the floor, a little outside the view.
  it("has no wall where an ambush from behind appears", () => {
    for (const { x } of places("e")) for (let back = 5; back <= 12; back++) expect(at(x - back, 9), `ambush at ${x}`).not.toBe("#");
  });

  it("never asks to cross more than eight blades at once", () => {
    for (const row of map) expect(row).not.toMatch(/!{9}/);
  });

  // Lifts and low gravity reach farther than this. A platform passes all along its rail, so it counts as floor.
  it.skipIf(gravity !== 1 || map.join("").includes("|"))("lets the hero reach every box, every checkpoint and the boss room", () => {
    const stands = (x: number, y: number) => "#=~<>%$-".includes(at(x, y + 1)) && !"#=~<>%$^".includes(at(x, y));
    // Two tiles up, a gap of three across, any drop.
    const start = places("P")[0]!;
    const seen = new Set([`${start.x},${start.y}`]);
    const queue: { x: number; y: number }[] = [start];
    for (const { x, y } of queue)
      for (let nextX = x - 4; nextX <= x + 4; nextX++)
        for (let nextY = y - 2; nextY <= 10; nextY++) {
          if (seen.has(`${nextX},${nextY}`) || !stands(nextX, nextY)) continue;
          seen.add(`${nextX},${nextY}`);
          queue.push({ x: nextX, y: nextY });
        }
    for (const { symbol, x, y } of places("SLFRVDUCG")) expect(seen.has(`${x},${y}`), `${symbol} at ${x},${y}`).toBe(true);
  });
});

/** What the stages with a new way to move add to that. */
const MOVING = ["Catacumbas", "Torre helada", "Gran Forja", "Observatorio"];
describe.each(STAGES.filter(({ name }) => MOVING.includes(name)).map(({ name, map }) => ({ name, map })))("the journey of $name", ({ map }) => {
  const at = (x: number, y: number) => map[y]?.[x] ?? ".";
  const places = (symbols: string) => find(map, symbols);

  it("is ten to twelve screens long, without a nemesis", () => {
    expect(map[0]!.length / SCREEN).toBeGreaterThanOrEqual(10);
    expect(map[0]!.length / SCREEN).toBeLessThanOrEqual(12);
    expect(places("N")).toHaveLength(0);
  });

  it("has weapons, and one extra life above the way", () => {
    expect(new Set(places("SLFR").map(({ symbol }) => symbol)).size).toBeGreaterThanOrEqual(2);
    expect(places("U")).toHaveLength(1);
    expect(places("U")[0]!.y).toBeLessThanOrEqual(4);
  });

  it("is as crowded as the first two stages, and never much more", () => {
    const density = (rows: readonly string[]) => find(rows, "EBAMWead").length / (rows[0]!.length / SCREEN);
    expect(density(map)).toBeGreaterThan(density(CASTLE_LEVEL));
    expect(density(map)).toBeLessThan(density(CASTLE_LEVEL) * 1.5);
  });

  it("keeps windows clear of walls, ledges and each other, within reach of the sword", () => {
    const windows = places("W");
    for (const { x, y } of windows) {
      for (const side of [-1, 0, 1]) for (const up of [0, 1, 2]) expect(`${FOOTING}^`, `window at ${x},${y}`).not.toContain(at(x + side, y - up));
      expect(FOOTING, `beside the window at ${x},${y}`).toContain(at(x - 1, y + 1));
    }
    windows.forEach((w, i) => expect(i === 0 || w.x - windows[i - 1]!.x >= 4).toBe(true));
  });

  it("gives ambushes open ground: nobody appears inside a wall", () => {
    // Behind, out of the view of whoever stopped at the mark or ran on; above, a little ahead.
    for (const { x } of places("e")) for (let back = 1; back <= 13; back++) expect(isSolid(at(x - back, GROUND)), `e at ${x}, wall ${back} behind`).toBe(false);
    for (const { x } of places("d"))
      for (let ahead = 3; ahead <= 14; ahead++) for (let y = 0; y <= 4; y++) expect(isSolid(at(x + ahead, y)), `d at ${x}, wall ${ahead} ahead`).toBe(false);
  });

  it("has no squire so near the far side of a wide pit that it only jumps in", () => {
    for (const { 0: pit, index } of map[10]!.matchAll(/[^#~<>]{4,}/g))
      for (const { x } of places("E")) expect(x < index || x >= index + pit.length + 7, `E at ${x}`).toBe(true);
  });
});

describe("castle level", () => {
  it("is fifteen screens long", () => {
    expect(new Set(CASTLE_LEVEL.map((row) => row.length))).toEqual(new Set([300]));
  });

  it("has one start, three checkpoints, one boss room and every box and enemy", () => {
    expect([count("P"), count("C"), count("G")]).toEqual([1, 3, 1]);
    for (const symbol of "SLFRVDUEBAM") expect(count(symbol), symbol).toBeGreaterThan(0);
  });

  it("has no gap wider than three tiles", () => {
    const widest = Math.max(...(CASTLE_LEVEL[10]?.match(/\.+/g) ?? []).map((gap) => gap.length));
    expect(widest).toBe(3);
  });

  it("ends in a boss room one screen wide", () => {
    expect(CASTLE_LEVEL[9]?.indexOf("G")).toBe(280);
  });

  it("puts the nemesis past the middle, in a closed room before the last checkpoint", () => {
    const row = CASTLE_LEVEL[9] ?? "";
    const start = row.indexOf("N");
    expect(count("N")).toBe(1);
    expect(start % 20).toBe(0);
    expect(start).toBeGreaterThan(110);
    expect(start).toBeLessThan(row.lastIndexOf("C"));
    const room = CASTLE_LEVEL.map((line) => line.slice(start, start + 20));
    expect(room.join("").replaceAll("#", "").replaceAll(".", "")).toBe("N");
    expect(room[10]).toBe("#".repeat(20));
  });
});
