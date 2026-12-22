import Phaser from "phaser";
import { audio } from "./systems/Audio.ts";
import { BootScene } from "./scenes/BootScene.ts";
import { ControlsScene } from "./scenes/ControlsScene.ts";
import { PauseScene } from "./scenes/PauseScene.ts";
import { PlayScene } from "./scenes/PlayScene.ts";
import { RankingScene } from "./scenes/RankingScene.ts";
import { ResultScene } from "./scenes/ResultScene.ts";
import { SelectScene } from "./scenes/SelectScene.ts";
import { TitleScene } from "./scenes/TitleScene.ts";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 640,
  height: 360,
  pixelArt: true,
  backgroundColor: "#4a3f58",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: "arcade", arcade: { gravity: { x: 0, y: 1100 } } },
  // Later scenes are drawn on top.
  scene: [BootScene, TitleScene, SelectScene, PlayScene, ResultScene, PauseScene, ControlsScene, RankingScene],
});

// For the browser checks only; absent from production builds.
if (import.meta.env.DEV) {
  Object.assign(window, { bastion: game, bastionAudio: audio });
  game.registry.set("testLevel", new URLSearchParams(location.search).get("level") === "test");
}
