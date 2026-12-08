import * as THREE from 'three';
import {
  evalEasing,
  fovDegToFocalLengthMm,
  STANDARD_FILMBACK_MM,
  type CameraCut,
  type CameraKey,
  type CutsceneCameraSpec,
  type CutsceneSequence,
  type Vec3Tuple,
} from './schema';

export interface StageFrame {
  /** World origin on the floor beneath the primary actor. */
  readonly origin: THREE.Vector3;
  /** Stage orientation quaternion (+Z = hero forward toward default camera, +Y = up, +X = hero left / viewer right). */
  readonly quaternion: THREE.Quaternion;
  /** Neutral head center in world space (measured from the hero's opening pose). */
  readonly heroHeadCenter: THREE.Vector3;
  /** Neutral head height in world metres (used for aspect-safe portrait framing). */
  readonly heroHeadHeight: number;
}

export interface CameraEvaluationOptions {
  /** Lock playback to a single named CineCamera (ignoring cameraCuts). */
  readonly lockedCameraId?: string | null;
  /** Disable handheld micro-motion (e.g. for deterministic static framing tests). */
  readonly disableHandheld?: boolean;
}

export interface EvaluatedCameraPose {
  readonly position: THREE.Vector3;
  readonly target: THREE.Vector3;
  readonly quaternion: THREE.Quaternion;
  readonly fovDeg: number;
  readonly focalLengthMm: number;
  readonly near: number;
  readonly far: number;
  readonly rollDeg: number;
  readonly focusDistanceM: number;
  readonly apertureFStop: number;
  readonly activeCameraId: string;
  readonly activeCutIndex: number;
  readonly activeShotLabel: string;
  readonly blendWeight: number;
}

const _up = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();
const _rollQuat = new THREE.Quaternion();
const _forwardAxis = new THREE.Vector3(0, 0, 1);
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();

function stageOffsetToWorld(offset: Vec3Tuple, stage: StageFrame, scale = 1, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(offset[0] * scale, offset[1] * scale, offset[2] * scale).applyQuaternion(stage.quaternion);
}

function resolveAnchorWorld(
  targetRef: string,
  stage: StageFrame,
  anchors: ReadonlyMap<string, THREE.Vector3>,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  if (targetRef === 'hero-head') return out.copy(stage.heroHeadCenter);
  if (targetRef === 'stage') return out.copy(stage.origin);
  const direct = anchors.get(targetRef);
  if (direct) return out.copy(direct);
  return out.copy(stage.heroHeadCenter);
}

interface RawCameraSample {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fovDeg: number;
  rollDeg: number;
  focusDistanceM: number;
  apertureFStop: number;
  near: number;
  far: number;
  sensorHeightMm: number;
}

