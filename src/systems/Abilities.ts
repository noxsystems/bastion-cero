import type Phaser from "phaser";
import {
  blink, BOSS_REST_MS, COOLDOWN_MS, GRENADE_DAMAGE, HOLD_MS, secondsLeft, SLOW_FACTOR, technique,
} from "../core/abilities.ts";
import type { Facing } from "../core/aim.ts";
import type { EnemyKind } from "../core/enemies.ts";
import type { Power } from "../core/growth.ts";
import { HERO_STATS } from "../core/heroes.ts";
import type { Point } from "../core/vitals.ts";
import type { Hero } from "../core/weapons.ts";
import { audio } from "./Audio.ts";
import type { Battle } from "./Battle.ts";
import { flyTo } from "./effects.ts";
import { shake } from "./GameScene.ts";
import type { Level } from "./Level.ts";
import type { Target } from "./Projectiles.ts";

const MARKS = 3;
const TECHNIQUES: Record<EnemyKind, string> = {
  squire: "EMBESTIDA",
  crossbow: "VIROTES",
  raven: "PLUMAS",
  bomber: "BOMBA",
  lookout: "HACHA",
  gargoyle: "CAÑÓN",
  rider: "GALOPE",
  spawn: "ZARPAZO",
};

export interface Caster {
  readonly hero: Hero;
  readonly feet: Point;
  readonly aim: Point;
  readonly facing: Facing;
  /** The body, which moves while the drained life arrives. */
  readonly body: Point;
  heal(): void;
  moveTo(feet: Point): void;
}

/** The one special ability of each hero and its cooldown. */
export class Abilities {
  stored: EnemyKind | undefined;
  private readyAt = 0;
  private waitMs = 1;
  private slowUntil = 0;
  private pressedAt: number | undefined;
  private readonly scene: Phaser.Scene;
  private readonly battle: Battle;
  private readonly level: Level;
  private readonly power: () => Power;
  /** The gatekeeper has already fallen in this campaign. */
  private readonly bossBeaten: () => boolean;
  private readonly paths: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, battle: Battle, level: Level, power: () => Power, bossBeaten: () => boolean) {
    this.bossBeaten = bossBeaten;
    this.power = power;
    this.scene = scene;
    this.battle = battle;
    this.level = level;
    this.paths = scene.add.graphics();
  }

  enemyPace(now: number): number {
    return now < this.slowUntil ? SLOW_FACTOR : 1;
  }

  /** Enemies a mastered Sibila aims at, only while time is slow. */
  marked(from: Point, now: number): Target[] {
    return now < this.slowUntil && this.power().mastered ? this.battle.closest(from, MARKS) : [];
  }

  private get callsBoss(): boolean {
    return this.power().mastered && this.bossBeaten();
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
    const idle = hero === "sunrev" && !this.stored && !this.callsBoss ? "SIN COPIA" : "LISTA";
    return { name, status: wait > 0 ? `${wait}s` : idle, charge: 1 - Math.max(0, this.readyAt - now) / this.waitMs };
  }

  update(caster: Caster, pressed: boolean, held: boolean, now: number): void {
    this.paths.clear();
    if (now < this.slowUntil) this.battle.trace(this.paths.lineStyle(1, 0x2fa7d6, 0.8));
    for (const { x, y, height } of this.marked(caster.body, now)) this.paths.lineStyle(2, 0x7fd0ff).strokeCircle(x, y, height / 2 + 6);

    if (pressed && now >= this.readyAt) {
      if (caster.hero === "sunrev") this.pressedAt = this.stored || this.callsBoss ? now : undefined;
      else this.cast(caster, now);
    }
    if (this.pressedAt !== undefined) {
      const holding = now - this.pressedAt >= HOLD_MS;
      if (!holding && held) return;
      this.pressedAt = undefined;
      const { ms } = this.power();
      if (holding) {
        const boss = this.callsBoss;
        if (boss) this.battle.summonBoss({ ...caster.feet, facing: caster.facing }, ms);
        else if (this.stored) this.battle.summon(this.stored, caster.feet, ms);
        this.rest("sunrev", now, ms, boss ? BOSS_REST_MS : 0);
      } else if (this.stored) {
        this.battle.friendly.launch(technique(this.stored, caster.feet, caster.facing));
        this.rest("sunrev", now);
      }
    }
  }

  /** The effect always ends before it can be used again. */
  private rest(hero: Hero, now: number, effectMs = 0, extraMs = 0): void {
    this.waitMs = Math.max(COOLDOWN_MS[hero], effectMs) + extraMs;
    this.readyAt = now + this.waitMs;
    audio.play("ability");
  }

  private cast(caster: Caster, now: number): void {
    const { ms, radius, mastered } = this.power();
    this.rest(caster.hero, now, ms);
    if (caster.hero === "magda") {
      audio.play("explosion");
      const struck = this.battle.blast(caster.body, radius, GRENADE_DAMAGE, ms);
      caster.heal();
      if (mastered)
        for (const { x, y } of struck) flyTo(this.scene, this.scene.add.circle(x, y, 5, 0x7dff9a), caster.body, () => caster.heal());
      this.scene.cameras.main.flash(250, 190, 255, 170);
      shake(this.scene, 180, 0.008);
      return;
    }
    this.slowUntil = now + ms;
    caster.moveTo(blink(caster.feet, caster.aim, this.level, this.level));
  }
}
