import * as THREE from 'three';
import { UtuKit, utuMaterial, utuMesh, type Paint, type UtuMaterial, type V3 } from './utuPaint';

const lerp = THREE.MathUtils.lerp;
const CHROME = '#dfe4ea', STEEL = '#8d939d', IRON = '#3a383f', RUBBER = '#1d1b20', CYAN = '#22d6f2';

const haloVertex = 'varying vec2 vH; void main() { vH = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const haloFragment = 'varying vec2 vH; uniform vec4 glow; void main() { float k = pow(max(0., 1. - length(vH)), 2.3) * glow.w; if (k < .004) discard; gl_FragColor = vec4(glow.rgb * k, 1.);\n#include <colorspace_fragment>\ngl_FragColor.a = min(1., k * .55); }';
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
  constructor() {
    super('Utu tyre');
    const k = new UtuKit(), r = TYRE_R; k.shade = .15; tyre(k, r, .27, 16);
    for (const s of [1, -1]) {
      k.turned([[r * .6, s * .215], [r * .7, s * .285], [r * .8, s * .285], [r * .86, s * .262]], CYAN, 'glow', [0, 0, 0], 34);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; k.add(new THREE.BoxGeometry(r * .5, .11, .05), CYAN, 'glow', [Math.cos(a) * r * .72, Math.sin(a) * r * .72, s * .275], [0, 0, a]); }
      k.turned([[r * .36, s * .1], [r * .56, s * .2], [r * .62, s * .22]], CHROME, 'chrome', [0, 0, 0], 26);
    }
    k.turned([[0, .16], [.12, .15], [.16, .04], [.34 * r, .05], [.4 * r, .12], [.4 * r, -.12], [.34 * r, -.05], [.16, -.04], [.12, -.15], [0, -.16]], STEEL, 'steel', [0, 0, 0], 20);
    this.kit(k, this.coat({ side: THREE.DoubleSide })); this.halo(4.4).cold(.75);
  }
}

/** The nitro bottle slung under the Hog. */
export class UtuBottle extends UtuProp {
  private readonly glass: UtuMaterial;
  private readonly light = this.halo(5.2);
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
  pulse(time: number): void { const k = Math.pow(Math.max(0, Math.sin(time * 9)), 2); this.glass.flash.set(.72, 1.25, 1.35, .55 * k); this.light.cold(.6 + .45 * k); }
}

export const BALL_R = .86;
/** The flail's head: what is left of two motorbikes, crushed into a ball round something red hot. */
export class UtuBall extends UtuProp {
  /** 0..1 each: red hot, and gone cold. */
  heat = 1; cold = 0;
  private readonly core: THREE.MeshStandardMaterial;
  private readonly scrap: UtuMaterial;
  private readonly light = this.halo(BALL_R * 6.4);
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
  }
}

/** The lump on the big one's head: it throbs, cyan, under two strips of plaster that do no good at all. */
export class UtuLump extends UtuProp {
  private readonly skin: UtuMaterial;
  private readonly light = this.halo(5.6, .2);
  constructor() {
    super('Utu lump');
    this.skin = this.coat();
    const low = new THREE.Color('#b4526a'), mid = new THREE.Color('#1fb6d2'), hot = new THREE.Color('#5cf0ff');
    const swell: Paint = (_x, y, _z, out) => { const k = THREE.MathUtils.clamp((y + .25) / .75, 0, 1); out.copy(k < .4 ? low : mid).lerp(k < .4 ? mid : hot, k < .4 ? k / .4 : (k - .4) / .6); };
    const k = new UtuKit(); k.shade = .1;
    k.add(new THREE.SphereGeometry(.66, 26, 18), swell, 'gloss', [0, .1, 0], [0, 0, 0], [1.02, 1.05, 1]).add(new THREE.SphereGeometry(.36, 20, 14), swell, 'gloss', [.24, .66, .1]).add(new THREE.SphereGeometry(.2, 16, 10), swell, 'gloss', [.3, 1.0, .12]);
    this.kit(k, this.skin);
    const p = new UtuKit(); for (const s of [1, -1]) p.add(new THREE.CapsuleGeometry(.13, .62, 5, 10), '#f3d9b0', 'cloth', [-.14, .2, .62], [-.2, 0, s * .8], [1, 1, .4]);
    p.add(new THREE.BoxGeometry(.2, .2, .1), '#fff4df', 'cloth', [-.14, .2, .68], [-.2, 0, .8]);
    this.kit(p, this.coat());
  }
  grow(k: number, beat = 0): void { this.root.scale.setScalar(Math.max(.001, k)); this.skin.flash.set(.55, 1.2, 1.3, .1 + .5 * Math.max(0, beat)); this.light.cold(.7 + .4 * Math.max(0, beat)); }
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
const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
