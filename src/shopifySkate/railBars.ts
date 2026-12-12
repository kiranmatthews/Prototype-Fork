import * as THREE from 'three';
import type {Level} from '../level';
import type {Rail} from '../rails';
import {CONST, TUNING} from '../tuning';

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

/** The park's own meshes that are this rail's collider, as the engine's
 * rays see them: the faces of its tube and posts that the ground and ledge
 * probes read. Every corner they use lies under its line and within `STAND`
 * of it across. (A part shares its collider's corners and uses some of them.) */
function meshesOf(level: Level, rail: Rail): THREE.Mesh[] {
  const found: THREE.Mesh[] = [], seen = new Set<THREE.Mesh>(), corner = new THREE.Vector3();
  const length = rail.totalLength, spacing = Math.max(1, length / 16);
  for (let t = 0; t < length + spacing; t += spacing) {
    const at = rail.pointAt(Math.min(t, length));
    for (const mesh of level.parkSurfaces!.nearby(at.x, at.z, STAND + 1)) {
      if (seen.has(mesh)) continue;
      seen.add(mesh);
      if (mesh.userData.solidDynamic) continue;
      const corners = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, used = mesh.geometry.index;
      const count = used ? used.count : corners.count;
      let under = count > 0;
      for (let i = 0; i < count && under; i++) {
        corner.fromBufferAttribute(corners, used ? used.getX(i) : i).applyMatrix4(mesh.matrixWorld);
        const line = rail.closestXZ(corner);
        under = line.distXZ <= STAND && corner.y <= line.point.y + TUBE;
      }
      if (under) found.push(mesh);
    }
  }
  return found;
}

/** How high over his feet a freestanding Shopify rail is still gone over,
 * hand to it, in his metres. The engine stops at 1.15, a little over his
 * hips: its bars are built to that. Shopify's handrails are built for its own
 * rider and stand 1.5 m to 1.9 m over the ground for him. */
const HOP_REACH = 1.9;
/** Within this of a freestanding rail (his metres), the reach is his. */
const HOP_NEAR = 4;
/** Seconds after a vault over a rail that the camera still sees through it. */
const CLEAR_AFTER = .35;

/** Shopify's freestanding rails are bars BoneMan goes over, as the main
 * game's rails are.
 *
 * The engine treats a rail as a bar only where it draws its own tube
 * (`Rail.bar`): run at one, on foot or rolling on the board, and he vaults it,
 * hand to it, the deck in his other hand on the board; a hop on foot that is
 * not going to clear one becomes the same vault. Shopify draws its own rails,
 * so none of its rails was a bar. Running at one stopped him at it like a
 * kerb, and a hop that did not clear one carried him through it: his wall
 * probes miss its thin tube. A rail with nothing under it within 0.25 of his
 * metres, and no ledge, seat or box beside it, is now a bar, except to an
 * ollie, which keeps the rules it had. Shopify gives the rail a collider, its
 * tube and posts, where the engine's bar has none; it stopped the vault part
 * way over, and on the board stood him on the tube, so it lets him through
 * while he goes over that rail. Returns the rails that stand free. */
/** True when Shopify's own tube/post collider for `rail` must yield so BoneMan's
 * native bar moves (rail vault, skinny-rail tightrope walk, rail-wreck straddle
 * and ragdoll, grinding, and on-foot landing descent onto the bar top) own the
 * rail cleanly without double-collision. */
function railColliderYields(p: any, rail: Rail): boolean {
  if (!p) return false;
  if (
    p.railVault?.rail === rail ||
    p.tightropeRailRef === rail ||
    p.tightropeWreckRailRef === rail ||
    (p.isBailing && p.articulated?.rail === rail) ||
    (p.state === 'grind' && p.grindRail === rail)
  ) return true;
  if (!p.freeSkate && !p.airFromSkate && !p.grounded && p.state === 'air' && !p.isBailing && p.vVel <= 0.15) {
    const line = rail.closestXZ(p.pos);
    if (line.distXZ <= 0.55 && Math.max(p.pos.y, p.prevPos.y) >= line.point.y - 0.15) return true;
  }
  return false;
}

