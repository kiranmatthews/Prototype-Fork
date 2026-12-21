import * as THREE from "three";

interface TransformTrack {
  object: THREE.Object3D;
  previousPosition: THREE.Vector3;
  currentPosition: THREE.Vector3;
  previousQuaternion: THREE.Quaternion;
  currentQuaternion: THREE.Quaternion;
  previousScale: THREE.Vector3;
  currentScale: THREE.Vector3;
  previousMorphTargetInfluences: number[] | null;
  currentMorphTargetInfluences: number[] | null;
  visible: boolean;
  active: boolean;
  /**
   * World state as the fixed step left it. Drawing recomputes every matrix in
   * the scene from the pose being drawn, and simulation code reads some of them
   * without recomputing them first (a joint's parent, a skin's bind inverse).
   */
  fixedMatrix: THREE.Matrix4;
  fixedMatrixWorld: THREE.Matrix4;
  fixedMatrixWorldNeedsUpdate: boolean;
  fixedBindMatrixInverse: THREE.Matrix4 | null;
}

type MorphTargetObject = THREE.Object3D & {
  morphTargetInfluences?: number[];
};

const getMorphTargetInfluences = (
  object: THREE.Object3D,
): number[] | undefined =>
  (object as MorphTargetObject).morphTargetInfluences;

const copyInfluences = (target: number[], source: readonly number[]): void => {
  for (let i = 0; i < source.length; i++) target[i] = source[i];
};

const snapMorphTargetInfluences = (
  track: TransformTrack,
  object: THREE.Object3D,
): void => {
  const influences = getMorphTargetInfluences(object);
  track.previousMorphTargetInfluences = influences ? [...influences] : null;
  track.currentMorphTargetInfluences = influences ? [...influences] : null;
};

const holdFixedMatrices = (track: TransformTrack): void => {
  const object = track.object;
  track.fixedMatrix.copy(object.matrix);
  track.fixedMatrixWorld.copy(object.matrixWorld);
  track.fixedMatrixWorldNeedsUpdate = object.matrixWorldNeedsUpdate;
  if ((object as THREE.SkinnedMesh).isSkinnedMesh) {
    track.fixedBindMatrixInverse ??= new THREE.Matrix4();
    track.fixedBindMatrixInverse.copy((object as THREE.SkinnedMesh).bindMatrixInverse);
  } else track.fixedBindMatrixInverse = null;
};

const reinstateFixedMatrices = (track: TransformTrack): void => {
  const object = track.object;
  object.matrix.copy(track.fixedMatrix);
  object.matrixWorld.copy(track.fixedMatrixWorld);
  object.matrixWorldNeedsUpdate = track.fixedMatrixWorldNeedsUpdate;
  if (track.fixedBindMatrixInverse && (object as THREE.SkinnedMesh).isSkinnedMesh)
    (object as THREE.SkinnedMesh).bindMatrixInverse.copy(track.fixedBindMatrixInverse);
};

const restoreMorphTargetInfluences = (track: TransformTrack): void => {
  const influences = getMorphTargetInfluences(track.object);
  const current = track.currentMorphTargetInfluences;
  if (!influences || !current || influences.length !== current.length) return;
  copyInfluences(influences, current);
};

/**
 * Keeps rendering separate from the fixed-step simulation.
 *
 * Simulation writes ordinary Object3D transforms, then `capture()` advances a
 * pair of authoritative snapshots. Render frames may temporarily interpolate
 * those objects; `restore()` puts the latest fixed pose back before simulation
 * runs again, so render cadence can never leak into gameplay or procedural
 * animation state. That includes the world matrices (and attached skins' bind
 * inverses) the renderer recomputes from the drawn pose: `capture()` keeps
 * them as the step left them and `restore()` puts them back, and `reinstate()`
 * does the same before a step that follows a frame drawn without interpolation.
 */
export class RenderInterpolator {
  private readonly tracks = new Map<THREE.Object3D, TransformTrack>();
  private readonly seen = new Set<THREE.Object3D>();
  private snapPending = true;
  private ready = false;
  private presentationApplied = false;
  /** Captured world matrices no fixed step has run past yet. */
  private fixedMatricesPending = false;
  // A null origin holds the new transform. A supplied origin is the
  // previous pose expressed in the object's new parent frame.
  private readonly rewrites = new Map<THREE.Object3D, Pick<THREE.Object3D, 'position' | 'quaternion' | 'scale'> | null>();

  get hasPose(): boolean {
    return this.ready;
  }

  /** Only moving tracks get their local transforms restored after draw. */
  isInterpolating(object: THREE.Object3D): boolean {
    return this.presentationApplied && this.tracks.get(object)?.active === true;
  }

