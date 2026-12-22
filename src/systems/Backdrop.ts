import type Phaser from "phaser";
import { ART_DETAIL, ART_SCALE } from "../core/art.ts";
import { VIEW } from "./GameScene.ts";


/** Sky, gear sun, castle and ruins, each moving slower the farther it is. */
export class Backdrop {
  readonly sun: Phaser.GameObjects.Image;
  private readonly scene: Phaser.Scene;
  private readonly layers: { view: Phaser.GameObjects.TileSprite; pace: number }[];

  static preload(scene: Phaser.Scene): void {
    for (const name of ["sky", "sun", "castle", "ruins"])
      if (!scene.textures.exists(name)) scene.load.image(name, `level/${name}.webp`);
  }

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const layer = (name: string, y: number, pace: number) => {
      const view = scene.add.tileSprite(0, y, VIEW.width, VIEW.height, name).setOrigin(0).setTileScale(ART_SCALE).setScrollFactor(0);
      return { view, pace };
    };
    const sky = layer("sky", 0, 0.04);
    this.sun = scene.add.image(190, 78, "sun").setScale(ART_SCALE).setScrollFactor(0);
    const castle = layer("castle", -36, 0.1);
    const ruins = layer("ruins", -42, 0.35);
    // Gaps in the floor open into darkness, not into the sky.
    scene.add
      .graphics()
      .setScrollFactor(0)
      .fillGradientStyle(0x120d18, 0x120d18, 0x120d18, 0x120d18, 0, 0, 1, 1)
      .fillRect(0, VIEW.height - 90, VIEW.width, 50)
      .fillStyle(0x120d18)
      .fillRect(0, VIEW.height - 40, VIEW.width, 40);
    this.layers = [sky, castle, ruins];
  }

  update(scrollX = this.scene.cameras.main.scrollX): void {
    for (const { view, pace } of this.layers) view.tilePositionX = scrollX * pace * ART_DETAIL;
  }
}
