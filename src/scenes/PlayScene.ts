import Phaser from "phaser";
import { aim, type Facing } from "../core/aim.ts";
import { HERO_STATS } from "../core/heroes.ts";
import { TEST_LEVEL, TILE } from "../core/level.ts";
import {
  addLife, addShield, fall, heal, hit, isInvulnerable, newVitals, reachCheckpoint, withMaxHealth,
  type DamageResult, type Point, type Vitals,
} from "../core/vitals.ts";
import { fire, HEROES, type Hero, type Weapon } from "../core/weapons.ts";
import { Abilities } from "../systems/Abilities.ts";
import { Battle } from "../systems/Battle.ts";
import { Level } from "../systems/Level.ts";
import { Pickups, type PowerUp } from "../systems/Pickups.ts";
import { Projectiles, type Target } from "../systems/Projectiles.ts";

const JUMP = 430;
const COYOTE_MS = 90;
const JUMP_BUFFER_MS = 110;
const DROP_MS = 220;
const BOOST = 1.4;
const BOOST_MS = 8000;
const BODY = { width: 24, stand: 56, crouch: 34 };

const HERO_COLORS: Record<Hero, number> = { sunrev: 0x1c1a20, magda: 0xe6ddc8, sibila: 0x35307a };
const WEAPON_NAMES: Record<Weapon, string> = {
  normal: "PROPIA",
  spread: "MULTIPLE",
  laser: "LASER",
  flame: "FUEGO",
  rocket: "COHETE",
};

type Key = "left" | "right" | "up" | "down" | "jump" | "shoot" | "ability";

export class PlayScene extends Phaser.Scene {
  vitals!: Vitals;
  facing: Facing = 1;
  crouching = false;
  hero: Hero = "sunrev";
  weapon: Weapon = "normal";
  battle!: Battle;
  projectiles!: Projectiles;
  abilities!: Abilities;
  private level!: Level;
  private pickups!: Pickups;
  private player!: Phaser.GameObjects.Rectangle;
  private body!: Phaser.Physics.Arcade.Body;
  private aimAt: Point = { x: 1, y: 0 };
  private aimMark!: Phaser.GameObjects.Rectangle;
  private hud!: Phaser.GameObjects.Text;
  private keys!: Record<Key, Phaser.Input.Keyboard.Key[]>;
  private heroKeys: Phaser.Input.Keyboard.Key[] = [];
  private nextShotAt = 0;
  private boostUntil = 0;
  private groundedAt = -Infinity;
  private jumpPressedAt = -Infinity;
  private dropUntil = 0;
  private over = false;

  constructor() {
    super("play");
  }

  create(): void {
    this.over = false;
    this.facing = 1;
    this.crouching = false;
    this.groundedAt = this.jumpPressedAt = -Infinity;
    this.dropUntil = this.nextShotAt = this.boostUntil = 0;
    this.weapon = "normal";

    this.level = new Level(this, TEST_LEVEL);
    for (const { x, y } of this.level.find("C")) this.add.rectangle(x, y, 6, 64, 0x2f6f8f).setOrigin(0.5, 1);
    const start = this.level.find("P")[0] ?? { x: TILE, y: TILE };
    this.vitals = newVitals(HERO_STATS[this.hero].health, start);

    this.createPlayer(start);
    this.battle = new Battle(this, this.level, this.asTarget(), (kind) => {
      if (this.hero === "sunrev") this.abilities.stored = kind;
    });
    this.projectiles = new Projectiles(this, () => this.battle.everyTarget, (x, y) => this.level.solid(x, y));
    this.abilities = new Abilities(this, this.battle, this.level);
    this.pickups = new Pickups(this, this.level);
    this.createKeys();

    // Open below, so gaps are deadly.
    this.physics.world.setBounds(0, -200, this.level.width, this.level.height + 600);
    this.body.setCollideWorldBounds(true);
    this.cameras.main
      .setBounds(0, 0, this.level.width, this.level.height)
      .startFollow(this.player, true, 0.12, 0.12, 0, 60);
    this.hud = this.add
      .text(12, 10, "", { fontFamily: "monospace", fontSize: "14px", color: "#1c1a20" })
      .setScrollFactor(0);
  }

  override update(_time: number, delta: number): void {
    const now = this.time.now;
    if (this.over) {
      if (this.pressed("jump")) this.scene.restart();
      return;
    }
    this.chooseHero();
    this.move(now);
    this.shoot(now);
    this.useAbility(now);
    this.projectiles.update(delta);
    this.battle.update(delta, this.abilities.enemyPace(now));
    this.pickups.collect(this.player, (kind) => this.take(kind, now));
    this.checkHazards(now);
    this.draw(now);
  }

  private move(now: number): void {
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
    this.body.setVelocityX(direction * HERO_STATS[this.hero].speed * (now < this.boostUntil ? BOOST : 1));

    if (this.pressed("jump")) {
      if (this.crouching && this.standsOnPlatform()) this.dropUntil = now + DROP_MS;
      else this.jumpPressedAt = now;
    }
    if (now - this.jumpPressedAt <= JUMP_BUFFER_MS && now - this.groundedAt <= COYOTE_MS) {
      this.body.setVelocityY(-JUMP);
      this.jumpPressedAt = this.groundedAt = -Infinity;
    }
    // Releasing early makes a short hop.
    if (this.body.velocity.y < -JUMP / 2 && !this.held("jump")) this.body.setVelocityY(-JUMP / 2);

    this.aimAt = aim(input, this.facing, grounded);
    const muzzle = this.muzzle();
    this.aimMark.setPosition(muzzle.x, muzzle.y);
  }

