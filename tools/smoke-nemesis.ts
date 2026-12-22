/**
 * The three nemesis duels and the sound, with real keys.
 * Usage: pnpm smoke:nemesis [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

const shots = process.argv[2];
// Without a graphics card the full size canvas is too slow for the timings below.
process.env.VITE_ZOOM ??= "1";
const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
// Without a real sound device: the one in WSL stalls after a while and freezes the audio clock.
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
  const wait = (ms: number) => page.waitForTimeout(ms);
  const tap = async (...codes: string[]) => {
    for (const code of codes) {
      await page.keyboard.press(code, { delay: 50 });
      await wait(60);
    }
  };
  const play = <T>(code: string) =>
    page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"), n = s.battle?.nemesis; return ${code} })()`);
  const sound = <T>(code: string) => page.evaluate<T>(`(() => { const a = window.bastionAudio; return ${code} })()`);
  const until = async (code: string, ms = 5000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(16)) if (await play<boolean>(code)) return true;
    return false;
  };
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `nemesis-${name}.png`) });
  };
  const mortal = "s.vitals = { ...s.vitals, invulnerableUntil: 0, health: s.vitals.maxHealth }";
  const immortal = "s.vitals = { ...s.vitals, invulnerableUntil: Infinity }";

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction(`window.bastion?.scene.isActive("title")`);
  check("the title has its own music", (await sound("a.songName")) === "title", await sound("a.songName"));
  await tap("Enter");
  await page.waitForFunction(`window.bastion.scene.isActive("select")`);
  await tap("Enter");
  await page.waitForFunction(`window.bastion.scene.isActive("story") && window.bastion.scene.getScene("story").ready`);
  await tap("Escape");
  await page.waitForFunction(`window.bastion.scene.isActive("play")`);

  const looks = { sunrev: "ray", magda: "flask", sibila: "arrow" };
  for (const [hero, look] of Object.entries(looks)) {
    await play(`(s.scene.restart({ hero: "${hero}" }), 0)`);
    await wait(300);
    check(`${hero}: the level plays its music`, (await sound("a.songName")) === "castle", await sound("a.songName"));
    await play(`(${immortal}, s.body.reset(n.arena.left + 100, 320))`);
    check(`${hero}: the nemesis wakes with the duel music`, (await until("n.awake")) && (await sound("a.songName")) === "boss", await sound("a.songName"));
    check(`${hero}: the camera frames the room`, await until("Math.abs(s.cameras.main.scrollX - n.arena.left) < 2"), await play("s.cameras.main.scrollX"));

    await wait(1000);
    const alone = await play<{ near: number; score: number }>("({ near: s.battle.enemies.filter((e) => e.alive && e.x < n.arena.left + 640).length, score: s.score })");
    check(`${hero}: it is a duel, with nobody else and no free points`, alone.near === 0 && alone.score === 0, alone);
    await until("n.state.mode === 'windup'");
    await shot(`${hero}-windup`);
    await until("n.state.mode === 'strike'");
    await wait(120);
    await shot(`${hero}-strike`);
    check(`${hero}: throws its own ${look}`, await until(`s.battle.hostile.flying.some((f) => f.attack.look === "${look}")`, 12_000), await play("n.state"));
    await wait(180);
    await shot(`${hero}-special`);
    check(`${hero}: ends up exhausted`, await until("n.state.mode === 'open'", 12_000), await play("n.state"));
    await shot(`${hero}-open`);

    await play(`(${mortal}, s.body.reset(n.arena.left + 200, 320))`);
    check(`${hero}: hurts a player who stands still`, await until("s.vitals.health < s.vitals.maxHealth || s.vitals.lives < 3", 14_000), await play("s.vitals"));
    await play(`(${immortal}, s.body.reset(n.x - 50, 320))`);
    await tap("ArrowRight");
    const before = await play<number>("n.state.health");
    await page.keyboard.down("KeyJ");
    const hit = await until(`n.state.health < ${before}`, 6000);
    await page.keyboard.up("KeyJ");
    check(`${hero}: can be hurt`, hit, { before });
  }

  // The room is closed on both sides while the nemesis lives.
  for (const [arrow, side] of [["ArrowRight", "right"], ["ArrowLeft", "left"]] as const) {
    await play(`(${immortal}, s.body.reset(n.arena.left + ${side === "right" ? 560 : 80}, 320))`);
    await page.keyboard.down(arrow);
    await wait(1200);
    await page.keyboard.up(arrow);
    const inside = await play<number>("s.player.x - n.arena.left");
    check(`the ${side} side is closed`, inside > 0 && inside < 640 && (await play<boolean>("n.alive")), inside);
  }

  // Losing a life in the duel.
  const worn = await play<number>("n.state.health");
  await play("s.vitals = { ...s.vitals, invulnerableUntil: 0, health: 1, shield: 0 }");
  const left = await until("s.vitals.lives < 3 && !n.awake && s.player.x < n.arena.left", 15_000);
  check("dying leaves the room and keeps the damage done", left && (await play<number>("n.state.health")) <= worn, await play("n.state"));
  check("and the level music comes back", (await sound("a.songName")) === "castle", await sound("a.songName"));

  // Defeating it.
  await play(`(${immortal}, s.body.reset(n.arena.left + 100, 320))`);
  await until("n.awake");
  await wait(600);
  const from = await play<{ score: number; cards: number }>("({ score: s.score, cards: s.cards })");
  await play("n.damage(9999)");
  await wait(300);
  await shot("defeated");
  check("defeating it opens the way", await until("!n.awake", 4000), await play("n.state"));
  const to = await play<{ score: number; cards: number }>("({ score: s.score, cards: s.cards })");
  check("and gives 1000 points and five cards", to.score - from.score === 1000 && to.cards - from.cards === 5, { from, to });
  await page.keyboard.down("ArrowRight");
  check("the player can walk on", await until("s.player.x > n.arena.left + 660", 6000), await play("s.player.x"));
  await page.keyboard.up("ArrowRight");
  check("without waking it again", !(await play<boolean>("n.awake")), null);

  // Falling at the same time as the enemy still counts as a win.
  const trade = async (duel: string) => {
    await play(`(s.scene.restart({ hero: "magda" }), 0)`);
    await wait(300);
    // The gatekeeper is only reached once the nemesis is down.
    if (duel !== "n") await play("n.damage(9999)");
    await play(`(${immortal}, s.body.reset(${duel}.arena.left + 100, 320))`);
    await until(`${duel}.awake`);
    await wait(300);
    await play(`(s.vitals = { ...s.vitals, invulnerableUntil: 0, health: 1, shield: 0 }, s.target.damage(1), ${duel}.damage(9999))`);
  };
  await trade("n");
  const paid = await play<number>("s.score");
  check("trading lives with the nemesis pays once", (await until("s.vitals.lives === 2 && s.diedAt === undefined && !n.awake")) && (await play<number>("s.score")) - paid === 1000, await play("s.score"));
  await trade("s.battle.boss");
  check("trading lives with the gatekeeper wins the level", await until("s.won", 6000), await play("s.battle.boss.state"));
  await play(`(s.scene.restart({ hero: "magda" }), 0)`);
  await wait(300);

  // With the storage forbidden, cards still count during the visit.
  await page.evaluate("(Storage.prototype.realSet = Storage.prototype.setItem, Storage.prototype.setItem = () => { throw new Error('full'); }, 0)");
  const poor = await play<number>("s.cards");
  await play("s.gainCards(5, s.target)");
  await play("(s.scene.restart(), 0)");
  await wait(300);
  check("cards survive a full storage", (await play<number>("s.cards")) === poor + 5, { poor, now: await play("s.cards") });
  await page.evaluate("(Storage.prototype.setItem = Storage.prototype.realSet, 0)");

  // Sound.
  await tap("Space");
  await wait(900);
  const played = await sound<string[]>("a.played");
  const expected = ["slash", "shot", "hurt", "death", "level", "warning", "jump", "land", "hit"];
  check("the fights are heard", expected.every((name) => played.includes(name)), [...new Set(played)]);
  check("the sound really runs", (await sound("a.context.state")) === "running", await sound("a.context.state"));
  const level = async () => {
    const peaks: number[] = [];
    await sound("(a.meter ??= a.context.createAnalyser(), a.master.connect(a.meter), 0)");
    for (let i = 0; i < 12; i++) {
      peaks.push(await sound<number>("(() => { const d = new Float32Array(a.meter.fftSize); a.meter.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)); })()"));
      await wait(50);
    }
    return Math.max(...peaks);
  };
  // The device can play late, so wait for the change to be heard; silence must then last a whole reading.
  const settle = async (heard: (peak: number) => boolean) => {
    let peak = await level();
    for (const end = Date.now() + 3000; !heard(peak) && Date.now() < end; ) peak = await level();
    return peak;
  };
  const isLoud = (peak: number) => peak > 0.01;
  const isSilent = (peak: number) => peak < 0.001;
  const before = await settle(isLoud);
  await sound("(a.playSong(undefined), 0)");
  const stopped = await settle(isSilent);
  check("a stopped song leaves no notes behind", isLoud(before) && isSilent(stopped), { before, stopped });
  await sound(`(a.playSong("castle"), 0)`);
  const loud = await settle(isLoud);
  await tap("KeyM");
  const silent = await settle(isSilent);
  check("M silences everything", isLoud(loud) && isSilent(silent) && (await sound<boolean>("a.muted")), { loud, silent });
  await page.reload();
  await page.waitForFunction(`window.bastion?.scene.isActive("title")`);
  check("the silence is remembered", await sound<boolean>("a.muted"), null);
  await tap("ArrowUp", "Enter");
  await page.waitForFunction(`window.bastion.scene.isActive("settings")`);
  await tap("Enter");
  check("the menu turns the sound on again", !(await sound<boolean>("a.muted")), null);
  await shot("title");
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
