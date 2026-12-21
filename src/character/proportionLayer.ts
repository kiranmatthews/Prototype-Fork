import * as THREE from 'three';
import { PROCEDURAL_SHIN_LENGTH, PROCEDURAL_THIGH_LENGTH } from '../legRig';
import {
  applyResolvedStretchableBoneLength,
  directStretchableBones,
  stretchableBoneLengthScale,
  stretchableBoneShaftLengthRatio,
  stretchableBoneVolumeMorphInfluence,
} from './stretchableBone';
import {
  meshyTorsoEndpointScaleFromTransverse,
  meshyTorsoLengthRatio,
} from './meshyTorso';
import { MESHY_HEAD_DEFAULT_GAP } from './meshyHead';
import type { CharacterProportionSettingsValue } from './settings';

interface TransformState {
  readonly object: THREE.Object3D;
  readonly basePosition: THREE.Vector3;
  readonly baseQuaternion: THREE.Quaternion;
  readonly baseScale: THREE.Vector3;
  readonly appliedPosition: THREE.Vector3;
  readonly appliedQuaternion: THREE.Quaternion;
  readonly appliedScale: THREE.Vector3;
  movesPosition: boolean;
  movesQuaternion: boolean;
  movesScale: boolean;
  readonly morphs: Array<{
    readonly index: number;
    readonly base: number;
    applied: number;
  }>;
}

interface RuntimeDeformation {
  controlId?: unknown;
  jointId?: unknown;
  downstreamJointIds?: unknown;
  lengthAxis?: unknown;
  volume?: unknown;
}

const EPSILON_SQ = 1e-14;
const ROTATION_EULER = new THREE.Euler(0, 0, 0, 'XYZ');
const ROTATION_QUATERNION = new THREE.Quaternion();
const HEAD_PRESENTATION_OFFSET = new THREE.Vector3();
const HEAD_PRESENTATION_INVERSE = new THREE.Quaternion();
const PALM_PARENT_TRANSPOSE = new THREE.Matrix3();
const PALM_LOCAL_UP = new THREE.Vector3();
const PALM_LOCAL_X = new THREE.Vector3();
const PALM_LOCAL_Y = new THREE.Vector3();
const PALM_BASIS = new THREE.Matrix4();
const PALM_QUATERNION = new THREE.Quaternion();

const SEGMENT_FACTORS: Readonly<
  Record<string, keyof CharacterProportionSettingsValue>
> = Object.freeze({
  'deform.torso.length': 'torsoLength',
  'deform.arm.upper.left.length': 'upperArmLength',
  'deform.arm.lower.left.length': 'forearmLength',
  'deform.arm.upper.right.length': 'upperArmLength',
  'deform.arm.lower.right.length': 'forearmLength',
  'deform.leg.upper.left.length': 'thighLength',
  'deform.leg.lower.left.length': 'shinLength',
  'deform.leg.upper.right.length': 'thighLength',
  'deform.leg.lower.right.length': 'shinLength',
});

const PRESENTATION_NAMES = ['procedural-rider', 'meshy-torso-surface', 'meshy-shorts-surface',
  'hips', 'head', 'head-presentation', ...['left', 'right'].flatMap(side =>
    ['clavicle', 'shoulder', 'hip', 'wrist', 'hand-rest-orientation', 'artist-hand-dorsal-x',
      'glove-stitch-a', 'glove-stitch-b', 'ankle', 'elbow', 'knee'].map(part => `${part}-${side}`))];

function isRenderable(object: THREE.Object3D): boolean {
  const candidate = object as THREE.Object3D & {
    isMesh?: boolean;
    isLine?: boolean;
    isPoints?: boolean;
    isSprite?: boolean;
  };
  return Boolean(candidate.isMesh || candidate.isLine || candidate.isPoints || candidate.isSprite);
}

function finiteAxis(value: unknown): THREE.Vector3 | null {
  if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) return null;
  const axis = new THREE.Vector3(value[0], value[1], value[2]);
  return axis.lengthSq() > 1e-10 ? axis.normalize() : null;
}

