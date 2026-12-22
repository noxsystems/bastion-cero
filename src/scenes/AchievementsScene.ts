import { ACHIEVEMENTS, isWon } from "../core/achievements.ts";
import { hint } from "../systems/device.ts";
import { GameScene } from "../systems/GameScene.ts";
import { loadFacts } from "../systems/Records.ts";
import { closeOver, heading, INK, label, onMenuKey, veil } from "../systems/ui.ts";

const ROW = 18;

export class AchievementsScene extends GameScene {
  constructor() {
    super("achievements");
  }

  create({ from }: { from: string }): void {
    veil(this, 1);
    const facts = loadFacts();
    const won = ACHIEVEMENTS.filter((achievement) => isWon(achievement, facts)).length;
    heading(this, 320, 28, "Logros");
    label(this, 612, 16, `${won} de ${ACHIEVEMENTS.length}`, { origin: 1, color: INK.ember });
    ACHIEVEMENTS.forEach((achievement, i) => {
      const done = isWon(achievement, facts);
      const hidden = achievement.secret && !done;
      const y = 56 + i * ROW;
      label(this, 270, y, hidden ? "???" : achievement.name, { origin: 1, color: done ? INK.ember : INK.ash });
      label(this, 290, y, hidden ? "Un secreto" : achievement.about, { color: done ? INK.bone : INK.ash });
    });
    label(this, 320, 332, hint("Enter o Esc para volver", "Toca para volver"), { origin: 0.5, color: INK.ash });
    onMenuKey(this, (action) => {
      if (action === "confirm" || action === "back") closeOver(this, from);
    });
    this.input.on("pointerup", () => closeOver(this, from));
  }
}
