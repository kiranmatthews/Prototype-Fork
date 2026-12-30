import { sfx } from '../audio';
import { PLACE } from '../levels/nightmare-grove/land';
import { Dice, smooth } from './model';
import { FarStorm } from './sky';

// WHAT ONE HEARS AT NIGHT ON THE ROAD. No recording: crickets, frogs, gusts that come up through the leaves and go, a sheet of
// loose iron by the empty houses, a drop of water, wind and water on the bridge; and thunder a long way off, that comes some
// seconds after the light over the mountains and is felt more than heard. (The level's own strokes have theirs in thunder.ts.)
// It is a bed: it lies under the music, and it is there to make the dark feel wide.
//
// Nothing in it is a loop. What goes on (crickets, leaves, wind) is made of long breaths that come up under one another, so there
// is no seam to click, and each breath takes the loudness of the place where he is by then. All of it goes over the effects bus:
// the player's volume, a pause and a hidden tab have it in hand.

/** How loud everything is in one kind of country, 0 to 1. What is left out is not heard there. */
interface Mood { crickets?: number; frogs?: number; leaves?: number; gusts?: number; iron?: number; drops?: number; wind?: number; water?: number }
type Voice = keyof Mood;
const JUNGLE: Mood = { crickets: 1, frogs: .24, leaves: .8, gusts: .6, drops: .8 };
/** By the names land.ts gives its places, so that nothing here knows a station. A name that is not here sounds like jungle. */
const MOODS: Readonly<Record<string, Mood>> = {
  houses: { crickets: .8, frogs: .12, leaves: .55, gusts: .8, iron: 1, drops: .35 }, jungle: JUNGLE, plantation: { crickets: 1, frogs: .22, leaves: .8, gusts: .9, drops: .5 },
  pagoda: { crickets: .9, frogs: .25, leaves: .7, gusts: .7, iron: .3, drops: .6 }, yard: { crickets: .6, frogs: .35, leaves: .6, gusts: .9, iron: .6, drops: .3 },
  // One or two frogs in the wood, a whole pond of them where the fields are flooded, one more by the river.
  paddy: { crickets: .5, frogs: 1, leaves: .45, gusts: .8 }, drop: { crickets: .5, frogs: 1, leaves: .6, gusts: .7, drops: .4 }, dyke: { crickets: .45, frogs: 1, leaves: .3, gusts: 1 },
  street: { crickets: .12, leaves: .25, gusts: .8, iron: 1, drops: .7 }, ramp: { crickets: .08, leaves: .3, gusts: .9, iron: .7, drops: .3, wind: .15 },
  bridge: { crickets: .06, frogs: .13, gusts: .7, iron: .25, wind: 1, water: 1 }, bank: { crickets: .32, frogs: .05, leaves: .35, gusts: 1, wind: .4 },
  // Before the mountain there is less and less that lives, and more and more wind. The yard before the store is the quietest place of all: the
  // storm holds its breath there, and one hears it drip.
  works: { crickets: .45, frogs: .15, leaves: .5, gusts: 1, iron: .9, drops: .4, wind: .15 }, mire: { crickets: .3, frogs: .9, leaves: .4, gusts: .8, drops: .5 }, store: { crickets: .35, frogs: .2, leaves: .5, gusts: .9, iron: .8, drops: .9 },
  pond: { crickets: .25, frogs: .8, leaves: .4, gusts: .8, drops: .7 }, burnt: { crickets: .05, leaves: .08, gusts: 1, wind: .35, drops: .2 }, wood: { crickets: .15, frogs: .6, leaves: .9, gusts: 1, drops: 1, water: .2 },
  magazine: { crickets: .06, leaves: .14, drops: 1 }, cut: { gusts: 1, wind: .6, iron: .3, drops: .3 }, brink: { gusts: 1, wind: 1 }, inside: { drops: 1, wind: .25, water: .3 },
};
/** Metres over which one place goes over into the next. */
const BLEND = 26;
/** How loud a voice is `s` metres down the course. */
function loudAt(places: readonly (readonly [string, number, number])[], voice: Voice, s: number): number {
  let loud = 0; places.forEach(([name, from, to], i) => {
    const here = (i === 0 ? 1 : smooth((s - from) / BLEND + .5)) * (i === places.length - 1 ? 1 : smooth((to - s) / BLEND + .5));
    if (here > 0) loud += here * ((MOODS[name] ?? JUNGLE)[voice] ?? 0);
  });
  return Math.min(1, loud);
}

