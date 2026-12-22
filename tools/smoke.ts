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
  await page.goto(`${server.resolvedUrls?.local[0] ?? ""}?level=test`);
  await page.waitForFunction("window.bastion?.scene.getScene('play')?.now > 0");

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

  // Animations follow what the player does.
  const shown = () => page.evaluate<string>(`window.bastion.scene.getScene("play").view.shown`);
  const poseWhile = async (keys: string[], expected: RegExp) => {
    for (const key of keys) await page.keyboard.down(key);
    let seen = await shown();
    for (const end = Date.now() + 1500; Date.now() < end && !expected.test(seen); await wait(16)) seen = await shown();
    for (const key of keys) await page.keyboard.up(key);
    await until((v) => v.grounded && v.height === 56);
    return seen;
  };
  for (const [i, hero] of ["sunrev", "magda", "sibila"].entries()) {
    await place(300, 320);
    await page.keyboard.press(`Digit${i + 1}`, { delay: 60 });
    const moves: [string, string[], string][] = [
      ["runs", ["ArrowRight"], "run:([1-9]|1[0-2])"],
      ["walks", ["Shift", "ArrowLeft"], "walk:[1-6]"],
      ["crouches", ["ArrowDown"], "moves:[24]"],
      ["spins in the air", ["Space"], "jump:5"],
      ["attacks upward", ["ArrowUp", "KeyJ"], "attack:[45]"],
    ];
    for (const [name, keys, expected] of moves) {
      const pattern = new RegExp(`^${hero}-${expected}$`);
      const seen = await poseWhile(keys, pattern);
      check(`${hero} ${name}`, pattern.test(seen), seen);
    }
    await wait(300);
    await shot(`idle-${hero}`);
  }
  await page.keyboard.press("Digit1", { delay: 60 });
  // Walking left turned the player away from the target.
  await page.keyboard.press("ArrowRight", { delay: 60 });

  // Weapons: every hero hurts the target with every weapon.
  type Combat = { weapon: string; hero: string; health: number; shots: number; lives: number; shield: number };
  const combat = () =>
    page.evaluate<Combat>(`(() => {
      const s = window.bastion.scene.getScene("play");
      return { weapon: s.arsenal.usingSpecial ? s.arsenal.special : "normal", hero: s.hero, health: s.battle.dummies[0].health, shots: s.projectiles.count,
        lives: s.vitals.lives, shield: s.vitals.shield };
    })()`);
  const setWeapon = (weapon: string) =>
    page.evaluate(`(() => {
      const s = window.bastion.scene.getScene("play");
      s.arsenal = "${weapon}" === "normal" ? { usingSpecial: false } : { special: "${weapon}", usingSpecial: true }; s.battle.dummies[0].health = 20;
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
  await page.keyboard.press("KeyQ", { delay: 60 });
  c = await combat();
  check("swaps back to the own weapon", c.weapon === "normal", c);
  await page.keyboard.press("KeyQ", { delay: 60 });
  c = await combat();
  check("swaps to the special weapon again", c.weapon === "flame", c);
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
  check("the speed power-up runs faster", boostFrom - (await state()).x > 225, await state());

  // Enemies and abilities. Enemies sit at tiles 76, 92, 108 and 124.
  interface Fight {
    x: number;
    health: number;
    lives: number;
    hostile: number;
    friendly: number;
    shadows: number;
    stored: string | null;
    status: string;
    enemies: { kind: string; health: number; x: number }[];
  }
  const fight = () =>
    page.evaluate<Fight>(`(() => {
      const s = window.bastion.scene.getScene("play");
      return { x: s.player.x, health: s.vitals.health, lives: s.vitals.lives,
        hostile: s.battle.hostile.count, friendly: s.battle.friendly.count, shadows: s.battle.shadows.length,
        stored: s.abilities.stored ?? null, status: s.abilities.report(s.hero, s.now).status,
        enemies: s.battle.enemies.map((e) => ({ kind: e.kind, health: e.health, x: e.x })) };
    })()`);
  const untilFight = async (test: (f: Fight) => boolean, ms = 5000) => {
    const end = Date.now() + ms;
    let current = await fight();
    while (!test(current) && Date.now() < end) {
      await wait(16);
      current = await fight();
    }
    return current;
  };
  const freshRun = async (digit: number) => {
    await page.evaluate(`window.bastion.scene.getScene("play").scene.restart()`);
    await wait(150);
    await until((v) => v.grounded && v.lives === 3 && v.x === 80);
    await page.keyboard.press(`Digit${digit}`, { delay: 60 });
  };
  const health = (f: Fight, kind: string) => f.enemies.find((e) => e.kind === kind)?.health ?? -1;
  const tap = (key: string) => page.keyboard.press(key, { delay: 60 });

  const spots = { squire: 76, crossbow: 92, raven: 108, bomber: 124 };
  for (const [kind, column] of Object.entries(spots)) {
    const enemyX = (column + 0.5) * 32;
    await freshRun(2);
    await place(enemyX - 130, 320);
    let f = await untilFight((v) => v.health < 5, 7000);
    check(`${kind} hurts the player`, f.health === 4, f);
    await shot(`enemy-${kind}`);

    await freshRun(3);
    await place(enemyX - 130, 320);
    // This proves enemies can be beaten, not that standing still is safe.
    await page.evaluate(`(() => { const s = window.bastion.scene.getScene("play"); s.vitals = { ...s.vitals, invulnerableUntil: Infinity }; })()`);
    await page.keyboard.down("KeyJ");
    f = await untilFight((v) => health(v, kind) === 0, 9000);
    await page.keyboard.up("KeyJ");
    check(`${kind} can be defeated`, health(f, kind) === 0, f);
  }

  await freshRun(1);
  await tap("KeyL");
  await wait(100);
  let f = await fight();
  check("Sunrev without a technique spends nothing", f.friendly === 0 && f.status === "SIN COPIA", f);
  for (const kind of Object.keys(spots)) {
    await freshRun(1);
    await place(700, 320);
    await wait(100);
    await page.evaluate(`window.bastion.scene.getScene("play").battle.enemies.find((e) => e.kind === "${kind}").damage(99)`);
    f = await untilFight((v) => v.stored === kind);
    check(`Sunrev stores the ${kind} technique`, f.stored === kind, f);
    const dummy = async () => (await combat()).health;
    await place(kind === "bomber" || kind === "raven" ? 740 : 780, 320);
    await wait(60);
    await tap("KeyL");
    await untilFight((v) => v.friendly === 0 && v.status.includes("s"), 2500);
    check(`the ${kind} technique hurts the target`, (await dummy()) < 20, await combat());
    f = await fight();
    check(`the ${kind} technique starts the cooldown`, !f.status.includes("LISTA"), f);
  }
  await freshRun(1);
  await place(760, 320);
  await wait(60);
  await page.evaluate(`window.bastion.scene.getScene("play").abilities.stored = "crossbow"`);
  await page.keyboard.down("KeyL");
  f = await untilFight((v) => v.shadows === 1);
  await page.keyboard.up("KeyL");
  check("holding the key summons a shadow", f.shadows === 1, f);
  await wait(2500);
  await shot("shadow");
  check("the shadow fights the target and not the player", (await combat()).health < 20 && (await fight()).health === 3, await combat());
  // Away from any target, it has to go where the player goes.
  const shadowX = () => page.evaluate<number>(`window.bastion.scene.getScene("play").battle.shadows[0]?.body.x ?? NaN`);
  // It lives six seconds, which a slow machine spends before the measures end.
  await page.evaluate(`window.bastion.scene.getScene("play").battle.shadows[0].leftMs = 6000`);
  await place(200, 320);
  await wait(2200);
  for (const [arrow, side] of [["ArrowRight", 1], ["ArrowLeft", -1]] as const) {
    const from = await shadowX();
    await page.keyboard.down(arrow);
    await wait(500);
    await page.keyboard.up(arrow);
    const gone = (await shadowX()) - from;
    check(`the shadow follows the player with ${arrow}`, gone * side > 40, { from, gone });
  }
  f = await untilFight((v) => v.shadows === 0, 6000);
  check("the shadow leaves", f.shadows === 0, f);

  await freshRun(2);
  await place(92.5 * 32 - 200, 320);
  f = await untilFight((v) => v.health === 4, 7000);
  f = await untilFight((v) => v.hostile > 0, 7000);
  await tap("KeyL");
  f = await untilFight((v) => health(v, "crossbow") === 0, 500);
  check(
    "the grenade clears the screen and heals",
    health(f, "crossbow") === 0 && health(f, "bomber") === 10 && f.hostile === 0 && f.health === 5,
    f,
  );
  await tap("KeyL");
  check("the grenade needs its cooldown", !(await fight()).status.includes("LISTA"), await fight());

  await freshRun(3);
  // Far enough to be chased all along: a squire about to attack stands still.
  await place(76.5 * 32 - 340, 320);
  await wait(150);
  const paceOf = async () => {
    const from = await page.evaluate<number>(`window.bastion.scene.getScene("play").now`);
    const before = squireX(await fight());
    await wait(500);
    const to = await page.evaluate<number>(`window.bastion.scene.getScene("play").now`);
    return Math.abs(squireX(await fight()) - before) / (to - from);
  };
  const squireX = (v: Fight) => v.enemies.find((e) => e.kind === "squire")?.x ?? 0;
  // The camera glides here, so wait for it to wake the squire.
  const asleepAt = squireX(await fight());
  await untilFight((v) => squireX(v) !== asleepAt);
  const normalPace = await paceOf();
  const startX = (await fight()).x;
  await page.keyboard.press("ArrowLeft", { delay: 30 });
  // The key takes a frame or two to be released in the game.
  await wait(100);
  const turnedX = (await fight()).x;
  await tap("KeyL");
  f = await fight();
  check("Sibila teleports where she aims", Math.abs(turnedX - f.x - 120) < 3 && f.x < startX, f);
  const slowPace = await paceOf();
  check("her ability slows the enemies", slowPace > 0 && slowPace < normalPace * 0.4, { normalPace, slowPace });
  await shot("slow");

  // A fresh run for the damage checks below.
  await freshRun(1);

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

  await setWeapon("laser");
  await place(1808, 316);
  s = await until((v) => v.health < 3);
  check("spikes hurt once", s.health === 2 && s.lives === 2, s);
  await shot("hurt");
  await wait(700);
  s = await state();
  check("is invulnerable for a while", s.health === 2, s);
  s = await until((v) => v.lives < 2, 6000);
  await wait(500);
  s = await state();
  check("dying plays the death animation in place", (await shown()) === "sunrev-death:4" && Math.abs(s.x - 1808) < 2, await shown());
  s = await until((v) => v.x === 1168);
  check("losing a life drops the special weapon", (await combat()).weapon === "normal", await combat());
  check("losing all health returns to the checkpoint", s.lives === 1 && s.health === 3 && s.x === 1168, s);

  await place(1060, 330);
  s = await until((v) => v.lives === 0);
  check("the third life ends the run", s.lives === 0 && s.paused, s);
  await shot("game-over");
  // Points in this run ask for a name before the options.
  await page.waitForFunction(`(() => { const r = window.bastion.scene.getScene("result"); return r.menu || r.entry; })()`);
  if (await page.evaluate(`Boolean(window.bastion.scene.getScene("result").entry)`)) {
    await page.keyboard.press("Enter", { delay: 60 });
    await page.waitForFunction(`window.bastion.scene.getScene("result").menu`);
  }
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
