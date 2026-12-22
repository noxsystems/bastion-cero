/**
 * The ten stages in one run, from the title to the ranking: every story, room and boss in its order.
 * The hero is taken to each boss; `smoke:levels` and `smoke:levels-b` are the ones that walk the maps.
 * Usage: pnpm smoke:full [screenshot-dir] [hero]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { PROLOGUES } from "../src/core/story.ts";
import { STAGES } from "../src/core/stages.ts";
import { HEROES, type Hero } from "../src/core/weapons.ts";

const [shots, name = "sunrev"] = process.argv.slice(2);
const hero = HEROES.find((other) => other === name) as Hero;
// Without a graphics card the full size canvas is too slow for the timings below.
process.env.VITE_ZOOM ??= "1";
const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
// The sound server of WSL stalls after a while and stops the clock of the audio. Without it Chromium uses a silent one.
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  env: { ...process.env, PULSE_SERVER: "unix:/nonexistent" },
});
const failures: string[] = [];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console: ${message.text()}`);
  });
  const check = (what: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
    if (!ok) failures.push(`${what}: ${JSON.stringify(seen)}`);
  };
  const tap = async (...keys: string[]) => {
    for (const code of keys) {
      await page.keyboard.press(code, { delay: 50 });
      await page.waitForTimeout(60);
    }
  };
  const scene = <T>(key: string, code: string) => page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("${key}"); return ${code} })()`);
  const play = <T>(code: string) => scene<T>("play", code);
  const until = (key: string, code: string, timeout = 30_000) =>
    page.waitForFunction(`(() => { const s = window.bastion?.scene.getScene("${key}"); return Boolean(s && s.sys.isActive() && (${code})); })()`, undefined, { timeout })
      .then(() => true, () => false);
  const shot = async (what: string) => {
    if (shots) await page.screenshot({ path: join(shots, `full-${what}.png`) });
  };
  const texts = (key: string) => scene<string[]>(key, `s.children.list.filter((o) => o.type === "Text").map((o) => o.text)`);

  check("the campaign has ten stages, one for each story", STAGES.length === 10 && PROLOGUES.length === 10, STAGES.length);
  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await until("title", "s.menu");
  await tap("Enter");
  await until("select", "true");
  await tap(...Array<string>(HEROES.indexOf(hero)).fill("ArrowRight"), "Enter");

  let points = 0;
  for (const [i, stage] of STAGES.entries()) {
    const at = `${i + 1} ${stage.name}`;
    await until("story", "s.ready && !s.left");
    const told = await texts("story");
    check(`${at}: its story is told first`, told.includes(stage.name) && PROLOGUES[i]!.every((line) => told.includes(line)), told);
    await tap("Escape");
    const begun = await until("play", `s.run.stage === ${i} && s.battle && s.now > 0 && s.body.blocked.down`);
    const seen = await play<{ hero: string; backdrop: number; song: string; lives: number; score: number; health: boolean }>(
      `({ hero: s.hero, backdrop: s.backdrop.layers.length, song: window.bastionAudio.songName, lives: s.vitals.lives, score: s.score, health: s.vitals.health === s.vitals.maxHealth })`,
    );
    check(`${at}: it starts healthy, with its own song and the points so far`,
      begun && seen.hero === hero && seen.song === stage.song && seen.backdrop === (stage.backdrop === "castle" ? 3 : 1) && seen.lives === 3 && seen.score === points && seen.health, { points, ...seen });

    await play("(s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, s.battle.nemesis && s.battle.nemesis.damage(9999), 0)");
    await play("(s.body.reset(s.battle.boss.arena.left + 100, 320), 0)");
    const awake = await until("play", "s.battle.boss.awake");
    const kind = await play<string>(`s.battle.boss.kind ?? "gatekeeper"`);
    const song = await page.evaluate<string>("window.bastionAudio.songName");
    check(`${at}: its boss wakes with the boss song`, awake && kind === stage.boss && song === (stage.bossSong ?? "boss"), { kind, song });
    await page.waitForTimeout(900);
    await shot(String(i + 1).padStart(2, "0"));
    await play("(s.battle.boss.damage(99999), 0)");
    check(`${at}: beating it wins the stage`, await until("play", "s.won"), kind);
    points = await play<number>("s.score");
  }

  await until("story", "s.ready && !s.left");
  await shot("ending");
  const ending = await texts("story");
  check("the hero gets their ending", ending.some((text) => text.startsWith("El final de")), ending);
  await tap("Escape");
  await until("result", "s.entry");
  const won = await scene<{ won: boolean; score: number; stage: number }>("result", "({ won: s.result.won, score: s.result.score, stage: s.result.stage })");
  check("the campaign is won, with every point", won.won && won.stage === 9 && won.score === points, { points, ...won });
  await tap("Enter");
  await until("result", "s.menu");
  await shot("victory");
  const ranking = await page.evaluate<{ score: number }[]>(`JSON.parse(localStorage.getItem("bastion-cero.ranking"))`);
  check("the score enters the ranking", ranking[0]?.score === points, ranking);
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
