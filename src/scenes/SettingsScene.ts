import { turnVolume, VOLUME_STEPS, type Volume } from "../core/settings.ts";
import { audio } from "../systems/Audio.ts";
import { hint } from "../systems/device.ts";
import { GameScene } from "../systems/GameScene.ts";
import { loadSettings, saveSettings } from "../systems/Records.ts";
import { closeOver, heading, INK, label, Menu, onMenuKey, SOUND_OPTION, veil, type MenuOption } from "../systems/ui.ts";

/** Sound, screen and motion. Every change is heard or seen at once, and saved. */
export class SettingsScene extends GameScene {
  menu!: Menu;

  constructor() {
    super("settings");
  }

  create({ from }: { from: string }): void {
    veil(this, 1);
    heading(this, 320, 60, "Ajustes");
    this.menu = new Menu(this, 320, 120, [
      SOUND_OPTION,
      volume("MÚSICA", "music"),
      volume("EFECTOS", "effects"),
      // The iPhone fills the screen only when the game is installed.
      ...(this.sys.game.device.fullscreen.available ? [this.fullscreenOption()] : []),
      {
        text: () => `TEMBLOR: ${loadSettings().shake ? "SÍ" : "NO"}`,
        run: () => {
          const settings = loadSettings();
          saveSettings({ ...settings, shake: !settings.shake });
        },
      },
      { text: "VOLVER", run: () => closeOver(this, from) },
    ]);
    label(this, 320, 300, hint("Izquierda y derecha cambian el volumen", "Toca un volumen para cambiarlo"), { origin: 0.5, color: INK.ash });
    onMenuKey(this, (action) => {
      if (action === "back") closeOver(this, from);
      else this.menu.handle(action);
    });
  }

  private fullscreenOption(): MenuOption {
    return {
      text: () => `PANTALLA COMPLETA: ${this.scale.isFullscreen ? "SÍ" : "NO"}`,
      run: () => {
        saveSettings({ ...loadSettings(), fullscreen: !this.scale.isFullscreen });
        this.scale.toggleFullscreen();
      },
    };
  }
}

/** Left and right turn it. Confirming goes up, and from the top back to silence, for the mouse. */
function volume(name: string, which: Volume): MenuOption {
  const turn = (step: 1 | -1) => audio.apply(turnVolume(loadSettings(), which, step));
  return {
    text: () => `${name}: ${loadSettings()[which]}`,
    run: () => (loadSettings()[which] < VOLUME_STEPS ? turn(1) : audio.apply({ ...loadSettings(), [which]: 0 })),
    turn,
  };
}
