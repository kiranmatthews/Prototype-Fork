import * as THREE from 'three';
import { cutSheet, gangArt } from './utuInk';
import { UtuKit, utuMaterial, utuMesh, type Paint, type UtuMaterial, type V3 } from './utuPaint';

const lerp = THREE.MathUtils.lerp;
const CHROME = '#dfe4ea', STEEL = '#8d939d', IRON = '#3a383f', RUBBER = '#1d1b20', CYAN = '#22d6f2';

const haloVertex = 'varying vec2 vH; void main() { vH = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const haloFragment = 'varying vec2 vH; uniform vec4 glow; void main() { float r = length(vH), k = pow(max(0., 1. - r), 2.3) * smoothstep(1., .5, r) * glow.w; if (k < .0006) discard; gl_FragColor = vec4(glow.rgb * k, 1.);\n#include <colorspace_fragment>\ngl_FragColor.a = min(1., k * .55); }';
/** The light round something that burns, or that can be sent back. */
export class UtuHalo {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly glow = new THREE.Vector4(0, 0, 0, 0);
  constructor(across: number, back = .45) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: haloVertex, fragmentShader: haloFragment, uniforms: { glow: { value: this.glow } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false }));
    this.mesh.scale.setScalar(across); this.mesh.position.z = -back; this.mesh.renderOrder = 4; this.mesh.name = 'Utu halo';
  }
  hot(k: number): void { this.glow.set(1.1, .36, .05, k); }
  cold(k: number): void { this.glow.set(.08, .8, 1, k); }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

const orbitVertex = 'attribute float along; varying float vA; varying float vY; void main() { vA = along; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const orbitFragment = 'varying float vA; varying float vY; uniform float power; void main() { float k = pow(vA, 1.6) * smoothstep(1., .93, vA) * pow(max(0., 1. - abs(vY) * 7.), 1.4) * power; if (k < .004) discard; gl_FragColor = vec4(mix(vec3(.05, .75, 1.), vec3(.9, 1., 1.), vA * vA) * k * 1.5, 1.);\n#include <colorspace_fragment>\ngl_FragColor.a = min(1., k * .6); }';
/** What says of a thing that it can be spun: arcs of light that go round it, as they go round him when he spins. Whatever
 * has them can be sent back with one. */
export class UtuOrbit {
  readonly group = new THREE.Group();
  private readonly material = new THREE.ShaderMaterial({ vertexShader: orbitVertex, fragmentShader: orbitFragment, uniforms: { power: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, toneMapped: false });
  private readonly shape: THREE.BufferGeometry;
  private readonly arcs: THREE.Mesh[] = [];
  constructor(across: number) {
    const n = 44, long = Math.PI * 1.15, at: number[] = [], along: number[] = [], index: number[] = [];
    for (let i = 0; i <= n; i++) { const a = i / n * long; for (const y of [-.19, 0, .19]) { at.push(Math.cos(a), y, -Math.sin(a)); along.push(i / n); } if (i < n) for (const k of [0, 1]) { const v = i * 3 + k; index.push(v, v + 3, v + 1, v + 1, v + 3, v + 4); } }
    this.shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('along', new THREE.Float32BufferAttribute(along, 1)); this.shape.setIndex(index);
    for (const tilt of [.34, -.2]) { const lean = new THREE.Group(), arc = new THREE.Mesh(this.shape, this.material); lean.rotation.set(.36, 0, tilt); lean.position.y = tilt * .7; arc.renderOrder = 7; arc.name = 'Utu orbit'; lean.add(arc); this.group.add(lean); this.arcs.push(arc); }
    this.group.scale.setScalar(across / 2); this.show(0, 0);
  }
  /** `k`: how plainly (0: not at all). */
  show(k: number, time: number, rate = 7.5): void {
    this.group.visible = k > .01; this.material.uniforms.power.value = k;
    for (const [i, arc] of this.arcs.entries()) arc.rotation.y = time * rate * (1 + i * .18) + i * 2.6;
  }
  dispose(): void { this.shape.dispose(); this.material.dispose(); this.group.removeFromParent(); }
}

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
  protected kit(k: UtuKit, m: THREE.Material, parent: THREE.Object3D = this.root): THREE.Mesh { const o = utuMesh(k, m, this.root.name); this.made.push(o.geometry); parent.add(o); return o; }
  protected coat(options: THREE.MeshStandardMaterialParameters = {}): UtuMaterial { const m = utuMaterial(options); this.made.push(m); return m; }
  protected halo(across: number, back?: number): UtuHalo { const h = new UtuHalo(across, back); this.made.push(h); this.root.add(h.mesh); return h; }
  /** (it stays level, however the thing in the middle of it is turned) */
  protected orbit(across: number): UtuOrbit { const o = this.ringed = new UtuOrbit(across); this.made.push(o); this.root.add(o.group); return o; }
  private ringed: UtuOrbit | null = null;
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
    if (this.ringed) this.ringed.group.rotation.z = -this.root.rotation.z;
  }
  dispose(): void { this.root.removeFromParent(); for (const m of this.made) m.dispose(); }
}

