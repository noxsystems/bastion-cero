import type Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import { inHand, spare, type Arsenal } from "../core/arsenal.ts";
import { HERO_STATS } from "../core/heroes.ts";
import { formatScore } from "../core/score.ts";
import type { Vitals } from "../core/vitals.ts";
import type { Hero, Weapon } from "../core/weapons.ts";
import { TOUCH } from "./device.ts";
import { INK, label } from "./ui.ts";

const WEAPONS: Record<Exclude<Weapon, "normal">, string> = {
  spread: "MÚLTIPLE",
  laser: "LÁSER",
  flame: "FUEGO",
  rocket: "COHETE",
};
const PIP = { x: 66, y: 29, width: 12, height: 7, gap: 3 };
/** What the thumbs cover at each side of the floor. */
const THUMB = TOUCH ? { left: 140, right: 158 } : { left: 0, right: 0 };
const GAUGE = { x: 480 - THUMB.right, y: 348, width: 148, height: 4 };

/** What the screen tells about one hero. */
export interface HeroState {
  readonly hero: Hero;
  readonly vitals: Vitals;
  readonly arsenal: Arsenal;
  readonly fast: boolean;
  readonly growth: { readonly level: number; readonly have: number; readonly need: number };
  readonly ability: { readonly name: string; readonly status: string; readonly charge: number };
}

/** Lives, health and growth of one hero, from `left` on. */
class LifeBlock {
  private readonly left: number;
  private readonly lives: Phaser.GameObjects.Text;
  private readonly name: Phaser.GameObjects.Text;
  private readonly boot: Phaser.GameObjects.Image;
  private readonly bars: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, left: number, color?: string) {
    this.left = left;
    icon(scene, left + 22, 22, "relic-life");
    this.lives = label(scene, left + 38, 12, "");
    this.name = label(scene, left + PIP.x - 2, 2, "", color ? { color } : {});
    this.boot = icon(scene, 0, 22, "relic-speed");
    this.bars = scene.add.graphics().setScrollFactor(0).setDepth(10);
  }

  draw({ hero, vitals, fast, growth }: HeroState): void {
    const { health, maxHealth, shield, lives } = vitals;
    const from = this.left + PIP.x;
    this.lives.setText(`x${lives}`);
    this.name.setText(`${HERO_STATS[hero].name}  NV ${growth.level}`);
    this.bars.clear();
    const step = PIP.width + PIP.gap;
    const pip = (i: number, color: number) =>
      this.bars
        .fillStyle(0x1c1a20)
        .fillRect(from + i * step - 2, PIP.y - 2, PIP.width + 4, PIP.height + 4)
        .fillStyle(color)
        .fillRect(from + i * step, PIP.y, PIP.width, PIP.height);
    for (let i = 0; i < maxHealth; i++) pip(i, i < health ? 0xe8542c : 0x4a3f48);
    for (let i = 0; i < shield; i++) pip(maxHealth + i, 0x6fa8ff);
    this.boot.setVisible(fast).setX(from + (maxHealth + shield) * step + 16);
    this.bars
      .fillStyle(0x1c1a20)
      .fillRect(from - 2, 40, 76, 5)
      .fillStyle(0xffd27a)
      .fillRect(from, 41, Math.round((72 * growth.have) / growth.need), 3);
  }
}

/** How long until the ability can be used again. */
function drawGauge(bars: Phaser.GameObjects.Graphics, x: number, charge: number): void {
  bars
    .fillStyle(0x1c1a20)
    .fillRect(x - 2, GAUGE.y - 2, GAUGE.width + 4, GAUGE.height + 4)
    .fillStyle(charge >= 1 ? 0xff9a3c : 0x8a7068)
    .fillRect(x, GAUGE.y, Math.round(GAUGE.width * charge), GAUGE.height);
}

function icon(scene: Phaser.Scene, x: number, y: number, name: string): Phaser.GameObjects.Image {
  return scene.add.image(x, y, name).setScale(ART_SCALE).setScrollFactor(0).setDepth(10);
}

