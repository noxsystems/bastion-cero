/**
 * The game at the size players see, which the other checks shrink to run fast.
 * It looks only at still pictures and positions, so a slow machine does not matter.
 * Usage: pnpm smoke:size [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

const shots = process.argv[2];
delete process.env.VITE_ZOOM;
const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const failures: string[] = [];

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));
  const play = <T>(code: string) => page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"); return ${code} })()`);
  const until = (code: string) =>
    page.waitForFunction(`(() => { const s = window.bastion.scene.getScene("play"); return ${code} })()`, undefined, { timeout: 30_000 }).then(() => true, () => false);
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `size-${name}.png`) });
  };
  /** Top left corner of the view and the hero, in game pixels. */
  const framing = () => play<{ x: number; y: number; hero: number; feet: number; width: number; height: number }>(
    "(({ worldView: v }) => ({ x: v.x, y: v.y, hero: s.player.x - v.x, feet: s.player.y - v.y, width: v.width, height: v.height }))(s.cameras.main)",
  );

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction(`window.bastion?.scene.isActive("title")`);
  const canvas = await page.evaluate<number[]>("[window.bastion.canvas.width, window.bastion.canvas.height]");
  check("the canvas has every pixel of a full HD screen", canvas.join() === "1920,1080", canvas);
  await shot("title");

  await page.evaluate(`window.bastion.scene.getScene("title").scene.start("play", { hero: "magda" })`);
  await until("s.battle && s.body.blocked.down");
  await play("s.vitals = { ...s.vitals, invulnerableUntil: Infinity }");
  const start = await framing();
  check("the view starts at the left edge of the level", Math.abs(start.x) < 1 && Math.abs(start.width - 640) < 1 && Math.abs(start.height - 360) < 1, start);
  check("the hero stands inside the view", start.hero > 0 && start.hero < 640 && start.feet > 200 && start.feet < 345, start);
  await shot("start");

  await play("(s.body.reset(1000, 320), 0)");
  await until("Math.abs(s.player.x - s.cameras.main.worldView.centerX) < 12");
  const middle = await framing();
  check("the camera keeps the hero in the middle", Math.abs(middle.hero - 320) < 12, middle);
  check("without showing anything under the floor", middle.y + middle.height <= 384.5, middle);

  await play("(s.body.reset(s.battle.nemesis.arena.left + 120, 320), 0)");
  await until("s.battle.nemesis.awake");
  const framed = await until("Math.abs(s.cameras.main.worldView.x - s.battle.nemesis.arena.left) < 1");
  check("a duel room fills the view exactly", framed, await framing());
  await shot("duel");
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
