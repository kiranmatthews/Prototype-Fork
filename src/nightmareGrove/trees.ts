import * as THREE from 'three';
import { Dice, INK, clamp, join, lerp, noise3, smooth, sweep, type GroveModel, type GroveModelSpec, type SweepRing } from './model';

/** THE TREES OF THE GROVE: the ones that look at you, the dead ones, the stumps, and the wall of wood behind them.
 *
 * A tree is first a FIELD (how far any place is from the wood: trunk, roots and arms melted into one another) and only then
 * a skin. The skin is ordinary tubes, few corners, but every corner is laid on the melted surface and takes its normal and
 * its shadow from the field. So a root grows out of the trunk without a seam, and corners are dark where wood meets wood. */

type V3 = readonly [number, number, number];
const TAU = Math.PI * 2;
const ink = (hex: string): THREE.Color => new THREE.Color(hex);
const BARK = ink(INK.bark), DARK = ink(INK.barkDark), PALE = ink(INK.barkPale), HEART = ink(INK.heart), BONE = ink(INK.bone);
const MOSS = ink(INK.moss), MOSS_DARK = ink(INK.mossDark), MOSS_BLUE = ink(INK.mossBlue), HOLLOW = ink('#07060c');
const LEAF = ink(INK.leaf), VIOLET = ink(INK.leafViolet), EYE = ink(INK.eye), NIGHT = ink(INK.zenith);
const mixed = (a: THREE.Color, b: THREE.Color, t: number): THREE.Color => a.clone().lerp(b, t);

/** A smooth line through given places: x must rise. */
type Line = (x: number) => number;
function through(xs: readonly number[], ys: readonly number[]): Line {
  const n = xs.length, slope = xs.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return (ys[b] - ys[a]) / (xs[b] - xs[a]); });
  return x => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const w = xs[i + 1] - xs[i], t = (x - xs[i]) / w, u = t * t, v = u * t;
    return ys[i] * (2 * v - 3 * u + 1) + slope[i] * w * (v - 2 * u + t) + ys[i + 1] * (3 * u - 2 * v) + slope[i + 1] * w * (v - u);
  };
}

interface Bump { w: number; y: number; wide: number; tall: number; by: number }
interface TrunkPlan {
  /** Its middle line from under the ground up; y rises. */
  spine: readonly V3[];
  /** [height, thickness from the middle]. */
  thick: readonly (readonly [number, number])[];
  /** Where round the foot its folds begin (0 = +Z, a quarter turn = +X): each runs down into a root and winds up the trunk. */
  folds: readonly number[];
  /** How far the folds wind, radians for each metre. */
  twist: number;
  /** How deep the creases between them are, of its thickness. */
  crease: number;
  /** How far the foot spreads. */
  flare: number;
  bumps?: readonly Bump[];
  /** Folds lie flatter here, so that a face can be read: middle height, half its height, direction, half its width. */
  calm?: { y: number; tall: number; w: number; wide: number };
}
const around = (a: number): number => a - Math.round(a / TAU) * TAU;

class Trunk {
  readonly x: Line; readonly z: Line; readonly r: Line;
  readonly low: number; readonly top: number;
  constructor(readonly plan: TrunkPlan) {
    const ys = plan.spine.map(p => p[1]);
    this.x = through(ys, plan.spine.map(p => p[0])); this.z = through(ys, plan.spine.map(p => p[2]));
    this.r = through(plan.thick.map(p => p[0]), plan.thick.map(p => p[1]));
    this.low = ys[0]; this.top = ys[ys.length - 1];
  }
  /** 1 on the back of a fold, 0 in the crease between two. */
  fold(y: number, w: number): number {
    const { folds, twist } = this.plan, n = folds.length; let a = w - twist * Math.max(0, y) - folds[0]; a -= Math.floor(a / TAU) * TAU;
    let i = 0; while (i < n - 1 && a >= folds[i + 1] - folds[0]) i++;
    const from = folds[i] - folds[0], to = i === n - 1 ? TAU : folds[i + 1] - folds[0];
    return Math.abs(Math.cos((a - from) / (to - from) * Math.PI)) ** .62;
  }
  calm(y: number, w: number): number {
    const c = this.plan.calm; if (!c) return 0;
    return smooth(1.5 - Math.abs(y - c.y) / c.tall) * smooth(1.5 - Math.abs(around(w - c.w)) / c.wide);
  }
  radius(y: number, w: number): number {
    const p = this.plan, back = this.fold(y, w), foot = Math.exp(-Math.max(0, y + .2) / .95);
    let r = this.r(y) * (1 - p.crease * (1 - back) * (1 - .72 * this.calm(y, w)) * smooth((this.top - y) / 1.4)) + p.flare * foot * (.12 + .88 * back * back);
    for (const b of p.bumps ?? []) { const u = around(w - b.w) / b.wide, v = (y - b.y) / b.tall; r += b.by * Math.exp(-u * u - v * v); }
    return r;
  }
  place(y: number, w: number, out = 0, to = new THREE.Vector3()): THREE.Vector3 {
    const r = this.radius(y, w) + out; return to.set(this.x(y) + Math.sin(w) * r, y, this.z(y) + Math.cos(w) * r);
  }
  distance(x: number, y: number, z: number): number {
    const h = clamp(y, this.low, this.top), dx = x - this.x(h), dz = z - this.z(h), r = Math.sqrt(dx * dx + dz * dz);
    const d = (r - this.radius(h, Math.atan2(dx, dz))) * .92;
    return y > this.top ? Math.hypot(Math.max(0, d), y - this.top) + Math.min(0, d) * .3 : d;
  }
}

interface Limb { knots: readonly SweepRing[]; melt: number; mid: THREE.Vector3; reach: number }
/** How far a place is from the wood; less than nothing inside it. */
class Field {
  readonly limbs: Limb[] = [];
  constructor(readonly trunk?: Trunk) {}
  add(knots: readonly SweepRing[], melt: number): void {
    const box = new THREE.Box3().setFromPoints(knots.map(k => k.at)), mid = box.getCenter(new THREE.Vector3());
    this.limbs.push({ knots, melt, mid, reach: Math.max(...knots.map(k => k.at.distanceTo(mid) + k.radius)) });
  }
  at(x: number, y: number, z: number, limbsOnly = false): number {
    let d = this.trunk && !limbsOnly ? this.trunk.distance(x, y, z) : 1e3;
    for (const { knots, melt, mid, reach } of this.limbs) {
      const mx = x - mid.x, my = y - mid.y, mz = z - mid.z, clear = d + melt + reach; if (clear < 0 || mx * mx + my * my + mz * mz > clear * clear) continue;
      let e = 1e3;
      for (let i = 0; i < knots.length - 1; i++) {
        const a = knots[i].at, b = knots[i + 1].at, ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, px = x - a.x, py = y - a.y, pz = z - a.z;
        const t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1);
        const qx = px - ux * t, qy = py - uy * t, qz = pz - uz * t; e = Math.min(e, Math.sqrt(qx * qx + qy * qy + qz * qz) - lerp(knots[i].radius, knots[i + 1].radius, t));
      }
      const h = Math.max(melt - Math.abs(d - e), 0) / melt; d = Math.min(d, e) - h * h * melt * .25;
    }
    return d;
  }
  slope(p: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 {
    const e = .03, a = this.at(p.x + e, p.y - e, p.z - e), b = this.at(p.x - e, p.y - e, p.z + e), c = this.at(p.x - e, p.y + e, p.z - e), d = this.at(p.x + e, p.y + e, p.z + e);
    to.set(a - b - c + d, -a - b + c + d, -a + b - c + d); return to.lengthSq() > 1e-12 ? to.normalize() : to.set(0, 1, 0);
  }
  /** How shut in a place is: 0 in the open, 1 in a deep corner. The ground counts. */
  shade(p: THREE.Vector3, n: THREE.Vector3): number {
    let sum = 0;
    for (const [far, much] of [[.22, .4], [.6, .38], [1.3, .34]] as const) {
      const y = p.y + n.y * far; sum += much * clamp(1 - Math.min(this.at(p.x + n.x * far, y, p.z + n.z * far), Math.max(0, y) + .1) / far, 0, 1);
    }
    return clamp(sum, 0, 1);
  }
}

/** What a corner of the skin is painted from: its place, the way it faces, how shut in it is, and what its tube says of it. */
type Paint = (c: THREE.Color, p: THREE.Vector3, n: THREE.Vector3, shut: number, i: number) => void;
/** Lays a tube on the melted surface, turns its corners the way the wood faces there, and paints it. */
function skin(g: THREE.BufferGeometry, field: Field, paint: Paint, reach = .42): THREE.BufferGeometry {
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const own = g.getAttribute('normal'), at = g.getAttribute('position') as THREE.BufferAttribute, colors = new Float32Array(at.count * 3), normals = new Float32Array(at.count * 3);
  const p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    for (let k = 0; k < 3; k++) { const d = field.at(p.x, p.y, p.z); if (d > -.008 || d < -reach) break; p.addScaledVector(field.slope(p, n), -d); }
    // (a corner that stays buried keeps the way its tube faced there: what is seen of its faces is lit like the rest)
    if (field.at(p.x, p.y, p.z) < -.12) n.fromBufferAttribute(own, i); else field.slope(p, n);
    c.set(1, 1, 1); paint(c, p, n, field.shade(p, n), i);
    at.setXYZ(i, p.x, p.y, p.z); n.toArray(normals, i * 3); c.toArray(colors, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3)); g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** What a corner is taken for where trunk and limbs run into one another: neither back nor crease, so no edge is seen. */
const PLAIN = .62;
/** How the bark of one tree is coloured. */
interface Coat { bark: THREE.Color; dark: THREE.Color; pale: THREE.Color; moss: THREE.Color; /** metres the moss climbs */ mossy: number; seed: number }
const coat = (seed: number, mossy = 3.4, moss = MOSS_DARK, toward = HEART, by = 0): Coat => ({ bark: mixed(BARK, toward, by * .6), dark: mixed(DARK, toward, by * .12), pale: mixed(PALE, toward, by), moss, mossy, seed });
/** `back` is 1 on the back of a fold and 0 in its crease; `tip` 1 at the end of a finger. */
function bark(k: Coat, c: THREE.Color, p: THREE.Vector3, n: THREE.Vector3, shut: number, back: number, tip = 0): void {
  const lump = noise3(p.x * .9 + k.seed, p.y * .55, p.z * .9 - k.seed), up = n.y;
  c.copy(k.dark).multiplyScalar(.7 + .3 * smooth(back * 2.4)).lerp(k.bark, smooth(back * 1.2)).lerp(k.pale, clamp(.66 * smooth((back - .4) / .6) + .36 * smooth((up + .1) / .9) + .2 * lump, 0, .92) * (.74 + .26 * tip));
  // Moss climbs out of the ground and lies on what faces up.
  const m = smooth((k.mossy * (.75 + .9 * lump) * (.45 + .8 * smooth(up * 1.4 + .25)) - p.y) / 1.3) * smooth(.35 + up * 1.2 + lump * .6);
  c.lerp(m > .6 && up > .35 ? mixed(k.moss, MOSS, smooth((up - .35) * 1.6) * .55) : k.moss, m * .86);
  c.multiplyScalar((1 - .74 * shut) * (.62 + .38 * smooth((p.y + .3) / 1.7)) * (1 + .1 * lump));
}

