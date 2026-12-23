import * as THREE from 'three';
import { UtuKit, utuMaterial, type Paint, type UtuMaterial, type V3 } from './utuPaint';
import { facets, hash, noise, shove, smooth } from './utuShapes';

// WHAT IS LEFT OF THE ISLAND. The road runs through the wrong end of somewhere tropical: now and then a palm nobody looks
// after, and what grows and rusts at its foot. None of it is stiff: the wind has it all, and in the storm it has it hard.

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;

/** What hangs from one place: where (null: it is the trunk itself), how long it is, its own beat (0..1), and which way it goes. */
interface Limb { at: V3 | null; long: number; beat: number; way: THREE.Vector3 }
/** A kit whose parts give in the wind. What is added after `on` hangs from that place: the wind turns it about there, the
 * further out the more, and carries the place itself along by as much as it stands high. */
export class Growth extends UtuKit {
  private readonly runs: { n: number; limb: Limb }[] = [];
  private limb: Limb = { at: null, long: 1, beat: 0, way: new THREE.Vector3() };
  on(at: V3 | null, long = 1, beat = 0): this { this.limb = { at, long, beat, way: new THREE.Vector3() }; return this; }
  override add(...part: Parameters<UtuKit['add']>): this { this.runs.push({ n: (part[0].index ?? part[0].getAttribute('position')).count, limb: this.limb }); return super.add(...part); }
  override build(): THREE.BufferGeometry {
    const g = super.build(), p = g.getAttribute('position'), hang = new Float32Array(p.count * 4), limb = new Float32Array(p.count * 4);
    const each = (to: (i: number, l: Limb) => void): void => { let i = 0; for (const { n, limb: l } of this.runs) for (let j = 0; j < n; j++, i++) { _a.fromBufferAttribute(p, i); if (l.at) _b.set(...l.at); else _b.copy(_a); to(i, l); } };
    each((_i, l) => { l.way.add(_a).sub(_b); }); for (const { limb: l } of this.runs) l.way.normalize();
    each((i, l) => { hang.set([_b.x, _b.y, _b.z, Math.min(1, _a.distanceTo(_b) / l.long)], i * 4); limb.set([l.way.x, l.way.y, l.way.z, l.beat], i * 4); });
    this.runs.length = 0; g.setAttribute('hang', new THREE.BufferAttribute(hang, 4)); g.setAttribute('limb', new THREE.BufferAttribute(limb, 4)); return g;
  }
}

// ---- the wind ---------------------------------------------------------------------------------------------------------

/** The wind: its own clock, how hard it blows (0..1), and how far the road has come. */
export type Wind = { value: THREE.Vector4 };
// It blows from ahead, as the rain does. A gust goes over the country at its own pace, so each of them meets it in turn and
// has a time of its own (by where it stands on the road). The trunk goes first, a leaf after it, and the tip of the leaf
// last; with the gust it draws out a little, and springs back. Each leaf turns about its foot the short way round, towards
// where the wind is going: in the storm those that stood against it go up and over, and all of it streams.
// (who: its place on the road; hard: how hard it blows there now; high: how high the place it hangs from is; far: how far out
// the point is; a: how far the leaf is turned there)
const swayHead = /* glsl */`#include <common>
attribute vec4 hang; attribute vec4 limb; uniform vec4 utuWind; varying float vLeaf;
vec3 utuSway(vec3 p, mat4 m) {
  float who = m[3].x + utuWind.z, t = utuWind.x + who * .31, gust = .5 + .5 * sin(utuWind.x * .55 + who * .043 + 1.2 * sin(utuWind.x * .21 + who * .017)), hard = utuWind.y * (.5 + .5 * gust), high = hang.y * .1, far = hang.w;
  vec3 w = vec3(-m[0].x, 0., -m[2].x) / length(m[0].xyz), r = p - hang.xyz, n = cross(limb.xyz + vec3(0., .3, 0.), w); float across = length(n), l = length(r);
  vec3 go = w * high * high * hard * (.55 + .3 * sin(t * 1.15) + .1 * sin(t * 2.7 + 1.));
  if (l > .001 && across > .001) {
    float q = t * 1.15 - .8 - far * 1.2 + (limb.w - .5) * 1.4, a = (across + .5 * max(0., -dot(limb.xyz, w))) * (.35 + .65 * far) * (hard * (.34 + .36 * sin(q) + .1 * sin(q * 2.6 + limb.w * 6.3)) + .4 * smoothstep(.5, 1., utuWind.y)); n /= across;
    r = r * cos(a) + cross(n, r) * sin(a) + n * dot(n, r) * (1. - cos(a));
    r = normalize(r / l + vec3(0., hard * far * .13 * sin(t * 2.9 + limb.w * 6.3 - far * 2.4), 0.)) * l * (1. + .08 * hard * far * sin(q + .5));
  }
  return hang.xyz + r + go - vec3(0., dot(go, go) / max(2., hang.y * 2.), 0.);
}`;
const sway = (shader: { vertexShader: string; uniforms: Record<string, THREE.IUniform> }, wind: Wind): void => {
  shader.uniforms.utuWind = wind;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', swayHead).replace('#include <project_vertex>', 'transformed = utuSway(transformed, instanceMatrix); vLeaf = step(.0001, hang.w);\n#include <project_vertex>');
};
/** The road's paint on things that give. A leaf is seen from both sides, the light on its upper side comes through it, and it
 * takes little of the light along the edges: seen from the side it is all edge. */
