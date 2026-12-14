import { MathUtils, type Object3D } from 'three';
import type { CustomComponent } from './level';

/** Upward metres per second before the held-Jump multiplier. On movers,
 * speed and amp always describe platform travel. */
export const DEFAULT_TRAMPOLINE_BOUNCE = 22;
export function trampolineBounce(c: CustomComponent): number {
  return c.bounce ?? (c.t === 'trampoline' ? c.speed ?? DEFAULT_TRAMPOLINE_BOUNCE : 0);
}

// Playback can start after the level has been built. Choose the original
// impulse at contact so a recorded chain still meets the same platforms.
export const TRAMPOLINE_POLICY = 5;
export type TrampolinePolicy = 1 | 2 | 3 | 4 | typeof TRAMPOLINE_POLICY;
let replayPolicy: 0 | TrampolinePolicy = TRAMPOLINE_POLICY;
export function setTrampolineReplayPolicy(policy: 0 | TrampolinePolicy): void { replayPolicy = policy; }
export function legacyTrampolineReplay(): boolean { return replayPolicy === 0; }
/** Older takes traversed faster and pulled up sooner after catching a lip from a bounce. */
export function legacySpringCatchReplay(): boolean { return replayPolicy < 5; }
/** A slam earns the same single boost as held Jump. Older takes needed the button. */
export function trampolineBoosted(jumpHeld: boolean, slam: boolean): boolean {
  return jumpHeld || (slam && replayPolicy >= 4);
}
export function trampolineLaunchSpeed(bounce: number, mesh?: Object3D): number {
  if (replayPolicy === 0) return mesh?.userData.trampolineLegacyBounce ?? bounce;
  if (replayPolicy === 1) return mesh?.userData.trampolineFirstConversion ?? bounce;
  return bounce;
}

export const NORMAL_FLIGHT = { vertical: 1, planar: 1, rounding: 0 };

/** The unboosted rating sets the tempo so holding Jump extends the flight.
 * Ease the short nets through the apex. Allow for that extra hang time
 * in the travel across the pad so the same inputs still reach the shelf. */
export function trampolineTiming(bounce: number, mesh?: Object3D) {
  const originalMarine = mesh?.userData.trampolineNetBounds && mesh.userData.trampolineFirstConversion === undefined;
  if (replayPolicy < 3 || originalMarine) return NORMAL_FLIGHT;
  const rounding = 1 - MathUtils.smoothstep(bounce, 24, 39);
  return { vertical: 1 - .24 * rounding, planar: 1 - .30 * rounding, rounding };
}

/** The rope opening measured inside Carlisle's asymmetric metal housing.
 * Rendering and contact classification share these deck-local limits. */
export function marineNetBounds(width: number, length: number): [number, number, number, number] {
  return [-width * .307, width * .357, -length * .365, length * .363];
}
/** Render-only weight contact. The collider and the movement controller keep
 * their authored support plane; no spring impulse is generated here. */
export interface TrampolineSurfacePresentation {
  /** Visual travel available under the rider at takeoff, in metres. */
  launchDip?(x: number, z: number, speed: number, slam?: boolean): number;
  press(x: number, z: number): void;
  weightOffset(x: number, z: number): number;
}
export const trampolineSurfacePresentations = new WeakMap<Object3D, TrampolineSurfacePresentation>();
