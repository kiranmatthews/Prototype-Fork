/**
 * Unreal-forward-compatible multi-character, multi-camera cutscene schema.
 *
 * Authored in Three.js stage-local right-handed Y-up metres so a sequence plays
 * identically on any game level (via its stage anchor) and converts cleanly to
 * Unreal Engine 5 Sequencer (left-handed Z-up centimetres, 36×20.25mm CineCamera
 * filmback, DisplayRate 60 fps, Possessable/Spawnable actors, CameraCut track,
 * Light tracks, Morph Target / Skeletal tracks, Audio & Director Cue markers).
 */

import type { GameLanguage } from '../i18n/locale';
import type { StormHeadDesign } from '../character/stormHead';

export type Vec3Tuple = [number, number, number];

export type EasingName =
  | 'linear'
  | 'smoothstep'
  | 'smootherstep'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut';

export interface UnrealTargetMetadata {
  readonly axisConversion: 'three-yup-m-to-ue-zup-cm';
  readonly sensorWidthMm: number;
  readonly sensorHeightMm: number;
  readonly targetEngine: string;
}

export interface CutsceneMetadata {
  readonly id: string;
  readonly title: string;
  readonly duration: number;
  readonly fps: number;
  readonly coordinateSystem: 'three-rh-yup-m';
  readonly unrealTarget: UnrealTargetMetadata;
}

export interface CutsceneActorAppearance {
  readonly head: 'storm' | 'skull' | 'rival' | 'coconut-joe';
  readonly joeTake?: 'dialogue' | 'reactions' | 'challenge';
  /**
   * Which design of the Storm head to wear. The designs share one facial rig,
   * so any performance plays on any of them. Defaults to the supplied head.
   */
  readonly stormSculpt?: StormHeadDesign;
  readonly rivalColor?: string;
  readonly showBoard?: boolean;
}

export interface CutsceneActorTransformKey {
  readonly t: number;
  /** Stage-local offset in metres (+X = viewer right / hero left, +Y = up, +Z = hero forward). */
  readonly offset: Vec3Tuple;
  /** Stage-local yaw in degrees (0 faces +Z toward the default hero camera). */
  readonly yawDeg: number;
  readonly easing?: EasingName;
}

export interface ProceduralActingBeat {
  readonly t: number;
  readonly headPitchDeg?: number;
  readonly headYawDeg?: number;
  readonly headRollDeg?: number;
  readonly torsoPitchDeg?: number;
  readonly torsoYawDeg?: number;
  readonly torsoRollDeg?: number;
  /** 0 = relaxed side, 1 = raised cheer/gesture. */
  readonly leftArmRaise?: number;
  readonly rightArmRaise?: number;
  /** Lateral arm flare (-0.4 inward .. +1.0 wide open). */
  readonly leftArmOut?: number;
  readonly rightArmOut?: number;
  /** Elbow flex in degrees (0 = rest, positive = bent upward/inward). */
  readonly leftElbowBendDeg?: number;
  readonly rightElbowBendDeg?: number;
  /** Elastic squash/stretch accents (-1..+1, planted legs always remain 0). */
  readonly torsoElastic?: number;
  readonly armElastic?: number;
  /** 0 = standing, 1 = loaded crouch with both shoes planted on the deck. */
  readonly kneeBend?: number;
  /** Fraction of the roll from level wheels to tail contact in a deck stance. */
  readonly tailPop?: number;
  /** Weight [0..1] blending head orientation toward lookAtTarget. */
  readonly lookWeight?: number;
  /** Optional independent facial morph targets (for supporting StormHead instances). */
  readonly face?: Readonly<Record<string, number>>;
  /** Optional horizontal/vertical eye gaze (-0.5..+0.5) for supporting StormHead instances. */
  readonly gaze?: readonly [number, number];
  readonly easing?: EasingName;
}

export interface ProceduralActingTrack {
  readonly deckStance?: boolean;
  /** Seconds at tail impact for the on-foot skater's board pickup. */
  readonly pickupAt?: number;
  readonly lookAtTarget?: string;
  readonly breathRateHz?: number;
  readonly breathPhase?: number;
  readonly breathAmp?: number;
  /** Independent blink timestamps in seconds (each Storm instance blinks on its own schedule). */
  readonly blinkTimes?: readonly number[];
  readonly beats: readonly ProceduralActingBeat[];
}

