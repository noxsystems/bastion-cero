import { ART_SCALE } from "../core/art.ts";
import Phaser from "phaser";
import { GameScene } from "../systems/GameScene.ts";
import { audio } from "../systems/Audio.ts";
import { Backdrop } from "../systems/Backdrop.ts";
import { hint } from "../systems/device.ts";
import { Level } from "../systems/Level.ts";
import { heading, INK, label, Menu, onMenuKey, openOver } from "../systems/ui.ts";

const FLOOR = [...Array<string>(11).fill(".".repeat(20)), "#".repeat(20)];
const FEET = 352;

export class TitleScene extends GameScene {
  menu!: Menu;
  private backdrop!: Backdrop;
  private drone!: Phaser.GameObjects.Sprite;
  private travelled = 0;

  constructor() {
    super("title");
  }

  create(): void {
    this.travelled = 0;
    audio.playSong("title");
    audio.duck(false);
    this.backdrop = new Backdrop(this);
    // The gear sun is the last letter of the title.
    this.backdrop.sun?.setPosition(372, 122).setDepth(10);
    new Level(this, FLOOR);
    this.cameras.main.setScroll(0, 24);
    heading(this, 320, 52, "Bastión", 72);
    heading(this, 288, 118, "Cer", 72);

    const stand = (x: number, id: string) => this.add.sprite(x, FEET, id, 0).setScale(ART_SCALE).setOrigin(0.5, 1).setFlipX(true);
    stand(478, "magda-moves");
    stand(530, "sunrev-moves");
    stand(584, "sibila-moves");
    this.drone = stand(606, "sibila-drone");

    this.menu = new Menu(this, 320, 196, [
      { text: "JUGAR", run: () => this.scene.start("select") },
      { text: "CONTROLES", run: () => openOver(this, "title", "controls") },
      { text: "RANKING", run: () => openOver(this, "title", "ranking") },
      { text: "AJUSTES", run: () => openOver(this, "title", "settings") },
    ]);
    label(this, 320, 332, hint("Flechas para elegir, Enter para confirmar", "Toca una opción"), { origin: 0.5, color: INK.ash });
    onMenuKey(this, (action) => this.menu.handle(action));
  }

  override update(time: number, delta: number): void {
    this.travelled += delta * 0.03;
    this.backdrop.update(this.travelled);
    this.drone.setY(FEET - 66 + Math.round(Math.sin(time / 260) * 2)).setFrame(Math.floor(time / 400) % 2);
  }
}
