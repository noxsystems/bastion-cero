import type Phaser from "phaser";
import {
  blink, COOLDOWN_MS, GRENADE_DAMAGE, HOLD_MS, secondsLeft, SHADOW_MS, SLOW_FACTOR, SLOW_MS, technique,
} from "../core/abilities.ts";
import type { Facing } from "../core/aim.ts";
import type { EnemyKind } from "../core/enemies.ts";
import { HERO_STATS } from "../core/heroes.ts";
import type { Point } from "../core/vitals.ts";
import type { Hero } from "../core/weapons.ts";
import type { Battle } from "./Battle.ts";
import type { Level } from "./Level.ts";

const TECHNIQUES: Record<EnemyKind, string> = {
  squire: "EMBESTIDA",
  crossbow: "VIROTES",
  raven: "PLUMAS",
  bomber: "BOMBA",
};

export interface Caster {
  readonly hero: Hero;
  readonly feet: Point;
  readonly aim: Point;
  readonly facing: Facing;
  heal(): void;
  moveTo(feet: Point): void;
}

/** The one special ability of each hero and its cooldown. */
export class Abilities {
  stored: EnemyKind | undefined;
  private readyAt = 0;
  private slowUntil = 0;
  private pressedAt: number | undefined;
  private readonly scene: Phaser.Scene;
  private readonly battle: Battle;
  private readonly level: Level;
  private readonly paths: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, battle: Battle, level: Level) {
    this.scene = scene;
    this.battle = battle;
    this.level = level;
    this.paths = scene.add.graphics();
  }

  enemyPace(now: number): number {
    return now < this.slowUntil ? SLOW_FACTOR : 1;
  }

  reset(): void {
    this.stored = undefined;
    this.pressedAt = undefined;
    this.readyAt = this.slowUntil = 0;
  }

  /** What the HUD shows. `charge` goes from 0 to 1. */
  report(hero: Hero, now: number): { name: string; status: string; charge: number } {
    const wait = secondsLeft(this.readyAt, now);
    const name = hero === "sunrev" && this.stored ? TECHNIQUES[this.stored] : HERO_STATS[hero].ability;
    const idle = hero === "sunrev" && !this.stored ? "SIN COPIA" : "LISTA";
    return { name, status: wait > 0 ? `${wait}s` : idle, charge: 1 - Math.max(0, this.readyAt - now) / COOLDOWN_MS[hero] };
  }

  update(caster: Caster, pressed: boolean, held: boolean, now: number): void {
    this.paths.clear();
    if (now < this.slowUntil) this.battle.trace(this.paths.lineStyle(1, 0x2fa7d6, 0.8));

    if (pressed && now >= this.readyAt) {
      if (caster.hero === "sunrev") this.pressedAt = this.stored ? now : undefined;
      else this.cast(caster, now);
    }
    if (this.pressedAt !== undefined && this.stored) {
      const holding = now - this.pressedAt >= HOLD_MS;
      if (!holding && held) return;
      if (holding) this.battle.summon(this.stored, caster.feet, SHADOW_MS);
      else this.battle.friendly.launch(technique(this.stored, caster.feet, caster.facing));
      this.pressedAt = undefined;
      this.readyAt = now + COOLDOWN_MS.sunrev;
    }
  }

  private cast(caster: Caster, now: number): void {
    this.readyAt = now + COOLDOWN_MS[caster.hero];
    if (caster.hero === "magda") {
      this.battle.sweep(GRENADE_DAMAGE);
      caster.heal();
      this.scene.cameras.main.flash(250, 190, 255, 170).shake(180, 0.008);
      return;
    }
    this.slowUntil = now + SLOW_MS;
    caster.moveTo(blink(caster.feet, caster.aim, this.level, this.level));
  }
}
