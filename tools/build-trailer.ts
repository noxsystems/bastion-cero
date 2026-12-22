/**
 * Records the trailer and the pictures of the README. A script plays each scene, one frame at a time, so the video is
 * smooth on any machine, and the sound is computed apart with the same clock.
 * Usage: pnpm trailer:build [clip number...]. With numbers it only leaves a draft of those clips in /tmp.
 * Needs ffmpeg. Set CHROMIUM_PATH to use another browser build.
 */
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import type { Hero } from "../src/core/weapons.ts";

const FPS = 60;
const OUTPUT = "public/media";
const URL_TEXT = "noxsystems.github.io/bastion-cero";

interface Clip {
  readonly seconds: number;
  /** Position in the campaign, from 0. Without it, the title. */
  readonly stage?: number;
  readonly hero?: Hero;
  readonly partner?: Hero;
  /** Column of the map where it begins, the room of the boss, or the hollow wall. */
  readonly from?: number | "boss" | "secret";
  readonly weapon?: "spread" | "laser" | "flame" | "rocket";
  readonly caption?: string;
  readonly song?: string;
  /** Second when each hero uses the ability. */
  readonly ability?: number;
  /** Name and second of the picture kept for the README. */
  readonly picture?: readonly [string, number];
  /** Part of its health the boss begins with. */
  readonly health?: number;
}

const CLIPS: readonly Clip[] = [
  { seconds: 3.5, song: "title", picture: ["title", 2] },
  { seconds: 4, stage: 0, hero: "magda", from: 28, weapon: "spread", caption: "Diez niveles", song: "castle" },
  { seconds: 3, stage: 1, hero: "sunrev", from: 42 },
  { seconds: 3, stage: 2, hero: "sibila", from: 40, ability: 1 },
  { seconds: 3, stage: 4, hero: "magda", from: 44, weapon: "rocket", ability: 1.6 },
  { seconds: 3, stage: 5, hero: "sibila", from: 22, weapon: "laser" },
  { seconds: 3, stage: 6, hero: "sunrev", from: 42, weapon: "flame" },
  { seconds: 3, stage: 8, hero: "magda", from: 21, weapon: "spread", picture: ["observatory", 0.9] },
  { seconds: 3, stage: 2, hero: "magda", from: "boss", weapon: "rocket", caption: "Diez jefes", song: "boss" },
  { seconds: 2.5, stage: 3, hero: "sunrev", from: "boss", weapon: "laser" },
  { seconds: 2.5, stage: 5, hero: "sibila", from: "boss", weapon: "spread", picture: ["frost", 1.6] },
  { seconds: 2.5, stage: 6, hero: "magda", from: "boss", weapon: "laser" },
  { seconds: 2.5, stage: 7, hero: "sunrev", from: "boss", weapon: "rocket", health: 0.4 },
  { seconds: 2.5, stage: 8, hero: "sibila", from: "boss", weapon: "laser" },
  { seconds: 5, stage: 0, hero: "sunrev", partner: "magda", from: "boss", weapon: "spread", caption: "De a dos", ability: 2.6, picture: ["together", 1.8] },
  { seconds: 2.5, stage: 0, hero: "magda", from: "secret", caption: "Un secreto en cada nivel" },
  { seconds: 6, stage: 9, hero: "sibila", from: "boss", weapon: "laser", caption: "Que nadie muera", song: "king", health: 0.6, ability: 3.4, picture: ["king", 2] },
  { seconds: 4, caption: URL_TEXT, song: "title" },
];

