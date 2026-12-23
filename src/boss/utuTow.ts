import * as THREE from 'three';
import { linkGeometry } from './utuChain';

const LINKS = 18;

/** The tow: a short length of the same chain from whoever is out in front to the staple in the slab's end. */
export class UtuTow {
  readonly links: THREE.InstancedMesh;
  /** Hooked on at both ends, and how tight it is (0 slack, 1 straight). */
  on = false; tight = 1;
  readonly from = new THREE.Vector3(); readonly to = new THREE.Vector3();
  private readonly was = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly material = new THREE.MeshStandardMaterial({ color: '#8f949e', metalness: .55, roughness: .42 });
  constructor() { this.links = new THREE.InstancedMesh(linkGeometry(.62, .42, .085), this.material, LINKS); this.links.name = 'Utu tow'; this.links.frustumCulled = false; this.links.castShadow = true; this.links.visible = false; this.links.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  /** Before its ends are moved for a step. */
  keep(): void { this.was[0].copy(this.from); this.was[1].copy(this.to); }
  present(alpha: number): void {
    this.links.visible = this.on;
    if (!this.on) return;
    const a = _a.lerpVectors(this.was[0], this.from, alpha), b = _b.lerpVectors(this.was[1], this.to, alpha), length = a.distanceTo(b), n = Math.min(LINKS, Math.max(2, Math.round(length / .42))), sag = (1 - this.tight) * 1.1 + .1;
    this.links.count = n;
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n;
      _p.lerpVectors(a, b, u); _p.y -= sag * 4 * u * (1 - u); _t.copy(b).sub(a); _t.y -= sag * 4 * (1 - 2 * u); _t.normalize();
      _q.setFromUnitVectors(_x, _t).multiply(_r.setFromAxisAngle(_x, i % 2 ? Math.PI / 2 : .1));
      this.links.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(1)));
    }
    this.links.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.links.removeFromParent(); this.links.geometry.dispose(); this.material.dispose(); this.links.dispose(); }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _x = new THREE.Vector3(1, 0, 0), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4();