export function leafMaterial(wind: Wind): UtuMaterial {
  const m = utuMaterial({ side: THREE.DoubleSide }), paint = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    paint.call(m, shader, renderer); sway(shader, wind);
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', 'if (!gl_FrontFacing) diffuseColor.rgb *= vec3(.62, .66, .5);\n#include <alphatest_fragment>')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (!gl_FrontFacing) normal = -normal;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (!gl_FrontFacing) normal = -normal;').replace('utuRim * utuEdge', 'mix(.6, .2, vLeaf) * utuRim * utuEdge').replace('#include <common>', 'varying float vLeaf;\n#include <common>');
  };
  m.customProgramCacheKey = () => 'utu-leaf';
  return m;
}
/** And their shadows, which give with them. */
export function leafShadow(wind: Wind): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = shader => sway(shader, wind); m.customProgramCacheKey = () => 'utu-leaf-shadow';
  return m;
}

// ---- what grows -------------------------------------------------------------------------------------------------------

/** The greens, by how long a leaf has been there: at the rib's foot and at its tip. */
const AGES = [['#7c9a4e', '#bcc87a'], ['#476a42', '#93b066'], ['#5c7444', '#a9a95f'], ['#7d7448', '#b9a467'], ['#5c4b41', '#94806a']] as const;
const YOUNG = 0, GREEN = 1, OLD = 2, YELLOW = 3, DEAD = 4;
interface Leaf {
  /** How far it bends over from its foot to its tip, and how its halves hang from the rib (0: flat out). */
  droop: number; fold: number;
  /** How often it is cut in to the rib, and how many of the pieces are torn off short (0..1). */
  cuts: number; torn?: number;
  age: number;
  /** Where along it the rib is broken, and hangs. */
  broken?: number;
  /** Which way it turns about its rib by the tip. */
  twist?: number;
  /** A broad soft blade that has only split, not a feather. */
  paddle?: boolean;
}
/** One leaf: a bent rib, and a blade on both sides of it that is cut in to the rib again and again. */
function leaf(k: Growth, at: V3, turn: number, up: number, long: number, wide: number, seed: number, o: Leaf): void {
  const n = o.cuts, m = n * 2, P: number[] = [], K: number[] = [], rib: THREE.Vector3[] = [], half: [THREE.Vector3[], THREE.Vector3[]] = [[], []], over: THREE.Vector3[] = [], across: THREE.Vector3[] = [];
  const dir = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn)), side = new THREE.Vector3(-dir.z, 0, dir.x), p = new THREE.Vector3(...at);
  for (let j = 0; j <= m + 1; j++) {
    const s = j / m, e = Math.max(-1.62, up - o.droop * s ** 1.35 - (s > (o.broken ?? 2) ? 1.7 : 0)), w = (o.twist ?? 0) * s, f = o.fold * (.7 + .5 * s);
    const along = dir.clone().multiplyScalar(Math.cos(e)).addScaledVector(_up, Math.sin(e)), top = _up.clone().multiplyScalar(Math.cos(e)).addScaledVector(dir, -Math.sin(e)), b = side.clone().multiplyScalar(Math.cos(w)).addScaledVector(top, Math.sin(w)); top.multiplyScalar(Math.cos(w)).addScaledVector(side, -Math.sin(w));
    rib.push(p.clone()); over.push(top); across.push(b);
    for (const h of [0, 1] as const) half[h].push(b.clone().multiplyScalar((h ? -1 : 1) * Math.cos(f)).addScaledVector(top, -Math.sin(f)));
    p.addScaledVector(along, long / m);
  }
  const put = (v: THREE.Vector3, s: number, out: number): void => { P.push(v.x, v.y, v.z); K.push(s, out); };
  /** A point of the blade: so many half cuts along the rib, and so far out from it. */
  const off = (h: 0 | 1, j: number, w: number): THREE.Vector3 => { const i = Math.min(m, Math.floor(j)), t = Math.min(1, j - i); return rib[i].clone().lerp(rib[i + 1], t).addScaledVector(_a.copy(half[h][i]).lerp(half[h][i + 1], t), w); };
  for (const h of [0, 1] as const) for (let i = 0; i < n; i++) {
    const s = (i + .5) / n, w = wide * (o.paddle ? Math.sqrt(Math.max(.04, 1 - (2.02 * s - .99) ** 2)) : smooth(-.02, .34, s) * (1 - .72 * smooth(.45, 1.08, s))) * (.84 + .3 * hash(seed + i, h + 3)) * (hash(seed + i * 3, h + 7) < (o.torn ?? 0) ? .34 : 1);
    const a = rib[i * 2], c = rib[i * 2 + 2], q = o.paddle ? off(h, i * 2 + .3, w * (i ? .96 : .5)) : off(h, i * 2 + 1, w * .66), t = o.paddle ? off(h, i * 2 + (i < n - 1 ? 2.05 : 1.5), w) : off(h, i * 2 + 3, w);
    for (const [v, x, out] of h ? [[a, 0, 0], [t, 2, 1], [q, .5, .7], [a, 0, 0], [c, 1, 0], [t, 2, 1]] as const : [[a, 0, 0], [q, .5, .7], [t, 2, 1], [a, 0, 0], [t, 2, 1], [c, 1, 0]] as const) put(v, (i + x) / n, out);
  }
  // The rib itself, pale, on top of it.
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = ([[i, -1], [i, 1], [i + 1, 1], [i + 1, -1]] as const).map(([q, z]) => rib[q * 2].clone().addScaledVector(across[q * 2], z * lerp(.055, .016, q / n)).addScaledVector(over[q * 2], .02));
    for (const v of [a, b, c, a, c, d]) put(v, i / n, -1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals();
  let i = 0; const [from, to] = AGES[o.age], tone = .88 + .24 * hash(seed, 41);
  // (the kit asks for its points in order)
  k.on(at, long, hash(seed, 43)).add(g, (_x, _y, _z, c) => { const s = K[i++], out = K[i++]; c.set(from).lerp(_c.set(to), out < 0 ? .85 : clamp(s * .55 + out * .3, 0, 1)).multiplyScalar(tone * lerp(.62, 1, smooth(0, .3, s))); }, 'cloth').on(null);
}

