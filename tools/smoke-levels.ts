/**
 * Walks whole stages with real keys and the slowest hero, from the start to the boss, and beats it.
 * Hits are ignored: this proves the map, not the fights. A fall or a jump in space is a failure.
 * Usage: pnpm smoke:levels [screenshot-dir] [stage name, backdrop or number...]. Every stage after the suburb by default.
 * Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { TILE } from "../src/core/level.ts";
import { PLATFORM, railsOf } from "../src/core/platforms.ts";
import { STAGES, type Stage } from "../src/core/stages.ts";
import { isSolid } from "../src/core/tiles.ts";

const SCREEN = 640;
const STAGE_MS = 180_000;
/** Without getting any farther for this long, the hero is stuck. A platform takes longer to come back. */
const STUCK_MS = { walking: 12_000, waiting: 20_000 };
const MAX_FALLS = 2;

interface State {
  now: number;
  x: number;
  y: number;
  vy: number;
  /** On its feet, and not already told to jump. */
  grounded: boolean;
  /** Platform under the hero, or -1. */
  riding: number;
  platforms: { x: number; y: number }[];
  lives: number;
  awake: boolean;
  checkpointX: number;
}

const [shots, ...wanted] = process.argv.slice(2);
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const chosen = STAGES.map((stage, index) => ({ stage, index })).filter(({ stage, index }) =>
  wanted.length === 0 ? index > 1 : wanted.some((w) => w === String(index + 1) || plain(stage.name).includes(plain(w)) || stage.backdrop === w),
);
if (chosen.length === 0) throw new Error(`No stage is called ${wanted.join(", ")}`);

