import Phaser from "phaser";
import { CROWD } from "../core/achievements.ts";
import type { Facing } from "../core/aim.ts";
import { ART_SCALE } from "../core/art.ts";
import { EMPTY_ARSENAL, pickUp, type Arsenal } from "../core/arsenal.ts";
import { ARENA_WIDTH } from "../core/boss.ts";
import type { Action, Seat } from "../core/controls.ts";
import { DIFFICULTIES, type Difficulty } from "../core/difficulty.ts";
import { BOSS_CARDS, cardDrop, growthOf, levelOf, MAX_LEVEL, NEMESIS_CARDS } from "../core/growth.ts";
import { HERO_STATS } from "../core/heroes.ts";
import { TEST_LEVEL, TILE } from "../core/level.ts";
import { dragged, JUMP, ridesBelts } from "../core/motion.ts";
import { nextStage, rested, startRun, vitalsFor, type Partner, type Run } from "../core/run.ts";
import { bossScore, ENEMY_POINTS, NEMESIS_POINTS, victoryScore } from "../core/score.ts";
import { bossSongOf, STAGES, type Stage } from "../core/stages.ts";
import {
  addLife, addShield, fall, hit, INVULNERABLE_MS, MAX_LIVES, reachCheckpoint, withMaxHealth,
  type DamageResult, type Point, type Vitals,
} from "../core/vitals.ts";
import { HEROES, type Hero } from "../core/weapons.ts";
import type { Abilities } from "../systems/Abilities.ts";
import { achieve } from "../systems/achieve.ts";
import { audio } from "../systems/Audio.ts";
import { Backdrop } from "../systems/Backdrop.ts";
import { Battle } from "../systems/Battle.ts";
import { Blades } from "../systems/Blades.ts";
import type { Duel } from "../systems/Boss.ts";
import { floatText, flyTo, rubble } from "../systems/effects.ts";
import { GameScene } from "../systems/GameScene.ts";
import type { HeroView } from "../systems/HeroView.ts";
import { DuoHud, SoloHud, type HeroState, type Hud } from "../systems/Hud.ts";
import { Level } from "../systems/Level.ts";
import { Pickups, type PowerUp } from "../systems/Pickups.ts";
import { Platforms } from "../systems/Platforms.ts";
import { Player } from "../systems/Player.ts";
import { Projectiles, type Target } from "../systems/Projectiles.ts";
import { loadGrowth, saveCards } from "../systems/Records.ts";
import { heading, openOver } from "../systems/ui.ts";
import type { RunResult } from "./ResultScene.ts";
import type { Entrance, Story } from "./StoryScene.ts";

const DYING_MS = 900;
/** Belts move the enemies this close to the view, the same that are awake. */
const AWAKE_MARGIN = 64;
const SECRET_CARDS = 2;
const BANNER_MS = { shown: 1400, fade: 500 };
/** Time to see the end of the fight before the result covers it. */
const RESULT_DELAY_MS = { won: 700, lost: 1100 };
const NEXT_STAGE = { delayMs: 1500, fadeMs: 500 };
/** Farthest that two players can be: the screen, less what the camera takes to reach them. */
const LEASH = 540;
/** Distance between two heroes that start together. */
const APART = 30;

/** Longest frame that still counts as smooth: 50 per second. */
const SMOOTH_MS = 20;

export class PlayScene extends GameScene {
  /** Hero of the first player, and of the second one when there are two. */
  hero: Hero = "sunrev";
  partner: Hero | undefined;
  players: Player[] = [];
  battle!: Battle;
  projectiles!: Projectiles;
  private backdrop!: Backdrop;
  private level!: Level;
  private platforms!: Platforms;
  private blades!: Blades;
  private pickups!: Pickups;
  private hud!: Hud;
  /** Middle point of two players, for the camera. */
  private middle!: Phaser.GameObjects.Rectangle;
  private heroKeys: Phaser.Input.Keyboard.Key[] = [];
  private over = false;
  won = false;
  score = 0;
  difficulty: Difficulty = DIFFICULTIES[0];
  run: Run = startRun();
  /** The run the next start of the scene takes. Without one it begins a new campaign. */
  private upcoming: Run | undefined;
  private stage!: Stage;
  private defeats = 0;
  private gained = 0;
  /** Milliseconds played. It stops with the pause, so cooldowns do too. */
  now = 0;
  /** Nothing has touched the heroes since the last duel began. */
  private unhurt = false;

