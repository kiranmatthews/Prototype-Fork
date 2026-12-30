import * as THREE from 'three';
import { Dice, INK, clamp, fbm, lerp, noise3, put, smooth, sway, sweep, type GroveLamp, type GroveModel, type GroveModelSpec } from './model';

// THE TOWN: the street of a town that everybody left many years ago, and nobody remembers what it was called. Shop fronts with
// their gates half drawn and their shutters hanging, a big house without its roof, a hall that may have been a station, stalls
// under torn covers, an empty handcart. No door is open that one would care to go through. Nobody is there: no light behind the
// slats, no letter on any board. The one lamp that still burns in a street is worse than none.
//
// Everything is seen at a slant from the lane, lit from below by one or two flames. So what matters stands out from the wall
// far enough to catch them and to be an outline of its own: balconies, sun fins, awnings, a shutter on one hinge, eaves, boards.
// Fronts stand in the plane z = 0 and look toward +Z; their depth goes back to -Z and is open behind.

type P3 = readonly [number, number, number];
type P2 = readonly [number, number];
type Ink = THREE.ColorRepresentation;
type Skin = (p: THREE.Vector3, c: THREE.Color, n: THREE.Vector3) => void;

const _c = new THREE.Color(), _d = new THREE.Color(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const MOULD = new THREE.Color('#2a2b26'), DAMP = new THREE.Color(INK.damp), RUST = new THREE.Color(INK.rust).lerp(new THREE.Color('#4a3a2e'), .5), MOSS = new THREE.Color(INK.moss);
const DARK = '#15130f';
const mix = (a: Ink, b: Ink, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(_d.set(b), clamp(k, 0, 1)).multiplyScalar(times);
/** What is left of a colour when nobody has painted for a lifetime: `k` of it is the grey of the wall under it. */
const faded = (ink: Ink, k = .6): THREE.Color => mix(ink, '#7f7f76', k);

/** Faces with a colour worked out at every corner: `skin` paints weather over whatever is added while it is set, in the
 * piece's own place, so that damp runs on from a wall to what is fixed to it. */
class Works {
  readonly position: number[] = []; readonly normal: number[] = []; readonly color: number[] = []; readonly stirs: number[] = [];
  skin: Skin | null = null;
  /** How uneven a flat face is to the light: plaster laid by hand. */
  uneven = 0;
  private readonly m = new THREE.Matrix4();
  constructor(readonly dice = new Dice(71)) {}
  get triangles(): number { return this.position.length / 9; }

  /** What follows is built in this frame. */
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1): this { place(this.m, x, y, z, ry, rx, rz, s); return this; }
  within(m: THREE.Matrix4): this { this.m.copy(m); return this; }
  home(): this { this.m.identity(); return this; }

  /** A flat face, its corners counter-clockwise as seen from outside. `tones` lightens or darkens each of them. */
  face(points: readonly P3[], ink: Ink | readonly Ink[], tones?: readonly number[] | number, stirs?: readonly number[] | number): this {
    const v = points.map(p => new THREE.Vector3(...p).applyMatrix4(this.m)), n = v.length;
    _n.set(0, 0, 0);
    for (let i = 1; i < n - 1; i++) _n.add(_a.subVectors(v[i], v[0]).cross(_b.subVectors(v[i + 1], v[0])));
    if (_n.lengthSq() < 1e-12) return this;
    _n.normalize();
    const colours = v.map((p, i) => {
      _c.set(Array.isArray(ink) ? ink[i] as Ink : ink as Ink).multiplyScalar(typeof tones === 'number' ? tones : tones?.[i] ?? 1);
      this.skin?.(p, _c, _n); return [_c.r, _c.g, _c.b] as const;
    });
    const normals = v.map(p => {
      if (!this.uneven) return [_n.x, _n.y, _n.z] as const;
      _a.set(_n.x + this.uneven * noise3(p.x * .8 + 31, p.y * .8, p.z), _n.y + this.uneven * noise3(p.x * .7, p.y * .9 + 17, p.z), _n.z).normalize();
      return [_a.x, _a.y, _a.z] as const;
    });
    for (let i = 1; i < n - 1; i++) {
      if (_a.subVectors(v[i], v[0]).cross(_b.subVectors(v[i + 1], v[0])).lengthSq() < 1e-12) continue;
      for (const k of [0, i, i + 1]) {
        this.position.push(v[k].x, v[k].y, v[k].z); this.normal.push(...normals[k]); this.color.push(...colours[k]);
        this.stirs.push(typeof stirs === 'number' ? stirs : stirs?.[k] ?? 0);
      }
    }
    return this;
  }

  /** A solid between six planes. `skip`: sides that nobody sees (f b l r u d). `bevel` cuts the edges of its front. */
  slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, ink: Ink, { skip = 'b', bevel = 0, cut = 1, tone = 1, top = 1, foot = 1 }: { skip?: string; bevel?: number; cut?: number; tone?: number; top?: number; foot?: number } = {}): this {
    const has = (s: string): boolean => !skip.includes(s), e = bevel, zf = z1 - e, t = top * tone, u = foot * tone, eu = has('u') ? e : 0, ed = has('d') ? e : 0;
    for (let i = 0; i < cut; i++) {
      const a = lerp(x0, x1, i / cut), b = lerp(x0, x1, (i + 1) / cut), ai = i ? a : a + e, bi = i < cut - 1 ? b : b - e;
      if (has('f')) this.face([[ai, y0 + ed, z1], [bi, y0 + ed, z1], [bi, y1 - eu, z1], [ai, y1 - eu, z1]], ink, [u, u, t, t]);
      if (e) {
        if (eu) this.face([[ai, y1 - e, z1], [bi, y1 - e, z1], [b, y1, zf], [a, y1, zf]], ink, t * 1.12);
        if (ed) this.face([[a, y0, zf], [b, y0, zf], [bi, y0 + e, z1], [ai, y0 + e, z1]], ink, u);
      }
      if (has('u')) this.face([[a, y1, zf], [b, y1, zf], [b, y1, z0], [a, y1, z0]], ink, t);
      if (has('d')) this.face([[a, y0, z0], [b, y0, z0], [b, y0, zf], [a, y0, zf]], ink, u * .8);
      if (has('b')) this.face([[b, y0, z0], [a, y0, z0], [a, y1, z0], [b, y1, z0]], ink, [u, u, t, t]);
    }
    if (e) {
      this.face([[x0, y0, zf], [x0 + e, y0 + ed, z1], [x0 + e, y1 - eu, z1], [x0, y1, zf]], ink, [u, u, t, t]);
      this.face([[x1 - e, y0 + ed, z1], [x1, y0, zf], [x1, y1, zf], [x1 - e, y1 - eu, z1]], ink, [u, u, t, t]);
    }
    if (has('l')) this.face([[x0, y0, z0], [x0, y0, zf], [x0, y1, zf], [x0, y1, z0]], ink, [u, u, t, t]);
    if (has('r')) this.face([[x1, y0, zf], [x1, y0, z0], [x1, y1, z0], [x1, y1, zf]], ink, [u, u, t, t]);
    return this;
  }

  /** A rod from here to there, three- or four-sided, open at its ends unless they are to be seen. */
  bar(a: P3, b: P3, r: number, ink: Ink, sides = 3, caps = false, r2 = r): this {
    const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), t = way.clone().normalize();
    const s = new THREE.Vector3(0, 0, 1).addScaledVector(t, -t.z); if (s.lengthSq() < .01) s.set(0, 1, 0).addScaledVector(t, -t.y);
    s.normalize(); const u = new THREE.Vector3().crossVectors(t, s);
    const ring = (o: P3, q: number): P3[] => Array.from({ length: sides }, (_, i) => { const w = (i + (sides === 4 ? .5 : 0)) / sides * Math.PI * 2, x = Math.cos(w) * q, y = Math.sin(w) * q; return [o[0] + s.x * x + u.x * y, o[1] + s.y * x + u.y * y, o[2] + s.z * x + u.z * y] as const; });
    const p = ring(a, r), q = ring(b, r2);
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.face([p[i], p[j], q[j], q[i]], ink); }
    if (caps) { this.face([...p].reverse(), ink); this.face(q, ink); }
    return this;
  }

  /** A profile (z, y), listed up its front and back over its top, drawn out along X: cornices, canopies, kerbs. `open`: edges left out. */
  drawn(profile: readonly P2[], x0: number, x1: number, ink: Ink, { cut = 1, open = [] as readonly number[], tones = [] as readonly number[], caps = true } = {}): this {
    const n = profile.length;
    for (let i = 0; i < n; i++) if (!open.includes(i)) for (let k = 0; k < cut; k++) {
      const [za, ya] = profile[i], [zb, yb] = profile[(i + 1) % n], a = lerp(x0, x1, k / cut), b = lerp(x0, x1, (k + 1) / cut);
      this.face([[b, ya, za], [b, yb, zb], [a, yb, zb], [a, ya, za]], ink, tones[i] ?? 1);
    }
    if (caps) { this.face(profile.map(([z, y]) => [x1, y, z] as const).reverse(), ink); this.face(profile.map(([z, y]) => [x0, y, z] as const), ink); }
    return this;
  }

  /** A skin over (u, v): u to the right, v up, seen from the front. Rounded (its own normals), or folded hard. */
  surface(nu: number, nv: number, at: (u: number, v: number) => P3, ink: Ink, { round = true, both = false, tone = (_u: number, _v: number): number => 1, stir = (_u: number, _v: number): number => 0, flip = false } = {}): this {
    const e = 1e-3, corner = (i: number, j: number): { p: P3; n: P3; t: number; s: number } => {
      const u = i / nu, v = j / nv, p = at(u, v);
      const a = at(Math.max(0, u - e), v), b = at(Math.min(1, u + e), v), c = at(u, Math.max(0, v - e)), d = at(u, Math.min(1, v + e));
      _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(_b.set(d[0] - c[0], d[1] - c[1], d[2] - c[2])).normalize(); if (flip) _a.negate();
      return { p, n: [_a.x, _a.y, _a.z], t: tone(u, v), s: stir(u, v) };
    };
    const nm = new THREE.Matrix3().getNormalMatrix(this.m), turn = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const q = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
      for (const side of both ? [1, -1] : [1]) {
        const order = side > 0 ? turn : [...turn].reverse();
        if (!round) { for (let k = 0; k < 6; k += 3) { const t = [q[order[k]], q[order[k + 1]], q[order[k + 2]]]; this.face(t.map(o => o.p), ink, t.map(o => o.t), t.map(o => o.s)); } continue; }
        for (const k of order) {
          const o = q[k], p = new THREE.Vector3(...o.p).applyMatrix4(this.m), n = new THREE.Vector3(...o.n).applyMatrix3(nm).normalize().multiplyScalar(side);
          _c.set(ink).multiplyScalar(o.t); this.skin?.(p, _c, n);
          this.position.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.color.push(_c.r, _c.g, _c.b); this.stirs.push(o.s);
        }
      }
    }
    return this;
  }

  /** Any other solid, with its own normals (disposed here); its colours, if it has them, are kept. */
  add(g: THREE.BufferGeometry, ink: Ink = '#ffffff', x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0): this {
    const flat = g.index ? g.toNonIndexed() : g, p = flat.getAttribute('position'), n = flat.getAttribute('normal'), c = flat.getAttribute('color'), m = place(new THREE.Matrix4(), x, y, z, ry, rx, rz, 1).premultiply(this.m), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      _a.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(m); _n.fromBufferAttribute(n as THREE.BufferAttribute, i).applyMatrix3(nm).normalize();
      if (c) _c.setRGB(c.getX(i), c.getY(i), c.getZ(i)); else _c.set(ink);
      this.skin?.(_a, _c, _n);
      this.position.push(_a.x, _a.y, _a.z); this.normal.push(_n.x, _n.y, _n.z); this.color.push(_c.r, _c.g, _c.b); this.stirs.push(0);
    }
    if (flat !== g) flat.dispose(); g.dispose();
    return this;
  }
  round(top: number, foot: number, high: number, sides: number, ink: Ink, x = 0, y = 0, z = 0, { open = true, ry = 0, rx = 0, rz = 0 } = {}): this { return this.add(new THREE.CylinderGeometry(top, foot, high, sides, 1, open), ink, x, y, z, ry, rx, rz); }
  turned(profile: readonly P2[], sides: number, ink: Ink, x = 0, y = 0, z = 0): this { return this.add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides), ink, x, y, z); }

  /** `bend` takes the ruler out of it: nothing here is quite straight. */
  build(bend?: (p: THREE.Vector3) => void): THREE.BufferGeometry | undefined {
    if (!this.position.length) return undefined;
    if (bend) for (let i = 0; i < this.position.length; i += 3) { _a.fromArray(this.position, i); bend(_a); _a.toArray(this.position, i); }
    const g = new THREE.BufferGeometry();
    for (const [name, data] of [['position', this.position], ['normal', this.normal], ['color', this.color]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
  buildLeaf(bend?: (p: THREE.Vector3) => void): THREE.BufferGeometry | undefined { const g = this.build(bend), { stirs } = this; let i = 0; return g && sway(g, () => stirs[i++]); }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function place(m: THREE.Matrix4, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1): THREE.Matrix4 { return m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.setScalar(s)); }

/** The parts of one piece, and what bends them all alike. */
class Piece {
  readonly solid: Works; readonly leaf: Works; readonly glow: Works; readonly lamps: GroveLamp[] = [];
  constructor(readonly dice: Dice) { this.solid = new Works(dice); this.leaf = new Works(dice); this.glow = new Works(dice); }
  lamp(at: P3, colour: string, power: number, reach?: number): void { this.lamps.push(reach === undefined ? { at, colour, power } : { at, colour, power, reach }); }
  model(bend?: (p: THREE.Vector3) => void): GroveModel {
    return { geometry: this.solid.build(bend), leaf: this.leaf.buildLeaf(bend), glow: this.glow.build(bend), lamps: this.lamps.map(lamp => { const p = new THREE.Vector3(...lamp.at); bend?.(p); return { ...lamp, at: [p.x, p.y, p.z] as const }; }) };
  }
}

// ------------------------------------------------------------------------------------------------------ what weather does
/** Dirt over a colour, `k` as the eye judges it (corner colours are linear: half way there would hardly show). */
const soil = (c: THREE.Color, dirt: THREE.Color, k: number): THREE.Color => c.lerp(dirt, 1 - (1 - clamp(k, 0, 1)) ** 2.2);
/** Plaster that has stood in the rain since they left: blotched, green and dark below, black where the rain runs off its top. */
const plaster = (seed: number, top: number, worn = 1): Skin => (p, c) => {
  c.multiplyScalar(1 + .22 * fbm(p.x * .55 + seed, p.y * .55, seed * .7 + p.z * .4));
  soil(c, MOULD, .5 * worn * smooth((fbm(p.x * .8 + 7 * seed, p.y * .45 + seed) - .06) / .36));
  soil(c, MOULD, clamp(worn * smooth(1 - (top - p.y) / 1.35) * (.4 + .4 * noise3(p.x * 1.9, seed * 3.1)), 0, .8));
  soil(c, DAMP, .62 * (1 - smooth((p.y - .3 - .45 * noise3(p.x * 1.1, seed * 5.3)) / .75))).multiplyScalar(1 - .42 * (1 - smooth(p.y / .7)));
};
const wood = (seed: number, foot = 0): Skin => (p, c) => { c.multiplyScalar((1 + .2 * noise3(p.x * 2.3 + seed, p.y * .8, p.z * 3)) * (1 - .4 * (1 - smooth((p.y - foot) / .9)))); };
const iron = (seed: number, much = .5): Skin => (p, c) => { c.lerp(RUST, much * smooth((noise3(p.x * 1.7 + seed, p.y * 1.7, p.z * 1.7) + .35) / .8)); c.multiplyScalar(1 + .12 * noise3(p.x * 5, p.y * 5, seed)); };

// ------------------------------------------------------------------------------------------------------------ walls
interface Hole {
  x0: number; x1: number; y0: number; y1: number;
  /** The rise of the arch it ends in. */
  arch?: number;
  /** How far in, and of what colour, it is closed (null: one sees through it). */
  deep?: number; back?: Ink | null;
  /** Its head has fallen: how far up its left and right side still stand. */
  broken?: P2;
}
interface Wall {
  x0: number; x1: number; y0: number; y1: number; z?: number; ink: Ink; holes?: readonly Hole[]; step?: number;
  /** Where the plaster is still on it (above 0) and where it is off (below): brick then. */
  bare?: (x: number, y: number) => number;
  /** Where the wall itself still stands. */
  whole?: (x: number, y: number) => number; thick?: number;
  /** How many of the bricks one can tell apart: the rest is lost in mortar and soot. */
  shown?: number;
}
const BRICK = '#8f5a40', MORTAR = '#7b5c48';
/** A wall in the plane `z`, cut round its openings. Its corners are shared with what is beside them, so weather runs over it. */
function wall(w: Works, { x0, x1, y0, y1, z = 0, ink, holes = [], step = .75, bare, whole, thick = .3, shown = 1 }: Wall): void {
  const lines = (from: number, to: number, marks: number[]): number[] => {
    const fixed = [from, ...marks.filter(m => m > from + .02 && m < to - .02), to].sort((a, b) => a - b).filter((m, i, all) => !i || m - all[i - 1] > .02), out: number[] = [];
    fixed.forEach((m, i) => { if (!i) { out.push(m); return; } const a = fixed[i - 1], n = Math.max(1, Math.round((m - a) / step)); for (let k = 1; k <= n; k++) out.push(lerp(a, m, k / n)); });
    return out;
  };
  const xs = lines(x0, x1, holes.flatMap(h => [h.x0, h.x1])), ys = lines(y0, y1, holes.flatMap(h => [h.y0, h.y1])), inside = (x: number, y: number, by = 0): boolean => holes.some(h => x > h.x0 - by && x < h.x1 + by && y > h.y0 - by && y < h.y1 + by);
  const stands = whole ?? ((): number => 1), covered = bare ? (x: number, y: number): number => Math.min(bare(x, y), stands(x, y) - .12) : stands;
  /** What of a square has f above 0. */
  const kept = (a: number, b: number, c: number, d: number, f: (x: number, y: number) => number): { outline: P2[]; torn: [P2, P2] | null } => {
    const corners: P2[] = [[a, c], [b, c], [b, d], [a, d]], values = corners.map(([x, y]) => f(x, y)), outline: P2[] = []; let out: P2 | null = null, back: P2 | null = null;
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % 4], u = values[i], v = values[(i + 1) % 4];
      if (u > 0) outline.push(p);
      if (u > 0 !== v > 0) { const k = clamp(u / (u - v), .04, .96), m: P2 = [lerp(p[0], q[0], k), lerp(p[1], q[1], k)]; outline.push(m); if (u > 0) out = m; else back = m; }
    });
    return { outline, torn: out && back ? [out, back] : null };
  };
  const behind = z - .055, layer = (face: { outline: P2[]; torn: [P2, P2] | null }, at: number, colour: Ink, deep: number, edge: Ink): void => {
    if (face.outline.length > 2) w.face(face.outline.map(([x, y]) => [x, y, at] as const), colour);
    if (face.torn) { const [[ax, ay], [bx, by]] = face.torn; w.face([[ax, ay, at], [ax, ay, at - deep], [bx, by, at - deep], [bx, by, at]], edge); }
  };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const a = xs[i], b = xs[i + 1], c = ys[j], d = ys[j + 1]; if (inside((a + b) / 2, (c + d) / 2)) continue;
    if (!bare && !whole) { w.face([[a, c, z], [b, c, z], [b, d, z], [a, d, z]], ink); continue; }
    const coat = kept(a, b, c, d, covered); layer(coat, z, ink, bare ? .055 : thick, mix(ink, '#e8dfc4', .45));
    if (bare && (coat.torn || coat.outline.length < 3)) layer(kept(a, b, c, d, stands), behind, MORTAR, thick, mix(BRICK, MORTAR, .3));
  }
  if (bare) {
    const long = .4, high = .165;
    for (let row = 0; row * high < y1 - y0; row++) for (let k = -1; k * long < x1 - x0; k++) {
      const a = x0 + (k + (row % 2 ? .5 : 0)) * long, b = a + long - .035, c = y0 + row * high, d = c + high - .032, x = (a + b) / 2, y = (c + d) / 2;
      if (a < x0 || b > x1 || d > y1 || covered(x, y) > .045 || stands(x, y) < .2 || inside(x, y, .12) || shown < 1 && w.dice.next() > shown) continue;
      const out = behind + w.dice.range(.012, .034);
      w.face([[a, c, out], [b, c, out], [b, d, out], [a, d, out]], mix(BRICK, w.dice.next() < .25 ? '#5e3a2b' : '#b98263', w.dice.next() * .6), [.8, .8, 1.1, 1.1]);
    }
  }
  for (const h of holes) opening(w, h, z, ink);
}
function opening(w: Works, { x0, x1, y0, y1, arch = 0, deep = .3, back = DARK, broken }: Hole, z: number, ink: Ink): void {
  const n = !arch ? 1 : arch > .4 ? 8 : 4, wide = x1 - x0, spring = y1 - arch, in3 = z - deep, [l, r] = broken ?? [spring, spring];
  const curve: P2[] = arch ? Array.from({ length: n + 1 }, (_, i) => { const x = -1 + 2 * i / n, r = (wide * wide / 4 + arch * arch) / (2 * arch); return [x0 + wide * i / n, spring + Math.sqrt(Math.max(0, r * r - (x * wide / 2) ** 2)) - (r - arch)]; }) : [[x0, y1], [x1, y1]];
  if (arch) for (let i = 0; i < n; i++) w.face([[curve[i][0], curve[i][1], z], [curve[i + 1][0], curve[i + 1][1], z], [curve[i + 1][0], y1, z], [curve[i][0], y1, z]], ink);
  w.face([[x0, y0, in3], [x0, l, in3], [x0, l, z], [x0, y0, z]], ink, .82);
  w.face([[x1, y0, z], [x1, r, z], [x1, r, in3], [x1, y0, in3]], ink, .82);
  w.face([[x0, y0, z], [x1, y0, z], [x1, y0, in3], [x0, y0, in3]], ink, 1.05);
  if (!broken) for (let i = 0; i < n; i++) w.face([[curve[i][0], curve[i][1], in3], [curve[i + 1][0], curve[i + 1][1], in3], [curve[i + 1][0], curve[i + 1][1], z], [curve[i][0], curve[i][1], z]], ink, .62);
  if (back !== null) { const skin = w.skin; w.skin = null; w.face([[x0, y0, in3], [x1, y0, in3], ...curve.map(([x, y]) => [x, y, in3] as const).reverse()], back); w.skin = skin; }
}
/** Black runs down from a sill: each begins dark and ends in the colour of the wall. */
function runs(w: Works, x0: number, x1: number, y: number, z: number, count: number, ink: Ink, long = 1, bare?: (x: number, y: number) => number): void {
  const { dice } = w, skin = w.skin; if (!skin) return;
  for (let i = 0; i < count; i++) {
    const x = lerp(x0, x1, (i + dice.range(.15, .85)) / count), wide = dice.range(.028, .1), down = dice.range(.3, 1) * dice.range(.7, 1.5) * long, lean = dice.range(-.03, .03), much = dice.range(.5, .95), coat = bare ? Math.min(bare(x, y - .1), bare(x, y - down * .5), bare(x, y - down)) : 1, rows = [[0, 1, .8 * much], [.55, .78, .45 * much], [1, .22, 0]] as const;
    if (coat < .06) continue;
    const at = rows.map(([k, s, m]) => [-1, 1].map(side => {
      const p = new THREE.Vector3(x + lean * k + side * wide * s, y - down * k, z + .012), c = new THREE.Color(ink); skin(p, c, _n.set(0, 0, 1)); return { p: p.toArray() as unknown as P3, c: soil(c, MOULD, m) };
    }));
    w.skin = null;
    for (let r = 0; r < 2; r++) { const q = [at[r + 1][0], at[r + 1][1], at[r][1], at[r][0]]; w.face(q.map(o => o.p), q.map(o => o.c)); }
    w.skin = skin;
  }
}
/** The two side walls of a front, `deep` back, that no one ever painted twice: raw render, brick where it has dropped, black runs. */
function flanks(w: Works, x0: number, x1: number, high: number, deep: number, ink: Ink, slope = 0): void {
  const raw = mix(ink, '#7d7768', .55);
  for (const side of [-1, 1]) {
    const x = side < 0 ? x0 - .015 : x1 + .015, a = side < 0 ? -deep : 0, b = side < 0 ? 0 : deep; w.at(x, 0, 0, side * Math.PI / 2);
    const off = (p: number, y: number): number => .4 + noise3(p * .55 + side * 3 + high, y * .5, 3) + .4 * noise3(p * 1.6, y * 1.3, side);
    wall(w, { x0: a, x1: b, y0: 0, y1: high, ink: raw, step: 1.05, shown: .55, bare: off }); runs(w, a + .1, b - .1, high, 0, 8, raw, 2.4, off);
    if (slope) w.face(side < 0 ? [[a, high, 0], [b, high, 0], [a, high + slope * deep, 0]] : [[a, high, 0], [b, high, 0], [b, high + slope * deep, 0]], raw);
  }
  w.home();
}
/** A moulded band along a wall: it throws the rain off and catches a lamp from below. */
function cornice(w: Works, x0: number, x1: number, y: number, z: number, high: number, out: number, ink: Ink, cut = 4): void {
  w.drawn([[z, y], [z + out * .35, y + high * .12], [z + out * .5, y + high * .45], [z + out, y + high * .62], [z + out, y + high * .94], [z, y + high]], x0, x1, ink, { cut, open: [5], tones: [1, 1, .9, 1.08, .75] });
}