function runtimeDeformations(root: THREE.Object3D): RuntimeDeformation[] {
  const runtime = root.userData.sculptRuntime as { deformations?: unknown } | undefined;
  return Array.isArray(runtime?.deformations) ? runtime.deformations as RuntimeDeformation[] : [];
}

/**
 * Applies persistent body design as a reversible presentation layer.
 *
 * The animation rig keeps its canonical rest pose. Every call first removes
 * the previous proportion pass, then multiplies the newly authored pose. This
 * makes Character Lab edits compatible with keyframes, procedural drivers,
 * squash/stretch and preview snapshot restoration without frame accumulation.
 */
export class CharacterProportionLayer {
  private readonly headOffset = new THREE.Vector3();
  private readonly states = new Map<THREE.Object3D, TransformState>();
  private readonly reusableStates = new WeakMap<THREE.Object3D, TransformState>();
  private readonly namedNodes = new Map<string, THREE.Object3D>();
  private readonly requestedNames = new Set<string>();
  private readonly collectNamedNode = (node: THREE.Object3D): void => {
    if (this.requestedNames.has(node.name) && !this.namedNodes.has(node.name)) this.namedNodes.set(node.name, node);
  };

  constructor(private readonly root: THREE.Object3D) {}

  get appliedObjectCount(): number {
    return this.states.size;
  }

  private localHeadOffset(head: THREE.Object3D): THREE.Vector3 {
    const offset = HEAD_PRESENTATION_OFFSET.copy(this.headOffset)
      .applyQuaternion(HEAD_PRESENTATION_INVERSE.copy(head.quaternion).invert());
    offset.x /= Math.abs(head.scale.x) > 1e-6 ? head.scale.x : 1;
    offset.y /= Math.abs(head.scale.y) > 1e-6 ? head.scale.y : 1;
    offset.z /= Math.abs(head.scale.z) > 1e-6 ? head.scale.z : 1;
    return offset;
  }

  /** A late gaze solve can turn the skull after the proportions pass.
   * Keep the configured gap in neck space without reapplying limb lengths
   * or disturbing a pose that independently moved the head mount. */
  refreshHeadPlacement(): void {
    const head = this.namedNodes.get('head');
    const mount = this.namedNodes.get('head-presentation');
    const state = mount && this.states.get(mount);
    if (!head || !mount || !state?.movesPosition ||
        mount.position.distanceToSquared(state.appliedPosition) > EPSILON_SQ) return;
    mount.position.copy(state.basePosition).add(this.localHeadOffset(head));
    state.appliedPosition.copy(mount.position);
  }

  clear(): void {
    for (const state of this.states.values()) {
      if (
        state.movesPosition &&
        state.object.position.distanceToSquared(state.appliedPosition) <= EPSILON_SQ
      ) {
        state.object.position.copy(state.basePosition);
      }
      if (
        state.movesScale &&
        state.object.scale.distanceToSquared(state.appliedScale) <= EPSILON_SQ
      ) {
        state.object.scale.copy(state.baseScale);
      }
      if (
        state.movesQuaternion &&
        1 - Math.abs(state.object.quaternion.dot(state.appliedQuaternion)) <= EPSILON_SQ
      ) {
        state.object.quaternion.copy(state.baseQuaternion);
      }
      const influences = (state.object as THREE.Mesh).morphTargetInfluences;
      if (influences) {
        for (const morph of state.morphs) {
          if (Math.abs(influences[morph.index] - morph.applied) <= 1e-10) {
            influences[morph.index] = morph.base;
          }
        }
      }
    }
    this.states.clear();
    this.namedNodes.clear(); this.requestedNames.clear();
  }

