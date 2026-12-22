import Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import { GameScene } from "../systems/GameScene.ts";
import { CROWD } from "../core/achievements.ts";
import { aim, type Facing } from "../core/aim.ts";
import { ARENA_WIDTH } from "../core/boss.ts";
import { EMPTY_ARSENAL, inHand, pickUp, swap, type Arsenal } from "../core/arsenal.ts";
import { HERO_STATS } from "../core/heroes.ts";
import { DIFFICULTIES, type Difficulty } from "../core/difficulty.ts";
import { BOSS_CARDS, cardDrop, growthOf, levelOf, MAX_LEVEL, NEMESIS_CARDS, powerOf } from "../core/growth.ts";
import { TEST_LEVEL, TILE } from "../core/level.ts";
import { dragged, dropMs, heroSpeed, JUMP, ridesBelts, WALK } from "../core/motion.ts";
import { nextStage, startRun, vitalsFor, type Run } from "../core/run.ts";
import type { Leader } from "../core/shadow.ts";
import { bossSongOf, STAGES, type Stage } from "../core/stages.ts";
import {
  addLife, addShield, fall, heal, hit, INVULNERABLE_MS, isInvulnerable, MAX_LIVES, reachCheckpoint, withMaxHealth,
  type DamageResult, type Point, type Vitals,
} from "../core/vitals.ts";
import { bossScore, ENEMY_POINTS, NEMESIS_POINTS, victoryScore } from "../core/score.ts";
import { fire, HEROES, type Hero } from "../core/weapons.ts";
import { Abilities } from "../systems/Abilities.ts";
import { audio } from "../systems/Audio.ts";
import { Backdrop } from "../systems/Backdrop.ts";
import { Blades } from "../systems/Blades.ts";
import { Battle } from "../systems/Battle.ts";
import type { Duel } from "../systems/Boss.ts";
import { achieve } from "../systems/achieve.ts";
import { floatText, flyTo, rubble } from "../systems/effects.ts";
import { HeroView } from "../systems/HeroView.ts";
import { Hud } from "../systems/Hud.ts";
import { Level } from "../systems/Level.ts";
import { Pickups, type PowerUp } from "../systems/Pickups.ts";
import { Platforms } from "../systems/Platforms.ts";
import { Projectiles, type Target } from "../systems/Projectiles.ts";
import { loadGrowth, saveCards } from "../systems/Records.ts";
import { heading, openOver } from "../systems/ui.ts";
import type { RunResult } from "./ResultScene.ts";
import type { Story } from "./StoryScene.ts";

const COYOTE_MS = 90;
const JUMP_BUFFER_MS = 110;
const BOOST = 1.4;
const BOOST_MS = 8000;
const BODY = { width: 24, stand: 56, crouch: 34 };

const DYING_MS = 900;
/** Belts move the enemies this close to the view, the same that are awake. */
const AWAKE_MARGIN = 64;
/** Distance from the body to where shots appear. */
const MUZZLE: Record<Hero, number> = { sunrev: 24, magda: 34, sibila: 20 };
const SECRET_CARDS = 2;
const BANNER_MS = { shown: 1400, fade: 500 };
/** Time to see the end of the fight before the result covers it. */
const RESULT_DELAY_MS = { won: 700, lost: 1100 };
const NEXT_STAGE = { delayMs: 1500, fadeMs: 500 };

type Key = "left" | "right" | "up" | "down" | "jump" | "shoot" | "ability" | "walk" | "swap" | "pause" | "mute";

/** Longest frame that still counts as smooth: 50 per second. */
const SMOOTH_MS = 20;

