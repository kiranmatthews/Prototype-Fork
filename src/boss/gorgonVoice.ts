import { sfx } from '../audio';

// THE SOUND OF A DIVA. Nothing here is a recording. Her voice is a pair of sawtooths with an opera singer's
// wobble, sung through the vowels a throat would shape them with; a snake is noise with teeth; stone is a
// handful of cracks; a bead popping is a plucked note, each one higher than the last. Everything goes out
// through the game's effects bus, so the player's volume and mute own it.

let noiseOwner: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
function noise(ctx: AudioContext): AudioBuffer {
  if (noiseOwner === ctx && noiseBuffer) return noiseBuffer;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
  let s = 0x2c1b3c6d;
  for (let i = 0; i < data.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; data[i] = ((s >>> 0) / 4294967295) * 2 - 1; }
  noiseOwner = ctx; noiseBuffer = buffer;
  return buffer;
}

interface Air { type: BiquadFilterType; from: number; to: number; q?: number; gain: number; attack: number; hold?: number; decay: number; at?: number; }
/** A band of noise with a swept filter and one envelope. */
function air(ctx: AudioContext, out: AudioNode, now: number, a: Air): AudioParam {
  const start = now + (a.at ?? 0), hold = a.hold ?? 0, end = start + a.attack + hold + a.decay;
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  source.buffer = noise(ctx); source.loop = true;
  filter.type = a.type; filter.Q.value = a.q ?? .8;
  filter.frequency.setValueAtTime(Math.max(20, a.from), start); filter.frequency.exponentialRampToValueAtTime(Math.max(20, a.to), end);
  gain.gain.setValueAtTime(.0001, start); gain.gain.linearRampToValueAtTime(a.gain, start + a.attack);
  gain.gain.setValueAtTime(a.gain, start + a.attack + hold); gain.gain.exponentialRampToValueAtTime(.0001, end);
  source.connect(filter); filter.connect(gain); gain.connect(out);
  source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  source.start(start, Math.random()); source.stop(end + .02);
  return gain.gain;
}

interface Note { type?: OscillatorType; from: number; to?: number; gain: number; attack?: number; decay: number; at?: number; glide?: number; }
function note(ctx: AudioContext, out: AudioNode, now: number, n: Note): void {
  const start = now + (n.at ?? 0), attack = n.attack ?? .005, end = start + attack + n.decay, to = n.to ?? n.from;
  const oscillator = ctx.createOscillator(), gain = ctx.createGain();
  oscillator.type = n.type ?? 'sine';
  oscillator.frequency.setValueAtTime(Math.max(1, n.from), start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + (n.glide ?? attack + n.decay));
  gain.gain.setValueAtTime(.0001, start); gain.gain.linearRampToValueAtTime(n.gain, start + attack); gain.gain.exponentialRampToValueAtTime(.0001, end);
  oscillator.connect(gain); gain.connect(out);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  oscillator.start(start); oscillator.stop(end + .02);
}

/** What the mouth does to a note: the middles of its first three resonances (Hz). */
const VOWEL = { ah: [850, 1250, 2900], ee: [380, 2300, 3000], oh: [480, 860, 2800], eh: [620, 1850, 2850], oo: [340, 720, 2700] } as const;
type Vowel = keyof typeof VOWEL;
/** One syllable: start (s), length, pitch at its start and its end, the vowel at each. */
interface Syllable { at: number; for: number; from: number; to?: number; vowel: Vowel; into?: Vowel; loud?: number; wobble?: number; }

