import Phaser from "phaser";
import { ARENA_WIDTH } from "../core/boss.ts";
import { burn } from "../core/abilities.ts";
import type { Difficulty } from "../core/difficulty.ts";
import { ENEMY_KINDS, rewards, type EnemyKind } from "../core/enemies.ts";
import { split } from "../core/enemies/spawn.ts";
import type { Leader } from "../core/shadow.ts";
import type { Stage } from "../core/stages.ts";
import type { Point } from "../core/vitals.ts";
import type { Hero } from "../core/weapons.ts";
import { AMBUSH_WARNING_MS, ambushEntry, AMBUSHES } from "../core/ambush.ts";
import { TILE } from "../core/level.ts";
import { audio } from "./Audio.ts";
import { Attacks } from "./Attacks.ts";
import { Boss, type Duel } from "./Boss.ts";
import { BossShadow } from "./BossShadow.ts";
import { Dummy } from "./Dummy.ts";
import { Enemy } from "./Enemy.ts";
import type { Level } from "./Level.ts";
import { Nemesis } from "./Nemesis.ts";
import { touches, type Target } from "./Projectiles.ts";
import { StageBoss } from "./StageBoss.ts";
import { label } from "./ui.ts";

const SYMBOLS: Record<EnemyKind, string> = { squire: "E", crossbow: "B", raven: "A", bomber: "M", lookout: "W", gargoyle: "Y", rider: "H", spawn: "Q" };
const WAKE_MARGIN = 64;
const SHADOW_CONTACT = { damage: 4, everyMs: 500 };

const FIRE = { damage: 2, everyMs: 450, color: 0x7dff9a };

/** With its whole reach, the grenade would open every secret on the screen. */
const STONE_REACH = 110;

/** What Magda's grenade leaves burning. */
interface Fire {
  readonly area: Phaser.Geom.Circle;
  readonly view: Phaser.GameObjects.Arc;
  /** Halves of a spawn that fell in it: the grenade that split it does not burn them too. */
  readonly spared: Set<Target>;
  leftMs: number;
  tickMs: number;
}

interface Shadow {
  readonly body: Enemy;
  leftMs: number;
  contactMs: number;
}

/** Both sides of the fight: enemies, Sunrev's shadows and what they throw. */
export class Battle {
  readonly enemies: Enemy[];
  readonly dummies: Dummy[];
  readonly boss: Boss | StageBoss | undefined;
  readonly nemesis: Nemesis | undefined;
  readonly hostile: Attacks;
  readonly friendly: Attacks;
  readonly shadows: Shadow[] = [];
  bossShadow: BossShadow | undefined;
  private readonly fires: Fire[] = [];
  private readonly difficulty: Difficulty;
  private readonly targets: Target[];
  private readonly ambushes: { symbol: string; x: number }[];
  private readonly defeated = new Set<Enemy>();
  private readonly scene: Phaser.Scene;
  private readonly level: Level;
  private readonly players: readonly Target[];
  private readonly onDefeat: (kind: EnemyKind, at: Point) => void;

  constructor(
    scene: Phaser.Scene,
    level: Level,
    players: readonly Target[],
    hero: Hero,
    difficulty: Difficulty,
    bossKind: Stage["boss"],
    onDefeat: (kind: EnemyKind, at: Point) => void,
  ) {
    this.difficulty = difficulty;
    this.scene = scene;
    this.level = level;
    this.players = players;
    this.onDefeat = onDefeat;
    this.enemies = ENEMY_KINDS.flatMap((kind) => level.find(SYMBOLS[kind]).map((feet) => new Enemy(scene, kind, feet, false, difficulty.health)));
    this.dummies = level.find("T").map((feet) => new Dummy(scene, feet));
    const room = level.find("G")[0];
    const arena = room && { left: room.x - TILE / 2, floor: room.y };
    if (arena) this.boss = bossKind === "gatekeeper" ? new Boss(scene, arena, difficulty.health) : new StageBoss(scene, bossKind, arena, difficulty.health, () => this.hostile.clearInside({ contains: () => true }));
    const ring = level.find("N")[0];
    this.nemesis = ring && new Nemesis(scene, hero, { left: ring.x - TILE / 2, floor: ring.y }, difficulty.health);
    this.targets = [...this.enemies, ...this.dummies, ...this.duels];
    if (this.boss instanceof StageBoss) this.targets.push(this.boss.twin);
    this.ambushes = Object.keys(AMBUSHES).flatMap((symbol) => level.find(symbol).map(({ x }) => ({ symbol, x })));
    const isWall = (x: number, y: number) => level.solid(x, y);
    this.hostile = new Attacks(scene, () => players, isWall);
    this.friendly = new Attacks(scene, () => this.everyTarget, isWall, 0.6);
  }

