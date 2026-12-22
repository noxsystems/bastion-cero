import Phaser from "phaser";
import { aim, type Facing } from "../core/aim.ts";
import { inHand, swap, type Arsenal } from "../core/arsenal.ts";
import { BINDINGS, KEY_NUMBERS, type Action, type Seat } from "../core/controls.ts";
import { levelOf, powerOf } from "../core/growth.ts";
import { HERO_STATS } from "../core/heroes.ts";
import { dropMs, heroSpeed, JUMP, WALK } from "../core/motion.ts";
import type { Leader } from "../core/shadow.ts";
import { heal, isInvulnerable, type Point, type Vitals } from "../core/vitals.ts";
import { fire, type Hero } from "../core/weapons.ts";
import { Abilities } from "./Abilities.ts";
import { audio } from "./Audio.ts";
import type { Battle } from "./Battle.ts";
import { HeroView } from "./HeroView.ts";
import type { Level } from "./Level.ts";
import type { Platforms } from "./Platforms.ts";
import type { Projectiles, Target } from "./Projectiles.ts";
import { loadGrowth } from "./Records.ts";
import { INK, label } from "./ui.ts";

const COYOTE_MS = 90;
const JUMP_BUFFER_MS = 110;
const BOOST = 1.4;
const BOOST_MS = 8000;
const BODY = { width: 24, stand: 56, crouch: 34 };
/** Distance from the body to where shots appear. */
const MUZZLE: Record<Hero, number> = { sunrev: 24, magda: 34, sibila: 20 };
const TAG_ABOVE = 86;

/** What the stage gives to whoever plays in it. */
export interface Ground {
  readonly level: Level;
  readonly platforms: Platforms;
  readonly battle: Battle;
  readonly projectiles: Projectiles;
  /** Part of the usual gravity. */
  readonly gravity: number;
  /** The gatekeeper has already fallen in this campaign. */
  readonly bossBeaten: () => boolean;
}

/** Whoever holds the controls of one hero: the body, what it carries and what it does. */
export class Player {
  hero: Hero;
  vitals: Vitals;
  arsenal: Arsenal;
  facing: Facing = 1;
  crouching = false;
  /** Growth cards of this hero, over every run. */
  cards: number;
  abilities!: Abilities;
  readonly view: HeroView;
  readonly shape: Phaser.GameObjects.Rectangle;
  readonly body: Phaser.Physics.Arcade.Body;
  /** How enemies see it. */
  readonly target: Target;
  readonly keys: Record<Action, Phaser.Input.Keyboard.Key[]>;
  aimAt: Point = { x: 1, y: 0 };
  shotAt = -Infinity;
  hurtAt = -Infinity;
  diedAt: number | undefined;
  /** Without lives, while the partner goes on. */
  out = false;
  boostUntil = 0;
  /** Last firm place, where a fallen partner comes back. */
  safe: Point;
  private ground!: Ground;
  private nextShotAt = 0;
  private groundedAt = -Infinity;
  private jumpPressedAt = -Infinity;
  private dropUntil = 0;
  private moving = false;
  private landedAt = -Infinity;
  private leftGroundAt: number | undefined;
  private readonly tag: Phaser.GameObjects.Text | undefined;
  private readonly clock: () => number;

  constructor(
    scene: Phaser.Scene,
    { hero, seat, vitals, arsenal, clock, over, hurt }: {
      hero: Hero; seat: Seat; vitals: Vitals; arsenal: Arsenal;
      clock: () => number;
      /** The run has ended: nobody chases anyone. */
      over: () => boolean;
      hurt: (player: Player) => void;
    },
  ) {
    this.hero = hero;
    this.vitals = vitals;
    this.arsenal = arsenal;
    this.clock = clock;
    this.cards = loadGrowth()[hero];
    this.safe = vitals.checkpoint;
    this.shape = scene.add.rectangle(vitals.checkpoint.x, vitals.checkpoint.y, BODY.width, BODY.stand).setOrigin(0.5, 1);
    scene.physics.add.existing(this.shape);
    this.body = this.shape.body as Phaser.Physics.Arcade.Body;
    this.body.setMaxVelocityY(620).setCollideWorldBounds(true);
    this.view = new HeroView(scene);
    if (seat !== "solo") this.tag = label(scene, 0, 0, seat === "first" ? "1" : "2", { origin: 0.5, color: seat === "first" ? INK.ember : INK.steel }).setScrollFactor(1);
    this.keys = createKeys(scene, seat);
    this.target = createTarget(this, over, () => hurt(this));
  }

