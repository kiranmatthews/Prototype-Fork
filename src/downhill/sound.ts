import { sfx } from '../audio';
import { JOINT, clamp, mix, smooth } from './course';
import type { DownhillRoad } from './road';
import type { DownhillRun } from './run';
import type { DownhillRide } from './ride';

/** The sound of a road ridden fast. None of it is a recording: air, asphalt and gravel are all noise, and what
 * tells them apart is where in the noise each one lies. It goes out through the game's effects bus as one managed
 * sound, so his volume, a pause, a menu and a hidden tab own it as they own the loops. The board's own rolling
 * loop is still the game's, and this lies around it.
 *
 * He steers a slide by ear: a dry hiss says the wheels have let go, a growl under it says they are being held
 * across hard and long, and both follow the board, never a clock. */
const LOUD = 1;
/** Real milliseconds without a frame after which the graph is taken to have been cut under it. */
const LOST = 300;
/** The gate over all of it: how soon it shuts, and how soon it opens. Short enough to be at once, long enough not to click. */
const SHUT = .012, OPEN = .05;
/** Seconds a graph is kept before a fresh one is made in its place. */
const KEPT = 900;
/** Metres between his two pairs of wheels. */
const APART = .55;
/** Real milliseconds of silence after which it is let go of: ten voices are not left running behind a shut gate. */
const IDLE = 4000;

/** What each voice is doing. Loudness is 0 and up, pitch is in Hz. */
export interface RoadMix {
  wind: number; windPitch: number;
  air: number; airPitch: number;
  whistle: number; whistlePitch: number;
  roll: number; rollPitch: number;
  hum: number; humPitch: number;
  hiss: number; hissPitch: number;
  scrub: number;
  growl: number; growlPitch: number;
  rattle: number; rattlePitch: number;
  gravel: number; gravelPace: number;
}
export const silence = (): RoadMix => ({ wind: 0, windPitch: 300, air: 0, airPitch: 900, whistle: 0, whistlePitch: 1300, roll: 0, rollPitch: 200, hum: 0, humPitch: 140,
  hiss: 0, hissPitch: 3400, scrub: 0, growl: 0, growlPitch: 300, rattle: 0, rattlePitch: 13, gravel: 0, gravelPace: 1 });

/** What the sound reads of the rider. */
export interface RoadHeard {
  readonly downhill: DownhillRun | null;
  readonly downhillMotion: { readonly ride: DownhillRide } | null;
  readonly speed: number;
  readonly state: string;
  readonly grounded: boolean;
  /** Zero whenever he is off his board. */
  readonly cameraSkateSpeed: number;
  readonly bailTimeLeft: number;
}

let owner: BaseAudioContext | null = null, hush: AudioBuffer | null = null, stones: AudioBuffer | null = null;
/** Two ears of plain noise, and a handful of gravel, both of which run round without a seam. */
function materials(ctx: BaseAudioContext): { noise: AudioBuffer; grit: AudioBuffer } {
  if (owner === ctx && hush && stones) return { noise: hush, grit: stones };
  const rate = ctx.sampleRate, noise = ctx.createBuffer(2, Math.floor(rate * 3.1), rate), grit = ctx.createBuffer(1, Math.floor(rate * 2.3), rate);
  let s = 0x51ed270b;
  const dice = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967295; };
  for (let ear = 0; ear < 2; ear++) { const data = noise.getChannelData(ear); for (let i = 0; i < data.length; i++) data[i] = dice() * 2 - 1; }
  const data = grit.getChannelData(0);
  for (let n = 0; n < 420; n++) {
    const from = Math.floor(dice() * data.length), pitch = (700 + 3400 * dice() ** 2) * 2 * Math.PI / rate, fade = rate * (.0012 + .006 * dice() ** 2), loud = .15 + .85 * dice() ** 3;
    // (each a note that dies away, every sample of it made from the two before)
    const dies = Math.exp(-1 / fade), turn = 2 * dies * Math.cos(pitch);
    let was = 0, is = loud * dies * Math.sin(pitch);
    for (let i = 1, last = Math.min(data.length, Math.floor(fade * 7)); i < last; i++) { data[(from + i) % data.length] += is; const next = turn * is - dies * dies * was; was = is; is = next; }
  }
  owner = ctx; hush = noise; stones = grit;
  return { noise, grit };
}

/** A setting that is only told what has changed, and glides there. */
class Knob {
  constructor(readonly name: keyof RoadMix, private readonly param: AudioParam, private value: number, private readonly glide: number, private readonly least: number) { param.value = value; }
  set(value: number, now: number): void {
    if (value === this.value || Math.abs(value - this.value) < this.least && value !== 0) return;
    this.value = value;
    this.param.setTargetAtTime(value, now, this.glide);
  }
}

