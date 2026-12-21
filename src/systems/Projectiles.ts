import type Phaser from "phaser";
import type { Point } from "../core/vitals.ts";
import type { Shot, Weapon } from "../core/weapons.ts";

/** `x`, `y` is the centre. */
export interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

/** Anything the player can shoot. */
export interface Target extends Box {
  readonly alive: boolean;
  damage(amount: number): void;
}

interface Projectile {
  readonly view: Phaser.GameObjects.Rectangle;
  readonly shot: Shot;
  readonly struck: Set<Target>;
  velocity: Point;
  travelled: number;
}

interface Look {
  readonly width: number;
  readonly height: number;
  readonly color: number;
}

const LOOKS: Record<Weapon, Look> = {
  normal: { width: 10, height: 4, color: 0xf2b63d },
  spread: { width: 7, height: 7, color: 0xd9482b },
  laser: { width: 34, height: 4, color: 0x2fa7d6 },
  flame: { width: 16, height: 16, color: 0xe8762c },
  rocket: { width: 18, height: 8, color: 0x5d6470 },
};

const HOMING_RANGE = 220;
const TURN_PER_SECOND = 5;

export class Projectiles {
  private readonly active: Projectile[] = [];

  private readonly scene: Phaser.Scene;
  private readonly targets: () => readonly Target[];
  private readonly isWall: (x: number, y: number) => boolean;

  constructor(
    scene: Phaser.Scene,
    targets: () => readonly Target[],
    isWall: (x: number, y: number) => boolean,
  ) {
    this.scene = scene;
    this.targets = targets;
    this.isWall = isWall;
  }

  get count(): number {
    return this.active.length;
  }

  launch(origin: Point, weapon: Weapon, shots: readonly Shot[]): void {
    const look = LOOKS[weapon];
    for (const shot of shots) {
      const view = this.scene.add.rectangle(origin.x, origin.y, look.width, look.height, look.color);
      this.active.push({ view, shot, velocity: shot.velocity, travelled: 0, struck: new Set() });
    }
  }

  update(deltaMs: number): void {
    const seconds = deltaMs / 1000;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const projectile = this.active[i];
      if (projectile && this.advance(projectile, seconds)) {
        projectile.view.destroy();
        this.active.splice(i, 1);
      }
    }
  }

  /** Moves one projectile; true when it is spent. */
  private advance(projectile: Projectile, seconds: number): boolean {
    const { view, shot, struck } = projectile;
    if (shot.homing) this.steer(projectile, seconds);
    const { x, y } = projectile.velocity;
    view.setPosition(view.x + x * seconds, view.y + y * seconds).setRotation(Math.atan2(y, x));
    projectile.travelled += Math.hypot(x, y) * seconds;

    const reach = Math.max(view.width, view.height) / 2;
    for (const target of this.targets()) {
      if (!target.alive || struck.has(target) || !touches(view, reach, target)) continue;
      struck.add(target);
      if (shot.blastRadius > 0) this.explode(view, shot);
      else target.damage(shot.damage);
      if (!shot.pierces) return true;
    }
    if (this.isWall(view.x, view.y)) {
      if (shot.blastRadius > 0) this.explode(view, shot);
      return true;
    }
    return projectile.travelled >= shot.range;
  }

  private explode(centre: Point, shot: Shot): void {
    for (const target of this.targets())
      if (target.alive && touches(centre, shot.blastRadius, target)) target.damage(shot.damage);
    const blast = this.scene.add.circle(centre.x, centre.y, shot.blastRadius, 0xf2b63d, 0.7);
    this.scene.tweens.add({ targets: blast, alpha: 0, scale: 1.2, duration: 220, onComplete: () => blast.destroy() });
  }

  private steer(projectile: Projectile, seconds: number): void {
    const { view, velocity } = projectile;
    let nearest: Target | undefined;
    let best = HOMING_RANGE;
    for (const target of this.targets()) {
      const distance = Math.hypot(target.x - view.x, target.y - view.y);
      if (target.alive && !projectile.struck.has(target) && distance < best) [nearest, best] = [target, distance];
    }
    if (!nearest) return;
    const current = Math.atan2(velocity.y, velocity.x);
    const wanted = Math.atan2(nearest.y - view.y, nearest.x - view.x);
    const difference = Math.atan2(Math.sin(wanted - current), Math.cos(wanted - current));
    const limit = TURN_PER_SECOND * seconds;
    const angle = current + Math.max(-limit, Math.min(limit, difference));
    const speed = Math.hypot(velocity.x, velocity.y);
    projectile.velocity = { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
  }
}

/** Circle against the target's box. */
export function touches(centre: Point, radius: number, target: Box): boolean {
  const dx = Math.max(Math.abs(centre.x - target.x) - target.width / 2, 0);
  const dy = Math.max(Math.abs(centre.y - target.y) - target.height / 2, 0);
  return dx * dx + dy * dy <= radius * radius;
}
