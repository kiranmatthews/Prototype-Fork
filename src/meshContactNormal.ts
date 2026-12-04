import type { Intersection, Object3D } from 'three';
import { Vector3 } from 'three';

/** A collision-world adapter can sample the wheel footprint at a real centre
 * hit. Only the normal changes. The hit still owns height, walls and edges. */
type BoardNormalSampler = (point: Vector3, face: Vector3, heading: Vector3) => Vector3;
export const boardNormalSamplers = new WeakMap<Object3D, BoardNormalSampler>();

/** Authored smooth ride normals are opt-in; architectural faces stay sharp.
 * Keep the original face orientation even when a DoubleSide ray flips the
 * interpolated normal, so a back face cannot become a rideable front. */
export function meshContactNormal(hit: Intersection, boardHeading?: Vector3): Vector3 {
  const face = hit.face!.normal;
  const sample = boardHeading && boardNormalSamplers.get(hit.object);
  if (sample && boardHeading)
    return sample(hit.point, face.clone().transformDirection(hit.object.matrixWorld), boardHeading);
  const normal = hit.object.userData.smoothCollision && hit.normal
    ? hit.normal.clone() : face.clone();
  if (normal.dot(face) < 0) normal.negate();
  return normal.transformDirection(hit.object.matrixWorld);
}
