import * as THREE from 'three';

export type BikeKind = 'torch' | 'lash' | 'hog';
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

/** Where things are on a bike, in its own frame: forward +X, up +Y, the ground at 0 midway between the wheels. */
export interface BikePlan { wheel: number; tyre: number; front: number; rear: number; seat: readonly [number, number, number]; bars: readonly [number, number, number]; peg: readonly [number, number, number]; track: number; belly: number; }
export const BIKE_PLANS: Record<BikeKind, BikePlan> = {
  torch: { wheel: 1.35, tyre: .5, front: 2.9, rear: -2.5, seat: [-1.0, 2.2, 0], bars: [1.35, 3.3, .95], peg: [.3, .75, .8], track: 0, belly: .7 },
  lash: { wheel: 1.42, tyre: .4, front: 3.5, rear: -2.3, seat: [-1.05, 2.05, 0], bars: [1.5, 3.7, 1.0], peg: [1.1, .8, .7], track: 0, belly: .7 },
  hog: { wheel: 2.35, tyre: 1.25, front: 3.9, rear: -3.9, seat: [-1.7, 5.3, 0], bars: [1.3, 7.4, 1.7], peg: [.6, 4.5, 1.7], track: 3.75, belly: 3.32 },
};

/** A motorbike (or the Hog): placed each step, drawn between steps. */
export class UtuBike {
  readonly root = new THREE.Group();
  readonly plan: BikePlan;
  /** Level space: the ground under its middle; its heading (0 faces east), wheelie (+ nose up) and lean (+ away from the lens). */
  readonly at = new THREE.Vector3();
  heading = 0; pitch = 0; roll = 0;
  /** 0..1: how far its near wheels are faded out, so what is between them can be seen. */
  ghost = 0;
  private readonly fading: THREE.MeshStandardMaterial[] = [];
  private readonly prev = { p: new THREE.Vector3(), h: 0, t: 0, r: 0 };
  private readonly now = { p: new THREE.Vector3(), h: 0, t: 0, r: 0 };
  private readonly wheels: THREE.Object3D[] = [];
  private readonly made: (THREE.BufferGeometry | THREE.Material)[] = [];
  private spin = 0; private spinPrev = 0;
  readonly matrix = new THREE.Matrix4();

  constructor(readonly kind: BikeKind) {
    const p = this.plan = BIKE_PLANS[kind];
    this.root.name = `${kind} bike`;
    const mat = (color: string, metalness = 0, roughness = .7): THREE.MeshStandardMaterial => { const m = new THREE.MeshStandardMaterial({ color, metalness, roughness }); this.made.push(m); return m; };
    const rubber = mat('#17171a', 0, .9), steel = mat('#9aa0a8', .4, .35), paint = mat(kind === 'torch' ? '#d2521c' : kind === 'lash' ? '#7b1fa0' : '#7d1f1b', .2, .35);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, parent: THREE.Object3D = this.root): THREE.Mesh => {
      this.made.push(g); const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
    };
    const farSet = [rubber, steel] as const, nearSet = p.track ? [mat('#17171a', 0, .9), mat('#9aa0a8', .4, .35)] as const : farSet;
    if (p.track) for (const m of nearSet) { m.transparent = true; this.fading.push(m); }
    for (const x of [p.front, p.rear]) for (const z of p.track ? [-p.track, p.track] : [0]) {
      const wheel = new THREE.Group(); wheel.position.set(x, p.wheel, z); this.root.add(wheel); this.wheels.push(wheel);
      const [rubber, steel] = z > 0 ? nearSet : farSet;
      add(new THREE.CylinderGeometry(p.wheel, p.wheel, p.tyre * 2 * .8, 28), rubber, 0, 0, 0, Math.PI / 2, 0, 0, wheel);
      add(new THREE.CylinderGeometry(p.wheel * .5, p.wheel * .5, p.tyre * 1.7, 6), steel, 0, 0, 0, Math.PI / 2, 0, 0, wheel);
    }
    if (kind === 'hog') {
      add(new THREE.BoxGeometry(10.4, 1.3, 4.6), paint, 0, p.belly + .65, 0);
      add(new THREE.BoxGeometry(4.6, 1.2, 3), steel, 2.4, p.belly + 1.9, 0);
    } else {
      add(new THREE.BoxGeometry(2.6, .8, .8), paint, .35, 2.35, 0);
      add(new THREE.BoxGeometry(1.7, 1.1, 1), steel, .1, 1.35, 0);
      add(new THREE.CylinderGeometry(.09, .09, 2.8), steel, (p.front + p.bars[0]) / 2, 2.2, .35, 0, 0, Math.atan2(p.front - p.bars[0], 2.1));
      add(new THREE.CylinderGeometry(.09, .09, 2), steel, p.bars[0], p.bars[1], 0, Math.PI / 2);
    }
  }

  /** A point of the bike's own frame in level space, as of this step. */
  point(p: readonly [number, number, number], out: THREE.Vector3, mirror = 1): THREE.Vector3 {
    return out.set(p[0], p[1], p[2] * mirror).applyMatrix4(this.matrix);
  }

  snap(): void { this.update(0, 0); this.keep(this.prev); this.spinPrev = this.spin; }
  private keep(to: { p: THREE.Vector3; h: number; t: number; r: number }): void { to.p.copy(this.now.p); to.h = this.now.h; to.t = this.now.t; to.r = this.now.r; }

  /** `speed`: the road's, under its wheels. */
  update(dt: number, speed: number): void {
    this.keep(this.prev); this.spinPrev = this.spin;
    this.now.p.copy(this.at); this.now.h = this.heading; this.now.t = this.pitch; this.now.r = this.roll;
    this.spin -= speed / this.plan.wheel * dt;
    this.compose(this.now.p, this.now.h, this.now.t, this.now.r, this.matrix);
  }
  private compose(p: THREE.Vector3, h: number, t: number, r: number, out: THREE.Matrix4): void {
    // (a wheelie turns about the wheel that stays down)
    const pivot = t >= 0 ? this.plan.rear : this.plan.front;
    _q.setFromEuler(_e.set(r, h, t, 'YZX'));
    _v.set(pivot, 0, 0).applyQuaternion(_q);
    _u.set(pivot * Math.cos(h), 0, -pivot * Math.sin(h)).add(p).sub(_v);
    out.compose(_u, _q, _one);
  }

  present(alpha: number): void {
    const a = clamp(alpha, 0, 1), A = this.prev, B = this.now;
    _p.lerpVectors(A.p, B.p, a);
    this.compose(_p, lerp(A.h, B.h, a), lerp(A.t, B.t, a), lerp(A.r, B.r, a), _m);
    _m.decompose(this.root.position, this.root.quaternion, this.root.scale);
    for (const w of this.wheels) w.rotation.z = lerp(this.spinPrev, this.spin, a);
    for (const m of this.fading) { m.opacity = 1 - .82 * this.ghost; m.depthWrite = this.ghost < .5; }
  }

  dispose(): void { this.root.removeFromParent(); for (const m of this.made) m.dispose(); }
}
const _v = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
