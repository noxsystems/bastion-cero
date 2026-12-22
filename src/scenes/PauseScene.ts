import { GameScene } from "../systems/GameScene.ts";
import { audio } from "../systems/Audio.ts";
import { closeOver, heading, Menu, onKey, onMenuKey, openOver, veil } from "../systems/ui.ts";

export class PauseScene extends GameScene {
  menu!: Menu;

  constructor() {
    super("pause");
  }

  create({ from }: { from: string }): void {
    veil(this, 0.7);
    audio.duck(true);
    this.events.once("shutdown", () => audio.duck(false));
    heading(this, 320, 96, "Pausa");
    const leave = (next: string) => {
      this.scene.stop(from);
      this.scene.start(next);
    };
    this.menu = new Menu(this, 320, 150, [
      { text: "CONTINUAR", run: () => closeOver(this, from) },
      { text: "CONTROLES", run: () => openOver(this, "pause", "controls") },
      { text: "AJUSTES", run: () => openOver(this, "pause", "settings") },
      { text: "REINICIAR", run: () => leave("play") },
      { text: "SALIR AL INICIO", run: () => leave("title") },
    ]);
    onMenuKey(this, (action) => {
      if (action === "back") closeOver(this, from);
      else this.menu.handle(action);
    });
    onKey(this, (event) => {
      if (event.code === "KeyP" && !event.repeat) closeOver(this, from);
    });
  }
}
