import type { Box3, Vector3 } from 'three';
import type { Level } from '../level';

export const ORB_RADIUS = .32;

type Cover = Pick<Level,'projectilePathBlocked'> & Partial<Pick<Level,'walls'|'crates'>>;
const axes = ['x','y','z'] as const;
const cuts = new Float64Array(8);

/** Closest approach to a box, including grazing a face, edge or corner.
 * The nearest feature changes only at crossings of the six face planes.
 * Between crossings the squared distance is a quadratic in travel time. */
export function sweptSphereHitsBox(a: Vector3, b: Vector3, box: Box3, radius: number): boolean {
  const {min,max} = box;
  let count = 1;
  cuts[0] = 0;
  for (const k of axes) {
    if (Math.max(a[k],b[k]) + radius < min[k] || Math.min(a[k],b[k]) - radius > max[k]) return false;
    const delta = b[k] - a[k];
    if (!delta) continue;
    for (let i = 0; i < 2; i++) {
      const at = ((i ? max[k] : min[k]) - a[k]) / delta;
      if (at <= 0 || at >= 1) continue;
      let j = count++;
      while (at < cuts[j-1]) {
        cuts[j] = cuts[j-1];
        j--;
      }
      cuts[j] = at;
    }
  }
  cuts[count] = 1;
  for (let i = 0; i < count; i++) {
    const start = cuts[i], end = cuts[i+1], mid = (start + end) * .5;
    if (start === end) continue;
    let speedSq = 0, along = 0, distanceSq = 0;
    for (const k of axes) {
      const v = b[k] - a[k], p = a[k] + v * mid;
      if (p >= min[k] && p <= max[k]) continue;
      const gap = a[k] - (p < min[k] ? min[k] : max[k]);
      speedSq += v*v;
      along += gap*v;
      distanceSq += gap*gap;
    }
    const t = speedSq ? Math.max(start, Math.min(end, -along/speedSq)) : start;
    if (distanceSq + t * (2*along + t*speedSq) <= radius*radius + 1e-10) return true;
  }
  return false;
}

/** Terrain keeps its normal ray test. A wall or surviving box can stop
 * the edge of a direct fireball even when its centre would slip past. */
export function orbPathBlocked(world: Cover, from: Vector3, to: Vector3): boolean {
  if (world.projectilePathBlocked(from,to)) return true;
  if (world.walls) for (const wall of world.walls) {
    if (sweptSphereHitsBox(from,to,wall,ORB_RADIUS)) return true;
  }
  if (world.crates) for (const c of world.crates) {
    if (c.alive && !c.pending && sweptSphereHitsBox(from,to,c.box,ORB_RADIUS)) return true;
  }
  return false;
}
