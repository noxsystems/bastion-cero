import Phaser from "phaser";
import "@fontsource/jacquard-24/latin.css";
import "@fontsource/jersey-10/latin.css";

const BODY_FONT = '"Jersey 10"';
const TITLE_FONT = '"Jacquard 24"';

export const INK = { bone: "#f3e6d0", ember: "#ff9a3c", ash: "#b3a3a8", steel: "#7fd0ff", dark: "#1c1a20" };

/** Canvas text needs the fonts ready before the first draw. */
export async function loadFonts(): Promise<void> {
  await Promise.all([document.fonts.load(`20px ${BODY_FONT}`, "ÁÉÍÓÚÑ"), document.fonts.load(`48px ${TITLE_FONT}`, "Ó")]);
}

interface LabelStyle {
  readonly size?: 20 | 40;
  readonly color?: string;
  readonly origin?: number;
  readonly width?: number;
}

/** Text fixed to the screen. Sizes are multiples of the font grid, so it stays sharp. */
export function label(scene: Phaser.Scene, x: number, y: number, text: string, style: LabelStyle = {}): Phaser.GameObjects.Text {
  const { size = 20, color = INK.bone, origin = 0, width } = style;
  return scene.add
    .text(x, y, text, {
      fontFamily: BODY_FONT, fontSize: `${size}px`, color, stroke: INK.dark, strokeThickness: 4,
      align: origin === 0.5 ? "center" : origin === 1 ? "right" : "left",
      ...(width === undefined ? {} : { wordWrap: { width } }),
    })
    .setOrigin(origin, 0)
    .setScrollFactor(0)
    .setDepth(10);
}

export function heading(scene: Phaser.Scene, x: number, y: number, text: string, size: 24 | 48 | 72 = 48): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, { fontFamily: TITLE_FONT, fontSize: `${size}px`, color: INK.bone, stroke: INK.dark, strokeThickness: 6 })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(10);
}

/** Dims whatever is behind an overlay. */
export function veil(scene: Phaser.Scene, alpha: number): void {
  scene.add.rectangle(0, 0, 640, 360, 0x120d18, alpha).setOrigin(0);
}

export type MenuAction = "up" | "down" | "left" | "right" | "confirm" | "back";

const ACTIONS: Record<string, MenuAction> = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  Enter: "confirm", NumpadEnter: "confirm", Space: "confirm", KeyJ: "confirm", Escape: "back",
};

/** Confirm and back ignore a key that is still held from the previous screen. */
export function onMenuKey(scene: Phaser.Scene, handle: (action: MenuAction) => void): void {
  onKey(scene, (event) => {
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
  readonly text: string;
  run(): void;
}

/** Vertical list of options, for keyboard and mouse. The eclipse ring marks the chosen one. */
export class Menu {
  private index = 0;
  private readonly options: readonly MenuOption[];
  private readonly labels: Phaser.GameObjects.Text[];
  private readonly ring: Phaser.GameObjects.Arc;

  constructor(scene: Phaser.Scene, x: number, y: number, options: readonly MenuOption[]) {
    this.options = options;
    this.labels = options.map(({ text }, i) =>
      label(scene, x, y + i * 24, text, { origin: 0.5 })
        .setInteractive({ useHandCursor: true })
        .on("pointerover", () => this.choose(i))
        .on("pointerup", () => options[i]?.run()),
    );
    this.ring = scene.add.circle(0, 0, 5, 0x120d18).setStrokeStyle(2, 0xff9a3c).setScrollFactor(0).setDepth(10);
    this.choose(0);
  }

  get chosen(): string {
    return this.options[this.index]?.text ?? "";
  }

  handle(action: MenuAction): void {
    if (action === "up") this.choose(this.index - 1);
    else if (action === "down") this.choose(this.index + 1);
    else if (action === "confirm") this.options[this.index]?.run();
  }

  private choose(index: number): void {
    this.index = Phaser.Math.Wrap(index, 0, this.options.length);
    this.labels.forEach((text, i) => text.setColor(i === this.index ? INK.ember : INK.bone));
    const text = this.labels[this.index];
    if (text) this.ring.setPosition(Math.round(text.getTopLeft().x) - 12, text.y + Math.round(text.height / 2));
  }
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