  /** Everything the stage has, once it is built around the body. */
  enter(scene: Phaser.Scene, ground: Ground): void {
    const { level, battle, gravity } = ground;
    this.ground = ground;
    this.body.setGravityY(scene.physics.world.gravity.y * (gravity - 1));
    scene.physics.add.collider(this.shape, level.layer, undefined, (_shape, tile) => {
      return !level.isPlatform(tile as Phaser.Tilemaps.Tile) || !this.dropping;
    });
    this.abilities = new Abilities(scene, battle, level, () => powerOf(this.hero, this.cards), ground.bossBeaten);
  }

  get dropping(): boolean {
    return this.clock() < this.dropUntil;
  }

  /** Able to act: neither dying nor out of lives. */
  get standing(): boolean {
    return !this.out && this.diedAt === undefined;
  }

  get fast(): boolean {
    return this.clock() < this.boostUntil;
  }

  get level(): number {
    return levelOf(this.cards);
  }

  get leader(): Leader {
    return { x: this.shape.x, y: this.shape.y, facing: this.facing };
  }

  held(action: Action): boolean {
    return this.keys[action].some((key) => key.isDown);
  }

  /** A key still held from the previous screen is not a new press. */
  pressed(action: Action): boolean {
    return this.keys[action].filter((key) => Phaser.Input.Keyboard.JustDown(key) && !key.originalEvent?.repeat).length > 0;
  }

  boost(): void {
    this.boostUntil = this.clock() + BOOST_MS;
  }

  heal(): void {
    if (this.standing) this.vitals = heal(this.vitals);
  }

  /** Puts the body somewhere, standing and still. */
  place({ x, y }: Point): void {
    this.setCrouch(false);
    this.body.reset(x, y);
  }