/** A tyre of outer radius r and half-width h, blocks round it, on a given kit; turned any way. */
function tyre(k: UtuKit, r: number, h: number, blocks: number, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]): void {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1));
  k.add(new THREE.LatheGeometry([[r * .58, -h * .6], [r * .76, -h], [r * .93, -h * .94], [r * .96, -h * .5], [r * .96, h * .5], [r * .93, h * .94], [r * .76, h], [r * .58, h * .6]].map(([a, b]) => new THREE.Vector2(a, b)), 34).rotateX(Math.PI / 2).applyMatrix4(m), RUBBER, 'cloth');
  for (let i = 0; i < blocks; i++) for (const s of [1, -1]) {
    const a = (i + (s > 0 ? 0 : .5)) / blocks * Math.PI * 2, g = new THREE.BoxGeometry(r * .13, r * 3.5 / blocks, h);
    k.add(g.rotateX(s * -.24).rotateZ(a).translate(Math.cos(a) * r * .95, Math.sin(a) * r * .95, s * h * .48).applyMatrix4(m), '#2b292f', 'cloth');
  }
}

export const TYRE_R = .74;
/** A spare tyre with a cyan whitewall, and three marks on it, so its roll can be seen. */
export class UtuTyre extends UtuProp {
  private readonly rings: UtuOrbit;
  private readonly light: UtuHalo;
  private readonly rubber: UtuMaterial;
  constructor() {
    super('Utu tyre');
    const k = new UtuKit(), r = TYRE_R; k.shade = .15; tyre(k, r, .27, 16);
    for (const s of [1, -1]) {
      k.turned([[r * .6, s * .215], [r * .7, s * .285], [r * .8, s * .285], [r * .86, s * .262]], CYAN, 'glow', [0, 0, 0], 34);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; k.add(new THREE.BoxGeometry(r * .5, .11, .05), CYAN, 'glow', [Math.cos(a) * r * .72, Math.sin(a) * r * .72, s * .275], [0, 0, a]); }
      k.turned([[r * .36, s * .1], [r * .56, s * .2], [r * .62, s * .22]], CHROME, 'chrome', [0, 0, 0], 26);
    }
    k.turned([[0, .16], [.12, .15], [.16, .04], [.34 * r, .05], [.4 * r, .12], [.4 * r, -.12], [.34 * r, -.05], [.16, -.04], [.12, -.15], [0, -.16]], STEEL, 'steel', [0, 0, 0], 20);
    this.rubber = this.coat({ side: THREE.DoubleSide }); this.kit(k, this.rubber); this.light = this.halo(3.8); this.rings = this.orbit(2.5); this.spent(false);
  }
  /** On its way to be sent back, or not. */
  invite(k: number, time: number): void { this.rings.show(k, time); }
  /** It has been sent back, and nobody need look at it any more: its lights are out. */
  spent(out: boolean): void { this.light.cold(out ? 0 : .75); this.rubber.flash.set(.05, .05, .06, out ? .8 : 0); }
}

