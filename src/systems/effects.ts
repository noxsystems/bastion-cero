import type Phaser from "phaser";
import { ART_DETAIL, ART_SCALE } from "../core/art.ts";
import type { Point } from "../core/vitals.ts";
import { audio } from "./Audio.ts";
import { label } from "./ui.ts";

const IMAGES = [
  ...["spread", "laser", "flame", "rocket", "speed", "shield", "life", "card"].map((name) => `relic-${name}`),
  ...["normal", "spread", "laser", "flame", "rocket", "slash"].map((name) => `shot-${name}`),
  ...["bolt", "feather", "bomb", "rock", "wave", "ray", "flask", "arrow", "sound", "axe", "hand", "icicle", "ember", "puddle", "sphere", "orb", "swipe"].map((name) => `attack-${name}`),
  "window",
];
const BLAST = { size: 96, frames: 5, drawnRadius: 42 };

export function preloadEffects(scene: Phaser.Scene): void {
  if (scene.textures.exists("blast")) return;
  for (const name of IMAGES) scene.load.image(name, `effects/${name}.png`);
  scene.load.spritesheet("blast", "effects/blast.png", { frameWidth: BLAST.size * ART_DETAIL, frameHeight: BLAST.size * ART_DETAIL });
}

/** Plays the explosion at the size of the area it damages. */
export function explosion(scene: Phaser.Scene, { x, y }: Point, radius: number): void {
  audio.play("explosion");
  play(scene, x, y, radius / BLAST.drawnRadius, BLAST.frames);
}

/** Small flash where a shot lands. */
export function spark(scene: Phaser.Scene, { x, y }: Point): void {
  audio.play("hit");
  play(scene, x, y, 0.35, 2);
}

/** Words that rise and fade where something happened. */
export function floatText(scene: Phaser.Scene, { x, y }: Point, text: string): void {
  const view = label(scene, x, y, text, { origin: 0.5, color: "#ffe9b8" }).setScrollFactor(1);
  scene.tweens.add({ targets: view, y: y - 30, alpha: 0, delay: 350, duration: 700, onComplete: () => view.destroy() });
}

/** Something that leaves `from` and reaches a moving target. */
export function flyTo(scene: Phaser.Scene, view: Phaser.GameObjects.Image | Phaser.GameObjects.Arc, target: Point, done?: () => void): void {
  const from = { x: view.x, y: view.y };
  scene.tweens.addCounter({
    from: 0, to: 1, duration: 550, ease: "Cubic.easeIn",
    onUpdate: (tween) => {
      const share = tween.getValue() ?? 1;
      view.setPosition(from.x + (target.x - from.x) * share, from.y + (target.y - from.y) * share - 40 * Math.sin(Math.PI * share));
    },
    onComplete: () => {
      view.destroy();
      done?.();
    },
  });
}

function play(scene: Phaser.Scene, x: number, y: number, scale: number, frames: number): void {
  const view = scene.add.image(x, y, "blast", 0).setScale(scale * ART_SCALE);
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