// ---------------------------------------------------------------------------------------------------- shutters, gates, rails
interface Leaf { ink: Ink; gaps?: number; tilt?: number }
/** One leaf of a louvred shutter, hung at `hinge` (its lower corner): `side` 1 reaches to the right of it, -1 to the left, and
 * `turn` is how far it stands open; `tilt`, how far it has dropped since its upper hinge gave way. */
function shutter({ solid: w, dice }: Piece, hinge: P3, wide: number, high: number, side: 1 | -1, turn: number, { ink, gaps = 0, tilt = 0 }: Leaf): void {
  const m = place(new THREE.Matrix4(), ...hinge, -turn * side, 0, tilt).multiply(place(new THREE.Matrix4(), side * wide / 2, 0, 0, turn > Math.PI / 2 ? Math.PI : 0));
  const x = wide / 2, stile = .068, f = .028, colour = mix(ink, '#d8d4c0', .06 * dice.next());
  w.within(m);
  for (const s of [-1, 1]) w.slab(s < 0 ? -x : x - stile, s < 0 ? -x + stile : x, 0, high, -f, f, colour, { skip: 'ud', tone: 1.12, foot: .85 });
  const mid = high * .43, rails: P2[] = [[0, .13], [mid, .085], [high - .085, .085]];
  for (const [y, h] of rails) w.slab(-x + stile, x - stile, y, y + h, -f, f * .9, colour, { skip: 'lrb', tone: 1.05 });
  w.face([[x - stile, .1, -.02], [-x + stile, .1, -.02], [-x + stile, high - .05, -.02], [x - stile, high - .05, -.02]], colour, .4);
  const inside = x - stile;
  for (const [from, to] of [[.13, mid], [mid + .085, high - .085]]) {
    const n = Math.round((to - from) / .113), pitch = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const y = from + pitch * i, top = y + pitch, lost = gaps > 0 && dice.next() < gaps, slip = dice.next() < .12 ? dice.range(-.05, .05) : 0;
      // (each leans out over the next; under its lip one looks into the dark, and there is nothing in it)
      if (!lost) w.face([[-inside, y - slip, .02], [inside, y + slip, .02], [inside, top + slip, -.018], [-inside, top - slip, -.018]], colour, [1.12, 1.12, .4, .4]);
    }
  }
  w.home();
}
/** Upright boards let into a groove: how a shop was shut, for good. `gone`: those that somebody has broken out. */
function boards(w: Works, x0: number, x1: number, y0: number, y1: number, z: number, ink: Ink, gone: readonly number[] = []): void {
  const n = Math.round((x1 - x0) / .225), wide = (x1 - x0) / n, { dice } = w, skin = w.skin; w.skin = wood(3 + x0, y0);
  for (let i = 0; i < n; i++) if (!gone.includes(i)) {
    const a = x0 + wide * i + .008, out = z + dice.range(-.022, .022), tone = dice.range(.72, 1.2);
    w.slab(a, a + wide - .016, y0, y1 - (gone.length ? dice.range(0, .04) : 0), z - .06, out, ink, { skip: 'bud', bevel: .014, tone, foot: .8 });
  }
  w.slab(x0, x1, y0 + (y1 - y0) * .46, y0 + (y1 - y0) * .46 + .07, z, z + .06, INK.ironDark, { skip: 'blr' });
  w.skin = skin;
}
/** Planks nailed over an opening from outside, each as long as came to hand and none of them level. */
function nailed(w: Works, { x0, x1, y0, y1 }: Hole, z: number, count: number, ink: Ink = INK.timber, over = .16): void {
  const { dice } = w, skin = w.skin; w.skin = wood(x0 * 3 + y0, y0 - 2);
  for (let i = 0; i < count; i++) {
    const half = (x1 - x0) / 2 + dice.range(.3, 1.2) * over, y = lerp(y0, y1, (i + .5) / count) + dice.range(-.1, .1), high = dice.range(.075, .115), grey = mix(ink, '#8a857a', dice.range(.35, .75));
    w.at((x0 + x1) / 2 + dice.range(-.06, .06), y, z + .012 * i, 0, 0, dice.range(-.1, .1) * (i % 3 ? 1 : 2)).slab(-half, half, -high, high, 0, .034, grey, { skip: 'b', cut: 2, tone: dice.range(.75, 1.15) });
  }
  w.home(); w.skin = skin;
}
/** The folding lattice gate of every shop in the town, rusted where it was last drawn to. */
function gate(w: Works, x0: number, x1: number, y0: number, y1: number, z: number, ink: Ink, pitch = .135): void {
  const n = Math.round((x1 - x0) / pitch), step = (x1 - x0) / n, skin = w.skin, rows = 3; w.skin = iron(x0 + 9, .45);
  for (let i = 0; i <= n; i++) {
    const x = x0 + step * i, r = i % 2 ? .017 : .026, zf = z + (i % 2 ? .012 : .035);
    w.face([[x - r, y0, z - .01], [x, y0, zf], [x, y1, zf], [x - r, y1, z - .01]], ink, .92); w.face([[x, y0, zf], [x + r, y0, z - .01], [x + r, y1, z - .01], [x, y1, zf]], ink, 1.1);
  }
  const cells = Math.round(n / 2), wide = (x1 - x0) / cells, h = (y1 - y0) / rows / 1.12, t = .024;
  for (let r = 0; r < rows; r++) for (let i = 0; i < cells; i++) {
    const a = x0 + wide * i, b = a + wide, c = y0 + .1 + (y1 - y0) / rows * r, d = c + h * .8, zz = z - .014;
    w.face([[a, c - t, zz], [b, d - t, zz], [b, d + t, zz], [a, c + t, zz]], ink, .85); w.face([[a, d - t, zz], [b, c - t, zz], [b, c + t, zz], [a, d + t, zz]], ink, .7);
  }
  for (const y of [y0 - .02, y1 - .03]) w.slab(x0 - .02, x1 + .02, y, y + .06, z - .03, z + .06, ink, { skip: 'blr' });
  w.skin = skin;
}
/** An iron rail round a balcony: front and both sides. */
function railing(w: Works, x0: number, x1: number, y: number, z0: number, z1: number, high: number, ink: Ink, { pitch = .15, crossed = false, sides = true, lost = 0 } = {}): void {
  const skin = w.skin; w.skin = iron(x1 + 5, .35);
  const run = (a: P3, b: P3): void => {
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(long / pitch)), at = (k: number, up: number): P3 => [lerp(a[0], b[0], k), y + up, lerp(a[2], b[2], k)];
    for (let i = 0; i <= n; i++) if (i === 0 || i === n || w.dice.next() >= lost) { const post = i === 0 || i === n, r = post ? .034 : .017; w.bar(at(i / n, .02), at(i / n, high), r, ink, post ? 4 : 3); }
    w.bar(at(0, high), at(1, high), .038, ink, 4, true); w.bar(at(0, .09), at(1, .09), .022, ink, 3); w.bar(at(0, high * .78), at(1, high * .78), .02, ink, 3);
    if (crossed) { const m = Math.max(1, Math.round(long / .8)); for (let i = 0; i < m; i++) { w.bar(at(i / m, .1), at((i + 1) / m, high * .77), .016, ink, 3); w.bar(at((i + 1) / m, .1), at(i / m, high * .77), .016, ink, 3); } }
  };
  run([x0, y, z1], [x1, y, z1]); if (sides) { run([x0, y, z0], [x0, y, z1]); run([x1, y, z1], [x1, y, z0]); }
  w.skin = skin;
}
/** Half-round tiles in ribs down a slope, from the eave (nearer) to the ridge; `lost` of them have slid off. Where `hole` says so the
 * boards under them are gone as well, and one sees in between the rafters. */