export function standRailsFree(level: Level, rails: readonly Rail[], player: unknown): Rail[] {
  const holder = player && typeof player === 'object' && 'current' in player ? player as {current: unknown} : null;
  const rider = () => (holder ? holder.current : player) as any;
  const ray = new THREE.Raycaster(), free: Rail[] = [];
  ray.far = 3;
  for (const rail of rails) {
    if (rail.coping || rail.trip || !level.parkSurfaces) continue;
    const length = rail.totalLength, samples = Math.max(3, Math.min(SAMPLES, Math.ceil(length / SPACING)));
    let open = 0;
    for (let i = 0; i < samples; i++) {
      const t = length * (i + .5) / samples, at = rail.pointAt(t), tangent = rail.tangentAt(t);
      const across = Math.hypot(tangent.x, tangent.z);
      if (across < 1e-4) continue; // (an upright stretch has no line to cross)
      if (!heldAt(level, ray, at, tangent.z / across, -tangent.x / across)) open++;
    }
    if (open < samples * FREE) continue;
    free.push(rail);
    Object.defineProperty(rail, 'bar', {configurable: true,
      get: () => {
        const p = rider();
        return !!p && !rail.coping && !rail.trip && !p.airFromSkate && (!p.freeSkate || p.grounded);
      }});
    for (const surface of standOf(level, rail)) {
      const active = surface.active;
      surface.active = () => !railColliderYields(rider(), rail) && (active ? active() : true);
    }
    // (on the board, the ground probe found the top of the tube under him part way over, and stood him on it)
    for (const mesh of meshesOf(level, rail)) {
      const own = mesh.raycast;
      mesh.raycast = function (this: THREE.Mesh, raycaster: THREE.Raycaster, hits: THREE.Intersection[]) {
        if (!railColliderYields(rider(), rail)) own.call(this, raycaster, hits);
      };
    }
  }
  return free;
}

/** Near a freestanding rail, a bar is gone over up to `HOP_REACH` over his
 * feet for the engine's step: the engine reads the reach from
 * `TUNING.tripMaxHeight`, which is given back after the step. The engine also
 * reads it to tell a fall forward over something low from a fall back off
 * something high; those falls keep its own height.
 *
 * On the ground the engine looks for rails in his way only as high as his
 * hitbox, 0.94 of his metres, and 0.3 over it: anything higher it takes for a
 * rail overhead, to walk under. Shopify's handrails stand higher than that for
 * him, at his chest, so he ran through them. Near a freestanding rail it looks
 * as high as he reaches. */
export class RailHops {
  private rails: Rail[] = [];
  private kept: number | null = null;
  private readonly at = new THREE.Vector3();
  private clearT = 0;

  constructor(private readonly player: unknown) {
    const p = player as any;
    for (const name of ['wallSmack', 'railWipeout']) {
      const own = p[name];
      if (typeof own !== 'function') continue;
      p[name] = (...args: unknown[]) => {
        if (this.kept === null) return own.apply(p, args);
        const reach = TUNING.tripMaxHeight;
        (TUNING as {tripMaxHeight: number}).tripMaxHeight = this.kept;
        try { return own.apply(p, args); } finally { (TUNING as {tripMaxHeight: number}).tripMaxHeight = reach; }
      };
    }
    const block = p.railBlock;
    if (typeof block === 'function') {
      // (railBlock's body column is the hitbox's height and 0.3 over it)
      const column = (HOP_REACH - .3) / 2;
      p.railBlock = (...args: unknown[]) => {
        const half = p.hitboxHalf;
        if (this.kept === null || !half || half.y >= column) return block.apply(p, args);
        const own = half.y;
        half.y = column;
        try { return block.apply(p, args); } finally { half.y = own; }
      };
    }
  }

  load(rails: Rail[]): void { this.rails = rails; }
  restart(): void { this.clearT = 0; this.kept = null; }

  beforeStep(): void {
    const p = this.player as any;
    this.kept = null;
    if (p.isBailing || p.state === 'grind' || p.tightropeWalking || p.tightropeWreckActive || TUNING.tripMaxHeight >= HOP_REACH) return;
    this.at.copy(p.pos);
    for (const rail of this.rails) {
      const line = rail.closestXZ(this.at);
      if (line.distXZ > HOP_NEAR || line.point.y < this.at.y - .3 || line.point.y > this.at.y + HOP_REACH + 2) continue;
      this.kept = TUNING.tripMaxHeight;
      (TUNING as {tripMaxHeight: number}).tripMaxHeight = HOP_REACH;
      return;
    }
  }

  afterStep(): void {
    const p = this.player as any;
    const vault = p.railVault;
    const activeRail = (vault && this.rails.includes(vault.rail)) ||
      (p.tightropeRailRef && this.rails.includes(p.tightropeRailRef)) ||
      (p.tightropeWreckRailRef && this.rails.includes(p.tightropeWreckRailRef)) ||
      (p.isBailing && p.articulated?.rail && this.rails.includes(p.articulated.rail));
    this.clearT = activeRail ? CLEAR_AFTER : Math.max(0, this.clearT - CONST.fixedStep);
    if (this.kept === null) return;
    (TUNING as {tripMaxHeight: number}).tripMaxHeight = this.kept;
    this.kept = null;
  }

  /** He is going over or balancing on a freestanding rail, or has just left one. */
  get clear(): boolean { return this.clearT > 0; }
}