/** The instrument: every voice of it is always there, and silent until it is asked for. */
export class RoadVoices {
  private readonly nodes: AudioNode[] = [];
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly gains: Knob[] = [];
  private readonly pitches: Knob[] = [];
  private readonly octave: Knob;
  private readonly gate: GainNode;
  private readonly thump: GainNode;
  private shut = true;

  constructor(ctx: BaseAudioContext, bus: AudioNode, now: number) {
    const { noise, grit } = materials(ctx), { nodes, sources } = this;
    const out = this.gate = ctx.createGain(); out.gain.value = 0; out.connect(bus); nodes.push(out);
    const gain = (value: number, to: AudioNode | AudioParam): GainNode => { const g = ctx.createGain(); g.gain.value = value; g.connect(to as AudioNode); nodes.push(g); return g; };
    const loop = (buffer: AudioBuffer, from: number): AudioBufferSourceNode => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.loopEnd = (buffer.length - 1) / buffer.sampleRate; s.start(now, from); sources.push(s); return s; };
    const tone = (type: OscillatorType, pitch: number): OscillatorNode => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = pitch; o.start(now); sources.push(o); return o; };
    const filter = (type: BiquadFilterType, pitch: number, q: number, to: AudioNode): BiquadFilterNode => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = pitch; f.Q.value = q; f.connect(to); nodes.push(f); return f; };
    /** One voice: its own loudness, and a band of noise into it. */
    const voice = (name: keyof RoadMix, glide: number): GainNode => { const g = gain(0, out); this.gains.push(new Knob(name, g.gain, 0, glide, .0006)); return g; };
    const pitch = (name: keyof RoadMix, param: AudioParam, value: number, glide: number, least: number): void => { this.pitches.push(new Knob(name, param, value, glide, least)); };
    const band = (name: keyof RoadMix, type: BiquadFilterType, at: number, q: number, from: AudioNode, to: AudioNode, glide = .08): BiquadFilterNode => {
      const f = filter(type, at, q, to); from.connect(f); pitch(name, f.frequency, at, glide, at * .004); return f;
    };
    const sky = loop(noise, 0), road = loop(noise, 1.37);
    band('windPitch', 'lowpass', 300, .3, sky, voice('wind', .12));
    band('airPitch', 'bandpass', 900, .7, sky, voice('air', .1));
    band('whistlePitch', 'bandpass', 1300, 8, sky, voice('whistle', .16));
    band('rollPitch', 'bandpass', 200, 1.1, road, voice('roll', .05));
    // The wheels hum a note that climbs with him, and its octave: a breath of the road through a narrow door, so it
    // wavers the way a wheel does and never drones.
    const hum = voice('hum', .05), octave = filter('bandpass', 281, 14, gain(.5, hum)); road.connect(octave);
    band('humPitch', 'bandpass', 140, 11, road, hum, .06);
    this.octave = new Knob('humPitch', octave.frequency, 281, .06, 1.2);
    // Two pairs of wheels over a joint in the road, felt through the deck more than heard.
    this.thump = gain(0, out); road.connect(filter('bandpass', 185, .9, this.thump));
    // Dragged sideways: the dry top, the scrape in the middle, and the growl.
    band('hissPitch', 'bandpass', 3400, .55, road, voice('hiss', .022));
    const scrub = filter('bandpass', 980, .8, voice('scrub', .018)); road.connect(scrub);
    const growl = voice('growl', .05), rough = gain(.6, growl);
    band('growlPitch', 'bandpass', 300, 1.5, road, rough);
    // (torn some forty times a second, never quite evenly, as the wheels stick and slip)
    const torn = tone('sawtooth', 41); torn.connect(gain(.42, rough.gain));
    const uneven = filter('lowpass', 9, .5, gain(150, torn.frequency)); road.connect(uneven);
    const bite = tone('sawtooth', 83), throat = filter('bandpass', 330, 1.1, gain(.11, rough));
    bite.connect(throat); uneven.connect(gain(170, bite.frequency));
    // A loose clatter: two sets of ticks, each with a quick bite and a short ring, that never fall together for long.
    const clatter = gain(0, voice('rattle', .03)), curve = new Float32Array(257);
    for (let i = 0; i < 257; i++) curve[i] = (i / 256) ** 12;
    const tick = (hz: number, loud: number): OscillatorNode => {
      const beat = tone('sawtooth', hz), shape = ctx.createWaveShaper(); shape.curve = curve; nodes.push(shape);
      beat.connect(gain(-1, shape)); shape.connect(gain(loud, clatter.gain)); return beat;
    };
    const one = tick(13, 1); tick(19.3, .7);
    pitch('rattlePitch', one.frequency, 13, .08, .1);
    const tin = filter('bandpass', 2350, 2.2, clatter); road.connect(tin);
    const gravel = loop(grit, 0); gravel.connect(filter('lowpass', 5200, .4, voice('gravel', .02)));
    pitch('gravelPace', gravel.playbackRate, 1, .06, .01);
    // (the last source to stop lets go of everything)
    sources[0].onended = () => { for (const node of nodes) node.disconnect(); for (const source of sources) source.disconnect(); };
  }

  set(mix: RoadMix, now: number): void {
    if (this.shut) { this.shut = false; this.gate.gain.setTargetAtTime(1, now, OPEN); }
    for (let i = 0; i < this.gains.length; i++) this.gains[i].set(mix[this.gains[i].name], now);
    for (let i = 0; i < this.pitches.length; i++) this.pitches[i].set(mix[this.pitches[i].name], now);
    this.octave.set(mix.humPitch * 2.011, now);
  }

  /** One knock under the deck, `at` on the audio clock. */
  knock(at: number, loud: number): void {
    this.thump.gain.setTargetAtTime(loud, at, .003); this.thump.gain.setTargetAtTime(0, at + .012, .019);
  }

  /** Every voice of it, at once. */
  close(now: number): void {
    if (this.shut) return;
    this.shut = true; this.gate.gain.setTargetAtTime(0, now, SHUT);
    for (const knob of this.gains) knob.set(0, now);
  }

  stop(when: number): void { for (const source of this.sources) try { source.stop(when); } catch { /* already ended */ } }
}