function resolveKeyPose(
  key: CameraKey,
  cam: CutsceneCameraSpec,
  time: number,
  stage: StageFrame,
  anchors: ReadonlyMap<string, THREE.Vector3>,
  aspect: number,
  disableHandheld: boolean,
): RawCameraSample {
  const anchor = resolveAnchorWorld(key.target, stage, anchors, new THREE.Vector3());
  const isHeroFit = key.target === 'hero-head' && key.fitHeightMul !== undefined;
  const lookScale = isHeroFit ? stage.heroHeadHeight : 1;
  const target = anchor.clone().add(stageOffsetToWorld(key.lookAtOffset, stage, lookScale, _vA));

  let position: THREE.Vector3;
  if (key.fitHeightMul !== undefined) {
    const dir = stageOffsetToWorld(key.positionOffset, stage, 1, new THREE.Vector3()).normalize();
    const safeAspect = Math.max(0.35, aspect);
    const fit = stage.heroHeadHeight * Math.max(
      key.fitHeightMul,
      (key.fitAspectWidthMul ?? key.fitHeightMul * 0.7) / safeAspect,
    );
    const dist = fit / (2 * Math.tan(THREE.MathUtils.degToRad(key.fovDeg / 2)));
    position = target.clone().addScaledVector(dir, dist);
  } else {
    position = target.clone().add(stageOffsetToWorld(key.positionOffset, stage, 1, _vB));
  }

  let rollDeg = key.rollDeg ?? 0;
  if (!disableHandheld && key.handheld && key.handheld.amplitudeM > 0) {
    const amp = key.handheld.amplitudeM;
    const w = 2 * Math.PI * key.handheld.frequencyHz;
    const hOff = new THREE.Vector3(
      Math.sin(time * w * 0.83 + 0.4) * amp,
      Math.cos(time * w * 1.17 + 1.1) * amp * 0.65,
      0,
    ).applyQuaternion(stage.quaternion);
    position.add(hOff);
    if (key.handheld.rollDeg) {
      rollDeg += Math.sin(time * w * 0.67 + 0.2) * key.handheld.rollDeg;
    }
  }

  const distM = position.distanceTo(target);
  return {
    position,
    target,
    fovDeg: key.fovDeg,
    rollDeg,
    focusDistanceM: key.focusDistanceM ?? distM,
    apertureFStop: key.apertureFStop ?? 2.8,
    near: cam.near ?? 0.025,
    far: cam.far ?? 1000,
    sensorHeightMm: cam.sensorHeightMm ?? STANDARD_FILMBACK_MM.height,
  };
}

export function evaluateCameraTrack(
  cam: CutsceneCameraSpec,
  time: number,
  stage: StageFrame,
  anchors: ReadonlyMap<string, THREE.Vector3>,
  aspect: number,
  disableHandheld = false,
): RawCameraSample {
  const keys = cam.keys;
  if (keys.length === 1 || time <= keys[0].t) {
    return resolveKeyPose(keys[0], cam, time, stage, anchors, aspect, disableHandheld);
  }
  const last = keys[keys.length - 1];
  if (time >= last.t) {
    return resolveKeyPose(last, cam, time, stage, anchors, aspect, disableHandheld);
  }
  let idx = 0;
  for (let i = 1; i < keys.length; i++) {
    if (time <= keys[i].t) {
      idx = i - 1;
      break;
    }
  }
  const k0 = keys[idx];
  const k1 = keys[idx + 1];
  const span = Math.max(1e-6, k1.t - k0.t);
  const u = evalEasing((time - k0.t) / span, k1.easing ?? k0.easing ?? 'smoothstep');
  const a = resolveKeyPose(k0, cam, time, stage, anchors, aspect, disableHandheld);
  const b = resolveKeyPose(k1, cam, time, stage, anchors, aspect, disableHandheld);
  return {
    position: a.position.lerp(b.position, u),
    target: a.target.lerp(b.target, u),
    fovDeg: THREE.MathUtils.lerp(a.fovDeg, b.fovDeg, u),
    rollDeg: THREE.MathUtils.lerp(a.rollDeg, b.rollDeg, u),
    focusDistanceM: THREE.MathUtils.lerp(a.focusDistanceM, b.focusDistanceM, u),
    apertureFStop: THREE.MathUtils.lerp(a.apertureFStop, b.apertureFStop, u),
    near: THREE.MathUtils.lerp(a.near, b.near, u),
    far: THREE.MathUtils.lerp(a.far, b.far, u),
    sensorHeightMm: a.sensorHeightMm,
  };
}

function lookQuaternion(position: THREE.Vector3, target: THREE.Vector3, rollDeg: number): THREE.Quaternion {
  const q = new THREE.Quaternion().setFromRotationMatrix(_lookMat.lookAt(position, target, _up));
  if (Math.abs(rollDeg) > 1e-6) {
    _rollQuat.setFromAxisAngle(_forwardAxis, THREE.MathUtils.degToRad(rollDeg));
    q.multiply(_rollQuat);
  }
  return q;
}

