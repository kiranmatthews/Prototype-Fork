import * as THREE from 'three';
import { UTU_SLAB } from '../levels/utu-boys';

const S = UTU_SLAB;

/** The slab and the road under it (stand-in). */
export class UtuRoad {
  readonly group = new THREE.Group();
  readonly slab = new THREE.Group();
  private readonly made: { dispose(): void }[] = [];
  private readonly stripes: THREE.InstancedMesh;
  private readonly shadow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly rim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** How far the slab has been dragged (m), now and a step ago. */
  travelled = 0; private before = 0;

  constructor() {
    this.group.name = 'Utu road';
    const mat = (color: string): THREE.MeshStandardMaterial => { const m = new THREE.MeshStandardMaterial({ color, roughness: .95 }); this.made.push(m); return m; };
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh => { this.made.push(g); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; parent.add(o); return o; };
    mesh(new THREE.BoxGeometry(S.half * 2, S.thick, S.deep * 2), mat('#9b958d'), 0, -S.thick / 2, 0, this.slab).castShadow = true;
    mesh(new THREE.PlaneGeometry(900, 400).rotateX(-Math.PI / 2), mat('#b5653a'), 0, S.road - .05, -160, this.group);
    mesh(new THREE.PlaneGeometry(900, 26).rotateX(-Math.PI / 2), mat('#3b3a40'), 0, S.road, -5, this.group);
    const dash = new THREE.BoxGeometry(4, .04, .35); this.made.push(dash);
    this.stripes = new THREE.InstancedMesh(dash, mat('#e8d8a0'), 40);
    this.stripes.frustumCulled = false;
    this.group.add(this.stripes, this.slab);
    // Where something is about to come down: its shadow, with a hot rim.
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(1.5, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1a0c08', transparent: true, opacity: 0, depthWrite: false }));
    this.rim = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.62, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a1c', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    this.made.push(this.shadow.geometry, this.shadow.material, this.rim.geometry, this.rim.material);
    for (const m of [this.shadow, this.rim]) { m.visible = false; m.renderOrder = 3; this.group.add(m); }
    this.present(1);
  }
  /** Mark a place on the slab, 0..1 (0: nothing there). */
  mark(x: number, k: number): void {
    for (const m of [this.shadow, this.rim]) { m.visible = k > .01; m.position.set(x, m === this.rim ? .035 : .03, 0); }
    this.shadow.material.opacity = .55 * k; this.shadow.scale.setScalar(.45 + .55 * k); this.rim.material.opacity = k; this.rim.scale.setScalar(2.2 - 1.2 * k);
  }
  update(dt: number, speed: number): void { this.before = this.travelled; this.travelled += speed * dt; }
  present(alpha: number): void {
    const d = this.before + (this.travelled - this.before) * alpha;
    for (let i = 0; i < 40; i++) { _m.makeTranslation(-160 + ((i * 8 - d) % 320 + 320) % 320, S.road + .03, -7); this.stripes.setMatrixAt(i, _m); }
    this.stripes.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.group.removeFromParent(); this.stripes.dispose(); for (const m of this.made) m.dispose(); }
}
const _m = new THREE.Matrix4();
