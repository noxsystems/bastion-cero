/**
 * Walks the whole castle level with real keys and fights the boss.
 * Usage: pnpm smoke:castle [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

interface State {
  x: number;
  y: number;
  lives: number;
  health: number;
  checkpointX: number;
  scrollX: number;
  jump: boolean;
  won: boolean;
  enemies: number;
  behind: number;
  boss: { awake: boolean; mode: string; attack: string; health: number; x: number; lift: number };
}

const PLAY = `window.bastion.scene.getScene("play")`;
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
  await page.goto(server.resolvedUrls?.local[0] ?? "");
  // Title, then the second hero in the select screen.
  for (const [screen, keys] of [["title", ["Enter"]], ["select", ["ArrowRight", "Enter"]]] as const) {
    await page.waitForFunction(`window.bastion?.scene.isActive("${screen}")`);
    await page.waitForTimeout(100);
    for (const code of keys) await page.keyboard.press(code, { delay: 60 });
  }
  await page.waitForFunction(`window.bastion.scene.isActive("story") && window.bastion.scene.getScene("story").ready`);
  await page.keyboard.press("Escape", { delay: 60 });
  await page.waitForFunction(`window.bastion.scene.getScene("play").vitals`);

  // `jump` is what a player would see: a wall, a gap or spikes right ahead.
  const state = () =>
    page.evaluate<State>(`(() => {
      const s = ${PLAY}, { x, y } = s.player, l = s.level, b = s.battle.boss;
      const grounded = s.body.blocked.down;
      return { x, y, lives: s.vitals.lives, health: s.vitals.health, checkpointX: s.vitals.checkpoint.x,
        scrollX: s.cameras.main.scrollX, won: s.won,
        enemies: s.battle.enemies.length, behind: s.battle.enemies.filter((e) => e.alive && e.x < x && x - e.x < 340).length,
        jump: grounded ? l.solid(x + 30, y - 8) || !l.supports(x + 22, y + 4) || l.spikes(x + 34, y - 4) : s.body.velocity.y < 0,
        boss: { awake: b.awake, mode: b.state.mode, attack: b.state.attack, health: b.state.health, x: b.x, lift: b.state.lift } };
    })()`);
  const run = (code: string) => page.evaluate(`(() => { const s = ${PLAY}; ${code} })()`);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const until = async (test: (s: State) => boolean, ms: number) => {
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
    if (shots) await page.screenshot({ path: join(shots, `castle-${name}.png`) });
  };

  // The slowest hero must be able to cross. Hits are ignored here: this proves the map, not the fights.
  await run("s.vitals = { ...s.vitals, invulnerableUntil: Infinity }");
  await page.keyboard.down("ArrowRight");
  let s = await state();
  let jumping = false;
  let photo = 0;
  let mostBehind = 0;
  const placed = s.enemies;
  let duelled = false;
  for (const end = Date.now() + 100_000; Date.now() < end && !s.boss.awake; s = await state()) {
    if (!duelled && (await page.evaluate<boolean>(`${PLAY}.battle.nemesis.awake`))) {
      duelled = true;
      await wait(700);
      await shot("nemesis");
      await run("s.battle.nemesis.damage(9999)");
    }
    if (s.jump !== jumping) {
      jumping = s.jump;
      await (jumping ? page.keyboard.down("Space") : page.keyboard.up("Space"));
    }
    mostBehind = Math.max(mostBehind, s.behind);
    if (s.x > photo * 900 + 500) await shot(`walk-${photo++}`);
    await wait(8);
  }
  await page.keyboard.up("Space");
  await page.keyboard.up("ArrowRight");
  check("the slowest hero crosses the level without falling", s.boss.awake && s.lives === 3, s);
  check("the nemesis stops the way until defeated", duelled, s);
  const room = await page.evaluate<number>(`${PLAY}.battle.boss.arena.left`);
  check("the last checkpoint is just before the boss", s.checkpointX > room - 700, s);

  check("the twelve ambushes happen and enemies attack from behind", s.enemies === placed + 12 && mostBehind > 0, { placed, mostBehind, s });

  await wait(700);
  s = await state();
  check("the camera frames the boss room", Math.abs(s.scrollX - room) < 2, s);
  await page.keyboard.down("ArrowLeft");
  await wait(1200);
  await page.keyboard.up("ArrowLeft");
  s = await state();
  check("the exit is closed during the fight", s.x >= room + 12 && s.x < room + 30, s);

  await run("s.vitals = { ...s.vitals, invulnerableUntil: 0, health: 5 }");
  s = await until((v) => v.health < 5, 12_000);
  check("the boss hurts a player who stands still", s.health < 5, s);
  await shot("boss");

  await run("s.vitals = { ...s.vitals, invulnerableUntil: Infinity }");
  s = await until((v) => v.boss.mode === "open", 8000);
  await shot("boss-open");
  await page.keyboard.press("ArrowRight", { delay: 40 });
  const before = s.boss.health;
  await page.keyboard.down("KeyJ");
  s = await until((v) => v.boss.health < before - 20, 8000);
  check("shooting the boss hurts him", s.boss.health < before - 20, s);
  await page.keyboard.up("KeyJ");

  await run("s.battle.boss.state = { ...s.battle.boss.state, health: 90 }");
  s = await until((v) => v.boss.lift > 150, 20_000);
  check("he leaps below half health", s.boss.lift > 150, s);
  await shot("boss-leap");

  const worn = (await state()).boss.health;
  await run("s.vitals = { ...s.vitals, invulnerableUntil: 0, health: 1, shield: 0 }");
  s = await until((v) => v.lives === 2 && !v.boss.awake, 20_000);
  check("dying sends the player back and keeps the damage done", !s.boss.awake && s.boss.health <= worn && s.x > room - 700 && s.x < room, s);
  await wait(1200);
  s = await state();
  check("the camera follows again outside the room", s.scrollX < room - 360, s);

  await run("s.vitals = { ...s.vitals, invulnerableUntil: Infinity }; s.body.reset(s.battle.boss.arena.left + 100, 320)");
  await until((v) => v.boss.awake, 3000);
  await run("s.battle.boss.state = { ...s.battle.boss.state, health: 4 }");
  await page.keyboard.press("ArrowRight", { delay: 40 });
  await page.keyboard.down("KeyJ");
  s = await until((v) => v.won, 10_000);
  await page.keyboard.up("KeyJ");
  check("defeating him wins the level", s.won && s.boss.mode === "defeated", s);
  await shot("won");
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