  /** Rebase a periodic world without blending the player through a full cell.
   * Only world-space tracks move; joint-local animation stays identical. */
  translateWorldY(delta:number):void {
    this.restore();
    this.fixedMatricesPending = false; // a simulation write: what was captured no longer stands
    for(const track of this.tracks.values()){
      if(track.object.parent&&this.tracks.has(track.object.parent))continue;
      track.object.position.y+=delta;
      track.previousPosition.y+=delta;track.currentPosition.y+=delta;
    }
  }

  /** Re-express both interpolation endpoints in a rotated periodic cell.
   * Root transforms move together; child-local pose and scale stay intact. */
  transformWorld(matrix:THREE.Matrix4,rotation:THREE.Quaternion):void {
    this.restore();
    this.fixedMatricesPending = false; // a simulation write: what was captured no longer stands
    for(const track of this.tracks.values()){
      if(track.object.parent&&this.tracks.has(track.object.parent))continue;
      track.object.position.applyMatrix4(matrix);
      track.previousPosition.applyMatrix4(matrix);track.currentPosition.applyMatrix4(matrix);
      track.object.quaternion.premultiply(rotation);
      track.previousQuaternion.premultiply(rotation);track.currentQuaternion.premultiply(rotation);
    }
  }

  /**
   * Name objects the step being simulated writes another way round under an
   * unchanged picture: a root turned half about, with what it carries turned
   * back under it. Those are two half turns that cancel only at the steps
   * themselves. Drawn part-way, each goes round its own way and the picture
   * between the two steps is neither of them. The next capture holds the
   * named objects where that step has them, and they are drawn from there.
   */
  hold(objects: Iterable<THREE.Object3D>): void {
    for (const object of objects) this.rewrites.set(object, null);
  }

  /** Continue the motion of a prop even when its parent has to be held. */
  blendFrom(object: THREE.Object3D, position: THREE.Vector3, quaternion: THREE.Quaternion, scale: THREE.Vector3): void {
    this.rewrites.set(object, {position, quaternion, scale});
  }

  /** Discard history at a semantic teleport/pause boundary. */
  snap(): void {
    // A DOM/input callback can request a respawn between RAFs. Fail safe even
    // if an interpolated presentation pose is still installed.
    this.restore();
    this.tracks.clear();
    this.seen.clear();
    this.rewrites.clear();
    this.snapPending = true;
    this.ready = false;
    this.fixedMatricesPending = false;
  }

  /** Hold the current fixed pose as both endpoints without discarding tracks. */
  collapse(): void {
    this.restore();
    if (!this.ready) return;
    for (const track of this.tracks.values()) {
      track.previousPosition.copy(track.currentPosition);
      track.previousQuaternion.copy(track.currentQuaternion);
      track.previousScale.copy(track.currentScale);
      if (
        track.previousMorphTargetInfluences &&
        track.currentMorphTargetInfluences
      ) {
        copyInfluences(
          track.previousMorphTargetInfluences,
          track.currentMorphTargetInfluences,
        );
      }
      track.active = false;
    }
    this.snapPending = false;
  }

  /** Restore the last fixed-step pose before any simulation code executes. */
  restore(): void {
    if (!this.ready || !this.presentationApplied) return;
    for (const track of this.tracks.values()) {
      if (track.active) {
        track.object.position.copy(track.currentPosition);
        track.object.quaternion.copy(track.currentQuaternion);
        track.object.scale.copy(track.currentScale);
        restoreMorphTargetInfluences(track);
      }
      // Drawing recomputed these from the drawn pose, still and moving
      // objects alike (a still child of a moving joint has a moved world).
      if (this.fixedMatricesPending) reinstateFixedMatrices(track);
    }
    this.presentationApplied = false;
  }

  /**
   * Call before a fixed step. Puts back the transforms and world matrices of
   * the last capture whatever was drawn since, including frames drawn without
   * interpolation (a pause screen, a presentation-only frame). Once a step has
   * started, its own writes stand: a later `restore()` leaves matrices alone.
   */
  reinstate(): void {
    this.restore();
    if (!this.ready || !this.fixedMatricesPending) return;
    for (const track of this.tracks.values()) reinstateFixedMatrices(track);
    this.fixedMatricesPending = false;
  }

