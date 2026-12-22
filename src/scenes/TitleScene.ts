import { ART_SCALE } from "../core/art.ts";
import Phaser from "phaser";
import type { Seats } from "./SelectScene.ts";
import { CODE_LENGTH, followCode } from "../core/konami.ts";
import { achieve } from "../systems/achieve.ts";
import { GameScene } from "../systems/GameScene.ts";
import { audio } from "../systems/Audio.ts";
import { Backdrop } from "../systems/Backdrop.ts";
import { hint, TOUCH } from "../systems/device.ts";
import { Hat } from "../systems/Hat.ts";
import { Level } from "../systems/Level.ts";
import { heading, INK, label, Menu, onKey, onMenuKey, openOver } from "../systems/ui.ts";

const FLOOR = [...Array<string>(11).fill(".".repeat(20)), "#".repeat(20)];
const FEET = 352;
const STANDING = [{ x: 478, id: "magda-moves" }, { x: 530, id: "sunrev-moves" }, { x: 584, id: "sibila-moves" }] as const;
const SUN_TAPS = 10;

export class TitleScene extends GameScene {
  menu!: Menu;
  private backdrop!: Backdrop;
  private drone!: Phaser.GameObjects.Sprite;
  private travelled = 0;
  /** Keys of the secret code already right. */
  private step = 0;
  private hats: Phaser.GameObjects.Container | undefined;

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
    for (const { x, id } of STANDING) stand(x, id);
    this.showHats();
    this.drone = stand(606, "sibila-drone");

    this.menu = new Menu(this, 320, 180, [
      { text: "JUGAR", run: () => this.scene.start("select", { together: false } satisfies Seats) },
      // A phone has room for one.
      ...(TOUCH ? [] : [{ text: "2 JUGADORES", run: () => this.scene.start("select", { together: true } satisfies Seats) }]),
      { text: "CONTROLES", run: () => openOver(this, "title", "controls") },
      { text: "RANKING", run: () => openOver(this, "title", "ranking") },
      { text: "LOGROS", run: () => openOver(this, "title", "achievements") },
      { text: "AJUSTES", run: () => openOver(this, "title", "settings") },
    ]);
    label(this, 320, 332, hint("Flechas para elegir, Enter para confirmar", "Toca una opción"), { origin: 0.5, color: INK.ash });
    this.listenCode();
    onMenuKey(this, (action) => {
      // The last key of the code must not choose an option too.
      if (this.step < CODE_LENGTH) this.menu.handle(action);
    });
  }

  /** The secret code, or a stubborn finger on the sun for those without arrows. */
  private listenCode(): void {
    this.step = 0;
    let taps = 0;
    onKey(this, ({ code, repeat }) => {
      if (repeat) return;
      this.step = followCode(this.step === CODE_LENGTH ? 0 : this.step, code);
      if (this.step === CODE_LENGTH) this.dressUp();
    });
    this.backdrop.sun?.setInteractive().on("pointerup", () => {
      if (++taps % SUN_TAPS === 0) this.dressUp();
    });
  }

  /** Everybody gets a top hat, and as many lives as a gentleman needs. The code again takes them away. */
  private dressUp(): void {
    const dressed = !this.registry.get("gentleman");
    this.registry.set("gentleman", dressed);
    audio.play(dressed ? "secret" : "move");
    this.hats?.destroy();
    if (dressed) achieve("gentleman");
    this.showHats();
    const banner = label(this, 320, 160, dressed ? "MODO CABALLERO: SOMBRERO Y NUEVE VIDAS" : "SIN SOMBRERO", { origin: 0.5, color: INK.ember });
    this.tweens.add({ targets: banner, alpha: 0, delay: 1800, duration: 500, onComplete: () => banner.destroy() });
  }

  private showHats(): void {
    if (!this.registry.get("gentleman")) return;
    this.hats = this.add.container(0, 0, STANDING.map(({ x, id }) => {
      const hat = new Hat(this);
      hat.wear(id, 0, x, FEET, -1);
      return hat.view;
    }));
  }

  override update(time: number, delta: number): void {
    this.travelled += delta * 0.03;
    this.backdrop.update(this.travelled);
    this.drone.setY(FEET - 66 + Math.round(Math.sin(time / 260) * 2)).setFrame(Math.floor(time / 400) % 2);
  }
}
