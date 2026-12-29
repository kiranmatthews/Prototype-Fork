import { sfx } from '../audio';
import { Dice } from './model';

// WHAT ONE HEARS AT NIGHT ON THE ROAD TO SAIGON. No recording: crickets, frogs, a dog a long way off, a tube that hums over a
// shut shop, wind and water on the bridge, now and then guns so far away that they are only felt, and at the end rotors.
// It is a bed: it lies under the music, and it is there to make the dark feel wide.
//
// Nothing in it is a loop. What goes on (crickets, wind, the hum) is made of long breaths that come up under one another, so there
// is no seam to click, and each breath takes the loudness of the place where he is by then. All of it goes over the effects bus:
// the player's volume, a pause and a hidden tab have it in hand.

/** How loud a thing is along the course: metres from the start and loudness, straight lines between. */
type Along = readonly (readonly [s: number, loud: number])[];
const CRICKETS: Along = [[-30, .75], [40, 1], [330, 1], [385, .55], [590, .45], [625, .1], [800, .06], [850, .35], [890, .3], [905, .15]];
/** One or two in the wood, a whole pond of them at the paddy, one more by the river. */
const FROGS: Along = [[-30, .1], [60, .22], [360, .26], [392, .9], [430, 1], [560, 1], [596, .5], [618, 0], [738, 0], [752, .14], [800, .12], [822, 0]];
const LEAVES: Along = [[-30, .5], [60, .8], [380, .8], [420, .5], [600, .3], [640, .22], [735, .3], [760, 0]];
const STREET: Along = [[592, 0], [625, 1], [715, 1], [745, 0]];
const DOG: Along = [[585, 0], [610, 1], [738, 1], [765, .4], [790, 0]];
const BRIDGE: Along = [[715, 0], [752, 1], [785, 1], [830, .45], [880, .25], [900, .1]];
const WATER: Along = [[724, 0], [752, 1], [790, .8], [815, 0]];
const GUNS: Along = [[-30, .45], [380, .5], [600, .75], [750, 1], [880, .8], [900, .3]];
/** (how near they are: loudness and brightness both follow it) */
const ROTORS: Along = [[798, 0], [808, .08], [825, .2], [845, .34], [870, .56], [892, .84], [905, 1]];

