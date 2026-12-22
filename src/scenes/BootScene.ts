import { GameScene } from "../systems/GameScene.ts";
import { Backdrop } from "../systems/Backdrop.ts";
import { preloadEffects } from "../systems/effects.ts";
import { HeroView } from "../systems/HeroView.ts";
import { Level } from "../systems/Level.ts";
import { loadFonts } from "../systems/ui.ts";

/** Loads everything once, so no later screen waits. */
export class BootScene extends GameScene {
  constructor() {
    super("boot");
  }

  preload(): void {
    const bar = this.add.rectangle(220, 180, 200, 6, 0xff9a3c).setOrigin(0, 0.5).setScale(0, 1);
    this.load.on("progress", (done: number) => bar.setScale(done, 1));
    HeroView.preload(this);
    Backdrop.preload(this);
    Level.preload(this);
    preloadEffects(this);
  }

  create(): void {
    const next = this.registry.get("testLevel") ? "play" : "title";
    // Without the fonts the game still works with the browser's own.
    loadFonts()
      .catch((error: unknown) => console.warn("The fonts could not be loaded", error))
      .finally(() => this.scene.start(next));
  }
}
