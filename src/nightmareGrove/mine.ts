import * as THREE from 'three';
import { bundleGeometry } from './bundle';
import { Dice, INK, clamp, contact, fbm, join, lerp, noise3, put, smooth, sway, sweep, type GroveModel, type GroveModelSpec } from './model';

// THE QUARRY. Beyond the river the road goes on toward the mountain, and here is what it was made for: black rock was broken out of
// the mountain's foot, and a light railway took it away. That is where all the TNT and the Nitro come from. Then everybody left, so
// long ago that the sleepers have gone soft and trees have grown up and died again beside the track.
//
//   grovetrack, groveskip, grovebuffer, grovesignal      the railway, its wagons, its end and its dead signal
//   grovederrick, groveshed, grovemagazine, grovepipe    what was worked with, and where the explosives were kept
//   grovesaddle, railSkin                                a post, and the bar that lies on it: that is ridden
//   grovebasalt, grovedead                               the rock of the mountain, and what lightning has left standing
//
// It is black, grey and brown. By firelight rust looks red very soon, and red belongs to TNT: so what is rusty here is brown. What
// matters is the outline, for most of it is seen by one torch, or for a third of a second before a lit sky.

// ---------------------------------------------------------------------------------------------------------- the workshop
type V = THREE.Vector3;
type Ink = THREE.ColorRepresentation;
type Part = THREE.BufferGeometry;
/** Colours a corner: where it is, which way its face looks, and the colour it has so far. */
type Paint = (p: V, n: V, c: THREE.Color) => void;
const TAU = Math.PI * 2, RAD = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0);
export const v = (x: number, y: number, z = 0): V => new THREE.Vector3(x, y, z);
const _c = new THREE.Color(), _d = new THREE.Color(), _n = v(0, 0), _a = v(0, 0), _b = v(0, 0);
export const mix = (a: Ink, b: Ink, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(_d.set(b), clamp(k, 0, 1)).multiplyScalar(times);
/** -1..1 by lot: the same for the same three whole numbers. */
const lot = (a: number, b: number, c = 0): number => noise3(Math.round(a) + 101, Math.round(b) + 57, Math.round(c) + 13);
const wrapped = (variant: number, of: number): number => ((Math.floor(variant) % of) + of) % of;

/** Rust is brown here, and old iron nearly black. */
const RUST = new THREE.Color('#533f2e'), SCALE = new THREE.Color('#1e1b1a'), IRON = '#46494a', WOOD = '#645c50', ROT = new THREE.Color('#28211a'), MOSS = new THREE.Color('#4c5a34').multiplyScalar(.62), COAL = '#161414';
const ROCK = '#3d3e42', ROCK_PALE = '#6d6e70';

/** Flat faces, each with a colour worked out at every corner. */
export class Faces {
  private readonly position: number[] = []; private readonly normal: number[] = []; private readonly colour: number[] = [];
  constructor(private readonly paint?: Paint) {}
  /** A face by its corners, in order round it. It is turned to look along `out`, if that is given; `tones` says how light each corner is. */
  face(points: readonly V[], ink: Ink, tones: number | readonly number[] = 1, out?: V): this {
    _n.set(0, 0, 0); for (let i = 1; i < points.length - 1; i++) _n.add(_a.subVectors(points[i], points[0]).cross(_b.subVectors(points[i + 1], points[0])));
    if (_n.lengthSq() < 1e-14) return this; _n.normalize();
    const back = out !== undefined && _n.dot(out) < 0; if (back) _n.negate();
    const inks = points.map((p, i) => { _c.set(ink).multiplyScalar(typeof tones === 'number' ? tones : tones[i]); this.paint?.(p, _n, _c); return [_c.r, _c.g, _c.b] as const; });
    for (let i = 1; i < points.length - 1; i++) for (const k of back ? [0, i + 1, i] : [0, i, i + 1]) { const p = points[k]; this.position.push(p.x, p.y, p.z); this.normal.push(_n.x, _n.y, _n.z); this.colour.push(...inks[k]); }
    return this;
  }
  build(): Part {
    const g = new THREE.BufferGeometry();
    for (const [name, data] of [['position', this.position], ['normal', this.normal], ['color', this.colour]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
    return g;
  }
}
/** Goes over every corner of a finished solid once more. */
export function tint(g: Part, paint: Paint): Part {
  const at = g.getAttribute('position') as THREE.BufferAttribute, colour = g.getAttribute('color') as THREE.BufferAttribute, normal = g.getAttribute('normal') as THREE.BufferAttribute, p = v(0, 0), n = v(0, 0), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); n.fromBufferAttribute(normal, i); c.setRGB(colour.getX(i), colour.getY(i), colour.getZ(i)); paint(p, n, c); colour.setXYZ(i, c.r, c.g, c.b); }
  return g;
}
/** Years in the rain: blotches, moss where it lies level or low, dirt from the ground up; what looks up is a little lighter. */
export const aged = (g: Part, seed: number, { reach = .5, by = .5, moss = .4, blotch = .16 } = {}): Part => tint(g, (p, n, c) => {
  c.multiplyScalar((.86 + .2 * n.y) * (1 + blotch * noise3(p.x * 2.3 + seed * 7, p.y * 2.3, p.z * 2.3) + blotch * .7 * noise3(p.x * 7 + seed, p.y * 7, p.z * 7)));
  if (moss) c.lerp(MOSS, moss * smooth(.35 - p.y / (reach * 3) + .8 * noise3(p.x * 1.9 + seed, p.y * 1.9, p.z * 1.9) + .45 * Math.max(0, n.y)));
  contact(c, p.y, reach, by);
});

/** A beam or a plank: `ragged` metres its two ends are torn, `bow` its middle hangs or bends, `cut` its edges are taken off. */
export interface Beam { wide: number; deep?: number; cut?: number; steps?: number; seed?: number; ragged?: readonly [number, number]; bow?: V; taper?: number; roll?: number; paint?: Paint }
export function beam(a: V, b: V, ink: Ink, { wide, deep = wide, cut = 0, steps = 0, seed = 1, ragged = [0, 0], bow, taper = 1, roll = 0, paint }: Beam): Part {
  const way = b.clone().sub(a), long = way.length(), n = steps || Math.max(1, Math.round(long / 1.3)); way.normalize();
  const side = Math.abs(way.y) > .96 ? v(1, 0) : v(0, 0).crossVectors(UP, way).normalize(); side.addScaledVector(way, -side.dot(way)).normalize(); if (roll) side.applyAxisAngle(way, roll);
  const up = v(0, 0).crossVectors(way, side), x = wide / 2, y = deep / 2, q = cut, plan: readonly (readonly [number, number])[] = q ? [[x, y - q], [x - q, y], [-x + q, y], [-x, y - q], [-x, -y + q], [-x + q, -y], [x - q, -y], [x, -y + q]] : [[x, y], [-x, y], [-x, -y], [x, -y]];
  const m = plan.length, faces = new Faces(paint), torn = (end: 0 | 1, j: number): number => ragged[end] ? ragged[end] * (.5 + .5 * lot(seed * 13, j, end)) : 0;
  const ring = (i: number): V[] => { const t = i / n, s = lerp(1, taper, t), off = bow ? Math.sin(Math.PI * t) : 0; return plan.map(([px, py], j) => { const along = t * long + (i === 0 ? torn(0, j) : i === n ? -torn(1, j) : 0), p = a.clone().addScaledVector(way, along).addScaledVector(side, px * s).addScaledVector(up, py * s); if (bow) p.addScaledVector(bow, off); return p; }); };
  const rings = Array.from({ length: n + 1 }, (_, i) => ring(i)), grain = (i: number, j: number): number => 1 + .22 * lot(seed * 7, i, j) + .1 * lot(seed, j, 3);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const k = (j + 1) % m, quad = [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]], out = v(0, 0); for (const p of quad) out.addScaledVector(p, .25); out.sub(a); out.addScaledVector(way, -out.dot(way)); if (bow) out.addScaledVector(bow, -Math.sin(Math.PI * (i + .5) / n));
    faces.face(quad, ink, [grain(i, j), grain(i, k), grain(i + 1, k), grain(i + 1, j)], out);
  }
  for (const end of [0, 1] as const) { // (torn: its middle lies deeper than its splinters)
    const at = rings[end * n], out = way.clone().multiplyScalar(end ? 1 : -1), middle = v(0, 0); for (const p of at) middle.addScaledVector(p, 1 / m); middle.addScaledVector(out, -ragged[end] * .4);
    if (ragged[end]) at.forEach((p, j) => faces.face([middle, p, at[(j + 1) % m]], ink, [.45, 1.3, 1.3], out)); else faces.face(at, ink, 1.12, out);
  }
  return faces.build();
}
/** Grain and rot in timber. */
export const rotten = (seed: number, k = .5): Paint => (p, _n2, c) => { c.lerp(ROT, clamp(k + .8 * noise3(p.x * 1.3 + seed, p.y * .8, p.z * 1.3) + .3 * noise3(p.x * 5, p.y * 3 + seed, p.z * 5), 0, .92)); };
/** What was paint, and what is rust: it runs down from where the water stood. */
export const rusted = (seed: number, k = .5): Paint => (p, _n2, c) => { const n = noise3(p.x * 2.1 + seed * 5, p.y * 1.1, p.z * 2.1), m = noise3(p.x * 6 + seed, p.y * 2.6, p.z * 6); c.lerp(RUST, clamp(k + .95 * n + .35 * m, 0, .95)).lerp(SCALE, clamp(.12 + .95 * noise3(p.x * 1.4, p.y * 1.7 + seed, p.z * 1.4) + .35 * m, 0, .8)).multiplyScalar(1 + .22 * m); };

