/**
 * The way from one stage to the next, and what the hero keeps, with a borrowed second stage.
 * Usage: pnpm smoke:campaign [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

const shots = process.argv[2];
// Without a graphics card the full size canvas is too slow for the timings below.
process.env.VITE_ZOOM ??= "1";
const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const failures: string[] = [];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console: ${message.text()}`);
  });

  const wait = (ms: number) => page.waitForTimeout(ms);
  const tap = async (...keys: string[]) => {
    for (const code of keys) {
      await page.keyboard.press(code, { delay: 50 });
      await wait(60);
    }
  };
  /** Scenes running, from the bottom to the top. A frozen one ends in `*`. */
  const screens = () =>
    page.evaluate<string>(`window.bastion.scene.scenes.filter((s) => s.sys.isActive() || s.sys.isPaused())
      .map((s) => s.constructor.name.replace("Scene", "").toLowerCase() + (s.sys.isPaused() ? "*" : "")).join(" ")`);
  const reach = async (expected: string, ms = 5000) => {
    const end = Date.now() + ms;
    let seen = "";
    while (Date.now() < end && seen !== expected) {
      await wait(30);
      seen = await page.evaluate<boolean>("Boolean(window.bastion)") ? await screens() : "";
    }
    return seen;
  };
  const play = <T>(code: string) => page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"); return ${code} })()`);
  const result = <T>(code: string) => page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("result"); return ${code} })()`);
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `campaign-${name}.png`) });
  };
  const at = async (name: string, expected: string) => {
    const seen = await reach(expected);
    check(name, seen === expected, seen);
  };
  /** Leaves the story once it listens to the keys. */
  const passStory = async () => {
    await page.waitForFunction(`(() => { const s = window.bastion.scene.getScene("story"); return s.sys.isActive() && s.ready && !s.left; })()`);
    await tap("Escape");
  };

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await at("the game opens on the title", "title");
  // The page imports the same module as the game.
  // Without a nemesis, since the hero jumps straight to the boss and would wake both.
  await page.evaluate(`import("/src/core/stages.ts").then(({ STAGES }) => { STAGES.splice(1, STAGES.length, { ...STAGES[0], map: STAGES[0].map.map((row) => row.replace("N", ".")), name: "Segundo", victory: "FIN", backdrop: "suburb", floorTint: 0xd8b8c8, boss: "bellringer" }); })`);
  await tap("Enter");
  await at("the title leads to the heroes", "select");
  await tap("Enter");
  await at("the hero hears the story first", "story");
  await passStory();
  await at("the hero starts playing", "play");
  await wait(300);
  const enterRoom = async () => {
    await play("(s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, s.body.reset(s.battle.boss.arena.left + 100, 320))");
    await page.waitForFunction(`window.bastion.scene.getScene("play").battle.boss.awake`);
  };
  const win = async () => {
    await enterRoom();
    await play("s.battle.boss.damage(9999)");
  };
  /** Waits for something to be true of the play scene, `s`. */
  const until = async (name: string, code: string, ms = 20_000) => {
    const seen = await page
      .waitForFunction(`(() => { const s = window.bastion.scene.getScene("play"); return ${code} })()`, undefined, { timeout: ms, polling: 16 })
      .then(() => true, () => false);
    check(name, seen, seen || (await play("s.battle.boss.state")));
  };
  const reached = async (stage: number) => {
    for (const end = Date.now() + 8000; Date.now() < end; await wait(50))
      if (await play<boolean>(`s.run.stage === ${stage} && !s.won`)) return true;
    return false;
  };
  const state = () => play<{ stage: number; score: number; lives: number; health: number; special: string; x: number; song: string }>(
    "({ stage: s.run.stage, score: s.score, lives: s.vitals.lives, health: s.vitals.health, special: s.arsenal.special, x: Math.round(s.target.x), song: window.bastionAudio.songName })",
  );

  await play(`(s.score = 700, s.take(s.players[0], "laser"), s.vitals = { ...s.vitals, lives: 2, health: 1 }, 0)`);
  await win();
  await passStory();
  check("beating the first boss leads to the second stage", await reached(1), await state());
  await wait(300);
  check("no result is shown between stages", (await screens()) === "play", await screens());
  await shot("second");
  const second = await state();
  check("score, lives and weapon are kept", second.score === 2700 && second.lives === 2 && second.special === "laser", second);
  check("the stage begins at its start with full health and its song", second.health === 3 && second.x < 200 && second.song === "castle", second);

  // Losing every life goes on from the same stage, without the score or the weapon.
  await play("(s.vitals = { ...s.vitals, lives: 1, invulnerableUntil: 0 }, s.body.reset(1060, 900))");
  await reach("play result");
  await page.waitForFunction(`window.bastion.scene.getScene("result").entry`);
  await tap("Enter");
  await page.waitForFunction(`window.bastion.scene.getScene("result").menu`);
  await shot("game-over");
  await tap("Enter");
  await at("the game over leads back to playing", "play");
  await wait(200);
  const retried = await state();
  check("it goes on from the stage where the hero fell", retried.stage === 1, retried);
  check("with no score, three lives and the own weapon", retried.score === 0 && retried.lives === 3 && !retried.special, retried);

  // Leaving in the middle starts the whole run again.
  await tap("Escape");
  await reach("play* pause");
  await tap("ArrowUp", "ArrowUp", "Enter");
  await at("restarting goes back to playing", "play");
  await wait(200);
  const again = await state();
  check("restarting begins a new run", again.stage === 0 && again.score === 0 && again.lives === 3 && !again.special, again);

  await win();
  await passStory();
  check("the second run reaches the second stage", await reached(1), await state());
  const theme = await play<{ backdrop: string[]; tint: number; boss: string }>(
    "({ backdrop: s.backdrop.layers.map(({ view }) => view.texture.key), tint: s.children.list.find((c) => c.type === 'TilemapLayer' && c.visible).findByIndex(0).tint, boss: s.battle.boss.kind })",
  );
  check("the second stage has its own backdrop, floor and boss", theme.backdrop.join() === "suburb" && theme.tint === 0xd8b8c8 && theme.boss === "bellringer", theme);

  // The Bell Ringer, from her first strike to her fall.
  const thrown = (look: string) => `s.battle.hostile.flying.some(({ attack }) => attack.look === "${look}")`;
  await enterRoom();
  await until("the camera frames her room", "Math.abs(s.cameras.main.scrollX - s.battle.boss.arena.left) < 2");
  await until("the bell ringer walks towards the hero", "s.battle.boss.state.moved !== 0");
  await shot("bellringer");
  await until("she sends a wave", thrown("wave"));
  await shot("bellringer-wave");
  await until("she tolls rings", `${thrown("sound")} && s.battle.hostile.flying.some(({ travelled }) => travelled > 110)`);
  await shot("bellringer-rings");
  await until("the toll leaves her exhausted", "s.battle.boss.state.mode === 'open'");
  await shot("bellringer-open");
  await play("s.battle.boss.damage(9999)");
  await until("she falls", "s.battle.boss.defeated && s.battle.boss.view.texture.key === 'boss-bellringer-move'");
  await shot("bellringer-fallen");
  await at("the last boss leads to the ending", "play story");
  await passStory();
  await at("the ending leads to the victory", "play result");
  const won = await result<{ won: boolean; score: number; stage: number }>("({ won: s.result.won, score: s.result.score, stage: s.result.stage })");
  check("both bosses and the lives left are paid once", won.won && won.stage === 1 && won.score === 5500, won);
  await shot("victory");
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