export class PlayScene extends GameScene {
  vitals!: Vitals;
  facing: Facing = 1;
  crouching = false;
  hero: Hero = "sunrev";
  arsenal: Arsenal = EMPTY_ARSENAL;
  battle!: Battle;
  projectiles!: Projectiles;
  abilities!: Abilities;
  view!: HeroView;
  private backdrop!: Backdrop;
  private level!: Level;
  private platforms!: Platforms;
  private blades!: Blades;
  private pickups!: Pickups;
  private player!: Phaser.GameObjects.Rectangle;
  private body!: Phaser.Physics.Arcade.Body;
  private target!: Target;
  private aimAt: Point = { x: 1, y: 0 };
  private hud!: Hud;
  private keys!: Record<Key, Phaser.Input.Keyboard.Key[]>;
  private heroKeys: Phaser.Input.Keyboard.Key[] = [];
  private nextShotAt = 0;
  private boostUntil = 0;
  private groundedAt = -Infinity;
  private jumpPressedAt = -Infinity;
  private dropUntil = 0;
  private over = false;
  won = false;
  score = 0;
  difficulty: Difficulty = DIFFICULTIES[0];
  /** Growth cards of this hero, over every run. */
  cards = 0;
  run: Run = startRun();
  /** The run the next start of the scene takes. Without one it begins a new campaign. */
  private upcoming: Run | undefined;
  private stage!: Stage;
  private defeats = 0;
  private gained = 0;
  /** Milliseconds played. It stops with the pause, so cooldowns do too. */
  now = 0;
  /** Nothing has touched the hero since the last duel began. */
  private unhurt = false;
  private moving = false;
  private shotAt = -Infinity;
  private hurtAt = -Infinity;
  private landedAt = -Infinity;
  private leftGroundAt: number | undefined;
  private diedAt: number | undefined;

  constructor() {
    super("play");
  }

  /** Only the image of a later stage is left to load. */
  preload(): void {
    const stage = STAGES[this.upcoming?.stage ?? 0];
    if (stage) Backdrop.preloadStage(this, stage.backdrop);
  }

  create({ hero, difficulty }: { hero?: Hero; difficulty?: Difficulty }): void {
    if (hero) this.hero = hero;
    if (difficulty) this.difficulty = difficulty;
    this.cards = loadGrowth()[this.hero];
    this.run = this.upcoming ?? startRun(0, this.startingLives);
    this.upcoming = undefined;
    const stage = STAGES[this.run.stage];
    if (!stage) throw new Error(`There is no stage ${this.run.stage + 1}`);
    this.stage = stage;
    this.defeats = this.run.defeats;
    this.gained = this.run.gained;
    this.over = this.won = false;
    this.score = this.run.score;
    this.now = 0;
    this.facing = 1;
    this.crouching = false;
    this.groundedAt = this.jumpPressedAt = -Infinity;
    this.dropUntil = this.nextShotAt = this.boostUntil = 0;
    this.arsenal = this.run.arsenal;
    this.shotAt = this.hurtAt = this.landedAt = -Infinity;
    this.leftGroundAt = this.diedAt = undefined;

    this.backdrop = new Backdrop(this, stage.backdrop);
    this.level = new Level(this, this.registry.get("testLevel") ? TEST_LEVEL : stage.map, stage.floorTint);
    const start = this.level.find("P")[0] ?? { x: TILE, y: TILE };
    this.vitals = vitalsFor(this.run, HERO_STATS[this.hero].health, start);

    this.createPlayer(start);
    this.body.setGravityY(this.physics.world.gravity.y * (this.gravity - 1));
    this.platforms = new Platforms(this, this.level, this.body, () => this.now < this.dropUntil);
    this.blades = new Blades(this, this.level);
    this.target = this.createTarget();
    this.battle = new Battle(this, this.level, this.target, this.hero, this.difficulty, stage.boss, (kind, at) => {
      const points = ENEMY_POINTS[kind] * this.difficulty.score;
      this.score += points;
      floatText(this, at, String(points));
      this.gainCards(cardDrop(++this.defeats), at);
      if (this.defeats >= CROWD) achieve("crowd");
      if (this.hero === "sunrev") this.abilities.stored = kind;
    });
    this.projectiles = new Projectiles(this, () => this.battle.everyTarget, (x, y) => this.level.solid(x, y), (at, blastRadius) => {
      if (blastRadius > 0) this.level.crackInside(at, blastRadius);
      else this.level.crack(at.x, at.y);
    });
    this.level.onBreak = (symbol, at) => this.breakStone(symbol, at);
    this.abilities = new Abilities(this, this.battle, this.level, () => powerOf(this.hero, this.cards), () => this.run.stage > 0);
    this.pickups = new Pickups(this, this.level);
    this.view = new HeroView(this);
    this.createKeys();

    this.body.setCollideWorldBounds(true);
    this.limitCamera(this.level.width, this.level.height);
    audio.playSong(this.stage.song);
    this.openLevel();
    const number = this.run.stage + 1;
    this.hud = new Hud(this, `NIVEL ${number}  ${this.difficulty.level === 0 ? stage.name.toUpperCase() : this.difficulty.name}`);
    if (this.run.stage > 0) this.announce(`Nivel ${number}: ${stage.name}`);
    this.events.off("resume", this.releaseKeys).on("resume", this.releaseKeys);
    // Before the physics of the same frame: a sudden slow one must not be a single long step.
    this.events.off("preupdate", this.pacePhysics).on("preupdate", this.pacePhysics);
  }

