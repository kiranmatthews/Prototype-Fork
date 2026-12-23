import { sfx } from '../audio';
import { VOICE, type Mouth, type SayOptions } from './types';

// ONE VOICE, NEVER PART OF THE SIMULATION. The coach asks for lines on the render clock. Nothing here reads or
// writes player state, and a line that cannot be heard (muted, blocked, failed) is still shown and still ends.
//
// WHAT HE HAS BEGUN TO SAY HE SAYS TO THE END. Nothing cuts in on him, not even he himself: the next line waits, and if
// its moment has passed by then it is not said at all. It is up to his head (brain.ts) not to begin what is in the way.

/** One recording. `file` is null when there is nothing to hear: the line then lasts as long as it takes to read. */
export interface Clip { file: string | null; seconds: number }

interface Item { id: string; opts: SayOptions; priority: number; ttl: number; age: number }
interface Playing extends Item { clip: Clip; offset: number; from: number; source: AudioBufferSourceNode | null; gain: GainNode | null }

/** The breath between two lines. */
export const GAP = .3;
const FADE = .03, BREAK = .12, REWIND = .35, QUEUE = 2, DECODED_SECONDS = 60;
/** Seconds a line waits for its recording, but never more than this share of the time it has: then it is shown without a sound. */
const LATE = .8, PATIENCE = .6;
/** Seconds he keeps his very first words back for a browser that lets a page sound only once it has been touched: from the first touch on, or so many times longer for somebody who only looks. */
const UNTOUCHED = 2.5, LOOKING = 8;
/** Seconds before a recording that could not be fetched is tried again. */
const RETRY = 8;
const DUCK = { effects: .5, music: .35, attack: .07, release: .4 };

export class CoachVoice implements Mouth {
  private queue: Item[] = [];
  private playing: Playing | null = null;
  private clock = 0;
  private freeAt = 0;
  private endedAt = 0;
  private paused = false;
  private ducked = false;
  private disposed = false;
  /** He may begin: there is sound, or none is to be had. */
  private begun = false;
  private held = 0;
  private readonly said = new Map<string, number>();
  private readonly bytes = new Map<string, Promise<ArrayBuffer | null>>();
  private readonly decoded = new Map<string, AudioBuffer>();
  private readonly decoding = new Set<string>();
  /** When a recording failed to come. */
  private readonly failed = new Map<string, number>();
  private readonly abort = new AbortController();

  constructor(
    /** The recording for the device in the player's hands; asked again each time a line starts. */
    private readonly clip: (id: string) => Clip,
    private readonly base: string,
    /** The line being said, or null when the friend stops talking. */
    private readonly heard: (id: string | null) => void,
  ) {}

  get speaking(): string | null { return this.playing?.id ?? null; }
  get busy(): boolean { return !!this.playing || this.queue.length > 0; }
  /** Seconds of silence so far: what a nudge or a joke should wait for. */
  get quietFor(): number { return this.busy ? 0 : this.clock - this.endedAt; }
  /** Seconds until he could begin something new. */
  get left(): number {
    const now = this.playing, rest = now ? Math.max(0, now.clip.seconds - this.at(now)) + GAP : Math.max(0, this.freeAt - this.clock);
    return this.queue.reduce((sum, item) => sum + this.clip(item.id).seconds + GAP, rest);
  }

  takes(id: string): number { return this.clip(id).seconds; }

  /** Ask for one line. True if it is being said or is waiting its turn. */
  say(id: string, opts: SayOptions = {}): boolean {
    if (this.disposed) return false;
    const { cooldown = 0, priority = VOICE.teach, ttl = 4 } = opts;
    if (this.playing?.id === id || this.queue.some(item => item.id === id)) return false;
    if (this.clock - (this.said.get(id) ?? -Infinity) < cooldown) return false;
    const item: Item = { id, opts, priority, ttl, age: 0 };
    this.queue.push(item);
    // The queue is short on purpose. The least important, then the oldest, goes.
    while (this.queue.length > QUEUE) {
      const worst = this.queue.reduce((a, b) => b.priority < a.priority ? b : a);
      this.drop(worst);
      if (worst === item) return false;
    }
    void this.decode(id);
    return true;
  }

  /** Every rendered frame, paused or not. `looking`: nobody has touched anything yet. */
  update(dt: number, paused: boolean, looking = false): void {
    if (this.disposed) return;
    if (paused !== this.paused) { this.paused = paused; if (paused) this.hold(); else this.carryOn(); }
    if (paused) return;
    const step = Math.min(dt, .1);
    this.clock += step;
    if (!this.begun) { const out = sfx.voice; this.held += looking ? step / LOOKING : step; this.begun = !out || out.volume <= 0 || out.ctx.state === 'running' || this.held > UNTOUCHED; if (!this.begun) return; }
    for (const item of [...this.queue]) {
      item.age += step;
      if (item.age > item.ttl + .05 || item.opts.still?.() === false) this.drop(item);
    }
    const now = this.playing;
    if (now) {
      const out = sfx.voice;
      // An interrupted context (a phone call, a closed lid) must not hold the queue: go on in captions.
      if (now.source && out?.ctx.state !== 'running') { now.offset = this.at(now); this.silence(now); }
      if (!now.source) now.offset += step;
      if (this.at(now) >= now.clip.seconds) { this.release(now); this.freeAt = this.clock + GAP; now.opts.done?.('finished'); }
    } else if (this.queue.length) {
      // (His very first words are the ones he thought of first: hello comes before what to do.)
      const next = this.said.size ? this.queue.reduce((a, b) => b.priority > a.priority ? b : a) : this.queue[0];
      // A breath between two thoughts; none before a word that is wanted this instant.
      if ((this.clock >= this.freeAt || next.priority >= VOICE.live) && this.ready(next)) { this.queue.splice(this.queue.indexOf(next), 1); this.start(next); }
    }
    // Hold the duck across the short breath between two lines.
    const duck = !!this.playing?.source || (this.ducked && this.queue.length > 0);
    if (duck !== this.ducked) {
      this.ducked = duck;
      if (duck) sfx.duck(DUCK.effects, DUCK.music, DUCK.attack); else sfx.duck(1, 1, DUCK.release);
    }
  }