/** Decides which keys to hold, looking at the map and at the platforms. */
function walker({ map, gravity = 1 }: Stage) {
  const jump = gravity < 1 ? { up: 4, gap: 7 } : { up: 2, gap: 3 };
  const rails = railsOf(map);
  const at = (x: number, y: number) => map[Math.floor(y / TILE)]?.[Math.floor(x / TILE)];
  const solid = (x: number, y: number) => isSolid(at(x, y));
  const supports = (x: number, y: number) => solid(x, y) || at(x, y) === "=";
  /** Platform the hero jumped for. */
  let goal = -1;
  /** Where a jump over nothing must stop: just before the far end of its landing. */
  let brake = Infinity;

  /** Closest place to land beyond `from`: the highest one a jump reaches, or any lower one down to `lowest`. */
  const landing = (from: number, y: number, gap: number, lowest = 10) => {
    const first = Math.floor(from / TILE);
    for (let column = first; column <= first + gap; column++) {
      const x = (column + 0.5) * TILE;
      for (let top = Math.round(y / TILE) - jump.up; top <= lowest; top++)
        if (top > 0 && supports(x, top * TILE + 1) && !solid(x, top * TILE - 1)) return { x: column * TILE, y: top * TILE };
    }
    return undefined;
  };

  return (s: State): { walk: boolean; jump: boolean } => {
    const { x, y, platforms } = s;
    const centre = (i: number) => (platforms[i]?.x ?? 0) + PLATFORM.width / 2;
    if (!s.grounded) return { walk: goal < 0 ? x < brake : x < centre(goal) - 6, jump: s.vy < 0 };
    brake = Infinity;
    const land = (spot: { x: number; y: number }) => {
      let end = spot.x;
      while (supports(end + 1, spot.y + 1) && !solid(end + 1, spot.y - 1)) end += TILE;
      brake = end - 14;
      return { walk: true, jump: true };
    };

    if (s.riding >= 0) {
      const { x: left, y: top } = platforms[s.riding]!;
      const right = left + PLATFORM.width;
      const reach = (gravity < 1 ? 4.5 : 1.5) * TILE;
      const next = platforms.findIndex((p, i) => i !== s.riding && p.x >= right - 1 && p.x - right <= reach && Math.abs(p.y - top) <= 1.2 * TILE);
      if (next >= 0) {
        goal = next;
        return { walk: true, jump: true };
      }
      const exit = landing(right + 1, top, jump.gap);
      const lift = rails[s.riding]!.from.x === rails[s.riding]!.to.x;
      // A lift goes on up to the last floor it reaches.
      const highest = lift ? landing(right + 1, rails[s.riding]!.from.y, 1) : exit;
      if (exit && highest && exit.x - right <= reach && (!lift || top - highest.y <= 1.3 * TILE)) {
        goal = -1;
        return exit.x - right > 4 || top > exit.y ? land(exit) : { walk: true, jump: false };
      }
      goal = s.riding;
      return { walk: x < centre(s.riding) + 14, jump: false };
    }

    goal = -1;
    let height = 0;
    while (solid(x + 30, y - 8 - height * TILE)) height++;
    if (height > jump.up) {
      const lift = platforms.findIndex((p, i) => rails[i]!.from.x === rails[i]!.to.x && Math.abs(centre(i) - x) < 64 && y - p.y > 0 && y - p.y <= 2.1 * TILE);
      goal = lift;
      return { walk: false, jump: lift >= 0 };
    }
    if (height > 0) return land({ x: Math.floor((x + 30) / TILE) * TILE, y: y - height * TILE });
    if (at(x + 34, y - 4) === "^") return { walk: true, jump: true };
    if (supports(x + 22, y + 4)) return { walk: true, jump: false };

    // At an edge.
    let below = Math.round(y / TILE);
    while (below < 12 && !supports(x + 34, below * TILE + 1)) below++;
    // A step down over firm ground needs no jump.
    if (below < 12 && at(x + 34, below * TILE - 1) !== "^") {
      // Unless a wall down there is too high, and has to be reached from here.
      const wall = Array.from({ length: jump.gap + 1 }, (_, i) => x + 34 + i * TILE).some((far) => solid(far, (below - jump.up) * TILE - 1));
      const across = wall && landing(x + 34, y, jump.gap, Math.round(y / TILE));
      return across ? land(across) : { walk: true, jump: false };
    }
    const spot = landing(x + 34, y, jump.gap);
    if (spot) return land(spot);
    const nearest = Math.min(...rails.filter(({ to }) => to.x > x).map(({ from }) => from.x));
    const reach = Math.max(1.5 * TILE, nearest - x + TILE);
    goal = platforms.findIndex((p) => p.x > x - 8 && p.x - x <= reach && y - p.y <= jump.up * TILE && y - p.y > -3 * TILE);
    return { walk: goal >= 0, jump: goal >= 0 };
  };
}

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
  const play = <T>(code: string) => page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"), b = s.battle?.boss; return ${code} })()`);
  const until = async (code: string, ms = 15_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(12)) if (await play<boolean>(code)) return true;
    return false;
  };
  const state = () => play<State>(`({
    now: s.now, x: s.body.center.x, y: s.body.bottom, vy: s.body.velocity.y, grounded: s.body.blocked.down && s.body.velocity.y >= 0,
    riding: s.platforms.all.indexOf(s.platforms.riders[0].on), platforms: s.platforms.all.map(({ at }) => ({ x: at.x, y: at.y })),
    lives: s.vitals.lives, awake: b.awake, checkpointX: s.vitals.checkpoint.x })`);

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction(`window.bastion?.scene.isActive("title")`);

  for (const { stage, index } of chosen) {
    const check = (name: string, ok: boolean, seen: unknown) => {
      console.log(`${ok ? "ok  " : "FAIL"} ${stage.name}: ${name}`);
      if (!ok) failures.push(`${stage.name}: ${name}: ${JSON.stringify(seen)}`);
    };
    /** The game stops meanwhile: a picture takes long enough to miss the next jump. */
    const shot = async (name: string) => {
      if (!shots) return;
      await page.evaluate("window.bastion.loop.sleep()");
      await page.screenshot({ path: join(shots, `${String(index + 1).padStart(2, "0")}-${stage.backdrop}-${name}.png`) });
      await page.evaluate("window.bastion.loop.wake()");
    };
    await page.evaluate(`import("/src/core/run.ts").then(({ startRun }) => {
      const { scene } = window.bastion, play = scene.getScene("play");
      for (const other of scene.getScenes(true)) if (other !== play) scene.stop(other);
      window.previous = play.level;
      play.upcoming = startRun(${index});
      scene.start("play", { hero: "magda" });
    })`);
    await page.waitForFunction(`(() => { const s = window.bastion.scene.getScene("play"); return s.sys.isActive() && s.level && s.level !== window.previous && s.run.stage === ${index} && s.now > 0 && s.body.blocked.down; })()`);
    await play("(s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, 0)");
    const theme = await play<{ backdrop: string; boss: string; gravity: number }>("({ backdrop: s.backdrop.layers[0].view.texture.key, boss: b.kind, gravity: s.gravity })");
    check("has its backdrop, boss and gravity", theme.backdrop === stage.backdrop && theme.boss === stage.boss && theme.gravity === (stage.gravity ?? 1), theme);

    const decide = walker(stage);
    const held = { ArrowRight: false, Space: false };
    const hold = async (key: keyof typeof held, on: boolean) => {
      if (held[key] === on) return;
      held[key] = on;
      await (on ? page.keyboard.down(key) : page.keyboard.up(key));
    };
    let s = await state();
    const began = s.now;
    let pressedAt = -Infinity;
    let falls = 0;
    let leaps = 0;
    let photo = 0;
    const trail: string[] = [];
    let farthest = { at: Date.now(), x: s.x };
    for (const end = Date.now() + STAGE_MS; Date.now() < end && !s.awake; ) {
      const { walk, jump } = decide(s);
      // A key still down does not jump again. Read twice in the same frame, a jump just asked for is left alone, or it would be cut short.
      if (jump && s.grounded && s.now - pressedAt > 60) {
        await hold("Space", false);
        pressedAt = s.now;
      }
      await hold("ArrowRight", walk);
      await hold("Space", jump);
      if (s.x > photo * SCREEN + 400) await shot(String(++photo).padStart(2, "0"));
      const before = s;
      trail.push(`${(s.x / TILE).toFixed(1)},${(s.y / TILE).toFixed(1)}${s.grounded ? "" : " air"}${s.riding < 0 ? "" : " riding"}${walk ? " walk" : ""}${jump ? " jump" : ""}`);
      s = await state();
      const fell = s.lives < before.lives;
      if (fell) {
        falls++;
        console.log(`     fell near column ${Math.round(before.x / TILE)}, after ${trail.slice(-60).filter((_, i) => i % 4 === 0).join(" | ")}`);
        await play("(s.vitals = { ...s.vitals, lives: 3, invulnerableUntil: Infinity }, 0)");
        s = await state();
      } else if (Math.abs(s.x - before.x) > 40 + 0.4 * (s.now - before.now)) leaps++;
      if (s.x > farthest.x || fell) farthest = { at: Date.now(), x: s.x };
      const patience = s.riding >= 0 || (s.grounded && !walk) ? STUCK_MS.waiting : STUCK_MS.walking;
      if (falls >= MAX_FALLS || Date.now() - farthest.at > patience) break;
      await wait(4);
    }
    await hold("ArrowRight", false);
    await hold("Space", false);
    if (!s.awake) {
      await shot("stuck");
      const column = Math.floor(s.x / TILE);
      console.log(stage.map.map((row, y) => `     ${String(y).padStart(2)} ${row.slice(Math.max(0, column - 12), column + 13)}`).join("\n"));
      console.log(`     hero at column ${column}, row ${(s.y / TILE).toFixed(1)}, the middle of the cells above; ${trail.slice(-30).filter((_, i) => i % 5 === 0).join(" | ")}`);
    }
    check(`the slowest hero crosses it in ${Math.round((s.now - began) / 1000)} s`, s.awake, { column: s.x / TILE, row: s.y / TILE });
    check("without a fall", falls === 0, falls);
    check("without jumps in space", leaps === 0, leaps);
    if (!s.awake) continue;

    const room = await play<number>("b.arena.left");
    check("the last checkpoint is on the screen before the boss", s.checkpointX > room - SCREEN && s.checkpointX < room, s.checkpointX);
    check("the camera frames the room", await until("Math.abs(s.cameras.main.scrollX - b.arena.left) < 2"), await play("s.cameras.main.scrollX"));
    check("the boss attacks", await until("b.state.mode === 'strike' && s.battle.hostile.flying.length + Number(Boolean(b.state.lunge)) > 0", 30_000), await play("b.state"));
    await shot("boss");
    await play("(b.damage(9999), 0)");
    check("beating the boss wins the stage", await until("s.won && b.defeated"), await play("b.state"));
    await shot("won");
  }
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
