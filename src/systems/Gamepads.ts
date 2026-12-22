import type Phaser from "phaser";
import { BINDINGS, type Code, type Seat } from "../core/controls.ts";
import { menuCode, padDirections, PLAY_BUTTONS, pressedButtons, type Pad } from "../core/gamepad.ts";
import type { Direction } from "../core/stick.ts";
import type { PlayScene } from "../scenes/PlayScene.ts";
import { isPlaying } from "./playing.ts";
import { VirtualKeys } from "./VirtualKeys.ts";

/** Holding a direction walks through a menu. */
const REPEAT = { firstMs: 400, nextMs: 130 };
const ARROWS: Record<Direction, Code> = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown" };

/** One gamepad, pressing keys. */
class Hand {
  private readonly keys = new VirtualKeys();
  private mode = "";
  /** Held since before the last change of screen: what chose an option must not also jump. */
  private readonly spent = new Set<number>();
  private pointing = "";
  private repeatAt = 0;

  read(pad: Pad, seat: Seat | undefined, paused: boolean, now: number): void {
    const pressed = pressedButtons(pad);
    const mode = seat ?? (paused ? "pause" : "menu");
    if (mode !== this.mode) {
      this.mode = mode;
      this.keys.release();
      for (const button of pressed) this.spent.add(button);
    }
    for (const button of this.spent) if (!pressed.includes(button)) this.spent.delete(button);
    const fresh = pressed.filter((button) => !this.spent.has(button));
    const directions = padDirections(pad);
    const codeOf = (button: number): Code | undefined => {
      if (!seat) return menuCode(button, paused);
      const action = PLAY_BUTTONS[button];
      return action && BINDINGS[seat][action][0];
    };
    const codes = [
      ...directions.map((direction) => (seat ? BINDINGS[seat][direction][0] : ARROWS[direction])),
      ...fresh.map(codeOf),
    ].filter((code) => code !== undefined);
    this.keys.hold(new Set(codes));
    if (!seat) this.repeat(directions, now);
  }

  release(): void {
    this.keys.release();
  }

  private repeat(directions: readonly Direction[], now: number): void {
    const pointing = directions.join();
    if (pointing !== this.pointing) {
      this.pointing = pointing;
      this.repeatAt = now + REPEAT.firstMs;
    } else if (now >= this.repeatAt) {
      this.repeatAt = now + REPEAT.nextMs;
      for (const direction of directions) this.keys.repeat(ARROWS[direction]);
    }
  }
}

/** Reads every gamepad once per frame. Browsers show one only after a button is pressed. */
export function addGamepads(game: Phaser.Game): void {
  if (typeof navigator.getGamepads !== "function") return;
  const hands = new Map<number, Hand>();
  game.events.on("prestep", (now: number) => {
    const pads = navigator.getGamepads().filter((pad) => pad !== null).filter((pad) => pad.connected);
    for (const [index, hand] of hands)
      if (!pads.some((pad) => pad.index === index)) {
        hand.release();
        hands.delete(index);
      }
    const playing = isPlaying(game);
    pads.forEach((pad, order) => {
      const hand = hands.get(pad.index) ?? new Hand();
      hands.set(pad.index, hand);
      hand.read(pad, playing ? seatOf(order, pads.length, game.scene.getScene<PlayScene>("play").together) : undefined, game.scene.isActive("pause"), now);
    });
  });
}

/** With one gamepad for two, the other player keeps the keyboard. */
function seatOf(order: number, count: number, together: boolean): Seat {
  if (!together) return "solo";
  return count === 1 || order === 1 ? "second" : "first";
}
