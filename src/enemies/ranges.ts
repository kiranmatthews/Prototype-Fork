import type { EnemyKind } from './types';

// Sight, the end of the locked beam and the last centre of an orb share
// one measurement from the gun pivot. Wake only starts the actor's clock.
// The closest post still needs space to clear the muzzle and a dodge.
export const SHOT_CONE_COS=.75;
export const GUN = {
  min:8, max:32, inner:5.8, pivot:.61,
  gun:18, beam:20, tracking:78/60, lock:20/60, charge:34/60, laserCharge:56/60,
} as const;

export function fireReach(kind:EnemyKind,custom?:number):number {
  return custom===undefined ? (kind==='burst'?GUN.beam:GUN.gun) :
    Math.max(GUN.min,Math.min(GUN.max,custom));
}
