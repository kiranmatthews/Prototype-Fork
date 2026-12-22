import { sfx } from '../audio';
import { hiss, throat, tone } from './calderaVoice';

// WHAT THE UTU BOYS SOUND LIKE. A koala is not a soft-spoken animal: it bellows, snoring in and belching out, far lower
// than anything its size should. Theirs are lower still. The chain is an instrument: struck steel, and, once it is drawn
// tight, the string of a very big bass, played by the big one. The engines are loops (tools/utu-boys/engines.mjs).

export type Throat = 'lash' | 'torch' | 'brute';
const PITCH: Record<Throat, number> = { lash: 112, torch: 84, brute: 52 };
type Ctx = AudioContext; type Out = AudioNode;

/** Air dragged in past a palate as thick as a boot: noise, chopped. */
function snore(ctx: Ctx, out: Out, now: number, seconds: number, pitch: number, gain: number): void {
  const level = hiss(ctx, out, now, { type: 'bandpass', from: pitch * 5, to: pitch * 9, q: 1.5, gain: gain * .5, attack: seconds * .5, hold: seconds * .2, decay: seconds * .3 });
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.type = 'sawtooth'; lfo.frequency.setValueAtTime(pitch * .32, now); lfo.frequency.linearRampToValueAtTime(pitch * .5, now + seconds); depth.gain.value = gain * .42;
  lfo.connect(depth); depth.connect(level); lfo.start(now); lfo.stop(now + seconds); lfo.onended = () => { lfo.disconnect(); depth.disconnect(); };
}
/** In, and out: `breaths` of it. */
function bellow(ctx: Ctx, out: Out, now: number, who: Throat, breaths: readonly (readonly [number, number])[], gain: number): number {
  const p = PITCH[who]; let t = now;
  for (const [i, [inn, out_]] of breaths.entries()) { if (inn > 0) { snore(ctx, out, t, inn, p, gain); t += inn; } throat(ctx, out, t, out_, p * (1 - .06 * i), gain, .72); t += out_ * .92; }
  return t - now + .3;
}

/** Struck metal: partials that do not agree with each other. */
function metal(ctx: Ctx, out: Out, now: number, base: number, partials: readonly (readonly [number, number])[], decay: number, at = 0, bend = 1): void {
  for (const [ratio, level] of partials) tone(ctx, out, now, { type: ratio > 3 ? 'triangle' : 'sine', from: base * ratio, to: base * ratio * bend, gain: level, attack: .002, decay: decay / Math.sqrt(ratio), at });
}
const LINK = [[1, .3], [2.76, .24], [5.4, .16], [8.9, .08]] as const;
const PLATE = [[1, .5], [1.61, .4], [2.34, .3], [3.17, .26], [4.61, .16], [6.33, .1]] as const;