/** The nitro bottle slung under the Hog. */
export class UtuBottle extends UtuProp {
  private readonly glass: UtuMaterial;
  private readonly light = this.halo(4.6);
  private readonly rings = this.orbit(3.1);
  constructor() {
    super('Utu bottle');
    this.glass = this.coat();
    const body = new UtuKit(); body.shade = .12;
    body.add(new THREE.CapsuleGeometry(.36, 1.1, 10, 22).rotateZ(Math.PI / 2), '#12b4d6', 'glow').add(new THREE.CapsuleGeometry(.1, 1.0, 6, 10).rotateZ(Math.PI / 2), '#d9fbff', 'glow', [-.05, .2, .27]);
    this.kit(body, this.glass);
    const k = new UtuKit();
    for (const x of [-.46, .44]) { k.add(new THREE.TorusGeometry(.385, .055, 8, 24).rotateY(Math.PI / 2), CHROME, 'chrome', [x, 0, 0]).rod([x, .36, 0], [x, .74, 0], .06, IRON, 'steel').add(new THREE.BoxGeometry(.2, .1, .22), CHROME, 'chrome', [x, .42, 0]); }
    k.add(new THREE.CylinderGeometry(.13, .2, .26, 14).rotateZ(-Math.PI / 2), CHROME, 'chrome', [.98, 0, 0]).add(new THREE.CylinderGeometry(.08, .08, .3, 10).rotateZ(-Math.PI / 2), STEEL, 'steel', [1.2, 0, 0]).add(new THREE.TorusGeometry(.17, .045, 7, 16).rotateY(Math.PI / 2), '#c42a1c', 'gloss', [1.28, 0, 0]);
    k.tube([[1.12, .1, 0], [1.2, .4, .05], [1.0, .62, .1], [.7, .72, .1]], .05, '#c42a1c', 'leather', 7, 14);
    this.kit(k, this.coat());
  }
  /** Beats like something about to go off. */
  pulse(time: number): void { const k = Math.pow(Math.max(0, Math.sin(time * 9)), 2); this.glass.flash.set(.72, 1.25, 1.35, .55 * k); this.light.cold(.8 + .5 * k); this.rings.show(1, time); }
}

