import type Phaser from "phaser";
import type { World } from "../core/enemies.ts";
import { TILE } from "../core/level.ts";
import type { Point } from "../core/vitals.ts";

const SOLID = 0;
const PLATFORM = 1;
const SPIKES = 2;
const TILE_INDEX: Record<string, number> = { "#": SOLID, "=": PLATFORM, "^": SPIKES };

/** Builds the tilemap from a text map and answers questions about it. */
export class Level implements World {
  readonly layer: Phaser.Tilemaps.TilemapLayer;
  readonly width: number;
  readonly height: number;
  private readonly rows: readonly string[];

  constructor(scene: Phaser.Scene, rows: readonly string[]) {
    this.rows = rows;
    this.width = (rows[0]?.length ?? 0) * TILE;
    this.height = rows.length * TILE;
    drawTiles(scene);
    const data = rows.map((row) => [...row].map((cell) => TILE_INDEX[cell] ?? -1));
    const map = scene.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const tiles = map.addTilesetImage("blocks");
    const layer = tiles && map.createLayer(0, tiles, 0, 0);
    if (!layer) throw new Error("Could not build the level");
    layer.setCollision([SOLID]);
    layer.forEachTile((tile) => {
      if (tile.index === PLATFORM) tile.setCollision(false, false, true, false);
    });
    this.layer = layer as Phaser.Tilemaps.TilemapLayer;
  }

  /** Feet position of every `symbol` in the map. */
  find(symbol: string): Point[] {
    return this.rows.flatMap((row, y) =>
      [...row].flatMap((cell, x) => (cell === symbol ? [{ x: (x + 0.5) * TILE, y: (y + 1) * TILE }] : [])),
    );
  }

  solid(x: number, y: number): boolean {
    return this.at(x, y) === SOLID;
  }

  supports(x: number, y: number): boolean {
    return this.solid(x, y) || this.at(x, y) === PLATFORM;
  }

  spikes(x: number, y: number): boolean {
    return this.at(x, y) === SPIKES;
  }

  isPlatform(tile: Phaser.Tilemaps.Tile): boolean {
    return tile.index === PLATFORM;
  }

  private at(x: number, y: number): number {
    return TILE_INDEX[this.rows[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] ?? "."] ?? -1;
  }
}

function drawTiles(scene: Phaser.Scene): void {
  if (scene.textures.exists("blocks")) return;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0x6e5233).fillRect(0, 0, TILE, TILE).fillStyle(0x8a6a42).fillRect(0, 0, TILE, 5);
  g.fillStyle(0x5d6470).fillRect(TILE, 0, TILE, 8);
  g.fillStyle(0xa3352b);
  for (let i = 0; i < 4; i++) {
    const x = TILE * 2 + i * 8;
    g.fillTriangle(x, TILE, x + 4, TILE / 2, x + 8, TILE);
  }
  g.generateTexture("blocks", TILE * 3, TILE);
  g.destroy();
}
