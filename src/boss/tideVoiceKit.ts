import { hiss as air, tone } from './calderaVoice';

// WHAT KING TIDE'S FIGHT IS PLAYED ON. No recordings: his drum is a sine under a wobble that slows down as jelly does; his
// voice is a foghorn with a mouth; his groms are the same throat, a tenth of the size. `cue` holds every sound of the
// fight by name, each with how loud it is and how soon it may be heard again. Who plays what, and when, is
// tideVoice.ts; tools/king-tide/hear.mjs plays them all to a meter.

type Ctx = BaseAudioContext; type Out = AudioNode;
/** A sound: wires itself into `out`, and says how long it lasts. */
export interface Cue { vol: number; /** Seconds before the same one may be heard again. */ gap: number; build(ctx: AudioContext, out: Out, now: number): number; }

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const semis = (n: number): number => 2 ** (n / 12);
/** Dice of its own: nothing here takes a throw from anybody else's. */
export function dice(seed: number): () => number {
  let s = seed | 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}
const roll = dice(0x51de71de), between = (a: number, b: number): number => a + (b - a) * roll();
/** So much higher or lower than the last time, half a semitone at the most: nobody says a thing twice the same. Not for what is counted. */
const off = (most = .5): number => semis(between(-most, most));

/** Let go of everything once the last of it has been heard. */
function tidy(last: AudioScheduledSourceNode, nodes: readonly AudioNode[]): void { last.onended = () => { for (const node of nodes) node.disconnect(); last.disconnect(); }; }
/** The same for what has no source of its own: a silent one says when it is over. */
function lend(ctx: Ctx, out: Out, now: number, seconds: number, nodes: readonly AudioNode[]): void {
  const clock = ctx.createOscillator(), mute = ctx.createGain();
  mute.gain.value = 0; clock.connect(mute); mute.connect(out); tidy(clock, [mute, ...nodes]); clock.start(now); clock.stop(now + seconds);
}
/** Through the points one after the other, evenly spread over `seconds`. */
function glide(p: AudioParam, at: number, seconds: number, points: readonly number[], times = 1): void {
  p.setValueAtTime(points[0] * times, at);
  for (let i = 1; i < points.length; i++) p.exponentialRampToValueAtTime(points[i] * times, at + seconds * i / (points.length - 1));
}
/** Shake a level: `depth` of it, at a rate that goes `from` .. `to`. */
function shake(ctx: Ctx, p: AudioParam, now: number, seconds: number, from: number, to: number, depth: number, type: OscillatorType = 'triangle'): void {
  const lfo = ctx.createOscillator(), level = ctx.createGain();
  lfo.type = type; glide(lfo.frequency, now, seconds, [from, to]); level.gain.value = depth;
  lfo.connect(level); level.connect(p); tidy(lfo, [level]); lfo.start(now); lfo.stop(now + seconds);
}
/** A door in front of a sound that opens and shuts: to be used as its `out`. `k`: how far it shuts, 0..1. */
function flutter(ctx: Ctx, out: Out, at: number, seconds: number, from: number, to: number, k: number, type: OscillatorType = 'triangle'): AudioNode {
  const door = ctx.createGain(), lfo = ctx.createOscillator(), level = ctx.createGain();
  door.gain.value = 1 - k / 2; level.gain.value = k / 2; lfo.type = type; glide(lfo.frequency, at, seconds, [from, to]);
  lfo.connect(level); level.connect(door.gain); door.connect(out); lfo.start(at); lfo.stop(at + seconds + .05); tidy(lfo, [level, door]);
  return door;
}
/** Heard through water, or from a long way off. */
function through(ctx: Ctx, out: Out, now: number, seconds: number, from: number, to = from): AudioNode {
  const lid = ctx.createBiquadFilter();
  lid.type = 'lowpass'; lid.Q.value = .6; glide(lid.frequency, now, seconds, [from, to]); lid.connect(out); lend(ctx, out, now, seconds + .3, [lid]);
  return lid;
}

// ---- the drum ------------------------------------------------------------------------------------------------------

let bend: Float32Array<ArrayBuffer> | null = null;
/** Driven a little too hard, so that a small speaker that has never heard of 55 Hz still has its overtones. */
function soft(): Float32Array<ArrayBuffer> {
  if (!bend) { bend = new Float32Array(1025); for (let i = 0; i < 1025; i++) bend[i] = Math.tanh((i / 512 - 1) * 2.1) / Math.tanh(2.1); }
  return bend;
}
const lids = new Map<number, Float32Array<ArrayBuffer>>();
/** A ceiling with a cushion on it: as it is while it is quiet, and never over `top` however much comes at once. */
function cushion(ctx: Ctx, out: Out, now: number, seconds: number, top: number): AudioNode {
  let curve = lids.get(top);
  if (!curve) { curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) curve[i] = top * Math.tanh((i / 1024 - 1) * 4 / top); lids.set(top, curve); }
  const into = ctx.createGain(), lid = ctx.createWaveShaper();
  into.gain.value = .25; lid.curve = curve; into.connect(lid); lid.connect(out); lend(ctx, out, now, seconds, [into, lid]);
  return into;
}
/** HIS BELLY. A wet slap; a skin that drops to its note; and then the wobble, quick at first and slower and slower. `lasts`: so many times as long as it would. */
function belly(ctx: AudioContext, room: Out, now: number, power: number, pitch: number, hands: 1 | 2, lasts = 1): number {
  const f = 55 * pitch, long = (.42 + 1.35 * power) * lasts, end = now + long, out = cushion(ctx, room, now, long + .5, 1.3);
  const jelly = ctx.createOscillator(), sway = ctx.createGain(), quake = ctx.createGain(), skin = ctx.createGain(), drive = ctx.createWaveShaper(), lid = ctx.createBiquadFilter(), level = ctx.createGain();
  glide(jelly.frequency, now, long, [9.5, 4.6, 2.5]);
  sway.gain.setValueAtTime(0, now); sway.gain.linearRampToValueAtTime(230, now + .1); sway.gain.exponentialRampToValueAtTime(24, end);
  quake.gain.setValueAtTime(0, now); quake.gain.linearRampToValueAtTime(.4, now + .1); quake.gain.linearRampToValueAtTime(.5, now + long * .6); quake.gain.linearRampToValueAtTime(.2, end);
  skin.gain.value = .6; drive.curve = soft();
  lid.type = 'lowpass'; lid.Q.value = 1.6; glide(lid.frequency, now, long, [980 * Math.sqrt(pitch), 330 * Math.sqrt(pitch), 170 * Math.sqrt(pitch)]);
  level.gain.setValueAtTime(.0001, now); level.gain.linearRampToValueAtTime(.82, now + .006);
  level.gain.exponentialRampToValueAtTime(.4, now + long * .2); level.gain.exponentialRampToValueAtTime(.12, now + long * .62); level.gain.exponentialRampToValueAtTime(.0001, end);
  jelly.connect(sway); jelly.connect(quake); quake.connect(skin.gain);
  skin.connect(drive); drive.connect(lid); lid.connect(level); level.connect(out);
  const nodes: AudioNode[] = [sway, quake, skin, drive, lid, level];
  // (a round skin's own overtones: 1, 1.59, 2.14; and an octave for the overtones to grip)
  for (const [ratio, gain, type, dies] of [[1, .8, 'sine', 1], [1.593, .3, 'sine', .4], [2, .26, 'triangle', .85], [2.136, .16, 'sine', .25]] as const) {
    const o = ctx.createOscillator(), g = ctx.createGain(), stop = now + long * dies;
    o.type = type; o.frequency.setValueAtTime(f * ratio * 2.5, now); o.frequency.setTargetAtTime(f * ratio, now, .026);
    g.gain.setValueAtTime(gain, now); if (dies < 1) g.gain.exponentialRampToValueAtTime(.0001, stop);
    sway.connect(o.detune); o.connect(g); g.connect(skin); o.start(now); o.stop(stop + .01); tidy(o, [g]);
  }
  // The wobble has a mouth of its own, opening and closing on the way: this is the part of it that is heard on anything.
  const wow = ctx.createBiquadFilter(), gape = ctx.createGain(), loud = ctx.createGain(), dull = ctx.createBiquadFilter();
  wow.type = 'lowpass'; wow.Q.value = 7; glide(wow.frequency, now, long, [600, 330, 220], pitch ** .3);
  gape.gain.setValueAtTime(0, now); gape.gain.linearRampToValueAtTime(950, now + .08); gape.gain.linearRampToValueAtTime(500, end); jelly.connect(gape); gape.connect(wow.detune);
  dull.type = 'lowpass'; dull.frequency.value = 900; dull.Q.value = .5;
  // (the deeper it goes the less of it an ear makes out, and the more it is given)
  const much = pitch < 1 ? pitch ** -.9 : 1;
  loud.gain.setValueAtTime(.0001, now); loud.gain.linearRampToValueAtTime((.5 + .32 * power) * much, now + .012); loud.gain.exponentialRampToValueAtTime((.24 + .1 * power) * much, now + long * .35); loud.gain.exponentialRampToValueAtTime(.09, now + long * .75); loud.gain.exponentialRampToValueAtTime(.0001, end);
  wow.connect(dull); dull.connect(loud); loud.connect(out); nodes.push(wow, gape, loud, dull);
  for (const [ratio, gain] of [[1, .5], [2.006, .6], [3.01, .22]] as const) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * ratio * 2, now); o.frequency.setTargetAtTime(f * ratio, now, .03); g.gain.value = gain;
    sway.connect(o.detune); o.connect(g); g.connect(wow); o.start(now); o.stop(end + .01); tidy(o, [g]);
  }
  jelly.start(now); jelly.stop(end + .02); tidy(jelly, nodes);
  // The palms: a big wet one, and the other a hair behind it.
  for (let i = 0; i < hands; i++) {
    const at = i * .013, k = (.55 + .45 * Math.min(1, power)) * (i ? .7 : 1);
    air(ctx, out, now, { type: 'bandpass', from: 1500 * pitch ** .4, to: 380, q: .7, gain: 1.25 * k, attack: .0015, decay: .085, at });
    air(ctx, out, now, { type: 'bandpass', from: 620, to: 210, q: .8, gain: 1.1 * k, attack: .003, decay: .16, at });
  }
  // (and what is round it goes on slapping, for a moment)
  air(ctx, flutter(ctx, out, now + .03, .3 + .18 * power, 31, 12, .85, 'sine'), now, { type: 'bandpass', from: 1050, to: 420, q: .9, gain: .5 * Math.min(1, .4 + power), attack: .02, decay: .2 + .16 * power, at: .03 });
  // What is inside it slops about.
  air(ctx, flutter(ctx, out, now + .04, long * .8 + .1, 9, 3.4, .85, 'sine'), now, { type: 'lowpass', from: 620, to: 210, gain: .34 * power, attack: .06, hold: long * .15, decay: long * .6, at: .04 });
  if (power > .6) {
    air(ctx, out, now, { type: 'lowpass', from: 260, to: 52, gain: .95 * power, attack: .02, hold: .08, decay: 1.35 * power });
    tone(ctx, out, now, { from: 47 * Math.sqrt(pitch), to: 27, gain: .22 * power, attack: .02, decay: 1.2 * power });
  }
  return long + .1;
}

