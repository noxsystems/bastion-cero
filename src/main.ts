import Phaser from "phaser";
import { audio } from "./systems/Audio.ts";
import { VIEW, ZOOM } from "./systems/GameScene.ts";
import { TOUCH } from "./systems/device.ts";
import { loadSettings } from "./systems/Records.ts";
import { addGamepads } from "./systems/Gamepads.ts";
import { addTouchControls } from "./systems/Touch.ts";
import { AchievementsScene } from "./scenes/AchievementsScene.ts";
import { BootScene } from "./scenes/BootScene.ts";
import { ControlsScene } from "./scenes/ControlsScene.ts";
import { PauseScene } from "./scenes/PauseScene.ts";
import { PlayScene } from "./scenes/PlayScene.ts";
import { RankingScene } from "./scenes/RankingScene.ts";
import { ResultScene } from "./scenes/ResultScene.ts";
import { SelectScene } from "./scenes/SelectScene.ts";
import { SettingsScene } from "./scenes/SettingsScene.ts";
import { StoryScene } from "./scenes/StoryScene.ts";
import { TitleScene } from "./scenes/TitleScene.ts";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: VIEW.width * ZOOM,
  height: VIEW.height * ZOOM,
  smoothPixelArt: true,
  backgroundColor: "#4a3f58",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, fullscreenTarget: document.body },
  physics: { default: "arcade", arcade: { gravity: { x: 0, y: 1100 } } },
  // Later scenes are drawn on top.
  scene: [BootScene, TitleScene, SelectScene, PlayScene, StoryScene, ResultScene, PauseScene, ControlsScene, SettingsScene, RankingScene, AchievementsScene],
});

addTouchControls(game);
addGamepads(game);
// Phones that cannot lock the screen show a notice when upright.
if (TOUCH) game.scale.on("enterfullscreen", () => void lockLandscape());

async function lockLandscape(): Promise<void> {
  const orientation = screen.orientation as ScreenOrientation & { lock?(to: string): Promise<void> };
  await orientation.lock?.("landscape").catch(() => undefined);
}

/** Browsers fill the screen only after a key or a click, and Escape does not count as one. */
function restoreFullscreen(event: Event): void {
  if (event instanceof KeyboardEvent && event.code === "Escape") return;
  window.removeEventListener("keydown", restoreFullscreen);
  window.removeEventListener("pointerup", restoreFullscreen);
  if (loadSettings().fullscreen && game.device.fullscreen.available && !game.scale.isFullscreen) game.scale.startFullscreen();
}
window.addEventListener("keydown", restoreFullscreen);
window.addEventListener("pointerup", restoreFullscreen);

// For the browser checks only; absent from production builds.
if (import.meta.env.DEV) {
  Object.assign(window, { bastion: game, bastionAudio: audio });
  game.registry.set("testLevel", new URLSearchParams(location.search).get("level") === "test");
}
