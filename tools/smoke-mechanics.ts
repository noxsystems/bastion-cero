/**
 * Moving platforms, blades, ice, belts, low gravity and the boss song, each in a small borrowed stage
 * played with real keys. Usage: pnpm smoke:mechanics [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import type { Stage } from "../src/core/stages.ts";

interface State {
  now: number;
  x: number;
  y: number;
  grounded: boolean;
  riding: boolean;
  height: number;
  lives: number;
  health: number;
  platforms: { x: number; y: number }[];
  blades: string;
  bladeClock: number;
  belts: number[];
  enemies: { x: number; y: number }[];
}

const AIR = ".".repeat(40);
const FLOOR = "#".repeat(40);
/** Twelve rows: what is given stands at the bottom, over the second row of stone. */
const map = (...rows: string[]) => [...Array.from({ length: 11 - rows.length }, () => AIR), ...rows, FLOOR].map((row) => row.padEnd(40, "."));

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
  const play = <T>(code: string) => page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"); return ${code} })()`);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const state = () => play<State>(`({
    now: s.now, x: s.body.center.x, y: s.body.bottom, grounded: s.body.blocked.down,
    // After a reset the platform forgets the hero in the next step only, and a busy machine may look before it.
    riding: s.platforms.riding && s.body.blocked.down, height: s.body.height,
    lives: s.vitals.lives, health: s.vitals.health, platforms: s.platforms.all.map(({ at }) => ({ ...at })),
    blades: s.blades.state.mode, bladeClock: s.blades.clock, belts: s.level.bands.map(({ view }) => view.tilePositionX),
    enemies: s.battle.enemies.map(({ state }) => ({ x: state.x, y: state.y })) })`);
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  /** The first state that passes, looked for on every frame of the game. */
  const until = async (name: string, test: (s: State) => boolean, ms = 15_000) => {
    let seen = await state();
    for (const end = Date.now() + ms; Date.now() < end; seen = await state()) {
      if (test(seen)) return seen;
      await wait(8);
    }
    failures.push(`never happened: ${name}: ${JSON.stringify(seen)}`);
    console.log(`FAIL waiting for: ${name}`);
    return seen;
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `mechanics-${name}.png`) });
  };
  const down = (key: string) => page.keyboard.down(key);
  const up = (key: string) => page.keyboard.up(key);
  const place = (x: number, y: number) => play(`(s.body.reset(${x}, ${y}), 0)`);
  /** Borrows the first stage and starts it. */
  const start = async (rows: readonly string[], hero = "magda", more: Partial<Pick<Stage, "gravity" | "song" | "bossSong">> = {}) => {
    await page.evaluate(`import("/src/core/stages.ts").then(({ STAGES }) => {
      window.stageOne ??= STAGES[0];
      STAGES[0] = { ...window.stageOne, map: ${JSON.stringify(rows)}, ...${JSON.stringify(more)} };
      const { scene } = window.bastion;
      for (const other of scene.getScenes(true)) if (other !== scene.getScene("play")) scene.stop(other);
      window.previous = scene.getScene("play").level;
      scene.start("play", { hero: "${hero}" });
    })`);
    await page.waitForFunction(`(() => { const s = window.bastion.scene.getScene("play"); return s.sys.isActive() && s.level && s.level !== window.previous && s.now > 0 && s.body.blocked.down; })()`);
  };
  /** Speed of the hero in pixels per second of play, over `ms`. */
  const speed = async (ms: number) => {
    const a = await state();
    const b = await until("time goes by", ({ now }) => now >= a.now + ms);
    return ((b.x - a.x) / (b.now - a.now)) * 1000;
  };
  /** Highest point of a full jump, over where it began. */
  const jump = async () => {
    const from = (await state()).y;
    await play(`(window.peak = 1e9, s.physics.world.on("worldstep", () => { window.peak = Math.min(window.peak, s.body.bottom); }), 0)`);
    await down("Space");
    await until("the hero leaves the ground", ({ grounded }) => !grounded);
    const takeOff = (await state()).now;
    const landed = await until("the hero lands", ({ grounded }) => grounded);
    await up("Space");
    return { height: from - (await page.evaluate<number>("window.peak")), ms: landed.now - takeOff };
  };

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction(`window.bastion?.scene.isActive("title")`);

  // Platforms, from the top row down: one up and down, one across a pit, and one that passes under a low wall.
  await start(map(
    AIR,
    "...................|........##..........",
    "...................|........##..........",
    "...................|........##..........",
    "...................|........##..........",
    "..P................|....................",
    "########--------####...----------.......",
    "########........#####################...",
  ).with(11, "########........########################"));
  // Slow frames of several physics steps, given by hand so each one is seen: landing, riding and turning at both ends.
  const drift = (deltaMs: number, side: number, tripMs: number) => page.evaluate<{ worst: number; lost: number; ends: number }>(`(() => {
    const game = window.bastion, s = game.scene.getScene("play"), platform = s.platforms.all[1], { from, to } = platform.rail;
    game.loop.sleep();
    // The platform has just begun to wait at its left end, and the hero lands before it leaves.
    s.platforms.clock = 0;
    s.body.reset(from.x + ${side}, 260);
    const seen = { worst: 0, lost: 0, ends: 0 };
    let offset, last;
    const look = () => {
      const x = s.body.center.x - platform.at.x;
      if (offset === undefined && !s.platforms.riding) return;
      offset ??= x;
      seen.worst = Math.max(seen.worst, Math.abs(x - offset), Math.abs(s.body.bottom - platform.at.y));
      if (!s.platforms.riding) seen.lost++;
      if (platform.at.x !== last && [from.x, to.x].includes(platform.at.x)) seen.ends++;
      last = platform.at.x;
    };
    s.physics.world.on("worldstep", look);
    for (let ms = 0; ms < ${tripMs}; ms += ${deltaMs}) game.step(performance.now(), ${deltaMs});
    s.physics.world.off("worldstep", look);
    game.loop.wake();
    return seen;
  })()`);
  for (const deltaMs of [16.7, 100, 150, 200])
    // With one foot on it the trip ends before the right end, where the hero would step on firm floor.
    for (const [where, side, tripMs, ends] of [["in the middle", 48, 8000, 3], ["with one foot on it", 100, 2500, 1]] as const) {
      const seen = await drift(deltaMs, side, tripMs);
      check(`frames of ${deltaMs} ms keep the hero ${where}`, seen.worst < 0.01 && seen.lost === 0 && seen.ends === ends, seen);
    }

  await place(304, 200);
  await until("the platform leaves its end", ({ platforms }) => platforms[1]!.x > 262);
  // It is caught in the air, above the pit.
  await play("(s.body.reset(s.platforms.all[1].at.x + 48, 280), 0)");
  let s = await until("the hero stands on the platform", ({ riding }) => riding);
  const offset = s.x - s.platforms[1]!.x;
  await shot("platform");
  let worst = 0;
  const from = s.x;
  let far = 0;
  for (const end = s.now + 6500; s.now < end; s = await state()) {
    worst = Math.max(worst, Math.abs(s.x - s.platforms[1]!.x - offset), Math.abs(s.y - s.platforms[1]!.y), s.riding ? 0 : 99);
    far = Math.max(far, Math.abs(s.x - from));
    await wait(16);
  }
  check("a platform carries the hero exactly, both ways", worst < 0.01 && far > 60, { worst, far });
  await down("KeyJ");
  await page.waitForFunction(`window.bastion.scene.getScene("play").projectiles.count > 0`);
  await up("KeyJ");
  check("the hero shoots from it without leaving it", (await state()).riding, await state());
  await down("Space");
  s = await until("the hero jumps off", ({ riding, y }) => !riding && y < 280);
  await up("Space");
  s = await until("the hero is back on it", ({ riding }) => riding);
  check("the hero jumps from it and lands on it again", s.riding, s);

  await page.keyboard.press("Escape", { delay: 60 });
  await page.waitForFunction(`window.bastion.scene.isPaused("play")`);
  const frozen = await state();
  await wait(700);
  const still = await state();
  check("nothing moves during the pause", JSON.stringify(frozen) === JSON.stringify(still), { frozen, still });
  await page.keyboard.press("Escape", { delay: 60 });
  s = await until("the platform moves again", ({ platforms }) => platforms[1]!.x !== frozen.platforms[1]!.x);
  check("the platform goes on from where it was", Math.abs(s.platforms[1]!.x - frozen.platforms[1]!.x) < 20 && s.riding, s);

  await play("(s.vitals = { ...s.vitals, health: 1, invulnerableUntil: 0 }, s.target.damage(1), 0)");
  s = await state();
  check("a life is lost on the platform", s.lives === 2, s);
  s = await until("the hero is back at the start", ({ x, grounded }) => x === 80 && grounded);
  check("the hero returns to the start, off the platform", s.y === 288 && !s.riding, s);

  await until("the platform is far from its end", ({ platforms }) => platforms[1]!.x > 300 && platforms[1]!.x < 400);
  await play("(s.body.reset(s.platforms.all[1].at.x + 48, 280), 0)");
  await until("the hero is on it again", ({ riding }) => riding);
  await down("ArrowDown");
  await until("the hero crouches", ({ height }) => height === 34);
  await page.keyboard.press("Space", { delay: 60 });
  s = await until("the hero drops through", ({ y }) => y > 330);
  await up("ArrowDown");
  s = await until("the pit takes a life", ({ lives }) => lives === 1);
  check("the hero drops through the platform", s.lives === 1, s);

  await play("(s.body.reset(s.platforms.all[0].at.x + 48, s.platforms.all[0].at.y - 8), 0)");
  await until("the hero lands on the one that goes up", ({ riding }) => riding);
  let highest = 999;
  let apart = 0;
  for (const end = s.now + 9000; s.now < end; s = await state()) {
    if (s.riding) {
      apart = Math.max(apart, Math.abs(s.y - s.platforms[0]!.y));
      highest = Math.min(highest, s.y);
    }
    await wait(16);
  }
  check("the one that goes up and down carries the hero too", apart < 0.01 && highest < 130, { apart, highest });

  // Past the wall there would be nothing to stop the hero.
  await until("the third platform is before the wall", ({ platforms }) => platforms[2]!.x < 800);
  await play("(s.body.reset(s.platforms.all[2].at.x + 48, 280), 0)");
  await until("the hero lands on the third one", ({ riding }) => riding);
  let inside = false;
  let reached = 0;
  for (const end = s.now + 10_000; s.now < end; s = await state()) {
    inside ||= await play<boolean>("[1, 20, 40, 55].some((up) => s.level.solid(s.body.x, s.body.bottom - up) || s.level.solid(s.body.right - 0.01, s.body.bottom - up))");
    reached = Math.max(reached, s.x);
    await wait(16);
  }
  check("a wall stops the hero, not the platform, and nobody is crushed", !inside && Math.abs(reached - 884) < 1, { inside, reached, s });

  // Blades.
  const trap = map("..P.......!!!...........................", FLOOR);
  await start(trap);
  await place(368, 320);
  s = await until("the blades announce themselves", ({ blades }) => blades === "warn");
  check("hidden and announced blades do not hurt", s.health === 5, s);
  await wait(200);
  await shot("blades-warning");
  s = await until("the blades hurt", ({ health }) => health === 4);
  check("blades hurt when they come out", s.blades === "out", s);
  await shot("blades-out");
  await start(trap, "sibila");
  await page.keyboard.press("KeyL", { delay: 60 });
  await page.waitForFunction(`(() => { const s = window.bastion.scene.getScene("play"); return s.abilities.enemyPace(s.now) < 1; })()`);
  await wait(50);
  const a = await state();
  await wait(800);
  const b = await state();
  const pace = (b.bladeClock - a.bladeClock) / (b.now - a.now);
  check("the slow time slows the blades", Math.abs(pace - 0.25) < 0.02, pace);

  // Ice.
  await start(map("..P.....................................", "######~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~####"));
  const dry = await jump();
  await place(400, 320);
  await until("the hero stands on the ice", ({ grounded }) => grounded);
  const icy = await jump();
  check("jumps on ice are the usual ones", Math.abs(icy.height - dry.height) < 1 && dry.height > 76 && dry.height < 84, { dry, icy });
  await down("ArrowRight");
  const slow = await speed(200);
  await wait(900);
  const quick = await speed(200);
  check("ice is slow to start on", slow < 110 && quick > 170, { slow, quick });
  await shot("ice");
  await up("ArrowRight");
  const released = await state();
  let last = released.x;
  for (let same = 0; same < 6; ) {
    await wait(30);
    const { x } = await state();
    same = x === last ? same + 1 : 0;
    last = x;
  }
  check("ice is slow to stop on", last - released.x > 40 && last - released.x < 128, last - released.x);

  // Belts.
  await start(map("..P...........E.........................", "#######>>>>>>>>>###<<<<<<<<<<<<<<<<<####"));
  // The squire would hurt the hero, and only the belt has to move here.
  await play("(s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, 0)");
  await place(960, 320);
  await until("the hero stands on the belt", ({ grounded }) => grounded);
  await wait(100);
  const idle = await speed(600);
  await down("ArrowDown");
  await until("the hero crouches on the belt", ({ height }) => height === 34);
  const crouched = await speed(600);
  await up("ArrowDown");
  check("a belt drags the hero idle and crouching", Math.abs(idle + 90) < 8 && Math.abs(crouched + 90) < 8, { idle, crouched });
  await down("ArrowRight");
  await wait(100);
  const against = await speed(400);
  await shot("belt");
  await up("ArrowRight");
  check("the slowest hero runs against it", Math.abs(against - 98) < 10, against);
  await start(map("..P.......E.............................", "#######>>>>>>>>>...#####################", "################...#####################"));
  await play("(s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, s.battle.enemies[0].update = () => [], 0)");
  await until("the belt takes the squire to its end", ({ enemies }) => enemies[0]!.x > 490);
  await wait(500);
  s = await state();
  check("a belt leaves an enemy at the edge, on its feet", s.enemies[0]!.x < 499 && s.enemies[0]!.y === 288, s.enemies);

  // Low gravity.
  const observatory = map("................=====...................", AIR, AIR, "..P.....................................", FLOOR);
  await start(observatory, "magda", { gravity: 0.5, song: "depths" });
  const light = await jump();
  check("low gravity doubles the height and the time of a jump", light.height > 160 && light.height < 170 && light.ms > dry.ms * 1.8, { light, dry });
  await place(592, 320);
  await until("the hero is under the ledge", ({ grounded }) => grounded);
  await down("Space");
  s = await until("the hero reaches a ledge four tiles up", ({ y, grounded }) => grounded && y < 320);
  await up("Space");
  check("the jump reaches a ledge four tiles up", s.y === 192, s);
  await shot("gravity");
  await down("ArrowDown");
  await until("the hero crouches on the ledge", ({ height }) => height === 34);
  await page.keyboard.press("Space", { delay: 60 });
  s = await until("the hero drops from the ledge", ({ y, grounded }) => grounded && y === 320);
  await up("ArrowDown");
  check("the hero drops through a ledge in low gravity", s.y === 320, s);

  // Songs.
  const hall = map("..P.................G...................", FLOOR);
  const song = () => page.evaluate<string>("window.bastionAudio.songName");
  const enter = async (name: string) => {
    check(`${name}: the stage plays its own song`, (await song()) === "iron", await song());
    await place(640 + 100, 320);
    await page.waitForFunction(`window.bastion.scene.getScene("play").battle.boss.awake`);
  };
  await start(hall, "magda", { song: "iron", bossSong: "king" });
  await enter("with a boss song");
  check("the boss wakes with the song of the stage", (await song()) === "king", await song());
  await wait(700);
  await shot("boss-song");
  await start(hall, "magda", { song: "iron" });
  await enter("without one");
  check("without a song of its own, the boss keeps the usual one", (await song()) === "boss", await song());
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
