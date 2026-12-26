import type Phaser from "phaser";
import { ART_SCALE } from "../core/art.ts";
import { ATTACK_RADIUS, fly, isBuried, isHanging, isSpent, lookOf, takeOff, type Attack, type Flight } from "../core/enemies.ts";
import type { Point } from "../core/vitals.ts";
import { explosion } from "./effects.ts";
import { touches, type Target } from "./Projectiles.ts";

interface Flying extends Flight {
  readonly attack: Attack;
  readonly view: Phaser.GameObjects.Image;
  /** Where it will fall or come out. */
  readonly mark: Phaser.GameObjects.Ellipse | undefined;
  readonly struck: Set<Target>;
}

const SPINNING: readonly Attack["look"][] = ["bomb", "rock", "flask", "axe", "skull", "snowball", "gear", "venom"];
/** Drawn pointing to the right. */
const POINTING: readonly Attack["look"][] = ["bolt", "feather", "ray", "arrow", "sound", "ember", "orb", "spear", "comet"];
/** Drawn pointing up. They come out of the floor and go back in. */
const RISING: readonly Attack["look"][] = ["spine", "frostspike", "pillar"];
/** What venom leaves burns green. */
const VENOM_TINT = 0xa0ff70;
/** The mark grows until the attack falls. */
const MARK = { height: 9, line: 2, from: 0.35, blinkMs: 90, dark: 0x120d18, bright: 0xffc864 };
/** The shadow charges are the enemy itself: a squire in mid-lunge, a rider in full gallop. */
const BODIES: Partial<Record<Attack["look"], { sheet: string; frame: number }>> = {
  charge: { sheet: "enemy-squire", frame: 6 },
  ride: { sheet: "enemy-rider", frame: 2 },
};
const SHADOW_TINT = 0x6a5666;

/** Attacks thrown by one side: the enemies, or Sunrev's shadows. */
export class Attacks {
  private readonly flying: Flying[] = [];
  private readonly scene: Phaser.Scene;
  private readonly targets: () => readonly Target[];
  private readonly isWall: (x: number, y: number) => boolean;
  private readonly alpha: number;

  constructor(
    scene: Phaser.Scene,
    targets: () => readonly Target[],
    isWall: (x: number, y: number) => boolean,
    alpha = 1,
  ) {
    this.scene = scene;
    this.targets = targets;
    this.isWall = isWall;
    this.alpha = alpha;
  }

  get count(): number {
    return this.flying.length;
  }

  launch(attacks: readonly Attack[]): void {
    for (const attack of attacks) {
      const body = BODIES[attack.look];
      const view =
        body
          ? this.scene.add.image(attack.x, attack.y, body.sheet, body.frame).setScale(ART_SCALE)
          : this.scene.add.image(attack.x, attack.y, `attack-${attack.look}`).setScale(ART_SCALE);
      if (this.alpha < 1) view.setAlpha(this.alpha).setTint(SHADOW_TINT);
      // The bodies are drawn facing left, everything else facing right.
      if (body) view.setFlipX(attack.vx > 0);
      else if (attack.look === "wave" || attack.look === "swipe") view.setFlipX(attack.vx < 0);
      const mark = attack.mark && this.scene.add
        .ellipse(attack.mark.x ?? attack.x, attack.mark.floor, 2 * ATTACK_RADIUS[attack.look] + 16, MARK.height, MARK.dark, 0.75)
        .setStrokeStyle(MARK.line, MARK.bright);
      this.flying.push({ ...takeOff(attack), attack, view, mark, struck: new Set() });
    }
  }

  update(deltaMs: number): void {
    this.removeWhere((flying) => this.advance(flying, deltaMs / 1000));
  }

  clearInside(area: { contains(x: number, y: number): boolean }): void {
    // What still hangs over the screen is wherever its mark is.
    this.removeWhere(({ attack, ...flight }) =>
      area.contains(flight.x, flight.y) || (attack.mark !== undefined && isHanging(attack, flight) && area.contains(attack.mark.x ?? flight.x, attack.mark.floor)));
  }

