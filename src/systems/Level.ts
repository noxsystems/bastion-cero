import type Phaser from "phaser";
import { ART_DETAIL, ART_SCALE } from "../core/art.ts";
import type { World } from "../core/enemies.ts";
import { TILE } from "../core/level.ts";
import { BELT_SPEED, surfaceUnder, type Surface } from "../core/motion.ts";
import { isBreakable, isLedge, isSolid, SOLID_TILES, tileIndex } from "../core/tiles.ts";
import type { Point } from "../core/vitals.ts";

/** Height of the moving band drawn over a belt. */
const BAND = 12;

const STONE_HITS = 2;
/** Someone standing shoots at the edge between two stones. */
const GRAZE = 12;
/** A secret can be seen, but only by who looks for it. */
const SECRET_ALPHA = 0.6;
/** Broken lines over a stone, in game pixels. */
const CRACKS = [[[5, 0], [9, 8], [5, 14], [13, 20], [10, 31]], [[9, 8], [19, 11], [24, 6], [31, 9]], [[13, 20], [22, 22], [27, 31]]] as const;
/** A pale edge under the dark line gives it depth. */
const CRACK_LINES = [{ color: 0xd8b88c, width: 1, alpha: 0.5, shift: 1 }, { color: 0x0c080e, width: 2, alpha: 0.9, shift: 0 }];

function drawCracks(scene: Phaser.Scene, x: number, y: number, alpha: number): Phaser.GameObjects.Graphics {
  const view = scene.add.graphics({ x, y }).setAlpha(alpha);
  for (const { color, width, alpha: strength, shift } of CRACK_LINES) {
    view.lineStyle(width, color, strength);
    for (const line of CRACKS) {
      view.beginPath();
      line.forEach(([px, py], i) => (i === 0 ? view.moveTo(px + shift, py + shift) : view.lineTo(px + shift, py + shift)));
      view.strokePath();
    }
  }
  return view;
}

/** Builds the tilemap from a text map and answers questions about it. */
export class Level implements World {
  readonly layer: Phaser.Tilemaps.TilemapLayer;
  readonly width: number;
  readonly height: number;
  /** The map as it is now: broken stones are gone from it. */
  readonly rows: string[];
  /** Told when a stone falls, with its middle. */
  onBreak: (symbol: string, at: Point) => void = () => {};
  private readonly drawn: Phaser.Tilemaps.TilemapLayer;
  private readonly stones = new Map<string, { view: Phaser.GameObjects.Graphics; hits: number }>();
  private readonly bands: { view: Phaser.GameObjects.TileSprite; direction: number }[];

  static preload(scene: Phaser.Scene): void {
    if (scene.textures.exists("tiles")) return;
    scene.load.image("tiles", "level/tiles.png");
    scene.load.image("brazier", "level/brazier.png");
    for (const name of ["belt-left", "belt-right", "blade", "platform"]) scene.load.image(name, `level/${name}.png`);
  }

  /** `tint` multiplies the colour of the tiles. */
  constructor(scene: Phaser.Scene, rows: readonly string[], tint = 0xffffff) {
    this.rows = [...rows];
    this.width = (rows[0]?.length ?? 0) * TILE;
    this.height = rows.length * TILE;
    for (const { x, y } of this.find("C")) scene.add.image(x, y, "brazier").setScale(ART_SCALE).setOrigin(0.5, 1);
    const data = rows.map((row, y) => [...row].map((_, x) => tileIndex(rows, x, y)));
    const build = (size: number) => {
      const map = scene.make.tilemap({ data, tileWidth: size, tileHeight: size });
      const tiles = map.addTilesetImage("tiles");
      const layer = tiles && map.createLayer(0, tiles, 0, 0);
      if (!layer) throw new Error("Could not build the level");
      return layer as Phaser.Tilemaps.TilemapLayer;
    };
    this.drawn = build(TILE * ART_DETAIL).setScale(ART_SCALE).setTint(tint);
    // The detailed layer is only seen. This one, never drawn, is what bodies touch.
    const layer = build(TILE).setVisible(false);
    layer.setCollision([...SOLID_TILES]);
    layer.forEachTile((tile) => {
      if (isLedge(tile.index)) tile.setCollision(false, false, true, false);
    });
    this.layer = layer;
    rows.forEach((line, y) =>
      [...line].forEach((symbol, x) => {
        if (isBreakable(symbol)) this.stones.set(`${x},${y}`, { view: drawCracks(scene, x * TILE, y * TILE, symbol === "$" ? SECRET_ALPHA : 1), hits: 0 });
      }),
    );
    this.bands = rows.flatMap((row, y) =>
      [...row.matchAll(/<+|>+/g)].map(({ 0: run, index }) => {
        const right = run.startsWith(">");
        const view = scene.add
          .tileSprite(index * TILE, y * TILE, run.length * TILE, BAND, right ? "belt-right" : "belt-left")
          .setOrigin(0)
          .setTileScale(ART_SCALE);
        return { view, direction: right ? 1 : -1 };
      }),
    );
  }

