/**
 * What the jam asked as extra: gamepad, secret code, achievements, stones that break and secrets.
 * Usage: pnpm smoke:extras [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

const shots = process.argv[2];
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
  // A gamepad that the checks press.
  await page.addInitScript(`
    window.pad = { index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.pad, null, null, null];
  `);
  const check = (name: string, ok: boolean, seen: unknown = "") => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const until = async (name: string, code: string, ms = 8000) => {
    const ok = await page.waitForFunction(code, undefined, { timeout: ms }).then(() => true, () => false);
    check(name, ok, ok ? "" : await page.evaluate("window.bastion.scene.scenes.filter((s) => s.sys.isActive()).map((s) => s.scene.key)"));
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `extras-${name}.png`) });
  };
  const wait = (ms: number) => page.waitForTimeout(ms);
  const active = (scene: string) => `window.bastion?.scene.isActive("${scene}")`;
  const play = (code: string) => `(() => { const s = window.bastion.scene.getScene("play"); return ${code}; })()`;
  const run = <T>(code: string) => page.evaluate<T>(play(code));
  const button = async (index: number, on: boolean) => page.evaluate(`window.pad.buttons[${index}].pressed = ${on}`);
  const push = async (index: number) => {
    await button(index, true);
    await wait(90);
    await button(index, false);
    await wait(90);
  };
  const stick = (x: number, y: number) => page.evaluate(`window.pad.axes = [${x}, ${y}, 0, 0]`);
  const [A, B, X, START] = [0, 1, 2, 9];
  const [UP, DOWN, LEFT, RIGHT] = [12, 13, 14, 15];

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await until("the game opens on the title", active("title"));
  await wait(200);

  // The code, all of it with the gamepad.
  const chosen = () => page.evaluate<string>(`window.bastion.scene.getScene("title").menu.chosen`);
  await push(DOWN);
  check("the cross moves through the menu", (await chosen()) !== "JUGAR", await chosen());
  await push(UP);
  for (const step of [UP, UP, DOWN, DOWN, LEFT, RIGHT, LEFT, RIGHT, B, A]) await push(step);
  await until("the secret code dresses everybody", `window.bastion.registry.get("gentleman") === true && ${active("title")}`);
  await until("and it is an achievement, told over the game", `document.querySelector(".achievement")?.textContent.includes("Todo un caballero")`);
  await shot("gentleman");
  await wait(300);
  await push(START);
  await until("start goes on from the title", active("select"));
  await push(RIGHT);
  check("the cross chooses a hero", (await page.evaluate(`window.bastion.scene.getScene("select").hero`)) === "magda");
  await push(A);
  await until("A enters", `${active("story")} && window.bastion.scene.getScene("story").ready`);
  await push(B);
  await until("B skips the story", `${active("play")} && ${play("s.body?.blocked.down")}`);
  check("a gentleman has nine lives and a hat", await run("s.vitals.lives === 9 && s.view.hat !== undefined"), await run("s.vitals.lives"));

  await run("(s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, 0)");
  await stick(0.9, 0);
  await until("the stick runs", play("s.body.velocity.x > 100"));
  await shot("hat");
  await button(A, true);
  await until("A jumps while running", play("s.body.velocity.y < -100"));
  await button(A, false);
  await button(X, true);
  await until("X shoots", play("s.now - s.shotAt < 400"));
  await button(X, false);
  await stick(0, 0);
  await until("the hero stops with the stick", play("s.body.velocity.x === 0"));
  await push(START);
  await until("start pauses", active("pause"));
  await stick(1, 0);
  await wait(200);
  await push(START);
  await until("start goes on", `${active("play")} && !${active("pause")}`);
  await until("a stick held since the pause still runs", play("s.body.velocity.x > 100"));
  await stick(0, 0);
  await push(START);
  await until("the pause opens again", active("pause"));
  await button(A, true);
  await until("A chooses to go on", `!${active("pause")}`);
  await wait(250);
  check("the A that chose does not jump", (await run<number>("s.body.velocity.y")) >= 0);
  await button(A, false);

  // Stones: two shots each.
  const stones = (symbol: string) => `s.level.rows.join("").split("${symbol}").length - 1`;
  const cracked = await run<number>(stones("%"));
  const spot = await run<{ x: number; y: number }>('s.level.find("%")[0]');
  await run(`(s.battle.dismissEnemies(), s.body.reset(${spot.x} - 90, 320), s.facing = 1, 0)`);
  await until("the hero stands before a cracked stone", play("s.body.blocked.down"));
  await wait(500);
  await shot("stone");
  await button(X, true);
  await until("shots bring it down", play(`${stones("%")} < ${cracked}`));
  await button(X, false);
  await shot("rubble");
  check("the way is open where it was", !(await run<boolean>("s.level.layer.hasTileAt(" + Math.floor(spot.x / 32) + ", " + (spot.y / 32 - 1) + ") && s.level.layer.hasTileAt(" + Math.floor(spot.x / 32) + ", " + spot.y / 32 + ")")));

  // What the screen tells over the floor. Magda has the longest weapon name.
  await run(`(s.take(s.players[0], "laser"), 0)`);
  await wait(150);
  const written = await run<{ text: string; right: number; status: number }>("({ text: s.hud.other.text, right: s.hud.other.getBounds().right, status: s.hud.status.getBounds().left })");
  const bar = await page.evaluate<{ x: number; width: number }>(`import("/src/systems/LifeBar.ts").then(({ BAR }) => BAR)`);
  check("the weapons leave room for the life of the boss", written.text.includes("AMETRALLADORA") && written.right < bar.x && bar.x + bar.width < written.status, { written, bar });
  await page.keyboard.press("KeyL", { delay: 60 });
  check("the grenade does not cover the screen with a colour", !(await run("s.cameras.main.flashEffect.isRunning")));

  const secret = await run<{ x: number; y: number }>('s.level.find("$")[0]');
  const [lives, cards] = [await run<number>("s.vitals.lives"), await run<number>("s.cards")];
  await run(`(s.vitals = { ...s.vitals, lives: 3 }, s.battle.ambushes.length = 0, s.battle.enemies.forEach((e) => { if (e.alive) { e.health = 0; e.destroy(); s.battle.defeated.add(e); } }), s.body.reset(${secret.x} + 80, ${secret.y} - 2), s.facing = -1, 0)`);
  await wait(900);
  await shot("secret-hidden");
  await stick(-0.5, 0);
  await button(X, true);
  await until("a secret stone falls too", play(`${stones("$")} === 0`));
  await button(X, false);
  await shot("secret");
  check("it gives growth cards", (await run<number>("s.cards")) > cards, { lives, cards });
  await until("and hides a life", play("s.vitals.lives === 4"));
  await stick(0, 0);
  await until("a secret is an achievement", `JSON.parse(localStorage.getItem("bastion-cero.facts")).includes("secret:1")`);

  await run("(s.scene.start('title'), 0)");
  await until("back to the title", active("title"));
  await wait(200);
  await page.evaluate(`window.bastion.scene.getScene("title").menu.options.find(({ text }) => text === "LOGROS").run()`);
  await until("the title opens the achievements", active("achievements"));
  const texts = await page.evaluate<string[]>(`window.bastion.scene.getScene("achievements").children.list.filter((o) => o.type === "Text").map((o) => o.text)`);
  check("they tell what is won", texts.includes("2 de 14") && texts.includes("Todo un caballero") && !texts.includes("???"), texts);
  await shot("achievements");
  await push(B);
  await until("B goes back", `${active("title")} && !${active("achievements")}`);
} catch (error) {
  failures.push(String(error));
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} failed:\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("\nThe extras work.");
process.exit(0);
