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
export const TRAMPOLINE_POLICY = 7;
export type TrampolinePolicy = 1 | 2 | 3 | 4 | 5 | 6 | typeof TRAMPOLINE_POLICY;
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

export const NORMAL_FLIGHT = { vertical: 1, planar: 1, rounding: 0, apex: 0, riseScale: 1 };
const APEX_BAND = .65;
const TALL_TRAMPOLINE_BOUNCE = 39;

/** Use the unboosted pad rating. Short springs and old recordings keep
 * their full skate momentum even when holding Jump adds height. */
export function limitsTrampolineBoardSpeed(bounce: number): boolean {
  return replayPolicy >= 7 && bounce >= TALL_TRAMPOLINE_BOUNCE;
}

/** Use the same speed band on both sides of the crest, including boosted launches. */
export function trampolineApexWeight(speed: number, launchSpeed: number): number {
  return 1 - MathUtils.smoothstep(Math.abs(speed), 0, APEX_BAND * launchSpeed);
}

/** Shorten the time spent moving nearly horizontally. Scaling the vertical
 * step for both gravity and travel preserves the height of the arc. */
export function trampolineVerticalRate(timing: typeof NORMAL_FLIGHT, speed: number, launchSpeed: number): number {
  if (!timing.apex) return timing.vertical;
  return timing.vertical / (1 - timing.apex * trampolineApexWeight(speed, launchSpeed));
}

/** The unboosted rating sets the tempo so holding Jump extends the flight.
 * Marine transfers keep their authored clocks, including the smaller skiffs. */
export function trampolineTiming(bounce: number, mesh?: Object3D) {
  const marine = mesh?.userData.trampolineNetBounds;
  if (replayPolicy < 3 || (marine && mesh?.userData.trampolineFirstConversion === undefined)) return NORMAL_FLIGHT;
  const rounding = 1 - MathUtils.smoothstep(bounce, 24, TALL_TRAMPOLINE_BOUNCE);
  const apex = replayPolicy >= 6 && !marine ? .4 * rounding : 0;
  // Smoothstep averages 1/2 over the band. Match the turn to this shorter
  // rise and spread the same horizontal reach evenly over the flight.
  const riseScale = 1 - .5 * APEX_BAND * apex;
  return { vertical: 1 - .24 * rounding, planar: (1 - .30 * rounding) / riseScale, rounding, apex, riseScale };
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
