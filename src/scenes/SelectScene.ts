import Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import { GameScene, shake } from "../systems/GameScene.ts";
import { DIFFICULTIES, isOpen } from "../core/difficulty.ts";
import { growthOf, MAX_LEVEL } from "../core/growth.ts";
import { HERO_STATS } from "../core/heroes.ts";
import { HEROES, type Hero } from "../core/weapons.ts";
import { audio } from "../systems/Audio.ts";
import { Backdrop } from "../systems/Backdrop.ts";
import { hint, TOUCH } from "../systems/device.ts";
import { loadGrowth } from "../systems/Records.ts";
import { heading, INK, label, onMenuKey, tapArea, veil } from "../systems/ui.ts";
import type { Story } from "./StoryScene.ts";

const COLUMNS = [120, 320, 520];
const FEET = 200;
const TOP = {
  health: Math.max(...Object.values(HERO_STATS).map((hero) => hero.health)),
  speed: Math.max(...Object.values(HERO_STATS).map((hero) => hero.speed)),
};

export class SelectScene extends GameScene {
  /** Remembered between runs. */
  hero: Hero = HEROES[0];
  /** Position in DIFFICULTIES. */
  chosen = 0;
  private open = true;
  private views: Phaser.GameObjects.Sprite[] = [];
  private names: Phaser.GameObjects.Text[] = [];
  private bars!: Phaser.GameObjects.Graphics;
  private weapon!: Phaser.GameObjects.Text;
  private ability!: Phaser.GameObjects.Text;
  private about!: Phaser.GameObjects.Text;
  private mastery!: Phaser.GameObjects.Text;
  private growth!: Phaser.GameObjects.Text;
  private difficulty!: Phaser.GameObjects.Text;

  constructor() {
    super("select");
  }

  create(): void {
    new Backdrop(this);
    veil(this, 0.55);
    heading(this, 320, 22, "¿Quién entra?", 24);
    this.add.rectangle(0, FEET, 640, 3, 0xd8b88c).setOrigin(0);
    this.add.rectangle(0, FEET + 3, 640, 360 - FEET, 0x1c1620).setOrigin(0);

    this.views = HEROES.map((hero, i) =>
      this.add
        .sprite(COLUMNS[i] ?? 0, FEET, `${hero}-moves`, 0)
        .setOrigin(0.5, 1)
        .setScale(2 * ART_SCALE)
        .setInteractive({ useHandCursor: true })
        .on("pointerover", () => TOUCH || this.choose(hero))
        // A finger cannot hover, so the first tap shows the hero and the button enters.
        .on("pointerup", () => (TOUCH ? this.choose(hero) : this.play())),
    );
    this.names = HEROES.map((hero, i) => label(this, COLUMNS[i] ?? 0, FEET + 8, HERO_STATS[hero].fullName, { origin: 0.5 }));

    label(this, 40, 232, "SALUD");
    label(this, 40, 254, "VELOCIDAD");
    label(this, 40, 276, "ARMA");
    this.growth = label(this, 40, 298, "");
    this.difficulty = label(this, 320, 40, "", { origin: 0.5 });
    this.bars = this.add.graphics();
    this.weapon = label(this, 136, 276, "", { color: INK.ember });
    this.ability = label(this, 330, 232, "", { color: INK.ember });
    this.about = label(this, 330, 254, "", { width: 290 });
    this.mastery = label(this, 330, 298, "");
    label(this, 320, 332, hint("Izquierda y derecha: personaje   Arriba y abajo: dificultad   Enter: entrar", "Toca un personaje o la dificultad"), { origin: 0.5, color: INK.ash });

    if (TOUCH) this.addButtons();
    this.choose(this.hero);
    onMenuKey(this, (action) => {
      if (action === "left") this.step(-1);
      else if (action === "right") this.step(1);
      else if (action === "up") this.stepDifficulty(1);
      else if (action === "down") this.stepDifficulty(-1);
      else if (action === "confirm") this.play();
      else if (action === "back") this.scene.start("title");
    });
  }

  private addButtons(): void {
    tapArea(this, this.difficulty, 240, 40).on("pointerup", () => this.stepDifficulty(1));
    const button = (x: number, text: string, run: () => void) =>
      tapArea(this, label(this, x, 330, text, { origin: 0.5, color: INK.ember }), 150, 50).on("pointerup", run);
    button(80, "VOLVER", () => this.scene.start("title"));
    button(560, "ENTRAR", () => this.play());
  }

  override update(time: number): void {
    const view = this.views[HEROES.indexOf(this.hero)];
    view?.setTexture(`${this.hero}-walk`, 1 + (Math.floor(time / 130) % 6));
  }

  private step(by: number): void {
    const next = HEROES[Phaser.Math.Wrap(HEROES.indexOf(this.hero) + by, 0, HEROES.length)];
    audio.play("move");
    if (next) this.choose(next);
  }

  private stepDifficulty(by: number): void {
    audio.play("move");
    this.chosen = Phaser.Math.Wrap(this.chosen + by, 0, DIFFICULTIES.length);
    this.choose(this.hero);
  }

  private choose(chosen: Hero): void {
    this.hero = chosen;
    const { health, speed, weapon, ability, about, mastery } = HERO_STATS[chosen];
    HEROES.forEach((hero, i) => {
      const active = hero === chosen;
      this.names[i]?.setColor(active ? INK.ember : INK.ash);
      this.views[i]?.setTexture(`${hero}-moves`, 0).setTint(active ? 0xffffff : 0x6a6070);
    });
    this.weapon.setText(weapon);
    this.ability.setText(ability);
    this.about.setText(about);
    this.bars.clear();
    this.gauge(240, health / TOP.health);
    this.gauge(262, speed / TOP.speed);
    const { level, have, need, maxed } = growthOf(loadGrowth()[chosen]);
    this.growth.setText(`NIVEL ${level}`);
    this.gauge(306, have / need);
    this.mastery.setText(`${maxed ? "MÁXIMO" : `NIVEL ${MAX_LEVEL}`}: ${mastery}`).setColor(maxed ? INK.steel : INK.ash);
    const difficulty = DIFFICULTIES[this.chosen] ?? DIFFICULTIES[0];
    this.open = isOpen(difficulty, level);
    this.difficulty
      .setText(this.open ? `Dificultad: ${difficulty.name}` : `${difficulty.name} se abre en el nivel ${difficulty.level}`)
      .setColor(this.open ? INK.ember : INK.ash);
  }

  private gauge(y: number, share: number): void {
    this.bars.fillStyle(0x4a3f48).fillRect(136, y, 140, 8).fillStyle(0xff9a3c).fillRect(136, y, Math.round(140 * share), 8);
  }

  private play(): void {
    audio.play(this.open ? "confirm" : "hurt");
    if (!this.open) return void shake(this, 120, 0.004);
    const story: Story = { stage: 0, entrance: { hero: this.hero, difficulty: DIFFICULTIES[this.chosen] } };
    this.scene.start("story", story);
  }
}