/** A palm's trunk through some points: collar on collar, each a little wider at its top than the foot of the next. Gives
 * back where it ends, and where its bark is, on the lens's side, at a height. */
function trunk(k: Growth, path: readonly V3[], foot: number, head: number, rings: number, seed: number, light = '#a99683', dark = '#5f5049'): { top: V3; bark(y: number): V3 } {
  const c = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p))), long = c.getLength(), r = (t: number): number => lerp(foot, head, 1 - (1 - t) ** 1.7) + foot * .5 * Math.exp(-(((t * long - .9) / .8) ** 2));
  // (the first ring is the one it stands in the ground with; they are short at the foot and under the crown)
  const at = (i: number): number => { if (i < 1) return 0; const x = clamp((i - 1 + (hash(seed, i + 80) - .5) * .3 * (i > 1 && i < rings ? 1 : 0)) / (rings - 1), 0, 1); return lerp(.85 / long, 1, lerp(x, smooth(0, 1, x), .55)); };
  for (let i = 0; i < rings; i++) {
    const t = at(i), u = at(i + 1), a = c.getPointAt(t), b = c.getPointAt(u), l = a.distanceTo(b), y0 = a.y, y1 = b.y, tone = .84 + .3 * hash(seed, i + 60);
    const g = new THREE.CylinderGeometry(r(u) * 1.1, r(t) * .92, l * 1.05, 8, 1, true).translate(0, l * .52, 0).applyQuaternion(_q.setFromUnitVectors(_up, b.sub(a).normalize())).translate(a.x, a.y, a.z);
    k.add(g, (_x, y, _z, o) => { o.set(dark).lerp(_c.set(light), smooth(-.1, 1, (y - y0) / (y1 - y0))).multiplyScalar(tone); }, 'cloth');
  }
  const end = c.getPoint(1), bark = (y: number): V3 => { let t = 0; while (t < 1 && c.getPointAt(t).y < y) t += .01; const p = c.getPointAt(t); return [p.x, y, p.z + r(t)]; };
  return { top: [end.x, end.y, end.z], bark };
}
/** Its crown, from the heart outwards: the young leaves stand, the old ones hang (`hang`: how far below level the last of
 * them starts). They are set out so that none of the steep ones comes straight at the lens. */
