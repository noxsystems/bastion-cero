import Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import { HitFlash } from "../core/flash.ts";
import type { Arena } from "../core/boss.ts";
import {
  bodiesOf, BOSSES, damageStageBoss, phaseAt, spawnStageBoss, stageBossPose, stepStageBoss, twinPose,
  type BossBody, type BossKind, type StageBossState,
} from "../core/bosses.ts";
import type { Attack } from "../core/enemies.ts";
import type { Point } from "../core/vitals.ts";
import sprites from "../generated/sprites.json";
import type { Duel } from "./Boss.ts";
import { LifeBar } from "./LifeBar.ts";
import type { Box, Target } from "./Projectiles.ts";

const WARNING_TINT = 0xffb8a0;
/** The two halves of the Chimera share its sheet, so the colour tells them apart. */
const BEAST_TINT = { lion: 0xffa890, goat: 0xb8f0c8 };

/** Any boss after the Gatekeeper. Sleeps until the player enters the room. */
export class StageBoss implements Duel {
  readonly arena: Arena;
  readonly kind: BossKind;
  state: StageBossState;
  awake = false;
  /** The second body, for whoever shoots. It is only alive after a split, and shares the health. */
  readonly twin: Target;
  private readonly toughness: number;
  private readonly clearRoom: () => void;
  private readonly view: Phaser.GameObjects.Sprite;
  private readonly twinView: Phaser.GameObjects.Sprite;
  private readonly bar: LifeBar;
  private clock = 0;
  private fallenMs = 0;
  private readonly flash = new HitFlash();

  constructor(scene: Phaser.Scene, kind: BossKind, arena: Arena, toughness: number, clearRoom: () => void) {
    const { name } = BOSSES[kind];
    this.kind = kind;
    this.arena = arena;
    this.toughness = toughness;
    this.clearRoom = clearRoom;
    this.state = spawnStageBoss(kind, arena);
    this.twinView = scene.add.sprite(0, 0, `boss-${kind}-fight`).setScale(ART_SCALE);
    this.twin = this.createTwin();
    this.view = scene.add.sprite(0, 0, `boss-${kind}-fight`).setScale(ART_SCALE);
    this.bar = new LifeBar(scene, name);
    this.draw();
  }

  get x(): number {
    return this.state.x;
  }

  get y(): number {
    return this.box.y;
  }

  get width(): number {
    return this.box.width;
  }

  get height(): number {
    return this.box.height;
  }

  get alive(): boolean {
    return this.awake && !this.defeated;
  }

  get defeated(): boolean {
    return this.state.mode === "defeated";
  }

  get finished(): boolean {
    return this.fallenMs >= 1500;
  }

  /** Back to the post and with the room clear, but keeping the damage taken. */
  sleep(): void {
    this.awake = false;
    if (!this.defeated) this.state = { ...spawnStageBoss(this.kind, this.arena), health: this.state.health };
    this.clearRoom();
    this.draw();
  }

  update(player: Point, deltaMs: number): Attack[] {
    this.clock += deltaMs;
    this.flash.update(deltaMs);
    if (this.defeated) this.fallenMs += deltaMs;
    const { state, attacks } = stepStageBoss(this.state, player, this.arena, deltaMs);
    this.state = state;
    this.draw();
    return attacks;
  }

  damage(amount: number): void {
    this.state = damageStageBoss(this.state, amount / this.toughness);
    this.flash.hit();
    this.draw();
  }

  overlaps(other: Target): boolean {
    return bodiesOf(this.state, this.arena).some(
      (body) => Math.abs(body.x - other.x) < (body.width + other.width) / 2 && Math.abs(body.y - other.y) < (body.height + other.height) / 2,
    );
  }

  /** Draws the way of the body in a lunge. */
  trace(graphics: Phaser.GameObjects.Graphics): void {
    const { lunge } = this.state;
    if (!this.alive || !lunge) return;
    const { from, to, height } = lunge;
    graphics.beginPath();
    for (let i = 0; i <= 20; i++) {
      const done = i / 20;
      graphics.lineTo(from + (to - from) * done, this.arena.floor - this.height / 2 - 4 * height * done * (1 - done));
    }
    graphics.strokePath();
  }

  private get box(): Box {
    return bodiesOf(this.state, this.arena)[0]!;
  }

  private createTwin(): Target {
    const boss = this;
    const box = () => bodiesOf(boss.state, boss.arena)[1] ?? boss.box;
    return {
      get x() {
        return box().x;
      },
      get y() {
        return box().y;
      },
      get width() {
        return box().width;
      },
      get height() {
        return box().height;
      },
      get alive() {
        return boss.alive && boss.state.twin !== undefined;
      },
      damage: (amount) => boss.damage(amount),
    };
  }

  private draw(): void {
    const { health, mode, twin } = this.state;
    const { health: whole, phases } = BOSSES[this.kind];
    this.drawBody(this.view, this.state, stageBossPose(this.state, this.clock), mode === "windup");
    this.twinView.setVisible(twin !== undefined);
    if (twin) this.drawBody(this.twinView, twin, twinPose(this.state, twin, this.clock), false);
    this.bar.draw(this.alive ? health / whole : undefined, phaseAt(phases, health / whole) !== phases[0]);
  }

  private drawBody(view: Phaser.GameObjects.Sprite, body: BossBody, { sheet, frame }: ReturnType<typeof stageBossPose>, warning: boolean): void {
    const { facing, x, lift, beast } = body;
    const { splitScale = 1, artShift = 0 } = BOSSES[this.kind];
    const { frameWidth, anchorX } = sprites[`boss-${this.kind}-${sheet}`];
    const origin = anchorX / frameWidth;
    // The art faces left.
    view
      .setTexture(`boss-${this.kind}-${sheet}`, frame)
      .setFlipX(facing > 0)
      .setOrigin(facing > 0 ? 1 - origin : origin, 1)
      .setScale(ART_SCALE * (beast ? splitScale : 1))
      .setPosition(x + facing * artShift, this.arena.floor - lift);
    if (this.flash.on) view.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else view.setTint(warning ? WARNING_TINT : beast ? BEAST_TINT[beast] : 0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
  }
}
