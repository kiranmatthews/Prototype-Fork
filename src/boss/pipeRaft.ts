import * as THREE from 'three';

// THE HALFPIPE IS A BOAT.
//
// In the game's own space the pipe never moves: the rider, the board physics,
// the coping rails and every collision query stay in the pipe's frame, where
// the mature vert code already works. What moves is everything else. This body
// is that motion: where the pipe sits in the WORLD (the lava lake, the
// colossus, the crater) as a rigid hull with six loose degrees of freedom.
// The encounter draws the world through the inverse of this pose and solves
// its camera in the world, so on screen it is the pipe that heaves, see-saws
// and gets carried off, exactly as if the collision had moved.
//
// Local frame (the level's frame): +X along the pipe, +Z across it, +Y out of
// the flat. `pitch` turns about local Z (positive lifts the +X end), `roll`
// about local X (positive dips the +Z wall), `yaw` about world Y.

export type RaftMode = 'float' | 'held' | 'free';

export interface RaftTarget {
  x: number; y: number; z: number;
  yaw: number; pitch: number; roll: number;
}

export interface RaftSpring { frequency: number; damping: number; }

export interface RaftSplash { speed: number; x: number; z: number; }

/** Height of the lava under a world point. */
export type LavaSurface = (x: number, z: number) => number;

const TAU = Math.PI * 2;
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Q_YAW = new THREE.Quaternion(), Q_PITCH = new THREE.Quaternion(), Q_ROLL = new THREE.Quaternion();
const SCALE_ONE = new THREE.Vector3(1, 1, 1);
const SAMPLE = new THREE.Vector3();

const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** One damped spring step, integrated semi-implicitly so a stiff grip cannot explode at 60 Hz. */
function spring(value: number, velocity: number, target: number, s: RaftSpring, dt: number): [number, number] {
  const w = TAU * s.frequency;
  const k = w * w, c = 2 * s.damping * w;
  // Implicit Euler on velocity: stable for any stiffness the encounter asks for.
  const v = (velocity + dt * k * (target - value)) / (1 + dt * c + dt * dt * k);
  return [value + v * dt, v];
}

export class PipeRaft {
  mode: RaftMode = 'float';

  // Pose and its rates.
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; roll = 0;
  vx = 0; vy = 0; vz = 0; yawRate = 0; pitchRate = 0; rollRate = 0;

  /** Where the hull rides at rest: the flat's height above the lava. */
  freeboard = 1.45;
  /** A weight leaning on the float: added to the pitch and the height it settles at. */
  pitchBias = 0;
  rollBias = 0;
  heaveBias = 0;
  /** Half extents of the hull used to feel the swell (along, across). */
  readonly halfLength: number;
  readonly halfWidth: number;
  // Radii of gyration squared: how readily a blow off-centre turns the hull.
  private readonly gyrationPitch: number;
  private readonly gyrationRoll: number;

