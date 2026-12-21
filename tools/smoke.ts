/**
 * Plays the test level in a real browser with real key presses.
 * Usage: pnpm smoke [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

interface State {
  x: number;
  y: number;
  height: number;
  grounded: boolean;
  lives: number;
  health: number;
  checkpointX: number;
  paused: boolean;
}

const shots = process.argv[2];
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
  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction("window.bastion?.scene.getScene('play')?.vitals");

  const state = () =>
    page.evaluate<State>(`(() => {
      const s = window.bastion.scene.getScene("play");
      return { x: s.player.x, y: s.player.y, height: s.body.height, grounded: s.body.blocked.down,
        lives: s.vitals.lives, health: s.vitals.health, checkpointX: s.vitals.checkpoint.x,
        paused: s.physics.world.isPaused };
    })()`);
  const place = (x: number, y: number) =>
    page.evaluate(`window.bastion.scene.getScene("play").body.reset(${x}, ${y})`);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const until = async (test: (s: State) => boolean, ms = 4000) => {
    const end = Date.now() + ms;
    let current = await state();
    while (!test(current) && Date.now() < end) {
      await wait(16);
      current = await state();
    }
    return current;
  };
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
  };

  let s = await until((v) => v.grounded);
  check("stands on the ground", s.grounded && s.y === 320, s);
  await shot("start");

  await page.keyboard.down("ArrowDown");
  s = await until((v) => v.height < 56);
  check("crouches without leaving the ground", s.height === 34 && s.y === 320, s);
  await page.keyboard.up("ArrowDown");
  s = await until((v) => v.height === 56);
  check("stands up again", s.height === 56 && s.y === 320, s);

  await place(208, 320);
  await until((v) => v.grounded);
  await page.keyboard.down("Space");
  await until((v) => !v.grounded);
  s = await until((v) => v.grounded);
  await page.keyboard.up("Space");
  check("jumps through a platform and lands on it", s.y === 256, s);

  await page.keyboard.down("ArrowDown");
  await wait(80);
  await page.keyboard.press("Space", { delay: 60 });
  await page.keyboard.up("ArrowDown");
  s = await until((v) => v.y === 320 && v.grounded);
  check("drops down through the platform", s.y === 320, s);

  // Weapons: every hero hurts the target with every weapon.
  type Combat = { weapon: string; hero: string; health: number; shots: number; lives: number; shield: number };
  const combat = () =>
    page.evaluate<Combat>(`(() => {
      const s = window.bastion.scene.getScene("play");
      return { weapon: s.weapon, hero: s.hero, health: s.dummies[0].health, shots: s.projectiles.count,
        lives: s.vitals.lives, shield: s.vitals.shield };
    })()`);
  const setWeapon = (weapon: string) =>
    page.evaluate(`(() => {
      const s = window.bastion.scene.getScene("play");
      s.weapon = "${weapon}"; s.dummies[0].health = 20;
    })()`);
  const heroes = ["sunrev", "magda", "sibila"];
  for (const [i, hero] of heroes.entries()) {
    await page.keyboard.press(`Digit${i + 1}`, { delay: 60 });
    for (const weapon of ["normal", "spread", "laser", "flame", "rocket"]) {
      await place(836, 320);
      await wait(150);
      await setWeapon(weapon);
      await page.keyboard.down("KeyJ");
      await wait(500);
      if (weapon === "spread") await shot(`fire-${hero}`);
      await page.keyboard.up("KeyJ");
      const c = await combat();
      check(`${hero} hurts the target with ${weapon}`, c.hero === hero && c.health < 20, c);
      await wait(weapon === "rocket" ? 1700 : 100);
    }
  }
  await page.keyboard.press("Digit1", { delay: 60 });
  await place(700, 320);
  await wait(150);
  await setWeapon("normal");
  await page.keyboard.down("KeyJ");
  await wait(400);
  await page.keyboard.up("KeyJ");
  let c = await combat();
  check("the plain sword does not reach a far target", c.health === 20, c);
  await place(784, 320);
  await wait(150);
  c = await combat();
  check("picks up the flamethrower", c.weapon === "flame", c);
  await place(528, 124);
  await wait(200);
  c = await combat();
  check("picks up an extra life", c.lives === 4, c);
  await place(1616, 320);
  await wait(200);
  c = await combat();
  check("picks up the protection", c.shield === 2, c);
  await place(1680, 320);
  const boostFrom = (await state()).x;
  await wait(100);
  await page.keyboard.down("ArrowLeft");
  await wait(1000);
  await page.keyboard.up("ArrowLeft");
  check("the speed power-up runs faster", boostFrom - (await state()).x > 195, await state());

  // A fresh run for the damage checks below.
  await page.evaluate(`window.bastion.scene.getScene("play").scene.restart()`);
  await until((v) => v.grounded && v.lives === 3 && v.x === 80);

  await place(560, 320);
  await page.keyboard.down("ArrowRight");
  await wait(900);
  s = await state();
  check("stops against a wall", s.x === 628, s);
  await page.keyboard.down("Space");
  s = await until((v) => v.x > 720);
  await page.keyboard.up("Space");
  check("jumps over the wall", s.x > 720, s);
  await page.keyboard.up("ArrowRight");

  await place(1060, 330);
  s = await until((v) => v.lives < 3);
  check("falling costs a life and returns to the start", s.lives === 2 && Math.abs(s.x - 80) < 2, s);

  await place(1168, 320);
  s = await until((v) => v.checkpointX > 80);
  check("reaches the checkpoint", s.checkpointX === 1168, s);
  await wait(1600);

  await place(1808, 316);
  s = await until((v) => v.health < 3);
  check("spikes hurt once", s.health === 2 && s.lives === 2, s);
  await shot("hurt");
  await wait(700);
  s = await state();
  check("is invulnerable for a while", s.health === 2, s);
  s = await until((v) => v.lives < 2, 6000);
  check("losing all health returns to the checkpoint", s.lives === 1 && s.health === 3 && s.x === 1168, s);

  await place(1060, 330);
  s = await until((v) => v.lives === 0);
  check("the third life ends the run", s.lives === 0 && s.paused, s);
  await shot("game-over");
  await page.keyboard.press("Space", { delay: 60 });
  s = await until((v) => v.lives === 3);
  check("jump restarts the run", s.lives === 3 && s.health === 3 && !s.paused, s);
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
