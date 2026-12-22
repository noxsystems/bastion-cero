/**
 * The settings screen from the title and the pause, with real keys.
 * Usage: pnpm smoke:settings [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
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
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `settings-${name}.png`) });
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
  const saved = () => page.evaluate<{ music: number; effects: number; shake: boolean; fullscreen: boolean } | null>(`JSON.parse(localStorage.getItem("bastion-cero.settings"))`);
  const gains = () => page.evaluate<{ music: number; effects: number }>("({ music: window.bastionAudio.music.gain.value, effects: window.bastionAudio.effects.gain.value })");
  const chosen = () => page.evaluate<string>(`window.bastion.scene.getScene("settings").menu.chosen`);
  await tap("ArrowUp", "Enter");
  await at("the title opens the settings", "title* settings");
  await shot("open");
  const before = await gains();
  await tap("ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowLeft");
  await wait(500);
  const quieter = await gains();
  check("left lowers the music and nothing else", (await chosen()) === "MÚSICA: 7" && Math.abs(quieter.music / before.music - 0.7) < 0.02 && quieter.effects === before.effects, { before, quieter });
  await tap("ArrowRight", "ArrowDown", "Enter");
  await wait(500);
  check("confirming the loudest effects silences them", (await chosen()) === "EFECTOS: 0" && (await gains()).effects < 0.001, await gains());
  await tap("ArrowDown", "Enter");
  await wait(300);
  check("the game fills the screen", await page.evaluate<boolean>("Boolean(document.fullscreenElement)"), await chosen());
  await tap("Enter");
  await wait(300);
  check("and goes back", !(await page.evaluate<boolean>("Boolean(document.fullscreenElement)")), await chosen());
  await tap("Enter", "ArrowDown", "Enter");
  check("every change is saved", JSON.stringify(await saved()) === '{"music":8,"effects":0,"shake":false,"fullscreen":true}', await saved());
  await shot("changed");
  await tap("ArrowDown", "Enter");
  await at("the last option goes back", "title");

  await page.reload();
  await at("the settings survive a reload", "title");
  await tap("Enter");
  const filled = () => page.waitForFunction("Boolean(document.fullscreenElement)", undefined, { timeout: 3000 }).then(() => true, () => false);
  check("the first key fills the screen again", await filled(), await saved());
  await tap("Enter");
  await passStory();
  await reach("play");
  await wait(300);
  const reloaded = await gains();
  check("and are heard from the start", Math.abs(reloaded.music / before.music - 0.8) < 0.02 && reloaded.effects < 0.001, reloaded);
  // Magda's grenade shakes the view.
  await play(`(s.players[0].hero = "magda", s.abilities.readyAt = 0, 0)`);
  await tap("KeyL");
  check("without shaking the grenade keeps the view still", !(await play<boolean>("s.cameras.main.shakeEffect.isRunning")), null);
  await tap("Escape");
  await reach("play* pause");
  await tap("ArrowDown", "ArrowDown", "Enter");
  await at("the pause opens the settings too", "play* pause* settings");
  await tap("ArrowUp", "ArrowUp", "Enter", "Escape", "Escape");
  await at("escape returns to the game", "play");
  await play("(s.abilities.readyAt = 0, 0)");
  await tap("KeyL");
  check("turned on again, it shakes", await play<boolean>("s.cameras.main.shakeEffect.isRunning"), await saved());
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