function tiles(w: Works, x0: number, x1: number, eave: P2, ridge: P2, ink: Ink, seed: number, courses = 1, lost = 0, hole?: (x: number, k: number) => boolean): void {
  const n = Math.round((x1 - x0) / .235), wide = (x1 - x0) / n, skin = w.skin, { dice } = w, up = new THREE.Vector2(-(ridge[1] - eave[1]), ridge[0] - eave[0]).normalize(), rise = up.y > 0 ? 1 : -1, zo = up.x * .085 * rise, yo = up.y * .085 * rise;
  w.skin = (p, c) => { const m = noise3(p.x * .9 + seed, p.y * 1.4, p.z * 1.1); c.lerp(MOULD, .5 * smooth((m + .25) / .8)); c.lerp(MOSS, .3 * smooth((noise3(p.x * 1.3, p.z * 1.6 + seed, 4) - .1) / .5)); };
  const at = (k: number, o = 0): readonly [number, number] => [lerp(eave[1], ridge[1], k) + yo * o, lerp(eave[0], ridge[0], k) + zo * o];
  const bed = (a: number, b: number, k0: number, k1: number): void => { const [ya, za] = at(k0), [yb, zb] = at(k1); w.face([[a, ya, za], [b, ya, za], [b, yb, zb], [a, yb, zb]], ink, .42); };
  if (!hole) bed(x0, x1, 0, 1);
  for (let i = 0; i < n; i++) for (let k = 0; k < courses; k++) {
    if (hole) { if (hole(x0 + wide * (i + .5), (k + .5) / courses)) continue; bed(x0 + wide * i, x0 + wide * (i + 1), k / courses, (k + 1) / courses); }
    if (dice.next() < lost) continue;
    const a = x0 + wide * (i + .14), b = x0 + wide * (i + .86), c = (a + b) / 2, h = wide * .2, tone = dice.range(.78, 1.16), [y0, z0] = at(k / courses), [y1, z1] = at((k + 1) / courses), lip = courses > 1 ? .035 : 0;
    const p = [[a, 0], [c - h, 1], [c + h, 1], [b, 0]] as const, yy = yo + (courses > 1 ? .035 : 0);
    for (let q = 0; q < 3; q++) w.face([[p[q][0], y0 + yy * p[q][1], z0 + zo * p[q][1]], [p[q + 1][0], y0 + yy * p[q + 1][1], z0 + zo * p[q + 1][1]], [p[q + 1][0], y1 + yo * p[q + 1][1] - lip * 0, z1 + zo * p[q + 1][1]], [p[q][0], y1 + yo * p[q][1], z1 + zo * p[q][1]]], ink, tone * (q === 1 ? 1.12 : .9));
    if (!k) w.face([[a, y0, z0 + .004], [b, y0, z0 + .004], [c + h, y0 + yo, z0 + zo + .004], [c - h, y0 + yo, z0 + zo + .004]], ink, .6);
  }
  w.skin = skin;
}
/** The fishbone on every second roof. */
function aerial(w: Works, x: number, y: number, z: number, high: number, turn: number, ink: Ink = INK.iron): void {
  const skin = w.skin; w.skin = null; const top: P3 = [x + .05, y + high, z], cx = Math.cos(turn), sx = Math.sin(turn);
  w.bar([x, y, z], top, .034, ink, 3);
  const along = (k: number, s = 0, up = 0): P3 => [top[0] + cx * k - sx * s, top[1] - .06 + up, top[2] + sx * k + cx * s];
  w.bar(along(-.65), along(.75), .024, ink, 3);
  for (let i = 0; i < 6; i++) { const k = -.6 + i * .255, half = .52 - i * .055; w.bar(along(k, -half, .01), along(k, half, .01), .017, ink, 3); }
  w.skin = skin;
}
/** One long leaf, folded along its rib, from `root` toward `way`, bending down as it goes. */
function blade(w: Works, root: P3, way: P3, long: number, wide: number, droop: number, ink: Ink, stir = .05, parts = 3): void {
  const d = new THREE.Vector3(...way).normalize(), s = new THREE.Vector3(0, 1, 0).cross(d); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize();
  const up = new THREE.Vector3().crossVectors(d, s), at = (k: number, side: number): P3 => { const half = wide * Math.sin(Math.PI * Math.min(.98, .12 + k * .86)) * side, lift = Math.abs(side) * wide * .38 * (1 - k * .5); return [root[0] + d.x * long * k + s.x * half + up.x * lift, root[1] + d.y * long * k - droop * k * k + s.y * half + up.y * lift, root[2] + d.z * long * k + s.z * half + up.z * lift]; };
  for (let i = 0; i < parts; i++) { const a = i / parts, b = (i + 1) / parts; for (const side of [-1, 1]) w.face(side < 0 ? [at(a, 0), at(b, 0), at(b, -1), at(a, -1)] : [at(a, 0), at(a, 1), at(b, 1), at(b, 0)], ink, [.75, .95, 1.1, .9].map(t => t * (side < 0 ? .92 : 1.08)), [stir * a, stir * b, stir * b, stir * a]); }
}
/** What has seeded itself, `s` high: on a ledge a tuft that hangs out over the edge, on the ground rank grass. */
function wild({ leaf, dice }: Piece, x: number, y: number, z: number, s: number): void {
  const high = y > 1; for (let i = 0; i < 11; i++) { const a = i * 2.4 + x, out = dice.range(.15, high ? 1.3 : .7), tall = s * dice.range(.8, 1.6); blade(leaf, [x + .16 * Math.cos(a * 1.7) * s, y - .03, z + .16 * Math.sin(a * 1.3) * s], [Math.cos(a) * out, 1, Math.sin(a) * out * .7 + (high ? .35 : 0)], tall, s * dice.range(.05, .11), tall * (high ? dice.range(.4, .9) : dice.range(.08, .34)), mix(i % 4 === 3 ? INK.leafDry : INK.leaf, INK.leafDark, dice.range(.2, .8)), .035, 2); }
}

// ------------------------------------------------------------------------------------------------------------ four fronts
const LAMPLIGHT = '#ffb45a', TILE = '#6b4f41', GATE = '#4d4038';
/** Settled ground, old timber: the whole front leans and sags a little, each its own way. */
const crooked = (seed: number, much = 1) => (p: THREE.Vector3): void => {
  const up = clamp(p.y / 3, 0, 1), x = p.x, y = p.y;
  p.x += much * (.05 * Math.sin(y * .55 + seed) + .012 * (y - 4) * Math.sin(seed * 7)); p.y += much * up * .075 * noise3(x * .33 + seed, seed * 1.7); p.z += much * up * .05 * noise3(x * .35, y * .35, seed);
};
/** Dressed stone or plaster round an opening. */
function surround(w: Works, { x0, x1, y0, y1 }: Hole, z: number, ink: Ink, wide = .11, sill = true): void {
  w.slab(x0 - wide, x0, y0, y1, z - .02, z + .05, ink, { skip: 'bud' }); w.slab(x1, x1 + wide, y0, y1, z - .02, z + .05, ink, { skip: 'bud' });
  if (sill) w.slab(x0 - wide * 1.6, x1 + wide * 1.6, y0 - .11, y0, z, z + .15, ink, { bevel: .025, tone: 1.08 });
}

/** 0: the oldest. Plaster and iron, tall window doors, a tiled roof behind its parapet; half of its gable is in the street. */
function plasterPair(): GroveModel {
  const dice = new Dice(1931), h = new Piece(dice), { solid: w, leaf: green } = h;
  const bays = [
    { x0: -4.25, x1: .08, ink: faded(INK.ochre, .72), trim: faded(INK.cream, .5), leaf: faded(INK.shutterGreen, .4), iron: '#3a3632' },
    { x0: .08, x1: 4.2, ink: faded(INK.plasterGreen, .66), trim: faded(INK.cream, .6), leaf: faded(INK.shutterBrown, .4), iron: '#3e3a36' },
  ];
  bays.forEach((bay, b) => {
    const { x0, x1, ink, trim, iron: metal } = bay, cx = (x0 + x1) / 2, g0 = cx - 1.62, g1 = cx + 1.62, win = [-1, 1].map((s): Hole => ({ x0: cx + s * .99 - .59, x1: cx + s * .99 + .59, y0: 4.14, y1: 6.72, arch: .17, deep: .34 }));
    w.uneven = .11; w.skin = plaster(1.3 + b * 4.1, 7.6);
    const chips = (x: number, y: number): number => .06 + noise3(x * .62 + b * 9, y * .55 + 3, 2) + smooth((y - 1.6) / 2) * .3;
    wall(w, { x0, x1, y0: 0, y1: 7.6, ink, holes: [{ x0: g0, x1: g1, y0: .2, y1: 2.95, deep: .5 }, ...win], step: .95, bare: chips, shown: .7 });
    runs(w, cx - .3, cx + .3, 7.12, 0, 2, ink, 1.5);
    w.uneven = .05;
    // Corner piers, plinth, the blank board over the door, the bed of the balcony.
    for (const [a, z] of [[x0, x0 + .34], [x1 - .34, x1]]) { w.slab(a, z, .62, 3.9, 0, .1, ink, { skip: 'bud', bevel: .03, tone: 1.06 }); w.slab(a, z, 4.2, 7.1, 0, .1, ink, { skip: 'bud', bevel: .03, tone: 1.06 }); w.slab(a - .02, z + .02, 0, .64, 0, .15, INK.concrete, { bevel: .03, tone: .85 }); runs(w, a + .03, z - .03, 7.12, .1, 2, ink, 1.3); runs(w, a + .03, z - .03, 3.82, .1, 2, ink, 1.2); }
    // (of the one the nail at its right end has gone; whatever stood on them the rain has taken)
    const board = faded(b ? INK.shutterBlue : INK.shutterBrown, .6); if (b) { w.slab(g0 - .02, g1 + .02, 3.12, 3.72, 0, .07, board, { bevel: .02, cut: 2 }); runs(w, g0 + .1, g1 - .1, 3.71, .07, 5, board, .5); } else w.at(g0, 3.66, .03, 0, 0, -.13).slab(0, 3.2, -.54, .04, 0, .06, board, { skip: '', cut: 2 }).home();
    cornice(w, x0, x1, 3.8, 0, .24, .16, trim, 3);
    for (const s of [-1.76, 1.76]) w.drawn([[0, 3.3], [.13, 3.34], [.22, 3.62], [.78, 3.9], [.78, 4], [0, 4]], cx + s - .09, cx + s + .09, trim, { open: [4, 5], tones: [.9, .95, 1.05, 1.1] });
    w.slab(x0 + .06, x1 - .06, 3.98, 4.13, 0, .98, trim, { bevel: .035, cut: 3 });
    railing(w, x0 + .13, x1 - .13, 4.13, 0, .9, .95, metal, { pitch: .24, crossed: b === 0, lost: .3 });
    for (const o of win) {
      surround(w, o, 0, trim, .12, false); w.slab(o.x0 - .2, o.x1 + .2, 6.82, 6.96, 0, .2, trim, { bevel: .04, tone: 1.1 });
      w.slab((o.x0 + o.x1) / 2 - .11, (o.x0 + o.x1) / 2 + .11, 6.62, 7.0, 0, .13, trim, { skip: 'bu', bevel: .03 });
    }
    cornice(w, x0 - .05, x1 + .05, 7.12, 0, .36, .36, trim, 4);
    // The parapet: a swept gable with a round boss, or piers with stout balusters between them.
    w.skin = plaster(2.1 + b * 4, b ? 8.4 : 8.9, 1.2);
    if (!b) {
      const line: P2[] = [[x0, 8.1], [x0 + .5, 8.1], [cx - 1.25, 8.22], [cx - .95, 8.62], [cx - .45, 8.95], [cx - .1, 9.03], [cx + .08, 8.72], [cx + .4, 8.5], [cx + .62, 8.02], [cx + 1.2, 7.86], [x1 - .5, 7.6], [x1, 7.68]];
      for (let i = 0; i < line.length - 1; i++) { const [[p, a], [q, z]] = [line[i], line[i + 1]]; w.face([[p, 7.46, .02], [q, 7.46, .02], [q, z, .02], [p, a, .02]], ink); w.face([[p, a - .1, .02], [q, z - .1, .02], [q, z, .14], [p, a, .14]], trim, .8); w.face([[p, a, .14], [q, z, .14], [q, z + .09, .14], [p, a + .09, .14]], trim, 1.1); w.face([[p, a + .09, .14], [q, z + .09, .14], [q, z + .09, -.22], [p, a + .09, -.22]], trim, .75); }
      w.at(cx - .42, 8.36, .02, 0, Math.PI / 2).turned([[.3, 0], [.26, .09], [.18, .09], [.16, .03], [0, .05]], 10, trim).home();
    } else {
      for (const x of [x0 + .2, cx, x1 - .2]) { w.slab(x - .2, x + .2, 7.46, 8.42, -.22, .12, trim, { skip: 'bd', bevel: .04 }); w.turned([[.16, 0], [.07, .12], [.2, .3], [0, .58]], 6, trim, x, 8.42, -.05); }
      for (const [a, z] of [[x0 + .4, cx - .2], [cx + .2, x1 - .4]]) { for (let i = 0; i < 6; i++) if ((i * 5 + (a > cx ? 1 : 0)) % 7 > 1) { const x = lerp(a, z, (i + .5) / 6); w.bar([x, 7.5, -.05], [x, 8.2, -.05], .085, ink, 4, false, .06); } w.slab(a, z, 8.14, 8.3, -.2, .1, trim, { bevel: .03 }); }
    }
    tiles(w, x0 + .02, x1 - .02, [-.35, 7.75 + b * .1], [-3, 9.7 + b * .35], TILE, 5 + b, 2, .2);
    w.uneven = 0; w.skin = null;
    // The gate was drawn half way and has rusted there; of the boards next door three are out.
    if (!b) gate(w, g0, g0 + 2.05, .24, 2.92, -.1, GATE, .15); else { boards(w, g0, g1, .22, 2.9, -.08, faded(INK.timber, .5), [4, 5, 11]); nailed(w, { x0: g0 + .4, x1: g0 + 1.9, y0: .9, y1: 2.5 }, 0, 2); }
    // The shutters: one has come off its upper hinge, one is gone, one window is nailed up.
    const [l, r] = win, y = 4.17, high = 2.4, leaf = (o: Hole, side: 1 | -1, turn: number, more: Partial<Leaf> = {}): void => shutter(h, [side > 0 ? o.x0 : o.x1, y, .03], .585, high, side, turn, { ink: bay.leaf, ...more });
    if (!b) { leaf(l, 1, .05, { gaps: .16 }); shutter(h, [l.x1 + .1, y - .1, .16], .585, high, -1, .35, { ink: bay.leaf, gaps: .2, tilt: .3 }); leaf(r, 1, .03, { gaps: .1 }); nailed(w, { ...r, x0: r.x0 + .35, y1: 6.4 }, .1, 4); }
    else { leaf(l, 1, 2.75, { gaps: .1 }); leaf(r, 1, .02, { gaps: .24 }); leaf(r, -1, 1.1, { gaps: .12 }); }
  });
  w.uneven = .1; w.skin = plaster(8, 7.6); flanks(w, -4.25, 4.2, 7.6, 3, bays[0].ink);
  w.face([[-4.24, 7.6, -.3], [-4.24, 9.75, -3], [-4.24, 7.6, -3]].reverse() as unknown as P3[], INK.concrete); w.face([[4.19, 7.6, -.3], [4.19, 7.6, -3], [4.19, 10.05, -3]], INK.concrete);
  w.uneven = 0; w.skin = null; aerial(w, 2.9, 9.5, -2.6, 1.75, .5);
  wild(h, -3.6, 4.13, .8, .42); wild(h, 2.9, 4.13, .8, .36); wild(h, -1.2, 7.5, .3, .4);
  for (const [i, [x, y, d]] of ([[-3.2, 4.05, 1.7], [-2.75, 4.05, 2.5], [2.3, 4.05, 1.5], [4, 8.2, 3.3], [3.7, 8.2, 2.1]] as P3[]).entries()) creeper(green, [x, y, y > 5 ? .36 : 1], d, i * 2.3 + 6, mix(INK.leafDark, INK.leaf, .5), .21);
  return h.model(crooked(.6));
}