  /**
   * `headSquash`: a passing squash and stretch of the head segment alone, as scales along the head's own
   * axes (x across, y up, z out of the face), on top of its profile (a face flattened against something).
   * Like everything else here it is reapplied from the pose each pass, so it never builds up.
   */
  apply(
    value: Readonly<CharacterProportionSettingsValue>,
    options: {
      upperArmRestAngleWeight?: number;
      crawlPalmWeight?: number;
      headSquash?: { readonly x: number; readonly y: number; readonly z: number };
    } = {},
  ): void {
    this.clear();
    // Proportions need only their presentation parts and current deformation
    // anchors/endpoints. Avoid indexing every decorative mesh and finger bone.
    // Rebuild from the live tree so late-loaded parts, renames, removals and
    // duplicate-name depth-first order retain getObjectByName semantics.
    const policies = runtimeDeformations(this.root);
    const runtime = this.root.userData.sculptRuntime as { joints?: Record<string, string> } | undefined;
    for (const name of PRESENTATION_NAMES) this.requestedNames.add(name);
    for (const policy of policies) {
      const jointId = typeof policy.jointId === 'string' ? policy.jointId : '';
      const anchorName = runtime?.joints?.[jointId];
      if (anchorName) this.requestedNames.add(anchorName);
      if (Array.isArray(policy.downstreamJointIds)) for (const id of policy.downstreamJointIds) {
        if (typeof id !== 'string') continue;
        const name = runtime?.joints?.[id];
        if (name) this.requestedNames.add(name);
      }
    }
    this.root.traverse(this.collectNamedNode);

    const rider = this.namedNodes.get('procedural-rider');
    this.multiplyScale(
      rider,
      value.overallScale * value.bodyWidth,
      value.overallScale * value.height,
      value.overallScale * value.bodyDepth,
    );

    for (const policy of policies) {
      const controlId = typeof policy.controlId === 'string' ? policy.controlId : '';
      const factorKey = SEGMENT_FACTORS[controlId];
      const axis = finiteAxis(policy.lengthAxis);
      const jointId = typeof policy.jointId === 'string' ? policy.jointId : '';
      const jointName = runtime?.joints?.[jointId];
      const anchor = jointName ? this.namedNodes.get(jointName) : null;
      if (!factorKey || !axis || !anchor) continue;
      const factor = value[factorKey];
      const thicknessFactor = factorKey === 'upperArmLength' || factorKey === 'forearmLength'
        ? value.armThickness
        : factorKey === 'thighLength' || factorKey === 'shinLength'
          ? value.legThickness
          : 1;
      this.scaleStretchableBonesAlong(
        anchor,
        axis,
        factor,
        thicknessFactor,
        policy.volume === 'preserve-cross-section-area',
      );
      this.scaleRenderableChildrenAlong(anchor, axis, factor);
      const endpointIds = Array.isArray(policy.downstreamJointIds)
        ? policy.downstreamJointIds.filter((id): id is string => typeof id === 'string')
        : [];
      for (const endpointId of endpointIds) {
        const endpointName = runtime?.joints?.[endpointId];
        const endpoint = endpointName ? this.namedNodes.get(endpointName) : null;
        if (endpoint?.parent === anchor) this.scalePositionAlong(endpoint, axis, factor);
      }
    }

    const torsoSurface = this.namedNodes.get('meshy-torso-surface');
    if (torsoSurface) {
      const state = this.stateFor(torsoSurface);
      const influences = (torsoSurface as THREE.Mesh).morphTargetInfluences;
      if (!influences || influences.length < 2) {
        throw new Error('Meshy torso requires independent width/depth morph channels');
      }
      this.ownMorphChannels(state, torsoSurface, [0, 1]);
      const animationTransverse = 1 + state.morphs.find((morph) => morph.index === 0)!.base;
      const animationLength = meshyTorsoEndpointScaleFromTransverse(animationTransverse);
      const combinedLength = animationLength * value.torsoLength;
      const composedAnimationTransverse = Math.sqrt(
        meshyTorsoLengthRatio(value.torsoLength) /
        meshyTorsoLengthRatio(combinedLength),
      );
      influences[0] = composedAnimationTransverse * value.torsoWidth - 1;
      influences[1] = composedAnimationTransverse * value.torsoDepth - 1;
    }

    const shortsSurface = this.namedNodes.get('meshy-shorts-surface');
    if (shortsSurface) {
      const state = this.stateFor(shortsSurface);
      const influences = (shortsSurface as THREE.Mesh).morphTargetInfluences;
      if (!influences || influences.length < 3) {
        throw new Error('Meshy shorts require independent width/height/depth morph channels');
      }
      this.ownMorphChannels(state, shortsSurface, [0, 1, 2]);
      influences[0] = value.shortsWidth - 1;
      influences[1] = value.shortsHeight - 1;
      influences[2] = value.shortsDepth - 1;
    }

    const legHeightDelta =
      PROCEDURAL_THIGH_LENGTH * (value.thighLength - 1) +
      PROCEDURAL_SHIN_LENGTH * (value.shinLength - 1);
    const hips = this.namedNodes.get('hips');
    if (hips) {
      this.stateFor(hips).movesPosition = true;
      hips.position.y += legHeightDelta;
    }

    const head = this.namedNodes.get('head');
    const headPresentation = this.namedNodes.get('head-presentation') ?? head;
    const squash = options.headSquash;
    const squashed = (axis: number | undefined): number =>
      Number.isFinite(axis) && (axis as number) > 0 ? axis as number : 1;
    this.multiplyScale(
      headPresentation,
      value.headSize * value.headWidth * squashed(squash?.x),
      value.headSize * squashed(squash?.y),
      value.headSize * value.headDepth * squashed(squash?.z),
    );

    // Gap/overlap and fore-aft placement are authored in neck/parent axes even
    // while the semantic head is looking around. Convert that desired parent-
    // space displacement through the animated head's inverse local transform
    // before applying it to the non-rig child mount.
    this.headOffset.set(0, MESHY_HEAD_DEFAULT_GAP * (value.neckLength - 1), value.headForwardOffset);
    const offset = head && headPresentation !== head ? this.localHeadOffset(head) : this.headOffset;
    this.addPosition(headPresentation, offset.x, offset.y, offset.z);
    // Neutral pitch is part of the selected surface's baseline presentation.
    // It lives off the semantic rig and carries across every animation without
    // contaminating TransformControls or saved `head` keyframes.
    this.multiplyQuaternion(
      headPresentation,
      THREE.MathUtils.degToRad(value.headRestPitch),
      0,
      0,
    );

    const upperArmRestAngleWeight = THREE.MathUtils.clamp(
      Number.isFinite(options.upperArmRestAngleWeight)
        ? options.upperArmRestAngleWeight as number
        : 1,
      0,
      1,
    );
    for (const side of ['left', 'right'] as const) {
      const sideSign = side === 'left' ? 1 : -1;
      this.multiplyPosition(this.namedNodes.get(`clavicle-${side}`), value.shoulderWidth, 1, 1);
      this.multiplyPosition(this.namedNodes.get(`shoulder-${side}`), value.shoulderWidth, 1, 1);
      this.multiplyQuaternion(
        this.namedNodes.get(`shoulder-${side}`),
        0,
        0,
        THREE.MathUtils.degToRad(
          -value.upperArmRestAngle * sideSign * upperArmRestAngleWeight,
        ),
      );
      this.multiplyPosition(this.namedNodes.get(`hip-${side}`), value.hipWidth, 1, 1);
      this.multiplyScale(this.namedNodes.get(`wrist-${side}`), value.handSize, value.handSize, value.handSize);
      this.multiplyQuaternion(
        this.namedNodes.get(`hand-rest-orientation-${side}`),
        THREE.MathUtils.degToRad(value.wristRestPitch),
        THREE.MathUtils.degToRad(value.wristRestYaw * sideSign),
        THREE.MathUtils.degToRad(value.wristRestRoll * sideSign),
      );
      const markAcross = value.gloveXAcross * sideSign;
      const artistMark = this.namedNodes.get(`artist-hand-dorsal-x-${side}`);
      if (artistMark) {
        this.addPosition(artistMark, markAcross, value.gloveXAlong, value.gloveXLift);
      } else {
        for (const bar of ['a', 'b']) {
          this.addPosition(
            this.namedNodes.get(`glove-stitch-${bar}-${side}`),
            markAcross,
            value.gloveXAlong,
            value.gloveXLift,
          );
        }
      }
      this.multiplyScale(this.namedNodes.get(`ankle-${side}`), value.footSize, value.footSize, value.footSize);
    }

    for (const anchorName of ['shoulder-left', 'shoulder-right', 'elbow-left', 'elbow-right']) {
      this.scaleRenderableChildrenTransverse(
        this.namedNodes.get(anchorName),
        value.armThickness,
      );
    }
    for (const anchorName of ['hip-left', 'hip-right', 'knee-left', 'knee-right']) {
      this.scaleRenderableChildrenTransverse(
        this.namedNodes.get(anchorName),
        value.legThickness,
      );
    }
    for (const anchorName of ['shoulder-left', 'shoulder-right', 'elbow-left', 'elbow-right']) {
      this.scaleStretchableKnobs(
        this.namedNodes.get(anchorName),
        value.armKnobSize,
      );
    }
    for (const anchorName of ['hip-left', 'hip-right', 'knee-left', 'knee-right']) {
      this.scaleStretchableKnobs(
        this.namedNodes.get(anchorName),
        value.legKnobSize,
      );
    }

    const palmWeight = THREE.MathUtils.clamp(options.crawlPalmWeight ?? 0, 0, 1);
    if (palmWeight > 0) {
      this.root.updateWorldMatrix(true, true);
      for (const side of ['left', 'right']) {
        const mount = this.namedNodes.get(`hand-rest-orientation-${side}`);
        if (!mount?.parent) continue;
        this.stateFor(mount).movesQuaternion = true;
        // The glove's +Z is its back/X-mark, -Z its palm. Bring the back
        // normal up, retaining the source fingers' projected heading. Solve
        // through the parent's full linear transform so non-uniform body
        // scaling cannot cant the rendered palm away from the ground plane.
        PALM_PARENT_TRANSPOSE.setFromMatrix4(mount.parent.matrixWorld).transpose();
        PALM_LOCAL_UP.set(0, 1, 0).applyMatrix3(PALM_PARENT_TRANSPOSE).normalize();
        PALM_LOCAL_Y.set(0, 1, 0).applyQuaternion(mount.quaternion);
        PALM_LOCAL_Y.addScaledVector(PALM_LOCAL_UP, -PALM_LOCAL_Y.dot(PALM_LOCAL_UP));
        if (PALM_LOCAL_Y.lengthSq() < 1e-8) {
          PALM_LOCAL_Y.set(0, 0, 1);
          if (Math.abs(PALM_LOCAL_UP.z) > .9) PALM_LOCAL_Y.set(1, 0, 0);
          PALM_LOCAL_Y.addScaledVector(PALM_LOCAL_UP, -PALM_LOCAL_Y.dot(PALM_LOCAL_UP));
        }
        PALM_LOCAL_Y.normalize();
        PALM_LOCAL_X.crossVectors(PALM_LOCAL_Y, PALM_LOCAL_UP).normalize();
        PALM_LOCAL_Y.crossVectors(PALM_LOCAL_UP, PALM_LOCAL_X).normalize();
        PALM_BASIS.makeBasis(PALM_LOCAL_X, PALM_LOCAL_Y, PALM_LOCAL_UP);
        PALM_QUATERNION.setFromRotationMatrix(PALM_BASIS).normalize();
        mount.quaternion.slerp(PALM_QUATERNION, palmWeight).normalize();
      }
    }

    for (const state of this.states.values()) {
      state.appliedPosition.copy(state.object.position);
      state.appliedQuaternion.copy(state.object.quaternion);
      state.appliedScale.copy(state.object.scale);
      const influences = (state.object as THREE.Mesh).morphTargetInfluences;
      if (influences) {
        for (const morph of state.morphs) morph.applied = influences[morph.index];
      }
    }
  }

