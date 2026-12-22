import Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import { HitFlash } from "../core/flash.ts";
import type { Arena } from "../core/boss.ts";
import type { Attack } from "../core/enemies.ts";
import {
  damageNemesis, NEMESES, nemesisBox, nemesisPose, spawnNemesis, stepNemesis, type NemesisState,
} from "../core/nemesis.ts";
import type { Point } from "../core/vitals.ts";
import type { Hero } from "../core/weapons.ts";
import sprites from "../generated/sprites.json";
import type { Duel } from "./Boss.ts";
import { LifeBar } from "./LifeBar.ts";
import type { Target } from "./Projectiles.ts";

const WARNING_TINT = 0xffb8a0;

/** The dark mirror of the hero. Sleeps until the player enters the room. */
export class Nemesis implements Duel {
  readonly arena: Arena;
  readonly hero: Hero;
  state: NemesisState;
  awake = false;
  private readonly toughness: number;
  private readonly view: Phaser.GameObjects.Sprite;
  private readonly bar: LifeBar;
  private clock = 0;
  private fallenMs = 0;
  private readonly flash = new HitFlash();

  constructor(scene: Phaser.Scene, hero: Hero, arena: Arena, toughness: number) {
    this.hero = hero;
    this.arena = arena;
    this.toughness = toughness;
    this.state = spawnNemesis(hero, arena);
    this.view = scene.add.sprite(0, 0, `nemesis-${NEMESES[hero].kind}-fight`).setScale(ART_SCALE);
    this.bar = new LifeBar(scene, NEMESES[hero].name);
    this.draw();
  }

  get x(): number {
    return this.state.x;
  }

  get y(): number {
    return this.arena.floor - this.height / 2;
  }

  get width(): number {
    return nemesisBox(this.state).width;
  }

  get height(): number {
    return nemesisBox(this.state).height;
  }

  get alive(): boolean {
    return this.awake && !this.defeated;
  }

  get defeated(): boolean {
    return this.state.mode === "defeated";
  }

  get finished(): boolean {
    return this.fallenMs >= 900;
  }

  /** Back to the post, but keeping the damage taken. */
  sleep(): void {
    this.awake = false;
    if (!this.defeated) this.state = { ...spawnNemesis(this.hero, this.arena), health: this.state.health };
    this.draw();
  }

  update(player: Point, deltaMs: number): Attack[] {
    this.clock += deltaMs;
    this.flash.update(deltaMs);
    if (this.defeated) this.fallenMs += deltaMs;
    const { state, attacks } = stepNemesis(this.state, player, this.arena, deltaMs);
    this.state = state;
    this.draw();
    return attacks;
  }

  damage(amount: number): void {
    this.state = damageNemesis(this.state, amount / this.toughness);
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
    const { facing, health, mode } = this.state;
    const { kind, health: whole } = NEMESES[this.hero];
    const { sheet, frame } = nemesisPose(this.state, this.clock);
    const { frameWidth, anchorX } = sprites[`nemesis-${kind}-${sheet}`];
    const origin = anchorX / frameWidth;
    // The art faces left.
    this.view
      .setTexture(`nemesis-${kind}-${sheet}`, frame)
      .setFlipX(facing > 0)
      .setOrigin(facing > 0 ? 1 - origin : origin, 1)
      .setPosition(this.x, this.arena.floor);
    if (this.flash.on) this.view.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else this.view.setTint(mode === "windup" ? WARNING_TINT : 0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    this.bar.draw(this.alive ? health / whole : undefined, health < whole / 2);
  }
}
