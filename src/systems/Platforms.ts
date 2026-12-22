import Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import { carry, PLATFORM, platformAt, railsOf, type Rail } from "../core/platforms.ts";
import type { Point } from "../core/vitals.ts";
import type { Level } from "./Level.ts";

const THICKNESS = 24;
const RAIL_COLOR = 0x1c1620;

interface Platform {
  readonly rail: Rail;
  readonly view: Phaser.GameObjects.Image;
  at: Point;
}

/** A hero that platforms can carry. */
interface Rider {
  readonly body: Phaser.Physics.Arcade.Body;
  /** Falling through on purpose. */
  readonly dropping: boolean;
  on: Platform | undefined;
}

/** Platforms that go back and forth, and the heroes on them. They move with the physics, so they stop with it. */
export class Platforms {
  readonly all: Platform[];
  private clock = 0;
  private drawn: { view: Phaser.GameObjects.Image; at: Point }[] = [];
  private readonly level: Level;
  private readonly riders: Rider[];

  constructor(scene: Phaser.Scene, level: Level, riders: readonly Pick<Rider, "body" | "dropping">[]) {
    this.level = level;
    this.riders = riders.map((rider) => ({ body: rider.body, get dropping() { return rider.dropping; }, on: undefined }));
    this.all = railsOf(level.rows).map((rail) => {
      const [x, y] = [PLATFORM.width / 2, THICKNESS / 2];
      scene.add.line(0, 0, rail.from.x + x, rail.from.y + y, rail.to.x + x, rail.to.y + y, RAIL_COLOR, 0.7).setOrigin(0).setLineWidth(2);
      for (const end of [rail.from, rail.to]) scene.add.circle(end.x + x, end.y + y, 5, RAIL_COLOR, 0.9);
      const at = platformAt(rail, 0);
      return { rail, at, view: scene.add.image(at.x, at.y, "platform").setScale(ART_SCALE).setOrigin(0) };
    });
    if (this.all.length > 0) scene.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.step, this);
  }

  /** Whether the first hero is on one, for the browser checks. */
  get riding(): boolean {
    return this.riders[0]?.on !== undefined;
  }

  carries(body: Phaser.Physics.Arcade.Body): boolean {
    return this.riders.some((rider) => rider.body === body && rider.on !== undefined);
  }

  /** One frame behind the bodies, like the hero, so both are seen together. */
  draw(): void {
    for (const { view, at } of this.drawn) view.setPosition(at.x, at.y);
    this.drawn = this.all.map(({ view, at }) => ({ view, at }));
  }

  private step(seconds: number): void {
    this.clock += seconds * 1000;
    const before = this.all.map(({ at }) => at);
    for (const platform of this.all) platform.at = platformAt(platform.rail, this.clock);
    for (const rider of this.riders) this.carry(rider, before);
  }

  /** `before` is where each platform was a step ago. */
  private carry(rider: Rider, before: readonly Point[]): void {
    const { body, on: last } = rider;
    rider.on = undefined;
    if (rider.dropping) return;
    const [width, height] = [body.width, body.height];
    // The flags last the whole frame, and a slow one has several steps: `blocked` may be left from `hold`.
    // Firm floor also stops the fall in this very step.
    const onFloor = body.blocked.down && body.velocity.y === 0;
    const feet = {
      x: body.x + width / 2, y: body.bottom, fromY: body.prev.y + height, vy: body.velocity.y,
      width, height, onFloor,
    };
    for (const [i, platform] of this.all.entries()) {
      const from = before[i]!;
      const place = carry({ ...feet, riding: platform === last && Math.abs(feet.fromY - from.y) < 1 }, from, platform.at, this.level);
      if (place) return this.hold(rider, platform, place);
    }
  }

  private hold(rider: Rider, platform: Platform, { x, y }: Point): void {
    const { body } = rider;
    const { left, right } = body.world.bounds;
    rider.on = platform;
    body.position.set(Math.max(left, Math.min(right - body.width, x - body.width / 2)), y - body.height);
    body.updateCenter();
    body.velocity.y = 0;
    body.blocked.down = true;
    body.blocked.none = false;
  }
}
