import Phaser from "phaser";
import "@fontsource/jacquard-24/latin.css";
import "@fontsource/jersey-10/latin.css";
import { audio } from "./Audio.ts";
import { barsOf, type Icon } from "../core/icons.ts";
import { TOUCH } from "./device.ts";
import { VIEW, ZOOM } from "./GameScene.ts";

const BODY_FONT = '"Jersey 10"';
const TITLE_FONT = '"Jacquard 24"';

export const INK = { bone: "#f3e6d0", ember: "#ff9a3c", ash: "#b3a3a8", steel: "#7fd0ff", dark: "#1c1a20" };

/** Canvas text needs the fonts ready before the first draw. */
export async function loadFonts(): Promise<void> {
  await Promise.all([document.fonts.load(`20px ${BODY_FONT}`, "ÁÉÍÓÚÑ"), document.fonts.load(`48px ${TITLE_FONT}`, "Ó")]);
}

const ALIGN = { 0: "left", 0.5: "center", 1: "right" };

interface LabelStyle {
  readonly size?: 20 | 40;
  readonly color?: string;
  readonly origin?: 0 | 0.5 | 1;
  readonly width?: number;
}

/** Text fixed to the screen. Sizes are multiples of the font grid, so it stays sharp. */
export function label(scene: Phaser.Scene, x: number, y: number, text: string, style: LabelStyle = {}): Phaser.GameObjects.Text {
  const { size = 20, color = INK.bone, origin = 0, width } = style;
  return scene.add
    .text(x, y, text, {
      fontFamily: BODY_FONT, fontSize: `${size}px`, color, stroke: INK.dark, strokeThickness: 4,
      align: ALIGN[origin],
      ...(width === undefined ? {} : { wordWrap: { width } }),
    })
    .setOrigin(origin, 0)
    .setScrollFactor(0)
    .setDepth(10)
    .setResolution(ZOOM);
}

export function heading(scene: Phaser.Scene, x: number, y: number, text: string, size: 24 | 48 | 72 = 48): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, { fontFamily: TITLE_FONT, fontSize: `${size}px`, color: INK.bone, stroke: INK.dark, strokeThickness: 6 })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(10)
    .setResolution(ZOOM);
}

/** An icon of the touch buttons, from its top left corner. */
export function drawIcon(scene: Phaser.Scene, x: number, y: number, icon: Icon, color: number): void {
  const dots = scene.add.graphics().setScrollFactor(0).setDepth(10).fillStyle(color);
  for (const bar of barsOf(icon)) dots.fillRect(x + bar.x, y + bar.y, bar.width, 1);
}

/** Dims whatever is behind an overlay. */
export function veil(scene: Phaser.Scene, alpha: number): void {
  scene.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x120d18, alpha).setOrigin(0);
}

export type MenuAction = "up" | "down" | "left" | "right" | "confirm" | "back";

const ACTIONS: Record<string, MenuAction> = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  Enter: "confirm", NumpadEnter: "confirm", Space: "confirm", KeyJ: "confirm", Escape: "back",
};

/** Confirm and back ignore a key that is still held from the previous screen. M mutes on every menu. */
export function onMenuKey(scene: Phaser.Scene, handle: (action: MenuAction) => void): void {
  onKey(scene, (event) => {
    if (event.code === "KeyM" && !event.repeat) audio.toggle();
    const action = ACTIONS[event.code];
    if (action && !(event.repeat && (action === "confirm" || action === "back"))) handle(action);
  });
}

export function onKey(scene: Phaser.Scene, handle: (event: KeyboardEvent) => void): void {
  const keyboard = scene.input.keyboard;
  if (!keyboard) throw new Error("Keyboard input is required");
  keyboard.on("keydown", handle);
}

export interface MenuOption {
  readonly text: string | (() => string);
  run(): void;
  /** Left and right, for options with a value. */
  turn?(step: 1 | -1): void;
}

/** Rows of a menu. A fingertip needs more room than a mouse. */
const ROW = TOUCH ? 30 : 24;
const FINGER_WIDTH = 260;

/** What a player taps to use `text`: the text itself, or a wider area around it for a finger. */
export function tapArea(scene: Phaser.Scene, text: Phaser.GameObjects.Text, width = FINGER_WIDTH, height = ROW): Phaser.GameObjects.GameObject {
  if (!TOUCH) return text.setInteractive({ useHandCursor: true });
  const { x, y } = text.getCenter();
  return scene.add.zone(x, y, width, height).setScrollFactor(0).setInteractive();
}

/** Turns the sound on and off. Its text follows the M key too. */
export const SOUND_OPTION: MenuOption = { text: () => `SONIDO: ${audio.muted ? "NO" : "SÍ"}`, run: () => audio.toggle() };

/** Vertical list of options, for keyboard and mouse. The eclipse ring marks the chosen one. */
export class Menu {
  private index = 0;
  private readonly options: readonly MenuOption[];
  private readonly labels: Phaser.GameObjects.Text[];
  private readonly ring: Phaser.GameObjects.Arc;

  constructor(scene: Phaser.Scene, x: number, y: number, options: readonly MenuOption[]) {
    this.options = options;
    this.labels = options.map(({ text }, i) => {
      const view = label(scene, x, y + i * ROW, read(text), { origin: 0.5 });
      tapArea(scene, view)
        .on("pointerover", () => this.choose(i))
        .on("pointerup", () => {
          this.choose(i);
          this.handle("confirm");
        });
      return view;
    });
    this.ring = scene.add.circle(0, 0, 5, 0x120d18).setStrokeStyle(2, 0xff9a3c).setScrollFactor(0).setDepth(10);
    this.choose(0);
    const refresh = () => {
      for (const [i, { text }] of options.entries()) this.labels[i]?.setText(read(text));
      this.placeRing();
    };
    scene.events.on("update", refresh);
    scene.events.once("shutdown", () => scene.events.off("update", refresh));
  }

  get chosen(): string {
    return this.labels[this.index]?.text ?? "";
  }

  handle(action: MenuAction): void {
    if (action === "up" || action === "down") {
      audio.play("move");
      this.choose(this.index + (action === "up" ? -1 : 1));
    } else if (action === "confirm") {
      audio.play("confirm");
      this.options[this.index]?.run();
    } else if (action === "left" || action === "right") {
      const option = this.options[this.index];
      if (!option?.turn) return;
      option.turn(action === "left" ? -1 : 1);
      audio.play("move");
    }
  }

  private choose(index: number): void {
    this.index = Phaser.Math.Wrap(index, 0, this.options.length);
    for (const [i, text] of this.labels.entries()) text.setColor(i === this.index ? INK.ember : INK.bone);
    this.placeRing();
  }

  private placeRing(): void {
    const text = this.labels[this.index];
    if (text) this.ring.setPosition(Math.round(text.getTopLeft().x) - 12, text.y + Math.round(text.height / 2));
  }
}

function read(text: string | (() => string)): string {
  return typeof text === "string" ? text : text();
}

/** Opens a scene on top and freezes `from` until it closes. */
export function openOver(scene: Phaser.Scene, from: string, overlay: string): void {
  scene.scene.launch(overlay, { from });
  scene.scene.pause();
}

export function closeOver(scene: Phaser.Scene, from: string): void {
  scene.scene.resume(from);
  scene.scene.stop();
}
