import { MathUtils, Quaternion } from 'three';

interface ActingTrack {
  channels: string[];
  times: number[];
  weights: number[][];
  rotations: number[][];
  chestRotations?: number[][];
  tracked?: boolean[];
}
interface Cue { start: number; end: number; value: string; strength?: number }
interface MouthTrack { metadata: {duration: number}; mouthCues: Cue[] }

function sampleIndex(times: number[], t: number): number {
  let low = 0, high = times.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (times[middle] <= t) low = middle;
    else high = middle - 1;
  }
  return low;
}

export class DialoguePerformance {
  readonly weights: Record<string, number> = Object.create(null);
  readonly rotation = new Quaternion();
  readonly chestRotation = new Quaternion();
  private readonly nextRotation = new Quaternion();
  private readonly cueTimes: number[];

  constructor(private readonly acting: ActingTrack, private readonly speech: MouthTrack) {
    if (!acting.times.length || acting.weights.length !== acting.times.length ||
        acting.rotations.length !== acting.times.length ||
        (acting.chestRotations && acting.chestRotations.length !== acting.times.length) ||
        (acting.tracked && acting.tracked.length !== acting.times.length)) {
      throw new Error('Incomplete facial performance.');
    }
    this.cueTimes = speech.mouthCues.map(cue => cue.start);
    for (const key of acting.channels) this.weights[key] = 0;
    for (const shape of 'ABCDEFGH') this.weights['viseme_' + shape] = 0;
  }

  sample(time: number): void {
    const {times, weights, channels, rotations, chestRotations, tracked} = this.acting;
    const a = sampleIndex(times, time), b = Math.min(a + 1, times.length - 1);
    const mix = a === b ? 0 : MathUtils.clamp((time - times[a]) / (times[b] - times[a]), 0, 1);
    for (let i = 0; i < channels.length; i++) {
      this.weights[channels[i]] = MathUtils.lerp(weights[a][i], weights[b][i], mix);
    }
    this.rotation.fromArray(rotations[a]).slerp(this.nextRotation.fromArray(rotations[b]), mix);
    if (chestRotations) this.chestRotation.fromArray(chestRotations[a]).slerp(this.nextRotation.fromArray(chestRotations[b]), mix);
    // Keep the speaker's acting and gaze. The dialogue cues own the lip
    // contacts and most of the aperture, so a closed M/B/P stays closed.
    const mouthClose = this.weights.mouthClose || 0;
    this.weights.jawOpen = (this.weights.jawOpen || 0) * (1 - mouthClose) * .33;
    this.weights.mouthPucker = (this.weights.mouthPucker || 0) * .5;
    this.weights.mouthFunnel = (this.weights.mouthFunnel || 0) * .5;
    for (const shape of 'ABCDEFGH') this.weights['viseme_' + shape] = 0;
    const cues = this.speech.mouthCues;
    const index = sampleIndex(this.cueTimes, time);
    const cue = cues[index];
    if (!cue || time < cue.start || time >= cue.end) return;

    // Center the transition on the phoneme boundary and keep a plateau even
    // on short closures. Seeking samples exactly the same pose as playback.
    const prev = cues[index - 1], next = cues[index + 1];
    const half = (c: Cue) => Math.min(.042, (cue.end - cue.start) * .35, (c.end - c.start) * .35);
    let other: Cue | undefined;
    let blend = 0;
    if (prev && time - cue.start < half(prev)) {
      other = prev;
      blend = (1 - (time - cue.start) / half(prev)) * .5;
    } else if (next && cue.end - time < half(next)) {
      other = next;
      blend = (1 - (cue.end - time) / half(next)) * .5;
    }
    const fallback = tracked?.[a] ? .84 : 1;
    if (cue.value !== 'X') this.weights['viseme_' + cue.value] = (cue.strength ?? fallback) * (1 - blend);
    if (other && other.value !== 'X') this.weights['viseme_' + other.value] += (other.strength ?? fallback) * blend;
    const seal = this.weights.viseme_A;
    this.weights.jawOpen *= 1 - seal;
    // A grin stays in the cheeks and eyes while the lips seal for M/B/P or
    // round forward for OO. Restore the complete acting pose in quiet beats.
    const cornerFreedom = 1 - Math.max(seal, this.weights.viseme_F * .8, this.weights.viseme_E * .5);
    for (const name of ['Face_Smile', 'Face_Smirk', 'mouthSmileLeft', 'mouthSmileRight', 'mouthStretchLeft', 'mouthStretchRight']) {
      if (name in this.weights) this.weights[name] *= cornerFreedom;
    }
  }
}
