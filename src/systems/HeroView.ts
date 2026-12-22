import type Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import type { Facing } from "../core/aim.ts";
import { Hat } from "./Hat.ts";
import { pickPose, type Motion } from "../core/poses.ts";
import { HEROES } from "../core/weapons.ts";
import sprites from "../generated/sprites.json";

/** Draws the hero, and Sibila's drone, over the invisible physics body. */
export class HeroView {
  private readonly body: Phaser.GameObjects.Sprite;
  private readonly drone: Phaser.GameObjects.Sprite;
  private readonly shield: Phaser.GameObjects.Ellipse;

  /** Only after the secret code. */
  private readonly hat: Hat | undefined;

  static preload(scene: Phaser.Scene): void {
    for (const [id, { frameWidth, frameHeight }] of Object.entries(sprites))
      if (!scene.textures.exists(id)) scene.load.spritesheet(id, `sprites/${id}.png`, { frameWidth, frameHeight });
  }

  constructor(scene: Phaser.Scene) {
    this.body = scene.add.sprite(0, 0, `${HEROES[0]}-moves`).setScale(ART_SCALE);
    this.drone = scene.add.sprite(0, 0, "sibila-drone").setScale(ART_SCALE);
    this.hat = scene.registry.get("gentleman") ? new Hat(scene) : undefined;
    this.shield = scene.add.ellipse(0, 0, 56, 76).setStrokeStyle(2, 0x6fb0ff, 0.8);
  }

  /** Sheet and frame on screen, such as `magda-run:3`. */
  get shown(): string {
    return `${this.body.texture.key}:${this.body.frame.name}`;
  }

  draw(motion: Motion, x: number, feetY: number, facing: Facing, shielded: boolean, alpha: number): void {
    const { sheet, frame, lift } = pickPose(motion);
    const id = `${motion.hero}-${sheet}` as const;
    const { frameWidth, anchorX } = sprites[id];
    const origin = anchorX / frameWidth;
    // Mirroring turns the frame around its middle, so the anchor moves to the other side.
    this.body
      .setTexture(id, frame)
      .setFlipX(facing < 0)
      .setOrigin(facing < 0 ? 1 - origin : origin, 1)
      .setPosition(x, feetY - lift)
      .setAlpha(alpha);
    this.hat?.wear(id, frame, x, feetY - lift, facing);
    this.hat?.view.setAlpha(alpha);
    this.shield.setPosition(x, feetY - 32).setVisible(shielded);
  }

  drawDrone(visible: boolean, x: number, y: number, facing: Facing, firing: boolean, now: number): void {
    this.drone
      .setVisible(visible)
      .setPosition(x, y + Math.sin(now / 260) * 2)
      .setFlipX(facing < 0)
      .setFrame(firing ? 3 : Math.floor(now / 400) % 2);
  }
}
