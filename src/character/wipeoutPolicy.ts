import type { BreakApartStyle } from './breakApart';

/** Presentation severity only: damage, movement and recovery remain
 * owned by the controller. Speed is the incoming impact, before rebound. */
export type WipeoutCause = 'balance' | 'wall' | 'trip' | 'rail' | 'landing' |
  'pvp' | 'contact' | 'pit' | 'water' | 'blast' | 'crush' | 'lightning' |
  // A boss's flick: the body is sent out of the play plane at the lens, whole.
  'flick' |
  // Turned to stone where he stood: the encounter draws the statue, and he is not drawn himself.
  'stone';

export function selectWipeoutStyle(
  cause: WipeoutCause, _impact: number, fatal: boolean,
): BreakApartStyle | null {
  // A recoverable crash always keeps its connected body, at every speed.
  // Only the fatal hazard routes may request the existing break-apart effects.
  if (!fatal) return null;
  if (cause === 'blast') return 'blast';
  if (cause === 'crush') return 'crush';
  return null;
}