const points = (list: readonly V3[]): THREE.Vector3[] => list.map(p => new THREE.Vector3(...p));
/** Rings along a crooked line through given places: `per` of them from one to the next. */
function rings(line: readonly THREE.Vector3[], thick: (t: number) => number, per: number): SweepRing[] {
  if (per === 1) return line.map((at, i) => ({ at, radius: thick(i / (line.length - 1)) }));
  const curve = new THREE.CatmullRomCurve3([...line], false, 'centripetal'), n = (line.length - 1) * per;
  return Array.from({ length: n + 1 }, (_, i) => ({ at: curve.getPoint(i / n), radius: thick(i / n) }));
}
/** A tube without the lid at its beginning, which is always inside something; without one at its end either where it runs out to a point. */
function tube(knots: readonly SweepRing[], sides: number, lid = true): THREE.BufferGeometry {
  const g = sweep(knots, sides, '#fff'), index = Array.from(g.index!.array), body = (knots.length - 1) * sides * 6;
  g.setIndex([...index.slice(0, body), ...(lid ? index.slice(body + sides * 3) : [])]); return g;
}

/** A shape on the front of a trunk, in metres to its right and up, going round against the clock as one looks at it. */
type Outline = readonly (readonly [number, number])[];
interface Hole { at: readonly [number, number]; shape: Outline; /** width of the swollen lip round it */ lip: number; puff: number; deep: number }
/** Where an axe bit: direction, height, half its height, and how far from the middle the edge stopped. */
interface Bite { w: number; y: number; tall: number; stop: number }
interface Face { w: number; y: number; holes: readonly Hole[]; /** glowing eyes: across, up, half width, half height, tilt, how much of the upper half is open */ eyes: readonly (readonly [number, number, number, number, number, number?])[]; /** splinters in the mouth: across, up, half width, length (down when less than nothing) */ teeth: readonly (readonly [number, number, number, number])[]; /** folds over the eyes */ brows: readonly (readonly (readonly [number, number, number, number])[])[] }

const swell = (shape: Outline, by: number): [number, number][] => shape.map((p, i) => {
  const a = shape[(i + shape.length - 1) % shape.length], b = shape[(i + 1) % shape.length], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1;
  return [p[0] + y / l * by, p[1] - x / l * by];
});
const within = (shape: Outline, x: number, y: number): boolean => {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) if (shape[i][1] > y !== shape[j][1] > y && x < (shape[j][0] - shape[i][0]) * (y - shape[i][1]) / (shape[j][1] - shape[i][1]) + shape[i][0]) inside = !inside;
  return inside;
};

