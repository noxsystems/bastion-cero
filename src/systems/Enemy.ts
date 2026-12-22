import Phaser from "phaser";
import { ART_DETAIL, ART_SCALE } from "../core/art.ts";
import { HitFlash } from "../core/flash.ts";
import {
  centre, HALF_SCALE, hides, spawnEnemy, specOf, step, type Attack, type EnemyKind, type EnemyState, type World,
} from "../core/enemies.ts";
import { DEFEATED_FRAME, enemyPose } from "../core/enemyPoses.ts";
import { followPlayer, wantsToFight, type Leader } from "../core/shadow.ts";
import type { Point } from "../core/vitals.ts";
import sprites from "../generated/sprites.json";
import type { Target } from "./Projectiles.ts";

const SHADOW_TINT = 0x6a5666;
const WARNING_TINT = 0xffb8a0;
/** Below this a squire has missed a jump. */
const ABYSS = 460;
/** The raven frames leave room below for the lowered wings. */
const RAVEN_DROP = 21;
/** Height of the window sill, which covers the legs of a lookout. */
const SILL = 24;

/** An enemy, or the shadow of one fighting for Sunrev. */
export class Enemy implements Target {
  readonly kind: EnemyKind;
  readonly width: number;
  readonly height: number;
  health: number;
  state: EnemyState;
  private readonly scene: Phaser.Scene;
  private readonly shadow: boolean;
  private readonly toughness: number;
  private readonly view: Phaser.GameObjects.Sprite;
  /** The house wall a lookout leans out of. It stays when the lookout falls. */
  private readonly window: Phaser.GameObjects.Image | undefined;
  /** Own clock, so the animation slows down with the enemy. */
  private clock = 0;
  private readonly flash = new HitFlash();

  constructor(scene: Phaser.Scene, kind: EnemyKind, feet: Point, shadow = false, toughness = 1, state = spawnEnemy(kind, feet, shadow)) {
    const spec = specOf(state);
    this.kind = kind;
    this.width = spec.width;
    this.height = spec.height;
    this.health = spec.health;
    this.state = state;
    this.scene = scene;
    this.shadow = shadow;
    this.toughness = toughness;
    if (this.state.window) this.window = scene.add.image(feet.x, feet.y, "window").setOrigin(0.5, 1).setScale(ART_SCALE);
    this.view = scene.add.sprite(0, 0, `enemy-${kind}`).setScale(ART_SCALE * (state.half ? HALF_SCALE : 1));
    this.draw();
  }

  get x(): number {
    return this.state.x;
  }

  get y(): number {
    return centre(this.state).y;
  }

  get alive(): boolean {
    return this.health > 0;
  }

  /** Behind its window or just split, where nothing reaches it. */
  get hidden(): boolean {
    return this.alive && hides(this.state);
  }

  /** The announced attack, while there is still time to dodge it. */
  get warning(): Point | undefined {
    return this.alive && this.state.mode === "windup" ? this.state.aim : undefined;
  }

  update(target: Point | undefined, world: World, deltaMs: number): Attack[] {
    if (!this.alive) return [];
    const { state, attacks } = step(this.state, target, world, deltaMs);
    if (state.y > ABYSS) this.health = 0;
    this.show(state, deltaMs);
    return attacks;
  }

  /** A shadow stays with the player and leaves only to attack. */
  accompany(leader: Leader, target: Point | undefined, world: World, deltaMs: number): Attack[] {
    if (wantsToFight(this.state, target)) return this.update(target, world, deltaMs);
    this.show(followPlayer(this.state, leader, deltaMs), deltaMs);
    return [];
  }

  private show(state: EnemyState, deltaMs: number): void {
    this.state = state;
    this.clock += deltaMs;
    this.flash.update(deltaMs);
    this.draw();
  }

  damage(amount: number): void {
    this.health = Math.max(0, this.health - amount / this.toughness);
    this.flash.hit();
    if (!this.alive) this.fall();
  }

  destroy(): void {
    this.window?.destroy();
    this.view.destroy();
  }

  private fall(): void {
    this.view.clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setTexture(`enemy-${this.kind}`, DEFEATED_FRAME[this.kind]);
    // A beaten lookout is left hanging over the sill.
    if (this.state.window) this.view.setCrop().setY(this.view.y - SILL + 4);
    this.scene.tweens.add({ targets: this.view, alpha: 0, delay: 500, duration: 500 });
  }

  private draw(): void {
    const { facing, mode, x, y } = this.state;
    const { sheet, frame } = enemyPose(this.state, this.clock);
    const id = (sheet === "walk" ? `enemy-${this.kind}-walk` : `enemy-${this.kind}`) as keyof typeof sprites;
    const { frameWidth, frameHeight, anchorX } = sprites[id];
    const origin = anchorX / frameWidth;
    // The art faces left.
    this.view
      .setTexture(id, frame)
      .setFlipX(facing > 0)
      .setOrigin(facing > 0 ? 1 - origin : origin, 1)
      .setPosition(x, y + (this.kind === "raven" ? RAVEN_DROP : 0));
    if (this.state.window) this.view.setCrop(0, 0, frameWidth, frameHeight - SILL * ART_DETAIL);
    if (this.flash.on) this.view.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else {
      const tint = this.shadow ? SHADOW_TINT : mode === "windup" ? WARNING_TINT : 0xffffff;
      this.view.setTint(tint).setTintMode(Phaser.TintModes.MULTIPLY);
    }
    // Shadows flicker like a damaged recording.
    if (this.shadow) this.view.setAlpha(Math.floor(this.clock / 70) % 5 === 0 ? 0.35 : 0.7);
  }
}
