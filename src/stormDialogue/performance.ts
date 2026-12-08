import { MathUtils, Quaternion, type Object3D } from 'three';
import type { RigBinding } from '../animation';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from '../animation/elasticity';

interface ActingTrack {
  channels: string[];
  times: number[];
  weights: number[][];
  rotations: number[][];
  chestRotations?: number[][];
  bodyRotations?: Record<string, number[][]>;
  bodyAccents?: {torso: number[]; left: number[]; right: number[]};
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
  private readonly body: Array<{joint: Object3D; keys: number[][]; mountInverse?: Quaternion}> = [];
  private readonly elasticity = characterElasticityAmplitudes('storm-avatar');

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

  bodyDeformations(time: number, idle: Record<string, number>): Record<string, number> {
    const {times, bodyAccents} = this.acting;
    if (!bodyAccents) return idle;
    const a = sampleIndex(times, time), b = Math.min(a + 1, times.length - 1);
    const mix = a === b ? 0 : MathUtils.clamp((time-times[a])/(times[b]-times[a]), 0, 1);
    const result = {...idle};
    for (const [control, part] of ELASTIC_LENGTH_CONTROLS) {
      if (part > 2) continue;
      const values = part === 0 ? bodyAccents.torso : control.includes('.left.') ? bodyAccents.left : bodyAccents.right;
      result[control] = (idle[control] ?? 1) * (1 + this.elasticity[part] * MathUtils.lerp(values[a], values[b], mix));
    }
    return result;
  }

  bindBody(binding: RigBinding): void {
    this.body.length = 0;
    for (const [name, keys] of Object.entries(this.acting.bodyRotations ?? {})) {
      const palm = name.startsWith('palm');
      const joint = binding.getJoint(palm ? name.replace('palm', 'wrist') : name);
      if (!joint || keys.length !== this.acting.times.length) throw new Error('Invalid Storm body track ' + name);
      const mount = palm ? joint.getObjectByName('hand-rest-orientation-' + name.slice(4).toLowerCase()) : undefined;
      this.body.push({joint, keys, mountInverse: mount?.quaternion.clone().invert()});
    }
  }

  get hasBodyMotion(): boolean {
    return this.body.length > 0;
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
    for (const {joint, keys, mountInverse} of this.body) {
      joint.quaternion.fromArray(keys[a]).slerp(this.nextRotation.fromArray(keys[b]), mix);
      if (mountInverse) joint.quaternion.multiply(mountInverse);
    }
    // Keep the speaker's acting and gaze. The dialogue cues own the lip
    // contacts and most of the aperture, so a closed M/B/P stays closed.
    const mouthClose = this.weights.mouthClose || 0;
    this.weights.jawOpen = (this.weights.jawOpen || 0) * (1 - mouthClose) * .33;
    this.weights.mouthPucker = (this.weights.mouthPucker || 0) * .5;
    this.weights.mouthFunnel = (this.weights.mouthFunnel || 0) * .5;
    for (const shape of 'ABCDEFGH') this.weights['viseme_' + shape] = 0;
    const cues = this.speech.mouthCues;
    // Lead lip articulation by ~22 ms so visual mouth shapes anticipate the
    // audible consonant/vowel instead of lagging behind the voice.
    const speechTime = time + .022;
    const index = sampleIndex(this.cueTimes, speechTime);
    const cue = cues[index];
    if (!cue || speechTime < cue.start || speechTime >= cue.end) return;

    // Smoothstep crossfade centered on each phoneme boundary eliminates linear
    // velocity kinks while keeping bilabial M/B/P seals crisp. Seeking samples
    // the exact same deterministic pose as playback.
    const prev = cues[index - 1], next = cues[index + 1];
    const ease = (u: number) => { const c = MathUtils.clamp(u, 0, 1); return c * c * (3 - 2 * c); };
    const half = (c: Cue) => {
      const cap = cue.value === 'A' || c.value === 'A' ? .034 : .052;
      return Math.min(cap, (cue.end - cue.start) * .40, (c.end - c.start) * .40);
    };
    let other: Cue | undefined;
    let blend = 0;
    if (prev && speechTime - cue.start < half(prev)) {
      other = prev;
      blend = ease(.5 - .5 * ((speechTime - cue.start) / half(prev)));
    } else if (next && cue.end - speechTime < half(next)) {
      other = next;
      blend = ease(.5 - .5 * ((cue.end - speechTime) / half(next)));
    }
    const fallback = tracked?.[a] ? .84 : 1;
    if (cue.value !== 'X') this.weights['viseme_' + cue.value] = (cue.strength ?? fallback) * (1 - blend);
    if (other && other.value !== 'X') this.weights['viseme_' + other.value] += (other.strength ?? fallback) * blend;
    const seal = this.weights.viseme_A;
    const wideOpen = this.weights.viseme_D;
    this.weights.jawOpen *= 1 - Math.max(seal, wideOpen * .75);
    for (const name of ['mouthPucker','mouthFunnel','mouthUpperUpLeft','mouthUpperUpRight','mouthLowerDownLeft','mouthLowerDownRight']) {
      if (name in this.weights) this.weights[name] *= 1 - seal;
    }
    // Keep warm cheek crinkle alive when lips seal for M/B/P or round forward
    // for OO so the upper face never pops flat between syllables.
    const cornerFreedom = 1 - Math.max(seal, this.weights.viseme_F * .8, this.weights.viseme_E * .45);
    const smileCarry = (this.weights.Face_Smile || 0) * (1 - cornerFreedom) * .45;
    if (smileCarry > 0) {
      if ('cheekSquintLeft' in this.weights) this.weights.cheekSquintLeft = Math.min(1, this.weights.cheekSquintLeft + smileCarry);
      if ('cheekSquintRight' in this.weights) this.weights.cheekSquintRight = Math.min(1, this.weights.cheekSquintRight + smileCarry);
    }
    for (const name of ['Face_Smile', 'Face_Smirk', 'mouthSmileLeft', 'mouthSmileRight', 'mouthStretchLeft', 'mouthStretchRight']) {
      if (name in this.weights) this.weights[name] *= cornerFreedom;
    }
    // Prevent jaw-opening library poses from parting sealed M/B/P lips, and
    // keep wide vowels from stacking extra jaw drop on top of Face_Smile.
    if (seal > 0) {
      for (const name of ['Face_Concerned', 'Face_Scared']) {
        if (name in this.weights) this.weights[name] *= 1 - seal;
      }
    }
    if (wideOpen > 0 && 'Face_Smile' in this.weights) {
      const trim = wideOpen * .32;
      const moved = this.weights.Face_Smile * trim;
      this.weights.Face_Smile *= 1 - trim;
      if ('mouthSmileLeft' in this.weights) this.weights.mouthSmileLeft = Math.min(1, this.weights.mouthSmileLeft + moved * .45);
      if ('mouthSmileRight' in this.weights) this.weights.mouthSmileRight = Math.min(1, this.weights.mouthSmileRight + moved * .45);
    }
  }
}