// ---------------------------------------------------------------------------------------------------- the workshop
type Build = (ctx: AudioContext, out: GainNode, now: number) => number;
let grain: AudioBuffer | undefined;
/** Three seconds of noise, made once for each sound output. */
function noise(ctx: BaseAudioContext): AudioBuffer {
  if (grain && grain.sampleRate === ctx.sampleRate) return grain;
  grain = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = grain.getChannelData(0); let seed = 19; for (let i = 0; i < data.length; i++) { seed = seed * 16807 % 2147483647; data[i] = seed / 1073741823.5 - 1; }
  // (its end runs into its beginning, so that it can go round)
  const lap = Math.round(ctx.sampleRate * .02); for (let i = 0; i < lap; i++) { const k = i / lap, j = data.length - lap + i; data[j] = data[j] * Math.cos(k * Math.PI / 2) + data[i] * Math.sin(k * Math.PI / 2); }
  return grain;
}
const RISE = Float32Array.from({ length: 33 }, (_, i) => Math.sin(i / 32 * Math.PI / 2)), FALL = RISE.slice().reverse();
/** A breath: up over `lap` seconds, on, and down over `lap` again. Two of them that follow each other are as loud together as one. */
function breath(ctx: BaseAudioContext, now: number, seconds: number, lap: number, gain: number): GainNode {
  const level = ctx.createGain(), curve = (from: Float32Array): Float32Array => from.map(v => v * gain);
  level.gain.setValueAtTime(0, now); level.gain.setValueCurveAtTime(curve(RISE), now, lap); level.gain.setValueCurveAtTime(curve(FALL), now + seconds - lap, lap);
  return level;
}
function filter(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, q = .7): BiquadFilterNode { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = q; return f; }
function chain(...nodes: AudioNode[]): void { for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i]); }
function run(source: AudioScheduledSourceNode, from: number, to: number): void { source.onended = () => source.disconnect(); if (source instanceof AudioBufferSourceNode) source.start(from, from * 1.37 % 2.5); else source.start(from); source.stop(to); }
function hiss(ctx: BaseAudioContext, from: number, to: number): AudioBufferSourceNode { const source = ctx.createBufferSource(); source.buffer = noise(ctx); source.loop = true; run(source, from, to); return source; }
function tone(ctx: BaseAudioContext, type: OscillatorType, frequency: number, from: number, to: number): OscillatorNode { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(frequency, from); run(o, from, to); return o; }
/** A gain that shakes between `low` and 1, so often in a second. */
function shake(ctx: BaseAudioContext, rate: number, low: number, from: number, to: number): GainNode {
  const level = ctx.createGain(), depth = ctx.createGain(); level.gain.value = (1 + low) / 2; depth.gain.value = (1 - low) / 2;
  chain(tone(ctx, 'sine', rate, from, to), depth); depth.connect(level.gain); return level;
}
function aside(ctx: BaseAudioContext, out: AudioNode, where: number): AudioNode { if (typeof ctx.createStereoPanner !== 'function') return out; const pan = ctx.createStereoPanner(); pan.pan.value = where; pan.connect(out); return pan; }
/** One stroke: straight up, and away. It begins and ends at nothing. */
function stroke(param: AudioParam, at: number, up: number, down: number, gain: number): void {
  param.setValueAtTime(0, at); param.linearRampToValueAtTime(gain, at + up); param.setTargetAtTime(0, at + up, down / 4); param.setValueAtTime(gain * .0183, at + up + down); param.linearRampToValueAtTime(0, at + up + down + .03);
}
/** Any rise and fall, drawn out over `seconds`: `at` goes from 0 to 1 and answers how loud. It is nothing at both ends. */
function shape(param: AudioParam, now: number, seconds: number, at: (t: number) => number): void { param.setValueAtTime(0, now); param.setValueCurveAtTime(Float32Array.from({ length: 129 }, (_, i) => i % 128 ? at(i / 128) * Math.min(1, i / 3, (128 - i) / 3) : 0), now, seconds); }