export const BALL_R = .86;
/** The flail's head: what is left of two motorbikes, crushed into a ball round something red hot. */
export class UtuBall extends UtuProp {
  /** 0..1 each: red hot, and gone cold. */
  heat = 1; cold = 0;
  private readonly core: THREE.MeshStandardMaterial;
  private readonly scrap: UtuMaterial;
  private readonly light = this.halo(BALL_R * 5.2);
  private readonly rings = this.orbit(BALL_R * 3.3);
  /** Where he has to get past it: over it (1), under it (-1), or neither. Its light keeps to the other side. */
  pass = 0; private passed = 0;
  /** It can be spun (0..1), and by what clock. */
  invite(k: number, time: number): void { this.rings.show(k, time); }
  constructor() {
    super('Utu flail');
    this.core = new THREE.MeshStandardMaterial({ color: '#3b3036', roughness: .8 }); this.made.push(this.core);
    this.mesh(new THREE.IcosahedronGeometry(BALL_R * .8, 3), this.core);
    this.scrap = this.coat({ side: THREE.DoubleSide });
    const k = new UtuKit(), r = BALL_R; k.shade = .2;
    // Two of their wheels, one bent round the other.
    tyre(k, r * .98, .17, 13, [0, 0, .02], [.5, .75, 0]); tyre(k, r * .84, .15, 12, [.06, .1, 0], [1.35, -.35, .4]);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; k.add(new THREE.CylinderGeometry(.018, .018, r * 1.15, 5).translate(0, r * .3, 0).rotateZ(a).rotateY(.75).rotateX(.5), CHROME, 'chrome'); }
    // A cylinder head, a purple tank and an orange one, and pipes, stove in between them.
    for (let i = 0; i < 5; i++) k.add(new THREE.CylinderGeometry(i % 2 ? .24 : .3, i % 2 ? .24 : .3, .07, 14).translate(0, .52 + i * .075, 0).rotateZ(.9).rotateY(.4), i % 2 ? IRON : STEEL, 'steel');
    k.add(new THREE.SphereGeometry(.34, 14, 10), CHROME, 'chrome', [-.74, .44, .22], [0, 0, .9], [1, .6, 1]);
    k.add(new THREE.SphereGeometry(.52, 16, 12), '#7c2ab0', 'gloss', [.42, -.36, .34], [.5, .2, .6], [1, .66, .8]).add(new THREE.SphereGeometry(.5, 16, 12), '#e0561a', 'gloss', [.3, .5, -.3], [-.4, .4, .3], [1.05, .7, .8]);
    k.tube([[-.7, -.5, .3], [-.2, -.86, .42], [.4, -.84, .1], [.86, -.36, -.3]], .1, '#c79a5e', 'chrome', 8, 18).tube([[-.86, 0, -.3], [-.5, .5, -.62], [.1, .8, -.55], [.66, .7, -.1]], .09, CHROME, 'chrome', 8, 18);
    // What sticks out of it.
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4, y = 1 - (i + .5) * 2 / 12, q = Math.sqrt(1 - y * y), g = new THREE.ConeGeometry(.13, .46, 7).translate(0, r * 1.06, 0);
      k.add(g.applyQuaternion(_q.setFromUnitVectors(_up, _d.set(q * Math.cos(a), y, q * Math.sin(a)))), i % 3 ? CHROME : STEEL, i % 3 ? 'chrome' : 'steel');
    }
    this.kit(k, this.scrap);
  }
  override present(alpha: number): void {
    super.present(alpha);
    const h = this.heat, c = this.cold, most = Math.max(h, c);
    this.core.emissive.setRGB(1.25 * h + .02 * c, .3 * h + .95 * c, .03 * h + 1.15 * c); this.core.emissiveIntensity = 1.5 * most;
    // The scrap round it takes its colour, less than all of it: it stays iron.
    this.scrap.flash.set(1.2 * h + .02 * c, .2 * h + .72 * c, .01 * h + .95 * c, .3 * h + .4 * c);
    if (h >= c) this.light.hot(h); else this.light.cold(c * 1.1);
    this.passed += (this.pass - this.passed) * .2; const off = this.passed * -.42, turn = this.root.rotation.z;
    this.light.mesh.position.set(off * Math.sin(turn), off * Math.cos(turn), -.45);
  }
}

