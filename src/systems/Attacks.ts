import type Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import type { Attack } from "../core/enemies.ts";
import type { Point } from "../core/vitals.ts";
import { explosion } from "./effects.ts";
import { touches, type Target } from "./Projectiles.ts";

interface Flying {
  readonly attack: Attack;
  readonly view: Phaser.GameObjects.Image;
  readonly struck: Set<Target>;
  velocity: Point;
  travelled: number;
}

/** Hit radius of each attack, whatever its picture measures. */
const RADIUS: Record<Attack["look"], number> = { bolt: 2, feather: 3, bomb: 6, charge: 14, wave: 12, rock: 11, ray: 8, flask: 7, arrow: 3, sound: 8, axe: 8, orb: 6, ride: 18, swipe: 12 };
/** The shadow charges are the enemy itself: a squire in mid-lunge, a rider in full gallop. */
const BODIES: Partial<Record<Attack["look"], { sheet: string; frame: number }>> = {
  charge: { sheet: "enemy-squire", frame: 6 },
  ride: { sheet: "enemy-rider", frame: 2 },
};
const SHADOW_TINT = 0x6a5666;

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
      const body = BODIES[attack.look];
      const view =
        body
          ? this.scene.add.image(attack.x, attack.y, body.sheet, body.frame).setScale(ART_SCALE)
          : this.scene.add.image(attack.x, attack.y, `attack-${attack.look}`).setScale(ART_SCALE);
      if (this.alpha < 1) view.setAlpha(this.alpha).setTint(SHADOW_TINT);
      // The bodies are drawn facing left, everything else facing right.
      if (body) view.setFlipX(attack.vx > 0);
      else if (attack.look === "wave" || attack.look === "swipe") view.setFlipX(attack.vx < 0);
      this.flying.push({ attack, view, velocity: { x: attack.vx, y: attack.vy }, travelled: 0, struck: new Set() });
    }
  }

  update(deltaMs: number): void {
    this.removeWhere((flying) => this.advance(flying, deltaMs / 1000));
  }

  clearInside(area: { contains(x: number, y: number): boolean }): void {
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
    if (["bomb", "rock", "flask", "axe"].includes(attack.look)) view.rotation += 4 * seconds;
    else if (["bolt", "feather", "ray", "arrow", "sound", "orb"].includes(attack.look)) view.setRotation(Math.atan2(velocity.y, velocity.x));
    flying.travelled += Math.hypot(velocity.x, velocity.y) * seconds;

    const reach = RADIUS[attack.look];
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
    explosion(this.scene, centre, attack.blastRadius);
  }
}
