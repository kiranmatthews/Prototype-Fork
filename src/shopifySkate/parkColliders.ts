import * as THREE from 'three';
import {ExtendedTriangle, MeshBVH} from 'three-mesh-bvh';
import {ConvexGeometry} from 'three/examples/jsm/geometries/ConvexGeometry.js';

/** A park face whose normal rises by this much or less is a wall or a ceiling,
 * never ground. The archive draws its own line between a wall and ground at
 * the same tilt. A measured transition keeps the vert rules: it is ridden all
 * the way up to vertical. */
export const PARK_WALL_NORMAL_Y = .2;

/** Both park loaders fall back to the Rapier handle for an unnamed piece. */
export function unnamedStaticCollider(mesh: THREE.Object3D): boolean {
  return !mesh.userData.solidDynamic && mesh.name.startsWith('Shopify collider ');
}

export interface ParkColliderShape {
  vertices?: ArrayLike<number> | null;
  indices?: ArrayLike<number> | null;
  halfExtents?: {x: number; y: number; z: number};
  radius?: number;
  halfHeight?: number;
}

/** One Rapier collider shape as triangles whose normals face out of the solid.
 * The archive bakes each placed instance into its collider. A mirrored
 * instance keeps the index order of its unmirrored source, which turns every
 * face inside out: Rapier does not mind, a foot ray reads a floor as a ceiling. */
export function parkColliderGeometry(shape: ParkColliderShape, mirrored = false): THREE.BufferGeometry | null {
  if (shape.vertices?.length && shape.indices?.length) {
    const indices = new Uint32Array(shape.indices);
    if (mirrored) for (let i = 0; i + 2 < indices.length; i += 3) {
      const b = indices[i + 1]; indices[i + 1] = indices[i + 2]; indices[i + 2] = b;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(shape.vertices), 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    return geometry;
  }
  if (shape.vertices && shape.vertices.length >= 12) {
    // A convex collider carries its corners and no faces.
    const points: THREE.Vector3[] = [];
    for (let i = 0; i + 2 < shape.vertices.length; i += 3)
      points.push(new THREE.Vector3(shape.vertices[i], shape.vertices[i + 1], shape.vertices[i + 2]));
    let hull: THREE.BufferGeometry;
    try { hull = new ConvexGeometry(points); } catch { return null; }
    const position = hull.getAttribute('position');
    if (!position || position.count < 3) { hull.dispose(); return null; }
    // The rest of the import welds and splits faces by index.
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setIndex(Array.from({length: position.count}, (_, i) => i));
    geometry.computeVertexNormals();
    return geometry;
  }
  if (shape.halfExtents) {
    const h = shape.halfExtents;
    return new THREE.BoxGeometry(h.x * 2, h.y * 2, h.z * 2);
  }
  if (shape.radius && shape.halfHeight) return new THREE.CylinderGeometry(shape.radius, shape.radius, shape.halfHeight * 2, 24);
  if (shape.radius) return new THREE.SphereGeometry(shape.radius, 16, 12);
  return null;
}

/** The collision mesh BoneMan stands on and is stopped by. It is never drawn. */
export function parkColliderMesh(geometry: THREE.BufferGeometry, name: string, moving = false): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({side: THREE.DoubleSide}));
  mesh.name = name;
  mesh.userData = {authoredGround: true, solidSides: true, smoothCollision: true, vert: false, edgeGrinding: false,
    solidDynamic: moving};
  return mesh;
}

/** Ask a park mesh about a ray only where the ray reaches the mesh's box.
 * The engine offers every ground ray to every mesh of the park, several times
 * a step, and three-mesh-bvh inverts a mesh's matrix before it looks at its
 * tree. Most colliders are small and nowhere near the ray. A hit lies on a
 * triangle, and so inside the box of the mesh's own triangles: a ray that
 * misses the box has no hit, and the answers are unchanged. The box of a
 * moving collider follows it; a fixed one is measured where it stands. */
