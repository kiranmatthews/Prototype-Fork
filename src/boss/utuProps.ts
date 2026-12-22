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

/** The nitro bottle slung under the Hog. */
export class UtuBottle extends UtuProp {
  private readonly glass: THREE.MeshStandardMaterial;
  constructor() {
    super('Utu bottle');
    this.glass = this.paint('#0b6f86', { emissive: '#1fe0ff', emissiveIntensity: 1.6, roughness: .3 });
    const steel = this.paint('#c8ccd4', { metalness: .5, roughness: .35 });
    this.mesh(new THREE.CapsuleGeometry(.36, 1.1, 8, 18).rotateZ(Math.PI / 2), this.glass);
    for (const x of [-.42, .42]) this.mesh(new THREE.TorusGeometry(.38, .06, 8, 22).rotateY(Math.PI / 2), steel).position.x = x;
    this.mesh(new THREE.CylinderGeometry(.13, .17, .34, 12).rotateZ(Math.PI / 2), steel).position.x = 1.02;
  }
  /** Beats like something about to go off. */
  pulse(time: number): void { this.glass.emissiveIntensity = 1.5 + .9 * Math.max(0, Math.sin(time * 9)); }
}

export const BALL_R = .86;
/** The flail's head: what is left of two motorbikes, crushed into a ball. */
export class UtuBall extends UtuProp {
  /** 0..1 each: red hot, and gone cold. */
  heat = 1; cold = 0;
  private readonly core: THREE.MeshStandardMaterial;
  constructor() {
    super('Utu flail');
    this.core = this.paint('#5b5560', { metalness: .4, roughness: .5, flatShading: true });
    const steel = this.paint('#a9adb6', { metalness: .55, roughness: .35 }), rubber = this.paint('#18171b', { roughness: .9 });
    this.mesh(new THREE.DodecahedronGeometry(BALL_R * .92, 1), this.core);
    const wheel = new THREE.Group(); wheel.rotation.set(.5, .7, 0); this.root.add(wheel);
    this.mesh(new THREE.TorusGeometry(BALL_R * .8, .2, 10, 26), rubber, wheel);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 1 - (i + .5) * 2 / 9, r = Math.sqrt(1 - y * y), g = new THREE.CylinderGeometry(.04, .13, .42, 7); g.translate(0, BALL_R * .98, 0);
      const spike = this.mesh(g, i % 3 ? steel : this.core); spike.quaternion.setFromUnitVectors(_up, _d.set(r * Math.cos(a), y, r * Math.sin(a)));
    }
  }
  override present(alpha: number): void {
    super.present(alpha);
    this.core.emissive.setRGB(1 * this.heat + .02 * this.cold, .2 * this.heat + .8 * this.cold, .02 * this.heat + 1 * this.cold); this.core.emissiveIntensity = 1.35 * Math.max(this.heat, this.cold);
  }
}

/** A koala spread flat against the sky: the picture on every sign out here, and the hole he leaves in the last one. */
export function koalaOutline(scale: number): THREE.Vector2[] {
  const half: [number, number][] = [[0, 1.6], [.34, 1.58], [.52, 1.74], [.86, 1.96], [1.16, 1.8], [1.22, 1.46], [1.02, 1.2], [.76, 1.1], [.72, .88], [.62, .64],
    [1.1, .8], [1.72, 1.1], [2.02, 1.04], [2.04, .74], [1.52, .34], [.96, .02], [.93, -.4], [.95, -.74], [1.36, -1.08], [1.72, -1.34], [1.72, -1.64], [1.34, -1.72], [.8, -1.42], [.34, -1.2], [0, -1.12]];
  const all = [...half, ...half.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])].map(([x, y]) => new THREE.Vector3(x * scale, y * scale, 0));
  return new THREE.CatmullRomCurve3(all, true, 'catmullrom', .5).getPoints(150).slice(0, -1).map(p => new THREE.Vector2(p.x, p.y));
}

/** The last sign: a yellow diamond as big as a house, with a koala on it. */
export class UtuSign extends UtuProp {
  private readonly whole = new THREE.Group();
  private readonly holed = new THREE.Group();
  /** The piece he takes out of it. */
  readonly plate: UtuProp;
  static readonly R = 11;
  constructor() {
    super('Utu sign');
    const R = UtuSign.R, yellow = this.paint('#f6b51c', { roughness: .55, side: THREE.DoubleSide }), black = this.paint('#17151a', { roughness: .7, side: THREE.DoubleSide }), post = this.paint('#7c7f88', { metalness: .4, roughness: .5 });
    const diamond = (r: number): THREE.Shape => { const c = r * .1, s = new THREE.Shape(); s.moveTo(c, r - c); s.quadraticCurveTo(0, r, -c, r - c); s.lineTo(-r + c, c); s.quadraticCurveTo(-r, 0, -r + c, -c); s.lineTo(-c, -r + c); s.quadraticCurveTo(0, -r, c, -r + c); s.lineTo(r - c, -c); s.quadraticCurveTo(r, 0, r - c, c); s.lineTo(c, r - c); return s; };
    const koala = koalaOutline(R * .235);
    const frame = diamond(R * .93); frame.holes.push(new THREE.Path(diamond(R * .885).getPoints(6)));
    const face = (hole: boolean): THREE.Group => {
      const g = new THREE.Group(), s = diamond(R);
      if (hole) s.holes.push(new THREE.Path(koala));
      this.mesh(new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false }), yellow, g).position.z = -.22;
      this.mesh(new THREE.ShapeGeometry(frame), black, g).position.z = .03;
      return g;
    };
    this.whole.add(face(false)); this.mesh(new THREE.ShapeGeometry(new THREE.Shape(koala)), black, this.whole).position.z = .04;
    this.holed.add(face(true)); this.holed.visible = false;
    for (const x of [-2.6, 2.6]) this.mesh(new THREE.BoxGeometry(.7, R * 2.6, .7), post).position.set(x, -R * 1.35, -.7);
    this.root.add(this.whole, this.holed);
    const plate = this.plate = new UtuProp('Utu plate');
    this.mesh(new THREE.ExtrudeGeometry(new THREE.Shape(koala), { depth: .16, bevelEnabled: false }), black, plate.root);
  }
  punch(on: boolean): void { this.whole.visible = !on; this.holed.visible = on; }
}
const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
