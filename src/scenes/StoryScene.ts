import type Phaser from "phaser";
import type { Difficulty } from "../core/difficulty.ts";
import { HERO_STATS } from "../core/heroes.ts";
import { STAGES } from "../core/stages.ts";
import { ENDINGS, PROLOGUES } from "../core/story.ts";
import { advance, newTelling, press, shown, type Telling } from "../core/telling.ts";
import type { Hero } from "../core/weapons.ts";
import { audio } from "../systems/Audio.ts";
import { Backdrop } from "../systems/Backdrop.ts";
import { hint, TOUCH } from "../systems/device.ts";
import { GameScene } from "../systems/GameScene.ts";
import { heading, INK, label, onKey, tapArea, veil } from "../systems/ui.ts";
import type { RunResult } from "./ResultScene.ts";

/** What a new campaign starts with. */
export interface Entrance {
  readonly hero: Hero;
  /** Hero of the second player, when there are two. */
  readonly partner: Hero | undefined;
  readonly difficulty: Difficulty | undefined;
}

/** The way into a stage, or out of the campaign once it is won. Positions count from 0. */
export type Story = { readonly stage: number; readonly entrance?: Entrance } | { readonly ending: RunResult };

/** Buttons mashed in the heat of the fight must not skip this screen. */
const GUARD_MS = 400;
const FADE_MS = 500;
const FIRST_LINE = 160;
const LINE_HEIGHT = 32;

/** Tells a few lines before each stage, and the ending of the hero before the result. */
export class StoryScene extends GameScene {
  telling: Telling = newTelling(0);
  private story!: Story;
  private views: Phaser.GameObjects.Text[] = [];
  private ready = false;
  private left = false;

  constructor() {
    super("story");
  }

  preload(): void {
    const stage = STAGES[stageOf(this.scene.settings.data as Story)];
    if (stage) Backdrop.preloadStage(this, stage.backdrop);
  }

  create(story: Story): void {
    this.story = story;
    this.ready = this.left = false;
    const number = stageOf(story);
    const stage = STAGES[number];
    const lines = ("ending" in story ? ENDINGS[story.ending.hero] : PROLOGUES[number]) ?? [];
    this.telling = newTelling(lines.length);
    this.views = [];
    if (lines.length === 0) return this.goOn();

    audio.playSong("title");
    new Backdrop(this, stage?.backdrop);
    veil(this, 0.66);
    if ("ending" in story) {
      // Capitals only are hard to read in the font of the headings.
      const { name } = HERO_STATS[story.ending.hero];
      heading(this, 320, 96, `El final de ${name.charAt(0)}${name.slice(1).toLowerCase()}`);
    } else {
      label(this, 320, 58, `NIVEL ${number + 1}`, { origin: 0.5, color: INK.ember });
      heading(this, 320, 104, stage?.name ?? "");
    }
    this.views = lines.map((line, i) => label(this, 320, FIRST_LINE + i * LINE_HEIGHT, line, { origin: 0.5 }).setAlpha(0));
    label(this, 320, 332, hint("Cualquier tecla o clic para seguir, Esc para omitir", "Toca para seguir"), { origin: 0.5, color: INK.ash });

    this.time.delayedCall(GUARD_MS, () => (this.ready = true));
    onKey(this, (event) => {
      if (event.repeat) return;
      if (event.code === "KeyM") audio.toggle();
      // Shortcuts of the browser or the system are not for the game.
      else if (event.ctrlKey || event.altKey || event.metaKey) return;
      else if (event.code === "Escape") this.skip();
      else this.press();
    });
    this.input.on("pointerdown", () => this.press());
    if (!TOUCH) return;
    tapArea(this, label(this, 580, 24, "OMITIR", { origin: 0.5, color: INK.ember }), 110, 50).on(
      "pointerdown",
      (_pointer: unknown, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        this.skip();
      },
    );
  }

  override update(_time: number, delta: number): void {
    this.telling = advance(this.telling, delta);
    const visible = shown(this.telling);
    for (const view of this.views.slice(0, visible)) view.setAlpha(Math.min(1, view.alpha + delta / FADE_MS));
  }

  private press(): void {
    if (!this.ready) return;
    const next = press(this.telling);
    if (!next) return this.skip();
    audio.play("move");
    this.telling = next;
  }

  private skip(): void {
    if (!this.ready || this.left) return;
    audio.play("confirm");
    this.goOn();
  }

  /** Once: starting the stage twice would lose the run it takes. */
  private goOn(): void {
    this.left = true;
    if ("ending" in this.story) this.scene.start("result", this.story.ending);
    else this.scene.start("play", this.story.entrance);
  }
}

function stageOf(story: Story): number {
  return "ending" in story ? story.ending.stage : story.stage;
}
