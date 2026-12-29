import { hiss, tone } from './calderaVoice';
import { clamp, Dice, lerp } from './gorgonKit';

// WHAT IT ALL SOUNDS LIKE, over the wheat at Mayfield. Nothing here is a recording. When each of these is heard is hankVoice's
// business; how it is made is told here, and there are only four things it is made of besides plain tones and air:
//
// THE REED. Hank's mouth is stitched shut and full of straw, and what gets out through it is a jaw harp: one stiff reed that twangs
//   on and on, and a mouth round it that opens and shuts and picks out now this of it and now that. There are no words in it.
// THE STRAW. Dry stalks, each a tick of its own: sparse, it rustles, and all at once, it crunches.
// THE WIRE. A plucked one, worked out sample by sample, the length of a barn.
// THE CRICKETS. After.
//
// All that has a note has one out of the same chord of G, his own wire being the bottom of it. Whatever goes on sounding (the rider's
// line, the wind, Hank straining) is a `Going`: a few nodes that are left running, with dials on them.

type Ctx = AudioContext; type Out = AudioNode;
/** One sound: wired up, it says how long it is (s). */
export type Sound = (ctx: Ctx, out: Out, now: number) => number;

/** The bottom string (Hz), which is also where he talks from; and so many semitones over that. */
export const LOW = 98;
export const semis = (n: number): number => LOW * 2 ** (n / 12);
/** The chord it is all tuned to: G, B, D, and so on up, from the G over the middle of a piano. */
const D4 = semis(19), G4 = semis(24), B4 = semis(28), D5 = semis(31), G5 = semis(36);

// ------------------------------------------------------------- what is baked --

interface Baked { ctx: BaseAudioContext; air: AudioBuffer; straw: AudioBuffer; wire: AudioBuffer; thin: AudioBuffer; crickets: AudioBuffer; reed: PeriodicWave }
let baked: Baked | null = null;
/** Worked out once, before the first of it is wanted: a few hundredths of a second in all, which are not to be spent in mid-fight. */
export function bake(ctx: Ctx): Baked {
  if (baked?.ctx === ctx) return baked;
  const rate = ctx.sampleRate, dice = new Dice(0x4a7e), roll = (seconds: number): [AudioBuffer, Float32Array] => { const b = ctx.createBuffer(1, Math.round(rate * seconds), rate); return [b, b.getChannelData(0)]; };
  const [air, a] = roll(2.1); let grain = 0x1f3d5b79; for (let i = 0; i < a.length; i++) { grain ^= grain << 13; grain ^= grain >>> 17; grain ^= grain << 5; a[i] = grain / 2147483648; }
  // Stalks: ticks that ring for a thousandth of a second or two, most of them faint and a few of them loud, at no particular time.
  const [straw, s] = roll(2.3);
  for (let at = 0; at < s.length; at += 1 - Math.log(1 - dice.next() * .999) * rate / 460) {
    const from = Math.floor(at), loud = (.12 + .88 * dice.next() ** 4) * dice.sign(), long = rate * dice.range(.0004, .002), ring = Math.PI * 2 * dice.range(1500, 6800) / rate;
    const less = Math.exp(-1 / long), turn = 2 * less * Math.cos(ring), end = Math.min(s.length, from + long * 5);
    for (let i = from, was = loud * Math.cos(ring) / less, v = loud; i < end; i++) { s[i] += v; const next = turn * v - less * less * was; was = v; v = next; }
  }
  let sum = 0; for (const v of s) sum += v * v; const even = .15 / Math.sqrt(sum / s.length); for (let i = 0; i < s.length; i++) s[i] = Math.tanh(s[i] * even);
  // Steel: drawn aside near the end of it and let go, with some grit in it; and then let run round and round, a little duller each time.
  const string = (hz: number): AudioBuffer => {
    dice.reset(0x57ee1);
    const [b, w] = roll(3.2), n = Math.round(rate / hz), line = new Float32Array(n); let soft = 0, top = 0, mean = 0;
    for (let i = 0; i < n; i++) { const at = i / n; soft += (dice.next() * 2 - 1 - soft) * .72; line[i] = .36 * (at < .11 ? at / .11 : (1 - at) / .89) + .46 * soft; mean += line[i] / n; } for (let i = 0; i < n; i++) { line[i] -= mean; top = Math.max(top, Math.abs(line[i])); }
    for (let i = 0, k = 0; i < w.length; i++) { const next = k + 1 === n ? 0 : k + 1, v = line[k]; w[i] = v / top; line[k] = (v * .8 + line[next] * .2) * .9982; k = next; }
    for (let i = 0; i < 600; i++) w[w.length - 1 - i] *= i / 600; return b;
  };
  // One cricket: three strokes of a wing and a rest, and it never quite keeps time.
  const [crickets, c] = roll(2.9);
  for (let at = .05; at < 2.7; at += dice.range(.36, .47)) for (let k = 0; k < 3; k++) { const from = Math.floor((at + k * .033) * rate), long = Math.floor(.021 * rate), pitch = Math.PI * 2 * (4480 + 40 * k) / rate; for (let i = 0; i < long; i++) c[from + i] += Math.sin(Math.PI * i / long) ** 1.4 * Math.sin(pitch * i) * (.6 + .2 * k); }
  // The reed: near enough every note at once, set against each other so that it buzzes and does not click.
  const N = 56, real = new Float32Array(N + 1), imag = new Float32Array(N + 1); for (let i = 1; i <= N; i++) { const loud = i ** -.5, turn = Math.PI * i * i / N; real[i] = loud * Math.cos(turn); imag[i] = loud * Math.sin(turn); }
  baked = { ctx, air, straw, wire: string(LOW), thin: string(LOW * 4), crickets, reed: ctx.createPeriodicWave(real, imag) }; return baked;
}

// ----------------------------------------------------------------- the bench --

const amp = (ctx: Ctx, gain: number): GainNode => { const g = ctx.createGain(); g.gain.value = gain; return g; };
const sieve = (ctx: Ctx, type: BiquadFilterType, hz: number, q = .8): BiquadFilterNode => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
const spin = (ctx: Ctx, type: OscillatorType | PeriodicWave, hz: number): OscillatorNode => { const o = ctx.createOscillator(); if (typeof type === 'object') o.setPeriodicWave(type); else o.type = type; o.frequency.value = hz; return o; };
const loop = (ctx: Ctx, buffer: AudioBuffer, rate = 1): AudioBufferSourceNode => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; return s; };
/** One into the next; the last of them comes back. */
const chain = <T extends AudioNode>(first: AudioNode, ...rest: [...AudioNode[], T]): T => { let at: AudioNode = first; for (const next of rest) { at.connect(next); at = next; } return at as T; };
/** A curve to put a sound through. */
const bent = (ctx: Ctx, by: (x: number) => number): WaveShaperNode => { const w = ctx.createWaveShaper(), c = new Float32Array(513); for (let i = 0; i < 513; i++) c[i] = by(i / 256 - 1); w.curve = c; return w; };
/** Goes from so far to one side to so far to the other. (A machine without it hears it in the middle.) */
export function aside(ctx: Ctx, out: Out, now: number, pan: number, to = pan, seconds = 0): Out {
  if (!ctx.createStereoPanner) return out;
  const p = ctx.createStereoPanner(); p.pan.setValueAtTime(clamp(pan, -1, 1), now); if (to !== pan) p.pan.linearRampToValueAtTime(clamp(to, -1, 1), now + seconds); p.connect(out); return p;
}