  /** The level is over, or begins again: the only thing that stops him in the middle of a word. */
  private hush(): void {
    for (const item of [...this.queue]) this.drop(item);
    const now = this.playing;
    if (now) { this.release(now, BREAK); this.freeAt = this.clock + BREAK; now.opts.done?.('cut'); }
  }

  /** A restart: nothing has been said yet. */
  forget(): void { this.hush(); this.said.clear(); this.endedAt = this.clock; }

  /** Fetch these in order, two at a time, and keep them compressed. */
  async preload(ids: readonly string[]): Promise<void> {
    const next = [...ids];
    await Promise.all([0, 1].map(async () => {
      while (next.length && !this.disposed) { const { file } = this.clip(next.shift()!); if (file) await this.load(file); }
    }));
  }

  /** Decode what may be wanted next, so that a word for this very moment starts on its frame. */
  warm(ids: readonly string[]): void { for (const id of ids) void this.decode(id); }

  dispose(): void {
    if (this.disposed) return;
    this.hush();
    this.disposed = true; this.abort.abort();
    if (this.ducked) sfx.duck(1, 1, .1);
    this.bytes.clear(); this.decoded.clear();
  }

  private load(file: string): Promise<ArrayBuffer | null> {
    let data = this.bytes.get(file);
    if (!data && this.clock - (this.failed.get(file) ?? -Infinity) < RETRY) return Promise.resolve(null);
    if (!data) this.bytes.set(file, data = fetch(this.base + file, { signal: this.abort.signal, priority: 'low' } as RequestInit)
      .then(response => { if (!response.ok) throw Error(String(response.status)); return response.arrayBuffer(); })
      .catch(() => { if (!this.abort.signal.aborted) { if (!this.failed.has(file)) console.warn('Coach voice: failed to load', file); this.failed.set(file, this.clock); this.bytes.delete(file); } return null; }));
    return data;
  }

  private async decode(id: string): Promise<void> {
    const { file } = this.clip(id);
    if (!file || this.decoded.has(file) || this.decoding.has(file)) return;
    this.decoding.add(file);
    try {
      const data = await this.load(file), out = sfx.voice;
      if (!data || !out || this.disposed) return;
      this.decoded.set(file, await out.ctx.decodeAudioData(data.slice(0))); // decoding detaches its input
      let seconds = 0;
      for (const [name, buffer] of [...this.decoded].reverse())
        if ((seconds += buffer.duration) > DECODED_SECONDS && name !== file) this.decoded.delete(name);
    } catch { /* The caption still plays. */ } finally { this.decoding.delete(file); }
  }

  /** Wait briefly for a late clip or a context that has been stopped, then go on without sound: before the line itself has grown too old. */
  private ready(item: Item): boolean {
    const out = sfx.voice, { file } = this.clip(item.id);
    if (!file || (out && out.volume <= 0)) return true;
    if (out?.ctx.state === 'running' && this.decoded.has(file)) return true;
    void this.decode(item.id);
    return item.age > Math.min(LATE, item.ttl * PATIENCE);
  }

  private start(item: Item): void {
    this.said.set(item.id, this.clock);
    this.playing = { ...item, clip: this.clip(item.id), offset: 0, from: 0, source: null, gain: null };
    this.sound(this.playing);
    this.heard(item.id);
  }

  private sound(now: Playing): void {
    const out = sfx.voice, buffer = now.clip.file ? this.decoded.get(now.clip.file) : undefined;
    if (!out || out.volume <= 0 || !buffer || out.ctx.state !== 'running') return;
    const source = out.ctx.createBufferSource(), gain = out.ctx.createGain(), at = out.ctx.currentTime;
    source.buffer = buffer;
    gain.gain.setValueAtTime(now.offset ? 0 : 1, at);
    if (now.offset) gain.gain.linearRampToValueAtTime(1, at + FADE);
    source.connect(gain); gain.connect(out.bus);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(at, now.offset);
    this.decoded.delete(now.clip.file!); this.decoded.set(now.clip.file!, buffer); // most recently used
    Object.assign(now, { source, gain, from: at });
  }

  /** Seconds into the line: the audio clock while it sounds, the frame clock when it does not. */
  private at(now: Playing): number {
    const ctx = sfx.voice?.ctx;
    return now.source && ctx ? now.offset + ctx.currentTime - now.from : now.offset;
  }

  private silence(now: Playing, fade = FADE): void {
    const at = sfx.voice?.ctx.currentTime ?? 0;
    try { now.gain?.gain.setTargetAtTime(0, at, fade / 2); now.source?.stop(at + fade * 3); } catch { /* already over */ }
    now.source = now.gain = null;
  }

  private hold(): void {
    const now = this.playing;
    if (now?.source) { now.offset = this.at(now); this.silence(now); }
  }

  private carryOn(): void {
    const now = this.playing;
    if (!now) return;
    now.offset = now.offset < 1 ? 0 : now.offset - REWIND;
    this.sound(now);
  }

  private release(now: Playing, fade = FADE): void {
    this.silence(now, fade); this.playing = null; this.endedAt = this.clock; this.heard(null);
  }

  private drop(item: Item): void { this.queue.splice(this.queue.indexOf(item), 1); item.opts.done?.('dropped'); }
}
