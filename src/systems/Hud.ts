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

export interface HudState {
  readonly hero: Hero;
  readonly vitals: Vitals;
  readonly arsenal: Arsenal;
  readonly score: number;
  readonly fast: boolean;
  readonly growth: { readonly level: number; readonly have: number; readonly need: number };
  readonly ability: { readonly name: string; readonly status: string; readonly charge: number };
}

/** Life on the left, score on the right, and what the hands hold over the floor. */
export class Hud {
  private readonly lives: Phaser.GameObjects.Text;
  private readonly name: Phaser.GameObjects.Text;
  private readonly score: Phaser.GameObjects.Text;
  private readonly weapon: Phaser.GameObjects.Text;
  private readonly other: Phaser.GameObjects.Text;
  private readonly ability: Phaser.GameObjects.Text;
  private readonly status: Phaser.GameObjects.Text;
  private readonly relic: Phaser.GameObjects.Image;
  private readonly boot: Phaser.GameObjects.Image;
  private readonly bars: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, level: string) {
    const icon = (x: number, y: number, name: string) => scene.add.image(x, y, name).setScale(ART_SCALE).setScrollFactor(0).setDepth(10);
    icon(22, 22, "relic-life");
    this.lives = label(scene, 38, 12, "");
    this.name = label(scene, PIP.x - 2, 2, "");
    this.score = label(scene, 628, 5, "", { origin: 1 });
    label(scene, 628, 24, level, { origin: 1, color: INK.ash });
    this.relic = icon(THUMB.left + 26, 340, "relic-laser");
    this.weapon = label(scene, 0, 316, "");
    this.other = label(scene, 0, 336, "", { color: INK.ash });
    this.ability = label(scene, 628 - THUMB.right, 321, "", { origin: 1 });
    this.status = label(scene, 478 - THUMB.right, 321, "", { color: INK.ash });
    this.boot = icon(0, 22, "relic-speed");
    this.bars = scene.add.graphics().setScrollFactor(0).setDepth(10);
  }

  draw({ hero, vitals, arsenal, score, fast, growth, ability }: HudState): void {
    const own = HERO_STATS[hero].weapon;
    const nameOf = (weapon: Weapon) => (weapon === "normal" ? own : WEAPONS[weapon]);
    const weapon = inHand(arsenal);
    const other = spare(arsenal);
    this.lives.setText(`x${vitals.lives}`);
    this.name.setText(`${HERO_STATS[hero].name}  NV ${growth.level}`);
    this.score.setText(formatScore(score));
    this.relic.setVisible(weapon !== "normal");
    if (weapon !== "normal") this.relic.setTexture(`relic-${weapon}`);
    const left = THUMB.left + (weapon === "normal" ? 12 : 46);
    this.weapon.setText(nameOf(weapon)).setX(left);
    this.other.setText(other ? `${TOUCH ? "" : "Q  "}${nameOf(other)}` : "").setX(left);
    this.ability.setText(ability.name);
    this.status.setText(ability.status);
    this.drawBars(vitals, fast, ability.charge);
    this.bars
      .fillStyle(0x1c1a20)
      .fillRect(PIP.x - 2, 40, 76, 5)
      .fillStyle(0xffd27a)
      .fillRect(PIP.x, 41, Math.round((72 * growth.have) / growth.need), 3);
  }

  private drawBars({ health, maxHealth, shield }: Vitals, fast: boolean, charge: number): void {
    this.bars.clear();
    const step = PIP.width + PIP.gap;
    const pip = (i: number, color: number) =>
      this.bars
        .fillStyle(0x1c1a20)
        .fillRect(PIP.x + i * step - 2, PIP.y - 2, PIP.width + 4, PIP.height + 4)
        .fillStyle(color)
        .fillRect(PIP.x + i * step, PIP.y, PIP.width, PIP.height);
    for (let i = 0; i < maxHealth; i++) pip(i, i < health ? 0xe8542c : 0x4a3f48);
    for (let i = 0; i < shield; i++) pip(maxHealth + i, 0x6fa8ff);
    this.boot.setVisible(fast).setX(PIP.x + (maxHealth + shield) * step + 16);
    this.bars
      .fillStyle(0x1c1a20)
      .fillRect(GAUGE.x - 2, GAUGE.y - 2, GAUGE.width + 4, GAUGE.height + 4)
      .fillStyle(charge >= 1 ? 0xff9a3c : 0x8a7068)
      .fillRect(GAUGE.x, GAUGE.y, Math.round(GAUGE.width * charge), GAUGE.height);
  }
}