interface Pluck { hz: number; gain: number; for: number; at?: number; bright?: number; /** Where the note starts from (of itself), and how long it is getting to where it belongs. */ from?: number; glide?: number }
/** The wire, plucked. (There is a long one and a short one: played far above itself a string is over too soon.) */
function pluck(ctx: Ctx, out: Out, now: number, p: Pluck): void {
  const t = now + (p.at ?? 0), src = ctx.createBufferSource(), lid = sieve(ctx, 'lowpass', 2000, .4), level = ctx.createGain(), thin = p.hz > LOW * 2.6, rate = p.hz / (thin ? LOW * 4 : LOW), bright = p.bright ?? 5000;
  src.buffer = thin ? bake(ctx).thin : bake(ctx).wire; src.playbackRate.setValueAtTime(rate * (p.from ?? 1), t); if (p.from) src.playbackRate.exponentialRampToValueAtTime(rate, t + (p.glide ?? .06));
  lid.frequency.setValueAtTime(bright, t); lid.frequency.exponentialRampToValueAtTime(bright * .3, t + p.for); level.gain.setValueAtTime(p.gain, t); level.gain.exponentialRampToValueAtTime(p.gain * .45, t + p.for * .5); level.gain.exponentialRampToValueAtTime(.0001, t + p.for);
  chain(src, lid, level, out as GainNode); src.start(t); src.stop(t + p.for + .02); src.onended = () => { src.disconnect(); lid.disconnect(); level.disconnect(); };
}
interface Stalks { type?: BiquadFilterType; from: number; to: number; q?: number; gain: number; attack: number; hold?: number; decay: number; at?: number; /** How thick: 1 is a rustle, and slower than that it is coarser. */ rate?: number; seek?: number }
/** A handful of straw. */
function stalks(ctx: Ctx, out: Out, now: number, s: Stalks): AudioParam {
  const t = now + (s.at ?? 0), end = t + s.attack + (s.hold ?? 0) + s.decay, src = loop(ctx, bake(ctx).straw, s.rate ?? 1), f = sieve(ctx, s.type ?? 'bandpass', s.from, s.q ?? .7), level = ctx.createGain();
  f.frequency.setValueAtTime(s.from, t); f.frequency.exponentialRampToValueAtTime(s.to, end); level.gain.setValueAtTime(.0001, t); level.gain.linearRampToValueAtTime(s.gain, t + s.attack); level.gain.setValueAtTime(s.gain, t + s.attack + (s.hold ?? 0)); level.gain.exponentialRampToValueAtTime(.0001, end);
  chain(src, f, level, out as GainNode); src.start(t, s.seek ?? .4); src.stop(end + .02); src.onended = () => { src.disconnect(); f.disconnect(); level.disconnect(); }; return level.gain;
}
/** All of a sound, so loud. */
const made = (k: number, sound: Sound): Sound => (ctx, out, now) => { const g = amp(ctx, k); g.connect(out); return sound(ctx, g, now); };
/** All of a sound pressed up against a ceiling: a big blow is thick, and not tall. `top` is as far as it gets, `hard` how hard it is pressed. */
const pressed = (top: number, hard: number, sound: Sound): Sound => (ctx, out, now) => { const into = amp(ctx, hard); chain(into, bent(ctx, x => Math.tanh(x * 3) / Math.tanh(3)), amp(ctx, top), out as GainNode); return sound(ctx, into, now); };
/** Something shaking whatever it is hung on: so fast at first, so fast at the end. */
function shake(ctx: Ctx, onto: AudioParam, now: number, seconds: number, from: number, to: number, depth: number, type: OscillatorType = 'sine'): void {
  const o = spin(ctx, type, from), d = amp(ctx, depth); o.frequency.setValueAtTime(from, now); o.frequency.exponentialRampToValueAtTime(to, now + seconds); d.gain.setValueAtTime(depth, now); d.gain.linearRampToValueAtTime(depth * .2, now + seconds); o.connect(d); d.connect(onto); o.start(now); o.stop(now + seconds + .05); o.onended = () => { o.disconnect(); d.disconnect(); };
}
/** Struck wood: what it is and what does not agree with it. */
function wood(ctx: Ctx, out: Out, now: number, hz: number, gain: number, decay: number, at = 0): void {
  for (const [ratio, level, long] of [[1, .62, 1], [2.71, .3, .55], [5.15, .13, .3]] as const) tone(ctx, out, now, { from: hz * ratio * 1.03, to: hz * ratio, gain: gain * level, attack: .0012, decay: decay * long, at, glide: .02 });
}
/** Struck steel, two of each note, so that it beats. */
function steel(ctx: Ctx, out: Out, now: number, hz: number, gain: number, decay: number, o: { attack?: number; at?: number; bend?: number } = {}): void {
  for (const [ratio, level] of [[1, .4], [1.0035, .34], [1.593, .3], [2.44, .2], [2.452, .16], [3.61, .1]] as const) tone(ctx, out, now, { from: hz * ratio * (o.bend ?? 1), to: hz * ratio / (o.bend ?? 1), gain: gain * level, attack: o.attack ?? .002, decay: decay / Math.sqrt(ratio), at: o.at });
}

// ------------------------------------------------------------ Hank's mouth --

/** What the mouth does round the reed, 0 being shut and 1 as wide as the stitches let it. */
export const mouth = (lip: number): readonly [f1: number, f2: number, lid: number] => { const l = clamp(lip, 0, 1); return [240 + 470 * l, 540 * 4.7 ** l, 950 * 4.6 ** l]; };

/** An empty head is a smaller room: everything in it rings higher. */
const room = (hollow: number, i: number): number => 1 + [.7, .34, .25][i] * hollow;

interface Gullet { hz: readonly AudioParam[]; f1: AudioParam; f2: AudioParam; lid: AudioParam; level: AudioParam; wob: AudioParam; sway: AudioParam; bend: readonly AudioParam[]; growl: AudioParam; rough: AudioParam; straw: AudioParam; sources: AudioScheduledSourceNode[]; nodes: AudioNode[] }
/** The reed, the mouth round it and the straw in that. `hollow` is how much of him is gone (0..1): the bottom goes out of it, and what is left rings like a pipe. */
function gullet(ctx: Ctx, out: Out, hollow = 0, inside = false): Gullet {
  const { reed, straw } = bake(ctx), one = spin(ctx, reed, LOW), two = spin(ctx, reed, LOW), wob = spin(ctx, 'sine', 6), growl = spin(ctx, 'sawtooth', 26), stuff = loop(ctx, straw, 1.25);
  two.detune.value = 13; const sway = amp(ctx, 0), bend = amp(ctx, 0), rough = amp(ctx, .2), into = amp(ctx, .55), f1 = sieve(ctx, 'bandpass', 300, 3.6), f2 = sieve(ctx, 'bandpass', 900, 8.5), hum = sieve(ctx, 'lowpass', 300, .7), a1 = amp(ctx, 1.05), a2 = amp(ctx, 5.2), a0 = amp(ctx, .42 * (1 - .95 * hollow));
  const strawed = sieve(ctx, 'bandpass', 3300, .8), stalk = amp(ctx, .2), shaken = amp(ctx, .8), level = amp(ctx, 0), loud = bent(ctx, x => Math.tanh(x * 1.7) * .95), lid = sieve(ctx, 'lowpass', 2000, .9), foot = sieve(ctx, 'highpass', 70 + 480 * hollow, .7);
  one.connect(into); two.connect(into); for (const [f, a] of [[f1, a1], [f2, a2], [hum, a0]] as const) chain(into, f, a, shaken); chain(stuff, strawed, stalk, shaken);
  wob.connect(sway); sway.connect(f2.frequency); wob.connect(bend); bend.connect(one.frequency); bend.connect(two.frequency); growl.connect(rough); rough.connect(shaken.gain);
  chain(shaken, level, loud, lid, foot); const nodes: AudioNode[] = [sway, bend, rough, into, f1, f2, hum, a1, a2, a0, strawed, stalk, shaken, level, loud, lid, foot];
  let last: AudioNode = foot; if (inside) { const shell = sieve(ctx, 'bandpass', 420, 1.5), wall = sieve(ctx, 'lowpass', 950, 2), more = amp(ctx, 3.6); chain(foot, shell, wall, more); nodes.push(shell, wall, more); last = more; }
  if (hollow > .05) {
    // (an empty sleeve: closed at one end, so it takes to every other note)
    const pipe = ctx.createDelay(.02), back = amp(ctx, -.72 * hollow), wet = amp(ctx, .34 * hollow), dry = amp(ctx, 1 - .5 * hollow); pipe.delayTime.value = .0031; chain(last, pipe, back, pipe); chain(pipe, wet, out as GainNode); chain(last, dry, out as GainNode); nodes.push(pipe, back, wet, dry);
  } else last.connect(out);
  return { hz: [one.frequency, two.frequency], f1: f1.frequency, f2: f2.frequency, lid: lid.frequency, level: level.gain, wob: wob.frequency, sway: sway.gain, bend: [bend.gain], growl: growl.frequency, rough: rough.gain, straw: stalk.gain, sources: [one, two, wob, growl, stuff], nodes };
}

/** Seconds; from this note to that (semitones over `LOW`); the mouth so far open, and then so far; how loud; and the gap after it (0: straight on into the next). */
export type Word = readonly [seconds: number, from: number, to: number, lip: number, into: number, loud?: number, after?: number];
export interface Manner { /** 0..1: how empty he is. */ hollow?: number; /** With his head in a pumpkin. */ inside?: boolean; /** How much straw is in it. */ straw?: number;
  /** Lips flapping, so many times a second, and going to so many. */ flap?: readonly [from: number, to: number]; /** His voice shaken, so fast, by so many semitones. */ shaken?: readonly [hz: number, semitones: number] }