  /** Closed-room fights, in the order they happen. */
  get duels(): Duel[] {
    return [this.nemesis, this.boss].filter((duel) => duel !== undefined);
  }

  /** Everyone who can be hit or aimed at. Shots go past a lookout hidden in its window. */
  get everyTarget(): readonly Target[] {
    return this.targets.filter((target) => !(target instanceof Enemy && target.hidden));
  }

  /** Whom an enemy goes after: the nearest player who can still fight. */
  private foeOf(enemy: Point): Target {
    const distance = (player: Target) => (player.alive ? 0 : 1e6) + Math.abs(player.x - enemy.x);
    return this.players.reduce((near, player) => (distance(player) < distance(near) ? player : near));
  }

  /** The player who has gone farther, who sets off the ambushes. */
  private get ahead(): Target {
    return this.players.reduce((far, player) => (player.alive && (!far.alive || player.x > far.x) ? player : far));
  }

  summon(kind: EnemyKind, feet: Point, ms: number): void {
    const y = kind === "raven" ? feet.y - 110 : feet.y;
    this.shadows.push({ body: new Enemy(this.scene, kind, { x: feet.x, y }, true), leftMs: ms, contactMs: 0 });
  }

  /** Only one at a time. */
  summonBoss(leader: Leader, ms: number): void {
    this.bossShadow?.destroy();
    this.bossShadow = new BossShadow(this.scene, leader, ms);
  }