// ---------------------------------------------------------------------------------------------------- the voices
export const VOICES = {
  /** The whole wood of them: two high threads that shiver, never quite together. */
  crickets: (d: Dice, seconds: number, lap: number): Build => (ctx, out, now) => {
    for (const [pitch, rate, where, gain] of [[4480, 29, -.5, .5], [5120, 37, .55, .32], [3870, 23, .1, .16]]) {
      const end = now + seconds, level = breath(ctx, now, seconds, lap, gain);
      chain(tone(ctx, 'sine', pitch * d.range(.985, 1.015), now, end), shake(ctx, rate * d.range(.95, 1.05), 0, now, end), shake(ctx, d.range(.18, .5), .35, now, end), level, aside(ctx, out, where));
    }
    return seconds;
  },
  /** One of them close by: three short words, each of three or four pulses. */
  chirp: (d: Dice): Build => (ctx, out, now) => {
    const words = 2 + Math.floor(d.next() * 3), pulses = d.next() < .5 ? 3 : 4, level = ctx.createGain(), step = d.range(.27, .36); level.gain.setValueAtTime(0, now);
    for (let w = 0; w < words; w++) for (let i = 0; i < pulses; i++) { const at = now + .01 + w * step + i * .031; level.gain.setValueAtTime(0, at); level.gain.linearRampToValueAtTime(.4 + .2 * i / pulses, at + .009); level.gain.linearRampToValueAtTime(0, at + .024); }
    const length = words * step + .1; chain(tone(ctx, 'sine', d.range(3900, 4700), now, now + length), level, aside(ctx, out, d.range(-.85, .85)));
    return length;
  },
  /** Leaves: next to nothing, so that there is never quite nothing. */
  leaves: (d: Dice, seconds: number, lap: number): Build => (ctx, out, now) => {
    const end = now + seconds, band = filter(ctx, 'bandpass', 900, .5); band.frequency.setValueAtTime(d.range(600, 900), now); band.frequency.linearRampToValueAtTime(d.range(1000, 1600), now + seconds * d.range(.35, .65)); band.frequency.linearRampToValueAtTime(d.range(600, 900), end);
    chain(hiss(ctx, now, end), band, filter(ctx, 'lowpass', 2600), breath(ctx, now, seconds, lap, .5), out); return seconds;
  },
  /** Small frogs in the reeds: dry, quick, two to five times. */
  reedFrog: (d: Dice): Build => (ctx, out, now) => {
    const times = 2 + Math.floor(d.next() * 4), step = d.range(.21, .3), length = times * step + .1, pitch = d.range(96, 138), level = ctx.createGain(), place = aside(ctx, out, d.range(-.8, .8)); level.gain.setValueAtTime(0, now);
    for (let i = 0; i < times; i++) stroke(level.gain, now + .01 + i * step, .02, step * .5, i === 0 ? .7 : 1);
    const throat = tone(ctx, 'sawtooth', pitch, now, now + length), rattle = shake(ctx, d.range(36, 48), .05, now, now + length); throat.connect(rattle);
    for (const [at, q, gain] of [[d.range(1000, 1350), 4, 3.4], [d.range(2100, 2700), 5, 1.7]]) { const g = ctx.createGain(); g.gain.value = gain; chain(rattle, filter(ctx, 'bandpass', at, q), g, level); }
    level.connect(place); return length;
  },
  /** The big one of every southern pond, whose name is its call: one says the first half, another the second. */
  pondFrog: (d: Dice, answer: boolean): Build => (ctx, out, now) => {
    const pitch = d.range(148, 172), where = d.range(-.7, .7), says = (at: number, note: number, long: number, side: number, gain: number): void => {
      const end = at + long + .16, throat = tone(ctx, 'sawtooth', note, at, end), level = ctx.createGain(), rattle = shake(ctx, 27, .45, at, end); throat.frequency.linearRampToValueAtTime(note * 1.05, at + long * .3); throat.frequency.linearRampToValueAtTime(note * .9, at + long);
      level.gain.setValueAtTime(0, at); level.gain.linearRampToValueAtTime(gain, at + .07); level.gain.linearRampToValueAtTime(gain * .8, at + long * .6); level.gain.linearRampToValueAtTime(0, at + long + .1);
      throat.connect(rattle); for (const [f, q, g] of [[330, 3, 1], [690, 5, .5]]) { const part = ctx.createGain(); part.gain.value = g; chain(rattle, filter(ctx, 'bandpass', f, q), part, level); }
      chain(level, filter(ctx, 'lowpass', 1100), aside(ctx, out, side));
    };
    says(now + .01, pitch, .46, where, 1); if (!answer) return .7;
    says(now + .78, pitch * 1.2, .52, -where, .75); return 1.5;
  },
  /** A gust: it comes from one side, is in the leaves over him, and goes off on the other. The low part comes first, the leaves after it. */
  gust: (d: Dice, leafy: number): Build => (ctx, out, now) => {
    const seconds = d.range(4.5, 8), end = now + seconds, side = d.sign(), peak = d.range(.36, .5), flaw = d.range(5, 9), turn = d.range(0, 6), place = ctx.createStereoPanner?.() ?? ctx.createGain();
    if ('pan' in place) { place.pan.setValueAtTime(-.7 * side, now); place.pan.linearRampToValueAtTime(.7 * side, end); } place.connect(out);
    const hump = (t: number, at: number): number => smooth(Math.min(t / at, (1 - t) / (1 - at))) ** 1.5, air = hiss(ctx, now, end), low = filter(ctx, 'bandpass', 220, .6), body = ctx.createGain();
    low.frequency.setValueAtTime(180, now); low.frequency.linearRampToValueAtTime(d.range(360, 520), now + seconds * peak); low.frequency.linearRampToValueAtTime(170, end);
    shape(body.gain, now, seconds, t => .8 * hump(t, peak) * (1 + .22 * Math.sin(t * flaw * 3 + turn))); chain(air, low, body, place);
    // (leaves do not hiss, they patter: their loudness is never still)
    const high = filter(ctx, 'bandpass', 2300, .55), rustle = ctx.createGain(), late = peak + .1; high.frequency.setValueAtTime(1500, now); high.frequency.linearRampToValueAtTime(2900, now + seconds * late); high.frequency.linearRampToValueAtTime(1500, end);
    shape(rustle.gain, now, seconds, t => .42 * leafy * hump(t, late) ** 1.6 * (.62 + .38 * Math.sin(t * flaw * 11 + turn) * Math.sin(t * flaw * 6.3))); chain(air, high, filter(ctx, 'lowpass', 5200), shake(ctx, d.range(9, 14), .55, now, end), rustle, place);
    return seconds;
  },
  /** A sheet of roofing that has come loose, a few houses off: the wind lifts it and lets it fall, once or twice. */
  iron: (d: Dice): Build => (ctx, out, now) => {
    const knocks = 1 + Math.floor(d.next() * 2.6), side = aside(ctx, out, d.sign() * d.range(.3, .8)), dull = filter(ctx, 'lowpass', 1500), base = d.range(.85, 1.15), level = ctx.createGain(); let at = now + .05; const strokes: [number, number][] = [];
    for (let i = 0; i < knocks; i++) { strokes.push([at, d.range(.5, 1) * (i ? .7 : 1)]); at += d.range(.28, .75); }
    const end = at + .9, air = hiss(ctx, now, end), hit = ctx.createGain(); hit.gain.setValueAtTime(0, now); for (const [when, gain] of strokes) stroke(hit.gain, when, .006, .06, gain);
    air.connect(hit); for (const [pitch, q, gain] of [[173, 14, 1], [292, 22, .85], [461, 26, .6], [727, 30, .4], [1130, 30, .2]]) { const part = ctx.createGain(); part.gain.value = gain * 24; chain(hit, filter(ctx, 'bandpass', pitch * base * d.range(.98, 1.02), q), part, dull); }
    level.gain.setValueAtTime(1, now); level.gain.setValueAtTime(1, end - .5); level.gain.linearRampToValueAtTime(0, end); chain(dull, level, side); return end - now;
  },
  /** A gate that nobody shuts: the hinge gives by small jerks, and gives back. */
  gate: (d: Dice): Build => (ctx, out, now) => {
    const side = aside(ctx, out, d.sign() * d.range(.3, .8)), dull = filter(ctx, 'lowpass', 2100), base = d.range(.85, 1.2); dull.connect(side); let at = now + .03;
    for (const [long, low, high, gain] of [[d.range(.7, 1.2), 17, 46, 1], [d.range(.5, .9), 38, 15, .7]]) {
      const end = at + long, jerks = tone(ctx, 'sawtooth', low * base, at, end + .02), level = ctx.createGain(); jerks.frequency.linearRampToValueAtTime(high * base, at + long * .6); jerks.frequency.linearRampToValueAtTime((low + high) / 2 * base, end);
      shape(level.gain, at, long, t => gain * Math.sin(Math.PI * t) ** .8 * (.7 + .3 * Math.sin(t * 17)));
      for (const [pitch, q, g] of [[540, 7, 1], [905, 10, .8], [1480, 12, .5]]) { const part = ctx.createGain(), band = filter(ctx, 'bandpass', pitch * base, q); part.gain.value = g * 2; band.frequency.setValueAtTime(pitch * base * .94, at); band.frequency.linearRampToValueAtTime(pitch * base * 1.07, end); chain(jerks, band, part, level); }
      level.connect(dull); at = end + d.range(.1, .5);
    }
    return at - now + .1;
  },
  /** A drop from a leaf into standing water. */
  drip: (d: Dice): Build => (ctx, out, now) => {
    const side = aside(ctx, out, d.range(-.85, .85)), pitch = d.range(620, 1150), drops = d.next() < .3 ? 2 : 1; let at = now + .01;
    for (let i = 0; i < drops; i++) {
      for (const [after, gain, dull] of [[0, 1, 5000], [d.range(.07, .11), .25, 1500]]) { const from = at + after, o = tone(ctx, 'sine', pitch, from, from + .2), level = ctx.createGain(); o.frequency.exponentialRampToValueAtTime(pitch * 1.9, from + .055); stroke(level.gain, from, .004, .075, gain * (i ? .5 : 1)); chain(o, level, filter(ctx, 'lowpass', dull), side); }
      at += d.range(.18, .4);
    }
    return at - now + .3;
  },
  /** Wind over the river, and what the girders make of it. */
  wind: (d: Dice, seconds: number, lap: number): Build => (ctx, out, now) => {
    const end = now + seconds, mid = now + seconds * d.range(.35, .65), band = filter(ctx, 'bandpass', 300, .7), sing = filter(ctx, 'bandpass', 640, 16), thin = ctx.createGain(), air = hiss(ctx, now, end);
    band.frequency.setValueAtTime(d.range(220, 300), now); band.frequency.linearRampToValueAtTime(d.range(380, 620), mid); band.frequency.linearRampToValueAtTime(d.range(220, 300), end);
    sing.frequency.setValueAtTime(d.range(560, 640), now); sing.frequency.linearRampToValueAtTime(d.range(640, 800), mid); sing.frequency.linearRampToValueAtTime(d.range(540, 620), end);
    thin.gain.setValueAtTime(0, now); thin.gain.linearRampToValueAtTime(.55, mid); thin.gain.linearRampToValueAtTime(0, end);
    chain(air, band, breath(ctx, now, seconds, lap, .6), aside(ctx, out, d.range(-.35, .35))); chain(air, sing, thin, aside(ctx, out, d.range(-.6, .6))); return seconds;
  },
  /** Black water against a pier: a slap, and a drop that closes. */
  lap: (d: Dice): Build => (ctx, out, now) => {
    const long = d.range(.35, .8), side = aside(ctx, out, d.range(-.8, .8)), level = ctx.createGain(), band = filter(ctx, 'lowpass', 700, .8); band.frequency.setValueAtTime(d.range(600, 950), now); band.frequency.exponentialRampToValueAtTime(240, now + long + .2);
    stroke(level.gain, now, long * .4, long * .7, .8); chain(hiss(ctx, now, now + long * 1.2 + .1), band, level, side);
    if (d.next() < .6) { const at = now + long * .5, drop = ctx.createGain(), o = tone(ctx, 'sine', d.range(210, 330), at, at + .2), to = d.range(420, 620); o.frequency.exponentialRampToValueAtTime(to, at + .09); stroke(drop.gain, at, .012, .08, .22); chain(o, drop, side); }
    return long * 1.2 + .3;
  },
  /** Thunder beyond the mountains: no blow, only its roll, low, that comes and goes over some seconds. `where`: from which side. */
  farThunder: (d: Dice, where: number): Build => (ctx, out, now) => {
    const seconds = d.range(5, 8), end = now + seconds, place = aside(ctx, out, where), rolls = Array.from({ length: 3 + Math.floor(d.next() * 3) }, (_, i) => [.10 + .72 * (i + d.range(0, .8)) / 5, d.range(.07, .15), d.range(.5, 1) * .84 ** i]);
    const heave = (t: number): number => Math.min(1, rolls.reduce((sum, [at, wide, loud]) => sum + loud * Math.exp(-(((t - at) / (t < at ? wide * .55 : wide)) ** 2)), 0)) * smooth((1 - t) * 3);
    const level = ctx.createGain(), low = filter(ctx, 'lowpass', d.range(105, 135), .6), body = ctx.createGain(); low.frequency.linearRampToValueAtTime(72, end); body.gain.value = 1.6;
    shape(level.gain, now, seconds, heave); chain(hiss(ctx, now, end), low, filter(ctx, 'highpass', 32, .5), body, level);
    // (a little over the lowest, or a small loudspeaker has nothing of it)
    const over = ctx.createGain(), mid = filter(ctx, 'bandpass', 190, .8); over.gain.value = .24; chain(hiss(ctx, now, end), mid, over, level); level.connect(place); return seconds;
  },
} as const;

