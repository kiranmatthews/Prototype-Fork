import { sfx } from '../audio';
import { LINE, SHORE as S } from '../levels/shore-thing-course';

// THE SEA, WITHOUT A RECORDING. Every wave is a short voice of its own on the effects bus, so the slider, a pause, a hidden tab and the
// friend's voice, which everything else steps back for, all have it in hand. The day begins flat calm: it only laps at the
// sand. By the pools in the jungle it is nearly gone, and behind the last wall there is surf, which is heard before it is seen.

const between = (a: number, b: number): number => a + Math.random() * (b - a), mix = (a: number, b: number, k: number): number => a + (b - a) * k;
let owner: BaseAudioContext | null = null, grain: AudioBuffer | null = null;
function noise(ctx: BaseAudioContext): AudioBuffer {
  if (owner === ctx && grain) return grain;
  grain = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); owner = ctx;
  const data = grain.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return grain;
}

/** One wave, `size` 0 (it laps at the sand) to 1 (it breaks): a dark swell that opens as it comes in, and foam running up the beach. Returns its seconds. */
export function wave(ctx: BaseAudioContext, out: AudioNode, now: number, size: number): number {
  const rise = mix(between(1, 1.6), between(1.3, 1.9), size), fall = mix(between(1.6, 2.4), between(3.2, 4.4), size), end = now + rise + fall;
  const band = (type: BiquadFilterType, from: number, crest: number, to: number, gain: number, at: number, up: number): void => {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
    source.buffer = noise(ctx); source.loop = true; filter.type = type; filter.Q.value = .5;
    filter.frequency.setValueAtTime(from, now + at);
    filter.frequency.exponentialRampToValueAtTime(crest, now + at + up);
    filter.frequency.exponentialRampToValueAtTime(to, end);
    level.gain.setValueAtTime(0, now + at);
    level.gain.linearRampToValueAtTime(gain, now + at + up);
    level.gain.setTargetAtTime(0, now + at + up, (end - now - at - up) / 4.5);
    source.connect(filter); filter.connect(level); level.connect(out);
    source.onended = () => { source.disconnect(); filter.disconnect(); level.disconnect(); };
    source.start(now + at, Math.random() * 2); source.stop(end);
  };
  band('lowpass', 150, mix(620, 1500, size), 210, .5, 0, rise);
  band('highpass', 2000, mix(3400, 2800, size), 5200, mix(.014, .045, size), rise * .7, mix(.4, .7, size));
  return rise + fall;
}

const SIDE = -LINE, OUT = SIDE + 20, HOME = SIDE + 40;
/** Along the course (`place` in shore-thing.ts): how loud the sea is there, and how big. */
const SEA: readonly (readonly [at: number, loud: number, size: number])[] = [
  [0, .62, .1], [SIDE - 30, .36, .1], [SIDE + S.narrow, .5, .15], [SIDE + S.cave[0], .44, .15], [OUT + S.cave[0] + 8, .14, .1], [OUT + S.mouth, .44, .2],
  [OUT + S.pier, .6, .25], [OUT + S.sail[1], .3, .2], [OUT + S.lip - 20, .14, .1], [OUT + S.out, .14, .1], [OUT + S.sand2[0], .32, .3], [HOME + S.shelf + .5, .34, .3], [HOME + S.shelf + 1, 1, .85], [HOME + S.gate - 30, 1.25, 1],
];
export function seaAt(at: number): { loud: number; size: number } {
  let i = SEA.findIndex(k => k[0] > at); if (i === 0) i = 1; if (i < 0) return { loud: SEA[SEA.length - 1][1], size: SEA[SEA.length - 1][2] };
  const [a, b] = [SEA[i - 1], SEA[i]], k = Math.max(0, (at - a[0]) / (b[0] - a[0]));
  return { loud: mix(a[1], b[1], k), size: mix(a[2], b[2], k) };
}

export class Sea {
  private next = .4; private size = 0;
  update(dt: number, at: number): void {
    const { loud, size } = seaAt(at);
    // Dropping in behind the last wall: a wave is breaking there just now.
    if (size > this.size + .4) this.next = 0;
    this.size = size;
    if ((this.next -= dt) > 0) return;
    this.next = mix(between(2.4, 3.6), between(2.2, 3.4), size);
    sfx.synth('surf', (ctx, out, now) => wave(ctx, out, now, size * between(.8, 1)), loud * between(.8, 1));
  }
}