/** The string: a plucked one, worked out sample by sample, once for each note. */
const strings = new Map<string, AudioBuffer>();
let owner: Ctx | null = null;
function stringNote(ctx: Ctx, hz: number, seconds: number, dull: number): AudioBuffer {
  if (owner !== ctx) { strings.clear(); owner = ctx; }
  const key = `${hz}:${seconds}:${dull}`; let b = strings.get(key);
  if (b) return b;
  const rate = ctx.sampleRate, n = Math.max(2, Math.round(rate / hz)), length = Math.round(rate * seconds), data = new Float32Array(length), line = new Float32Array(n);
  let s = 0x2f6e2b1, soft = 0; for (let i = 0; i < n; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; soft += ((s >>> 0) / 2147483648 - 1 - soft) * dull; line[i] = soft; }
  let top = 0; for (const v of line) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) line[i] /= top || 1;
  for (let i = 0, k = 0; i < length; i++) { const next = (k + 1) % n, v = line[k]; data[i] = v; line[k] = (v * .5 + line[next] * .5) * .9975; k = next; }
  for (let i = 0; i < 400 && i < length; i++) data[length - 1 - i] *= i / 400;
  b = ctx.createBuffer(1, length, rate); b.getChannelData(0).set(data); strings.set(key, b); return b;
}
/** Notes on it together, through an amplifier that has been turned up too far. */
function strum(ctx: Ctx, out: Out, now: number, root: number, ratios: readonly number[], o: { seconds: number; gain: number; drive: number; bright: number; from?: number; to?: number; glide?: number }): void {
  const amp = ctx.createGain(), shaper = ctx.createWaveShaper(), cab = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), level = ctx.createGain(), curve = new Float32Array(513);
  for (let i = 0; i < 513; i++) curve[i] = Math.tanh((i / 256 - 1) * o.drive);
  shaper.curve = curve; amp.gain.value = 1 / Math.sqrt(ratios.length); cab.type = 'lowpass'; cab.frequency.setValueAtTime(o.bright, now); cab.frequency.exponentialRampToValueAtTime(o.bright * .4, now + o.seconds); cab.Q.value = .8;
  body.type = 'peaking'; body.frequency.value = 180; body.gain.value = 5; body.Q.value = .9;
  level.gain.setValueAtTime(o.gain, now); level.gain.setValueAtTime(o.gain, now + o.seconds * .55); level.gain.exponentialRampToValueAtTime(.0001, now + o.seconds);
  amp.connect(shaper); shaper.connect(body); body.connect(cab); cab.connect(level); level.connect(out);
  for (const [i, r] of ratios.entries()) { const src = ctx.createBufferSource(); src.buffer = stringNote(ctx, root, 2.4, .5); src.playbackRate.setValueAtTime(r * (o.from ?? 1), now); if (o.to !== undefined) src.playbackRate.exponentialRampToValueAtTime(r * o.to, now + (o.glide ?? o.seconds)); src.connect(amp); src.start(now + i * .012); src.stop(now + o.seconds + .02); src.onended = () => { src.disconnect(); if (i === 0) for (const node of [amp, shaper, cab, body, level]) node.disconnect(); }; }
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const say = (id: string, vol: number, build: (ctx: Ctx, out: GainNode, now: number) => number): void => sfx.synth(`utu${id}`, build, vol);

