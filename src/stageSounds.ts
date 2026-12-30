import { sfx } from './audio';

// VOICES FOR SET PIECES (`cue.sound`): a bell, a knock of bone or wood, stone turning on stone. Made on the spot, so that a level
// can use them without a recording.
export const STAGE_SOUNDS = ['bell', 'knock', 'groan'] as const;
export type StageSound = typeof STAGE_SOUNDS[number];

let grain: AudioBuffer | undefined;
function noise(ctx: AudioContext): AudioBuffer {
  if (grain && grain.sampleRate === ctx.sampleRate) return grain;
  grain = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = grain.getChannelData(0); let seed = 7; for (let i = 0; i < data.length; i++) { seed = seed * 16807 % 2147483647; data[i] = seed / 1073741823.5 - 1; }
  return grain;
}
/** One ringing partial. */
function ring(ctx: AudioContext, out: AudioNode, now: number, frequency: number, gain: number, seconds: number, glide = 1): void {
  const tone = ctx.createOscillator(), level = ctx.createGain(); tone.frequency.setValueAtTime(frequency * glide, now); if (glide !== 1) tone.frequency.exponentialRampToValueAtTime(frequency, now + seconds * .3);
  level.gain.setValueAtTime(0, now); level.gain.linearRampToValueAtTime(gain, now + .004); level.gain.exponentialRampToValueAtTime(.0008, now + seconds);
  tone.connect(level); level.connect(out); tone.start(now); tone.stop(now + seconds + .02);
}
function hiss(ctx: AudioContext, out: AudioNode, now: number, frequency: number, width: number, gain: number, seconds: number): void {
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain(); source.buffer = noise(ctx); filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = width;
  level.gain.setValueAtTime(gain, now); level.gain.exponentialRampToValueAtTime(.001, now + seconds); source.connect(filter); filter.connect(level); level.connect(out); source.start(now, frequency % 1.3, seconds + .02);
}
const VOICES: Record<StageSound, (ctx: AudioContext, out: GainNode, now: number) => number> = {
  // A great bell: the hum an octave under the note, a minor third in it, and the clapper.
  bell: (ctx, out, now) => {
    const note = 98; for (const [ratio, gain, seconds] of [[.5, .5, 7], [1, .42, 5.6], [1.19, .3, 4.4], [1.5, .16, 3.4], [2, .3, 3], [2.52, .13, 1.9], [2.98, .1, 1.4], [4.07, .08, .8], [5.3, .05, .5]]) { ring(ctx, out, now, note * ratio, gain, seconds); ring(ctx, out, now, note * ratio * 1.0035, gain * .5, seconds * .9); }
    hiss(ctx, out, now, 1900, 1.2, .5, .05); return 7.2;
  },
  knock: (ctx, out, now) => { ring(ctx, out, now, 210, .9, .12, 1.5); ring(ctx, out, now, 520, .35, .07, 1.2); hiss(ctx, out, now, 1400, 1.5, .8, .035); return .2; },
  groan: (ctx, out, now) => {
    const source = ctx.createBufferSource(), low = ctx.createBiquadFilter(), level = ctx.createGain(), shake = ctx.createOscillator(), depth = ctx.createGain(); source.buffer = noise(ctx); source.loop = true;
    low.type = 'bandpass'; low.Q.value = 5; low.frequency.setValueAtTime(70, now); low.frequency.linearRampToValueAtTime(128, now + .8); low.frequency.linearRampToValueAtTime(58, now + 1.9);
    shake.type = 'sawtooth'; shake.frequency.setValueAtTime(13, now); shake.frequency.linearRampToValueAtTime(7, now + 1.9); depth.gain.value = .9; level.gain.setValueAtTime(0, now); level.gain.linearRampToValueAtTime(1.7, now + .15); level.gain.setValueAtTime(1.7, now + 1.4); level.gain.exponentialRampToValueAtTime(.001, now + 2);
    const gate = ctx.createGain(); gate.gain.value = 1.1; shake.connect(depth); depth.connect(gate.gain); source.connect(low); low.connect(gate); gate.connect(level); level.connect(out); source.start(now); source.stop(now + 2.05); shake.start(now); shake.stop(now + 2.05); return 2.1;
  },
};
/** `near`: 1 beside the rider, less further away. */
export function stageSound(name: StageSound, near: number): void { sfx.synth(name, VOICES[name], .75 * near); }
