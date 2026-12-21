import type Phaser from "phaser";
import {
  centre, ENEMY_SPECS, spawnEnemy, step, type Attack, type EnemyKind, type EnemyState, type World,
} from "../core/enemies.ts";
import type { Point } from "../core/vitals.ts";
import type { Target } from "./Projectiles.ts";

const COLORS: Record<EnemyKind, number> = { squire: 0x7d4a35, crossbow: 0x4a5a45, raven: 0x3b4252, bomber: 0x6b3f52 };
const SHADOW_COLOR = 0x3a3440;

/** An enemy, or the shadow of one fighting for Sunrev. */
export class Enemy implements Target {
  readonly kind: EnemyKind;
  readonly width: number;
  readonly height: number;
  health: number;
  state: EnemyState;
  private readonly view: Phaser.GameObjects.Rectangle;
  private readonly eye: Phaser.GameObjects.Rectangle;
  private readonly color: number;
  private flashMs = 0;

  constructor(scene: Phaser.Scene, kind: EnemyKind, feet: Point, shadow = false) {
    const spec = ENEMY_SPECS[kind];
    this.kind = kind;
    this.width = spec.width;
    this.height = spec.height;
    this.health = spec.health;
    this.state = spawnEnemy(kind, feet);
    this.color = shadow ? SHADOW_COLOR : COLORS[kind];
    this.view = scene.add.rectangle(0, 0, spec.width, spec.height, this.color, shadow ? 0.6 : 1);
    this.eye = scene.add.rectangle(0, 0, 6, 4, 0x6fd0ff);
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

  /** The announced attack, while there is still time to dodge it. */
  get warning(): Point | undefined {
    return this.alive && this.state.mode === "windup" ? this.state.aim : undefined;
  }

  update(target: Point | undefined, world: World, deltaMs: number): Attack[] {
    if (!this.alive) return [];
    const { state, attacks } = step(this.state, target, world, deltaMs);
    this.state = state;
    this.flashMs = Math.max(0, this.flashMs - deltaMs);
    this.draw();
    return attacks;
  }

  damage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
    this.flashMs = 50;
    if (!this.alive) this.setVisible(false);
  }

  destroy(): void {
    this.view.destroy();
    this.eye.destroy();
  }

  private setVisible(visible: boolean): void {
    this.view.setVisible(visible);
    this.eye.setVisible(visible);
  }

  private draw(): void {
    const warning = this.state.mode === "windup";
    this.view.setPosition(this.x, this.y).setFillStyle(this.flashMs > 0 ? 0xffffff : this.color, this.view.fillAlpha);
    this.eye.setPosition(this.x + this.state.facing * 8, this.y - this.height / 4).setFillStyle(warning ? 0xff4030 : 0x6fd0ff);
  }
}