/** A round bar through points, smooth: pipes, trunks of iron, cables. */
export function rod(points: readonly V[], radius: number | readonly number[], ink: Ink, sides = 5, paint?: (p: V, t: number, w: number, c: THREE.Color) => void): Part {
  return sweep(points.map((at, i) => ({ at, radius: typeof radius === 'number' ? radius : radius[i] })), sides, ink, undefined, paint);
}
/** `n` points along a soft line through those given. */
export const line = (points: readonly V[], n: number): V[] => new THREE.CatmullRomCurve3([...points], false, 'centripetal').getPoints(n - 1);
/** A profile [radius, along] turned about the X axis, hard where it bends, round about it: wheels, flanges, drums. */
function turned(profile: readonly (readonly [number, number])[], sides: number, ink: Ink, paint?: (p: V, step: number, j: number, c: THREE.Color) => void): Part {
  const position: number[] = [], normal: number[] = [], colour: number[] = [], p = v(0, 0), c = new THREE.Color();
  for (let i = 1; i < profile.length; i++) for (let j = 0; j < sides; j++) {
    const [a, b] = [profile[i - 1], profile[i]], [dr, dx] = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(dr, dx) || 1;
    for (const [end, q] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) {
      const w = (j + q) / sides * TAU, [r, x] = end ? b : a; p.set(x, Math.cos(w) * r, Math.sin(w) * r); c.set(ink); paint?.(p, i - 1, j, c);
      position.push(p.x, p.y, p.z); normal.push(-dr / l, Math.cos(w) * dx / l, Math.sin(w) * dx / l); colour.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry(); for (const [name, data] of [['position', position], ['normal', normal], ['color', colour]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  return g;
}

/** What is thin: leaves, blades, cables that swing. One sheet of triangles, each corner with what it stirs. */
export class Thin {
  private readonly position: number[] = []; private readonly colour: number[] = []; private readonly stirs: number[] = [];
  tri(points: readonly V[], ink: THREE.Color, stirs: readonly number[] | number = 0, tones?: readonly number[]): this {
    points.forEach((p, i) => { const t = tones?.[i] ?? 1; this.position.push(p.x, p.y, p.z); this.colour.push(ink.r * t, ink.g * t, ink.b * t); this.stirs.push(typeof stirs === 'number' ? stirs : stirs[i]); });
    return this;
  }
  /** Blades that stand up out of one place and bend over. */
  tuft(dice: Dice, at: V, count: number, long: number, ink: Ink = INK.leafDark, stir = .06): this {
    for (let i = 0; i < count; i++) {
      const w = dice.range(0, TAU), l = long * dice.range(.55, 1), r = dice.range(.02, .1) * long, foot = at.clone().add(v(Math.cos(w) * r, -.03, Math.sin(w) * r)), out = v(Math.cos(w), 0, Math.sin(w)), side = v(-out.z, 0, out.x).multiplyScalar(.022 + .03 * long * dice.next()), bend = dice.range(.35, .95), c = mix(ink, dice.next() < .25 ? INK.leafDry : INK.leaf, dice.range(0, .5), dice.range(.6, 1));
      const knee = foot.clone().addScaledVector(out, l * .28 * bend).add(v(0, l * .62, 0)), tip = foot.clone().addScaledVector(out, l * .8 * bend).add(v(0, l * (1.05 - .55 * bend), 0));
      this.tri([foot.clone().sub(side), foot.clone().add(side), knee.clone().add(side)], c, [0, 0, stir * .4], [.5, .5, .9]).tri([foot.clone().sub(side), knee.clone().add(side), knee.clone().sub(side)], c, [0, stir * .4, stir * .4], [.5, .9, .9]).tri([knee.clone().sub(side), knee.clone().add(side), tip], c, [stir * .4, stir * .4, stir], [.9, .9, 1.15]);
    }
    return this;
  }
  /** Fronds with leaflets on both sides, that stand up and arch over. */
  fern(dice: Dice, at: V, count: number, long: number, ink: Ink = INK.leafDark): this {
    for (let i = 0; i < count; i++) {
      const w = i / count * TAU + dice.range(-.4, .4), l = long * dice.range(.7, 1), out = v(Math.cos(w), 0, Math.sin(w)), side = v(-out.z, 0, out.x), n = 5, c = mix(ink, INK.leaf, dice.range(.1, .6), dice.range(.65, 1)), on = (t: number): V => at.clone().addScaledVector(out, l * (t * .9)).add(v(0, l * (1.5 * t - 1.35 * t * t), 0));
      for (let k = 0; k < n; k++) { const a = on(k / n), b = on((k + 1) / n), wide = l * .24 * Math.sin(Math.PI * (k + .8) / (n + .9)), s0 = .05 * k / n, s1 = .05 * (k + 1) / n; for (const s of [-1, 1]) this.tri([a, b, a.clone().lerp(b, .75).addScaledVector(side, s * wide).add(v(0, -wide * .3, 0))], c, [s0, s1, s1], [.6, .75, 1.15]); }
    }
    return this;
  }
  /** A creeper along a line, thick with leaves in one place and nearly bare in the next: `stir` at its free end. */
  vine(dice: Dice, points: readonly V[], leaves = .8, big = 1, stir = .1): this {
    const n = points.length - 1, stem = new THREE.Color(INK.leafDark).multiplyScalar(.42), w = .017 * big, seed = dice.range(0, 90), across = v(w, 0), at = v(0, 0), out = v(0, 0), tip = v(0, 0), m = v(0, 0), rib = v(0, 0);
    for (let k = 1; k <= n; k++) {
      const p = points[k], q = points[k - 1], long = p.distanceTo(q), s0 = stir * smooth((k - 1) / n), s1 = stir * smooth(k / n), lush = clamp(leaves * (.75 + .9 * noise3(seed, k * .42)), .12, 1.2), count = Math.max(1, Math.round(long / .14 / big));
      this.tri([q.clone().sub(across), q.clone().add(across), p], stem, [s0, s0, s1]);
      for (let i = 0; i < count; i++) {
        if (dice.next() > lush) continue;
        const a = dice.range(-.5, Math.PI + .5), l = big * dice.range(.13, .29), t = (i + dice.next()) / count, s = lerp(s0, s1, t), c = mix(INK.leafDark, INK.leaf, dice.next() ** 2 * .6, dice.range(.45, .95)), droop = dice.range(.35, 1.1);
        at.copy(q).lerp(p, t); out.set(Math.cos(a), 0, Math.sin(a) * .8); rib.set(-out.z, .5, out.x).normalize().multiplyScalar(l * dice.range(.3, .42)); tip.copy(at).addScaledVector(out, l).setY(at.y - l * droop); m.copy(at).addScaledVector(out, l * .42).setY(at.y - l * droop * .2);
        this.tri([at, m.clone().add(rib), tip], c, s, [.6, 1.1, 1]).tri([at, tip, m.clone().sub(rib)], c, s, [.5, .85, .7]);
      }
    }
    return this;
  }
  /** Flat on the ground: fallen leaves. */
  litter(dice: Dice, count: number, wide: number, deep: number, high: (x: number, z: number) => number): this {
    for (let i = 0; i < count; i++) {
      const x = dice.range(-wide, wide), z = dice.range(-deep, deep), l = dice.range(.07, .15), w = dice.range(0, TAU), d = v(Math.cos(w) * l, 0, Math.sin(w) * l), s = v(-d.z, 0, d.x).multiplyScalar(.42), at = v(x, high(x, z) + dice.range(.006, .02), z), c = mix(mix(INK.leafDead, INK.mudDark, .4), dice.next() < .2 ? INK.leafDark : INK.leafDry, dice.next() ** 2.4 * .8, dice.range(.45, .8)), up = v(0, dice.range(.005, .022), 0);
      this.tri([at.clone().sub(d), at.clone().add(s).add(up), at.clone().add(d)], c, 0, [.8, 1, 1.1]).tri([at.clone().sub(d), at.clone().add(d), at.clone().sub(s)], c, 0, [.7, .9, .8]);
    }
    return this;
  }
  /** Any other thin solid, with what each place of it stirs. */
  readonly more: Part[] = [];
  build(): Part | undefined {
    const parts = [...this.more];
    if (this.position.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.stirs, 1)); g.computeVertexNormals(); parts.push(g); }
    return parts.length ? join(parts) : undefined;
  }
}

// --------------------------------------------------------------------------------------------------- the mountain's own rock
/** THE ROCK: six-sided columns that stand as close as the cells of a comb, each broken off at a height of its own. `high` says how
 * high the one at (x, z) stands, or null where there is none; `foot` where its sides begin. Between two of them only that is drawn
 * by which one stands higher, so nothing is drawn that nobody can see. All lean back alike: `back` metres for each metre up, and
 * more of it higher up (`bend`). A dark line goes across each column wherever it has cracked. */
export interface Comb { across: number; deep: number; size: number; seed: number; high(x: number, z: number, by: number): number | null; foot?(x: number, z: number): number; back?: number; bend?: number; moss?: number; crack?: number; worn?: boolean }
export function columns({ across, deep, size, seed, high, foot = () => -.4, back = 0, bend = 0, moss = .5, crack = 1.7, worn = true }: Comb): Part {
  const wide = size * Math.sqrt(3), rows = Math.ceil(deep / (size * 1.5)), half = Math.ceil(across / wide / 2) + 1, spots = new Map<string, { x: number; z: number; h: number; by: number }>();
  const key = (i: number, j: number): string => `${i},${j}`, middle = (i: number, j: number): [number, number] => [(i + (j & 1 ? .5 : 0)) * wide, -j * size * 1.5];
  for (let j = 0; j <= rows; j++) for (let i = -half; i <= half; i++) { const [x, z] = middle(i, j), by = lot(i * 3 + seed, j * 5, seed), h = Math.abs(x) > across / 2 ? null : high(x, z, by); if (h !== null) spots.set(key(i, j), { x, z, h, by }); }
  const lean = (p: V): V => { p.z -= back * p.y + bend * Math.max(0, p.y) ** 2; return p; };
  // (a corner belongs to three columns, and is pushed about for all three alike)
  const corner = (x: number, z: number, k: number): [number, number] => { const a = (k * 60 + 30) * RAD, px = x + Math.cos(a) * size, pz = z + Math.sin(a) * size, u = px / size * 4, w = pz / size * 4; return [px + .17 * size * lot(u, w, seed), pz + .17 * size * lot(w, u, seed + 9)]; };
  const faces = new Faces((p, n, c) => {
    const d = fbm(p.x * .5 + seed, p.y * .22, p.z * .5); c.multiplyScalar(1 + .5 * d);
    c.lerp(MOSS, moss * smooth((n.y > .5 ? .62 : -.05) + 1.3 * noise3(p.x * .42 + seed, p.y * .16, p.z * .42)) * (n.y > .5 ? .8 : .55)); contact(c, p.y, 1.1, .55);
  });
  for (const [name, { x, z, h, by }] of spots) {
    const [i, j] = name.split(',').map(Number), ring = Array.from({ length: 6 }, (_, k) => corner(x, z, k)), tilt = [.16 * lot(i, j, seed + 3), .16 * lot(j, i, seed + 4) + .05], tone = .82 + .3 * (.5 + .5 * lot(i, j, seed + 5)), top = (q: readonly [number, number], down = 0): V => lean(v(q[0], h + (q[0] - x) * tilt[0] + (q[1] - z) * tilt[1] - down, q[1]));
    const inner = ring.map(([px, pz]): [number, number] => worn ? [lerp(px, x, .13), lerp(pz, z, .13)] : [px, pz]), rim = worn ? .1 * size + .03 : 0;
    faces.face(inner.map(q => top(q)), mix(ROCK, ROCK_PALE, .16 + .2 * by), tone, UP);
    for (let k = 0; k < 6; k++) {
      // Side k looks along 60 k + 60 degrees. The three that look back are never seen.
      const a = (k * 60 + 60) * RAD, out = v(Math.cos(a), 0, Math.sin(a)); if (out.z < -.2) continue;
      const [p, q] = [ring[k], ring[(k + 1) % 6]], [di, dj] = k === 0 ? [j & 1 ? 1 : 0, -1] : k === 1 ? [j & 1 ? 0 : -1, -1] : k === 2 ? [-1, 0] : k === 5 ? [1, 0] : [0, 0], near = spots.get(key(i + di, j + dj)), from = near ? near.h - .25 : foot(x, z);
      if (worn) faces.face([top(p, rim), top(q, rim), top(inner[(k + 1) % 6]), top(inner[k])], ROCK_PALE, tone * .8, out);
      if (from > h - rim) continue;
      const cuts = [from]; for (let y = Math.floor(from / crack) * crack + crack * (.5 + .45 * lot(i * 3, j, Math.floor(from))); y < h - .5; y += crack * (.8 + .45 * lot(i, j * 7, y * 3))) if (y > from + .4) cuts.push(y); cuts.push(h);
      for (let s = 1; s < cuts.length; s++) {
        const last = s === cuts.length - 1, shade = tone * (1 + .1 * lot(i * 5 + s, j, seed)), low = [p, q].map(r => lean(v(r[0], cuts[s - 1], r[1]))), up = last ? [top(p, rim), top(q, rim)] : [p, q].map(r => lean(v(r[0], cuts[s], r[1])));
        faces.face([low[0], low[1], up[1], up[0]], ROCK, [shade * .66, shade * .66, shade * 1.06, shade * 1.06], out);
      }
    }
  }
  return faces.build();
}
/** A piece of a column, lying or standing: `r` its radius, `long` its length along Y, broken off at a slant at both ends. */
export function drum(r: number, long: number, seed: number, slant = .3): Part {
  const plan = Array.from({ length: 6 }, (_, k): [number, number] => { const a = (k * 60 + 14 * lot(seed, k)) * RAD, q = r * (1 + .13 * lot(k, seed, 2)); return [Math.cos(a) * q, Math.sin(a) * q]; }), s = [[lot(seed, 1), lot(seed, 2)], [lot(seed, 3), lot(seed, 4)]], faces = new Faces(), b = Math.min(.07, r * .16);
  const end = (e: 0 | 1, k: number, inside: number): V => { const [x, z] = plan[k], f = 1 - inside / r, y = (e ? .5 : -.5) * long + slant * (s[e][0] * x + s[e][1] * z) + (e ? -1 : 1) * (b - inside); return v(x * f, y, z * f); };
  for (const e of [0, 1] as const) { const out = v(0, e ? 1 : -1); faces.face(plan.map((_, k) => end(e, k, b)), mix(ROCK, ROCK_PALE, .22), .95 + .15 * lot(seed, e, 7), out); }
  for (let k = 0; k < 6; k++) {
    const q = (k + 1) % 6, out = v(plan[k][0] + plan[q][0], 0, plan[k][1] + plan[q][1]), t = 1 + .2 * lot(seed, k, 5);
    faces.face([end(0, k, 0), end(0, q, 0), end(1, q, 0), end(1, k, 0)], ROCK, t, out);
    for (const e of [0, 1] as const) faces.face([end(e, k, 0), end(e, q, 0), end(e, q, b), end(e, k, b)], ROCK_PALE, .9, out.clone().setY((e ? 1 : -1) * out.length()));
  }
  return faces.build();
}
/** Moss, damp and mud on loose rock. */
export const weathered = (g: Part, seed: number, moss = .6): Part => tint(g, (p, n, c) => { c.multiplyScalar(1 + .45 * fbm(p.x * .9 + seed, p.y * .9, p.z * .9)); c.lerp(MOSS, moss * smooth(.7 * n.y + 1.1 * noise3(p.x * 1.1 + seed, p.y, p.z * 1.1) - .15)); contact(c, p.y, .7, .55); });
/** Loose pieces of it on the ground: [x, z, radius, length]. */
export function rubble(dice: Dice, list: readonly (readonly [number, number, number, number])[], sunk = .3): Part[] {
  return list.map(([x, z, r, long], i) => { const seed = 40 + i * 7 + Math.round(x * 3), flat = dice.next() < .55, rx = flat ? Math.PI / 2 + dice.range(-.25, .25) : dice.range(-.35, .35), g = put(drum(r, long, seed), 0, 0, 0, dice.range(0, TAU), 1, rx, dice.range(-.3, .3)); g.computeBoundingBox(); const low = g.boundingBox!; return put(g, x, -low.min.y - sunk * (low.max.y - low.min.y), z); });
}

/** A piece of rock face, 13 m from end to end, its foot along z = 1 to 2.5: sheer where a row of columns stands whole, with bays in it where
 * others have come down. Its two ends go back into the bank and are lower, so that several beside each other are one wall. */
export function gorge(seed: number, tall: number, crack = 2.7): Part {
  const foot = (x: number): number => 1.9 * smooth((Math.abs(x) - 3.2) / 3) + .8 * noise3(x * .42 + seed, 3) - .2;
  return put(columns({ across: 13.2, deep: 6, size: .62, seed, back: .13, bend: .008, crack, high: (x, z, by) => {
    const d = -z - foot(x), end = lerp(.5, 1, smooth((6.7 - Math.abs(x)) / 2.6)), fallen = smooth(2.1 * noise3(x * .36 + seed * 3, 5) - .15); if (d < 0) return null;
    if (d < .85) { const low = noise3(x * .55 + seed, 1) + .35 * by; return low < -.08 ? null : (.5 + 3.4 * Math.max(0, low)) * end; }
    return Math.max(.3, (tall * lerp(.74, 1, smooth((d - .8) / 2.6)) * (1 - fallen * (d < 2 ? .62 : d < 3 ? .3 : 0)) + (.5 + .6 * fallen) * by) * end);
  } }), 0, 0, 2.6);
}
function basalt(variant: number): GroveModel {
  const which = wrapped(variant, 5), dice = new Dice(3301 + which * 97), thin = new Thin(), parts: Part[] = [];
  if (which === 0) {
    // Four or five blocks as they came down, the largest a head higher than he is broad.
    const lie = (r: number, long: number, seed: number, x: number, y: number, z: number, ry: number, rx: number, rz: number): void => { parts.push(put(drum(r, long, seed, .42), x, y, z, ry, 1, rx, rz)); };
    lie(.82, 1.5, 3, -.45, .52, -.2, .4, 1.25, .2); lie(.6, 1.15, 8, .95, .42, .1, 1.9, .3, -.42); lie(.5, .9, 14, .25, .3, .95, 2.6, 1.4, .1); lie(.62, 1.05, 21, .3, 1.22, -.35, .9, 1.7, -.32); lie(.3, .5, 27, -1.35, .18, .75, .3, 1.2, 0); lie(.26, .42, 31, 1.5, .14, .85, 1.3, .2, .3);
    thin.fern(dice, v(-1.25, 0, .15), 5, .75).tuft(dice, v(.7, .02, .8), 6, .45).fern(dice, v(1.75, 0, -.1), 4, .6);
  } else if (which === 1) {
    parts.push(columns({ across: 4.4, deep: 2.6, size: .5, seed: 5, back: .03, crack: 1.15, high: (x, z, by) => { const r = Math.hypot(x / 1.75, (z + 1.1) / 1.25); return r > 1.12 ? null : Math.max(.35, 3.05 * (1.05 - .72 * r * r) + .55 * by + .35 * noise3(x * 1.3, z)); } }));
    parts.splice(0, 1, put(parts[0], 0, 0, 1.1)); parts.push(...rubble(dice, [[-1.95, .9, .3, .6], [1.7, 1.2, .36, .7], [.5, 1.75, .24, .4]]));
    thin.fern(dice, v(-1.5, 0, 1.15), 5, .7).fern(dice, v(1.95, 0, .4), 5, .8).tuft(dice, v(.2, 2.9, 0), 6, .5).tuft(dice, v(-.9, 1.7, .5), 5, .4);
  } else if (which === 2) {
    // One column, five lengths of it, as it fell: they lie in a row and no longer quite fit.
    let x = -2.35; for (const [i, long] of [1.05, .9, 1.25, .75, .95].entries()) { x += long / 2; parts.push(put(drum(.5, long - .05, 61 + i, .1), x, .4 - .03 * i + .02 * lot(i, 4), .1 * lot(i, 9) + .05 * i, 0, 1, 0, Math.PI / 2 + .05 * lot(i, 6)).rotateY(.07 * lot(i, 2))); x += long / 2 + .06; }
    parts.push(put(drum(.52, .8, 71, .5), -3.0, .32, .15, .4, 1, .2, .15), ...rubble(dice, [[1.2, .95, .26, .45], [-1.1, 1.0, .2, .3], [2.4, -.8, .3, .5]]));
    thin.fern(dice, v(-1.7, 0, .7), 5, .7).tuft(dice, v(.6, .02, .65), 7, .5).fern(dice, v(2.75, 0, .5), 5, .65).vine(dice, line([v(.3, .85, -.5), v(.35, .97, 0), v(.5, .7, .5), v(.7, .1, .75)], 7), .9, .8, 0);
  } else {
    // A piece of the gorge.
    const seed = which === 3 ? 17 : 29; parts.push(gorge(seed, which === 3 ? 9.2 : 8));
    parts.push(...rubble(dice, [[-4.2, 2.6, .5, .9], [-2.4, 3.3, .32, .6], [.6, 3.2, .42, .7], [2.9, 3.1, .56, .8], [4.6, 2.2, .34, .7], [1.7, 3.9, .22, .4], [-3.3, 3.8, .2, .35]]));
    const g = parts[0].getAttribute('position') as THREE.BufferAttribute, n = parts[0].getAttribute('normal') as THREE.BufferAttribute;
    // Ferns and grass sit on the steps, and a creeper hangs from some of them.
    for (let i = 0, k = 0; i < g.count && k < 17; i += 3) if (n.getY(i) > .9 && lot(i, seed) > .62) { const at = v((g.getX(i) + g.getX(i + 1) + g.getX(i + 2)) / 3, g.getY(i) - .02, (g.getZ(i) + g.getZ(i + 1) + g.getZ(i + 2)) / 3); if (at.y < .8) continue; k++; if (k % 3 === 0) thin.fern(dice, at, 5, dice.range(.6, .95)); else if (k % 3 === 1) thin.tuft(dice, at, 7, dice.range(.5, .8)); else { const l = Math.min(at.y - .4, dice.range(1.2, 2.8)); thin.vine(dice, Array.from({ length: 8 }, (_, q) => v(at.x + .25 * noise3(q * .6, k), at.y - l * smooth(q / 7) * (q / 7), at.z + .62 + .1 * q / 7 + .13 * l * q / 7)), .85, 1.05); } }
  }
  if (which < 3) parts.splice(0, parts.length, weathered(join(parts), 11 + which));
  else parts.splice(1, parts.length - 1, weathered(join(parts.slice(1)), which));
  return { geometry: join(parts), leaf: thin.build() };
}

// ---------------------------------------------------------------------------------------------------------- dressed stone
/** One course of a wall: from u to u on its lower and on its upper edge. */
export interface Course { low: readonly [number, number]; high: readonly [number, number] }
/** Old masonry: courses of blocks, each cut to its own size, each a little out of the wall or sunk in it, with dark joints between them.
 * `to` puts a place on the wall (along it, up it, out of it) into the piece; `course` says what there is of the course between two
 * heights: a wall with a hole in it has two runs there. A block here and there has fallen out. */
export function masonry(o: { heights: readonly number[]; course(low: number, high: number): readonly Course[]; to(u: number, w: number, out: number): V; long?: number; seed: number; ink?: Ink; rough?: number; gone?: number; cut?: number; shade?: Paint }): Part {
  const { heights, course, to, long = 1.15, seed, ink = '#6f6c64', rough = .05, gone = .03, cut = .045, shade } = o, faces = new Faces(shade);
  for (let r = 1; r < heights.length; r++) {
    const [y0, y1] = [heights[r - 1], heights[r]];
    for (const [which, { low, high }] of course(y0, y1).entries()) {
      const span = (low[1] - low[0] + high[1] - high[0]) / 2, n = Math.max(1, Math.round(span / long)), at = (e: readonly [number, number], k: number): number => k === 0 ? e[0] : k === n ? e[1] : lerp(e[0], e[1], (k + (r % 2 ? .22 : -.16) * (n > 1 ? 1 : 0) + .16 * lot(seed + r * 3, k, which)) / n);
      for (let k = 0; k < n; k++) {
        const who = lot(r * 7 + seed, k * 3 + which * 31, 5), tone = .74 + .34 * (.5 + .5 * lot(k + which * 17, r * 5, seed)), out = rough * (.5 + .5 * lot(k * 5, r, seed + 2)), a = at(low, k), b = at(low, k + 1), c = at(high, k + 1), d = at(high, k), hue = mix(ink, who > .3 ? '#5a5d5e' : '#7c7567', .5 * Math.abs(who));
        const rim = [to(a, y0, 0), to(b, y0, 0), to(c, y1, 0), to(d, y1, 0)]; _a.copy(to((a + b) / 2, y0, 1)).sub(to((a + b) / 2, y0, 0)); const face = _a.clone();
        if (who < -1 + 2 * gone) { const deep = [to(a, y0, -.3), to(b, y0, -.3), to(c, y1, -.3), to(d, y1, -.3)], mid = v(0, 0); for (const p of rim) mid.addScaledVector(p, .25); faces.face(deep, hue, .16, face); for (let q = 0; q < 4; q++) { const e = (q + 1) % 4, side = mid.clone().sub(rim[q].clone().add(rim[e]).multiplyScalar(.5)); faces.face([rim[q], rim[e], deep[e], deep[q]], hue, [.5, .5, .2, .2], side); } continue; }
        const e = Math.min(cut, (b - a) * .3), front = [to(a + e, y0 + e, out), to(b - e, y0 + e, out), to(c - e, y1 - e, out), to(d + e, y1 - e, out)];
        faces.face(front, hue, [tone * .9, tone * .95, tone * 1.08, tone], face);
        for (let q = 0; q < 4; q++) { const s = (q + 1) % 4, light = q === 2 ? 1.25 : q === 0 ? .55 : .85; faces.face([rim[q], rim[s], front[s], front[q]], hue, [tone * .3, tone * .3, tone * light, tone * light], face); }
      }
    }
  }
  return faces.build();
}
/** Heights of the courses from `from` to `to`, none quite like the next. */
export function coursing(from: number, to: number, about: number, seed: number): number[] { const n = Math.round((to - from) / about); return Array.from({ length: n + 1 }, (_, i) => i === 0 ? from : i === n ? to : lerp(from, to, (i + .17 * lot(i, seed)) / n)); }
/** Soot and damp from above in streaks, green from below. */
export const damp = (seed: number, { moss = .5, reach = 1.6 } = {}): Paint => (p, n, c) => {
  c.lerp(_d.set('#1e1f1e'), clamp(.34 + .75 * noise3(p.x * .9 + seed, p.y * .16, p.z * .9) + .2 * noise3(p.x * 3, p.y * .6, p.z * 3), 0, .78)); c.multiplyScalar(1 + .14 * noise3(p.x * 4 + seed, p.y * 4, p.z * 4));
  c.lerp(MOSS, moss * smooth((reach - p.y) / (reach * 1.4) + .9 * noise3(p.x * .7, p.y * .5 + seed, p.z * .7) + .3 * Math.max(0, n.y) - .25)); contact(c, p.y, 1, .5);
};

// ------------------------------------------------------------------------------------------------------------ the railway
const GAUGE = .9, HEAD = .112;
/** Two old rails, or what a bar is that he rides. The section is listed round from the lower right. */
const SECTION: readonly (readonly [number, number])[] = [[.05, -1], [.014, -.68], [.02, -.34], [.03, -.3], [.026, 0], [-.026, 0], [-.03, -.3], [-.02, -.34], [-.014, -.68], [-.05, -1]];
/** A rail lying along points: they are the middle of its running face. */
function lyingRail(points: readonly V[], seed: number, high = .078): Part {
  const faces = new Faces(), rings = points.map((p, i) => { const d = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize(), side = v(-d.z, 0, d.x).normalize().negate(), up = v(0, 0).crossVectors(d, side).multiplyScalar(-1); if (up.y < 0) up.negate(); return SECTION.map(([x, y]) => p.clone().addScaledVector(side, x).addScaledVector(up, y * high)); }), m = SECTION.length;
  for (let i = 1; i < rings.length; i++) { const mid = points[i - 1].clone().add(points[i]).multiplyScalar(.5).add(v(0, -high * .5, 0)); for (let j = 0; j < m - 1; j++) { const quad = [rings[i - 1][j], rings[i - 1][j + 1], rings[i][j + 1], rings[i][j]], out = quad[0].clone().add(quad[2]).multiplyScalar(.5).sub(mid), top = j === 4, t = (k: number): number => (top ? 1.5 : j === 3 || j === 5 ? 1 : .55) * (1 + .3 * lot(seed + k * 3, j > 4 ? 1 : 0, 2)); faces.face(quad, top ? mix(RUST, '#86827a', .5) : RUST, [t(i - 1), t(i - 1), t(i), t(i)], out); } }
  for (const [ring, k] of [[rings[0], 1], [rings[rings.length - 1], -1]] as const) faces.face(ring, SCALE, 1, points[0].clone().sub(points[points.length - 1]).multiplyScalar(k));
  return faces.build();
}
function track(variant: number): GroveModel {
  const which = wrapped(variant, 3), dice = new Dice(1709 + which * 131), parts: Part[] = [], thin = new Thin(), seed = 3 + which * 11;
  // The soil that has washed in between the sleepers: in places it lies over the rails.
  const soil = (x: number, z: number): number => { const wide = .42 + .72 * smooth(.62 + .9 * noise3(z * .7 + seed, x > 0 ? 3 : 8)) + .1 * noise3(z * 3.1, seed), edge = smooth((wide - Math.abs(x)) / .28) * smooth((3 - Math.abs(z) - .25 + .3 * noise3(x * 1.9 + seed, z > 0 ? 1 : 6)) / .45); return lerp(-.05, .014 + .03 * noise3(x * 1.7 + seed, z * 1.3) + .06 * smooth(1.7 * noise3(z * .6 + seed, x * .7) - .2), edge); }, bed = new Faces((p, _n2, c) => { c.lerp(MOSS, .4 * smooth(noise3(p.x * 1.2 + seed, p.z * .8) * 1.5 - .2)); c.multiplyScalar(1 + .3 * noise3(p.x * 4, p.z * 4, seed)); });
  const rows = 18, cols = 8, X = (i: number): number => 1.2 * (i / cols * 2 - 1), Z = (j: number): number => 3 - 6 * j / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const at = (a: number, b: number): V => v(X(a), soil(X(a), Z(b)), Z(b)), q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; if (q.some(p => p.y > -.02)) bed.face(q, mix(INK.mudDark, INK.litter, .1), .8, UP); }
  parts.push(bed.build());
  for (let i = 0; i < 9; i++) {
    const z = 2.7 - i * .675 + dice.range(-.04, .04), gone = which === 1 ? [2, 3, 6].includes(i) : which === 2 && i === 7; if (gone) continue;
    const skew = dice.range(-.035, .035) + (which === 1 && i === 4 ? .22 : 0), low = dice.range(-.018, .003), half = dice.range(.62, .72), a = v(-half, low, z - skew), b = v(half + dice.range(-.06, .06), low + dice.range(-.008, .008), z + skew);
    parts.push(beam(a, b, '#57483a', { wide: dice.range(.17, .23), deep: .07, steps: 3, seed: i + seed, ragged: [.09, .09], paint: rotten(seed + i, .35) }));
    for (const s of [-1, 1]) for (const k of [-1, 1]) if (dice.next() < .75) parts.push(put(join([new Faces().face([v(-.04, .012, -.035), v(.04, .012, -.035), v(.04, .012, .035), v(-.04, .012, .035)], RUST, 1.2, UP).face([v(-.04, .012, .035), v(.04, .012, .035), v(.04, -.012, .05), v(-.04, -.012, .05)], RUST, .8, v(0, .3, 1)).build()]), s * GAUGE / 2 + k * .062, low + .042, z + skew * s * .6));
  }
  for (const s of [-1, 1]) {
    const loose = which === 2 && s > 0, wave = (z: number): number => s * GAUGE / 2 + .012 * noise3(z * .9 + seed, s * 3) + (which === 1 ? .05 * noise3(z * .5 + s, 4) : 0);
    const points = loose ? line([v(wave(3), HEAD, 3), v(wave(1), HEAD, 1), v(wave(-.4) + .02, HEAD, -.4), v(.62, HEAD + .02, -1.4), v(.86, .22, -2.3), v(1.16, .46, -2.95)], 11) : Array.from({ length: 9 }, (_, i) => { const z = 3 - i * .75; return v(wave(z), HEAD - (which === 1 ? .012 * smooth(noise3(z * .6, 9) + .5) : 0), z); });
    parts.push(lyingRail(points, seed + s));
    // (where two lengths meet: a plate on either side, its bolts gone)
    const joint = s > 0 ? 1.65 : -1.05; if (!loose || joint > 0) for (const k of [-1, 1]) parts.push(beam(v(wave(joint) + k * .034, .07, joint + .2), v(wave(joint) + k * .034, .07, joint - .2), SCALE, { wide: .022, deep: .042, steps: 1 }));
  }
  thin.litter(dice, 46, 1.05, 2.9, (x, z) => Math.max(soil(x, z), .025));
  for (let i = 0; i < 7; i++) { const x = dice.pick([-.95, -.7, -.15, .1, .25, .72, .98]), z = dice.range(-2.7, 2.7); thin.tuft(dice, v(x, soil(x, z), z), 5, .15, INK.leafDark, .02); }
  const flat = (g: Part | undefined): Part | undefined => { const p = g?.getAttribute('position'); if (p) for (let i = 0; i < p.count; i++) if (p.getY(i) > .118 && !(which === 2 && p.getX(i) > .55)) p.setY(i, .118); return g; };
  return { geometry: tint(join(parts), (p, _n2, c) => { c.multiplyScalar(1 + .2 * noise3(p.x * 6, p.y * 6, p.z * 6)); }), leaf: flat(thin.build()) };
}

/** A small wheel with a flange, its axle along X, its outer face toward +X. */
function wheel(r = .2): Part {
  return turned([[0, .07], [.05, .07], [r - .045, .03], [r, .055], [r, -.03], [r + .05, -.04], [r - .03, -.055], [0, -.03]], 10, RUST, (_p, step, j, c) => { c.lerp(SCALE, step === 1 ? j % 2 ? .95 : .3 : .2); if (step === 3) c.lerp(_d.set('#8a857c'), .35); });
}
/** The section of the tub, listed up its right side from the middle of its foot. */
const TUB: readonly (readonly [number, number])[] = [[0, .6], [.14, .61], [.27, .7], [.48, .96], [.69, 1.22], [.73, 1.46]];
/** The body of a tipping wagon, its length along Z: open at the top, dented, with an iron rim. */
function tub(seed: number, half = .74): Part[] {
  const round = [...TUB.slice(1).map(([x, y]): [number, number] => [-x, y]).reverse(), ...TUB], n = 5, out = new Faces(rusted(seed, .42)), dent = (x: number, y: number, z: number): number => .035 * noise3(x * 1.8 + seed, y * 2.2, z * 1.9), at = (j: number, i: number, inside: number): V => { const [x, y] = round[j], z = lerp(half, -half, i / n), k = 1 - inside * .045, d = dent(x, y, z) * smooth((1.46 - y) / .2 + .3); return v(x * k + Math.sign(x) * d, y + (y < 1.4 ? inside * .035 : 0), z * (1 - inside * .035)); }, mid = v(0, 1.4);
  for (let i = 0; i < n; i++) for (let j = 1; j < round.length; j++) for (const inside of [0, 1]) { const q = [at(j - 1, i, inside), at(j, i, inside), at(j, i + 1, inside), at(j - 1, i + 1, inside)], way = q[0].clone().add(q[2]).multiplyScalar(.5).sub(mid).setZ(0).multiplyScalar(inside ? -1 : 1), low = (k: number): number => inside ? .22 + .5 * smooth((round[k][1] - .8) / .7) : .62 + .55 * smooth((round[k][1] - .75) / .6); out.face(q, IRON, [low(j - 1), low(j), low(j), low(j - 1)], way); }
  for (const e of [0, n]) for (const inside of [0, 1]) { const ring = round.map((_, j) => at(j, e, inside)), z = (e ? -1 : 1) * (inside ? -1 : 1); ring.push(v(0, 1.43, ring[0].z)); for (let j = 0; j < round.length - 1; j++) out.face([ring[round.length], ring[j], ring[j + 1]], IRON, inside ? [.6, .4, .4] : [1.15, .75, .75], v(0, 0, z)); }
  const parts = [out.build()], rim = (a: V, b: V, i: number): void => { parts.push(beam(a, b, '#5d5a56', { wide: .07, deep: .06, steps: 2, seed: seed + i, bow: v(0, -.02 - .02 * lot(seed, i)), paint: rusted(seed + i, .4) })); };
  for (const s of [-1, 1]) { rim(v(s * .755, 1.46, half + .02), v(s * .755, 1.46, -half - .02), s); rim(v(-.77, 1.46, s * (half + .02)), v(.77, 1.46, s * (half + .02)), s * 5);
    // A rib like a Y on either end: it is what turns when the wagon tips.
    for (const k of [-1, 1]) parts.push(beam(v(k * .1, .66, s * (half + .025)), v(k * .52, 1.42, s * (half + .025)), '#4a4644', { wide: .05, deep: .075, steps: 1, roll: Math.PI / 2, paint: rusted(seed, .5) })); parts.push(beam(v(0, .5, s * (half + .03)), v(0, 1.0, s * (half + .03)), '#4a4644', { wide: .16, deep: .04, steps: 1, paint: rusted(seed + 2, .5) })); }
  return parts;
}
/** What the tub stands on: two beams, an iron horn at either end, four wheels. */
function frame(seed: number, wheels = 4): Part[] {
  const parts: Part[] = [], steel = rusted(seed + 3, .6), go = (a: V, b: V, wide: number, deep: number, more: Partial<Beam> = {}): void => { parts.push(beam(a, b, '#47433f', { wide, deep, steps: 1, seed: parts.length + seed, paint: steel, ...more })); };
  for (const s of [-1, 1]) { go(v(s * .3, .36, 1.0), v(s * .3, .36, -1.0), .07, .15, { steps: 2 }); go(v(-.36, .36, s * 1.0), v(.36, .36, s * 1.0), .1, .17); go(v(-.32, .36, s * .5), v(.32, .36, s * .5), .06, .1);
    // The horn: two legs to a bearing under the end of the tub, and a curved bar on which it rolls.
    for (const k of [-1, 1]) go(v(k * .3, .42, s * .79), v(k * .05, .62, s * .79), .06, .05); parts.push(rod(line([v(-.42, .62, s * .79), v(-.2, .5, s * .79), v(0, .46, s * .79), v(.2, .5, s * .79), v(.42, .62, s * .79)], 6), .026, SCALE, 4));
    // A round buffer, and a chain that couples it to nothing.
    parts.push(put(turned([[0, .06], [.1, .05], [.12, .02], [.12, -.02], [.05, -.05]], 9, RUST), 0, .37, s * 1.09, s * -Math.PI / 2)); for (let k = 0; k < 3; k++) { const g = new THREE.TorusGeometry(.04, .012, 3, 6); tintPlain(g, SCALE); parts.push(put(g, .12, .26 - .068 * k, s * (1.08 + .01 * k), k % 2 ? 1.5 : .1, [.8, 1.15, 1])); }
    parts.push(rod([v(-.5, .2, s * .43), v(.5, .2, s * .43)], .032, SCALE, 5)); for (const k of [-1, 1]) parts.push(beam(v(k * .3, .3, s * .43), v(k * .3, .14, s * .43), '#3d3a38', { wide: .14, deep: .12, steps: 1, paint: steel })); }
  for (const [i, [x, z]] of ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).slice(0, wheels).entries()) parts.push(put(wheel(), x * .43, .2, z * .43, x > 0 ? 0 : Math.PI, 1, i * .4));
  return parts;
}
function tintPlain(g: Part, ink: Ink): Part { const c = new THREE.Color(ink), n = g.getAttribute('position').count, data = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(data, i * 3); g.setAttribute('color', new THREE.BufferAttribute(data, 3)); return g; }
function skip(variant: number): GroveModel {
  const which = wrapped(variant, 3), dice = new Dice(2203 + which * 17), thin = new Thin(); let parts: Part[] = [];
  if (which === 0) {
    parts.push(...frame(5), ...tub(5));
    // It was left full. Soil has gathered on the stones, and things grow in it.
    const load = new Faces((p, _n2, c) => { c.lerp(MOSS, .7 * smooth(noise3(p.x * 2, p.z * 2, 4) * 1.6)); }), at = (i: number, j: number): V => { const x = .66 * (i / 2 - 1), z = .69 * (j / 2 - 1); return v(x, 1.3 + .17 * Math.cos(x * 2.1) * Math.cos(z * 1.9) + .05 * lot(i, j, 3), z); };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) load.face([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], INK.mudDark, .8 + .25 * lot(i, j), UP);
    parts.push(load.build(), ...([[-.3, 1.47, .3, .17], [.26, 1.46, .05, .2], [.05, 1.45, -.4, .16], [.36, 1.4, .46, .12]] as const).map(([x, y, z, r], i) => put(drum(r, r * 1.5, 80 + i), x, y, z, i * 1.7, 1, .9 + i, .4)));
    thin.fern(dice, v(-.1, 1.42, .05), 7, .62).fern(dice, v(.3, 1.36, -.5), 5, .5).tuft(dice, v(-.5, 1.38, -.3), 7, .4).vine(dice, line([v(.55, 1.42, .4), v(.8, 1.44, .46), v(.86, 1.05, .5), v(.78, .5, .56)], 7), .9, .75).vine(dice, line([v(-.2, 1.46, .7), v(-.25, 1.47, .82), v(-.32, 1.1, .85), v(-.28, .75, .84)], 6), .9, .7);
  } else if (which === 1) {
    // Tipped over with all it carried: it lies on its rim and its wheels, its mouth to one side, the stones before it.
    const g = join([...frame(9, 3), ...tub(9)]); put(g, 0, 0, 0, 0, 1, 0, -82 * RAD); g.computeBoundingBox(); put(g, 0, -g.boundingBox!.min.y - .05, 0); put(g, -.75, 0, 0); parts.push(put(g, 0, 0, 0, -48 * RAD));
    const a = -48 * RAD, dir = v(Math.cos(a), 0, -Math.sin(a)), side = v(dir.z, 0, -dir.x), spill: [number, number, number, number][] = []; for (let i = 0; i < 11; i++) { const d = dice.range(.35, 1.5), w = dice.range(-.8, .8) * (.5 + d * .5), r = dice.range(.11, .26) * (i < 4 ? 1.2 : 1); spill.push([dir.x * d + side.x * w, dir.z * d + side.z * w, r, r * 1.6]); }
    parts.push(...rubble(dice, spill)); parts.push(put(wheel(), .95, .06, -.75, .4, 1, 0, Math.PI / 2 - .1));
    thin.fern(dice, v(-.95, 0, .55), 6, .7).tuft(dice, v(.4, 0, 1.15), 7, .45).tuft(dice, v(-1.15, 0, -.4), 6, .5).fern(dice, v(.7, 0, -.55), 5, .55);
  } else {
    parts.push(...frame(14, 3)); parts = [put(join(parts), 0, -.02, 0, 0, 1, .02, .045)]; parts.push(put(wheel(), -.98, .07, .35, .7, 1, 0, Math.PI / 2 - .12));
    thin.fern(dice, v(.02, .1, .1), 7, .8).tuft(dice, v(-.12, .05, -.75), 8, .5).tuft(dice, v(.2, .05, .72), 7, .45).fern(dice, v(.62, 0, -.7), 5, .55).vine(dice, line([v(.3, .47, -.2), v(.34, .47, .3), v(.42, .42, .8), v(.4, .1, 1.15)], 7), .9, .7, 0);
  }
  return { geometry: aged(join(parts), 3 + which, { reach: .45, by: .5, moss: .3 }), leaf: thin.build() };
}