/** Slats of glass or wood in a window; some have dropped out. */
function louvres(w: Works, x0: number, x1: number, y0: number, y1: number, z: number, ink: Ink, count: number): void {
  const step = (y1 - y0) / count; for (let i = 0; i < count; i++) if (w.dice.next() > .24) { const slip = w.dice.next() < .14 ? w.dice.range(.03, .09) : 0; w.face([[x0, y0 + step * i - slip, z + .05], [x1, y0 + step * i, z + .05], [x1, y0 + step * (i + .86), z], [x0, y0 + step * (i + .86) - slip, z]], ink, [1.1, 1.1, .5, .5]); }
}
/** Pierced blocks: a screen that lets the air through a stair. Each is a square with a lozenge cut out of it. */
function pierced(w: Works, x0: number, x1: number, y0: number, y1: number, z: number, side: number, ink: Ink): void {
  const nx = Math.round((x1 - x0) / side), ny = Math.round((y1 - y0) / side), a = (x1 - x0) / nx, b = (y1 - y0) / ny, skin = w.skin;
  w.skin = null; w.face([[x0, y0, z - .2], [x1, y0, z - .2], [x1, y1, z - .2], [x0, y1, z - .2]], DARK); w.skin = skin;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const [l, d] = [x0 + a * i, y0 + b * j], [r, u, mx, my] = [l + a, d + b, l + a / 2, d + b / 2], tone = w.dice.range(.82, 1.12); if (w.dice.next() < .04) continue;
    w.face([[l, d, z], [mx, d, z], [l, my, z]], ink, tone); w.face([[mx, d, z], [r, d, z], [r, my, z]], ink, tone); w.face([[r, my, z], [r, u, z], [mx, u, z]], ink, tone * 1.06); w.face([[mx, u, z], [l, u, z], [l, my, z]], ink, tone * 1.06);
  }
  for (let i = 0; i <= nx; i++) w.slab(x0 + a * i - .028, x0 + a * i + .028, y0, y1, z, z + .03, ink, { skip: 'budlr', tone: 1.12 }); for (let j = 0; j <= ny; j++) w.slab(x0, x1, y0 + b * j - .028, y0 + b * j + .028, z, z + .026, ink, { skip: 'budlr', tone: 1.12 });
}
/** Where the current came in: a bracket with three white insulators, and its two thin wires along the wall to `x1`. */
function current(w: Works, x: number, y: number, z: number, x1: number): void {
  const skin = w.skin; w.skin = null; w.bar([x, y - .22, z], [x, y - .16, z + .34], .022, INK.ironDark, 3); w.bar([x, y - .2, z + .3], [x, y + .3, z + .3], .024, INK.ironDark, 4);
  for (const k of [0, .13, .26]) w.round(.035, .05, .075, 6, '#d5d3c6', x, y + k, z + .34, { open: false });
  for (const k of [0, .13]) for (let i = 0; i < 4; i++) { const at = (t: number): P3 => [lerp(x, x1, t), y + k - .28 * Math.sin(Math.PI * t) - .1 * t, lerp(z + .37, z + .04, t)]; w.bar(at(i / 4), at((i + 1) / 4), .0125, INK.rubber, 3); }
  w.skin = skin;
}
/** 1: the newest. Concrete fins against the sun, balconies with rounded ends, pierced blocks, a tank on a flat roof; damp has gone through all of it. */
function modernPair(): GroveModel {
  const dice = new Dice(1962), h = new Piece(dice), { solid: w } = h, L = -4.25, R = 4.25, M = -.65;
  const stone = faded(INK.concrete, .4), pale = faded(INK.cream, .55), tileBlue = faded(INK.plasterBlue, .6), door = faded(INK.shutterBlue, .45);
  w.uneven = .08; w.skin = plaster(4.4, 10.3, 1.5);
  const g: Hole[] = [{ x0: L + .32, x1: M - .3, y0: .2, y1: 2.95, deep: .5 }, { x0: M + .4, x1: R - .4, y0: .2, y1: 2.95, deep: .5 }];
  wall(w, { x0: L, x1: R, y0: 0, y1: 3.75, ink: stone, holes: g, step: .8, shown: .7, bare: (x, y) => .3 + noise3(x * .8 + 3, y * .8, 6) + smooth((y - 1.5) / 2) * .3 });
  for (const o of g) runs(w, o.x0 + .1, o.x1 - .1, 3.5, 0, 6, stone, .42);
  for (const [a, b] of [[L, L + .3], [M - .28, M + .38], [R - .38, R]]) { w.slab(a, b, 0, .55, 0, .13, INK.concrete, { bevel: .03, tone: .82 }); runs(w, a, b, 3.45, 0, 2, stone, 1.4); }
  // A thin roof over the pavement, tilted up, as the time liked it.
  w.drawn([[0, 3.42], [1.32, 3.8], [1.36, 3.98], [0, 3.7]], L - .12, R + .12, pale, { cut: 5, open: [3], tones: [.8, 1.12, 1] });
  for (const x of [L + .1, M, R - .12]) w.drawn([[0, 2.98], [.12, 3], [1.1, 3.7], [0, 3.42]], x - .07, x + .07, pale, { open: [2, 3], tones: [1, .9] });
  // The bay of the fins: seven blades from the canopy to the roof, tall windows behind them.
  w.skin = plaster(6.1, 10.2);
  for (const [y0, y1] of [[3.9, 5.05], [6.95, 7.95]]) w.slab(L, M, y0, y1, -.5, -.42, tileBlue, { skip: 'blrud', cut: 5 });
  for (const [y0, y1] of [[5.05, 6.95], [7.95, 10.1]]) { w.skin = null; w.slab(L, M, y0, y1, -.5, -.47, DARK, { skip: 'blrud' }); w.skin = plaster(6.1, 10.2); w.slab(L, M, y0, y0 + .08, -.5, -.36, pale, { skip: 'blr' }); }
  const fins = 7, pitch = (M - L - .3) / fins; w.skin = plaster(7.7, 10.1, 1.5);
  // (one of the blades has broken off half way up)
  for (let i = 0; i <= fins; i++) { const end = i === 0 || i === fins, x = L + .15 + pitch * i, t = end ? .15 : .058, out = end ? .34 : .2; for (let k = i === 3 ? 1 : 0; k < 3; k++) w.slab(x - t, x + t, lerp(3.9, 10.1, k / 3), lerp(3.9, 10.1, (k + 1) / 3), -.48, out, end ? stone : pale, { skip: 'bud' }); }
  w.slab(L + .3, M - .3, 6.86, 7.04, -.45, .1, pale, { skip: 'blr' });
  for (let i = 0; i < fins; i++) { const a = L + .15 + pitch * i + .06, b = a + pitch - .12; w.skin = null; louvres(w, a, b, 5.15, 6.8, -.45, '#4c5c5e', 9); if (i % 2) louvres(w, a, b, 8.05, 9.9, -.45, '#4c5c5e', 9); }
  // The stair, behind pierced blocks.
  w.skin = plaster(9.2, 10.2, 1.5); const S = M + 1.36;
  w.slab(M - .01, M + .15, 3.7, 10.15, -.6, .17, stone, { skip: 'bud' }); pierced(w, M + .14, S - .08, 4.05, 10.05, .14, .3, stone); w.slab(S - .1, S + .06, 3.9, 10.15, -.6, .24, pale, { skip: 'bud' });
  for (const [y0, y1] of [[3.7, 7.05], [7.05, 10.1]]) w.face([[R, y0, 0], [R, y1, 0], [R, y1, -.62], [R, y0, -.62]], pale, .8);
  // Two balconies like the bridge of a ship.
  const plan: P2[] = [[S, .05], [S, .98], [lerp(S, R, .5), .98], [R - .55, .98], [R - .22, .87], [R - .03, .62], [R + .04, .25], [R + .04, -.6]], inner = plan.map(([x, z]) => [x + (x > R - .6 ? -.1 : x < S + .1 ? .1 : 0), z > .8 ? z - .1 : z] as const);
  for (const [f, y] of [3.98, 7.05].entries()) {
    w.skin = plaster(3 + f, 10.4); w.uneven = .05;
    const holes: Hole[] = [{ x0: S + .3, x1: S + 1.5, y0: y + .04, y1: y + 2.35, deep: .25 }, { x0: S + 1.85, x1: S + 3.1, y0: y + .95, y1: y + 2.35, deep: .22 }];
    wall(w, { x0: S + .04, x1: R, y0: y, y1: y + 3.07, z: -.6, ink: f ? stone : tileBlue, holes, step: 1.1 });
    w.face([...plan].reverse().map(([x, z]) => [x, y + .02, z] as const).concat([[S, y + .02, -.6]]), stone, .8);
    w.face([...plan.map(([x, z]) => [x, y - .2, z] as const), [S, y - .2, -.6]], pale, .55);
    for (let i = 0; i < plan.length - 1; i++) {
      const [a, b] = [plan[i], plan[i + 1]], [c, d] = [inner[i], inner[i + 1]], up = y + .5;
      w.face([[a[0], y - .2, a[1]], [b[0], y - .2, b[1]], [b[0], y + .02, b[1]], [a[0], y + .02, a[1]]], pale, .92); w.face([[a[0], y + .02, a[1]], [b[0], y + .02, b[1]], [b[0], up, b[1]], [a[0], up, a[1]]], f ? tileBlue : pale, [.9, .9, 1.1, 1.1]);
      w.face([[a[0], up, a[1]], [b[0], up, b[1]], [d[0], up, d[1]], [c[0], up, c[1]]], pale, 1.12); w.face([[d[0], y, d[1]], [c[0], y, c[1]], [c[0], up, c[1]], [d[0], up, d[1]]], pale, .7);
      w.skin = null; w.bar([a[0], y + .94, a[1] - .05], [b[0], y + .94, b[1] - .05], .034, INK.ironDark, 4); w.bar([b[0] - .03, up, b[1] - .05], [b[0] - .03, y + .94, b[1] - .05], .022, INK.ironDark, 3); w.skin = plaster(3 + f, 10.4);
    }
    runs(w, S + .2, R - .7, y + .49, .995, 7, f ? tileBlue : pale, .5);
    w.uneven = 0; w.skin = null; const [o, q] = holes; louvres(w, q.x0, q.x1, q.y0 + .05, q.y1, -.78, '#55686a', 7); w.bar([(q.x0 + q.x1) / 2, q.y0, -.7], [(q.x0 + q.x1) / 2, q.y1, -.7], .04, pale, 4);
    if (f) { shutter(h, [o.x0, o.y0, -.58], .6, 2.28, 1, .06, { ink: door, gaps: .16 }); shutter(h, [o.x1 + .04, o.y0 - .02, -.5], .6, 2.28, -1, 1.1, { ink: door, gaps: .1, tilt: .16 }); }
    else { shutter(h, [o.x0, o.y0, -.58], .6, 2.28, 1, .04, { ink: door, gaps: .2 }); nailed(w, { ...o, x0: o.x0 + .2 }, -.5, 4); }
  }
  // The roof slab flies out over all of it; behind stand the tank and the aerial.
  w.skin = plaster(5, 10.7); w.slab(L - .22, R + .22, 10.1, 10.34, -3, 1.02, pale, { skip: 'b', bevel: .05, cut: 5 }); w.skin = plaster(12, 9.6); flanks(w, L, R, 10.1, 3, stone);
  w.skin = iron(4, .5); for (const [x, z] of [[1.7, -.9], [2.9, -.9], [1.7, -2.1], [2.9, -2.1]]) w.bar([x, 10.3, z], [x, 10.6, z], .06, INK.concrete, 4);
  w.round(.82, .8, .72, 10, mix(INK.ironPale, INK.concrete, .5), 2.3, 10.95, -1.5); w.round(.12, .87, .16, 10, mix(INK.ironPale, INK.concrete, .3), 2.3, 11.38, -1.5, { open: false }); w.round(.85, .85, .06, 10, INK.iron, 2.3, 10.82, -1.5); w.bar([3.15, 11, -1.4], [3.15, 10.3, -.6], .035, INK.iron, 3);
  w.skin = null; aerial(w, -2.6, 10.3, -1.4, 1.35, -.5);
  gate(w, g[0].x0 + 1.05, g[0].x1, .24, 2.92, -.1, GATE, .15);
  boards(w, g[1].x0, g[1].x1, .22, 2.92, -.08, faded(INK.timber, .55), [2, 3, 9]); nailed(w, { x0: g[1].x0 + .2, x1: g[1].x0 + 1.5, y0: 1.1, y1: 2.6 }, 0, 2);
  current(w, L + .16, 7.6, .34, M - .2);
  wild(h, S + .6, 4.46, .92, .44); wild(h, R - .9, 7.52, .85, .46); wild(h, -3.4, 3.86, 1.1, .4);
  for (const [i, [x, y, z, d]] of ([[S + 2.5, 7.5, 1, 2.6], [S + 2.1, 7.5, 1, 1.6], [S + 1.1, 4.45, 1, 2], [-3.1, 10.2, 1, 3.4], [-2.7, 10.2, 1, 2.2]] as const).entries()) creeper(h.leaf, [x, y, z], d, i * 3.1 + 2, mix(INK.leafDark, INK.leaf, .5), .22);
  return h.model(crooked(2.2, .55));
}

/** Corrugated sheets side by side, each with its own rust and its own mind. From `back` (z, y) at the wall down to `front`. */
function corrugated(w: Works, x0: number, x1: number, front: P2, back: P2, ink: Ink, seed: number, { sheets = 4, pitch = .16, both = true, sag = .03 } = {}): void {
  const skin = w.skin, wide = (x1 - x0) / sheets, dx = front[0] - back[0], dy = front[1] - back[1], long = Math.hypot(dx, dy), up: P2 = [-dy / long * .032, dx / long * .032];
  for (let q = 0; q < sheets; q++) {
    const rusty = w.dice.next(), drop = w.dice.range(-sag, sag), more = w.dice.range(-.05, .07), n = Math.max(2, Math.round(wide / pitch)), a = x0 + wide * q, lean = w.dice.range(-.025, .025), tone = w.dice.range(.82, 1.12);
    w.skin = (p, c) => { c.lerp(RUST, clamp(rusty * .55 + .55 * noise3(p.x * 1.3 + seed, p.z * 1.6, q), 0, .85)); };
    const at = (i: number, k: number): P3 => { const x = a + wide * i / (n * 2) * 1.03, ridge = i % 2 ? 1 : -1, f = k ? 1 + more : 0; return [x + lean * f, back[1] + dy * f + up[1] * ridge + (q % 2 ? .02 : 0) + (k ? drop : 0), back[0] + dx * f + up[0] * ridge]; };
    for (let i = 0; i < n * 2; i++) { const face = [at(i, 1), at(i + 1, 1), at(i + 1, 0), at(i, 0)], t = i % 2 ? .84 : 1.1; w.face(face, ink, [t * tone, t * tone, t * tone * .8, t * tone * .8]); if (both) w.face([...face].reverse(), ink, tone * .5); }
  }
  w.skin = skin;
}
/** Planks lapped one over the next, or upright boards with laths over the joints: cut round the windows. */
function lapped(w: Works, x0: number, x1: number, y0: number, y1: number, z: number, holes: readonly Hole[], ink: Ink): void {
  const n = Math.round((y1 - y0) / .245), high = (y1 - y0) / n, { dice } = w;
  for (let i = 0; i < n; i++) {
    const a = y0 + high * i, b = a + high * 1.05, cuts = [x0, ...holes.filter(o => (a + b) / 2 > o.y0 && (a + b) / 2 < o.y1).flatMap(o => [o.x0, o.x1]), x1];
    for (let k = 0; k < cuts.length; k += 2) { const from = cuts[k], to = cuts[k + 1], parts = to - from > 2.4 ? 2 : 1, half = lerp(from, to, dice.range(.35, .65)); for (let q = 0; q < parts; q++) { const l = parts > 1 && q ? half : from, r = parts > 1 && !q ? half - .012 : to, t = dice.range(.74, 1.2), s = dice.range(-.014, .014); w.face([[l, a + s, z + .05], [r, a - s, z + .05], [r, b, z + .004], [l, b, z + .004]], ink, [t * 1.12, t * 1.12, t * .62, t * .62]); w.face([[l, a + s, z], [r, a - s, z], [r, a - s, z + .05], [l, a + s, z + .05]], ink, .35); } }
  }
}
function boarded(w: Works, x0: number, x1: number, y0: number, y1: number, z: number, holes: readonly Hole[], ink: Ink): void {
  const n = Math.round((x1 - x0) / .27), wide = (x1 - x0) / n, { dice } = w;
  for (let i = 0; i < n; i++) {
    const a = x0 + wide * i, b = a + wide, o = holes.find(q => (a + b) / 2 > q.x0 && (a + b) / 2 < q.x1), t = dice.range(.78, 1.15);
    for (const [l, u] of o ? [[y0, o.y0], [o.y1, y1]] : [[y0, lerp(y0, y1, .5)], [lerp(y0, y1, .5), y1]]) w.face([[a, l, z], [b, l, z], [b, u, z], [a, u, z]], ink, t);
    if (!o || Math.abs(a - o.x0) < .1) for (const [k, s] of [[-.03, .9], [.03, 1.15]] as const) w.face(k < 0 ? [[a - .034, y0, z], [a, y0, z + .035], [a, y1, z + .035], [a - .034, y1, z]] : [[a, y0, z + .035], [a + .034, y0, z], [a + .034, y1, z], [a, y1, z + .035]], ink, s * t);
  }
}
/** 2: the plain kind. Two storeys, the upper one of planks, a long roof over it and iron over the pavement, a sheet of either hanging loose. */
function timberPair(): GroveModel {
  const dice = new Dice(1948), h = new Piece(dice), { solid: w } = h, L = -4.2, R = 4.2;
  const cream = faded(INK.cream, .6), blue = faded(INK.plasterBlue, .65), brown = mix(faded(INK.timber, .4), INK.timberDark, .35), grey = faded(mix(INK.plasterBlue, INK.timberPale, .5), .5), beam = INK.timberDark;
  const g: Hole[] = [{ x0: -3.8, x1: -.4, y0: .2, y1: 2.85, deep: .45 }, { x0: .45, x1: 3.8, y0: .2, y1: 2.85, deep: .5 }];
  w.uneven = .12;
  for (const b of [0, 1]) { w.skin = plaster(2.2 + b * 3, 3.7, 1.1); wall(w, { x0: b ? 0 : L, x1: b ? R : 0, y0: 0, y1: 3.42, ink: b ? blue : cream, holes: [g[b]], step: .72, shown: .7, bare: (x, y) => .1 + noise3(x * .75 + b * 7, y * .7, 9) + smooth((y - 1.2) / 1.6) * .3 }); }
  for (const [a, b, ink] of [[L, -3.85, cream], [-.36, -.02, cream], [.04, .42, blue], [3.84, R, blue]] as const) runs(w, a, b, 3.1, 0, 2, ink, 1.5);
  w.uneven = 0; w.skin = wood(2);
  // The upper storey stands a hand further out, on the ends of its beams.
  w.slab(L - .05, R + .05, 3.4, 3.64, -.1, .2, beam, { bevel: .03, cut: 4 }); for (let i = 0; i < 9; i++) w.slab(L + .28 + i * .97, L + .46 + i * .97, 3.24, 3.42, 0, .3, beam, { bevel: .02, tone: 1.15 });
  const wa: Hole[] = [{ x0: -3.62, x1: -2.46, y0: 4.32, y1: 5.72, deep: .3 }, { x0: -1.74, x1: -.58, y0: 4.32, y1: 5.72, deep: .3 }], wb: Hole[] = [{ x0: .92, x1: 3.3, y0: 4.28, y1: 5.66, deep: .5 }], Z = .13;
  const weather: Skin = (p, c) => { c.multiplyScalar(1 + .26 * noise3(p.x * 1.6, p.y * 1.1, 3)); c.lerp(MOULD, .55 * smooth((fbm(p.x * .7 + 5, p.y * .6, 2) + .06) / .4)); c.lerp(MOULD, .5 * (1 - smooth((p.y - 3.6) / .6))); };
  w.skin = null; wall(w, { x0: L, x1: 0, y0: 3.62, y1: 6.5, z: Z, ink: mix(beam, '#000000', .4), holes: wa, step: 3 }); w.skin = weather; lapped(w, L, -.06, 3.62, 6.5, Z + .004, wa, brown);
  w.skin = (p, c) => { if (noise3(p.x * 1.9 + 3, p.y * 1.3, 8) > .1) c.lerp(_d.set(INK.timberDark), .55); weather(p, c, _n); }; boarded(w, .06, R, 3.62, 6.5, Z, wb, grey);
  w.skin = wood(7); for (const x of [L, 0, R]) w.slab(x - .1, x + .1, 3.6, 6.55, 0, Z + .1, beam, { skip: 'bud', bevel: .02, tone: 1.1 });
  opening(w, wb[0], Z, beam); for (const o of [...wa, ...wb]) { surround(w, o, Z, mix(beam, INK.timber, .5), .1); }
  // Two pairs of louvred leaves, one of them nailed over; and a flap that has let go at one end and hangs before a black room.
  const leaf = (o: Hole, side: 1 | -1, turn: number, more: Partial<Leaf> = {}): void => shutter(h, [side > 0 ? o.x0 : o.x1, o.y0 + .02, Z + .06], .57, 1.36, side, turn, { ink: faded(INK.shutterGreen, .4), ...more });
  leaf(wa[0], 1, .05, { gaps: .2 }); nailed(w, { ...wa[0], x0: wa[0].x0 + .3 }, Z + .12, 3); shutter(h, [wa[1].x0 - .02, wa[1].y0 - .16, Z + .12], .57, 1.36, 1, .4, { ink: faded(INK.shutterGreen, .4), gaps: .16, tilt: -.3 }); leaf(wa[1], -1, 1.6, { gaps: .24 });
  const flap = wb[0]; w.skin = weather;
  for (let i = 0; i < 9; i++) if (i !== 6) { const a = (flap.x1 - flap.x0) * i / 9; w.at(flap.x0 + .02, flap.y1 + .02, Z + .1, 0, -.12, -.2).slab(a + .008, a + (flap.x1 - flap.x0) / 9 - .008, -1.38 + dice.range(0, .05), 0, -.03, .012 + dice.range(0, .015), mix(grey, INK.timber, dice.next() * .6), { skip: 'u', tone: dice.range(.75, 1.1) }); }
  for (const y of [-.2, -1.15]) w.slab(0, flap.x1 - flap.x0, y - .05, y + .05, .02, .05, beam, { skip: 'b' }); w.home(); w.skin = null;
  for (const x of [flap.x0 + .8, flap.x1 - .8]) w.bar([x, flap.y0, -.05], [x, flap.y1, -.05], .032, beam, 4);
  // Tiles over one house, iron over the other; the rafters stand out under both.
  const eave: P2 = [1.0, 6.34], ridge: P2 = [-2.95, 8.72];
  w.skin = null; w.face([[L - .12, ridge[1] - .1, ridge[0]], [R + .12, ridge[1] - .1, ridge[0]], [R + .12, eave[1] - .06, eave[0]], [L - .12, eave[1] - .06, eave[0]]], beam, .5);
  tiles(w, L - .15, .02, eave, ridge, TILE, 3, 2, .16); const under: P2 = [ridge[0], ridge[1] - .06], lip: P2 = [eave[0] + .05, eave[1] - .02]; corrugated(w, .04, 2.56, lip, under, INK.iron, 5, { sheets: 3, pitch: .2, both: false }); corrugated(w, 3.44, R + .15, lip, under, INK.iron, 9, { sheets: 1, pitch: .2, both: false });
  // (the fourth sheet has slid down askew and hangs over the edge)
  w.at(2.62, 0, .1, 0, 0, -.06); corrugated(w, 0, .84, [eave[0] + .62, eave[1] - .16], [ridge[0] + 1.5, ridge[1] - .9], INK.iron, 2, { sheets: 1, pitch: .2 }); w.home();
  w.skin = wood(4); for (let i = 0; i < 12; i++) { const x = L + .1 + i * .745; w.bar([x, eave[1] + .36, .1], [x, eave[1] - .06, eave[0] - .06], .055, beam, 4, true); } w.slab(L - .15, R + .15, eave[1] - .1, eave[1] + .02, eave[0] - .1, eave[0] - .03, beam, { cut: 2, tone: 1.2 });
  w.bar([L - .15, ridge[1] + .03, ridge[0]], [R + .15, ridge[1] + .03, ridge[0]], .11, TILE, 4, true);
  // The awning, on struts from the wall.
  corrugated(w, L + .05, -.1, [1.62, 2.66], [.02, 3.2], INK.iron, 2, { sheets: 4 }); corrugated(w, .02, R - 1.15, [1.5, 2.62], [.02, 3.16], INK.iron, 8, { sheets: 3 }); w.at(R - .62, 0, 0, 0, 0, .09); corrugated(w, -.46, .5, [.72, 1.5], [.05, 3.1], INK.iron, 4, { sheets: 1 }); w.home();
  w.bar([L + .05, 2.68, 1.42], [R - .1, 2.64, 1.38], .045, beam, 4, true); for (const x of [L + .12, -1.9, .06, 2, R - .12]) w.bar([x, 2.15, .02], [x, 2.66, 1.4], .034, beam, 4);
  boards(w, g[0].x0, g[0].x1, .22, 2.82, -.08, faded(INK.timber, .4), [1, 9, 10]); nailed(w, { x0: g[0].x0 + 1.4, x1: g[0].x1 - .2, y0: .8, y1: 2.2 }, 0, 2); gate(w, g[1].x0, g[1].x0 + 2.2, .24, 2.8, -.1, GATE, .15);
  current(w, .02, 5.95, Z + .1, 4.0); w.skin = null; aerial(w, 2.2, 8.4, -2.5, 1.5, -.35);
  wild(h, -.95, 4.3, .4, .34); wild(h, -2.6, 2.74, 1.1, .4); for (const [i, [x, d]] of ([[-3.95, 3.2], [-3.6, 1.9], [-.2, 2.4]] as P2[]).entries()) creeper(h.leaf, [x, 6.3, .95], d, i * 2.7 + 3, mix(INK.leafDark, INK.leaf, .5), .22);
  w.skin = plaster(9, 7); w.uneven = .1; flanks(w, L, R, 6.75, 2.95, cream, .61);
  return h.model(crooked(4.1, 1.15));
}