function crown(k: Growth, at: V3, n: number, long: number, wide: number, seed: number, o: { hang?: number; torn?: number; broken?: number; turn?: number } = {}): void {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), grown = smooth(0, .4, t);
    leaf(k, at, 4.2 + (o.turn ?? 0) + i * 2.39996 + .5 * (hash(seed, i) - .5), lerp(1.32, -(o.hang ?? .2), t ** .72), long * lerp(.66, 1, grown), wide * lerp(.6, 1, grown), seed + i * 7, {
      droop: lerp(.8, 1.35, smooth(0, .3, t)) + .3 * (hash(seed, i + 20) - .5), fold: lerp(.35, .95, t), cuts: long > 5 ? 8 : 7, torn: o.torn ?? .08, twist: (hash(seed, i + 30) - .5) * .9, broken: i === o.broken ? .38 : undefined, age: i < 2 ? YOUNG : i > n - 2 ? YELLOW : i > n - 5 ? OLD : GREEN });
  }
}
function nuts(k: Growth, at: V3, n: number, seed: number): void {
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + hash(seed, i), r = .27 + .07 * hash(seed, i + 5), x = at[0] + Math.cos(a) * .44, z = at[2] + Math.sin(a) * .44; k.on(at, 3, .5).add(facets(new THREE.IcosahedronGeometry(1, 0)), (_x, y, _z, o) => { o.set(i % 3 ? '#6a6b40' : '#6b4f3e').lerp(_c.set(i % 3 ? '#a3a566' : '#9a7a5e'), smooth(-r, r, y - at[1] + .42)); }, 'cloth', [x, at[1] - .42 - .1 * (i % 2), z], [i, i * 2, 0], [r, r * 1.25, r]); }
  k.on(null);
}

/** The tall one: bare as far as the crown, leaning the way the wind has always gone. */
export function coconut(seed: number): Growth {
  const k = new Growth(), { top } = trunk(k, [[.2, -.5, 0], [-1.3, 3.8, .1], [-2.7, 9.2, .1], [-3.3, 15.6, 0]], .42, .26, 19, seed);
  crown(k, top, 15, 5.5, 1.12, seed, { hang: .3 }); nuts(k, top, 5, seed);
  return k;
}
/** The old one nobody has ever cut back: under a thin crown it still wears every leaf it has lost. Whose road this is is
 * sprayed down its trunk. */