  constructor() {
    super("play");
  }

  /** Only the image of a later stage is left to load. */
  preload(): void {
    const stage = STAGES[this.upcoming?.stage ?? 0];
    if (stage) Backdrop.preloadStage(this, stage.backdrop);
  }

  create(entrance: Partial<Entrance>): void {
    if (entrance.hero) [this.hero, this.partner] = [entrance.hero, entrance.partner];
    if (entrance.difficulty) this.difficulty = entrance.difficulty;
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

    this.backdrop = new Backdrop(this, stage.backdrop);
    this.level = new Level(this, this.registry.get("testLevel") ? TEST_LEVEL : stage.map, stage.floorTint);
    this.level.onBreak = (symbol, at) => this.breakStone(symbol, at);
    this.players = this.createPlayers();
    this.platforms = new Platforms(this, this.level, this.players);
    this.blades = new Blades(this, this.level);
    const targets = this.players.map(({ target }) => target);
    this.battle = new Battle(this, this.level, targets, this.hero, this.difficulty, stage.boss, (kind, at) => {
      const points = ENEMY_POINTS[kind] * this.difficulty.score;
      this.score += points;
      floatText(this, at, String(points));
      this.gainCards(cardDrop(++this.defeats), at);
      if (this.defeats >= CROWD) achieve("crowd");
      for (const { hero, abilities } of this.players) if (hero === "sunrev") abilities.stored = kind;
    });
    this.projectiles = new Projectiles(this, () => this.battle.everyTarget, (x, y) => this.level.solid(x, y), (at, blastRadius) => {
      if (blastRadius > 0) this.level.crackInside(at, blastRadius);
      else this.level.crack(at.x, at.y);
    });
    const { level, platforms, battle, projectiles, gravity } = this;
    for (const player of this.players) player.enter(this, { level, platforms, battle, projectiles, gravity, bossBeaten: () => this.run.stage > 0 });
    this.pickups = new Pickups(this, this.level);
    const { ONE, TWO, THREE } = Phaser.Input.Keyboard.KeyCodes;
    this.heroKeys = [ONE, TWO, THREE].map((code) => this.input.keyboard!.addKey(code));

    this.middle = this.add.rectangle(this.first.shape.x, this.first.shape.y, 1, 1).setVisible(false);
    this.limitCamera(this.level.width, this.level.height);
    audio.playSong(this.stage.song);
    this.openLevel();
    const number = this.run.stage + 1;
    const title = `NIVEL ${number}  ${this.difficulty.level === 0 ? stage.name.toUpperCase() : this.difficulty.name}`;
    this.hud = this.together ? new DuoHud(this, title) : new SoloHud(this, title);
    if (this.run.stage > 0) this.announce(`Nivel ${number}: ${stage.name}`);
    this.events.off("resume", this.releaseKeys).on("resume", this.releaseKeys);
    // Before the physics of the same frame: a sudden slow one must not be a single long step.
    this.events.off("preupdate", this.pacePhysics).on("preupdate", this.pacePhysics);
  }

