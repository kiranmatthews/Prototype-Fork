import * as THREE from 'three';
import { UtuKit, utuMaterial } from './utuPaint';

// WHAT GOES ROUND A HEAD THAT HAS BEEN HIT: three stars and two budgerigars. While they are up there he cannot see
// straight, and that is the time to jump on him.

const HEADS = 3, STARS = 3, BIRDS = 2;
const clamp = THREE.MathUtils.clamp;

function star(): THREE.BufferGeometry {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .46 : 1; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const k = new UtuKit(); k.shade = .1; return k.add(new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: true, bevelSize: .09, bevelThickness: .09, bevelSegments: 1 }).translate(0, 0, -.11), '#ffe04a', 'glow').build();
}
/** A budgie, facing +X, a wing's length long. */
function body(): THREE.BufferGeometry {
  const k = new UtuKit(), green = '#6ccf3c', yellow = '#ffe56a';
  k.add(new THREE.SphereGeometry(.42, 12, 9), green, 'cloth', [0, 0, 0], [0, 0, .25], [1.35, .9, .85]).add(new THREE.SphereGeometry(.3, 12, 9), yellow, 'cloth', [.5, .3, 0]).add(new THREE.ConeGeometry(.17, 1, 6).rotateZ(Math.PI / 2 + .2), '#2f7ed0', 'cloth', [-.95, -.16, 0], [0, 0, 0], [1, .5, 1]).add(new THREE.ConeGeometry(.1, .2, 7).rotateZ(-Math.PI / 2 - .5), '#f0b23a', 'gloss', [.8, .24, 0]);
  for (const s of [1, -1]) k.add(new THREE.SphereGeometry(.065, 8, 6), '#17131c', 'gloss', [.62, .38, s * .24]);
  return k.build();
}
function wing(): THREE.BufferGeometry { const k = new UtuKit(); return k.add(new THREE.SphereGeometry(.5, 10, 6).translate(0, 0, .5), (_x, _y, z, o) => { o.set(z > .62 ? '#2c3a28' : '#8adf52'); }, 'cloth', [0, .12, .16], [0, 0, 0], [.62, .1, 1]).build(); }

export class UtuDaze {
  readonly group = new THREE.Group();
  private readonly material = utuMaterial();
  private readonly stars = new THREE.InstancedMesh(star(), this.material, HEADS * STARS);
  private readonly birds = new THREE.InstancedMesh(body(), this.material, HEADS * BIRDS);
  private readonly wings = new THREE.InstancedMesh(wing(), this.material, HEADS * BIRDS * 2);
  private readonly shown = new Float32Array(HEADS);
  constructor() {
    this.group.name = 'Utu daze';
    for (const m of [this.stars, this.birds, this.wings]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); }
    this.clear();
  }
  clear(): void { this.shown.fill(0); for (const m of [this.stars, this.birds, this.wings]) { for (let i = 0; i < m.count; i++) m.setMatrixAt(i, _none); m.instanceMatrix.needsUpdate = true; } }

  /** Round head `i`: its crown, how big it is, and whether it is spinning. `behind`: they keep to the far side of it, out
   * of the way of what there is to be seen on top. Drawn. */
  place(i: number, crown: THREE.Vector3, size: number, on: boolean, time: number, dt: number, behind = false): void {
    const k = this.shown[i] = clamp(this.shown[i] + dt * (on ? 4 : -5), 0, 1), r = size * (1.25 + .25 * (1 - k)), big = size * .3 * k * (2 - k);
    if (k <= 0 && !on) { for (let j = 0; j < STARS; j++) this.stars.setMatrixAt(i * STARS + j, _none); for (let j = 0; j < BIRDS; j++) { this.birds.setMatrixAt(i * BIRDS + j, _none); for (const s of [0, 1]) this.wings.setMatrixAt((i * BIRDS + j) * 2 + s, _none); } }
    else for (let j = 0; j < STARS + BIRDS; j++) {
      const a = time * 3.1 + j / (STARS + BIRDS) * Math.PI * 2 + i, bird = j >= STARS ? j - STARS : -1;
      _p.set(crown.x + Math.cos(a) * r * (behind ? 1.25 : 1), crown.y + size * .34 + Math.sin(a) * r * .2 * (behind ? -1 : 1) + Math.sin(time * 5 + j * 2) * size * .07, crown.z + (behind ? -size * 1.1 - Math.abs(Math.sin(a)) * r : Math.sin(a) * r));
      if (bird < 0) { this.stars.setMatrixAt(i * STARS + j, _m.compose(_p, _q.setFromEuler(_e.set(0, Math.sin(time * 2 + j) * .5, time * 2.4 + j)), _s.setScalar(big))); continue; }
      const id = i * BIRDS + bird; _m.compose(_p, _q.setFromEuler(_e.set(0, -a - Math.PI / 2, 0)), _s.setScalar(big * 1.35)); this.birds.setMatrixAt(id, _m);
      const flap = Math.sin(time * 26 + bird * 2) * .8 + .25;
      for (const s of [0, 1]) this.wings.setMatrixAt(id * 2 + s, _n.makeRotationX(s ? Math.PI + flap : -flap).premultiply(_m));
    }
    for (const m of [this.stars, this.birds, this.wings]) m.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.group.removeFromParent(); for (const m of [this.stars, this.birds, this.wings]) { m.geometry.dispose(); m.dispose(); } this.material.dispose(); }
}
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _none = new THREE.Matrix4().makeScale(0, 0, 0);