export function shaggy(seed: number): Growth {
  const k = new Growth(), { top, bark } = trunk(k, [[.1, -.5, 0], [.5, 3, 0], [.1, 6.6, .1], [-.7, 10.6, 0]], .56, .42, 13, seed, '#94816f', '#53453f');
  const U = [[-1, .1, 0, 1], [1, .1, 0, 1], [0, -1, 1, 0]], T = [[0, 1, 1, 0], [0, -.1, 0, .9]];
  for (const [i, strokes] of [U, T, U].entries()) { const [x0, y0, z0] = bark(5.2 - i * .78); for (const [x, y, w, h] of strokes) k.add(new THREE.PlaneGeometry(.13 + w * .4, .13 + h * .44), '#f0d8cd', 'cloth', [x0 + x * .2, y0 + y * .235, z0 + .08], [0, 0, (i - 1) * .06 + x * .05]); }
  for (let i = 0; i < 16; i++) {
    const low = i % 2, a = i * 2.39996, at: V3 = [top[0] + Math.cos(a) * .26 + low * .1, top[1] - .35 - low * 1.25, top[2] + Math.sin(a) * .26];
    leaf(k, at, a, -.72 - .3 * hash(seed, i), lerp(2.3, 3.3, hash(seed, i + 9)), .62, seed + i * 5, { droop: .95, fold: .55, cuts: 5, torn: .22, twist: (hash(seed, i + 30) - .5) * 1.6, age: i % 5 ? DEAD : YELLOW });
  }
  crown(k, top, 10, 4.2, .95, seed + 100, { hang: .1, torn: .2, broken: 5 });
  return k;
}
/** Two from one foot, that have never agreed. */
export function twins(seed: number): Growth {
  const k = new Growth();
  for (const [q, path, long, n] of [[0, [[-.1, -.5, .1], [-1.7, 2.6, .2], [-3.1, 5.3, .3], [-3.7, 8.4, .3]], 4.1, 10], [1, [[.3, -.5, -.2], [1.1, 1.9, -.3], [1.5, 3.6, -.4], [1.4, 5.5, -.4]], 3.3, 9]] as const) {
    const { top } = trunk(k, path, q ? .36 : .4, q ? .25 : .26, q ? 7 : 10, seed + q * 9); crown(k, top, n, long, .9, seed + q * 90, { turn: q * .4 }); if (!q) nuts(k, top, 4, seed);
  }
  // Somebody has swung on it.
  const knot: V3 = [-3.22, 5.7, .55], low = knot[1] - 3.7; k.on(knot, 4.2, .3).rod(knot, [knot[0], low + .42, knot[2]], .035, '#b3a48c', 'cloth', .035, 4).add(new THREE.TorusGeometry(.42, .16, 6, 14), '#29262c', 'leather', [knot[0], low, knot[2]], [0, .5, 0]);
  return k.on(null);
}
/** One the storm has had half of. What it has left all streams the one way. */
export function battered(seed: number): Growth {
  const k = new Growth(), { top } = trunk(k, [[.6, -.5, 0], [.9, 3.8, 0], [.2, 7.8, .1], [-2.2, 11.6, 0]], .42, .26, 13, seed, '#8f8278', '#4c4342');
  for (let i = 0, n = 9; i < n; i++) { const t = hash(seed, i + 2), a = Math.PI + lerp(-1.05, 1.05, i / (n - 1)) + .3 * (t - .5); leaf(k, top, a, lerp(.6, -.4, (i * 5 % n) / (n - 1)), lerp(3.6, 5.2, t), .95, seed + i * 13, { droop: lerp(.5, .95, t), fold: .7, cuts: 8, torn: .3, twist: (hash(seed, i + 30) - .5) * 1.2, broken: i === 2 || i === 7 ? .4 : undefined, age: i === 4 ? YELLOW : i % 3 === 1 ? OLD : GREEN }); }
  // To windward: stalks, and one that hangs by a thread.
  for (let i = 0; i < 4; i++) { const a = -.8 + i * .55, l = .7 + hash(seed, i + 60) * 1.5; k.on(top, 4, hash(seed, i)).rod(top, [top[0] + Math.cos(a) * l * .7, top[1] + l * .7, top[2] + Math.sin(a) * l * .7], .06, '#7d6f58', 'cloth', .03, 4); }
  leaf(k, [top[0] + .25, top[1] - .15, top[2] + .2], .4, -1.1, 3.4, .7, seed + 200, { droop: .5, fold: .8, cuts: 6, torn: .4, age: DEAD });
  return k;
}
/** One it broke: the stump, and the rest of it hanging head down from the splinters. */
export function snapped(seed: number): Growth {
  const k = new Growth(), light = '#8f8278', dark = '#4c4342', { top } = trunk(k, [[.3, -.5, 0], [.5, 1.8, 0], [.4, 3.6, .05], [.1, 5.2, 0]], .42, .32, 6, seed, light, dark);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, l = .5 + 1.1 * hash(seed, i + 5); k.add(new THREE.ConeGeometry(.12, l, 3).translate(0, l / 2, 0), i % 2 ? '#c2a987' : '#97795c', 'cloth', [top[0] + Math.cos(a) * .22, top[1] - .15, top[2] + Math.sin(a) * .22], [Math.sin(a) * .2, 0, -Math.cos(a) * .2 + .12]); }
  const { top: head } = trunk(k, [[-.1, 5.35, .1], [-1.6, 4.7, .3], [-3.7, 2.7, .6], [-5.3, .95, .8]], .3, .25, 7, seed + 3, light, dark);
  for (let i = 0, n = 9; i < n; i++) { const t = hash(seed, i + 20); leaf(k, head, Math.PI * .95 + (i / (n - 1) - .5) * 4.6, lerp(-.1, .75, i % 3 / 2), lerp(2.6, 4, t), .85, seed + i * 17, { droop: lerp(.55, 1.15, i % 3 / 2), fold: .5, cuts: 7, torn: .3, twist: (t - .5) * 1.4, age: i % 3 === 0 ? DEAD : i % 3 === 1 ? YELLOW : OLD }); }
  return k;
}

