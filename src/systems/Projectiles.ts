import type Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import type { Point } from "../core/vitals.ts";
import type { Shot, Weapon } from "../core/weapons.ts";
import { explosion, spark } from "./effects.ts";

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
  readonly view: Phaser.GameObjects.Image;
  readonly shot: Shot;
  readonly struck: Set<Target>;
  readonly radius: number;
  velocity: Point;
  travelled: number;
}

/** Hit radius of each shot, whatever its picture measures. */
const RADIUS: Record<Weapon, number> = { normal: 5, spread: 5, laser: 12, flame: 10, rocket: 8 };
const SLASH_RADIUS = 14;

const OFF_SCREEN = 40;
/** Farthest that a shot can be inside a wall: the weapon, and what the fastest one flies in a frame. */
const DEEPEST = 56;
const STEP = 4;
const HOMING_RANGE = 220;
const TURN_PER_SECOND = 5;

export class Projectiles {
  private readonly active: Projectile[] = [];

  private readonly scene: Phaser.Scene;
  private readonly targets: () => readonly Target[];
  private readonly isWall: (x: number, y: number) => boolean;
  private readonly onWall: (at: Point, blastRadius: number) => void;

  constructor(
    scene: Phaser.Scene,
    targets: () => readonly Target[],
    isWall: (x: number, y: number) => boolean,
    /** Told what ends on a wall: where, and how far it explodes. */
    onWall: (at: Point, blastRadius: number) => void,
  ) {
    this.scene = scene;
    this.targets = targets;
    this.isWall = isWall;
    this.onWall = onWall;
  }

  get count(): number {
    return this.active.length;
  }

  launch(origin: Point, weapon: Weapon, shots: readonly Shot[]): void {
    for (const shot of shots) {
      // The sword is the only plain weapon that cuts through.
      const slash = weapon === "normal" && shot.pierces;
      const view = this.scene.add
        .image(origin.x, origin.y, slash ? "shot-slash" : `shot-${weapon}`)
        .setScale(ART_SCALE)
        .setRotation(Math.atan2(shot.velocity.y, shot.velocity.x));
      const radius = slash ? SLASH_RADIUS : RADIUS[weapon];
      this.active.push({ view, shot, radius, velocity: shot.velocity, travelled: 0, struck: new Set() });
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
    const { view, shot, struck, radius } = projectile;
    if (shot.homing) this.steer(projectile, seconds);
    const { x, y } = projectile.velocity;
    view.setPosition(view.x + x * seconds, view.y + y * seconds).setRotation(Math.atan2(y, x));
    projectile.travelled += Math.hypot(x, y) * seconds;

    for (const target of this.targets()) {
      if (!target.alive || struck.has(target) || !touches(view, radius, target)) continue;
      struck.add(target);
      if (shot.blastRadius > 0) this.explode(view, shot);
      else {
        target.damage(shot.damage);
        spark(this.scene, view);
      }
      if (!shot.pierces) return true;
    }
    if (this.isWall(view.x, view.y)) {
      if (shot.blastRadius > 0) this.explode(view, shot);
      else spark(this.scene, view);
      this.onWall(this.entry(view, projectile.velocity), shot.blastRadius);
      return true;
    }
    const screen = this.scene.cameras.main.worldView;
    if (view.x < screen.left - OFF_SCREEN || view.x > screen.right + OFF_SCREEN) return true;
    // Short attacks fade out instead of vanishing.
    view.setAlpha(Math.min(1, 2.5 * (1 - projectile.travelled / shot.range)));
    return projectile.travelled >= shot.range;
  }

  /** Where a shot went into the wall. Someone against it shoots from inside, past the first stone. */
  private entry({ x, y }: Point, velocity: Point): Point {
    const speed = Math.hypot(velocity.x, velocity.y) || 1;
    const back = { x: (-velocity.x / speed) * STEP, y: (-velocity.y / speed) * STEP };
    let at = { x, y };
    for (let walked = 0; walked < DEEPEST && this.isWall(at.x + back.x, at.y + back.y); walked += STEP) at = { x: at.x + back.x, y: at.y + back.y };
    return at;
  }

  private explode(centre: Point, shot: Shot): void {
    for (const target of this.targets())
      if (target.alive && touches(centre, shot.blastRadius, target)) target.damage(shot.damage);
    explosion(this.scene, centre, shot.blastRadius);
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
