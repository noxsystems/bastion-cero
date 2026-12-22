import type Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import type { Facing } from "../core/aim.ts";
import type { HeroSheet } from "../core/poses.ts";
import sprites from "../generated/sprites.json";

const FELT = 0x1a141e;
const EDGE = 0x5a4a62;
const BAND = 0xff9a3c;
/** The brim rests this much under the top of the head. */
const SUNK = 4;
/** An arm or a sword over the head is not the head. */
const RAISED = 6;

/** The top hat of the secret code. */
export class Hat {
  readonly view: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.view = scene.add.graphics();
    this.view.fillStyle(EDGE).fillRect(-7, -14, 14, 13).fillRect(-11, -3, 22, 4);
    this.view.fillStyle(FELT).fillRect(-6, -13, 12, 12).fillRect(-10, -2, 20, 2);
    this.view.fillStyle(BAND).fillRect(-6, -5, 12, 2);
  }

  /** `feet` is where the bottom of the picture is drawn. */
  wear(id: HeroSheet, frame: number, x: number, feet: number, facing: Facing): void {
    const { heads, anchorX, frameHeight } = sprites[id];
    const standing = heads[0];
    const drawn = heads[frame];
    if (!standing || !drawn) return;
    const head = drawn.y < standing.y - RAISED ? standing : drawn;
    this.view.setPosition(x + (head.x - anchorX) * ART_SCALE * facing, feet - (frameHeight - head.y) * ART_SCALE + SUNK);
  }
}
