import { KEY_NUMBERS, type Code } from "../core/controls.ts";

/** Presses keys for whoever has no keyboard. The game already listens to them, so no scene knows about fingers or gamepads. */
export class VirtualKeys {
  private readonly down = new Set<Code>();

  set(code: Code, on: boolean): void {
    if (this.down.has(code) === on) return;
    if (on) this.down.add(code);
    else this.down.delete(code);
    send(on ? "keydown" : "keyup", code);
  }

  /** Holds exactly these. */
  hold(codes: ReadonlySet<Code>): void {
    for (const code of [...this.down]) if (!codes.has(code)) this.set(code, false);
    for (const code of codes) this.set(code, true);
  }

  /** What a keyboard does with a key that stays down. */
  repeat(code: Code): void {
    send("keydown", code, true);
  }

  release(): void {
    this.hold(new Set());
  }
}

function send(type: "keydown" | "keyup", code: Code, repeat = false): void {
  const event = new KeyboardEvent(type, { code, repeat });
  // Phaser reads the old number, which not every browser lets a made event carry.
  Object.defineProperty(event, "keyCode", { value: KEY_NUMBERS[code] });
  window.dispatchEvent(event);
}
