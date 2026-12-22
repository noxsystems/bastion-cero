import Phaser from "phaser";
import type { Point } from "../core/vitals.ts";
import { TOUCH } from "./device.ts";
import { loadSettings } from "./Records.ts";

/** What the player sees, in game pixels. Every position in the game uses them. */
export const VIEW = { width: 640, height: 360 };
/** Canvas pixels per game pixel, so letters and art stay sharp on a large screen. A phone needs fewer. The browser checks run at 1. */
export const ZOOM = Number(import.meta.env.VITE_ZOOM ?? (TOUCH ? 2 : 3));
/** Phaser centres its camera on the canvas, not on the zoomed view. This is the difference. */
const CENTRE = { x: (VIEW.width * (ZOOM - 1)) / 2, y: (VIEW.height * (ZOOM - 1)) / 2 };

/** A scene drawn at the sharp size. `scrollX` and `scrollY` are the top left corner of the view. */
export class GameScene extends Phaser.Scene {
  init(): void {
    this.cameras.main.setOrigin(0).setZoom(ZOOM);
  }

  protected limitCamera(width: number, height: number): void {
    this.cameras.main.setBounds(CENTRE.x, CENTRE.y, width, height);
  }

  /** `raise` leaves the target that many pixels under the middle of the view. */
  protected followWithCamera(target: Phaser.GameObjects.Rectangle, lerp: number, raise: number): void {
    this.cameras.main.startFollow(target, true, lerp, lerp, VIEW.width / 2, VIEW.height / 2 + raise);
  }

  /** Moves the middle of the view to a point. */
  protected panCamera({ x, y }: Point, ms: number): void {
    this.cameras.main.pan(x + CENTRE.x, y + CENTRE.y, ms, "Sine.easeOut");
  }
}

/** Shakes the view by a part of its size. Phaser counts the zoom twice: in the canvas and in the camera. */
export function shake(scene: Phaser.Scene, ms: number, amount: number): void {
  if (loadSettings().shake) scene.cameras.main.shake(ms, amount / ZOOM ** 2);
}