  override update(_time: number, delta: number): void {
    const now = (this.now += delta);
    this.backdrop.update();
    this.platforms.draw();
    if (this.over) return this.drawHero(now);
    if (this.pressed("mute")) audio.toggle();
    if (this.pressed("pause")) return openOver(this, "play", "pause");
    if (this.diedAt !== undefined) {
      this.battle.update(delta, 1, this.leader());
      this.moveFloor(delta, 1);
      if (now - this.diedAt >= DYING_MS) this.respawn(now);
      this.draw(now);
      return;
    }
    this.chooseHero();
    this.move(now, delta);
    this.shoot(now);
    this.useAbility(now);
    this.projectiles.update(delta);
    this.battle.update(delta, this.abilities.enemyPace(now), this.leader());
    this.moveFloor(delta, this.abilities.enemyPace(now));
    this.pickups.collect(this.player, (kind) => this.take(kind, now));
    this.checkHazards(now);
    this.checkDuels();
    this.draw(now);
  }

  private announce(text: string): void {
    const banner = heading(this, 320, 120, text);
    this.tweens.add({ targets: banner, alpha: 0, delay: BANNER_MS.shown, duration: BANNER_MS.fade, onComplete: () => banner.destroy() });
  }

  /** The camera follows the player through the whole level. */
  private openLevel(): void {
    // Open below, so gaps are deadly.
    this.physics.world.setBounds(0, -200, this.level.width, this.level.height + 600);
    this.followWithCamera(this.player, 0.12, 60);
  }

  /** A duel keeps the player inside its room and the camera still. */
  private checkDuels(): void {
    for (const duel of this.battle.duels) {
      if (duel.awake) {
        if (duel.defeated) this.battle.hostile.clearInside(this.cameras.main.worldView);
        if (!duel.finished) continue;
        return this.settle(duel);
      } else if (!duel.defeated && this.player.x >= duel.arena.left + 80) {
        duel.awake = true;
        this.unhurt = true;
        audio.play("warning");
        audio.playSong(duel === this.battle.boss ? bossSongOf(this.stage) : "boss");
        if (duel === this.battle.nemesis) this.battle.dismissEnemies();
        this.physics.world.setBounds(duel.arena.left, -200, ARENA_WIDTH, this.level.height + 600);
        this.cameras.main.stopFollow();
        this.panCamera({ x: duel.arena.left + ARENA_WIDTH / 2, y: this.level.height }, 500);
      }
    }
  }

  /** Closes a won duel, once. */
  private settle(duel: Duel): void {
    if (duel === this.battle.boss) return this.endRun(true);
    duel.awake = false;
    this.defeatNemesis(duel);
    audio.playSong(this.stage.song);
    this.openLevel();
  }

  private defeatNemesis(at: Point): void {
    const points = NEMESIS_POINTS * this.difficulty.score;
    this.score += points;
    floatText(this, { x: at.x, y: at.y - 40 }, String(points));
    this.gainCards(NEMESIS_CARDS, at);
    achieve(`nemesis:${this.hero}`);
  }