/** A creeper let down over a wall: a cord, and heart-shaped leaves on it, thick above and few below. */
function creeper(leaf: Works, from: P3, long: number, seed: number, ink: Ink, size = .24): void {
  const n = Math.max(4, Math.round(long / .2)), { dice } = leaf, on = (k: number): P3 => [from[0] + .55 * noise3(k * long * .5, seed) + .05 * Math.sin(k * long * 7), from[1] - long * k ** 1.25, from[2] + .05 + .04 * Math.sin(k * 9 + seed)], t = .014, cords = Math.ceil(n / 3);
  for (let i = 0; i < cords; i++) { const a = on(i / cords), b = on((i + 1) / cords); leaf.face([[b[0] - t, b[1], b[2]], [b[0] + t, b[1], b[2]], [a[0] + t, a[1], a[2]], [a[0] - t, a[1], a[2]]], INK.root, 1, .02); }
  for (let i = 0; i <= n; i++) {
    const k = i / n, p = on(k), s = size * dice.range(.6, 1.25) * (1.1 - .45 * k), w = (i % 2 ? 1 : -1) * dice.range(.1, 1.25), dx = Math.sin(w), dy = -Math.cos(w), out = dice.range(.15, .6), tone = dice.range(.65, 1.25), stir = .02 + .05 * k, at = (l: number, q: number, z: number): P3 => [p[0] + s * (dx * l - dy * q), p[1] + s * (dy * l + dx * q), p[2] + s * z];
    const tip = at(1.2, 0, out), rib = at(.12, 0, .1), e = [0, stir, stir, stir];
    leaf.face([rib, at(.05, -.42, out * .5 + .24), at(.55, -.44, out * .8 + .2), tip], ink, [tone * .7, tone, tone, tone * 1.1], e); leaf.face([rib, tip, at(.55, .44, out * .8 + .2), at(.05, .42, out * .5 + .24)], ink, [tone * .8, tone * 1.2, tone * 1.25, tone * 1.2], e);
  }
}
/** 3: the one that has given up. */
function ruinPair(): GroveModel {
  const dice = new Dice(1954), h = new Piece(dice), { solid: w, leaf } = h, L = -4.2, R = 4.2, ink = faded(INK.ochre, .78), trim = faded(INK.cream, .6), green = faded(INK.shutterGreen, .4);
  const top = (x: number): number => 9.05 - .75 * smooth((x + 1.2) / .9) - 1.75 * smooth((x - 1.5) / 1.1) + .34 * noise3(x * 1.4, 2.2) + .16 * noise3(x * 3.7, 5);
  const win = [-3.15, -1.15, 1.15, 3.1].map((x): Hole => ({ x0: x - .58, x1: x + .58, y0: 4.12, y1: 6.5, deep: .32 })), g: Hole[] = [{ x0: -3.8, x1: -.5, y0: .2, y1: 2.95, deep: .55 }, { x0: .5, x1: 3.75, y0: .2, y1: 2.95, deep: .55 }];
  w.uneven = .16; w.skin = plaster(3.3, 9, 1.3);
  wall(w, { x0: L, x1: R, y0: 0, y1: 9.5, ink, holes: [...g, ...win], step: .62, thick: .34, shown: .8, whole: (x, y) => top(x) - y, bare: (x, y) => .13 + 1.25 * noise3(x * .52 + 11, y * .42 + 3, 1) + .35 * noise3(x * 1.7, y * 1.7, 4) - .5 * smooth((y - top(x) + 1.1) / 1.1) });
  for (const o of win) { runs(w, o.x0, o.x1, 4.02, .0, 0, ink); surround(w, o, 0, trim, .11, false); }
  for (const x of [L, -.17, R - .34]) { w.slab(x, x + .34, 0, .62, 0, .14, INK.concrete, { bevel: .03, tone: .8 }); w.slab(x, x + .34, .6, 3.85, 0, .09, ink, { skip: 'bud', bevel: .03, tone: 1.05 }); runs(w, x + .02, x + .32, 3.8, .09, 3, ink, 1.6); }
  cornice(w, L, -.2, 3.82, 0, .22, .15, trim, 3); cornice(w, .9, R, 3.82, 0, .22, .15, trim, 3); cornice(w, L - .04, -1.55, 7.05, 0, .36, .34, trim, 3); cornice(w, .15, 1.35, 7.05, 0, .36, .34, trim, 1);
  w.slab(-3.3, -1.1, 3.14, 3.74, 0, .06, mix(INK.shutterBrown, INK.concrete, .3), { bevel: .02 });
  // One balcony has let go at its right end; of the other only the root is left, and its iron.
  for (const x of [L + .3, -2.1]) w.drawn([[0, 3.3], [.13, 3.34], [.22, 3.62], [.78, 3.9], [.78, 4], [0, 4]], x - .09, x + .09, trim, { open: [4, 5] });
  w.at(L + .1, 4.03, .02, .05, .1, -.215); w.skin = null; w.slab(0, 2.5, -.03, .12, 0, .95, trim, { skip: '', bevel: .03, cut: 2, tone: .85 }); w.slab(2.5, 3.85, -.01, .13, 0, .72, trim, { skip: '', bevel: .03, tone: .8, top: .8 });
  w.bar([2.4, .05, .9], [3.1, -.1, 1.05], .016, INK.rust, 3); w.bar([3.6, .05, .5], [4.2, -.3, .62], .016, INK.rust, 3);
  w.at(L + .1, 4.15, .02, .06, .3, -.24); railing(w, .06, 3.4, 0, 0, .86, .92, '#3a3f3e', { pitch: .2, lost: .28 }); w.home();
  w.skin = plaster(2, 9); w.slab(.35, 2.1, 3.98, 4.12, 0, .3, trim, { bevel: .03, cut: 2 }); w.slab(2.1, 3.9, 3.98, 4.12, 0, .16, trim, { bevel: .03 }); w.skin = null;
  for (let i = 0; i < 6; i++) { const x = .5 + i * .62; w.bar([x, 4.04, .1], [x + dice.range(-.1, .1), 4.02 - dice.range(-.05, .3), dice.range(.55, .95)], .016, INK.rust, 3); }
  // What is left of the shutters.
  const y = 4.14, leafOf = (o: Hole, side: 1 | -1, turn: number, more: Partial<Leaf>): void => shutter(h, [side > 0 ? o.x0 : o.x1, y, .05], .57, 2.3, side, turn, { ink: green, ...more });
  leafOf(win[0], 1, .35, { gaps: .15 }); leafOf(win[1], 1, .04, { gaps: .3 }); leafOf(win[1], -1, .12, { gaps: .2 }); shutter(h, [win[2].x1 + .1, 3.72, .12], .57, 2.3, -1, .25, { ink: mix(green, INK.timber, .4), gaps: .25, tilt: -.3 }); nailed(w, win[0], .1, 2); leafOf(win[3], 1, 2.5, { gaps: .35 });
  gate(w, g[0].x0, g[0].x0 + 1.75, .24, 2.92, -.1, GATE, .13); w.at(-1.05, .2, -.12, 0, .12, .16); gate(w, -.35, .3, .1, 2.6, 0, GATE, .09); w.home();
  boards(w, g[1].x0, g[1].x1, .22, 2.85, -.08, mix(INK.timber, INK.concrete, .35), [2, 3, 9, 10, 11]); w.at(2.62, .1, .42, .1, -.14, .22); w.skin = wood(3); w.slab(-.12, .12, 0, 2.5, -.03, .03, INK.timberDark, { skip: '' }); w.home();
  // The roof has come down; a few rafters, and on the broken corner a young fig that a bird planted.
  w.skin = wood(8, 5); for (const [i, x] of [.4, 1.3, 2.2, 3.1, 3.95].entries()) { const far = [1, .62, .9, .45, .8][i]; const y = Math.min(7.2, top(x) - .22); w.bar([x, y, -.16], [x + .06 * (i - 2), y + 2 * far, -.16 - 2.5 * far], .075, INK.timberDark, 4, true); } w.bar([.2, 8.36, -1.55], [2.5, 8.16, -1.6], .06, INK.timberDark, 4, true);
  w.skin = plaster(6, 9.5); w.face([[L, 6.3, -.34], [L, 6.3, 0], [L, top(L), 0], [L, top(L), -.34]], MORTAR); w.face([[R, 6.3, 0], [R, 6.3, -.34], [R, top(R), -.34], [R, top(R), 0]], MORTAR); w.skin = plaster(6, 7); flanks(w, L, R, 6.3, 3, ink); w.uneven = 0;
  const root: P3 = [3.3, top(3.3) - .15, .0], trunk: P3[] = [root, [3.42, root[1] + .55, .08], [3.3, root[1] + 1.05, .2], [3.5, root[1] + 1.5, .25]]; w.skin = null;
  for (let i = 0; i < 3; i++) w.bar(trunk[i], trunk[i + 1], .07 - i * .018, INK.barkPale, 4, i === 2, .055 - i * .018); w.bar(trunk[1], [2.85, root[1] + 1.1, .3], .035, INK.barkPale, 4, true, .02); for (const [dx, d] of [[-.35, .9], [.12, 1.5], [.4, .8]]) w.bar([root[0], root[1] + .1, .06], [root[0] + dx, root[1] - d, .06], .045, INK.root, 4, false, .02);
  for (const [at, n, s] of [[trunk[3], 9, .5], [[2.85, root[1] + 1.1, .3], 7, .42], [trunk[2], 5, .4]] as [P3, number, number][]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + dice.range(-.4, .4), up = dice.range(-.1, .9); blade(leaf, at, [Math.cos(a), up, Math.sin(a) * .8 + .2], s * dice.range(.8, 1.25), s * .27, s * .4, mix(INK.leafDark, INK.leafLight, dice.next() * .7), .07, 2); }
  for (const [i, [x, d]] of ([[2.2, 3.6], [2.65, 5.2], [2.9, 2.6], [3.85, 4.6], [4.05, 3], [1.7, 2.1], [.6, 1.6], [-2.35, 2.2], [-2.1, 3.4], [-4, 2.7], [-3.8, 1.5]] as P2[]).entries()) creeper(leaf, [x, top(x) + .05, .1], d, i * 3.7 + 1, mix(INK.leafDark, INK.leaf, .3 + dice.next() * .6), .23);
  // Plaster and brick at its foot.
  w.surface(7, 2, (u, v) => [lerp(-.6, 3.4, u), .34 * Math.sin(Math.PI * clamp(u, .02, .98)) * (.4 + .6 * v) * (1 + .5 * noise3(u * 5, v * 3)) + v * .12, lerp(1.0, .04, v)], mix(INK.concrete, INK.mud, .5), { round: false, tone: (u, v) => .75 + .4 * noise3(u * 9, v * 6) });
  for (let i = 0; i < 11; i++) { const x = dice.range(-.7, 3.4), s = dice.range(.12, .32); w.at(x, .16 + .26 * Math.sin(Math.PI * clamp((x + .6) / 4, .05, .95)), dice.range(.25, .95), dice.next() * 3, dice.range(-.5, .5), dice.range(-.5, .5)).slab(-s, s, -s * .4, s * .4, -s * .6, s * .6, i % 3 ? i % 2 ? BRICK : trim : ink, { skip: 'd', tone: dice.range(.75, 1.1) }); } w.home();
  return h.model(crooked(5.3, 1.3));
}

