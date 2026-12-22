import type Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import { bossPose } from "../core/bossPoses.ts";
import { spawnBossShadow, stepBossShadow, type BossShadowState } from "../core/bossShadow.ts";
import type { Attack } from "../core/enemies.ts";
import type { Leader } from "../core/shadow.ts";
import type { Point } from "../core/vitals.ts";
import sprites from "../generated/sprites.json";

const SHADOW_TINT = 0x6a5666;

/** Draws the gatekeeper's shadow beside Sunrev. */
export class BossShadow {
  leftMs: number;
  private state: BossShadowState;
  private clock = 0;
  private readonly view: Phaser.GameObjects.Sprite;

  constructor(scene: Phaser.Scene, leader: Leader, ms: number) {
    this.leftMs = ms;
    this.state = spawnBossShadow(leader);
    this.view = scene.add.sprite(0, 0, "boss-slam").setScale(ART_SCALE).setTint(SHADOW_TINT);
    this.draw();
  }

  get x(): number {
    return this.state.x;
  }

  get y(): number {
    return this.state.y;
  }

  update(leader: Leader, target: Point | undefined, deltaMs: number): Attack[] {
    this.leftMs -= deltaMs;
    this.clock += deltaMs;
    const { state, attacks } = stepBossShadow(this.state, leader, target, deltaMs);
    this.state = state;
    this.draw();
    return attacks;
  }

  destroy(): void {
    this.view.destroy();
  }

  private draw(): void {
    const { facing, x, y } = this.state;
    const { sheet, frame } = bossPose(this.state, this.clock, 0);
    const { frameWidth, anchorX } = sprites[`boss-${sheet}`];
    const origin = anchorX / frameWidth;
    // The art faces left.
    this.view
      .setTexture(`boss-${sheet}`, frame)
      .setFlipX(facing > 0)
      .setOrigin(facing > 0 ? 1 - origin : origin, 1)
      .setPosition(Math.round(x), Math.round(y))
      .setAlpha(Math.floor(this.clock / 70) % 5 === 0 ? 0.3 : 0.6);
  }
}