/** She sings. */
function sing(ctx: AudioContext, out: AudioNode, now: number, gain: number, line: readonly Syllable[]): number {
  let length = 0;
  for (const s of line) {
    const start = now + s.at, end = start + s.for, to = s.to ?? s.from, a = VOWEL[s.vowel], b = VOWEL[s.into ?? s.vowel];
    const mouth = ctx.createGain(), wobble = ctx.createOscillator();
    mouth.gain.setValueAtTime(.0001, start); mouth.gain.linearRampToValueAtTime(gain * (s.loud ?? 1), start + Math.min(.05, s.for * .25));
    mouth.gain.setValueAtTime(gain * (s.loud ?? 1), start + s.for * .7); mouth.gain.exponentialRampToValueAtTime(.0001, end);
    mouth.connect(out);
    wobble.frequency.setValueAtTime(5.4, start); wobble.frequency.linearRampToValueAtTime(6.6, end);
    const nodes: AudioNode[] = [mouth], filters: BiquadFilterNode[] = [];
    for (let i = 0; i < 3; i++) {
      const f = ctx.createBiquadFilter(), level = ctx.createGain();
      f.type = 'bandpass'; f.Q.value = [7, 9, 10][i]; level.gain.value = [1.5, 1.05, .7][i];
      f.frequency.setValueAtTime(a[i], start); f.frequency.linearRampToValueAtTime(b[i], end);
      f.connect(level); level.connect(mouth); filters.push(f); nodes.push(f, level);
    }
    const voices: OscillatorNode[] = [wobble];
    for (const [detune, level, type] of [[-7, .5, 'sawtooth'], [8, .5, 'sawtooth'], [0, .35, 'triangle']] as const) {
      const o = ctx.createOscillator(), v = ctx.createGain(), sway = ctx.createGain();
      o.type = type; o.detune.value = detune; v.gain.value = level;
      o.frequency.setValueAtTime(s.from, start); o.frequency.exponentialRampToValueAtTime(to, start + s.for * .85);
      // (the wobble comes in once the note is held, as a singer's does)
      const depth = Math.max(s.from, to) * .022 * (s.wobble ?? 1);
      sway.gain.setValueAtTime(0, start); sway.gain.linearRampToValueAtTime(depth, start + Math.min(.4, s.for * .6));
      wobble.connect(sway); sway.connect(o.frequency); o.connect(v);
      for (const f of filters) v.connect(f);
      voices.push(o); nodes.push(v, sway);
    }
    for (const o of voices) { o.start(start); o.stop(end + .03); }
    voices[1].onended = () => { for (const node of nodes) node.disconnect(); for (const o of voices) o.disconnect(); };
    air(ctx, out, now, { type: 'bandpass', from: 2600, to: 3600, q: 1, gain: gain * .05, attack: s.for * .2, hold: s.for * .4, decay: s.for * .4, at: s.at });
    length = Math.max(length, s.at + s.for);
  }
  return length + .1;
}

const C5 = 523.25, semis = (n: number): number => C5 * 2 ** (n / 12);
/** The run of a slitherling's beads: a bright scale that always lands on its feet. */
const RUN = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];