/** The front of the big house, whoever it belonged to. The roof went years ago: one sees the night through its upper windows. */
function villa(): GroveModel {
  const dice = new Dice(1926), h = new Piece(dice), { solid: w, leaf } = h, L = -7, R = 7, ink = faded(INK.ochre, .74), trim = faded(INK.cream, .5), green = faded(INK.shutterGreen, .4), at = [-5.25, -2.65, 0, 2.65, 5.25];
  const top = (x: number): number => 7.86 + .5 * smooth(1 - Math.abs(x) / 1.9) - 1.5 * smooth((x - 3.4) / .8) - 1.35 * smooth((x - 5.2) / .9) - .55 * smooth((-5.7 - x) / .8) + .16 * noise3(x * 1.5, 7) + .12 * noise3(x * 4, 3);
  const below = at.map((x, i): Hole => ({ x0: x - (i === 2 ? 1.05 : .82), x1: x + (i === 2 ? 1.05 : .82), y0: .5, y1: i === 2 ? 3.6 : 3.45, arch: i === 2 ? 1.04 : .81, deep: .5, back: null })), above = at.map((x, i): Hole => i === 4 ? { x0: x - .57, x1: x + .57, y0: 4.62, y1: 8.6, deep: .5, back: null, broken: [top(x - .57), top(x + .57)] } : { x0: x - .57, x1: x + .57, y0: i === 2 ? 4.3 : 4.62, y1: 6.95, arch: .18, deep: .5, back: null });
  const old = plaster(5.7, 8.1, 1.5); w.uneven = .13;
  w.skin = (p, c, n) => { old(p, c, n); soil(c, MOULD, .8 * smooth((fbm(p.x * .62 + 3, p.y * .5 + 8, 2) + .22) / .5) * (.72 + .28 * noise3(p.x * 2.3, p.y * .4, 6))); };
  const off = (x: number, y: number): number => .3 + 1.1 * noise3(x * .47 + 4, y * .5 + 9, 5) + .3 * noise3(x * 1.5, y * 1.5, 4) - .6 * smooth((y - top(x) + .8) / .8) * smooth((x - 2.6) / 1.2);
  wall(w, { x0: L, x1: R, y0: 0, y1: 8.6, ink, holes: [...below, ...above], step: .82, thick: .5, shown: .7, whole: (x, y) => top(x) - y, bare: off });
  // Its ends: stubs of the side walls, stepped down where they broke.
  w.face([[L, 0, -.5], [L, 0, 0], [L, top(L), 0], [L, top(L), -.5]], ink, .85); w.face([[R, 0, 0], [R, 0, -.5], [R, top(R), -.5], [R, top(R), 0]], ink, .85);
  for (const [x, a, b] of [[L, L, L + .4], [R, R - .4, R]]) for (const [z0, z1, y] of [[-.95, -.5, x < 0 ? 5.6 : 3.7], [-1.35, -.95, x < 0 ? 3.4 : 1.9]]) w.slab(a, b, 0, y, z0, z1, mix(ink, INK.concrete, .3), { skip: 'd', tone: .85 });
  w.uneven = .05;
  // Plinth, piers, arches with their keystones, the two long mouldings.
  for (const [a, b] of [[L - .08, -1.75], [1.75, R + .08]]) w.slab(a, b, 0, .5, 0, .13, INK.concrete, { bevel: .04, cut: 4, tone: .85 });
  for (const x of [-6.72, -3.95, -1.4, 1.4, 3.95, 6.72]) { const up = Math.min(7.3, top(x) - .3); w.slab(x - .2, x + .2, .5, 3.85, 0, .13, trim, { skip: 'bud', bevel: .035 }); w.slab(x - .27, x + .27, 3.2, 3.42, 0, .2, trim, { bevel: .03 }); w.slab(x - .18, x + .18, 4.2, up, 0, .11, trim, { skip: 'bd', bevel: .035 }); runs(w, x - .17, x + .17, 3.8, .13, 2, trim, 1.7); runs(w, x - .16, x + .16, up, .11, 2, trim, 1.8); }
  for (const o of below) {
    const c = (o.x0 + o.x1) / 2, r = (o.x1 - o.x0) / 2, y = o.y1 - r, on = (i: number, q: number): P2 => [c - Math.cos(i / 8 * Math.PI) * q, y + Math.sin(i / 8 * Math.PI) * q];
    for (let i = 0; i < 8; i++) { const [a, b, d, e] = [on(i, r), on(i + 1, r), on(i + 1, r + .17), on(i, r + .17)]; w.face([[a[0], a[1], .06], [b[0], b[1], .06], [d[0], d[1], .06], [e[0], e[1], .06]], trim, i % 2 ? 1 : 1.1); w.face([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], .06], [a[0], a[1], .06]], trim, .6); }
    w.slab(c - .13, c + .13, o.y1 - .06, o.y1 + .34, 0, .16, trim, { skip: 'bu', bevel: .04 });
  }
  cornice(w, L - .05, R + .05, 3.84, 0, .32, .26, trim, 6); cornice(w, L - .02, 3.1, 7.16, 0, .34, .32, trim, 5);
  for (const o of above) if (o.x0 < 4) { surround(w, o, 0, trim, .13); w.slab(o.x0 - .22, o.x1 + .22, 7.0, 7.12, 0, .2, trim, { bevel: .04 }); runs(w, o.x0 - .15, o.x1 + .15, o.y0 - .12, 0, 4, ink, .4, off); }
  // The balcony over the door, three of its balusters gone.
  w.slab(-1.62, 1.62, 4.14, 4.3, 0, .62, trim, { bevel: .04, cut: 2 }); for (const x of [-1.2, 1.2]) w.drawn([[0, 3.5], [.14, 3.55], [.5, 4.0], [.5, 4.15], [0, 4.15]], x - .12, x + .12, trim, { open: [3, 4] });
  for (const x of [-1.5, 1.5]) w.slab(x - .1, x + .1, 4.3, 5.1, .4, .6, trim, { skip: 'd', bevel: .03 }); for (let i = 0; i < 9; i++) if (i !== 3 && i !== 4 && i !== 7) { const x = -1.2 + i * .3; w.bar([x, 4.3, .5], [x, 4.95, .5], .075, trim, 4, false, .05); } w.slab(-1.5, .1, 4.93, 5.06, .4, .6, trim, { skip: '', bevel: .02 });
  // Three steps, and an urn on one side of them.
  w.uneven = 0; for (let i = 0; i < 3; i++) w.slab(-1.62 + i * .06, 1.62 - i * .06, 0, .17 * (i + 1), -.3, 1.02 - i * .34, INK.stone, { skip: 'bd', bevel: .035, cut: 2, tone: .9 + i * .08 });
  for (const x of [-1.9, 1.9]) w.slab(x - .24, x + .24, 0, .66, 0, .95, trim, { skip: 'bd', bevel: .05, tone: .9 }); w.turned([[.16, 0], [.09, .1], [.27, .36], [.3, .5], [.24, .52], [0, .44]], 8, trim, -1.9, .66, .55);
  for (let i = 0; i < 6; i++) blade(leaf, [-1.9, 1.14, .55], [Math.cos(i * 1.05 + .3), .8, Math.sin(i * 1.05 + .3)], .5, .06, .3, INK.leafDry, .04, 2);
  // Shutters: those that still hang, and how.
  const lf = (i: number, side: 1 | -1, turn: number, more: Partial<Leaf> = {}): void => { const o = above[i]; shutter(h, [side > 0 ? o.x0 : o.x1, o.y0 + .03, .04], .56, o.y1 - o.y0 - .22, side, turn, { ink: green, ...more }); };
  lf(0, 1, 2.7, { gaps: .12 }); lf(0, -1, .5, { tilt: .12, gaps: .2 }); lf(1, 1, .06, { gaps: .1 }); lf(1, -1, .35, { gaps: .25 }); lf(2, -1, 2.5, { gaps: .1 }); shutter(h, [above[3].x0 - .05, 4.2, .14], .56, 2.1, 1, .3, { ink: green, gaps: .3, tilt: -.32 }); lf(3, -1, 1.7, { gaps: .15 });
  // Two of the arches are nailed up, from outside.
  nailed(w, { ...below[1], y0: .7, y1: 3 }, .02, 5); nailed(w, { ...below[3], y0: .9, y1: 2.6 }, .02, 3);
  for (const [i, [x, d]] of ([[-6.7, 3.6], [-6.3, 2.2], [-1.5, 2.4], [-1.1, 1.5], [3.5, 2.6], [4.9, 3.4], [5.9, 4.2], [6.5, 2.8]] as P2[]).entries()) creeper(leaf, [x, top(x) + .05, .12], d, i * 2.9 + 4, mix(INK.leafDark, INK.leaf, .3 + .5 * dice.next()), .28);
  return h.model(crooked(3.7, 1));
}

// ------------------------------------------------------------------------------------------------------------ the hall
/** A young tree that a bird planted in what was left of a roof or a wall: `at` its root, `s` its height. */
function seedling({ solid: w, leaf, dice }: Piece, [x, y, z]: P3, s: number, tufts: number): void {
  const skin = w.skin, bend = (k: number): P3 => [x + s * (.1 * Math.sin(k * 3.4) + .08 * k), y + s * k, z + s * .16 * k * k]; w.skin = null;
  for (let i = 0; i < 4; i++) w.bar(bend(i / 4), bend((i + 1) / 4), s * lerp(.034, .012, i / 4), INK.barkPale, 5, i === 3, s * lerp(.034, .012, (i + 1) / 4));
  for (let i = 0; i < tufts; i++) {
    const k = lerp(.42, 1, i / (tufts - 1)), from = bend(k), a = i * 2.4 + .7, out = i === tufts - 1 ? 0 : s * dice.range(.16, .3) * (1.35 - k * .6), to: P3 = [from[0] + Math.cos(a) * out, from[1] + s * .09, from[2] + Math.sin(a) * out]; if (out) w.bar(from, to, s * .011, INK.barkPale, 3, false, s * .005);
    for (let j = 0; j < 8; j++) { const b = j * .785 + i, up = dice.range(-.2, .9); blade(leaf, to, [Math.cos(b), up, Math.sin(b)], s * dice.range(.12, .19), s * .044, s * .06, mix(INK.leafDark, INK.leafLight, dice.next() * .6), .07, 2); }
  }
  w.skin = skin;
}
/** THE HALL. An assembly room, a bath house, a small station: whoever knew has gone. One long room under a straight ridge, a porch
 * along its front on square pillars, and over the middle door a clock that has only one hand left. The porch has come down at one end,
 * a tree has grown out through the roof at the other. But nothing here is mined, somebody has left a lantern by the door, and behind the face
 * of the clock there is still a little light: from far down the road that is how he knows the place. */
function hall(): GroveModel {
  const dice = new Dice(1907), h = new Piece(dice), { solid: w, leaf, glow } = h, FLOOR = .62, L = -6.15, R = 6.15, F = .5, BACK = -3.2, EAVE = 4.72, ink = faded(INK.cream, .62), trim = faded(INK.stone, .3), beam = INK.timberDark, wall0 = plaster(4.6, 5, 1.4);
  // The floor it stands on, faced with cut stone, and four steps up to it: one stone of either has sunk.
  const mossy: Skin = (p, c, n) => { c.multiplyScalar(1 + .2 * noise3(p.x * 1.3, p.y * 3, p.z * 1.3)); soil(c, MOSS, .62 * smooth((fbm(p.x * .7 + 2, p.y * 2, p.z * .8) + (n.y > .5 ? .02 : .3)) / .34)); c.multiplyScalar(1 - .45 * (1 - smooth(p.y / .4))); };
  w.skin = mossy; w.slab(-6.45, 6.45, -.05, .46, BACK, 2.3, INK.stoneDark, { skip: 'bd', cut: 6 }); w.slab(-6.45, 6.45, .45, FLOOR - .02, BACK, 2.1, INK.stoneDark, { skip: 'bdlr', cut: 7 });
  for (let i = 0; i < 6; i++) w.at(-5.375 + i * 2.15, FLOOR - (i === 4 ? .07 : 0), 2.1, 0, i === 4 ? .06 : 0, i === 4 ? -.03 : dice.range(-.006, .006)).slab(-1.065, 1.065, -.17, 0, -.31, .32, trim, { skip: 'bd', bevel: .03, tone: dice.range(.85, 1.05) });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) w.at(s * 1.18, FLOOR - .155 * i - .15 - (i === 2 && s < 0 ? .05 : 0), 2.42 + i * .31, 0, 0, i === 2 && s < 0 ? .035 : 0).slab(-1.17, 1.17, -.16, 0, -.1, .22, trim, { skip: 'bd', bevel: .03, tone: dice.range(.82, 1.05) });
  w.home(); for (const s of [-1, 1]) w.slab(s * 2.62 - .23, s * 2.62 + .23, 0, .5, 2.3, 3.55, INK.stoneDark, { skip: 'bd', bevel: .04 });
  // The front: three wide doors, and over them a row of small windows.
  const doors = [[-4.85, -2.95], [-1.25, 1.25], [2.95, 4.85]].map(([a, b]): Hole => ({ x0: a, x1: b, y0: FLOOR, y1: 2.78, deep: .34 })), tops = [-4.9, -2.7, 2.7, 4.9].map((x): Hole => ({ x0: x - .5, x1: x + .5, y0: 3.86, y1: 4.42, deep: .22 }));
  w.skin = wall0; w.uneven = .1; wall(w, { x0: L, x1: R, y0: FLOOR, y1: EAVE + .1, z: F, ink, holes: [...doors, ...tops], step: .95, shown: .7, bare: (x, y) => .12 + noise3(x * .5 + 5, y * .6 + 1, 7) + .3 * noise3(x * 1.7, y * 1.6, 2) + .2 * smooth((y - 1.4) / 1.6) });
  for (const o of tops) runs(w, o.x0, o.x1, o.y0 - .02, F, 3, ink, .5); runs(w, -1.2, 1.2, 3.9, F, 4, ink, .6);
  // Its two ends, gabled.
  for (const side of [-1, 1]) {
    const deep = F - BACK, a = side < 0 ? -deep : 0, b = side < 0 ? 0 : deep; w.at(side * R, 0, F, side * Math.PI / 2);
    wall(w, { x0: a, x1: b, y0: FLOOR, y1: EAVE, ink, step: 1.1, shown: .55, holes: [{ x0: (a + b) / 2 - .55, x1: (a + b) / 2 + .55, y0: 1.7, y1: 3.1, deep: .24 }], bare: (x, y) => .3 + noise3(x * .55 + side * 3, y * .5, 3) + .35 * noise3(x * 1.6, y * 1.3, side) });
    w.face([[a, EAVE, 0], [b, EAVE, 0], [(a + b) / 2, 6.62, 0]], ink); nailed(w, { x0: (a + b) / 2 - .55, x1: (a + b) / 2 + .55, y0: 1.8, y1: 3 }, .02, 4); w.skin = wall0;
  }
  w.home(); w.uneven = .05;
  // The face over the middle door, as high as the ridge, and the clock in it: the hand that is left hangs where it dropped to.
  w.slab(-1.5, 1.5, 3.9, 6.2, F - .5, F + .16, ink, { skip: 'bd', cut: 3 }); w.face([[-1.5, 6.2, F + .16], [1.5, 6.2, F + .16], [0, 6.95, F + .16]], ink);
  for (const s of [-1, 1]) w.at(s * .82, 6.6, F, 0, 0, s * -.464).slab(-.96, .96, -.03, .09, -.5, .26, trim, { skip: 'b', bevel: .02 }).home(); w.slab(-1.62, 1.62, 3.82, 3.96, F, F + .26, trim, { bevel: .03, cut: 2 });
  w.skin = null; w.uneven = 0; const dial = (q: number, r0: number, z0: number, r1: number, z1: number, k: Ink | readonly Ink[], tone = 1, on: Works = w): void => { const a = q / 14 * Math.PI * 2, b = (q + 1) / 14 * Math.PI * 2, at = (t: number, u: number, z: number): P3 => [Math.cos(t) * u, 5.42 + Math.sin(t) * u, F + z]; on.face([at(a, r0, z0), at(b, r0, z0), at(b, r1, z1), at(a, r1, z1)], k, tone); };
  for (let q = 0; q < 14; q++) { dial(q, .82, .16, .8, .25, trim, .9); dial(q, .8, .25, .68, .25, INK.ironDark); dial(q, .68, .25, .66, .18, INK.ironDark, .7); if (q === 5 || q === 6) dial(q, .66, .165, .001, .165, DARK); else { const k = .6 + .4 * noise3(q * 1.3, 2); dial(q, .66, .18, .36, .18, [mix('#1d150b', '#4a3517', k), mix('#1d150b', '#4a3517', k), mix('#3a2a12', '#8a6630', k), mix('#3a2a12', '#8a6630', k)], 1, glow); dial(q, .36, .18, .001, .18, mix('#4a3517', '#a37a3c', k), 1, glow); } }
  w.bar([.02, 5.44, F + .21], [-.13, 4.9, F + .21], .032, INK.ironDark, 4, true, .012); w.round(.05, .05, .06, 7, INK.ironDark, 0, 5.42, F + .21, { open: false, rx: Math.PI / 2 });
  // Doors: the left nailed up, of the middle one leaf standing in and one gone, the right shut with a board out.
  w.skin = wood(5, FLOOR); for (const o of doors) { for (const x of [o.x0, o.x1]) w.slab(x - .06, x + .06, FLOOR, 2.86, F - .1, F + .07, beam, { skip: 'bd' }); w.slab(o.x0 - .12, o.x1 + .12, 2.78, 2.92, F - .1, F + .1, beam, { skip: 'b', bevel: .02 }); }
  nailed(w, doors[0], F + .02, 6); boards(w, doors[2].x0 + .08, doors[2].x1 - .08, FLOOR + .03, 2.74, F - .16, faded(INK.shutterGreen, .5), [2, 6]);
  shutter(h, [doors[1].x0 + .06, FLOOR + .02, F - .1], 1.1, 2.12, 1, -.55, { ink: faded(INK.shutterGreen, .5), gaps: .2 }); w.at(.75, FLOOR + .02, F + .75, .25, -1.45, 0).slab(-.52, .52, 0, 2.05, -.03, .03, faded(INK.shutterGreen, .5), { skip: 'b', tone: .8 }).home();
  for (const i of [0, 3]) nailed(w, tops[i], F + .02, 2);
  // The porch: pillars, a beam over them, a roof that leans against the wall. At its near end two posts have gone and it has come down.
  w.skin = plaster(8, 3, 1.3); w.uneven = .06; for (const [x, high] of [[-5.85, .95], [-1.98, 2.86], [1.98, 2.86], [5.85, 2.86]]) { w.slab(x - .28, x + .28, FLOOR, high, 1.77, 2.33, ink, { skip: 'bd', bevel: .04, cut: 1 }); w.slab(x - .28, x + .28, FLOOR, high, 1.77, 1.8, ink, { skip: 'fud' }); w.slab(x - .38, x + .38, FLOOR, FLOOR + .28, 1.68, 2.44, trim, { skip: 'bd', bevel: .05 }); if (high > 2) w.slab(x - .37, x + .37, 2.76, 2.92, 1.68, 2.42, trim, { skip: 'b', bevel: .03 }); else w.face([[x - .28, high, 1.77], [x - .28, high, 2.33], [x + .28, high + .2, 2.33], [x + .28, high + .2, 1.77]], BRICK); }
  w.uneven = 0; w.skin = wood(3, 1); w.slab(-2.5, 6.3, 2.92, 3.14, 1.9, 2.2, beam, { skip: '', cut: 3 }); for (const x of [-1.98, 1.98, 5.85]) w.slab(x - .09, x + .09, 2.94, 3.14, F, 2, beam, { skip: 'fb' });
  const lean: readonly [P2, P2] = [[2.78, 3.02], [F + .02, 3.72]]; tiles(w, -2.62, 6.42, ...lean, TILE, 5, 3, .1, (x, k) => x < -2 + .9 * noise3(k * 3, 4) || k > .5 && x > 3.3 && x < 4.4); w.skin = null; w.face([[-2.4, 3.66, F + .02], [6.4, 3.66, F + .02], [6.4, 2.94, 2.74], [-2.4, 2.94, 2.74]], beam, .5);
  w.skin = wood(6, 0); for (const [x, y, z] of [[-6.1, .72, 2.9], [-5.1, .7, 3.1], [-4.2, 1.5, 2.7], [-3.3, 2.5, 2.8]]) w.bar([x + .25, 3.7, F + .06], [x, y, z], .06, beam, 4, true); w.bar([-6.3, .74, 2.5], [-3, 2.66, 2.35], .085, beam, 4, true);
  w.at(-4.7, .98, 2.2, 0, .72, .5); tiles(w, -1.25, 1.1, [.9, 0], [-.7, .02], TILE, 9, 2, .34); w.home();
  // The great roof: straight from end to end. Toward the far end it has fallen in, and that is where the tree is.
  const ridge = 6.72, mid = (F + BACK) / 2, out: P2 = [F + .5, EAVE - .24], top: P2 = [mid, ridge], fallen = (x: number, k: number): boolean => Math.abs(x) < 1.62 && k < .85 || Math.abs(x - 3.5) < 1.25 * Math.sin(Math.PI * clamp(k * .9 + .02, 0, 1)) ** .5 * (1 + .25 * noise3(k * 7, 2));
  w.skin = null; w.face([[R + .4, EAVE - .3, BACK - .4], [L - .4, EAVE - .3, BACK - .4], [L - .4, ridge, mid], [R + .4, ridge, mid]], TILE, .4); w.face([[L, ridge - .1, mid], [L, EAVE - .1, BACK], [R, EAVE - .1, BACK], [R, ridge - .1, mid]], DARK);
  tiles(w, L - .4, R + .4, out, top, TILE, 11, 4, .07, fallen); w.skin = wood(8, 4); for (const x of [2.5, 3.15, 3.8, 4.5]) w.bar([x, ridge - .1, mid], x > 3 && x < 4 ? [x + .1, 5.7, -.55] : [x, out[1] - .02, out[0] - .1], .06, beam, 4, true);
  for (const s of [-1, 1]) for (const [a, b] of [[out, top], [[BACK - .4, EAVE - .3] as P2, top]]) w.bar([s * (R + .42), a[1] + .02, a[0]], [s * (R + .42), b[1] + .06, b[0]], .085, beam, 4, true); w.slab(L - .3, R + .3, out[1] - .14, out[1] - .02, out[0] - .16, out[0] - .06, beam, { cut: 4 });
  w.skin = iron(4, .4); w.bar([L - .45, ridge + .09, mid], [2.7, ridge + .09, mid], .13, TILE, 5, true); w.bar([4.3, ridge + .07, mid], [R + .45, ridge + .09, mid], .13, TILE, 5, true); w.skin = null;
  seedling(h, [3.4, 4.3, -.9], 4.6, 12);
  for (const [i, [x, y, z, d]] of ([[-5.9, 4.6, 1.02, 3.2], [-5.4, 4.6, 1.02, 2], [4.6, 3, 2.8, 1.9], [5.9, 3, 2.8, 2.3], [3.2, 4.6, 1.02, .9], [-1.4, 6.3, .72, 2.1], [1.95, 2.8, 2.4, 1.9]] as const).entries()) creeper(leaf, [x, y, z], d, i * 2.9 + 1, mix(INK.leafDark, INK.leaf, .3 + .5 * dice.next()), .24);
  wild(h, -2.62, .5, 3.1, .5); wild(h, .3, .3, 3.1, .3); wild(h, 4.2, FLOOR, 2.3, .4); wild(h, -5, FLOOR, 1.2, .5);
  // The lantern beside the middle door.
  hurricane(w, glow, 1.62, FLOOR, 1.35, .5); h.lamp([1.62, FLOOR + .3, 1.6], LAMPLIGHT, 3); h.lamp([0, 5.42, F + 1.1], '#c9974a', .8);
  return h.model(p => { p.y += .05 * noise3(p.x * .3, 1.7) * smooth((p.y - 1) / 3); });
}
/** What is left of its gateway: a tall pillar and a taller, a stump, a piece of wall, and one half of an iron gate that hangs on by its
 * lower hinge. Whoever left the lantern at the door has hung another here. */
