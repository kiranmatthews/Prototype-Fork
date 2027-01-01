import * as THREE from 'three';
import { legacyGeometryReplay } from './footMovementPolicy';
import { WorldSolids, solidContact, type SolidQuery } from './worldSolids';

/** Authored mesh walls and native moving-deck sides. Floors, ceilings and scenery retain
 * their existing native player contact paths. */
export class MeshSideCollisions {
  private readonly solids = new WorldSolids();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly contact = solidContact();

  add(mesh: THREE.Mesh, active: () => boolean, dynamic = false): void {
    const positions = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
    // Suspended decks keep an empty parent as the owner of collapse
    // state. Their separate moving board meshes supply the triangles.
    if (!positions?.count) return;
    const count = index?.count ?? positions.count, vertices: number[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const triangle = new THREE.Triangle(a, b, c), normal = new THREE.Vector3();
    let underside = false;
    for (let i = 0; i + 2 < count; i += 3) {
      a.fromBufferAttribute(positions, index ? index.getX(i) : i);
      b.fromBufferAttribute(positions, index ? index.getX(i + 1) : i + 1);
      c.fromBufferAttribute(positions, index ? index.getX(i + 2) : i + 2);
      if (triangle.getArea() < 1e-8) continue;
      triangle.getNormal(normal);
      if (normal.y < -.01) underside = true;
      if (Math.abs(normal.y) > .01) continue;
      vertices.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    }
    // A solid mesh can be much deeper or thinner than the one-metre
    // fallback for a sheet. Use its actual downward faces for head contact.
    if (mesh.userData.solidSides) mesh.userData.hasUnderside = underside;
    if (!vertices.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    this.geometries.push(geometry);
    this.solids.add(mesh, { geometry, active, dynamic });
  }

  removeMesh(mesh: THREE.Mesh): void {
    for (const surface of this.solids.surfaces) {
      if (surface.mesh !== mesh) continue;
      this.solids.remove(surface);
      const index = this.geometries.indexOf(surface.geometry);
      if (index >= 0) this.geometries.splice(index, 1)[0].dispose();
    }
  }

  /** Snapshot before movers advance, so both players sweep the same motion. */
  beginStep(): void { this.solids.beginStep(); }
  resetMotion(): void { this.solids.resetMotion(); }
  refreshMesh(mesh: THREE.Mesh): void {
    for (const surface of this.solids.surfaces) if (surface.mesh === mesh) this.solids.refresh(surface);
  }

  resolve(previous: THREE.Vector3, position: THREE.Vector3,
    half: { x: number; y: number; z: number }, normal: THREE.Vector3, ignoreContact?:SolidQuery['ignoreContact'],
    soleClearance = .25, velocity?: THREE.Vector3, localSole = false): boolean {
    if (!this.geometries.length) return false;
    // Rounded shoulders fit the same passage at every heading. Keep the
    // width independent of stance and leave overhead contacts to scenery.
    const rounded = !legacyGeometryReplay();
    const radius = rounded ? Math.max(half.x, half.z) : Math.hypot(half.x, half.z);
    if (!this.solids.resolve(previous, position, {
      low: 0, high: half.y * 2, radius,
      lateral: rounded,
      supportRadius: rounded ? n => Math.hypot(n.x * half.x, n.z * half.z)
        : n => Math.abs(n.x) * half.x + Math.abs(n.z) * half.z,
      localSole,
      soleClearance, // native platform sides also end below their rideable lip
      ignoreContact,
      ignoreGround: true,
    }, this.contact, velocity)) return false;
    normal.copy(this.contact.normal);
    return true;
  }

  dispose(): void {
    this.solids.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    this.geometries.length = 0;
  }
}
