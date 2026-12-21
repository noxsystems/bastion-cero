import type Phaser from "phaser";
import type { Point } from "../core/vitals.ts";
import type { Weapon } from "../core/weapons.ts";
import type { Level } from "./Level.ts";

export type PowerUp = Exclude<Weapon, "normal"> | "speed" | "shield" | "life";

const POWER_UPS: Record<string, { kind: PowerUp; color: number }> = {
  S: { kind: "spread", color: 0xd9482b },
  L: { kind: "laser", color: 0x2fa7d6 },
  F: { kind: "flame", color: 0xe8762c },
  R: { kind: "rocket", color: 0x5d6470 },
  V: { kind: "speed", color: 0x3f9a5a },
  D: { kind: "shield", color: 0x3557a8 },
  U: { kind: "life", color: 0xb03060 },
};

interface Pickup extends Point {
  readonly kind: PowerUp;
  readonly view: Phaser.GameObjects.Container;
}

export class Pickups {
  private left: Pickup[];

  constructor(scene: Phaser.Scene, level: Level) {
    this.left = Object.entries(POWER_UPS).flatMap(([symbol, { kind, color }]) =>
      level.find(symbol).map(({ x, y: feet }) => {
        const y = feet - 16;
        const label = scene.add.text(0, 0, symbol, { fontFamily: "monospace", fontSize: "14px", color: "#ffffff" });
        const view = scene.add.container(x, y, [scene.add.rectangle(0, 0, 20, 20, color), label.setOrigin(0.5)]);
        return { x, y, kind, view };
      }),
    );
  }

  collect(feet: Point, take: (kind: PowerUp) => void): void {
    this.left = this.left.filter((pickup) => {
      if (Math.abs(pickup.x - feet.x) >= 24 || Math.abs(pickup.y - (feet.y - 16)) >= 32) return true;
      pickup.view.destroy();
      take(pickup.kind);
      return false;
    });
  }
}
