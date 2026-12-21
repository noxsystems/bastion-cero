import Phaser from "phaser";
import type { Attack } from "../core/enemies.ts";
import type { Point } from "../core/vitals.ts";
import { touches, type Target } from "./Projectiles.ts";

interface Flying {
  readonly attack: Attack;
  readonly view: Phaser.GameObjects.Rectangle;
  readonly struck: Set<Target>;
  velocity: Point;
  travelled: number;
}

const LOOKS: Record<Attack["look"], { width: number; height: number; color: number }> = {
  bolt: { width: 18, height: 4, color: 0x7a1f1f },
  feather: { width: 14, height: 5, color: 0x3b4252 },
  bomb: { width: 12, height: 12, color: 0x2b2b2b },
  charge: { width: 28, height: 52, color: 0x3a3440 },
  wave: { width: 26, height: 24, color: 0x8fd8ff },
  rock: { width: 22, height: 22, color: 0x8a7a6c },
};

/** Attacks thrown by one side: the enemies, or Sunrev's shadows. */
export class Attacks {
  private readonly flying: Flying[] = [];
  private readonly scene: Phaser.Scene;
  private readonly targets: () => readonly Target[];
  private readonly isWall: (x: number, y: number) => boolean;
  private readonly alpha: number;

  constructor(
    scene: Phaser.Scene,
    targets: () => readonly Target[],
    isWall: (x: number, y: number) => boolean,
    alpha = 1,
  ) {
    this.scene = scene;
    this.targets = targets;
    this.isWall = isWall;
    this.alpha = alpha;
  }

  get count(): number {
    return this.flying.length;
  }

  launch(attacks: readonly Attack[]): void {
    for (const attack of attacks) {
      const { width, height, color } = LOOKS[attack.look];
      const view = this.scene.add.rectangle(attack.x, attack.y, width, height, color, this.alpha);
      this.flying.push({ attack, view, velocity: { x: attack.vx, y: attack.vy }, travelled: 0, struck: new Set() });
    }
  }

  update(deltaMs: number): void {
    this.removeWhere((flying) => this.advance(flying, deltaMs / 1000));
  }

  clearInside(area: Phaser.Geom.Rectangle): void {
    this.removeWhere(({ view }) => area.contains(view.x, view.y));
  }

  /** Draws where everything in flight is going. */
  trace(graphics: Phaser.GameObjects.Graphics): void {
    for (const { attack, view, velocity } of this.flying) {
      let { x, y } = view;
      let vy = velocity.y;
      graphics.beginPath().moveTo(x, y);
      for (let i = 0; i < 40 && !this.isWall(x, y); i++) {
        vy += attack.gravity * 0.03;
        x += velocity.x * 0.03;
        y += vy * 0.03;
        graphics.lineTo(x, y);
      }
      graphics.strokePath();
    }
  }

  private removeWhere(spent: (flying: Flying) => boolean): void {
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const flying = this.flying[i];
      if (!flying || !spent(flying)) continue;
      flying.view.destroy();
      this.flying.splice(i, 1);
    }
  }

  private advance(flying: Flying, seconds: number): boolean {
    const { attack, view, struck } = flying;
    const velocity = { x: flying.velocity.x, y: flying.velocity.y + attack.gravity * seconds };
    flying.velocity = velocity;
    view.setPosition(view.x + velocity.x * seconds, view.y + velocity.y * seconds);
    if (attack.look !== "charge" && attack.look !== "wave") view.setRotation(Math.atan2(velocity.y, velocity.x));
    flying.travelled += Math.hypot(velocity.x, velocity.y) * seconds;

    const reach = Math.min(view.width, view.height) / 2;
    for (const target of this.targets()) {
      if (!target.alive || struck.has(target) || !touches(view, reach, target)) continue;
      struck.add(target);
      if (attack.blastRadius > 0) this.explode(view, attack);
      else target.damage(attack.damage);
      if (!attack.pierces) return true;
    }
    if (this.isWall(view.x, view.y)) {
      if (attack.blastRadius > 0) this.explode(view, attack);
      return true;
    }
    return flying.travelled >= attack.range;
  }

  private explode(centre: Point, attack: Attack): void {
    for (const target of this.targets())
      if (target.alive && touches(centre, attack.blastRadius, target)) target.damage(attack.damage);
    const blast = this.scene.add.circle(centre.x, centre.y, attack.blastRadius, 0xd9482b, 0.7);
    this.scene.tweens.add({ targets: blast, alpha: 0, scale: 1.2, duration: 220, onComplete: () => blast.destroy() });
  }
}
