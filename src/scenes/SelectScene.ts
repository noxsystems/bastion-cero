import Phaser from "phaser";
import { HERO_STATS } from "../core/heroes.ts";
import { HEROES, type Hero } from "../core/weapons.ts";
import { Backdrop } from "../systems/Backdrop.ts";
import { heading, INK, label, onMenuKey, veil } from "../systems/ui.ts";

const COLUMNS = [120, 320, 520];
const FEET = 200;
const TOP = { health: 5, speed: 225 };

export class SelectScene extends Phaser.Scene {
  /** Remembered between runs. */
  hero: Hero = HEROES[0];
  private views: Phaser.GameObjects.Sprite[] = [];
  private names: Phaser.GameObjects.Text[] = [];
  private bars!: Phaser.GameObjects.Graphics;
  private weapon!: Phaser.GameObjects.Text;
  private ability!: Phaser.GameObjects.Text;
  private about!: Phaser.GameObjects.Text;

  constructor() {
    super("select");
  }

  create(): void {
    new Backdrop(this);
    veil(this, 0.55);
    heading(this, 320, 28, "¿Quién entra?", 24);
    this.add.rectangle(0, FEET, 640, 3, 0xd8b88c).setOrigin(0);
    this.add.rectangle(0, FEET + 3, 640, 360 - FEET, 0x1c1620).setOrigin(0);

    this.views = HEROES.map((hero, i) =>
      this.add
        .sprite(COLUMNS[i] ?? 0, FEET, `${hero}-moves`, 0)
        .setOrigin(0.5, 1)
        .setScale(2)
        .setInteractive({ useHandCursor: true })
        .on("pointerover", () => this.choose(hero))
        .on("pointerup", () => this.play()),
    );
    this.names = HEROES.map((hero, i) => label(this, COLUMNS[i] ?? 0, FEET + 8, HERO_STATS[hero].fullName, { origin: 0.5 }));

    label(this, 40, 236, "SALUD");
    label(this, 40, 260, "VELOCIDAD");
    label(this, 40, 284, "ARMA");
    this.bars = this.add.graphics();
    this.weapon = label(this, 136, 284, "", { color: INK.ember });
    this.ability = label(this, 330, 236, "", { color: INK.ember });
    this.about = label(this, 330, 260, "", { width: 280 });
    label(this, 320, 332, "Flechas para elegir, Enter para entrar, Esc para volver", { origin: 0.5, color: INK.ash });

    this.choose(this.hero);
    onMenuKey(this, (action) => {
      if (action === "left") this.step(-1);
      else if (action === "right") this.step(1);
      else if (action === "confirm") this.play();
      else if (action === "back") this.scene.start("title");
    });
  }

  override update(time: number): void {
    const view = this.views[HEROES.indexOf(this.hero)];
    view?.setTexture(`${this.hero}-walk`, 1 + (Math.floor(time / 130) % 6));
  }

  private step(by: number): void {
    const next = HEROES[Phaser.Math.Wrap(HEROES.indexOf(this.hero) + by, 0, HEROES.length)];
    if (next) this.choose(next);
  }

  private choose(chosen: Hero): void {
    this.hero = chosen;
    const { health, speed, weapon, ability, about } = HERO_STATS[chosen];
    HEROES.forEach((hero, i) => {
      const active = hero === chosen;
      this.names[i]?.setColor(active ? INK.ember : INK.ash);
      this.views[i]?.setTexture(`${hero}-moves`, 0).setTint(active ? 0xffffff : 0x6a6070);
    });
    this.weapon.setText(weapon);
    this.ability.setText(ability);
    this.about.setText(about);
    this.bars.clear();
    this.gauge(244, health / TOP.health);
    this.gauge(268, speed / TOP.speed);
  }

  private gauge(y: number, share: number): void {
    this.bars.fillStyle(0x4a3f48).fillRect(136, y, 140, 8).fillStyle(0xff9a3c).fillRect(136, y, Math.round(140 * share), 8);
  }

  private play(): void {
    this.scene.start("play", { hero: this.hero });
  }
}
