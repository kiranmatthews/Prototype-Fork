import type { Vector3 } from 'three';
import type { Enemy } from '../level';
import { springStroke } from './spring';

/** A light landing compresses a press. A slam must actually be able to
 * break the target. The converted spring has its own rebound in Player. */
export function acceptsStomp(e: Enemy, slam: boolean): boolean {
  return slam ? e.slamKill : e.stompKill || e.kind === 'press';
}

/** The plumb line follows the actual pad under the centre of the shoes.
 * Neither the sole's extra overlap nor the early/late landing allowance
 * should paint an X in midair next to the target. A dangerous top screens
 * any lower pads. The support for the camera and lip carry is independent. */
export function enemySurfaceAt(enemies: readonly Enemy[], feet: Vector3, floor: number, slam: boolean, spin?: object): number | null | undefined {
  let height = floor;
  let landing: number | null | undefined;
  for (const e of enemies) {
    if (!e.alive && !e.shell) continue;
    const { min, max } = e.shell?.box ?? e.box;
    if (feet.x < min.x || feet.x > max.x || feet.z < min.z || feet.z > max.z ||
        max.y > feet.y + .0001 || max.y < height || max.y === floor) continue;
    if (!e.shell && (e.kind === 'turtle' || e.kind === 'orbit')) {
      const dx = feet.x - (min.x + max.x) / 2, dz = feet.z - (min.z + max.z) / 2;
      const radius = (max.x - min.x) / 2;
      if (dx * dx + dz * dz > radius * radius) continue;
    }
    // A fresh spin launches a converted shell. The stroke that first
    // made the spring can continue while the player bounces on it.
    const valid = e.shell ? !slam && (!spin || e.shell.lastSpin === spin) : acceptsStomp(e, slam);
    if (!valid && !e.touchHurt && !e.shell) continue;
    if (height === max.y && landing === null) continue;
    height = max.y;
    // The coil has a fixed physical lid and a finite visual stroke.
    landing = valid ? height + springStroke(e.shell?.bounceT) : null;
  }
  return landing;
}