  /** A shot against a wall. Cracked stones fall at the second one, even if it only grazed them. */
  crack(x: number, y: number): void {
    const column = Math.floor(x / TILE);
    for (const row of new Set([y - GRAZE, y + GRAZE].map((at) => Math.floor(at / TILE)))) {
      const stone = this.stones.get(`${column},${row}`);
      if (!stone) continue;
      stone.hits++;
      stone.view.setAlpha(1);
      if (stone.hits >= STONE_HITS) this.fell(column, row);
    }
  }

  /** Brings down every cracked stone that an explosion reaches. */
  crackInside({ x, y }: Point, radius: number): void {
    const gap = (from: number, cell: number) => Math.max(Math.abs((cell + 0.5) * TILE - from) - TILE / 2, 0);
    for (const place of [...this.stones.keys()]) {
      const [column = 0, row = 0] = place.split(",").map(Number);
      if (Math.hypot(gap(x, column), gap(y, row)) <= radius) this.fell(column, row);
    }
  }

  private fell(column: number, row: number): void {
    const place = `${column},${row}`;
    const line = this.rows[row] ?? "";
    this.stones.get(place)?.view.destroy();
    this.stones.delete(place);
    this.rows[row] = `${line.slice(0, column)}.${line.slice(column + 1)}`;
    for (const layer of [this.layer, this.drawn]) layer.removeTileAt(column, row);
    // What was under it is now a top, and has another picture.
    for (let y = row + 1; isSolid(this.rows[y]?.[column]); y++) this.drawn.putTileAt(tileIndex(this.rows, column, y), column, y);
    this.onBreak(line[column] ?? "", { x: (column + 0.5) * TILE, y: (row + 0.5) * TILE });
  }

  /** Moves the belts as fast as they drag. */
  update(deltaMs: number): void {
    for (const { view, direction } of this.bands) view.tilePositionX -= (direction * BELT_SPEED * deltaMs * ART_DETAIL) / 1000;
  }

  /** Feet position of every `symbol` in the map. */
  find(symbol: string): Point[] {
    return this.rows.flatMap((row, y) =>
      [...row].flatMap((cell, x) => (cell === symbol ? [{ x: (x + 0.5) * TILE, y: (y + 1) * TILE }] : [])),
    );
  }

  solid(x: number, y: number): boolean {
    return isSolid(this.at(x, y));
  }

  supports(x: number, y: number): boolean {
    return this.solid(x, y) || this.at(x, y) === "=";
  }

  spikes(x: number, y: number): boolean {
    return this.at(x, y) === "^";
  }

  /** What someone standing there steps on. */
  surface(x: number, feet: number, width: number): Surface {
    return surfaceUnder((atX, atY) => this.at(atX, atY), x, width / 2, feet + 1);
  }

  isPlatform(tile: Phaser.Tilemaps.Tile): boolean {
    return isLedge(tile.index);
  }

  private at(x: number, y: number): string | undefined {
    return this.rows[Math.floor(y / TILE)]?.[Math.floor(x / TILE)];
  }
}
