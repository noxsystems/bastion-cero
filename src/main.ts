import Phaser from "phaser";
import { PlayScene } from "./scenes/PlayScene.ts";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 640,
  height: 360,
  pixelArt: true,
  backgroundColor: "#4a3f58",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: "arcade", arcade: { gravity: { x: 0, y: 1100 } } },
  scene: [PlayScene],
});

// For the browser checks only; absent from production builds.
if (import.meta.env.DEV) {
  Object.assign(window, { bastion: game });
  game.registry.set("testLevel", new URLSearchParams(location.search).get("level") === "test");
}