  /** Where the float is moored: the hull is drawn back here loosely. */
  readonly station = { x: 0, z: 0, yaw: 0 };
  readonly target: RaftTarget = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };

  // Float response. Heave bobs a few times; the see-saw is slower and looser.
  heaveSpring: RaftSpring = { frequency: 0.55, damping: 0.3 };
  pitchSpring: RaftSpring = { frequency: 0.42, damping: 0.62 };
  rollSpring: RaftSpring = { frequency: 0.6, damping: 0.34 };
  driftSpring: RaftSpring = { frequency: 0.12, damping: 0.9 };
  yawSpring: RaftSpring = { frequency: 0.16, damping: 0.85 };
  // A hand closes far harder than the lava pushes.
  holdSpring: RaftSpring = { frequency: 1.5, damping: 0.72 };
  holdTurnSpring: RaftSpring = { frequency: 1.25, damping: 0.7 };
  gravity = 34;

  maxPitch = THREE.MathUtils.degToRad(40);
  maxRoll = THREE.MathUtils.degToRad(34);

  /** world <- pipe */
  readonly matrix = new THREE.Matrix4();
  /** pipe <- world */
  readonly inverse = new THREE.Matrix4();
  readonly position = new THREE.Vector3();
  readonly quaternion = new THREE.Quaternion();
  readonly inverseQuaternion = new THREE.Quaternion();
  /** World "down" seen from the pipe: what a tilted floor feels like underfoot. */
  readonly downLocal = new THREE.Vector3(0, -1, 0);
  /** Linear acceleration of the hull this step, in the pipe's frame. */
  readonly accelLocal = new THREE.Vector3();
  /** Set on the step a falling hull meets the lava. */
  splash: RaftSplash | null = null;

  private readonly lastVelocity = new THREE.Vector3();

  constructor(halfLength: number, halfWidth: number) {
    this.halfLength = halfLength;
    this.halfWidth = halfWidth;
    // A hull is a little denser at its ends and walls than a uniform slab.
    this.gyrationPitch = (halfLength * 2) ** 2 / 10;
    this.gyrationRoll = (halfWidth * 2) ** 2 / 7;
    this.compose();
  }

  /** Put the hull somewhere at rest, with no blow carried over. */
  place(x: number, z: number, yaw: number, surface: LavaSurface): void {
    this.mode = 'float';
    this.x = this.station.x = x; this.z = this.station.z = z;
    this.yaw = this.station.yaw = yaw;
    this.y = surface(x, z) + this.freeboard;
    this.pitch = this.roll = 0;
    this.vx = this.vy = this.vz = this.yawRate = this.pitchRate = this.rollRate = 0;
    this.lastVelocity.set(0, 0, 0);
    this.accelLocal.set(0, 0, 0);
    this.splash = null;
    this.compose();
  }

  /**
   * A blow straight down (negative `dv`) or up through a point of the hull.
   * Off centre it turns the hull as well as sinking it: the see-saw.
   */
  punch(localX: number, localZ: number, dv: number): void {
    this.vy += dv;
    this.pitchRate += (dv * localX) / this.gyrationPitch;
    this.rollRate -= (dv * localZ) / this.gyrationRoll;
  }

  /** A shove along the lake, in world axes, through a point of the hull: it slides and spins. */
  shove(dvx: number, dvz: number, localX = 0, localZ = 0): void {
    this.vx += dvx; this.vz += dvz;
    if (localX === 0 && localZ === 0) return;
    // Lever arm in the world, yaw only: a shove is planar.
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const rx = c * localX + s * localZ, rz = -s * localX + c * localZ;
    this.yawRate += (rz * dvx - rx * dvz) / (this.gyrationPitch * 1.15);
  }

  hold(): void { this.mode = 'held'; }

  /** Already in a hand, at rest, at this pose: where a round that starts held begins. */
  seize(x: number, y: number, z: number, yaw: number): void {
    this.mode = 'held';
    this.x = this.target.x = x; this.y = this.target.y = y; this.z = this.target.z = z;
    this.yaw = this.target.yaw = yaw;
    this.pitch = this.roll = this.target.pitch = this.target.roll = 0;
    this.vx = this.vy = this.vz = this.yawRate = this.pitchRate = this.rollRate = 0;
    this.lastVelocity.set(0, 0, 0);
    this.accelLocal.set(0, 0, 0);
    this.splash = null;
    this.compose();
  }

  /** Let go in mid-air: the hull keeps what it had and falls. */
  release(): void { if (this.mode === 'held') this.mode = 'free'; }

  step(dt: number, surface: LavaSurface): void {
    this.splash = null;
    if (dt <= 0) { this.compose(); return; }
    this.lastVelocity.set(this.vx, this.vy, this.vz);
    if (this.mode === 'held') this.stepHeld(dt);
    else if (this.mode === 'free') this.stepFree(dt, surface);
    else this.stepFloat(dt, surface);
    this.pitch = THREE.MathUtils.clamp(this.pitch, -this.maxPitch, this.maxPitch);
    this.roll = THREE.MathUtils.clamp(this.roll, -this.maxRoll, this.maxRoll);
    this.compose();
    this.accelLocal.set(this.vx, this.vy, this.vz).sub(this.lastVelocity).divideScalar(dt)
      .applyQuaternion(this.inverseQuaternion);
  }

  private stepFloat(dt: number, surface: LavaSurface): void {
    // Feel the lava under the four corners of the hull: their mean lifts it,
    // their differences lean it. A swell passing under one end is a see-saw.
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const ax = c * this.halfLength * 0.8, az = -s * this.halfLength * 0.8;
    const bx = s * this.halfWidth * 0.8, bz = c * this.halfWidth * 0.8;
    const pp = surface(this.x + ax + bx, this.z + az + bz), pn = surface(this.x + ax - bx, this.z + az - bz);
    const np = surface(this.x - ax + bx, this.z - az + bz), nn = surface(this.x - ax - bx, this.z - az - bz);
    const mean = (pp + pn + np + nn) / 4;
    const pitchRest = Math.atan2((pp + pn - np - nn) / 2, this.halfLength * 1.6);
    const rollRest = -Math.atan2((pp + np - pn - nn) / 2, this.halfWidth * 1.6);
    [this.y, this.vy] = spring(this.y, this.vy, mean + this.freeboard + this.heaveBias, this.heaveSpring, dt);
    [this.pitch, this.pitchRate] = spring(this.pitch, this.pitchRate, pitchRest + this.pitchBias, this.pitchSpring, dt);
    [this.roll, this.rollRate] = spring(this.roll, this.rollRate, rollRest + this.rollBias, this.rollSpring, dt);
    [this.x, this.vx] = spring(this.x, this.vx, this.station.x, this.driftSpring, dt);
    [this.z, this.vz] = spring(this.z, this.vz, this.station.z, this.driftSpring, dt);
    const yawTarget = this.yaw + wrapAngle(this.station.yaw - this.yaw);
    [this.yaw, this.yawRate] = spring(this.yaw, this.yawRate, yawTarget, this.yawSpring, dt);
  }

  private stepHeld(dt: number): void {
    const t = this.target, grip = this.holdSpring, turn = this.holdTurnSpring;
    [this.x, this.vx] = spring(this.x, this.vx, t.x, grip, dt);
    [this.y, this.vy] = spring(this.y, this.vy, t.y, grip, dt);
    [this.z, this.vz] = spring(this.z, this.vz, t.z, grip, dt);
    const yawTarget = this.yaw + wrapAngle(t.yaw - this.yaw);
    [this.yaw, this.yawRate] = spring(this.yaw, this.yawRate, yawTarget, turn, dt);
    [this.pitch, this.pitchRate] = spring(this.pitch, this.pitchRate, t.pitch, turn, dt);
    [this.roll, this.rollRate] = spring(this.roll, this.rollRate, t.roll, turn, dt);
  }

  private stepFree(dt: number, surface: LavaSurface): void {
    this.vy -= this.gravity * dt;
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
    this.yaw += this.yawRate * dt;
    // A dropped hull rights itself in the air: it should land on its keel.
    const righting: RaftSpring = { frequency: 0.7, damping: 0.8 };
    [this.pitch, this.pitchRate] = spring(this.pitch, this.pitchRate, 0, righting, dt);
    [this.roll, this.rollRate] = spring(this.roll, this.rollRate, 0, righting, dt);
    const rest = surface(this.x, this.z) + this.freeboard;
    if (this.y <= rest + 0.4 && this.vy < 0) {
      this.splash = { speed: -this.vy, x: this.x, z: this.z };
      // The lava takes nearly all of the fall at once (the hull is a slab, not a keel) and the
      // float spring rings out the rest: it must not dive under with a rider aboard.
      this.vy *= 0.14;
      this.vx *= 0.5; this.vz *= 0.5; this.yawRate *= 0.5;
      this.mode = 'float';
    }
  }

  private compose(): void {
    Q_YAW.setFromAxisAngle(Y_AXIS, this.yaw);
    Q_PITCH.setFromAxisAngle(Z_AXIS, this.pitch);
    Q_ROLL.setFromAxisAngle(X_AXIS, this.roll);
    this.quaternion.copy(Q_YAW).multiply(Q_PITCH).multiply(Q_ROLL);
    this.inverseQuaternion.copy(this.quaternion).invert();
    this.position.set(this.x, this.y, this.z);
    this.matrix.compose(this.position, this.quaternion, SCALE_ONE);
    this.inverse.copy(this.matrix).invert();
    this.downLocal.set(0, -1, 0).applyQuaternion(this.inverseQuaternion);
  }

  toWorld(local: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(local).applyMatrix4(this.matrix);
  }

  toLocal(world: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(world).applyMatrix4(this.inverse);
  }

  directionToWorld(local: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(local).applyQuaternion(this.quaternion);
  }

  directionToLocal(world: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(world).applyQuaternion(this.inverseQuaternion);
  }

  /** Upward speed of a point of the hull in the world: what throws a rider when it stops. */
  liftSpeedAt(localX: number, localZ: number): number {
    return this.vy + this.pitchRate * localX - this.rollRate * localZ;
  }

  /** How far a point of the pipe sits under the lava (positive = drowned). */
  depthAt(local: THREE.Vector3, surface: LavaSurface): number {
    SAMPLE.copy(local).applyMatrix4(this.matrix);
    return surface(SAMPLE.x, SAMPLE.z) - SAMPLE.y;
  }

  get snapshot(): RaftTarget & { mode: RaftMode } {
    return { mode: this.mode, x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch, roll: this.roll };
  }
}