/** Where the bar's middle lies on each of the four posts. */
export const SADDLE: readonly number[] = [.8, 1.3, 1.65, 2.4];
/** How thick the bar is that he rides. */
export const RIDDEN = .16;
/** A post that carries the bar, which runs along Z. Nothing of it is higher than the middle of the bar: he rides over it. */
function saddle(variant: number): GroveModel {
  const which = wrapped(variant, SADDLE.length), high = SADDLE[which], seed = 31 + which * 7, parts: Part[] = [], wood = rotten(seed, .22), iron = rusted(seed, .5), seat = high - RIDDEN / 2, thin = new Thin(), dice = new Dice(seed);
  const strut = (a: V, b: V, wide: number, i: number, more: Partial<Beam> = {}): void => { parts.push(beam(a, b, WOOD, { wide, cut: wide * .16, seed: seed + i, paint: wood, ...more })); }, plate = (a: V, b: V, wide: number, deep: number): void => { parts.push(beam(a, b, '#565350', { wide, deep, steps: 1, paint: iron })); };
  const foot = [.4, .5, .56, .66][which], tie = seat * (which === 3 ? .72 : .66);
  strut(v(.01, -.3), v(0, seat - .05), .23, 1, { steps: Math.max(2, Math.round(high * 1.6)) });
  strut(v(-foot - .14, .06, 0), v(foot + .1, .05, .01), .2, 2, { deep: .16, ragged: [.05, .08] });
  for (const s of [-1, 1]) { strut(v(s * foot, .1, .02 * s), v(s * .1, tie, 0), .13, 4 + s); if (which > 1) strut(v(s * .02, tie * .92, s * .12), v(0, seat - .1, s * (which === 3 ? .7 : .5)), .11, 8 + s); }
  if (which > 1) strut(v(0, seat - .12, which === 3 ? .82 : .62), v(0, seat - .12, which === 3 ? -.82 : -.62), .15, 12, { deep: .13, ragged: [.06, .06] });
  if (which === 3) { strut(v(-.37, .95, .1), v(.37, .92, .1), .1, 14, { ragged: [.05, .05] }); }
  // Iron: a band round the head, a plate on it, and two cheeks between which the bar lies.
  for (const y of [seat - .1, seat - .3]) for (const s of [-1, 1]) { plate(v(-.135, y, s * .128), v(.135, y, s * .128), .018, .06); plate(v(s * .128, y, -.13), v(s * .128, y, .13), .018, .06); }
  plate(v(0, seat - .025, -.17), v(0, seat - .025, .17), .34, .045); for (const s of [-1, 1]) { plate(v(s * .115, seat - .02, 0), v(s * .105, high - .005, 0), .05, .26); plate(v(s * .17, seat - .01, 0), v(s * .125, seat + .06, 0), .03, .05); }
  for (const [x, z, r] of [[-.22, .2, .13], [.2, .17, .11], [.16, -.2, .12], [-.2, -.17, .1]]) parts.push(put(drum(r, r * 1.3, Math.round(x * 90) + seed), x, r * .35, z, x * 9, 1, .5, x));
  thin.tuft(dice, v(-.3, 0, .16), 5, .32).tuft(dice, v(.34, 0, -.1), 5, .28);
  return { geometry: aged(join(parts), seed, { reach: .5, by: .45, moss: .3 }), leaf: thin.build() };
}