/** He says something, and there is no doubt about what. */
export const says = (line: readonly Word[], o: Manner = {}): Sound => (ctx, out, now) => {
  const g = gullet(ctx, out, o.hollow, o.inside); let t = now + .004, held = .0001; g.level.setValueAtTime(.0001, now); g.straw.value = o.straw ?? .3;
  for (const [seconds, from, to, lip, into, loud = 1, after = .03] of line) {
    const end = t + seconds, a = mouth(lip), b = mouth(into);
    for (const f of g.hz) { f.setValueAtTime(semis(from), t); f.exponentialRampToValueAtTime(semis(to), end); }
    // (the twang: with every pluck the mouth springs open past where it is going, and comes back to it)
    const wide = mouth(Math.max(lip, into) + .22), big = (i: number): number => room(o.hollow ?? 0, i), soon = t + Math.min(.05, seconds * .35);
    for (const [param, i] of [[g.f1, 0], [g.f2, 1], [g.lid, 2]] as const) { param.setValueAtTime(a[i] * big(i), t); if (i) param.exponentialRampToValueAtTime(lerp(a[i], wide[i], .7) * big(i), soon); param.exponentialRampToValueAtTime(b[i] * big(i), end); }
    // (every one of them is plucked: it comes at once, and settles)
    g.level.setValueAtTime(held, t); g.level.linearRampToValueAtTime(loud, t + .007); g.level.exponentialRampToValueAtTime(Math.max(.001, loud * .66), t + Math.min(.12, seconds * .5));
    if (after > 0) { g.level.setValueAtTime(loud * .66, end - Math.min(.05, seconds * .3)); g.level.exponentialRampToValueAtTime(.0004, end); held = .0001; } else held = loud * .66;
    t = end + after;
  }
  const end = t + .02; g.level.linearRampToValueAtTime(.0001, end);
  if (o.flap) { g.growl.setValueAtTime(o.flap[0], now); g.growl.exponentialRampToValueAtTime(o.flap[1], end); g.rough.value = .75; } else { g.growl.setValueAtTime(23, now); g.growl.linearRampToValueAtTime(31, end); g.rough.value = .17; }
  if (o.shaken) { g.wob.value = o.shaken[0]; g.bend[0].value = semis((line[0][1] + line[0][2]) / 2) * (2 ** (o.shaken[1] / 12) - 1); g.sway.value = 160; } else { g.wob.value = 8.5; g.sway.value = 150; }
  for (const s of g.sources) { s.start(now); s.stop(end + .03); } g.sources[0].onended = () => { for (const n of [...g.nodes, ...g.sources]) n.disconnect(); };
  return end - now + (o.hollow ? .1 : .03);
};

const laugh = (n: number, from: number, fall: number, wide = .9): Word[] => Array.from({ length: n }, (_, i): Word[] => [[.045, from - fall * i, from + 8 - fall * i, .1, wide, .85, 0], [.085, from + 7 - fall * i, from - fall * i, wide, .2, 1, .05 + .006 * i]]).flat();
/** What he has to say for himself. */
export const LINES = {
  /** 'Hm? ... HWUH?' A look round, and another. */
  notice: [[.13, 3, 6, .08, .3, .6, .2], [.09, 4, 9, .05, .4, .7, .03], [.44, 10, 25, .25, 1, 1]],
  /** 'Hmm-hmm-hm.' Looking somebody over. */
  sizes: [[.2, 1, 4, .05, .22, .6, .05], [.16, 5, 3, .2, .1, .6, .09], [.3, 2, -4, .3, .02, .8]],
  /** 'Gerroff.' */
  gerroff: [[.13, -1, 2, .15, .5, .75, .02], [.36, 11, 0, .95, .22, 1]],
  /** 'Oi. Gerroff moi laaand.' */
  land: [[.17, 9, 14, .3, .95, 1, .13], [.1, 1, 3, .15, .5, .75, .02], [.15, 8, 5, .8, .3, .95, .06], [.11, 3, 4, .15, .7, .75, .02], [.44, 11, -2, 1, .25, 1]],
  /** Under his breath. */
  mutter: [[.09, -3, -1, .1, .35, .55, .03], [.08, 0, -2, .3, .1, .5, .02], [.11, -2, 1, .15, .4, .6, .03], [.07, 1, 0, .3, .12, .5, .02], [.2, -1, -6, .4, .05, .65]],
  /** 'Hmph.' */
  scorn: [[.06, 3, 6, .05, .2, .7, .02], [.27, 5, -5, .3, 0, .95]],
  /** Coming through: three ways of shouting it. */
  shout: [[[.09, 5, 15, .25, .9, 1, 0], [.5, 18, 4, 1, .3, 1]], [[.07, 9, 13, .3, .7, 1, 0], [.12, 13, 13, .7, .9, 1, 0], [.42, 20, 3, 1, .25, 1]], [[.6, 8, 23, .4, 1, 1, 0], [.14, 23, 10, 1, .3, 1]]],
  /** 'Hup.' */
  hup: [[[.05, 1, 4, .05, .2, .8, .02], [.18, 11, 15, .4, 1, 1]], [[.05, 2, 5, .05, .2, .8, .02], [.18, 14, 9, .5, 1, 1]], [[.07, 1, 6, .05, .3, .8, .01], [.22, 13, 19, .4, 1, 1]]],
  /** Missed, and going round and round after his own scythe. */
  whoa: [[.13, 9, 16, .3, .9, 1, 0], [.14, 17, 11, .9, .3, 1, 0], [.12, 11, 15, .3, .85, .95, 0], [.11, 15, 9, .85, .3, .95, 0], [.1, 9, 13, .3, .8, .9, 0], [.09, 13, 7, .8, .25, .85, 0], [.14, 7, 2, .3, .1, .7]],
  hic: [[.06, 7, 21, .1, .7, 1]],
  /** Loose again: he spits, and is himself. */
  free: [[.05, 3, 1, 0, .1, .7, .05], [.1, 9, 13, .4, .95, 1, .06], [.1, 8, 11, .4, .95, .95, .05], [.2, 6, -1, .8, .15, .9]],
  laughs: [laugh(5, 5, .7), [...laugh(3, 9, -1.4, 1), ...laugh(4, 13, 1.6, 1)], [[.2, 3, 7, .2, 1, 1, .1], [.2, 2, 6, .2, 1, 1, .09], [.17, 1, 5, .2, 1, .95, .08], [.15, 0, 4, .2, 1, .9, .07], [.3, 3, -6, 1, .1, .9]], [[.07, 19, 23, .7, 1, .8, .05], [.07, 18, 22, .7, 1, .8, .05], [.07, 17, 21, .7, 1, .85, .05], [.07, 16, 20, .7, 1, .9, .05], ...laugh(3, 4, .8)]],
  /** The green one: he has something for you. He sends it back. He is late. */
  serve: [[.12, 4, 6, .1, .3, .7, .06], [.24, 7, 12, .2, .8, .9]],
  bat: [[.05, 3, 7, .1, .4, .8, .01], [.15, 9, 5, .7, .3, .95]],
  late: [[.1, 6, 11, .2, .7, .9, .03], [.3, 12, 20, .4, 1, 1]],
  /** Conducting. */
  baton: [[.12, 12, 12, .5, .9, .8, .05], [.12, 12, 12, .5, .9, .8, .05], [.3, 19, 19, .6, 1, 1]],
  /** Sat down in it. */
  comfy: [[.42, 7, 1, .5, .15, .7]],
  /** The two of them's lines and his own. */
  sly: [[.09, -2, 1, .1, .35, .7, .07], [.09, -1, 2, .1, .4, .75, .06], [.09, 0, 3, .1, .45, .8, .05], [.09, 2, 5, .1, .5, .9, .04], [.26, 5, 1, .6, .1, .9]],
  uhoh: [[.1, 10, 10, .3, .45, .8, .05], [.19, 6, 4, .45, .2, .8]],
  /** The wind gets under his coat. */
  filled: [[.14, 2, 6, .05, .3, .8, 0], [.62, 6, 27, .3, 1, 1]],
  eep: [[.07, 20, 26, .6, 1, .8, .04], [.05, 24, 27, .8, 1, .7]],
  terror: [[1.02, 30, 16, 1, .55, 1, .05]],
  joy: [[.13, 12, 17, .2, .5, .9, .02], [.3, 17, 27, .35, 1, 1, .05], [.12, 22, 24, .6, 1, .9, .04], [.24, 24, 19, 1, .5, .9]],
  quiver: [[1.35, 10, 3, .6, .15, .8]],
  sigh: [[.16, 2, 7, .1, .6, .5, 0], [1.75, 7, -13, .75, .02, .62]],
} satisfies Record<string, readonly Word[] | readonly (readonly Word[])[]>;

