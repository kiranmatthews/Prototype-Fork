import * as THREE from 'three';

interface FallCameraSubject {
  renderPosition: { y: number };
  renderSnapVersion: number;
  groundBelowY: number | null;
  groundBelowIsFatal?: boolean;
  grounded: boolean;
  state: string;
  waterDeathSurface?:number|null;
  /** Carried along a kite's path: as good as a floor, however far it comes down. */
  kiteFloorY?: number | null;
  verticalLoopOffset?:number;
}

/** Hold the last shot below the last supported course height. A shadow is
 * only a possible receiver; it must never move the departure height down a
 * pit. Once held, require a real recovery or a catchable trajectory before
 * resuming, so a fleeting floor/overhead ledge cannot restart the dive. */
export class CameraFallHold {
  private snapVersion = -1;
  private edgeY = 0;
  private held = false;
  private verticalLoopOffset = 0;
  followingDrop = false;
  landedFromDrop = false;

  shouldHold(subject: FallCameraSubject, killY: number, landingAhead?: () => number | null,
    canRecover?: () => boolean): boolean {
    const wasFollowing = this.followingDrop;
    const offset=subject.verticalLoopOffset??0;
    // The departure height lives in the same coordinate cell as the rider.
    // Otherwise a downward wrap looks like a new ascent and abandons the
    // recoverable-fall follow until the body drops below the old departure.
    this.edgeY+=offset-this.verticalLoopOffset;
    this.verticalLoopOffset=offset;
    this.followingDrop = false;
    this.landedFromDrop = false;
    if(subject.waterDeathSurface!=null){this.edgeY=subject.waterDeathSurface;this.held=false;return false;}
    if (subject.state === 'dead' || subject.state === 'gameover') return true;
    const y = subject.renderPosition.y;
    const floor = subject.groundBelowY;
    // The shadow ray starts above the feet. An overhead surface cannot catch
    // a descending player, even though that same ray can still see it.
    const landing = floor !== null && Number.isFinite(floor) && floor > killY &&
      floor <= y + .2 && !subject.groundBelowIsFatal;
    if (subject.renderSnapVersion !== this.snapVersion) {
      this.snapVersion = subject.renderSnapVersion;
      this.edgeY = y;
      this.held = false;
      return false;
    }
    if ((subject.grounded && !subject.groundBelowIsFatal) || subject.kiteFloorY != null || ['grind', 'rope', 'hang', 'swim', 'finished'].includes(subject.state)) {
      this.landedFromDrop = (wasFollowing || this.held) && y < this.edgeY - .2;
      this.edgeY = y;
      this.held = false;
      return false;
    }
    if (y >= this.edgeY - .2) {
      this.held = false;
      return false;
    }
    // A live descent onto a lower shelf stays live. A held shot needs the
    // trajectory, not just a vertical projection, to prove that recovery.
    if (landing && (!this.held || !landingAhead)) return this.followDrop();
    // Courses with deliberate deep shortcuts already decide whether a lower
    // road can still be reached. A short trajectory probe must not freeze a
    // flight while that recovery remains playable, including a rescue jump.
    if (canRecover?.()) return this.followDrop();
    const ahead = landingAhead?.();
    if (ahead != null && Number.isFinite(ahead) && ahead > killY) {
      return this.followDrop();
    }
    this.held = true;
    return true;
  }

  private followDrop(): false {
    this.held = false;
    this.followingDrop = true;
    return false;
  }
}

/** Optional course follow for short jumps over water and stacked paths.
 * Remember the actual takeoff. A shadow on a riverbed or another branch
 * says nothing about where this jump will land. Ease both touchdown and
 * rail catches through the same height used by authored views. */
export class CameraJumpAnchor {
  private takeoff = 0;
  private approach = 0;
  height = 0;

