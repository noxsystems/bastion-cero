/**
 * Every boss after the Bell Ringer, each in a borrowed stage of one screen with its own backdrop.
 * Usage: pnpm smoke:bosses [screenshot-dir] [boss...]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { BOSSES, type BossKind } from "../src/core/bosses.ts";
import type { BackdropName } from "../src/core/stages.ts";

const [shots, ...wanted] = process.argv.slice(2);
const ROOMS: Partial<Record<BossKind, BackdropName>> = {
  ossuary: "catacombs", armorer: "armory", jouster: "joust", frost: "tower",
  smith: "forge", chimera: "crypt", astronomer: "observatory", king: "throne",
};
const bosses = (Object.keys(ROOMS) as BossKind[]).filter((kind) => wanted.length === 0 || wanted.includes(kind));

/** `s` is the play scene, `b` its boss, `f` what flies. When an attack is best seen; otherwise, a moment after it starts. */
const MARKED = "f.some((o) => o.attack.mark && o.ms > o.attack.mark.ms * 0.8)";
const FALLING = "f.some((o) => o.attack.mark && o.y > 190)";
const LANDED = "f.some((o) => o.landedAt !== undefined)";
const FLOWN = (look: string, px: number) => `f.some((o) => o.attack.look === "${look}" && o.travelled > ${px})`;
const OUT = "f.some((o) => o.attack.mark && o.attack.vy < 0 && o.ms > o.attack.mark.ms + 180)";
const BACK = (look: string) => `f.some((o) => o.attack.look === "${look}" && o.vx * o.attack.vx < 0)`;
const HALFWAY = "b.state.lunge && b.state.timer < b.state.lunge.ms * 0.6";
const MOMENTS: Record<string, readonly string[]> = {
  crush: [MARKED, LANDED], tripleCrush: [LANDED], clap: [MARKED, "f.some((o) => o.landedAt !== undefined && o.ms - o.landedAt > 500)"],
  volley: [FLOWN("bolt", 110)], bolts: [FLOWN("bolt", 110)], cannon: [FLOWN("bomb", 130)], longCannon: [FLOWN("bomb", 130)],
  charge: [HALFWAY], doubleCharge: [`${HALFWAY} && b.state.beat === 2`], pounce: [HALFWAY], rush: [HALFWAY], doublePounce: [HALFWAY],
  icicles: [MARKED, FALLING], doubleIcicles: [FALLING], pour: [FLOWN("ember", 150), LANDED],
  orbit: [FLOWN("sphere", 60), FLOWN("sphere", 150)], barrage: ["f.filter((o) => !o.attack.orbit).length > 1"], longBarrage: ["f.filter((o) => !o.attack.orbit).length > 1"],
  decree: [FLOWN("bolt", 90)], fireFan: [FLOWN("ember", 110)], rays: [MARKED, FALLING],
  bellDrop: [HALFWAY, FLOWN("wave", 40)], chimes: [MARKED, FALLING], skulls: [`b.state.beat === 2 && ${FLOWN("skull", 120)}`], spine: [MARKED, OUT],
  spears: [`b.state.beat === 2 && ${FLOWN("spear", 80)}`], boomerang: [FLOWN("axe", 120), BACK("axe")],
  joustLeap: [HALFWAY], stomp: [`b.state.beat === 2 && ${FLOWN("wave", 60)}`], iceSpikes: [MARKED, OUT], snowball: [FLOWN("snowball", 100)],
  anvilLeap: [HALFWAY, FLOWN("ember", 50)], geysers: [MARKED, OUT], venom: [FLOWN("venom", 80), LANDED], roar: [MARKED, FALLING],
  comets: [MARKED, "f.some((o) => o.attack.look === 'comet' && o.ms > o.attack.mark.ms && o.y > 190)"],
  counterOrbit: [FLOWN("sphere", 60), FLOWN("sphere", 150)], gears: [FLOWN("gear", 120), BACK("gear")], pillars: [MARKED, OUT],
};
const THROWN: Partial<Record<BossKind, string>> = { ossuary: MARKED, frost: MARKED, smith: LANDED, astronomer: "f.some((o) => o.attack.orbit)" };
const MARKS = "s.children.list.filter((c) => c.type === 'Ellipse' && c.height < 20).length";
const USUAL = [FLOWN("wave", 60)];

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
  const inScene = (code: string) => `(() => {
    const s = window.bastion?.scene.getScene("play"), b = s?.battle?.boss, f = s?.battle?.hostile.flying;
    return ${code};
  })()`;
  const play = <T>(code: string) => page.evaluate<T>(inScene(code));
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const reached = (code: string, ms: number) =>
    page.waitForFunction(inScene(code), undefined, { timeout: ms, polling: "raf" }).then(() => true, () => false);
  const until = async (name: string, code: string, ms = 40_000) => {
    const seen = await reached(code, ms);
    check(name, seen, seen || (await play("b?.state")));
  };
  /** Stops the scene at the very moment, so the picture shows it however slow the machine is. */
  const capture = async (name: string, file: string, code: string) => {
    await until(name, `(${code}) && (s.scene.pause(), true)`);
    if (shots) await page.screenshot({ path: join(shots, `${file}.png`) });
    await play("(s.scene.resume(), 0)");
  };
  const enter = async () => {
    await play("(s.vitals = { ...s.vitals, lives: 3, invulnerableUntil: Infinity }, s.body.reset(b.arena.left + 190, b.arena.floor))");
    await reached("b.awake", 5000);
  };
  /** Presses a key until the scene of a stage is running. */
  const arrive = async (stage: number, key: string) => {
    for (const end = Date.now() + 20_000; Date.now() < end; ) {
      if (await play<boolean>(`Boolean(s?.sys.isActive() && b && s.run.stage === ${stage} && !s.won)`)) return true;
      if (!(await play<boolean>("Boolean(s?.sys.isActive())"))) await page.keyboard.press(key, { delay: 50 });
      await page.waitForTimeout(150);
    }
    return false;
  };

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction(`window.bastion?.scene.getScene("title")?.sys.isActive()`);
  // The page imports the same module as the game.
  const stages = bosses.map((boss) => ({ name: BOSSES[boss].name, boss, backdrop: ROOMS[boss] }));
  await page.evaluate(`import("/src/core/stages.ts").then(({ STAGES }) => {
    const air = ".".repeat(20), floor = "#".repeat(20);
    const map = [...Array(9).fill(air), "GP" + ".".repeat(18), floor, floor];
    STAGES.splice(0, STAGES.length, ...${JSON.stringify(stages)}.map((stage) => ({ ...STAGES[0], ...stage, map, floorTint: 0xd8c8d0, victory: "FIN" })));
  })`);

  for (const [number, kind] of bosses.entries()) {
    const { name, phases, health } = BOSSES[kind];
    check(`${kind}: its stage opens`, await arrive(number, "Enter"), await play("s?.run"));
    await enter();
    await capture(`${kind}: ${name} wakes up`, `${kind}-0-standing`, "b.awake && b.state.mode === 'idle'");
    const seen = new Set<string>();
    for (const [i, { below, pattern }] of phases.entries()) {
      // A little under the threshold, where the phase begins.
      if (i > 0) await play(`(b.state = { ...b.state, health: ${health * below - 1} }, 0)`);
      for (const attack of [...new Set(pattern)].filter((attack) => !seen.has(attack))) {
        seen.add(attack);
        const moments = MOMENTS[attack] ?? USUAL;
        for (const [j, moment] of moments.entries())
          await capture(`${kind}: ${attack}${j > 0 ? ", after" : ""}`, `${kind}-${i + 1}-${attack}${moments.length > 1 ? `-${j + 1}` : ""}`,
            `b.state.attack === "${attack}" && b.state.mode === "strike" && ${moment}`);
      }
      if (phases.length > 2 || i === 0) await capture(`${kind}: exhausted in phase ${i + 1}`, `${kind}-${i + 1}-open`, "b.state.mode === 'open'");
    }
    if (kind === "chimera") {
      await until("chimera: the second body can be hit", "b.twin.alive && b.twin.width < 70");
      for (const beast of ["lion", "goat"])
        await capture(`chimera: the ${beast} attacks alone`, `chimera-2-${beast}`, `b.state.beast === "${beast}" && ${HALFWAY} && Math.abs(b.state.x - b.state.twin.x) > 60`);
      await capture("chimera: both are exhausted", "chimera-2-open", "b.state.mode === 'open' && b.state.twin");
    }
    // What Sibila sees and what Magda sweeps away, with marks, puddles and orbits in the room.
    if (THROWN[kind]) {
      await until(`${kind}: the hero's abilities reach what it throws`, `${THROWN[kind]} && (() => {
        const lines = s.add.graphics();
        s.battle.trace(lines);
        const drawn = lines.commandBuffer.length;
        lines.destroy();
        s.battle.blast({ x: b.arena.left + 320, y: 292 }, 400, 0, 100);
        return drawn > 10 && f.length === 0 && ${MARKS} === 0;
      })()`);
    }
    await play("(b.damage(10), 0)");

    // Loses a life in the middle of an attack.
    const before = await play<number>("b.state.health");
    await until(`${kind}: strikes again`, `b.state.mode === "strike" && (f.length > 0 || b.state.lunge) &&
      (s.vitals = { ...s.vitals, health: 1, shield: 0, invulnerableUntil: 0 }, s.target.damage(1), s.diedAt !== undefined)`);
    await until(`${kind}: sleeps when the hero loses a life`, "!b.awake && s.diedAt === undefined", 10_000);
    const after = await play<{ health: number; flying: number; twin: boolean; marks: number; lives: number }>(
      "({ health: b.state.health, flying: f.length, twin: b.twin.alive || b.twinView.visible, marks: " + MARKS + ", lives: s.vitals.lives })",
    );
    check(`${kind}: keeps the damage and leaves nothing behind`, after.health === before && after.flying === 0 && !after.twin && after.marks === 0 && after.lives === 2, { before, after });

    await enter();
    await until(`${kind}: wakes up again`, `b.alive && b.state.health === ${before}`);
    await play("(b.damage(9999), 0)");
    await capture(`${kind}: falls`, `${kind}-9-fallen`, "b.defeated && b.state.lift === 0 && b.fallenMs > 300");
  }
  // The ending of the hero comes first.
  await page.waitForFunction(`(() => { const s = window.bastion.scene.getScene("story"); return s.sys.isActive() && s.ready && !s.left; })()`, undefined, { timeout: 30_000 }).catch(() => undefined);
  await page.keyboard.press("Escape", { delay: 50 });
  await page.waitForFunction(`window.bastion.scene.getScene("result").sys.isActive()`, undefined, { timeout: 30_000 }).catch(() => undefined);
  const won = await page.evaluate<boolean>(`Boolean(window.bastion.scene.getScene("result").result?.won)`);
  check("beating them all is a victory", won, won);
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