// ---- throats -------------------------------------------------------------------------------------------------------

/** What a mouth does to a note: the middles of its first two resonances, in a head the size of his. */
const MOUTH = { mm: [185, 640], oo: [235, 520], oh: [340, 640], uh: [430, 860], ah: [560, 980], eh: [420, 1330], ng: [260, 1560], ee: [215, 1750] } as const;
type Mouth = keyof typeof MOUTH;
interface Throat { /** How much smaller its mouth is than his. */ small: number; /** How brassy: how many times its note its lid opens. */ bright: number; sub: number; air: number; }
const KING: Throat = { small: 1, bright: 11, sub: .08, air: .12 }, GROM: Throat = { small: 2.15, bright: 4.5, sub: 0, air: .06 }, GULL: Throat = { small: 1.75, bright: 3.4, sub: 0, air: .05 };
interface Cry {
  at?: number; for: number;
  /** Its note, Hz: through these one after another. */
  hz: readonly number[];
  mouth: Mouth; into?: Mouth; loud?: number;
  /** `held`: up at once, down at the end. `swell`: louder and louder until it is cut off: an effort. */
  shape?: 'held' | 'swell';
  /** The walrus in it, 0..1, and how fast it goes (Hz). */
  gargle?: number; rate?: number;
  /** A singer's wobble, in cents. */
  wobble?: number;
  attack?: number;
}
/** `most`: how far off its note it may be this time (semitones). `timed`: it is over when something else is, so it is never longer or shorter; nor is an effort, which ends on a blow. */
function cry(ctx: AudioContext, open: Out, now: number, who: Throat, gain: number, said: readonly Cry[], most = .5, timed = false): number {
  const note = off(most), slow = timed || said.some(c => c.shape === 'swell') ? 1 : between(.96, 1.04), line = said.map((c): Cry => ({ ...c, at: (c.at ?? 0) * slow, for: c.for * slow, hz: c.hz.map(hz => hz * note) }));
  let length = 0; for (const c of line) length = Math.max(length, (c.at ?? 0) + c.for);
  const out = cushion(ctx, open, now, length + .1, .8);
  for (const c of line) {
    const start = now + (c.at ?? 0), end = start + c.for, loud = gain * (c.loud ?? 1), up = Math.min(c.attack ?? .035, c.for * .4), top = Math.max(...c.hz);
    const a = MOUTH[c.mouth], b = MOUTH[c.into ?? c.mouth], lips = ctx.createGain(), chop = ctx.createGain(), lid = ctx.createBiquadFilter(), plain = ctx.createGain();
    lips.gain.setValueAtTime(.0001, start);
    if (c.shape === 'swell') { lips.gain.linearRampToValueAtTime(loud * .3, start + up); lips.gain.exponentialRampToValueAtTime(loud, start + c.for * .93); lips.gain.exponentialRampToValueAtTime(.0001, end + .05); }
    else { lips.gain.linearRampToValueAtTime(loud, start + up); lips.gain.linearRampToValueAtTime(loud * .8, start + Math.max(up + .01, c.for * .7)); lips.gain.linearRampToValueAtTime(loud * .02, end + .02); lips.gain.linearRampToValueAtTime(0, end + .05); }
    const nodes: AudioNode[] = [lips, chop, lid, plain], stop = end + .06;
    lips.connect(out); chop.connect(lips);
    const walrus = c.gargle ?? 0; chop.gain.value = 1 - walrus * .5;
    if (walrus > 0) { shake(ctx, chop.gain, start, stop - start, c.rate ?? 19, (c.rate ?? 19) * 1.35, walrus * .5, 'triangle'); shake(ctx, chop.gain, start, stop - start, (c.rate ?? 19) * .37, (c.rate ?? 19) * .53, walrus * .22, 'sine'); }
    // The horn: a lid that opens as he blows harder. The mouth: two rings of it.
    lid.type = 'lowpass'; lid.Q.value = .7;
    glide(lid.frequency, start, c.for, c.shape === 'swell' ? [c.hz[0] * 2.4, top * who.bright * .5, top * who.bright] : [top * who.bright * .5, top * who.bright, top * who.bright * .5, c.hz[c.hz.length - 1] * 2]);
    plain.gain.value = .34; lid.connect(plain); plain.connect(chop);
    const rings: BiquadFilterNode[] = [];
    for (let i = 0; i < 2; i++) {
      const ring = ctx.createBiquadFilter(), level = ctx.createGain();
      ring.type = 'bandpass'; ring.Q.value = [3.2, 4.6][i]; level.gain.value = [2.9, 2.6][i]; glide(ring.frequency, start, c.for, [a[i] * who.small, b[i] * who.small]);
      ring.connect(level); level.connect(chop); rings.push(ring); nodes.push(ring, level);
    }
    const sway = ctx.createOscillator(), depth = ctx.createGain();
    glide(sway.frequency, start, c.for, [5.1, 6.3]); depth.gain.setValueAtTime(0, start); depth.gain.linearRampToValueAtTime(c.wobble ?? 14, start + c.for * .5);
    sway.connect(depth); sway.start(start); sway.stop(stop); nodes.push(depth);
    for (const [ratio, off, level, type] of [[1, -8, .5, 'sawtooth'], [1, 9, .5, 'sawtooth'], [.5, 0, who.sub, 'triangle']] as const) {
      if (!level) continue;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.detune.value = off; glide(o.frequency, start, c.for, c.hz, ratio); depth.connect(o.detune); g.gain.value = level; o.connect(g);
      if (ratio === .5) g.connect(chop); else { g.connect(lid); for (const ring of rings) g.connect(ring); }
      o.start(start); o.stop(stop); tidy(o, [g]);
    }
    tidy(sway, nodes);
    air(ctx, out, now, { type: 'bandpass', from: a[1] * who.small * 1.6, to: b[1] * who.small * 1.6, q: .9, gain: loud * who.air, attack: c.for * (c.shape === 'swell' ? .8 : .2), decay: c.for * (c.shape === 'swell' ? .2 : .8), at: c.at });
  }
  return length + .1;
}

// ---- things --------------------------------------------------------------------------------------------------------

