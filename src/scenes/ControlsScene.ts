import { GameScene } from "../systems/GameScene.ts";
import { hint, TOUCH } from "../systems/device.ts";
import { closeOver, heading, INK, label, onMenuKey, veil } from "../systems/ui.ts";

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

const TOUCH_CONTROLS: typeof CONTROLS = [
  ["Pulgar izquierdo", "Moverse y apuntar"],
  ["SALTAR", "Saltar. Un toque corto salta menos"],
  ["Stick abajo", "Agacharse"],
  ["Stick abajo + SALTAR", "Bajar de una plataforma"],
  ["ATACAR", "Atacar. Mantén para seguir"],
  ["PODER", "Habilidad"],
  ["ARMA", "Cambiar de arma"],
  ["PAUSA", "Pausa y ajustes"],
];

export class ControlsScene extends GameScene {
  constructor() {
    super("controls");
  }

  create({ from }: { from: string }): void {
    veil(this, 1);
    heading(this, 320, 32, "Controles");
    (TOUCH ? TOUCH_CONTROLS : CONTROLS).forEach(([keys, action], i) => {
      label(this, 300, 66 + i * 23, keys, { origin: 1, color: INK.ember });
      label(this, 324, 66 + i * 23, action);
    });
    label(this, 320, 300, "Vence al jefe de cada nivel. Los braseros guardan tu avance.", { origin: 0.5 });
    label(this, 320, 330, hint("Enter o Esc para volver", "Toca para volver"), { origin: 0.5, color: INK.ash });
    onMenuKey(this, (action) => {
      if (action === "confirm" || action === "back") closeOver(this, from);
    });
    this.input.on("pointerup", () => closeOver(this, from));
  }
}