  /** Draws where everything in flight is going. */
  trace(graphics: Phaser.GameObjects.Graphics): void {
    for (const { attack, ...from } of this.flying) {
      let flight: Flight = from;
      graphics.beginPath().moveTo(flight.x, flight.y);
      for (let i = 0; i < 40 && (isHanging(attack, flight) || !this.isWall(flight.x, flight.y)) && !isSpent(attack, flight); i++) {
        flight = fly(attack, flight, 0.03);
        // Its path begins when it falls.
        if (isHanging(attack, flight)) i--;
        else graphics.lineTo(flight.x, flight.y);
      }
      graphics.strokePath();
    }
  }

  private removeWhere(spent: (flying: Flying) => boolean): void {
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const flying = this.flying[i];
      if (!flying || !spent(flying)) continue;
      flying.view.destroy();
      flying.mark?.destroy();
      this.flying.splice(i, 1);
    }
  }

  private advance(flying: Flying, seconds: number): boolean {
    const { attack, view, mark, struck } = flying;
    Object.assign(flying, fly(attack, flying, seconds));
    const look = lookOf(attack, flying);
    const hanging = isHanging(attack, flying);
    view.setPosition(flying.x, flying.y).setVisible(!hanging);
    if (attack.mark && RISING.includes(look)) emerge(view, attack.mark.floor);
    if (attack.mark && mark) {
      const share = Math.min(1, flying.ms / attack.mark.ms);
      mark.setScale(MARK.from + (1 - MARK.from) * share).setVisible(flying.landedAt === undefined);
      mark.setStrokeStyle(MARK.line, MARK.bright, Math.floor(flying.ms / MARK.blinkMs) % 2 === 0 ? 1 : 0.6);
    }
    if (look !== attack.look) {
      view.setTexture(`attack-${look}`).setRotation(0);
      if (attack.look === "venom") view.setTint(VENOM_TINT);
    } else if (SPINNING.includes(look)) view.rotation += (flying.vx < 0 ? -4 : 4) * seconds;
    else if (POINTING.includes(look)) view.setRotation(Math.atan2(flying.vy, flying.vx));
    if (attack.landing && flying.landedAt !== undefined) {
      // Goes out little by little, so its end can be seen coming.
      view.setAlpha(Math.min(1, 0.4 + (attack.landing.ms - (flying.ms - flying.landedAt)) / 500) * this.alpha);
    }
    if (hanging) return false;
    if (isBuried(attack, flying)) return true;

    const reach = ATTACK_RADIUS[look];
    for (const target of this.targets()) {
      // What burns on the floor hurts for as long as someone stays there.
      if (!target.alive || (struck.has(target) && flying.landedAt === undefined) || !touches(flying, reach, target)) continue;
      struck.add(target);
      if (attack.blastRadius > 0) this.explode(flying, attack);
      else target.damage(attack.damage);
      if (!attack.pierces) return true;
    }
    if (this.isWall(flying.x, flying.y)) {
      if (attack.blastRadius > 0) this.explode(flying, attack);
      return true;
    }
    return isSpent(attack, flying);
  }

  private explode(centre: Point, attack: Attack): void {
    for (const target of this.targets())
      if (target.alive && touches(centre, attack.blastRadius, target)) target.damage(attack.damage);
    explosion(this.scene, centre, attack.blastRadius);
  }
}

/** Shows only what is over the floor, and as much of it as its middle has come up. */
function emerge(view: Phaser.GameObjects.Image, floor: number): void {
  const shown = Math.min(view.displayHeight, 2 * (floor - view.y));
  view.setCrop(0, 0, view.width, Math.max(0, shown) / ART_SCALE).setY(floor - shown + view.displayHeight / 2);
}
