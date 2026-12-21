import Phaser from "phaser";
import { aim, type Facing } from "../core/aim.ts";
import { TEST_LEVEL, TILE } from "../core/level.ts";
import { fall, hit, isInvulnerable, newVitals, reachCheckpoint, type DamageResult, type Vitals } from "../core/vitals.ts";

const SPEED = 170;
const JUMP = 430;
const COYOTE_MS = 90;
const JUMP_BUFFER_MS = 110;
const DROP_MS = 220;
const BODY = { width: 24, stand: 56, crouch: 34 };

const SOLID = 0;
const PLATFORM = 1;
const SPIKES = 2;
const TILE_INDEX: Record<string, number> = { "#": SOLID, "=": PLATFORM, "^": SPIKES };

type Key = "left" | "right" | "up" | "down" | "jump";

export class PlayScene extends Phaser.Scene {
  vitals!: Vitals;
  facing: Facing = 1;
  crouching = false;
  private player!: Phaser.GameObjects.Rectangle;
  private body!: Phaser.Physics.Arcade.Body;
  private aimMark!: Phaser.GameObjects.Rectangle;
  private hud!: Phaser.GameObjects.Text;
  private keys!: Record<Key, Phaser.Input.Keyboard.Key[]>;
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
    this.dropUntil = 0;

    const layer = this.createLevel();
    const start = this.find("P")[0] ?? { x: TILE, y: TILE };
    this.vitals = newVitals(3, start);

    this.player = this.add.rectangle(start.x, start.y, BODY.width, BODY.stand, 0x1c1a20).setOrigin(0.5, 1);
    this.physics.add.existing(this.player);
    this.body = this.player.body as Phaser.Physics.Arcade.Body;
    this.body.setMaxVelocityY(620);
    this.aimMark = this.add.rectangle(0, 0, 8, 8, 0xf2b63d);

    this.physics.add.collider(this.player, layer, undefined, (_player, tile) => {
      const index = (tile as Phaser.Tilemaps.Tile).index;
      return index !== PLATFORM || this.time.now >= this.dropUntil;
    });

    this.createKeys();
    const { width, height } = layer;
    // Open below, so gaps are deadly.
    this.physics.world.setBounds(0, -200, width, height + 600);
    this.body.setCollideWorldBounds(true);
    this.cameras.main.setBounds(0, 0, width, height).startFollow(this.player, true, 0.12, 0.12, 0, 60);

    this.hud = this.add
      .text(12, 10, "", { fontFamily: "monospace", fontSize: "14px", color: "#1c1a20" })
      .setScrollFactor(0);
  }

  override update(): void {
    const now = this.time.now;
    if (this.over) {
      if (this.pressed("jump")) this.scene.restart();
      return;
    }
    this.move(now);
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
    this.body.setVelocityX(direction * SPEED);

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

    const target = aim(input, this.facing, grounded);
    const chest = this.player.y - (this.crouching ? 22 : 38);
    this.aimMark.setPosition(this.player.x + target.x * 30, chest + target.y * 30);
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
    return [this.body.left + 1, this.body.right - 1].every((x) => {
      const index = this.tileAt(x, y);
      return index === PLATFORM || index === -1;
    });
  }

  private checkHazards(now: number): void {
    for (const point of this.find("C"))
      if (Math.abs(point.x - this.player.x) < TILE) this.vitals = reachCheckpoint(this.vitals, point);

    if (this.player.y > TEST_LEVEL.length * TILE + 80) this.apply(fall(this.vitals, now));
    else if (this.tileAt(this.player.x, this.player.y - 4) === SPIKES) this.apply(hit(this.vitals, now));
  }

  private apply({ outcome, vitals }: DamageResult): void {
    this.vitals = vitals;
    if (outcome === "hurt") this.body.setVelocityY(-JUMP / 2);
    if (outcome === "lifeLost") this.body.reset(vitals.checkpoint.x, vitals.checkpoint.y);
    if (outcome === "gameOver") {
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
  }

  private draw(now: number): void {
    const blink = isInvulnerable(this.vitals, now) && Math.floor(now / 80) % 2 === 0;
    this.player.setAlpha(blink ? 0.3 : 1);
    this.hud.setText(`VIDAS ${this.vitals.lives}   SALUD ${this.vitals.health}/${this.vitals.maxHealth}`);
  }

  private createLevel(): Phaser.Tilemaps.TilemapLayer {
    if (!this.textures.exists("blocks")) {
      const g = this.make.graphics({}, false);
      g.fillStyle(0x6e5233).fillRect(0, 0, TILE, TILE).fillStyle(0x8a6a42).fillRect(0, 0, TILE, 5);
      g.fillStyle(0x5d6470).fillRect(TILE, 0, TILE, 8);
      g.fillStyle(0xa3352b);
      for (let i = 0; i < 4; i++) {
        const x = TILE * 2 + i * 8;
        g.fillTriangle(x, TILE, x + 4, TILE / 2, x + 8, TILE);
      }
      g.generateTexture("blocks", TILE * 3, TILE);
      g.destroy();
    }
    const data = TEST_LEVEL.map((row) => [...row].map((cell) => TILE_INDEX[cell] ?? -1));
    const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const tiles = map.addTilesetImage("blocks");
    const layer = tiles && map.createLayer(0, tiles, 0, 0);
    if (!layer) throw new Error("Could not build the level");
    layer.setCollision([SOLID]);
    layer.forEachTile((tile) => {
      if (tile.index === PLATFORM) tile.setCollision(false, false, true, false);
    });
    for (const { x, y } of this.find("C")) this.add.rectangle(x, y, 6, 64, 0x2f6f8f).setOrigin(0.5, 1);
    return layer as Phaser.Tilemaps.TilemapLayer;
  }

  /** Feet position of every `symbol` in the level. */
  private find(symbol: string): { x: number; y: number }[] {
    return TEST_LEVEL.flatMap((row, y) =>
      [...row].flatMap((cell, x) => (cell === symbol ? [{ x: (x + 0.5) * TILE, y: (y + 1) * TILE }] : [])),
    );
  }

  private tileAt(x: number, y: number): number {
    return TILE_INDEX[TEST_LEVEL[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] ?? "."] ?? -1;
  }

  private createKeys(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error("Keyboard input is required");
    const { LEFT, RIGHT, UP, DOWN, A, D, W, S, SPACE, K } = Phaser.Input.Keyboard.KeyCodes;
    const add = (...codes: number[]) => codes.map((code) => keyboard.addKey(code));
    this.keys = { left: add(LEFT, A), right: add(RIGHT, D), up: add(UP, W), down: add(DOWN, S), jump: add(SPACE, K) };
  }

  private held(key: Key): boolean {
    return this.keys[key].some((k) => k.isDown);
  }

  private pressed(key: Key): boolean {
    return this.keys[key].filter((k) => Phaser.Input.Keyboard.JustDown(k)).length > 0;
  }
}