export const gangVoice = {
  /** The loops this fight plays. */
  loops: ['utuTwin', 'utuEight', 'utuDrag'] as const,

  // ---- throats ---------------------------------------------------------------------------------------------------
  roar(who: Throat): void { say('Roar', who === 'brute' ? .95 : .6, (ctx, out, now) => bellow(ctx, out, now, who, who === 'brute' ? [[.3, .62], [.22, .5], [.2, .42]] : [[.2, .4], [.14, .34]], .7)); },
  /** Winding up: one short belch of effort. */
  grunt(who: Throat): void { say('Grunt', who === 'brute' ? .6 : .4, (ctx, out, now) => { throat(ctx, out, now, who === 'brute' ? .34 : .24, PITCH[who] * 1.1, .6, .82); return .5; }); },
  laugh(who: Throat): void {
    say('Laugh', who === 'brute' ? .75 : .45, (ctx, out, now) => { const n = who === 'brute' ? 5 : 7, gap = who === 'brute' ? .22 : .135; for (let i = 0; i < n; i++) throat(ctx, out, now + i * gap, gap * .8, PITCH[who] * (1.5 - .07 * i), .5, .7); return n * gap + .3; });
  },
  /** Leaning over the side of it: he cannot see him. A growl that ends as a question. */
  puzzled(): void { say('Puzzled', .7, (ctx, out, now) => { snore(ctx, out, now, .34, PITCH.brute * 1.2, .5); throat(ctx, out, now + .36, .55, PITCH.brute * 1.15, .5, 1.75); return 1.2; }); },
  /** Hit: the bellow goes up instead of down. */
  yelp(who: Throat): void {
    say('Yelp', who === 'brute' ? .9 : .7, (ctx, out, now) => { const p = PITCH[who]; throat(ctx, out, now, .3, p * 2.6, .55, .8); tone(ctx, out, now, { type: 'sawtooth', from: p * 9, to: p * 3.4, gain: .11, attack: .01, decay: .42 }); throat(ctx, out, now + .3, .5, p * 1.7, .4, .45); return 1.1; });
  },
  /** Birds going round a head. */
  dizzy(): void { say('Dizzy', .95, (ctx, out, now) => { for (let i = 0; i < 9; i++) tone(ctx, out, now, { type: 'sine', from: 2100 + 380 * (i % 3), to: 2900 + 380 * ((i + 1) % 3), gain: .16, attack: .01, decay: .09, at: i * .12 + (i % 2) * .02 }); return 1.4; }); },

  // ---- the chain -------------------------------------------------------------------------------------------------
  /** Up it goes: links running, and heat coming into them. The pitch says where it will hit: low along the floor, high from
   * above. */
  windup(high: boolean, seconds: number): void {
    say('Windup', 1.6, (ctx, out, now) => {
      hiss(ctx, out, now, { type: 'bandpass', from: high ? 900 : 260, to: high ? 3400 : 1200, q: 1.6, gain: .36, attack: seconds * .9, decay: .08 });
      for (let i = 0; i < 6; i++) metal(ctx, out, now, (high ? 900 : 560) * (1 + .05 * i), [[1, .1], [2.76, .07]], .09, i * seconds / 6.5);
      return seconds + .2;
    });
  },
  /** The crack of it, and the wave away along the slab. */
  crack(high: boolean): void {
    say('Crack', .8, (ctx, out, now) => {
      hiss(ctx, out, now, { type: 'highpass', from: 2400, to: 6400, gain: .62, attack: .001, decay: .06 });
      tone(ctx, out, now, { from: high ? 300 : 150, to: high ? 90 : 38, gain: .75, decay: .2 });
      hiss(ctx, out, now, { type: 'bandpass', from: high ? 1900 : 900, to: high ? 700 : 240, q: .8, gain: .34, attack: .03, decay: .75 });
      metal(ctx, out, now, high ? 760 : 430, LINK, .3); return 1;
    });
  },
  /** The cold one: a slow bright swell. Every time it is sent back it comes on higher. */
  cold(returns = 0): void {
    say('Cold', .62, (ctx, out, now) => {
      const p = 196 * Math.pow(2, returns * 3 / 12);
      for (const [r, g] of [[1, .3], [1.5, .2], [2.01, .18], [3.02, .09]] as const) tone(ctx, out, now, { type: 'triangle', from: p * r * .7, to: p * r * 1.25, gain: g, attack: .14, decay: 1, glide: .5 });
      hiss(ctx, out, now, { type: 'bandpass', from: 500, to: 2600, q: 1.1, gain: .3, attack: .16, decay: .9 }); tone(ctx, out, now, { from: 90, to: 44, gain: .5, decay: .35 }); return 1.3;
    });
  },
  /** A spin into it: struck clean, and a third higher for each time it has come and gone. */
  parry(returns = 0): void {
    say('Parry', .85, (ctx, out, now) => {
      const p = 523 * Math.pow(2, returns * 4 / 12);
      metal(ctx, out, now, p, [[1, .42], [2, .22], [3.01, .16], [5.43, .1]], .7); metal(ctx, out, now, p * 1.5, [[1, .2], [2, .1]], .6, .05);
      hiss(ctx, out, now, { type: 'highpass', from: 2200, to: 8000, gain: .5, attack: .001, decay: .14 }); tone(ctx, out, now, { from: 240, to: 60, gain: .8, decay: .22 }); return 1;
    });
  },
  /** A knot, once a spin would catch it: a wet finger off the rim of a glass. */
  ripe(): void { say('Ripe', .5, (ctx, out, now) => { for (const [p, g] of [[1318, .3], [2637, .16], [3960, .06]] as const) tone(ctx, out, now, { type: 'sine', from: p * .96, to: p, gain: g, attack: .006, decay: .22, glide: .03 }); return .4; }); },
  /** Into one of them: steel, meat, and glass falling. */
  hit(strength = 1): void {
    say('Hit', .95 * clamp(strength, .3, 1.2), (ctx, out, now) => {
      tone(ctx, out, now, { from: 190, to: 34, gain: 1, decay: .42 }); hiss(ctx, out, now, { type: 'lowpass', from: 3600, to: 200, gain: .8, attack: .001, decay: .24 }); metal(ctx, out, now, 310, LINK, .5);
      for (const [p, at] of [[1568, .02], [2093, .06], [2637, .09], [3136, .13]] as const) tone(ctx, out, now, { type: 'triangle', from: p, to: p * .97, gain: .13, decay: .5, at }); return 1;
    });
  },
  /** A clank of links: hooked on, dropped, dragged off. */
  clank(pitch = 1, vol = .6): void { say('Clank', vol, (ctx, out, now) => { metal(ctx, out, now, 300 * pitch, LINK, .3); metal(ctx, out, now, 410 * pitch, LINK, .22, .07); tone(ctx, out, now, { from: 130 * pitch, to: 60, gain: .5, decay: .14 }); hiss(ctx, out, now, { type: 'highpass', from: 3000, to: 5000, gain: .3, attack: .001, decay: .05 }); return .6; }); },

  // ---- the string ------------------------------------------------------------------------------------------------
  /** Drawn tight: the note climbs as it takes the strain. */
  tighten(): void { say('Tighten', .6, (ctx, out, now) => { strum(ctx, out, now, 55, [1], { seconds: .8, gain: .5, drive: 3, bright: 1800, from: .45, to: 1.5, glide: .42 }); metal(ctx, out, now, 620, LINK, .3, .4); return 1; }); },
  /** The big one's chord, by how many loops it will stand in: two low, three, four high. */
  chord(loops: number): void { say('Chord', .8, (ctx, out, now) => { const root = loops <= 2 ? 1 : loops === 3 ? 4 / 3 : 16 / 9; strum(ctx, out, now, 55, [root, root * 1.5, root * 2], { seconds: 1.35, gain: .5, drive: 7, bright: 3000 }); hiss(ctx, out, now, { type: 'highpass', from: 1800, to: 900, gain: .3, attack: .001, decay: .07 }); tone(ctx, out, now, { from: 120, to: 52, gain: .6, decay: .25 }); return 1.6; }); },
  /** His claw lifting it: the strain before the note. */
  bend(loops: number, seconds: number): void { say('Bend', 1, (ctx, out, now) => { const root = loops <= 2 ? 1 : loops === 3 ? 4 / 3 : 16 / 9; hiss(ctx, out, now, { type: 'bandpass', from: 300 * root, to: 800 * root, q: 5, gain: .4, attack: seconds * .95, decay: .05 }); tone(ctx, out, now, { type: 'sawtooth', from: 55 * root, to: 70 * root, gain: .14, attack: seconds * .9, decay: .06, glide: seconds }); return seconds + .2; }); },
  /** The string about to tip: every link of it shaking, louder and louder. */
  rattle(seconds: number): void { say('Rattle', .85, (ctx, out, now) => { const n = Math.round(seconds / .044); for (let i = 0; i < n; i++) { const k = .35 + .65 * i / n; metal(ctx, out, now, 610 + (i % 3) * 170 + 20 * i, [[1, .3 * k], [2.76, .2 * k], [5.4, .1 * k]], .08, i * .044); } return seconds + .25; }); },
  /** The string sliding down over his head, or tipping: steel under load. */
  creak(seconds: number, down = true): void { say('Creak', 1.5, (ctx, out, now) => { const level = hiss(ctx, out, now, { type: 'bandpass', from: down ? 620 : 380, to: down ? 330 : 700, q: 7, gain: .6, attack: .08, hold: Math.max(0, seconds - .25), decay: .17 }), lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.type = 'sawtooth'; lfo.frequency.value = 27; depth.gain.value = .4; lfo.connect(depth); depth.connect(level); lfo.start(now); lfo.stop(now + seconds + .05); lfo.onended = () => { lfo.disconnect(); depth.disconnect(); }; return seconds + .2; }); },
  /** Under his feet: down it goes... */
  drawn(): void { say('Drawn', .9, (ctx, out, now) => { tone(ctx, out, now, { type: 'triangle', from: 210, to: 74, gain: .6, attack: .01, decay: .24 }); hiss(ctx, out, now, { type: 'bandpass', from: 1500, to: 380, q: 3, gain: .5, attack: .02, decay: .2 }); return .4; }); },
  /** ...and he is gone: the biggest string there is. */
  loose(big = false): void { say('Loose', .72, (ctx, out, now) => { strum(ctx, out, now, 55, big ? [1, 1.5, 2, 3] : [1, 2], { seconds: big ? 2.2 : 1.5, gain: .75, drive: 6, bright: 3600, from: .55, to: 1.12, glide: .16 }); hiss(ctx, out, now, { type: 'bandpass', from: 300, to: 3000, q: 1, gain: .5, attack: .1, decay: .7 }); tone(ctx, out, now, { from: 90, to: 380, gain: .4, attack: .01, decay: .5, glide: .4 }); return 2.4; }); },
  /** The skipping rope: round behind him and under. `beat`: seconds a turn. */
  whup(beat: number): void { say('Whup', 1.45, (ctx, out, now) => { const a = clamp(beat * .3, .12, .4); hiss(ctx, out, now, { type: 'bandpass', from: 240, to: 1500 + 500 / beat, q: 1.1, gain: .7, attack: a, decay: a * .5 }); return a * 2; }); },
  /** Two hands the size of car doors, counting it in. */
  clap(): void { say('Clap', 1.1, (ctx, out, now) => { for (const [at, g] of [[0, .5], [.011, .4], [.024, 1]] as const) hiss(ctx, out, now + at, { type: 'bandpass', from: 1500, to: 780, q: .9, gain: .9 * g, attack: .001, decay: .05 + .06 * g }); tone(ctx, out, now, { from: 190, to: 62, gain: .8, decay: .14 }); metal(ctx, out, now + .02, 760, LINK, .1); return .35; }); },
  slap(): void { say('Slap', .7, (ctx, out, now) => { tone(ctx, out, now, { from: 170, to: 50, gain: .8, decay: .13 }); hiss(ctx, out, now, { type: 'highpass', from: 1600, to: 4200, gain: .5, attack: .001, decay: .06 }); metal(ctx, out, now, 520, LINK, .14); return .3; }); },

  // ---- tyres, bottles, iron ----------------------------------------------------------------------------------------
  /** Rubber on concrete. */
  bounce(vol = .7): void { say('Bounce', vol, (ctx, out, now) => { tone(ctx, out, now, { from: 128, to: 62, gain: .9, decay: .2 }); tone(ctx, out, now, { type: 'triangle', from: 260, to: 150, gain: .3, decay: .16 }); hiss(ctx, out, now, { type: 'lowpass', from: 900, to: 120, gain: .4, attack: .002, decay: .12 }); return .4; }); },
  thrown(): void { say('Thrown', 1.3, (ctx, out, now) => { hiss(ctx, out, now, { type: 'bandpass', from: 380, to: 1100, q: 1, gain: .6, attack: .18, decay: .5 }); return .8; }); },
  /** Backing up, as anything that size must. */
  reverse(): void { say('Reverse', .5, (ctx, out, now) => { for (const p of [1180, 2360]) { const o = tone(ctx, out, now, { type: 'square', from: p, to: p, gain: p > 2000 ? .08 : .3, attack: .004, decay: .19 }); void o; } return .3; }); },
  /** Four tractor tyres, locked. */
  squeal(): void { say('Squeal', .5, (ctx, out, now) => { for (const [p, g] of [[640, .2], [811, .16], [1290, .1]] as const) tone(ctx, out, now, { type: 'sawtooth', from: p * 1.15, to: p * .8, gain: g, attack: .04, decay: .5, glide: .5 }); hiss(ctx, out, now, { type: 'bandpass', from: 1900, to: 1100, q: 2.4, gain: .7, attack: .03, hold: .2, decay: .3 }); return .7; }); },
  /** The bottle goes: a whistle, and the floor of the thing comes up. */
  nitro(): void { say('Nitro', .84, (ctx, out, now) => { for (const [p, at] of [[2093, 0], [2794, .02], [3520, .05], [4186, .08]] as const) tone(ctx, out, now, { type: 'triangle', from: p, to: p * .9, gain: .16, decay: .3, at }); tone(ctx, out, now, { from: 150, to: 26, gain: 1.1, decay: .9, at: .03 }); hiss(ctx, out, now, { type: 'lowpass', from: 5200, to: 160, gain: 1, attack: .004, decay: .9, at: .03 }); hiss(ctx, out, now, { type: 'highpass', from: 5000, to: 2600, gain: .4, attack: .05, hold: .2, decay: .6 }); return 1.4; }); },
  /** The flail going round his head, a turn at a time. */
  swing(turn: number, quick = 1): void { say('Swing', 1.7, (ctx, out, now) => { const a = .13 / quick; hiss(ctx, out, now, { type: 'bandpass', from: 260, to: 900 + 260 * turn, q: 1.3, gain: .75, attack: a, decay: a * 1.2 }); return .5; }); },
  /** Held on its line for a breath: low for the floor, high for his head. */
  ready(high: boolean): void { say('Ready', .55, (ctx, out, now) => { metal(ctx, out, now, high ? 988 : 330, [[1, .4], [1.5, .24], [2.76, .14]], .5); hiss(ctx, out, now, { type: 'highpass', from: 2500, to: 6500, gain: .2, attack: .02, decay: .2 }); return .7; }); },
  mow(high: boolean, seconds: number): void {
    say('Mow', 1.1, (ctx, out, now) => {
      hiss(ctx, out, now, { type: 'bandpass', from: high ? 700 : 260, to: high ? 420 : 170, q: .9, gain: .7, attack: seconds * .35, hold: seconds * .2, decay: seconds * .6 }); tone(ctx, out, now, { type: 'sawtooth', from: high ? 130 : 62, to: high ? 84 : 44, gain: .22, attack: seconds * .3, decay: seconds * .8 });
      if (!high) { const level = hiss(ctx, out, now, { type: 'bandpass', from: 2100, to: 1300, q: 1.4, gain: .3, attack: .05, hold: seconds * .7, decay: .2 }), lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.type = 'square'; lfo.frequency.value = 33; depth.gain.value = .2; lfo.connect(depth); depth.connect(level); lfo.start(now); lfo.stop(now + seconds + .2); lfo.onended = () => { lfo.disconnect(); depth.disconnect(); }; }
      return seconds * 1.3 + .3;
    });
  },
  /** Thunder: a crack if it is close, and the roll of it afterwards. */
  thunder(near: number): void { say('Thunder', .34 + .3 * near, (ctx, out, now) => {
    if (near > .5) { hiss(ctx, out, now, { type: 'highpass', from: 1900, to: 700, gain: .5, attack: .002, decay: .16 }); hiss(ctx, out, now, { type: 'bandpass', from: 900, to: 300, q: .8, gain: .5, attack: .004, decay: .3, at: .05 }); }
    for (const [at, g, d] of [[0, .9, .9], [.34, .6, .8], [.8, .75, 1.1], [1.5, .4, 1.2]] as const) { hiss(ctx, out, now, { type: 'lowpass', from: 260, to: 58, gain: g * 1.5, attack: .05, decay: d, at }); tone(ctx, out, now, { from: 52, to: 30, gain: g * .5, attack: .06, decay: d * .8, at }); }
    return 3.2;
  }); },
  /** Something very heavy, come down. */
  slam(weight = 1): void { say('Slam', clamp(weight, .3, 1.2), (ctx, out, now) => { tone(ctx, out, now, { from: 118, to: 25, gain: 1.15, decay: .7, glide: .3 }); tone(ctx, out, now, { type: 'triangle', from: 240, to: 50, gain: .4, decay: .2 }); hiss(ctx, out, now, { type: 'lowpass', from: 2300, to: 90, gain: .95, attack: .003, decay: .5 }); metal(ctx, out, now, 190, PLATE, .35); for (let i = 0; i < 5; i++) hiss(ctx, out, now, { type: 'bandpass', from: 1400 - 160 * i, to: 700, q: 2, gain: .16, attack: .002, decay: .06, at: .12 + i * .07 }); return 1.1; }); },
  /** Two bangs out of the Hog's pipes. */
  backfire(): void { say('Backfire', .9, (ctx, out, now) => { for (const [at, k] of [[0, 1], [.11, .8]] as const) { tone(ctx, out, now, { from: 190 * k, to: 38, gain: 1.05 * k, decay: .26, glide: .1, at }); hiss(ctx, out, now, { type: 'lowpass', from: 4200, to: 260, gain: .95 * k, attack: .001, decay: .16, at }); hiss(ctx, out, now, { type: 'bandpass', from: 900, to: 340, q: 1.4, gain: .5 * k, attack: .002, decay: .2, at }); } return .7; }); },
  /** A gulp of flame in them first (k: how much). */
  pipes(k: number): void { say('Pipes', .7 * k, (ctx, out, now) => { tone(ctx, out, now, { from: 120, to: 52, gain: .8, decay: .2, glide: .1 }); hiss(ctx, out, now, { type: 'lowpass', from: 1500, to: 240, gain: .8, attack: .02, decay: .26 }); return .4; }); },
  /** Fire on its way along the slab. */
  flames(seconds: number): void { const s = clamp(seconds, .3, 1.4); say('Flames', .5, (ctx, out, now) => { hiss(ctx, out, now, { type: 'bandpass', from: 380, to: 1250, q: .8, gain: .8, attack: .05, hold: s * .4, decay: s * .6 }); hiss(ctx, out, now, { type: 'lowpass', from: 300, to: 120, gain: .7, attack: .03, hold: s * .3, decay: s * .6 }); return s + .3; }); },
  /** Red iron gone cold. */
  quench(): void { say('Quench', .5, (ctx, out, now) => { hiss(ctx, out, now, { type: 'highpass', from: 6400, to: 2200, gain: .55, attack: .05, hold: .25, decay: .8 }); tone(ctx, out, now, { type: 'triangle', from: 392, to: 784, gain: .16, attack: .1, decay: .7, glide: .4, at: .2 }); tone(ctx, out, now, { type: 'triangle', from: 588, to: 1176, gain: .1, attack: .1, decay: .7, glide: .4, at: .26 }); return 1.3; }); },
  /** Both boots on the lump. */
  bonk(): void { say('Bonk', 1, (ctx, out, now) => { tone(ctx, out, now, { from: 300, to: 48, gain: 1.1, decay: .5 }); tone(ctx, out, now, { type: 'triangle', from: 460, to: 940, gain: .4, attack: .01, decay: .3, glide: .16 }); tone(ctx, out, now, { type: 'triangle', from: 940, to: 380, gain: .3, attack: .01, decay: .4, at: .17 }); hiss(ctx, out, now, { type: 'lowpass', from: 2600, to: 180, gain: .7, attack: .001, decay: .2 }); return .9; }); },
  /** The Hog, all at once. */
  blast(): void { say('Blast', .8, (ctx, out, now) => { tone(ctx, out, now, { from: 88, to: 19, gain: 1.3, decay: 1.9, glide: .8 }); hiss(ctx, out, now, { type: 'lowpass', from: 6200, to: 80, gain: 1.1, attack: .003, decay: 1.9 }); hiss(ctx, out, now, { type: 'bandpass', from: 700, to: 200, q: .7, gain: .6, attack: .1, decay: 1.6 }); for (let i = 0; i < 9; i++) metal(ctx, out, now, 240 + 130 * ((i * 7) % 5), LINK, .3, .35 + i * .15 + (i % 3) * .04); return 2.6; }); sfx.play('tntBoom', .9, .72, 0); },
  /** His whole weight going round on the end of it. */
  whirl(rate: number, spins: number): void { say('Whirl', .62, (ctx, out, now) => { const a = clamp(1.4 / rate, .1, .5); hiss(ctx, out, now, { type: 'bandpass', from: 200 + 40 * spins, to: 700 + 210 * spins, q: 1.2, gain: .8, attack: a, decay: a }); tone(ctx, out, now, { type: 'triangle', from: 110 * (1 + .14 * spins), to: 150 * (1 + .14 * spins), gain: .2, attack: a, decay: a }); return a * 2.2; }); },
  /** Clean through a sign the size of a house. */
  gong(): void { say('Gong', .74, (ctx, out, now) => { metal(ctx, out, now, 92, PLATE, 3.4, 0, .97); metal(ctx, out, now, 137, PLATE, 2.2, .01, .98); hiss(ctx, out, now, { type: 'lowpass', from: 7000, to: 260, gain: .9, attack: .002, decay: .6 }); tone(ctx, out, now, { from: 130, to: 30, gain: 1, decay: .9 }); return 3.8; }); },
  /** The piece of it, coming down on its edge. */
  plate(): void { say('Plate', .85, (ctx, out, now) => { metal(ctx, out, now, 270, PLATE, .9); for (let i = 1; i < 9; i++) metal(ctx, out, now, 285 + 6 * i, [[1, .26 / i], [1.61, .2 / i], [3.17, .12 / i]], .16, .12 * i - .004 * i * i); tone(ctx, out, now, { from: 120, to: 40, gain: .8, decay: .3 }); return 1.6; }); },
};