export function along(table: Along, s: number): number {
  if (s <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) if (s < table[i][0]) { const [a, b] = [table[i - 1], table[i]]; return a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0]); }
  return table[table.length - 1][1];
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
  /** A dog, streets away: what comes round the corners is dull, and comes twice. */
  dog: (d: Dice): Build => (ctx, out, now) => {
    const times = 2 + Math.floor(d.next() * 2.4), side = d.sign() * d.range(.4, .8), pitch = d.range(330, 420); let at = now + .01;
    const bark = (from: number, gain: number, dull: number, where: number): void => {
      const end = from + .24, level = ctx.createGain(), throat = tone(ctx, 'sawtooth', pitch * .8, from, end), rough = ctx.createGain(); throat.frequency.linearRampToValueAtTime(pitch * 1.25, from + .04); throat.frequency.exponentialRampToValueAtTime(pitch * .62, from + .17);
      rough.gain.value = .5; stroke(level.gain, from, .014, .15, gain); chain(hiss(ctx, from, end), filter(ctx, 'bandpass', 800, 1), rough, level); chain(throat, level, filter(ctx, 'bandpass', 620, .8), filter(ctx, 'lowpass', dull), aside(ctx, out, where));
    };
    for (let i = 0; i < times; i++) { const loud = d.range(.75, 1); bark(at, loud, 1050, side); bark(at + .23, loud * .32, 620, -side * .5); at += d.range(.32, .55); }
    return at - now + .5;
  },
  /** A tube over a shutter: the hum of the mains, and the thin rattle of its choke. */
  tube: (d: Dice, seconds: number, lap: number): Build => (ctx, out, now) => {
    const end = now + seconds, level = breath(ctx, now, seconds, lap, .5), hum = ctx.createGain(), side = aside(ctx, out, d.range(.2, .5)); hum.gain.value = .3;
    chain(tone(ctx, 'sawtooth', 100, now, end), filter(ctx, 'bandpass', 1500, .8), level); chain(tone(ctx, 'triangle', 100.4, now, end), hum, level); level.connect(side); return seconds;
  },
  /** It goes out, and comes again. */
  flicker: (d: Dice): Build => (ctx, out, now) => {
    const times = 2 + Math.floor(d.next() * 4), level = ctx.createGain(); level.gain.setValueAtTime(0, now); let at = now + .01;
    for (let i = 0; i < times; i++) { const long = d.range(.012, .05); stroke(level.gain, at, .002, long, d.range(.4, 1)); at += long + d.range(.05, .16); }
    chain(hiss(ctx, now, at + .1), filter(ctx, 'bandpass', d.range(3200, 4600), 1.6), level, aside(ctx, out, .35)); return at - now + .15;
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
  /** Guns beyond the horizon: three or four low blows that run into one another. */
  guns: (d: Dice): Build => (ctx, out, now) => {
    const blows = 2 + Math.floor(d.next() * 4), side = aside(ctx, out, d.range(-.5, .5)); let at = now + .02, last = now;
    for (let i = 0; i < blows; i++) {
      const level = ctx.createGain(), long = d.range(1.3, 2.4), low = filter(ctx, 'lowpass', d.range(150, 210), .8), body = ctx.createGain(), end = at + .12 + long + .1; body.gain.value = .10; low.frequency.setTargetAtTime(75, at + .12, long * .4);
      stroke(level.gain, at, .12, long, d.range(.55, 1)); chain(hiss(ctx, at, end), low, level); const o = tone(ctx, 'sine', d.range(46, 58), at, end); o.frequency.linearRampToValueAtTime(34, end); chain(o, body, level); level.connect(side);
      last = end; at += d.range(.35, 1.1);
    }
    return last - now;
  },
  /** Two rotors that turn slowly one behind the other: a beat and its answer, as many times as asked for. `near`: how clear they are. */
  rotors: (from: (now: number) => number, near: number, pairs: number): Build => (ctx, out, now) => {
    const at = from(now), length = at - now + pairs * PAIR + .4, low = filter(ctx, 'lowpass', 260 + 850 * near * near, .7), level = ctx.createGain(), body = ctx.createGain(), air = ctx.createGain(); level.gain.setValueAtTime(0, now); air.gain.value = 1.9; body.gain.value = .24;
    for (let i = 0; i < pairs; i++) for (const [after, gain] of [[0, 1], [PAIR * .34, .72]]) stroke(level.gain, at + i * PAIR + after, .045, after ? .24 : .13, gain);
    const hum = tone(ctx, 'triangle', 62, now, now + length); chain(hiss(ctx, now, now + length), low, air, level); chain(hum, body, level); level.connect(out); return length;
  },
  /** Its engines, turning over. */
  turbine: (d: Dice, seconds: number, lap: number): Build => (ctx, out, now) => {
    const end = now + seconds, level = breath(ctx, now, seconds, lap, .5), whine = ctx.createGain(); whine.gain.value = .05;
    chain(hiss(ctx, now, end), filter(ctx, 'bandpass', 1900, 1.1), level); chain(tone(ctx, 'sine', 1480 * d.range(.997, 1.003), now, end), whine, level); level.connect(out); return seconds;
  },
} as const;
/** Seconds from one double beat to the next, and how many are written down at once. */
const PAIR = .64, PAIRS = 3;