export function boundParkRaycast(mesh: THREE.Mesh): void {
  const exact = mesh.raycast, own = new THREE.Box3(), box = new THREE.Box3(), placed = new THREE.Matrix4();
  const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.index, corner = new THREE.Vector3();
  // A part shares its collider's corners. Its box is that of the ones it uses.
  if (index) for (let i = 0; i < index.count; i++) own.expandByPoint(corner.fromBufferAttribute(position, index.getX(i)));
  else own.setFromBufferAttribute(position as THREE.BufferAttribute);
  const moving = mesh.userData.solidDynamic === true;
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0, z0 = 0, z1 = 0;
  const place = () => {
    placed.copy(mesh.matrixWorld);
    // Wider by a hair, so that rounding can keep a mesh and never drop one.
    box.copy(own).applyMatrix4(placed).expandByScalar(1e-4);
    ({x: x0, y: y0, z: z0} = box.min); ({x: x1, y: y1, z: z1} = box.max);
  };
  place();
  mesh.raycast = function (this: THREE.Mesh, raycaster: THREE.Raycaster, hits: THREE.Intersection[]) {
    if (moving && !placed.equals(this.matrixWorld)) place();
    const {origin, direction} = raycaster.ray;
    let from = raycaster.near, to = raycaster.far;
    if (direction.x === 0) { if (origin.x < x0 || origin.x > x1) return; }
    else {
      const a = (x0 - origin.x) / direction.x, b = (x1 - origin.x) / direction.x;
      from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
    }
    if (direction.z === 0) { if (origin.z < z0 || origin.z > z1) return; }
    else {
      const a = (z0 - origin.z) / direction.z, b = (z1 - origin.z) / direction.z;
      from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
    }
    if (direction.y === 0) { if (origin.y < y0 || origin.y > y1) return; }
    else {
      const a = (y0 - origin.y) / direction.y, b = (y1 - origin.y) / direction.y;
      from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
    }
    if (from > to) return;
    exact.call(this, raycaster, hits);
  };
}

/** One imported collider and the meshes BoneMan's engine reads it through:
 * what is left of the collider's own mesh, then any measured transition. */
export interface ParkCollider { moving: boolean; parts: THREE.Mesh[] }

/** Faces the body is swept against and never stands on. */
export interface ParkSolids {
  /** Leaning walls. Each mesh is turned so that its faces stand upright in
   * the mesh's own frame, which is how the engine's side sweep knows a wall. */
  walls: THREE.Mesh[];
  /** Undersides, overhangs and the leaning faces of shapes too broken up to
   * be a wall, for the engine's scenery sweep. */
  scenery: THREE.Mesh[];
}

/** The engine's side sweep takes a face whose normal is this level in the
 * mesh's own frame. A wall mesh is built to a tighter figure. */
const UPRIGHT = .01, UPRIGHT_BUILT = .004;
/** Faces of one collider that lean the same way are a wall once they cover
 * this much, in square metres. A statue, a cable or a propeller leans a
 * hundred ways at once and is swept as scenery. */
const WALL_AREA = 1.5;
/** The body the engine sweeps, measured from the feet. Its side sweep is an
 * upright line this tall with this much room around it, and it lets a face
 * pass whose top is no more than the sole clearance above the feet. Its
 * scenery sweep is a ball, and it lets a contact pass whose normal rises
 * more steeply than the last figure. tools/test-shopify-collision.mjs holds
 * these to the engine's own. */
export const PARK_BODY = {height: .92, side: .5, ball: .52, ballCentre: .58, soleClearance: .25, groundNormalY: .65};
/** A body on the slope of a transition reaches this far from where its wheels
 * touch. Faces inside that reach keep the contact rules tuned for the
 * transition. */
const TRANSITION_REACH = 1.15;
/** Flatter ground than this keeps the whole body above it. On a steeper
 * slope the body also reaches the faces that lie under the slope ahead. */
export const PARK_SLOPE_NORMAL_Y = .9;
const SLOPE_NORMAL_Y = PARK_SLOPE_NORMAL_Y;
/** A face no wider than this is judged where its middle is. A wider one is
 * judged towards each corner and each edge as well. */
const SMALL_FACE = .5;
/** Each collider is welded to the first figure. Two floors of one collider
 * meet where a corner of one lies as close as the second to an edge of the
 * other. */
const WELD = .001, SEAM = .002;
/** The engine follows the ground down this far across a rim between two
 * meshes, and a rider crosses no more than the gap in one step. Decks that
 * are further apart, or level to within the drop, can share a mesh. */
const RIM_DROP = .25, RIM_GAP = .8;
/** A floor smaller than this, in square metres, holds no rider. It is kept
 * apart from the decks it sits above or below and not from other scraps. */
const DECK_AREA = .25;

const FLOOR = 1, WALL = 2, CEILING = 3;
const UP = new THREE.Vector3(0, 1, 0);

