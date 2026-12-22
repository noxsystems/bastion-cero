/**
 * Growth cards, masteries and difficulty, with real keys.
 * Usage: pnpm smoke:growth [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { cardsFor, MAX_LEVEL, type GrowthCards } from "../src/core/growth.ts";

const shots = process.argv[2];
// Without a graphics card the full size canvas is too slow for the timings below.
process.env.VITE_ZOOM ??= "1";
const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls?.local[0] ?? "";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const failures: string[] = [];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console: ${message.text()}`);
  });
  const wait = (ms: number) => page.waitForTimeout(ms);
  const tap = async (...keys: string[]) => {
    for (const code of keys) {
      await page.keyboard.press(code, { delay: 50 });
      await wait(60);
    }
  };
  const play = <T>(code: string) => page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"); return ${code} })()`);
  const active = (name: string) => page.waitForFunction(`window.bastion?.scene.isActive("${name}")`);
  /** Leaves the story once it listens to the keys. */
  const passStory = async () => {
    await page.waitForFunction(`(() => { const s = window.bastion.scene.getScene("story"); return s.sys.isActive() && s.ready && !s.left; })()`);
    await tap("Escape");
  };
  const until = async (code: string, ms = 4000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(16)) if (await play<boolean>(code)) return true;
    return false;
  };
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `growth-${name}.png`) });
  };
  const seed = (growth: GrowthCards) => page.evaluate(`localStorage.setItem("bastion-cero.growth", ${JSON.stringify(JSON.stringify(growth))})`);
  const stored = () => page.evaluate<string>(`localStorage.getItem("bastion-cero.growth")`);
  const testLevel = async (digit: number) => {
    await page.goto(`${url}?level=test`);
    await active("play");
    await wait(200);
    await tap(`Digit${digit}`);
  };
  const immortal = "s.vitals = { ...s.vitals, invulnerableUntil: Infinity }";
  const max = cardsFor(MAX_LEVEL);

  // Without cards the harder difficulties stay closed.
  await page.goto(url);
  await active("title");
  await tap("Enter");
  await active("select");
  await tap("ArrowUp");
  await shot("select-closed");
  await tap("Enter");
  await wait(200);
  check("a closed difficulty does not start", await page.evaluate<boolean>(`window.bastion.scene.isActive("select")`), null);
  await tap("ArrowDown", "Enter");
  await passStory();
  await active("play");
  await wait(200);
  await play(`(${immortal}, s.battle.enemies.slice(0, 4).forEach((e) => e.damage(999)))`);
  await wait(200);
  await shot("card");
  check("four defeats give one card, saved at once", (await stored()) === '{"sunrev":1,"magda":0,"sibila":0}', await stored());

  // Maximum growth opens everything.
  await seed({ sunrev: max, magda: max, sibila: max });
  await page.reload();
  await active("title");
  await tap("Enter");
  await active("select");
  await tap("ArrowDown");
  await shot("select-open");
  await tap("Enter");
  await passStory();
  await active("play");
  await wait(200);
  await play("s.battle.enemies.find((e) => e.kind === 'squire').damage(4)");
  const tough = await play<number>("s.battle.enemies.find((e) => e.kind === 'squire').health");
  const whole = await play<number>("s.battle.enemies.filter((e) => e.kind === 'squire')[1].health");
  check("the hardest difficulty makes enemies tougher", Math.abs(whole - tough - 4 / 2.2) < 0.01, { whole, tough });
  await play("s.battle.enemies.slice(0, 4).forEach((e) => e.damage(999))");
  await wait(200);
  check("and pays double points and triple cards", (await stored()).includes(`"sunrev":${max + 3}`) && (await play<number>("s.score")) >= 800, await stored());

  // Sunrev: the gatekeeper's shadow.
  await testLevel(1);
  await play(`(${immortal}, s.body.reset(740, 320))`);
  await page.keyboard.down("KeyL");
  await wait(600);
  await page.keyboard.up("KeyL");
  check("before beating the gatekeeper even a mastered Sunrev cannot call him", await play("!s.battle.bossShadow && s.abilities.report('sunrev', s.now).status === 'SIN COPIA'"), null);
  await play("(s.run = { ...s.run, stage: 1 }, 0)");
  await page.keyboard.down("KeyL");
  check("a mastered Sunrev summons the gatekeeper without a copy", await until("Boolean(s.battle.bossShadow)"), null);
  await page.keyboard.up("KeyL");
  const life = await play<number>("s.battle.bossShadow.leftMs");
  check("and it lasts 11 seconds", life > 10_000 && life <= 11_000, life);
  check("the boss shadow hurts the target", await until("s.battle.dummies[0].health < 20", 4000), await play("s.battle.dummies[0].health"));
  await shot("boss-shadow");
  const rest = parseInt(await play<string>("s.abilities.report('sunrev', s.now).status"), 10);
  const left = await play<number>("s.battle.bossShadow.leftMs / 1000");
  check("and rests 20 seconds after he leaves", Math.abs(rest - left - 20) <= 1, { rest, left });
  check("and leaves", await until("!s.battle.bossShadow", 12_000), await play("s.battle.bossShadow?.leftMs"));

  // Magda: life drain, only when mastered.
  for (const [cards, healed] of [[0, 2], [max, 3]] as const) {
    await seed({ sunrev: 0, magda: cards, sibila: 0 });
    await testLevel(2);
    await play(`(${immortal}, s.body.reset(740, 320))`);
    await wait(400);
    await play("s.vitals = { ...s.vitals, health: 1 }");
    await tap("KeyL");
    await wait(250);
    await shot(`grenade-${cards}`);
    if (cards) await until(`s.vitals.health >= ${healed}`, 3000);
    else await wait(700);
    // The practice target is one enemy; at the maximum the second target is also in reach.
    const health = await play<number>("s.vitals.health");
    check(cards ? "a mastered grenade drains life from what it hits" : "a plain grenade heals one", cards ? health >= healed : health === healed, health);
  }
  const fire = await play<{ far: number }>("({ far: s.battle.fires.length })");
  check("a grown grenade keeps burning", fire.far === 1, fire);

  // Sibila: several targets, only while time is slow.
  await seed({ sunrev: 0, magda: 0, sibila: max });
  await testLevel(3);
  await play(`(${immortal}, s.body.reset(1120, 320))`);
  await wait(900);
  const seen = await play<number>("s.battle.closest(s.target, 3).length");
  await page.keyboard.down("KeyJ");
  await wait(60);
  const plain = await play<number>("s.projectiles.count");
  await page.keyboard.up("KeyJ");
  await wait(400);
  await play("s.projectiles.active.forEach((p) => (p.travelled = 1e9))");
  // Teleports up, to stay between both targets.
  await page.keyboard.down("ArrowUp");
  await tap("KeyL");
  await page.keyboard.up("ArrowUp");
  await play("s.projectiles.active.forEach((p) => (p.travelled = 1e9))");
  await wait(80);
  const marked = await play<number>("s.abilities.marked(s.target, s.now).length");
  await page.keyboard.down("KeyJ");
  await until("s.projectiles.count > 0", 1000);
  const many = await play<number>("s.projectiles.count");
  await shot("targets");
  await page.keyboard.up("KeyJ");
  check("a mastered Sibila shoots every marked enemy at once", seen > 1 && plain === 1 && marked > 1 && many === marked, { seen, plain, marked, many });
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
