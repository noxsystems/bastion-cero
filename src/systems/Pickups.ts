import type Phaser from "phaser";
import type { Point } from "../core/vitals.ts";
import type { SpecialWeapon } from "../core/arsenal.ts";
import type { Level } from "./Level.ts";

export type PowerUp = SpecialWeapon | "speed" | "shield" | "life";

/** Map symbol, name shown when taken, and colour of the glow. */
const POWER_UPS: Record<string, { kind: PowerUp; name: string; glow: number }> = {
  S: { kind: "spread", name: "DISPARO MULTIPLE", glow: 0xff7a3c },
  L: { kind: "laser", name: "LASER", glow: 0x5cc8ff },
  F: { kind: "flame", name: "LANZALLAMAS", glow: 0xff9a3c },
  R: { kind: "rocket", name: "LANZACOHETES", glow: 0xd8b070 },
  V: { kind: "speed", name: "VELOCIDAD", glow: 0x6fe08a },
  D: { kind: "shield", name: "PROTECCION", glow: 0x6fa8ff },
  U: { kind: "life", name: "VIDA EXTRA", glow: 0xff5a6a },
};

interface Pickup extends Point {
  readonly kind: PowerUp;
  readonly name: string;
  readonly view: Phaser.GameObjects.Container;
}

export class Pickups {
  private left: Pickup[];

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, level: Level) {
    this.scene = scene;
    this.left = Object.entries(POWER_UPS).flatMap(([symbol, { kind, name, glow }]) =>
      level.find(symbol).map(({ x, y: feet }) => {
        const y = feet - 16;
        const halo = scene.add.circle(0, 0, 19, glow, 0.28);
        const view = scene.add.container(x, y - 4, [halo, scene.add.image(0, 0, `relic-${kind}`)]);
        scene.tweens.add({ targets: view, y: y - 10, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
        scene.tweens.add({ targets: halo, scale: 1.25, alpha: 0.12, duration: 700, yoyo: true, repeat: -1 });
        return { x, y, kind, name, view };
      }),
    );
  }

  collect(feet: Point, take: (kind: PowerUp) => void): void {
    this.left = this.left.filter((pickup) => {
      if (Math.abs(pickup.x - feet.x) >= 24 || Math.abs(pickup.y - (feet.y - 16)) >= 32) return true;
      this.scene.tweens.killTweensOf([pickup.view, ...pickup.view.list]);
      pickup.view.destroy();
      this.announce(pickup);
      take(pickup.kind);
      return false;
    });
  }

  private announce({ x, y, name }: Pickup): void {
    const style = { fontFamily: "monospace", fontSize: "12px", color: "#ffe9b8", stroke: "#1c1a20", strokeThickness: 3 };
    const label = this.scene.add.text(x, y - 34, name, style).setOrigin(0.5);
    this.scene.tweens.add({ targets: label, y: y - 64, alpha: 0, delay: 350, duration: 700, onComplete: () => label.destroy() });
  }
}