  private get gravity(): number {
    return this.stage.gravity ?? 1;
  }

  /** Belts and blades. Only the blades follow the slow time. */
  private moveFloor(delta: number, pace: number): void {
    this.level.update(delta);
    this.blades.update(delta * pace);
    const { left, right } = this.cameras.main.worldView;
    for (const enemy of this.battle.enemies) {
      const { state, width } = enemy;
      if (!enemy.alive || !ridesBelts(state.kind) || state.x < left - AWAKE_MARGIN || state.x > right + AWAKE_MARGIN) continue;
      const surface = this.level.surface(state.x, state.y, width);
      enemy.state = { ...state, x: dragged({ x: state.x, y: state.y, width }, surface, delta / 1000, this.level) };
    }
  }

  private move(now: number, delta: number): void {
    const input = {
      left: this.held("left"),
      right: this.held("right"),
      up: this.held("up"),
      down: this.held("down"),
    };
    const direction = Number(input.right) - Number(input.left);
    if (direction !== 0) this.facing = direction as Facing;

    const grounded = this.body.blocked.down;
    if (grounded) this.groundedAt = now;
    this.setCrouch(grounded && input.down && direction === 0);
    this.moving = direction !== 0;
    const pace = (now < this.boostUntil ? BOOST : 1) * (this.held("walk") ? WALK : 1);
    const surface = !grounded ? undefined : this.platforms.riding ? "plain" : this.level.surface(this.body.center.x, this.body.bottom, BODY.width);
    this.body.setVelocityX(heroSpeed(this.body.velocity.x, direction * HERO_STATS[this.hero].speed * pace, surface, delta / 1000));
    if (!grounded) this.leftGroundAt ??= now;
    else if (this.leftGroundAt !== undefined) {
      this.landedAt = now;
      audio.play("land");
      this.leftGroundAt = undefined;
    }

    if (this.pressed("jump")) {
      if (this.crouching && this.standsOnPlatform()) this.dropUntil = now + dropMs(this.gravity);
      else this.jumpPressedAt = now;
    }
    if (now - this.jumpPressedAt <= JUMP_BUFFER_MS && now - this.groundedAt <= COYOTE_MS) {
      this.body.setVelocityY(-JUMP);
      audio.play("jump");
      this.jumpPressedAt = this.groundedAt = -Infinity;
    }
    // Releasing early makes a short hop.
    if (this.body.velocity.y < -JUMP / 2 && !this.held("jump")) this.body.setVelocityY(-JUMP / 2);

    this.aimAt = aim(input, this.facing, grounded);
  }

  /** Shots leave from the weapon, or from the drone floating behind Sibila. */
  private muzzle(): Point {
    if (this.hero === "sibila") {
      return { x: this.player.x - this.facing * MUZZLE.sibila, y: this.player.y - (this.crouching ? 44 : 66) };
    }
    const chest = this.player.y - (this.crouching ? 22 : 38);
    return { x: this.player.x + this.aimAt.x * MUZZLE[this.hero], y: chest + this.aimAt.y * MUZZLE[this.hero] };
  }

  private shoot(now: number): void {
    if (this.pressed("swap")) this.arsenal = swap(this.arsenal);
    if (!this.held("shoot") || now < this.nextShotAt) return;
    const weapon = inHand(this.arsenal);
    const from = this.muzzle();
    const marked = this.hero === "sibila" ? this.abilities.marked(this.target, now) : [];
    const aims = marked.length > 0 ? marked.map((target) => towards(from, target)) : [this.aimAt];
    const { cooldownMs } = fire(this.hero, weapon, this.aimAt);
    for (const direction of aims) this.projectiles.launch(from, weapon, fire(this.hero, weapon, direction).shots);
    audio.play(weapon !== "normal" ? weapon : this.hero === "sunrev" ? "slash" : "shot");
    this.nextShotAt = now + cooldownMs;
    this.shotAt = now;
  }