/** What a bar looks like. `look`: a pipe, or an old rail on its foot. `thick`: metres across a pipe, or from the foot of a rail to its
 * head. `every`: metres to a length of it. `soft`: a soft line through the points; false: straight from one to the next, as the game's own
 * `rail` goes (with a point every metre or less there is no difference). `tone`: how light. `at`: where the mesh is to have its `p`. */
export interface RailLook { look?: 'pipe' | 'rail'; thick?: number; every?: number; seed?: number; soft?: boolean; at?: readonly [number, number, number]; tone?: number }
export interface RailMesh { p: [number, number, number]; vertices: number[]; colors: number[]; indices: number[] }
/** THE BAR ITSELF, for a level's `mesh` with `tex: GROVE_PAINTED`: through `points` in world metres, which are its middle. It comes in short
 * lengths, each closed at both ends, with a coupling over each joint. Its upper side is worn pale, for that is what he looks for in the
 * dark. A mesh holds 130 m of pipe, or 85 m of rail: whatever is longer has to be cut. */
export function railSkin(points: readonly (readonly [number, number, number])[], options: RailLook = {}): RailMesh {
  const { look = 'pipe', thick = RIDDEN, every = 3.2, seed = 1, soft = true, tone = 1.35 } = options, spots = points.map(p => v(...p)), at = v(...(options.at ?? points[0]));
  const path = new THREE.CurvePath<V>(); if (soft && spots.length > 2) path.add(new THREE.CatmullRomCurve3(spots, false, 'centripetal')); else for (let i = 1; i < spots.length; i++) path.add(new THREE.LineCurve3(spots[i - 1], spots[i]));
  const long = path.getLength(), count = Math.max(1, Math.round(long / every)), vertices: number[] = [], colors: number[] = [], indices: number[] = [], r3 = (n: number): number => Math.round(n * 1000) / 1000;
  const point = (d: number): V => path.getPointAt(clamp(d / long, 0, 1)), way = (d: number): V => point(d + .05).sub(point(d - .05)).normalize();
  const push = (p: V, c: THREE.Color): number => { vertices.push(r3(p.x - at.x), r3(p.y - at.y), r3(p.z - at.z)); colors.push(r3(Math.min(1, c.r)), r3(Math.min(1, c.g)), r3(Math.min(1, c.b))); return vertices.length / 3 - 1; };
  // The section: [across, up, how light], round from the right over the top. A pipe is round; a rail has every edge twice, so that it stays hard.
  const n = 8, pale = mix(RUST, '#d6d0c2', .94), low = mix(RUST, SCALE, .55), ring = Array.from({ length: n }, (_, j) => { const a = (j + .5) / n * TAU; return [Math.cos(a) * .5, Math.sin(a) * .5, smooth((Math.sin(a) + .25) / 1.1)] as const; }), hard = ([[.3, -.5], [.08, -.34], [.2, .16], [.18, .5], [-.18, .5], [-.2, .16], [-.08, -.34], [-.3, -.5]] as const).flatMap(([x, y], j, all) => { const [u, w] = all[(j + 1) % all.length], light = j === 3 ? 1 : j === 2 || j === 4 ? .5 : .1; return [[x, y, light] as const, [u, w, light] as const]; });
  const plan = look === 'pipe' ? ring : hard, step = look === 'pipe' ? 1 : 2, m = plan.length;
  const loop = (d: number, scale: number, shade: number, flat = scale): number[] => { const p = point(d), t = way(d), side = v(-t.z, 0, t.x).normalize(), up = v(0, 0).crossVectors(side, t); return plan.map(([x, y, light], j) => { const c = low.clone().lerp(pale, clamp(light * (.92 + .2 * lot(d * 5 + seed, j < m / 2 ? 0 : 1, 4)), 0, 1)).multiplyScalar(shade * tone * (1 + .16 * lot(d * 3 + seed, j, 7))); return push(p.clone().addScaledVector(side, x * thick * scale).addScaledVector(up, y * thick * flat), c); }); };
  const tie = (a: readonly number[], b: readonly number[]): void => { for (let j = 0; j < m; j += step) { const k = step === 1 ? (j + 1) % m : j + 1; indices.push(a[j], b[j], a[k], a[k], b[j], b[k]); } };
  const lid = (d: number, scale: number, front: boolean): void => { const own = loop(d, scale, .3), c = push(point(d), SCALE), rim = step === 1 ? own : own.filter((_, j) => j % 2 === 0); rim.forEach((a, j) => { const b = rim[(j + 1) % rim.length]; indices.push(...(front ? [a, b, c] : [a, c, b])); }); };
  for (let i = 0; i < count; i++) {
    const from = long * i / count + (i ? .006 : 0), to = long * (i + 1) / count - (i < count - 1 ? .006 : 0), shade = 1 + .14 * lot(i, seed, 1), stops = [from];
    // (a ring wherever it has turned by some degrees, and one every metre and a half for its colours)
    for (let d = from + .2, last = way(from), since = from; d < to - .15; d += .2) { const t = way(d); if (t.angleTo(last) > (look === 'pipe' ? .085 : .12) || d - since > 1.6) { stops.push(d); last = t; since = d; } } stops.push(to);
    let before: number[] | null = null; for (const d of stops) { const now = loop(d, 1, shade); if (before) tie(before, now); before = now; }
    lid(from, 1, true); lid(to, 1, false);
    if (i) { const d = long * i / count, dark = .72 + .1 * lot(i, seed, 3), rings = look === 'pipe' ? [loop(d - .12, .98, dark * .6), loop(d - .1, 1.34, dark), loop(d + .1, 1.34, dark), loop(d + .12, .98, dark * .6)] : [loop(d - .22, 1.02, dark * .6, .96), loop(d - .2, 1.7, dark, .84), loop(d + .2, 1.7, dark, .84), loop(d + .22, 1.02, dark * .6, .96)]; for (let k = 1; k < rings.length; k++) tie(rings[k - 1], rings[k]); }
  }
  if (vertices.length > 12288 || indices.length > 12288) throw new Error(`A bar of ${Math.round(long)} m is too long for one mesh: cut it in two`);
  return { p: [r3(at.x), r3(at.y), r3(at.z)], vertices, colors, indices };
}