  /** Shots leave from the weapon, or from the drone floating behind Sibila. */
  private muzzle(): Point {
    if (this.hero === "sibila") {
      return { x: this.player.x - this.facing * 20, y: this.player.y - (this.crouching ? 44 : 66) };
    }
    const chest = this.player.y - (this.crouching ? 22 : 38);
    return { x: this.player.x + this.aimAt.x * 22, y: chest + this.aimAt.y * 22 };
  }

  private shoot(now: number): void {
    if (!this.held("shoot") || now < this.nextShotAt) return;
    const { cooldownMs, shots } = fire(this.hero, this.weapon, this.aimAt);
    this.projectiles.launch(this.muzzle(), this.weapon, shots);
    this.nextShotAt = now + cooldownMs;
  }

  private useAbility(now: number): void {
    const caster = {
      hero: this.hero,
      feet: { x: this.player.x, y: this.player.y },
      aim: this.aimAt,
      facing: this.facing,
      heal: () => {
        this.vitals = heal(this.vitals);
      },
      moveTo: ({ x, y }: Point) => this.body.reset(x, y),
    };
    this.abilities.update(caster, this.pressed("ability"), this.held("ability"), now);
  }

  private take(kind: PowerUp, now: number): void {
    if (kind === "speed") this.boostUntil = now + BOOST_MS;
    else if (kind === "shield") this.vitals = addShield(this.vitals);
    else if (kind === "life") this.vitals = addLife(this.vitals);
    else this.weapon = kind;
  }

  /** Test level only, until the character select screen exists. */
  private chooseHero(): void {
    HEROES.forEach((hero, i) => {
      const key = this.heroKeys[i];
      if (!key || !Phaser.Input.Keyboard.JustDown(key)) return;
      this.hero = hero;
      this.vitals = withMaxHealth(this.vitals, HERO_STATS[hero].health);
      this.abilities.reset();
      this.player.setFillStyle(HERO_COLORS[hero]);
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

    if (this.player.y > this.level.height + 80) this.apply(fall(this.vitals, now));
    else if (this.level.spikes(this.player.x, this.player.y - 4)) this.apply(hit(this.vitals, now));
  }

  private apply({ outcome, vitals }: DamageResult): void {
    this.vitals = vitals;
    if (outcome === "hurt") this.body.setVelocityY(-JUMP / 2);
    if (outcome === "lifeLost") {
      this.weapon = "normal";
      this.boostUntil = 0;
      this.body.reset(vitals.checkpoint.x, vitals.checkpoint.y);
    }
    if (outcome === "gameOver") this.endRun();
  }

  private endRun(): void {
    this.over = true;
    this.physics.pause();
    const { centerX, centerY } = this.cameras.main;
    this.add
      .text(centerX, centerY, "GAME OVER\nSaltar para reintentar", {
        fontFamily: "monospace",
        fontSize: "24px",
        color: "#1c1a20",
        align: "center",
      })
      .setOrigin(0.5)
      .setScrollFactor(0);
    this.draw(this.time.now);
  }

  private draw(now: number): void {
    const blinking = isInvulnerable(this.vitals, now) && Math.floor(now / 80) % 2 === 0;
    const { lives, health, maxHealth, shield } = this.vitals;
    this.player.setAlpha(blinking ? 0.3 : 1).setStrokeStyle(shield > 0 ? 2 : 0, 0x3557a8);
    this.hud.setText(
      `${HERO_STATS[this.hero].name}  VIDAS ${lives}  SALUD ${health}/${maxHealth}  ARMA ${WEAPON_NAMES[this.weapon]}` +
        (shield > 0 ? `  ESCUDO ${shield}` : "") +
        (now < this.boostUntil ? "  VELOZ" : "") +
        `\n${this.abilities.status(this.hero, now)}`,
    );
  }

  private createPlayer(start: Point): void {
    this.player = this.add
      .rectangle(start.x, start.y, BODY.width, BODY.stand, HERO_COLORS[this.hero])
      .setOrigin(0.5, 1);
    this.physics.add.existing(this.player);
    this.body = this.player.body as Phaser.Physics.Arcade.Body;
    this.body.setMaxVelocityY(620);
    this.aimMark = this.add.rectangle(0, 0, 8, 8, 0xf2b63d);
    this.physics.add.collider(this.player, this.level.layer, undefined, (_player, tile) => {
      return !this.level.isPlatform(tile as Phaser.Tilemaps.Tile) || this.time.now >= this.dropUntil;
    });
  }

  /** How enemies see the player. */
  private asTarget(): Target {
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
        return !scene.over;
      },
      damage: () => this.apply(hit(this.vitals, this.time.now)),
    };
  }

  private createKeys(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error("Keyboard input is required");
    const { LEFT, RIGHT, UP, DOWN, A, D, W, S, SPACE, K, J, X, L, C, ONE, TWO, THREE } = Phaser.Input.Keyboard.KeyCodes;
    const add = (...codes: number[]) => codes.map((code) => keyboard.addKey(code));
    this.keys = {
      left: add(LEFT, A),
      right: add(RIGHT, D),
      up: add(UP, W),
      down: add(DOWN, S),
      jump: add(SPACE, K),
      shoot: add(J, X),
      ability: add(L, C),
    };
    this.heroKeys = add(ONE, TWO, THREE);
  }

  private held(key: Key): boolean {
    return this.keys[key].some((k) => k.isDown);
  }

  private pressed(key: Key): boolean {
    return this.keys[key].filter((k) => Phaser.Input.Keyboard.JustDown(k)).length > 0;
  }
}