  private useAbility(now: number): void {
    const caster = {
      hero: this.hero,
      feet: { x: this.player.x, y: this.player.y },
      aim: this.aimAt,
      facing: this.facing,
      body: this.target,
      heal: () => {
        this.vitals = heal(this.vitals);
      },
      moveTo: ({ x, y }: Point) => this.body.reset(x, y),
    };
    this.abilities.update(caster, this.pressed("ability"), this.held("ability"), now);
  }

  private breakStone(symbol: string, at: Point): void {
    rubble(this, at);
    if (symbol !== "$") return;
    audio.play("secret");
    floatText(this, { x: at.x, y: at.y - 50 }, "SECRETO");
    // The hole may be too low to enter: the relic comes out to whoever opened it.
    this.pickups.drop("life", { x: at.x + Math.sign(this.player.x - at.x) * TILE, y: at.y });
    this.gainCards(SECRET_CARDS, at);
    achieve("secret", `secret:${this.run.stage + 1}`);
  }

  /** Cards are saved at once, so losing or leaving keeps them. */
  private gainCards(base: number, from: Point): void {
    const count = base * this.difficulty.cards;
    if (count === 0) return;
    const before = levelOf(this.cards);
    saveCards(this.hero, count);
    this.cards = loadGrowth()[this.hero];
    this.gained += count;
    const level = levelOf(this.cards);
    audio.play(level > before ? "level" : "card");
    if (level >= MAX_LEVEL) achieve("mastery");
    flyTo(this, this.add.image(from.x, from.y, "relic-card").setScale(ART_SCALE).setDepth(5), this.target, () => {
      floatText(this, { x: this.target.x, y: this.target.y - 60 }, level > before ? `NIVEL ${level}` : `TARJETA +${count}`);
    });
  }

  private take(kind: PowerUp, now: number): void {
    audio.play("relic");
    if (kind === "speed") this.boostUntil = now + BOOST_MS;
    else if (kind === "shield") this.vitals = addShield(this.vitals);
    else if (kind === "life") this.vitals = addLife(this.vitals);
    else {
      this.arsenal = pickUp(kind);
      achieve(`weapon:${kind}`);
    }
  }

  /** Test level only: changes hero without leaving. */
  private chooseHero(): void {
    if (!this.registry.get("testLevel")) return;
    HEROES.forEach((hero, i) => {
      const key = this.heroKeys[i];
      if (!key || !Phaser.Input.Keyboard.JustDown(key)) return;
      this.hero = hero;
      this.cards = loadGrowth()[hero];
      this.vitals = withMaxHealth(this.vitals, HERO_STATS[hero].health);
      this.abilities.reset();
    });
  }

  private setCrouch(crouching: boolean): void {
    if (crouching === this.crouching) return;
    this.crouching = crouching;
    const height = crouching ? BODY.crouch : BODY.stand;
    this.player.setSize(BODY.width, height).setOrigin(0.5, 1);
    this.body.setSize(BODY.width, height, false);
  }

  private standsOnPlatform(): boolean {
    const y = this.player.y + 2;
    return [this.body.left + 1, this.body.right - 1].every((x) => !this.level.solid(x, y));
  }

  private checkHazards(now: number): void {
    for (const point of this.level.find("C"))
      if (Math.abs(point.x - this.player.x) < TILE) this.vitals = reachCheckpoint(this.vitals, point);

    if (this.player.y > this.level.height + 80) this.apply(fall(this.vitals, now), true);
    else if (this.level.spikes(this.player.x, this.player.y - 4) || this.blades.hurt(this.player.x, this.player.y - 4)) this.apply(hit(this.vitals, now));
  }

