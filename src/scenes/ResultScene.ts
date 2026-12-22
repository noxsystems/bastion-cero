import type Phaser from "phaser";
import { GameScene } from "../systems/GameScene.ts";
import { erase, moveCursor, newInitials, turnLetter, typeLetter, type Initials } from "../core/initials.ts";
import { rankFor } from "../core/ranking.ts";
import { BOSS_POINTS, formatScore, LIFE_BONUS } from "../core/score.ts";
import { STAGES } from "../core/stages.ts";
import type { Hero } from "../core/weapons.ts";
import { audio } from "../systems/Audio.ts";
import { hint, TOUCH } from "../systems/device.ts";
import { lastName, loadRanking, saveRecord } from "../systems/Records.ts";
import type { PlayScene } from "./PlayScene.ts";
import type { Seats } from "./SelectScene.ts";
import type { Story } from "./StoryScene.ts";
import { heading, INK, label, Menu, onKey, onMenuKey, openOver, tapArea, veil } from "../systems/ui.ts";

export interface RunResult {
  readonly won: boolean;
  readonly score: number;
  readonly lives: number;
  readonly hero: Hero;
  /** Score multiplier of the difficulty. */
  readonly bonus: number;
  readonly cards: number;
  readonly level: number;
  /** Position of the last stage reached, from 0. */
  readonly stage: number;
  /** Two players. */
  readonly together: boolean;
}

/** Buttons mashed in the heat of the fight must not skip this screen. */
const GUARD_MS = 400;

/** The letters of the name. A finger needs room for the arrows around them. */
const COLUMN = TOUCH ? 72 : 36;
const LETTERS = TOUCH ? 242 : 218;
const REPEAT_MS = 160;

/** Game over and victory. A score that enters the ranking asks for a name first. */
export class ResultScene extends GameScene {
  menu: Menu | undefined;
  entry: Initials | undefined;
  private result!: RunResult;

  constructor() {
    super("result");
  }

  create(result: RunResult): void {
    this.result = result;
    this.menu = this.entry = undefined;
    const { won, score, lives, bonus, cards, level, stage } = result;
    audio.playSong(undefined);
    audio.play(won ? "victory" : "gameOver");
    veil(this, 0.72);
    heading(this, 320, 62, won ? "Victoria" : "Game Over", 72);
    label(this, 320, 102, won ? (STAGES[stage]?.victory ?? "") : `Caíste en el nivel ${stage + 1}. El castillo sigue en pie.`, { origin: 0.5 });
    label(this, 320, 128, formatScore(score), { size: 40, origin: 0.5, color: INK.ember });
    const growth = `Tarjetas +${cards}   Crecimiento ${level}`;
    const bonuses = `Jefe +${BOSS_POINTS * bonus}   Vidas ${lives} x ${LIFE_BONUS * bonus}   `;
    label(this, 320, 168, won ? bonuses + growth : growth, { origin: 0.5, color: INK.ash });

    const rank = rankFor(loadRanking(), score);
    this.time.delayedCall(GUARD_MS, () => (rank === undefined ? this.showMenu() : this.askName(rank)));
  }

  private askName(rank: number): void {
    const letters = [0, 1, 2].map((i) => label(this, 320 + (i - 1) * COLUMN, LETTERS, "", { size: 40, origin: 0.5 }));
    const saveLabel = label(this, 320, TOUCH ? 314 : 268, hint("Letras o flechas, Enter para guardar", "GUARDAR"), { origin: 0.5, color: TOUCH ? INK.ember : INK.ash });
    if (TOUCH) saveLabel.setPadding(20, 4).setBackgroundColor(INK.dark);
    const views: Phaser.GameObjects.GameObject[] = [
      label(this, 320, 194, `Puesto ${rank} del ranking. Escribe tus iniciales.`, { origin: 0.5 }),
      saveLabel,
      ...letters,
    ];
    const show = (entry: Initials) => {
      this.entry = entry;
      letters.forEach((text, i) => text.setText(entry.letters.charAt(i)).setColor(i === entry.cursor ? INK.ember : INK.bone));
    };
    show(newInitials(lastName()));
    const save = () => {
      const { entry } = this;
      if (!entry) return;
      const { score, hero, won } = this.result;
      audio.play("confirm");
      saveRecord({ name: entry.letters, score, hero, won });
      this.entry = undefined;
      for (const view of views) view.destroy();
      // Later, so what saved the name does not also choose an option.
      this.time.delayedCall(0, () => this.showMenu());
    };
    onKey(this, (event) => {
      const { entry } = this;
      if (!entry) return;
      if (event.code === "ArrowLeft") show(moveCursor(entry, -1));
      else if (event.code === "ArrowRight") show(moveCursor(entry, 1));
      else if (event.code === "ArrowUp") show(turnLetter(entry, 1));
      else if (event.code === "ArrowDown") show(turnLetter(entry, -1));
      else if (event.code === "Backspace") show(erase(entry));
      else if (!["Enter", "NumpadEnter", "Space"].includes(event.code)) show(typeLetter(entry, event.key));
      else if (!event.repeat) save();
    });
    if (TOUCH) views.push(...this.letterArrows(show), tapArea(this, saveLabel, 200, 44).on("pointerup", save));
  }

  /** Two arrows for each letter. Holding one keeps turning. */
  private letterArrows(show: (entry: Initials) => void): Phaser.GameObjects.GameObject[] {
    let turning: Phaser.Time.TimerEvent | undefined;
    this.input.on("pointerup", () => turning?.remove());
    const arrow = (cursor: number, step: 1 | -1) => {
      const [x, y] = [320 + (cursor - 1) * COLUMN, step === 1 ? 230 : 298];
      const turn = () => {
        if (this.entry) show(turnLetter({ ...this.entry, cursor }, step));
      };
      const area = this.add.zone(x, y, COLUMN, 34).setInteractive();
      area.on("pointerdown", () => {
        turning?.remove();
        turning = this.time.addEvent({ delay: REPEAT_MS, startAt: -REPEAT_MS, loop: true, callback: turn });
        turn();
      });
      return [area, this.add.triangle(x, y, 0, step === 1 ? 12 : 0, 24, step === 1 ? 12 : 0, 12, step === 1 ? 0 : 12, 0xff9a3c)];
    };
    return [0, 1, 2].flatMap((cursor) => [...arrow(cursor, 1), ...arrow(cursor, -1)]);
  }

  private showMenu(): void {
    const leave = (next: string, data?: Story | Seats) => {
      this.scene.stop("play");
      this.scene.start(next, data);
    };
    const { won, stage } = this.result;
    const retry = () => {
      this.scene.get<PlayScene>("play").retryStage();
      leave("play");
    };
    const again = won
      ? { text: "JUGAR DE NUEVO", run: () => leave("story", { stage: 0 }) }
      : { text: stage === 0 ? "REINTENTAR" : `CONTINUAR EN EL NIVEL ${stage + 1}`, run: retry };
    const menu = new Menu(this, 320, 200, [
      again,
      { text: "CAMBIAR PERSONAJE", run: () => leave("select", { together: this.result.together }) },
      { text: "RANKING", run: () => openOver(this, "result", "ranking") },
      { text: "INICIO", run: () => leave("title") },
    ]);
    this.menu = menu;
    onMenuKey(this, (action) => menu.handle(action));
  }
}
