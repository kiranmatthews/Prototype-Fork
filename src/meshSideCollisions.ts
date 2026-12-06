import * as THREE from 'three';
import { WorldSolids, solidContact, type SolidQuery } from './worldSolids';

/** Authored mesh walls and native moving-deck sides. Floors, ceilings and scenery retain
 * their existing native player contact paths. A mesh that names its own wall
 * tilt (`userData.wallNormalY`, an imported park collider) also gives up every
 * face that leans less than that: tilted walls, overhangs and undersides. */
export class MeshSideCollisions {
  private readonly solids = new WorldSolids();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly contact = solidContact();

  add(mesh: THREE.Mesh, active: () => boolean, dynamic = false): void {
    const positions = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
    const count = index?.count ?? positions.count, vertices: number[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const triangle = new THREE.Triangle(a, b, c), normal = new THREE.Vector3();
    const wall = mesh.userData.wallNormalY as number | undefined;
    if (wall !== undefined) mesh.updateWorldMatrix(true, false);
    for (let i = 0; i + 2 < count; i += 3) {
      a.fromBufferAttribute(positions, index ? index.getX(i) : i);
      b.fromBufferAttribute(positions, index ? index.getX(i + 1) : i + 1);
      c.fromBufferAttribute(positions, index ? index.getX(i + 2) : i + 2);
      if (triangle.getArea() < 1e-8) continue;
      triangle.getNormal(normal);
      if (wall === undefined ? Math.abs(normal.y) > .01 : normal.transformDirection(mesh.matrixWorld).y > wall) continue;
      vertices.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    }
    if (!vertices.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    this.geometries.push(geometry);
    this.solids.add(mesh, { geometry, active, dynamic });
  }

  /** Snapshot before movers advance, so both players sweep the same motion. */
  beginStep(): void { this.solids.beginStep(); }
  resetMotion(): void { this.solids.resetMotion(); }

  resolve(previous: THREE.Vector3, position: THREE.Vector3,
    half: { x: number; y: number; z: number }, normal: THREE.Vector3, ignoreContact?:SolidQuery['ignoreContact']): boolean {
    if (!this.geometries.length) return false;
    // Keep the native box's horizontal reach even while crouching. A round
    // capsule constrained by the short stance would shrink its X/Z footprint.
    const radius = Math.hypot(half.x, half.z);
    if (!this.solids.resolve(previous, position, {
      low: 0, high: half.y * 2, radius,
      supportRadius: n => Math.abs(n.x) * half.x + Math.abs(n.z) * half.z,
      soleClearance: .25, // native platform sides also end below their rideable lip
      ignoreContact,
      ignoreGround: true,
    }, this.contact)) return false;
    normal.copy(this.contact.normal);
    return true;
  }

  dispose(): void {
    this.solids.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    this.geometries.length = 0;
  }
}
