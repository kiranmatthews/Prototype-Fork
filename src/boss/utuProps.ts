import * as THREE from 'three';

const lerp = THREE.MathUtils.lerp;

/** A loose thing: placed (or thrown) each step, drawn between steps. */
export class UtuProp {
  readonly root = new THREE.Group();
  readonly at = new THREE.Vector3(0, -60, 0);
  readonly v = new THREE.Vector3();
  /** Turn about the lens axis (a wheel rolling, a thing tumbling) and its rate. */
  turn = 0; w = 0;
  protected readonly made: { dispose(): void }[] = [];
  private readonly prev = new THREE.Vector3(0, -60, 0);
  private turnPrev = 0;
  constructor(name: string) { this.root.name = name; this.root.visible = false; }
  protected mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.root): THREE.Mesh {
    this.made.push(g); const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
  }
  protected paint(color: string, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial({ color, roughness: .8, ...o }); this.made.push(m); return m; }
  get shown(): boolean { return this.root.visible; }
  /** Put it somewhere at once. */
  put(x: number, y: number, z: number): void { this.at.set(x, y, z); this.prev.copy(this.at); this.turnPrev = this.turn; this.v.set(0, 0, 0); this.w = 0; this.root.visible = true; this.present(1); }
  away(): void { this.root.visible = false; this.v.set(0, 0, 0); }
  update(dt: number, gravity = 0): void {
    this.prev.copy(this.at); this.turnPrev = this.turn;
    if (!this.root.visible) return;
    this.v.y -= gravity * dt; this.at.addScaledVector(this.v, dt); this.turn += this.w * dt;
  }
  present(alpha: number): void {
    if (!this.root.visible) return;
    this.root.position.lerpVectors(this.prev, this.at, alpha); this.root.rotation.z = lerp(this.turnPrev, this.turn, alpha);
  }
  dispose(): void { this.root.removeFromParent(); for (const m of this.made) m.dispose(); }
}

export const TYRE_R = .74;
/** A spare tyre with a cyan whitewall. */
export class UtuTyre extends UtuProp {
  constructor() {
    super('Utu tyre');
    const rubber = this.paint('#1b1a1e', { roughness: .9 }), wall = this.paint('#0d5c70', { emissive: '#22e4ff', emissiveIntensity: 1.5 });
    this.mesh(new THREE.TorusGeometry(TYRE_R - .25, .25, 14, 30), rubber);
    for (const z of [-.17, .17]) this.mesh(new THREE.TorusGeometry(TYRE_R - .27, .075, 8, 30), wall).position.z = z;
    // (three spokes of light, so its roll can be seen)
    for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(.09, .3, .5); g.translate(0, TYRE_R - .1, 0); g.rotateZ(i * Math.PI * 2 / 3); this.mesh(g, wall); }
  }
}
