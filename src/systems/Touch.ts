import type Phaser from "phaser";
import { barsOf, ICON_SIZE, type Icon } from "../core/icons.ts";
import { directions } from "../core/stick.ts";
import { TOUCH } from "./device.ts";
import type { PlayScene } from "../scenes/PlayScene.ts";
import { openOver } from "./ui.ts";
import "./touch.css";

/** Keys the game already listens to. The buttons press them, so no scene knows about fingers. */
const KEYS = {
  left: { code: "ArrowLeft", keyCode: 37 },
  up: { code: "ArrowUp", keyCode: 38 },
  right: { code: "ArrowRight", keyCode: 39 },
  down: { code: "ArrowDown", keyCode: 40 },
  jump: { code: "Space", keyCode: 32 },
  shoot: { code: "KeyJ", keyCode: 74 },
  ability: { code: "KeyL", keyCode: 76 },
  swap: { code: "KeyQ", keyCode: 81 },
  pause: { code: "Escape", keyCode: 27 },
};
type Button = keyof typeof KEYS;

/** Names for screen readers; the buttons show icons. */
const BUTTONS = [
  ["shoot", "Atacar"],
  ["jump", "Saltar"],
  ["ability", "Habilidad"],
  ["swap", "Cambiar de arma"],
  ["pause", "Pausa"],
] as const;
const ARROWS = ["left", "right", "up", "down"] as const;
/** Scenes that cover the stage without freezing it. */
const COVERS = ["story", "result"];

/** A stick under the left thumb and buttons under the right one, shown only while the hero can move. */
class TouchControls {
  private readonly game: Phaser.Game;
  private readonly root = element("div", "touch");
  private readonly zone = element("div", "touch-zone");
  private readonly base = element("div", "touch-base");
  private readonly knob = element("div", "touch-knob");
  private readonly buttons = new Map<Button, HTMLElement>();
  private readonly down = new Set<Button>();
  /** The finger on the stick, and where it landed. */
  private thumb: { readonly id: number; readonly x: number; readonly y: number } | undefined;

  constructor(game: Phaser.Game) {
    this.game = game;
    this.root.hidden = true;
    this.base.append(this.knob);
    this.root.append(this.zone, this.base, ...BUTTONS.map(([key, name]) => this.button(key, name)));
    this.listenStick();
    // Phaser also listens on the window: a finger on a button must not click what is drawn under it.
    for (const type of ["touchstart", "touchend"]) this.root.addEventListener(type, (event) => event.preventDefault(), { passive: false });
    document.body.append(this.root, turnNotice());

    game.events.on("poststep", () => this.show(this.playing()));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.pause();
    });
    matchMedia("(orientation: portrait)").addEventListener("change", ({ matches }) => {
      if (matches) this.pause();
    });
  }

  private playing(): boolean {
    const { scene } = this.game;
    return scene.isActive("play") && !COVERS.some((cover) => scene.isActive(cover));
  }

  /** Straight to the scene: a hidden page reads no keys. */
  private pause(): void {
    if (!this.playing()) return;
    this.show(false);
    openOver(this.game.scene.getScene("play"), "play", "pause");
  }

  private show(visible: boolean): void {
    if (this.root.hidden === !visible) return;
    this.root.hidden = !visible;
    if (visible) return this.showAbility();
    this.dropStick();
    for (const key of [...this.down]) this.set(key, false);
    for (const lit of this.root.querySelectorAll(".down")) lit.classList.remove("down");
  }

  /** Each hero has a different power, so its button changes with the hero. */
  private showAbility(): void {
    const button = this.buttons.get("ability");
    button?.replaceChildren(iconView(this.game.scene.getScene<PlayScene>("play").hero));
  }

  private button(key: (typeof BUTTONS)[number][0], name: string): HTMLElement {
    const view = element("div", `touch-button touch-${key}`);
    view.setAttribute("role", "button");
    view.setAttribute("aria-label", name);
    if (key !== "ability") view.append(iconView(key));
    this.buttons.set(key, view);
    const press = (on: boolean) => {
      view.classList.toggle("down", on);
      this.set(key, on);
    };
    view.addEventListener("pointerdown", (event) => {
      view.setPointerCapture(event.pointerId);
      press(true);
    });
    for (const type of ["pointerup", "pointercancel"]) view.addEventListener(type, () => press(false));
    return view;
  }

  /** The stick moves under the thumb, wherever it lands. */
  private listenStick(): void {
    this.zone.addEventListener("pointerdown", (event) => {
      if (this.thumb) return;
      this.zone.setPointerCapture(event.pointerId);
      this.thumb = { id: event.pointerId, x: event.clientX, y: event.clientY };
      const { width, height } = this.base.getBoundingClientRect();
      Object.assign(this.base.style, { left: `${event.clientX - width / 2}px`, top: `${event.clientY - height / 2}px`, bottom: "auto" });
    });
    this.zone.addEventListener("pointermove", (event) => {
      if (event.pointerId !== this.thumb?.id) return;
      const [dx, dy] = [event.clientX - this.thumb.x, event.clientY - this.thumb.y];
      const reach = this.base.clientWidth / 2;
      const pushed = directions(dx, dy, reach);
      for (const key of ARROWS) this.set(key, pushed.includes(key));
      const pull = Math.min(1, reach / (Math.hypot(dx, dy) || 1));
      this.knob.style.transform = `translate(${dx * pull}px, ${dy * pull}px)`;
    });
    for (const type of ["pointerup", "pointercancel"] as const)
      this.zone.addEventListener(type, (event) => {
        if (event.pointerId === this.thumb?.id) this.dropStick();
      });
  }

  private dropStick(): void {
    this.thumb = undefined;
    this.base.removeAttribute("style");
    this.knob.removeAttribute("style");
    for (const key of ARROWS) this.set(key, false);
  }

  private set(key: Button, on: boolean): void {
    if (this.down.has(key) === on) return;
    if (on) this.down.add(key);
    else this.down.delete(key);
    const { code, keyCode } = KEYS[key];
    const event = new KeyboardEvent(on ? "keydown" : "keyup", { code });
    // Phaser reads the old number, which not every browser lets a made event carry.
    Object.defineProperty(event, "keyCode", { value: keyCode });
    window.dispatchEvent(event);
  }
}

function element(tag: string, className: string): HTMLElement {
  const made = document.createElement(tag);
  made.className = className;
  return made;
}

const SVG = "http://www.w3.org/2000/svg";

/** Dots outlined in dark, to be seen over any background. */
function iconView(icon: Icon): SVGElement {
  const view = document.createElementNS(SVG, "svg");
  view.setAttribute("viewBox", `-1 -1 ${ICON_SIZE + 2} ${ICON_SIZE + 2}`);
  view.setAttribute("shape-rendering", "crispEdges");
  view.setAttribute("aria-hidden", "true");
  const dots = document.createElementNS(SVG, "path");
  dots.setAttribute("d", barsOf(icon).map(({ x, y, width }) => `M${x} ${y}h${width}v1h-${width}z`).join(""));
  view.append(dots);
  return view;
}

/** The style sheet shows it only while the phone is upright. */
function turnNotice(): HTMLElement {
  const notice = element("div", "touch-turn");
  notice.textContent = "Gira el teléfono para jugar";
  return notice;
}

export function addTouchControls(game: Phaser.Game): void {
  if (TOUCH) new TouchControls(game);
}