  private stateFor(object: THREE.Object3D): TransformState {
    let state = this.states.get(object);
    if (!state) {
      state = this.reusableStates.get(object);
      if (state) {
        // Capture this pass's authored pose, never the previous deformation.
        // Weak ownership lets removed/replaced character parts be collected.
        state.basePosition.copy(object.position);
        state.baseQuaternion.copy(object.quaternion);
        state.baseScale.copy(object.scale);
        state.movesPosition = state.movesQuaternion = state.movesScale = false;
        state.morphs.length = 0;
      } else {
        state = {
          object,
          basePosition: object.position.clone(),
          baseQuaternion: object.quaternion.clone(),
          baseScale: object.scale.clone(),
          appliedPosition: object.position.clone(),
          appliedQuaternion: object.quaternion.clone(),
          appliedScale: object.scale.clone(),
          movesPosition: false,
          movesQuaternion: false,
          movesScale: false,
          morphs: [],
        };
        this.reusableStates.set(object, state);
      }
      this.states.set(object, state);
    }
    return state;
  }

  private multiplyPosition(
    object: THREE.Object3D | null | undefined,
    x: number,
    y: number,
    z: number,
  ): void {
    if (!object) return;
    this.stateFor(object).movesPosition = true;
    object.position.set(
      object.position.x * x,
      object.position.y * y,
      object.position.z * z,
    );
  }

