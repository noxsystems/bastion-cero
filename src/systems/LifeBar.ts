import type Phaser from "phaser";
import { TOUCH } from "./device.ts";
import { label } from "./ui.ts";

/** Over the floor, or at the top when the thumbs and the weapons take the floor. */
export const BAR = TOUCH ? { x: 230, y: 30, width: 240, height: 8 } : { x: 188, y: 344, width: 280, height: 8 };

/** Name and health of whoever the player is facing in a closed room. */
export class LifeBar {
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly name: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, name: string) {
    this.bar = scene.add.graphics().setScrollFactor(0).setDepth(10);
    this.name = label(scene, BAR.x + BAR.width / 2, BAR.y - 26, name, { origin: 0.5 });
  }

  /** `share` goes from 0 to 1; undefined hides it. */
  draw(share: number | undefined, angry: boolean): void {
    this.bar.clear();
    this.name.setVisible(share !== undefined);
    if (share === undefined) return;
    this.bar
      .fillStyle(0x120d18, 0.8)
      .fillRect(BAR.x - 2, BAR.y - 2, BAR.width + 4, BAR.height + 4)
      .fillStyle(angry ? 0xe8542c : 0x6fd0ff)
      .fillRect(BAR.x, BAR.y, BAR.width * share, BAR.height);
  }
}