/** Leaves are gathered here: position, normal, colour, and how much the air moves them. */
class Foliage {
  readonly p: number[] = []; readonly n: number[] = []; readonly c: number[] = []; readonly s: number[] = [];
  private tri(a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, tones: readonly THREE.Color[], sways: readonly number[], puff: THREE.Vector3, soft: number): void {
    const f = _f.subVectors(b, a).cross(_g.subVectors(d, a)).normalize();
    [a, b, d].forEach((v, i) => { _h.subVectors(v, puff).normalize().multiplyScalar(soft).addScaledVector(f, 1 - soft).normalize(); this.p.push(v.x, v.y, v.z); this.n.push(_h.x, _h.y, _h.z); this.c.push(tones[i].r, tones[i].g, tones[i].b); this.s.push(sways[i]); });
  }
  /** One hanging leaf, long as an arm: a folded blade, front and back, broad below its shoulder and bent toward its tip. `along` is the
   * line it hangs on (root, shoulder, belly, tip), `half` half its width at the belly. */
  blade(along: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], half: number, tone: THREE.Color, puff: THREE.Vector3, stir: number, plain = false): void {
    const [root, high, low, tip] = along, run = _a.subVectors(tip, root).normalize(), out = _b.subVectors(low, puff).addScaledVector(UP, half * .4); out.addScaledVector(run, -out.dot(run)).normalize();
    const side = _c.crossVectors(run, out).normalize(), at = (p: THREE.Vector3, across: number, up: number): THREE.Vector3 => p.clone().addScaledVector(side, across).addScaledVector(out, up);
    const l1 = at(high, -half * .86, -half * .1), r1 = at(high, half * .86, -half * .1), m1 = at(high, 0, half * .5), l2 = at(low, -half, -half * .22), r2 = at(low, half, -half * .22), m2 = at(low, 0, half * .62);
    const [deep, edge, ridge, edge2, ridge2, end, under, dim] = [.34, .7, .95, 1, 1.34, 1.2, .4, .26].map(k => tone.clone().multiplyScalar(k)), a = stir * .3, b = stir * .65;
    if (plain) {
      this.tri(root, l2, m2, [deep, edge2, ridge2], [0, b, b], puff, .72); this.tri(root, m2, r2, [deep, ridge2, edge2], [0, b, b], puff, .72); this.tri(l2, tip, m2, [edge2, end, ridge2], [b, stir, b], puff, .72); this.tri(m2, tip, r2, [ridge2, end, edge2], [b, stir, b], puff, .72);
      this.tri(root, r2, l2, [dim, under, under], [0, b, b], puff, 0); this.tri(l2, r2, tip, [under, under, under], [b, b, stir], puff, 0); return;
    }
    this.tri(root, l1, m1, [deep, edge, ridge], [0, a, a], puff, .72); this.tri(root, m1, r1, [deep, ridge, edge], [0, a, a], puff, .72);
    this.tri(l1, l2, m1, [edge, edge2, ridge], [a, b, a], puff, .72); this.tri(m1, l2, m2, [ridge, edge2, ridge2], [a, b, b], puff, .72); this.tri(m1, m2, r1, [ridge, ridge2, edge], [a, b, a], puff, .72); this.tri(r1, m2, r2, [edge, ridge2, edge2], [a, b, b], puff, .72);
    this.tri(l2, tip, m2, [edge2, end, ridge2], [b, stir, b], puff, .72); this.tri(m2, tip, r2, [ridge2, end, edge2], [b, stir, b], puff, .72);
    this.tri(root, r2, l2, [dim, under, under], [0, b, b], puff, 0); this.tri(l2, r2, tip, [under, under, under], [b, b, stir], puff, 0);
  }
  /** A ragged bunch hanging from a twig: tier over tier of tatters round a dark heart. */
  clump(at: V3, wide: number, tall: number, dice: Dice, tone: THREE.Color, other: THREE.Color, tiers: readonly (readonly [number, number, number, number, number, number, number])[] = TIERS, plain = false): void {
    const mid = new THREE.Vector3(...at), puff = mid.clone().addScaledVector(UP, -tall * .15), turn = dice.range(0, TAU);
    const heart = [[0, .3, 0], [.42, 0, 0], [0, 0, .42], [-.42, 0, 0], [0, 0, -.42], [0, -.5, 0]].map(([x, y, z]) => new THREE.Vector3(mid.x + x * wide, mid.y + y * tall, mid.z + z * wide)), night = tone.clone().multiplyScalar(.3), nights = [night, night, night], still = [0, 0, 0];
    for (let j = 1; j <= 4; j++) { const k = j % 4 + 1; this.tri(heart[0], heart[k], heart[j], nights, still, puff, .5); this.tri(heart[5], heart[j], heart[k], nights, still, puff, .5); }
    tiers.forEach(([count, r0, y0, r1, y1, r2, y2], tier) => {
      for (let i = 0; i < count; i++) {
        const w = turn + tier * 1.9 + (i + dice.range(-.3, .3)) / count * TAU, s = Math.sin(w), c = Math.cos(w), long = dice.range(.7, 1.3), slip = dice.range(-.2, .2);
        const spot = (r: number, y: number, across = 0): THREE.Vector3 => new THREE.Vector3(mid.x + (s * r + c * across) * wide, mid.y + y * tall, mid.z + (c * r - s * across) * wide);
        const c1 = tone.clone().lerp(other, clamp(dice.range(-.3, .9), 0, 1)).multiplyScalar(dice.range(.78, 1.2) * (1.16 - tier * .14)), far = lerp(1, long, .5), drop = (y2 - y1) * long;
        this.blade([spot(r0, y0), spot(r1 * far, y1), spot(lerp(r1, r2, .5) * far * 1.06, y1 + drop * .42, slip * .35), spot(r2 * far, y1 + drop, slip)], wide * dice.range(.19, .28) * (plain ? 1.5 : 1), c1, puff, .07 + .02 * tier, plain);
      }
    });
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
/** count; then from the middle out and up, in shares of the bunch: root, shoulder, tip. */
const TIERS = [[5, .04, .5, .42, .42, .94, -.3], [6, .2, .3, .72, .18, 1.02, -.86], [5, .16, .04, .48, -.14, .6, -1.36]] as const;
const UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3(), _g = new THREE.Vector3(), _h = new THREE.Vector3();

/** One tree being made: limbs go into the field first, and are skinned when all of it is there. */
class Growth {
  readonly field: Field; readonly leaves = new Foliage();
  private readonly tubes: { knots: readonly SweepRing[]; sides: number; tips: boolean; reach: number; broken?: number }[] = [];
  private shell: { rows: readonly number[]; turns: readonly number[]; at: THREE.BufferAttribute; n: THREE.BufferAttribute } | null = null;
  private readonly parts: THREE.BufferGeometry[] = []; private readonly lights: THREE.BufferGeometry[] = [];
  constructor(readonly trunk: Trunk, readonly coat: Coat, readonly dice: Dice) { this.field = new Field(trunk); }

  limb(knots: readonly SweepRing[], sides: number, melt: number, tips = false, reach = .42): this { this.field.add(knots, melt); this.tubes.push({ knots, sides, tips, reach }); return this; }
  /** A limb that broke off: its last ring is torn, and the pale wood shows. */
  stub(knots: readonly SweepRing[], sides: number, melt: number, torn: number): this { this.field.add(knots, melt); this.tubes.push({ knots, sides, tips: true, reach: .42, broken: torn }); return this; }
  part(g: THREE.BufferGeometry): this { this.parts.push(g); return this; }

  /** The torn end of a trunk or a limb: from its ragged rim over a pale edge down into the heart of it. `way` is where it was growing to. */
  private tear(rim: readonly THREE.Vector3[], way: THREE.Vector3, deep: number): void {
    const n = rim.length, mid = rim.reduce((s, p) => s.addScaledVector(p, 1 / n), new THREE.Vector3()), low = Math.min(...rim.map(p => p.dot(way))) - deep, position: number[] = [], color: number[] = [];
    const lay = (p: THREE.Vector3, k: number, h: number): THREE.Vector3 => { const q = p.clone().lerp(mid, k); return q.addScaledVector(way, h - q.dot(way)); };
    const edge = mixed(HEART, BONE, .3), wall = mixed(HEART, BONE, .02), pit = mixed(HEART, DARK, .62), c = new THREE.Color();
    const rows: readonly [readonly THREE.Vector3[], THREE.Color][] = [[rim, mixed(HEART, BONE, .55)], [rim.map(p => lay(p, .2, p.dot(way) - .05)), edge], [rim.map((p, i) => lay(p, .42 + .1 * Math.sin(i * 2.3), lerp(low, p.dot(way), .22))), wall], [rim.map(() => mid.clone().addScaledVector(way, low - mid.dot(way))), pit]];
    const put = (p: THREE.Vector3, tone: THREE.Color, k: number): void => { position.push(p.x, p.y, p.z); c.copy(tone).multiplyScalar(k); color.push(c.r, c.g, c.b); };
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) {
      const [a, ta] = rows[i], [b, tb] = rows[i + 1], k = (j + 1) % n, grain = 1 + .13 * Math.sin(j * 2.6 + i);
      put(a[j], ta, grain); put(a[k], ta, grain); put(b[j], tb, grain); if (i < rows.length - 2) { put(a[k], ta, grain); put(b[k], tb, grain); put(b[j], tb, grain); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.computeVertexNormals(); this.parts.push(g);
  }
  /** The skin of a trunk that ends in the air: every column of it stops at a height of its own. The rim is returned, for what closes it. */
  private broken(ends: (w: number) => number, n: number, bite?: Bite): THREE.Vector3[] {
    const { trunk } = this, { folds, twist } = trunk.plan, turns = folds.flatMap((f, i) => [0, .28, .5, .72].map(u => f + u * ((i === folds.length - 1 ? folds[0] + TAU : folds[i + 1]) - f))), cols = turns.length;
    const position: number[] = [], index: number[] = [], backs: number[] = [], p = new THREE.Vector3();
    for (let i = 0; i <= n; i++) turns.forEach((f, j) => { const top = ends(f), y = bite && i && i < n ? [bite.y - bite.tall - .26, bite.y - bite.tall, bite.y, bite.y + bite.tall][i - 1] : lerp(trunk.low, top, (i / n) ** 1.15), w = f + twist * Math.max(0, y); trunk.place(y, w, 0, p); position.push(p.x, p.y, p.z); backs.push(trunk.fold(y, w)); if (i < n) { const a = i * cols + j, b = i * cols + (j + 1) % cols; index.push(a, b, a + cols, b, b + cols, a + cols); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index); this.dress(g, backs); this.parts.push(g);
    const at = g.getAttribute('position') as THREE.BufferAttribute; if (bite) this.hew(at, cols, bite);
    return turns.map((_, j) => new THREE.Vector3().fromBufferAttribute(at, n * cols + j));
  }
  /** Cuts a wedge out of the third row of a stump's skin, straight across, and lays its two pale faces in it. */
  private hew(at: THREE.BufferAttribute, cols: number, { w, stop }: Bite): void {
    const dx = Math.sin(w), dz = Math.cos(w), wood = mixed(HEART, BONE, .22), deep = mixed(HEART, DARK, .5), position: number[] = [], color: number[] = [], cut: boolean[] = [], p = new THREE.Vector3();
    for (let j = 0; j < cols; j++) { const k = 3 * cols + j, over = at.getX(k) * dx + at.getZ(k) * dz - stop; cut.push(over > 0); if (over > 0) at.setXYZ(k, at.getX(k) - dx * over, at.getY(k), at.getZ(k) - dz * over); }
    for (let j = 0; j < cols; j++) {
      const m = (j + 1) % cols; if (!cut[j] && !cut[m]) continue;
      for (const [row, k, tone] of [[2, j, wood], [2, m, wood], [3, j, deep], [2, m, wood], [3, m, deep], [3, j, deep], [3, j, deep], [3, m, deep], [4, j, wood], [3, m, deep], [4, m, wood], [4, j, wood]] as const) { p.fromBufferAttribute(at, row * cols + k); const g = 1 + .07 * Math.sin(k * 2.7); position.push(p.x + dx * .012, p.y, p.z + dz * .012); color.push(tone.r * g, tone.g * g, tone.b * g); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.computeVertexNormals(); this.parts.push(g);
  }
  /** A dead trunk with a splintered top. */
  snag(ends: (w: number) => number, rows: number, deep = .35): this { this.tear(this.broken(ends, rows), UP, deep); return this; }
  /** A stump: rings of its years on the face, or a hollow where they were. With a `bite` it has five rows. */
  stump(ends: (w: number) => number, rows: number, hollow = 0, bite?: Bite): this {
    const rim = this.broken(ends, rows, bite), n = rim.length, mid = rim.reduce((s, p) => s.addScaledVector(p, 1 / n), new THREE.Vector3()), position: number[] = [], color: number[] = [], new_ = mixed(HEART, BONE, .16), old = mixed(HEART, DARK, .42), bark_ = mixed(this.coat.pale, this.coat.bark, .3);
    // [from, to: shares of the way out; how far down; the colour at the outer and the inner edge]
    const bands: readonly (readonly [number, number, number, number, THREE.Color, THREE.Color])[] = hollow
      ? [[1, .84, 0, .03, bark_, mixed(new_, HEART, .4)], [.84, .66, .03, .16, new_, old], [.66, .52, .16, hollow * .7, old, mixed(DARK, HOLLOW, .4)], [.52, 0, hollow * .7, hollow, mixed(DARK, HOLLOW, .4), HOLLOW]]
      : [[1, .87, 0, .035, bark_, mixed(old, DARK, .4)], [.87, .66, .035, .02, new_, new_], [.66, .6, .02, .02, old, old], [.6, .4, .02, .01, new_, new_], [.4, .34, .01, .01, old, old], [.34, 0, .01, 0, new_, old]];
    const spot = (j: number, k: number, down: number): THREE.Vector3 => { const p = rim[j % n].clone().lerp(mid, 1 - k); if (k < .9 && k > 0) p.lerp(mid, .07 * Math.sin(j * 1.9 + k * 7) * (1 - k)); p.y -= down; return p; };
    for (const [from, to, down, deeper, outer, inner] of bands) for (let j = 0; j < n; j++) {
      const grain = 1 + .09 * Math.sin(j * 1.7 + from * 9), a = spot(j, from, down), b = spot(j + 1, from, down), c = spot(j, to, deeper), d = spot(j + 1, to, deeper);
      for (const [p, tone] of (to ? [[a, outer], [b, outer], [c, inner], [b, outer], [d, inner], [c, inner]] : [[a, outer], [b, outer], [c, inner]]) as readonly (readonly [THREE.Vector3, THREE.Color])[]) { position.push(p.x, p.y, p.z); color.push(tone.r * grain, tone.g * grain, tone.b * grain); }
    }
    // It has dried and split from the heart outward.
    if (!hollow) for (const [j, wide] of [[2, .05], [Math.floor(n * .55), .035]] as const) { const out = spot(j, .82, -.008), side = new THREE.Vector3(out.z - mid.z, 0, mid.x - out.x).normalize().multiplyScalar(wide), heart = spot(j + 1, .12, -.008); for (const p of [heart, out.clone().sub(side), out.clone().add(side)]) { position.push(p.x, p.y, p.z); color.push(DARK.r * .7, DARK.g * .7, DARK.b * .7); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.computeVertexNormals(); this.parts.push(g);
    return this;
  }

  /** Roots like claws: out of each fold, over a knuckle, and to a point in the soil, with a smaller toe beside it. `inner` is where they
   * begin inside the trunk: share of the way out, metres up. */
  roots(long: readonly number[], thick: number, sides = 7, inner: readonly [number, number] = [.5, 3.5 * thick], toes = true): this {
    this.trunk.plan.folds.forEach((w, i) => {
      if (!long[i]) return;
      const r = this.trunk.r(.4), far = long[i], bend = this.dice.range(-.32, .32), knuckle = this.dice.range(.6, 1.04) * thick;
      const spot = (out: number, y: number, turn: number): THREE.Vector3 => new THREE.Vector3(this.trunk.x(Math.max(0, y)) + Math.sin(w + turn) * out, y, this.trunk.z(Math.max(0, y)) + Math.cos(w + turn) * out);
      this.limb(rings([spot(r * inner[0], inner[1], 0), spot(r + far * .16, Math.min(inner[1], 1.24 * thick), 0), spot(r + far * .46, .34 * thick + knuckle * .35, bend * .5), spot(r + far * .76, -.02 + knuckle * .2, bend), spot(r + far * 1.08, -.34, bend * 1.15)],
        t => thick * (t ? Math.max(.06, 1.14 - 1.12 * t ** 1.1) : .5) * (1 + .12 * Math.sin(t * 9 + i)), 1), sides, thick * .9, true);
      if (!toes) return;
      const o = i % 2 ? 1 : -1, fork = bend + o * .34;
      this.limb([{ at: spot(r + far * .3, .56 * thick, bend * .4), radius: thick * .6 }, { at: spot(r + far * .6, .04 + knuckle * .22, bend * .6 + o * .22), radius: thick * .42 }, { at: spot(r + far * .92, -.3, fork), radius: .03 }], 5, thick * .5, true);
    });
    return this;
  }

  /** A heavy arm through given places, from `from` thick to `to`, and a hand of crooked fingers at its end that bend toward `curl`. */
  arm(line: readonly V3[], from: number, to: number, hand: { n: number; long: number; curl: V3; fan?: number }, sides = 7, per = 2): this {
    const at = points(line), n = at.length, knots = rings(at, t => lerp(from, to, t ** .8) * (1 + .09 * Math.sin(t * (n - 1) * TAU + 1.2)) + to * .3 * smooth((t - .75) * 4), per);
    this.limb(knots, sides, from * .75);
    const end = at[n - 1], way = new THREE.Vector3().subVectors(end, at[n - 2]).normalize(), curl = new THREE.Vector3(...hand.curl).normalize();
    // The fingers fan across the way the hand bends.
    const across = new THREE.Vector3().crossVectors(way, curl).normalize(); if (across.lengthSq() < .5) across.set(1, 0, 0);
    for (let i = 0; i < hand.n; i++) {
      const o = hand.n > 1 ? i / (hand.n - 1) * 2 - 1 : 0, long = hand.long * (1 - .22 * o * o) * this.dice.range(.86, 1.14), d = way.clone().addScaledVector(across, o * (hand.fan ?? .95)).addScaledVector(curl, .1 - .35 * (1 - Math.abs(o))).normalize();
      const a = end.clone().addScaledVector(way, -to * .8), b = a.clone().addScaledVector(d, long * .36 + to * .5);
      d.addScaledVector(curl, .55).addScaledVector(across, this.dice.range(-.3, .3)).normalize(); const e = b.clone().addScaledVector(d, long * .34);
      d.addScaledVector(curl, 1.05).addScaledVector(across, -o * .35).normalize(); const f = e.clone().addScaledVector(d, long * .4), r = to * lerp(.74, .6, Math.abs(o));
      this.limb([{ at: a, radius: r }, { at: b, radius: r * .84 }, { at: e, radius: r * .62 }, { at: f, radius: .008 }], 5, to * .5, true, to);
    }
    return this;
  }
  /** A bare crooked twig, or a thorn when it is short. */
  twig(line: readonly V3[], thick: number, sides = 5): this { const at = points(line); return this.limb(at.map((p, i) => ({ at: p, radius: Math.max(.008, thick * (1 - (i / (at.length - 1)) ** 1.2)) })), sides, thick * .8, true, thick); }

  /** The skin of the trunk: its corners run up along the folds, so that the creases are drawn sharp. `opens` are the holes of a face. */
  private hull(rows: readonly number[], face?: Face): THREE.BufferGeometry {
    const { trunk } = this, { folds, twist } = trunk.plan, position: number[] = [], index: number[] = [], backs: number[] = [], cols = folds.length * 4, last = rows.length - 1;
    const p = new THREE.Vector3();
    for (const y of rows) for (let i = 0; i < folds.length; i++) {
      const wide = (i === folds.length - 1 ? folds[0] + TAU : folds[i + 1]) - folds[i];
      for (const u of [0, .28, .5, .72]) { const w = folds[i] + wide * u + twist * Math.max(0, y); trunk.place(y, w, 0, p); position.push(p.x, p.y, p.z); backs.push(trunk.fold(y, w)); }
    }
    for (let i = 0; i < last; i++) for (let j = 0; j < cols; j++) { const a = i * cols + j, b = i * cols + (j + 1) % cols; index.push(a, b, a + cols, b, b + cols, a + cols); }
    const y = rows[last], top = position.length / 3; position.push(trunk.x(y), y + .2, trunk.z(y)); backs.push(1);
    for (let j = 0; j < cols; j++) index.push(last * cols + j, last * cols + (j + 1) % cols, top);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index);
    this.dress(g, backs, face); this.shell = { rows, turns: folds.flatMap((f, i) => [0, .28, .5, .72].map(u => f + u * ((i === folds.length - 1 ? folds[0] + TAU : folds[i + 1]) - f))), at: g.getAttribute('position') as THREE.BufferAttribute, n: g.getAttribute('normal') as THREE.BufferAttribute };
    return g;
  }
  /** A place on the skin of the trunk as it was made, facets and all, and the way it faces there. */
  private onShell(y: number, w: number, p: THREE.Vector3, n: THREE.Vector3): void {
    const { rows, turns, at, n: normals } = this.shell!, m = turns.length; let a = w - this.trunk.plan.twist * Math.max(0, y) - turns[0]; a = a - Math.floor(a / TAU) * TAU + turns[0];
    let i = 0, j = m - 1; while (i < rows.length - 2 && y > rows[i + 1]) i++; while (j > 0 && a < turns[j]) j--;
    const s = clamp((y - rows[i]) / (rows[i + 1] - rows[i]), 0, 1), t = (a - turns[j]) / ((j === m - 1 ? turns[0] + TAU : turns[j + 1]) - turns[j]), k = (j + 1) % m, near = s + t <= 1;
    const corners = near ? [[i * m + j, 1 - s - t], [i * m + k, t], [(i + 1) * m + j, s]] : [[(i + 1) * m + k, s + t - 1], [(i + 1) * m + j, 1 - t], [i * m + k, 1 - s]];
    p.set(0, 0, 0); n.set(0, 0, 0); for (const [c, share] of corners) { p.x += at.getX(c) * share; p.y += at.getY(c) * share; p.z += at.getZ(c) * share; n.x += normals.getX(c) * share; n.y += normals.getY(c) * share; n.z += normals.getZ(c) * share; } n.normalize();
  }
  /** Skins and paints the hull of a trunk. Behind a hole it is drawn in to the middle: what one looks into is a bowl of its own. */
  private dress(g: THREE.BufferGeometry, backs: readonly number[], face?: Face): THREE.BufferGeometry {
    const { trunk } = this, p = new THREE.Vector3();
    skin(g, this.field, (c, q, n, shut, i) => bark(this.coat, c, q, n, shut, lerp(lerp(backs[i], .75, .6 * trunk.calm(q.y, Math.atan2(q.x - trunk.x(q.y), q.z - trunk.z(q.y)))), PLAIN, 1 - smooth(this.field.at(q.x, q.y, q.z, true) / .55))));
    if (face) {
      const at = g.getAttribute('position') as THREE.BufferAttribute, r = trunk.r(face.y), open = face.holes.map(h => swell(h.shape.map(([x, y]) => [x + h.at[0], y + h.at[1]] as const), h.lip * .3));
      for (let i = 0; i < at.count; i++) {
        p.fromBufferAttribute(at, i); const cx = trunk.x(p.y), cz = trunk.z(p.y), a = around(Math.atan2(p.x - cx, p.z - cz) - face.w);
        if (Math.abs(a) < 1.5 && open.some(shape => within(shape, a * r, p.y - face.y))) at.setXYZ(i, lerp(cx, p.x, .15), p.y, lerp(cz, p.z, .15));
      }
    }
    return g;
  }

  face(face: Face): this {
    const { trunk } = this, r = trunk.r(face.y), spot = (x: number, y: number, out: number): THREE.Vector3 => trunk.place(face.y + y, face.w + x / r, out);
    for (const brow of face.brows) { const at = brow.map(([x, y, out]) => spot(x, y, out)); this.limb(at.map((p, i) => ({ at: p, radius: brow[i][3] })), 6, .2, false, .2); }
    for (const hole of face.holes) {
      const shape = hole.shape.map(([x, y]) => [x + hole.at[0], y + hole.at[1]] as const), m = shape.length, mid = shape.reduce((s, p) => [s[0] + p[0] / m, s[1] + p[1] / m], [0, 0]), shrunk = (k: number): Outline => shape.map(p => [lerp(mid[0], p[0], k), lerp(mid[1], p[1], k)]);
      const lipInk = mixed(this.coat.bark, this.coat.pale, .8), rimInk = mixed(this.coat.dark, HOLLOW, .35);
      const rows: readonly [Outline, number, THREE.Color][] = [[swell(shape, hole.lip), -.07, this.coat.bark], [swell(shape, hole.lip * .62), hole.puff * .72, mixed(this.coat.bark, this.coat.pale, .45)], [swell(shape, hole.lip * .2), hole.puff, lipInk],
        [shape, hole.puff * .25, rimInk], [shrunk(.86), -hole.deep * .55, HOLLOW], [shrunk(.5), -hole.deep, HOLLOW]];
      const position: number[] = [], color: number[] = [], index: number[] = [];
      rows.forEach(([line, out, tone], i) => line.forEach(([x, y], j) => {
        const lump = i < 3 ? 1 + .3 * noise3(j * .8 + hole.at[0] * 9, i * .4, this.coat.seed) : 1, p = spot(x, y, i ? out * lump : out), c = tone.clone().multiplyScalar(i < 3 ? .9 + .16 * noise3(j * 1.3, i, this.coat.seed + 4) : 1);
        position.push(p.x, p.y, p.z); color.push(c.r, c.g, c.b);
        if (i < rows.length - 1) { const a = i * m + j, b = i * m + (j + 1) % m; index.push(a, b, a + m, b, b + m, a + m); } else index.push(i * m + j, i * m + (j + 1) % m, rows.length * m);
      }));
      const p = spot(mid[0], mid[1], -hole.deep * 1.02); position.push(p.x, p.y, p.z); color.push(HOLLOW.r, HOLLOW.g, HOLLOW.b);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(index); g.computeVertexNormals();
      // (what lies inside faces straight out: no moonlight catches on the dark)
      const normals = g.getAttribute('normal'); for (let i = 3 * m; i < normals.count; i++) normals.setXYZ(i, Math.sin(face.w), 0, Math.cos(face.w));
      this.parts.push(g);
    }
    for (const [x, y, half, long] of face.teeth) {
      const base = spot(x, y, -.06), tip = spot(x + half * .3, y + long, .02), g = tube([{ at: base, radius: half }, { at: base.clone().lerp(tip, .55), radius: half * .72 }, { at: tip, radius: .025 }], 4), c = mixed(PALE, BONE, .35), colors = g.getAttribute('color');
      for (let i = 0; i < colors.count; i++) { const k = .55 + .45 * Math.min(1, Math.floor(i / 4) / 1.5); colors.setXYZ(i, c.r * k, c.g * k, c.b * k); }
      const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose(); this.parts.push(flat);
    }
    for (const [x, y, wide, tall, tilt, open = .62] of face.eyes) {
      const position: number[] = [], color: number[] = [], normal: number[] = [], out = -.17, n = 9, ring = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, u = Math.cos(a) * wide, v = Math.sin(a) * tall * (Math.sin(a) > 0 ? open : 1); return spot(x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt), out); }), middle = spot(x, y, out + .07), rim = EYE.clone().multiplyScalar(.62);
      ring.forEach((p, i) => { for (const [q, c] of [[middle, EYE], [p, rim], [ring[(i + 1) % n], rim]] as const) { position.push(q.x, q.y, q.z); color.push(c.r, c.g, c.b); normal.push(Math.sin(face.w), 0, Math.cos(face.w)); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); this.lights.push(g);
    }
    return this;
  }

  /** Cracks along the bark: a dark spindle with a pale lower lip, the way a carver would cut them. They follow the folds and keep off the face. */
  scores(count: number, low: number, high: number, face?: Face): this {
    const { trunk } = this, { twist } = trunk.plan, position: number[] = [], color: number[] = [], normal: number[] = [], n = new THREE.Vector3(), p = new THREE.Vector3();
    const deep = mixed(this.coat.dark, HOLLOW, .45), light = mixed(this.coat.pale, this.coat.bark, .25);
    for (let k = 0, tries = 0; k < count && tries < count * 14; tries++) {
      const y = this.dice.range(low, high), w = this.dice.range(0, TAU), long = this.dice.range(.4, .95), half = this.dice.range(.04, .062), r = trunk.r(y);
      if (trunk.fold(y, w) < .55 || this.field.at(trunk.x(y) + Math.sin(w) * (r + .1), y, trunk.z(y) + Math.cos(w) * (r + .1), true) < .3) continue;
      if (face?.holes.some(h => Math.abs(around(w - face.w) * r - h.at[0]) < .95 && Math.abs(y - face.y - h.at[1]) < .85 + long)) continue;
      const at = (up: number, across: number, out: number): number[] => { const v = y + up * long; this.onShell(v, w + twist * up * long + across / r + .03 * Math.sin(up * 3 + k), p, n); normal.push(n.x, n.y, n.z); p.addScaledVector(n, out); return [p.x, p.y, p.z]; };
      for (const [slip, out, tone] of [[half * .8, .016, light], [0, .028, deep]] as const) for (const [a, b, c] of [[[-1, 0], [-.38, 1], [-.38, -1]], [[-.38, -1], [-.38, 1], [.3, .85]], [[-.38, -1], [.3, .85], [.3, -.85]], [[.3, -.85], [.3, .85], [1, 0]]] as const)
        for (const [up, across] of [a, b, c]) { position.push(...at(up, across * half + slip, out)); color.push(tone.r, tone.g, tone.b); }
      k++;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); this.parts.push(g);
    return this;
  }

  build(rows: readonly number[], face?: Face, cracks = 11): GroveModel {
    if (face) this.face(face);
    const parts = [this.hull(rows, face)];
    if (cracks) this.scores(cracks, 1.7, this.trunk.top - 2.6, face);
    return this.finish(parts);
  }
  /** Skins the limbs and puts all of it together. `stirs`: what has leaves says how each corner moves. */
  finish(parts: THREE.BufferGeometry[] = [], stirs = true): GroveModel {
    for (const { knots, sides, tips, reach, broken } of this.tubes) {
      const n = knots.length - 1;
      parts.push(skin(tube(knots, sides, !tips), this.field, (c, p, q, shut, i) => { const t = Math.min(1, Math.floor(i / sides) / n), j = i % sides, free = smooth(this.trunk.distance(p.x, p.y, p.z) / .7); bark(this.coat, c, p, q, shut, PLAIN + .4 * free * Math.sin(j * 2.4 + knots[0].at.x * 7) * (1 - .5 * t), tips && !broken ? t : 0); }, reach));
      if (broken) {
        const at = parts[parts.length - 1].getAttribute('position') as THREE.BufferAttribute, way = new THREE.Vector3().subVectors(knots[n].at, knots[n - 1].at).normalize();
        this.tear(Array.from({ length: sides }, (_, j) => { const p = new THREE.Vector3().fromBufferAttribute(at, n * sides + j).addScaledVector(way, broken * (j % 2 ? this.dice.range(-.35, .1) : this.dice.range(.45, 1))); at.setXYZ(n * sides + j, p.x, p.y, p.z); return p; }), way, broken * .25);
      }
    }
    parts.push(...this.parts); const still = parts.reduce((sum, g) => sum + (g.index ? g.index.count : g.getAttribute('position').count), 0);
    if (this.leaves.p.length) parts.push(this.leaves.build());
    const geometry = join(parts); if (!stirs) return { geometry };
    const sway = new Float32Array(geometry.getAttribute('position').count); sway.set(this.leaves.s, still); geometry.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
    return this.lights.length ? { geometry, glow: join(this.lights) } : { geometry };
  }
}

/** Heights of the rows of a trunk's skin: close at the foot. */
const climb = (low: number, top: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => low + (top - low) * (i / n) ** 1.3);

// ---- The trees that look at you ----------------------------------------------------------------------------------

const bySize = (a: number, b: number): number => a - b;
/** Rows of a trunk: close at the foot, closer still where its face is. */
const rowsOf = (top: number, face?: number, foot = 5, above = 4): number[] => face === undefined ? climb(-.4, top, foot + above + 3)
  : [...climb(-.4, face - 1.7, foot), ...[-1.35, -1, -.62, -.25, .12, .48, .85, 1.25].map(v => face + v), ...Array.from({ length: above }, (_, i) => lerp(face + 1.25, top, (i + 1) / above))].sort(bySize);
type Bunch = readonly [V3, number, number];

/** The Grump: hunched, arms up, a heavy brow over mean little eyes. */
function grump(): GroveModel {
  const trunk = new Trunk({
    spine: [[0, -.4, 0], [.3, 1.4, -.1], [.15, 3.4, -.4], [-.45, 5.6, -.65], [-.8, 7.2, -.35], [-.3, 8.7, .5]], thick: [[-.4, 1.6], [1.2, 1.35], [3, 1.5], [4.6, 1.45], [6.2, 1.06], [8.7, .62]],
    folds: [.45, 1.55, 2.5, 3.7, 4.7, 5.75], twist: .16, crease: .32, flare: .8, calm: { y: 4.1, tall: 1.25, w: 0, wide: .7 },
    bumps: [{ w: 0, y: 5.35, wide: .75, tall: .42, by: .2 }, { w: 0, y: 3.1, wide: .6, tall: .5, by: .16 }],
  });
  const g = new Growth(trunk, coat(3.1), new Dice(411)).roots([2.4, 2.7, 1.9, 2.2, 2.6, 2.3], .54)
    .arm([[-.6, 7, -.2], [1.5, 8.4, .5], [3.4, 8, 1.3], [4.5, 9.2, 2.1]], .6, .24, { n: 4, long: 1.9, curl: [.15, -.8, .75] })
    .arm([[-.6, 6.8, -.2], [-2.3, 7.8, .5], [-3.2, 9.5, 1], [-4.6, 9.4, 2]], .56, .23, { n: 4, long: 1.8, curl: [-.1, -.8, .8] })
    .arm([[-.55, 8, .1], [.3, 9.8, .6], [-.3, 11.5, .3], [.5, 12.9, .6]], .66, .2, { n: 3, long: 1.6, curl: [.4, -.1, .9] })
    .arm([[-.7, 7.6, -.2], [-1.5, 9.6, -1], [-2.8, 11, -1.5], [-2.7, 12.3, -1.9]], .46, .17, { n: 3, long: 1.4, curl: [-.7, -.3, -.4] }, 6)
    .arm([[-.4, 7.9, 0], [1.5, 9.8, -.9], [3, 10.7, -1.4], [3.6, 12, -1.2]], .42, .16, { n: 3, long: 1.4, curl: [.8, -.2, .2] }, 6);
  for (const [at, w, h] of [[[.2, 12.3, .4], 1.8, 1.8], [[-2.8, 11.9, -1.6], 1.7, 1.9], [[3.2, 11.6, -1.2], 1.6, 1.9], [[-1.4, 10.4, -.8], 1.4, 1.6], [[1.7, 9.9, -.8], 1.3, 1.5]] satisfies Bunch[]) g.leaves.clump(at, w, h, g.dice, LEAF, MOSS_BLUE);
  return g.build(rowsOf(8.7, 4.1), {
    w: 0, y: 4.1,
    holes: [{ at: [-.66, .62], shape: ANGRY_LEFT, lip: .3, puff: .17, deep: .42 }, { at: [.6, .54], shape: scaled(ANGRY_RIGHT, .88), lip: .27, puff: .15, deep: .4 }, { at: [0, -.85], shape: SCOWL, lip: .27, puff: .17, deep: .5 }],
    eyes: [[-.56, .5, .19, .16, -.3], [.52, .45, .15, .13, .32]], teeth: [[-.35, -.58, .1, -.24], [.3, -.72, .09, -.2], [.02, -1.12, .1, .2]],
    brows: [[[-1.4, 1.02, .02, .14], [-.9, 1.2, .12, .22], [-.2, .74, .16, .2]], [[.14, .72, .16, .18], [.78, 1.06, .12, .2], [1.25, .92, .02, .13]], [[0, .7, .02, .16], [.04, .3, .2, .2], [.12, -.05, .32, .16]]],
  });
}
const scaled = (shape: Outline, x: number, y = x, turn = 0): Outline => shape.map(([u, v]) => [(u * Math.cos(turn) - v * Math.sin(turn)) * x, (u * Math.sin(turn) + v * Math.cos(turn)) * y]);
const ANGRY_LEFT: Outline = [[-.46, .12], [-.36, -.14], [-.14, -.27], [.12, -.3], [.34, -.22], [.42, -.06], [.26, .02], [.02, .13], [-.22, .27], [-.4, .3]];
const ANGRY_RIGHT: Outline = [[-.38, -.08], [-.28, -.24], [-.06, -.29], [.18, -.24], [.36, -.1], [.42, .1], [.36, .26], [.18, .22], [-.04, .1], [-.26, .02]];
const SCOWL: Outline = [[-.92, -.34], [-.78, -.4], [-.55, -.2], [-.25, -.12], [.1, -.14], [.42, -.26], [.7, -.42], [.84, -.36], [.78, -.12], [.55, .1], [.25, .22], [-.1, .26], [-.42, .2], [-.72, .02]];
const ROUND: Outline = [[-1, .06], [-.82, -.56], [-.34, -.94], [.24, -.98], [.76, -.66], [1, -.04], [.84, .6], [.36, .96], [-.26, 1], [-.78, .64]];
const HOWL: Outline = [[-.44, .5], [-.56, .1], [-.6, -.36], [-.46, -.78], [-.14, -1.02], [.22, -.98], [.5, -.68], [.58, -.2], [.46, .28], [.34, .66], [.12, .86], [-.18, .8]];
const SMIRK: Outline = [[-.95, -.02], [-.8, -.2], [-.45, -.32], [0, -.36], [.42, -.26], [.8, .02], [1.04, .4], [1, .52], [.82, .4], [.52, .16], [.12, .02], [-.35, .02], [-.72, .1], [-.9, .12]];
const POUT: Outline = [[-.62, -.12], [-.5, -.24], [-.2, -.16], [.1, -.14], [.36, -.24], [.6, -.2], [.64, -.06], [.44, .1], [.18, .14], [-.12, .13], [-.42, .1]];
const DROWSY: Outline = [[-.52, .06], [-.44, -.2], [-.18, -.36], [.16, -.36], [.42, -.22], [.52, .02], [.4, .12], [.14, .1], [-.14, .11], [-.4, .15]];

/** The Howler: tall and blown to one side, all its hair with it, and a long open mouth. */
function howler(): GroveModel {
  const trunk = new Trunk({
    spine: [[0, -.4, 0], [-.25, 1.6, 0], [-.95, 4, -.3], [-1, 6.4, -.35], [-.1, 8.8, 0], [1.3, 10.9, .2]], thick: [[-.4, 1.35], [1.5, 1.12], [3.6, 1.26], [5.8, 1.16], [7.6, .86], [10.9, .4]],
    folds: [.7, 1.9, 3.1, 4.4, 5.6], twist: -.2, crease: .34, flare: .75, calm: { y: 4.7, tall: 1.4, w: 0, wide: .7 }, bumps: [{ w: 0, y: 5.9, wide: .7, tall: .4, by: .16 }, { w: 0, y: 3.3, wide: .55, tall: .4, by: .14 }],
  });
  const g = new Growth(trunk, coat(8.6, 2.6, MOSS_DARK, HEART, .16), new Dice(97)).roots([2.6, 2.2, 2.4, 2.8, 2.3], .5)
    .arm([[-.3, 8.2, -.1], [1.8, 8.9, .6], [3.6, 8.2, 1.3], [5.3, 9.1, 1.7]], .54, .22, { n: 4, long: 2, curl: [.3, -.85, .5] })
    .arm([[.6, 10, .1], [2.5, 11.9, .3], [4.3, 12, .6], [5.7, 13.1, .7]], .5, .19, { n: 4, long: 1.7, curl: [.9, -.35, .3] })
    .arm([[1, 10.4, .15], [1.7, 12.7, -.1], [3, 14.3, -.2], [3.5, 16, .1]], .54, .17, { n: 3, long: 1.6, curl: [.95, -.2, .3] })
    .arm([[-.9, 6.8, -.3], [-2.5, 7.9, .6], [-2.9, 9.5, 1.5]], .44, .2, { n: 4, long: 1.6, curl: [-.5, .1, .8] })
    .arm([[-.2, 8.8, -.1], [-.4, 10.8, -1.1], [.6, 12.4, -1.7], [.8, 13.9, -1.9]], .4, .15, { n: 3, long: 1.3, curl: [.9, 0, -.3] }, 6)
    .twig([[2.6, 11.9, .3], [2.7, 13, .9], [3.4, 13.5, 1.2]], .14).twig([[3.4, 8.3, 1.2], [3.6, 9.2, .8], [4.2, 9.7, .9]], .13).twig([[1.7, 12.5, -.1], [.9, 13.5, .2], [1, 14.5, .4]], .14);
  for (const [at, w, h] of [[[5, 12.6, .6], 1.2, 1.9], [[2.7, 14.2, -.2], 1.1, 1.7], [[.4, 12.2, -1.6], 1.2, 1.8]] satisfies Bunch[]) g.leaves.clump(at, w, h, g.dice, LEAF, VIOLET);
  return g.build(rowsOf(10.9, 4.7), {
    w: 0, y: 4.7,
    holes: [{ at: [-.55, .88], shape: scaled(ROUND, .42, .4), lip: .27, puff: .17, deep: .42 }, { at: [.56, .8], shape: scaled(ROUND, .27, .29, .4), lip: .23, puff: .15, deep: .36 }, { at: [.04, -.75], shape: HOWL, lip: .27, puff: .18, deep: .62 }],
    eyes: [[-.5, .8, .18, .2, 0], [.54, .74, .12, .14, 0]], teeth: [[-.16, .02, .11, -.3], [.16, .06, .08, -.2], [.1, -1.66, .1, .24]],
    brows: [[[-1.2, 1.12, .02, .12], [-.8, 1.52, .13, .17], [-.24, 1.66, .1, .14]], [[.26, 1.46, .1, .13], [.76, 1.34, .12, .16], [1.12, 1, .02, .11]], [[0, 1.1, .02, .13], [0, .66, .2, .17], [-.05, .36, .28, .13]]],
  });
}

/** The Weeper: no face, only a black knot-hole; a wide low roof of hanging leaves. */
function weeper(): GroveModel {
  const trunk = new Trunk({
    spine: [[0, -.4, 0], [-.4, 1.4, .1], [-.75, 3, .1], [.1, 4.9, -.2], [.7, 6.4, -.2], [.4, 7.8, 0]], thick: [[-.4, 1.4], [1.2, 1.16], [3, 1.02], [5, .94], [6.4, .86], [7.8, .62]],
    folds: [.2, 1.2, 2.4, 3.5, 4.4, 5.4], twist: .3, crease: .36, flare: .95,
  });
  const g = new Growth(trunk, coat(14.2, 4.4, MOSS_BLUE, MOSS_BLUE, .28), new Dice(1207)).roots([2.6, 2.2, 2.8, 2, 2.6, 2.5], .5)
    .arm([[.5, 6.8, -.1], [2.3, 8.3, .7], [4, 8.4, 1.2], [5.2, 9.3, 1.1]], .5, .18, { n: 3, long: 1.3, curl: [.6, -.7, .4] })
    .arm([[.5, 6.4, -.2], [-1.4, 8, .8], [-3.3, 8.3, 1.4], [-4.7, 9.4, 1.2]], .52, .18, { n: 3, long: 1.4, curl: [-.6, -.7, .4] })
    .arm([[.5, 7.2, 0], [.3, 9, .9], [-.6, 10, 1.7], [-.3, 11, 2.4]], .5, .17, { n: 3, long: 1.2, curl: [0, -.6, .8] }, 6)
    .arm([[.5, 7, -.1], [1.7, 9.2, -.9], [2.6, 10.3, -1.8], [3.7, 11.3, -1.9]], .46, .16, { n: 2, long: 1.2, curl: [.6, -.3, -.5] }, 6)
    .arm([[.4, 6.9, -.1], [-1.2, 9.3, -1.1], [-2.6, 10.4, -1.8], [-3.2, 11.7, -1.7]], .44, .16, { n: 2, long: 1.2, curl: [-.7, -.3, -.4] }, 6);
  for (const [at, w, h] of [[[4.7, 9.6, 1.1], 1.8, 2.1], [[-4.2, 9.6, 1.2], 1.9, 2.1], [[-.3, 11.2, 2], 1.9, 2.3], [[3.1, 11.4, -1.7], 1.9, 2.3], [[-2.8, 11.8, -1.6], 2, 2.4], [[.4, 11.9, -.4], 2.1, 2], [[2.3, 9.5, .5], 1.4, 1.9], [[-1.9, 9.4, .7], 1.4, 1.9]] satisfies Bunch[]) g.leaves.clump(at, w, h, g.dice, MOSS_BLUE, LEAF);
  return g.build(rowsOf(7.8, 3.6, 4, 3), { w: .1, y: 3.6, holes: [{ at: [0, 0], shape: scaled(ROUND, .36, .56, .3), lip: .3, puff: .2, deep: .5 }], eyes: [], teeth: [], brows: [] });
}

/** The Fork: two horns from one thick foot, and under them a crooked grin with one eye half shut. */
function fork(): GroveModel {
  const trunk = new Trunk({
    spine: [[0, -.4, 0], [-.1, 1.4, 0], [.15, 3.2, -.2], [.1, 5, -.25], [0, 6.4, -.1]], thick: [[-.4, 1.55], [1.2, 1.36], [3, 1.42], [4.6, 1.52], [6.4, 1]],
    folds: [.3, 1.5, 2.6, 3.5, 4.6, 5.6], twist: .14, crease: .3, flare: .8, calm: { y: 3.5, tall: 1.2, w: 0, wide: .75 }, bumps: [{ w: 0, y: 4.7, wide: .8, tall: .4, by: .14 }, { w: 0, y: 2.6, wide: .6, tall: .4, by: .16 }],
  });
  const g = new Growth(trunk, coat(21.7, 3, MOSS_DARK, VIOLET, .3), new Dice(733)).roots([2.4, 2.8, 2.1, 2.3, 2.6, 2.4], .56)
    .arm([[.4, 5.2, -.1], [2.1, 7.2, -.1], [3.2, 9.4, .3], [2.6, 11.6, .9], [1.5, 13.2, 1.3]], .92, .24, { n: 4, long: 1.8, curl: [-.7, -.5, .8] }, 8)
    .arm([[-.4, 5.2, -.1], [-2, 6.8, .1], [-3.4, 8.4, .4], [-3.4, 10.3, 1], [-2.3, 11.6, 1.6]], .88, .24, { n: 4, long: 1.7, curl: [.7, -.6, .8] }, 8)
    .arm([[2.6, 8.4, .1], [4.2, 9.2, .5], [5.1, 10.5, 1.3]], .4, .17, { n: 3, long: 1.4, curl: [.3, -.7, .7] }, 6)
    .arm([[-3, 7.9, .3], [-4.6, 8.2, -.2], [-5.6, 9.5, -.3]], .38, .16, { n: 3, long: 1.3, curl: [-.7, -.6, .3] }, 6)
    .twig([[3.1, 9.8, .4], [3.9, 11.2, -.3], [3.6, 12.6, -.8]], .2).twig([[-3.4, 9.6, .7], [-4.1, 11, .2], [-3.8, 12.3, -.2]], .2);
  for (const [at, w, h] of [[[3.7, 12, -.5], 1.7, 2.1], [[-3.9, 11.9, 0], 1.7, 2.1], [[4.8, 10.5, 1], 1.2, 1.7], [[-5.2, 9.7, -.3], 1.2, 1.7]] satisfies Bunch[]) g.leaves.clump(at, w, h, g.dice, VIOLET, LEAF);
  return g.build(rowsOf(6.4, 3.5, 4, 2), {
    w: 0, y: 3.5,
    holes: [{ at: [-.68, .72], shape: scaled(ANGRY_LEFT, 1.08, 1.2), lip: .29, puff: .17, deep: .42 }, { at: [.66, .8], shape: scaled(DROWSY, .8, .55, .2), lip: .28, puff: .17, deep: .36 }, { at: [-.05, -.62], shape: SMIRK, lip: .25, puff: .16, deep: .5 }],
    eyes: [[-.6, .62, .21, .18, -.25], [.62, .74, .19, .11, .15]], teeth: [[-.45, -.6, .11, -.2], [.02, -.58, .12, -.26], [.42, -.42, .1, -.2], [-.2, -.95, .09, .16]],
    brows: [[[-1.45, 1.35, .02, .14], [-.95, 1.5, .12, .21], [-.28, .98, .16, .19]], [[.3, 1.18, .14, .16], [.8, 1.52, .13, .2], [1.35, 1.3, .02, .13]], [[-.02, .9, .02, .18], [0, .4, .24, .24], [.06, .02, .34, .2]]],
  });
}

/** The Hook: bare as a bone, bent over like a crook, with one long hand hanging from the end of it. */
function hook(): GroveModel {
  const trunk = new Trunk({
    spine: [[0, -.4, 0], [-.3, 1.4, -.1], [-1.1, 3.2, -.4], [-1.9, 5.2, -.8], [-2, 7.2, -.9], [-1.4, 9, -.6]], thick: [[-.4, 1.35], [1.2, 1.1], [3, .98], [5, .9], [7, .8], [9, .42]],
    folds: [.6, 1.7, 2.9, 4.2, 5.3], twist: .34, crease: .38, flare: .85,
  });
  const g = new Growth(trunk, coat(33.3, 2.4, MOSS_DARK, BONE, .2), new Dice(2024)).roots([2.5, 3, 2.3, 2, 2.6], .5)
    .arm([[-2, 7.6, -.85], [-.8, 10.3, -.25], [1.2, 11.8, .5], [3.2, 11.6, 1.4], [4.4, 10.1, 2.2], [4.5, 9, 2.6]], .7, .26, { n: 5, long: 2.1, curl: [-.9, .1, -.35], fan: 1.1 }, 8)
    .arm([[-1.9, 7, -.9], [-3.4, 8.4, -.3], [-4.8, 8.3, .7], [-5.8, 9.6, 1.4]], .44, .18, { n: 4, long: 1.6, curl: [-.3, -.7, .7] })
    .arm([[-1.5, 8.8, -.6], [-2.6, 10.7, -1], [-2.4, 12.4, -1.2]], .42, .17, { n: 3, long: 1.6, curl: [-.7, .1, .5] }, 6)
    .twig([[-1.8, 5.8, -.7], [-.7, 6.5, .1], [-.5, 7.5, .5], [.2, 8, 1]], .24).twig([[-.4, 10.7, -.1], [-.7, 12, .1], [-.2, 13, .4]], .22).twig([[1.4, 11.7, .6], [1.6, 13, .5], [2.3, 13.7, .8]], .2).twig([[3.2, 11.5, 1.4], [4.2, 12.4, 1.2], [4.6, 13.4, 1.5]], .18)
    .twig([[-2, 4.4, -.8], [-3, 5.1, -1.2], [-3.2, 6, -1.5]], .2).twig([[-4.6, 8.4, .6], [-4.9, 9.5, .1], [-5.6, 10.1, 0]], .13);
  return g.build(rowsOf(9, undefined, 5, 5));
}

/** The Sleeper: as thick as it is grumpy, heavy lids, a pout, and a great thatch of leaves pulled down over its ears. */
function sleeper(): GroveModel {
  const trunk = new Trunk({
    spine: [[0, -.4, 0], [.1, 1.4, 0], [.2, 3.2, -.2], [-.1, 5, -.3], [-.5, 6.6, 0], [-.3, 7.8, .3]], thick: [[-.4, 2.05], [1.2, 1.86], [2.8, 1.95], [4.4, 1.72], [6, 1.24], [7.8, .8]],
    folds: [.4, 1.3, 2.3, 3.3, 4.2, 5.1, 5.85], twist: .1, crease: .26, flare: .85, calm: { y: 3.7, tall: 1.4, w: 0, wide: .65 }, bumps: [{ w: 0, y: 4.9, wide: .6, tall: .5, by: .2 }, { w: 0, y: 2.55, wide: .5, tall: .5, by: .26 }],
  });
  const g = new Growth(trunk, coat(44.1, 4, MOSS_DARK, HEART, .3), new Dice(5150)).roots([2.2, 2.4, 1.9, 2.1, 1.9, 2.3, 2.4], .58, 6)
    .arm([[-.2, 6.2, .1], [1.9, 7.2, .7], [3.6, 6.9, 1.4], [4.7, 7.9, 2]], .64, .25, { n: 4, long: 1.6, curl: [.2, -.8, .6] })
    .arm([[-.6, 6.2, 0], [-2.6, 7.4, .5], [-4.1, 7.2, 1.2], [-5.1, 8.3, 1.8]], .62, .25, { n: 4, long: 1.6, curl: [-.2, -.8, .6] })
    .arm([[-.35, 7.2, .2], [.5, 9.1, .1], [.1, 10.6, .3], [.8, 11.6, .4]], .74, .2, { n: 3, long: 1.2, curl: [.5, 0, .8] });
  for (const [at, w, h] of [[[.2, 11, .3], 2.3, 2.1], [[1.9, 9.4, .5], 2, 1.9], [[-1.7, 9.4, .4], 2.1, 1.9], [[.2, 9.3, 1.3], 1.8, 1.7], [[.1, 9.3, -1.2], 2.1, 1.9]] satisfies Bunch[]) g.leaves.clump(at, w, h, g.dice, LEAF, MOSS_DARK);
  return g.build(rowsOf(7.8, 3.7, 4, 3), {
    w: 0, y: 3.7,
    holes: [{ at: [-.82, .5], shape: scaled(DROWSY, 1.22, 1.45), lip: .32, puff: .2, deep: .42 }, { at: [.76, .56], shape: scaled(DROWSY, -1.04, 1.25).slice().reverse(), lip: .3, puff: .2, deep: .4 }, { at: [.06, -1], shape: scaled(POUT, 1.3, 1.45), lip: .32, puff: .24, deep: .45 }],
    eyes: [[-.8, .5, .27, .2, .04, .06], [.74, .56, .23, .17, -.06, .06]], teeth: [[.3, -.98, .1, -.16]],
    brows: [[[-1.65, .42, .02, .18], [-1.05, .82, .2, .27], [-.28, .74, .12, .2]], [[.28, .78, .12, .19], [.98, .86, .2, .26], [1.5, .5, .02, .17]], [[-.04, .7, .02, .2], [0, .2, .28, .3], [.04, -.12, .42, .3]]],
  });
}

// ---- What died standing, and what was felled ---------------------------------------------------------------------

/** Uneven ends for a splintered top: `high` metres at the middle of it, teeth `teeth` tall, and one side standing `more` higher toward `w`. */
const splinters = (seed: number, high: number, teeth: number, w: number, more: number) => (a: number): number => {
  const k = Math.round(a * 9 + seed * 3), t = Math.sin(k * 12.9898 + seed * 78.2) * 43758.5453;
  return high + teeth * (t - Math.floor(t)) * (k % 2 ? 1 : .25) + more * Math.max(0, Math.cos(a - w)) ** 3;
};
const curve = (line: readonly V3[], from: number, to: number, per = 1): SweepRing[] => rings(points(line), t => lerp(from, to, t), per);

/** A twisted post with one arm torn off short. */
function snagPost(): GroveModel {
  const trunk = new Trunk({ spine: [[0, -.4, 0], [.12, 1.2, 0], [.3, 2.6, -.1], [-.1, 4.2, -.1], [-.2, 6.6, .1]], thick: [[-.4, .84], [1, .66], [2.6, .6], [4.4, .52], [6.6, .5]], folds: [.4, 1.7, 2.9, 4.2, 5.3], twist: .34, crease: .34, flare: .5 });
  return new Growth(trunk, coat(5.5, 2, MOSS_DARK, BONE, .24), new Dice(31)).roots([1.2, 1.3, .9, 1.1, 1.4], .3, 6)
    .stub(curve([[.1, 3, -.05], [.95, 3.5, .3], [1.5, 4.2, .5]], .34, .21), 6, .25, .34).twig([[-.1, 3.9, 0], [-.75, 4.4, .25], [-1.05, 5.1, .2]], .15)
    .snag(splinters(2, 4.4, .55, 2.9, .95), 8, .5).finish([], false);
}
/** One that is nearly down: it leans, and its roots have come out of the ground behind it. */
function snagLeaner(): GroveModel {
  const trunk = new Trunk({ spine: [[-.2, -.4, 0], [0, .8, 0], [.75, 2.4, .1], [1.75, 4.2, .1], [2.9, 6.6, 0]], thick: [[-.4, .8], [1, .62], [3, .53], [5, .43], [6.6, .4]], folds: [.7, 1.9, 3.3, 4.3, 5.2], twist: -.2, crease: .32, flare: .5 });
  const g = new Growth(trunk, coat(9.9, 1.8, MOSS_DARK, BONE, .1), new Dice(77)).roots([1.1, 1, 1, 0, 0], .3, 6);
  for (const [z, up, out] of [[-.55, .85, 1.7], [.3, 1.15, 2]] as const) g.twig([[.1, .7, z * .4], [-.75, up, z], [-out * .8, up * .75, z * 1.6], [-out, -.3, z * 1.9]], .3, 6);
  return g.stub(curve([[1.1, 3.2, .1], [.75, 4.3, .5], [1.05, 5, .8]], .25, .15), 6, .2, .3).twig([[1.9, 4.6, .1], [2.8, 4.8, .5], [3.3, 5.5, .6]], .14)
    .snag(splinters(5, 4.9, .4, 4.9, 1.5), 8).finish([], false);
}
/** Split by lightning down to the knee: two halves lean apart, white inside. */
function snagSplit(): GroveModel {
  const trunk = new Trunk({ spine: [[0, -.4, 0], [.05, 1, 0], [0, 3, 0]], thick: [[-.4, 1.02], [1, .82], [3, .76]], folds: [.1, 1.3, 2.4, 3.3, 4.2, 5.2], twist: .1, crease: .3, flare: .55 });
  const g = new Growth(trunk, coat(17, 1.9, MOSS_DARK, BONE, .16), new Dice(19)).roots([1.2, 1.4, 1, 1.2, 1.5, 1.1], .32, 6);
  half(g, 1, 5.2, 1.5, .2); half(g, -1, 3.5, 1.25, -.25);
  return g.snag(splinters(8, 1.5, .22, 0, 0), 5, .3).finish([], false);
}
/** Half of a split trunk: round and barked outside, flat and pale within. `s` is its side, `top` where it ends, `lean` how far out it has gone there. */
function half(g: Growth, s: number, top: number, lean: number, z0: number): void {
  const n = 6, arc = 7, bark_: number[] = [], index: number[] = [], shades: number[] = [], wood: number[] = [], woods: number[] = [], c = new THREE.Color(), low = 1.05, p = new THREE.Vector3(), n0 = new THREE.Vector3();
  const spot = (i: number, j: number): THREE.Vector3 => {
    const t = i / n, a = (j / (arc - 1) - .5) * Math.PI, torn = i === n ? -.55 * Math.abs(a) ** 1.2 + (j % 2 ? .3 : 0) : 0, y = lerp(low, top, t) + torn, r = lerp(.84, .4, t) * (1 + .1 * Math.sin(j * 2.6 + i * .6)), x = .02 + lean * t ** 1.35 + .1 * Math.sin(t * 5);
    return p.set(s * (x + Math.cos(a) * r), y, z0 * t * t + Math.sin(a) * r * s * -1).clone();
  };
  for (let i = 0; i <= n; i++) for (let j = 0; j < arc; j++) {
    const q = spot(i, j); bark_.push(q.x, q.y, q.z); const a = (j / (arc - 1) - .5) * Math.PI; n0.set(s * Math.cos(a), .1, -s * Math.sin(a));
    bark(g.coat, c, q, n0, 0, .5 + .5 * Math.sin(j * 2.6 + i * .6), 0); shades.push(c.r, c.g, c.b);
    if (i < n && j < arc - 1) { const k = i * arc + j; index.push(k, k + 1, k + arc, k + 1, k + arc + 1, k + arc); }
  }
  const outside = new THREE.BufferGeometry(); outside.setAttribute('position', new THREE.Float32BufferAttribute(bark_, 3)); outside.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3)); outside.setIndex(index); outside.computeVertexNormals(); g.part(outside);
  // The inside: three strips of grain, the middle one a little proud, and at the top the torn ends.
  const pale = mixed(HEART, BONE, .28), deep = mixed(HEART, DARK, .25), grain = [mixed(pale, DARK, .35), pale, deep, pale], inner = (i: number, k: number): THREE.Vector3 => { const a = spot(i, arc - 1), b = spot(i, 0), q = a.lerp(b, k / 3); if (k === 1 || k === 2) { q.x -= s * (k === 1 ? .1 : .02); if (i === n) q.y += k === 1 ? .75 : .45; } return q; };
  const tri = (list: readonly (readonly [THREE.Vector3, THREE.Color])[]): void => { for (const [q, t] of list) { const k = .55 + .45 * smooth((q.y - .9) / 1.6); wood.push(q.x, q.y, q.z); woods.push(t.r * k, t.g * k, t.b * k); } };
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = inner(i, k), b = inner(i, k + 1), d = inner(i + 1, k), e = inner(i + 1, k + 1), u = grain[k], v = grain[k + 1]; tri([[a, u], [b, v], [d, u]]); tri([[b, v], [e, v], [d, u]]); }
  for (let j = 0; j < arc - 1; j++) { const mid = inner(n, j < 3 ? 2 : 1), a = spot(n, j), b = spot(n, j + 1); tri([[a, pale], [b, pale], [mid, pale]]); }
  tri([[inner(n, 2), pale], [spot(n, 3), pale], [inner(n, 1), pale]]);
  const inside = new THREE.BufferGeometry(); inside.setAttribute('position', new THREE.Float32BufferAttribute(wood, 3)); inside.setAttribute('color', new THREE.Float32BufferAttribute(woods, 3)); inside.computeVertexNormals(); g.part(inside);
}
/** Snapped: the thick foot still stands, and what grew on it hangs head down from the break. */
function snagSnapped(): GroveModel {
  const trunk = new Trunk({ spine: [[0, -.4, 0], [-.15, 1.2, 0], [-.35, 2.6, 0], [-.3, 4.6, 0]], thick: [[-.4, 1.08], [1, .86], [2.4, .8], [4.6, .74]], folds: [.3, 1.4, 2.6, 3.6, 4.7, 5.6], twist: .22, crease: .32, flare: .55 });
  const g = new Growth(trunk, coat(27, 2.2, MOSS_DARK, HEART, .14), new Dice(63)).roots([1.2, 1.4, 1.1, 1, 1.3, 1.2], .33, 6);
  return g.stub(curve([[2.35, -.4, .5], [2.05, 1, .42], [1.4, 2.5, .3], [.42, 3.6, .12]], .24, .54), 8, .15, .5)
    .twig([[1.95, 1.2, .4], [2.7, 1.9, .8], [2.9, 2.7, .7]], .14).twig([[1.6, 2.1, .3], [1.5, 2.2, 1.1], [1.9, 1.7, 1.6]], .14)
    .snag(splinters(11, 2.6, .5, 3.6, 1.15), 7, .5).finish([], false);
}

/** Sawn off long ago: wide, all roots, the rings of its years to be counted. */
function stumpSawn(): GroveModel {
  const trunk = new Trunk({ spine: [[0, -.4, 0], [.02, .5, 0], [.05, 2.4, 0]], thick: [[-.4, .8], [.5, .72], [2.4, .7]], folds: [.5, 1.8, 3.1, 4.3, 5.4], twist: .1, crease: .12, flare: .24 });
  return new Growth(trunk, coat(3.7, 1, MOSS_DARK, HEART, .16), new Dice(12)).roots([.55, .66, .5, .6, .54], .27, 5, [.75, .42], false).stump(a => .86 + .07 * Math.cos(a - 3.4), 3).finish([], false);
}
/** Rotted out: a ragged wall of bark round a black hole, broken down on one side. */
function stumpHollow(): GroveModel {
  const trunk = new Trunk({ spine: [[0, -.4, 0], [-.04, .5, 0], [-.12, 2.6, -.04]], thick: [[-.4, .84], [.5, .74], [2.6, .8]], folds: [.2, 1.5, 2.7, 3.9, 5.1], twist: -.1, crease: .24, flare: .3 });
  const ragged = splinters(4, .78, .3, 3.6, .5);
  return new Growth(trunk, coat(12.3, 1.3, MOSS_DARK, BONE, .1), new Dice(8)).roots([.5, .6, .55, .62, .56], .26, 5, [.86, .34], false).stump(a => ragged(a) - .3 * Math.max(0, Math.cos(a - .4)) ** 4, 4, .72).finish([], false);
}
/** Somebody began with an axe, gave up, and came back with a saw. */
function stumpAxed(): GroveModel {
  const trunk = new Trunk({ spine: [[0, -.4, 0], [0, .5, 0], [.05, 2.6, -.1]], thick: [[-.4, .74], [.6, .64], [2.6, .6]], folds: [.95, 2.3, 3.8, 5.6], twist: .06, crease: .16, flare: .26 });
  return new Growth(trunk, coat(19.1, .8, MOSS_DARK, HEART, .22), new Dice(5)).roots([.6, .56, .66, .6], .25, 5, [.7, .34], false)
    .stump(a => 1.24 + .1 * Math.cos(a - 3), 5, 0, { w: .15, y: .74, tall: .2, stop: .16 }).finish([], false);
}

// ---- The wall of wood behind -------------------------------------------------------------------------------------

interface FarPlan { trunk: readonly V3[]; from: number; arms: readonly (readonly [readonly V3[], number])[]; /** fingers: thin and three-sided */ twigs: readonly (readonly V3[])[]; bunches: readonly Bunch[]; seed: number }
const FAR: readonly FarPlan[] = [
  { seed: 1, trunk: [[0, -.5, 0], [-.6, 2.5, 0], [-1, 7, 0], [.4, 11.5, 0], [-.4, 15.5, 0], [.5, 18.2, .2]], from: 1.15,
    arms: [[[[-.5, 8.6, 0], [2.8, 10.6, .3], [4.6, 9.8, .6], [5.9, 11.7, .8]], .56], [[[-.7, 9.2, 0], [-3.4, 11.6, .2], [-5, 11, .4], [-6.2, 13, .4]], .52], [[[.2, 11.6, 0], [2.2, 13.8, -.4], [2.2, 16.6, -.4]], .4], [[[-.7, 5.4, 0], [-2.5, 6.4, .2], [-2.9, 8, .3]], .3]],
    twigs: [[[4.6, 9.8, .6], [5.8, 9.5, .8], [6.4, 8.4, .9]], [[-5, 11, .4], [-6.2, 10.7, .6], [-6.7, 9.5, .7]]],
    bunches: [[[4.2, 10.9, .5], 1.5, 3.1], [[-4.3, 12, .3], 1.7, 3.5], [[1.9, 14.9, -.4], 1.7, 3], [[-.7, 15.9, 0], 1.7, 2.7]] },
  { seed: 2, trunk: [[0, -.5, 0], [.6, 3, 0], [1.6, 7.5, 0], [1.1, 12, 0], [2.5, 16.5, 0], [2, 20.6, .2]], from: 1.05,
    arms: [[[[1.5, 8, 0], [-1.4, 10.2, .3], [-2.6, 9.6, .5], [-4.2, 11.8, .5]], .5], [[[1.3, 11, 0], [3.8, 12.8, .2], [4.9, 12.2, .3], [6.1, 14.2, .3]], .46], [[[1.6, 13.4, 0], [-.6, 16, -.2], [-.3, 19, 0]], .38], [[[2.4, 16.2, 0], [4.2, 18.2, 0], [4, 20.4, .2]], .32], [[[1, 5.4, 0], [3, 6.8, .3], [3.4, 8.6, .3]], .3]],
    twigs: [[[-2.6, 9.6, .5], [-4, 9.4, .7], [-4.7, 8.2, .8]], [[4.9, 12.2, .3], [6.2, 11.8, .4], [6.8, 10.6, .5]], [[-.5, 16.6, -.2], [-1.9, 17.3, 0], [-2.3, 18.7, 0]], [[-1.4, 10.2, .3], [-1.7, 11.6, .2], [-1.2, 12.7, .1]]],
    bunches: [[[-2.8, 11, .4], 1.3, 3.4]] },
  { seed: 3, trunk: [[0, -.5, 0], [-.3, 2, 0], [.5, 5, 0], [-.1, 8, 0], [.3, 11, 0], [-.4, 13.6, 0]], from: 1.55,
    arms: [[[[.2, 6.8, 0], [3.2, 9, .3], [5.2, 8.7, .5], [6.8, 10.6, .5]], .7], [[[0, 7.2, 0], [-3, 9.8, .3], [-5, 9.4, .5], [-6.6, 11.4, .5]], .68], [[[.2, 9.6, 0], [2, 12, -.3], [1.6, 14.2, -.3]], .46]],
    twigs: [[[5.2, 8.7, .5], [6.6, 8.4, .7], [7.2, 7.1, .8]], [[-5, 9.4, .5], [-6.4, 9, .7], [-7, 7.8, .8]]],
    bunches: [[[4.4, 10.3, .4], 1.9, 3.1], [[-4.3, 11, .4], 2, 3.4], [[-1.1, 13, 0], 2.1, 3.4], [[1.9, 12.8, -.2], 1.8, 3.1]] },
  { seed: 4, trunk: [[0, -.5, 0], [-.8, 3.5, 0], [-2.2, 8, 0], [-2.4, 13, 0], [-.4, 17, 0], [2.2, 18.8, .2], [4.6, 17.2, .4], [5.1, 13.9, .5]], from: 1.2,
    arms: [[[[-2.3, 9.4, 0], [-4.7, 11.6, .2], [-4.4, 14, .3]], .48], [[[-2.4, 12.4, 0], [-4, 15.6, 0], [-3.4, 18.6, .1]], .4], [[[.6, 17.9, .1], [1.2, 20.2, .1], [2.7, 21.6, .1]], .3], [[[-1.7, 6.4, 0], [.3, 7.9, .3], [.6, 9.9, .3]], .32]],
    twigs: [[[5, 15, .5], [4.1, 13.6, .7], [3.1, 13.4, .8]], [[3.6, 18.2, .3], [4.6, 19.7, .3], [5.8, 20.1, .3]], [[-4.6, 12.4, .2], [-5.9, 13.2, .3], [-6.2, 14.6, .3]]],
    bunches: [[[-4.1, 14.9, .2], 1.6, 3.5], [[-3.4, 17.6, 0], 1.3, 2.7]] },
];
/** Seen as a shape only: a hooked black tree with a few rags of leaf on it, a shade bluer than the night. */
function farWood({ trunk, from, arms, twigs, bunches, seed }: FarPlan): GroveModel {
  const low = mixed(DARK, NIGHT, .72), high = mixed(mixed(DARK, NIGHT, .35), ink(INK.fog), .6), rag = mixed(mixed(LEAF, NIGHT, .5), ink(INK.fog), .35).multiplyScalar(.46), rag2 = mixed(high, VIOLET, .2).multiplyScalar(.52), leaves = new Foliage(), dice = new Dice(900 + seed);
  const tone = (p: THREE.Vector3, _t: number, w: number, c: THREE.Color): void => { c.copy(low).lerp(high, smooth(p.y / 12) * .75 + .25 * smooth(Math.sin(w * 2 + seed))); };
  const limb = (line: readonly V3[], thick: number, sides: number): THREE.BufferGeometry => { const g = sweep(line.map((p, i) => ({ at: new THREE.Vector3(...p), radius: i === line.length - 1 ? .01 : thick * (1 - i / line.length * .8) })), sides, '#fff', undefined, tone); g.setIndex(Array.from(g.index!.array).slice(0, (line.length - 1) * sides * 6)); return g; };
  const stem = sweep(trunk.map((p, i) => ({ at: new THREE.Vector3(...p), radius: i === trunk.length - 1 ? .01 : i ? from * (1 - i / trunk.length * .82) : from * 1.75 })), 6, '#fff', (_t, w) => 1 + .15 * Math.sin(w * 3 + seed), tone); stem.setIndex(Array.from(stem.index!.array).slice(0, (trunk.length - 1) * 36));
  const parts = [stem, ...arms.map(([line, thick]) => limb(line, thick, 4)), ...twigs.map(line => limb(line, .2, 3))];
  for (const [at, wide, tall] of bunches) leaves.clump(at, wide, tall, dice, rag, rag2, FAR_TIERS, true);
  const still = parts.reduce((sum, g) => sum + g.index!.count, 0), geometry = join([...parts, leaves.build()]), sway = new Float32Array(geometry.getAttribute('position').count); sway.set(leaves.s, still);
  geometry.setAttribute('aSway', new THREE.BufferAttribute(sway, 1)); return { geometry };
}
const FAR_TIERS = [[3, .05, .5, .5, .4, 1, -.45], [4, .2, .2, .7, .05, .78, -1.1]] as const;

const TREES = [grump, howler, weeper, fork, hook, sleeper], SNAGS = [snagPost, snagLeaner, snagSplit, snagSnapped], STUMPS = [stumpSawn, stumpHollow, stumpAxed];
const pick = <T>(list: readonly T[], variant: number): T => list[(variant % list.length + list.length) % list.length];
export const GROVE_TREES: Record<string, GroveModelSpec> = {
  grovetree: { label: 'Nightmare tree', variants: TREES.length, size: [11.8, 14.4, 7.1], sway: .1, build: v => pick(TREES, v)() },
  grovesnag: { label: 'Broken dead tree', variants: SNAGS.length, size: [4.3, 6, 3.6], build: v => pick(SNAGS, v)() },
  grovestump: { label: 'Rooted stump', variants: STUMPS.length, size: [2.4, 1.3, 2.4], build: v => pick(STUMPS, v)() },
  grovefarwood: { label: 'Tree deep in the wood', variants: FAR.length, size: [13.1, 19.1, 4.4], sway: .1, build: v => farWood(pick(FAR, v)) },
};
