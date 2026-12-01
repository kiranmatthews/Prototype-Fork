import { Matrix4, Mesh, Raycaster, Vector3, type Box3, type Intersection, type Object3D } from 'three';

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

/** Footprint for skin clearance. A glove beyond a lip cannot lift the
 * whole rider onto the imaginary continuation of the controller's floor. */
export class BailSurfaceFootprint {
  private floor: BailSurface | null = null;
  private box: Box3 | null = null;
  private readonly inverse = new Matrix4();
  private readonly local = new Vector3();
  private planeOffset = 0;

  set(floor: BailSurface, root: Vector3): void {
    this.floor = floor;
    this.planeOffset = floor.normal.x * root.x + floor.normal.y * floor.y + floor.normal.z * root.z;
    this.box = null;
    if (floor.mesh instanceof Mesh && floor.mesh.geometry.type === 'BoxGeometry') {
      const mesh = floor.mesh;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      this.box = mesh.geometry.boundingBox;
      this.inverse.copy(mesh.matrixWorld).invert();
    }
  }

  readonly contains = (point: Vector3): boolean => {
    const floor = this.floor!;
    const y = (this.planeOffset - floor.normal.x * point.x - floor.normal.z * point.z) / floor.normal.y;
    if (this.box) {
      this.local.set(point.x, y, point.z).applyMatrix4(this.inverse);
      const lo = this.box.min, hi = this.box.max, pad = 1e-5;
      return this.local.x >= lo.x - pad && this.local.x <= hi.x + pad &&
        this.local.y >= lo.y - pad && this.local.y <= hi.y + pad &&
        this.local.z >= lo.z - pad && this.local.z <= hi.z + pad;
    }
    return Number.isFinite(bailSurfaceHeight(floor, point.x, y, point.z));
  };
}