export const gorgonVoice = {
  // --------------------------------------------------------------- hers --
  /** She takes a breath and lets fly: the wind-up of a strike, `seconds` long, each one a step higher. */
  windup(seconds: number, step = 0): void {
    sfx.synth('gorgonWindup', (ctx, out, now) => {
      const each = seconds / 4.2, k = 2 ** (step / 12);
      return sing(ctx, out, now, .34, [
        { at: 0, for: each, from: 440 * k, vowel: 'oh', loud: .6 }, { at: each, for: each, from: 554 * k, vowel: 'oh', into: 'ah', loud: .75 },
        { at: each * 2, for: each, from: 659 * k, vowel: 'ah', loud: .9 }, { at: each * 3, for: each * 1.3, from: 880 * k, to: 932 * k, vowel: 'ah', into: 'ee' }]);
    }, 1.45);
  },
  laugh(): void {
    sfx.synth('gorgonLaugh', (ctx, out, now) => sing(ctx, out, now, .4, [0, 1, 2, 3, 4, 5].map(i => ({
      at: i * .13 + (i > 2 ? .05 : 0), for: .115 + (i === 5 ? .35 : 0), from: 988 / 2 ** (i * 2.2 / 12), to: 930 / 2 ** (i * 2.4 / 12), vowel: 'ah' as const, into: 'eh' as const, loud: 1 - i * .07 }))), 1.25);
  },
  /** Hit where it hurts. */
  shriek(step = 0): void {
    sfx.synth('gorgonShriek', (ctx, out, now) => {
      const k = 2 ** (step / 12);
      air(ctx, out, now, { type: 'bandpass', from: 1800, to: 3400, q: .8, gain: .2, attack: .02, hold: .2, decay: .5 });
      return sing(ctx, out, now, .5, [{ at: 0, for: .22, from: 700 * k, to: 1480 * k, vowel: 'ee', wobble: 0 }, { at: .2, for: .75, from: 1480 * k, to: 620 * k, vowel: 'ah', into: 'oh', wobble: 2.4 }]);
    }, .85);
  },
  gasp(): void {
    sfx.synth('gorgonGasp', (ctx, out, now) => {
      air(ctx, out, now, { type: 'bandpass', from: 700, to: 2600, q: 1.6, gain: .5, attack: .26, decay: .1 });
      return sing(ctx, out, now, .26, [{ at: .05, for: .3, from: 520, to: 880, vowel: 'oh', into: 'ah', wobble: 0 }]) + .2;
    }, 1.6);
  },
  /** She has had enough. */
  rage(seconds = 1.8): void {
    sfx.synth('gorgonRage', (ctx, out, now) => {
      air(ctx, out, now, { type: 'lowpass', from: 300, to: 1800, gain: .4, attack: seconds * .7, decay: .5 });
      note(ctx, out, now, { type: 'sawtooth', from: 70, to: 150, gain: .3, attack: seconds * .6, decay: .7 });
      return sing(ctx, out, now, .52, [{ at: 0, for: seconds * .5, from: 330, to: 440, vowel: 'oh', into: 'eh' }, { at: seconds * .47, for: seconds * .75, from: 440, to: 1318, vowel: 'eh', into: 'ah', wobble: 2 }]);
    }, .9);
  },
  /** Held and held: the high note of the last scene, and what becomes of it. */
  finalNote(seconds: number): void {
    sfx.synth('gorgonFinalNote', (ctx, out, now) => {
      const level = sing(ctx, out, now, .55, [{ at: 0, for: .3, from: 660, to: 1318, vowel: 'oh', into: 'ah', wobble: 0 }, { at: .28, for: seconds, from: 1318, to: 1397, vowel: 'ah', into: 'ee', wobble: 2.2 }, { at: .28 + seconds * .96, for: .7, from: 1390, to: 120, vowel: 'ee', into: 'oo', wobble: 5 }]);
      return level;
    }, .85);
  },
  sulk(): void { sfx.synth('gorgonSulk', (ctx, out, now) => sing(ctx, out, now, .32, [{ at: 0, for: .28, from: 587, to: 494, vowel: 'oh' }, { at: .3, for: .5, from: 494, to: 370, vowel: 'oh', into: 'oo', wobble: 1.6 }]), .8); },

  // --------------------------------------------------------- her snakes --
  hiss(seconds = .8, strength = 1): void {
    sfx.synth('gorgonHiss', (ctx, out, now) => {
      const level = air(ctx, out, now, { type: 'highpass', from: 3200, to: 5600, gain: .42, attack: seconds * .5, decay: seconds * .5 });
      const flutter = ctx.createOscillator(), depth = ctx.createGain(); flutter.type = 'triangle'; flutter.frequency.value = 27; depth.gain.value = .1;
      flutter.connect(depth); depth.connect(level); flutter.start(now); flutter.stop(now + seconds); flutter.onended = () => { flutter.disconnect(); depth.disconnect(); };
      return seconds + .1;
    }, .62 * strength);
  },
  /** One of them rears: a breath through its teeth that climbs until it strikes, over a growl. */
  rear(seconds: number): void {
    sfx.synth('gorgonRear', (ctx, out, now) => {
      const level = air(ctx, out, now, { type: 'bandpass', from: 1400, to: 7200, q: .9, gain: .8, attack: seconds * .9, decay: .14 });
      const flutter = ctx.createOscillator(), depth = ctx.createGain(); flutter.type = 'triangle'; flutter.frequency.setValueAtTime(19, now); flutter.frequency.linearRampToValueAtTime(41, now + seconds); depth.gain.value = .16;
      flutter.connect(depth); depth.connect(level); flutter.start(now); flutter.stop(now + seconds); flutter.onended = () => { flutter.disconnect(); depth.disconnect(); };
      note(ctx, out, now, { type: 'sawtooth', from: 58, to: 124, gain: .22, attack: seconds * .8, decay: .2 });
      return seconds + .3;
    }, .65);
  },
  /** Its jaws clap shut: on nothing, or on a pair of trucks. */
  clack(strength = 1, steel = false): void {
    sfx.synth(steel ? 'gorgonClackSteel' : 'gorgonClack', (ctx, out, now) => {
      air(ctx, out, now, { type: 'bandpass', from: 2600, to: 1500, q: 2.4, gain: 1, attack: .001, decay: .04 });
      note(ctx, out, now, { type: 'square', from: 430, to: 130, gain: .4, decay: .05 }); note(ctx, out, now, { from: 180, to: 58, gain: .8, decay: .13 });
      if (steel) for (const [i, f] of [741, 1187, 1793, 2637].entries()) note(ctx, out, now, { type: 'triangle', from: f, to: f * .985, gain: .36 - i * .06, decay: 1 - i * .15, at: .004 });
      return steel ? 1.1 : .25;
    }, .8 * strength);
  },
  /** A tail shaken: something is on its way. */
  rattle(strength = 1): void {
    sfx.synth('gorgonRattle', (ctx, out, now) => {
      for (let i = 0; i < 13; i++) air(ctx, out, now, { type: 'bandpass', from: 4200 + (i % 3) * 700, to: 3800, q: 3, gain: .5 * Math.sin((i + 1) / 14 * Math.PI), attack: .002, decay: .03, at: i * .043 });
      return .7;
    }, 2.4 * strength);
  },
  /** The head comes down. */
  strike(): void {
    sfx.synth('gorgonStrike', (ctx, out, now) => { air(ctx, out, now, { type: 'bandpass', from: 500, to: 3800, q: 1.1, gain: .7, attack: .15, decay: .08 }); return .3; }, 1.5);
  },
  /** ...and its teeth go into the sleepers. */
  bite(strength = 1): void {
    sfx.synth('gorgonBite', (ctx, out, now) => {
      note(ctx, out, now, { from: 130, to: 34, gain: 1, decay: .55, glide: .3 });
      note(ctx, out, now, { type: 'square', from: 310, to: 90, gain: .22, decay: .12 });
      air(ctx, out, now, { type: 'lowpass', from: 2600, to: 160, gain: .8, attack: .003, decay: .32 });
      for (let i = 0; i < 4; i++) air(ctx, out, now, { type: 'highpass', from: 1700 + i * 300, to: 1200, gain: .4 - i * .07, attack: .002, decay: .05, at: .02 + i * .045 });
      return .8;
    }, .85 * strength);
  },
  /** A stuck snake pulling for all it is worth. */
  strain(seconds: number): void {
    sfx.synth('gorgonStrain', (ctx, out, now) => {
      const level = air(ctx, out, now, { type: 'bandpass', from: 330, to: 720, q: 5, gain: .5, attack: .1, hold: Math.max(0, seconds - .4), decay: .3 });
      const creak = ctx.createOscillator(), depth = ctx.createGain(); creak.type = 'sawtooth'; creak.frequency.setValueAtTime(13, now); creak.frequency.linearRampToValueAtTime(29, now + seconds); depth.gain.value = .3;
      creak.connect(depth); depth.connect(level); creak.start(now); creak.stop(now + seconds); creak.onended = () => { creak.disconnect(); depth.disconnect(); };
      return seconds + .2;
    }, 1.75);
  },
  squeal(strength = 1): void {
    sfx.synth('gorgonSqueal', (ctx, out, now) => {
      note(ctx, out, now, { type: 'sawtooth', from: 900, to: 1900, gain: .16, attack: .02, decay: .22, glide: .1 });
      note(ctx, out, now, { type: 'square', from: 1240, to: 2350, gain: .06, attack: .02, decay: .2, glide: .1 });
      return .35;
    }, 2.3 * strength);
  },
  boing(): void {
    sfx.synth('gorgonBoing', (ctx, out, now) => { for (let i = 0; i < 3; i++) note(ctx, out, now, { type: 'triangle', from: 200 + i * 40, to: 420 - i * 60, gain: .35 - i * .1, decay: .13, at: i * .09 }); return .5; }, 1.4);
  },
  /** The nth bead of a run bursts; and every run of a wave sets out a step of the scale above the last. */
  pop(n: number, run = 0): void {
    const f = semis(RUN[Math.min(RUN.length - 1, Math.max(0, n - 1))] + [0, 2, 4, 5, 7][run % 5]);
    sfx.synth(`gorgonPop${n % 4}`, (ctx, out, now) => {
      air(ctx, out, now, { type: 'bandpass', from: 1900, to: 700, q: 1.2, gain: .5, attack: .001, decay: .06 });
      note(ctx, out, now, { type: 'triangle', from: f, gain: .42, decay: .3 }); note(ctx, out, now, { from: f * 2, gain: .16, decay: .4 });
      note(ctx, out, now, { from: f * .5, to: f * .25, gain: .3, decay: .08 });
      return .5;
    }, .75);
  },
  /** The last of it goes off like a cork. */
  cork(): void {
    sfx.synth('gorgonCork', (ctx, out, now) => {
      air(ctx, out, now, { type: 'bandpass', from: 900, to: 2600, q: 1.4, gain: .9, attack: .002, decay: .09 });
      note(ctx, out, now, { from: 240, to: 900, gain: .6, decay: .09 });
      for (const [i, s] of [12, 16, 19, 24].entries()) { note(ctx, out, now, { type: 'triangle', from: semis(s), gain: .28, decay: .5, at: .05 + i * .055 }); note(ctx, out, now, { from: semis(s + 12), gain: .08, decay: .5, at: .05 + i * .055 }); }
      return .9;
    }, .85);
  },
  /** A lock torn out by the root. */
  tear(): void {
    sfx.synth('gorgonTear', (ctx, out, now) => {
      note(ctx, out, now, { from: 190, to: 32, gain: 1.1, decay: .6, glide: .35 });
      air(ctx, out, now, { type: 'lowpass', from: 5200, to: 240, gain: 1, attack: .002, decay: .4 });
      air(ctx, out, now, { type: 'bandpass', from: 700, to: 3300, q: 2.2, gain: .6, attack: .1, decay: .07, at: .03 });
      for (const [i, s] of [0, 7, 12, 19].entries()) note(ctx, out, now, { type: 'sawtooth', from: semis(s - 12), gain: .1, decay: .55, at: i * .012 });
      note(ctx, out, now, { type: 'triangle', from: 2637, to: 2500, gain: .22, decay: .8 });
      return 1;
    }, .9);
  },

  // ------------------------------------------------------ light and stone --
  /** Light gathers behind her lids. */
  charge(seconds: number): void {
    sfx.synth('gorgonCharge', (ctx, out, now) => {
      for (const [i, s] of [0, 7, 12, 15].entries()) note(ctx, out, now, { type: i % 2 ? 'triangle' : 'sine', from: semis(s - 12), to: semis(s + 2), gain: .16, attack: seconds * .92, decay: .08, glide: seconds });
      const level = air(ctx, out, now, { type: 'bandpass', from: 900, to: 6200, q: 3, gain: .3, attack: seconds * .95, decay: .05 });
      const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.setValueAtTime(5, now); lfo.frequency.exponentialRampToValueAtTime(26, now + seconds); depth.gain.value = .12;
      lfo.connect(depth); depth.connect(level); lfo.start(now); lfo.stop(now + seconds); lfo.onended = () => { lfo.disconnect(); depth.disconnect(); };
      return seconds + .1;
    }, .75);
  },
  /** ...and is let go. */
  flare(): void {
    sfx.synth('gorgonFlare', (ctx, out, now) => {
      note(ctx, out, now, { from: 88, to: 40, gain: .9, decay: .7 });
      air(ctx, out, now, { type: 'highpass', from: 900, to: 5000, gain: .7, attack: .01, hold: .2, decay: .6 });
      for (const s of [12, 19, 24, 31]) note(ctx, out, now, { type: 'triangle', from: semis(s), to: semis(s - .4), gain: .15, decay: 1.1 });
      return 1.4;
    }, .64);
  },
  /** Something living goes hard. */
  petrify(strength = 1): void {
    sfx.synth('gorgonPetrify', (ctx, out, now) => {
      for (let i = 0; i < 9; i++) air(ctx, out, now, { type: 'highpass', from: 2400 - i * 120, to: 1500, gain: .42 - i * .03, attack: .001, decay: .045, at: i * .038 });
      note(ctx, out, now, { type: 'triangle', from: 420, to: 105, gain: .4, decay: .4 });
      return .6;
    }, 1.25 * strength);
  },
  crack(strength = 1): void {
    sfx.synth('gorgonCrack', (ctx, out, now) => {
      for (let i = 0; i < 5; i++) air(ctx, out, now, { type: 'highpass', from: 1500 + (i * 677) % 1200, to: 900, gain: .55 - i * .08, attack: .002, decay: .07, at: i * .055 });
      note(ctx, out, now, { from: 140, to: 42, gain: .7, decay: .45 });
      return .7;
    }, .7 * strength);
  },
  /** Masonry into the sea. */
  crumble(strength = 1): void {
    sfx.synth('gorgonCrumble', (ctx, out, now) => {
      air(ctx, out, now, { type: 'lowpass', from: 900, to: 120, gain: .7, attack: .03, hold: .1, decay: .9 });
      note(ctx, out, now, { from: 74, to: 30, gain: .5, decay: .8 });
      for (let i = 0; i < 4; i++) air(ctx, out, now, { type: 'bandpass', from: 800, to: 260, q: 1, gain: .4, attack: .003, decay: .12, at: .08 + i * .11 });
      return 1.2;
    }, .5 * strength);
  },

  // ------------------------------------------------ the train and mirror --
  /** Something off her dressing table comes down: a brush, scent, powder, a shoe, a hand glass. */
  smash(kind: number): void {
    sfx.synth(`gorgonSmash${kind}`, (ctx, out, now) => {
      if (kind === 1 || kind === 4) for (let i = 0; i < 9; i++) note(ctx, out, now, { type: 'triangle', from: 2100 + (i * 977) % 2600, to: 1900, gain: .17, decay: .16 + (i % 3) * .1, at: i * .022 });
      if (kind === 2) air(ctx, out, now, { type: 'lowpass', from: 2400, to: 300, gain: .7, attack: .02, hold: .1, decay: .6 });
      note(ctx, out, now, { from: kind === 3 ? 310 : 170, to: 52, gain: .8, decay: .28, glide: .16 });
      air(ctx, out, now, { type: 'bandpass', from: 2600, to: 700, q: .8, gain: .7, attack: .001, decay: .16 });
      return .8;
    }, .7);
  },
  /** Something leaves her hand. */
  hurl(): void {
    sfx.synth('gorgonHurl', (ctx, out, now) => {
      sing(ctx, out, now, .4, [{ at: 0, for: .2, from: 740, to: 988, vowel: 'ah' }]); air(ctx, out, now, { type: 'bandpass', from: 500, to: 2600, q: 1.4, gain: .5, attack: .05, decay: .28 }); return .6;
    }, .88);
  },
  /** A tress wearing through: how far gone it is, 0..1. */
  fray(k: number): void {
    sfx.synth('gorgonFray', (ctx, out, now) => {
      for (let i = 0; i < 3; i++) note(ctx, out, now, { type: 'triangle', from: 300 + 520 * k + i * 40, to: 200 + 300 * k, gain: .2, decay: .08, at: i * .035 });
      air(ctx, out, now, { type: 'bandpass', from: 1500 + 1800 * k, to: 900, q: 3, gain: .3, attack: .002, decay: .08 }); return .25;
    }, .85 + .6 * k);
  },
  /** ...and it parts. */
  part(): void {
    sfx.synth('gorgonPart', (ctx, out, now) => {
      note(ctx, out, now, { type: 'sawtooth', from: 520, to: 60, gain: .4, decay: .5, glide: .3 }); note(ctx, out, now, { from: 160, to: 30, gain: 1, decay: .7, glide: .4 });
      air(ctx, out, now, { type: 'highpass', from: 1200, to: 4200, gain: .8, attack: .002, decay: .22 });
      for (const [i, s] of [0, 7, 12, 19].entries()) note(ctx, out, now, { type: 'triangle', from: semis(s), gain: .16, decay: .6, at: .05 + i * .03 });
      return 1;
    }, .72);
  },
  /** `count` barricades spring up out of the line: a ratchet, and the clang of them home. */
  barricade(count: number): void {
    sfx.synth(`gorgonBarricade${count}`, (ctx, out, now) => {
      for (let i = 0; i < 6; i++) { const at = i * .03; note(ctx, out, now, { type: 'square', from: 520 + i * 90, to: 400 + i * 90, gain: .1, decay: .025, at }); air(ctx, out, now, { type: 'bandpass', from: 2600 + i * 240, to: 1900, q: 2.6, gain: .34, attack: .001, decay: .022, at }); }
      for (let i = 0; i < count; i++) {
        const at = .19 + i * .035, f = [392, 440, 349][i];
        note(ctx, out, now, { from: 150, to: 70, gain: .8 / count + .2, decay: .16, at });
        for (const [k, gain] of [[1, .3], [2.76, .17], [5.4, .08]] as const) note(ctx, out, now, { type: 'triangle', from: f * k, to: f * k * .99, gain, decay: .55 / k + .15, at });
        air(ctx, out, now, { type: 'bandpass', from: 1500, to: 700, q: 1, gain: .5, attack: .001, decay: .07, at });
      }
      return 1;
    }, .8);
  },
  /** ...and one slams down flat. */
  slam(): void {
    sfx.synth('gorgonSlam', (ctx, out, now) => {
      note(ctx, out, now, { from: 128, to: 44, gain: 1, decay: .26, glide: .12 });
      air(ctx, out, now, { type: 'lowpass', from: 2600, to: 260, gain: .8, attack: .001, decay: .2 });
      for (let i = 0; i < 3; i++) air(ctx, out, now, { type: 'bandpass', from: 1300 + i * 300, to: 700, q: 1.8, gain: .3 - i * .07, attack: .001, decay: .05, at: .05 + i * .05 });
      note(ctx, out, now, { type: 'triangle', from: 294, to: 290, gain: .16, decay: .35 });
      return .6;
    }, .7);
  },
  /** Four wheels over a joint in the line. */
  wheels(strength: number, rate: number): void {
    sfx.synth('gorgonWheels', (ctx, out, now) => {
      for (const at of [0, .075 / rate, .21 / rate, .285 / rate]) {
        note(ctx, out, now, { from: 118, to: 62, gain: .55, decay: .07, at });
        air(ctx, out, now, { type: 'bandpass', from: 1250, to: 600, q: 1.6, gain: .3, attack: .001, decay: .045, at });
      }
      return .5;
    }, strength);
  },
  whistle(): void {
    sfx.synth('gorgonWhistle', (ctx, out, now) => {
      for (const [at, long] of [[0, .28], [.36, .9]] as const) {
        for (const s of [3, 7, 10, 15]) note(ctx, out, now, { type: 'triangle', from: semis(s) * .985, to: semis(s), gain: .13, attack: .05, decay: long, at, glide: .12 });
        air(ctx, out, now, { type: 'bandpass', from: 2300, to: 2500, q: 1, gain: .22, attack: .03, hold: long * .5, decay: long * .5, at });
      }
      return 1.5;
    }, .9);
  },
  brakes(seconds: number): void {
    sfx.synth('gorgonBrakes', (ctx, out, now) => {
      note(ctx, out, now, { type: 'sawtooth', from: 1950, to: 1240, gain: .06, attack: .05, decay: seconds }); note(ctx, out, now, { type: 'sawtooth', from: 2610, to: 1730, gain: .04, attack: .05, decay: seconds });
      air(ctx, out, now, { type: 'bandpass', from: 3600, to: 2100, q: 3, gain: .3, attack: .05, decay: seconds });
      return seconds + .1;
    }, 2.2);
  },
  /** The nth bulb round her mirror comes on. */
  bulb(n: number): void {
    sfx.synth(`gorgonBulb${n % 3}`, (ctx, out, now) => {
      const f = semis(RUN[n % 6] + (n >= 12 ? 12 : n >= 6 ? 5 : 0));
      air(ctx, out, now, { type: 'highpass', from: 5200, to: 7600, gain: .16, attack: .001, decay: .05 });
      note(ctx, out, now, { from: f * 2, gain: .24, decay: .6 }); note(ctx, out, now, { type: 'triangle', from: f, gain: .2, decay: .35 }); note(ctx, out, now, { from: f * 5.4, gain: .05, decay: .2 });
      return .8;
    }, 1);
  },
  /** A great metal disc spinning down on stone: slower turns, faster rings. */
  coin(seconds: number): void {
    sfx.synth('gorgonCoin', (ctx, out, now) => {
      let at = 0, gap = .3;
      while (at < seconds) { const k = at / seconds; note(ctx, out, now, { type: 'triangle', from: 392 + 60 * k, gain: .26 * (1 - k * .6), decay: .16, at }); note(ctx, out, now, { from: 1174, gain: .1 * (1 - k * .5), decay: .2, at }); at += gap; gap = Math.max(.035, gap * .9); }
      note(ctx, out, now, { from: 196, to: 190, gain: .4, decay: 1.6, at: seconds }); air(ctx, out, now, { type: 'lowpass', from: 1400, to: 200, gain: .4, attack: .002, decay: .3, at: seconds });
      return seconds + 1.8;
    }, .7);
  },
  /** Something the size of a church goes into the sea. */
  splash(strength = 1): void {
    sfx.synth('gorgonSplash', (ctx, out, now) => {
      note(ctx, out, now, { from: 74, to: 26, gain: 1, decay: .9, glide: .5 });
      air(ctx, out, now, { type: 'lowpass', from: 5200, to: 320, gain: 1, attack: .02, hold: .12, decay: 1.5 });
      air(ctx, out, now, { type: 'highpass', from: 2600, to: 5200, gain: .4, attack: .25, hold: .3, decay: 1.6, at: .2 });
      return 2.3;
    }, .68 * strength);
  },
  /** The same voice from a chest eleven times the size. */
  roar(seconds = 1.6): void {
    sfx.synth('gorgonRoar', (ctx, out, now) => {
      note(ctx, out, now, { type: 'sawtooth', from: 46, to: 38, gain: .5, attack: seconds * .3, decay: seconds * .8 });
      air(ctx, out, now, { type: 'lowpass', from: 260, to: 900, gain: .7, attack: seconds * .4, hold: seconds * .2, decay: seconds * .5 });
      return sing(ctx, out, now, .6, [{ at: 0, for: seconds * .35, from: 110, to: 165, vowel: 'oh', into: 'ah', wobble: 2 }, { at: seconds * .33, for: seconds * .8, from: 165, to: 220, vowel: 'ah', into: 'eh', wobble: 3 }]);
    }, .95);
  },
  /** A tail as long as a train goes over. */
  swoop(strength = 1): void {
    sfx.synth('gorgonSwoop', (ctx, out, now) => {
      air(ctx, out, now, { type: 'bandpass', from: 180, to: 1500, q: .9, gain: 1, attack: .2, decay: .16 }); note(ctx, out, now, { from: 60, to: 150, gain: .4, attack: .18, decay: .12 });
      return .5;
    }, .9 * strength);
  },
  /** Everything stops. What is left of the sound goes down a well, and one string is left holding. */
  hush(seconds: number): void {
    sfx.synth('gorgonHush', (ctx, out, now) => {
      note(ctx, out, now, { type: 'sawtooth', from: 330, to: 34, gain: .4, decay: .9, glide: .7 }); air(ctx, out, now, { type: 'lowpass', from: 3200, to: 90, gain: .8, attack: .005, decay: .9 });
      for (const [i, s] of [12, 19, 23, 30].entries()) note(ctx, out, now, { type: i % 2 ? 'triangle' : 'sine', from: semis(s), to: semis(s) * 1.004, gain: .09, attack: seconds * .5, decay: seconds * .6, at: .25 });
      for (let i = 0; i * .62 < seconds; i++) { note(ctx, out, now, { from: 58, to: 40, gain: .8, decay: .16, at: .3 + i * .62 }); note(ctx, out, now, { from: 52, to: 38, gain: .55, decay: .16, at: .48 + i * .62 }); }
      return seconds * 1.2 + .3;
    }, .85);
  },
  /** Flesh goes to stone, all the way out from the eyes. */
  spread(seconds: number): void {
    sfx.synth('gorgonSpread', (ctx, out, now) => {
      const n = Math.round(seconds * 26);
      for (let i = 0; i < n; i++) { const k = i / n; air(ctx, out, now, { type: 'bandpass', from: 2600 - k * 1700 + (i * 377) % 600, to: 700, q: 1.6, gain: .2 + .35 * k, attack: .001, decay: .05, at: seconds * k ** .8 }); }
      note(ctx, out, now, { type: 'sawtooth', from: 210, to: 41, gain: .3, attack: .1, decay: seconds, glide: seconds }); note(ctx, out, now, { from: 120, to: 30, gain: 1, decay: .7, at: seconds });
      return seconds + .8;
    }, .85);
  },
  /** Something large and round, and what it rolls over. */
  roll(strength: number): void {
    sfx.synth('gorgonRoll', (ctx, out, now) => {
      note(ctx, out, now, { from: 62, to: 31, gain: 1, decay: .22 }); air(ctx, out, now, { type: 'lowpass', from: 700, to: 110, gain: .8, attack: .02, decay: .26 }); air(ctx, out, now, { type: 'bandpass', from: 1300, to: 500, q: 1.2, gain: .3, attack: .004, decay: .1, at: .06 });
      return .4;
    }, .8 * strength);
  },
  /** A pair of dark glasses finds its nose. */
  tink(): void {
    sfx.synth('gorgonTink', (ctx, out, now) => {
      note(ctx, out, now, { type: 'triangle', from: 1568, gain: .3, decay: .18 }); note(ctx, out, now, { from: 3136, gain: .22, decay: .9, at: .01 }); note(ctx, out, now, { from: 4699, gain: .1, decay: 1.3, at: .02 });
      note(ctx, out, now, { from: 260, to: 150, gain: .4, decay: .06 });
      return 1.4;
    }, .75);
  },
  thud(strength = 1): void {
    sfx.synth('gorgonThud', (ctx, out, now) => {
      note(ctx, out, now, { from: 92, to: 27, gain: 1.1, decay: .8, glide: .4 }); air(ctx, out, now, { type: 'lowpass', from: 1500, to: 90, gain: .8, attack: .003, decay: .5 });
      return 1;
    }, .9 * strength);
  },
  /** The whole viaduct going. */
  collapse(seconds: number): void {
    sfx.synth('gorgonCollapse', (ctx, out, now) => {
      air(ctx, out, now, { type: 'lowpass', from: 480, to: 90, gain: 1, attack: .4, hold: seconds * .5, decay: seconds * .5 });
      note(ctx, out, now, { type: 'sawtooth', from: 58, to: 24, gain: .4, attack: .3, decay: seconds });
      for (let i = 0; i < seconds * 3; i++) air(ctx, out, now, { type: 'bandpass', from: 900, to: 260, q: .9, gain: .45, attack: .004, decay: .25, at: .2 + i * .31 });
      return seconds + .6;
    }, .8);
  },
};
