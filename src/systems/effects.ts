import type Phaser from "phaser";
import type { Point } from "../core/vitals.ts";

const IMAGES = [
  ...["spread", "laser", "flame", "rocket", "speed", "shield", "life"].map((name) => `relic-${name}`),
  ...["normal", "spread", "laser", "flame", "rocket", "slash"].map((name) => `shot-${name}`),
  ...["bolt", "feather", "bomb", "rock", "wave"].map((name) => `attack-${name}`),
];
const BLAST = { size: 96, frames: 5, drawnRadius: 42 };

export function preloadEffects(scene: Phaser.Scene): void {
  if (scene.textures.exists("blast")) return;
  for (const name of IMAGES) scene.load.image(name, `effects/${name}.png`);
  scene.load.spritesheet("blast", "effects/blast.png", { frameWidth: BLAST.size, frameHeight: BLAST.size });
}

/** Plays the explosion at the size of the area it damages. */
export function explosion(scene: Phaser.Scene, { x, y }: Point, radius: number): void {
  play(scene, x, y, radius / BLAST.drawnRadius, BLAST.frames);
}

/** Small flash where a shot lands. */
export function spark(scene: Phaser.Scene, { x, y }: Point): void {
  play(scene, x, y, 0.35, 2);
}

function play(scene: Phaser.Scene, x: number, y: number, scale: number, frames: number): void {
  const view = scene.add.image(x, y, "blast", 0).setScale(scale);
  let frame = 0;
  scene.time.addEvent({
    delay: 55,
    repeat: frames - 1,
    callback: () => {
      frame++;
      if (frame < frames) view.setFrame(frame);
      else view.destroy();
    },
  });
}
