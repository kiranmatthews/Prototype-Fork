import * as THREE from 'three';

export const SWIMMING = Object.freeze({
  speed: 4.2, fastSpeed: 6.2, acceleration: 5, digitalAcceleration: 1.8, drag: 4,
  enterDepth: 1.4, exitDepth: 1.04, floatResponse: 7,
  idleImmersion: 1.65, strokeImmersion: 1.53,
});

// Old recordings keep their original X-to-swim-faster controls.
let legacyReplay = false;
export function setLegacySwimmingReplay(value: boolean): void { legacyReplay = value; }
export function legacySwimmingReplay(): boolean { return legacyReplay; }

// Pre-paddle recordings submerge on the same frame whether mounted or on foot.
export const WATER_POLICY = 5;
export type WaterPolicy = 1 | 2 | 3 | 4 | typeof WATER_POLICY;
let boardPolicy: 0 | WaterPolicy = WATER_POLICY;
export function setPaddleboardReplayPolicy(value: 0 | WaterPolicy): void { boardPolicy = value; }
export function legacyPaddleboardReplay(): boolean { return boardPolicy === 0; }
export function originalPaddleboardReplay(): boolean { return boardPolicy === 1; }
export function deepWaterPhysics(): boolean { return boardPolicy >= 3; }
export function legacyShoreReplay(): boolean { return boardPolicy < 4; }
export function legacyWaterRailReplay(): boolean { return boardPolicy < 5; }

/** A slam always plunges. Fall speed scales the duration on either trajectory.
 * An ordinary water jump returning to the surface keeps its quick rebound. */
export function plungeSeconds(vy: number, slam: boolean, skateAir: boolean): number {
  if (slam) return 1.05;
  return 1.05 * THREE.MathUtils.smoothstep(-vy, skateAir ? 20 : 26, skateAir ? 34 : 40);
}

/** Depress the equilibrium briefly, then ease it back to the moving surface.
 * The usual buoyancy solver controls both descent and recovery. */
export function plungeDepth(remaining: number): number {
  return 1.25 * THREE.MathUtils.smoothstep(remaining, 0, .87);
}

/** Stick magnitude sets pace; digital input reaches full pace more gradually.
 * Exact exponential response makes held-direction ramp-up independent of FPS. */
export function stepSwimVelocity(velocity: THREE.Vector3, forward: Readonly<THREE.Vector3>,
  x: number, y: number, analog: boolean, dt: number, legacyFast = false, lateral?: Readonly<THREE.Vector3>): void {
  const length = Math.hypot(x, y);
  const topSpeed = legacyReplay && !legacyFast ? SWIMMING.speed : SWIMMING.fastSpeed;
  const scale = topSpeed / Math.max(1, length);
  // In mirrored travel zones the walking frame supplies the other perpendicular.
  const tx = (forward.x * y + (lateral?.x ?? -forward.z) * x) * scale;
  const tz = (forward.z * y + (lateral?.z ?? forward.x) * x) * scale;
  const previousSpeed = Math.hypot(velocity.x, velocity.z);
  const k = 1 - Math.exp(-(length > .05 ? SWIMMING.acceleration : SWIMMING.drag) * dt);
  velocity.x += (tx - velocity.x) * k;
  velocity.z += (tz - velocity.z) * k;
  velocity.y = 0;
  // Slow only the digital build-up, keeping the existing response when
  // steering or stopping. Releasing/reversing cannot inherit a held boost.
  const targetSpeed = Math.hypot(tx, tz);
  if (!analog && !legacyReplay && targetSpeed > previousSpeed) {
    const cap = previousSpeed + (targetSpeed - previousSpeed) *
      (1 - Math.exp(-SWIMMING.digitalAcceleration * dt));
    velocity.clampLength(0, cap);
  }
}

/** Critically damped surface buoyancy, stable through an airborne water entry. */
export function stepSwimBuoyancy(y: number, velocity: number, surface: number,
  immersion: number, dt: number): { y: number; velocity: number } {
  const target = surface - immersion, offset = y - target;
  const omega = SWIMMING.floatResponse, decay = Math.exp(-omega * dt);
  const impulse = velocity + omega * offset;
  return { y: target + (offset + impulse * dt) * decay,
    velocity: (velocity - omega * impulse * dt) * decay };
}