/** What goes on without a stop: seconds from breath to breath, seconds that two of them lie over each other, how loud. */
const BEDS: readonly { voice: 'crickets' | 'leaves' | 'wind'; every: number; lap: number; gain: number }[] = [
  { voice: 'crickets', every: 4.6, lap: 1.6, gain: .042 }, { voice: 'leaves', every: 4.1, lap: 1.8, gain: .05 }, { voice: 'wind', every: 4.4, lap: 1.9, gain: .18 },
];
/** What comes now and then: the seconds between, shortest and longest, and how loud. Where it is half as loud, what is `rare` is also half as often. */
const CALLS: readonly { voice: Voice; every: readonly [number, number]; gain: number; build: (d: Dice, mood: (voice: Voice) => number) => Build; rare?: boolean }[] = [
  { voice: 'crickets', every: [.9, 2.4], gain: .045, build: d => VOICES.chirp(d) },
  { voice: 'frogs', every: [.4, 1.3], gain: .17, build: d => VOICES.reedFrog(d), rare: true },
  { voice: 'frogs', every: [1.3, 2.8], gain: .34, build: d => VOICES.pondFrog(d, d.next() < .62), rare: true },
  { voice: 'gusts', every: [8, 19], gain: .15, build: (d, mood) => VOICES.gust(d, .25 + .75 * mood('leaves')) },
  { voice: 'iron', every: [9, 24], gain: .1, build: d => d.next() < .55 ? VOICES.iron(d) : VOICES.gate(d) },
  { voice: 'drops', every: [2.5, 9], gain: .04, build: d => VOICES.drip(d) },
  { voice: 'water', every: [.5, 1.5], gain: .13, build: d => VOICES.lap(d) },
];
const THUNDER_GAIN = .42;

