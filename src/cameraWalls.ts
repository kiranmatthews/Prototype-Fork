import * as THREE from 'three';

type Range = {start: number; count: number};
type Panel = {
  mesh: THREE.Mesh;
  bounds: THREE.Box3;
  matrix: THREE.Matrix4;
  ranges: Range[];
  triangles: THREE.Triangle[];
};

/** Partition a static drawing by connectivity, including UV and normal seams.
 * Never detach a face from a solid. A panel welded into a floor or building
 * stays with that building and the camera must find room over it. */
function collectPanels(mesh: THREE.Mesh, out: Panel[]): void {
  const geometry = mesh.geometry, positions = geometry.attributes.position, index = geometry.index;
  if (!positions || positions.count < 3 || geometry.drawRange.start || geometry.drawRange.count !== Infinity) return;
  const count = index?.count ?? positions.count;
  const at = (i: number) => index ? index.getX(i) : i;
  const p = new THREE.Vector3(), size = new THREE.Vector3();
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld).getSize(size);
  if (size.y < 1 || Math.hypot(size.x, size.z) < 1.4) return;

  const parent = new Uint32Array(positions.count), corners = new Map<string, number>();
  const find = (i: number) => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  for (let i = 0; i < positions.count; i++) {
    const key = p.fromBufferAttribute(positions, i).multiplyScalar(10000).round().toArray().join(',');
    const shared = corners.get(key);
    parent[i] = shared ?? i;
    if (shared === undefined) corners.set(key, i);
  }
  for (let i = 0; i < count; i += 3) {
    const a = find(at(i));
    parent[find(at(i + 1))] = parent[find(at(i + 2))] = a;
  }
  const parts = new Map<number, Range[]>();
  for (let i = 0; i < count; i += 3) {
    const part = find(at(i));
    let ranges = parts.get(part);
    if (!ranges) parts.set(part, ranges = []);
    const last = ranges[ranges.length - 1];
    if (last && last.start + last.count === i) last.count += 3;
    else ranges.push({start: i, count: 3});
  }

  const bounds = new THREE.Box3(), t = new THREE.Triangle(), axis = new THREE.Vector3(), n = new THREE.Vector3();
  const point = (i: number, v: THREE.Vector3) => v.fromBufferAttribute(positions, at(i)).applyMatrix4(mesh.matrixWorld);
  const triangle = (i: number) => { point(i, t.a); point(i + 1, t.b); point(i + 2, t.c); };
  for (const ranges of parts.values()) {
    bounds.makeEmpty();
    for (const r of ranges) for (let i = r.start; i < r.start + r.count; i++) bounds.expandByPoint(point(i, p));
    bounds.getSize(size);
    const width = Math.hypot(size.x, size.z);
    if (size.y < 1 || width < 1.4) continue;
    // Tall thin sheets with a broad, filled face only. In particular a
    // row of rail posts has a tall bounding box but very little face area.
    let largest = 0, area = 0;
    for (const r of ranges) for (let i = r.start; i < r.start + r.count; i += 3) {
      triangle(i);
      if (Math.abs(t.getNormal(n).y) > .12) continue;
      const a = t.getArea();
      area += a;
      if (a > largest) { largest = a; axis.copy(n).setY(0).normalize(); }
    }
    if (area < width * size.y * .68) continue;
    let lo = Infinity, hi = -Infinity;
    for (const r of ranges) for (let i = r.start; i < r.start + r.count; i++) {
      const depth = axis.dot(point(i, p));
      lo = Math.min(lo, depth); hi = Math.max(hi, depth);
    }
    if (hi - lo > Math.min(.75, width * .3)) continue;
    const triangles: THREE.Triangle[] = [];
    for (const r of ranges) for (let i = r.start; i < r.start + r.count; i += 3) {
      triangle(i); triangles.push(t.clone());
    }
    out.push({mesh, bounds: bounds.clone(), matrix: mesh.matrixWorld.clone(), ranges, triangles});
  }
}

/** Optional camera comparison. The eye has to pass through an actual
 * rendered wall. Only an already crossed wall can be held by a sightline. */
export class CameraWalls {
  private root?: THREE.Object3D;
  private revision = -1;
  private readonly panels: Panel[] = [];
  private readonly possible = new Set<Panel>();
  private readonly crossed = new Set<Panel>();
  private readonly omitted = new Map<THREE.Object3D, Range[]>();
  private readonly path = new THREE.Box3();
  private readonly ray = new THREE.Ray();
  private readonly point = new THREE.Vector3();
  private readonly last = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly shoulder = new THREE.Vector3();
  private lens?: THREE.Camera;
  private placed = false;

