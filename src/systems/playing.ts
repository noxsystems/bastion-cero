import type Phaser from "phaser";

/** Scenes that cover the stage without freezing it. */
const COVERS = ["story", "result"];

/** Whether the heroes can move now: neither a menu nor something over the stage. */
export function isPlaying({ scene }: Phaser.Game): boolean {
  return scene.isActive("play") && !COVERS.some((cover) => scene.isActive(cover));
}
