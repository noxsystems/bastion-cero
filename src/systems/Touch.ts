import type Phaser from "phaser";
import { BINDINGS } from "../core/controls.ts";
import { barsOf, ICON_SIZE, type Icon } from "../core/icons.ts";
import { directions } from "../core/stick.ts";
import { TOUCH } from "./device.ts";
import type { PlayScene } from "../scenes/PlayScene.ts";
import { isPlaying } from "./playing.ts";
import { openOver } from "./ui.ts";
import { VirtualKeys } from "./VirtualKeys.ts";
import "./touch.css";

type Button = "jump" | "shoot" | "ability" | "swap" | "pause";

/** Names for screen readers; the buttons show icons. */
const BUTTONS = [
  ["shoot", "Atacar"],
  ["jump", "Saltar"],
  ["ability", "Habilidad"],
  ["swap", "Cambiar de arma"],
  ["pause", "Pausa"],
] as const satisfies readonly (readonly [Button, string])[];
const ARROWS = ["left", "right", "up", "down"] as const;

/** A stick under the left thumb and buttons under the right one, shown only while the hero can move. */
class TouchControls {
  private readonly game: Phaser.Game;
  private readonly root = element("div", "touch");
  private readonly zone = element("div", "touch-zone");
  private readonly base = element("div", "touch-base");
  private readonly knob = element("div", "touch-knob");
  private readonly buttons = new Map<Button, HTMLElement>();
  private readonly keys = new VirtualKeys();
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

    game.events.on("poststep", () => this.show(isPlaying(game)));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.pause();
    });
    matchMedia("(orientation: portrait)").addEventListener("change", ({ matches }) => {
      if (matches) this.pause();
    });
  }

  /** Straight to the scene: a hidden page reads no keys. */
  private pause(): void {
    if (!isPlaying(this.game)) return;
    this.show(false);
    openOver(this.game.scene.getScene("play"), "play", "pause");
  }

  private show(visible: boolean): void {
    if (this.root.hidden === !visible) return;
    this.root.hidden = !visible;
    if (visible) return this.showAbility();
    this.dropStick();
    this.keys.release();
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
      this.keys.set(BINDINGS.solo[key][0]!, on);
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
      for (const key of ARROWS) this.keys.set(BINDINGS.solo[key][0]!, pushed.includes(key));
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
    for (const key of ARROWS) this.keys.set(BINDINGS.solo[key][0]!, false);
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