export class DownhillSound {
  /** What it is playing right now. */
  readonly mix = silence();
  private ctx: BaseAudioContext | null = null;
  private out: GainNode | null = null;
  private voices: RoadVoices | null = null;
  private loud = LOUD;
  private born = 0;
  private heard = 0;
  private seen = 0;
  private sounded = 0;
  private quiet = true;
  private hard = 0;
  private broke = false;
  private snatch = 0;
  /** The length of road he is on, counted from the top. Below zero he has not been on one. */
  private laid = -1;
  private readonly build = (ctx: AudioContext, out: GainNode, now: number): number => {
    this.ctx = ctx; this.out = out; this.loud = out.gain.value; this.born = this.heard = now;
    this.voices = new RoadVoices(ctx, out, now);
    return KEPT + 30;
  };

  get playing(): boolean { return !this.quiet && this.voices !== null; }

  /** Once a frame, with the game's own loops. True while the board is dragged across the road: the scrape of a
   * tail on the ground is not what is heard then. `road` is the level's own: what he keeps of an earlier one is
   * not this ride. */
  update(rider: RoadHeard, road: DownhillRoad | null | undefined): boolean {
    const run = road && rider.downhill?.road === road ? rider.downhill : null;
    const ride = run?.ride ?? (!rider.downhill ? rider.downhillMotion?.ride : null);
    if (!ride) { this.stop(); return false; }
    const slides = ride.sliding || ride.depth > .05;
    const riding = !run?.fall.active && rider.bailTimeLeft <= 0 && (rider.state === 'ride' || rider.state === 'air' || rider.state === 'finished') && rider.cameraSkateSpeed > 0;
    if (!riding) { this.rest(); return slides; }
    if (this.voices) {
      // A pause or a menu cuts the sound at the bus and nobody says so: it is seen in the bus itself, and, for a page
      // that was put away with its clock stopped, in the time gone by. What was cut stays silent, and a new one
      // comes up from nothing.
      const now = this.ctx!.currentTime;
      if (performance.now() - this.seen > LOST || now - this.born > KEPT || this.out!.gain.value < this.loud * .9) this.stop();
    }
    if (!this.voices) sfx.synth('lowRoad', this.build, LOUD);
    if (!this.voices) return slides; // (no sound yet: nobody has touched anything)
    const now = this.ctx!.currentTime;
    this.listen(rider, run, ride, now, clamp(now - this.heard, 0, .1));
    this.heard = now; this.seen = this.sounded = performance.now(); this.quiet = false;
    this.voices.set(this.mix, now);
    return slides;
  }

