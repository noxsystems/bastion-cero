import type Phaser from "phaser";
import { ENEMY_KINDS, type EnemyKind } from "../core/enemies.ts";
import type { Leader } from "../core/shadow.ts";
import type { Point } from "../core/vitals.ts";
import { AMBUSH_WARNING_MS, ambushEntry, AMBUSHES } from "../core/ambush.ts";
import { TILE } from "../core/level.ts";
import { Attacks } from "./Attacks.ts";
import { Boss } from "./Boss.ts";
import { Dummy } from "./Dummy.ts";
import { Enemy } from "./Enemy.ts";
import type { Level } from "./Level.ts";
import { touches, type Target } from "./Projectiles.ts";

const SYMBOLS: Record<EnemyKind, string> = { squire: "E", crossbow: "B", raven: "A", bomber: "M" };
const WAKE_MARGIN = 64;
const SHADOW_CONTACT = { damage: 4, everyMs: 500 };

interface Shadow {
  readonly body: Enemy;
  leftMs: number;
  contactMs: number;
}

/** Both sides of the fight: enemies, Sunrev's shadows and what they throw. */
export class Battle {
  readonly enemies: Enemy[];
  readonly dummies: Dummy[];
  readonly boss: Boss | undefined;
  readonly hostile: Attacks;
  readonly friendly: Attacks;
  readonly shadows: Shadow[] = [];
  private readonly targets: Target[];
  private readonly ambushes: { symbol: string; x: number }[];
  private readonly defeated = new Set<Enemy>();
  private readonly scene: Phaser.Scene;
  private readonly level: Level;
  private readonly player: Target;
  private readonly onDefeat: (kind: EnemyKind) => void;

  constructor(scene: Phaser.Scene, level: Level, player: Target, onDefeat: (kind: EnemyKind) => void) {
    this.scene = scene;
    this.level = level;
    this.player = player;
    this.onDefeat = onDefeat;
    this.enemies = ENEMY_KINDS.flatMap((kind) => level.find(SYMBOLS[kind]).map((feet) => new Enemy(scene, kind, feet)));
    this.dummies = level.find("T").map((feet) => new Dummy(scene, feet));
    const room = level.find("G")[0];
    this.boss = room && new Boss(scene, { left: room.x - TILE / 2, floor: room.y });
    this.targets = [...this.enemies, ...this.dummies, ...(this.boss ? [this.boss] : [])];
    this.ambushes = Object.keys(AMBUSHES).flatMap((symbol) => level.find(symbol).map(({ x }) => ({ symbol, x })));
    const isWall = (x: number, y: number) => level.solid(x, y);
    this.hostile = new Attacks(scene, () => [player], isWall);
    this.friendly = new Attacks(scene, () => this.targets, isWall, 0.6);
  }

  get everyTarget(): readonly Target[] {
    return this.targets;
  }

  summon(kind: EnemyKind, feet: Point, ms: number): void {
    const y = kind === "raven" ? feet.y - 110 : feet.y;
    this.shadows.push({ body: new Enemy(this.scene, kind, { x: feet.x, y }, true), leftMs: ms, contactMs: 0 });
  }

  /** `enemyPace` below 1 slows the enemies and their attacks only. */
  update(deltaMs: number, enemyPace: number, leader: Leader): void {
    this.checkAmbushes();
    const view = this.scene.cameras.main.worldView;
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy.x < view.left - WAKE_MARGIN || enemy.x > view.right + WAKE_MARGIN) continue;
      this.hostile.launch(enemy.update(this.player, this.level, deltaMs * enemyPace));
      if (touches(enemy, Math.min(enemy.width, enemy.height) / 2, this.player)) this.player.damage(1);
    }
    if (this.boss?.awake) {
      this.hostile.launch(this.boss.update(this.player, deltaMs * enemyPace));
      if (this.boss.alive && this.boss.overlaps(this.player)) this.player.damage(1);
    }
    this.updateShadows(deltaMs, leader);
    this.hostile.update(deltaMs * enemyPace);
    this.friendly.update(deltaMs);
    for (const enemy of this.enemies) {
      if (enemy.alive || this.defeated.has(enemy)) continue;
      this.defeated.add(enemy);
      this.onDefeat(enemy.kind);
    }
  }

  private checkAmbushes(): void {
    for (let i = this.ambushes.length - 1; i >= 0; i--) {
      const ambush = this.ambushes[i];
      if (!ambush || this.player.x < ambush.x) continue;
      this.ambushes.splice(i, 1);
      this.announce(AMBUSHES[ambush.symbol]?.from === "above" ? "above" : "behind");
      this.scene.time.delayedCall(AMBUSH_WARNING_MS, () => this.spring(ambush.symbol));
    }
  }

  private spring(symbol: string): void {
    const floor = this.level.height - 2 * TILE;
    const { kind, feet } = ambushEntry(symbol, this.player.x, this.scene.cameras.main.worldView, this.level, floor);
    const enemy = new Enemy(this.scene, kind, feet);
    this.enemies.push(enemy);
    this.targets.push(enemy);
  }

  /** A blinking mark on the side the ambush comes from. */
  private announce(from: "behind" | "above"): void {
    const [x, y] = from === "behind" ? [18, 250] : [420, 70];
    const mark = this.scene.add
      .text(x, y, "!", { fontFamily: "monospace", fontSize: "30px", color: "#ff6a3c", stroke: "#1c1a20", strokeThickness: 5 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10);
    this.scene.tweens.add({
      targets: mark, alpha: 0.2, duration: 130, yoyo: true, repeat: AMBUSH_WARNING_MS / 260, onComplete: () => mark.destroy(),
    });
  }

  /** Hits every enemy on screen and clears what they threw. */
  sweep(damage: number): void {
    const view = this.scene.cameras.main.worldView;
    for (const target of this.targets) if (target.alive && view.contains(target.x, target.y)) target.damage(damage);
    this.hostile.clearInside(view);
  }

  /** Draws the path of every attack, announced or in flight. */
  trace(graphics: Phaser.GameObjects.Graphics): void {
    this.hostile.trace(graphics);
    for (const { x, y, warning } of this.enemies) if (warning) graphics.lineBetween(x, y, warning.x, warning.y);
  }

  private updateShadows(deltaMs: number, leader: Leader): void {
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
      const struck = this.targets.find((t) => t.alive && touches(body, Math.min(body.width, body.height) / 2, t));
      if (struck && shadow.contactMs <= 0) {
        struck.damage(SHADOW_CONTACT.damage);
        shadow.contactMs = SHADOW_CONTACT.everyMs;
      }
    }
  }

  private nearest(from: Point): Target | undefined {
    const distance = (t: Point) => Math.hypot(t.x - from.x, t.y - from.y);
    return this.targets.filter((t) => t.alive).sort((a, b) => distance(a) - distance(b))[0];
  }
}
