/**
 * Two players on one computer, with real keys and then with a gamepad: choosing, moving, helping each other and losing.
 * Usage: pnpm smoke:coop [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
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
    window.pad = { index: 0, connected: false, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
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
    if (shots) await page.screenshot({ path: join(shots, `coop-${name}.png`) });
  };
  const wait = (ms: number) => page.waitForTimeout(ms);
  const active = (scene: string) => `window.bastion?.scene.isActive("${scene}")`;
  const play = (code: string) => `(() => { const s = window.bastion.scene.getScene("play"); return ${code}; })()`;
  const run = <T>(code: string) => page.evaluate<T>(play(code));
  const button = async (index: number, on: boolean) => page.evaluate(`window.pad.buttons[${index}].pressed = ${on}`);
  const stick = (x: number, y: number) => page.evaluate(`window.pad.axes = [${x}, ${y}, 0, 0]`);

  const tap = async (...codes: string[]) => {
    for (const code of codes) {
      await page.keyboard.press(code, { delay: 60 });
      await wait(80);
    }
  };
  const down = (code: string) => page.keyboard.down(code);
  const up = (code: string) => page.keyboard.up(code);
  const xs = () => run<number[]>("s.players.map((p) => p.shape.x)");

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await until("the game opens on the title", active("title"));
  await wait(200);
  await shot("title");
  await tap("ArrowDown", "Enter");
  await until("two players choose their heroes", active("select"));
  await wait(200);
  await shot("select-first");
  await tap("Enter");
  const chosen = () => page.evaluate<string>(`window.bastion.scene.getScene("select").hero`);
  check("the second one cannot take the same hero", (await chosen()) === "magda", await chosen());
  await tap("ArrowRight", "ArrowRight");
  check("nor walk onto it", (await chosen()) === "magda", await chosen());
  await shot("select-second");
  await tap("Enter");
  await until("the story comes next", `${active("story")} && window.bastion.scene.getScene("story").ready`);
  await tap("Escape");
  await until("both are on the ground", `${active("play")} && ${play("s.players.length === 2 && s.players.every((p) => p.body.blocked.down)")}`);
  const heroes = await run<string>("s.players.map((p) => p.hero).join()");
  check("each with the hero they chose", heroes === "sunrev,magda", heroes);
  await run("(s.battle.ambushes.length = 0, s.battle.enemies.forEach((e) => { if (e.alive) { e.health = 0; e.destroy(); s.battle.defeated.add(e); } }), 0)");
  await wait(300);
  await shot("play");

  // Each half of the keyboard moves one.
  let [one = 0, two = 0] = await xs();
  await down("KeyD");
  await until("D moves the first", play(`s.players[0].shape.x > ${one} + 60`));
  check("and not the second", (await xs())[1] === two, await xs());
  await up("KeyD");
  await until("the first stops", play("s.players[0].body.velocity.x === 0"));
  [one = 0, two = 0] = await xs();
  await down("ArrowRight");
  await until("the arrow moves the second", play(`s.players[1].shape.x > ${two} + 60`));
  check("and not the first", (await xs())[0] === one, await xs());
  await down("KeyK");
  await until("K makes the second jump", play("s.players[1].body.velocity.y < -100 && s.players[0].body.blocked.down"));
  await up("KeyK");
  await up("ArrowRight");
  await down("KeyF");
  await down("KeyJ");
  await until("both attack at once", play("s.players.every((p) => s.now - p.shotAt < 500)"));
  await shot("fight");
  await up("KeyF");
  await up("KeyJ");

  // One screen for both.
  await down("KeyD");
  await wait(3600);
  const spread = await run<{ gap: number; inside: boolean }>("(() => { const v = s.cameras.main.worldView; return { gap: s.players[0].shape.x - s.players[1].shape.x, inside: s.players.every((p) => p.shape.x > v.left && p.shape.x < v.right) }; })()");
  check("nobody leaves the screen of the other", spread.inside && spread.gap > 400, spread);
  await up("KeyD");
  await shot("apart");

  // Hurting, healing and falling.
  await run("(s.players.forEach((p) => { p.vitals = { ...p.vitals, health: p.vitals.maxHealth, invulnerableUntil: 0 }; }), s.players[1].target.damage(1), 0)");
  const health = () => run<string>("s.players.map((p) => p.vitals.maxHealth - p.vitals.health).join()");
  check("a hit hurts only one", (await health()) === "0,1", await health());
  await run("(s.players[0].target.damage(1), 0)");
  await tap("KeyL");
  await until("Magda heals herself and her partner", play("s.players.every((p) => p.vitals.health === p.vitals.maxHealth)"));
  await run("(s.players.forEach((p) => { p.vitals = { ...p.vitals, invulnerableUntil: 0 }; }), s.players[1].body.reset(s.players[1].shape.x, 520), 0)");
  await until("whoever falls loses a life", play("s.players[1].vitals.lives === 2"));
  await until("and comes back beside the partner", play("s.players[1].body.blocked.down && Math.abs(s.players[1].shape.x - s.players[0].shape.x) < 60"));
  check("the partner keeps the lives", await run("s.players[0].vitals.lives === 3"));

  // A gamepad for the second player.
  await page.evaluate("window.pad.connected = true");
  await stick(0.9, 0);
  await until("the only gamepad is of the second player", play("s.players[1].body.velocity.x > 100 && s.players[0].body.velocity.x === 0"));
  await stick(0, 0);
  await button(2, true);
  await until("and attacks for them", play("s.now - s.players[1].shotAt < 400"));
  await button(2, false);

  // The boss takes both in, and one can finish alone.
  await run("(s.battle.nemesis.damage(9999), s.players[1].body.reset(s.battle.boss.arena.left - 90, s.battle.boss.arena.floor - 4), s.players[0].body.reset(s.battle.boss.arena.left + 120, s.battle.boss.arena.floor - 4), 0)");
  await until("the boss wakes up and both are in", play("s.battle.boss.awake && s.players.every((p) => p.shape.x > s.battle.boss.arena.left)"));
  await wait(700);
  await shot("boss");
  await run("(s.players[1].vitals = { ...s.players[1].vitals, lives: 1, health: 1, invulnerableUntil: 0 }, s.players[1].target.damage(1), 0)");
  await until("one without lives is out", play("s.players[1].out && s.players[1].vitals.lives === 0"));
  await wait(1200);
  check("and the other goes on", await run("s.players[0].standing && !s.over && s.battle.boss.awake"));
  await shot("alone");
  await run("(s.players[0].vitals = { ...s.players[0].vitals, invulnerableUntil: Infinity }, s.battle.boss.damage(9999), 0)");
  await until("beating the boss leads to the next stage", `${active("story")} && window.bastion.scene.getScene("story").ready`, 15000);
  const facts = await page.evaluate<string>(`localStorage.getItem("bastion-cero.facts")`);
  check("together it is an achievement", facts.includes("together"), facts);
  await tap("Escape");
  await until("who was out returns with one life", `${active("play")} && ${play("s.run.stage === 1 && s.players.map((p) => p.vitals.lives).join() === '3,1'")}`);

  // Both without lives end the run.
  await wait(300);
  await run("(s.players.forEach((p) => { p.vitals = { ...p.vitals, lives: 1, health: 1, invulnerableUntil: 0 }; }), s.players[0].target.damage(1), 0)");
  await wait(200);
  check("the run goes on with one", !(await run("s.over")));
  await run("(s.players[1].target.damage(1), 0)");
  await until("and ends without any", active("result"));
  await until("the result offers to go on", `Boolean(window.bastion.scene.getScene("result").menu || window.bastion.scene.getScene("result").entry)`);
  if (await page.evaluate(`Boolean(window.bastion.scene.getScene("result").entry)`)) await tap("Enter");
  await page.waitForFunction(`window.bastion.scene.getScene("result").menu`);
  await tap("Enter");
  await until("they try again together", `${active("play")} && ${play("s.players.length === 2 && s.players.every((p) => p.vitals.lives === 3)")}`);

  // Alone again.
  await run("(s.scene.start('title'), 0)");
  await until("back to the title", active("title"));
  await wait(200);
  await tap("Enter");
  await until("one player chooses", active("select"));
  await wait(150);
  await tap("Enter");
  await page.waitForFunction(`window.bastion.scene.getScene("story").ready && window.bastion.scene.isActive("story")`);
  await tap("Escape");
  await until("and plays alone, with the arrows", `${active("play")} && ${play("s.players.length === 1 && s.keys.left.length === 2")}`);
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
console.log("\nTwo can play.");
process.exit(0);
