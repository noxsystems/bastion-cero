import type Phaser from "phaser";
import type { Point } from "../core/vitals.ts";
import type { Target } from "./Projectiles.ts";

const HEALTH = 20;
const RETURN_MS = 1500;

/** Practice target of the test level: it takes damage and comes back. */
export class Dummy implements Target {
  readonly width = 28;
  readonly height = 56;
  readonly x: number;
  readonly y: number;
  health = HEALTH;
  private readonly view: Phaser.GameObjects.Rectangle;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, feet: Point) {
    this.scene = scene;
    this.x = feet.x;
    this.y = feet.y - this.height / 2;
    this.view = scene.add.rectangle(this.x, this.y, this.width, this.height, 0x8c3b2a);
  }

  get alive(): boolean {
    return this.health > 0;
  }

  damage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
    if (this.alive) {
      this.view.setFillStyle(0xffffff);
      this.scene.time.delayedCall(50, () => this.view.setFillStyle(0x8c3b2a));
      return;
    }
    this.view.setVisible(false);
    this.scene.time.delayedCall(RETURN_MS, () => {
      this.health = HEALTH;
      this.view.setVisible(true);
    });
  }
}