function buffer(): GroveModel {
  const parts: Part[] = [], thin = new Thin(), dice = new Dice(907), wood = rotten(8, .4), post = (a: V, b: V, wide: number, i: number, more: Partial<Beam> = {}): void => { parts.push(beam(a, b, WOOD, { wide, cut: .03, seed: 50 + i, paint: wood, ...more })); }, iron = rusted(12, .5), plate = (a: V, b: V, wide: number, deep: number): void => { parts.push(beam(a, b, IRON, { wide, deep, steps: 1, paint: iron })); };
  post(v(-.62, -.3, 0), v(-.66, 1.3, -.05), .27, 1, { ragged: [0, .06] }); post(v(.62, -.3, 0), v(.71, 1.02, .02), .27, 2, { ragged: [0, .34] });
  post(v(-1.12, .93, .2), v(1.02, .82, .22), .3, 3, { deep: .34, steps: 3, ragged: [.06, .42] }); post(v(-.7, 1.08, -.1), v(-.74, -.1, -1.25), .2, 4, { ragged: [.04, 0] }); post(v(.78, .1, -.5), v(1.15, .06, -1.7), .2, 5, { ragged: [.25, .05] });
  for (const x of [-.62, .64]) for (const k of [-.1, .1]) plate(v(x + k, .72, .36), v(x + k, 1.06, .36), .045, .02);
  const disc = (): Part => turned([[0, .07], [.14, .055], [.18, .02], [.18, -.02], [.07, -.05], [.07, -.2]], 10, RUST, (_p, step, _j, c) => { c.lerp(SCALE, step === 3 ? .9 : .3); }); parts.push(put(disc(), -.2, .86, .55, -Math.PI / 2), put(disc(), .42, .14, .85, .6, 1, 0, 1.25)); // (one of its two buffers has come off)
  // A heap of stone behind it: whatever ran away was to stop there.
  parts.push(...rubble(dice, [[-.2, -.55, .3, .5], [.35, -.8, .34, .6], [-.35, -1.15, .28, .5], [.1, -1.4, .3, .5], [1.0, .55, .16, .3], [-1.05, .5, .14, .24]]));
  thin.fern(dice, v(-1.05, 0, -.1), 6, .75).fern(dice, v(.2, .1, -.2), 6, .7).tuft(dice, v(.95, 0, .25), 7, .5).tuft(dice, v(-.35, 0, .35), 6, .4).vine(dice, line([v(-.75, 1.32, .02), v(-.7, 1.2, .16), v(-.55, .85, .4), v(-.62, .35, .4)], 8), .9, .75).vine(dice, line([v(-.1, 1.06, .3), v(-.05, 1.0, .42), v(.02, .6, .4)], 6), .9, .7);
  return { geometry: aged(join(parts), 6, { reach: .5, moss: .5 }), leaf: thin.build() };
}
function signal(): GroveModel {
  const parts: Part[] = [], thin = new Thin(), dice = new Dice(611), wood = rotten(5, .32), iron = rusted(7, .5), bar = (a: V, b: V, wide: number, deep = wide, more: Partial<Beam> = {}): void => { parts.push(beam(a, b, IRON, { wide, deep, steps: 1, paint: iron, seed: parts.length, ...more })); };
  const on = (h: number): V => v(-.055 * h, h, 0);
  parts.push(beam(v(0, -.3), on(5.05), WOOD, { wide: .24, cut: .04, steps: 5, seed: 3, taper: .68, paint: wood }));
  for (const s of [-1, 1]) parts.push(beam(v(s * .62, .02, 0), on(.95).add(v(s * .08, 0)), WOOD, { wide: .13, seed: 9 + s, paint: wood })); parts.push(beam(v(-.72, .05), v(.72, .04), WOOD, { wide: .2, deep: .15, seed: 12, ragged: [.05, .1], paint: wood }));
  // A cap and a spike; the arm hangs by one bolt, straight down, and its end is broken off. It was painted once: a pale board with a dark band.
  const head = on(5.05); bar(head.clone().add(v(-.16, .02)), head.clone().add(v(.16, .03)), .3, .05); parts.push(rod([head.clone(), head.clone().add(v(0, .2)), head.clone().add(v(.01, .52))], [.05, .035, .008], SCALE, 6));
  const pin = on(4.55).add(v(0, 0, .15)), a = -98 * RAD, dir = v(Math.cos(a), Math.sin(a)), arm = new Faces((p, _n2, c) => { c.lerp(_d.set('#3a342d'), clamp(.3 + .8 * noise3(p.x * 4, p.y * 2.4, 3), 0, .85)); }), side = v(-dir.y, dir.x), stops = [-.12, .25, .7, .95, 1.15, 1.42], edge = (i: number, s: number, z: number): V => pin.clone().addScaledVector(dir, stops[i] - (i === 5 ? .16 * (s > 0 ? 1 : 0) : 0)).addScaledVector(side, s * (.1 + .035 * stops[i])).add(v(0, 0, z));
  for (let i = 1; i < stops.length; i++) { const ink = i === 4 ? '#26231f' : '#8c8778'; arm.face([edge(i - 1, -1, .03), edge(i - 1, 1, .03), edge(i, 1, .03), edge(i, -1, .03)], ink, .95, v(0, 0, 1)).face([edge(i - 1, -1, 0), edge(i - 1, 1, 0), edge(i, 1, 0), edge(i, -1, 0)], '#4a443a', .8, v(0, 0, -1)); for (const s of [-1, 1]) arm.face([edge(i - 1, s, 0), edge(i - 1, s, .03), edge(i, s, .03), edge(i, s, 0)], ink, .6, side.clone().multiplyScalar(s)); }
  parts.push(arm.build(), put(turned([[0, .05], [.06, .04], [.06, -.03]], 7, SCALE), pin.x, pin.y, pin.z + .02, -Math.PI / 2));
  // Two dark glasses in an iron ring beside the bolt, and the lamp that stood behind them.
  for (const [k, ink] of [[0, '#101a1c'], [1, '#14181a']] as const) { const c = pin.clone().add(v(.17 + .02 * k, .15 + .23 * k, .02)); parts.push(put(turned([[.085, .012], [.115, .03], [.118, -.02]], 9, SCALE), c.x, c.y, c.z, -Math.PI / 2), put(turned([[0, .008], [.088, .008]], 9, ink), c.x, c.y, c.z, -Math.PI / 2)); }
  parts.push(put(turned([[0, .15], [.05, .14], [.1, .06], [.1, -.16], [.12, -.17], [0, -.17]], 8, IRON, (_p, _s, j, c) => { c.lerp(RUST, j % 3 ? .4 : .8); }), pin.x + .2, pin.y + .22, -.14, 0, 1, 0, Math.PI / 2)); bar(pin.clone().add(v(0, .02, -.2)), pin.clone().add(v(.3, .02, -.2)), .05, .04);
  // A ladder of iron on its other side, some of its rungs gone; the lever at its foot; a slack wire from that to the arm.
  for (const s of [-1, 1]) parts.push(beam(v(.34 + s * .14, 0, -.62), on(4.3).add(v(.05 + s * .12, 0, -.2)), IRON, { wide: .035, deep: .05, steps: 3, paint: iron, seed: 20 + s })); for (let i = 0; i < 11; i++) if (![3, 7, 8].includes(i)) { const t = (i + .7) / 11.6, m = v(.34, 0, -.62).lerp(on(4.3).add(v(.05, 0, -.2)), t); bar(m.clone().add(v(-.13, 0)), m.clone().add(v(.13, i === 5 ? -.07 : 0)), .022); }
  bar(v(-.3, .1, .22), v(-.52, .95, .2), .05, .03); parts.push(put(turned([[0, .06], [.11, .05], [.11, -.05], [0, -.06]], 8, SCALE), -.45, .7, .24, -Math.PI / 2)); thin.more.push(sway(rod(line([v(-.4, .55, .24), v(-.42, 1.6, .3), v(-.3, 3.0, .26), pin.clone().add(v(.1, -.1, .03))], 8), .009, SCALE, 3), p => .05 * Math.sin(Math.PI * clamp((p.y - .55) / 3.8, 0, 1))));
  thin.fern(dice, v(.3, 0, .25), 6, .7).tuft(dice, v(-.45, 0, -.2), 7, .5).vine(dice, line([v(.13, .1, .1), v(-.18, .9, .14), v(.05, 1.6, .14), v(-.22, 2.3, .12), v(-.02, 3.0, .12), v(-.24, 3.5, .12)], 16), .85, .9, .02).vine(dice, [0, 1, 2, 3, 4, 5].map(i => on(3.45).add(v(-.14 - .02 * i, -.24 * i, .1))), .9, .9);
  return { geometry: aged(join(parts), 9, { reach: .6, moss: .35 }), leaf: thin.build() };
}

// ------------------------------------------------------------------------------------------------------------ the quarry
/** A crane of the old kind: a mast held up by two stiff legs, and a long jib of lattice that leans out over whoever goes by. It is
 * seen black before lit clouds, so the outline is what counts: three slanting lines, and a hook that swings. */
function derrick(): GroveModel {
  const parts: Part[] = [], thin = new Thin(), dice = new Dice(1409), wood = rotten(21, .45), iron = rusted(22, .55), timber = (a: V, b: V, wide: number, i: number, more: Partial<Beam> = {}): void => { parts.push(beam(a, b, '#54473a', { wide, seed: 60 + i, paint: wood, ...more })); }, steel = (a: V, b: V, wide: number, deep = wide, more: Partial<Beam> = {}): void => { parts.push(beam(a, b, '#403d3a', { wide, deep, steps: 1, paint: iron, seed: parts.length, ...more })); };
  const top = v(-.05, 9.8, 0), legs = [v(-4.7, 0, -3.6), v(2.6, 0, -5.2)];
  timber(v(0, .5, 0), top, .42, 1, { cut: .07, steps: 6, taper: .74 });
  // The legs: two timbers each, side by side, with blocks between them and a brace to the mast.
  for (const [i, foot] of legs.entries()) { const side = v(0, 0).crossVectors(UP, foot.clone().sub(top)).normalize().multiplyScalar(.2); for (const s of [-1, 1]) timber(foot.clone().addScaledVector(side, s), top.clone().add(v(0, -.25, 0)).addScaledVector(side, s * .75), .22, 4 + i * 2 + s, { steps: 5, bow: v(0, -.12 * (i + 1), 0) }); for (const t of [.12, .35, .6, .82]) { const m = foot.clone().lerp(top.clone().add(v(0, -.25, 0)), t).add(v(0, -.12 * (i + 1) * Math.sin(Math.PI * t), 0)); timber(m.clone().addScaledVector(side, -1.2), m.clone().addScaledVector(side, 1.2), .16, 12 + i, { steps: 1 }); } timber(v(foot.x * .52, 4.5, foot.z * .52), v(0, 3.3, 0), .17, 16 + i, { steps: 2 }); timber(foot.clone().setY(.08), v(foot.x * .1, .12, foot.z * .1), .26, 18 + i, { steps: 3, deep: .22 }); parts.push(...rubble(dice, [[foot.x - .4, foot.z + .3, .42, .7], [foot.x + .45, foot.z - .2, .36, .6], [foot.x + .1, foot.z - .6, .4, .5]])); }
  // Iron at the head, and the plate the mast turns on.
  steel(top.clone().add(v(-.45, .02, 0)), top.clone().add(v(.45, .02, 0)), .34, .16); parts.push(rod([top.clone(), top.clone().add(v(0, .5, 0))], .07, SCALE, 6), put(turned([[0, .28], [.75, .22], [.8, .1], [.95, 0], [.95, -.2]], 12, '#3a3835'), 0, .28, 0, 0, 1, 0, Math.PI / 2));
  // The jib: four chords that swell toward its middle, laced; its foot at the mast, its head out over the road.
  const root = v(.35, 1.0, .25), tip = v(6.7, 12.3, 2.2), way = tip.clone().sub(root).normalize(), across = v(0, 0).crossVectors(UP, way).normalize(), over = v(0, 0).crossVectors(way, across), long = root.distanceTo(tip), bays = 11, wide = (t: number): number => .13 + .3 * Math.sin(Math.PI * clamp(t, .02, .985)) ** .7, node = (i: number, a: number, b: number): V => { const t = i / bays; return root.clone().addScaledVector(way, t * long).addScaledVector(across, a * wide(t)).addScaledVector(over, b * wide(t)).add(v(0, -.14 * Math.sin(Math.PI * t), 0)); };
  const stick = (a: V, b: V, r: number): void => { const g = sweep([{ at: a, radius: r }, { at: b, radius: r }], 3, '#3d3a37'); g.setIndex(Array.from(g.getIndex()!.array).slice(0, 18)); parts.push(g); };
  for (let i = 0; i < bays; i++) { for (const a of [-1, 1]) for (const b of [-1, 1]) stick(node(i, a, b), node(i + 1, a, b), .085); const k = i % 2 ? 1 : -1; if (i !== 6) { stick(node(i, k, 1), node(i + 1, -k, 1), .046); stick(node(i, -k, -1), node(i + 1, k, -1), .046); } if (i !== 8) for (const a of [-1, 1]) stick(node(i, a, k), node(i + 1, a, -k), .046); if (i) for (const b of [-1, 1]) stick(node(i, -1, b), node(i, 1, b), .046); }
  // Its sheave, the ropes that hold it up, one of them parted, and the rope to the hook.
  const sheave = (at: V, r: number): void => { parts.push(put(turned([[0, .07], [r * .3, .07], [r * .85, .04], [r, .07], [r * .86, 0], [r, -.07], [0, -.07]], 12, SCALE), at.x, at.y, at.z, Math.atan2(-way.z, way.x) + Math.PI / 2)); };
  sheave(tip.clone().addScaledVector(way, .12), .32); steel(tip.clone().addScaledVector(way, -.3).addScaledVector(across, .16), tip.clone().addScaledVector(way, .4).addScaledVector(across, .12), .05, .2); steel(tip.clone().addScaledVector(way, -.3).addScaledVector(across, -.16), tip.clone().addScaledVector(way, .4).addScaledVector(across, -.12), .05, .2);
  const crown = top.clone().add(v(0, .3, 0)), rope = (points: readonly V[], r: number, stir: number, free: 'middle' | 'end' = 'middle'): void => { // (three corners to each point of it, and one more at either end)
    const n = points.length - 1, g = rod(points, r, '#2b2826', 3), stirs = Array.from({ length: 3 * n + 5 }, (_, k) => { const t = k < 3 * n + 3 ? Math.floor(k / 3) / n : k - 3 * n - 3; return stir * (free === 'end' ? t : Math.sin(Math.PI * t)); }); g.setAttribute('aSway', new THREE.Float32BufferAttribute(stirs, 1)); thin.more.push(g); };
  rope(line([crown, crown.clone().lerp(tip, .5).add(v(0, -.35, 0)), tip.clone().add(v(-.1, .2, 0))], 9), .035, .05); rope(line([crown.clone().add(v(0, -.12, .1)), crown.clone().lerp(node(8, 0, 1), .5).add(v(0, -.5, .1)), node(8, 0, 1)], 8), .03, .06); rope(line([crown.clone().add(v(.1, -.1, .12)), v(.5, 7.6, .5), v(.62, 6.2, .6), v(.55, 5.2, .62)], 7), .032, .16, 'end');
  rope([v(.2, 1.5, .5), node(3, 0, -1.1), node(7, 0, -1.15), tip.clone().add(v(0, -.2, 0))], .026, 0);
  // The hook: it hangs from the head of the jib, and in the storm it never comes to rest.
  const drop = tip.clone().addScaledVector(way, .3), low = drop.y - 6.2, swings = (g: Part): Part => sway(g, p => .34 * smooth((drop.y - p.y) / (drop.y - low)) * ((drop.y - p.y) / (drop.y - low))), hang = (y: number, dx = 0): V => v(drop.x + dx, y, drop.z);
  for (const dx of [-.1, .1]) thin.more.push(swings(rod([0, 1, 2, 3, 4, 5].map(i => hang(lerp(drop.y, low, i / 5), dx * (1 - .1 * i))), .024, '#262422', 3)));
  thin.more.push(swings(put(beam(v(0, .5), v(0, 0), '#3b3835', { wide: .46, deep: .24, cut: .07, paint: iron }), drop.x, low - .3, drop.z)), swings(put(turned([[.05, .1], [.22, .1], [.22, -.1], [.05, -.1]], 10, SCALE), drop.x, low - .02, drop.z, Math.PI / 2)), swings(rod([[0, -.3], [.02, -.55], [.26, -.74], [.32, -1.05], [.05, -1.28], [-.25, -1.14], [-.3, -.9]].map(([x, y]) => v(drop.x + x, low + y, drop.z)), [.06, .07, .085, .095, .085, .065, .025], '#34312e', 6)));
  // The winch at its foot: a drum, two wheels, a crank, in a frame of beams.
  const w = v(-1.1, 0, 1.3); for (const s of [-1, 1]) { timber(w.clone().add(v(s * .85, .1, .75)), w.clone().add(v(s * .85, .12, -.9)), .2, 30 + s, { steps: 2 }); timber(w.clone().add(v(s * .85, .15, .6)), w.clone().add(v(s * .8, 1.15, 0)), .15, 33 + s, { steps: 1 }); timber(w.clone().add(v(s * .85, .15, -.7)), w.clone().add(v(s * .8, 1.15, 0)), .15, 36 + s, { steps: 1 }); } timber(w.clone().add(v(-1.1, .12, .62)), w.clone().add(v(1.1, .1, .62)), .22, 39, { steps: 2 });
  parts.push(put(turned([[0, .72], [.42, .7], [.42, .62], [.26, .6], [.27, -.6], [.42, -.62], [.42, -.7], [0, -.72]], 12, '#3f3a35', (p, step, _j, c) => { if (step === 3) c.multiplyScalar(.8 + .3 * Math.sin(p.x * 60)); }), w.x, .98, w.z), put(turned([[0, .04], [.12, .04], [.14, .01], [.5, .01], [.52, .05], [.6, .05], [.6, -.04], [0, -.04]], 16, RUST, (_p, step, j, c) => { c.lerp(SCALE, step === 3 ? j % 4 < 2 ? 1 : .2 : .3); }), w.x + .98, .98, w.z), rod([v(w.x - 1.1, .98, w.z), v(w.x + 1.15, .98, w.z)], .05, SCALE, 5)); steel(v(w.x - 1.1, .98, w.z), v(w.x - 1.14, 1.45, w.z + .2), .05); steel(v(w.x - 1.14, 1.45, w.z + .2), v(w.x - 1.45, 1.46, w.z + .2), .04);
  parts.push(...rubble(dice, [[.9, .9, .4, .7], [1.4, .2, .3, .5], [-.4, -.9, .4, .7], [-2.6, 1.5, .28, .5]]));
  thin.fern(dice, v(.8, 0, 1.5), 6, .9).fern(dice, v(-2.4, 0, .8), 6, .9).tuft(dice, v(-.2, 0, .9), 8, .6).tuft(dice, v(-1.1, 0, 2.2), 7, .55);
  // Creepers have climbed as far as they could, and hang from there.
  for (const [i, t] of [.42, .5, .6, .7].entries()) { const at = legs[0].clone().lerp(top, t), l = dice.range(1.3, 2.8); thin.vine(dice, Array.from({ length: 9 }, (_, q) => v(at.x + .2 * noise3(q * .5, i), at.y - .2 - l * q / 8, at.z + .15)), .9, 1.3, .16); }
  for (const [i, k] of [2, 3, 5].entries()) { const at = node(k, 0, -1), l = dice.range(1, 2.2); thin.vine(dice, Array.from({ length: 8 }, (_, q) => v(at.x + .15 * noise3(q * .5, i + 7), at.y - l * q / 7, at.z)), .85, 1.2, .16); } thin.vine(dice, Array.from({ length: 15 }, (_, q) => v(.24 * Math.cos(q * .8), .3 + q * .36, .24 * Math.sin(q * .8) + .1)), 1, 1.3, .02);
  return { geometry: aged(join(parts), 15, { reach: 1, by: .5, moss: .4 }), leaf: thin.build() };
}