/** Runs in the page: the clock, the sound and whoever plays. */
const DIRECTOR = `
(() => {
  let clock = 0;
  performance.now = () => clock * 1000;
  const director = (window.director = { context: undefined });
  const seconds = ${CLIPS.reduce((sum, clip) => sum + clip.seconds, 0) + 1};
  window.AudioContext = function () {
    const context = new OfflineAudioContext(2, seconds * 44100, 44100);
    Object.defineProperties(context, { currentTime: { get: () => clock }, state: { get: () => "running" } });
    return (director.context = context);
  };
  // Cutting a song would also silence what it already played, since nothing has been computed yet.
  GainNode.prototype.disconnect = function () { this.gain.setValueAtTime(0, clock); };

  const held = new Set();
  const NUMBERS = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Space: 32, KeyJ: 74, KeyK: 75, KeyL: 76, KeyA: 65, KeyD: 68, KeyW: 87, KeyF: 70, KeyG: 71, KeyH: 72 };
  const press = (code, on) => {
    if (held.has(code) === on) return;
    if (on) held.add(code); else held.delete(code);
    window.dispatchEvent(Object.defineProperty(new KeyboardEvent(on ? "keydown" : "keyup", { code }), "keyCode", { value: NUMBERS[code] }));
  };
  const KEYS = {
    solo: { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", jump: "Space", shoot: "KeyJ", ability: "KeyL" },
    first: { left: "KeyA", right: "KeyD", up: "KeyW", jump: "KeyG", shoot: "KeyF", ability: "KeyH" },
    second: { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", jump: "KeyK", shoot: "KeyJ", ability: "KeyL" },
  };
  let time = 0, clip, frame = 0;
  const game = () => window.bastion;
  const step = () => game().loop.step((time += 1000 / ${FPS}));
  const scene = () => game().scene.getScene("play");

  /** Runs to the right over whatever is in the way, or dances in front of the boss. */
  function act(player, keys, at, order) {
    const s = scene(), { x, y } = player.shape, boss = s.battle.duels.find((duel) => duel.awake);
    const grounded = player.body.blocked.down;
    const want = { left: false, right: false, up: false, jump: false, shoot: true, ability: false };
    if (clip.from === "secret") {
      // The hollow side of that wall looks to the right.
      want.left = at > 0.5;
      want.shoot = at > 0.9;
    } else if (boss) {
      const goal = boss.x - 200 - order * 70 + Math.sin(at * 2.2 + order * 2) * 60;
      const limit = Math.max(boss.arena.left + 40, goal);
      want.right = x < limit - 14;
      want.left = x > limit + 14 && x < boss.x;
      if (!want.left && !want.right && player.facing < 0) want.right = true;
      want.jump = (at + order * 0.7) % 1.5 < 0.45;
    } else {
      want.right = true;
      const wall = s.level.solid(x + 34, y - 8);
      const gap = !s.level.supports(x + 26, y + 6) && !s.level.supports(x + 26, y + 40);
      const spikes = s.level.spikes(x + 38, y - 4);
      want.jump = grounded ? wall || gap || spikes : player.body.velocity.y < 0;
      want.up = s.battle.enemies.some((e) => e.alive && e.x > x + 40 && e.x < x + 200 && e.y < y - 110);
    }
    want.ability = clip.ability !== undefined && at >= clip.ability && at < clip.ability + 0.1;
    for (const [name, on] of Object.entries(want)) press(keys[name], on);
  }

  Object.assign(director, {
    clock: () => clock,
    async open(next) {
      clip = next;
      frame = 0;
      for (const code of [...held]) press(code, false);
      const { scene: scenes } = game(), audio = window.bastionAudio;
      const { startRun } = await import("/src/core/run.ts");
      audio.muted = true;
      const title = scenes.getScene("title"), play = scenes.getScene("play");
      for (const other of scenes.getScenes(true)) scenes.stop(other);
      const old = play.battle;
      if (clip.stage === undefined) title.scene.start("title");
      else {
        play.upcoming = startRun(clip.stage);
        title.scene.start("play", { hero: clip.hero, partner: clip.partner });
      }
      const ready = () => (clip.stage === undefined ? scenes.isActive("title") : scenes.isActive("play") && play.battle !== old && play.now > 0);
      for (let i = 0; i < 2000 && !ready(); i++) { step(); await new Promise((done) => setTimeout(done, 5)); }
      if (!ready()) throw new Error("The scene did not start");
      if (clip.stage !== undefined) {
        const { boss } = play.battle;
        for (const player of play.players) {
          // Nobody is hurt in a trailer.
          player.target.damage = () => {};
          if (clip.weapon) player.arsenal = { ...player.arsenal, ...(await import("/src/core/arsenal.ts")).pickUp(clip.weapon) };
          if (clip.from === "secret") {
            const [stone] = play.level.find("$");
            player.body.reset(stone.x + 110, stone.y - 2);
            player.facing = -1;
          } else if (clip.from !== "boss") player.body.reset(clip.from * 32 + 16, 320);
        }
        if (clip.from === "secret" || clip.from === "boss") {
          for (const enemy of play.battle.enemies) { enemy.health = 0; enemy.destroy(); play.battle.defeated.add(enemy); }
          play.battle.ambushes.length = 0;
          if (play.battle.nemesis) play.battle.nemesis.state = { ...play.battle.nemesis.state, mode: "defeated" };
        }
        if (clip.from === "boss") {
          play.players.forEach((player, i) => player.body.reset(boss.arena.left + 170 - i * 60, boss.arena.floor - 2));
          if (clip.health) boss.damage(boss.state.health * boss.toughness * (1 - clip.health));
        }
      }
      // The banner of the stage leaves and the camera arrives.
      for (let i = 0; i < 130; i++) step();
      const texts = (clip.stage === undefined ? title : play).children.list.filter((o) => o.type === "Text");
      if (clip.caption || clip.from === "boss") for (const o of texts) if (/^(Nivel \\d|Flechas para)/.test(o.text)) o.setVisible(false);
      audio.muted = false;
      if (!audio.context) audio.start();
      if (clip.song) { audio.wanted = clip.song; audio.playSong = () => {}; audio.begin(); }
      if (clip.caption) {
        const { heading } = await import("/src/systems/ui.ts");
        const last = clip.stage === undefined;
        const view = heading(last ? title : play, 320, last ? 176 : 84, clip.caption, last ? 24 : 48);
        if (last) title.menu.labels.concat(title.menu.ring).forEach((o) => o.setAlpha(0));
        else play.tweens.add({ targets: view, alpha: 0, delay: 1500, duration: 400 });
      }
    },
    /** One frame: its picture. */
    shoot() {
      const at = frame++ / ${FPS};
      clock += 1 / ${FPS};
      if (clip.stage !== undefined) {
        const s = scene();
        s.players.forEach((player, i) => {
          player.vitals = { ...player.vitals, health: player.vitals.maxHealth, invulnerableUntil: 0 };
          act(player, clip.partner ? (i ? KEYS.second : KEYS.first) : KEYS.solo, at, i);
        });
      }
      window.bastionAudio.book();
      step();
      return game().canvas.toDataURL("image/jpeg", 0.93).slice(23);
    },
    async sound() {
      const buffer = await director.context.startRendering();
      const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
      const samples = new Int16Array(left.length * 2);
      for (let i = 0; i < left.length; i++) for (const [side, data] of [left, right].entries()) samples[i * 2 + side] = Math.max(-1, Math.min(1, data[i])) * 32767;
      const bytes = new Uint8Array(samples.buffer);
      let text = "";
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    },
  });
})();
`;

