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

/** Fit the crawl across the treads carrying the knees and palms. Return
 * a visual offset from the collision foot and the normal of that incline.
 * A missing tread (a real drop) cannot pull the rider over the edge. */
export function crawlTreads(surfaces: ClamberSurfaces, pos: Vector3, yaw: number, up: Vector3): number {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const height = (reach: number) => {
    const y = tread(surfaces, pos.x + fx * reach, pos.z + fz * reach, pos.y, STAIR_RISE + .01);
    if (y === null || Math.abs(y - pos.y) < .045) return 0;
    return y - pos.y;
  };
  // The leading glove reaches past its plant before a rise. Start lifting
  // then, but only pitch down once the palms actually pass a lip. Leave
  // room for the trailing shoe as the knees come off the higher step.
  const knees = height(-.78);
  let palms = height(.76);
  if (!palms && knees <= 0) palms = Math.max(0, height(1.22));
  const grade = Math.max(-.55, Math.min(.55, (palms - knees) / 1.54));
  up.set(-fx * grade, 1, -fz * grade).normalize();
  // Uphill the chest has to lift before the centre crosses. Keep the
  // trailing knee clear while the rider gathers on the new tread.
  const chest = palms > 0 ? height(.22) - .22 * grade : -.08;
  const centreClearance = knees < 0 ? -.25 * knees : -.08;
  return Math.max(centreClearance, knees + .59 * grade, palms - .84 * grade, chest);
}