  private apply({ outcome, vitals }: DamageResult, fell = false): void {
    if (outcome !== "ignored") this.unhurt = false;
    this.vitals = vitals;
    const now = this.now;
    if (outcome === "hurt" || outcome === "blocked") audio.play("hurt");
    if (outcome === "lifeLost" || outcome === "gameOver") audio.play("death");
    if (outcome === "hurt") {
      this.hurtAt = now;
      this.body.setVelocityY(-JUMP / 2);
    }
    if (outcome === "lifeLost") {
      this.arsenal = EMPTY_ARSENAL;
      this.boostUntil = 0;
      if (fell) this.respawn(now);
      else {
        this.diedAt = now;
        this.body.setVelocityX(0);
      }
    }
    if (outcome === "gameOver") this.endRun(false);
  }

  private respawn(now: number): void {
    this.diedAt = undefined;
    this.hurtAt = -Infinity;
    this.vitals = { ...this.vitals, invulnerableUntil: now + INVULNERABLE_MS };
    this.setCrouch(false);
    const duel = this.battle.duels.find(({ awake }) => awake);
    if (duel) {
      this.cameras.main.panEffect.reset();
      // Both fell at the same time: the win still counts.
      if (duel.defeated) this.settle(duel);
      else {
        duel.sleep();
        audio.playSong(this.stage.song);
        this.openLevel();
      }
      if (this.over) return;
    }
    this.body.reset(this.vitals.checkpoint.x, this.vitals.checkpoint.y);
  }

  private endRun(won: boolean): void {
    if (this.over) return;
    this.over = true;
    this.won = won;
    if (!won) this.diedAt = this.now;
    this.physics.pause();
    if (won) {
      this.gainCards(BOSS_CARDS, this.target);
      achieve(...this.feats());
    }
    const { score, vitals: { lives }, arsenal, defeats, gained } = this;
    const next = won ? nextStage(this.run, { score: bossScore(score, this.difficulty.score), lives, arsenal, defeats, gained }, STAGES.length) : undefined;
    if (next) this.score = next.score;
    else if (won) this.score = victoryScore(score, lives, this.difficulty.score);
    this.draw(this.now);
    if (next) return this.travel(next);
    const result: RunResult = {
      won, score: this.score, lives: this.vitals.lives, hero: this.hero, bonus: this.difficulty.score,
      cards: this.gained, level: levelOf(this.cards), stage: this.run.stage,
    };
    if (won) {
      const story: Story = { ending: result };
      this.time.delayedCall(RESULT_DELAY_MS.won, () => this.scene.launch("story", story));
    } else this.time.delayedCall(RESULT_DELAY_MS.lost, () => this.scene.launch("result", result));
  }

  private get startingLives(): number | undefined {
    return this.registry.get("gentleman") ? MAX_LIVES : undefined;
  }

  /** What beating this boss adds to the achievements. */
  private feats(): string[] {
    const last = this.run.stage + 1 === STAGES.length;
    return [
      `boss:${this.run.stage + 1}`,
      ...(last ? [`ending:${this.hero}`] : []),
      ...(this.unhurt ? ["clean"] : []),
      ...(this.vitals.lives === 1 ? ["edge"] : []),
    ];
  }

  /** After a game over: the next start is a new run from the stage where the hero fell. */
  retryStage(): void {
    this.upcoming = startRun(this.run.stage, this.startingLives);
  }

  /** Leaves for the next stage. */
  private travel(next: Run): void {
    audio.playSong(undefined);
    audio.play("victory");
    this.time.delayedCall(NEXT_STAGE.delayMs, () => {
      this.cameras.main.fadeOut(NEXT_STAGE.fadeMs);
      this.cameras.main.once("camerafadeoutcomplete", () => {
        this.upcoming = next;
        const story: Story = { stage: next.stage };
        this.scene.start("story", story);
      });
    });
  }

  private draw(now: number): void {
    this.drawHero(now);
    const { hero, vitals, arsenal, score } = this;
    this.hud.draw({ hero, vitals, arsenal, score, fast: now < this.boostUntil, growth: growthOf(this.cards), ability: this.abilities.report(hero, now) });
  }