/** Corrugated iron: a sheet from `a` (its upper left corner) along `u` and down `w`, both sides of it, bent at its lower end. */
function iron(a: V, u: V, w: V, seed: number, { folds = 6, bend = 0, sag = 0, torn = 0 } = {}): Part {
  const faces = new Faces(rusted(seed, .3 + .3 * lot(seed, 1))), out = v(0, 0).crossVectors(w, u).normalize(); if (out.y < -.01) out.negate();
  const n = folds * 2, rows = 2, tone = .8 + .25 * lot(seed, 5), at = (i: number, j: number): V => { const t = j / rows, tear = j === rows && torn ? torn * (.5 + .5 * lot(seed, i >> 1, 8)) : 0; return a.clone().addScaledVector(u, i / n).addScaledVector(w, t - tear).addScaledVector(out, (i % 2 ? .03 : -.03) + bend * t * t * smooth(.2 + i / n) - sag * Math.sin(Math.PI * t)); };
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], k = i % 2 ? .78 : 1.1; faces.face(q, '#5b5d5d', [tone * k * .85, tone * k * .85, tone * k, tone * k], out); faces.face(q, '#38342f', .75 * k, out.clone().negate()); }
  return faces.build();
}
function shed(): GroveModel {
  const parts: Part[] = [], thin = new Thin(), dice = new Dice(733), wood = rotten(41, .42), timber = (a: V, b: V, wide: number, i: number, more: Partial<Beam> = {}): void => { parts.push(beam(a, b, WOOD, { wide, seed: 90 + i, paint: wood, ...more })); };
  // Four frames of round-cornered timber across it, a ridge and what carries the sheets. The third frame has given way.
  const FRAMES = [-4.8, -1.75, 1.3, 4.6], EAVES = 3.5, RIDGE = 5.1, DEEP = 2.8, sink = [0, 0, .5, .12], lean = [.02, 0, .22, .1];
  for (const [i, x] of FRAMES.entries()) {
    const d = sink[i], X = x + lean[i]; for (const s of [-1, 1]) { timber(v(x, -.3, s * DEEP), v(X, EAVES - d, s * DEEP), .24, i * 7 + s, { cut: .04, steps: 3 }); timber(v(lerp(x, X, .6), 2.35 - d * .6, s * DEEP), v(X, EAVES + .2 - d, s * (DEEP - 1.15)), .13, i * 7 + 3 + s, { steps: 1 }); timber(v(X, EAVES - .12 - d, s * (DEEP + .5)), v(X, RIDGE - d, 0), .17, i * 7 + 5 + s, { steps: 2 }); }
    timber(v(X, EAVES - d, DEEP + .2), v(X, EAVES - d, -DEEP - .2), .2, i * 7 + 6, { deep: .24, steps: 3 }); if (i !== 2) timber(v(X, EAVES - d, 0), v(X, RIDGE - d, 0), .14, i + 40, { steps: 1 });
  }
  const along = (z: number, y: number, wide: number, i: number, from = 0, to = 3): void => { for (let k = from; k < to; k++) timber(v(FRAMES[k] + lean[k] - (k ? 0 : .5), y - sink[k], z), v(FRAMES[k + 1] + lean[k + 1] + (k === 2 ? .5 : .05), y - sink[k + 1], z), wide, i * 5 + k + 50, { steps: 2 }); };
  along(0, RIDGE + .12, .18, 1); for (const s of [-1, 1]) for (const [q, t] of [.05, .52].entries()) along(s * lerp(DEEP + .4, 0, t), lerp(EAVES + .02, RIDGE + .1, t), .12, 3 + q + s, 0, s > 0 && q ? 2 : 3);
  // The roof: whole over the first bay, in rags over the second, and gone behind that but for a sheet or two.
  const slope = v(0, EAVES - RIDGE - .15, DEEP + .75), roof = (x: number, s: number, i: number, more: Parameters<typeof iron>[4] = {}, drop = 0): void => { parts.push(iron(v(x, RIDGE + .24 - drop + .015 * (i % 2), s * .04), v(.98, 0, .02 * lot(i, 3)), v(.04 * lot(i, 4), slope.y, slope.z * s), 200 + i, more)); };
  for (let i = 0; i < 6; i++) { const x = -5.35 + i * .92; roof(x, 1, i, { bend: i === 4 ? .5 : 0, torn: i === 5 ? .35 : 0 }); if (i !== 3) roof(x, -1, 20 + i, { torn: i === 5 ? .3 : 0 }); } roof(1.15, -1, 31, { bend: -.3 }, .35); roof(4.05, -1, 33, { torn: .2 }, .1); roof(.25, 1, 9, { torn: .5, sag: .1 }, .1);
  // One has slid down and leans against the post; two more lie where they fell.
  parts.push(iron(v(2.0, 2.5, 2.55), v(.95, .06, .12), v(.1, -2.55, .95), 230, { sag: .12 }), iron(v(-.9, .14, 2.9), v(.8, .02, -.45), v(.95, -.1, 1.55), 231, { bend: .16 }), iron(v(2.6, .1, -.4), v(.9, .03, .3), v(-.6, .0, 1.8), 232));
  // The wall at the back, as far as it stands.
  for (let i = 0; i < 9; i++) if (![4, 7].includes(i)) parts.push(iron(v(-4.9 + i * .97, i === 6 ? 2.4 : 3.35, -DEEP - .14), v(.98, 0, 0), v(i === 5 ? .3 : 0, i === 6 ? -2.4 : -3.35, i === 5 ? .35 : 0), 260 + i, { torn: i === 3 ? .3 : 0 })); for (const y of [1.2, 2.9]) timber(v(-5, y, -DEEP - .05), v(3.4, y - .2, -DEEP - .05), .12, y > 2 ? 71 : 72, { steps: 3 });
  // THE CHUTE: down from the hill behind it, through where the roof was, and out over the track. Stones still lie in its mouth.
  const A = v(3.2, 6.6, -3.4), B = v(2.9, 2.0, 3.5), side = v(.62, 0, .03), rail = v(0, .42, .3), board = new Faces(rusted(45, .4)), on = (t: number, s: number, up: number): V => A.clone().lerp(B, t).addScaledVector(side, s * lerp(1.12, .8, t)).addScaledVector(rail, up); // (iron on timber, narrower at its mouth)
  for (let i = 0; i < 5; i++) { const [a, b] = [i / 5, (i + 1) / 5]; board.face([on(a, -1, 0), on(a, 1, 0), on(b, 1, 0), on(b, -1, 0)], IRON, [.6, .6, .8, .8], v(0, 1, .5)).face([on(a, -1, -.12), on(a, 1, -.12), on(b, 1, -.12), on(b, -1, -.12)], WOOD, .5, v(0, -1, -.5)); for (const s of [-1, 1]) if (!(i === 1 && s > 0)) board.face([on(a, s, -.12), on(a, s, 1), on(b, s, 1), on(b, s, -.12)], WOOD, [.6, .95, 1, .7], v(s, 0)).face([on(a, s * .93, -.1), on(a, s * .93, 1), on(b, s * .93, 1), on(b, s * .93, -.1)], IRON, [.35, .7, .7, .35], v(-s, 0)).face([on(a, s, 1), on(a, s * .93, 1), on(b, s * .93, 1), on(b, s, 1)], WOOD, 1.3, v(0, 1, .4)); } parts.push(board.build());
  for (const [t, foot] of [[.12, 0], [.42, .1], [.72, 0]] as const) { for (const s of [-1, 1]) timber(on(t, s * 1.1, 0).setY(-.3).add(v(s * .28, 0, foot)), on(t, s * 1.04, .35), .19, 110 + Math.round(t * 20) + s, { steps: 3 }); timber(on(t, -1.5, -.3), on(t, 1.5, -.3), .17, 120 + Math.round(t * 20), { steps: 1 }); const m = on(t, 0, -.3).y; if (m > 2.6) timber(v(on(t, -1.25, 0).x - .1, .8, on(t, 0, 0).z), v(on(t, 1.2, 0).x, m - .3, on(t, 0, 0).z), .11, 130 + Math.round(t * 20), { steps: 1 }); }
  const lip = on(1, 0, .12), stones = [[-.22, -.35, .2], [.2, -.6, .24], [.02, -1.15, .2], [-.25, -1.6, .17], [.24, -2.1, .2]].map(([x, z, r], i) => put(drum(r, r * 1.6, 310 + i), lip.x + x, lip.y - z * .67 + .05, lip.z + z, i, 1, 1 + i, .5)); parts.push(...stones, ...rubble(dice, [[2.7, 4.0, .34, .6], [3.4, 4.2, .28, .45], [3.0, 4.6, .22, .4], [2.3, 4.4, .2, .3], [3.7, 3.7, .24, .4], [2.9, 3.6, .3, .5], [-3.5, -1.2, .4, .7], [-2.6, -1.6, .32, .5]]));
  // Barrels of nails, a bench: whoever worked here laid down his tools and went.
  timber(v(-4.3, .82, -1.9), v(-2.2, .8, -1.95), .6, 140, { deep: .07, steps: 2 }); for (const x of [-4.1, -2.4]) for (const z of [-2.12, -1.72]) timber(v(x, -.1, z), v(x, .8, z), .09, 141, { steps: 1 });
  thin.fern(dice, v(-5.2, 0, 3.1), 7, 1).fern(dice, v(.6, 0, 1.6), 6, .9).fern(dice, v(4.9, 0, 3.0), 7, 1).tuft(dice, v(-1.5, 0, 3.0), 9, .7).tuft(dice, v(1.6, 0, 3.2), 8, .6).fern(dice, v(3.9, 0, -1.5), 6, 1);
  for (const [i, [x, y, z, l]] of ([[-5.3, 3.6, 3.45, 1.7], [-4.2, 3.5, 3.5, 1.2], [-1.0, 3.45, 3.4, 2.1], [-.6, 3.45, 3.38, 1.3], [.9, 3.9, 1.6, 1.6], [1.4, 3.3, 2.9, 1.9], [2.4, 4.9, .3, 1.8], [4.7, 3.5, 2.9, 2.3], [3.8, 3.1, 2.1, 1.1]] as const).entries()) thin.vine(dice, Array.from({ length: 8 }, (_, q) => v(x + .16 * noise3(q * .6, i), y - l * q / 7, z + .1 * noise3(q * .4, i + 5))), .9, 1.25, .12);
  return { geometry: aged(join(parts), 25, { reach: .9, by: .5, moss: .42 }), leaf: thin.build() };
}