export interface CutsceneActorSpec {
  readonly id: string;
  readonly displayName: string;
  readonly role: 'primary-player' | 'spawnable';
  readonly appearance: CutsceneActorAppearance;
  /** Stage-local placement in metres relative to the primary actor's spawn origin. */
  readonly offset: Vec3Tuple;
  readonly yawDeg: number;
  readonly scale?: number;
  readonly snapToGround?: boolean;
  readonly idleClipId?: string;
  readonly idleTimeOffset?: number;
  /** Optional baked 60 Hz performance asset path (relative to sequence asset base). */
  readonly performanceFile?: string;
  /** Play the primary actor's selected take on this actor's own binding. */
  readonly sharePrimaryPerformance?: boolean;
  readonly speechFile?: string;
  /** Optional procedural reaction acting for supporting cast members. */
  readonly proceduralActing?: ProceduralActingTrack;
  /** Optional root blocking keyframes in stage-local metres. */
  readonly transformKeys?: readonly CutsceneActorTransformKey[];
  /** Unreal Engine asset hint for Sequencer export. */
  readonly unrealAssetPath?: string;
}

export interface CameraHandheldSpec {
  readonly amplitudeM: number;
  readonly frequencyHz: number;
  readonly rollDeg?: number;
}

export interface CameraKey {
  readonly t: number;
  /**
   * Anchor reference for look-at and camera offset:
   * - 'hero-head': primary hero's neutral head center (headHeight-scaled framing)
   * - 'actor:<id>:head' | 'actor:<id>:chest': live actor socket in stage space
   * - 'group-center': midpoint of the full cast's upper bodies
   * - 'stage': stage ground origin
   */
  readonly target: string;
  /** Look-at offset in stage-local units (scaled by headHeight when target is 'hero-head', metres otherwise). */
  readonly lookAtOffset: Vec3Tuple;
  /**
   * Either an explicit stage-local position offset from the look-at point, OR
   * (when fitHeightMul is provided) a normalized direction vector scaled by
   * exact head-height framing fit (preserves hero close-up invariance across aspects).
   */
  readonly positionOffset: Vec3Tuple;
  readonly fitHeightMul?: number;
  readonly fitAspectWidthMul?: number;
  readonly fovDeg: number;
  readonly rollDeg?: number;
  readonly focusDistanceM?: number;
  readonly apertureFStop?: number;
  readonly handheld?: CameraHandheldSpec;
  readonly easing?: EasingName;
}

export interface CutsceneCameraSpec {
  readonly id: string;
  readonly label: string;
  readonly sensorWidthMm?: number;
  readonly sensorHeightMm?: number;
  readonly near?: number;
  readonly far?: number;
  readonly keys: readonly CameraKey[];
}

export interface CameraCut {
  readonly start: number;
  readonly end: number;
  readonly cameraId: string;
  readonly blendInSec?: number;
  readonly label?: string;
}

export interface LightKey {
  readonly t: number;
  readonly offset: Vec3Tuple;
  readonly color: string;
  readonly intensity: number;
  readonly easing?: EasingName;
}

export interface CutsceneLightSpec {
  readonly id: string;
  readonly label?: string;
  readonly type: 'point' | 'directional';
  readonly space: 'camera' | 'stage' | 'hero-head';
  readonly distance?: number;
  readonly decay?: number;
  readonly keys: readonly LightKey[];
}

export interface AudioTrackSpec {
  readonly id: string;
  readonly src: string;
  readonly start: number;
  readonly volume?: number;
  readonly masterClock?: boolean;
}

export interface SubtitleCue {
  readonly start: number;
  readonly end: number;
  /** Source caption and optional translations all use this cue's audio clock. */
  readonly text: string;
  readonly translations?: Readonly<Partial<Record<GameLanguage, string>>>;
  readonly speakerId?: string;
}

export interface DirectorCue {
  readonly t: number;
  readonly name: string;
  readonly notes?: string;
}

export interface CutsceneSequence {
  readonly version: 2;
  readonly faceComparison?: boolean;
  readonly metadata: CutsceneMetadata;
  readonly actors: readonly CutsceneActorSpec[];
  readonly cameras: readonly CutsceneCameraSpec[];
  readonly cameraCuts: readonly CameraCut[];
  readonly lights: readonly CutsceneLightSpec[];
  readonly audio: readonly AudioTrackSpec[];
  readonly subtitles?: readonly SubtitleCue[];
  readonly directorCues?: readonly DirectorCue[];
}

export const STANDARD_FILMBACK_MM = { width: 36, height: 20.25 } as const;

/** Convert vertical FOV in degrees to Unreal CineCamera focal length (mm) for a 16:9 filmback. */
export function fovDegToFocalLengthMm(
  verticalFovDeg: number,
  sensorHeightMm: number = STANDARD_FILMBACK_MM.height,
): number {
  const halfRad = (Math.max(5, Math.min(140, verticalFovDeg)) * Math.PI) / 360;
  return sensorHeightMm / (2 * Math.tan(halfRad));
}

