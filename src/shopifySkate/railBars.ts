import * as THREE from 'three';
import type {Level} from '../level';
import type {Rail} from '../rails';

/** A surface this close under a rail's line, in his metres, holds the rail up:
 * a ledge, a bench, a box or a wall top rather than a bar standing free. */
const HELD = .25;
/** ...looked for this far to either side of the line. */
const ASIDE = .15;
/** Shopify gives a freestanding rail a collider of its own, its tube, about
 * 0.13 of his metres deep. Anything deeper under the line is a block. */
const TUBE = .25;
/** Samples along a rail, at most, and the spacing they are taken at (his metres). */
const SAMPLES = 24, SPACING = .5;
/** A rail that stands free along at least this share of its length is a bar. */
const FREE = .7;

const DOWN = new THREE.Vector3(0, -1, 0);

/** Is the rail held up at `at`, with `px, pz` across it? */
function heldAt(level: Level, ray: THREE.Raycaster, at: THREE.Vector3, px: number, pz: number): boolean {
  const from = new THREE.Vector3();
  for (const aside of [-ASIDE, 0, ASIDE]) {
    from.set(at.x + px * aside, at.y + .5, at.z + pz * aside);
    ray.set(from, DOWN);
    const hits = ray.intersectObjects(level.parkSurfaces!.nearby(from.x, from.z), false);
    let top: number | null = null;
    for (const hit of hits) {
      if (!hit.face) continue;
      const below = at.y - hit.point.y, up = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y;
      if (top === null) {
        if (below < -.05) continue; // (over the line: an awning, a sign)
        if (below > HELD) break; // open under the line here
        if (up <= .3) continue;
        // To one side, a top under the line is a ledge or a seat; on the line, it may be the rail's own tube.
        if (aside !== 0) return true;
        top = below;
      } else if (up < -.3) {
        // The underside of what the line lies on: the tube's, or a block's.
        if (hit.point.y < at.y - top - TUBE) return true;
        break;
      }
    }
  }
  return false;
}

/** How far from a rail's line, across it, its own collider reaches: its tube
 * and the posts under it (his metres). */
const STAND = .5;

/** The engine's solids (`WorldSolids` surfaces) that are this rail's own
 * collider, its tube and the posts that hold it up: every corner of them
 * under its line and within `STAND` of it across. */
function standOf(level: Level, rail: Rail): {active?: () => boolean}[] {
  const found: {active?: () => boolean}[] = [];
  const reach = new THREE.Box3().setFromPoints(rail.points).expandByScalar(STAND), corner = new THREE.Vector3();
  reach.min.y = -Infinity;
  // The scenery sweep holds undersides and leaning faces; the side sweep, upright walls.
  for (const registry of [(level.carlisleScenery as any)?.solids, (level.meshSideCollisions as any)?.solids]) {
    for (const surface of registry?.surfaces ?? []) {
      if (!reach.containsBox(surface.bounds)) continue;
      const corners = surface.geometry.getAttribute('position') as THREE.BufferAttribute;
      let under = corners.count > 0;
      for (let i = 0; i < corners.count && under; i++) {
        const line = rail.closestXZ(corner.fromBufferAttribute(corners, i).applyMatrix4(surface.matrix));
        under = line.distXZ <= STAND && corner.y <= line.point.y + TUBE;
      }
      if (under) found.push(surface);
    }
  }
  return found;
}

/** Shopify's freestanding rails are bars BoneMan goes over on foot.
 *
 * The engine treats a rail as a bar only where it draws its own tube
 * (`Rail.bar`): on foot he vaults over a bar he runs at, hand to it, and a hop
 * that is not going to clear one becomes the same vault. Shopify draws its own
 * rails, so none of its rails was a bar. Running at one stopped him at it like
 * a kerb, and a hop that did not clear one carried him through it: his wall
 * probes miss its thin tube. A rail with nothing under it within 0.25 of his
 * metres, and no ledge, seat or box beside it, is now a bar while he is on
 * foot. Shopify gives the rail a collider, its tube and posts, where the
 * engine's bar has none; it stopped the vault part way over, so it lets him
 * through while he goes over that rail. On the board, Shopify's rails keep
 * the rules they had.
 * Returns how many rails stand free. */
export function standRailsFree(level: Level, rails: readonly Rail[], player: unknown): number {
  const p = player as any, ray = new THREE.Raycaster();
  ray.far = 3;
  let count = 0;
  for (const rail of rails) {
    if (rail.coping || rail.trip || !level.parkSurfaces) continue;
    const length = rail.totalLength, samples = Math.max(3, Math.min(SAMPLES, Math.ceil(length / SPACING)));
    let free = 0;
    for (let i = 0; i < samples; i++) {
      const t = length * (i + .5) / samples, at = rail.pointAt(t), tangent = rail.tangentAt(t);
      const across = Math.hypot(tangent.x, tangent.z);
      if (across < 1e-4) continue; // (an upright stretch has no line to cross)
      if (!heldAt(level, ray, at, tangent.z / across, -tangent.x / across)) free++;
    }
    if (free < samples * FREE) continue;
    count++;
    Object.defineProperty(rail, 'bar', {configurable: true,
      get: () => !rail.coping && !rail.trip && !p.freeSkate && !p.airFromSkate});
    for (const surface of standOf(level, rail)) {
      const active = surface.active;
      surface.active = () => p.railVault?.rail !== rail && (active ? active() : true);
    }
  }
  return count;
}