/** A search tree over triangles given as nine numbers each. */
export function searchTree(points: number[]): MeshBVH | null {
  if (!points.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(Array.from({length: points.length / 3}, (_, i) => i));
  return new MeshBVH(geometry);
}

/** How high a set of triangles reaches in each half-metre column of the
 * world. It rules a place out before an exact search. */
class Columns {
  private readonly low: Float32Array; private readonly high: Float32Array;
  private readonly size: number;
  private readonly x: number; private readonly z: number;
  private readonly nx: number; private readonly nz: number;

  constructor(points: number[]) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i], z = points[i + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    // Wider columns where half a metre would need more than a few megabytes.
    let size = .5;
    const across = (from: number, to: number) => Math.floor((to - from) / size) + 1;
    while (across(x0, x1) * across(z0, z1) > 2 ** 21) size *= 1.5;
    this.size = size; this.x = x0; this.z = z0; this.nx = across(x0, x1); this.nz = across(z0, z1);
    this.low = new Float32Array(this.nx * this.nz).fill(Infinity);
    this.high = new Float32Array(this.nx * this.nz).fill(-Infinity);
    for (let i = 0; i < points.length; i += 9)
      this.mark(points[i], points[i + 1], points[i + 2], points[i + 3], points[i + 4], points[i + 5], points[i + 6], points[i + 7], points[i + 8]);
  }

  private mark(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number): void {
    const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
    if (x1 - x0 > this.size || z1 - z0 > this.size) {
      // Halve the longest side until each piece fits a column.
      const ab = (bx - ax) ** 2 + (bz - az) ** 2, bc = (cx - bx) ** 2 + (cz - bz) ** 2, ca = (ax - cx) ** 2 + (az - cz) ** 2;
      if (ab >= bc && ab >= ca) {
        const x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2;
        this.mark(ax, ay, az, x, y, z, cx, cy, cz); this.mark(x, y, z, bx, by, bz, cx, cy, cz);
      } else if (bc >= ca) {
        const x = (bx + cx) / 2, y = (by + cy) / 2, z = (bz + cz) / 2;
        this.mark(ax, ay, az, bx, by, bz, x, y, z); this.mark(ax, ay, az, x, y, z, cx, cy, cz);
      } else {
        const x = (cx + ax) / 2, y = (cy + ay) / 2, z = (cz + az) / 2;
        this.mark(ax, ay, az, bx, by, bz, x, y, z); this.mark(x, y, z, bx, by, bz, cx, cy, cz);
      }
      return;
    }
    const y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
    const i1 = this.column(x1, this.x, this.nx), k1 = this.column(z1, this.z, this.nz);
    for (let k = this.column(z0, this.z, this.nz); k <= k1; k++) for (let i = this.column(x0, this.x, this.nx); i <= i1; i++) {
      const at = k * this.nx + i;
      if (y0 < this.low[at]) this.low[at] = y0;
      if (y1 > this.high[at]) this.high[at] = y1;
    }
  }

  private column(at: number, from: number, count: number): number {
    const column = Math.floor((at - from) / this.size);
    return column < 0 ? 0 : column >= count ? count - 1 : column;
  }

  /** Could one of the triangles reach into this box? */
  touches(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    const {size, nx, nz, low, high} = this;
    if (x1 < this.x || z1 < this.z || x0 > this.x + nx * size || z0 > this.z + nz * size) return false;
    const i0 = this.column(x0, this.x, nx), i1 = this.column(x1, this.x, nx), k1 = this.column(z1, this.z, nz);
    for (let k = this.column(z0, this.z, nz); k <= k1; k++) for (let at = k * nx + i0; at <= k * nx + i1; at++)
      if (low[at] <= y1 && high[at] >= y0) return true;
    return false;
  }
}

/** The smallest power of two that leaves a table of this many entries half empty. */
const tableSize = (entries: number): number => { let size = 16; while (size < entries * 2) size *= 2; return size; };

/** The faces of one fixed collider mesh, in the world. */
interface Faces {
  collider: ParkCollider; mesh: THREE.Mesh;
  world: Float64Array; corners: ArrayLike<number>;
  kind: Uint8Array; normals: Float32Array; areas: Float32Array;
  /** How far apart in height its floors are. */
  span: number;
  /** For each floor, another floor of its deck, up to the deck's root; and
   * the floor edges no second floor shares, as corner, corner, floor. */
  deck: Int32Array | null; open: number[];
}

/** The decks one mesh holds, and those of them wide enough to ride. */
interface Level { wide: Deck[]; decks: Deck[] }

interface Deck { root: number; area: number; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; faces: number[] }

