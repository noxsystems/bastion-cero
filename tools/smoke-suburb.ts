/**
 * The second stage: the lookout and its axe, and a real walk to the Bell Ringer with the slowest hero.
 * Usage: pnpm smoke:suburb [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

const SCREEN = 640;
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
  /** Reads the play scene as `s`, and its first lookout as `w`. */
  const play = <T>(code: string) =>
    page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"), w = s.battle?.enemies.filter((e) => e.kind === "lookout").sort((a, b) => a.x - b.x)[0]; return ${code} })()`);
  const until = async (code: string, ms = 8000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(12)) if (await play<boolean>(code)) return true;
    return false;
  };
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `suburb-${name}.png`) });
  };
  const begin = async (hero: string) => {
    await page.evaluate(`import("/src/core/run.ts").then(({ startRun }) => {
      window.bastion.scene.getScene("play").upcoming = startRun(1);
      const from = window.bastion.scene.getScene("title").scene;
      if (from.isActive("play")) window.bastion.scene.getScene("play").scene.restart({ hero: "${hero}" });
      else from.start("play", { hero: "${hero}" });
    })`);
    await until(`s.battle && s.hero === "${hero}" && s.run.stage === 1 && s.body.blocked.down`);
  };
  const immortal = "s.vitals = { ...s.vitals, invulnerableUntil: Infinity }";
  const mortal = "s.vitals = { ...s.vitals, invulnerableUntil: 0, health: s.vitals.maxHealth }";
  const lookout = () => play("({ mode: w.state.mode, timer: w.state.timer, health: w.health, x: w.x, hero: s.player.x, vitals: s.vitals })");

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction(`window.bastion?.scene.isActive("title")`);
  await begin("sunrev");
  const theme = await play<{ backdrop: string; boss: string; nemesis: boolean }>(
    "({ backdrop: s.backdrop.layers[0].view.texture.key, boss: s.battle.boss.kind, nemesis: Boolean(s.battle.nemesis) })",
  );
  check("the second stage is the suburb, with the bell ringer and no nemesis", theme.backdrop === "suburb" && theme.boss === "bellringer" && !theme.nemesis, theme);

  // Hidden: right in front of the window, where it does not lean out.
  await play(`(s.body.reset(w.x - 36, 320), 0)`);
  await until("s.body.blocked.down && Math.abs(s.player.x - w.x) < 40");
  check("the lookout starts hidden in its window", await play<boolean>("w.hidden && w.view.frame.name == 3"), await lookout());
  await shot("lookout-hidden");
  await play(`(${mortal}, 0)`);
  await page.keyboard.down("KeyJ");
  await wait(900);
  await page.keyboard.up("KeyJ");
  const aimed = await play<number>("s.battle.closest(s.target, 9).length + s.battle.blast(s.target, 280, 12, 200).length");
  check("hidden, nothing hurts it nor aims at it", (await play<boolean>("w.hidden && w.health === 6")) && aimed === 0, { aimed, seen: await lookout() });
  await play("(s.body.reset(w.x, 320), 0)");
  await wait(300);
  check("hidden, touching it does not hurt", await play<boolean>("w.hidden && s.vitals.health === s.vitals.maxHealth"), await lookout());

  // Warning, throw and hiding again.
  await play("(s.body.reset(w.x - 170, 320), 0)");
  check("it leans out and warns", await until("w.state.mode === 'windup' && w.view.frame.name == 1"), await lookout());
  await shot("lookout-warning");
  check("it throws an axe", await until("s.battle.hostile.flying.some(({ attack, travelled }) => attack.look === 'axe' && travelled > 60)"), await lookout());
  await shot("lookout-throw");
  check("the axe hurts whoever does not move", await until("s.vitals.health < s.vitals.maxHealth"), await lookout());
  check("it hides again", await until("w.hidden"), await lookout());

  // Beaten with the sword, the weapon of shortest reach.
  await play(`(${immortal}, s.body.reset(w.x - 70, 320), 0)`);
  await page.keyboard.press("ArrowRight", { delay: 30 });
  await until("!w.hidden");
  const lives = await play<number>("w.health");
  await page.keyboard.down("KeyJ");
  const beaten = await until("!w.alive", 1500);
  await page.keyboard.up("KeyJ");
  check("the sword beats it in a single appearance", lives === 6 && beaten, await lookout());
  await shot("lookout-beaten");

  // What Sunrev takes from it.
  check("Sunrev copies the axe", await play<boolean>("s.abilities.stored === 'lookout' && s.abilities.report('sunrev', s.now).name === 'HACHA'"), await play("s.abilities.stored"));
  await page.keyboard.press("KeyL", { delay: 60 });
  check("a tap throws it", await until("s.battle.friendly.flying.some(({ attack, travelled }) => attack.look === 'axe' && attack.vx > 0 && travelled > 40)"), await play("s.battle.friendly.count"));
  await shot("sunrev-axe");
  await until("s.battle.friendly.count === 0");
  await play("(s.abilities.readyAt = 0, s.body.reset(900, 320), 0)");
  await page.keyboard.down("KeyL");
  const summoned = await until("s.battle.shadows.length === 1");
  await page.keyboard.up("KeyL");
  check("holding summons a lookout without a window", summoned && (await play<boolean>("(({ body }) => body.kind === 'lookout' && !body.hidden && !body.window)(s.battle.shadows[0])")), await play("s.battle.shadows.length"));
  await shot("sunrev-shadow");
  check("the summoned lookout fights", await until("s.battle.friendly.flying.some(({ attack }) => attack.look === 'axe')", 6000), await play("s.battle.shadows.map(({ body }) => body.state)"));
  await shot("sunrev-shadow-axe");

  // The slowest hero must be able to cross. Hits are ignored here: this proves the map, not the fights.
  await begin("magda");
  await play(`(${immortal}, 0)`);
  const walk = () =>
    play<{ x: number; y: number; lives: number; awake: boolean; jump: boolean; axes: boolean; checkpointX: number }>(`(() => {
      const { x, y } = s.player, l = s.level;
      return { x, y, lives: s.vitals.lives, awake: s.battle.boss.awake, checkpointX: s.vitals.checkpoint.x,
        axes: s.battle.hostile.flying.some(({ attack }) => attack.look === "axe"),
        jump: s.body.blocked.down ? l.solid(x + 30, y - 8) || !l.supports(x + 22, y + 4) || l.spikes(x + 34, y - 4) : s.body.velocity.y < 0 };
    })()`);
  const placed = await play<number>("s.battle.enemies.length");
  const ambushes = await play<number>("s.battle.ambushes.length");
  await page.keyboard.down("ArrowRight");
  let s = await walk();
  let jumping = false;
  let photo = 0;
  let axes = false;
  for (const end = Date.now() + 100_000; Date.now() < end && !s.awake; s = await walk()) {
    if (s.jump !== jumping) {
      jumping = s.jump;
      await (jumping ? page.keyboard.down("Space") : page.keyboard.up("Space"));
    }
    axes ||= s.axes;
    if (s.x > photo * SCREEN + 400) await shot(`walk-${String(++photo).padStart(2, "0")}`);
    await wait(8);
  }
  await page.keyboard.up("Space");
  await page.keyboard.up("ArrowRight");
  check("the slowest hero crosses the level without falling", s.awake && s.lives === 3, s);
  check("axes fly on the way", axes, s);
  const room = await play<number>("s.battle.boss.arena.left");
  check("the last checkpoint is on the screen before the boss", s.checkpointX > room - SCREEN && s.checkpointX < room, s);
  const present = await play<number>("s.battle.enemies.length");
  check("every ambush happens", ambushes > 0 && present === placed + ambushes, { placed, ambushes, present });

  check("the camera frames the room of the bell ringer", await until("Math.abs(s.cameras.main.scrollX - s.battle.boss.arena.left) < 2"), s);
  await until("s.battle.boss.state.mode === 'windup'");
  await shot("walk-12");
  await play("(s.battle.boss.damage(9999), 0)");
  check("beating her wins the stage", await until("s.won && s.battle.boss.defeated"), await play("s.battle.boss.state"));
  await shot("won");
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