  /** Advance fixed-step history from the transforms simulation just authored. */
  capture(objects: Iterable<THREE.Object3D>): void {
    this.seen.clear();
    const snap = this.snapPending || !this.ready;
    for (const object of objects) {
      if (this.seen.has(object)) continue;
      this.seen.add(object);
      let track = this.tracks.get(object);
      if (!track) {
        track = {
          object,
          previousPosition: object.position.clone(),
          currentPosition: object.position.clone(),
          previousQuaternion: object.quaternion.clone(),
          currentQuaternion: object.quaternion.clone(),
          previousScale: object.scale.clone(),
          currentScale: object.scale.clone(),
          previousMorphTargetInfluences: null,
          currentMorphTargetInfluences: null,
          visible: object.visible,
          active: false,
          fixedMatrix: new THREE.Matrix4(),
          fixedMatrixWorld: new THREE.Matrix4(),
          fixedMatrixWorldNeedsUpdate: false,
          fixedBindMatrixInverse: null,
        };
        snapMorphTargetInfluences(track, object);
        this.tracks.set(object, track);
        continue;
      }
      if (snap) {
        track.previousPosition.copy(object.position);
        track.currentPosition.copy(object.position);
        track.previousQuaternion.copy(object.quaternion);
        track.currentQuaternion.copy(object.quaternion);
        track.previousScale.copy(object.scale);
        track.currentScale.copy(object.scale);
        snapMorphTargetInfluences(track, object);
        track.visible = object.visible;
        track.active = false;
        continue;
      }
      // Visibility is intentionally discrete. Collapse transform history on a
      // hide/show edge so a reused pooled object cannot reappear at the stale
      // place it occupied before it was hidden. An object held for this step
      // (see hold) has no motion to draw across it either.
      const origin = this.rewrites.get(object);
      if (track.visible !== object.visible || origin === null) {
        track.previousPosition.copy(object.position);
        track.currentPosition.copy(object.position);
        track.previousQuaternion.copy(object.quaternion);
        track.currentQuaternion.copy(object.quaternion);
        track.previousScale.copy(object.scale);
        track.currentScale.copy(object.scale);
        snapMorphTargetInfluences(track, object);
        track.visible = object.visible;
        track.active = false;
        continue;
      }
      track.previousPosition.copy(origin?.position ?? track.currentPosition);
      track.previousQuaternion.copy(origin?.quaternion ?? track.currentQuaternion);
      track.previousScale.copy(origin?.scale ?? track.currentScale);
      track.currentPosition.copy(object.position);
      track.currentQuaternion.copy(object.quaternion);
      track.currentScale.copy(object.scale);
      const influences = getMorphTargetInfluences(object);
      const morphShapeChanged =
        (influences === undefined) !==
          (track.currentMorphTargetInfluences === null) ||
        (influences !== undefined &&
          track.currentMorphTargetInfluences !== null &&
          influences.length !== track.currentMorphTargetInfluences.length);
      let morphTargetsChanged = false;
      if (morphShapeChanged) {
        // Morph target arrays can be rebuilt when a mesh's geometry changes.
        // Treat that as a discrete boundary because indices may no longer refer
        // to the same shapes.
        snapMorphTargetInfluences(track, object);
      } else if (
        influences &&
        track.previousMorphTargetInfluences &&
        track.currentMorphTargetInfluences
      ) {
        copyInfluences(
          track.previousMorphTargetInfluences,
          track.currentMorphTargetInfluences,
        );
        copyInfluences(track.currentMorphTargetInfluences, influences);
        morphTargetsChanged = track.previousMorphTargetInfluences.some(
          (value, index) =>
            value !== track.currentMorphTargetInfluences?.[index],
        );
      }
      track.active =
        track.previousPosition.distanceToSquared(track.currentPosition) > 1e-12 ||
        1 - Math.abs(track.previousQuaternion.dot(track.currentQuaternion)) > 1e-10 ||
        track.previousScale.distanceToSquared(track.currentScale) > 1e-12 ||
        morphTargetsChanged;
    }
    for (const object of this.tracks.keys()) {
      if (!this.seen.has(object)) this.tracks.delete(object);
    }
    for (const track of this.tracks.values()) holdFixedMatrices(track);
    this.fixedMatricesPending = true;
    this.rewrites.clear();
    this.snapPending = false;
    this.ready = true;
  }

  /** Render one-step-behind interpolation at accumulator fraction 0..1. */
  apply(alpha: number): void {
    if (!this.ready) return;
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    for (const track of this.tracks.values()) {
      if (!track.active) continue;
      track.object.position.lerpVectors(
        track.previousPosition,
        track.currentPosition,
        t,
      );
      track.object.quaternion.slerpQuaternions(
        track.previousQuaternion,
        track.currentQuaternion,
        t,
      );
      track.object.scale.lerpVectors(track.previousScale, track.currentScale, t);
      const influences = getMorphTargetInfluences(track.object);
      if (
        influences &&
        track.previousMorphTargetInfluences &&
        track.currentMorphTargetInfluences &&
        influences.length === track.currentMorphTargetInfluences.length
      ) {
        for (let i = 0; i < influences.length; i++) {
          influences[i] = THREE.MathUtils.lerp(
            track.previousMorphTargetInfluences[i],
            track.currentMorphTargetInfluences[i],
            t,
          );
        }
      }
    }
    this.presentationApplied = true;
  }
}
