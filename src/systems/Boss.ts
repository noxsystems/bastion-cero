import Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import { HitFlash } from "../core/flash.ts";
import {
  BOSS_HEALTH, BOSS_SIZE, damageBoss, isAngry, spawnBoss, stepBoss, type Arena, type BossState,
} from "../core/boss.ts";
import { bossPose } from "../core/bossPoses.ts";
import type { Attack } from "../core/enemies.ts";
import type { Point } from "../core/vitals.ts";
import sprites from "../generated/sprites.json";
import { LifeBar } from "./LifeBar.ts";
import type { Target } from "./Projectiles.ts";

/** A fight in a closed room: the nemesis and the gatekeeper. */
export interface Duel extends Target {
  readonly arena: Arena;
  readonly defeated: boolean;
  /** The defeat has been seen to the end. */
  readonly finished: boolean;
  awake: boolean;
  sleep(): void;
}

/** The Gatekeeper. He sleeps until the player enters his room. */
export class Boss implements Duel {
  readonly width = BOSS_SIZE.width;
  readonly height = BOSS_SIZE.height;
  readonly arena: Arena;
  state: BossState;
  awake = false;
  private readonly toughness: number;
  private readonly body: Phaser.GameObjects.Sprite;
  private clock = 0;
  private fallenMs = 0;
  private readonly flash = new HitFlash();
  private readonly bar: LifeBar;

  constructor(scene: Phaser.Scene, arena: Arena, toughness = 1) {
    this.arena = arena;
    this.toughness = toughness;
    this.state = spawnBoss(arena);
    this.body = scene.add.sprite(0, 0, "boss-slam").setScale(ART_SCALE);
    this.bar = new LifeBar(scene, "GUARDIÁN DEL PORTÓN");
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
    this.flash.update(deltaMs);
    if (this.defeated) this.fallenMs += deltaMs;
    const { state, attacks } = stepBoss(this.state, player, this.arena, deltaMs);
    this.state = state;
    this.draw();
    return attacks;
  }

  damage(amount: number): void {
    this.state = damageBoss(this.state, amount / this.toughness);
    this.flash.hit();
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
      .setPosition(this.x, this.arena.floor - lift);
    if (this.flash.on) this.body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else this.body.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.bar.draw(this.alive ? health / BOSS_HEALTH : undefined, isAngry(this.state));
  }
}