  private addPosition(
    object: THREE.Object3D | null | undefined,
    x: number,
    y: number,
    z: number,
  ): void {
    if (!object) return;
    this.stateFor(object).movesPosition = true;
    object.position.x += x;
    object.position.y += y;
    object.position.z += z;
  }

  private multiplyScale(
    object: THREE.Object3D | null | undefined,
    x: number,
    y: number,
    z: number,
  ): void {
    if (!object) return;
    this.stateFor(object).movesScale = true;
    object.scale.set(
      object.scale.x * x,
      object.scale.y * y,
      object.scale.z * z,
    );
  }

  private multiplyQuaternion(
    object: THREE.Object3D | null | undefined,
    pitch: number,
    yaw: number,
    roll: number,
  ): void {
    if (!object) return;
    const state = this.stateFor(object);
    state.movesQuaternion = true;
    ROTATION_EULER.set(pitch, yaw, roll, 'XYZ');
    ROTATION_QUATERNION.setFromEuler(ROTATION_EULER);
    object.quaternion.copy(state.baseQuaternion).multiply(ROTATION_QUATERNION).normalize();
  }

  private multiplyThicknessMorph(
    object: THREE.Object3D | null | undefined,
    factor: number,
  ): void {
    if (!object) return;
    const influences = (object as THREE.Mesh).morphTargetInfluences;
    if (!influences?.length) return;
    const state = this.stateFor(object);
    this.ownMorphChannels(state, object, [0]);
    influences[0] = (1 + influences[0]) * factor - 1;
  }