  /** `slowdown` below 1 slows the enemies and their attacks only. */
  update(deltaMs: number, slowdown: number, leader: Leader): void {
    const enemyPace = slowdown * this.difficulty.pace;
    this.checkAmbushes();
    const view = this.scene.cameras.main.worldView;
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy.x < view.left - WAKE_MARGIN || enemy.x > view.right + WAKE_MARGIN) continue;
      this.hostile.launch(enemy.update(this.foeOf(enemy), this.level, deltaMs * enemyPace));
      if (enemy.hidden) continue;
      for (const player of this.players) if (touches(enemy, Math.min(enemy.width, enemy.height) / 2, player)) player.damage(1);
    }
    for (const duel of [this.nemesis, this.boss]) {
      if (!duel?.awake) continue;
      this.hostile.launch(duel.update(this.foeOf(duel), deltaMs * enemyPace));
      for (const player of this.players) if (duel.alive && duel.overlaps(player)) player.damage(1);
    }
    this.updateShadows(deltaMs, leader);
    this.updateFires(deltaMs);
    this.hostile.update(deltaMs * enemyPace);
    this.friendly.update(deltaMs);
    for (const enemy of this.enemies) {
      if (enemy.alive || this.defeated.has(enemy)) continue;
      this.defeated.add(enemy);
      audio.play("defeat");
      if (rewards(enemy.state)) this.onDefeat(enemy.kind, { x: enemy.x, y: enemy.y });
      this.divide(enemy);
    }
  }

  /** A spawn leaves two halves, whatever beat it. */
  private divide(enemy: Enemy): void {
    for (const state of split(enemy.state, this.level)) {
      const half = new Enemy(this.scene, enemy.kind, state, false, this.difficulty.health, state);
      this.enemies.push(half);
      this.targets.push(half);
      for (const fire of this.fires) fire.spared.add(half);
    }
  }

  private checkAmbushes(): void {
    for (let i = this.ambushes.length - 1; i >= 0; i--) {
      const ambush = this.ambushes[i];
      if (!ambush || this.ahead.x < ambush.x) continue;
      this.ambushes.splice(i, 1);
      this.announce(AMBUSHES[ambush.symbol]?.from === "above" ? "above" : "behind");
      this.scene.time.delayedCall(AMBUSH_WARNING_MS, () => this.spring(ambush.symbol));
    }
  }

  /** The nemesis fights alone: everyone else leaves, without points or cards. */
  dismissEnemies(): void {
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy.x > (this.nemesis?.arena.left ?? 0) + ARENA_WIDTH) continue;
      enemy.health = 0;
      enemy.destroy();
      this.defeated.add(enemy);
    }
    this.hostile.clearInside(this.scene.cameras.main.worldView);
  }

  private spring(symbol: string): void {
    if (this.nemesis?.awake) return;
    const floor = this.level.height - 2 * TILE;
    const { kind, feet } = ambushEntry(symbol, this.ahead.x, this.scene.cameras.main.worldView, this.level, floor);
    const enemy = new Enemy(this.scene, kind, feet, false, this.difficulty.health);
    this.enemies.push(enemy);
    this.targets.push(enemy);
  }

  /** A blinking mark on the side the ambush comes from. */
  private announce(from: "behind" | "above"): void {
    audio.play("warning");
    const [x, y] = from === "behind" ? [18, 250] : [420, 70];
    const mark = label(this.scene, x, y - 20, "!", { size: 40, origin: 0.5, color: "#ff6a3c" });
    this.scene.tweens.add({
      targets: mark, alpha: 0.2, duration: 130, yoyo: true, repeat: AMBUSH_WARNING_MS / 260, onComplete: () => mark.destroy(),
    });
  }

  /** Hits everyone around, clears what they threw and keeps burning. Returns where it hit. */
  blast({ x, y }: Point, radius: number, damage: number, ms: number): Point[] {
    const area = new Phaser.Geom.Circle(x, y, radius);
    const view = this.scene.add.circle(x, y, radius, FIRE.color, 0.1).setStrokeStyle(2, FIRE.color, 0.6).setScale(0.2);
    this.scene.tweens.add({ targets: view, scale: 1, duration: 180, ease: "Cubic.easeOut" });
    this.fires.push({ area, view, spared: new Set(), leftMs: ms, tickMs: FIRE.everyMs });
    this.level.crackInside({ x, y }, Math.min(radius, STONE_REACH));
    return this.strike(area, damage);
  }

  private strike(area: Phaser.Geom.Circle, damage: number, spared?: Set<Target>): Point[] {
    const struck = this.everyTarget.filter((target) => target.alive && !spared?.has(target) && area.contains(target.x, target.y));
    const places = struck.map((target) => ({ x: target.x, y: target.y }));
    for (const target of struck) target.damage(damage);
    this.hostile.clearInside(area);
    return places;
  }

  private updateFires(deltaMs: number): void {
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const fire = this.fires[i];
      if (!fire) continue;
      const { leftMs, tickMs, ticks } = burn(fire, deltaMs, FIRE.everyMs);
      fire.leftMs = leftMs;
      fire.tickMs = tickMs;
      this.hostile.clearInside(fire.area);
      if (ticks > 0) this.strike(fire.area, FIRE.damage * ticks, fire.spared);
      fire.view.setAlpha(Math.min(1, fire.leftMs / 400));
      if (fire.leftMs > 0) continue;
      fire.view.destroy();
      this.fires.splice(i, 1);
    }
  }

  /** The closest enemies on screen, nearest first. */
  closest(from: Point, limit: number): Target[] {
    const view = this.scene.cameras.main.worldView;
    const distance = (t: Point) => Math.hypot(t.x - from.x, t.y - from.y);
    return this.everyTarget
      .filter((t) => t.alive && view.contains(t.x, t.y))
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, limit);
  }

  /** Draws the path of every attack, announced or in flight. */
  trace(graphics: Phaser.GameObjects.Graphics): void {
    this.hostile.trace(graphics);
    if (this.boss instanceof StageBoss) this.boss.trace(graphics);
    for (const { x, y, warning } of this.enemies) if (warning) graphics.lineBetween(x, y, warning.x, warning.y);
  }

  private updateShadows(deltaMs: number, leader: Leader): void {
    if (this.bossShadow) {
      this.friendly.launch(this.bossShadow.update(leader, this.nearest(this.bossShadow), deltaMs));
      if (this.bossShadow.leftMs <= 0) {
        this.bossShadow.destroy();
        this.bossShadow = undefined;
      }
    }
    for (let i = this.shadows.length - 1; i >= 0; i--) {
      const shadow = this.shadows[i];
      if (!shadow) continue;
      const { body } = shadow;
      shadow.leftMs -= deltaMs;
      if (shadow.leftMs <= 0) {
        body.destroy();
        this.shadows.splice(i, 1);
        continue;
      }
      this.friendly.launch(body.accompany(leader, this.nearest(body), this.level, deltaMs));
      shadow.contactMs -= deltaMs;
      const struck = this.everyTarget.find((t) => t.alive && touches(body, Math.min(body.width, body.height) / 2, t));
      if (struck && shadow.contactMs <= 0) {
        struck.damage(SHADOW_CONTACT.damage);
        shadow.contactMs = SHADOW_CONTACT.everyMs;
      }
    }
  }

  private nearest(from: Point): Target | undefined {
    const distance = (t: Point) => Math.hypot(t.x - from.x, t.y - from.y);
    return this.everyTarget.filter((t) => t.alive).sort((a, b) => distance(a) - distance(b))[0];
  }
}
