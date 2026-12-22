import Phaser from "phaser";
import {
  BOSS_HEALTH, BOSS_SIZE, damageBoss, isAngry, spawnBoss, stepBoss, type Arena, type BossState,
} from "../core/boss.ts";
import { bossPose } from "../core/bossPoses.ts";
import type { Attack } from "../core/enemies.ts";
import type { Point } from "../core/vitals.ts";
import sprites from "../generated/sprites.json";
import type { Target } from "./Projectiles.ts";

const BAR = { x: 170, y: 336, width: 300, height: 8 };

/** The Gatekeeper. He sleeps until the player enters his room. */
export class Boss implements Target {
  readonly width = BOSS_SIZE.width;
  readonly height = BOSS_SIZE.height;
  readonly arena: Arena;
  state: BossState;
  awake = false;
  private readonly toughness: number;
  private readonly body: Phaser.GameObjects.Sprite;
  private clock = 0;
  private fallenMs = 0;
  private flashMs = 0;
  private readonly bar: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, arena: Arena, toughness = 1) {
    this.arena = arena;
    this.toughness = toughness;
    this.state = spawnBoss(arena);
    this.body = scene.add.sprite(0, 0, "boss-slam");
    this.bar = scene.add.graphics().setScrollFactor(0).setDepth(10);
    this.draw();
  }

  get x(): number {
    return this.state.x;
  }

  get y(): number {
    return this.arena.floor - this.state.lift - this.height / 2;
  }

  get alive(): boolean {
    return this.awake && this.state.mode !== "defeated";
  }

  get defeated(): boolean {
    return this.state.mode === "defeated";
  }

  /** Long enough to see him break apart. */
  get finished(): boolean {
    return this.fallenMs >= 1800;
  }

  /** He goes back to his post, but keeps the damage taken. */
  sleep(): void {
    this.awake = false;
    if (!this.defeated) this.state = { ...spawnBoss(this.arena), health: this.state.health };
    this.draw();
  }

  update(player: Point, deltaMs: number): Attack[] {
    this.clock += deltaMs;
    this.flashMs = Math.max(0, this.flashMs - deltaMs);
    if (this.defeated) this.fallenMs += deltaMs;
    const { state, attacks } = stepBoss(this.state, player, this.arena, deltaMs);
    this.state = state;
    this.draw();
    return attacks;
  }

  damage(amount: number): void {
    this.state = damageBoss(this.state, amount / this.toughness);
    this.flashMs = 45;
    this.draw();
  }

  overlaps(other: Target): boolean {
    return (
      Math.abs(this.x - other.x) < (this.width + other.width) / 2 &&
      Math.abs(this.y - other.y) < (this.height + other.height) / 2
    );
  }

  private draw(): void {
    const { facing, health, lift } = this.state;
    const { sheet, frame } = bossPose(this.state, this.clock, this.fallenMs);
    const { frameWidth, anchorX } = sprites[`boss-${sheet}`];
    const origin = anchorX / frameWidth;
    // The art faces left.
    this.body
      .setTexture(`boss-${sheet}`, frame)
      .setFlipX(facing > 0)
      .setOrigin(facing > 0 ? 1 - origin : origin, 1)
      .setPosition(Math.round(this.x), Math.round(this.arena.floor - lift));
    if (this.flashMs > 0) this.body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else this.body.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.bar.clear();
    if (!this.awake || this.defeated) return;
    this.bar.fillStyle(0x120d18, 0.8).fillRect(BAR.x - 2, BAR.y - 2, BAR.width + 4, BAR.height + 4);
    this.bar
      .fillStyle(isAngry(this.state) ? 0xe8542c : 0x6fd0ff)
      .fillRect(BAR.x, BAR.y, (BAR.width * health) / BOSS_HEALTH, BAR.height);
  }
}