  private ownMorphChannels(
    state: TransformState,
    object: THREE.Object3D,
    indices: readonly number[],
  ): void {
    const influences = (object as THREE.Mesh).morphTargetInfluences;
    if (!influences) return;
    for (const index of indices) {
      if (index < 0 || index >= influences.length) continue;
      if (state.morphs.some((morph) => morph.index === index)) continue;
      state.morphs.push({ index, base: influences[index], applied: influences[index] });
    }
  }

  private scalePositionAlong(object: THREE.Object3D, axis: THREE.Vector3, factor: number): void {
    this.stateFor(object).movesPosition = true;
    const projection = object.position.dot(axis);
    object.position.addScaledVector(axis, projection * (factor - 1));
  }

  private scaleRenderableChildrenAlong(
    anchor: THREE.Object3D,
    axis: THREE.Vector3,
    factor: number,
  ): void {
    for (const visual of anchor.children.filter(isRenderable)) {
      const state = this.stateFor(visual);
      state.movesPosition = true;
      state.movesScale = true;
      const projection = visual.position.dot(axis);
      visual.position.addScaledVector(axis, projection * (factor - 1));
      visual.scale.x *= Math.abs(axis.x) * factor + (1 - Math.abs(axis.x));
      visual.scale.y *= Math.abs(axis.y) * factor + (1 - Math.abs(axis.y));
      visual.scale.z *= Math.abs(axis.z) * factor + (1 - Math.abs(axis.z));
    }
  }

