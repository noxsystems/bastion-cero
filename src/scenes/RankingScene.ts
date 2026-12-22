import { GameScene } from "../systems/GameScene.ts";
import { HERO_STATS } from "../core/heroes.ts";
import { formatScore } from "../core/score.ts";
import { hint } from "../systems/device.ts";
import { loadRanking } from "../systems/Records.ts";
import { closeOver, heading, INK, label, onMenuKey, veil } from "../systems/ui.ts";

export class RankingScene extends GameScene {
  constructor() {
    super("ranking");
  }

  create({ from }: { from: string }): void {
    veil(this, 1);
    heading(this, 320, 36, "Ranking");
    const ranking = loadRanking();
    if (ranking.length === 0) label(this, 320, 160, "Todavía no hay puntuaciones. La primera puede ser tuya.", { origin: 0.5 });
    ranking.forEach(({ name, score, hero, won }, i) => {
      const y = 74 + i * 28;
      const color = i === 0 ? INK.ember : INK.bone;
      label(this, 130, y, String(i + 1), { origin: 1, color });
      label(this, 154, y, name, { color });
      label(this, 300, y, formatScore(score), { origin: 1, color });
      label(this, 330, y, HERO_STATS[hero].name, { color });
      if (won) label(this, 430, y, "VICTORIA", { color: INK.steel });
    });
    label(this, 320, 330, hint("Enter o Esc para volver", "Toca para volver"), { origin: 0.5, color: INK.ash });
    onMenuKey(this, (action) => {
      if (action === "confirm" || action === "back") closeOver(this, from);
    });
    this.input.on("pointerup", () => closeOver(this, from));
  }
}