/** The bell off a channel marker: struck, `strength` hard; its hum outlasts the rest of it. */
function bell(ctx: AudioContext, out: Out, now: number, strength: number, at = 0, seconds = 1.7, hz = 587): void {
  for (const [ratio, level] of [[.5, .16], [1, .34], [1.004, .16], [1.19, .2], [1.51, .1], [2.01, .24], [2.74, .13], [3.76, .09], [5.42, .05]] as const)
    tone(ctx, out, now, { from: hz * ratio, to: hz * ratio * .998, gain: level * strength, attack: .002, decay: seconds / ratio ** .55, at });
  air(ctx, out, now, { type: 'bandpass', from: 3900, to: 2600, q: 1.6, gain: .3 * strength, attack: .001, decay: .025, at });
}
/** A hollow log, knocked on. */
function wood(ctx: AudioContext, out: Out, now: number, hz: number, strength: number, at = 0): void {
  tone(ctx, out, now, { from: hz * 1.25, to: hz, gain: .7 * strength, attack: .002, glide: .03, decay: 24 / hz + .06, at });
  tone(ctx, out, now, { type: 'triangle', from: hz * 2.43, to: hz * 2.38, gain: .3 * strength, attack: .001, decay: 13 / hz + .02, at });
  tone(ctx, out, now, { from: hz * 4.1, to: hz * 4, gain: .14 * strength, attack: .001, decay: .04, at });
  air(ctx, out, now, { type: 'bandpass', from: hz * 7, to: hz * 4, q: 1.3, gain: .42 * strength, attack: .001, decay: .028, at });
}
/** Timber that is being asked too much of. */
function creak(ctx: AudioContext, out: Out, now: number, seconds: number, from: number, to: number, gain: number, at = 0): void {
  air(ctx, flutter(ctx, out, now + at, seconds, 17, 31, .9, 'sawtooth'), now, { type: 'bandpass', from, to, q: 8, gain: gain * 1.4, attack: seconds * .35, hold: seconds * .35, decay: seconds * .3, at });
}
/** `n` of them, anywhere in `seconds`: a bubble is a note that goes up as it gets away. `big`: 1 is his, 0 a stool's; under 0 they are smaller still, and heard over other things. */
function bubbles(ctx: AudioContext, out: Out, now: number, n: number, seconds: number, big: number, gain: number, at = 0): void {
  for (let i = 0; i < n; i++) {
    const hz = mix(520, 150, big) * between(.7, 1.6), t = at + seconds * ((i + roll() * .8) / n);
    tone(ctx, out, now, { from: hz, to: hz * between(1.7, 2.4), gain: gain * between(.5, 1), attack: .008, decay: mix(.05, .12, Math.max(0, big)), at: t });
  }
}
/** Drops coming down again. */
function patter(ctx: AudioContext, out: Out, now: number, n: number, from: number, seconds: number, gain: number): void {
  for (let i = 0; i < n; i++) { const k = i / n; air(ctx, out, now, { type: 'bandpass', from: between(1700, 4200), to: 1300, q: 3.5, gain: gain * (1 - k * .7) * between(.5, 1), attack: .001, decay: .035, at: from + seconds * k + between(0, .04) }); }
}
/** Water knocked up into the air, and what of it comes down. */
function splashOf(ctx: AudioContext, out: Out, now: number, k: number, at = 0): void {
  tone(ctx, out, now, { from: 150 - 60 * k, to: 34, gain: .3 + .6 * k, attack: .006, decay: .3 + .5 * k, at });
  air(ctx, out, now, { type: 'lowpass', from: 2100 + 1100 * k, to: 240, gain: .34 + .38 * k, attack: .012, hold: .04 + .08 * k, decay: .5 + .9 * k, at });
  air(ctx, out, now, { type: 'bandpass', from: 760, to: 300, q: 1.1, gain: .3 + .4 * k, attack: .02, decay: .35 + .4 * k, at });
  air(ctx, out, now, { type: 'highpass', from: 2300, to: 5400, gain: .05 + .11 * k, attack: .1 + .14 * k, hold: .2 * k, decay: .5 + 1.1 * k, at: at + .05 });
  patter(ctx, out, now, Math.round(5 + 10 * k), at + .3 + .3 * k, .5 + .7 * k, .1 + .1 * k);
}
/** Something let out of something it was stuck in. */
function pop(ctx: AudioContext, out: Out, now: number, hz: number, gain: number, at = 0): void {
  tone(ctx, out, now, { from: hz, to: hz * 3.6, gain, attack: .003, decay: .085, glide: .07, at });
  air(ctx, out, now, { type: 'bandpass', from: hz * 4, to: hz * 10, q: 1.4, gain: gain * .8, attack: .002, decay: .06, at });
}
/** A slide whistle, on its way down: over at `seconds` to the millisecond. */
function slide(ctx: AudioContext, out: Out, now: number, from: number, to: number, seconds: number, gain: number, at = 0): void {
  const start = now + at, end = start + seconds, level = ctx.createGain(), sway = ctx.createOscillator(), depth = ctx.createGain();
  level.gain.setValueAtTime(.0001, start); level.gain.linearRampToValueAtTime(gain * .5, start + Math.min(.09, seconds * .3)); level.gain.linearRampToValueAtTime(gain, end - .02); level.gain.linearRampToValueAtTime(.0001, end);
  sway.frequency.value = 7.2; depth.gain.value = 26; sway.connect(depth);
  for (const [ratio, k] of [[1, 1], [2, .13], [3, .05]] as const) {
    const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = k; glide(o.frequency, start, seconds, [from, from * .94, Math.sqrt(from * to) * 1.08, to], ratio);
    depth.connect(o.detune); o.connect(g); g.connect(level); o.start(start); o.stop(end + .01); tidy(o, [g]);
  }
  level.connect(out); sway.start(start); sway.stop(end + .02); tidy(sway, [level, depth]);
  air(ctx, out, now, { type: 'bandpass', from: from * 1.02, to, q: 7, gain: gain * .5, attack: seconds * .6, decay: seconds * .4, at });
}
/** A spring: how a log says goodbye to somebody. */
function spring(ctx: AudioContext, out: Out, now: number, hz: number, k: number, gain: number): void {
  const long = .32 + .3 * k, o = ctx.createOscillator(), o2 = ctx.createOscillator(), level = ctx.createGain(), sway = ctx.createOscillator(), depth = ctx.createGain(), lid = ctx.createBiquadFilter();
  o.type = 'triangle'; o2.type = 'sawtooth'; o2.detune.value = 6; lid.type = 'lowpass'; lid.frequency.value = hz * 9; lid.Q.value = .7;
  for (const x of [o, o2]) { glide(x.frequency, now, long, [hz, hz * (2.1 + .7 * k), hz * (2.9 + 1.1 * k)]); depth.connect(x.detune); }
  glide(sway.frequency, now, long, [15, 26]); depth.gain.setValueAtTime(260, now); depth.gain.exponentialRampToValueAtTime(20, now + long); sway.connect(depth);
  level.gain.setValueAtTime(.0001, now); level.gain.linearRampToValueAtTime(gain, now + .006); level.gain.exponentialRampToValueAtTime(gain * .4, now + long * .55); level.gain.exponentialRampToValueAtTime(.0001, now + long);
  const half = ctx.createGain(); half.gain.value = .22; o.connect(lid); o2.connect(half); half.connect(lid); lid.connect(level); level.connect(out);
  for (const x of [o, o2, sway]) { x.start(now); x.stop(now + long + .02); } tidy(sway, [level, depth, lid, half, o, o2]);
}
let hump: Float32Array<ArrayBuffer> | null = null;
/** Noise that comes up and goes again without a corner in it: one length of a bed, to be laid half over the next. */
function lay(ctx: Ctx, out: Out, now: number, seconds: number, gain: number, type: BiquadFilterType, from: number, to: number, q: number): void {
  if (!hump) { hump = new Float32Array(65); for (let i = 0; i < 65; i++) hump[i] = Math.sin(Math.PI * i / 64); hump[64] = 0; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), k = ctx.createGain();
  s.buffer = grain(ctx); s.loop = true; f.type = type; f.Q.value = q; glide(f.frequency, now, seconds, [from, to, from]);
  g.gain.value = 0; g.gain.setValueCurveAtTime(hump, now, seconds); k.gain.value = gain;
  s.connect(f); f.connect(g); g.connect(k); k.connect(out); s.start(now, roll() * 2); s.stop(now + seconds); tidy(s, [f, g, k]);
}
let owner: Ctx | null = null, sea: AudioBuffer | null = null;
function grain(ctx: Ctx): AudioBuffer {
  if (owner === ctx && sea) return sea;
  sea = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); owner = ctx;
  const data = sea.getChannelData(0), d = dice(0x7a11c0de); for (let i = 0; i < data.length; i++) data[i] = d() * 2 - 1;
  return sea;
}

// ---- every sound of the fight --------------------------------------------------------------------------------------

type Build = (ctx: AudioContext, out: Out, now: number) => number;
const make = (vol: number, gap: number, build: Build): Cue => ({ vol, gap, build });
/** A blow: everything in it comes at once, and none of it over the ceiling. */
const blow = (vol: number, gap: number, build: Build): Cue => make(vol, gap, (ctx, out, now) => build(ctx, cushion(ctx, out, now, 3.5, 1.25), now));
/** Each of the nine a step higher than the last, and so on up for the bounces of the end. */
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31] as const, C5 = 523.25;