function pipe(variant: number): GroveModel {
  const which = wrapped(variant, 2), parts: Part[] = [], thin = new Thin(), dice = new Dice(557 + which), R = .35, Y = .72, sides = 12, skin = rusted(61 + which, .55);
  /** A length of it from z to z; its far end is torn, or not. */
  const length = (from: number, to: number, torn: boolean, place: (g: Part) => Part = g => g): void => {
    const n = Math.max(2, Math.round(Math.abs(to - from) / .75)), f = new Faces(skin), at = (i: number, j: number, r: number): V => { const w = (j + .5) / sides * TAU, end = i === n && torn ? .42 * lot(j, which, 3) + .12 * lot(j, 7) : 0, k = r * (1 + .02 * lot(i, 3)); return v(Math.cos(w) * k * (end ? 1 + .12 * lot(j, 5) : 1), Y + Math.sin(w) * k, lerp(from, to, i / n) + Math.sign(from - to) * end); };
    const soft: Part = (() => { const position: number[] = [], colour: number[] = [], index: number[] = [], c = new THREE.Color(); for (let i = 0; i <= n; i++) for (let j = 0; j < sides; j++) { const p = at(i, j, R), a = p.clone().sub(v(0, Y, p.z)).normalize(); c.set('#55504a'); skin(p, a, c); c.lerp(MOSS, .75 * smooth(1.3 * a.y - .55 + .7 * noise3(p.x * 2, p.z * 1.2, 4))); position.push(p.x, p.y, p.z); colour.push(c.r, c.g, c.b); if (i < n) { const a0 = i * sides + j, b0 = i * sides + (j + 1) % sides, up = from > to; index.push(...(up ? [a0, b0, a0 + sides, b0, b0 + sides, a0 + sides] : [a0, a0 + sides, b0, b0, a0 + sides, b0 + sides])); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.setIndex(index); g.computeVertexNormals(); return g; })();
    for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; if (torn) for (let i = n; i > n - 2; i--) { const q = [at(i, j, R * .95), at(i, k, R * .95), at(i - 1, k, R * .95), at(i - 1, j, R * .95)], m = q[0].clone().add(q[2]).multiplyScalar(.5); f.face(q, '#241f1c', i === n ? .9 : .4, v(-m.x, Y - m.y)); if (i === n) f.face([at(n, j, R), at(n, k, R), at(n, k, R * .95), at(n, j, R * .95)], '#7a6a5c', 1.1, v(0, 0, Math.sign(to - from))); } }
    if (torn) f.face(Array.from({ length: sides }, (_, j) => at(n - 2, j, R * .95)), '#0b0a09', 1, v(0, 0, Math.sign(to - from))); parts.push(place(join([soft, f.build()])));
  };
  const flange = (z: number, place: (g: Part) => Part = g => g): void => { const bolts: Part[] = []; for (let i = 0; i < 8; i++) { const w = (i + .5) / 8 * TAU; bolts.push(put(turned([[0, .075], [.028, .07], [.03, -.07]], 5, SCALE), 0, Math.sin(w) * .405, Math.cos(w) * .405)); } parts.push(place(put(join([turned([[.3, .055], [.45, .05], [.46, .03], [.46, .008], [.44, 0], [.46, -.008], [.46, -.03], [.45, -.05], [.3, -.055]], sides, '#48423c', (_p, _s, j, c) => { c.lerp(RUST, .4 + .3 * lot(j, 3)); }), ...bolts]), 0, Y, z, Math.PI / 2))); };
  const rest = (z: number, tilt = 0, seed = 0): void => { // (two courses of stone, the upper one hollowed out for it)
    const wall = damp(seed + 4, { reach: .8, moss: .7 }), f = new Faces(wall), o = .25, e = .05, foot = .2, y = .52, hollow = [[-.55, y], [-.28, y], [-.17, .41], [0, .37], [.17, .41], [.28, y], [.55, y]] as const, tone = .85 + .25 * lot(seed, 2);
    for (const s of [-1, 1]) { f.face([v(-.55, foot, s * o), v(.55, foot, s * o), ...[...hollow].reverse().map(([x, h]) => v(x, h - e, s * o))], '#66645e', [.7, .7, 1, 1, 1, 1, 1, 1, 1].map(t => t * tone), v(0, 0, s)).face([v(s * .55, foot, -o), v(s * .55, foot, o), v(s * .55, y - e, o), v(s * .55, y - e, -o)], '#66645e', [.6 * tone, .6 * tone, tone, tone], v(s, 0)); for (let i = 1; i < hollow.length; i++) { const [a, b] = [hollow[i - 1], hollow[i]]; f.face([v(a[0], a[1] - e, s * o), v(b[0], b[1] - e, s * o), v(b[0] * .96, b[1], s * (o - e)), v(a[0] * .96, a[1], s * (o - e))], '#8a867c', tone, v(0, 1, s)); } }
    for (let i = 1; i < hollow.length; i++) { const [a, b] = [hollow[i - 1], hollow[i]]; f.face([v(a[0] * .96, a[1], o - e), v(b[0] * .96, b[1], o - e), v(b[0] * .96, b[1], -o + e), v(a[0] * .96, a[1], -o + e)], '#7d7a72', tone, UP); }
    parts.push(put(join([f.build(), tint(beam(v(-.68, .03), v(.68, .05), '#66645e', { wide: .66, deep: .36, cut: .05, steps: 2, seed }), wall)]), .03 * lot(seed, 5), 0, z, tilt)); };
  if (which === 0) { length(3, -3, false); for (const z of [2.94, .96, -2.94]) flange(z); rest(2.1, .03, 1); rest(-.35, -.04, 2); rest(-2.3, .02, 3); thin.vine(dice, line([v(-.45, .3, 1.5), v(-.3, 1.0, 1.35), v(.05, 1.12, 1.2), v(.4, .85, 1.0), v(.45, .2, .9)], 12), .95, 1, .03).fern(dice, v(.65, 0, 1.0), 6, .75).tuft(dice, v(-.6, 0, -1.1), 8, .55).fern(dice, v(-.6, 0, .6), 5, .6).tuft(dice, v(.6, 0, -1.5), 8, .5); }
  else {
    // (it broke where the ground went from under it: one end hangs, and the next length has rolled away)
    length(-3, .55, true); flange(-2.94); flange(-1.1); rest(-2.3, .03, 4); rest(-.45, -.05, 5); rest(1.75, .35, 6);
    const down = (g: Part): Part => put(put(g, 0, -Y, 0), .72, .33, 1.95, .5, 1, .03); length(1.05, -.8, true, down); flange(1.0, down); thin.fern(dice, v(.05, .5, .55), 6, .7).fern(dice, v(-.5, 0, 1.25), 6, .75).tuft(dice, v(1.35, 0, 1.6), 8, .55).tuft(dice, v(-.65, 0, -1.4), 7, .5).vine(dice, line([v(.05, 1.09, -.6), v(-.1, 1.12, -.2), v(-.3, .95, .1), v(-.42, .5, .2)], 9), .95, .95, .04);
  }
  return { geometry: tint(join(parts), (p, n, c) => { c.multiplyScalar((.86 + .18 * n.y) * (1 + .16 * noise3(p.x * 5, p.y * 5, p.z * 5))); contact(c, p.y, .45, .5); }), leaf: thin.build() };
}

/** The store of the quarry, as far from everything else as they could put it: stone, half in the hill, with an iron door. It
 * stands ajar. Whoever left last did not take everything. */
function magazine(): GroveModel {
  const parts: Part[] = [], thin = new Thin(), dice = new Dice(1861), W = 2.15, H = 2.75, door = [.62, 1.95] as const, wall = damp(3, { moss: .5, reach: 1.2 });
  const heights = [-.35, ...coursing(0, H, .4, 5)];
  parts.push(masonry({ heights, long: .85, seed: 12, gone: .0, rough: .07, shade: wall, to: (u, w, out) => v(u, w, out), course: (a, b) => (a + b) / 2 < door[1] ? [{ low: [-W - .6, -door[0]], high: [-W - .6, -door[0]] }, { low: [door[0], W + .6], high: [door[0], W + .6] }] : [{ low: [-W - .6, W + .6], high: [-W - .6, W + .6] }] }));
  // Round the door: two standing stones and a lintel, all of one piece and pale; the way in is as deep as the wall, and then it is black.
  const stone = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, seed: number): void => { const m = v((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parts.push(tint(beam(v(x0, m.y, m.z), v(x1, m.y, m.z), '#7a766c', { wide: z1 - z0, deep: y1 - y0, cut: .035, steps: 2, seed }), wall)); };
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) stone(s > 0 ? door[0] - .02 : -door[0] - .34 - .05 * (i % 2), s > 0 ? door[0] + .34 + .05 * (i % 2) : -door[0] + .02, i * .65 - .05, i * .65 + .59, -.55, .12, 20 + i + s); stone(-1.12, 1.12, door[1] - .02, door[1] + .4, -.55, .15, 31);
  const hole = new Faces(), D = -3.1; for (const s of [-1, 1]) hole.face([v(s * door[0], -.1, -.5), v(s * door[0], door[1], -.5), v(s * 1.5, 2.1, -.9), v(s * 1.5, -.1, -.9)], '#2a2825', [.7, .4, .06, .1], v(-s, 0, 0)).face([v(s * 1.5, -.1, -.9), v(s * 1.5, 2.1, -.9), v(s * 1.5, 2.1, D), v(s * 1.5, -.1, D)], '#1a1917', [.12, .06, 0, 0], v(-s, 0)); hole.face([v(-1.5, -.1, D), v(1.5, -.1, D), v(1.5, 2.2, D), v(-1.5, 2.2, D)], '#000000', 1, v(0, 0, 1)).face([v(-.62, door[1], -.5), v(.62, door[1], -.5), v(1.5, 2.1, -.9), v(-1.5, 2.1, -.9)], '#161513', .5, v(0, -1)).face([v(-1.5, 2.1, -.9), v(1.5, 2.1, -.9), v(1.5, 2.1, D), v(-1.5, 2.1, D)], '#000000', 1, v(0, -1)).face([v(-1.5, .01, .1), v(1.5, .01, .1), v(1.5, .01, D), v(-1.5, .01, D)], '#23201c', [1, 1, 0, 0], UP); parts.push(hole.build());
  // The door: plate on plate, riveted, two straps to its hinges, a bar that lies on the ground.
  const leaf: Part[] = [], steel = rusted(77, .42), plate = (a: V, b: V, wide: number, deep: number): void => { leaf.push(beam(a, b, '#4c4a47', { wide, deep, steps: 1, paint: steel })); }; plate(v(.6, .03), v(.6, 1.9), 1.18, .06); for (const x of [.05, 1.15]) plate(v(x, .03, .045), v(x, 1.9, .045), .1, .035); for (const y of [.09, .98, 1.84]) plate(v(0, y, .045), v(1.2, y, .045), .035, .12); for (const y of [.42, 1.45]) plate(v(-.06, y, .07), v(.98, y, .07), .03, .085);
  for (let i = 0; i < 7; i++) for (const y of [.09, .98, 1.84]) leaf.push(put(turned([[0, .022], [.022, .012], [.026, 0]], 5, '#6b655e'), .06 + i * .18, y, .065, -Math.PI / 2)); leaf.push(rod([v(.95, .98, .07), v(.95, 1.02, .16), v(.95, 1.18, .16), v(.95, 1.22, .07)], .018, SCALE, 4)); parts.push(put(join(leaf), -.6, .02, .17, -62 * RAD, 1, 0, -.025)); parts.push(beam(v(-1.35, .05, 1.1), v(-.2, .06, 1.55), '#45413d', { wide: .09, deep: .06, paint: steel }));
  // Over it a slab, and over that the hill. It comes down on both sides and hides whatever else there is of the hut.
  for (let i = 0; i < 4; i++) stone(-W - .55 + i * 1.36, -W - .6 + (i + 1) * 1.36, H - .02, H + .3 + .04 * lot(i, 3), -.7, .3 + .03 * lot(i, 6), 40 + i);
  const cols = 18, rows = 7, hill = new Faces((p, n, c) => { c.lerp(_d.set(INK.leafDark).multiplyScalar(.5), .85 * smooth(.55 * n.y + 1.0 * noise3(p.x * .9, p.z * .9, 2) + .1)); c.multiplyScalar(1 + .3 * noise3(p.x * 2.4, p.y * 2.4, p.z * 2.4)); contact(c, p.y, 1, .4); }), X = (i: number): number => { const u = i / cols * 2 - 1; return Math.sign(u) * (1.5 * Math.abs(u) + 5.1 * Math.abs(u) ** 1.7); }, ground = (i: number, j: number): V => {
    const x = X(i), o = Math.abs(x), t = j / rows, k = smooth((o - 1.75) / .8), crest = (H + 1.35) * (1 - smooth((o - 2) / 4.7)) - .3, y0 = lerp(H + .24, -.3, k), z0 = lerp(-.2, .15 + 1.9 * smooth((o - 1.6) / 2.2), k);
    return v(x + .12 * noise3(i * 1.3, j * .9) * t, lerp(y0, Math.max(crest, -.3), smooth(t * 2.1)) + .2 * noise3(x * .8, j * .8, 4) * smooth(t * 5) - (j === rows ? 1.8 : 0), lerp(z0, -4.6, t ** 1.15)); };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) hill.face([ground(i, j), ground(i + 1, j), ground(i + 1, j + 1), ground(i, j + 1)], INK.mudDark, .9, v(0, 1, .4)); parts.push(hill.build());
  parts.push(...rubble(dice, [[2.9, 1.5, .34, .5], [-3.2, 1.7, .4, .6], [3.6, 1.2, .26, .4], [-2.6, 1.2, .2, .3]]));
  const before = aged(join(parts), 33, { reach: .5, by: .4, moss: .25 });
  // Three ordinary bundles, forgotten beside the door: one stands, one has tipped over, and one is still inside.
  const red = [put(bundleGeometry(false), 1.42, -.04, .72, .3), put(put(bundleGeometry(false), 0, 0, 0, .4), 2.35, .46, 1.75, 2.5, 1, Math.PI / 2 - .05), put(bundleGeometry(false), .12, -.02, -1.15, .8)].map(g => tint(g, (p, _n2, c) => { contact(c, p.y, .5, .5); }));
  for (let i = 1; i < cols; i++) { const at = ground(i, i % 2).add(v(0, .02, 0)); if (at.y < 0) at.y = 0; if (i % 3 === 1) thin.fern(dice, at, 6, .8); else thin.tuft(dice, at, 7, .6); if (i % 2) thin.tuft(dice, ground(i, 2), 6, .7); }
  for (const [i, x] of [-2.3, -1.8, -1.2, .4, 1.5, 2.1, 2.5].entries()) { const l = [1.5, .8, 1.2, .5, .9, 1.7, 1.2][i]; thin.vine(dice, Array.from({ length: 8 }, (_, q) => v(x + .13 * noise3(q * .6, i), H + .32 - l * q / 7, .38 - .1 * smooth(q / 2))), .95, 1.05, .06); }
  thin.fern(dice, v(-2.2, 0, .8), 7, .9).fern(dice, v(3.1, 0, .9), 7, .85).tuft(dice, v(-1.6, 0, .5), 7, .5).tuft(dice, v(.95, 0, .5), 6, .35);
  return { geometry: join([before, ...red]), leaf: thin.build() };
}

