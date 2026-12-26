import type Phaser from "phaser";
import { ART_DETAIL, ART_SCALE } from "../core/art.ts";
import type { Point } from "../core/vitals.ts";
import { audio } from "./Audio.ts";
import { VIEW } from "./GameScene.ts";
import { label } from "./ui.ts";

const IMAGES = [
  ...["spread", "laser", "flame", "rocket", "speed", "shield", "life", "card"].map((name) => `relic-${name}`),
  ...["normal", "spread", "laser", "flame", "rocket", "slash"].map((name) => `shot-${name}`),
  ...["bolt", "feather", "bomb", "rock", "wave", "ray", "flask", "arrow", "sound", "axe", "hand", "icicle", "ember", "puddle", "sphere", "orb", "swipe",
    "skull", "snowball", "gear", "bell", "venom", "spear", "comet", "spine", "frostspike", "pillar"].map((name) => `attack-${name}`),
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

/** Tints the whole view for a moment, without hiding it. */
export function tintView(scene: Phaser.Scene, color: number): void {
  const view = scene.add.rectangle(0, 0, VIEW.width, VIEW.height, color, 0.35).setOrigin(0).setScrollFactor(0).setDepth(9);
  scene.tweens.add({ targets: view, alpha: 0, duration: 250, onComplete: () => view.destroy() });
}

/** Small flash where a shot lands. */
export function spark(scene: Phaser.Scene, { x, y }: Point): void {
  audio.play("hit");
  play(scene, x, y, 0.35, 2);
}

/** Pieces of a stone that fall and fade. */
export function rubble(scene: Phaser.Scene, { x, y }: Point): void {
  audio.play("crumble");
  for (let i = 0; i < 8; i++) {
    const [side, low] = [(i % 4) - 1.5, Math.floor(i / 4)];
    const piece = scene.add.rectangle(x + side * 8, y + low * 12 - 6, 7 - (i % 3), 6, i % 2 ? 0x6b5a5e : 0x4a3f48).setStrokeStyle(1, 0x1c1620);
    scene.tweens.add({ targets: piece, x: x + side * 26, angle: side * 160, duration: 620 });
    scene.tweens.add({ targets: piece, y: y + 46 + low * 10, alpha: 0, duration: 620, ease: "Back.easeIn", onComplete: () => piece.destroy() });
  }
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