/** Sort the faces of every fixed collider by what they are to a body.
 *
 * BoneMan's engine stands on a mesh's faces and is stopped by the ones that
 * are upright in the mesh's own frame. An imported collider is one mesh, so a
 * wall that leans, an overhang and the underside of a deck stopped nothing,
 * a face a few degrees off vertical was ground to stand on, and a step down a
 * ledge inside one collider was followed as a seam: the body was put down
 * beside the ledge's wall and pushed back under the deck it had just left.
 *
 * Decks of one collider with a ledge between them become separate meshes, so
 * the engine sees the rim. Leaning walls and undersides leave the ground
 * meshes and are returned for the engine's side sweep and scenery sweep. The
 * park keeps every triangle it had: `parts` grows, nothing is dropped.
 *
 * Moving colliders, measured transitions and the faces within a body's reach
 * of a transition are left exactly as they were imported. */
export function sortParkFaces(colliders: Iterable<ParkCollider>): ParkSolids {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), normal = new THREE.Vector3();
  const face = new THREE.Triangle(a, b, c);
  const read = (source: ArrayLike<number>, ia: number, ib: number, ic: number) => {
    a.fromArray(source, ia * 3); b.fromArray(source, ib * 3); c.fromArray(source, ic * 3);
  };

  // Every fixed face in the world, and what a board already rides: the
  // slopes of the measured transitions and every slope wide enough to hold a
  // rider.
  const parts: Faces[] = [];
  const transitionPoints: number[] = [], slopePoints: number[] = [];
  for (const collider of colliders) if (!collider.moving) for (const mesh of collider.parts) {
    const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.index!;
    const local = position.array as ArrayLike<number>, corners = index.array as ArrayLike<number>, m = mesh.matrixWorld.elements;
    const points = position.count, count = index.count / 3, world = new Float64Array(points * 3);
    for (let i = 0; i < points * 3; i += 3) {
      const x = local[i], y = local[i + 1], z = local[i + 2];
      world[i] = m[0] * x + m[4] * y + m[8] * z + m[12];
      world[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      world[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
    const vert = mesh.userData.vert === true;
    const kind = new Uint8Array(vert ? 0 : count), normals = new Float32Array(vert ? 0 : count * 3), areas = new Float32Array(vert ? 0 : count);
    let floors = 0, sloped = false, low = Infinity, high = -Infinity;
    for (let t = 0; t < count; t++) {
      const ia = corners[t * 3] * 3, ib = corners[t * 3 + 1] * 3, ic = corners[t * 3 + 2] * 3;
      const ux = world[ib] - world[ia], uy = world[ib + 1] - world[ia + 1], uz = world[ib + 2] - world[ia + 2];
      const vx = world[ic] - world[ia], vy = world[ic + 1] - world[ia + 1], vz = world[ic + 2] - world[ia + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, length = Math.sqrt(x * x + y * y + z * z);
      if (length < 2e-8) continue;
      if (vert) {
        // A transition keeps the gentle ground that leads to its slopes.
        // The body stands over that as it does over a floor.
        if (y <= SLOPE_NORMAL_Y * length)
          transitionPoints.push(world[ia], world[ia + 1], world[ia + 2], world[ib], world[ib + 1], world[ib + 2], world[ic], world[ic + 1], world[ic + 2]);
        continue;
      }
      normals[t * 3] = x / length; normals[t * 3 + 1] = y / length; normals[t * 3 + 2] = z / length;
      areas[t] = length / 2;
      if (y <= PARK_WALL_NORMAL_Y * length) continue;
      kind[t] = FLOOR; floors++;
      if (y <= SLOPE_NORMAL_Y * length) sloped = true;
      low = Math.min(low, world[ia + 1], world[ib + 1], world[ic + 1]); high = Math.max(high, world[ia + 1], world[ib + 1], world[ic + 1]);
    }
    if (vert) continue;
    const part: Faces = {collider, mesh, world, corners, kind, normals, areas, span: high - low, deck: null, open: []};
    parts.push(part);
    if (!floors) continue;
    // Floors that share an edge are one deck.
    const spread = new Float32Array(count);
    if (floors > 1 && (sloped || part.span > RIM_DROP)) {
      const deck = part.deck = new Int32Array(count).fill(-1);
      const root = (t: number): number => { while (deck[t] !== t) t = deck[t] = deck[deck[t]]; return t; };
      // Corners at the same place are one corner.
      const ox = world[0], oy = world[1], oz = world[2];
      const id = new Int32Array(points).fill(-1), qx = new Int32Array(points), qy = new Int32Array(points), qz = new Int32Array(points);
      const placeMask = tableSize(floors * 3) - 1, places = new Int32Array(placeMask + 1);
      const weld = (i: number): number => {
        if (id[i] >= 0) return id[i];
        const x = Math.round((world[i * 3] - ox) / WELD), y = Math.round((world[i * 3 + 1] - oy) / WELD), z = Math.round((world[i * 3 + 2] - oz) / WELD);
        for (let slot = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & placeMask; ; slot = (slot + 1) & placeMask) {
          const j = places[slot] - 1;
          if (j < 0) { places[slot] = i + 1; qx[i] = x; qy[i] = y; qz[i] = z; return id[i] = i; }
          if (qx[j] === x && qy[j] === y && qz[j] === z) return id[i] = j;
        }
      };
      // Each edge, the first floor found on it, and whether a second shares it.
      const edgeMask = tableSize(floors * 3) - 1;
      const from = new Int32Array(edgeMask + 1), to = new Int32Array(edgeMask + 1), owner = new Int32Array(edgeMask + 1), shared = new Uint8Array(edgeMask + 1);
      for (let t = 0; t < count; t++) {
        if (kind[t] !== FLOOR) continue;
        deck[t] = t;
        for (let e = 0; e < 3; e++) {
          let p = weld(corners[t * 3 + e]), q = weld(corners[t * 3 + (e + 1) % 3]);
          if (p === q) continue;
          if (p > q) { const swap = p; p = q; q = swap; }
          for (let slot = (Math.imul(p, 73856093) ^ Math.imul(q, 19349663)) & edgeMask; ; slot = (slot + 1) & edgeMask) {
            if (!from[slot]) { from[slot] = p + 1; to[slot] = q; owner[slot] = t; break; }
            if (from[slot] === p + 1 && to[slot] === q) {
              const s = root(owner[slot]), r = root(t);
              if (s !== r) deck[s] = r;
              shared[slot] = 1;
              break;
            }
          }
        }
      }
      for (let slot = 0; slot <= edgeMask; slot++) if (from[slot] && !shared[slot]) part.open.push(from[slot] - 1, to[slot], owner[slot]);
      for (let t = 0; t < count; t++) if (kind[t] === FLOOR) spread[root(t)] += areas[t];
      for (let t = 0; t < count; t++) if (kind[t] === FLOOR) spread[t] = spread[root(t)];
    } else for (let t = 0; t < count; t++) if (kind[t] === FLOOR) spread[t] = floors > 1 ? DECK_AREA : areas[t];
    if (sloped) for (let t = 0; t < count; t++) {
      if (kind[t] !== FLOOR || normals[t * 3 + 1] > SLOPE_NORMAL_Y || spread[t] < DECK_AREA) continue;
      const ia = corners[t * 3] * 3, ib = corners[t * 3 + 1] * 3, ic = corners[t * 3 + 2] * 3;
      slopePoints.push(world[ia], world[ia + 1], world[ia + 2], world[ib], world[ib + 1], world[ib + 2], world[ic], world[ic + 1], world[ic + 2]);
    }
  }
  const transitions = searchTree(transitionPoints), slopes = searchTree(slopePoints);
  const transitionColumns = transitions && new Columns(transitionPoints), slopeColumns = slopes && new Columns(slopePoints);

  const probe = new ExtendedTriangle(), reach = new THREE.Box3(), point = new THREE.Vector3(), nearest = new THREE.Vector3();
  const samples = Array.from({length: 7}, () => new THREE.Vector3());
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const feet = new THREE.Vector3(), middle = new THREE.Vector3();
  const stood = new THREE.Vector3();
  let outer = 0, close = false, within = 0;
  /** Is a transition within reach of `point`, or at least within `outer` of it? */
  const aroundPoint = {
    intersectsBounds: (bounds: THREE.Box3) => bounds.distanceToPoint(point) <= outer,
    intersectsTriangle: (other: ExtendedTriangle) => {
      const distance = other.closestPointToPoint(point, nearest).distanceTo(point);
      if (distance <= outer) close = true;
      return distance <= TRANSITION_REACH;
    },
  };
  /** The slope nearest `feet`, no further off than `within`. */
  const nearestSlope = {
    intersectsBounds: (bounds: THREE.Box3) => bounds.distanceToPoint(feet) < within,
    intersectsTriangle: (slope: ExtendedTriangle) => {
      const distance = slope.closestPointToPoint(feet, nearest).distanceTo(feet);
      if (distance < within) { within = distance; stood.copy(nearest); }
      return false;
    },
  };
  const besideTransition = {
    intersectsBounds: (bounds: THREE.Box3) => bounds.intersectsBox(reach),
    intersectsTriangle: (other: ExtendedTriangle) => other.distanceToTriangle(probe) <= TRANSITION_REACH,
  };
  const BEHIND = [.15, .3, .45];
  /** The engine sweeps the body against both sides of a face. Would a body
   * on ridden ground meet the face in `a`, `b`, `c` from behind, through that
   * ground? Such a face keeps the contact it was imported with. */
  const ridden = (ceiling: boolean): boolean => {
    const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
    const z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z);
    samples[0].copy(a).add(b).add(c).multiplyScalar(1 / 3);
    if (transitionColumns?.touches(x0 - TRANSITION_REACH, y0 - TRANSITION_REACH, z0 - TRANSITION_REACH,
      x1 + TRANSITION_REACH, y1 + TRANSITION_REACH, z1 + TRANSITION_REACH)) {
      // The middle of the face settles most of them.
      point.copy(samples[0]);
      outer = TRANSITION_REACH + Math.sqrt(Math.max(point.distanceToSquared(a), point.distanceToSquared(b), point.distanceToSquared(c)));
      close = false;
      if (transitions!.shapecast(aroundPoint)) return true;
      if (close) {
        reach.min.set(x0 - TRANSITION_REACH, y0 - TRANSITION_REACH, z0 - TRANSITION_REACH);
        reach.max.set(x1 + TRANSITION_REACH, y1 + TRANSITION_REACH, z1 + TRANSITION_REACH);
        probe.a.copy(a); probe.b.copy(b); probe.c.copy(c); probe.needsUpdate = true;
        if (transitions!.shapecast(besideTransition)) return true;
      }
    }
    if (!slopeColumns) return false;
    // Where the feet of a body touching this face could be.
    const side = ceiling ? PARK_BODY.ball : PARK_BODY.side;
    const top = ceiling ? y1 - PARK_BODY.ballCentre + PARK_BODY.ball : y1 - PARK_BODY.soleClearance;
    const bottom = y0 - (ceiling ? PARK_BODY.ballCentre + PARK_BODY.ball : PARK_BODY.height);
    if (top <= bottom || !slopeColumns.touches(x0 - side, bottom, z0 - side, x1 + side, top, z1 + side)) return false;
    let count = 1;
    if (Math.max(x1 - x0, y1 - y0, z1 - z0) > SMALL_FACE) {
      samples[1].copy(samples[0]).lerp(a, .85); samples[2].copy(samples[0]).lerp(b, .85); samples[3].copy(samples[0]).lerp(c, .85);
      samples[4].copy(a).add(b).multiplyScalar(.5).lerp(samples[0], .15);
      samples[5].copy(b).add(c).multiplyScalar(.5).lerp(samples[0], .15);
      samples[6].copy(c).add(a).multiplyScalar(.5).lerp(samples[0], .15);
      count = 7;
    }
    if (ceiling) {
      // A rider on a slope stands with the body's ball against the hill.
      for (let i = 0; i < count; i++) {
        const at = samples[i], ball = PARK_BODY.ball;
        feet.copy(at).y -= PARK_BODY.ballCentre;
        if (!slopeColumns.touches(feet.x - ball, feet.y - ball, feet.z - ball, feet.x + ball, feet.y + ball, feet.z + ball)) continue;
        within = ball + 1e-6;
        slopes!.shapecast(nearestSlope);
        if (within > ball) continue;
        middle.copy(stood).sub(at).y += PARK_BODY.ballCentre;
        if (middle.dot(normal) < -.001 && middle.y <= PARK_BODY.groundNormalY * middle.length()) return true;
      }
      return false;
    }
    // A rider climbing towards the back of a wall has it beside the feet
    // before reaching its top.
    const flat = Math.hypot(normal.x, normal.z);
    for (let i = 0; i < count; i++) {
      const at = samples[i], far = top - (at.y - PARK_BODY.height);
      if (far <= 0) continue;
      for (const behind of BEHIND) {
        ray.origin.set(at.x - normal.x / flat * behind, top, at.z - normal.z / flat * behind);
        if (!slopeColumns.touches(ray.origin.x, top - far, ray.origin.z, ray.origin.x, top, ray.origin.z)) continue;
        if (slopes!.raycastFirst(ray, THREE.DoubleSide, 0, far)) return true;
      }
    }
    return false;
  };

  const solids: ParkSolids = {walls: [], scenery: []};
  const line = new THREE.Line3(), closest = new THREE.Vector3(), corner = new THREE.Vector3(), centre = new THREE.Vector3(), own = new THREE.Vector3();
  for (const {collider, mesh: part, world, corners, kind, normals, areas, span, deck, open} of parts) {
    const geometry = part.geometry, local = geometry.getAttribute('position').array as ArrayLike<number>;
    const count = corners.length / 3, frame = part.matrixWorld.elements;
    let moved = 0;
    for (let t = 0; t < count; t++) {
      if (kind[t] === FLOOR || !areas[t]) continue;
      normal.fromArray(normals, t * 3);
      const ia = corners[t * 3], ib = corners[t * 3 + 1], ic = corners[t * 3 + 2];
      // The engine's side sweep already stops the body at a face that is
      // upright in the mesh's own frame, and its foot ray already refuses
      // one that does not lean back. Where the frame leaves it close, the
      // face is measured exactly as the engine measures it.
      if (normal.y <= UPRIGHT) {
        let ownY = Math.abs(normal.x * frame[4] + normal.y * frame[5] + normal.z * frame[6]);
        if (Math.abs(ownY - UPRIGHT) < .002) { read(local, ia, ib, ic); ownY = face.getArea() < 1e-8 ? 1 : Math.abs(face.getNormal(own).y); }
        if (ownY <= UPRIGHT) continue;
      }
      read(world, ia, ib, ic);
      const ceiling = normal.y < -PARK_WALL_NORMAL_Y;
      if (ridden(ceiling)) continue;
      kind[t] = ceiling ? CEILING : WALL; moved++;
    }

    // Decks with a ledge between them must be different meshes.
    const levels: Level[] = [];
    if (deck && span > RIM_DROP) {
      const root = (t: number): number => { while (deck[t] !== t) t = deck[t] = deck[deck[t]]; return t; };
      const gather = (): Deck[] => {
        const decks = new Map<number, Deck>();
        for (let t = 0; t < count; t++) {
          if (kind[t] !== FLOOR) continue;
          let entry = decks.get(root(t));
          if (!entry) decks.set(root(t), entry = {root: root(t), area: 0, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity, faces: []});
          entry.area += areas[t]; entry.faces.push(t);
          for (let e = 0; e < 3; e++) {
            const i = corners[t * 3 + e] * 3, x = world[i], y = world[i + 1], z = world[i + 2];
            if (x < entry.x0) entry.x0 = x; if (x > entry.x1) entry.x1 = x;
            if (y < entry.y0) entry.y0 = y; if (y > entry.y1) entry.y1 = y;
            if (z < entry.z0) entry.z0 = z; if (z > entry.z1) entry.z1 = z;
          }
        }
        return [...decks.values()].sort((p, q) => q.area - p.area);
      };
      const ledge = (p: Deck, q: Deck) => Math.max(p.y1, q.y1) - Math.min(p.y0, q.y0) > RIM_DROP &&
        p.x0 - RIM_GAP <= q.x1 && q.x0 - RIM_GAP <= p.x1 && p.z0 - RIM_GAP <= q.z1 && q.z0 - RIM_GAP <= p.z1;
      let decks = gather();
      // Only a deck wide enough to ride has a ledge worth keeping.
      const stepped = new Uint8Array(count);
      let steps = 0;
      for (const p of decks) {
        if (p.area < DECK_AREA) break;
        for (const q of decks) if (p !== q && ledge(p, q)) { stepped[p.root] = stepped[q.root] = 1; steps++; }
      }
      if (steps) {
        // Meshes are not always drawn edge to edge: a corner of one floor
        // may sit part of the way along the edge of the next, and that is
        // one deck too. Each open edge waits in the cells it crosses, and
        // the cells are as wide as the edge is long.
        const bins = new Map<number, number[]>(), wide = 2 ** 22, waiting: number[] = [];
        let lengths = 0, joined = false;
        for (let at = 0; at < open.length; at += 3) {
          if (!stepped[root(open[at + 2])]) continue;
          waiting.push(at);
          const p = open[at] * 3, q = open[at + 1] * 3, px = world[p], pz = world[p + 2], qx = world[q], qz = world[q + 2];
          const length = Math.min(30, Math.max(0, Math.ceil(Math.log2(Math.hypot(qx - px, qz - pz) / .125)))), cell = .125 * 2 ** length;
          lengths |= 1 << length;
          const i0 = Math.floor((Math.min(px, qx) - SEAM) / cell), i1 = Math.floor((Math.max(px, qx) + SEAM) / cell);
          const k0 = Math.floor((Math.min(pz, qz) - SEAM) / cell), k1 = Math.floor((Math.max(pz, qz) + SEAM) / cell);
          for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
            const bin = ((length * wide) + i + wide / 2) * wide + k + wide / 2, list = bins.get(bin);
            if (list) list.push(at); else bins.set(bin, [at]);
          }
        }
        for (const at of waiting) for (let end = 0; end < 2; end++) {
          const v = open[at + end];
          corner.fromArray(world, v * 3);
          for (let length = 0; length <= 30; length++) {
            if (!(lengths & 1 << length)) continue;
            const cell = .125 * 2 ** length;
            const list = bins.get(((length * wide) + Math.floor(corner.x / cell) + wide / 2) * wide + Math.floor(corner.z / cell) + wide / 2);
            if (list) for (const other of list) {
              const p = open[other], q = open[other + 1], s = root(open[other + 2]), r = root(open[at + 2]);
              if (p === v || q === v || s === r) continue;
              line.start.fromArray(world, p * 3); line.end.fromArray(world, q * 3);
              if (line.closestPointToPoint(corner, true, closest).distanceTo(corner) <= SEAM) { deck[s] = r; joined = true; }
            }
          }
        }
        if (joined) decks = gather();
        // The widest deck first, each into the first mesh it has no ledge
        // with. The first mesh is the collider's own.
        for (const entry of decks) {
          let level = levels.find(each => !each.wide.some(other => ledge(other, entry)));
          if (!level) levels.push(level = {wide: [], decks: []});
          level.decks.push(entry);
          if (entry.area >= DECK_AREA) level.wide.push(entry);
        }
      }
    }
    if (!moved && levels.length <= 1) continue;

    const sibling = (indices: number[]): THREE.Mesh => {
      const shared = new THREE.BufferGeometry();
      for (const [key, attribute] of Object.entries(geometry.attributes)) shared.setAttribute(key, attribute);
      shared.setIndex(indices);
      const mesh = new THREE.Mesh(shared, part.material);
      mesh.name = part.name; mesh.position.copy(part.position); mesh.quaternion.copy(part.quaternion); mesh.scale.copy(part.scale);
      mesh.userData = {...part.userData}; mesh.updateMatrixWorld(true);
      return mesh;
    };
    const push = (indices: number[], t: number) => { indices.push(corners[t * 3], corners[t * 3 + 1], corners[t * 3 + 2]); };
    // The collider's own mesh keeps its upright faces, whatever else stays
    // as it was imported, and its widest deck.
    const kept: number[] = [], scenery: number[] = [], lower = new Uint8Array(count);
    for (const level of levels.slice(1)) {
      const indices: number[] = [];
      for (const entry of level.decks) for (const t of entry.faces) { push(indices, t); lower[t] = 1; }
      collider.parts.push(sibling(indices));
    }
    for (let t = 0; t < count; t++) {
      if (kind[t] === CEILING) push(scenery, t);
      else if (kind[t] !== WALL && !lower[t]) push(kept, t);
    }
    geometry.setIndex(kept);
    if (!kept.length) collider.parts.splice(collider.parts.indexOf(part), 1);

    // A wall mesh is turned about the collider's first corner until its
    // faces are upright. Walls that lean the same way share a mesh.
    const frames: {up: THREE.Vector3; area: number; faces: number[]}[] = [];
    for (let t = 0; t < count; t++) {
      if (kind[t] !== WALL) continue;
      normal.fromArray(normals, t * 3);
      let leaning = frames.find(each => Math.abs(each.up.dot(normal)) <= UPRIGHT_BUILT);
      if (!leaning) frames.push(leaning = {up: UP.clone().addScaledVector(normal, -normal.y).normalize(), area: 0, faces: []});
      leaning.area += areas[t]; leaning.faces.push(t);
    }
    centre.set(world[0], world[1], world[2]);
    for (const leaning of frames) {
      if (leaning.area < WALL_AREA) { for (const t of leaning.faces) push(scenery, t); continue; }
      const turn = new THREE.Quaternion().setFromUnitVectors(UP, leaning.up), back = turn.clone().invert();
      const turned = new Float32Array(leaning.faces.length * 9);
      let at = 0;
      for (const t of leaning.faces) for (let e = 0; e < 3; e++) {
        a.fromArray(world, corners[t * 3 + e] * 3).sub(centre).applyQuaternion(back).toArray(turned, at);
        at += 3;
      }
      const upright = new THREE.BufferGeometry();
      upright.setAttribute('position', new THREE.BufferAttribute(turned, 3));
      upright.setIndex(Array.from({length: turned.length / 3}, (_, i) => i));
      const mesh = new THREE.Mesh(upright, part.material);
      mesh.name = part.name; mesh.position.copy(centre); mesh.quaternion.copy(turn);
      mesh.userData = {...part.userData, parkSolid: 'wall'}; mesh.updateMatrixWorld(true);
      solids.walls.push(mesh);
    }
    if (scenery.length) {
      const mesh = sibling(scenery);
      mesh.userData.parkSolid = 'scenery';
      solids.scenery.push(mesh);
    }
  }
  transitions?.geometry.dispose(); slopes?.geometry.dispose();
  return solids;
}
