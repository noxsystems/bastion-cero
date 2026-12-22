import { frequency, notesOf, SONGS, type Note, type SongName } from "../core/songs.ts";
import { SOUNDS, type SoundName, type Voice } from "../core/sounds.ts";
import { VOLUME_STEPS, type Settings } from "../core/settings.ts";
import { loadMuted, loadSettings, saveMuted, saveSettings } from "./Records.ts";

const LEVELS = { master: 0.7, music: 0.34, effects: 0.9 };
/** Notes are booked ahead, so a slow frame never breaks the rhythm. */
const LOOKAHEAD_S = 0.2;
const TICK_MS = 60;
/** The same sound again this soon only adds noise. */
const REPEAT_MS = 45;

interface Playing {
  readonly name: SongName;
  readonly stepSeconds: number;
  readonly length: number;
  readonly steps: ReadonlyMap<number, readonly { note: Note; track: Track }[]>;
  next: number;
  at: number;
}

type Track = "lead" | "arpeggio" | "bass" | "drums";
const TRACKS: Record<Track, { wave: OscillatorType; gain: number }> = {
  lead: { wave: "square", gain: 0.2 },
  arpeggio: { wave: "square", gain: 0.055 },
  bass: { wave: "triangle", gain: 0.42 },
  drums: { wave: "square", gain: 0.3 },
};

/** Synthesizes every sound: the game carries no audio files. */
class GameAudio {
  muted = loadMuted();
  /** Sounds asked for so far, for the browser checks. */
  readonly played: SoundName[] = [];
  private context: AudioContext | undefined;
  private master!: GainNode;
  private music!: GainNode;
  private effects!: GainNode;
  /** Notes of the current song only, so they can be cut together. */
  private notes: GainNode | undefined;
  private noise!: AudioBuffer;
  private quiet = false;
  private song: Playing | undefined;
  private wanted: SongName | undefined;
  private readonly lastAt = new Map<SoundName, number>();