/** What goes on without a stop: seconds from breath to breath, seconds that two of them lie over each other, how loud. */
const BEDS: readonly { voice: 'crickets' | 'leaves' | 'tube' | 'wind' | 'turbine'; every: number; lap: number; gain: number; where: (s: number) => number }[] = [
  { voice: 'crickets', every: 4.6, lap: 1.6, gain: .042, where: s => along(CRICKETS, s) },
  { voice: 'leaves', every: 4.1, lap: 1.8, gain: .05, where: s => along(LEAVES, s) },
  { voice: 'tube', every: 3.7, lap: 1, gain: .018, where: s => along(STREET, s) },
  { voice: 'wind', every: 4.4, lap: 1.9, gain: .18, where: s => along(BRIDGE, s) },
  { voice: 'turbine', every: 1.6, lap: .7, gain: .05, where: s => along(ROTORS, s) ** 2 },
];
/** What comes now and then: the seconds between, shortest and longest, and how loud. `where` also draws them together: half as loud is half as often. */
const CALLS: readonly { voice: 'chirp' | 'reedFrog' | 'pondFrog' | 'dog' | 'flicker' | 'lap' | 'guns'; every: readonly [number, number]; gain: number; where: (s: number) => number; rare?: boolean }[] = [
  { voice: 'chirp', every: [.9, 2.4], gain: .045, where: s => along(CRICKETS, s) },
  { voice: 'reedFrog', every: [.4, 1.3], gain: .17, where: s => along(FROGS, s), rare: true },
  { voice: 'pondFrog', every: [1.3, 2.8], gain: .34, where: s => along(FROGS, s), rare: true },
  { voice: 'dog', every: [13, 28], gain: .085, where: s => along(DOG, s) },
  { voice: 'flicker', every: [2.5, 8], gain: .03, where: s => along(STREET, s) },
  { voice: 'lap', every: [.5, 1.5], gain: .13, where: s => along(WATER, s) },
  { voice: 'guns', every: [25, 50], gain: .17, where: s => along(GUNS, s) },
];
const ROTOR_GAIN = .21;

/** The bed of the whole course. `update` is asked for every step; `s` is how far he has come. */
export class NightSounds {
  private readonly dice = new Dice(1968);
  private readonly beds = BEDS.map(() => 0);
  private readonly calls = CALLS.map(({ every }, i) => every[0] * (.25 + .16 * i));
  private beat = 0; private due = 0;
  private awake = false;
  private last = 0;
  private sounding: { ctx: BaseAudioContext; out: GainNode; until: number }[] = [];

  update(dt: number, s: number, playing: boolean): void {
    if (!playing || !Number.isFinite(s)) { if (this.awake) this.stop(); return; }
    this.awake = true;
    // (a pause cuts off what is sounding, and for him no time goes by: when he goes on, all of it breathes in at once)
    const clock = performance.now(); if (clock - this.last > 900) this.beds.fill(0); this.last = clock;
    const { dice } = this;
    BEDS.forEach((bed, i) => {
      if ((this.beds[i] -= dt) > 0) return;
      const loud = bed.where(s);
      // (out of its place it only looks again now and then)
      if (loud <= .01) { this.beds[i] = .5; return; }
      this.beds[i] = Math.max(.1, this.beds[i] + bed.every); this.play(bed.voice, bed.gain * loud, VOICES[bed.voice](dice, bed.every + bed.lap, bed.lap));
    });
    CALLS.forEach((call, i) => {
      const loud = call.where(s);
      if (loud <= .01) return;
      if ((this.calls[i] -= dt * (call.rare ? Math.max(.12, loud * loud) : 1)) > 0) return;
      this.calls[i] = dice.range(...call.every);
      const build = call.voice === 'pondFrog' ? VOICES.pondFrog(dice, dice.next() < .62) : VOICES[call.voice](dice);
      // Near and far: no two of them are equally loud.
      this.play(call.voice, call.gain * (call.rare ? .35 + .65 * loud : loud) * (call.voice === 'guns' ? dice.range(.6, 1) : dice.range(.3, 1)), build);
    });
    const near = along(ROTORS, s);
    if (near > .01) {
      if ((this.beat -= dt) <= 0) {
        // Written down a little ahead, and hung on to the bar before: the beat keeps its time whatever the picture does.
        this.beat = Math.max(.1, this.beat + PAIR * PAIRS);
        this.play('rotors', ROTOR_GAIN * (.12 + .88 * near) * Math.min(1, near * 8), VOICES.rotors(now => {
          const at = this.due > now && this.due < now + .5 ? this.due : now + .12; this.due = at + PAIR * PAIRS; return at;
        }, near, PAIRS));
      }
    } else this.beat = 0;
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
    this.sounding = []; this.beds.fill(0); this.beat = this.due = 0; this.awake = false;
  }
}
