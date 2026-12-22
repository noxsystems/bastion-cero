import { GameScene } from "../systems/GameScene.ts";
import { ICON_SIZE, type Icon } from "../core/icons.ts";
import { hint, TOUCH } from "../systems/device.ts";
import { closeOver, drawIcon, heading, INK, label, onMenuKey, veil } from "../systems/ui.ts";

const CONTROLS: readonly (readonly [string, string])[] = [
  ["Flechas o WASD", "Moverse y apuntar"],
  ["Espacio o K", "Saltar"],
  ["Abajo", "Agacharse"],
  ["Abajo + Espacio", "Bajar de una plataforma"],
  ["J o X", "Atacar"],
  ["L o C", "Habilidad"],
  ["Q", "Cambiar de arma"],
  ["Shift", "Caminar"],
  ["Esc o P", "Pausa"],
  ["M", "Silenciar"],
];

/** Words, icons or both, and what they do. */
const TOUCH_CONTROLS: readonly (readonly [string, readonly Icon[], string])[] = [
  ["Pulgar izquierdo", [], "Moverse y apuntar"],
  ["", ["jump"], "Saltar. Un toque corto salta menos"],
  ["Stick abajo", [], "Agacharse"],
  ["Stick abajo +", ["jump"], "Bajar de una plataforma"],
  ["", ["shoot"], "Atacar. Mantén para seguir"],
  ["", ["sunrev", "magda", "sibila"], "Habilidad de cada personaje"],
  ["", ["swap"], "Cambiar de arma"],
  ["", ["pause"], "Pausa y ajustes"],
];
/** Room for an icon and the space after it. */
const ICON_STEP = ICON_SIZE + 9;

export class ControlsScene extends GameScene {
  constructor() {
    super("controls");
  }

  create({ from }: { from: string }): void {
    veil(this, 1);
    heading(this, 320, 32, "Controles");
    if (TOUCH) this.showTouch();
    else
      CONTROLS.forEach(([keys, action], i) => {
        label(this, 300, 60 + i * 21, keys, { origin: 1, color: INK.ember });
        label(this, 324, 60 + i * 21, action);
      });
    if (!TOUCH) label(this, 320, 278, "Joystick: A salta, X ataca, B habilidad, Y arma, Start pausa", { origin: 0.5, color: INK.steel });
    label(this, 320, 300, "Vence al jefe de cada nivel. Los braseros guardan tu avance.", { origin: 0.5 });
    label(this, 320, 330, hint("Enter o Esc para volver", "Toca para volver"), { origin: 0.5, color: INK.ash });
    onMenuKey(this, (action) => {
      if (action === "confirm" || action === "back") closeOver(this, from);
    });
    this.input.on("pointerup", () => closeOver(this, from));
  }

  private showTouch(): void {
    TOUCH_CONTROLS.forEach(([words, icons, action], i) => {
      const y = 66 + i * 28;
      icons.forEach((icon, at) => drawIcon(this, 300 - ICON_SIZE - (icons.length - 1 - at) * ICON_STEP, y + 5, icon, 0xff9a3c));
      label(this, 300 - icons.length * ICON_STEP, y, words, { origin: 1, color: INK.ember });
      label(this, 324, y, action);
    });
  }
}