/** The lump on the big one's head: it throbs, cyan, under two strips of plaster that do no good at all. */
export class UtuLump extends UtuProp {
  private readonly skin: UtuMaterial;
  private readonly light = this.halo(4.4, .5);
  constructor() {
    super('Utu lump');
    this.skin = this.coat();
    const low = new THREE.Color('#5d2350'), mid = new THREE.Color('#0a6f9c'), hot = new THREE.Color('#19c6ea');
    const swell: Paint = (_x, y, _z, out) => { const k = THREE.MathUtils.clamp((y + .25) / .75, 0, 1); out.copy(k < .4 ? low : mid).lerp(k < .4 ? mid : hot, k < .4 ? k / .4 : (k - .4) / .6); };
    const k = new UtuKit(); k.shade = .1;
    k.add(new THREE.SphereGeometry(.66, 26, 18), swell, 'gloss', [0, .1, 0], [0, 0, 0], [1.02, 1.05, 1]).add(new THREE.SphereGeometry(.36, 20, 14), swell, 'gloss', [.24, .66, .1]).add(new THREE.SphereGeometry(.2, 16, 10), swell, 'gloss', [.3, 1.0, .12]);
    this.kit(k, this.skin);
    const p = new UtuKit(); for (const s of [1, -1]) p.add(new THREE.CapsuleGeometry(.13, .62, 5, 10), '#f3d9b0', 'cloth', [-.14, .2, .62], [-.2, 0, s * .8], [1, 1, .4]);
    p.add(new THREE.BoxGeometry(.2, .2, .1), '#fff4df', 'cloth', [-.14, .2, .68], [-.2, 0, .8]);
    this.kit(p, this.coat());
  }
  grow(k: number, beat = 0): void { this.root.scale.setScalar(Math.max(.001, k)); this.skin.flash.set(.12, .95, 1.25, .5 * Math.max(0, beat)); this.light.cold(.5 + .4 * Math.max(0, beat)); }
  /** On the top of a skull, standing the way that points. */
  sit(crown: THREE.Vector3, middle: THREE.Vector3): void { const x = crown.x - middle.x, y = Math.max(.2, crown.y - middle.y); this.turn = -Math.atan2(x, y) * .8; this.at.copy(crown); this.at.x -= x * .13; this.at.y -= y * .13; }
  /** The top of it, full grown (level space). */
  get top(): number { return this.at.y + 1.12 * Math.cos(this.turn); }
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
    const R = UtuSign.R, coat = this.coat({ side: THREE.DoubleSide }), black = '#17151a', faded = new THREE.Color('#d8930f'), bright = new THREE.Color('#ffc52a');
    const diamond = (r: number): THREE.Shape => { const c = r * .1, s = new THREE.Shape(); s.moveTo(c, r - c); s.quadraticCurveTo(0, r, -c, r - c); s.lineTo(-r + c, c); s.quadraticCurveTo(-r, 0, -r + c, -c); s.lineTo(-c, -r + c); s.quadraticCurveTo(0, -r, c, -r + c); s.lineTo(r - c, -c); s.quadraticCurveTo(r, 0, r - c, c); s.lineTo(c, r - c); return s; };
    const koala = koalaOutline(R * .235);
    const frame = diamond(R * .93); frame.holes.push(new THREE.Path(diamond(R * .885).getPoints(6)));
    // (years in the sun: paler at the top, streaked under each bolt)
    const weathered: Paint = (x, y, _z, out) => { out.copy(faded).lerp(bright, THREE.MathUtils.clamp(.55 + y / R * .5 + .12 * Math.sin(x * 1.7) * Math.sin(y * .6 + x), 0, 1)); };
    const face = (hole: boolean): THREE.Group => {
      const g = new THREE.Group(), s = diamond(R), k = new UtuKit(); k.shade = .1;
      if (hole) s.holes.push(new THREE.Path(koala));
      k.add(new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false, curveSegments: 4 }), weathered, 'gloss', [0, 0, -.22]).add(new THREE.ShapeGeometry(frame), black, 'leather', [0, 0, .03]);
      for (const [x, y] of [[0, R * .78], [0, -R * .78], [R * .78, 0], [-R * .78, 0]] as const) k.add(new THREE.SphereGeometry(.24, 12, 8), CHROME, 'chrome', [x, y, .06], [0, 0, 0], [1, 1, .5]).add(new THREE.PlaneGeometry(.16, 1.5), '#8a4a12', 'cloth', [x + .03, y - .95, .035]);
      // Somebody has had a go at it with a shotgun.
      for (const [x, y] of [[-5.4, 1.6], [-4.7, 2.3], [-5.9, 2.4], [5.2, -2.1], [4.6, -1.4], [2.2, 7.2], [-1.6, -7.3], [-2.3, -6.7]] as const) k.add(new THREE.CircleGeometry(.2, 10), '#2a1c14', 'cloth', [x, y, .04]).add(new THREE.RingGeometry(.2, .3, 10), '#fff0c0', 'steel', [x, y, .042]);
      if (hole) { const edge = koala.map(p => new THREE.Vector3(p.x, p.y, 0)); k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 150, .11, 5, true), '#fff3c4', 'steel', [0, 0, -.1]); }
      this.kit(k, coat, g);
      return g;
    };
    this.whole.add(face(false)); this.kit(new UtuKit().add(new THREE.ShapeGeometry(new THREE.Shape(koala)), black, 'leather', [0, 0, .045]), coat, this.whole);
    this.holed.add(face(true)); this.holed.visible = false;
    const post = new UtuKit(); for (const x of [-2.6, 2.6]) { post.add(new THREE.BoxGeometry(.7, R * 2.6, .7), STEEL, 'steel', [x, -R * 1.35, -.7]); for (let i = 0; i < 26; i++) post.add(new THREE.CylinderGeometry(.1, .1, .04, 8).rotateX(Math.PI / 2), IRON, 'steel', [x, -R * .1 - i * 1.0, -.33]); } post.add(new THREE.BoxGeometry(7.4, .5, .5), STEEL, 'steel', [0, -4, -.6]).add(new THREE.BoxGeometry(7.4, .5, .5), STEEL, 'steel', [0, 4, -.6]);
    this.kit(post, coat);
    this.root.add(this.whole, this.holed);
    const plate = this.plate = new UtuProp('Utu plate'), k = new UtuKit(); k.shade = .1;
    k.add(new THREE.ExtrudeGeometry(new THREE.Shape(koala), { depth: .16, bevelEnabled: false }), black, 'leather').add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(koala.map(p => new THREE.Vector3(p.x, p.y, .1)), true), 150, .1, 5, true), '#ffc52a', 'gloss');
    const m = utuMesh(k, coat, 'Utu plate'); this.made.push(m.geometry); plate.root.add(m);
  }
  punch(on: boolean): void { this.whole.visible = !on; this.holed.visible = on; }
}