  step(rider: FallCameraSubject, lift: number, dt: number, snap: boolean): number {
    const y = rider.waterDeathSurface ?? rider.renderPosition.y;
    if (snap || rider.grounded || rider.state !== 'air') this.takeoff = y;
    const goal = y - THREE.MathUtils.clamp(y - this.takeoff, 0, 4) * (1 - lift);
    // Two short easing stages filter the change in speed as well as
    // the step itself when a higher platform catches a descending jump.
    const blend = snap ? 1 : 1 - Math.exp(-16 * dt);
    this.approach = THREE.MathUtils.lerp(this.approach, goal, blend);
    const next = THREE.MathUtils.lerp(this.height, this.approach, blend);
    // Leave enough headroom on big spring flights and follow deep swims
    // before the swimmer can disappear below the foot of the picture.
    return this.height = THREE.MathUtils.clamp(next, y - 3.6, y + 4.2);
  }
}

export interface CameraRigTuning {
  camDist: number;
  camHeight: number;
  /** Degrees below the horizon; negative values look up. */
  camPitch: number;
}

const degrees = (rise: number, run: number): number =>
  Math.atan2(rise, run) * 180 / Math.PI;

// v17's shipped shot, before position and orientation became independent.
// Used only to preserve the authored reverse/boulder/split shot offsets
// and to translate old saves. Live tuning never feeds a look-at triangle.
const LEGACY = { distance: 3.8, height: 5.1, aimHeight: 3.3, offset: -1.25 };
const BASE_PITCH = degrees(LEGACY.height - LEGACY.aimHeight, LEGACY.distance);
const BASE_DISTANCE = LEGACY.distance - LEGACY.offset;

/** Side-scrolls share the live gameplay framing, including when a level
 * carries an older wide preset. The blend also covers entry/exit transitions. */
export function cameraRigFraming(
  tuning: CameraRigTuning,
  side = 0,
  back = 0,
  boulder = 0,
  split = false,
  gameplay: CameraRigTuning = tuning,
): { distance: number; height: number; pitch: number } {
  let distance: number;
  let height: number;
  let pitch: number;
  if (split) {
    distance = LEGACY.distance;
    height = LEGACY.height * 0.85;
    pitch = degrees(height - 1.2, distance + 3);
  } else {
    const off = LEGACY.offset * (1 - boulder);
    // Turning into a side-scroll changes tracking, never the player scale.
    distance = LEGACY.distance + back * 3.8 + boulder * 18.8 - off;
    height = LEGACY.height + back * 1.1 + boulder * 1.7;
    const aimBack = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(-off, 3.5, back), 12, boulder,
    );
    const aimHeight = THREE.MathUtils.lerp(LEGACY.aimHeight, 1.6, boulder);
    pitch = degrees(height - aimHeight, distance - aimBack);
  }
  return {
    distance: THREE.MathUtils.lerp(tuning.camDist, gameplay.camDist, side) + distance - BASE_DISTANCE,
    height: THREE.MathUtils.lerp(tuning.camHeight, gameplay.camHeight, side) + height - LEGACY.height,
    pitch: THREE.MathUtils.lerp(tuning.camPitch, gameplay.camPitch, side) + pitch - BASE_PITCH,
  };
}

/** Build the aim from the CURRENT eye and explicit orientation. Smoothing
 * camera translation must not briefly reintroduce height/distance -> pitch
 * coupling, as smoothing an independent world-space aim point would. */
export function setCameraRigAim(
  target: THREE.Vector3,
  eye: THREE.Vector3,
  forward: { x: number; z: number },
  pitchDegrees: number,
): THREE.Vector3 {
  const pitch = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(pitchDegrees, -85, 85));
  const length = Math.hypot(forward.x, forward.z);
  const horizontal = Math.cos(pitch);
  return target.set(
    eye.x + (length > 1e-6 ? forward.x / length : 0) * horizontal,
    eye.y - Math.sin(pitch),
    eye.z + (length > 1e-6 ? forward.z / length : -1) * horizontal,
  );
}

/** Anticipate the authored road, independently of the rider's lateral carve.
 * The returned heading is presentation only; controls retain the local lane. */
export class CourseCameraHeading {
  private yaw = 0;
  private active = false;
  readonly forward = new THREE.Vector3(0, 0, -1);