  constructor() {
    // Browsers only allow sound after the player touches something, and phones once the finger lifts.
    for (const event of ["keydown", "pointerdown", "pointerup", "touchend"]) window.addEventListener(event, () => this.start());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void this.context?.suspend();
      else void this.context?.resume();
    });
  }

  get songName(): SongName | undefined {
    return this.wanted;
  }

  play(name: SoundName): void {
    const now = performance.now();
    if (now - (this.lastAt.get(name) ?? -Infinity) < REPEAT_MS) return;
    this.lastAt.set(name, now);
    if (import.meta.env.DEV) this.played.push(name);
    if (!this.context || this.muted) return;
    for (const voice of SOUNDS[name]) this.voice(voice, this.context.currentTime + ((voice as Voice).delay ?? 0) / 1000);
  }

  /** Changes the song, or stops it. Asking for the current one does nothing. */
  playSong(name: SongName | undefined): void {
    if (name === this.wanted) return;
    this.wanted = name;
    this.begin();
  }

  /** Softer while the game is paused. */
  duck(quiet: boolean): void {
    this.quiet = quiet;
    this.level();
  }

  /** Saves the settings and lets the new volumes be heard at once. */
  apply(settings: Settings): void {
    saveSettings(settings);
    this.level();
  }

  private level(): void {
    if (!this.context) return;
    const { music, effects } = this.volumes();
    this.music.gain.setTargetAtTime(music, this.context.currentTime, 0.05);
    this.effects.gain.setTargetAtTime(effects, this.context.currentTime, 0.05);
  }

  private volumes(): { music: number; effects: number } {
    const { music, effects } = loadSettings();
    return { music: (LEVELS.music * music * (this.quiet ? 0.35 : 1)) / VOLUME_STEPS, effects: (LEVELS.effects * effects) / VOLUME_STEPS };
  }

  toggle(): void {
    this.muted = !this.muted;
    saveMuted(this.muted);
    if (this.context) this.master.gain.setTargetAtTime(this.muted ? 0 : LEVELS.master, this.context.currentTime, 0.01);
  }

  private start(): void {
    if (this.context) {
      if (this.context.state !== "running") void this.context.resume();
      return;
    }
    if (typeof AudioContext === "undefined") return;
    const context = new AudioContext();
    this.context = context;
    const bus = (level: number, to: AudioNode) => {
      const gain = context.createGain();
      gain.gain.value = level;
      gain.connect(to);
      return gain;
    };
    const limiter = context.createDynamicsCompressor();
    limiter.connect(context.destination);
    this.master = bus(this.muted ? 0 : LEVELS.master, limiter);
    const { music, effects } = this.volumes();
    this.music = bus(music, this.master);
    this.effects = bus(effects, this.master);
    this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.begin();
    window.setInterval(() => this.book(), TICK_MS);
  }

  private begin(): void {
    this.song = undefined;
    this.notes?.disconnect();
    this.notes = undefined;
    if (!this.context || !this.wanted) return;
    this.notes = this.context.createGain();
    this.notes.connect(this.music);
    const song = SONGS[this.wanted];
    const steps = new Map<number, { note: Note; track: Track }[]>();
    for (const track of ["lead", "arpeggio", "bass", "drums"] as const)
      for (const note of notesOf(song[track])) steps.set(note.step, [...(steps.get(note.step) ?? []), { note, track }]);
    this.song = {
      name: this.wanted, stepSeconds: 60 / song.bpm / 4, length: song.lead.split(/\s+/).length,
      steps, next: 0, at: this.context.currentTime + 0.05,
    };
  }

  private book(): void {
    const { context, song } = this;
    if (!context || !song || context.state !== "running") return;
    // After a long sleep it goes on from now instead of catching up.
    if (song.at < context.currentTime - 0.5) song.at = context.currentTime;
    while (song.at < context.currentTime + LOOKAHEAD_S) {
      for (const { note, track } of song.steps.get(song.next) ?? []) {
        if (track === "drums") this.drum(note.name, song.at);
        else this.tone(track, frequency(note.name), note.steps * song.stepSeconds, song.at);
      }
      song.next = (song.next + 1) % song.length;
      song.at += song.stepSeconds;
    }
  }

  private tone(track: Track, pitch: number, seconds: number, at: number): void {
    const { wave, gain } = TRACKS[track];
    this.sound(this.oscillator(wave, pitch, pitch, at, seconds), gain, at, seconds, this.notes);
  }

  private drum(name: string, at: number): void {
    const { gain } = TRACKS.drums;
    if (name === "K") this.sound(this.oscillator("triangle", 150, 42, at, 0.12), gain * 2.4, at, 0.12, this.notes);
    else this.sound(this.hiss(name === "S" ? 1900 : 7000, name === "S" ? 900 : 7000, at, 0.1), gain * (name === "S" ? 1 : 0.3), at, name === "S" ? 0.1 : 0.03, this.notes);
  }

  private voice({ wave, from, to, ms, gain }: Voice, at: number): void {
    const seconds = ms / 1000;
    const source = wave === "noise" ? this.hiss(from, to, at, seconds) : this.oscillator(wave, from, to, at, seconds);
    this.sound(source, gain, at, seconds, this.effects);
  }

  private oscillator(wave: OscillatorType, from: number, to: number, at: number, seconds: number): AudioNode {
    const oscillator = this.running().createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + seconds);
    oscillator.start(at);
    oscillator.stop(at + seconds + 0.05);
    return oscillator;
  }

  private hiss(from: number, to: number, at: number, seconds: number): AudioNode {
    const context = this.running();
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
    source.connect(filter);
    source.start(at);
    source.stop(at + seconds + 0.05);
    return filter;
  }

  private sound(source: AudioNode, level: number, at: number, seconds: number, to: AudioNode | undefined): void {
    if (!to) return;
    const gain = this.running().createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.004);
    gain.gain.setValueAtTime(level, at + seconds * 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(gain);
    gain.connect(to);
  }

  private running(): AudioContext {
    if (!this.context) throw new Error("The sound has not started");
    return this.context;
  }
}

export const audio = new GameAudio();
