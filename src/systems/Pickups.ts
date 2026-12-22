import type Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import type { Point } from "../core/vitals.ts";
import type { SpecialWeapon } from "../core/arsenal.ts";
import { floatText } from "./effects.ts";
import type { Level } from "./Level.ts";

export type PowerUp = SpecialWeapon | "speed" | "shield" | "life";

/** Name shown when taken, and colour of the glow. */
interface Relic {
  readonly kind: PowerUp;
  readonly name: string;
  readonly glow: number;
}

/** By their map symbol. */
const POWER_UPS: Record<string, Relic> = {
  S: { kind: "spread", name: "DISPARO MÚLTIPLE", glow: 0xff7a3c },
  L: { kind: "laser", name: "LÁSER", glow: 0x5cc8ff },
  F: { kind: "flame", name: "LANZALLAMAS", glow: 0xff9a3c },
  R: { kind: "rocket", name: "LANZACOHETES", glow: 0xd8b070 },
  V: { kind: "speed", name: "VELOCIDAD", glow: 0x6fe08a },
  D: { kind: "shield", name: "PROTECCIÓN", glow: 0x6fa8ff },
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
    this.left = Object.entries(POWER_UPS).flatMap(([symbol, relic]) => level.find(symbol).map(({ x, y: feet }) => this.place(relic, x, feet - 16)));
  }

  private place({ kind, name, glow }: Relic, x: number, y: number): Pickup {
    const { scene } = this;
    const halo = scene.add.circle(0, 0, 19, glow, 0.28);
    const view = scene.add.container(x, y - 4, [halo, scene.add.image(0, 0, `relic-${kind}`).setScale(ART_SCALE)]);
    scene.tweens.add({ targets: view, y: y - 10, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    scene.tweens.add({ targets: halo, scale: 1.25, alpha: 0.12, duration: 700, yoyo: true, repeat: -1 });
    return { x, y, kind, name, view };
  }

  /** Leaves a relic where a secret was. */
  drop(kind: PowerUp, { x, y }: Point): void {
    const relic = Object.values(POWER_UPS).find((one) => one.kind === kind);
    if (relic) this.left.push(this.place(relic, x, y));
  }

  collect(feet: Point, take: (kind: PowerUp) => void): void {
    this.left = this.left.filter((pickup) => {
      if (Math.abs(pickup.x - feet.x) >= 24 || Math.abs(pickup.y - (feet.y - 16)) >= 32) return true;
      this.scene.tweens.killTweensOf([pickup.view, ...pickup.view.list]);
      pickup.view.destroy();
      floatText(this.scene, { x: pickup.x, y: pickup.y - 44 }, pickup.name);
      take(pickup.kind);
      return false;
    });
  }
}
