/**
 * The gargoyle, the rider and the spawn on a small borrowed map: each one warns, attacks, hurts, is dodged and
 * is beaten; the spawn splits; Sunrev copies, uses and summons each.
 * Usage: pnpm smoke:enemies [screenshot-dir]. Set CHROMIUM_PATH to use another browser build.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";

type Kind = "gargoyle" | "rider" | "spawn";
/** Tile of each enemy, more than a screen apart. The practice target is at tile 20. */
const TILES = { P: 5, T: 20, Y: 50, H: 80, Q: 115 };
const WIDTH = 140;
const WALL = 95;
const at = (tile: number) => (tile + 0.5) * 32;
const HOME: Record<Kind, number> = { gargoyle: at(TILES.Y), rider: at(TILES.H), spawn: at(TILES.Q) };
const row = (marks: Record<string, number>) =>
  Array.from({ length: WIDTH }, (_, x) => Object.entries(marks).find(([, tile]) => tile === x)?.[0] ?? ".").join("");
const map = [
  ...Array.from({ length: 7 }, () => row({})), row({ "#": WALL }), row({ "#": WALL }),
  row({ ...TILES, "#": WALL }), "#".repeat(WIDTH), "#".repeat(WIDTH),
];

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
  /** Reads the play scene as `s` and its battle as `b`. `one(kind)` is the enemy from the map. */
  const play = <T>(code: string) =>
    page.evaluate<T>(`(() => { const s = window.bastion.scene.getScene("play"), b = s.battle, one = (kind) => b?.enemies.find((e) => e.kind === kind); return ${code} })()`);
  const until = async (code: string, ms = 8000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(8)) if (await play<boolean>(code)) return true;
    return false;
  };
  const check = (name: string, ok: boolean, seen: unknown) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
    if (!ok) failures.push(`${name}: ${JSON.stringify(seen)}`);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `enemies-${name}.png`) });
  };
  const seen = () =>
    play(`({ hero: s.player.x, vitals: s.vitals, stored: s.abilities.stored, score: s.score, defeats: s.defeats,
      enemies: b.enemies.map((e) => ({ kind: e.kind, health: e.health, ...e.state })), shadows: b.shadows.map(({ body }) => body.state) })`);
  const begin = async (hero: string) => {
    await play("(b && (b.old = true), 0)");
    await page.evaluate(`(() => {
      const from = window.bastion.scene.getScene("title").scene;
      if (from.isActive("play")) window.bastion.scene.getScene("play").scene.restart({ hero: "${hero}" });
      else from.start("play", { hero: "${hero}" });
    })()`);
    await until(`b && !b.old && s.now > 0 && s.hero === "${hero}" && s.body.blocked.down`);
  };
  const immortal = () => play("(s.vitals = { ...s.vitals, invulnerableUntil: Infinity }, 0)");
  /** Puts the hero there and waits for the camera. */
  const stand = async (x: number) => {
    await play(`(s.body.reset(${x}, 320), 0)`);
    for (let last = NaN, now = await play<number>("s.cameras.main.scrollX"); now !== last; now = await play<number>("s.cameras.main.scrollX")) {
      last = now;
      await wait(60);
    }
  };
  /** The enemy at home and the hero at `dx` from it, healthy. The enemy waits until the camera is still. */
  const face = async (kind: Kind, dx: number, photo?: string) => {
    const home = (timer: number) => `one("${kind}").state = { ...one("${kind}").state, x: ${HOME[kind]}, mode: "idle", timer: ${timer} }`;
    // A spawn keeps walking while it waits, so nobody is hurt until everything is in place.
    await immortal();
    await play(`(${home(1e6)}, 0)`);
    await stand(HOME[kind] + dx);
    if (photo) await shot(photo);
    await play(`(${home(0)}, b.hostile.clearInside({ contains: () => true }), s.vitals = { ...s.vitals, invulnerableUntil: 0, health: s.vitals.maxHealth }, 0)`);
  };
  const mode = (kind: Kind, name: string) => until(`one("${kind}").state.mode === "${name}"`);
  const unhurt = "s.vitals.health === s.vitals.maxHealth";
  const flying = (side: "hostile" | "friendly", look: string, travelled = 20) =>
    `b.${side}.flying.some((f) => f.attack.look === "${look}" && f.travelled > ${travelled})`;

  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction(`window.bastion?.scene.isActive("title")`);
  await page.evaluate(`import("/src/core/stages.ts").then(({ STAGES }) => { STAGES[0] = { ...STAGES[0], map: ${JSON.stringify(map)} }; })`);

  // The slowest hero suffers and dodges each one.
  await begin("magda");
  check("the map brings the three of them", await play<boolean>("b.enemies.map((e) => e.kind).sort().join() === 'gargoyle,rider,spawn'"), await seen());

  await face("gargoyle", 200);
  check("the gargoyle turns to the player and warns by charging", (await mode("gargoyle", "windup")) && (await play<boolean>("one('gargoyle').state.facing === 1 && one('gargoyle').view.frame.name == 1")), await seen());
  await shot("gargoyle-warning");
  check("it shoots an orb", await until(flying("hostile", "orb")), await seen());
  await shot("gargoyle-shot");
  check("the orb hurts whoever does not move", await until(`!(${unhurt})`), await seen());
  await until("one('gargoyle').view.frame.name == 3");
  await shot("gargoyle-resting");
  await face("gargoyle", -200);
  check("it also turns to the other side", (await mode("gargoyle", "windup")) && (await play<boolean>("one('gargoyle').state.facing === -1")), await seen());
  await until("b.hostile.flying.some(({ view }) => Math.abs(view.x - s.player.x) < 95)");
  await page.keyboard.down("Space");
  await until("b.hostile.flying.some(({ view }) => Math.abs(view.x - s.player.x) < 14)", 1500);
  await shot("gargoyle-dodged");
  // Before the next shot.
  const over = await until("b.hostile.flying.some(({ view }) => view.x < s.player.x - 40)", 1500);
  await page.keyboard.up("Space");
  check("a jump dodges the orb", over && (await play<boolean>(unhurt)), await seen());
  check("it never leaves its base", await play<boolean>(`one("gargoyle").state.x === ${HOME.gargoyle} && one("gargoyle").state.y === 320`), await seen());

  await face("rider", -250, "rider-standing");
  check("the rider warns by lowering the spear", (await mode("rider", "windup")) && (await play<boolean>("one('rider').view.frame.name == 3")), await seen());
  await shot("rider-warning");
  check("it gallops", (await mode("rider", "attack")) && (await until("s.player.x - one('rider').x > -170")), await seen());
  await shot("rider-gallop");
  check("it hurts whoever does not move", await until(`!(${unhurt})`), await seen());
  await shot("rider-hit");
  check("it does not stop at the player", await until("one('rider').x < s.player.x - 120"), await seen());
  await until("one('rider').state.mode === 'recover'");
  await shot("rider-braking");
  check("it turns around and comes back", (await until("one('rider').state.mode === 'attack' && one('rider').state.facing === 1")) && (await until("one('rider').x > s.player.x + 60")), await seen());

  await face("rider", -250);
  await mode("rider", "attack");
  await until("one('rider').x - s.player.x < 118");
  await page.keyboard.down("Space");
  await until("Math.abs(one('rider').x - s.player.x) < 16", 1500);
  await shot("rider-dodged");
  const passed = await until("one('rider').x < s.player.x - 60");
  await until("s.body.blocked.down");
  await page.keyboard.up("Space");
  check("the slowest hero jumps over it", passed && (await play<boolean>(unhurt)), await seen());

  // The wall is closer to the player than the usual run past them.
  await immortal();
  await stand(at(WALL) - 60);
  await play(`((e) => { e.state = { ...e.state, x: ${at(WALL) - 300}, mode: "idle", timer: 0 }; return 0; })(one("rider"))`);
  await mode("rider", "attack");
  check("it brakes at a wall", (await mode("rider", "recover")) && (await play<boolean>(`one("rider").x < ${WALL * 32} && one("rider").x > ${WALL * 32 - 40}`)), await seen());
  await shot("rider-wall");

  await face("spawn", 160);
  await until("one('spawn').state.moved !== 0");
  await shot("spawn-walking");
  check("the spawn walks to the player and raises its arm", (await mode("spawn", "windup")) && (await play<boolean>("one('spawn').view.frame.name == 3")), await seen());
  await shot("spawn-warning");
  check("it swings", await until(flying("hostile", "swipe", 5)), await seen());
  await shot("spawn-swing");
  check("the arm hurts whoever does not move", await until(`!(${unhurt})`), await seen());
  await face("spawn", 60);
  await mode("spawn", "windup");
  await page.keyboard.down("ArrowRight");
  const swung = await until("b.hostile.count > 0");
  const gone = await until("b.hostile.count === 0");
  await page.keyboard.up("ArrowRight");
  check("stepping back dodges the arm", swung && gone && (await play<boolean>(unhurt)), await seen());

  // Beaten with real shots, and split by the grenade.
  for (const kind of ["gargoyle", "rider"] as const) {
    await face(kind, -200);
    await immortal();
    await page.keyboard.press("ArrowRight", { delay: 30 });
    await page.keyboard.down("KeyJ");
    const beaten = await until(`!one("${kind}").alive || (s.facing = one("${kind}").x < s.player.x ? -1 : 1, false)`, 12_000);
    await page.keyboard.up("KeyJ");
    check(`Magda beats the ${kind} with her own weapon`, beaten, await seen());
    await shot(`${kind}-beaten`);
  }
  const whole = "one('spawn')";
  const halves = "b.enemies.filter((e) => e.state.half)";
  await face("spawn", -110);
  await immortal();
  const before = await play<{ score: number; defeats: number }>("({ score: s.score, defeats: s.defeats })");
  await page.keyboard.press("KeyL", { delay: 60 });
  check("the grenade splits the spawn in two", (await until(`!${whole}.alive`)) && (await until(`${halves}.length === 2`)), await seen());
  await shot("spawn-split");
  await until("b.fires.length === 0");
  check("the halves survive the grenade that split it", await play<boolean>(`${halves}.every((e) => e.health === 5)`), await seen());
  await until(`${halves}.every((e) => !e.hidden && e.state.moved !== 0)`);
  await shot("spawn-halves");
  await play("(s.vitals = { ...s.vitals, invulnerableUntil: 0, health: s.vitals.maxHealth }, 0)");
  check("the halves warn and hurt", (await until(`${halves}.some((e) => e.state.mode === "windup")`)) && (await until(`!(${unhurt})`)), await seen());
  await shot("spawn-half-warning");
  await immortal();
  await page.keyboard.down("KeyJ");
  const cleared = await until(`${halves}.every((e) => !e.alive) || (s.facing = ${halves}.find((e) => e.alive).x < s.player.x ? -1 : 1, false)`, 12_000);
  await page.keyboard.up("KeyJ");
  await wait(200);
  const after = await play<{ score: number; defeats: number }>("({ score: s.score, defeats: s.defeats })");
  check("both halves can be beaten and do not split again", cleared && (await play<boolean>(`${halves}.length === 2`)), await seen());
  check("the whole spawn counts once", after.score === before.score + 300 && after.defeats === before.defeats + 1, { before, after });

  // What Sunrev takes from each one.
  const copies = { gargoyle: ["CAÑÓN", "orb"], rider: ["GALOPE", "ride"], spawn: ["ZARPAZO", "swipe"] } as const;
  const dummy = "b.dummies[0]";
  for (const kind of ["gargoyle", "rider", "spawn"] as const) {
    const [name, look] = copies[kind];
    await begin("sunrev");
    await face(kind, -70);
    await immortal();
    await page.keyboard.press("ArrowRight", { delay: 20 });
    if (kind === "spawn") await play(`(${whole}.health = 1, s.arsenal = { special: "laser", usingSpecial: true }, 0)`);
    await page.keyboard.down("KeyJ");
    const beaten = await until(`!one("${kind}").alive || (s.facing = one("${kind}").x < s.player.x ? -1 : 1, false)`, 12_000);
    await page.keyboard.up("KeyJ");
    check(`Sunrev beats the ${kind} and copies it`, beaten && (await until(`s.abilities.stored === "${kind}" && s.abilities.report("sunrev", s.now).name === "${name}"`, 500)), await seen());
    if (kind === "spawn") {
      await until("s.projectiles.count === 0");
      check("a shot that goes through does not hurt the halves too", await play<boolean>(`${halves}.length === 2 && ${halves}.every((e) => e.health === 5)`), await seen());
    }

    await stand(at(TILES.T) - 80);
    await page.keyboard.press("ArrowRight", { delay: 20 });
    await play(`(${dummy}.health = 20, 0)`);
    await page.keyboard.press("KeyL", { delay: 60 });
    check(`a tap uses ${name}`, await until(flying("friendly", look, 5)), await seen());
    await shot(`sunrev-${kind}`);
    check(`${name} hurts what is ahead`, await until(`${dummy}.health < 20`, 2000), await play(`${dummy}.health`));

    // Far from the target first: it only keeps him company.
    await until("b.friendly.count === 0");
    const far = at(TILES.T) - 300;
    await stand(far);
    await play(`(s.abilities.readyAt = 0, ${dummy}.health = 20, 0)`);
    await page.keyboard.down("KeyL");
    const summoned = await until("b.shadows.length === 1");
    await page.keyboard.up("KeyL");
    await play("(b.shadows[0].leftMs = 1e6, 0)");
    check(`holding summons the ${kind} beside him`, summoned && (await until("Math.abs(b.shadows[0].body.x - s.player.x + 44) < 2")), await seen());
    if (kind === "gargoyle") check("the gargoyle floats", await until("b.shadows[0].body.state.y === 280"), await seen());
    else {
      await wait(600);
      check(`the summoned ${kind} ignores someone far away`, await play<boolean>("b.shadows[0].body.state.mode === 'idle' && Math.abs(b.shadows[0].body.x - s.player.x) < 70"), await seen());
    }
    await shot(`shadow-${kind}`);
    await play(`(s.body.reset(${at(TILES.T) - 60}, 320), 0)`);
    check(`the summoned ${kind} fights someone near`, await until(`${dummy}.health < 20`, 6000), await seen());
    await shot(`shadow-${kind}-attack`);
    check(`the summoned ${kind} returns to him`, await until("b.shadows[0].body.state.mode === 'idle' && Math.abs(b.shadows[0].body.x - s.player.x + 44) < 2"), await seen());
    const present = await play<number>("b.enemies.length");
    await play("(b.shadows[0].leftMs = 1, 0)");
    check(`the ${kind} shadow leaves nothing behind`, (await until("b.shadows.length === 0")) && (await play<number>("b.enemies.length")) === present, await seen());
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
