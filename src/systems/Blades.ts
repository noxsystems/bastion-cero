import type Phaser from "phaser";
import { ART_DETAIL, ART_SCALE } from "../core/art.ts";
import { bladesAt } from "../core/blades.ts";
import { TILE } from "../core/level.ts";
import type { Level } from "./Level.ts";

const HEIGHT = 30;

/** Blades that come out of the floor, all at once. */
export class Blades {
  private clock = 0;
  private readonly level: Level;
  private readonly traps: { x: number; blade: Phaser.GameObjects.Image; slot: Phaser.GameObjects.Rectangle; floor: number }[];

  constructor(scene: Phaser.Scene, level: Level) {
    this.level = level;
    this.traps = level.find("!").map(({ x, y }) => ({
      x,
      floor: y,
      blade: scene.add.image(x, y, "blade").setScale(ART_SCALE).setOrigin(0.5, 0),
      // The slot is always there, so the place is known before the first warning.
      slot: scene.add.rectangle(x, y, TILE - 2, 4, 0x1a141c).setOrigin(0.5, 0.5),
    }));
    this.update(0);
  }

  get state(): ReturnType<typeof bladesAt> {
    return bladesAt(this.clock);
  }

  update(deltaMs: number): void {
    this.clock += deltaMs;
    const { mode, height } = this.state;
    const shown = Math.round(height * HEIGHT);
    const shake = mode === "warn" ? (Math.floor(this.clock / 50) % 2) * 2 - 1 : 0;
    const glow = mode === "warn" && Math.floor(this.clock / 100) % 2 === 0 ? 0xffd070 : 0xff5a2c;
    for (const { x, floor, blade, slot } of this.traps) {
      blade.setVisible(shown > 0).setPosition(x + shake, floor - shown).setCrop(0, 0, TILE * ART_DETAIL, shown * ART_DETAIL);
      slot.setFillStyle(mode === "warn" ? glow : 0x1a141c);
    }
  }

  /** Whether that point touches a blade that is out. */
  hurt(x: number, y: number): boolean {
    return this.state.mode === "out" && this.level.rows[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] === "!";
  }
}