/** Booted. Nine of them, no two alike, and less behind every one: legs, hat, arms, belly, chest. */
const SQUAWK: readonly (readonly [readonly Word[], Manner?])[] = [
  [[[.06, 7, 17, .2, .95, 1, 0], [.36, 23, 8, 1, .3, 1, .05], [.14, 5, 10, .15, .5, .75]]],
  [[[.1, 18, 22, .9, 1, 1, .05], [.36, 25, 11, 1, .35, 1]]],
  [[[.46, 13, 30, .45, 1, 1, .06], [.09, 6, 3, .3, .1, .75, .03], [.13, 5, 0, .35, .05, .75]]],
  [[[.11, 21, 15, .95, .3, 1, 0], [.11, 23, 14, .9, .3, 1, 0], [.11, 20, 11, .9, .3, .95, 0], [.2, 17, 5, .9, .15, .9]]],
  [[[.08, 15, 20, .3, .95, 1, .05], [.08, 14, 19, .3, .95, 1, .05], [.34, 22, 7, 1, .25, 1]]],
  [[[.13, 4, 11, .3, .8, 1, .02], [.11, 10, 6, .8, .3, 1, .03], [.14, 6, 14, .3, .9, 1, .02], [.38, 13, 1, .9, .15, 1]], { inside: true }],
  [[[.62, 19, 12, 1, .5, 1]], { shaken: [8.5, 4.5] }],
  [[[.08, 21, 26, .8, 1, 1, .03], [.66, 15, -3, .4, .12, 1]], { flap: [31, 11] }],
  [[[.07, 25, 30, .7, 1, .9, .06], [.55, 32, 22, 1, .8, .7]], { straw: .6 }],
];
/** `lost` is how many handfuls have come out of him, with this one: 1..9. */
export const squawk = (lost: number): Sound => { const i = clamp(Math.round(lost), 1, 9) - 1, [line, how] = SQUAWK[i]; return says(line, { straw: .28 + .03 * i, ...how, hollow: i / 8 }); };
/** Each time the wire goes round him it gets less out. */
export const choke = (lap: number): Sound => says([[.05, 6 + 4 * lap, 14 + 4 * lap, .3, .9, 1, 0], [.17 - .03 * lap, 15 + 4 * lap, 11 + 4 * lap, .85, .05, 1]], { hollow: 1, straw: .4 });

// ---------------------------------------------------------------- the crows --

export interface Caw { /** 1 is an ordinary crow. */ throat: number; for?: number; at?: number; loud?: number; /** What becomes of the note: under 1 it is told, over 1 it is asked. */ bend?: number }
/** Kaah. A saw, shaken to bits, through a beak. */
function kaah(ctx: Ctx, out: Out, now: number, c: Caw): void {
  const t = now + (c.at ?? 0), long = c.for ?? .3, end = t + long, hz = 470 * c.throat, saw = spin(ctx, 'sawtooth', hz), rasp = spin(ctx, 'sawtooth', 93 * c.throat ** .5), depth = amp(ctx, .5), split = amp(ctx, hz * .17), shaken = amp(ctx, .54), beak = sieve(ctx, 'bandpass', 1300 * c.throat ** .7, 2.4), tongue = sieve(ctx, 'bandpass', 2700 * c.throat ** .6, 3.2), more = amp(ctx, .75), level = amp(ctx, 0), loud = (c.loud ?? 1) * 1.35;
  saw.frequency.setValueAtTime(hz * .86, t); saw.frequency.linearRampToValueAtTime(hz * 1.14, t + long * .22); saw.frequency.exponentialRampToValueAtTime(hz * (c.bend ?? .74), end);
  beak.frequency.setValueAtTime(900 * c.throat ** .7, t); beak.frequency.linearRampToValueAtTime(1650 * c.throat ** .7, t + long * .3); beak.frequency.linearRampToValueAtTime(1050 * c.throat ** .7, end);
  level.gain.setValueAtTime(.0001, t); level.gain.linearRampToValueAtTime(loud, t + .012); level.gain.setValueAtTime(loud, t + long * .55); level.gain.exponentialRampToValueAtTime(.0003, end);
  rasp.connect(depth); depth.connect(shaken.gain); rasp.connect(split); split.connect(saw.frequency); chain(saw, shaken, beak, level, out as GainNode); chain(shaken, tongue, more, level);
  for (const o of [saw, rasp]) { o.start(t); o.stop(end + .02); } saw.onended = () => { for (const n of [saw, rasp, depth, split, shaken, beak, tongue, more, level]) n.disconnect(); };
  hiss(ctx, out, now, { type: 'bandpass', from: 2100 * c.throat ** .5, to: 1500 * c.throat ** .5, q: 1.4, gain: .55 * (c.loud ?? 1), attack: .008, hold: long * .4, decay: long * .5, at: c.at });
}
export const caws = (list: readonly Caw[]): Sound => (ctx, out, now) => { let end = 0; for (const c of list) { kaah(ctx, out, now, c); end = Math.max(end, (c.at ?? 0) + (c.for ?? .3)); } return end + .08; };
/** Wings: up out of the wheat, going by, or coming down to sit. */
export const wings = (seconds: number, from: number, to: number): Sound => (ctx, out, now) => {
  const level = hiss(ctx, out, now, { type: 'bandpass', from: 1050, to: 760, q: .9, gain: .5, attack: .04, hold: seconds * .4, decay: seconds * .55 }), low = hiss(ctx, out, now, { type: 'lowpass', from: 320, to: 240, gain: .5, attack: .04, hold: seconds * .4, decay: seconds * .55 });
  shake(ctx, level, now, seconds, from, to, .5, 'triangle'); shake(ctx, low, now, seconds, from, to, .5, 'triangle'); return seconds + .1;
};

// ---------------------------------------------------------------- the world --