  private drawHero(now: number): void {
    const dead = this.diedAt !== undefined;
    const blinking = !dead && isInvulnerable(this.vitals, now) && Math.floor(now / 80) % 2 === 0;
    const motion = {
      hero: this.hero,
      now,
      grounded: this.leftGroundAt === undefined,
      moving: this.moving,
      walking: this.held("walk"),
      crouching: this.crouching,
      aim: this.aimAt,
      airMs: now - (this.leftGroundAt ?? now),
      falling: this.body.velocity.y > 0,
      sinceShotMs: now - this.shotAt,
      sinceLandMs: now - this.landedAt,
      sinceHurtMs: now - this.hurtAt,
      sinceDeathMs: this.diedAt === undefined ? undefined : now - this.diedAt,
    };
    this.view.draw(motion, this.player.x, this.player.y, this.facing, this.vitals.shield > 0, blinking ? 0.35 : 1);
    const { x, y } = this.muzzle();
    this.view.drawDrone(this.hero === "sibila" && !dead, x, y, this.facing, now - this.shotAt < 120, now);
  }

  private createPlayer(start: Point): void {
    this.player = this.add
      .rectangle(start.x, start.y, BODY.width, BODY.stand)
      .setOrigin(0.5, 1);
    this.physics.add.existing(this.player);
    this.body = this.player.body as Phaser.Physics.Arcade.Body;
    this.body.setMaxVelocityY(620);
    this.physics.add.collider(this.player, this.level.layer, undefined, (_player, tile) => {
      return !this.level.isPlatform(tile as Phaser.Tilemaps.Tile) || this.now >= this.dropUntil;
    });
  }

  /**
   * Physics steps 60 times per second. On a phone that draws 90, one frame of each three would stand still, so there it
   * follows the screen. Slow frames keep the fixed steps: a long one could cross a floor.
   */
  private readonly pacePhysics = (_time: number, delta: number): void => {
    const { world } = this.physics;
    const fixed = delta > SMOOTH_MS;
    if (fixed === world.fixedStep) return;
    world.fixedStep = fixed;
    // Following the screen leaves a debt that would hold the first fixed step back.
    Object.assign(world, { _elapsed: 0 });
  };

  /** Where Sunrev's shadows follow. */
  private leader(): Leader {
    return { x: this.player.x, y: this.player.y, facing: this.facing };
  }

  /** How enemies see the player. */
  private createTarget(): Target {
    const scene = this;
    return {
      width: BODY.width,
      get x() {
        return scene.player.x;
      },
      get y() {
        return scene.player.y - scene.player.height / 2;
      },
      get height() {
        return scene.player.height;
      },
      get alive() {
        return !scene.over && scene.diedAt === undefined;
      },
      damage: () => {
        if (this.diedAt === undefined) this.apply(hit(this.vitals, this.now));
      },
    };
  }

  private createKeys(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error("Keyboard input is required");
    const { LEFT, RIGHT, UP, DOWN, A, D, W, S, SPACE, K, J, X, L, C, SHIFT, Q, ESC, P, M, ONE, TWO, THREE } = Phaser.Input.Keyboard.KeyCodes;
    const add = (...codes: number[]) => codes.map((code) => keyboard.addKey(code));
    this.keys = {
      left: add(LEFT, A),
      right: add(RIGHT, D),
      up: add(UP, W),
      down: add(DOWN, S),
      jump: add(SPACE, K),
      shoot: add(J, X),
      ability: add(L, C),
      walk: add(SHIFT),
      swap: add(Q),
      pause: add(ESC, P),
      mute: add(M),
    };
    this.heroKeys = add(ONE, TWO, THREE);
  }

  /** A key released during the pause never reached this scene. */
  private readonly releaseKeys = (): void => {
    this.input.keyboard?.resetKeys();
  };

  private held(key: Key): boolean {
    return this.keys[key].some((k) => k.isDown);
  }

  /** A key still held from the previous screen is not a new press. */
  private pressed(key: Key): boolean {
    return this.keys[key].filter((k) => Phaser.Input.Keyboard.JustDown(k) && !k.originalEvent?.repeat).length > 0;
  }
}

function towards(from: Point, to: Point): Point {
  const distance = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / distance, y: (to.y - from.y) / distance };
}