  constructor(renderer: THREE.WebGLRenderer) {
    // Split only a draw containing a crossed panel. Leave indices, materials,
    // scene visibility, physics, shadows and other cameras untouched.
    const draw = renderer.renderBufferDirect;
    renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
      const ranges = camera === this.lens && this.omitted.get(object);
      if (!ranges) return draw.call(renderer, camera, scene, geometry, material, object, group);
      let start = group?.start ?? 0;
      const end = group ? start + group.count : geometry.index?.count ?? geometry.attributes.position.count;
      for (const r of ranges) {
        if (r.start >= end) break;
        if (start < r.start) draw.call(renderer, camera, scene, geometry, material, object, {start, count: r.start - start});
        start = Math.max(start, r.start + r.count);
      }
      if (start < end) draw.call(renderer, camera, scene, geometry, material, object, {start, count: end - start});
    };
  }

  prepare(root: THREE.Object3D, revision: number): void {
    if (this.root === root && this.revision === revision) return;
    this.release();
    this.root = root;
    this.revision = revision;
    root.updateMatrixWorld(true);
    root.traverseVisible(object => {
      const m = object as THREE.Mesh;
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh ||
        (m as THREE.BatchedMesh).isBatchedMesh || m.morphTargetInfluences || m.userData.shopifyShadowOnly ||
        m.userData.editorGhost || m.userData.moverId !== undefined || Array.isArray(m.material) ||
        !m.material.visible || !m.material.depthWrite || !m.material.colorWrite || m.material.transparent) return;
      collectPanels(m, this.panels);
    });
  }

  release(): void {
    this.root = undefined;
    this.panels.length = 0;
    this.reset();
  }

  reset(): void {
    this.possible.clear();
    this.crossed.clear();
    this.omitted.clear();
    this.placed = false;
    this.lens = undefined;
  }

  private intersects(panel: Panel, a: THREE.Vector3, b: THREE.Vector3): boolean {
    if (!panel.mesh.matrixWorld.equals(panel.matrix)) return false;
    this.ray.origin.copy(a);
    const d = this.ray.direction.subVectors(b, a).lengthSq();
    this.ray.direction.normalize();
    return panel.triangles.some(t => this.ray.intersectTriangle(t.a, t.b, t.c, false, this.point) &&
      this.point.distanceToSquared(a) <= d + 1e-8);
  }

  plan(eye: THREE.Vector3): void {
    this.possible.clear();
    for (const panel of this.crossed) this.possible.add(panel);
    if (this.placed) this.predict(this.last, eye);
  }

  /** A prediction can reserve a route through a wall. It cannot hide one. */
  predict(a: THREE.Vector3, b: THREE.Vector3): void {
    this.path.makeEmpty().expandByPoint(a).expandByPoint(b);
    for (const panel of this.panels) {
      if (panel.bounds.intersectsBox(this.path) && this.intersects(panel, a, b)) this.possible.add(panel);
    }
  }

  allows(hit: THREE.Intersection): boolean {
    for (const panel of this.possible) {
      if (panel.bounds.distanceToPoint(hit.point) > .04) continue;
      // Collision and render geometry can be separate, even for a single panel.
      if (panel.triangles.some(t => t.closestPointToPoint(hit.point, this.point).distanceToSquared(hit.point) < .04 ** 2)) return true;
    }
    return false;
  }

  private stillBetween(panel: Panel, eye: THREE.Vector3, feet: THREE.Vector3): boolean {
    // Keep the whole panel away from his shoulders as the eye leaves it.
    // A head-on return to his side of the wall restores it immediately.
    if (this.intersects(panel, eye, feet)) return true;
    this.side.subVectors(eye, feet).setY(0).normalize();
    this.shoulder.copy(feet).y += 2.1;
    for (const sign of [1, -1]) {
      this.shoulder.x = feet.x + sign * this.side.z;
      this.shoulder.z = feet.z - sign * this.side.x;
      if (this.intersects(panel, eye, this.shoulder)) return true;
    }
    return panel.bounds.distanceToPoint(eye) < .15 &&
      panel.triangles.some(t => t.closestPointToPoint(eye, this.point).distanceToSquared(eye) < .15 ** 2);
  }

  begin(camera: THREE.Camera, feet: THREE.Vector3): void {
    const eye = camera.position;
    this.omitted.clear();
    this.lens = camera;
    this.possible.clear();
    if (this.placed) this.predict(this.last, eye);
    this.last.copy(eye);
    this.placed = true;
    for (const panel of this.possible) this.crossed.add(panel);
    for (const panel of this.crossed) {
      if (!this.stillBetween(panel, eye, feet)) { this.crossed.delete(panel); continue; }
      let ranges = this.omitted.get(panel.mesh);
      if (!ranges) this.omitted.set(panel.mesh, ranges = []);
      ranges.push(...panel.ranges);
    }
    for (const ranges of this.omitted.values()) ranges.sort((a, b) => a.start - b.start);
  }

  end(): void { this.lens = undefined; }
}
