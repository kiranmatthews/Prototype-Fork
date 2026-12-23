import { Body, Box, Quaternion as CQuaternion, Trimesh, Vec3, type AABB, type World } from 'cannon-es';
import { Box3, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { WorldSolids, SolidSurface } from '../worldSolids';
import type { Rail } from '../rails';
import type { BailSurface } from './bailSurface';
import { BAIL_RAIL_BODIES, BAIL_SCENERY, BAIL_SCENERY_SHAPE } from './skaterRagdoll';

interface Patch {
  body: Body;
  matrix: Matrix4;
  extent: Box3 | null;
  geometry?: BufferGeometry;
  cacheable?: boolean;
}
const UP = new Vec3(0, 1, 0);
const triangleBox = new Box3(),
  localBox = new Box3(),
  inverse = new Matrix4();
const va = new Vector3(),
  vb = new Vector3(),
  vc = new Vector3();
const mid = new Vector3(),
  size = new Vector3(),
  position = new Vector3(),
  scale = new Vector3(),
  previousScale = new Vector3(),
  rotation = new Quaternion();
const identity = new Matrix4();
const scratchVertices: number[] = [];
const scratchIndices: number[] = [];
const gridCursor = new Int32Array(512);
const STATIC_CACHE_MAX = 24;
const collider = () =>
  new Body({ mass: 0, collisionFilterGroup: BAIL_SCENERY, collisionFilterMask: BAIL_SCENERY - 1 });
/** Every shape of the scenery is marked as scenery: see BAIL_SCENERY_SHAPE. */
function scenery<T extends Box | Trimesh>(shape: T): T {
  shape.collisionFilterGroup = BAIL_SCENERY_SHAPE;
  return shape;
}

function boxCollider(bounds: Box3, matrix: Matrix4): Body {
  matrix.decompose(position, rotation, scale);
  bounds.getCenter(mid).applyMatrix4(matrix);
  bounds.getSize(size).multiply(scale);
  const body = collider();
  body.position.set(mid.x, mid.y, mid.z);
  body.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  body.addShape(
    scenery(
      new Box(
        new Vec3(
          Math.max(0.005, Math.abs(size.x) / 2),
          Math.max(0.005, Math.abs(size.y) / 2),
          Math.max(0.005, Math.abs(size.z) / 2),
        ),
      ),
    ),
  );
  return body;
}

// Every emitted face owns three consecutive vertices, already scaled into
// Cannon space. Build its edge list and a flat CSR 3D spatial grid without
// Cannon's recursive Octree construction (which caused 30+ ms spikes on large levels).
export class BailPatchMesh extends Trimesh {
  declare triBounds: Float32Array;
  declare gridNx: number;
  declare gridNy: number;
  declare gridNz: number;
  declare gridMinX: number;
  declare gridMinY: number;
  declare gridMinZ: number;
  declare gridInvX: number;
  declare gridInvY: number;
  declare gridInvZ: number;
  declare cellOffsets: Int32Array;
  declare cellTris: Int32Array;
  declare visitStamp: Uint32Array;
  declare stamp: number;
  declare triCount: number;
  /** The ground of a hill road: solid under its upward faces, so what of him has gone through is brought back up. */
  solidBelow = false;

  override updateEdges(): void {
    const edges = this.edges = new Int16Array(this.indices.length * 2);
    for (let i = 0, e = 0; i < this.indices.length; i += 3, e += 6) {
      edges[e] = i; edges[e + 1] = i + 1;
      edges[e + 2] = i + 1; edges[e + 3] = i + 2;
      edges[e + 4] = i; edges[e + 5] = i + 2;
    }
  }

  override computeLocalAABB(box: AABB): void {
    const { vertices, scale } = this;
    const lo = box.lowerBound, hi = box.upperBound;
    lo.set(Infinity, Infinity, Infinity); hi.set(-Infinity, -Infinity, -Infinity);
    for (let i = 0; i < vertices.length; i += 3) {
      const x = vertices[i] * scale.x, y = vertices[i + 1] * scale.y, z = vertices[i + 2] * scale.z;
      if (x < lo.x) lo.x = x;
      if (x > hi.x) hi.x = x;
      if (y < lo.y) lo.y = y;
      if (y > hi.y) hi.y = y;
      if (z < lo.z) lo.z = z;
      if (z > hi.z) hi.z = z;
    }
  }

  override updateTree(): void {
    const tree = this.tree;
    tree.reset();
    const isx = 1 / this.scale.x, isy = 1 / this.scale.y, isz = 1 / this.scale.z;
    const lo = tree.aabb.lowerBound, hi = tree.aabb.upperBound;
    lo.set(this.aabb.lowerBound.x * isx, this.aabb.lowerBound.y * isy, this.aabb.lowerBound.z * isz);
    hi.set(this.aabb.upperBound.x * isx, this.aabb.upperBound.y * isy, this.aabb.upperBound.z * isz);
    const triCount = (this.triCount = (this.indices.length / 3) | 0);
    // Keep flat [0..triCount-1] in tree.data so Octree.prototype.aabbQuery still works as a reference.
    const data = tree.data;
    data.length = triCount;
    for (let t = 0; t < triCount; t++) data[t] = t;

    const pts = this.vertices;
    const idx = this.indices;
    const bounds = (this.triBounds = new Float32Array(triCount * 6));
    for (let t = 0; t < triCount; t++) {
      const t3 = t * 3;
      const i0 = idx[t3] * 3, i1 = idx[t3 + 1] * 3, i2 = idx[t3 + 2] * 3;
      const ax = pts[i0], ay = pts[i0 + 1], az = pts[i0 + 2];
      const bx = pts[i1], by = pts[i1 + 1], bz = pts[i1 + 2];
      const cx = pts[i2], cy = pts[i2 + 1], cz = pts[i2 + 2];
      const b6 = t * 6;
      bounds[b6]     = ax < bx ? (ax < cx ? ax : cx) : (bx < cx ? bx : cx);
      bounds[b6 + 1] = ay < by ? (ay < cy ? ay : cy) : (by < cy ? by : cy);
      bounds[b6 + 2] = az < bz ? (az < cz ? az : cz) : (bz < cz ? bz : cz);
      bounds[b6 + 3] = ax > bx ? (ax > cx ? ax : cx) : (bx > cx ? bx : cx);
      bounds[b6 + 4] = ay > by ? (ay > cy ? ay : cy) : (by > cy ? by : cy);
      bounds[b6 + 5] = az > bz ? (az > cz ? az : cz) : (bz > cz ? bz : cz);
    }

    const spanX = hi.x - lo.x, spanY = hi.y - lo.y, spanZ = hi.z - lo.z;
    const maxSpan = Math.max(spanX, spanY, spanZ, 1e-4);
    let nx = 1, ny = 1, nz = 1;
    if (triCount > 12) {
      if (spanY <= 0.15 * maxSpan) {
        nx = spanX > 1e-4 ? 12 : 1;
        ny = spanY > 1e-4 ? 2 : 1;
        nz = spanZ > 1e-4 ? 12 : 1;
      } else {
        nx = spanX > 1e-4 ? 8 : 1;
        ny = spanY > 1e-4 ? 8 : 1;
        nz = spanZ > 1e-4 ? 8 : 1;
      }
    }
    this.gridNx = nx; this.gridNy = ny; this.gridNz = nz;
    const pad = 1e-5;
    const minX = (this.gridMinX = lo.x - pad);
    const minY = (this.gridMinY = lo.y - pad);
    const minZ = (this.gridMinZ = lo.z - pad);
    const invX = (this.gridInvX = nx > 1 ? nx / (spanX + 2 * pad) : 0);
    const invY = (this.gridInvY = ny > 1 ? ny / (spanY + 2 * pad) : 0);
    const invZ = (this.gridInvZ = nz > 1 ? nz / (spanZ + 2 * pad) : 0);
    const cellCount = nx * ny * nz;
    const offsets = (this.cellOffsets = new Int32Array(cellCount + 1));
    const nxy = nx * ny;

    if (cellCount === 1) {
      offsets[1] = triCount;
      const cellTris = (this.cellTris = new Int32Array(triCount));
      for (let t = 0; t < triCount; t++) cellTris[t] = t;
    } else {
      for (let t = 0; t < triCount; t++) {
        const b6 = t * 6;
        let x0 = Math.floor((bounds[b6]     - minX) * invX); if (x0 < 0) x0 = 0; else if (x0 >= nx) x0 = nx - 1;
        let x1 = Math.floor((bounds[b6 + 3] - minX) * invX); if (x1 < 0) x1 = 0; else if (x1 >= nx) x1 = nx - 1;
        let y0 = Math.floor((bounds[b6 + 1] - minY) * invY); if (y0 < 0) y0 = 0; else if (y0 >= ny) y0 = ny - 1;
        let y1 = Math.floor((bounds[b6 + 4] - minY) * invY); if (y1 < 0) y1 = 0; else if (y1 >= ny) y1 = ny - 1;
        let z0 = Math.floor((bounds[b6 + 2] - minZ) * invZ); if (z0 < 0) z0 = 0; else if (z0 >= nz) z0 = nz - 1;
        let z1 = Math.floor((bounds[b6 + 5] - minZ) * invZ); if (z1 < 0) z1 = 0; else if (z1 >= nz) z1 = nz - 1;
        for (let iz = z0; iz <= z1; iz++) {
          const zOff = iz * nxy;
          for (let iy = y0; iy <= y1; iy++) {
            const yzOff = zOff + iy * nx;
            for (let ix = x0; ix <= x1; ix++) offsets[yzOff + ix + 1]++;
          }
        }
      }
      for (let c = 1; c <= cellCount; c++) offsets[c] += offsets[c - 1];
      const cellTris = (this.cellTris = new Int32Array(offsets[cellCount]));
      for (let c = 0; c < cellCount; c++) gridCursor[c] = offsets[c];
      for (let t = 0; t < triCount; t++) {
        const b6 = t * 6;
        let x0 = Math.floor((bounds[b6]     - minX) * invX); if (x0 < 0) x0 = 0; else if (x0 >= nx) x0 = nx - 1;
        let x1 = Math.floor((bounds[b6 + 3] - minX) * invX); if (x1 < 0) x1 = 0; else if (x1 >= nx) x1 = nx - 1;
        let y0 = Math.floor((bounds[b6 + 1] - minY) * invY); if (y0 < 0) y0 = 0; else if (y0 >= ny) y0 = ny - 1;
        let y1 = Math.floor((bounds[b6 + 4] - minY) * invY); if (y1 < 0) y1 = 0; else if (y1 >= ny) y1 = ny - 1;
        let z0 = Math.floor((bounds[b6 + 2] - minZ) * invZ); if (z0 < 0) z0 = 0; else if (z0 >= nz) z0 = nz - 1;
        let z1 = Math.floor((bounds[b6 + 5] - minZ) * invZ); if (z1 < 0) z1 = 0; else if (z1 >= nz) z1 = nz - 1;
        for (let iz = z0; iz <= z1; iz++) {
          const zOff = iz * nxy;
          for (let iy = y0; iy <= y1; iy++) {
            const yzOff = zOff + iy * nx;
            for (let ix = x0; ix <= x1; ix++) {
              const cell = yzOff + ix;
              cellTris[gridCursor[cell]++] = t;
            }
          }
        }
      }
    }
    const visited = (this.visitStamp = new Uint32Array(triCount));
    this.stamp = 0;

    const cellTrisRef = this.cellTris;
    tree.aabbQuery = (box, result) => {
      const boxLo = box.lowerBound, boxHi = box.upperBound;
      if (
        boxLo.x > hi.x || boxHi.x < lo.x ||
        boxLo.y > hi.y || boxHi.y < lo.y ||
        boxLo.z > hi.z || boxHi.z < lo.z
      ) return result;
      const start = result.length;
      if (cellCount === 1) {
        for (let t = 0; t < triCount; t++) {
          const b6 = t * 6;
          if (
            bounds[b6] <= boxHi.x && bounds[b6 + 3] >= boxLo.x &&
            bounds[b6 + 1] <= boxHi.y && bounds[b6 + 4] >= boxLo.y &&
            bounds[b6 + 2] <= boxHi.z && bounds[b6 + 5] >= boxLo.z
          ) result.push(t);
        }
        return result;
      }
      let x0 = Math.floor((boxLo.x - minX) * invX); if (x0 < 0) x0 = 0; else if (x0 >= nx) x0 = nx - 1;
      let x1 = Math.floor((boxHi.x - minX) * invX); if (x1 < 0) x1 = 0; else if (x1 >= nx) x1 = nx - 1;
      let y0 = Math.floor((boxLo.y - minY) * invY); if (y0 < 0) y0 = 0; else if (y0 >= ny) y0 = ny - 1;
      let y1 = Math.floor((boxHi.y - minY) * invY); if (y1 < 0) y1 = 0; else if (y1 >= ny) y1 = ny - 1;
      let z0 = Math.floor((boxLo.z - minZ) * invZ); if (z0 < 0) z0 = 0; else if (z0 >= nz) z0 = nz - 1;
      let z1 = Math.floor((boxHi.z - minZ) * invZ); if (z1 < 0) z1 = 0; else if (z1 >= nz) z1 = nz - 1;
      const singleCell = x0 === x1 && y0 === y1 && z0 === z1;
      let stamp = 0;
      if (!singleCell) {
        stamp = ++this.stamp;
        if (stamp >= 0xffffffff) {
          visited.fill(0);
          stamp = this.stamp = 1;
        }
      }
      for (let iz = z0; iz <= z1; iz++) {
        const zOff = iz * nxy;
        for (let iy = y0; iy <= y1; iy++) {
          const yzOff = zOff + iy * nx;
          for (let ix = x0; ix <= x1; ix++) {
            const cell = yzOff + ix;
            const end = offsets[cell + 1];
            for (let k = offsets[cell]; k < end; k++) {
              const t = cellTrisRef[k];
              if (!singleCell) {
                if (visited[t] === stamp) continue;
                visited[t] = stamp;
              }
              const b6 = t * 6;
              if (
                bounds[b6] <= boxHi.x && bounds[b6 + 3] >= boxLo.x &&
                bounds[b6 + 1] <= boxHi.y && bounds[b6 + 4] >= boxLo.y &&
                bounds[b6 + 2] <= boxHi.z && bounds[b6 + 5] >= boxLo.z
              ) result.push(t);
            }
          }
        }
      }
      if (!singleCell && result.length - start > 1) {
        for (let i = start + 1; i < result.length; i++) {
          const v = result[i];
          let j = i - 1;
          while (j >= start && result[j] > v) {
            result[j + 1] = result[j];
            j--;
          }
          result[j + 1] = v;
        }
      }
      return result;
    };
  }
}

function sceneryTrimesh(vertices: number[], indices: number[], solidBelow = false): BailPatchMesh {
  const mesh = scenery(new BailPatchMesh(vertices, indices));
  mesh.solidBelow = solidBelow;
  return mesh;
}

function meshCollider(g: BufferGeometry, matrix: Matrix4, region: Box3): Patch {
  if (g.type === 'BoxGeometry') {
    if (!g.boundingBox) g.computeBoundingBox();
    return { body: boxCollider(g.boundingBox!, matrix), matrix: matrix.clone(), extent: null, geometry: g, cacheable: true };
  }
  const body = collider();
  matrix.decompose(position, rotation, scale);
  body.position.set(position.x, position.y, position.z);
  body.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  const extent = region.clone().expandByScalar(2.4).applyMatrix4(inverse.copy(matrix).invert());
  localBox.copy(extent);
  // Use the project's existing local BVH for large courses. A contacted
  // triangle retains its real edges, including the far side of a stair or lip.
  const vertices = scratchVertices,
    indices = scratchIndices;
  vertices.length = indices.length = 0;
  const sx = scale.x, sy = scale.y, sz = scale.z, solidBelow = g.userData.solidBelow === true;
  const emit = (a: Vector3, b: Vector3, c: Vector3) => {
    const i = vertices.length / 3;
    vertices.push(
      a.x * sx, a.y * sy, a.z * sz,
      b.x * sx, b.y * sy, b.z * sz,
      c.x * sx, c.y * sy, c.z * sz,
    );
    indices.push(i, i + 1, i + 2);
    // Cannon stores triangle indices as signed 16-bit values.
    if (vertices.length >= 90000) {
      body.addShape(sceneryTrimesh(vertices, indices, solidBelow));
      vertices.length = indices.length = 0;
    }
  };
  if (g.boundsTree)
    g.boundsTree.shapecast({
      intersectsBounds: (b) => b.intersectsBox(localBox),
      intersectsTriangle: (t) => {
        emit(t.a, t.b, t.c);
        return false;
      },
    });
  else {
    const p = g.getAttribute('position'),
      idx = g.index,
      count = idx?.count ?? p?.count ?? 0;
    const minX = localBox.min.x, minY = localBox.min.y, minZ = localBox.min.z;
    const maxX = localBox.max.x, maxY = localBox.max.y, maxZ = localBox.max.z;
    for (let i = 0; i + 2 < count; i += 3) {
      va.fromBufferAttribute(p, idx ? idx.getX(i) : i);
      vb.fromBufferAttribute(p, idx ? idx.getX(i + 1) : i + 1);
      vc.fromBufferAttribute(p, idx ? idx.getX(i + 2) : i + 2);
      if (
        Math.min(va.x, vb.x, vc.x) <= maxX && Math.max(va.x, vb.x, vc.x) >= minX &&
        Math.min(va.y, vb.y, vc.y) <= maxY && Math.max(va.y, vb.y, vc.y) >= minY &&
        Math.min(va.z, vb.z, vc.z) <= maxZ && Math.max(va.z, vb.z, vc.z) >= minZ
      ) emit(va, vb, vc);
    }
  }
  if (vertices.length) {
    body.addShape(sceneryTrimesh(vertices, indices, solidBelow));
    vertices.length = indices.length = 0;
  }
  return { body, matrix: matrix.clone(), extent, geometry: g, cacheable: true };
}

export class BailScenery {
  private readonly region = new Box3();
  private readonly surfaces = new Set<SolidSurface>();
  private readonly patches = new Map<object, Patch>();
  private readonly staticCache = new Map<object, Patch>();
  private lastSolids: WorldSolids | undefined;
  private readonly seen = new Set<object>();
  private readonly railRotation = new CQuaternion();
  private readonly railDirection = new Vec3();
  private readonly rotationDelta = new CQuaternion();
  private readonly priorRotation = new CQuaternion();
  private seconds = 1 / 60;
  constructor(private world: World) {}
  private cachePatch(key: object, p: Patch): void {
    if (!p.cacheable || BAIL_RAIL_BODIES.has(p.body)) return;
    p.body.collisionFilterGroup = BAIL_SCENERY;
    p.body.collisionFilterMask = BAIL_SCENERY - 1;
    p.body.velocity.setZero();
    p.body.angularVelocity.setZero();
    if (this.staticCache.has(key)) this.staticCache.delete(key);
    this.staticCache.set(key, p);
    if (this.staticCache.size > STATIC_CACHE_MAX) {
      const oldest = this.staticCache.keys().next().value;
      if (oldest !== undefined) this.staticCache.delete(oldest);
    }
  }
  clear(): void {
    for (const [key, p] of this.patches) {
      this.world.removeBody(p.body);
      this.cachePatch(key, p);
    }
    this.patches.clear();
  }
  private store(key: object, p: Patch): void {
    const old = this.patches.get(key);
    if (old) this.world.removeBody(old.body);
    this.patches.set(key, p);
    this.world.addBody(p.body);
  }
  private mesh(key: object, g: BufferGeometry, matrix: Matrix4): void {
    this.seen.add(key);
    const p = this.patches.get(key);
    const changed = p && !p.matrix.equals(matrix);
    const recrop =
      p?.extent &&
      !p.extent.containsBox(localBox.copy(this.region).applyMatrix4(inverse.copy(matrix).invert()));
    if (p && !changed && !recrop) {
      p.body.velocity.setZero();
      p.body.angularVelocity.setZero();
      return;
    }
    if (p && changed && !recrop) {
      p.cacheable = false;
      previousScale.setFromMatrixScale(p.matrix);
      matrix.decompose(position, rotation, scale);
      if (previousScale.distanceToSquared(scale) < 1e-12) {
        if (g.type === 'BoxGeometry') g.boundingBox!.getCenter(position).applyMatrix4(matrix);
        const body = p.body;
        body.velocity.set(
          (position.x - body.position.x) / this.seconds,
          (position.y - body.position.y) / this.seconds,
          (position.z - body.position.z) / this.seconds,
        );
        this.rotationDelta.set(rotation.x, rotation.y, rotation.z, rotation.w);
        body.quaternion.conjugate(this.priorRotation);
        this.rotationDelta.mult(this.priorRotation, this.rotationDelta);
        const q = this.rotationDelta,
          sign = q.w < 0 ? -1 : 1,
          sine = Math.hypot(q.x, q.y, q.z);
        const rate = sine > 1e-7 ? (sign * 2 * Math.atan2(sine, Math.abs(q.w))) / (sine * this.seconds) : 0;
        body.angularVelocity.set(q.x * rate, q.y * rate, q.z * rate);
        body.position.set(position.x, position.y, position.z);
        body.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
        body.aabbNeedsUpdate = true;
        p.matrix.copy(matrix);
        return;
      }
    }
    if (!p) {
      const cached = this.staticCache.get(key);
      if (
        cached &&
        cached.geometry === g &&
        cached.matrix.equals(matrix) &&
        (!cached.extent ||
          cached.extent.containsBox(localBox.copy(this.region).applyMatrix4(inverse.copy(matrix).invert())))
      ) {
        this.staticCache.delete(key);
        cached.body.collisionFilterGroup = BAIL_SCENERY;
        cached.body.collisionFilterMask = BAIL_SCENERY - 1;
        cached.body.velocity.setZero();
        cached.body.angularVelocity.setZero();
        cached.body.aabbNeedsUpdate = true;
        this.store(key, cached);
        return;
      }
    }
    this.store(key, meshCollider(g, matrix, this.region));
  }
  private box(key: object, bounds: Box3): void {
    this.seen.add(key);
    const p = this.patches.get(key);
    if (!p || !p.extent?.equals(bounds))
      this.store(key, { body: boxCollider(bounds, identity), matrix: identity, extent: bounds.clone() });
  }
  update(
    root: Vector3,
    solids: WorldSolids | undefined,
    floor: BailSurface | null,
    wall: Box3 | null,
    rail: Rail | null,
    dt: number,
    airborne: boolean,
    skipSurface?: (surface: SolidSurface) => boolean,
  ): void {
    if (solids !== this.lastSolids) {
      this.staticCache.clear();
      this.lastSolids = solids;
    }
    this.seconds = Math.max(1e-5, dt);
    this.region.min.copy(root).addScalar(-2.9);
    this.region.max.copy(root).addScalar(3.4);
    if (airborne) this.region.min.y -= 8;
    this.seen.clear();
    solids?.collectBoxSurfaces(this.region, this.surfaces);
    let foundFloor = false;
    if (solids)
      for (const s of this.surfaces) {
        if (skipSurface?.(s)) continue;
        if (s.mesh === floor?.mesh) {
          foundFloor = true;
          if (floor.lethal || floor.outOfBounds) continue;
        }
        this.mesh(s, s.geometry, s.matrix);
      }
    if (floor && !floor.lethal && !floor.outOfBounds) {
      if (!foundFloor && floor.mesh instanceof Mesh)
        this.mesh(floor.mesh, floor.mesh.geometry, floor.mesh.matrixWorld);
      // (a road an encounter lays in pieces names them all: he lies across more than the one his point is on)
      for (const piece of (floor.mesh?.userData.laid as (() => readonly Mesh[]) | undefined)?.() ?? [])
        if (piece !== floor.mesh && this.region.intersectsBox(triangleBox.copy(piece.geometry.boundingBox!).applyMatrix4(piece.matrixWorld)))
          this.mesh(piece, piece.geometry, piece.matrixWorld);
      if (floor.crate?.alive && !floor.crate.pending) this.box(floor.crate, floor.crate.box);
    }
    if (wall && this.region.intersectsBox(wall)) this.box(wall, wall);
    if (rail?.grindable) {
      for (let i = 1; i < rail.points.length; i++) {
        const a = rail.points[i - 1],
          b = rail.points[i];
        if (!this.region.intersectsBox(triangleBox.setFromPoints([a, b]).expandByScalar(0.07))) continue;
        this.seen.add(a);
        const old = this.patches.get(a);
        mid.copy(a).lerp(b, 0.5);
        this.railDirection.set(b.x - a.x, b.y - a.y, b.z - a.z);
        const length = this.railDirection.normalize();
        if (length < 0.001) continue;
        if (
          old &&
          Math.abs(old.body.position.x - mid.x) < 1e-6 &&
          Math.abs(old.body.position.y - mid.y) < 1e-6 &&
          Math.abs(old.body.position.z - mid.z) < 1e-6 &&
          old.matrix.elements[0] === b.x &&
          old.matrix.elements[1] === b.y &&
          old.matrix.elements[2] === b.z
        ) {
          old.body.velocity.setZero();
          old.body.angularVelocity.setZero();
          continue;
        }
        this.railRotation.setFromVectors(UP, this.railDirection);
        if (old && Math.abs(old.matrix.elements[3] - length) < 0.04) {
          old.body.position.set(mid.x, mid.y, mid.z);
          old.body.quaternion.copy(this.railRotation);
          old.body.velocity.setZero();
          old.body.angularVelocity.setZero();
          old.body.aabbNeedsUpdate = true;
          old.matrix.elements[0] = b.x;
          old.matrix.elements[1] = b.y;
          old.matrix.elements[2] = b.z;
          old.matrix.elements[3] = length;
          continue;
        }
        const body = collider();
        BAIL_RAIL_BODIES.add(body);
        body.position.set(mid.x, mid.y, mid.z);
        body.quaternion.copy(this.railRotation);
        body.addShape(scenery(new Box(new Vec3(0.055, length / 2, 0.055))));
        const matrix = new Matrix4();
        matrix.elements[0] = b.x;
        matrix.elements[1] = b.y;
        matrix.elements[2] = b.z;
        matrix.elements[3] = length;
        this.store(a, { body, matrix, extent: null });
      }
    }
    for (const [key, p] of this.patches)
      if (!this.seen.has(key)) {
        this.world.removeBody(p.body);
        this.cachePatch(key, p);
        this.patches.delete(key);
      }
  }
}