  private scaleStretchableBonesAlong(
    anchor: THREE.Object3D,
    axis: THREE.Vector3,
    factor: number,
    thicknessFactor: number,
    preserveVolume: boolean,
  ): void {
    for (const component of directStretchableBones(anchor)) {
      const shaft = component.shaft;
      const shaftState = this.stateFor(shaft);
      shaftState.movesPosition = true;
      shaftState.movesScale = true;
      if (component.metadata.surface !== 'procedural') {
        const animationScale = stretchableBoneLengthScale(component);
        const combinedScale = animationScale * factor;
        if (component.distalKnob) {
          this.stateFor(component.distalKnob).movesPosition = true;
        }
        this.stateFor(component.distalSocket).movesPosition = true;
        applyResolvedStretchableBoneLength(
          component,
          combinedScale,
        );
        if (preserveVolume) {
          const influences = (shaft as THREE.Mesh).morphTargetInfluences;
          if (influences?.length) {
            this.ownMorphChannels(shaftState, shaft, [0]);
            influences[0] = stretchableBoneVolumeMorphInfluence(
              component,
              stretchableBoneShaftLengthRatio(component, factor, combinedScale),
              thicknessFactor - 1,
            );
          }
        } else {
          const influences = (shaft as THREE.Mesh).morphTargetInfluences;
          if (influences?.length) {
            this.ownMorphChannels(shaftState, shaft, [0]);
            influences[0] = thicknessFactor - 1;
          }
        }
        continue;
      }
      const shaftProjection = shaft.position.dot(axis);
      shaft.position.addScaledVector(axis, shaftProjection * (factor - 1));
      shaft.scale.x *= Math.abs(axis.x) * factor + (1 - Math.abs(axis.x));
      shaft.scale.y *= Math.abs(axis.y) * factor + (1 - Math.abs(axis.y));
      shaft.scale.z *= Math.abs(axis.z) * factor + (1 - Math.abs(axis.z));

      for (const follower of [component.distalKnob, component.distalSocket]) {
        if (!follower) continue;
        const followerState = this.stateFor(follower);
        followerState.movesPosition = true;
        const projection = follower.position.dot(axis);
        follower.position.addScaledVector(axis, projection * (factor - 1));
      }
    }
  }

  private scaleRenderableChildrenTransverse(
    anchor: THREE.Object3D | null | undefined,
    factor: number,
  ): void {
    if (!anchor) return;
    for (const component of directStretchableBones(anchor)) {
      if (component.metadata.surface !== 'procedural') {
        if (!this.states.get(component.shaft)?.morphs.some((morph) => morph.index === 0)) {
          this.multiplyThicknessMorph(component.shaft, factor);
        }
        continue;
      }
      this.multiplyScale(component.shaft, factor, 1, factor);
    }
    for (const visual of anchor.children.filter(isRenderable)) {
      this.multiplyPosition(visual, factor, 1, factor);
      this.multiplyScale(visual, factor, 1, factor);
    }
  }

  private scaleStretchableKnobs(
    anchor: THREE.Object3D | null | undefined,
    factor: number,
  ): void {
    if (!anchor) return;
    for (const component of directStretchableBones(anchor)) {
      const proximalYFactor = component.metadata.surface === 'ivory-bone-rattle-hybrid'
        ? Math.min(
            factor,
            stretchableBoneLengthScale(component) /
              Math.max(component.metadata.proximalSourceSpan ?? 1, 1e-6),
          )
        : factor;
      this.multiplyScale(component.proximalKnob, factor, proximalYFactor, factor);
      const distal = component.distalKnob;
      if (distal && component.metadata.distalKind !== 'insertion-tip') {
        const state = this.stateFor(distal);
        state.movesPosition = true;
        distal.position.y += component.metadata.baseLength *
          (1 - component.metadata.stretchEnd) * (factor - 1);
        this.multiplyScale(distal, factor, factor, factor);
      }
    }
  }

}
