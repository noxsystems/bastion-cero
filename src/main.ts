import Phaser from "phaser";
import { PlayScene } from "./scenes/PlayScene.ts";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 640,
  height: 360,
  pixelArt: true,
  backgroundColor: "#d9b27c",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: "arcade", arcade: { gravity: { x: 0, y: 1100 } } },
  scene: [PlayScene],
});

// Lets the browser check read the running game; absent from production builds.
if (import.meta.env.DEV) Object.assign(window, { bastion: game });
