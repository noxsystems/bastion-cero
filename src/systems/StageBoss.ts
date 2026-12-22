import Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import type { Arena } from "../core/boss.ts";
import {
  BOSSES, damageStageBoss, phaseAt, spawnStageBoss, stageBossPose, stepStageBoss, type BossKind, type StageBossState,
} from "../core/bosses.ts";
import type { Attack } from "../core/enemies.ts";
import type { Point } from "../core/vitals.ts";
import sprites from "../generated/sprites.json";
import type { Duel } from "./Boss.ts";
import { LifeBar } from "./LifeBar.ts";
import type { Target } from "./Projectiles.ts";

const WARNING_TINT = 0xffb8a0;

/** Any boss after the Gatekeeper. Sleeps until the player enters the room. */
export class StageBoss implements Duel {
  readonly width: number;
  readonly height: number;
  readonly arena: Arena;
  readonly kind: BossKind;
  state: StageBossState;
  awake = false;
  private readonly toughness: number;
  private readonly view: Phaser.GameObjects.Sprite;
  private readonly bar: LifeBar;
  private clock = 0;
  private fallenMs = 0;
  private flashMs = 0;

  constructor(scene: Phaser.Scene, kind: BossKind, arena: Arena, toughness: number) {
    const { name, size } = BOSSES[kind];
    this.kind = kind;
    this.arena = arena;
    this.toughness = toughness;
    this.width = size.width;
    this.height = size.height;
    this.state = spawnStageBoss(kind, arena);
    this.view = scene.add.sprite(0, 0, `boss-${kind}-fight`).setScale(ART_SCALE);
    this.bar = new LifeBar(scene, name);
    this.draw();
  }

  get x(): number {
    return this.state.x;
  }

  get y(): number {
    return this.arena.floor - this.height / 2;
  }

  get alive(): boolean {
    return this.awake && !this.defeated;
  }

  get defeated(): boolean {
    return this.state.mode === "defeated";
  }

  get finished(): boolean {
    return this.fallenMs >= 1500;
  }

  /** Back to the post, but keeping the damage taken. */
  sleep(): void {
    this.awake = false;
    if (!this.defeated) this.state = { ...spawnStageBoss(this.kind, this.arena), health: this.state.health };
    this.draw();
  }

  update(player: Point, deltaMs: number): Attack[] {
    this.clock += deltaMs;
    this.flashMs = Math.max(0, this.flashMs - deltaMs);
    if (this.defeated) this.fallenMs += deltaMs;
    const { state, attacks } = stepStageBoss(this.state, player, this.arena, deltaMs);
    this.state = state;
    this.draw();
    return attacks;
  }

  damage(amount: number): void {
    this.state = damageStageBoss(this.state, amount / this.toughness);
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
    const { facing, health, mode } = this.state;
    const { health: whole, phases } = BOSSES[this.kind];
    const { sheet, frame } = stageBossPose(this.state, this.clock);
    const { frameWidth, anchorX } = sprites[`boss-${this.kind}-${sheet}`];
    const origin = anchorX / frameWidth;
    // The art faces left.
    this.view
      .setTexture(`boss-${this.kind}-${sheet}`, frame)
      .setFlipX(facing > 0)
      .setOrigin(facing > 0 ? 1 - origin : origin, 1)
      .setPosition(Math.round(this.x), this.arena.floor);
    if (this.flashMs > 0) this.view.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else this.view.setTint(mode === "windup" ? WARNING_TINT : 0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    this.bar.draw(this.alive ? health / whole : undefined, phaseAt(phases, health / whole) !== phases[0]);
  }
}
