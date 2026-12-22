/**
 * Goes through every screen with real keys: title, select, HUD, pause, results and ranking.
 * Usage: pnpm smoke:screens [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

const shots = process.argv[2];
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
    if (shots) await page.screenshot({ path: join(shots, `screen-${name}.png`) });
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
  // A campaign of one stage: beating the Gatekeeper wins it. The page imports the same module as the game.
  await page.evaluate(`import("/src/core/stages.ts").then(({ STAGES }) => { STAGES.length = 1; })`);
  await wait(300);
  await shot("title");
  await tap("ArrowDown", "ArrowDown", "Enter");
  await at("the title opens the controls", "title* controls");
  await shot("controls");
  await tap("Escape");
  await at("escape returns to the title", "title");
  await tap("ArrowDown", "Enter");
  await at("the title opens the ranking", "title* ranking");
  await shot("ranking-empty");
  await tap("Escape");
  await reach("title");

  await tap("ArrowDown", "ArrowDown", "ArrowDown", "Enter");
  await at("play goes to the character select", "select");
  await wait(200);
  await shot("select-sunrev");
  await tap("ArrowRight");
  await shot("select-magda");
  await tap("ArrowRight");
  await shot("select-sibila");
  await tap("Escape");
  await at("escape leaves the select", "title");
  await tap("Enter");
  await reach("select");
  await tap("ArrowLeft", "Enter");
  await at("choosing leads to the story", "story");
  await passStory();
  await at("the story starts the level", "play");
  await wait(400);
  check("with the chosen hero", (await play("s.hero")) === "magda", await play("s.hero"));
  await tap("Digit1");
  check("number keys do not change hero in the real level", (await play("s.hero")) === "magda", await play("s.hero"));
  await shot("hud");

  // Pause: nothing moves, not even cooldowns.
  await tap("KeyL");
  const charge = "s.abilities.report(s.hero, s.now).charge";
  check("the grenade starts its cooldown", (await play<number>(charge)) < 1, await play(charge));
  await page.keyboard.down("ArrowRight");
  await wait(200);
  await tap("Escape");
  await at("escape pauses", "play* pause");
  const frozen = await play<{ x: number; charge: number }>(`({ x: s.player.x, charge: ${charge} })`);
  await page.keyboard.up("ArrowRight");
  await wait(1200);
  await shot("pause");
  await tap("ArrowDown", "Enter");
  await at("the pause opens the controls", "play* pause* controls");
  await tap("Enter");
  await reach("play* pause");
  await tap("KeyP");
  await at("P continues", "play");
  await wait(150);
  const thawed = await play<{ x: number; charge: number }>(`({ x: s.player.x, charge: ${charge} })`);
  check("a pause does not recharge the ability", thawed.charge - frozen.charge < 0.06, { frozen, thawed });
  check("a key released during the pause does not stay down", thawed.x - frozen.x < 8, { frozen, thawed });

  // Hovering, moving with the keyboard and clicking in place runs what was clicked.
  await tap("Escape");
  await reach("play* pause");
  await page.mouse.move(640, 324);
  await wait(100);
  await tap("ArrowUp");
  await page.mouse.click(640, 324);
  await at("a click runs the option under the pointer, not the chosen one", "play");
  await page.mouse.move(5, 5);

  await tap("Escape");
  await reach("play* pause");
  await tap("ArrowUp", "Enter");
  await at("the pause leaves to the title", "title");

  // Game over without points: straight to the options.
  const start = async () => {
    await tap("Enter");
    await reach("select");
    await tap("Enter");
    await passStory();
    await reach("play");
    await wait(200);
  };
  await start();
  await play("s.vitals = { ...s.vitals, lives: 1 }, s.body.reset(1060, 900)");
  await at("losing the last life shows the result", "play result");
  await page.waitForFunction(`window.bastion.scene.getScene("result").menu`);
  await shot("game-over");
  await tap("Space");
  await at("one key tries again", "play");
  await wait(200);
  const fresh = await play<{ lives: number; score: number; hero: string }>("({ lives: s.vitals.lives, score: s.score, hero: s.hero })");
  check("with three lives, no points and the same hero", fresh.lives === 3 && fresh.score === 0 && fresh.hero === "magda", fresh);

  // Defeating an enemy scores.
  await play("s.battle.enemies.find((e) => e.kind === 'squire').damage(999)");
  await wait(150);
  check("defeating a squire gives 100 points", (await play("s.score")) === 100, await play("s.score"));
  await shot("score");

  // Game over with points: name, then ranking.
  await play("s.vitals = { ...s.vitals, lives: 1 }, s.body.reset(1060, 900)");
  await reach("play result");
  await page.waitForFunction(`window.bastion.scene.getScene("result").entry`);
  await tap("KeyJ", "KeyA", "ArrowUp");
  await shot("name");
  check("letters and arrows write the name", (await result("s.entry.letters")) === "JAB", await result("s.entry"));
  await tap("Enter");
  await page.waitForFunction(`window.bastion.scene.getScene("result").menu`);
  check("saving the name does not choose an option", (await screens()) === "play result", await screens());

  // Victory from the real level.
  await tap("Enter");
  await reach("play");
  await wait(200);
  await play("s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, s.body.reset(s.battle.boss.arena.left + 100, 320)");
  await page.waitForFunction(`window.bastion.scene.getScene("play").battle.boss.awake`);
  await play("s.battle.boss.damage(9999)");
  await passStory();
  await reach("play result", 8000);
  await page.waitForFunction(`window.bastion.scene.getScene("result").entry`);
  const won = await result<{ won: boolean; score: number }>("({ won: s.result.won, score: s.result.score })");
  check("victory adds the boss and the lives left", won.won && won.score === 3500, won);
  await shot("victory");
  await tap("Enter");
  await page.waitForFunction(`window.bastion.scene.getScene("result").menu`);
  await shot("victory-menu");
  await tap("ArrowDown", "ArrowDown", "Enter");
  await at("the result opens the ranking", "play result* ranking");
  await shot("ranking");
  await tap("Escape");
  await reach("play result");
  await tap("ArrowDown", "Enter");
  await at("the result leaves to the title", "title");

  await page.reload();
  await reach("title");
  const stored = await page.evaluate<string>(`localStorage.getItem("bastion-cero.ranking")`);
  const table = (JSON.parse(stored) as { name: string; score: number }[]).map(({ name, score }) => `${name} ${score}`).join();
  check("the ranking survives a reload, sorted", table === "JAB 3500,JAB 100", stored);
  await page.evaluate(`localStorage.setItem("bastion-cero.ranking", "{broken")`);
  await tap("ArrowDown", "ArrowDown", "ArrowDown", "Enter");
  await at("a broken ranking opens as an empty one", "title* ranking");
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