  private listen(rider: RoadHeard, run: DownhillRun | null, ride: DownhillRide, now: number, dt: number): void {
    const { mix: m } = this, v = Math.abs(rider.speed), wheels = rider.grounded && rider.state !== 'air' ? 1 : 0, { tuck, depth } = ride;
    // THE AIR. Up on the board it is broad and buffets him; folded away in a tuck it runs past thin and high.
    const fast = clamp((v - 11) / 25, 0, 1.15), gust = .82 + .18 * (Math.sin(now * .83) + Math.sin(now * 1.37 + 1) + .6 * Math.sin(now * 2.9 + 2)) / 1.6;
    m.wind = 1.3 * fast ** 1.1 * gust * (1 - .45 * tuck);
    m.windPitch = (240 + 560 * fast) * (1 + .3 * tuck);
    m.air = .42 * fast ** 1.5 * mix(gust, 1, tuck) * (1 - .3 * tuck);
    m.airPitch = (760 + 820 * fast) * (1 + .4 * tuck);
    m.whistle = .4 * fast ** 2 * tuck;
    m.whistlePitch = 820 + 860 * fast + 50 * Math.sin(now * 1.9);
    // THE WHEELS. They stop humming the moment they are dragged.
    const rolls = (run ? wheels : 0) * (1 - .88 * smooth(.1, .8, depth));
    m.roll = .16 * rolls * smooth(5, 24, v);
    m.rollPitch = 170 + v * 13;
    const surface = run?.road.data.surface, dirt = surface === 'dirt';
    m.hum = (surface ? .16 : .5) * rolls * smooth(8, 26, v);
    m.humPitch = 52 + v * 9.4;
    // The joints of the road go by under them, and closer together the faster he is: that is how the ear counts speed.
    const laid = run && wheels && !surface ? Math.floor(run.spot.s / JOINT) : -1;
    if (laid !== this.laid && laid >= 0 && this.laid >= 0 && v > 3) {
      const loud = 1.9 * smooth(3, 24, v) * (1 - .4 * depth);
      this.voices!.knock(now, loud);
      if (depth < .6) this.voices!.knock(now + APART / v, loud * .8);
    }
    this.laid = laid;
    // THE SLIDE. The harder it is leaned on and the longer it is held, the lower and the rougher.
    if (depth > .1 && ride.sliding && !this.broke) { this.broke = true; this.snatch = 1; } else if (depth < .04) this.broke = false;
    this.snatch *= Math.exp(-dt / .07);
    const held = ride.sliding ? smooth(.3, 1.3, ride.slideTime) : 0, load = smooth(3, 14, Math.abs(ride.across));
    this.hard += (held * smooth(12, 27, v) * mix(.55, 1, load) - this.hard) * (1 - Math.exp(-dt * (held ? 5 : 11)));
    const drag = wheels * smooth(.12, .85, depth) * smooth(5, 17, v);
    m.hiss = drag * mix(.19, .22, this.hard) * mix(.7, 1, load);
    m.hissPitch = mix(3900, 2900, this.hard) + v * 14;
    m.scrub = drag * (.27 + .24 * this.hard) + wheels * .4 * this.snatch * smooth(8, 20, v);
    m.growl = drag * 1.9 * this.hard;
    m.growlPitch = 210 + v * 4.6 - 40 * this.hard;
    // BEFORE THEY LET GO there is a chatter, quicker the nearer it is.
    const nerves = smooth(.12, .9, ride.strain) * wheels;
    m.rattle = .5 * nerves;
    m.rattlePitch = 10.5 + 9 * nerves;
    const off = run ? smooth(-.42, .05, Math.abs(run.spot.u) - run.halfWidth) * wheels * smooth(3, 14, v) : 0;
    m.gravel = surface === 'cloud' ? 0 : Math.max(.34 * off, dirt ? (.12 + .12 * depth) * wheels * smooth(3, 18, v) : 0);
    m.gravelPace = .75 + v / 45;
  }

  /** Off the board, down, or not on a ride: silent at once, and ready. */
  private rest(): void {
    this.seen = performance.now();
    if (this.quiet) { if (this.seen - this.sounded > IDLE) this.release(); return; }
    this.quiet = true; this.hard = this.snatch = 0; this.broke = false; this.laid = -1;
    const { mix: m } = this;
    m.wind = m.air = m.whistle = m.roll = m.hum = m.hiss = m.scrub = m.growl = m.rattle = m.gravel = 0;
    if (this.voices) this.voices.close(this.ctx!.currentTime);
  }

  /** Let everything go. */
  stop(): void { if (this.voices) { this.rest(); this.release(); } }
  private release(): void {
    if (!this.voices) return;
    this.voices.stop(this.ctx!.currentTime + SHUT * 9);
    this.voices = null; this.out = null; this.ctx = null;
  }
}