// ---- and what grows and rusts at its foot -----------------------------------------------------------------------------

/** A clump of big soft leaves that the wind has split. */
export function banana(seed: number): Growth {
  const k = new Growth();
  for (const [q, x, z, h, n] of [[0, 0, 0, 1.5, 6], [1, .7, .35, .9, 4], [2, -.65, -.1, .7, 4]] as const) {
    const lean = (hash(seed, q) - .5) * .5, top: V3 = [x + lean, h, z];
    k.on(null).rod([x, -.3, z], [top[0], h + .25, z], .2 - q * .03, (_x, y, _z, o) => { o.set('#574c3a').lerp(_c.set('#8e9058'), smooth(0, h, y)); }, 'cloth', .09, 6);
    for (let i = 0; i < n; i++) { const t = i / (n - 1), s = q ? .78 : 1; leaf(k, top, 4.4 + i * 2.39996 + q * 2.1, lerp(1.42, .62, t), lerp(2.3, 3, t) * s, lerp(.42, .56, t) * s, seed + i * 7 + q * 50, { droop: lerp(.5, 1.9, t), fold: lerp(.5, .3, t), cuts: 6, torn: .06, twist: (hash(seed, i + 70) - .5) * .9, paddle: true, age: i < 1 ? YOUNG : i === n - 1 ? q ? DEAD : YELLOW : i % 2 ? GREEN : OLD }); }
  }
  return k.on(null);
}
/** Somebody's garden once: a bush of broad leaves, no two of a colour, with a few dark red flowers on it still. */
export function hibiscus(seed: number): Growth {
  const k = new Growth(), P: number[] = [], K: number[] = [], F: number[] = [], v = new THREE.Vector3(), d = new THREE.Vector3(), b = new THREE.Vector3(), n = 60;
  k.on([0, 0, 0], 2.2, .5).add(facets(shove(new THREE.IcosahedronGeometry(1, 1), p => { p.multiplyScalar(.7 + .5 * noise(p.x * 2.4 + 3, p.y * 2.4 + seed, p.z * 2.4)); })), (_x, y, _z, o) => { o.set('#28332d').lerp(_c.set('#46563e'), smooth(.1, 1.2, y)); }, 'cloth', [0, .6, 0], [0, 1, 0], [.95, .86, .85]);
  // Leaf over leaf from the top down, each hanging out over the one below it.
  const round = (i: number): number => { const a = i * 2.39996, h = 1 - 1.02 * (i + .5) / n, r = Math.sqrt(Math.max(0, 1 - h * h)); d.set(Math.cos(a) * r, h, Math.sin(a) * r); return h; };
  for (let i = 0; i < n; i++) {
    const h = round(i), r = Math.max(.12, Math.sqrt(1 - h * h)), lift = lerp(.1, .75, hash(seed, i + 6)), l = .5 + .34 * hash(seed, i + 3), w = l * .3, tone = hash(seed, i + 200);
    v.set(d.x * .86, .6 + d.y * .78, d.z * .78); b.set(-d.z, 0, d.x).normalize(); d.set(d.x * (lift + h / r), d.y * lift - r, d.z * (lift + h / r)).normalize();
    const tip = v.clone().addScaledVector(d, l), mid = v.clone().addScaledVector(d, l * .45), up = _a.crossVectors(d, b).multiplyScalar(-.07); mid.add(up);
    for (const [q, g] of [[v, 0], [mid.clone().addScaledVector(b, w), .7], [tip, 1], [v, 0], [tip, 1], [mid.clone().addScaledVector(b, -w), .7]] as const) { P.push(q.x, q.y, q.z); K.push(tone, g * (.5 + .4 * clamp(q.y / 1.5, 0, 1))); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); let i = 0;
  k.add(g, (_x, _y, _z, c) => { const tone = K[i++], y = K[i++]; c.set(tone > .92 ? '#573a3c' : '#3f553d').lerp(_c.set(tone > .92 ? '#94595f' : tone > .68 ? '#b9aa66' : '#8fa868'), y * 1.1); }, 'cloth');
  // (on the side it is seen from)
  for (let f = 0; f < 5; f++) {
    const a = .55 + f * .52, h = .18 + .7 * hash(seed, f + 90), r = Math.sqrt(1 - h * h); d.set(Math.cos(a) * r, h, Math.sin(a) * r); v.set(d.x * 1.12, .62 + d.y * .98, d.z * 1.04);
    const x = new THREE.Vector3(-d.z, 0, d.x).normalize(), y = d.clone().cross(x), petal = (a: number, r: number, o: number): THREE.Vector3 => v.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r).addScaledVector(d, o);
    for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283 + f; for (const p of [v, petal(a - .55, .21, .07), petal(a + .55, .21, .07)]) F.push(p.x, p.y, p.z); }
  }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(F), 3)); h.computeVertexNormals();
  return k.add(h, '#93253a', 'cloth').on(null);
}
/** A car that got this far: the shell of it, up on blocks under a short stout palm. */
export function yard(seed: number): Growth {
  const k = new Growth(), { top } = trunk(k, [[2, -.5, -1.7], [2.3, 1.6, -1.8], [1.9, 3.7, -1.8], [1.1, 5.7, -1.7]], .56, .4, 7, seed, '#94816f', '#53453f');
  crown(k, top, 10, 4.2, 1.02, seed, { hang: .15, torn: .14 });
  for (const a of [.9, 3.6]) leaf(k, [top[0] + Math.cos(a) * .3, top[1] - .4, top[2] + Math.sin(a) * .3], a, -.95, 2.6, .6, seed + a * 9, { droop: .7, fold: .6, cuts: 5, torn: .25, age: DEAD });
  k.on(null);
  const arch = (s: THREE.Shape, x: number): void => { s.absarc(x, .52, .44, Math.PI, 0, true); }, body = new THREE.Shape();
  // (the shape of its side, and through its windows)
  body.moveTo(-2.12, .5); arch(body, -1.38); body.lineTo(.92, .46); arch(body, 1.36); for (const [x, y] of [[2.2, .56], [2.28, .98], [2.12, 1.14], [1.36, 1.22], [.86, 1.74], [-.34, 1.78], [-.98, 1.24], [-2.06, 1.1], [-2.26, .92]]) body.lineTo(x, y);
  for (const hole of [[[-.74, 1.27], [-.28, 1.65], [.16, 1.65], [.16, 1.27]], [[.28, 1.27], [.28, 1.65], [.76, 1.62], [1.08, 1.27]]]) body.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(body, { depth: 1.66, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -.83), p = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * lerp(1, .76, smooth(1.2, 1.78, p.getY(i))));
  g.computeVertexNormals();
  const rust: Paint = (x, y, z, o) => { const r = noise(x * 2.3 + seed, y * 3.1, z * 1.3); o.set('#aea692').lerp(_c.set('#70493f'), smooth(.4, .6, r + .22 * (1 - smooth(.45, .95, y)))).lerp(_c.set('#46302f'), .7 * smooth(.66, .85, r)); };
  k.add(g, rust, 'cloth');
  // Its bonnet stands open, for nothing.
  k.add(new THREE.BoxGeometry(1.1, .05, 1.5), rust, 'cloth', [-1.42, 1.62, 0], [0, 0, -.95]);
  for (const x of [-1.38, 1.36]) for (const z of [-.6, .6]) k.add(new THREE.BoxGeometry(.5, .24, .36), '#8f8984', 'cloth', [x * .8, .1, z], [0, .1 * x, 0]).add(new THREE.BoxGeometry(.46, .24, .36), '#7f7a78', 'cloth', [x * .8, .34, z], [0, -.12 * z, 0]).add(new THREE.CylinderGeometry(.19, .19, .16, 7).rotateX(Math.PI / 2), '#3a3335', 'cloth', [x, .56, z * 1.2]);
  k.add(new THREE.TorusGeometry(.33, .13, 5, 12), '#2a262b', 'cloth', [2.62, .36, .5], [0, .5, .1]);
  return k;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _c = new THREE.Color();