  override update(_time: number, delta: number): void {
    const now = (this.now += delta);
    this.backdrop.update();
    this.platforms.draw();
    if (this.over) return this.drawHeroes(now);
    if (this.pressed("mute")) audio.toggle();
    if (this.pressed("pause")) return openOver(this, "play", "pause");
    const standing = this.players.filter((player) => player.standing);
    if (standing.length === 0) {
      this.battle.update(delta, 1, this.leader);
      this.moveFloor(delta, 1);
      this.bringBack(now);
      this.draw(now);
      return;
    }
    this.chooseHero();
    for (const player of standing) player.move(now, delta);
    if (this.together) this.stayTogether(standing);
    for (const player of standing) player.shoot(now);
    for (const player of standing) player.useAbility(now, () => this.healAll());
    this.projectiles.update(delta);
    const pace = Math.min(...this.players.map(({ abilities }) => abilities.enemyPace(now)));
    this.battle.update(delta, pace, this.leader);
    this.moveFloor(delta, pace);
    for (const player of standing) this.pickups.collect(player.shape, (kind) => this.take(player, kind));
    for (const player of standing) if (player.standing && !this.over) this.checkHazards(player, now);
    this.bringBack(now);
    this.checkDuels();
    this.draw(now);
  }

  get together(): boolean {
    return this.partner !== undefined;
  }

  private get first(): Player {
    return this.players[0]!;
  }

  private createPlayers(): Player[] {
    const start = this.level.find("P")[0] ?? { x: TILE, y: TILE };
    const create = (hero: Hero, seat: Seat, { lives, arsenal }: Partner, at: Point) =>
      new Player(this, {
        hero, seat, arsenal,
        vitals: vitalsFor({ lives }, HERO_STATS[hero].health, at),
        clock: () => this.now,
        over: () => this.over,
        hurt: (player) => this.apply(player, hit(player.vitals, this.now)),
      });
    if (!this.partner) return [create(this.hero, "solo", this.run, start)];
    const partner = this.run.partner ?? { lives: this.run.lives, arsenal: EMPTY_ARSENAL };
    return [create(this.hero, "first", this.run, start), create(this.partner, "second", partner, { x: start.x + APART, y: start.y })];
  }

  private announce(text: string): void {
    const banner = heading(this, 320, 120, text);
    this.tweens.add({ targets: banner, alpha: 0, delay: BANNER_MS.shown, duration: BANNER_MS.fade, onComplete: () => banner.destroy() });
  }

  /** The camera follows the player, or the middle of two, through the whole level. */
  private openLevel(): void {
    // Open below, so gaps are deadly.
    this.physics.world.setBounds(0, -200, this.level.width, this.level.height + 600);
    this.followWithCamera(this.together ? this.middle : this.first.shape, 0.12, 60);
  }

  /** Nobody leaves the screen that both share: whoever goes too far from the other stops, and drags nobody. */
  private stayTogether(standing: readonly Player[]): void {
    for (const player of standing) {
      const other = standing.find((one) => one !== player);
      const goingAway = other && (player.shape.x - other.shape.x) * player.body.velocity.x > 0;
      if (goingAway) player.confine(other.shape.x - LEASH, other.shape.x + LEASH);
    }
    const middle = (axis: "x" | "y") => standing.reduce((sum, { shape }) => sum + shape[axis], 0) / standing.length;
    this.middle.setPosition(middle("x"), middle("y"));
  }