const wanted = process.argv.slice(2).map(Number);
const unknown = process.argv.slice(2).filter((text) => !CLIPS[Number(text) - 1]);
if (unknown.length > 0) {
  console.error(`There is no clip ${unknown.join(", ")}. They go from 1 to ${CLIPS.length}.`);
  process.exit(1);
}
const draft = wanted.length > 0;
const chosen = CLIPS.map((clip, i) => ({ clip, number: i + 1 })).filter(({ number }) => !draft || wanted.includes(number));
const work = await mkdtemp(join(tmpdir(), "trailer-"));
process.env.VITE_ZOOM = "2";
const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (error) => console.error("page error:", error.message));
  await page.goto(server.resolvedUrls?.local[0] ?? "");
  await page.waitForFunction(`window.bastion?.scene.isActive("title")`);
  await page.evaluate("window.bastion.loop.raf.stop()");
  await page.evaluate(DIRECTOR);

  const silent = join(work, "silent.mp4");
  const encoder = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(FPS), "-i", "-", "-c:v", "libx264", "-threads", "4", "-preset", "slow", "-crf", "22", "-pix_fmt", "yuv420p", silent], { stdio: ["pipe", "inherit", "inherit"] });
  const finished = once(encoder, "close");
  if (!draft) await mkdir(OUTPUT, { recursive: true });
  for (const { clip, number } of chosen) {
    await page.evaluate(`window.director.open(${JSON.stringify(clip)})`);
    for (let frame = 0; frame < clip.seconds * FPS; frame++) {
      const picture = Buffer.from(await page.evaluate<string>("window.director.shoot()"), "base64");
      if (!encoder.stdin.write(picture)) await once(encoder.stdin, "drain");
      if (!draft && clip.picture && frame === Math.round(clip.picture[1] * FPS)) await writeFile(join(OUTPUT, `${clip.picture[0]}.jpg`), picture);
    }
    console.log(`clip ${number} of ${CLIPS.length}`);
  }
  encoder.stdin.end();
  await finished;
  const samples = join(work, "sound.pcm");
  await writeFile(samples, Buffer.from(await page.evaluate<string>("window.director.sound()"), "base64"));
  const seconds = chosen.reduce((sum, { clip }) => sum + clip.seconds, 0);
  const video = draft ? join(work, "draft.mp4") : join(OUTPUT, "trailer.mp4");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", silent, "-f", "s16le", "-ar", "44100", "-ac", "2", "-i", samples, "-af", `loudnorm=I=-16:TP=-1.5,afade=t=out:st=${seconds - 1.5}:d=1.5`, "-ar", "44100", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-t", String(seconds), "-movflags", "+faststart", video]);
  if (!draft) {
    // The bosses, for the README. GitHub shows no video there.
    const [first, last] = [CLIPS.findIndex(({ from }) => from === "boss"), CLIPS.findIndex(({ partner }) => partner)];
    const length = (clips: readonly Clip[]) => clips.reduce((sum, clip) => sum + clip.seconds, 0);
    const palette = "fps=10,scale=480:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none";
    execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(length(CLIPS.slice(0, first))), "-t", String(length(CLIPS.slice(first, last)) - 0.1), "-i", video, "-vf", palette, join(OUTPUT, "bosses.gif")]);
  }
  console.log(video);
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