function gateway(): GroveModel {
  const dice = new Dice(61), h = new Piece(dice), { solid: w, leaf, glow } = h, ink = faded(INK.cream, .62), trim = faded(INK.stone, .3), iron0 = '#3f3a36';
  const pier = (x: number, high: number, broken = false): void => {
    w.uneven = .1; w.skin = plaster(x + 9, high, 1.4); const a = x - .4, b = x + .4;
    for (const [cx, cz, turn] of [[x, .4, 0], [x, -.4, Math.PI], [b, 0, Math.PI / 2], [a, 0, -Math.PI / 2]]) { w.at(cx, 0, cz, turn); wall(w, { x0: -.4, x1: .4, y0: -.2, y1: high, ink, step: .6, shown: .8, bare: (p, y) => .22 + noise3(p * .9 + turn + x, y * .7, 5) - .8 * (broken ? smooth((y - high + .9) / .8) : 0) }); } w.home();
    w.uneven = .04; w.slab(x - .5, x + .5, -.1, .4, -.5, .5, trim, { skip: 'd', bevel: .05, tone: .85 }); w.slab(x - .5, x + .5, -.1, .4, -.5, -.45, trim, { skip: 'fd', tone: .85 });
    if (!broken) { w.slab(x - .5, x + .5, high - .04, high + .14, -.5, .5, trim, { skip: '', bevel: .04 }); w.skin = plaster(3, high + 1); for (let i = 0; i < 4; i++) { w.at(x, high + .14, 0, i * Math.PI / 2); w.face([[-.44, 0, .44], [.44, 0, .44], [0, .42, 0]], trim, [.9, .9, 1.1]); } w.home(); }
    else for (let i = 0; i < 4; i++) { w.at(x + dice.range(-.2, .2), high + .04 + .07 * i, dice.range(-.2, .2), dice.next() * 3, dice.range(-.2, .2), dice.range(-.2, .2)).slab(-.24, .24, -.08, .08, -.14, .14, i % 2 ? BRICK : ink, { skip: 'd' }); } w.home();
  };
  pier(-1.66, 3.75); pier(1.66, 3.35); pier(-3.9, 1.5, true);
  // The wall that ran on from either side of it.
  w.uneven = .1; w.skin = plaster(6, 1.5, 1.4); const low = (x: number): number => 1.42 - .7 * smooth((x - 2.9) / 1.5) + .16 * noise3(x * 2.2, 3); for (const s of [1, -1]) { w.at(0, 0, s * .16, s > 0 ? 0 : Math.PI); wall(w, { x0: s > 0 ? 2.05 : -4.6, x1: s > 0 ? 4.6 : -2.05, y0: -.2, y1: 1.6, ink, step: .5, thick: .32, shown: .7, whole: (x, y) => low(Math.abs(x)) - y, bare: (x, y) => .25 + noise3(x * .9, y * .9, s) - .6 * smooth((y - low(Math.abs(x)) + .5) / .5) }); } w.home();
  for (let i = 0; i < 7; i++) { const s = dice.range(.1, .22); w.at(dice.range(2.6, 4.9), s * .5, dice.range(.3, .9), dice.next() * 3, dice.range(-.4, .4), dice.range(-.4, .4)).slab(-s, s, -s * .5, s * .5, -s * .6, s * .6, i % 2 ? BRICK : ink, { skip: 'd' }); }
  // Half a gate: it has swung out, dropped, and dug its corner into the ground.
  w.uneven = 0; w.at(1.24, .1, .2, Math.PI - .5, .05, .12); w.skin = iron(3, .5); for (const y of [.12, 1.05, 2.1]) w.slab(0, 1.36, y - .03, y + .03, -.022, .022, iron0, { skip: '' }); for (const x of [.03, 1.33]) w.slab(x - .03, x + .03, 0, 2.2, -.028, .028, iron0, { skip: '' });
  for (let i = 1; i < 9; i++) if (i !== 6) { const x = i * .151, lost = i === 3 ? 1.05 : 2.32; w.bar([x, .1, 0], [x + (i === 7 ? .09 : 0), lost, i === 7 ? .1 : 0], .016, iron0, 4); if (i !== 3) w.bar([x + (i === 7 ? .09 : 0), lost, i === 7 ? .1 : 0], [x + (i === 7 ? .1 : 0), lost + .13, i === 7 ? .1 : 0], .03, iron0, 4, false, .003); } w.home();
  w.skin = null; for (const y of [.5, 2.2]) w.slab(1.2, 1.3, y, y + .09, .1, .3, iron0, { skip: 'r' });
  // An arm of iron on the taller pillar, and the lantern.
  w.bar([-1.28, 2.72, .1], [-.72, 2.86, .1], .026, iron0, 4, true); w.bar([-1.28, 2.42, .1], [-.86, 2.8, .1], .018, iron0, 3); hurricane(w, glow, -.76, 2.22, .1, .46); h.lamp([-.7, 2.42, .35], LAMPLIGHT, 3);
  for (const [i, [x, y, z, d]] of ([[-1.9, 3.8, .42, 2.9], [-1.4, 3.8, .42, 1.6], [1.9, 3.4, .42, 2.4], [-3.95, 1.6, .42, 1.3], [3, 1.4, .2, 1.1]] as const).entries()) creeper(leaf, [x, y, z], d, i * 2.3 + 4, mix(INK.leafDark, INK.leaf, .3 + .5 * dice.next()), .24);
  wild(h, -3.2, 0, .5, .7); wild(h, 2.5, 0, .5, .6); wild(h, -.3, 0, .2, .4);
  return h.model(crooked(2.4, .7));
}

// ------------------------------------------------------------------------------------------------------- light that burns on
function fluorescent({ solid: w, glow }: Piece, y: number, z: number, long: number, part = 1): void {
  const x = long / 2, tin = mix(INK.ironPale, INK.cream, .3); w.drawn([[z, y - .05], [z + .035, y - .05], [z + .06, y], [z + .035, y + .05], [z, y + .05]], -x, x, tin, { open: [4], tones: [.8, 1, 1.1, 1.1] });
  for (const s of [-1, 1]) w.slab(s * x - .03, s * x + .03, y - .065, y + .065, z, z + .13, tin, { skip: 'b' });
  if (part === 1) { const g = new THREE.CylinderGeometry(.024, .024, long - .06, 6, 1, true).rotateZ(Math.PI / 2); glow.add(g, '#e4f8ee', 0, y, z + .1); }
}
const COLD = '#d6f2e4';
/** 0: a tube that still burns, nobody knows on what. 1: what is left of all the others: a stump in one holder, its end in splinters. */
function tube(v: number): GroveModel {
  const h = new Piece(new Dice(300 + v)), { solid: w } = h; w.skin = iron(v * 3 + 1, v ? .7 : .5); fluorescent(h, 0, 0, 1.24, v ? 0 : 1);
  if (!v) { h.lamp([0, -.12, .5], COLD, 2.5); return h.model(); }
  w.skin = null; const g = new THREE.CylinderGeometry(.024, .024, .5, 7, 1, true), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) + [.02, .09, -.05, .05, .12, -.02, .07, .02][i % 8]); g.computeVertexNormals();
  w.at(-.31, -.012, .1, 0, 0, Math.PI / 2 - .04).add(g, '#b9c6bf').home(); w.bar([.57, 0, .1], [.5, -.02, .1], .012, INK.brass, 3);
  return h.model();
}

// ------------------------------------------------------------------------------------------------------ what stands about
function hurricane(w: Works, glow: Works, x: number, y: number, z: number, s = .45): void {
  const tin = mix(INK.ironPale, INK.brass, .25), k = s / .42; w.turned([[.1, 0], [.125, .03], [.12, .07], [.06, .105]].map(([r, h]) => [r * k, h * k] as const), 8, tin, x, y, z);
  w.turned([[.065, .27], [.1, .285], [.055, .34], [.06, .38], [0, .42]].map(([r, h]) => [r * k, h * k] as const), 8, tin, x, y, z);
  const glass = new THREE.LatheGeometry([[.052, .1], [.088, .17], [.075, .23], [.05, .275]].map(([r, h]) => new THREE.Vector2(r * k, h * k)), 8), p = glass.getAttribute('position'), c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) mix('#ffe7ae', '#e0862c', clamp(Math.abs(p.getY(i) / k - .175) / .1, 0, 1)).toArray(c, i * 3); glass.setAttribute('color', new THREE.BufferAttribute(c, 3)); glow.add(glass, '#fff', x, y, z);
  for (const q of [-1, 1]) { w.bar([x + q * .115 * k, y + .05 * k, z], [x + q * .13 * k, y + .2 * k, z], .011 * k, tin, 3); w.bar([x + q * .13 * k, y + .2 * k, z], [x + q * .07 * k, y + .33 * k, z], .011 * k, tin, 3); w.bar([x + q * .1 * k, y + .28 * k, z], [x, y + .56 * k, z], .008 * k, INK.ironDark, 3); }
}
/** 0: the one that still burns. 1: any other: it leans, its glass is out, and something has climbed it. */
function streetlamp(v: number): GroveModel {
  const h = new Piece(new Dice(61)), { solid: w, glow, leaf } = h, post = INK.concrete;
  w.skin = (p, c) => { contactDark(p, c); c.multiplyScalar(1 + .16 * noise3(p.x * 9, p.y * .9, 2)); c.lerp(MOULD, .35 * smooth((noise3(p.x * 7 + 1, p.y * .55, 5) - .1) / .5)); };
  w.slab(-.23, .23, -.3, .5, -.23, .23, post, { skip: 'bd', bevel: .05 }); w.slab(-.23, .23, -.3, .5, -.23, -.1, post, { skip: 'fd' });
  for (const [a, b, r, q] of [[.4, 3.4, .155, .13], [3.4, 6.5, .13, .1]]) w.bar([0, a, 0], [0, b, 0], r * 1.12, post, 8, b > 6, q * 1.12);
  w.skin = iron(5, .55); for (const y of [5.7, 6.25]) w.round(.15, .15, .07, 8, INK.ironDark, 0, y, 0, { open: true });
  const line = new THREE.CatmullRomCurve3([[-.06, 5.72], [-.4, 6.24], [-.95, 6.55], [-1.5, 6.6], [-1.8, 6.38]].map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(9).map(at => ({ at, radius: .044 })); w.add(sweep(line, 5, INK.ironDark)); w.bar([-.06, 6.25, 0], [-.92, 6.52, 0], .024, INK.ironDark, 3);
  w.turned([[.36, -.16], [.33, -.08], [.16, .06], [.07, .1], [.06, .2]], 10, INK.iron, -1.8, 6.24, 0); w.turned([[.06, .04], [.15, .03], [.345, -.155]].reverse() as unknown as P2[], 10, INK.cream, -1.8, 6.24, 0);
  w.slab(-.11, .11, 1.5, 1.95, .1, .27, INK.iron, { bevel: .02 });
  if (!v) { glow.add(new THREE.SphereGeometry(.1, 8, 6), '#dff4ee', -1.8, 6.12, 0); h.lamp([-1.8, 5.95, 0], '#bfe3dd', 6); return h.model(p => { p.x += .006 * p.y; }); }
  w.bar([-1.8, 6.2, 0], [-1.76, 5.98, .03], .02, INK.ironDark, 3); for (const [i, [y, d]] of ([[5.6, 3.4], [4.2, 3.3], [5.9, 1.9]] as P2[]).entries()) creeper(leaf, [-.3 + .22 * i, y, .12], d, i * 4 + 2, mix(INK.leafDark, INK.leaf, .5), .23);
  return h.model(p => { p.x -= .045 * p.y; p.z += .03 * p.y; });
}
const contactDark = (p: THREE.Vector3, c: THREE.Color): void => { c.lerp(DAMP, .6 * (1 - smooth(p.y / .8))).multiplyScalar(1 - .4 * (1 - smooth(p.y / .6))); };
/** A slatted box such as fruit was carried in, some of it broken out; dark inside. */
function slatted(w: Works, x: number, y: number, z: number, wide: number, high: number, deep: number, ry: number, rz = 0): void {
  const { dice } = w, a = wide / 2, b = deep / 2; w.at(x, y, z, ry, 0, rz); w.slab(-a + .02, a - .02, .02, high * .4, -b + .02, b - .02, DARK, { skip: 'bdlr' });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const l = high * i / 3 + .01, u = l + high * .25, t = dice.range(.7, 1.15); if (dice.next() > .14) w.slab(-a, a, l, u, s > 0 ? b - .02 : -b, s > 0 ? b : -b + .02, faded(INK.timber, .45), { skip: 'lrd', tone: t }).slab(-a, a, l, u, s > 0 ? b - .02 : -b, s > 0 ? b : -b + .02, faded(INK.timber, .45), { skip: 'lrduf', tone: t * .6 }); if (dice.next() > .14) w.slab(s > 0 ? a - .02 : -a, s > 0 ? a : -a + .02, l, u, -b, b, faded(INK.timber, .45), { skip: 'fbd', tone: t }); }
  for (const p of [-1, 1]) for (const q of [-1, 1]) w.bar([p * (a - .03), 0, q * (b - .03)], [p * (a - .03), high, q * (b - .03)], .025, INK.timberDark, 4); w.home();
}
/** A handcart with nothing on it: a few planks on two wheels. 0: let down on its shafts, as whoever pushed it left it. 1: thrown on its side,
 * one wheel in the air. */