  /** A duel keeps the players inside its room and the camera still. */
  private checkDuels(): void {
    for (const duel of this.battle.duels) {
      if (duel.awake) {
        if (duel.defeated) this.battle.hostile.clearInside(this.cameras.main.worldView);
        if (!duel.finished) continue;
        return this.settle(duel);
      } else if (!duel.defeated && this.players.some((player) => player.standing && player.shape.x >= duel.arena.left + 80)) {
        duel.awake = true;
        this.unhurt = true;
        audio.play("warning");
        audio.playSong(duel === this.battle.boss ? bossSongOf(this.stage) : "boss");
        if (duel === this.battle.nemesis) this.battle.dismissEnemies();
        this.physics.world.setBounds(duel.arena.left, -200, ARENA_WIDTH, this.level.height + 600);
        // Whoever was behind comes in too: the door has closed.
        for (const player of this.players) if (player.standing && player.shape.x < duel.arena.left) player.place({ x: duel.arena.left + 40, y: duel.arena.floor });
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

  private healAll(): void {
    for (const player of this.players) player.heal();
  }

  private breakStone(symbol: string, at: Point): void {
    rubble(this, at);
    if (symbol !== "$") return;
    audio.play("secret");
    floatText(this, { x: at.x, y: at.y - 50 }, "SECRETO");
    // The hole may be too low to enter: the relic comes out to whoever opened it.
    this.pickups.drop("life", { x: at.x + Math.sign(this.first.shape.x - at.x) * TILE, y: at.y });
    this.gainCards(SECRET_CARDS, at);
    achieve("secret", `secret:${this.run.stage + 1}`);
  }

  /** Cards are saved at once, so losing or leaving keeps them. Every hero on the stage gets them. */
  private gainCards(base: number, from: Point): void {
    const count = base * this.difficulty.cards;
    if (count === 0) return;
    this.gained += count;
    for (const player of this.players) {
      const before = player.level;
      saveCards(player.hero, count);
      player.cards = loadGrowth()[player.hero];
      const { level, target } = player;
      audio.play(level > before ? "level" : "card");
      if (level >= MAX_LEVEL) achieve("mastery");
      flyTo(this, this.add.image(from.x, from.y, "relic-card").setScale(ART_SCALE).setDepth(5), target, () => {
        floatText(this, { x: target.x, y: target.y - 60 }, level > before ? `NIVEL ${level}` : `TARJETA +${count}`);
      });
    }
  }

  private take(player: Player, kind: PowerUp): void {
    audio.play("relic");
    if (kind === "speed") player.boost();
    else if (kind === "shield") player.vitals = addShield(player.vitals);
    else if (kind === "life") player.vitals = addLife(player.vitals);
    else {
      player.arsenal = pickUp(kind);
      achieve(`weapon:${kind}`);
    }
  }

  /** Test level only: changes hero without leaving. */
  private chooseHero(): void {
    if (!this.registry.get("testLevel")) return;
    HEROES.forEach((hero, i) => {
      const key = this.heroKeys[i];
      if (!key || !Phaser.Input.Keyboard.JustDown(key)) return;
      const player = this.first;
      this.hero = player.hero = hero;
      player.cards = loadGrowth()[hero];
      player.vitals = withMaxHealth(player.vitals, HERO_STATS[hero].health);
      player.abilities.reset();
    });
  }

  private checkHazards(player: Player, now: number): void {
    const { x, y } = player.shape;
    for (const point of this.level.find("C"))
      if (Math.abs(point.x - x) < TILE) for (const each of this.players) each.vitals = reachCheckpoint(each.vitals, point);

    if (y > this.level.height + 80) this.apply(player, fall(player.vitals, now), true);
    else if (this.level.spikes(x, y - 4) || this.blades.hurt(x, y - 4)) this.apply(player, hit(player.vitals, now));
  }

  private apply(player: Player, { outcome, vitals }: DamageResult, fell = false): void {
    if (outcome !== "ignored") this.unhurt = false;
    player.vitals = vitals;
    const now = this.now;
    if (outcome === "hurt" || outcome === "blocked") audio.play("hurt");
    if (outcome === "lifeLost" || outcome === "gameOver") audio.play("death");
    if (outcome === "hurt") {
      player.hurtAt = now;
      player.body.setVelocityY(-JUMP / 2);
    }
    if (outcome === "lifeLost") {
      player.arsenal = EMPTY_ARSENAL;
      player.boostUntil = 0;
      if (fell) this.respawn(player, now);
      else {
        player.diedAt = now;
        player.body.setVelocityX(0);
      }
    }
    if (outcome !== "gameOver") return;
    player.out = true;
    player.diedAt = now;
    player.body.setVelocityX(0);
    if (this.players.every(({ out }) => out)) this.endRun(false);
  }

  /** Whoever finished dying returns, if there are lives left. */
  private bringBack(now: number): void {
    for (const player of this.players)
      if (!player.out && player.diedAt !== undefined && now - player.diedAt >= DYING_MS && !this.over) this.respawn(player, now);
  }

  private respawn(player: Player, now: number): void {
    player.diedAt = undefined;
    player.hurtAt = -Infinity;
    player.vitals = { ...player.vitals, invulnerableUntil: now + INVULNERABLE_MS };
    const partner = this.players.find((other) => other !== player && other.standing);
    // Beside the one who is still fighting.
    if (partner) return player.place(partner.safe);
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
    player.place(player.vitals.checkpoint);
  }

  private endRun(won: boolean): void {
    if (this.over) return;
    this.over = true;
    this.won = won;
    if (!won) for (const player of this.players) player.diedAt ??= this.now;
    this.physics.pause();
    if (won) {
      this.gainCards(BOSS_CARDS, this.first.target);
      achieve(...this.feats());
    }
    const { score, defeats, gained, first, players: [, second] } = this;
    const lives = this.players.reduce((sum, { vitals }) => sum + vitals.lives, 0);
    const progress = {
      score: bossScore(score, this.difficulty.score), defeats, gained, arsenal: first.arsenal, lives: rested(first.vitals.lives),
      ...(second ? { partner: { lives: rested(second.vitals.lives), arsenal: second.arsenal } } : {}),
    };
    const next = won ? nextStage(this.run, progress, STAGES.length) : undefined;
    if (next) this.score = next.score;
    else if (won) this.score = victoryScore(score, lives, this.difficulty.score);
    this.draw(this.now);
    if (next) return this.travel(next);
    const result: RunResult = {
      won, score: this.score, lives, hero: this.hero, bonus: this.difficulty.score,
      cards: this.gained, level: levelOf(first.cards), stage: this.run.stage, together: this.together,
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
      ...(last ? this.players.map(({ hero }) => `ending:${hero}`) : []),
      ...(this.unhurt ? ["clean"] : []),
      ...(this.players.some(({ vitals }) => vitals.lives === 1) ? ["edge"] : []),
      ...(this.together ? ["together"] : []),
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
    this.drawHeroes(now);
    this.hud.draw(this.players.map((player) => this.report(player, now)), this.score);
  }

  private report({ hero, vitals, arsenal, fast, cards, abilities }: Player, now: number): HeroState {
    return { hero, vitals, arsenal, fast, growth: growthOf(cards), ability: abilities.report(hero, now) };
  }

  private drawHeroes(now: number): void {
    for (const player of this.players) player.draw(now, this.over);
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

  /** Whom the shadows follow: Sunrev, when he is here. */
  private get leader() {
    return (this.players.find(({ hero }) => hero === "sunrev") ?? this.first).leader;
  }

  /** A key released during the pause never reached this scene. */
  private readonly releaseKeys = (): void => {
    this.input.keyboard?.resetKeys();
  };

  private pressed(action: Action): boolean {
    return this.players.filter((player) => player.pressed(action)).length > 0;
  }

  // The first player, as the browser checks see it.

  get vitals(): Vitals {
    return this.first.vitals;
  }

  set vitals(vitals: Vitals) {
    this.first.vitals = vitals;
  }

  get arsenal(): Arsenal {
    return this.first.arsenal;
  }

  set arsenal(arsenal: Arsenal) {
    this.first.arsenal = arsenal;
  }

  get facing(): Facing {
    return this.first.facing;
  }

  set facing(facing: Facing) {
    this.first.facing = facing;
  }

  get player(): Phaser.GameObjects.Rectangle {
    return this.first.shape;
  }

  get body(): Phaser.Physics.Arcade.Body {
    return this.first.body;
  }

  get target(): Target {
    return this.first.target;
  }

  get abilities(): Abilities {
    return this.first.abilities;
  }

  get view(): HeroView {
    return this.first.view;
  }

  get aimAt(): Point {
    return this.first.aimAt;
  }

  get crouching(): boolean {
    return this.first.crouching;
  }

  get cards(): number {
    return this.first.cards;
  }

  get shotAt(): number {
    return this.first.shotAt;
  }

  get diedAt(): number | undefined {
    return this.first.diedAt;
  }

  get keys(): Player["keys"] {
    return this.first.keys;
  }

  held(action: Action): boolean {
    return this.first.held(action);
  }
}
