import { sfx } from './audio';

// THUNDER, near and far. A stroke close by tears first: noise with no low end, gone in a tenth of a second, and a blow
// under it. The roll after it, and all there is of a far one, is the recorded thunder of the rooftop storm.

let grain: AudioBuffer | undefined;
/** Two seconds of noise, made once for each sound output. */
function noise(ctx: AudioContext): AudioBuffer {
  if (grain && grain.sampleRate === ctx.sampleRate) return grain;
  grain = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = grain.getChannelData(0); let seed = 1; for (let i = 0; i < data.length; i++) { seed = seed * 16807 % 2147483647; data[i] = seed / 1073741823.5 - 1; }
  return grain;
}
function tear(ctx: AudioContext, out: GainNode, now: number, from: number, to: number, start: number, seconds: number, gain: number, type: BiquadFilterType): void {
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
  source.buffer = noise(ctx); filter.type = type; filter.frequency.setValueAtTime(from, now + start); filter.frequency.exponentialRampToValueAtTime(to, now + start + seconds);
  level.gain.setValueAtTime(0, now); level.gain.setValueAtTime(gain, now + start); level.gain.exponentialRampToValueAtTime(.001, now + start + seconds);
  source.connect(filter); filter.connect(level); level.connect(out); source.start(now + start, (start * 7.3) % 1.2, seconds + .05);
}

let rolls = 0;
/** `away`: metres from the rider to where it struck. */
export function thunder(away: number, loud: number): void {
  if (loud <= 0) return;
  const near = Math.max(0, 1 - away / 170);
  if (near > .05) sfx.synth('thunder crack', (ctx, out, now) => {
    // Three rips on top of one another, never quite together, then the blow.
    tear(ctx, out, now, 5200, 1500, 0, .09, 1.1, 'highpass'); tear(ctx, out, now, 3000, 700, .045, .16, .8, 'bandpass'); tear(ctx, out, now, 1800, 260, .11, .42, .7, 'bandpass');
    tear(ctx, out, now, 420, 48, .02, 1.5, 1.5, 'lowpass');
    const blow = ctx.createOscillator(), level = ctx.createGain(); blow.type = 'sine'; blow.frequency.setValueAtTime(92, now); blow.frequency.exponentialRampToValueAtTime(24, now + .8);
    level.gain.setValueAtTime(1.1, now); level.gain.exponentialRampToValueAtTime(.001, now + 1.1); blow.connect(level); level.connect(out); blow.start(now); blow.stop(now + 1.15);
    return 1.8;
  }, loud * (.2 + .6 * near * near));
  // Sound goes 340 m in a second: a far stroke is seen first and heard later.
  // (managed: a pause or a quit ends it; four in turn, so that one stroke does not cut off the one before)
  const roll = (): void => { sfx.playManaged(`storm-thunder-${rolls++ % 4}`, 'rooftopThunder', loud * (.24 + .42 * near), .82 + .3 * near); };
  if (away < 60) roll(); else later(Math.min(2.4, away / 340), roll);
}

const waiting = new Set<number>();
function later(seconds: number, play: () => void): void {
  if (typeof window === 'undefined' || typeof window.setTimeout !== 'function') return;
  const id = window.setTimeout(() => { waiting.delete(id); play(); }, seconds * 1000); waiting.add(id);
}
/** A pause, a quit or a hidden tab: what has not been heard yet will not be. */
export function hushThunder(): void { for (const id of waiting) window.clearTimeout(id); waiting.clear(); }

let spark = 0, snaps = 0;
/** A ring that burns near the rider: dry little snaps, closer together the nearer he is (`near` 0 to 1). */
export function crackle(dt: number, near: number): void {
  if (near < .05) { spark = 0; return; }
  spark -= dt; if (spark > 0) return;
  const n = ++snaps, odd = (n * 7919 % 101) / 101; spark = (.035 + .13 * odd) * (1.5 - near);
  sfx.synth('ring crackle', (ctx, out, now) => { tear(ctx, out, now, 3600 + 3800 * odd, 1700 + 900 * odd, 0, .012 + .03 * odd, 1, 'bandpass'); return .06; }, .05 + .2 * near * near);
}