// ------------------------------------------------------------------------------------------------------- what lightning left
/** A dead limb, crooked at every step, that forks and forks again. */
interface Limb { from: V; way: V; long: number; thick: number; fork: number; droop?: number; kink?: number; wind?: V }
function limbs(dice: Dice, root: Limb, bark: (p: V, t: number, w: number, c: THREE.Color) => void, parts: Part[], tips: V[] = []): V[] {
  const { from, long, thick, fork, droop = 0, kink = .34, wind } = root, n = fork > 1 ? 7 : fork ? 4 : 2, at = from.clone(), way = root.way.clone().normalize(), rings = [{ at: at.clone().addScaledVector(way, -thick * .8), radius: thick * 1.15 }], spots: { p: V; way: V; r: number }[] = [];
  for (let i = 1; i <= n; i++) {
    way.add(v(dice.range(-kink, kink), dice.range(-kink, kink) * .8 - droop * i / n, dice.range(-kink, kink))); if (wind) way.addScaledVector(wind, .16); if (at.y < 3.4) way.y = Math.max(way.y, .12 + .2 * (3.4 - at.y)); way.normalize(); // (nothing hangs where he could run into it)
    at.addScaledVector(way, long / n);
    const r = thick * lerp(1, fork ? .3 : .12, i / n) * (1 + .13 * dice.range(-1, 1)); rings.push({ at: at.clone(), radius: i === n && !fork ? .006 : Math.max(.014, r) }); spots.push({ p: at.clone(), way: way.clone(), r });
  }
  const sides = fork > 1 ? 5 : fork ? 4 : 3, g = sweep(rings, sides, '#7a7268', (t, w) => 1 + .12 * Math.sin(w * 2 + t * 9), bark), index = g.getIndex()!; g.setIndex(Array.from(index.array).slice(0, -6 * sides)); parts.push(g); // (it begins inside another, and ends in a point)
  if (!fork) { tips.push(at.clone()); return tips; }
  for (let k = 0, many = 3; k < many; k++) { const s = spots[Math.min(n - 1, Math.floor(lerp(1.6, n - .01, (k + dice.range(.2, .9)) / many)))], turn = dice.range(.55, 1.05), side = v(dice.range(-1, 1), dice.range(-.4, .8), dice.range(-1, 1)); side.addScaledVector(s.way, -side.dot(s.way)).normalize(); limbs(dice, { from: s.p, way: s.way.clone().multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn)), long: long * dice.range(.42, .64), thick: Math.max(.03, s.r * dice.range(.6, .82)), fork: fork - 1, droop, kink: kink * 1.1, wind }, bark, parts, tips); }
  return tips;
}
function dead(variant: number): GroveModel {
  const which = wrapped(variant, 4), dice = new Dice([4451, 929, 6007, 7219][which]), parts: Part[] = [], thin = new Thin(), seed = 70 + which * 9;
  // Bare wood, silver where the bark has come off, black where it has burnt.
  const bark = (burnt: number, silver = .5) => (p: V, _t: number, w: number, c: THREE.Color): void => { c.lerp(_d.set('#3b332b'), clamp(.75 - silver + .9 * noise3(p.x * 1.2 + seed, p.y * .5, p.z * 1.2), 0, 1)); c.multiplyScalar(.85 + .22 * Math.sin(w * 3 + p.y * .8 + seed) + .1 * Math.sin(w * 7 + p.y * 2.1)); if (burnt) c.lerp(_d.set(COAL), clamp(burnt + 1.1 * noise3(p.x * .9, p.y * .6 + seed, p.z * .9), 0, .94)); c.lerp(MOSS, .6 * smooth(1.1 - p.y / 1.8 + .8 * noise3(p.x * 2, p.y, p.z * 2))); contact(c, p.y, 1.1, .55); };
  const trunk = (spots: readonly (readonly [number, number, number, number])[], sides: number, paint: ReturnType<typeof bark>, flute = .16, rings = 11): THREE.CatmullRomCurve3 => { const curve = new THREE.CatmullRomCurve3(spots.map(([x, y, z]) => v(x, y, z)), false, 'centripetal'); parts.push(sweep(Array.from({ length: rings }, (_, i) => { const t = i / (rings - 1), f = t * (spots.length - 1), k = Math.min(spots.length - 2, Math.floor(f)); return { at: curve.getPoint(t), radius: lerp(spots[k][3], spots[k + 1][3], smooth(f - k)) }; }), sides, '#7a7268', (t, w) => 1 + flute * (1 - .5 * t) * Math.sin(w * 3 + t * 4 + seed) + .06 * Math.sin(w * 5 - t * 7), paint)); return curve; };
  const roots = (r: number, count: number, paint: ReturnType<typeof bark>, long = 1.5): void => { for (let i = 0; i < count; i++) { const a = (i + .3 * lot(i, seed)) / count * TAU + .3, l = long * dice.range(.7, 1.1), out = v(Math.cos(a), 0, Math.sin(a)), b = v(-out.z, 0, out.x).multiplyScalar(dice.range(-.3, .3)); parts.push(sweep(line([out.clone().multiplyScalar(r * .5).setY(.95), out.clone().multiplyScalar(r * 1.0).setY(.42), out.clone().multiplyScalar(r + l * .45).add(b).setY(.1), out.clone().multiplyScalar(r + l).addScaledVector(b, 2).setY(-.16)], 5).map((at, k) => ({ at, radius: [.24, .22, .15, .1, .04][k] * r * 2.2 })), 5, '#6d655b', undefined, paint)); } };
  const splinters = (at: V, r: number, count: number, high: number, way = UP): void => { for (let i = 0; i < count; i++) { const a = i / count * TAU + dice.range(-.2, .2), out = v(Math.cos(a) * r * .72, 0, Math.sin(a) * r * .72), l = high * dice.range(.25, 1); parts.push(beam(at.clone().add(out).add(v(0, -.35, 0)), at.clone().addScaledVector(out, 1.15).addScaledVector(way, l), which === 2 ? '#2a2523' : '#a08a6c', { wide: r * .75, deep: r * .3, taper: .08, steps: 1, seed: i + seed, roll: -a, paint: which === 2 ? undefined : (p, _n2, c) => { if (noise3(p.x * 4, p.y * 2, p.z * 4) > .1) c.lerp(_d.set(COAL), .7); } })); } };
  if (which === 0) {
    // The old one: a thick twisted trunk, and arms that reach over the road like hands.
    const own = bark(0, .55), c = trunk([[0, -.3, 0, .78], [.12, 1.2, .05, .52], [-.12, 3.1, -.05, .43], [.2, 4.9, .08, .4], [.05, 6.4, 0, .34]], 9, own); roots(.6, 6, own, 1.7);
    for (const [t, x, y, z, long, thick] of [[.6, 1, .45, .35, 4.3, .24], [.72, -1, .35, .2, 4.6, .26], [.86, .35, .7, -.7, 3.6, .2], [1, -.45, 1, .25, 4.3, .25], [1, .7, .95, .1, 4.5, .27]]) limbs(dice, { from: c.getPoint(t), way: v(x, y, z), long, thick, fork: 2, droop: .05, kink: .36 }, own, parts);
  } else if (which === 1) {
    // Riven from its crown almost to the ground: two halves that lean away from each other, pale and black where they were one.
    const own = bark(.12, .5); trunk([[0, -.3, 0, .82], [0, .7, 0, .6], [.02, 1.7, 0, .56], [.02, 2.2, 0, .4]], 9, own, .16, 6); roots(.62, 6, own, 1.5);
    for (const s of [-1, 1]) { const spots = s < 0 ? [v(-.16, 1.2), v(-.5, 3), v(-1.15, 5), v(-1.7, 6.9), v(-1.9, 8.2)] : [v(.18, 1.2), v(.62, 2.7), v(1.5, 4.2), v(2.6, 5.2)], curve = new THREE.CatmullRomCurve3(spots, false, 'centripetal'), n = s < 0 ? 10 : 7, big = s < 0 ? [.42, .13] : [.44, .3], pale = bark(.1, .5);
      // (a half: round on the outside, flat where it was torn)
      parts.push(sweep(Array.from({ length: n }, (_, i) => ({ at: curve.getPoint(i / (n - 1)), radius: lerp(big[0], big[1], i / (n - 1)) })), 8, '#7a7268', (_t, w) => 1 + .1 * Math.sin(w * 3 + seed), pale)); const f = new Faces((p, _n2, col) => { col.lerp(_d.set(COAL), clamp(.45 + 1.3 * noise3(p.x * 2.2, p.y * .7, 3), 0, .9)); }); for (let i = 1; i < 12; i++) { const at = (k: number, e: number): V => { const t = k / 12, p = curve.getPoint(t), d = curve.getTangent(t), r = lerp(big[0], big[1], t); return p.add(v(-s * r * (.86 + .22 * Math.abs(lot(k, s, 4))), 0).applyAxisAngle(v(0, 0, 1), Math.atan2(d.y, d.x) - Math.PI / 2)).add(v(0, 0, e * r * (.62 + .2 * lot(k, e, s)))); }; for (const e of [-1, 0]) f.face([at(i - 1, e), at(i - 1, e + 1), at(i, e + 1), at(i, e)], '#b39a76', [1, 1.15, 1, .9], v(-s, .4)); } parts.push(f.build());
      const top = curve.getPoint(1), way = curve.getTangent(1); if (s > 0) splinters(top, .34, 7, 1.5, way); else limbs(dice, { from: top, way: way.clone().add(v(-.3, 0, .1)), long: 2.9, thick: .14, fork: 1, kink: .3 }, own, parts); }
    for (const [x, y, dx, dy, dz, long, thick, fork] of [[-1.05, 4.7, -1, .5, .3, 3.3, .17, 2], [-1.62, 6.6, .6, .8, -.3, 2.6, .12, 1], [-1.75, 7.2, -.7, .7, -.2, 2.6, .12, 2], [1.4, 4.1, .4, .7, -.5, 2.8, .13, 2]]) limbs(dice, { from: v(x, y), way: v(dx, dy, dz), long, thick, fork, kink: .34 }, own, parts);
  } else if (which === 2) {
    // A black stake: it burnt from the inside, and there is a hole in it through which one sees the sky.
    const own = bark(.62, .35), left = [[-.04, -.3, 0, .8], [-.02, 1.1, 0, .56], [.0, 2.5, 0, .5]] as const; trunk(left, 9, own, .2, 6); roots(.6, 5, own, 1.2);
    for (const [s, x] of [[-1, -.33], [1, .32]] as const) parts.push(sweep(line([v(x * .7, 2.0), v(x * 1.1, 2.9), v(x * 1.12, 3.9), v(x * .5, 4.9)], 7).map((at, i) => ({ at, radius: [.3, .26, .2, .18, .19, .24, .28][i] })), 6, '#7a7268', (_t, w) => 1 + .15 * Math.sin(w * 2 + s), own));
    trunk([[.02, 4.5, 0, .4], [.1, 5.6, .03, .38], [.02, 6.7, .02, .32], [-.1, 7.5, 0, .28]], 8, own, .2, 6); splinters(v(-.1, 7.5, 0), .3, 8, 1.35);
    for (const [y, x, up, z, long, thick] of [[5.4, 1, .25, .2, 1.8, .15], [6.3, -1, .5, .1, 2.3, .16], [4.7, -.9, .1, .5, 1.1, .13], [6.9, .7, .6, -.4, 1.6, .11]]) limbs(dice, { from: v(.05, y, 0), way: v(x, up, z), long, thick, fork: 1, droop: .1, kink: .4 }, own, parts); parts.push(rod([v(.9, .1, .9), v(1.7, .16, 1.1), v(2.5, .12, .95), v(3.3, .3, 1.2)], [.2, .19, .15, .05], '#4a433c', 6, own));
  } else {
    // The wind has had it since it was young: everything on it goes one way, and what hangs from it stirs.
    const own = bark(0, .42), c = trunk([[-.9, -.3, 0, .66], [-.85, .9, 0, .42], [-.3, 2.6, .05, .36], [.8, 4.3, 0, .32], [2.0, 5.5, -.05, .25], [3.3, 6.2, 0, .17]], 8, own, .14, 12); const start = parts.length; roots(.5, 6, own, 1.5); for (const g of parts.slice(start)) put(g, -.9, 0, 0);
    const wind = v(1, .12, 0), tips: V[] = []; for (const [t, x, y, z, long, thick] of [[.5, .3, 1, .4, 3.3, .17], [.62, .7, .9, -.5, 3.6, .17], [.75, .5, 1, .3, 3.2, .15], [.87, 1, .4, .5, 3, .13], [1, 1, .25, -.1, 3.1, .14]]) limbs(dice, { from: c.getPoint(t), way: v(x, y, z), long, thick, fork: 2, droop: .1, kink: .27, wind }, own, parts, tips);
    for (const [i, p] of tips.entries()) if (i % 3 === 0 && p.y > 3.4) { const l = Math.min(p.y - 2.2, dice.range(.9, 2.2)); for (const o of [0, .1]) thin.vine(dice, Array.from({ length: 6 }, (_, q) => v(p.x + o + .12 * noise3(q * .7, i), p.y - (l - o * 3) * q / 5, p.z + o)), .5, .9, .22); }
  }
  if (which !== 3) for (let i = 0; i < 4; i++) { const a = i * 1.7 + which, p = v(Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0); if (i % 2) thin.fern(dice, p, 6, .8); else thin.tuft(dice, p, 7, .6); } else thin.fern(dice, v(-1.7, 0, .5), 6, .8).tuft(dice, v(-.3, 0, .7), 8, .6);
  if (which === 0) for (const [x, y, z, l] of [[2.1, 6.0, .7, 2.2], [-2.3, 5.6, .4, 1.8], [-2.9, 6.0, .6, 1.3]]) thin.vine(dice, Array.from({ length: 8 }, (_, q) => v(x + .15 * noise3(q * .6, x), y - l * q / 7, z)), .7, 1, .2);
  return { geometry: join(parts), leaf: thin.build() };
}

export const GROVE_MINE: Record<string, GroveModelSpec> = {
  grovetrack: { label: 'Light railway, 6 m (whole, sleepers gone, a rail sprung)', variants: 3, size: [2.3, .17, 6], castShadow: false, build: track },
  groveskip: { label: 'Tipping wagon (standing, on its side, its frame)', variants: 3, size: [1.6, 1.7, 2.3], build: skip },
  grovesaddle: { label: 'Post for a bar that is ridden (.8, 1.3, 1.65, 2.4 m)', variants: 4, size: [1.05, .8, .65], build: saddle },
  grovebuffer: { label: 'End of the track', variants: 1, size: [2.45, 1.35, 2.8], build: buffer },
  grovesignal: { label: 'Dead signal', variants: 1, size: [1.45, 5.6, 1], build: signal },
  grovederrick: { label: 'Quarry crane, its hook swinging', variants: 1, size: [12.7, 12.8, 8.8], build: derrick },
  groveshed: { label: 'Open shed with an ore chute', variants: 1, size: [11.2, 7.1, 8.6], build: shed },
  grovedead: { label: 'Dead tree (old, riven, burnt, blown one way)', variants: 4, size: [10, 12.3, 11.2], build: dead },
  grovebasalt: { label: 'Black rock (blocks, columns, one fallen, two of a gorge)', variants: 5, size: [3.5, 1.8, 2.6], build: basalt },
  grovepipe: { label: 'Water pipe, 6 m (whole, broken off)', variants: 2, size: [1.45, 1.2, 6.1], build: pipe },
  grovemagazine: { label: 'Store for explosives, its door ajar', variants: 1, size: [13.3, 4, 6.8], build: magazine },
};
