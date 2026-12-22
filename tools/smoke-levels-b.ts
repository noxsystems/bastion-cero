/**
 * The armory, the joust, the crypt and the throne: a real walk through each one with the slowest hero, and its boss.
 * Usage: pnpm smoke:levels-b [screenshot-dir] [armory|joust|crypt|throne]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { AMBUSHES } from "../src/core/ambush.ts";
import { STAGES } from "../src/core/stages.ts";

const SCREEN = 640;
/** Without getting any further for this long, the walk is stuck. */
const STUCK_MS = 12_000;
const FILES = { Armería: "armory", "Campo de justas": "joust", "Cripta del alquimista": "crypt", "Sala del trono": "throne" };
const [, , shots, only] = process.argv;
if (only && !Object.values(FILES).includes(only)) throw new Error(`Unknown level ${only}: use one of ${Object.values(FILES).join(", ")}`);
// Without a graphics card the full size canvas is too slow for the timings below.
process.env.VITE_ZOOM ??= "1";
const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const failures: string[] = [];

interface Step {
  readonly x: number;
  readonly y: number;
  readonly lives: number;
  readonly awake: boolean;
  readonly grounded: boolean;
  readonly jump: boolean;
  readonly checkpointX: number;
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console: ${message.text()}`);
  });
  const wait = (ms: number) => page.waitForTimeout(ms);
  /** Reads the play scene as `s` and its boss as `b`. */
  const play = <T>(code: string) =>
    page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"), b = s.battle?.boss; return ${code} })()`);
  const until = async (code: string, ms = 30_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(12)) if (await play<boolean>(code)) return true;
    return false;
  };
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const picture = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
  };
  /** The game waits for the picture, so it does not run while the keys are out of reach. */
  const shot = async (name: string) => {
    if (!shots) return;
    const stopped = await play<number>("(s.scene.pause(), s.now)");
    await picture(name);
    await play("(s.scene.resume(), 0)");
    // The game forgets the held keys as it resumes, a frame later: only then can they be pressed again.
    await until(`s.now > ${stopped}`);
  };
  // `jump` is what a player would see: a wall, a gap or spikes right ahead.
  const look = () =>
    play<Step>(`(() => {
      const { x, y } = s.player, l = s.level, grounded = s.body.blocked.down;
      return { x, y, grounded, lives: s.vitals.lives, awake: b.awake, checkpointX: s.vitals.checkpoint.x,
        jump: grounded ? l.solid(x + 30, y - 8) || !l.supports(x + 22, y + 4) || l.spikes(x + 34, y - 4) : s.body.velocity.y < 0 };
    })()`);

  /** Where a stuck hero is and what stops her. */
  const stuckAt = () =>
    play(`(() => {
      const { x, y } = s.player, column = Math.floor(x / 32), { blocked, velocity, touching } = s.body;
      return { x, y, column, velocity: { x: velocity.x, y: velocity.y }, blocked, touching, crouching: s.crouching,
        held: Object.keys(s.keys).filter((key) => s.held(key)), paused: s.scene.isPaused(), dying: s.diedAt !== undefined, now: s.now,
        cells: s.level.rows.map((row) => row.slice(Math.max(0, column - 5), column + 6)) };
    })()`);

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction(`window.bastion?.scene.isActive("title")`);

  for (const [name, file] of Object.entries(FILES).filter(([, level]) => !only || level === only)) {
    const number = STAGES.findIndex((stage) => stage.name === name);
    const { map, boss, backdrop } = STAGES[number]!;
    const begin = async (hero: string) => {
      await page.evaluate(`import("/src/core/run.ts").then(({ startRun }) => {
        const play = window.bastion.scene.getScene("play"), from = window.bastion.scene.getScene("title").scene;
        play.upcoming = startRun(${number});
        if (from.isActive("play") || from.isPaused("play")) play.scene.restart({ hero: "${hero}" });
        else from.start("play", { hero: "${hero}" });
      })`);
      await until(`b && s.hero === "${hero}" && s.run.stage === ${number} && !s.won && s.body.blocked.down`);
    };
    // The other two only to see how they look over this floor and backdrop.
    for (const hero of shots ? ["sunrev", "sibila"] : []) {
      await begin(hero);
      await shot(`${file}-00-${hero}`);
    }
    await begin("magda");
    const theme = await play<{ backdrop: string; boss: string }>("({ backdrop: s.backdrop.layers[0].view.texture.key, boss: b.kind })");
    check(`${name}: its own backdrop and boss`, theme.backdrop === backdrop && theme.boss === boss, theme);

    // Hits are ignored here: this proves the map, not the fights.
    await play("(s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, 0)");
    const ambushes = Object.keys(AMBUSHES).reduce((sum, symbol) => sum + map.join("").split(symbol).length - 1, 0);
    const before = await play<number>("s.battle.ambushes.length");
    await page.keyboard.down("ArrowRight");
    let s = await look();
    let jumping = false;
    let photo = 0;
    let falls = 0;
    let back = 0;
    const screens = map[0]!.length / 20;
    let furthest = s.x;
    let highest = s.y;
    let advancedAt = Date.now();
    while (!s.awake && Date.now() - advancedAt < STUCK_MS) {
      if (s.jump !== jumping) {
        jumping = s.jump;
        await (jumping ? page.keyboard.down("Space") : page.keyboard.up("Space"));
      }
      if (s.grounded && !s.jump && photo < screens - 1 && s.x > photo * SCREEN + 300) {
        await shot(`${file}-${String(++photo).padStart(2, "0")}`);
        // The pause released every key.
        await page.keyboard.up("ArrowRight");
        await page.keyboard.down("ArrowRight");
      }
      await wait(8);
      const next = await look();
      if (next.lives < s.lives) {
        falls++;
        console.log(`     fell near column ${Math.round(s.x / 32)}`);
      }
      back = Math.max(back, s.x - next.x);
      s = next;
      highest = Math.min(highest, s.y);
      if (s.x <= furthest + 1) continue;
      furthest = s.x;
      highest = s.y;
      advancedAt = Date.now();
    }
    if (!s.awake) {
      console.log(`     stuck, highest feet since then ${Math.round(highest)}: ${JSON.stringify(await stuckAt(), undefined, 1)}`);
      await picture(`${file}-stuck`);
    }
    await page.keyboard.up("Space");
    await page.keyboard.up("ArrowRight");
    check(`${name}: the slowest hero crosses it without falling nor going back`, s.awake && falls === 0 && back < 32, { ...s, falls, column: s.x / 32, back });
    // Without arriving there is no boss to check.
    if (!s.awake) continue;
    check(`${name}: every ambush happens`, before === ambushes && (await until("s.battle.ambushes.length === 0", 100)), { ambushes, before });
    const room = await play<number>("b.arena.left");
    check(`${name}: the last checkpoint is on the screen before the boss`, s.checkpointX > room - SCREEN && s.checkpointX < room, s);

    check(`${name}: the camera frames the boss room`, await until("Math.abs(s.cameras.main.scrollX - b.arena.left) < 2"), s);
    check(`${name}: the boss attacks`, await until("b.state.mode === 'strike'"), await play("b.state"));
    await shot(`${file}-${String(screens).padStart(2, "0")}-boss`);
    await play("(b.damage(9999), 0)");
    check(`${name}: beating the boss wins the stage`, await until("s.won && b.defeated"), await play("b.state"));
    if (number < STAGES.length - 1) {
      check(`${name}: it leads to the next one`, await until(`window.bastion.scene.isActive("story")`), number);
      continue;
    }
    const scene = (key: string, ready: string) =>
      page.waitForFunction(`(() => { const s = window.bastion.scene.getScene("${key}"); return s.sys.isActive() && ${ready}; })()`, undefined, { timeout: 30_000 }).then(() => true, () => false);
    check(`${name}: the king leads to the ending`, await scene("story", `s.ready && "ending" in s.story`), await play("s.won"));
    await picture(`${file}-ending`);
    await page.keyboard.press("Escape", { delay: 60 });
    check(`${name}: and the ending to the victory`, await scene("result", "s.result.won && (s.entry || s.menu)"), await play("s.won"));
    await picture(`${file}-victory`);
  }
} catch (error) {
  // A broken step still tells what failed before it.
  failures.push(String(error));
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