/** Convert Unreal CineCamera focal length (mm) back to vertical FOV in degrees. */
export function focalLengthMmToFovDeg(
  focalLengthMm: number,
  sensorHeightMm: number = STANDARD_FILMBACK_MM.height,
): number {
  const safeFocal = Math.max(4, focalLengthMm);
  return (2 * Math.atan(sensorHeightMm / (2 * safeFocal)) * 180) / Math.PI;
}

export function evalEasing(u: number, easing: EasingName = 'smoothstep'): number {
  const t = u <= 0 ? 0 : u >= 1 ? 1 : u;
  switch (easing) {
    case 'linear':
      return t;
    case 'easeIn':
      return t * t;
    case 'easeOut':
      return 1 - (1 - t) * (1 - t);
    case 'easeInOut':
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    case 'smootherstep':
      return t * t * t * (t * (t * 6 - 15) + 10);
    case 'smoothstep':
    default:
      return t * t * (3 - 2 * t);
  }
}

/** Keyed by design, so a design added to the head has to be listed here too. */
const STORM_SCULPTS: Readonly<Record<StormHeadDesign, true>> = {
  original: true, middle: true, extreme: true, 'middle-b': true, 'extreme-b': true,
};

export function validateCutsceneSequence(seq: CutsceneSequence): string[] {
  const errors: string[] = [];
  if (seq.version !== 2) errors.push(`Expected sequence version 2, got ${String(seq.version)}`);
  if (!seq.metadata?.id) errors.push('Missing metadata.id');
  if (!(seq.metadata?.duration > 0)) errors.push('metadata.duration must be positive');
  if (!(seq.metadata?.fps > 0)) errors.push('metadata.fps must be positive');
  if (!seq.actors?.length) errors.push('Sequence must define at least one actor');
  const actorIds = new Set<string>();
  let primaryCount = 0;
  for (const actor of seq.actors ?? []) {
    if (actorIds.has(actor.id)) errors.push(`Duplicate actor id: ${actor.id}`);
    actorIds.add(actor.id);
    if (actor.role === 'primary-player') primaryCount++;
    const joe = actor.appearance?.head === 'coconut-joe';
    if (joe && actor.role !== 'spawnable') errors.push('Coconut Joe must be a supporting actor');
    const take = actor.appearance?.joeTake;
    if (take !== undefined && (!joe || (take !== 'dialogue' && take !== 'reactions' && take !== 'challenge'))) {
      errors.push(`Invalid Coconut Joe take on actor ${actor.id}`);
    }
    const strike = actor.proceduralActing?.pickupAt;
    if (strike !== undefined && (!Number.isFinite(strike) || strike < 0 || strike > seq.metadata?.duration
      || !actor.proceduralActing?.deckStance || actor.role !== 'primary-player')) {
      errors.push(`Invalid board pickup on actor ${actor.id}`);
    }
    const sculpt = actor.appearance?.stormSculpt;
    if (sculpt !== undefined && !Object.prototype.hasOwnProperty.call(STORM_SCULPTS, sculpt)) {
      errors.push(`Actor ${actor.id} has unknown stormSculpt ${String(sculpt)}`);
    }
  }
  if (primaryCount !== 1) errors.push(`Expected exactly 1 primary-player actor, got ${primaryCount}`);

  const cameraIds = new Set<string>();
  for (const cam of seq.cameras ?? []) {
    if (cameraIds.has(cam.id)) errors.push(`Duplicate camera id: ${cam.id}`);
    cameraIds.add(cam.id);
    if (!cam.keys?.length) errors.push(`Camera ${cam.id} has no keyframes`);
    for (let i = 1; i < (cam.keys?.length ?? 0); i++) {
      if (cam.keys[i].t < cam.keys[i - 1].t) {
        errors.push(`Camera ${cam.id} keys are not sorted by time at index ${i}`);
      }
    }
  }
  if (!seq.cameraCuts?.length) errors.push('Sequence must define at least one cameraCut');
  for (let i = 0; i < (seq.cameraCuts?.length ?? 0); i++) {
    const cut = seq.cameraCuts[i];
    if (!cameraIds.has(cut.cameraId)) errors.push(`cameraCut[${i}] references unknown camera ${cut.cameraId}`);
    if (cut.end <= cut.start) errors.push(`cameraCut[${i}] has non-positive duration`);
    if (i > 0 && cut.start < seq.cameraCuts[i - 1].end - 1e-6) {
      errors.push(`cameraCut[${i}] overlaps previous cut`);
    }
  }
  for (const light of seq.lights ?? []) {
    if (!light.keys?.length) errors.push(`Light ${light.id} has no keyframes`);
  }
  return errors;
}