/** The bed of the whole course. `update` is asked for every step; `s` is how far he has come, `time` the level's clock (the light
 * over the mountains keeps to it, and so does its thunder), `flash` the light of the level's own strokes. */
export class NightSounds {
  private readonly dice = new Dice(1968);
  private readonly beds = BEDS.map(() => 0);
  private readonly calls = CALLS.map(({ every }, i) => every[0] * (.25 + .16 * i));
  private readonly places: readonly (readonly [string, number, number])[];
  private readonly far = new FarStorm();
  /** The far light whose thunder has been heard: the second it began in. */
  private rolled = -1;
  private awake = false;
  private last = 0;
  private sounding: { ctx: BaseAudioContext; out: GainNode; until: number }[] = [];

  constructor(places: Readonly<Record<string, readonly [number, number]>> = PLACE) { this.places = Object.entries(places).map(([name, [from, to]]) => [name, from, to]); }

  update(dt: number, s: number, playing: boolean, time = 0, flash = 0): void {
    if (!playing || !Number.isFinite(s)) { if (this.awake) this.stop(); return; }
    this.awake = true;
    // (a pause cuts off what is sounding, and for him no time goes by: when he goes on, all of it breathes in at once)
    const clock = performance.now(); if (clock - this.last > 900) this.beds.fill(0); this.last = clock;
    const { dice } = this, mood = (voice: Voice): number => loudAt(this.places, voice, s);
    BEDS.forEach((bed, i) => {
      if ((this.beds[i] -= dt) > 0) return;
      const loud = mood(bed.voice);
      // (out of its place it only looks again now and then)
      if (loud <= .01) { this.beds[i] = .5; return; }
      this.beds[i] = Math.max(.1, this.beds[i] + bed.every); this.play(bed.voice, bed.gain * loud, VOICES[bed.voice](dice, bed.every + bed.lap, bed.lap));
    });
    CALLS.forEach((call, i) => {
      const loud = mood(call.voice);
      if (loud <= .01) return;
      if ((this.calls[i] -= dt * (call.rare ? Math.max(.12, loud * loud) : 1)) > 0) return;
      this.calls[i] = dice.range(...call.every);
      // Near and far: no two of them are equally loud.
      this.play(call.voice, call.gain * (call.rare ? .35 + .65 * loud : loud) * (call.voice === 'gusts' ? dice.range(.55, 1) : dice.range(.3, 1)), call.build(dice, mood));
    });
    // (a stroke of the level that comes between the light and its thunder has the word: then there is none)
    const far = this.far.at(time, flash);
    if (time >= far.heard && time < far.heard + .5 && far.began !== this.rolled) { this.rolled = far.began; this.play('far thunder', THUNDER_GAIN * dice.range(.4, 1), VOICES.farThunder(dice, .7 * Math.sin(far.aside))); }
  }

  private play(name: string, loud: number, build: Build): void {
    if (loud < .0015) return;
    sfx.synth(`night ${name}`, (ctx, out, now) => {
      const seconds = build(ctx, out, now);
      this.sounding = this.sounding.filter(v => v.until > now); this.sounding.push({ ctx, out, until: now + seconds });
      return seconds;
    }, loud);
  }

  /** Everything dies away within a quarter of a second; the next `update` begins again. */
  stop(): void {
    for (const { ctx, out } of this.sounding) try { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(0, ctx.currentTime, .07); } catch { /* already gone */ }
    this.sounding = []; this.beds.fill(0); this.awake = false;
  }
}
