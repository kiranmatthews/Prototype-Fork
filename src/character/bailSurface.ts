import { Raycaster, type Box3, type Intersection, type Object3D, type Vector3 } from 'three';

export interface BailSurface {
  y: number;
  normal: Vector3;
  mesh?: Object3D;
  crate?: { box: Box3; alive: boolean; pending?: boolean };
  lethal?: boolean;
  outOfBounds?: boolean;
  slippy?: boolean;
}

const ray = new Raycaster();
const hits: Intersection[] = [];

/** Check the finite collision surface at a proposed landing, including the
 * footprint of a crate or the edge of a curved deck. */
export function bailSurfaceHeight(floor: BailSurface, x: number, y: number, z: number): number {
  if (floor.lethal || floor.outOfBounds) return NaN;
  if (floor.crate) {
    const { box, alive, pending } = floor.crate;
    return alive && !pending && x >= box.min.x && x <= box.max.x && z >= box.min.z && z <= box.max.z &&
      Math.abs(box.max.y - y) <= .2 ? box.max.y : NaN;
  }
  if (!floor.mesh) return NaN;
  ray.ray.origin.set(x, y + .2, z);
  ray.ray.direction.set(0, -1, 0);
  ray.far = .4;
  hits.length = 0;
  ray.intersectObject(floor.mesh, false, hits);
  return hits.length ? hits[0].point.y : NaN;
}