export const cue = {
  // His drum. ---------------------------------------------------------------------------------------------------------
  /** Both hands. 1 shakes the room. */
  boom: (power = 1, pitch = 1): Cue => make(.8 + .24 * Math.min(1.4, power), .09, (ctx, out, now) => belly(ctx, out, now, clamp(power, .12, 1.4), pitch, 2)),
  /** Both of the rider's feet, at the end. `n`, `of` so many: each is deeper than the last, and bigger; and the last of them wobbles on, slower and slower, until there is no more of it. */
  bounce: (n: number, of: number): Cue => {
    const k = (n - 1) / Math.max(1, of - 1); return make(.95 + .1 * k, .09, (ctx, room, now) => {
      if (n < of) return belly(ctx, room, now, 1.05 + .35 * k, semis(-10 * k), 2);
      const out = cushion(ctx, room, now, 4.5, 1.3), long = belly(ctx, out, now, 1.4, semis(-10), 2, 1.7);
      tone(ctx, out, now, { from: 74, to: 24, gain: .42, attack: .4, decay: 3.2 }); return long;
    });
  },
  /** One hand. `left`: how many leaps are still to come: the last pat is always the same note, so the ear can count down to it. */
  pat: (left = 1): Cue => make(.66, .12, (ctx, out, now) => belly(ctx, out, now, .27, 2 / semis(2 * clamp(left - 1, 0, 4)), 1)),
  /** His seat, on whatever it comes down on: the air goes out from under it, and the wood has something to say. There is no drum in it: a slap is a promise. */
  seat: (): Cue => make(1, .2, (ctx, out, now) => {
    air(ctx, out, now, { type: 'bandpass', from: 1500, to: 380, q: .8, gain: .7, attack: .05, decay: .4, at: .06 }); tone(ctx, out, now, { from: 92, to: 38, gain: .4, attack: .012, decay: .3 });
    air(ctx, flutter(ctx, out, now + .2, .75, 13, 22, .95), now, { type: 'bandpass', from: 720, to: 400, q: 8, gain: 1.6, attack: .2, hold: .2, decay: .3, at: .2 }); return 1;
  }),
  /** The rider, off a part of him that counts for nothing: rubber, and no slap in that either. */
  dull: (): Cue => make(.8, .12, (ctx, out, now) => { tone(ctx, out, now, { from: 215, to: 90, gain: .75, attack: .004, decay: .17, glide: .1 }); spring(ctx, out, now, 124 * off(), .1, .4); return .5; }),
  /** The one slap from the sandbank: a tiny boom, and all that water in between. */
  farBoom: (): Cue => make(.5, .3, (ctx, out, now) => belly(ctx, through(ctx, out, now, 1.4, 900, 420), now, .3, 1.7, 2) + .4),
  /** The new king's. The same drum, three octaves up. */
  pip: (): Cue => make(.24, .1, (ctx, out, now) => { belly(ctx, out, now, .14, 9.5, 1); tone(ctx, out, now, { type: 'triangle', from: 1420, to: 940, gain: .34, attack: .003, decay: .13, glide: .05 }); return .8; }),

  // His voice: a foghorn, a tuba, a walrus. ---------------------------------------------------------------------------
  /** In past a palate as thick as a boot; out through a small hole. */
  snore: (): Cue => make(.92, .8, (ctx, out, now) => {
    air(ctx, flutter(ctx, out, now, .97, 19, 29, .9, 'sawtooth'), now, { type: 'bandpass', from: 210, to: 560, q: 1.2, gain: .8, attack: .55, hold: .2, decay: .22 });
    cry(ctx, out, now, KING, .4, [{ for: .92, hz: [44, 52, 63], mouth: 'mm', into: 'ng', shape: 'swell', gargle: .9, rate: 21 }]);
    slide(ctx, out, now, 1040, 610, .8, .07, 1.16);
    air(ctx, flutter(ctx, out, now + 1.12, .9, 27, 15, .85), now, { type: 'lowpass', from: 420, to: 190, gain: .4, attack: .2, hold: .3, decay: .4, at: 1.12 });
    return 2.1;
  }),
  /** A yawn as wide as he is; `seconds` of it, and he tastes his mouth afterwards. */
  yawn: (seconds = 1.3): Cue => make(.68, 1, (ctx, out, now) => {
    air(ctx, out, now, { type: 'bandpass', from: 380, to: 1300, q: 1.1, gain: .22, attack: seconds * .4, decay: seconds * .3 });
    cry(ctx, out, now, KING, .5, [{ for: seconds * .56, hz: [66, 104, 158, 176], mouth: 'oo', into: 'ah', attack: .2, wobble: 30 }, { at: seconds * .54, for: seconds * .5, hz: [172, 118, 74, 52], mouth: 'ah', into: 'oo', gargle: .35, rate: 17, wobble: 40 }]);
    for (const at of [1.08, 1.2]) { air(ctx, out, now, { type: 'bandpass', from: 900, to: 1900, q: 3, gain: .3, attack: .003, decay: .03, at: seconds * at }); bubbles(ctx, out, now, 1, .05, .3, .14, seconds * at + .02); }
    return seconds * 1.3 + .2;
  }),
  /** Sand pouring off him. */
  pour: (seconds = 1.2): Cue => make(.6, .5, (ctx, out, now) => {
    air(ctx, flutter(ctx, out, now, seconds + .1, 34, 13, .5), now, { type: 'bandpass', from: 1500, to: 3400, q: .6, gain: .4, attack: .07, hold: seconds * .3, decay: seconds * .7 });
    air(ctx, out, now, { type: 'lowpass', from: 420, to: 120, gain: .5, attack: .05, decay: seconds * .7 }); return seconds + .2;
  }),
  /** THE FOGHORN: he is up, he is on his throne, look at him. It ends as they all do, falling off its own note. */
  horn: (seconds = 1.25): Cue => make(1.1, 1.5, (ctx, out, now) => {
    cry(ctx, out, now, KING, .62, [{ for: seconds * .74, hz: [71, 82.5, 82.5, 82], mouth: 'oh', into: 'ah', attack: .09, wobble: 10, gargle: .16, rate: 27 }, { at: seconds * .66, for: seconds * .4, hz: [81, 62, 42], mouth: 'ah', into: 'oo', gargle: .55, rate: 15 }]);
    cry(ctx, out, now, KING, .24, [{ at: .03, for: seconds * .72, hz: [107, 123.5, 123.5], mouth: 'oh', into: 'ah', attack: .1, wobble: 10 }]);
    return seconds + .3;
  }),
  /** Staff up over his head: the bell on it, as it leaves the ground, and a heave that climbs, and is at its top as the blow falls. `again`: straight up from the last blow, and harder work. */
  heave: (seconds = 1.6, again = false): Cue => make(.74, .4, (ctx, out, now) => {
    const k = again ? semis(3) : 1; bell(ctx, out, now, again ? .8 : .5, .02, .9, 587 * k);
    cry(ctx, out, now, KING, .62, [{ for: seconds, hz: [50 * k, 56 * k, 63 * k, 78 * k, 112 * k], mouth: 'mm', into: 'ah', shape: 'swell', gargle: .42, rate: 16, attack: .05, loud: 1 }]);
    air(ctx, out, now, { type: 'bandpass', from: 170, to: 620, q: 1, gain: .4, attack: seconds * .45, decay: seconds * .4 }); return seconds + .1;
  }),
  /** Staff drawn back low: through his nose, two notes, down and up. */
  wind: (seconds = 1.1): Cue => make(1.12, .4, (ctx, out, now) => {
    cry(ctx, out, now, KING, .55, [{ for: seconds * .42, hz: [96, 68], mouth: 'ng', gargle: .5, rate: 23 }, { at: seconds * .44, for: seconds * .55, hz: [66, 84, 132], mouth: 'ng', into: 'ah', shape: 'swell', gargle: .3, rate: 23 }]);
    air(ctx, out, now, { type: 'bandpass', from: 260, to: 1150, q: 1.4, gain: .42, attack: seconds * .85, decay: seconds * .13 }); bell(ctx, out, now, .12, seconds * .12, .6); return seconds + .1;
  }),
  /** Both arms up: a gasp, and he fills, and fills, and his skin creaks like a balloon. */
  fill: (seconds = 1.1): Cue => make(.78, .3, (ctx, out, now) => {
    air(ctx, out, now, { type: 'bandpass', from: 1050, to: 2900, q: 1.4, gain: .62, attack: Math.min(.17, seconds * .28), decay: .09 });
    air(ctx, flutter(ctx, out, now, seconds, 12, 25, .4, 'sine'), now, { type: 'bandpass', from: 240, to: 1500, q: 1.5, gain: .62, attack: seconds * .9, decay: seconds * .08 });
    cry(ctx, out, now, KING, .46, [{ for: seconds * .97, hz: [46, 55, 74], mouth: 'oo', into: 'oh', shape: 'swell', gargle: .2 }]);
    for (const at of [.45, .72]) tone(ctx, out, now, { type: 'triangle', from: 290 + 200 * at, to: 470 + 260 * at, gain: .07, attack: .05, decay: .16, at: seconds * at }); return seconds + .1;
  }),
  /** Down on his haunches: a tuba going downstairs, and the log under him with something to say about it. */
  squat: (seconds = 1): Cue => make(1.15, .4, (ctx, out, now) => {
    const k = off();
    cry(ctx, out, now, KING, .6, [{ for: seconds * .96, hz: [104, 88, 66, 49], mouth: 'ah', into: 'oo', shape: 'swell', gargle: .5, rate: 15, attack: .04, loud: .95 }]);
    creak(ctx, out, now, seconds * .8, 430 * k, 270 * k, .5, seconds * .12); return seconds + .1;
  }),
  /** Up he goes. */
  hup: (): Cue => make(.74, .3, (ctx, out, now) => {
    cry(ctx, out, now, KING, .62, [{ for: .27, hz: [84, 168, 190], mouth: 'uh', into: 'ah', attack: .015 }]); const k = off(); tone(ctx, out, now, { from: 74 * k, to: 190 * k, gain: .5, attack: .01, decay: .3, glide: .22 });
    air(ctx, out, now, { type: 'bandpass', from: 280, to: 1900, q: .9, gain: .7, attack: .1, decay: .42 }); return .6;
  }),
  /** Something short, thrown with the whole of him. */
  hah: (): Cue => make(.8, .3, (ctx, out, now) => { cry(ctx, out, now, KING, .55, [{ for: .2, hz: [96, 150, 104], mouth: 'ah', attack: .012 }]); air(ctx, out, now, { type: 'bandpass', from: 420, to: 2100, q: 1.2, gain: .5, attack: .05, decay: .24 }); return .4; }),
  /** A coconut held up over his head: a short one. `two`: one in each hand, and it is two of the same, the second higher: as many as he has. */
  hold: (seconds = .5, two = false): Cue => make(two ? 1.2 : .98, .3, (ctx, out, now) => cry(ctx, out, now, KING, .52, two
    ? [{ for: seconds * .42, hz: [74, 78, 96], mouth: 'mm', into: 'uh', gargle: .35, rate: 21 }, { at: seconds * .47, for: seconds * .53, hz: [99, 107, 155], mouth: 'mm', into: 'uh', shape: 'swell', gargle: .35, rate: 21 }]
    : [{ for: seconds, hz: [74, 80, 116], mouth: 'mm', into: 'uh', shape: 'swell', gargle: .35, rate: 21 }])),
  /** The breath goes out of him as he lands on it. */
  oof: (n = 0): Cue => make(.8, .25, (ctx, out, now) => { cry(ctx, out, now, KING, .6, [{ for: .34 + .06 * n, hz: [150 - 14 * n, 84 - 8 * n, 52], mouth: 'uh', into: 'oo', attack: .012, gargle: .3, rate: 18 }]); air(ctx, out, now, { type: 'bandpass', from: 900, to: 320, q: .9, gain: .3, attack: .02, decay: .3 }); return .5; }),
  /** Leaning back on it. `n`: which pull; each a little higher, and more hurt. */
  tug: (n = 0): Cue => make(1.08, .4, (ctx, out, now) => {
    const k = Math.min(n, 5); cry(ctx, out, now, KING, .55, [{ for: .56, hz: [58 + 5 * k, 72 + 8 * k, 80 + 9 * k], mouth: 'mm', into: 'eh', shape: 'swell', gargle: .65, rate: 22 }, { at: .6, for: .2, hz: [92 + 6 * k, 58], mouth: 'uh', into: 'oo', loud: .55 }]);
    creak(ctx, out, now, .5, 520 + 40 * k, 700 + 60 * k, .42, .05); return .9;
  }),
  /** It comes out, and he with it. */
  freed: (): Cue => make(.58, .5, (ctx, out, now) => {
    pop(ctx, out, now, 130, .8); air(ctx, out, now, { type: 'lowpass', from: 900, to: 200, gain: .5, attack: .004, decay: .3 }); bell(ctx, out, now, .5, .03, 1.2);
    cry(ctx, out, now, KING, .5, [{ at: .06, for: .46, hz: [92, 196, 168, 128], mouth: 'oh', into: 'uh', wobble: 60 }]); return 1.4;
  }),
  /** Nobody told him it would hurt. `n`: which hit it is: he takes each worse than the last. */
  ow: (n = 0): Cue => make(.76, .3, (ctx, out, now) => {
    const k = semis(Math.min(n, 9) * .5); cry(ctx, out, now, KING, .62, [{ for: .24, hz: [130 * k, 262 * k, 250 * k], mouth: 'ah', into: 'ee', attack: .012, wobble: 0 }, { at: .22, for: .62, hz: [246 * k, 150 * k, 74], mouth: 'eh', into: 'oo', gargle: .5, rate: 14, wobble: 70 }], .15); return .95;
  }),
  /** Round and round with his own drum still going in him. */
  giddy: (): Cue => make(.66, .8, (ctx, out, now) => cry(ctx, out, now, KING, .5, [0, 1, 2, 3].map((i): Cry => ({ at: .1 + i * (.24 + .03 * i), for: .24 + .035 * i, hz: [150 - 17 * i, 104 - 14 * i, 138 - 18 * i], mouth: 'oo', into: i % 2 ? 'oh' : 'uh', loud: 1 - i * .17, wobble: 90 })))),
  /** Hmph. */
  sulk: (): Cue => make(.98, .5, (ctx, out, now) => { cry(ctx, out, now, KING, .55, [{ for: .2, hz: [84, 92], mouth: 'mm', gargle: .4 }, { at: .25, for: .42, hz: [98, 60, 46], mouth: 'mm', into: 'ng', gargle: .5, rate: 15 }]); air(ctx, out, now, { type: 'bandpass', from: 700, to: 1100, q: 1.1, gain: .4, attack: .02, decay: .2, at: .26 }); return .8; }),
  /** His toe: once for finding out, and four hops. */
  toe: (): Cue => make(.8, .8, (ctx, out, now) => cry(ctx, out, now, KING, .52, [{ for: .34, hz: [150, 290, 276], mouth: 'oo', into: 'ee', attack: .012 }, ...[0, 1, 2, 3].map((i): Cry => ({ at: .42 + i * .25, for: .17, hz: [150 - 6 * i, 212 - 14 * i, 140 - 10 * i], mouth: 'oo', into: 'ah', attack: .012, loud: .82 - .13 * i }))])),
  /** Where has he gone? It ends as a question. */
  hm: (way = 1): Cue => make(.98, .6, (ctx, out, now) => cry(ctx, out, now, KING, .5, [{ for: .52, hz: way > 0 ? [66, 60, 74, 112] : [74, 64, 82, 126], mouth: 'mm', into: 'ng', attack: .06, gargle: .2 }])),
  /** Pleased with himself: three, low down. */
  smug: (): Cue => make(.7, 7, (ctx, out, now) => cry(ctx, out, now, KING, .5, [0, 1, 2].map((i): Cry => ({ at: i * .19, for: .15, hz: [92 - 6 * i, 70 - 5 * i], mouth: 'oh', into: 'uh', attack: .015, loud: 1 - .12 * i, gargle: .25 })))),
  /** All the breath gone out of him: the squeeze-box goes in, and out. */
  wheeze: (n = 0): Cue => make(.6, .5, (ctx, out, now) => {
    const k = 1 - .06 * Math.min(n, 4); cry(ctx, out, now, KING, .46, [{ for: .52, hz: [148 * k, 112 * k, 78 * k], mouth: 'ah', into: 'oh', gargle: .35, rate: 13, attack: .06 }]);
    for (const hz of [392, 466]) tone(ctx, out, now, { type: 'sawtooth', from: hz * k, to: hz * k * .72, gain: .035, attack: .08, decay: .5 });
    air(ctx, out, now, { type: 'bandpass', from: 1150, to: 480, q: .8, gain: .34, attack: .08, decay: .5 }); air(ctx, out, now, { type: 'bandpass', from: 420, to: 980, q: 1.4, gain: .3, attack: .26, decay: .1, at: .6 }); return 1;
  }),
  /** The log has gone from under him: hm? And then he has it. `seconds` from the one to the bottom. */
  dropped: (seconds = .8): Cue => make(.6, .5, (ctx, out, now) => {
    const wait = Math.min(.3, seconds * .4), fall = Math.max(.2, seconds - wait);
    return cry(ctx, out, now, KING, .56, [{ for: wait * .75, hz: [70, 92], mouth: 'mm' }, { at: wait, for: fall, hz: [138, 236, 196, 120], mouth: 'oh', into: 'ah', attack: .02, wobble: 60 }], .5, true);
  }),
  /** Arms going like windmills: whoa, whoa, WHOA. */
  topple: (seconds = 1.4): Cue => make(.64, 1, (ctx, out, now) => {
    const s = seconds; cry(ctx, out, now, KING, .58, [{ for: s * .2, hz: [104, 132], mouth: 'oo', into: 'oh', loud: .7 }, { at: s * .24, for: s * .2, hz: [118, 158], mouth: 'oo', into: 'oh', loud: .85 }, { at: s * .48, for: s * .5, hz: [140, 250, 214, 110], mouth: 'oh', into: 'ah', wobble: 80 }], .5, true);
    slide(ctx, out, now, 1250, 330, s * .5, .1, s * .5); return s + .1;
  }),
  /** Taken out to sea, going round, and saying so for as long as he can be heard. */
  swept: (seconds = 3.6): Cue => make(.55, 2, (ctx, out, now) => {
    const far = through(ctx, out, now, seconds, 2600, 260); cry(ctx, far, now, KING, .6, [0, 1, 2, 3].map((i): Cry => ({ at: i * seconds * .23, for: seconds * .25, hz: [150 - 16 * i, 214 - 26 * i, 118 - 14 * i], mouth: 'oh', into: i % 2 ? 'oo' : 'ah', loud: .95 - .23 * i, wobble: 60, attack: .08 }))); return seconds + .3;
  }),
  /** Far out: what is the matter with it? */
  farHm: (): Cue => make(.42, 1, (ctx, out, now) => cry(ctx, through(ctx, out, now, 1, 850), now, KING, .5, [{ for: .24, hz: [84, 98], mouth: 'mm' }, { at: .34, for: .42, hz: [78, 84, 132], mouth: 'mm', into: 'ng' }]) + .4),
  /** Under, or as good as: he says it in bubbles. */
  gargle: (seconds = .7): Cue => make(.74, .4, (ctx, out, now) => { cry(ctx, through(ctx, out, now, seconds, 420, 760), now, KING, .7, [{ for: seconds, hz: [96, 128, 84], mouth: 'oo', into: 'uh', gargle: .85, rate: 12, wobble: 60 }]); bubbles(ctx, out, now, Math.round(9 * seconds), seconds, .8, .26); return seconds + .3; }),
  /** The rider is dead: a slap, a slap, and the bell. Then he hears what he has said. */
  rimshot: (): Cue => make(.66, 1.2, (ctx, out, now) => {
    belly(ctx, out, now + .1, .24, 1.55, 1); belly(ctx, out, now + .29, .26, 1.95, 1); bell(ctx, out, now, .75, .56, 1.5);
    air(ctx, out, now, { type: 'highpass', from: 5200, to: 7400, gain: .16, attack: .002, decay: .4, at: .56 });
    cry(ctx, out, now, KING, .5, [0, 1, 2, 3].map((i): Cry => ({ at: .92 + i * .19, for: .15, hz: [118 - 9 * i, 80 - 6 * i], mouth: 'ah', into: 'oh', attack: .012, loud: 1 - .13 * i, gargle: .3 }))); return 2.2;
  }),

  // His weight. -------------------------------------------------------------------------------------------------------
  /** Three tonnes of channel marker on the end of a log: driven down into the sand. */
  slam: (power = 1): Cue => blow(.74 + .16 * power, .15, (ctx, out, now) => {
    tone(ctx, out, now, { from: 126, to: 29, gain: 1, attack: .003, decay: .75, glide: .3 }); wood(ctx, out, now, 96, 1); wood(ctx, out, now, 168, .5, .012);
    air(ctx, out, now, { type: 'lowpass', from: 2300, to: 110, gain: .9, attack: .003, decay: .55 }); air(ctx, out, now, { type: 'bandpass', from: 3400, to: 1700, q: .7, gain: .34, attack: .05, decay: 1, at: .05 }); bell(ctx, out, now, .34, .006, .55, 466); return 1.1;
  }),
  /** ...and there it stays: a crunch, and the bell with a hand over it. */
  wedge: (): Cue => make(1.3, .3, (ctx, out, now) => { for (let i = 0; i < 4; i++) air(ctx, out, now, { type: 'bandpass', from: 1500 - 200 * i, to: 620, q: 1.8, gain: .42 - .07 * i, attack: .002, decay: .06, at: i * .036 }); wood(ctx, out, now, 132, .55, .02); bell(ctx, out, now, .22, .05, .3, 440); return .5; }),
  /** The staff all the way round, `seconds` of it: loudest as it goes by, which it does after `pass` of them; higher until then, and lower from there on. */
  sweep: (seconds: number, pass: number): Cue => make(.92, .4, (ctx, out, now) => {
    const up = clamp(pass, .08, seconds * .92), down = Math.max(.24, (seconds - up) * 1.2);
    air(ctx, out, now, { type: 'bandpass', from: 240, to: 1700, q: .9, gain: .9, attack: up, decay: .01 }); air(ctx, out, now, { type: 'bandpass', from: 1700, to: 230, q: .9, gain: .9, attack: .01, decay: down, at: up });
    tone(ctx, out, now, { type: 'triangle', from: 66, to: 132, gain: .42, attack: up, decay: .02, glide: up }); tone(ctx, out, now, { type: 'triangle', from: 132, to: 58, gain: .42, attack: .01, decay: down, at: up });
    for (let i = 0; i < 4; i++) { const at = seconds * (.12 + .24 * i); bell(ctx, out, now, .1 + .05 * (i % 2), at, .35, 587 * (at < up ? 1.05 : .95)); } return Math.max(up + down, seconds * .84 + .5) + .05;
  }),
  /** Air, shoved out of the way. */
  whoosh: (power = 1): Cue => make(1.3 * clamp(power, .3, 1.2), .22, (ctx, out, now) => { air(ctx, out, now, { type: 'bandpass', from: 260, to: 1900, q: 1, gain: .8, attack: .13, decay: .3 }); tone(ctx, out, now, { type: 'triangle', from: 70, to: 150, gain: .3, attack: .12, decay: .22 }); return .5; }),
  /** All the way down: the whistle ends as he lands. */
  whistle: (seconds: number): Cue => make(.32, .3, (ctx, out, now) => { const k = off(); slide(ctx, out, now, 1680 * k, 370 * k, Math.max(.2, seconds), .26); return seconds + .03; }),
  /** Down on a log. `wet`: with the sea under it. */
  land: (power = 1, wet = true): Cue => blow(.7 + .16 * power, .15, (ctx, out, now) => {
    const k = off(); tone(ctx, out, now, { from: 134 * k, to: 27, gain: 1, attack: .003, decay: .7 + .2 * power, glide: .28 }); wood(ctx, out, now, 116 * k, 1); wood(ctx, out, now, 187 * k, .7, .016 * between(.7, 1.6)); wood(ctx, out, now, 141 * k, .4, .11 * between(.9, 1.15));
    air(ctx, out, now, { type: 'lowpass', from: 1900, to: 90, gain: .8, attack: .003, decay: .45 }); if (wet) splashOf(ctx, out, now, .55 + .3 * power, .02); else air(ctx, out, now, { type: 'bandpass', from: 2900, to: 1300, q: .7, gain: .3, attack: .03, decay: .6 }); return wet ? 2.1 : 1.1;
  }),
  /** The throne a storey shorter. Each of the three is harder than the last: his feet, his seat, bare rock. */
  thud: (n = 1): Cue => blow(.86, .3, (ctx, out, now) => {
    tone(ctx, out, now, { from: 140 - 12 * n, to: 24, gain: 1.05, attack: .003, decay: .8 + .12 * n, glide: .3 }); air(ctx, out, now, { type: 'lowpass', from: 1700, to: 70, gain: .95, attack: .003, decay: .6 + .15 * n });
    if (n < 3) { wood(ctx, out, now, 134, 1); wood(ctx, out, now, 98, .9, .06); wood(ctx, out, now, 171, .6, .13); wood(ctx, out, now, 152, .3, .22); } else for (let i = 0; i < 5; i++) air(ctx, out, now, { type: 'bandpass', from: 1500 - 170 * i, to: 520, q: 1.5, gain: .8 - .1 * i, attack: .002, decay: .08, at: .05 + i * .07 });
    if (n > 1) belly(ctx, out, now + .09, .3 + .1 * n, 1.5 - .1 * n, 1); return 1.6;
  }),
  /** His belly over two rims, `seconds` of it: rubber on wood. */
  squeeze: (seconds = 1.4): Cue => make(.7, .5, (ctx, out, now) => {
    for (let i = 0; i < 3; i++) { const s = seconds * .3, at = now + i * seconds * .31, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), up = 1 + .13 * i;
      o.type = 'sawtooth'; glide(o.frequency, at, s, [300 * up, 430 * up, 350 * up]); f.type = 'bandpass'; f.Q.value = 2.6; f.frequency.value = 1000 + 140 * i;
      g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(.3, at + s * .3); g.gain.linearRampToValueAtTime(.2, at + s * .8); g.gain.linearRampToValueAtTime(.0001, at + s); 
      o.connect(f); f.connect(g); g.connect(flutter(ctx, out, at, s, 44, 31, .7, 'sawtooth')); o.start(at); o.stop(at + s + .01); tidy(o, [f, g]); }
    cry(ctx, out, now, KING, .5, [{ for: seconds * .95, hz: [60, 66, 74, 96], mouth: 'mm', into: 'ng', shape: 'swell', gargle: .6, rate: 20 }]); return seconds + .1;
  }),
  /** ...and he is through. */
  squeezed: (): Cue => make(.84, .4, (ctx, out, now) => { pop(ctx, out, now, 118, .85); return Math.max(.3, belly(ctx, out, now + .05, .3, 1.35, 1)); }),
  /** A foot into a post that is not going anywhere. */
  kick: (): Cue => blow(.56, .25, (ctx, out, now) => { wood(ctx, out, now, 118, 1); tone(ctx, out, now, { from: 150, to: 50, gain: .6, attack: .002, decay: .22 }); bell(ctx, out, now, .6, .015, 1.3); bell(ctx, out, now, .22, .19, .8, 620); return 1.5; }),

  // Logs, nuts and water. ---------------------------------------------------------------------------------------------
  /** The neighbours of the log he has landed on: up, and whoever is on one with them. */
  fling: (power = 1): Cue => make(.62 + .2 * Math.min(1.2, power), .12, (ctx, out, now) => { const k = clamp(power, .3, 1.2), note = off(); wood(ctx, out, now, 187 * note, .6); spring(ctx, out, now, 164 * note, k * between(.94, 1.06), .5); air(ctx, out, now, { type: 'bandpass', from: 420, to: 2700, q: 1.1, gain: .55 * k, attack: .07, decay: .4 }); return .8; }),
  /** A log on its way under: it groans, and what was in it comes up. */
  sink: (power = 1): Cue => make(.6 * clamp(power, .5, 1.1), .5, (ctx, out, now) => {
    creak(ctx, out, now, .75, 460, 290, 1.1); tone(ctx, out, now, { from: 190, to: 74, gain: .4, attack: .06, decay: .7 }); bubbles(ctx, out, now, 13, 1.15, .3, .42, .16);
    // (he may be on his way down while this is all there is to say so: his whistle and his weight leave room over them, and this is what is there)
    air(ctx, flutter(ctx, out, now, .85, 19, 32, .9), now, { type: 'bandpass', from: 2300, to: 1350, q: 8, gain: 2, attack: .28, hold: .28, decay: .26 }); bubbles(ctx, out, now, 12, 1.1, -.9, .34, .1); return 1.5;
  }),
  /** Driven right under, in one go. */
  plunge: (power = 1): Cue => make(.44 + .2 * power, .2, (ctx, out, now) => {
    const k = off(); tone(ctx, out, now, { from: 210 * k, to: 46 * k, gain: .75, attack: .008, decay: .42, glide: .3 }); air(ctx, out, now, { type: 'bandpass', from: 1500 * k, to: 240, q: 1.6, gain: .7, attack: .02, decay: .5 * between(.92, 1.08) }); splashOf(ctx, out, now, .4 * power, .02); bubbles(ctx, out, now, 13, 1.3, .7, .34, .24); return 1.9;
  }),
  /** A log coming up again, faster than it meant to. */
  bob: (): Cue => make(.6, .28, (ctx, out, now) => { bubbles(ctx, out, now, 3, .12, .4, .24); pop(ctx, out, now, 104, .7, .1); wood(ctx, out, now, 172, .4, .13); splashOf(ctx, out, now, .12, .12); return 1; }),
  /** A log thrown up by one that has gone down next to it, or let go of itself: out of the sand, or out of the water. */
  up: (wet: boolean): Cue => make(1, .14, (ctx, out, now) => {
    const k = off(); pop(ctx, out, now, 96 * k, .6); wood(ctx, out, now, 158 * k, .7, .02); wood(ctx, out, now, 211 * k, .45, .09 * between(.8, 1.2)); if (wet) { splashOf(ctx, out, now, .14, .01); bubbles(ctx, out, now, 3, .2, .4, .2, .06); } else air(ctx, out, now, { type: 'bandpass', from: 2300, to: 1200, q: .7, gain: .3, attack: .01, decay: .4 }); return 1.1;
  }),
  /** The rider, off his feet. */
  knock: (): Cue => make(.95, .2, (ctx, out, now) => { tone(ctx, out, now, { from: 220, to: 58, gain: .8, attack: .002, decay: .2, glide: .12 }); wood(ctx, out, now, 262, .6); air(ctx, out, now, { type: 'bandpass', from: 1700, to: 500, q: .9, gain: .7, attack: .001, decay: .12 }); return .4; }),
  /** A log in pieces. */
  break: (): Cue => blow(.72, .3, (ctx, out, now) => {
    for (let i = 0; i < 8; i++) air(ctx, out, now, { type: 'bandpass', from: between(1200, 3400), to: 800, q: 1.2, gain: .75 - .07 * i, attack: .001, decay: .05 + .01 * i, at: i * .034 + between(0, .02) });
    tone(ctx, out, now, { from: 170, to: 42, gain: .8, attack: .002, decay: .4 }); for (let i = 0; i < 6; i++) wood(ctx, out, now, between(170, 420), .4 - .05 * i, .08 + i * .075); splashOf(ctx, out, now, .4, .18); return 1.7;
  }),
  /** The bottom of his throne, out like a cork; and off it goes, over and over. */
  cork: (): Cue => make(.92, .4, (ctx, out, now) => {
    pop(ctx, out, now, 190, .85); wood(ctx, out, now, 146, .7); air(ctx, out, now, { type: 'bandpass', from: 1100, to: 3600, q: 1.2, gain: .5, attack: .004, decay: .12 });
    air(ctx, flutter(ctx, out, now + .04, 1.1, 21, 9, .95, 'sine'), now, { type: 'bandpass', from: 1000, to: 380, q: 1.3, gain: 1.1, attack: .05, hold: .1, decay: .95, at: .04 }); return 1.2;
  }),
  /** Off the water like a flat stone. `n`: which. */
  skip: (n = 0): Cue => make(.6 - .08 * Math.min(n, 3), .1, (ctx, out, now) => { air(ctx, out, now, { type: 'bandpass', from: 2300, to: 700, q: .9, gain: .8, attack: .001, decay: .09 }); wood(ctx, out, now, 190 + 26 * n, .5); splashOf(ctx, out, now, .16, .015); return 1; }),
  /** A coconut on its way: smaller than he is, so higher. `second`: of a pair, and lower than the first, which is still in the air. */
  nut: (seconds: number, second = false): Cue => make(.24, .12, (ctx, out, now) => { const k = second ? semis(-4) : 1; slide(ctx, out, now, 2350 * k, 980 * k, Math.max(.2, seconds), .24); return seconds + .03; }),
  /** ...and open. */
  crack: (): Cue => make(.68, .1, (ctx, out, now) => {
    const k = off(1); for (const [hz, at] of [[540, 0], [710, .013], [430, .034]] as const) wood(ctx, out, now, hz * k, .75, at); for (let i = 0; i < 5; i++) air(ctx, out, now, { type: 'highpass', from: between(1900, 3600), to: 1300, gain: .5 - .08 * i, attack: .001, decay: .035, at: .01 + i * .022 });
    tone(ctx, out, now, { from: 230, to: 56, gain: .8, attack: .002, decay: .24 }); splashOf(ctx, out, now, .2, .03); return 1;
  }),
  splash: (power = 1): Cue => blow(.5 + .32 * Math.min(1.3, power), .14, (ctx, out, now) => { const k = clamp(power, .1, 1.3); splashOf(ctx, out, now, k); if (k > .6) bubbles(ctx, out, now, 7, .9, .8, .26, .4); return .9 + 1.7 * k; }),
  /** A wall of sand, `seconds` long, that goes by in `pass`. */
  sand: (seconds: number, pass: number): Cue => make(.84, .2, (ctx, out, now) => {
    const up = clamp(pass, .06, seconds * .85), rest = seconds - up; air(ctx, flutter(ctx, out, now, seconds + .5, 46, 25, .55), now, { type: 'bandpass', from: 620, to: 2100, q: .7, gain: 1.05, attack: up, decay: rest + .45 });
    air(ctx, out, now, { type: 'lowpass', from: 240, to: 110, gain: .75, attack: up, decay: seconds - up + .25 }); air(ctx, out, now, { type: 'highpass', from: 3600, to: 5600, gain: .12, attack: up, decay: seconds - up + .4 }); return seconds + .45;
  }),
  /** A hump of water: it draws itself up, goes by, and leaves its foam behind. */
  swell: (seconds: number, pass: number): Cue => make(.84, .2, (ctx, out, now) => {
    const up = clamp(pass, .12, seconds * .85); air(ctx, out, now, { type: 'lowpass', from: 190, to: 900, gain: .9, attack: up, decay: .3 }); air(ctx, out, now, { type: 'bandpass', from: 330, to: 1150, q: .8, gain: .7, attack: up, decay: .35 }); air(ctx, out, now, { type: 'lowpass', from: 900, to: 230, gain: .7, attack: .06, decay: seconds - up + .6, at: up });
    air(ctx, out, now, { type: 'highpass', from: 2500, to: 4800, gain: .2, attack: .16, decay: seconds - up + .7, at: Math.max(0, up - .1) }); tone(ctx, out, now, { from: 44, to: 82, gain: .35, attack: up, decay: .3, glide: up }); return seconds + .9;
  }),
  /** The sea coming in another step. `n`: 1 to 3, each bigger, and higher. */
  tideIn: (n = 1): Cue => make(.72 + .07 * n, .5, (ctx, out, now) => {
    const k = 1 + .22 * (n - 1); air(ctx, out, now, { type: 'lowpass', from: 170 * k, to: 640 * k, gain: .85, attack: .75, hold: .15, decay: 1.3 }); air(ctx, out, now, { type: 'bandpass', from: 420 * k, to: 1250 * k, q: .8, gain: .95, attack: .9, hold: .1, decay: 1.2 });
    air(ctx, out, now, { type: 'highpass', from: 2300, to: 4700, gain: .15, attack: .8, hold: .3, decay: 1.4, at: .25 }); tone(ctx, out, now, { from: 41 * k, to: 63 * k, gain: .4, attack: .7, decay: 1 }); bubbles(ctx, out, now, 6 + 2 * n, 1.5, .6, .2, .5); return 2.7;
  }),
  /** A step of it gone at a bounce. `n`, `of` so many: each lower than the last, as there is less of it; and at the last somebody has pulled the plug out. */
  tideOut: (n: number, of: number): Cue => n < of ? make(.92, .3, (ctx, out, now) => {
    const k = n / of; air(ctx, out, now, { type: 'lowpass', from: 1500 - 950 * k, to: 190, gain: .85, attack: .16, decay: 1.5 }); air(ctx, flutter(ctx, out, now, 1.45, 5, 9, .55, 'sine'), now, { type: 'bandpass', from: 860 - 330 * k, to: 280 - 60 * k, q: 2.4, gain: 1.1 + .3 * k, attack: .2, decay: 1.2 }); bubbles(ctx, out, now, 9, 1.2, .8, .28, .3);
    // (and over the drum: how it runs off everything it has been standing on)
    air(ctx, out, now, { type: 'bandpass', from: 4200 - 1300 * k, to: 1300 - 500 * k, q: 1.1, gain: .38, attack: .38, hold: .1, decay: 1.1 }); return 1.8;
  }) : make(.66, .5, (ctx, out, now) => {
    // Round it goes, quicker and quicker as there is less of it; and then the hole has only air to swallow.
    air(ctx, flutter(ctx, out, now, 5.6, 2.2, 9.5, .6, 'sine'), now, { type: 'lowpass', from: 2300, to: 230, gain: .9, attack: .3, hold: 2.2, decay: 3.1 });
    air(ctx, flutter(ctx, out, now, 5.5, 3.3, 14, .9, 'sine'), now, { type: 'bandpass', from: 520, to: 165, q: 5, gain: 1.7, attack: .8, hold: 2.2, decay: 2.4 });
    tone(ctx, out, now, { from: 66, to: 31, gain: .34, attack: .5, decay: 3.4 }); bubbles(ctx, out, now, 16, 3, .9, .26, .6);
    for (const [at, k] of [[3.1, 1], [3.5, .94], [3.95, .88], [4.5, .8]] as const) { tone(ctx, out, now, { from: 190 * k, to: 74 * k, gain: .62, attack: .02, decay: .2, at }); tone(ctx, out, now, { from: 92 * k, to: 230 * k, gain: .4, attack: .02, decay: .12, at: at + .17 }); air(ctx, out, now, { type: 'bandpass', from: 640 * k, to: 300, q: 4, gain: .5, attack: .03, decay: .17, at }); }
    air(ctx, flutter(ctx, out, now + 4.9, .5, 21, 38, .8, 'sawtooth'), now, { type: 'bandpass', from: 380, to: 2100, q: 4.5, gain: .75, attack: .42, decay: .05, at: 4.9 }); pop(ctx, out, now, 230, .6, 5.38); return 5.8;
  }),
  /** Air shaken out of the water: what a body leaves. */
  bubbles: (n = 9, seconds = 1): Cue => make(.7, .3, (ctx, out, now) => { bubbles(ctx, out, now, n, seconds, .75, .3); return seconds + .3; }),

  // Groms. `who`: every one of them has a voice of its own. -----------------------------------------------------------
  squeak: (who = 1): Cue => make(.26, .1, (ctx, out, now) => cry(ctx, out, now, GROM, .6, [{ for: .13, hz: [620 * who, 1120 * who], mouth: 'oo', into: 'ee', attack: .008 }])),
  /** Up over the rim. */
  climb: (who = 1): Cue => make(.28, .15, (ctx, out, now) => { bubbles(ctx, out, now, 3, .16, .1, .3); return cry(ctx, out, now, GROM, .5, [{ at: .08, for: .12, hz: [430 * who, 600 * who], mouth: 'uh', into: 'eh', attack: .01 }]); }),
  /** Off the ground. `far`: over to another log, and nearer to you; or only a step to one side. */
  hop: (who = 1, far = true): Cue => make(far ? 1.15 : .8, .12, (ctx, out, now) => {
    if (!far) { tone(ctx, out, now, { type: 'triangle', from: 280 * who, to: 640 * who, gain: .5, attack: .004, decay: .11, glide: .08 }); return .2; }
    for (const [ratio, gain] of [[1, .5], [2.01, .2]] as const) tone(ctx, out, now, { type: 'triangle', from: 260 * who * ratio, to: 820 * who * ratio, gain, attack: .004, decay: .22, glide: .15 }); return .3;
  }),
  /** Gathering for it: it climbs, and shivers, for as long as you have. `spiny`: an urchin's, through its spines. */
  ready: (seconds: number, who = 1, spiny = false): Cue => make(.6, .1, (ctx, out, now) => {
    const k = who * (spiny ? .72 : 1); if (spiny) for (let i = 0; i < 9; i++) air(ctx, out, now, { type: 'bandpass', from: 3600 + 260 * i, to: 3300, q: 5, gain: .12 + .03 * i, attack: .001, decay: .025, at: seconds * i / 9.4 });
    return cry(ctx, out, now, GROM, .55, [{ for: seconds * .97, hz: [380 * k, 440 * k, 560 * k, 900 * k], mouth: 'mm', into: 'ee', shape: 'swell', gargle: .6, rate: 17 }]);
  }),
  lunge: (who = 1): Cue => make(.24, .1, (ctx, out, now) => { air(ctx, out, now, { type: 'bandpass', from: 700, to: 2700, q: 1.2, gain: .4, attack: .05, decay: .2 }); return cry(ctx, out, now, GROM, .6, [{ for: .28, hz: [720 * who, 1080 * who, 640 * who], mouth: 'eh', into: 'ah', attack: .01 }]); }),
  dizzy: (who = 1): Cue => make(.18, .3, (ctx, out, now) => cry(ctx, out, now, GROM, .5, [0, 1, 2].map((i): Cry => ({ at: i * .25, for: .23, hz: [600 * who, 470 * who, 620 * who], mouth: 'oo', into: 'uh', loud: 1 - .22 * i, wobble: 120 })))),
  /** Up in the air, and rather pleased about it. */
  whee: (who = 1): Cue => make(.29, .13, (ctx, out, now) => cry(ctx, out, now, GROM, .6, [{ for: .78, hz: [520 * who, 1240 * who, 1330 * who, 980 * who, 620 * who], mouth: 'oo', into: 'ee', wobble: 70, attack: .02 }])),
  /** Off over the sea, smaller and smaller. */
  spun: (who = 1): Cue => make(.44, .08, (ctx, out, now) => {
    tone(ctx, out, now, { from: 330, to: 76, gain: .8, attack: .002, decay: .14 }); air(ctx, out, now, { type: 'bandpass', from: 1900, to: 700, q: .9, gain: .8, attack: .001, decay: .08 });
    cry(ctx, through(ctx, out, now, 1.05, 5200, 620), now, GROM, .5, [{ at: .03, for: .95, hz: [760 * who, 1360 * who, 1050 * who, 640 * who, 430 * who], mouth: 'eh', into: 'oo', wobble: 90, rate: 9, gargle: .5, attack: .012 }]); return 1.35;
  }),
  /** Stamped on: a bath toy. */
  flat: (who = 1): Cue => make(.54, .08, (ctx, out, now) => {
    air(ctx, out, now, { type: 'bandpass', from: 900, to: 300, q: .8, gain: .7, attack: .002, decay: .14 }); tone(ctx, out, now, { from: 210, to: 70, gain: .7, attack: .002, decay: .13 });
    return cry(ctx, out, now, GROM, .55, [{ at: .015, for: .13, hz: [1350 * who, 620 * who], mouth: 'ee', into: 'oo', attack: .006 }, { at: .2, for: .17, hz: [560 * who, 880 * who], mouth: 'oo', into: 'ee', attack: .02, loud: .5 }]);
  }),
  /** On a spine: how everybody learns not to. */
  yelp: (who = 1): Cue => make(.37, .2, (ctx, out, now) => { air(ctx, out, now, { type: 'highpass', from: 4200, to: 6200, gain: .4, attack: .001, decay: .05 }); return cry(ctx, out, now, GROM, .65, [{ for: .24, hz: [700 * who, 1780 * who, 1500 * who], mouth: 'ah', into: 'ee', attack: .008 }, { at: .27, for: .5, hz: [1500 * who, 1180 * who, 620 * who], mouth: 'ee', into: 'oo', wobble: 110 }]); }),
  /** Left on the sand; and then not. */
  gulp: (): Cue => make(.75, .3, (ctx, out, now) => {
    splashOf(ctx, out, now, .26); wood(ctx, out, now, 260, .5, .05); for (const [k, gain] of [[1, .8], [2.4, .6]] as const) { tone(ctx, out, now, { from: 420 * k, to: 88 * k, gain, attack: .012, decay: .17, glide: .14, at: .13 }); tone(ctx, out, now, { from: 96 * k, to: 280 * k, gain: gain * .7, attack: .02, decay: .12, glide: .1, at: .3 }); }
    // (it goes under his drum: what is heard of it over that is a snap, and what comes up when it has been swallowed)
    wood(ctx, out, now, 1180, 1, .02); pop(ctx, out, now, 410, 1.1, .52); bubbles(ctx, out, now, 5, .55, -.6, .3, .62); return 1.4;
  }),
  giggle: (who = 1): Cue => make(.21, .15, (ctx, out, now) => cry(ctx, out, now, GROM, .55, [0, 1, 2, 3, 4].map((i): Cry => ({ at: i * .1 + (i > 2 ? .03 : 0), for: .075, hz: [(930 - 55 * i) * who, (760 - 50 * i) * who], mouth: 'eh', into: 'ee', attack: .008, loud: 1 - .1 * i })))),
  /** The band of his crown, coming down on its rim: once, and again, and again, quicker each time, for `seconds`. */
  rolling: (seconds = 1.6): Cue => make(.6, .6, (ctx, out, now) => { for (let i = 0, t = 0, step = .24; t < seconds && i < 24; i++, t += step, step = Math.max(.045, step * .87)) { const k = 1 - .6 * t / seconds; tone(ctx, out, now, { type: 'triangle', from: 640 + 13 * i, to: 610 + 13 * i, gain: .34 * k, attack: .002, decay: .13, at: t }); wood(ctx, out, now, 300 + 9 * i, .5 * k, t); } return seconds + .3; }),
  /** ...and down: on its rim, or `over` somebody. */
  bandDrop: (over: boolean): Cue => make(.74, .3, (ctx, out, now) => { wood(ctx, out, now, 232, .9); for (const [hz, g] of [[610, .3], [977, .2], [1540, .12]] as const) tone(ctx, out, now, { type: 'triangle', from: hz, to: hz * .99, gain: g, attack: .002, decay: .5 }); if (over) cry(ctx, through(ctx, out, now, .5, 1100), now, GROM, .5, [{ at: .12, for: .22, hz: [640, 900, 700], mouth: 'oo', into: 'mm' }]); return .9; }),

  // What the game says. -----------------------------------------------------------------------------------------------
  /** A hit: struck glass over struck wood. `n`: which of them it is, 0 to 11, each a step higher. */
  chime: (n: number): Cue => make(.86, .18, (ctx, out, now) => {
    const i = clamp(Math.round(n), 0, STEPS.length - 1), hz = C5 * semis(STEPS[i]), low = C5 * semis(STEPS[Math.max(0, i - 2)] - (i < 2 ? 5 - 2 * i : 0));
    // (and all of it at once, two octaves of it, for the last there is)
    const last = i === STEPS.length - 1 ? [[C5, .15, .8], [C5 * 1.5, .19, .7], [C5 * 2, .23, .7], [C5 * 2.52, .27, .7], [C5 * 3, .31, .6], [C5 * 4, .35, .8]] as const : [];
    for (const [f, at, k] of [[low, 0, .7], [hz, .075, 1], [hz * 1.5, .15, .5], ...last] as const) { tone(ctx, out, now, { type: 'triangle', from: f, to: f, gain: .36 * k, attack: .003, decay: .5, at }); tone(ctx, out, now, { from: f * 2, to: f * 2, gain: .16 * k, attack: .003, decay: .8, at }); tone(ctx, out, now, { from: f * 3.93, to: f * 3.93, gain: .07 * k, attack: .001, decay: .12, at }); }
    return last.length ? 1.4 : 1.2;
  }),
  /** Something of him is open. */
  open: (): Cue => make(.68, .5, (ctx, out, now) => { for (const [f, at] of [[784, 0], [1175, .07]] as const) { tone(ctx, out, now, { type: 'triangle', from: f * .97, to: f, gain: .24, attack: .02, glide: .05, decay: .34, at }); tone(ctx, out, now, { from: f * 2, to: f * 2, gain: .1, attack: .02, decay: .5, at }); } return .8; }),
  /** The ring under a rider has come over what he is after. */
  tick: (): Cue => make(.8, .09, (ctx, out, now) => { tone(ctx, out, now, { from: 2489, to: 2489, gain: .5, attack: .002, decay: .075 }); tone(ctx, out, now, { type: 'triangle', from: 4978, to: 4978, gain: .14, attack: .001, decay: .04 }); return .12; }),
  /** A piece of his crown on its way: a crack, and a board that hums as it turns, up there, once the blow is over: before that nobody hears it. */
  crownOff: (): Cue => make(1.4, .1, (ctx, out, now) => {
    wood(ctx, out, now, 310, .4); const hum = flutter(ctx, out, now + .4, 1.05, 23, 13, .92, 'sine');
    air(ctx, hum, now, { type: 'bandpass', from: 2100, to: 900, q: 2.6, gain: 1, attack: .2, decay: .75, at: .42 }); air(ctx, hum, now, { type: 'bandpass', from: 5200, to: 2700, q: 2.2, gain: .5, attack: .2, decay: .7, at: .42 }); return 1.5;
  }),

  // Under it all. -----------------------------------------------------------------------------------------------------
  /** One wave on the sand, `size` 0 to 1. */
  surf: (size: number): Cue => make(.3, 0, (ctx, out, now) => {
    const up = mix(1.1, 1.7, size), down = mix(1.9, 3.6, size); air(ctx, out, now, { type: 'lowpass', from: 170, to: mix(480, 900, size), gain: .5, attack: up, decay: .5 }); air(ctx, out, now, { type: 'lowpass', from: mix(620, 1250, size), to: 200, gain: .5, attack: .4, decay: down, at: up - .3 });
    air(ctx, out, now, { type: 'highpass', from: 3300, to: 5600, gain: mix(.02, .055, size), attack: .5, decay: down * .8, at: up - .1 }); return up + down + .4;
  }),
  /** `RUSH` seconds of the sea running, 0 to 1: laid half over the last one it has no beginning and no end. */
  rush: (k: number): Cue => make(.16 + .16 * k, 0, (ctx, out, now) => { lay(ctx, out, now, RUSH, .8, 'lowpass', 330 + 260 * k, 430 + 420 * k, .5); lay(ctx, out, now, RUSH, .34, 'bandpass', 900 + 500 * k, 1300 + 700 * k, .8); lay(ctx, out, now, RUSH, .05 + .05 * k, 'highpass', 3000, 3900, .6); bubbles(ctx, out, now, 3, RUSH * .8, .45, .06); return RUSH + .05; }),
  /** `WASH` seconds of surf over the rock, `k` how near he is to it, 0 to 1: laid half over the last one, like the rush. It leaves out what a coconut whistles in. */
  wash: (k: number): Cue => make(.05 + .1 * k, 0, (ctx, out, now) => { lay(ctx, out, now, WASH, .9, 'bandpass', 420, 760, .8); lay(ctx, out, now, WASH, .34, 'bandpass', 4300, 6200, 1.1); return WASH + .05; }),
  /** ...and somebody thrown back by it: a wet slap in the face. */
  slap: (): Cue => blow(.8, .2, (ctx, out, now) => { tone(ctx, out, now, { from: 170, to: 52, gain: .6, attack: .004, decay: .2 }); air(ctx, out, now, { type: 'bandpass', from: 2100, to: 620, q: .7, gain: 1.1, attack: .002, decay: .14 }); splashOf(ctx, out, now, .35, .03); return 1.4; }),
  /** A gull, some way off, about something else. */
  gull: (cries = 4): Cue => make(.05, 0, (ctx, out, now) => cry(ctx, out, now, GULL, .8, Array.from({ length: cries }, (_, i): Cry => ({ at: i * .42 + (i ? .16 : 0), for: i ? .3 - .015 * i : .5, hz: i ? [980, 1420, 1130, 860] : [860, 1330, 1370, 960], mouth: 'eh', into: 'ah', loud: 1 - .13 * i, gargle: .3, rate: 34, attack: .03 })))),

  // The band: whatever has been washed up, at the pace of a hop. ------------------------------------------------------
  /** Somebody blowing across a bottle. */
  bottle: (hz: number): Cue => make(.2, 0, (ctx, out, now) => { tone(ctx, out, now, { from: hz * .96, to: hz, gain: .55, attack: .035, glide: .05, decay: .32 }); tone(ctx, out, now, { from: hz * 3, to: hz * 3, gain: .05, attack: .04, decay: .2 }); air(ctx, out, now, { type: 'bandpass', from: hz * 1.02, to: hz, q: 9, gain: .9, attack: .02, decay: .3 }); air(ctx, out, now, { type: 'bandpass', from: hz * 7, to: hz * 5, q: 1, gain: .06, attack: .008, decay: .12 }); return .5; }),
  /** Two bits of driftwood. */
  clack: (hz = 740): Cue => make(.24, 0, (ctx, out, now) => { wood(ctx, out, now, hz, .8); return .2; }),
  /** A halyard against a mast. */
  halyard: (k = 1): Cue => make(.05 * k, 0, (ctx, out, now) => { for (const at of [0, .09]) { tone(ctx, out, now, { type: 'triangle', from: 2217, to: 2210, gain: .5, attack: .001, decay: .3, at }); tone(ctx, out, now, { from: 5370, to: 5350, gain: .2, attack: .001, decay: .12, at }); } return .5; }),
  /** A bell buoy a long way out. */
  buoy: (): Cue => make(.07, 0, (ctx, out, now) => { bell(ctx, through(ctx, out, now, 2, 1500), now, 1, 0, 1.9, 392); return 2.2; }),
} as const;
/** How long one length of the race's rush is, and one of the surf's over the rock. */
export const RUSH = 2.4, WASH = 1.5;
