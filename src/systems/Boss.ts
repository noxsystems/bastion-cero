import type Phaser from "phaser";
import {
  BOSS_HEALTH, BOSS_SIZE, damageBoss, isAngry, spawnBoss, stepBoss, type Arena, type BossState,
} from "../core/boss.ts";
import type { Attack } from "../core/enemies.ts";
import type { Point } from "../core/vitals.ts";
import type { Target } from "./Projectiles.ts";

const BAR = { x: 170, y: 336, width: 300, height: 8 };

/** The Gatekeeper. He sleeps until the player enters his room. */
export class Boss implements Target {
  readonly width = BOSS_SIZE.width;
  readonly height = BOSS_SIZE.height;
  readonly arena: Arena;
  state: BossState;
  awake = false;
  private readonly body: Phaser.GameObjects.Rectangle;
  private readonly core: Phaser.GameObjects.Ellipse;
  private readonly bar: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, arena: Arena) {
    this.arena = arena;
    this.state = spawnBoss(arena);
    this.body = scene.add.rectangle(0, 0, this.width, this.height, 0x6c6058);
    this.core = scene.add.ellipse(0, 0, 34, 50, 0x2a5f7a);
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

  /** He goes back to his post, but keeps the damage taken. */
  sleep(): void {
    this.awake = false;
    if (!this.defeated) this.state = { ...spawnBoss(this.arena), health: this.state.health };
    this.draw();
  }

  update(player: Point, deltaMs: number): Attack[] {
    if (!this.alive) return [];
    const { state, attacks } = stepBoss(this.state, player, this.arena, deltaMs);
    this.state = state;
    this.draw();
    return attacks;
  }

  damage(amount: number): void {
    this.state = damageBoss(this.state, amount);
    this.draw();
  }

  overlaps(other: Target): boolean {
    return (
      Math.abs(this.x - other.x) < (this.width + other.width) / 2 &&
      Math.abs(this.y - other.y) < (this.height + other.height) / 2
    );
  }

  private draw(): void {
    const { mode, facing, health } = this.state;
    const cores = { idle: 0x2a5f7a, windup: 0xff5a3c, strike: 0x2a5f7a, open: 0x9be8ff, defeated: 0x1c1a20 };
    this.body.setPosition(this.x, this.y).setAlpha(this.defeated ? 0.4 : 1);
    this.core.setPosition(this.x + facing * 26, this.y - 14).setFillStyle(cores[mode]).setScale(mode === "open" ? 1.3 : 1);
    this.bar.clear();
    if (!this.awake || this.defeated) return;
    this.bar.fillStyle(0x120d18, 0.8).fillRect(BAR.x - 2, BAR.y - 2, BAR.width + 4, BAR.height + 4);
    this.bar
      .fillStyle(isAngry(this.state) ? 0xe8542c : 0x6fd0ff)
      .fillRect(BAR.x, BAR.y, (BAR.width * health) / BOSS_HEALTH, BAR.height);
  }
}