export const SOUND = {
  /** His head stops dead. Dry wood, the same every time, and .55 s after it he comes: the one thing in this fight there is to learn by ear. */
  knock: ((ctx, out, now) => { wood(ctx, out, now, 742, 1.05, .08); wood(ctx, out, now, 371, .36, .055); tone(ctx, out, now, { from: 190, to: 120, gain: .3, attack: .001, decay: .05 }); return .16; }) as Sound,

  // -- the wire --
  /** A line takes the load, `k` 0..1. */
  twang: (k: number): Sound => (ctx, out, now) => { pluck(ctx, out, now, { hz: LOW * 2 * (1 + .5 * k), gain: .8, for: .9, from: .72, glide: .09, bright: 3800 }); pluck(ctx, out, now, { hz: LOW * 3 * (1 + .5 * k), gain: .3, for: .6, from: .72, glide: .09, at: .012 }); hiss(ctx, out, now, { type: 'highpass', from: 3000, to: 5000, gain: .16, attack: .001, decay: .03 }); return 1; },
  /** A better swing than the last: the wire says so. `hz` is what it was humming. */
  ting: (hz: number): Sound => (ctx, out, now) => { for (const [r, g, d] of [[2, .4, .5], [3, .22, .36], [5.01, .08, .22]] as const) tone(ctx, out, now, { from: hz * r, to: hz * r, gain: g, attack: .003, decay: d }); return .6; },
  /** There is somewhere to put your feet; and there is not. */
  open: ((ctx, out, now) => { pluck(ctx, out, now, { hz: D5, gain: .55, for: .5, bright: 7000 }); pluck(ctx, out, now, { hz: G5, gain: .62, for: .8, at: .085, bright: 8000 }); tone(ctx, out, now, { from: G5 * 2, to: G5 * 2, gain: .1, attack: .01, decay: .5, at: .085 }); return 1; }) as Sound,
  shut: ((ctx, out, now) => { pluck(ctx, out, now, { hz: G4, gain: .6, for: .22, bright: 1800 }); pluck(ctx, out, now, { hz: D4, gain: .7, for: .34, at: .09, bright: 1300 }); wood(ctx, out, now, 240, .5, .05, .09); return .5; }) as Sound,
  /** One of the rider's four, cut: so much lower each time. And the fifth. */
  ping: (n: number): Sound => (ctx, out, now) => { const hz = [D5, B4, G4, D4][clamp(n, 0, 3)]; steel(ctx, out, now, 3100 - 260 * n, .3, .07); pluck(ctx, out, now, { hz, gain: .95, for: 1.1, from: 1.5, glide: .035, bright: 9000 }); pluck(ctx, out, now, { hz: hz * .5, gain: .3, for: .5, at: .01 }); hiss(ctx, out, now, { type: 'bandpass', from: 1600, to: 5200, q: 2, gain: .34, attack: .004, decay: .16 }); return 1.2; },
  /** ...which is his own. */
  own: made(.72, (ctx, out, now) => { steel(ctx, out, now, 1900, .3, .1); pluck(ctx, out, now, { hz: LOW, gain: 1, for: 1.9, from: 1.7, glide: .05, bright: 3600 }); pluck(ctx, out, now, { hz: LOW * 1.012, gain: .7, for: 1.7, from: 1.7, glide: .06, at: .015, bright: 2400 }); tone(ctx, out, now, { from: 150, to: LOW / 2, gain: .6, decay: .6, glide: .08 }); hiss(ctx, out, now, { type: 'bandpass', from: 900, to: 3000, q: 1.6, gain: .4, attack: .01, decay: .3 }); return 2; }),

  // -- the scythe --
  /** Drawn back: an edge along an edge. */
  draw: ((ctx, out, now) => { hiss(ctx, out, now, { type: 'bandpass', from: 2300, to: 5600, q: 5, gain: .7, attack: .2, decay: .14 }); steel(ctx, out, now, 2130, .28, .8, { attack: .16, at: .06 }); return 1.1; }) as Sound,
  /** Through it comes, from out there to the middle and past. */
  whoosh: (seconds: number): Sound => (ctx, out, now) => {
    const near = seconds * .5; for (const [from, to, q, gain] of [[260, 1500, 1.1, 1.7], [900, 3600, 1.4, 1.3]] as const) { hiss(ctx, out, now, { type: 'bandpass', from, to, q, gain, attack: near, decay: .05 }); hiss(ctx, out, now, { type: 'bandpass', from: to, to: from * .8, q, gain, attack: .03, decay: near * 1.6, at: near }); }
    tone(ctx, out, now, { from: 58, to: 104, gain: .2, attack: near, decay: .1 }); tone(ctx, out, now, { from: 104, to: 44, gain: .24, attack: .02, decay: near * .8, at: near });
    steel(ctx, out, now, 2130, .62, 1.15, { attack: near * .9, bend: 1.045 }); return seconds + .75;
  },
  /** Round and round him goes the wire: faster, and then there is no more of it. */
  winding: (seconds: number): Sound => (ctx, out, now) => { let i = 0; for (let t = 0; t < seconds - .06 && i < 9; i++) { pluck(ctx, out, now, { hz: LOW * (2 + .34 * i), gain: .34 + .04 * i, for: .16, at: t, from: .8, glide: .1, bright: 4200 }); hiss(ctx, out, now, { type: 'bandpass', from: 700 + 130 * i, to: 380, q: 1.6, gain: .3, attack: .02, decay: .09, at: t }); t += Math.max(.055, .19 - .02 * i); } pluck(ctx, out, now, { hz: LOW * 2, gain: .8, for: .5, at: seconds - .03, from: 1.35, glide: .05, bright: 2600 }); return seconds + .55; },
  /** ...and off him again, a turn at a time. */
  tick: (k: number): Sound => (ctx, out, now) => { pluck(ctx, out, now, { hz: LOW * (2 + k), gain: .6, for: .11, bright: 3400 }); wood(ctx, out, now, 520 + 260 * k, .28, .03); return .16; },

  // -- boots --
  /** Boots, both of them, into a chest full of straw. The bottom of it is a sack being dropped, the middle a bale being broken; what comes out goes on falling; and then the wire he hangs from has had
   * it too. The emptier he is the more of it is him and the less of it straw. `k` is how hard. */
  thump: (k: number, hollow: number): Sound => pressed(.92, .42, (ctx, out, now) => {
    const full = 1 - hollow, hard = .8 + .2 * clamp(k, 0, 1);
    tone(ctx, out, now, { from: lerp(168, 230, hollow), to: lerp(41, 62, hollow), gain: .86 * hard, attack: .002, decay: .3, glide: .16 }); tone(ctx, out, now, { type: 'triangle', from: 92, to: 38, gain: .34 * hard * (.4 + .6 * full), attack: .004, decay: .22, at: .012 });
    hiss(ctx, out, now, { type: 'lowpass', from: 2600, to: 180, gain: .6 * hard, attack: .0015, decay: .08 });
    stalks(ctx, out, now, { from: 1000, to: 1700, q: .45, gain: 5 * hard, attack: .003, hold: .07, decay: .17, rate: .62 }); stalks(ctx, out, now, { from: 2100, to: 1500, q: .6, gain: 3.2, attack: .004, hold: .05, decay: .22, rate: 1.7, at: .03, seek: 1.1 });
    const fall = stalks(ctx, out, now, { type: 'highpass', from: 2900, to: 4300, gain: 1.7, attack: .05, hold: .16, decay: .95, rate: 1.35, at: .06, seek: .8 }); shake(ctx, fall, now + .06, 1, 9, 4, .35);
    if (hollow > .1) for (const [r, g] of [[1, .55], [3.02, .2]] as const) tone(ctx, out, now, { from: 205 * r, to: 188 * r, gain: g * hollow, attack: .002, decay: .22 });
    pluck(ctx, out, now, { hz: LOW * 2, gain: .4, for: 1.5, at: .055, from: 1.09, glide: .12, bright: 4600 }); pluck(ctx, out, now, { hz: LOW * 3.01, gain: .2, for: 1.1, at: .065, from: 1.09, glide: .12, bright: 6000 }); return 1.7;
  }),
  /** Short of him: the draught of it. */
  near: ((ctx, out, now) => { hiss(ctx, out, now, { type: 'bandpass', from: 500, to: 1700, q: 1.4, gain: .8, attack: .09, decay: .16 }); stalks(ctx, out, now, { from: 3600, to: 2600, gain: .6, attack: .05, decay: .26, at: .06 }); return .4; }) as Sound,

  // -- pumpkins --
  /** A string of them going by. */
  pass: ((ctx, out, now) => { for (let i = 0; i < 3; i++) { const at = i * .085; hiss(ctx, out, now, { type: 'bandpass', from: 420 + 90 * i, to: 1150 + 120 * i, q: 1.3, gain: 2.1, attack: .07, decay: .03, at }); hiss(ctx, out, now, { type: 'bandpass', from: 1300, to: 300, q: 1.2, gain: 2.1, attack: .01, decay: .2, at: at + .08 }); tone(ctx, out, now, { type: 'triangle', from: 190 + 24 * i, to: 92, gain: .24, attack: .06, decay: .2, at }); }
    for (const [at, hz] of [[.42, 150], [.53, 128], [.61, 168]] as const) { tone(ctx, out, now, { from: hz, to: 60, gain: .16, decay: .1, at }); hiss(ctx, out, now, { type: 'lowpass', from: 900, to: 200, gain: .15, attack: .002, decay: .12, at }); } return .85; }) as Sound,
  /** A green one: hollow, and hard. A step higher every time he sends it back. */
  tock: (n: number): Sound => made(.68, (ctx, out, now) => { const hz = [D4, G4, B4, D5][clamp(n, 0, 3)]; for (const [r, g, d] of [[1, .95, .26], [2.02, .13, .1], [3.04, .36, .12], [5.1, .12, .05]] as const) tone(ctx, out, now, { from: hz * r * 1.07, to: hz * r, gain: g, attack: .0015, decay: d, glide: .03 }); hiss(ctx, out, now, { type: 'bandpass', from: hz * 5, to: hz * 2, q: 1, gain: .6, attack: .001, decay: .035 }); tone(ctx, out, now, { from: 150, to: 62, gain: .6, decay: .12 }); return .42; }),
  /** The flat of the scythe to it. */
  bat: (n: number): Sound => (ctx, out, now) => { const hz = [D4, G4, B4, D5][clamp(n, 0, 3)] / 2; tone(ctx, out, now, { from: hz * 1.1, to: hz, gain: .8, attack: .0015, decay: .2, glide: .03 }); tone(ctx, out, now, { from: hz * 3, to: hz * 3, gain: .2, attack: .0015, decay: .1 }); steel(ctx, out, now, 1370, .22, .5); hiss(ctx, out, now, { type: 'lowpass', from: 1800, to: 300, gain: .5, attack: .001, decay: .06 }); return .6; },
  /** ...until he has it on. */
  splat: pressed(.92, .56, (ctx, out, now) => {
    tone(ctx, out, now, { from: 175, to: 40, gain: .7, attack: .002, decay: .3, glide: .14 }); for (const [r, g] of [[1, .5], [3.04, .16]] as const) tone(ctx, out, now, { from: 205 * r, to: 120 * r, gain: g, attack: .002, decay: .16 });
    hiss(ctx, out, now, { type: 'bandpass', from: 3000, to: 420, q: .7, gain: 1.7, attack: .002, decay: .2 }); const wet = hiss(ctx, out, now, { type: 'bandpass', from: 1500, to: 260, q: 2, gain: 1.5, attack: .02, decay: .42, at: .03 }); shake(ctx, wet, now + .03, .4, 34, 12, .5, 'square');
    for (let i = 0; i < 8; i++) tone(ctx, out, now, { from: 340 + (i * 197) % 420, to: 620 + (i * 311) % 700, gain: .16, attack: .002, decay: .03, at: .17 + .052 * i + .014 * (i % 3) }); stalks(ctx, out, now, { type: 'highpass', from: 2600, to: 3300, gain: .6, attack: .03, decay: .5, at: .1 }); return .85;
  }),

  // -- the live wire, and the tyre --
  /** It goes under him. */
  zip: ((ctx, out, now) => { hiss(ctx, out, now, { type: 'bandpass', from: 5200, to: 700, q: 1.6, gain: .9, attack: .004, decay: .3 }); tone(ctx, out, now, { type: 'sawtooth', from: 196, to: 74, gain: .26, attack: .004, decay: .4 }); for (let i = 0; i < 5; i++) hiss(ctx, out, now, { type: 'highpass', from: 4200, to: 7000, gain: .5 - .07 * i, attack: .001, decay: .018, at: .02 + i * .031 + .009 * (i % 2) }); return .5; }) as Sound,
  /** A tractor tyre at the end of a wire, coming down. */
  tyre: ((ctx, out, now) => { hiss(ctx, out, now, { type: 'bandpass', from: 420, to: 190, q: 1.4, gain: .9, attack: .3, decay: .1 }); tone(ctx, out, now, { from: 118, to: 46, gain: .7, attack: .004, decay: .34, at: .38, glide: .2 }); pluck(ctx, out, now, { hz: LOW, gain: .8, for: .9, at: .39, from: 1.25, glide: .16, bright: 2200 }); const creak = hiss(ctx, out, now, { type: 'bandpass', from: 700, to: 480, q: 9, gain: .8, attack: .03, hold: .1, decay: .3, at: .46 }); shake(ctx, creak, now + .46, .45, 38, 14, .5, 'sawtooth'); return 1.4; }) as Sound,
  /** A big one. It gives, and thinks about it, and gives him back. */
  boing: ((ctx, out, now) => {
    const t = now, o = spin(ctx, 'sawtooth', 70), two = spin(ctx, 'triangle', 140), lid = sieve(ctx, 'lowpass', 900, 6), level = amp(ctx, 0), less = amp(ctx, .5);
    for (const [f, r] of [[o.frequency, 1], [two.frequency, 2.01]] as const) { f.setValueAtTime(170 * r, t); f.exponentialRampToValueAtTime(74 * r, t + .09); f.exponentialRampToValueAtTime(262 * r, t + .2); for (let i = 1; i < 7; i++) f.exponentialRampToValueAtTime((184 + (i % 2 ? -62 : 62) * .74 ** i) * r, t + .2 + i * .078); f.exponentialRampToValueAtTime(164 * r, t + .95); }
    lid.frequency.setValueAtTime(400, t); lid.frequency.exponentialRampToValueAtTime(2700, t + .2); lid.frequency.exponentialRampToValueAtTime(420, t + .95); level.gain.setValueAtTime(.0001, t); level.gain.linearRampToValueAtTime(.42, t + .008); level.gain.setValueAtTime(.42, t + .24); level.gain.exponentialRampToValueAtTime(.0001, t + .98);
    o.connect(lid); chain(two, less, lid); chain(lid, level, out as GainNode); for (const s of [o, two]) { s.start(t); s.stop(t + 1); } o.onended = () => { for (const n of [o, two, lid, level, less]) n.disconnect(); };
    hiss(ctx, out, now, { type: 'lowpass', from: 1500, to: 160, gain: .8, attack: .001, decay: .07 }); tone(ctx, out, now, { from: 110, to: 48, gain: .45, attack: .002, decay: .16 }); hiss(ctx, out, now, { type: 'bandpass', from: 340, to: 900, q: 6, gain: .5, attack: .08, decay: .16, at: .06 }); return 1.05;
  }) as Sound,

  // -- the road --
  /** Up the boards and off the end of them; popped, there is a spring in it. */
  ramp: (big: boolean): Sound => (ctx, out, now) => { for (let i = 0; i < 6; i++) wood(ctx, out, now, 205 + 34 * i + 22 * (i % 2), .5 + .05 * i, .055, i * .027); stalks(ctx, out, now, { from: 1500, to: 2400, gain: 1, attack: .01, hold: .08, decay: .16, rate: .8 }); tone(ctx, out, now, { from: 140, to: 62, gain: .7, attack: .002, decay: .16, at: .15 }); if (big) { tone(ctx, out, now, { type: 'triangle', from: 150, to: 520, gain: .3, attack: .01, decay: .34, at: .16, glide: .26 }); hiss(ctx, out, now, { type: 'bandpass', from: 500, to: 2600, q: 1.2, gain: .5, attack: .16, decay: .3, at: .14 }); } return big ? .75 : .45; },
  /** Down on the road again, in a drift of chaff. */
  land: ((ctx, out, now) => { tone(ctx, out, now, { from: 120, to: 50, gain: .6, attack: .002, decay: .14 }); stalks(ctx, out, now, { from: 2600, to: 3400, gain: .9, attack: .008, decay: .32 }); return .45; }) as Sound,
  /** Off a cart and on to the road. */
  bale: ((ctx, out, now) => { tone(ctx, out, now, { from: 105, to: 36, gain: .7, attack: .003, decay: .36, glide: .2 }); stalks(ctx, out, now, { from: 1300, to: 1900, gain: 1.6, attack: .004, hold: .04, decay: .3, rate: .7 }); tone(ctx, out, now, { from: 88, to: 38, gain: .6, attack: .003, decay: .24, at: .24 }); return .7; }) as Sound,
  /** A crow or a bale in the ribs. */
  clip: ((ctx, out, now) => { tone(ctx, out, now, { from: 190, to: 58, gain: .65, attack: .002, decay: .2 }); hiss(ctx, out, now, { type: 'lowpass', from: 2200, to: 240, gain: .8, attack: .001, decay: .12 }); stalks(ctx, out, now, { from: 1700, to: 2600, gain: 1.2, attack: .004, decay: .3, rate: .8 }); for (let i = 0; i < 3; i++) wood(ctx, out, now, 540 + 90 * i, .28, .05, .05 + i * .045); return .5; }) as Sound,
  bonk: ((ctx, out, now) => { wood(ctx, out, now, 460, .95, .09); tone(ctx, out, now, { type: 'triangle', from: 300, to: 780, gain: .4, attack: .003, decay: .2, at: .02 }); hiss(ctx, out, now, { type: 'bandpass', from: 1400, to: 700, q: .8, gain: .6, attack: .001, decay: .12 }); return .35; }) as Sound,

  // -- what happens to the rider --
  /** What got him; and then it is a skeleton that has been got, and he is out of tune. */
  struck: (how: 'scythe' | 'pumpkin' | 'wire' | 'bolt'): Sound => pressed(.8, .36, (ctx, out, now) => {
    if (how === 'scythe') { steel(ctx, out, now, 1720, .5, .5); hiss(ctx, out, now, { type: 'highpass', from: 5200, to: 2600, gain: .7, attack: .001, decay: .09 }); tone(ctx, out, now, { from: 210, to: 46, gain: 1, attack: .002, decay: .24 }); }
    else if (how === 'pumpkin') { tone(ctx, out, now, { from: 190, to: 38, gain: 1.1, attack: .002, decay: .3 }); hiss(ctx, out, now, { type: 'bandpass', from: 2400, to: 300, q: .8, gain: 1.1, attack: .002, decay: .2 }); hiss(ctx, out, now, { type: 'bandpass', from: 800, to: 200, q: 2, gain: .8, attack: .02, decay: .3, at: .04 }); }
    else { const z = tone(ctx, out, now, { type: 'sawtooth', from: 110, to: 96, gain: .5, attack: .002, decay: .5 }); shake(ctx, z.frequency, now, .5, 47, 23, 60, 'square'); const fizz = hiss(ctx, out, now, { type: 'highpass', from: 2600, to: 3600, gain: .3, attack: .001, hold: .1, decay: .3 }); shake(ctx, fizz, now, .42, 60, 31, .3, 'square'); tone(ctx, out, now, { from: 160, to: 44, gain: .8, attack: .002, decay: .22 }); }
    // (ribs, from the top down, and the last of him lands on his own)
    for (const [i, n] of [24, 21, 22, 17, 19, 12, 14, 7].entries()) { const at = .13 + i * .058 + .014 * (i % 3); tone(ctx, out, now, { from: semis(n + 12), to: semis(n + 12), gain: .34, attack: .001, decay: .12, at }); tone(ctx, out, now, { from: semis(n + 12) * 3.9, to: semis(n + 12) * 3.9, gain: .1, attack: .001, decay: .03, at }); } wood(ctx, out, now, 330, .5, .08, .78); return 1;
  }),

  // -- the last act --
  /** The wind gets under his coat, and there is a great deal of coat. */
  whump: pressed(.86, .38, (ctx, out, now) => {
    tone(ctx, out, now, { from: 52, to: 118, gain: .5, attack: .07, decay: .05 }); tone(ctx, out, now, { from: 122, to: 42, gain: .8, attack: .004, decay: .42, at: .1, glide: .3 }); hiss(ctx, out, now, { type: 'bandpass', from: 260, to: 900, q: .8, gain: .8, attack: .1, decay: .03 }); hiss(ctx, out, now, { type: 'lowpass', from: 2200, to: 180, gain: .8, attack: .006, decay: .36, at: .1 });
    hiss(ctx, out, now, { type: 'highpass', from: 1300, to: 2400, gain: .8, attack: .001, decay: .07, at: .1 }); hiss(ctx, out, now, { type: 'highpass', from: 1300, to: 2200, gain: .55, attack: .001, decay: .06, at: .21 }); const flap = hiss(ctx, out, now, { type: 'bandpass', from: 760, to: 1100, q: .8, gain: .8, attack: .1, hold: .3, decay: .6, at: .22 }); shake(ctx, flap, now + .22, 1, 11, 17, .75, 'triangle'); return 1.35;
  }),
  /** Lightning: it tears, it cracks, and then it goes away over the fields. */
  thunder: pressed(.88, .36, (ctx, out, now) => {
    for (const [i, at] of [0, .017, .029, .052, .061, .088].entries()) hiss(ctx, out, now, { type: 'highpass', from: 1500 + 700 * (i % 3), to: 5200, gain: 1.15 - .1 * i, attack: .0008, decay: .034 + .016 * i, at }); hiss(ctx, out, now, { type: 'bandpass', from: 3400, to: 420, q: .5, gain: 1.7, attack: .002, decay: .42 }); tone(ctx, out, now, { from: 92, to: 31, gain: .8, attack: .004, decay: .6, glide: .35 });
    const low = hiss(ctx, out, now, { type: 'lowpass', from: 1100, to: 90, gain: 1.25, attack: .09, hold: .4, decay: 1.9 }); for (const [i, at] of [.31, .52, .97, 1.21, 1.74].entries()) { tone(ctx, out, now, { from: 66 - 4 * i, to: 34, gain: .3 - .04 * i, attack: .05, decay: .3, at }); hiss(ctx, out, now, { type: 'bandpass', from: 620 - 80 * i, to: 180, q: .7, gain: .9 - .13 * i, attack: .05, decay: .32, at }); } shake(ctx, low, now, 2.3, 5.3, 2.4, .6); return 2.6;
  }),
  /** Up one: a crow is trodden on, and says so (caws); and here is the step. */
  stair: (n: number): Sound => (ctx, out, now) => { const hz = [G4, B4, D5][clamp(n, 0, 2)]; pluck(ctx, out, now, { hz, gain: .7, for: .6, from: .7, glide: .05, bright: 6000 }); tone(ctx, out, now, { from: hz * .5, to: hz, gain: .4, attack: .003, decay: .2, glide: .07 }); hiss(ctx, out, now, { type: 'lowpass', from: 1300, to: 240, gain: .6, attack: .001, decay: .08 }); return .7; },
  /** Over the top, and the wire comes round him with a crack. A step higher every time, and every time tighter. */
  lash: (lap: number): Sound => pressed(.88, .42, (ctx, out, now) => {
    const n = clamp(lap, 1, 3) - 1, hz = [G4, B4, D5][n], up = [1, 1.26, 1.5][n];
    hiss(ctx, out, now, { type: 'bandpass', from: 2600 * up, to: 6800 * up, q: 1.1, gain: 2, attack: .0008, decay: .05 }); hiss(ctx, out, now, { type: 'highpass', from: 3600 * up, to: 5200 * up, gain: .9, attack: .0008, decay: .06, at: .012 }); tone(ctx, out, now, { from: 620 * up, to: 160 * up, gain: .6, attack: .001, decay: .05 }); hiss(ctx, out, now, { type: 'bandpass', from: 1500 * up, to: 420, q: 1.3, gain: .6, attack: .02, decay: .3, at: .03 });
    pluck(ctx, out, now, { hz, gain: .85, for: 1, at: .03, from: .6, glide: .11, bright: 6500 * up }); pluck(ctx, out, now, { hz: hz * 1.5, gain: .42, for: .8, at: .05, from: .6, glide: .11, bright: 7000 * up }); tone(ctx, out, now, { from: 150, to: 52, gain: .4, attack: .003, decay: .2, at: .02 }); return 1.1;
  }),
  /** ...and the last of it throws him, and he goes, and goes. */
  throw: pressed(.9, .4, (ctx, out, now) => {
    hiss(ctx, out, now, { type: 'bandpass', from: 3600, to: 8000, q: 1, gain: 1.5, attack: .0008, decay: .05 }); tone(ctx, out, now, { from: 640, to: 90, gain: .6, attack: .001, decay: .1 }); tone(ctx, out, now, { from: 140, to: 38, gain: .7, attack: .004, decay: .4, at: .02 }); hiss(ctx, out, now, { type: 'bandpass', from: 2800, to: 260, q: .9, gain: 1.6, attack: .03, decay: 1.5, at: .03 });
    for (const [i, hz] of [G4, B4, D5].entries()) pluck(ctx, out, now, { hz, gain: .5, for: 1.3, at: .02 + i * .018, from: .55, glide: .1, bright: 7000 }); return 1.6;
  }),
  /** Home: a stake through a coat into its own old hole; and there he shakes. */
  thunk: pressed(.9, .38, (ctx, out, now) => {
    wood(ctx, out, now, 186, .95, .22); wood(ctx, out, now, 118, .5, .26, .008); tone(ctx, out, now, { from: 130, to: 42, gain: .6, attack: .002, decay: .34, glide: .1 }); hiss(ctx, out, now, { type: 'lowpass', from: 1700, to: 160, gain: .8, attack: .001, decay: .1 }); stalks(ctx, out, now, { from: 1500, to: 2300, gain: 2.2, attack: .003, hold: .04, decay: .24, rate: .7 });
    // (a ruler over the edge of a desk, and he is on the end of it)
    const o = spin(ctx, bake(ctx).reed, 96), shaken = amp(ctx, .5), body = sieve(ctx, 'lowpass', 760, 2.4), level = amp(ctx, .0001), t = now + .03; o.frequency.setValueAtTime(98, t); o.frequency.linearRampToValueAtTime(147, t + 1.5); level.gain.setValueAtTime(.0001, t); level.gain.linearRampToValueAtTime(.8, t + .03); level.gain.exponentialRampToValueAtTime(.0001, t + 1.55); chain(o, shaken, body, level, out as GainNode); shake(ctx, shaken.gain, t, 1.5, 9, 16, .5); o.start(t); o.stop(t + 1.6); o.onended = () => { for (const n of [o, shaken, body, level]) n.disconnect(); };
    const rustle = stalks(ctx, out, now, { from: 3300, to: 3900, gain: .5, attack: .04, hold: .3, decay: 1.1, at: .06 }); shake(ctx, rustle, now + .06, 1.4, 9, 16, .5); return 1.75;
  }),
  /** The rest of the air goes out of him: straw settling, and a seam that leaks. */
  leak: (seconds: number): Sound => (ctx, out, now) => { const seam = hiss(ctx, out, now, { type: 'bandpass', from: 1500, to: 340, q: 2.6, gain: .85, attack: .12, hold: seconds * .35, decay: seconds * .6 }); shake(ctx, seam, now, seconds, 29, 6, .3, 'triangle'); stalks(ctx, out, now, { from: 3400, to: 2100, gain: .5, attack: .2, hold: seconds * .3, decay: seconds * .5 }); return seconds + .2; },
};