function cart(v: number): GroveModel {
  const h = new Piece(new Dice(77 + v)), { solid: w, leaf, dice } = h, plank = faded(INK.timber, .5), dark = INK.timberDark, HUB = .46;
  w.skin = (p, c) => { c.multiplyScalar(1 + .2 * noise3(p.x * 1.4, p.y * 7, p.z * 6)); soil(c, MOSS, .5 * smooth((noise3(p.x * 1.9 + 4, p.y * 2, p.z * 2) - .05) / .5)); };
  // The bed: long boards, one of them gone; two beams under it that run on as shafts to a bar.
  for (let i = 0; i < 6; i++) if (i !== 3) w.slab(-1.02 + dice.range(-.05, .05), .96 + (i === 1 ? -.5 : dice.range(-.05, .03)), .6, .645, -.51 + i * .17, -.35 + i * .17, plank, { skip: '', cut: 2, tone: dice.range(.75, 1.15) });
  for (const z of [-.4, .4]) { w.bar([-1.04, .56, z], [.9, .56, z], .048, dark, 4, true); w.bar([.9, .56, z], [1.88, .52, z * .88], .042, dark, 4, true, .03); } w.bar([1.8, .525, -.4], [1.8, .525, .4], .028, plank, 5, true); for (const x of [-.85, .1, .8]) w.slab(x - .05, x + .05, .545, .6, -.5, .5, dark, { skip: 'u' });
  // Boards round it: behind, on one side, and one on the other that hangs by an end.
  for (const [x, z] of [[-.98, -.48], [-.98, .48], [.9, -.48], [.9, .48], [0, -.48]]) w.bar([x, .56, z], [x, 1.02, z], .026, dark, 4, true); for (const y of [.7, .88]) { w.slab(-1.02, .95, y, y + .13, -.5, -.47, plank, { skip: '', cut: 2, tone: dice.range(.75, 1.1) }); w.slab(-1.03, -1.0, y, y + .13, -.5, .5, plank, { skip: 'fb', tone: dice.range(.75, 1.1) }); }
  w.at(.9, .92, .52, 0, 0, .2).slab(-1.8, .04, -.07, .07, 0, .03, plank, { skip: '', cut: 2, tone: .9 }).home();
  // Its wheels: wood, with a band of iron that has rusted through.
  for (const z of [-.62, .62]) { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; if (z > 0 && i === 2) continue; w.bar([0, HUB, z], [Math.cos(a) * .41, HUB + Math.sin(a) * .41, z], .02, plank, 4, false, .026); } w.skin = iron(z, .3); w.add(new THREE.TorusGeometry(.425, .036, 4, 16), '#4a3d33', 0, HUB, z); w.skin = null; w.round(.075, .075, .17, 7, dark, 0, HUB, z, { open: false, rx: Math.PI / 2 }); } w.bar([0, HUB, -.6], [0, HUB, .6], .035, '#4a3d33', 4);
  const model = h.model(), body = model.geometry!;
  if (v) put(body, 0, .63, 0, 0, 1, -1.36, .06); else put(body.translate(0, -HUB, 0), 0, HUB, 0, 0, 1, 0, -.27);
  for (const [x, z, s] of v ? [[-.8, .5, .7], [.5, .35, .8], [.1, -.55, .5]] : [[-.3, .1, .9], [.6, .5, .6], [-.9, -.4, .5]]) wild(h, x, 0, z, s); creeper(leaf, v ? [.3, 1.1, .1] : [-.7, 1.02, -.42], .9, 3, INK.leaf, .2);
  return { geometry: body, leaf: leaf.buildLeaf() };
}
/** Stalls that were shut one evening and never opened: a sheet tied down over whatever lies there, another in rags over it. */
function stall(v: number): GroveModel {
  const h = new Piece(new Dice(400 + v)), { solid: w, leaf, dice } = h, W = v ? 1.35 : 1.6, sheet = faded(v ? INK.canvasDark : INK.canvas, .5);
  const lump = (x: number): number => .3 + .2 * noise3(x * 1.4, 3 + v * 5) + .16 * noise3(x * 3.1, 9);
  w.skin = wood(v * 4 + 2); for (const x of [-W + .2, 0, W - .2]) for (const z of [-.5, .42]) w.bar([x, 0, z], [x + (x ? -Math.sign(x) * .06 : 0), .68, z * .9], .042, INK.timberDark, 4); w.slab(-W, W, .66, .74, -.62, .58, faded(INK.timber, .4), { skip: '', cut: 2 }); w.bar([-W + .2, .3, .4], [W - .2, .3, .4], .03, INK.timberDark, 4);
  // The sheet: up over what lies there, and down in folds before the table.
  w.skin = (p, c) => { c.multiplyScalar(1 + .22 * noise3(p.x * 1.3, p.y * 2, p.z * 2 + v)); soil(c, MOULD, .6 * smooth((noise3(p.x * 2 + 5, p.z * 3, p.y) + .1) / .5)); };
  const over = (u: number, k: number): P3 => { const x = lerp(-W - .06, W + .06, u), end = Math.min(1, Math.min(u, 1 - u) * 6), fold = .055 * Math.sin(x * 9 + v) + .03 * Math.sin(x * 17), rag = .2 * Math.max(0, noise3(x * 2.3, v + 2)); if (k < .4) { const t = k / .4; return [x, lerp(.3 + rag + .06 * Math.sin(x * 4), .76, t), .64 + fold * (1 - t) + .02]; } const t = (k - .4) / .6; return [x, .76 + lump(x) * end * Math.sin(Math.PI * Math.min(1, t * .92 + .08)) * (1.35 - .3 * t), lerp(.64, -.64, t)]; };
  w.surface(12, 6, over, sheet, { round: false, tone: (u, k) => k < .1 ? .7 : 1 + .12 * Math.sin(u * 40) }); for (const s of [0, 1]) for (let i = 0; i < 3; i++) { const p = over(s, .4 + i * .2), q = over(s, .6 + i * .2); w.face(s ? [[p[0], .4, p[2]], [q[0], .4, q[2]], q, p] : [[q[0], .4, q[2]], [p[0], .4, p[2]], p, q], sheet, .8); }
  w.skin = null; for (const u of [.2, .5, .79]) for (let i = 1; i < 6; i++) { const [p, q] = [over(u, i / 6), over(u + .01, (i + 1) / 6)]; w.bar([p[0], p[1] + .02, p[2] + .02], [q[0], q[1] + .02, q[2] + .01], .018, INK.rope, 3); }
  w.skin = wood(v + 5);
  if (!v) {
    // Four poles, one of them broken, and what is left of an awning: it hangs in strips from the bar behind.
    const pole: P3[] = [[-W - .1, .85, 2.0], [W + .1, .9, 1.3], [-W - .1, -.75, 2.45], [W + .1, -.75, 2.5]]; for (const [x, z, y] of pole) w.bar([x, -.2, z], [x * .99, y + .08, z], .042, faded(INK.timber, .4), 5, true, .036);
    w.bar([-W - .35, 2.04, .87], [W + .25, 1.32, 1.02], .032, faded(INK.timber, .4), 4, true); w.bar([-W - .3, 2.47, -.75], [W + .3, 2.52, -.75], .032, faded(INK.timber, .4), 4, true);
    const n = 9; for (let i = 0; i < n; i++) { if (i === 4 || i === 7) continue; const long = [1, 1, .8, .35, 0, .5, .3, 0, .6][i], free = long < .75; leaf.surface(1, 4, (u, k) => { const x = lerp(-W - .35, W + .35, (i + u * .97) / n), q = k * long, y0 = lerp(2.5, lerp(2.06, 1.36, (i + u) / n), q); return free ? [x + .05 * Math.sin(k * 5 + i), 2.5 - 1.7 * q - (u ? .16 * k : 0), -.75 + .3 * Math.sin(k * 2.4) * long + .06 * Math.sin(k * 8 + i)] : [x, y0 - .22 * Math.sin(Math.PI * k), lerp(-.78, 1.0, q)]; }, mix(sheet, i % 2 ? INK.canvasDark : INK.clothShade, .3), { tone: (_u, k) => .75 + .3 * k + .2 * noise3(i * 1.7, k * 4), stir: (_u, k) => (free ? .13 : .05) * k }); }
    slatted(w, 2.0, 0, .45, .62, .36, .44, .3); slatted(w, 1.98, .36, .42, .58, .34, .42, -.2, .05); slatted(w, -1.25, 0, 1.05, .6, .34, .42, .7);
  } else {
    // A big parasol, folded and roped and left in its stone; boxes in a heap.
    w.slab(1.45, 1.95, 0, .3, -.05, .45, INK.stone, { skip: 'd', bevel: .05 }); w.slab(1.45, 1.95, 0, .3, -.05, 0, INK.stone, { skip: 'fd' }); w.bar([1.7, .25, .2], [1.78, 2.95, .14], .036, faded(INK.timber, .4), 5, true);
    w.skin = (p, c) => { soil(c, MOULD, .55 * smooth((noise3(p.x * 6, p.y * 1.6, p.z * 6) + .3) / .7)); }; const folds = 10, r = [.1, .24, .17, .2, .06], y = [2.78, 1.95, 1.62, 1.35, 1.1]; for (let j = 0; j < 4; j++) for (let i = 0; i < folds; i++) { if (j === 1 && i > 6) continue; const at = (q: number, k: number): P3 => { const a = q / folds * Math.PI * 2, d = r[k] * (q % 2 ? 1 : .6); return [1.7 + (y[k] - .25) * .03 + Math.cos(a) * d, y[k] - (k === 4 && q % 2 ? .12 : 0), .2 - (y[k] - .25) * .022 - Math.sin(a) * d]; }; w.face([at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)], faded(j % 2 ? INK.clothShade : INK.plasterBlue, .6), (i % 2 ? 1.08 : .8) * (j === 3 ? .8 : 1)); } w.skin = null; w.add(new THREE.TorusGeometry(.17, .02, 3, 8), INK.rope, 1.745, 1.62, .17, 0, Math.PI / 2);
    w.skin = wood(4); slatted(w, -1.78, 0, .3, .62, .36, .44, .2); slatted(w, -1.72, .36, .3, .6, .34, .42, -.3, -.04); slatted(w, -1.0, 0, 1.02, .6, .34, .42, 1.0);
  }
  for (let i = 0; i < 3; i++) wild(h, dice.range(-1.5, 1.5), 0, dice.range(.75, 1), dice.range(.3, .55));
  return h.model();
}
function awning(v: number): GroveModel {
  const h = new Piece(new Dice(500 + v)), { solid: w, leaf } = h; w.skin = wood(v * 3 + 1); const pole = faded(INK.timber, .4), front = v ? 2.2 : 2.12, z = 1.92;
  for (const x of [-1.8, 1.8]) { w.bar([x, -.3, z - .04], [x * .985, front + .03, z - .06], .05, pole, 5, true, .042); w.bar([x * .985, front - .55, z - .06], [x * .74, front - .02, z - .06], .028, pole, 3); } w.bar([-2.02, front - .01, z - .06], [2.02, front - .03, z - .06], .038, pole, 4, true); w.slab(-2, 2, 2.6, 2.7, 0, .07, INK.timberDark, { skip: 'b' });
  if (v) corrugated(w, -2.03, .98, [z + .13, front + .03], [0, 2.74], INK.iron, 3, { sheets: 3, pitch: .2, sag: .025 });
  else {
    const a = faded(INK.canvas, .5), b = faded(INK.shutterBlue, .55), n = 10;
    // (three strips have torn off the bar in front, and hang from the wall)
    for (let i = 0; i < n; i++) leaf.surface(1, 4, (u, k) => { const x = lerp(-2, 2, (i + u) / n), off = i === 3 || i === 6 || i === 7; if (off) { const q = 1 - k; return [x + .06 * Math.sin(q * 5 + i), 2.72 - q * (1.5 + .3 * (i % 2) + .2 * u), .06 + .3 * Math.sin(q * 2.2) + .05 * Math.sin(q * 9)]; } const dip = .16 * Math.sin(Math.PI * k) * (.6 + .4 * Math.cos(x * Math.PI / 1.0)) + .03 * noise3(x * 2, k * 3); return [x, lerp(front + .02, 2.72, k) - dip, lerp(z, 0, k)]; }, i % 2 ? b : a, { tone: (_u, k) => .8 + .3 * k + .14 * noise3(i * 1.7, k * 4), stir: (_u, k) => .05 * Math.sin(Math.PI * k) });
    for (let i = 0; i < n; i++) { const x0 = lerp(-2, 2, i / n), x1 = x0 + .4, m = x0 + .2; if (i !== 3 && i !== 6 && i !== 7) leaf.face([[x0, front + .02, z], [x0, front - .16, z + .03], [m, front - .26, z + .04], [x1, front - .16, z + .03], [x1, front + .02, z]], i % 2 ? b : a, [.85, 1, 1.1, 1, .85], [0, .03, .045, .03, 0]); }
  }
  return h.model();
}
/** A piece of pavement and its kerb: long slabs in bond, a few lifted by roots, one broken, grass in the joints. No two alike, no hole, no pattern:
 * nothing in it may be taken for a field one steps on. */
function kerb(): GroveModel {
  const h = new Piece(new Dice(800)), { solid: w, leaf, dice } = h;
  w.skin = (p, c) => { c.multiplyScalar(1 + .2 * noise3(p.x * 1.5, p.z * 1.5, 2)); c.lerp(MOULD, .42 * smooth((noise3(p.x * .9 + 7, p.z * .9, 4) + .05) / .5)); };
  w.slab(-2, 2, 0, .115, -2.8, -.05, INK.mud, { skip: 'bdf', tone: .8 });
  for (let i = 0; i < 4; i++) w.at(-1.5 + i, 0, 0, dice.range(-.015, .015), 0, dice.range(-.014, .014)).slab(-.49, .49, i === 2 ? -.03 : 0, i === 2 ? .13 : .165, -.24, i === 2 ? .04 : 0, INK.kerb, { bevel: .03, skip: 'bd', tone: dice.range(.9, 1.08) });
  for (const [j, joints] of [[-2, -1.05, .1, 1.1, 2], [-2, -1.5, -.4, .55, 1.6, 2], [-2, -.9, 0, 1.25, 2]].entries()) for (let i = 0; i < joints.length - 1; i++) {
    const [l, r] = [joints[i], joints[i + 1]], x = (l + r) / 2, z = -.685 - j * .85, half = (r - l) / 2 - .014, rim = i === 0 || i === joints.length - 2, tone = dice.range(.84, 1.06), top = dice.range(.04, .055), lift = rim ? 0 : .045;
    w.at(x, .11, z, 0, dice.range(-1, 1) * lift, dice.range(-1, 1) * lift);
    if (j || i !== 2) { w.slab(-half, half, -.06, top, -.41, .41, INK.concrete, { skip: 'bd', tone }); continue; }
    // The broken one, in three pieces, each at its own slant.
    for (const [q, piece] of ([[[-half, .41], [.12, .41], [-.06, .02], [-half, -.1]], [[.15, .41], [half, .41], [half, -.24], [-.03, .02]], [[-half, -.13], [-.06, -.01], [half, -.27], [half, -.41], [-half, -.41]]] as P2[][]).entries()) {
      w.at(x, .11 + q * .008, z, 0, [.05, -.035, .02][q], [-.045, .06, -.02][q]); w.face(piece.map(([a, b]) => [a, top, b] as const), INK.concrete, tone * (1 + q * .05));
      piece.forEach(([a, b], k) => { const [c, d] = piece[(k + 1) % piece.length]; w.face([[a, -.05, b], [c, -.05, d], [c, top, d], [a, top, b]], INK.concrete, tone * .6); });
    }
  }
  w.home(); for (const [x, z] of [[.42, -.62], [.47, -.7], [-1.06, -.9], [-1.0, -.98], [1.6, -1.1], [-.02, -1.9], [.06, -1.96], [-1.7, -.2]]) blade(leaf, [x, .1, z], [dice.range(-.7, .7), 1, dice.range(-.5, .7)], dice.range(.25, .5), .035, .14, x > -1 ? INK.leaf : INK.leafDry, .03, 1);
  return h.model();
}

const pick = (list: readonly (() => GroveModel)[]) => (v: number): GroveModel => list[((v % list.length) + list.length) % list.length]();
const count = (n: number, make: (v: number) => GroveModel) => (v: number): GroveModel => make(((v % n) + n) % n);
export const GROVE_TOWN: Record<string, GroveModelSpec> = {
  grovefront: { label: 'Pair of shop fronts, left to the damp', variants: 4, size: [8.7, 11.2, 4.4], build: pick([plasterPair, modernPair, timberPair, ruinPair]) },
  grovevilla: { label: 'Front of a big house without its roof', variants: 1, size: [14.3, 8.4, 2.4], build: villa },
  grovehall: { label: 'Old hall with a stopped clock', variants: 1, size: [13.8, 9, 7.2], build: hall },
  grovegate: { label: 'Old gateway, half a gate in it', variants: 1, size: [9.4, 4.3, 2.4], build: gateway },
  grovetube: { label: 'Light tube (burning, broken)', variants: 2, size: [1.3, .13, .13], build: count(2, tube) },
  grovestreetlamp: { label: 'Street lamp (burning, dead)', variants: 2, size: [2.4, 6.9, .7], build: count(2, streetlamp) },
  grovecart: { label: 'Empty handcart (standing, thrown over)', variants: 2, size: [3, 1.2, 1.4], build: count(2, cart) },
  grovestall: { label: 'Market stall, closed', variants: 2, size: [4.3, 2.8, 2.2], build: count(2, stall) },
  groveawning: { label: 'Torn awning on two poles', variants: 2, size: [4.1, 3, 2.1], build: count(2, awning) },
  grovekerb: { label: 'Pavement and kerb', variants: 1, size: [4, .26, 2.85], build: kerb, castShadow: false },
};
