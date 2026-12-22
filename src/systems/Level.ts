import type Phaser from "phaser";
import { ART_DETAIL, ART_SCALE } from "../core/art.ts";
import type { World } from "../core/enemies.ts";
import { TILE } from "../core/level.ts";
import { BELT_SPEED, surfaceUnder, type Surface } from "../core/motion.ts";
import { isLedge, isSolid, SOLID_TILES, tileIndex } from "../core/tiles.ts";
import type { Point } from "../core/vitals.ts";

/** Height of the moving band drawn over a belt. */
const BAND = 12;

/** Builds the tilemap from a text map and answers questions about it. */
export class Level implements World {
  readonly layer: Phaser.Tilemaps.TilemapLayer;
  readonly width: number;
  readonly height: number;
  readonly rows: readonly string[];
  private readonly bands: { view: Phaser.GameObjects.TileSprite; direction: number }[];

  static preload(scene: Phaser.Scene): void {
    if (scene.textures.exists("tiles")) return;
    scene.load.image("tiles", "level/tiles.png");
    scene.load.image("brazier", "level/brazier.png");
    for (const name of ["belt-left", "belt-right", "blade", "platform"]) scene.load.image(name, `level/${name}.png`);
  }

  /** `tint` multiplies the colour of the tiles. */
  constructor(scene: Phaser.Scene, rows: readonly string[], tint = 0xffffff) {
    this.rows = rows;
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
    build(TILE * ART_DETAIL).setScale(ART_SCALE).setTint(tint);
    // The detailed layer is only seen. This one, never drawn, is what bodies touch.
    const layer = build(TILE).setVisible(false);
    layer.setCollision([...SOLID_TILES]);
    layer.forEachTile((tile) => {
      if (isLedge(tile.index)) tile.setCollision(false, false, true, false);
    });
    this.layer = layer;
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
