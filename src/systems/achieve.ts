import { learn, type Achievement, type Fact } from "../core/achievements.ts";
import { audio } from "./Audio.ts";
import { loadFacts, saveFacts } from "./Records.ts";
import "./achieve.css";

const SHOWN_MS = 3600;

/** Remembers what the player did and announces what it completes. */
export function achieve(...news: Fact[]): void {
  const before = loadFacts();
  if (news.every((fact) => before.has(fact))) return;
  const { facts, won } = learn(before, news);
  saveFacts(facts);
  won.forEach((achievement, i) => setTimeout(() => announce(achievement), i * SHOWN_MS));
}

/** Over the canvas, so it outlives the change of scene that often follows. */
function announce({ name, about }: Achievement): void {
  audio.play("achievement");
  const view = document.createElement("div");
  view.className = "achievement";
  view.setAttribute("role", "status");
  const title = document.createElement("strong");
  title.textContent = `Logro: ${name}`;
  const detail = document.createElement("span");
  detail.textContent = about;
  view.append(title, detail);
  document.body.append(view);
  setTimeout(() => view.remove(), SHOWN_MS);
}