function nameOf(hero: Hero, weapon: Weapon): string {
  return weapon === "normal" ? HERO_STATS[hero].weapon : WEAPONS[weapon];
}

/** What the screen shows over the game. */
export interface Hud {
  draw(heroes: readonly HeroState[], score: number): void;
}

/** Life on the left, score on the right, and what the hands hold over the floor. */
export class SoloHud implements Hud {
  private readonly life: LifeBlock;
  private readonly score: Phaser.GameObjects.Text;
  private readonly weapon: Phaser.GameObjects.Text;
  private readonly other: Phaser.GameObjects.Text;
  private readonly ability: Phaser.GameObjects.Text;
  private readonly status: Phaser.GameObjects.Text;
  private readonly relic: Phaser.GameObjects.Image;
  private readonly bars: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, level: string) {
    this.life = new LifeBlock(scene, 0);
    this.score = label(scene, 628, 5, "", { origin: 1 });
    label(scene, 628, 24, level, { origin: 1, color: INK.ash });
    this.relic = icon(scene, THUMB.left + 26, 340, "relic-laser");
    this.weapon = label(scene, 0, 316, "");
    this.other = label(scene, 0, 336, "", { color: INK.ash });
    this.ability = label(scene, 628 - THUMB.right, 321, "", { origin: 1 });
    this.status = label(scene, 478 - THUMB.right, 321, "", { color: INK.ash });
    this.bars = scene.add.graphics().setScrollFactor(0).setDepth(10);
  }

  draw([state]: readonly HeroState[], score: number): void {
    if (!state) return;
    const { hero, arsenal, ability } = state;
    const weapon = inHand(arsenal);
    const other = spare(arsenal);
    this.life.draw(state);
    this.score.setText(formatScore(score));
    this.relic.setVisible(weapon !== "normal");
    if (weapon !== "normal") this.relic.setTexture(`relic-${weapon}`);
    const left = THUMB.left + (weapon === "normal" ? 12 : 46);
    this.weapon.setText(nameOf(hero, weapon)).setX(left);
    this.other.setText(other ? `${TOUCH ? "" : "Q  "}${nameOf(hero, other)}` : "").setX(left);
    this.ability.setText(ability.name);
    this.status.setText(ability.status);
    this.bars.clear();
    drawGauge(this.bars, GAUGE.x, ability.charge);
  }
}

/** One side of the screen for each player, and the score between them. The middle of the floor is for the boss. */
export class DuoHud implements Hud {
  private readonly score: Phaser.GameObjects.Text;
  private readonly sides: readonly { life: LifeBlock; weapon: Phaser.GameObjects.Text; ability: Phaser.GameObjects.Text; gauge: number }[];
  private readonly bars: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, level: string) {
    this.score = label(scene, 320, 5, "", { origin: 0.5 });
    label(scene, 320, 24, level, { origin: 0.5, color: INK.ash });
    this.bars = scene.add.graphics().setScrollFactor(0).setDepth(10);
    const side = (life: LifeBlock, x: number, origin: 0 | 1, gauge: number) => ({
      life, gauge, weapon: label(scene, x, 302, "", { origin }), ability: label(scene, x, 321, "", { origin }),
    });
    this.sides = [
      side(new LifeBlock(scene, 0, INK.ember), 12, 0, 12),
      side(new LifeBlock(scene, 436, INK.steel), 628, 1, GAUGE.x),
    ];
  }

  draw(heroes: readonly HeroState[], score: number): void {
    this.score.setText(formatScore(score));
    this.bars.clear();
    heroes.forEach((state, i) => {
      const side = this.sides[i];
      if (!side) return;
      const { hero, arsenal, ability, vitals } = state;
      side.life.draw(state);
      side.weapon.setText(vitals.lives > 0 ? nameOf(hero, inHand(arsenal)) : "FUERA");
      side.ability.setText(`${ability.name}  ${ability.status}`);
      drawGauge(this.bars, side.gauge, ability.charge);
    });
  }
}