export function findActiveCameraCut(cuts: readonly CameraCut[], time: number): { index: number; cut: CameraCut } {
  for (let i = 0; i < cuts.length; i++) {
    if (time >= cuts[i].start && time < cuts[i].end) return { index: i, cut: cuts[i] };
  }
  if (time < cuts[0].start) return { index: 0, cut: cuts[0] };
  return { index: cuts.length - 1, cut: cuts[cuts.length - 1] };
}

export function evaluateCutsceneCamera(
  sequence: CutsceneSequence,
  time: number,
  stage: StageFrame,
  anchors: ReadonlyMap<string, THREE.Vector3>,
  aspect: number,
  options: CameraEvaluationOptions = {},
): EvaluatedCameraPose {
  const camMap = new Map(sequence.cameras.map(cam => [cam.id, cam]));
  const disableHandheld = !!options.disableHandheld;

  if (options.lockedCameraId) {
    const locked = camMap.get(options.lockedCameraId) ?? sequence.cameras[0];
    const sample = evaluateCameraTrack(locked, time, stage, anchors, aspect, true);
    const quat = lookQuaternion(sample.position, sample.target, sample.rollDeg);
    return {
      position: sample.position,
      target: sample.target,
      quaternion: quat,
      fovDeg: sample.fovDeg,
      focalLengthMm: fovDegToFocalLengthMm(sample.fovDeg, sample.sensorHeightMm),
      near: sample.near,
      far: sample.far,
      rollDeg: sample.rollDeg,
      focusDistanceM: sample.focusDistanceM,
      apertureFStop: sample.apertureFStop,
      activeCameraId: locked.id,
      activeCutIndex: -1,
      activeShotLabel: `${locked.label} (locked)`,
      blendWeight: 1,
    };
  }

  const { index, cut } = findActiveCameraCut(sequence.cameraCuts, time);
  const currentCam = camMap.get(cut.cameraId)!;
  let sample = evaluateCameraTrack(currentCam, time, stage, anchors, aspect, disableHandheld);
  let blendWeight = 1;

  const blendIn = cut.blendInSec ?? 0;
  if (index > 0 && blendIn > 1e-4 && time - cut.start < blendIn) {
    const prevCut = sequence.cameraCuts[index - 1];
    const prevCam = camMap.get(prevCut.cameraId)!;
    const prevSample = evaluateCameraTrack(prevCam, time, stage, anchors, aspect, disableHandheld);
    blendWeight = evalEasing((time - cut.start) / blendIn, 'smoothstep');
    sample = {
      position: prevSample.position.lerp(sample.position, blendWeight),
      target: prevSample.target.lerp(sample.target, blendWeight),
      fovDeg: THREE.MathUtils.lerp(prevSample.fovDeg, sample.fovDeg, blendWeight),
      rollDeg: THREE.MathUtils.lerp(prevSample.rollDeg, sample.rollDeg, blendWeight),
      focusDistanceM: THREE.MathUtils.lerp(prevSample.focusDistanceM, sample.focusDistanceM, blendWeight),
      apertureFStop: THREE.MathUtils.lerp(prevSample.apertureFStop, sample.apertureFStop, blendWeight),
      near: THREE.MathUtils.lerp(prevSample.near, sample.near, blendWeight),
      far: THREE.MathUtils.lerp(prevSample.far, sample.far, blendWeight),
      sensorHeightMm: sample.sensorHeightMm,
    };
  }

  const quaternion = lookQuaternion(sample.position, sample.target, sample.rollDeg);
  return {
    position: sample.position,
    target: sample.target,
    quaternion,
    fovDeg: sample.fovDeg,
    focalLengthMm: fovDegToFocalLengthMm(sample.fovDeg, sample.sensorHeightMm),
    near: sample.near,
    far: sample.far,
    rollDeg: sample.rollDeg,
    focusDistanceM: sample.focusDistanceM,
    apertureFStop: sample.apertureFStop,
    activeCameraId: currentCam.id,
    activeCutIndex: index,
    activeShotLabel: cut.label ?? currentCam.label,
    blendWeight,
  };
}
