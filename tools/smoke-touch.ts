/**
 * Plays on an emulated phone with fingers only: menus, stick, buttons, pause, turning the phone and the name of the ranking.
 * Usage: pnpm smoke:touch [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

const shots = process.argv[2];
process.env.VITE_ZOOM ??= "1";
const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
// The sound server of WSL stalls after a while and stops the clock of the audio. Without it Chromium uses a silent one.
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  env: { ...process.env, PULSE_SERVER: "unix:/nonexistent" },
});
const failures: string[] = [];
const PHONE = { width: 844, height: 390 };

try {
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console: ${message.text()}`);
  });
  const cdp = await context.newCDPSession(page);

  const check = (name: string, ok: boolean, seen: unknown = "") => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const until = async (name: string, code: string, ms = 8000) => {
    const ok = await page.waitForFunction(code, undefined, { timeout: ms }).then(() => true, () => false);
    check(name, ok, code);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `touch-${name}.png`) });
  };
  const active = (scene: string) => `window.bastion?.scene.isActive("${scene}")`;
  const play = (code: string) => `(() => { const s = window.bastion.scene.getScene("play"); return ${code}; })()`;

  interface Finger { id: number; x: number; y: number }
  const fingers = new Map<number, Finger>();
  const send = (type: "touchStart" | "touchMove" | "touchEnd") => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...fingers.values()] });
  const press = async (id: number, x: number, y: number) => {
    const type = fingers.has(id) ? "touchMove" : "touchStart";
    fingers.set(id, { id, x, y });
    await send(type);
  };
  const lift = async (id: number) => {
    fingers.delete(id);
    // Chromium lifts whoever is missing from a move. An end with fingers left would lift the wrong one.
    await send(fingers.size > 0 ? "touchMove" : "touchEnd");
  };
  /** Taps a point given in game pixels. */
  const tap = async (x: number, y: number) => {
    const box = await page.locator("canvas").boundingBox();
    if (!box) throw new Error("There is no canvas");
    await press(9, box.x + (x * box.width) / 640, box.y + (y * box.height) / 360);
    await page.waitForTimeout(80);
    await lift(9);
    await page.waitForTimeout(150);
  };
  const middle = async (button: string) => {
    const box = await page.locator(`.touch-${button}`).boundingBox();
    if (!box) throw new Error(`There is no button ${button}`);
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  const hold = async (id: number, button: string) => press(id, ...(await middle(button)));

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await until("the game opens on the title", active("title"));
  check("no controls over the menus", !(await page.locator(".touch").isVisible()));
  await page.waitForTimeout(300);
  await shot("title");
  await tap(320, 224);
  await until("a tap opens the controls", active("controls"));
  await until("the first tap fills the screen", "document.fullscreenElement === document.body");
  await shot("controls");
  await tap(320, 200);
  await until("a tap closes them", active("title"));
  await tap(320, 314);
  await until("a tap opens the settings", active("settings"));
  await shot("settings");
  await tap(320, 280);
  await until("the last option returns to the title", active("title"));
  await tap(320, 194);
  await until("a tap goes to the character select", active("select"));

  await tap(320, 150);
  await until("the first tap on a hero only shows it", `${active("select")} && window.bastion.scene.getScene("select").hero === "magda"`);
  await tap(320, 50);
  check("a tap turns the difficulty", (await page.evaluate(`window.bastion.scene.getScene("select").chosen`)) === 1);
  await tap(320, 50);
  await tap(320, 50);
  await shot("select");
  await tap(560, 340);
  await until("the button enters", `${active("story")} && window.bastion.scene.getScene("story").ready`);
  await shot("story");
  await tap(580, 34);
  await until("one tap skips the story", active("play"));
  await until("the controls appear with the hero", `!document.querySelector(".touch").hidden && ${play("s.body.blocked.down")}`);
  await shot("play");

  // The hero must live through the checks.
  await page.evaluate(play("s.vitals = { ...s.vitals, invulnerableUntil: Infinity }"));
  const x = () => page.evaluate<number>(play("s.player.x"));
  const start = await x();
  await press(1, 120, 300);
  await page.waitForTimeout(150);
  check("a resting thumb does not move the hero", (await x()) === start, await x());
  await press(1, 165, 310);
  await until("the stick runs to the right", play(`s.player.x > ${start} + 40 && s.facing === 1`));
  await hold(2, "jump");
  await until("a second finger jumps while running", play("s.body.velocity.y < -100 && s.body.velocity.x > 0"));
  await hold(3, "shoot");
  await until("a third finger shoots", play("s.shotAt > 0 && s.now - s.shotAt < 1500"));
  await shot("three-fingers");
  await lift(2);
  await lift(3);
  await press(1, 75, 300);
  await until("the same thumb turns back", play("s.body.velocity.x < 0 && s.facing === -1"));
  await press(1, 120, 250);
  await until("up aims up", play("s.aimAt.y < 0 && s.aimAt.x === 0"));
  await until("the hero lands", play("s.body.blocked.down"));
  await press(1, 120, 350);
  await until("down crouches", play("s.crouching"));
  await lift(1);
  await until("lifting the thumb stops everything", play("!s.crouching && s.body.velocity.x === 0"));

  await page.evaluate(play(`(s.arsenal = { special: "laser", using: "special" }, 0)`)).catch(() => undefined);
  const abilityBefore = await page.evaluate(`window.bastionAudio.played.length`);
  await hold(2, "ability");
  await page.waitForTimeout(150);
  await lift(2);
  check("the power button answers", (await page.evaluate<number>(`window.bastionAudio.played.length`)) > Number(abilityBefore));

  await press(1, 165, 300);
  await hold(2, "pause");
  await until("the button pauses", active("pause"));
  await lift(2);
  check("the controls hide in the pause", !(await page.locator(".touch").isVisible()));
  await shot("pause");
  await lift(1);
  await tap(320, 160);
  await until("a tap continues", `${active("play")} && !document.querySelector(".touch").hidden`);
  await page.waitForTimeout(250);
  check("no direction stays pressed after the pause", (await page.evaluate(play("s.body.velocity.x"))) === 0);

  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await until("an upright phone pauses", active("pause"));
  check("and asks to be turned", await page.locator(".touch-turn").isVisible());
  await shot("upright");
  await page.setViewportSize(PHONE);
  await page.waitForTimeout(400);
  check("the notice leaves in landscape", !(await page.locator(".touch-turn").isVisible()));
  await tap(320, 160);
  await until("the game goes on", active("play"));

  await page.evaluate(`window.bastion.scene.getScene("play").scene.launch("result", { won: false, score: 4200, lives: 0, hero: "magda", bonus: 1, cards: 2, level: 1, stage: 0 })`);
  await until("a score asks for the name", `Boolean(window.bastion.scene.getScene("result").entry)`);
  check("the controls leave the result", !(await page.locator(".touch").isVisible()));
  await page.waitForTimeout(100);
  await shot("name");
  await tap(248, 230);
  await tap(392, 298);
  const name = await page.evaluate(`window.bastion.scene.getScene("result").entry?.letters`);
  check("the arrows turn one letter each", name === "BAZ", name);
  await tap(320, 326);
  await until("the button saves the name", `localStorage.getItem("bastion-cero.ranking")?.includes("BAZ") && Boolean(window.bastion.scene.getScene("result").menu)`);
  await shot("result");
  await tap(320, 210);
  await until("a tap tries again", `${active("play")} && !${active("result")}`);

  await page.waitForFunction(play("s.body.blocked.down"));
  await page.evaluate(play("s.body.reset(s.battle.boss.arena.left + 160, s.battle.boss.arena.floor - 40)"));
  await until("the boss wakes up", play("s.battle.boss.awake"));
  await page.waitForTimeout(1200);
  await shot("boss");

  // Many phones draw 90 or 120 times per second. The frames are stepped by hand, as such a screen would.
  for (const hz of [60, 90, 120]) {
    const steps = await page.evaluate<number[]>(`(() => {
      const { loop, scene } = window.bastion, s = scene.getScene("play");
      s.battle.boss.arena && s.body.reset(s.battle.boss.arena.left + 60, s.player.y);
      s.vitals = { ...s.vitals, invulnerableUntil: Infinity };
      loop.raf.stop();
      const press = (type) => window.dispatchEvent(Object.defineProperty(new KeyboardEvent(type, { code: "ArrowRight" }), "keyCode", { value: 39 }));
      let t = performance.now(), last;
      const steps = [];
      press("keydown");
      for (let i = 0; i < ${hz} * 0.9; i++) {
        loop.step((t += 1000 / ${hz}));
        if (i > ${hz} * 0.4) steps.push(s.view.body.x - last);
        last = s.view.body.x;
      }
      press("keyup");
      loop.step((t += 16));
      loop.raf.start(loop.raf.callback, false, 16);
      return steps;
    })()`);
    const spread = Math.max(...steps) - Math.min(...steps);
    check(`the hero moves evenly at ${hz} frames per second`, steps.length > 20 && Math.min(...steps) > 0 && spread < 0.2, steps.slice(0, 9));
  }

  const computer = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await computer.goto(server.resolvedUrls?.local[0] ?? "");
  await computer.waitForFunction(active("title"));
  check("a computer has no touch controls", (await computer.locator(".touch, .touch-turn").count()) === 0);
} catch (error) {
  failures.push(String(error));
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} failed:\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("\nThe game can be played with fingers.");
process.exit(0);