  move(now: number, delta: number): void {
    const { level, platforms, gravity } = this.ground;
    const input = { left: this.held("left"), right: this.held("right"), up: this.held("up"), down: this.held("down") };
    const direction = Number(input.right) - Number(input.left);
    if (direction !== 0) this.facing = direction as Facing;

    const grounded = this.body.blocked.down;
    const riding = platforms.carries(this.body);
    if (grounded) this.groundedAt = now;
    this.setCrouch(grounded && input.down && direction === 0);
    this.moving = direction !== 0;
    const pace = (this.fast ? BOOST : 1) * (this.held("walk") ? WALK : 1);
    const surface = !grounded ? undefined : riding ? "plain" : level.surface(this.body.center.x, this.body.bottom, BODY.width);
    this.body.setVelocityX(heroSpeed(this.body.velocity.x, direction * HERO_STATS[this.hero].speed * pace, surface, delta / 1000));
    if (grounded && !riding && !level.spikes(this.shape.x, this.shape.y - 4)) this.safe = { x: this.shape.x, y: this.shape.y };
    if (!grounded) this.leftGroundAt ??= now;
    else if (this.leftGroundAt !== undefined) {
      this.landedAt = now;
      audio.play("land");
      this.leftGroundAt = undefined;
    }

    if (this.pressed("jump")) {
      if (this.crouching && this.standsOnPlatform()) this.dropUntil = now + dropMs(gravity);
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

  /** Keeps the body between two sides, such as those of the screen. */
  confine(left: number, right: number): void {
    const inside = Phaser.Math.Clamp(this.body.x, left, right - this.body.width);
    if (inside === this.body.x) return;
    this.body.x = inside;
    this.shape.x = inside + this.body.width / 2;
    this.body.setVelocityX(0);
  }

  shoot(now: number): void {
    if (this.pressed("swap")) this.arsenal = swap(this.arsenal);
    if (!this.held("shoot") || now < this.nextShotAt) return;
    const weapon = inHand(this.arsenal);
    const from = this.muzzle();
    const marked = this.hero === "sibila" ? this.abilities.marked(this.target, now) : [];
    const aims = marked.length > 0 ? marked.map((target) => towards(from, target)) : [this.aimAt];
    const { cooldownMs } = fire(this.hero, weapon, this.aimAt);
    for (const direction of aims) this.ground.projectiles.launch(from, weapon, fire(this.hero, weapon, direction).shots);
    audio.play(weapon !== "normal" ? weapon : this.hero === "sunrev" ? "slash" : "shot");
    this.nextShotAt = now + cooldownMs;
    this.shotAt = now;
  }

  /** `healAll` is what Magda gives: life for her and for her partner. */
  useAbility(now: number, healAll: () => void): void {
    const caster = {
      hero: this.hero,
      feet: { x: this.shape.x, y: this.shape.y },
      aim: this.aimAt,
      facing: this.facing,
      body: this.target,
      heal: healAll,
      moveTo: ({ x, y }: Point) => this.body.reset(x, y),
    };
    this.abilities.update(caster, this.pressed("ability"), this.held("ability"), now);
  }

  draw(now: number, over: boolean): void {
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
    const { x, y } = this.shape;
    this.view.draw(motion, x, y, this.facing, this.vitals.shield > 0, blinking ? 0.35 : 1);
    const muzzle = this.muzzle();
    this.view.drawDrone(this.hero === "sibila" && !dead, muzzle.x, muzzle.y, this.facing, now - this.shotAt < 120, now);
    this.tag?.setPosition(x, y - TAG_ABOVE).setVisible(!dead && !over);
  }

  private muzzle(): Point {
    const { x, y } = this.shape;
    if (this.hero === "sibila") return { x: x - this.facing * MUZZLE.sibila, y: y - (this.crouching ? 44 : 66) };
    const chest = y - (this.crouching ? 22 : 38);
    return { x: x + this.aimAt.x * MUZZLE[this.hero], y: chest + this.aimAt.y * MUZZLE[this.hero] };
  }

  private setCrouch(crouching: boolean): void {
    if (crouching === this.crouching) return;
    this.crouching = crouching;
    const height = crouching ? BODY.crouch : BODY.stand;
    this.shape.setSize(BODY.width, height).setOrigin(0.5, 1);
    this.body.setSize(BODY.width, height, false);
  }

  private standsOnPlatform(): boolean {
    const y = this.shape.y + 2;
    return [this.body.left + 1, this.body.right - 1].every((x) => !this.ground.level.solid(x, y));
  }
}

function createTarget(player: Player, over: () => boolean, hurt: () => void): Target {
  return {
    width: BODY.width,
    get x() {
      return player.shape.x;
    },
    get y() {
      return player.shape.y - player.shape.height / 2;
    },
    get height() {
      return player.shape.height;
    },
    get alive() {
      return !over() && player.standing;
    },
    damage: () => {
      if (player.standing) hurt();
    },
  };
}

function createKeys(scene: Phaser.Scene, seat: Seat): Player["keys"] {
  const { keyboard } = scene.input;
  if (!keyboard) throw new Error("Keyboard input is required");
  const entries = Object.entries(BINDINGS[seat]).map(([action, codes]) => [action, codes.map((code) => keyboard.addKey(KEY_NUMBERS[code]))]);
  return Object.fromEntries(entries) as Player["keys"];
}

function towards(from: Point, to: Point): Point {
  const distance = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / distance, y: (to.y - from.y) / distance };
}