  rotateWorldY(yaw:number):void {
    this.yaw+=yaw;this.forward.applyAxisAngle(THREE.Object3D.DEFAULT_UP,yaw);
  }

  step(origin: THREE.Vector3 | null, ahead: THREE.Vector3 | null,
    local: { x: number; z: number }, dt: number, snap: boolean): THREE.Vector3 {
    if (!origin || !ahead) {
      this.active = false;
      return this.forward.set(local.x, 0, local.z);
    }
    const dx = ahead.x - origin.x, dz = ahead.z - origin.z;
    const target = Math.hypot(dx, dz) > .001 ? Math.atan2(dx, dz) : Math.atan2(local.x, local.z);
    if (snap) this.yaw = target;
    else {
      if (!this.active) this.yaw = Math.atan2(local.x, local.z);
      const turn = Math.atan2(Math.sin(target - this.yaw), Math.cos(target - this.yaw));
      this.yaw += turn * (1 - Math.exp(-6 * Math.max(0, dt)));
    }
    this.active = true;
    return this.forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }
}

/** Preserve lateral camera easing until the rendered rider would clip.
 * Only pan by the minimum necessary amount; never orbit, zoom or pitch. */
export function fitCameraRigHorizontal(eye: THREE.Vector3, forward: { x: number; z: number },
  pitchDegrees: number, fov: number, aspect: number, subject: THREE.Vector3,
  bounds?: THREE.Box3 | null): number {
  if (bounds?.isEmpty()) bounds = null;
  const length = Math.hypot(forward.x, forward.z) || 1;
  const fx = forward.x / length, fz = forward.z / length, rx = -fz, rz = fx;
  const pitch = THREE.MathUtils.degToRad(pitchDegrees), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const lens = Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect * .94;
  const minX = bounds?.min.x ?? subject.x - .7, maxX = bounds?.max.x ?? subject.x + .7;
  const minY = bounds?.min.y ?? subject.y, maxY = bounds?.max.y ?? subject.y + 2.8;
  const minZ = bounds?.min.z ?? subject.z - .7, maxZ = bounds?.max.z ?? subject.z + .7;
  let low = -Infinity, high = Infinity;
  for (const x of [minX, maxX]) for (const y of [minY, maxY]) for (const z of [minZ, maxZ]) {
    const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z;
    const depth = (dx * fx + dz * fz) * cp - dy * sp;
    if (depth <= .1) continue;
    const side = dx * rx + dz * rz, halfWidth = depth * lens;
    low = Math.max(low, side - halfWidth); high = Math.min(high, side + halfWidth);
  }
  if (!Number.isFinite(low) || !Number.isFinite(high)) return 0;
  const pan = low <= high ? THREE.MathUtils.clamp(0, low, high) : (low + high) / 2;
  eye.x += rx * pan; eye.z += rz * pan;
  return pan;
}

/** Convert a complete old camera snapshot, including mid-replay edits. */
export function legacyCameraRigTuning(values: Readonly<Record<string, number>>): CameraRigTuning | null {
  if (Number.isFinite(values.camPitch) ||
      !Number.isFinite(values.camDist) || !Number.isFinite(values.camHeight) ||
      !Number.isFinite(values.camTilt)) return null;
  return {
    camDist: values.camDist - (Number.isFinite(values.camOffset) ? values.camOffset : 0),
    camHeight: values.camHeight,
    camPitch: degrees(values.camHeight - values.camTilt, values.camDist),
  };
}

/** Untouched snapshots follow current defaults. If ANY old camera position
 * or aim control was deliberately edited, preserve the complete old shot. */
export function migrateLegacySavedCameraRig(
  values: Readonly<Record<string, number>>,
  defaults: Readonly<Record<string, number>>,
): CameraRigTuning | null {
  const edited = ['camDist', 'camHeight', 'camTilt', 'camOffset'].some(
    key => Number.isFinite(values[key]) && values[key] !== defaults[key],
  );
  return edited ? legacyCameraRigTuning(values) : null;
}
