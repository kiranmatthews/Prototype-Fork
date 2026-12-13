import {Box3, Raycaster, Vector3} from 'three';
import type {ClamberSurfaces} from './level';

// A lone obstacle above an ordinary step still needs a clamber. A run of
// repeated treads can use the whole ground-follow window in either direction.
export const FOOT_STEP = .56;
export const STAIR_RISE = .8;
const ray = new Raycaster(), down = new Vector3(0, -1, 0), normal = new Vector3();
const room = new Box3(), size = new Vector3(.22, 2.1, .22), centre = new Vector3();

function tread(surfaces: ClamberSurfaces, x: number, z: number, y: number, tolerance: number): number | null {
  ray.ray.origin.set(x, y + tolerance, z);
  ray.ray.direction.copy(down);
  ray.far = 2 * tolerance;
  for (const hit of ray.intersectObjects(surfaces.nearby(x, z, .25), false)) {
    const mesh = hit.object, data = mesh.userData;
    if (!hit.face || data.vert || data.lethal || data.outOfBounds || data.solidDynamic || data.parkSolid) continue;
    if (normal.copy(hit.face.normal).transformDirection(mesh.matrixWorld).y > .94) return hit.point.y;
  }
  return null;
}

/** Probe across a riser, low to high. Use contact geometry, so separate
 * boxes, joined stair meshes and oblique approaches work the same way. */
export function walkableRiser(surfaces: ClamberSurfaces, x: number, z: number,
  dx: number, dz: number, base: number, top?: number): boolean {
  const length = Math.hypot(dx, dz);
  if (length < 1e-5) return false;
  dx /= length; dz /= length;
  const at = (s: number, y: number, tolerance = .08) => tread(surfaces, x + dx * s, z + dz * s, y, tolerance);
  const landing = top === undefined ? at(.2, base + STAIR_RISE / 2, STAIR_RISE / 2) : at(.2, top);
  if (landing === null) return false;
  const rise = landing - base;
  if (rise <= .04 || rise > STAIR_RISE + .001) return false;
  room.setFromCenterAndSize(centre.set(x + dx * .2, landing + 1.06, z + dz * .2), size);
  if (surfaces.blocksBody(room, landing)) return false;
  if (rise <= FOOT_STEP + .001) return true;
  // Match one more rise on either side. The last tread is just as
  // walkable as the first. A shelf with a void behind it is not a flight.
  if (at(-.17, base) === null) return false;
  for (const run of [.62, 1.05, 1.55, 2.05]) {
    if (at(run, landing + rise, .11) !== null || at(-run, base - rise, .11) !== null) return true;
  }
  return false;
}