// ---------------------------------------------------------- what goes on sounding --

/** Something left running, with dials on it: each dial turns a parameter or several, each to so many times what the dial says. */
export interface Going<K extends string = string> { level: AudioParam; dials: Record<K, readonly (readonly [AudioParam, number])[]>; sources: AudioScheduledSourceNode[] }
export type Goes<K extends string> = (ctx: Ctx, out: Out) => Going<K>;
const panned = (ctx: Ctx, out: Out): { to: Out; pan: readonly (readonly [AudioParam, number])[] } => { if (!ctx.createStereoPanner) return { to: out, pan: [] }; const p = ctx.createStereoPanner(); p.connect(out); return { to: p, pan: [[p.pan, 1]] }; };

/** The line he hangs from, and the air going by it. It hums as high and as loud as he swings: a good push is heard before it is seen. (There are four of them, near enough in tune; but only near
 * enough, and not so that they wax and wane, or it would be that and not his swing that is heard.) */
export const wire: Goes<'hz' | 'open' | 'air' | 'rush' | 'pan'> = (ctx, out) => {
  const { reed, air } = bake(ctx), { to, pan } = panned(ctx, out), level = amp(ctx, 0), lid = sieve(ctx, 'lowpass', 500, 1.1), hz: [AudioParam, number][] = [], sources: AudioScheduledSourceNode[] = [];
  for (const [r, g, wave] of [[1, .6, reed], [1.0042, .17, reed], [.9985, .3, 'triangle'], [.5, .1, 'triangle'], [1.5015, .06, 'sine'], [2.003, .17, 'triangle']] as const) { const o = spin(ctx, wave, 130 * r); chain(o, amp(ctx, g), lid); hz.push([o.frequency, r]); sources.push(o); }
  const noise = loop(ctx, air), whistle = sieve(ctx, 'bandpass', 520, 18), sung = amp(ctx, 1.5), rush = sieve(ctx, 'bandpass', 700, .8), blown = amp(ctx, .1); chain(noise, whistle, sung, level); chain(noise, rush, blown, level); hz.push([whistle.frequency, 4]); sources.push(noise);
  chain(lid, level, to as GainNode); return { level: level.gain, dials: { hz, open: [[lid.frequency, 1]], air: [[blown.gain, 1]], rush: [[rush.frequency, 1]], pan }, sources };
};
/** The wind over the wheat: the weight of it, the body of it, and now and then a note. */
export const wind: Goes<'body' | 'note' | 'sing' | 'pan'> = (ctx, out) => {
  const { air, straw } = bake(ctx), { to, pan } = panned(ctx, out), level = amp(ctx, 0), a = loop(ctx, air), b = loop(ctx, air, .83), ears = loop(ctx, straw, .9), low = sieve(ctx, 'lowpass', 150, .6), body = sieve(ctx, 'bandpass', 420, .55), note = sieve(ctx, 'bandpass', 900, 16), sing = amp(ctx, .5), top = sieve(ctx, 'bandpass', 4200, .8);
  chain(a, low, amp(ctx, 1.5), level); chain(b, body, amp(ctx, .75), level); chain(a, note, sing, level); chain(ears, top, amp(ctx, .16), level); level.connect(to); return { level: level.gain, dials: { body: [[body.frequency, 1]], note: [[note.frequency, 1]], sing: [[sing.gain, 1]], pan }, sources: [a, b, ears] };
};
/** Hank's plank going through it. */
export const wheat: Goes<'rate' | 'swish' | 'pan'> = (ctx, out) => {
  const { air, straw } = bake(ctx), { to, pan } = panned(ctx, out), level = amp(ctx, 0), ears = loop(ctx, straw, 1.3), a = loop(ctx, air, .9), f = sieve(ctx, 'bandpass', 2700, .6), g = sieve(ctx, 'bandpass', 1500, .7), shaken = amp(ctx, .62), o = spin(ctx, 'sine', 3), d = amp(ctx, .36);
  chain(ears, f, amp(ctx, 1.3), shaken); chain(a, g, amp(ctx, .3), shaken); o.connect(d); d.connect(shaken.gain); chain(shaken, level, to as GainNode); return { level: level.gain, dials: { rate: [[ears.playbackRate, 1]], swish: [[o.frequency, 1]], pan }, sources: [ears, a, o] };
};
/** Hank with something that takes doing, or turning on his wire: the same mouth, held open. */
export const strain = (hollow: number): Goes<'hz' | 'f1' | 'f2' | 'lid' | 'wob' | 'sway' | 'bend' | 'growl' | 'rough' | 'straw' | 'pan'> => (ctx, out) => {
  const { to, pan } = panned(ctx, out), g = gullet(ctx, to, hollow), one = (p: AudioParam, k = 1): readonly (readonly [AudioParam, number])[] => [[p, k]];
  return { level: g.level, dials: { hz: g.hz.map(p => [p, 1] as const), f1: one(g.f1, room(hollow, 0)), f2: one(g.f2, room(hollow, 1)), lid: one(g.lid, room(hollow, 2)), wob: one(g.wob), sway: one(g.sway), bend: one(g.bend[0]), growl: one(g.growl), rough: one(g.rough), straw: one(g.straw), pan }, sources: g.sources };
};
/** Three pumpkins going round on the end of a wire. Whup, whup. */
export const whirl: Goes<'rate' | 'hz' | 'open' | 'pan'> = (ctx, out) => {
  const { air } = bake(ctx), { to, pan } = panned(ctx, out), level = amp(ctx, 0), swing = ctx.createStereoPanner ? ctx.createStereoPanner() : null, a = loop(ctx, air), low = sieve(ctx, 'bandpass', 230, 1.3), high = sieve(ctx, 'bandpass', 900, 1.1), hum = spin(ctx, 'triangle', 92), each = amp(ctx, 0), beat = spin(ctx, 'sine', 3), round = spin(ctx, 'sine', 1), wide = amp(ctx, .55), whup = bent(ctx, x => Math.max(0, x) ** 2.6);
  chain(a, low, amp(ctx, 2.6), each); chain(a, high, amp(ctx, 1.1), each); chain(hum, amp(ctx, .5), each); chain(beat, whup); whup.connect(each.gain); if (swing) { round.connect(wide); wide.connect(swing.pan); chain(each, swing, level); } else each.connect(level); level.connect(to);
  return { level: level.gain, dials: { rate: [[beat.frequency, 1], [round.frequency, 1 / 3]], hz: [[hum.frequency, 1], [low.frequency, 2.5]], open: [[high.frequency, 1]], pan }, sources: [a, hum, beat, round] };
};
/** Too many volts for a fence; or a cloud with its mind made up. */
export const live: Goes<'hz' | 'open' | 'spark' | 'buzz' | 'pan'> = (ctx, out) => {
  const { straw } = bake(ctx), { to, pan } = panned(ctx, out), level = amp(ctx, 0), saw = spin(ctx, 'sawtooth', 98), square = spin(ctx, 'square', 197), lid = sieve(ctx, 'lowpass', 1200, 1.4), foot = sieve(ctx, 'highpass', 140), buzz = amp(ctx, .5), sparks = loop(ctx, straw, 2.4), top = sieve(ctx, 'highpass', 2600), spark = amp(ctx, .5), shaken = amp(ctx, .55), depth = amp(ctx, .45), beat = spin(ctx, 'square', 49);
  chain(saw, amp(ctx, .5), lid); chain(square, amp(ctx, .28), lid); chain(lid, foot, buzz, shaken); chain(sparks, top, spark, shaken); beat.connect(depth); depth.connect(shaken.gain); chain(shaken, level, to as GainNode);
  return { level: level.gain, dials: { hz: [[saw.frequency, 1], [square.frequency, 2.01], [beat.frequency, .5]], open: [[lid.frequency, 1]], spark: [[spark.gain, 1]], buzz: [[buzz.gain, 1]], pan }, sources: [saw, square, sparks, beat] };
};
/** A bale coming down the road, over and over. */
export const rumble: Goes<'rate' | 'open' | 'pan'> = (ctx, out) => {
  const { air, straw } = bake(ctx), { to, pan } = panned(ctx, out), level = amp(ctx, 0), a = loop(ctx, air), ears = loop(ctx, straw, .75), low = sieve(ctx, 'lowpass', 130, 1.2), mid = sieve(ctx, 'bandpass', 1300, .7), hum = spin(ctx, 'triangle', 47), shaken = amp(ctx, .5), beat = spin(ctx, 'triangle', 5), depth = amp(ctx, .45);
  chain(a, low, amp(ctx, 3.4), shaken); chain(ears, mid, amp(ctx, .9), shaken); chain(hum, amp(ctx, .5), shaken); beat.connect(depth); depth.connect(shaken.gain); chain(shaken, level, to as GainNode); return { level: level.gain, dials: { rate: [[beat.frequency, 1]], open: [[low.frequency, 1], [mid.frequency, 8]], pan }, sources: [a, ears, hum, beat] };
};
/** One green pumpkin, end over end. */
export const tumble: Goes<'hz' | 'rate' | 'pan'> = (ctx, out) => {
  const { air } = bake(ctx), { to, pan } = panned(ctx, out), level = amp(ctx, 0), o = spin(ctx, 'triangle', 200), a = loop(ctx, air), f = sieve(ctx, 'bandpass', 500, 2.5), shaken = amp(ctx, .5), beat = spin(ctx, 'sine', 8), depth = amp(ctx, .48); chain(o, amp(ctx, .5), shaken); chain(a, f, amp(ctx, 1.4), shaken); beat.connect(depth); depth.connect(shaken.gain); chain(shaken, level, to as GainNode);
  return { level: level.gain, dials: { hz: [[o.frequency, 1], [f.frequency, 2.4]], rate: [[beat.frequency, 1]], pan }, sources: [o, a, beat] };
};
/** After. */
export const crickets: Goes<'pace'> = (ctx, out) => {
  const { crickets: one } = bake(ctx), level = amp(ctx, 0), sources: AudioScheduledSourceNode[] = [], pace: [AudioParam, number][] = []; for (const [rate, gain, where] of [[1, .5, -.55], [.914, .38, .6], [1.09, .16, .1]] as const) { const s = loop(ctx, one, rate), g = amp(ctx, gain); sources.push(s); pace.push([s.playbackRate, rate]); if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = where; chain(s, g, p, level); } else chain(s, g, level); }
  level.connect(out); return { level: level.gain, dials: { pace }, sources };
};