/** The big one's cut, without him in it: heavy leather with the patch on the back, blowing about, or hung up. */
export class UtuCut extends UtuProp {
  static readonly WIDE = 3.7; static readonly HIGH = 4.14;
  /** Turned about the upright, and tipped back, on top of its turn; how hard it blows (0: it hangs); how far it has folded
   * itself round what it hangs on. */
  yaw = 0; tip = 0; blow = 1; hung = 0;
  /** The fight's own clock (s). */
  time = 0;
  private readonly cloth: THREE.PlaneGeometry; private readonly flat: Float32Array;
  constructor() {
    super('Utu cut');
    this.cloth = new THREE.PlaneGeometry(UtuCut.WIDE, UtuCut.HIGH, 12, 14); this.flat = Float32Array.from(this.cloth.getAttribute('position').array);
    const out = new THREE.MeshStandardMaterial({ color: '#241d20', alphaTest: .5, roughness: .68 }), lining = new THREE.MeshStandardMaterial({ color: '#4d6b1e', alphaTest: .5, roughness: .9, side: THREE.BackSide });
    this.made.push(out, lining, { dispose: () => { out.map?.dispose(); } });
    for (const m of [out, lining]) this.mesh(this.cloth, m).frustumCulled = false;
    if (typeof document !== 'undefined') void gangArt().then(art => { const map = cutSheet(art); out.map = map; out.color.set('#ffffff'); lining.alphaMap = null; lining.map = map; lining.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\ndiffuseColor.a *= texture2D(map, vMapUv).a;\n#endif'); }; out.needsUpdate = lining.needsUpdate = true; }, () => {});
  }
  present(alpha: number): void {
    super.present(alpha); if (!this.root.visible) return;
    this.root.rotation.set(this.tip, this.yaw, this.root.rotation.z, 'YXZ');
    const a = this.cloth.getAttribute('position') as THREE.BufferAttribute, o = this.flat, t = this.time, W = UtuCut.WIDE / 2, H = UtuCut.HIGH / 2;
    for (let i = 0; i < a.count; i++) {
      const x = o[i * 3], y = o[i * 3 + 1], u = x / W, v = .5 - y / H / 2, free = lerp(1, v * v, this.hung); // (v: 0 at the shoulders, which hold still once it hangs)
      const wave = Math.sin(t * 11 - v * 4.4 + u * 1.7) * .34 + Math.sin(t * 7.3 + u * 3.1 + v * 2) * .2, round = -u * u * lerp(.55, .05, this.hung) + .1 * this.hung * Math.sin(v * 6 + u * 2); // (what it hangs on is flat)
      a.setXYZ(i, x * (1 - .07 * u * u), y + Math.abs(wave) * .1 * free * this.blow, round + wave * free * this.blow);
    }
    a.needsUpdate = true; this.cloth.computeVertexNormals();
  }
}
const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
