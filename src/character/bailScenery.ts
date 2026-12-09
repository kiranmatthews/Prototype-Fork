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
const cvec = (v: Vector3) => new Vec3(v.x, v.y, v.z);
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
  body.position.copy(cvec(mid));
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
// Cannon space. Build exactly its edge list without string-keying, parsing
// or deduplicating it, and measure the local box from the packed positions.
class BailPatchMesh extends Trimesh {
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
      lo.x = Math.min(lo.x, x); hi.x = Math.max(hi.x, x);
      lo.y = Math.min(lo.y, y); hi.y = Math.max(hi.y, y);
      lo.z = Math.min(lo.z, z); hi.z = Math.max(hi.z, z);
    }
  }
}

// Cannon's default octree walks even disjoint subtrees. It also gives every
// triangle stored across an octant boundary to every query in that octant.
// A sandy bank has many such triangles. Keep Cannon's traversal/contact order
// and its narrow phase, but reject disjoint triangle bounds before it runs.
function sceneryTrimesh(vertices: number[], indices: number[]): Trimesh {
  const shape = scenery(new BailPatchMesh(vertices, indices));
  const bounds = new Float32Array(indices.length * 2);
  // meshCollider emits three distinct, already scaled vertices per face.
  // Use the same rounded vertices that Cannon actually collides against.
  const points = shape.vertices;
  for (let i = 0, dst = 0; i < points.length; i += 9, dst += 6) {
    for (let axis = 0; axis < 3; axis++) {
      const a = points[i + axis], b = points[i + axis + 3], c = points[i + axis + 6];
      bounds[dst + axis] = Math.min(a, b, c);
      bounds[dst + axis + 3] = Math.max(a, b, c);
    }
  }
  const tree = shape.tree;
  const stack: (typeof tree.children)[number][] = [];
  tree.aabbQuery = (box, result) => {
    const lo = box.lowerBound, hi = box.upperBound;
    stack.push(tree);
    while (stack.length) {
      const node = stack.pop()!;
      if (!node.aabb.overlaps(box)) continue;
      for (const id of node.data) {
        const i = id * 6;
        if (bounds[i] <= hi.x && bounds[i + 3] >= lo.x &&
            bounds[i + 1] <= hi.y && bounds[i + 4] >= lo.y &&
            bounds[i + 2] <= hi.z && bounds[i + 5] >= lo.z) result.push(id);
      }
      for (const child of node.children) stack.push(child);
    }
    return result;
  };
  return shape;
}

function meshCollider(g: BufferGeometry, matrix: Matrix4, region: Box3): Patch {
  if (g.type === 'BoxGeometry') {
    if (!g.boundingBox) g.computeBoundingBox();
    return { body: boxCollider(g.boundingBox!, matrix), matrix: matrix.clone(), extent: null };
  }
  const body = collider();
  matrix.decompose(position, rotation, scale);
  body.position.set(position.x, position.y, position.z);
  body.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  const extent = region.clone().expandByScalar(3.5).applyMatrix4(inverse.copy(matrix).invert());
  localBox.copy(extent);
  // Use the project's existing local BVH for large courses. A contacted
  // triangle retains its real edges, including the far side of a stair or lip.
  const vertices: number[] = [],
    indices: number[] = [];
  const emit = (a: Vector3, b: Vector3, c: Vector3) => {
    const i = vertices.length / 3;
    vertices.push(a.x * scale.x, a.y * scale.y, a.z * scale.z,
      b.x * scale.x, b.y * scale.y, b.z * scale.z, c.x * scale.x, c.y * scale.y, c.z * scale.z);
    indices.push(i, i + 1, i + 2);
    // Cannon stores triangle indices as signed 16-bit values.
    if (vertices.length >= 90000) {
      body.addShape(sceneryTrimesh(vertices, indices));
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
    for (let i = 0; i + 2 < count; i += 3) {
      va.fromBufferAttribute(p, idx ? idx.getX(i) : i);
      vb.fromBufferAttribute(p, idx ? idx.getX(i + 1) : i + 1);
      vc.fromBufferAttribute(p, idx ? idx.getX(i + 2) : i + 2);
      triangleBox.makeEmpty().expandByPoint(va).expandByPoint(vb).expandByPoint(vc);
      if (triangleBox.intersectsBox(localBox)) emit(va, vb, vc);
    }
  }
  if (vertices.length) body.addShape(sceneryTrimesh(vertices, indices));
  return { body, matrix: matrix.clone(), extent };
}

export class BailScenery {
  private readonly region = new Box3();
  private readonly surfaces = new Set<SolidSurface>();
  private readonly patches = new Map<object, Patch>();
  private readonly seen = new Set<object>();
  private readonly railRotation = new CQuaternion();
  private readonly railDirection = new Vec3();
  private readonly rotationDelta = new CQuaternion();
  private readonly priorRotation = new CQuaternion();
  private seconds = 1 / 60;
  constructor(private world: World) {}
  clear(): void {
    for (const p of this.patches.values()) this.world.removeBody(p.body);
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
          old.body.position.almostEquals(cvec(mid)) &&
          old.matrix.elements[0] === b.x &&
          old.matrix.elements[1] === b.y &&
          old.matrix.elements[2] === b.z
        )
          continue;
        const body = collider();
        BAIL_RAIL_BODIES.add(body);
        body.position.copy(cvec(mid));
        this.railRotation.setFromVectors(UP, this.railDirection);
        body.quaternion.copy(this.railRotation);
        body.addShape(scenery(new Box(new Vec3(0.055, length / 2, 0.055))));
        const matrix = new Matrix4();
        matrix.elements[0] = b.x;
        matrix.elements[1] = b.y;
        matrix.elements[2] = b.z;
        this.store(a, { body, matrix, extent: null });
      }
    }
    for (const [key, p] of this.patches)
      if (!this.seen.has(key)) {
        this.world.removeBody(p.body);
        this.patches.delete(key);
      }
  }
}
