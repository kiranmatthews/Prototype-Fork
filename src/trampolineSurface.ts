import type { Object3D } from 'three';
import type { CustomComponent } from './level';

/** Upward metres per second before the held-Jump multiplier. On movers,
 * speed and amp always describe platform travel. */
export const DEFAULT_TRAMPOLINE_BOUNCE = 22;
export function trampolineBounce(c: CustomComponent): number {
  return c.bounce ?? (c.t === 'trampoline' ? c.speed ?? DEFAULT_TRAMPOLINE_BOUNCE : 0);
}

// Playback can start after the level has been built. Choose the original
// impulse at contact so a recorded chain still meets the same platforms.
let legacyReplay = false;
export function setLegacyTrampolineReplay(value: boolean): void { legacyReplay = value; }
export function legacyTrampolineReplay(): boolean { return legacyReplay; }

/** The rope opening measured inside Carlisle's asymmetric metal housing.
 * Rendering and contact classification share these deck-local limits. */
export function marineNetBounds(width: number, length: number): [number, number, number, number] {
  return [-width * .307, width * .357, -length * .365, length * .363];
}
/** Render-only weight contact. The collider and the movement controller keep
 * their authored support plane; no spring impulse is generated here. */
export interface TrampolineSurfacePresentation {
  press(x: number, z: number): void;
  weightOffset(x: number, z: number): number;
}
export const trampolineSurfacePresentations = new WeakMap<Object3D, TrampolineSurfacePresentation>();
