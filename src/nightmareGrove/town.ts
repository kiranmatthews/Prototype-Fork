import * as THREE from 'three';
import { Dice, INK, clamp, fbm, lerp, noise3, smooth, sway, sweep, type GroveLamp, type GroveModel, type GroveModelSpec } from './model';

// THE TOWN: a street on the edge of Saigon about 1968, at night, under curfew. Shop fronts with their gates drawn and their
// shutters to, a planter's villa without its roof, the words over the doors, a noodle seller's cart, stalls under their
// covers. Nobody is out; that there are people behind the shutters is told by a few slats with lamplight in them.
//
// Everything is seen at a slant from the lane, lit from below by one or two flames. So what matters stands out from the wall
// far enough to catch them and to be an outline of its own: balconies, sun fins, awnings, shutters half open, eaves, signs.
// Fronts stand in the plane z = 0 and look toward +Z; their depth goes back to -Z and is open behind.

type P3 = readonly [number, number, number];
type P2 = readonly [number, number];
type Ink = THREE.ColorRepresentation;
type Skin = (p: THREE.Vector3, c: THREE.Color, n: THREE.Vector3) => void;

const _c = new THREE.Color(), _d = new THREE.Color(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const MOULD = new THREE.Color('#2a2b26'), DAMP = new THREE.Color(INK.damp), RUST = new THREE.Color(INK.rust).lerp(new THREE.Color('#4a3a2e'), .5), MOSS = new THREE.Color(INK.moss);
const DARK = '#15130f';
const mix = (a: Ink, b: Ink, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(_d.set(b), clamp(k, 0, 1)).multiplyScalar(times);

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
/** Plaster that has stood in twenty rainy seasons: blotched, green and dark below, black where the rain runs off its top. */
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
interface Leaf { ink: Ink; lit?: readonly [number, number]; gaps?: number; gone?: number; tilt?: number }
/** One leaf of a louvred shutter, hung at `hinge` (its lower corner): `side` 1 reaches to the right of it, -1 to the left, and
 * `turn` is how far it stands open. `lit`: between which of its slats, counted in parts of its height, lamplight comes. */
function shutter({ solid: w, glow, dice }: Piece, hinge: P3, wide: number, high: number, side: 1 | -1, turn: number, { ink, lit, gaps = 0, tilt = 0 }: Leaf): void {
  const m = place(new THREE.Matrix4(), ...hinge, -turn * side, 0, tilt).multiply(place(new THREE.Matrix4(), side * wide / 2, 0, 0, turn > Math.PI / 2 ? Math.PI : 0));
  const x = wide / 2, stile = .068, f = .028, colour = mix(ink, '#d8d4c0', .06 * dice.next());
  w.within(m); glow.within(m);
  for (const s of [-1, 1]) w.slab(s < 0 ? -x : x - stile, s < 0 ? -x + stile : x, 0, high, -f, f, colour, { skip: 'ud', tone: 1.12, foot: .85 });
  const mid = high * .43, rails: P2[] = [[0, .13], [mid, .085], [high - .085, .085]];
  for (const [y, h] of rails) w.slab(-x + stile, x - stile, y, y + h, -f, f * .9, colour, { skip: 'lrb', tone: 1.05 });
  w.face([[x - stile, .1, -.02], [-x + stile, .1, -.02], [-x + stile, high - .05, -.02], [x - stile, high - .05, -.02]], colour, .4);
  const inside = x - stile;
  for (const [from, to] of [[.13, mid], [mid + .085, high - .085]]) {
    const n = Math.round((to - from) / .113), pitch = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const y = from + pitch * i, top = y + pitch, lost = gaps > 0 && dice.next() < gaps, slip = dice.next() < .06 ? .02 : 0;
      // (each leans out over the next; under its lip one looks into the dark)
      if (!lost) w.face([[-inside, y - slip, .02], [inside, y + slip, .02], [inside, top + slip, -.018], [-inside, top - slip, -.018]], colour, [1.12, 1.12, .4, .4]);
      if (lit && top / high > lit[0] && top / high < lit[1]) {
        const k = dice.range(.55, 1), edge = mix('#5c2a0c', '#a35a1c', k), heart = mix('#c9812f', '#ffcf86', k), z = lost ? -.017 : -.012;
        for (const s of [-1, 1]) glow.face(s < 0 ? [[-inside, top - .036, z + .012], [0, top - .036, z + .012], [0, top - .004, z], [-inside, top - .004, z]] : [[0, top - .036, z + .012], [inside, top - .036, z + .012], [inside, top - .004, z], [0, top - .004, z]], s < 0 ? [edge, heart, heart, edge] : [heart, edge, edge, heart]);
      }
    }
  }
  w.home(); glow.home();
}
/** Upright boards let into a groove: how a shop was shut. */
function boards(w: Works, x0: number, x1: number, y0: number, y1: number, z: number, ink: Ink, gone: readonly number[] = []): void {
  const n = Math.round((x1 - x0) / .225), wide = (x1 - x0) / n, { dice } = w, skin = w.skin; w.skin = wood(3 + x0, y0);
  for (let i = 0; i < n; i++) if (!gone.includes(i)) {
    const a = x0 + wide * i + .008, out = z + dice.range(-.022, .022), tone = dice.range(.72, 1.2);
    w.slab(a, a + wide - .016, y0, y1 - (gone.length ? dice.range(0, .04) : 0), z - .06, out, ink, { skip: 'bud', bevel: .014, tone, foot: .8 });
  }
  w.slab(x0, x1, y0 + (y1 - y0) * .46, y0 + (y1 - y0) * .46 + .07, z, z + .06, INK.ironDark, { skip: 'blr' });
  w.skin = skin;
}
/** The folding lattice gate of every shop in the town, drawn across. `from`..`to`: how much of the opening it still closes. */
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
/** Half-round tiles in ribs down a slope, from the eave (nearer) to the ridge. */
function tiles(w: Works, x0: number, x1: number, eave: P2, ridge: P2, ink: Ink, seed: number, courses = 1, lost = 0): void {
  const n = Math.round((x1 - x0) / .235), wide = (x1 - x0) / n, skin = w.skin, { dice } = w, up = new THREE.Vector2(-(ridge[1] - eave[1]), ridge[0] - eave[0]).normalize(), rise = up.y > 0 ? 1 : -1, zo = up.x * .085 * rise, yo = up.y * .085 * rise;
  w.skin = (p, c) => { const m = noise3(p.x * .9 + seed, p.y * 1.4, p.z * 1.1); c.lerp(MOULD, .5 * smooth((m + .25) / .8)); c.lerp(MOSS, .3 * smooth((noise3(p.x * 1.3, p.z * 1.6 + seed, 4) - .1) / .5)); };
  const at = (k: number, o = 0): readonly [number, number] => [lerp(eave[1], ridge[1], k) + yo * o, lerp(eave[0], ridge[0], k) + zo * o];
  const [ya, za] = at(0), [yb, zb] = at(1); w.face([[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], ink, .42);
  for (let i = 0; i < n; i++) for (let k = 0; k < courses; k++) {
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
/** A pot with something green in it, `s` high to its rim. */
function potted({ solid, leaf, dice }: Piece, x: number, y: number, z: number, s: number, kind: 0 | 1): void {
  solid.turned([[s * .3, 0], [s * .46, s * .8], [s * .56, s * .82], [s * .5, s], [0, s * .94]], 6, kind ? '#8a7a62' : INK.clay, x, y, z);
  const n = kind ? 6 : 7;
  for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2 + dice.range(-.3, .3), out = kind ? .32 : .9; blade(leaf, [x, y + s * .9, z], [Math.cos(w) * out, 1, Math.sin(w) * out], s * dice.range(1.6, 2.5), s * (kind ? .13 : .26), kind ? s * .3 : s * dice.range(.5, 1.1), mix(INK.leaf, i % 2 ? INK.leafLight : INK.leafDark, .5), .03, 2); }
}
/** Lamplight from behind a leaf that stands a hand open: an upright slit. */
function slit(glow: Works, x: number, y0: number, y1: number, z: number, wide: number, bright = 1): void {
  const rows = [0, .3, .7, 1], ink = rows.map((_, i) => mix('#5c2a0c', '#f0a850', i === 0 || i === 3 ? .1 : bright));
  for (let i = 0; i < 3; i++) { const a = lerp(y0, y1, rows[i]), b = lerp(y0, y1, rows[i + 1]); glow.face([[x - wide / 2, a, z], [x + wide / 2, a, z], [x + wide / 2, b, z], [x - wide / 2, b, z]], [ink[i], ink[i], ink[i + 1], ink[i + 1]]); }
}

// ------------------------------------------------------------------------------------------------------------ four fronts
const LAMPLIGHT = '#ffb45a', TILE = '#7f5440';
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

/** 0: about 1930. Plaster and iron, tall window doors, a tiled roof behind its parapet. */
function plasterPair(): GroveModel {
  const dice = new Dice(1931), h = new Piece(dice), { solid: w, glow } = h;
  const bays = [
    { x0: -4.25, x1: .08, ink: mix(INK.ochre, INK.cream, .28), trim: mix(INK.cream, '#fff6dc', .35), leaf: INK.shutterGreen, iron: '#2c3634', top: 7.55 },
    { x0: .08, x1: 4.2, ink: mix(INK.plasterGreen, '#a9b0a2', .45), trim: mix(INK.cream, '#cfd2c0', .5), leaf: mix(INK.shutterBrown, '#8a6a4c', .3), iron: '#39424a', top: 7.55 },
  ];
  bays.forEach((bay, b) => {
    const { x0, x1, ink, trim, iron: metal } = bay, cx = (x0 + x1) / 2, g0 = cx - 1.62, g1 = cx + 1.62, win = [-1, 1].map((s): Hole => ({ x0: cx + s * .99 - .59, x1: cx + s * .99 + .59, y0: 4.14, y1: 6.72, arch: .17, deep: .34 }));
    w.uneven = .11; w.skin = plaster(1.3 + b * 4.1, 7.6);
    const chips = (x: number, y: number): number => .3 + noise3(x * .8 + b * 9, y * .7 + 3, 2) + smooth((y - 1.6) / 2) * .4;
    wall(w, { x0, x1, y0: 0, y1: 7.6, ink, holes: [{ x0: g0, x1: g1, y0: .2, y1: 2.95, deep: .5 }, ...win], step: .95, bare: chips });
    runs(w, cx - .3, cx + .3, 7.12, 0, 2, ink, 1.5);
    w.uneven = .05;
    // Corner piers, plinth, the blank board over the door, the bed of the balcony.
    for (const [a, z] of [[x0, x0 + .34], [x1 - .34, x1]]) { w.slab(a, z, .62, 3.9, 0, .1, ink, { skip: 'bud', bevel: .03, tone: 1.06 }); w.slab(a, z, 4.2, 7.1, 0, .1, ink, { skip: 'bud', bevel: .03, tone: 1.06 }); w.slab(a - .02, z + .02, 0, .64, 0, .15, INK.concrete, { bevel: .03, tone: .85 }); runs(w, a + .03, z - .03, 7.12, .1, 2, ink, 1.3); runs(w, a + .03, z - .03, 3.82, .1, 2, ink, 1.2); }
    w.slab(g0 - .02, g1 + .02, 3.12, 3.72, 0, .07, b ? mix(INK.shutterBlue, '#6d8088', .5) : mix(INK.shutterBrown, '#8c7456', .4), { bevel: .02, cut: 2 });
    runs(w, g0 + .1, g1 - .1, 3.71, .07, 5, b ? mix(INK.shutterBlue, '#6d8088', .5) : mix(INK.shutterBrown, '#8c7456', .4), .5);
    cornice(w, x0, x1, 3.8, 0, .24, .16, trim, 3);
    for (const s of [-1.76, 1.76]) w.drawn([[0, 3.3], [.13, 3.34], [.22, 3.62], [.78, 3.9], [.78, 4], [0, 4]], cx + s - .09, cx + s + .09, trim, { open: [4, 5], tones: [.9, .95, 1.05, 1.1] });
    w.slab(x0 + .06, x1 - .06, 3.98, 4.13, 0, .98, trim, { bevel: .035, cut: 3 });
    railing(w, x0 + .13, x1 - .13, 4.13, 0, .9, .95, metal, { pitch: .24, crossed: b === 0 });
    for (const o of win) {
      surround(w, o, 0, trim, .12, false); w.slab(o.x0 - .2, o.x1 + .2, 6.82, 6.96, 0, .2, trim, { bevel: .04, tone: 1.1 });
      w.slab((o.x0 + o.x1) / 2 - .11, (o.x0 + o.x1) / 2 + .11, 6.62, 7.0, 0, .13, trim, { skip: 'bu', bevel: .03 });
    }
    cornice(w, x0 - .05, x1 + .05, 7.12, 0, .36, .36, trim, 4);
    // The parapet: a swept gable with a round boss, or piers with stout balusters between them.
    w.skin = plaster(2.1 + b * 4, b ? 8.4 : 8.9, 1.2);
    if (!b) {
      const line: P2[] = [[x0, 8.1], [x0 + .5, 8.1], [cx - 1.25, 8.22], [cx - .95, 8.62], [cx - .45, 8.95], [cx, 9.06], [cx + .45, 8.95], [cx + .95, 8.62], [cx + 1.25, 8.22], [x1 - .5, 8.1], [x1, 8.1]];
      for (let i = 0; i < line.length - 1; i++) { const [[p, a], [q, z]] = [line[i], line[i + 1]]; w.face([[p, 7.46, .02], [q, 7.46, .02], [q, z, .02], [p, a, .02]], ink); w.face([[p, a - .1, .02], [q, z - .1, .02], [q, z, .14], [p, a, .14]], trim, .8); w.face([[p, a, .14], [q, z, .14], [q, z + .09, .14], [p, a + .09, .14]], trim, 1.1); w.face([[p, a + .09, .14], [q, z + .09, .14], [q, z + .09, -.22], [p, a + .09, -.22]], trim, .75); }
      w.at(cx, 8.42, .02, 0, Math.PI / 2).turned([[.36, 0], [.31, .1], [.21, .1], [.19, .04], [0, .06]], 10, trim).home();
    } else {
      for (const x of [x0 + .2, cx, x1 - .2]) { w.slab(x - .2, x + .2, 7.46, 8.42, -.22, .12, trim, { skip: 'bd', bevel: .04 }); w.turned([[.16, 0], [.07, .12], [.2, .3], [0, .58]], 6, trim, x, 8.42, -.05); }
      for (const [a, z] of [[x0 + .4, cx - .2], [cx + .2, x1 - .4]]) { for (let i = 0; i < 6; i++) { const x = lerp(a, z, (i + .5) / 6); w.bar([x, 7.5, -.05], [x, 8.2, -.05], .085, ink, 4, false, .06); } w.slab(a, z, 8.14, 8.3, -.2, .1, trim, { bevel: .03 }); }
    }
    tiles(w, x0 + .02, x1 - .02, [-.35, 7.75 + b * .1], [-3, 9.7 + b * .35], TILE, 5 + b);
    w.uneven = 0; w.skin = null;
    if (!b) gate(w, g0, g1, .24, 2.92, -.1, mix(INK.iron, '#8a9290', .35), .15); else boards(w, g0, g1, .22, 2.9, -.08, mix(INK.timber, '#7d8f8c', .35));
    if (!b) for (let i = 0; i < 6; i++) w.slab(g0 + .54 * i, g0 + .54 * i + .5, .22, 2.9, -.5, -.46, INK.shutterBrown, { skip: 'blrud', tone: dice.range(.5, .75) });
    // The shutters: most of them to; behind one there is a lamp.
    const [l, r] = win, y = 4.17, high = 2.4, leaf = (o: Hole, side: 1 | -1, turn: number, more: Partial<Leaf> = {}): void => shutter(h, [side > 0 ? o.x0 : o.x1, y, .03], .585, high, side, turn, { ink: bay.leaf, ...more });
    if (!b) { leaf(l, 1, .05); leaf(l, -1, .62); leaf(r, 1, .03, { lit: [.5, .93] }); leaf(r, -1, .06, { lit: [.62, .8], gaps: .05 }); }
    else { leaf(l, 1, 2.75); leaf(l, -1, 1.9, { gaps: .08 }); leaf(r, 1, .02, { gaps: .06 }); leaf(r, -1, .05, { lit: [.5, .72] }); }
    if (!b) slit(glow, l.x1 - .5, y + .15, 6.4, -.12, .06, .8);
  });
  w.uneven = .1; w.skin = plaster(8, 7.6); flanks(w, -4.25, 4.2, 7.6, 3, INK.ochre);
  w.face([[-4.24, 7.6, -.3], [-4.24, 9.75, -3], [-4.24, 7.6, -3]].reverse() as unknown as P3[], INK.concrete); w.face([[4.19, 7.6, -.3], [4.19, 7.6, -3], [4.19, 10.05, -3]], INK.concrete);
  w.uneven = 0; w.skin = null; aerial(w, 2.9, 9.5, -2.6, 1.75, .5);
  potted(h, -3.7, 4.13, .62, .36, 0); potted(h, 3.55, 4.13, .55, .36, 0);
  h.lamp([-.55, 5.7, .75], LAMPLIGHT, .8);
  return h.model(crooked(.6));
}


/** Slats of glass or wood in a window, `lit` from behind here and there. */
function louvres(w: Works, x0: number, x1: number, y0: number, y1: number, z: number, ink: Ink, count: number): void {
  const step = (y1 - y0) / count; for (let i = 0; i < count; i++) w.face([[x0, y0 + step * i, z + .05], [x1, y0 + step * i, z + .05], [x1, y0 + step * (i + .86), z], [x0, y0 + step * (i + .86), z]], ink, [1.1, 1.1, .5, .5]);
}
function chinks(glow: Works, x0: number, x1: number, y0: number, y1: number, z: number, count: number, dice: Dice): void {
  const step = (y1 - y0) / count; for (let i = 0; i < count; i++) { const k = dice.range(.5, 1), y = y0 + step * (i + .84), edge = mix('#5c2a0c', '#a35a1c', k), heart = mix('#c9812f', '#ffcf86', k); glow.face([[x0, y, z], [x1, y, z], [x1, y + .036, z], [x0, y + .036, z]], i % 2 ? [heart, edge, edge, heart] : [edge, heart, heart, edge]); }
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
/** A blind of split bamboo, let down so far and no further: `y1` its rail, `y0` the roll at its foot. */
function blind(w: Works, x0: number, x1: number, y0: number, y1: number, z: number): void {
  const n = Math.round((y1 - y0) / .085), high = (y1 - y0) / n, skin = w.skin; w.skin = null;
  for (let i = 0; i < n; i++) { const t = w.dice.range(.78, 1.15), y = y0 + high * i, lean = w.dice.range(-.008, .008); w.face([[x0, y - lean, z + .03], [x1, y + lean, z + .03], [x1, y + high * .9 + lean, z], [x0, y + high * .9 - lean, z]], INK.bambooDry, [t, t * 1.1, t * .62, t * .55]); }
  w.add(new THREE.CylinderGeometry(.075, .075, x1 - x0 + .06, 7, 1, false).rotateZ(Math.PI / 2), mix(INK.bambooDry, INK.timber, .4), (x0 + x1) / 2, y0 - .04, z + .02);
  for (const k of [.15, .5, .85]) w.slab(lerp(x0, x1, k) - .012, lerp(x0, x1, k) + .012, y0 - .05, y1, z + .03, z + .042, INK.timberDark, { skip: 'budlr' });
  w.skin = skin;
}
/** Where the current comes in: a bracket with three white insulators, and its two thin wires along the wall to `x1`. */
function current(w: Works, x: number, y: number, z: number, x1: number): void {
  const skin = w.skin; w.skin = null; w.bar([x, y - .22, z], [x, y - .16, z + .34], .022, INK.ironDark, 3); w.bar([x, y - .2, z + .3], [x, y + .3, z + .3], .024, INK.ironDark, 4);
  for (const k of [0, .13, .26]) w.round(.035, .05, .075, 6, '#d5d3c6', x, y + k, z + .34, { open: false });
  for (const k of [0, .13]) for (let i = 0; i < 4; i++) { const at = (t: number): P3 => [lerp(x, x1, t), y + k - .28 * Math.sin(Math.PI * t) - .1 * t, lerp(z + .37, z + .04, t)]; w.bar(at(i / 4), at((i + 1) / 4), .0125, INK.rubber, 3); }
  w.skin = skin;
}
/** 1: about 1962. Concrete fins against the sun, balconies with rounded ends, pierced blocks, a tank on a flat roof. */
function modernPair(): GroveModel {
  const dice = new Dice(1962), h = new Piece(dice), { solid: w, glow } = h, L = -4.25, R = 4.25, M = -.65;
  const stone = mix(INK.concrete, INK.cream, .45), pale = mix(INK.cream, '#eee8d2', .5), tileBlue = mix(INK.plasterBlue, '#6f9a9a', .5), door = INK.shutterBlue;
  w.uneven = .08; w.skin = plaster(4.4, 10.3, 1.15);
  const g: Hole[] = [{ x0: L + .32, x1: M - .3, y0: .2, y1: 2.95, deep: .5 }, { x0: M + .4, x1: R - .4, y0: .2, y1: 2.95, deep: .5 }];
  wall(w, { x0: L, x1: R, y0: 0, y1: 3.75, ink: stone, holes: g, step: .8, bare: (x, y) => .74 + noise3(x * .8 + 3, y * .8, 6) + smooth((y - 1.5) / 2) * .3 });
  for (const o of g) runs(w, o.x0 + .1, o.x1 - .1, 3.5, 0, 6, stone, .42);
  for (const [a, b] of [[L, L + .3], [M - .28, M + .38], [R - .38, R]]) { w.slab(a, b, 0, .55, 0, .13, INK.concrete, { bevel: .03, tone: .82 }); runs(w, a, b, 3.45, 0, 2, stone, 1.4); }
  // A thin roof over the pavement, tilted up, as the time liked it.
  w.drawn([[0, 3.42], [1.32, 3.8], [1.36, 3.98], [0, 3.7]], L - .12, R + .12, pale, { cut: 5, open: [3], tones: [.8, 1.12, 1] });
  for (const x of [L + .1, M, R - .12]) w.drawn([[0, 2.98], [.12, 3], [1.1, 3.7], [0, 3.42]], x - .07, x + .07, pale, { open: [2, 3], tones: [1, .9] });
  // The bay of the fins: seven blades from the canopy to the roof, tall windows behind them.
  w.skin = plaster(6.1, 10.2);
  for (const [y0, y1] of [[3.9, 5.05], [6.95, 7.95]]) w.slab(L, M, y0, y1, -.5, -.42, tileBlue, { skip: 'blrud', cut: 5 });
  for (const [y0, y1] of [[5.05, 6.95], [7.95, 10.1]]) { w.skin = null; w.slab(L, M, y0, y1, -.5, -.47, DARK, { skip: 'blrud' }); w.skin = plaster(6.1, 10.2); w.slab(L, M, y0, y0 + .08, -.5, -.36, pale, { skip: 'blr' }); }
  const fins = 7, pitch = (M - L - .3) / fins; w.skin = plaster(7.7, 10.1, 1.1);
  for (let i = 0; i <= fins; i++) { const end = i === 0 || i === fins, x = L + .15 + pitch * i, t = end ? .15 : .058, out = end ? .34 : .2; for (let k = 0; k < 3; k++) w.slab(x - t, x + t, lerp(3.9, 10.1, k / 3), lerp(3.9, 10.1, (k + 1) / 3), -.48, out, end ? stone : pale, { skip: 'bud' }); }
  w.slab(L + .3, M - .3, 6.86, 7.04, -.45, .1, pale, { skip: 'blr' });
  for (let i = 0; i < fins; i++) { const a = L + .15 + pitch * i + .06, b = a + pitch - .12; w.skin = null; louvres(w, a, b, 5.15, 6.8, -.45, '#4c5c5e', 9); if (i % 2) louvres(w, a, b, 8.05, 9.9, -.45, '#4c5c5e', 9); if (i === 4 || i === 5) chinks(glow, a, b, 5.35 + (i - 4) * .37, 6.8, -.425, i === 4 ? 8 : 6, dice); }
  // The stair, behind pierced blocks.
  w.skin = plaster(9.2, 10.2, 1.1); const S = M + 1.36;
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
    if (f) { shutter(h, [o.x0, o.y0, -.58], .6, 2.28, 1, .06, { ink: door, gaps: .06 }); shutter(h, [o.x1, o.y0, -.58], .6, 2.28, -1, 1.25, { ink: door }); slit(glow, o.x0 + .66, o.y0 + .2, o.y1 - .2, -.8, .05, .5); }
    else { shutter(h, [o.x0, o.y0, -.58], .6, 2.28, 1, .04, { ink: door, lit: [.48, .9] }); shutter(h, [o.x1, o.y0, -.58], .6, 2.28, -1, .1, { ink: door, lit: [.6, .86] }); }
  }
  // The roof slab flies out over all of it; behind stand the tank and the aerial.
  w.skin = plaster(5, 10.7); w.slab(L - .22, R + .22, 10.1, 10.34, -3, 1.02, pale, { skip: 'b', bevel: .05, cut: 5 }); w.skin = plaster(12, 9.6); flanks(w, L, R, 10.1, 3, stone);
  w.skin = iron(4, .5); for (const [x, z] of [[1.7, -.9], [2.9, -.9], [1.7, -2.1], [2.9, -2.1]]) w.bar([x, 10.3, z], [x, 10.6, z], .06, INK.concrete, 4);
  w.round(.82, .8, .72, 10, mix(INK.ironPale, INK.concrete, .5), 2.3, 10.95, -1.5); w.round(.12, .87, .16, 10, mix(INK.ironPale, INK.concrete, .3), 2.3, 11.38, -1.5, { open: false }); w.round(.85, .85, .06, 10, INK.iron, 2.3, 10.82, -1.5); w.bar([3.15, 11, -1.4], [3.15, 10.3, -.6], .035, INK.iron, 3);
  w.skin = null; aerial(w, -2.6, 10.3, -1.4, 1.35, -.5);
  gate(w, g[0].x0, g[0].x1, .24, 2.92, -.1, mix(INK.iron, '#7f8a8c', .3), .15); w.slab(g[0].x0, g[0].x1, .22, 2.9, -.5, -.44, mix(INK.shutterBlue, '#6d7f86', .4), { skip: 'blrud', cut: 4, tone: .6 });
  boards(w, g[1].x0, g[1].x1, .22, 2.92, -.08, mix(INK.timberPale, INK.shutterGreen, .3));
  blind(w, S + 1.75, R - .35, 8.95, 10.06, .86); blind(w, S + .25, S + 1.5, 6.32, 6.82, .84); current(w, L + .16, 7.6, .34, M - .2);
  potted(h, S + .6, 4.48, .9, .3, 0); potted(h, R - .8, 7.55, .85, .28, 0); potted(h, S + 2.1, 4.48, .9, .24, 1);
  h.lamp([-1.2, 6.1, .65], LAMPLIGHT, .8); h.lamp([S + .9, 5.6, .1], LAMPLIGHT, .8);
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
/** A wicker cage for a bird, hung out in the evening and forgotten. */
function birdcage(w: Works, x: number, y: number, z: number, s: number): void {
  const ink = INK.bambooDry, n = 8, line: P2[] = [[.06, .98], [.3, .8], [.38, .5], [.36, .06]];
  w.bar([x, y + s * .95, z], [x, y + s * 1.6, z], .012, INK.ironDark, 3); w.round(s * .4, s * .38, s * .07, n, INK.bambooDark, x, y + s * .04, z, { open: false });
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, at = ([r, h]: P2): P3 => [x + Math.cos(a) * r * s, y + h * s, z + Math.sin(a) * r * s]; for (let k = 0; k < 3; k++) w.bar(at(line[k]), at(line[k + 1]), .0125, ink, 3); }
  w.add(new THREE.TorusGeometry(s * .385, .014, 3, n), INK.bambooDark, x, y + s * .5, z, 0, Math.PI / 2);
}
/** 2: the plain kind. Two storeys, the upper one of planks, a long roof over it and iron over the pavement. */
function timberPair(): GroveModel {
  const dice = new Dice(1948), h = new Piece(dice), { solid: w, glow } = h, L = -4.2, R = 4.2;
  const cream = mix(INK.cream, INK.ochre, .25), blue = mix(INK.plasterBlue, '#a9b6b4', .35), brown = mix(INK.timber, INK.timberDark, .35), faded = mix(INK.plasterBlue, INK.timberPale, .42), beam = INK.timberDark;
  const g: Hole[] = [{ x0: -3.8, x1: -.4, y0: .2, y1: 2.85, deep: .45 }, { x0: .45, x1: 3.8, y0: .2, y1: 2.85, deep: .5 }];
  w.uneven = .12;
  for (const b of [0, 1]) { w.skin = plaster(2.2 + b * 3, 3.7, 1.1); wall(w, { x0: b ? 0 : L, x1: b ? R : 0, y0: 0, y1: 3.42, ink: b ? blue : cream, holes: [g[b]], step: .72, bare: (x, y) => .3 + noise3(x * .75 + b * 7, y * .7, 9) + smooth((y - 1.2) / 1.6) * .35 }); }
  for (const [a, b, ink] of [[L, -3.85, cream], [-.36, -.02, cream], [.04, .42, blue], [3.84, R, blue]] as const) runs(w, a, b, 3.1, 0, 2, ink, 1.5);
  w.uneven = 0; w.skin = wood(2);
  // The upper storey stands a hand further out, on the ends of its beams.
  w.slab(L - .05, R + .05, 3.4, 3.64, -.1, .2, beam, { bevel: .03, cut: 4 }); for (let i = 0; i < 9; i++) w.slab(L + .28 + i * .97, L + .46 + i * .97, 3.24, 3.42, 0, .3, beam, { bevel: .02, tone: 1.15 });
  const wa: Hole[] = [{ x0: -3.62, x1: -2.46, y0: 4.32, y1: 5.72, deep: .3 }, { x0: -1.74, x1: -.58, y0: 4.32, y1: 5.72, deep: .3 }], wb: Hole[] = [{ x0: .92, x1: 3.3, y0: 4.28, y1: 5.66, deep: .5 }], Z = .13;
  const weather: Skin = (p, c) => { c.multiplyScalar(1 + .26 * noise3(p.x * 1.6, p.y * 1.1, 3)); c.lerp(MOULD, .55 * smooth((fbm(p.x * .7 + 5, p.y * .6, 2) + .06) / .4)); c.lerp(MOULD, .5 * (1 - smooth((p.y - 3.6) / .6))); };
  w.skin = null; wall(w, { x0: L, x1: 0, y0: 3.62, y1: 6.5, z: Z, ink: mix(beam, '#000000', .4), holes: wa, step: 3 }); w.skin = weather; lapped(w, L, -.06, 3.62, 6.5, Z + .004, wa, brown);
  w.skin = (p, c) => { if (noise3(p.x * 1.9 + 3, p.y * 1.3, 8) > .1) c.lerp(_d.set(INK.timberDark), .55); weather(p, c, _n); }; boarded(w, .06, R, 3.62, 6.5, Z, wb, faded);
  w.skin = wood(7); for (const x of [L, 0, R]) w.slab(x - .1, x + .1, 3.6, 6.55, 0, Z + .1, beam, { skip: 'bud', bevel: .02, tone: 1.1 });
  opening(w, wb[0], Z, beam); for (const o of [...wa, ...wb]) { surround(w, o, Z, mix(beam, INK.timber, .5), .1); }
  // Two pairs of louvred leaves; and a flap on two sticks, with the light of a room under it.
  const leaf = (o: Hole, side: 1 | -1, turn: number, more: Partial<Leaf> = {}): void => shutter(h, [side > 0 ? o.x0 : o.x1, o.y0 + .02, Z + .06], .57, 1.36, side, turn, { ink: INK.shutterGreen, ...more });
  leaf(wa[0], 1, .05, { lit: [.18, .42] }); leaf(wa[0], -1, .05, { lit: [.12, .9], gaps: .06 }); leaf(wa[1], 1, .3); leaf(wa[1], -1, 1.6, { gaps: .1 });
  const flap = wb[0], fx = (flap.x0 + flap.x1) / 2; w.skin = null;
  for (let i = 0; i < 9; i++) { const a = flap.x0 + (flap.x1 - flap.x0) * i / 9; w.at(0, flap.y1 + .03, Z + .06, 0, -.98).slab(a + .008, a + (flap.x1 - flap.x0) / 9 - .008, -1.38, 0, -.03, .012 + dice.range(0, .015), mix(faded, INK.timber, dice.next() * .7), { skip: 'u', tone: dice.range(.8, 1.15) }); }
  for (const y of [-.2, -1.15]) w.slab(flap.x0, flap.x1, y - .05, y + .05, -.07, -.03, beam, { skip: 'f' }); w.home();
  const tip: P3 = [0, flap.y1 + .03 - 1.3 * Math.cos(.98), Z + .06 + 1.3 * Math.sin(.98)]; for (const x of [flap.x0 + .2, flap.x1 - .25]) w.bar([x, flap.y0, Z + .1], [x + .05, tip[1], tip[2] - .05], .026, INK.bambooDry, 4);
  const room = [mix('#1a0d06', '#6b3512', .1), mix('#1a0d06', '#b86a26', .8), mix('#1a0d06', '#8a4a1a', .5), '#120a06'];
  glow.face([[flap.x0, flap.y0, -.34], [fx, flap.y0, -.34], [fx, flap.y1, -.34], [flap.x0, flap.y1, -.34]], [room[0], room[1], room[2], room[3]]); glow.face([[fx, flap.y0, -.34], [flap.x1, flap.y0, -.34], [flap.x1, flap.y1, -.34], [fx, flap.y1, -.34]], [room[1], room[0], room[3], room[2]]);
  for (const x of [flap.x0 + .8, flap.x1 - .8]) w.bar([x, flap.y0, -.05], [x, flap.y1, -.05], .032, beam, 4);
  // Tiles over one house, iron over the other; the rafters stand out under both.
  const eave: P2 = [1.0, 6.34], ridge: P2 = [-2.95, 8.72];
  w.skin = null; w.face([[L - .12, ridge[1] - .1, ridge[0]], [R + .12, ridge[1] - .1, ridge[0]], [R + .12, eave[1] - .06, eave[0]], [L - .12, eave[1] - .06, eave[0]]], beam, .5);
  tiles(w, L - .15, .02, eave, ridge, TILE, 3, 2, .02); corrugated(w, .04, R + .15, [eave[0] + .05, eave[1] - .02], [ridge[0], ridge[1] - .06], INK.ironPale, 5, { sheets: 5, pitch: .2, both: false });
  w.skin = wood(4); for (let i = 0; i < 12; i++) { const x = L + .1 + i * .745; w.bar([x, eave[1] + .36, .1], [x, eave[1] - .06, eave[0] - .06], .055, beam, 4, true); } w.slab(L - .15, R + .15, eave[1] - .1, eave[1] + .02, eave[0] - .1, eave[0] - .03, beam, { cut: 2, tone: 1.2 });
  w.bar([L - .15, ridge[1] + .03, ridge[0]], [R + .15, ridge[1] + .03, ridge[0]], .11, TILE, 4, true);
  // The awning, on struts from the wall.
  corrugated(w, L + .05, -.1, [1.62, 2.66], [.02, 3.2], INK.iron, 2, { sheets: 4 }); corrugated(w, .02, R - .05, [1.5, 2.62], [.02, 3.16], INK.iron, 8, { sheets: 4 });
  w.bar([L + .05, 2.68, 1.42], [R - .1, 2.64, 1.38], .045, beam, 4, true); for (const x of [L + .12, -1.9, .06, 2, R - .12]) w.bar([x, 2.15, .02], [x, 2.66, 1.4], .034, beam, 4);
  boards(w, g[0].x0, g[0].x1, .22, 2.82, -.08, INK.timber); gate(w, g[1].x0, g[1].x1, .24, 2.8, -.1, mix(INK.iron, INK.cream, .3), .15); w.slab(g[1].x0, g[1].x1, .22, 2.8, -.5, -.46, INK.shutterBrown, { skip: 'blrud', cut: 5, tone: .55 });
  blind(w, -1.86, -.46, 5.62, 6.34, .62); current(w, .02, 5.95, Z + .1, 4.0); w.skin = null; birdcage(w, -2.1, 5.35, .72, .52); aerial(w, 2.6, 8.4, -2.5, 1.9, -.35, INK.bambooDry); potted(h, -.95, 4.32, .32, .22, 1);
  w.skin = plaster(9, 7); w.uneven = .1; flanks(w, L, R, 6.75, 2.95, cream, .61);
  h.lamp([fx, 4.75, .85], LAMPLIGHT, .8); h.lamp([-2.8, 5.1, .75], LAMPLIGHT, .8);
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
/** 3: nobody has lived here for a long time. */
function ruinPair(): GroveModel {
  const dice = new Dice(1954), h = new Piece(dice), { solid: w, leaf } = h, L = -4.2, R = 4.2, ink = mix(INK.ochre, INK.concrete, .42), trim = mix(INK.cream, INK.concrete, .45), green = INK.shutterGreen;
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
  leafOf(win[0], 1, .35, { gaps: .15 }); leafOf(win[1], 1, .04, { gaps: .3 }); leafOf(win[1], -1, .12, { gaps: .2 }); shutter(h, [win[2].x1 + .1, 3.72, .12], .57, 2.3, -1, .25, { ink: mix(green, INK.timber, .4), gaps: .25, tilt: -.3 }); leafOf(win[3], 1, 2.5, { gaps: .35 });
  const rusty = mix(INK.rust, INK.ironDark, .45); gate(w, g[0].x0, g[0].x0 + 1.75, .24, 2.92, -.1, rusty, .13); w.at(-1.05, .2, -.12, 0, .12, .16); gate(w, -.35, .3, .1, 2.6, 0, rusty, .09); w.home();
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

/** The front of a planter's villa. The roof went years ago: one sees the night through its upper windows. */
function villa(): GroveModel {
  const dice = new Dice(1926), h = new Piece(dice), { solid: w, leaf } = h, L = -7, R = 7, ink = mix(INK.ochre, '#b98a3a', .3), trim = mix(INK.cream, INK.ochre, .2), green = INK.shutterGreen, at = [-5.25, -2.65, 0, 2.65, 5.25];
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
  for (const [i, [x, d]] of ([[-6.7, 3.6], [-6.3, 2.2], [3.5, 2.6], [4.9, 3.4], [5.9, 4.2], [6.5, 2.8]] as P2[]).entries()) creeper(leaf, [x, top(x) + .05, .12], d, i * 2.9 + 4, mix(INK.leafDark, INK.leaf, .3 + .5 * dice.next()), .28);
  return h.model(crooked(3.7, 1));
}

// --------------------------------------------------------------------------------------------------------------- words
// Plain capitals of one stroke, a unit high, as a sign painter bends or draws them. The marks belong to the letter: horn and
// hook of Ở, horn and acute of Ớ, circumflex and acute of Ố.
interface Glyph { wide: number; lines: P2[][] }
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(from, to, i / n) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const GLYPHS: Readonly<Record<string, Glyph>> = {
  A: { wide: .78, lines: [[[0, 0], [.39, 1], [.78, 0]], [[.14, .33], [.64, .33]]] },
  C: { wide: .72, lines: [arc(.4, .5, .4, .5, 48, 312, 10)] },
  E: { wide: .54, lines: [[[.54, 1], [0, 1], [0, 0], [.54, 0]], [[0, .52], [.46, .52]]] },
  H: { wide: .66, lines: [[[0, 0], [0, 1]], [[.66, 0], [.66, 1]], [[0, .5], [.66, .5]]] },
  O: { wide: .8, lines: [arc(.4, .5, .4, .5, 90, 450, 14)] },
  P: { wide: .6, lines: [[[0, 0], [0, 1], [.32, 1], ...arc(.32, .74, .28, .26, 60, -60, 4), [.32, .48], [0, .48]]] },
  S: { wide: .58, lines: [[...arc(.29, .75, .27, .25, 35, 270, 6), ...arc(.29, .25, .29, .25, 90, -145, 6).slice(1)]] },
  T: { wide: .68, lines: [[[0, 1], [.68, 1]], [[.34, 1], [.34, 0]]] },
  U: { wide: .68, lines: [[[0, 1], ...arc(.34, .34, .34, .34, 180, 360, 6), [.68, 1]]] },
  X: { wide: .7, lines: [[[0, 0], [.7, 1]], [[0, 1], [.7, 0]]] },
  Y: { wide: .74, lines: [[[0, 1], [.37, .48], [.74, 1]], [[.37, .48], [.37, 0]]] },
};
/** A mark: `m` is the middle of the letter, `r` its right side. */
const MARKS: Readonly<Record<string, (m: number, r: number, letter: string) => P2[]>> = {
  horn: (_m, r, letter) => letter === 'O' ? [[r - .1, .84], [r + .04, .88], [r + .13, .98], [r + .11, 1.12]] : [[r, .86], [r + .13, .89], [r + .21, .99], [r + .19, 1.13]],
  hook: m => [[m - .11, 1.34], [m - .06, 1.42], [m + .04, 1.43], [m + .1, 1.36], [m + .07, 1.29], [m, 1.25], [m, 1.18]],
  acute: m => [[m - .05, 1.18], [m + .13, 1.39]],
  grave: m => [[m + .05, 1.17], [m - .13, 1.38]],
  circumflex: m => [[m - .19, 1.15], [m, 1.32], [m + .19, 1.15]],
  /** The acute of Ố stands at the right shoulder of its circumflex. */
  acuteBeside: m => [[m + .2, 1.33], [m + .36, 1.52]],
};
/** `O.horn.hook` and so on, a space between words. The lines, and how wide it all is. */
function setWord(letters: readonly string[], gap = .24): { lines: P2[][]; wide: number } {
  const lines: P2[][] = []; let x = 0;
  for (const letter of letters) {
    if (letter === ' ') { x += .34; continue; }
    const [name, ...marks] = letter.split('.'), g = GLYPHS[name];
    for (const line of [...g.lines, ...marks.map(k => MARKS[k](g.wide / 2, g.wide, name))]) lines.push(line.map(([a, b]) => [a + x, b] as const));
    x += g.wide + (marks.includes('horn') ? .16 : 0) + gap;
  }
  return { lines, wide: x - gap };
}
/** The two edges of a stroke `half` to each side of its line, mitred at its corners. */
function edges(line: readonly P2[], half: number): { left: P2[]; right: P2[]; closed: boolean } {
  const n = line.length, closed = Math.hypot(line[0][0] - line[n - 1][0], line[0][1] - line[n - 1][1]) < 1e-3, left: P2[] = [], right: P2[] = [];
  const way = (i: number): P2 => { const a = line[i], b = line[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  for (let i = 0; i < n; i++) {
    const before = i ? way(i - 1) : closed ? way(n - 2) : way(0), after = i < n - 1 ? way(i) : closed ? way(0) : way(n - 2), nx = -(before[1] + after[1]), ny = before[0] + after[0], d = Math.hypot(nx, ny) || 1, k = half / Math.max(.45, (nx * -before[1] + ny * before[0]) / d);
    left.push([line[i][0] + nx / d * k, line[i][1] + ny / d * k]); right.push([line[i][0] - nx / d * k, line[i][1] - ny / d * k]);
  }
  return { left, right, closed };
}
/** Letters cut of thin board and nailed on, or painted so thick that they stand up. */
function raised(w: Works, lines: readonly (readonly P2[])[], half: number, z0: number, z1: number, ink: Ink): void {
  for (const line of lines) {
    const { left, right, closed } = edges(line, half), n = line.length;
    for (let i = 0; i < n - 1; i++) {
      const [a, b, c, d] = [right[i], right[i + 1], left[i + 1], left[i]];
      w.face([[a[0], a[1], z1], [b[0], b[1], z1], [c[0], c[1], z1], [d[0], d[1], z1]], ink);
      w.face([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], ink, .7); w.face([[c[0], c[1], z0], [d[0], d[1], z0], [d[0], d[1], z1], [c[0], c[1], z1]], ink, .7);
    }
    if (!closed) for (const [p, q] of [[left[0], right[0]], [right[n - 1], left[n - 1]]]) w.face([[p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1]], ink, .7);
  }
}
/** Glass tube along the lines, and the light it lays on the board behind it (`shine` wide). */
function tubes({ glow, solid }: Piece, lines: readonly (readonly P2[])[], r: number, z: number, board: number, colour: string, shine: number, plate: Ink): void {
  const core = mix(colour, '#ffffff', .55), rim = mix(colour, '#000000', .12), near = mix(plate, colour, .34), far = mix(plate, '#000000', .85);
  for (const line of lines) {
    const pipe = sweep(line.map(([x, y]) => ({ at: new THREE.Vector3(x, y, z), radius: r })), 4, colour), p = pipe.getAttribute('position'), c = pipe.getAttribute('color');
    for (let i = 0; i < p.count; i++) (p.getZ(i) > z + r * .3 ? core : rim).toArray(c.array as Float32Array, i * 3);
    glow.add(pipe);
    const { left, right } = edges(line, shine);
    for (let i = 0; i < line.length - 1; i++) { const [a, b] = [line[i], line[i + 1]]; for (const [e, s] of [[left, 1], [right, -1]] as const) { const q = [a, b, e[i + 1], e[i]].map(([x, y]) => [x, y, board] as const); glow.face(s > 0 ? q : [...q].reverse(), s > 0 ? [near, near, far, far] : [far, far, near, near]); } }
    const m = line[Math.floor(line.length / 2)]; solid.bar([m[0], m[1], board], [m[0], m[1], z], r * .5, INK.iron, 3);
  }
}
const fit = (lines: readonly P2[][], s: number, stretch: number, dx: number, dy: number): P2[][] => lines.map(line => line.map(([x, y]) => [x * s * stretch + dx, y * s + dy] as const));
/** A shop board: a panel in a frame. */
function panel(w: Works, wide: number, high: number, deep: number, ink: Ink, frame: Ink, rim = .05): void {
  const x = wide / 2, y = high / 2; w.slab(-x + rim, x - rim, -y + rim, y - rim, 0, deep * .72, ink, { skip: 'lrud', cut: Math.max(1, Math.round(wide / .7)) });
  for (const s of [-1, 1]) { w.slab(-x, x, s > 0 ? y - rim : -y, s > 0 ? y : -y + rim, 0, deep, frame, { skip: '', tone: 1.05 }); w.slab(s > 0 ? x - rim : -x, s > 0 ? x : -x + rim, -y + rim, y - rim, 0, deep, frame, { skip: 'ud' }); }
}
function fluorescent({ solid: w, glow }: Piece, y: number, z: number, long: number, part = 1): void {
  const x = long / 2, tin = mix(INK.ironPale, INK.cream, .3); w.drawn([[z, y - .05], [z + .035, y - .05], [z + .06, y], [z + .035, y + .05], [z, y + .05]], -x, x, tin, { open: [4], tones: [.8, 1, 1.1, 1.1] });
  for (const s of [-1, 1]) w.slab(s * x - .03, s * x + .03, y - .065, y + .065, z, z + .13, tin, { skip: 'b' });
  if (part === 1) { const g = new THREE.CylinderGeometry(.024, .024, long - .06, 6, 1, true).rotateZ(Math.PI / 2); glow.add(g, '#e4f8ee', 0, y, z + .1); }
}
const COLD = '#d6f2e4';
function word(v: number): GroveModel {
  const h = new Piece(new Dice(200 + v)), { solid: w, glow } = h, weather: Skin = (p, c) => { c.multiplyScalar(1 + .16 * noise3(p.x * 2.6, p.y * 3.1, v)); c.lerp(RUST, (v < 2 ? .16 : .3) * smooth((noise3(p.x * 1.7 + 4, p.y * 2.4, v + 3) - .12) / .5)); c.lerp(MOULD, .4 * smooth((-p.y - .12) / .5)); };
  if (v === 0) {
    const plate = '#1d2833', blue = '#6fb7ff', s = .58; w.skin = weather; panel(w, .8, 2.4, .14, plate, INK.iron, .045);
    for (const [i, [letter, y]] of ([['P', .53], ['H', -.12], ['O.horn.hook', -1.06]] as [string, number][]).entries()) { const { lines, wide } = setWord([letter]); tubes(h, fit(lines, s, 1.12, -(wide - (i === 2 ? .02 : 0)) * s * .56, y), .02, .16, .108, blue, .085, plate); }
    w.skin = iron(2); for (const y of [-.85, .85]) w.slab(-.05, .05, y - .05, y + .05, -.0, .02, INK.iron, { skip: 'b' }); w.bar([.3, 1.18, .07], [.3, 1.34, .03], .02, INK.ironDark, 3);
    h.lamp([0, -.1, .75], blue, 2.5);
  } else if (v === 1) {
    const plate = '#2b2226', pink = '#e58aa0', { lines, wide } = setWord(['C', 'A.grave', ' ', 'P', 'H', 'E.circumflex']), s = .4, stretch = 2.3 / (wide * s); w.skin = weather; w.at(0, .07, 0); panel(w, 2.6, .86, .13, plate, INK.iron, .04); w.home();
    tubes(h, fit(lines, s, stretch, -1.15, -.26), .0175, .15, .1, pink, .06, plate); h.lamp([0, 0, .7], pink, 2.5);
  } else {
    const [letters, wide, high, plate, ink, frame] = v === 2 ? [['H', 'O.horn.acute', 'T', ' ', 'T', 'O.acute', 'C'], 2.7, .86, mix('#2c3a3c', INK.shutterBlue, .2), mix(INK.cream, INK.straw, .3), INK.timberDark] as const // (dark: nothing pale with writing on it hangs near a clue)
      : v === 3 ? [['S', 'U.horn.hook', 'A', ' ', 'X', 'E'], 2.7, .94, mix('#33454f', INK.shutterBlue, .3), mix(INK.cream, INK.straw, .25), INK.timber] as const
        : [['T', 'H', 'U', 'O.circumflex.acuteBeside', 'C', ' ', 'T', 'A.circumflex', 'Y'], 3.3, .9, mix('#cfd8cf', INK.cream, .35), '#1f3f4a', INK.ironPale] as const;
    const set = setWord(letters, v === 4 ? .22 : .26), s = v === 4 ? .43 : .42, left = v === 3 ? .62 : 0, stretch = Math.min(1.35, (wide - .34 - left) / (set.wide * s)), long = set.wide * s * stretch;
    w.skin = weather; panel(w, wide, high, .09, plate, frame, .05); w.skin = (p, c) => { c.multiplyScalar(1 + .12 * noise3(p.x * 4, p.y * 4, v)); };
    const lines = fit(set.lines, s, stretch, -long / 2 + left / 2, -high / 2 + .115), mark = -high / 2 + .115 + s * 1.09;
    raised(w, lines.filter(line => line[0][1] < mark), .031, .06, .083, ink); raised(w, lines.filter(line => line[0][1] >= mark), .024, .06, .083, ink);
    if (v === 2) {
      // A bulb under a tin shade, on a bent pipe over the board.
      w.skin = iron(3, .4); const pipe: P3[] = [[0, .33, .06], [0, .6, .1], [0, .74, .26], [0, .7, .44]]; for (let i = 0; i < 3; i++) w.bar(pipe[i], pipe[i + 1], .02, INK.ironDark, 4);
      const shade: P2[] = [[.21, -.11], [.13, .0], [.05, .06], [0, .07]]; w.turned(shade, 9, INK.ironPale, 0, .64, .46); w.turned([[.045, .05], [.12, 0], [.205, -.108]].reverse() as unknown as P2[], 9, INK.cream, 0, .635, .46);
      glow.add(new THREE.SphereGeometry(.055, 7, 5), INK.bulb, 0, .57, .46); h.lamp([0, .5, .6], '#ffc27a', 2.4);
    } else if (v === 3) {
      // A wheel, for those who cannot read.
      const c: P2 = [-wide / 2 + .44, 0], ring = arc(c[0], c[1], .235, .235, 0, 360, 14); raised(w, [ring], .026, .06, .083, ink); raised(w, [0, 60, 120].map(a => arc(c[0], c[1], .23, .23, a, a + 180, 1)), .011, .06, .076, ink); raised(w, [arc(c[0], c[1], .045, .045, 0, 360, 6)], .02, .06, .086, ink);
    } else {
      w.skin = iron(6, .25); for (const x of [-.45, .45]) { w.bar([x, .38, .05], [x, .52, .2], .016, INK.ironDark, 3); w.bar([x, .52, .2], [x, .54, .36], .016, INK.ironDark, 3); }
      w.at(0, .52, .36, 0, .7); glow.at(0, .52, .36, 0, .7); fluorescent(h, 0, 0, 1.24); w.home(); glow.home(); h.lamp([0, .34, .65], COLD, 2.5);
    }
  }
  return h.model();
}
function tube(v: number): GroveModel {
  const h = new Piece(new Dice(300 + v)), { solid: w } = h; w.skin = iron(v * 3 + 1, v === 1 ? .6 : .3);
  if (v < 2) fluorescent(h, 0, 0, 1.24, v ? 0 : 1);
  if (v === 0) h.lamp([0, -.12, .5], COLD, 2.5);
  else if (v === 1) {
    // What is left of it: a stump in one holder, its end in splinters.
    w.skin = null; const g = new THREE.CylinderGeometry(.024, .024, .5, 7, 1, true), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) + [.02, .09, -.05, .05, .12, -.02, .07, .02][i % 8]); g.computeVertexNormals();
    w.at(-.31, -.012, .1, 0, 0, Math.PI / 2 - .04).add(g, '#b9c6bf').home(); w.bar([.57, 0, .1], [.5, -.02, .1], .012, INK.brass, 3);
  } else {
    const pink = '#e58aa0'; w.slab(-.05, .05, -.93, .93, 0, .035, mix(INK.ironPale, INK.iron, .5), { bevel: .012, foot: .8 }); for (const y of [-.88, .88]) w.slab(-.04, .04, y - .045, y + .045, .03, .11, INK.ironDark);
    tubes(h, [[[0, -.86], [0, -.3], [0, .3], [0, .86]]], .023, .085, .037, pink, .046, INK.iron); h.lamp([0, 0, .55], pink, 2.5);
  }
  return h.model();
}

// ------------------------------------------------------------------------------------------------------ what stands about
function hurricane(w: Works, glow: Works, x: number, y: number, z: number, s = .45): void {
  const tin = mix(INK.ironPale, INK.brass, .25), k = s / .42; w.turned([[.1, 0], [.125, .03], [.12, .07], [.06, .105]].map(([r, h]) => [r * k, h * k] as const), 8, tin, x, y, z);
  w.turned([[.065, .27], [.1, .285], [.055, .34], [.06, .38], [0, .42]].map(([r, h]) => [r * k, h * k] as const), 8, tin, x, y, z);
  const glass = new THREE.LatheGeometry([[.052, .1], [.088, .17], [.075, .23], [.05, .275]].map(([r, h]) => new THREE.Vector2(r * k, h * k)), 8), p = glass.getAttribute('position'), c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) mix('#ffe7ae', '#e0862c', clamp(Math.abs(p.getY(i) / k - .175) / .1, 0, 1)).toArray(c, i * 3); glass.setAttribute('color', new THREE.BufferAttribute(c, 3)); glow.add(glass, '#fff', x, y, z);
  for (const q of [-1, 1]) { w.bar([x + q * .115 * k, y + .05 * k, z], [x + q * .13 * k, y + .2 * k, z], .011 * k, tin, 3); w.bar([x + q * .13 * k, y + .2 * k, z], [x + q * .07 * k, y + .33 * k, z], .011 * k, tin, 3); w.bar([x + q * .1 * k, y + .28 * k, z], [x, y + .56 * k, z], .008 * k, INK.ironDark, 3); }
}
function streetlamp(): GroveModel {
  const h = new Piece(new Dice(61)), { solid: w, glow } = h, post = INK.concrete;
  w.skin = (p, c) => { contactDark(p, c); c.multiplyScalar(1 + .16 * noise3(p.x * 9, p.y * .9, 2)); c.lerp(MOULD, .35 * smooth((noise3(p.x * 7 + 1, p.y * .55, 5) - .1) / .5)); };
  w.slab(-.23, .23, -.3, .5, -.23, .23, post, { skip: 'bd', bevel: .05 }); w.slab(-.23, .23, -.3, .5, -.23, -.1, post, { skip: 'fd' });
  for (const [a, b, r, q] of [[.4, 3.4, .155, .13], [3.4, 6.5, .13, .1]]) w.bar([0, a, 0], [0, b, 0], r * 1.12, post, 8, b > 6, q * 1.12);
  w.skin = iron(5, .55); for (const y of [5.7, 6.25]) w.round(.15, .15, .07, 8, INK.ironDark, 0, y, 0, { open: true });
  const line = new THREE.CatmullRomCurve3([[-.06, 5.72], [-.4, 6.24], [-.95, 6.55], [-1.5, 6.6], [-1.8, 6.38]].map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(9).map(at => ({ at, radius: .044 })); w.add(sweep(line, 5, INK.ironDark)); w.bar([-.06, 6.25, 0], [-.92, 6.52, 0], .024, INK.ironDark, 3);
  w.turned([[.36, -.16], [.33, -.08], [.16, .06], [.07, .1], [.06, .2]], 10, INK.iron, -1.8, 6.24, 0); w.turned([[.06, .04], [.15, .03], [.345, -.155]].reverse() as unknown as P2[], 10, INK.cream, -1.8, 6.24, 0);
  glow.add(new THREE.SphereGeometry(.1, 8, 6), '#dff4ee', -1.8, 6.12, 0); w.slab(-.11, .11, 1.5, 1.95, .1, .27, INK.iron, { bevel: .02 });
  h.lamp([-1.8, 5.95, 0], '#bfe3dd', 6);
  return h.model(p => { p.x += .006 * p.y; });
}
const contactDark = (p: THREE.Vector3, c: THREE.Color): void => { c.lerp(DAMP, .6 * (1 - smooth(p.y / .8))).multiplyScalar(1 - .4 * (1 - smooth(p.y / .6))); };
/** A low wooden stool, its top `high`. */
function stool(w: Works, x: number, z: number, ry: number, high = .29, wide = .36, ink: Ink = INK.timber): void {
  w.at(x, 0, z, ry); const h = wide / 2; w.slab(-h, h, high - .045, high, -h * .8, h * .8, ink, { skip: '', bevel: .014, tone: 1.1 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) w.bar([a * h * .95, 0, b * h * .78], [a * h * .72, high - .04, b * h * .56], .027, ink, 4);
  for (const b of [-1, 1]) w.bar([-h * .85, high * .42, b * h * .66], [h * .85, high * .42, b * h * .66], .016, ink, 3); w.home();
}
/** A wicker basket: light and dark by turns, over and under. */
function basket(w: Works, x: number, y: number, z: number, r: number, high: number, over = false): void {
  const n = 9, rows = 3, ink = INK.bambooDry, radius = (k: number): number => r * (.68 + .32 * Math.sin(k * 1.5));
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const [a, b] = [i / n * Math.PI * 2, (i + 1) / n * Math.PI * 2], [k0, k1] = [j / rows, (j + 1) / rows], p = (t: number, k: number): P3 => [x + Math.cos(t) * radius(k), y + (over ? 1 - k : k) * high, z - Math.sin(t) * radius(k)], q = [p(a, k0), p(b, k0), p(b, k1), p(a, k1)]; w.face(over ? [...q].reverse() : q, ink, (i + j) % 2 ? 1.12 : .62); }
  const lid = Array.from({ length: n }, (_, i): P3 => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * radius(over ? 0 : 1) * .97, y + high * (over ? 1 : .9), z - Math.sin(a) * radius(over ? 0 : 1) * .97]; }); w.face(lid, over ? ink : INK.timberDark, over ? .9 : .5);
  w.add(new THREE.TorusGeometry(radius(1), .018, 3, n), INK.bambooDark, x, y + (over ? .015 : high), z, 0, Math.PI / 2);
}
function hat(w: Works, x: number, y: number, z: number, rx = 0, rz = 0): void {
  w.at(x, y, z, .4, rx, rz); w.round(.012, .225, .22, 12, mix(INK.straw, INK.cream, .55), 0, .11, 0); w.add(new THREE.RingGeometry(.0, .222, 12, 1).rotateX(Math.PI / 2), INK.strawDark, 0, .004, 0); w.round(.13, .137, .012, 12, INK.strawDark, 0, .092, 0); w.home();
}
/** A noodle seller's cart, left as he had to leave it: the coals are still red under the pot. */
function cart(): GroveModel {
  const h = new Piece(new Dice(77)), { solid: w, leaf, glow, dice } = h, ink = mix(INK.timber, INK.shutterBlue, .18), dark = INK.timberDark, pale = INK.timberPale;
  w.skin = (p, c) => { c.multiplyScalar((1 + .16 * noise3(p.x * 3, p.y * 7, p.z * 3)) * (1 - .45 * (1 - smooth(p.y / .8)))); };
  // The body of boards, with the mouth of the stove in its front; the counter.
  for (const [a, b, c, d] of [[-.98, -.88, .46, .95], [-.38, .76, .46, .95], [-.88, -.38, .46, .52], [-.88, -.38, .8, .95]]) for (let i = 0, n = Math.max(1, Math.round((d - c) / .165)); i < n; i++) w.slab(a, b, lerp(c, d, i / n) + .004, lerp(c, d, (i + 1) / n) - .004, .3, .39, ink, { skip: 'blrd', bevel: .01, tone: dice.range(.82, 1.15) });
  w.slab(-.98, .76, .46, .95, -.39, .33, dark, { skip: 'f', tone: .9 }); w.slab(-1.04, .84, .95, 1.0, -.44, .48, pale, { skip: '', bevel: .016, cut: 3 });
  w.skin = null; w.face([[-.88, .52, .31], [-.38, .52, .31], [-.38, .8, .31], [-.88, .8, .31]], '#0f0b08'); w.slab(-.9, -.36, .5, .535, .33, .43, INK.ironDark, { skip: 'b' });
  for (let i = 0; i < 9; i++) { const x = -.83 + i % 5 * .1 + (i > 4 ? .05 : 0), y = i > 4 ? .6 : .545, s = dice.range(.045, .07), k = dice.next(); glow.face([[x - s, y - .01, .335], [x + s, y - .015, .335], [x + s * .9, y + s * .9, .32], [x - s * .3, y + s * 1.25, .32]], [mix('#5a1a08', '#ff8a2e', k), mix('#5a1a08', '#e0561c', k), '#7a2a10', mix('#7a2a10', '#ffb04a', k)]); }
  for (const x of [-.76, -.63, -.5]) w.bar([x, .53, .37], [x, .8, .37], .013, INK.ironDark, 3);
  // The pot, its lid pushed aside.
  w.skin = iron(3, .12); const tin = '#9c9f9b'; w.turned([[.2, -.1], [.27, 0], [.285, .3], [.31, .315], [.31, .345], [.27, .345], [.25, .3], [0, .29]], 12, tin, -.62, 1.0, .02); w.at(-.55, 1.375, .03, 0, .1, -.16).turned([[.29, -.012], [.28, .02], [.05, .075], [.03, .11], [.05, .13], [0, .14]], 12, tin).home();
  for (const s of [-1, 1]) { w.bar([-.62 + s * .28, 1.24, .02], [-.62 + s * .36, 1.27, .02], .018, INK.ironDark, 3); w.bar([-.62 + s * .36, 1.27, .02], [-.62 + s * .36, 1.2, .02], .018, INK.ironDark, 3); }
  // The glass box: a frame, bowls, a net of noodles; the back is board.
  w.skin = null; const [a, b, y0, y1, z0, z1] = [-.2, .74, 1.0, 1.46, -.3, .3]; w.slab(a, b, y0, y1, z0, z0 + .04, mix(INK.glass, dark, .4), { skip: 'lrud' });
  for (const x of [a, b]) { for (const z of [z0, z1]) w.bar([x, y0, z], [x, y1, z], .026, pale, 4); w.bar([x, y1, z0], [x, y1, z1], .026, pale, 4); } for (const z of [z0, z1]) for (const y of [y1, z > 0 ? y0 + .02 : y0]) w.bar([a, y, z], [b, y, z], .026, pale, 4); w.bar([.27, y0, z1], [.27, y1, z1], .018, pale, 4);
  w.slab(a + .03, b - .03, 1.225, 1.245, -.26, .22, '#7e8f92', { skip: 'blr' }); for (const [x, n] of [[-.06, 3], [.14, 4], [.42, 2]]) for (let i = 0; i < n; i++) w.round(.075, .042, .05, 7, i % 2 ? '#d9d6c6' : '#b9c4c6', x, 1.27 + i * .034, .08);
  for (const x of [.36, .52, .64]) w.round(.055, .035, .11, 6, mix(INK.straw, INK.cream, .5), x, 1.09, .12); w.round(.09, .05, .08, 7, INK.leafDark, .0, 1.06, .1);
  // Its roof on four sticks, a scalloped cloth round the edge.
  w.skin = wood(6); for (const [x, z] of [[-.96, -.4], [-.96, .42], [.76, -.4], [.76, .42]]) w.bar([x, .95, z], [x, 1.8, z], .024, dark, 4);
  corrugated(w, -1.12, .92, [.64, 1.74], [-.56, 1.9], INK.ironPale, 5, { sheets: 2, pitch: .17, sag: .008 }); w.bar([-1.08, 1.72, .56], [.88, 1.72, .56], .024, dark, 4);
  const n = 9; for (let i = 0; i < n; i++) { const x0 = -1.08 + 1.96 * i / n, x1 = x0 + 1.96 / n, m = (x0 + x1) / 2, cloth = i % 2 ? mix(INK.cloth, INK.clothShade, .4) : mix(INK.shutterBlue, INK.clothShade, .35); leaf.face([[x0, 1.73, .6], [x0, 1.6, .62], [m, 1.53, .63], [x1, 1.6, .62], [x1, 1.73, .6]], cloth, [.8, 1, 1.1, 1, .8], [0, .02, .03, .02, 0]); }
  // Two spoked wheels, the shafts, the leg it stands on.
  for (const z of [-.47, .5]) { w.skin = null; w.add(new THREE.TorusGeometry(.36, .032, 4, 14), INK.rubber, -.12, .39, z); w.round(.055, .055, .12, 6, INK.iron, -.12, .39, z, { open: false, rx: Math.PI / 2 }); for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; w.bar([-.12, .39, z], [-.12 + Math.cos(t) * .35, .39 + Math.sin(t) * .35, z], .011, INK.ironPale, 3); } }
  w.bar([-.12, .39, -.5], [-.12, .39, .55], .025, INK.ironDark, 4); w.skin = wood(1);
  for (const z of [-.33, .35]) { w.bar([.7, .72, z], [1.32, .84, z], .03, pale, 4, true); w.bar([.62, .5, z], [.68, .0, z * 1.05], .03, dark, 4); } w.bar([1.3, .835, -.33], [1.3, .835, .35], .024, pale, 4);
  // The lantern on its hook, a ladle, two stools.
  w.skin = null; w.bar([-1.04, 1.74, .5], [-1.04, 1.76, .78], .014, INK.ironDark, 3); w.bar([-1.04, 1.76, .78], [-1.04, 1.68, .78], .012, INK.ironDark, 3); hurricane(w, glow, -1.04, 1.1, .78, .43);
  w.bar([.84, 1.5, .5], [.84, 1.15, .52], .011, INK.ironPale, 3); w.round(.05, .03, .05, 6, INK.ironPale, .84, 1.12, .52, { open: false });
  w.skin = wood(9); stool(w, -.42, 1.02, .3); stool(w, .42, 1.12, -.5); w.skin = null; w.round(.085, .045, .06, 8, '#d9d6c6', .44, .325, 1.1, { open: true }); w.round(.075, .07, .01, 8, '#6d5a3c', .44, .335, 1.1, { open: false });
  h.lamp([-1.04, 1.25, 1.0], LAMPLIGHT, 3); h.lamp([-.63, .62, .75], INK.ember, .8, 9);
  return h.model();
}
/** Stalls shut for the night: goods under a tied-down sheet, mats, baskets one on the other. */
function stall(v: number): GroveModel {
  const h = new Piece(new Dice(400 + v)), { solid: w, leaf } = h, W = v ? 1.35 : 1.6, sheet = v ? INK.canvasDark : mix(INK.canvas, INK.plasterBlue, .25);
  const lump = (x: number): number => .3 + .2 * noise3(x * 1.4, 3 + v * 5) + .16 * noise3(x * 3.1, 9);
  w.skin = wood(v * 4 + 2); for (const x of [-W + .2, 0, W - .2]) for (const z of [-.5, .42]) w.bar([x, 0, z], [x + (x ? -Math.sign(x) * .06 : 0), .68, z * .9], .042, INK.timberDark, 4); w.slab(-W, W, .66, .74, -.62, .58, INK.timber, { skip: '', cut: 2 }); w.bar([-W + .2, .3, .4], [W - .2, .3, .4], .03, INK.timberDark, 4);
  // The sheet: up over what lies there, and down in folds before the table.
  w.skin = (p, c) => { c.multiplyScalar(1 + .22 * noise3(p.x * 1.3, p.y * 2, p.z * 2 + v)); c.lerp(MOULD, .35 * smooth((noise3(p.x * 2 + 5, p.z * 3, p.y) - .1) / .5)); };
  const over = (u: number, k: number): P3 => { const x = lerp(-W - .06, W + .06, u), end = Math.min(1, Math.min(u, 1 - u) * 6), fold = .055 * Math.sin(x * 9 + v) + .03 * Math.sin(x * 17); if (k < .4) { const t = k / .4; return [x, lerp(.3 + .06 * Math.sin(x * 4), .76, t), .64 + fold * (1 - t) + .02]; } const t = (k - .4) / .6; return [x, .76 + lump(x) * end * Math.sin(Math.PI * Math.min(1, t * .92 + .08)) * (1.35 - .3 * t), lerp(.64, -.64, t)]; };
  w.surface(12, 6, over, sheet, { round: false, tone: (u, k) => k < .1 ? .7 : 1 + .12 * Math.sin(u * 40) }); for (const s of [0, 1]) for (let i = 0; i < 3; i++) { const p = over(s, .4 + i * .2), q = over(s, .6 + i * .2); w.face(s ? [[p[0], .4, p[2]], [q[0], .4, q[2]], q, p] : [[q[0], .4, q[2]], [p[0], .4, p[2]], p, q], sheet, .8); }
  w.skin = null; for (const u of [.2, .5, .79]) for (let i = 1; i < 6; i++) { const [p, q] = [over(u, i / 6), over(u + .01, (i + 1) / 6)]; w.bar([p[0], p[1] + .02, p[2] + .02], [q[0], q[1] + .02, q[2] + .01], .018, INK.rope, 3); }
  w.skin = wood(v + 5);
  if (!v) {
    // Four bamboo poles and a sheet of matting over it, let down at one end.
    const pole = [[-W - .1, .85, 2.0], [W + .1, .9, 2.12], [-W - .1, -.75, 2.45], [W + .1, -.75, 2.5]]; for (const [x, z, y] of pole) w.bar([x, -.2, z], [x * .99, y + .08, z], .04, INK.bambooDry, 5, true, .033);
    w.bar([-W - .35, 2.02, .87], [W + .35, 2.14, .92], .03, INK.bambooDry, 4, true); w.bar([-W - .3, 2.47, -.75], [W + .3, 2.52, -.75], .03, INK.bambooDry, 4, true);
    const mat = INK.thatch, roof = (u: number, k: number): P3 => [lerp(-W - .4, W + .4, u), lerp(2.06, 2.55, k) + .1 * u * (1 - k) - .13 * Math.sin(Math.PI * k) - .05 * Math.sin(u * Math.PI * 3) ** 2, lerp(1.22, -.85, k)]; leaf.surface(8, 4, roof, mat, { tone: (u, k) => (Math.round(u * 8) + Math.round(k * 4)) % 2 ? 1.12 : .72, stir: (_u, k) => .03 * (1 - k) });
    leaf.surface(3, 3, (u, k) => [-W - .16 - .04 * Math.sin(k * 6), lerp(.95, 2.2, k), lerp(-.7, .8, u) - .1 * (1 - k)], mat, { tone: (u, k) => (Math.round(u * 3) + Math.round(k * 3)) % 2 ? 1.05 : .7, stir: (_u, k) => .05 * (1 - k) });
    basket(w, 1.95, 0, .5, .34, .3); basket(w, 1.98, .24, .48, .33, .3, true); hat(w, 1.95, .56, .5, .1, -.12); basket(w, -1.2, 0, 1.0, .3, .26, true);
  } else {
    // A market woman's great umbrella, folded and roped, in its stone; baskets in a heap; a carrying pole.
    w.slab(1.45, 1.95, 0, .3, -.05, .45, INK.stone, { skip: 'd', bevel: .05 }); w.slab(1.45, 1.95, 0, .3, -.05, 0, INK.stone, { skip: 'fd' }); w.bar([1.7, .25, .2], [1.78, 2.95, .14], .036, INK.bambooDry, 5, true);
    w.skin = null; const folds = 10, r = [.1, .24, .17, .2, .06], y = [2.78, 1.95, 1.62, 1.35, 1.1]; for (let j = 0; j < 4; j++) for (let i = 0; i < folds; i++) { const at = (q: number, k: number): P3 => { const a = q / folds * Math.PI * 2, d = r[k] * (q % 2 ? 1 : .6); return [1.7 + (y[k] - .25) * .03 + Math.cos(a) * d, y[k] - (k === 4 && q % 2 ? .12 : 0), .2 - (y[k] - .25) * .022 - Math.sin(a) * d]; }; w.face([at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)], j % 2 ? mix(INK.cloth, INK.clothShade, .5) : mix(INK.plasterBlue, INK.shutterBlue, .4), (i % 2 ? 1.08 : .8) * (j === 3 ? .8 : 1)); } w.add(new THREE.TorusGeometry(.17, .02, 3, 8), INK.rope, 1.745, 1.62, .17, 0, Math.PI / 2);
    w.skin = wood(4); for (const [x, y, z, q, over] of [[-1.75, 0, .35, .36, false], [-1.72, .25, .36, .35, false], [-1.78, .5, .33, .35, true], [-1.05, 0, .98, .31, true]] as [number, number, number, number, boolean][]) basket(w, x, y, z, q, .3, over); w.bar([-2.15, .02, .75], [-1.45, 1.62, -.5], .03, INK.bambooDry, 4, true);
    { const [x, y, z] = over(.68, .78); hat(w, x, y - .02, z + .05, .32, .1); }
  }
  return h.model();
}
function awning(v: number): GroveModel {
  const h = new Piece(new Dice(500 + v)), { solid: w, leaf } = h; w.skin = wood(v * 3 + 1); const pole = v ? INK.timber : INK.bambooDry, front = v ? 2.2 : 2.12, z = 1.92;
  for (const x of [-1.8, 1.8]) { w.bar([x, -.3, z - .04], [x * .985, front + .03, z - .06], .05, pole, 5, true, .042); w.bar([x * .985, front - .55, z - .06], [x * .74, front - .02, z - .06], .028, pole, 3); } w.bar([-2.02, front - .01, z - .06], [2.02, front - .03, z - .06], .038, pole, 4, true); w.slab(-2, 2, 2.6, 2.7, 0, .07, INK.timberDark, { skip: 'b' });
  if (v) corrugated(w, -2.03, 1.98, [z + .13, front + .03], [0, 2.74], INK.iron, 3, { sheets: 4, pitch: .2, sag: .025 });
  else {
    const a = mix(INK.canvas, INK.cloth, .35), b = mix(INK.shutterBlue, INK.canvas, .4), n = 10;
    for (let i = 0; i < n; i++) leaf.surface(1, 4, (u, k) => { const x = lerp(-2, 2, (i + u) / n), dip = .16 * Math.sin(Math.PI * k) * (.6 + .4 * Math.cos(x * Math.PI / 1.0)) + .03 * noise3(x * 2, k * 3); return [x, lerp(front + .02, 2.72, k) - dip, lerp(z, 0, k)]; }, i % 2 ? b : a, { tone: (_u, k) => .8 + .3 * k + .14 * noise3(i * 1.7, k * 4), stir: (_u, k) => .05 * Math.sin(Math.PI * k) });
    for (let i = 0; i < n; i++) { const x0 = lerp(-2, 2, i / n), x1 = x0 + .4, m = x0 + .2; if (i !== 6) leaf.face([[x0, front + .02, z], [x0, front - .16, z + .03], [m, front - .26, z + .04], [x1, front - .16, z + .03], [x1, front + .02, z]], i % 2 ? b : a, [.85, 1, 1.1, 1, .85], [0, .03, .045, .03, 0]); }
  }
  return h.model();
}
/** A line between two walls with a family's washing on it: shirts, a pair of trousers, a sheet, a child's things. */
function washing(): GroveModel {
  const h = new Piece(new Dice(600)), { solid: w, leaf } = h, on = (x: number): number => -.17 * (1 - (x / 2.5) ** 2);
  for (let i = 0; i < 6; i++) { const a = -2.5 + i * 5 / 6, b = a + 5 / 6; w.bar([a, on(a), 0], [b, on(b), 0], .014, INK.rope, 3); }
  const pale = mix('#34465a', INK.clothShade, .22), cloth = (x0: number, x1: number, long: number, ink: Ink, nx: number, ny: number, seed: number, wide: (k: number, u: number) => number = () => 1): void => {
    const c = (x0 + x1) / 2; leaf.surface(nx, ny, (u, v) => { const k = 1 - v, x = c + (lerp(x0, x1, u) - c) * wide(k, u); return [x, on(x) + .015 - long * k - .03 * Math.sin(u * Math.PI) * (1 - k), .07 * Math.sin(u * 9 + seed) * k + .14 * k * k + .03 * Math.sin(k * 7 + seed)]; }, ink, { tone: (u, v) => 1 + .14 * Math.sin(u * 9 + seed + .8) - .12 * (1 - v), stir: (_u, v) => .1 * (1 - v) });
    for (const x of [x0 + .06, x1 - .06]) w.slab(x - .014, x + .014, on(x) - .05, on(x) + .05, -.02, .02, INK.timberPale, { skip: 'blrud' });
  };
  cloth(-2.2, -1.5, 1.05, mix('#4a3a34', pale, .3), 4, 3, 1); cloth(1.45, 2.1, .8, mix('#26323e', INK.plasterBlue, .2), 4, 2, 5);
  const shirt = (c: number, s: number, ink: Ink, seed: number): void => { cloth(c - .27 * s, c + .27 * s, .78 * s, ink, 4, 3, seed, k => 1 + .12 * k); for (const q of [-1, 1]) { const y = on(c), at = (dx: number, dy: number, z: number): P3 => [c + q * dx * s, y - dy * s, z]; const arm = [at(.26, .0, 0), at(.27, .2, .02), at(.44, .5, .07), at(.56, .42, .08)]; leaf.face(q > 0 ? arm : [...arm].reverse(), ink, q > 0 ? [1, .8, 1, 1.1] : [1.1, 1, .8, 1], q > 0 ? [0, .02, .08, .08] : [.08, .08, .02, 0]); } };
  shirt(-.72, 1, mix(pale, INK.plasterGreen, .45), 2); shirt(.98, .72, mix(INK.straw, pale, .5), 4);
  for (const q of [-1, 1]) cloth(.18 + q * .13 - .125, .18 + q * .13 + .125, 1.02, '#34383c', 2, 3, 3 + q, k => 1.05 - .15 * k); cloth(.04, .32, .3, '#34383c', 2, 1, 3);
  return h.model();
}
function stools(): GroveModel {
  const h = new Piece(new Dice(700)), { solid: w } = h; w.skin = (p, c) => { c.multiplyScalar((1 + .18 * noise3(p.x * 4, p.y * 6, p.z * 4)) * (1 - .4 * (1 - smooth(p.y / .3)))); };
  w.at(0, 0, 0, .12); for (let i = 0; i < 4; i++) w.slab(-.44, .44, .44, .49, -.3 + i * .15 + .005, -.3 + (i + 1) * .15 - .005, INK.timber, { skip: 'd', tone: [1, 1.15, .85, 1.05][i] }); for (const a of [-1, 1]) for (const b of [-1, 1]) w.bar([a * .4, 0, b * .26], [a * .37, .45, b * .24], .032, INK.timberDark, 4); for (const b of [-1, 1]) w.slab(-.38, .38, .36, .43, b * .24 - .015, b * .24 + .015, INK.timberDark, { skip: 'u' }); w.home();
  stool(w, -.78, .25, .5); stool(w, .76, .34, -.35); stool(w, .1, -.72, .15);
  w.skin = null; const china = '#c9cfc9'; w.turned([[.05, 0], [.095, .05], [.085, .12], [.04, .15], [.018, .185], [0, .19]], 8, china, -.12, .49, .02); w.bar([-.04, .55, .03], [.06, .62, .06], .018, china, 3); w.bar([-.2, .6, .01], [-.24, .54, 0], .012, china, 3);
  for (const [x, z] of [[.14, .12], [.24, -.08]]) w.round(.034, .026, .07, 6, '#8fa6a6', x, .525, z);
  return h.model();
}
/** A piece of pavement and its kerb: long slabs in bond, a few lifted by roots, one broken. No two alike, no hole, no pattern:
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
  w.home(); for (const [x, z] of [[.42, -.62], [-1.06, -.9]]) blade(leaf, [x, .1, z], [dice.range(-.7, .7), 1, dice.range(-.5, .7)], dice.range(.25, .42), .03, .12, INK.leaf, .03, 1);
  return h.model();
}

/** Where a word goes on a front (`groveword`, its back to the wall): front 0 has a blank board for one over each door, its
 * middle at x -2.1 or 2.1, y 3.42, z .08; on front 1 it stands on the edge of the canopy (x -2.4, y 4.42, z 1.1). */
const pick = (list: readonly (() => GroveModel)[]) => (v: number): GroveModel => list[((v % list.length) + list.length) % list.length]();
const count = (n: number, make: (v: number) => GroveModel) => (v: number): GroveModel => make(((v % n) + n) % n);
export const GROVE_TOWN: Record<string, GroveModelSpec> = {
  grovefront: { label: 'Pair of shop fronts', variants: 4, size: [8.7, 11.2, 4.4], build: pick([plasterPair, modernPair, timberPair, ruinPair]) },
  grovevilla: { label: "Front of a planter's villa", variants: 1, size: [14.3, 8.4, 2.4], build: villa },
  groveword: { label: 'Shop board with a word', variants: 5, size: [.8, 2.5, .2], build: count(5, word) },
  grovetube: { label: 'Bare light tube', variants: 3, size: [1.3, .13, .13], build: count(3, tube) },
  grovestreetlamp: { label: 'Street lamp', variants: 1, size: [2.4, 6.9, .7], build: streetlamp },
  grovecart: { label: "Noodle seller's cart", variants: 1, size: [2.5, 1.9, 1.9], build: cart },
  grovestall: { label: 'Market stall, closed', variants: 2, size: [4.3, 2.8, 2.2], build: count(2, stall) },
  groveawning: { label: 'Awning on two poles', variants: 2, size: [4.1, 3, 2.1], build: count(2, awning) },
  grovewashing: { label: 'Washing on a line', variants: 1, size: [5, 1.4, .3], build: washing },
  grovestools: { label: 'Low table and stools', variants: 1, size: [2, .7, 1.4], build: stools },
  grovekerb: { label: 'Pavement and kerb', variants: 1, size: [4, .26, 2.85], build: kerb, castShadow: false },
};
