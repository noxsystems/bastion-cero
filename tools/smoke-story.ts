/**
 * The story before each stage and after the last boss, with real keys and a borrowed second stage.
 * Usage: pnpm smoke:story [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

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
  const tap = async (...keys: string[]) => {
    for (const code of keys) {
      await page.keyboard.press(code, { delay: 50 });
      await wait(60);
    }
  };
  /** Scenes running, from the bottom to the top. A frozen one ends in `*`. */
  const screens = () =>
    page.evaluate<string>(`window.bastion.scene.scenes.filter((s) => s.sys.isActive() || s.sys.isPaused())
      .map((s) => s.constructor.name.replace("Scene", "").toLowerCase() + (s.sys.isPaused() ? "*" : "")).join(" ")`);
  const reach = async (expected: string, ms = 5000) => {
    const end = Date.now() + ms;
    let seen = "";
    while (Date.now() < end && seen !== expected) {
      await wait(30);
      seen = await page.evaluate<boolean>("Boolean(window.bastion)") ? await screens() : "";
    }
    return seen;
  };
  const play = <T>(code: string) => page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"); return ${code} })()`);
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `story-${name}.png`) });
  };
  const at = async (name: string, expected: string) => {
    const seen = await reach(expected);
    check(name, seen === expected, seen);
  };
  interface Seen {
    texts: string[];
    lines: number;
    shown: number;
    song: string;
  }
  /** What the story says now, and how many of its lines can be read. */
  const story = () =>
    page.evaluate<Seen>(`(() => {
      const s = window.bastion.scene.getScene("story");
      return { texts: s.children.list.filter((c) => c.type === "Text").map((c) => c.text),
        lines: s.views.length, shown: s.views.filter((v) => v.alpha > 0).length, song: window.bastionAudio.songName };
    })()`);
  const waitFor = (code: string, ms = 10_000) => page.waitForFunction(code, undefined, { timeout: ms, polling: 16 }).then(() => true, () => false);
  const scene = (key: string, code: string) => `(() => { const s = window.bastion.scene.getScene("${key}"); return ${code}; })()`;
  /** The story listens to the keys only after a moment. */
  const ready = () => waitFor(scene("story", "s.sys.isActive() && s.ready && !s.left"));
  const readable = () => waitFor(scene("story", "s.views.length > 0 && s.views.every((v) => v.alpha === 1)"), 1500);
  const playing = (stage: number) => waitFor(scene("play", `s.sys.isActive() && s.run.stage === ${stage} && !s.over`));
  const menu = async () => {
    await waitFor(scene("result", "s.sys.isActive() && (s.entry || s.menu)"));
    if (await page.evaluate<boolean>(scene("result", "Boolean(s.entry)"))) await tap("Enter");
    await waitFor(scene("result", "s.menu"));
  };
  /** Every scene that starts from now on, in order. */
  const watch = () =>
    page.evaluate(`(() => {
      window.started = [];
      for (const s of window.bastion.scene.scenes) s.events.on("start", () => window.started.push(s.sys.settings.key));
    })()`);
  const started = async () => {
    const seen = await page.evaluate<string[]>("window.started.splice(0)");
    return seen.join(" ");
  };
  const win = async () => {
    await play("(s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, s.body.reset(s.battle.boss.arena.left + 100, 320))");
    await waitFor(scene("play", "s.battle.boss.awake"));
    await play("s.battle.boss.damage(9999)");
  };
  const lose = () => play("(s.vitals = { ...s.vitals, lives: 1, invulnerableUntil: 0 }, s.body.reset(1060, 900))");

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await at("the game opens on the title", "title");
  // The page imports the same modules as the game. Without a nemesis, since the hero jumps straight to the boss.
  await page.evaluate(`import("/src/core/stages.ts").then(({ STAGES }) => { STAGES.splice(0, STAGES.length, ...[
    { ...STAGES[0], map: STAGES[0].map.map((row) => row.replace("N", ".")) },
    { ...STAGES[0], map: STAGES[0].map.map((row) => row.replace("N", ".")), name: "Segundo", victory: "FIN", backdrop: "suburb" },
  ]); })`);
  await watch();
  await tap("Enter");
  await reach("select");

  // Held from the choice of the hero, with the repeats of a real keyboard.
  await page.keyboard.down("Enter");
  await at("choosing a hero leads to the story", "story");
  await ready();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.down("Enter");
    await wait(30);
  }
  let seen = await story();
  check("a held key neither reveals nor skips it", (await screens()) === "story" && seen.shown < seen.lines, seen);
  await page.keyboard.up("Enter");
  check("it names the first level and tells its three lines", seen.texts.includes("NIVEL 1") && seen.texts.includes("El Portón") && seen.lines === 3, seen);
  check("the music of the title goes on", seen.song === "title", seen.song);
  await tap("KeyM");
  check("M mutes without touching the story", (await page.evaluate<boolean>("window.bastionAudio.muted")) && (await story()).shown < 3, await story());
  await tap("KeyM");
  await tap("Space");
  check("the first key shows every line", (await readable()) && (await screens()) === "story", await story());
  await shot("prologue-1");
  await tap("Space");
  check("the second key starts the level", await playing(0), await screens());
  check("once", (await started()) === "select story play", null);

  // The pause starts over without the story.
  await tap("Escape");
  await reach("play* pause");
  await tap("ArrowUp", "ArrowUp", "Enter");
  await at("restarting from the pause goes straight to playing", "play");
  check("without the story", (await started()) === "pause play", null);

  await win();
  await at("the next stage tells its own story", "story");
  seen = await story();
  check("with its number, name and lines", seen.texts.includes("NIVEL 2") && seen.texts.includes("Segundo") && seen.lines === 2, seen);
  check("over its own backdrop", await page.evaluate<boolean>(scene("story", `s.children.list.some((c) => c.texture?.key === "suburb")`)), seen);
  await ready();
  check("its lines come by themselves", await readable().then(async (all) => all || waitFor(scene("story", "s.views.every((v) => v.alpha === 1)"))), await story());
  await shot("prologue-2");
  // Held past the start of the level, Escape must not open the pause.
  await page.keyboard.down("Escape");
  check("escape leaves the story", await playing(1), await screens());
  for (let i = 0; i < 6; i++) {
    await page.keyboard.down("Escape");
    await wait(40);
  }
  await page.keyboard.up("Escape");
  check("and does not pause the level while held", (await screens()) === "play", await screens());
  await started();

  await lose();
  await menu();
  await shot("game-over");
  await tap("Enter");
  check("continuing after a game over goes back to the same stage", await playing(1), await screens());
  check("without the story", (await started()) === "result play", null);

  // One ending each. The campaign is shortened to its last stage.
  await page.evaluate(`import("/src/core/stages.ts").then(({ STAGES }) => { STAGES.splice(0, 1); })`);
  await tap("Escape");
  await reach("play* pause");
  await tap("ArrowUp", "ArrowUp", "Enter");
  await reach("play");
  const endings = new Set<string>();
  for (const [i, hero] of ["sunrev", "magda", "sibila"].entries()) {
    if (i > 0) {
      // From the result of the hero before.
      await tap("ArrowDown", "Enter");
      await reach("select");
      await tap("ArrowRight", "Enter");
      await ready();
      await tap("Escape");
    }
    check(`${hero} plays`, (await playing(0)) && (await play("s.hero")) === hero, await play("s.hero"));
    await started();
    await win();
    await at(`${hero}: the last boss leads to the ending`, "play story");
    await ready();
    await page.mouse.click(640, 400);
    check(`${hero}: a click shows every line`, (await readable()) && (await screens()) === "play story", await story());
    seen = await story();
    check(`${hero}: the music is calm again`, seen.song === "title", seen.song);
    endings.add(seen.texts.join(" "));
    await shot(`ending-${hero}`);
    await page.mouse.click(640, 400);
    await at(`${hero}: then comes the result`, "play result");
    check(`${hero}: in that order`, (await started()) === "story result", null);
    await menu();
  }
  check("each hero has their own ending", endings.size === 3, [...endings]);

  await tap("Enter");
  await at("playing again after a victory tells the story", "story");
  check("of the first level", (await story()).texts.includes("NIVEL 1"), await story());
  await ready();
  await tap("Escape");
  check("and keeps the hero", (await playing(0)) && (await play("s.hero")) === "sibila", await play("s.hero"));

  // Every text of the campaign, also those of levels still to be built.
  const widest = await page.evaluate<number>(`Promise.all([import("/src/core/story.ts"), import("/src/systems/ui.ts")]).then(([{ PROLOGUES, ENDINGS }, { label }]) => {
    const s = window.bastion.scene.getScene("play");
    return Math.max(...[...PROLOGUES, ...Object.values(ENDINGS)].flat().map((line) => {
      const text = label(s, 0, 0, line), { width } = text;
      text.destroy();
      return width;
    }));
  })`);
  check("every line fits in the screen", widest > 300 && widest <= 620, widest);
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
