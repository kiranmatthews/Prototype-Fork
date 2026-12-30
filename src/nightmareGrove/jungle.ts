import * as THREE from 'three';
import { Dice, INK, clamp, contact, fbm, join, lerp, noise3, put, smooth, sweep, type GroveModel, type GroveModelSpec } from './model';

/** THE JUNGLE THAT CLOSES THE ROAD IN: banyan, bamboo, plantation trees, the roof of leaves over the lane.
 *
 * It is nearly all seen as black shapes with one side in firelight, so it is built from outlines: few, large leaves, each
 * folded along its rib so that its halves catch a flame differently, and wood of many strands with black gaps between them.
 * A mass of leaves is a dark core with leaves laid over it like shingles; their normals lean the way the mass bulges, so
 * that the whole of it has a lit and a dark side however the single leaves hang. */

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mix = (a: string, b: string, t: number): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), t);
/** Out along the ground at an angle: 0 is +Z, a quarter turn +X. */
const round = (a: number, r: number, y = 0): THREE.Vector3 => v(Math.sin(a) * r, y, Math.cos(a) * r);

// ------------------------------------------------------------------------------------------------------------ leaves

/** Half of a blade's outline: [along its rib, out from it]; the last is the tip. */
type Outline = readonly (readonly [number, number])[];
const OVAL: Outline = [[0, 0], [.3, 1], [.7, .7], [1, 0]];          // 8 triangles: fig, teak
const DRIP: Outline = [[0, 0], [.24, .92], [.52, 1], [.8, .36], [1, 0]]; // 12: with a long tip that sheds the rain
const KITE: Outline = [[0, 0], [.42, 1], [1, 0]];                  // 4: what is only a shape in the depth
const HEART: Outline = [[-.16, .6], [.14, 1], [.58, .68], [1, 0]]; // 10: taro and its like

interface Blade {
  at: THREE.Vector3;
  /** Where the rib sets out, and where its upper side looks. */
  way: THREE.Vector3; face: THREE.Vector3;
  long: number;
  /** Half of its breadth. */
  half: number;
  ink: THREE.Color;
  /** How far the rib bends away from its upper side, radians from foot to tip. */
  curl?: number;
  /** How far its halves stand up from the rib (less than nothing: they hang), radians. */
  fold?: number;
  shape?: Outline;
  /** Metres its tip stirs. */
  stir?: number;
  /** The way the mass it belongs to bulges here, and how much of that its light follows. */
  out?: THREE.Vector3; follow?: number;
  /** How dark its foot is, where it goes in among the others: 1 not at all. */
  foot?: number;
}

/** Collects leaves: single sheets, their halves apart in light. */
class Foliage {
  private readonly p: number[] = []; private readonly n: number[] = []; private readonly c: number[] = []; private readonly s: number[] = [];
  get triangles(): number { return this.s.length / 3; }

  private corner(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, tone: number, stir: number): void {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r * tone, c.g * tone, c.b * tone); this.s.push(stir);
  }
  private frame(way: THREE.Vector3, face: THREE.Vector3): { d: THREE.Vector3; u: THREE.Vector3; s: THREE.Vector3 } {
    const d = way.clone().normalize(), u = face.clone().addScaledVector(d, -face.dot(d));
    if (u.lengthSq() < 1e-4) u.set(d.z, d.x, d.y).addScaledVector(d, -(d.z * d.x + d.x * d.y + d.y * d.z));
    u.normalize(); return { d, u, s: new THREE.Vector3().crossVectors(d, u) };
  }

  blade({ at, way, face, long, half, ink, curl = .7, fold = .4, shape = OVAL, stir = .06, out, follow = .45, foot = .5 }: Blade): this {
    const { d, u, s } = this.frame(way, face), bend = Math.abs(curl) < 1e-3 ? 1e-3 : curl;
    const rows = shape.map(([t, w]) => {
      const on = clamp(t, 0, 1), a = bend * on, along = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, -Math.sin(a)), over = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(d, Math.sin(a));
      const rib = at.clone().addScaledVector(d, long * Math.sin(a) / bend).addScaledVector(u, -long * (1 - Math.cos(a)) / bend);
      return { on, w, rib, sides: ([1, -1] as const).map(q => {
        const across = s.clone().multiplyScalar(q * Math.cos(fold)).addScaledVector(over, Math.sin(fold)), n = new THREE.Vector3().crossVectors(across, along).multiplyScalar(q);
        if (out) n.lerp(out, follow);
        return { n: n.normalize(), edge: rib.clone().addScaledVector(across, half * w).addScaledVector(along, long * (t - on)) };
      }) };
    });
    for (let q = 0; q < 2; q++) for (let i = 0; i < rows.length - 1; i++) {
      const a = rows[i], b = rows[i + 1], put = (row: typeof a, edge: boolean): void => {
        const deep = lerp(foot, 1, smooth(row.on * 1.9 + (edge ? .12 : 0)));
        this.corner(edge ? row.sides[q].edge : row.rib, row.sides[q].n, ink, deep * (q ? .84 : 1.1) * (edge ? .94 : 1.22), stir * (row.on ** 1.4 + (edge ? .12 : 0)));
      };
      const list: [typeof a, boolean][] = [];
      if (a.w > 0) list.push([a, false], [a, true], [b, true]);
      if (b.w > 0) list.push([a, false], [b, true], [b, false]);
      for (let k = 0; k < list.length; k += 3) for (const j of q ? [0, 2, 1] : [0, 1, 2]) put(...list[k + j]);
    }
    return this;
  }

  /** Two triangles, creased along the middle: bamboo, and leaves that are only part of a mass. */
  sliver({ at, way, face, long, half, ink, fold = .4, stir = .05, out, follow = .45, foot = .6 }: Blade, belly = .4): this {
    const { d, u, s } = this.frame(way, face), tip = at.clone().addScaledVector(d, long);
    for (const q of [1, -1]) {
      const across = s.clone().multiplyScalar(q * Math.cos(fold)).addScaledVector(u, Math.sin(fold)), n = new THREE.Vector3().crossVectors(across, d).multiplyScalar(q); if (out) n.lerp(out, follow); n.normalize();
      const edge = at.clone().addScaledVector(d, long * belly).addScaledVector(across, half), tone = q > 0 ? 1.1 : .84;
      const corners: [THREE.Vector3, number, number][] = [[at, foot, 0], [edge, .95, stir * .4], [tip, 1.12, stir]];
      for (const j of q > 0 ? [0, 1, 2] : [0, 2, 1]) this.corner(corners[j][0], n, ink, tone * corners[j][1], corners[j][2]);
    }
    return this;
  }

  /** A leaf cut into lobes like a hand (papaya, castor, kapok): pleated, each lobe with its own crease. 2 triangles a lobe. */
  hand({ at, way, face, long, ink, curl = .5, fold = .3, stir = .07, out, follow = .3, foot = .62 }: Blade, lobes = 5, open = 2.35): this {
    const { d, u, s } = this.frame(way, face), ring: { p: THREE.Vector3; tip: boolean; far: number }[] = [];
    for (let i = 0; i <= lobes * 2; i++) {
      const tip = i % 2 === 1, a = (i / (lobes * 2) * 2 - 1) * open, far = long * (tip ? 1 - .34 * (Math.abs(a) / open) ** 1.5 : i === 0 || i === lobes * 2 ? .3 : .5), k = far / long;
      ring.push({ tip, far: k, p: at.clone().addScaledVector(d, Math.cos(a) * far).addScaledVector(s, Math.sin(a) * far).addScaledVector(u, -long * (curl * .5 * k * k + (tip ? 0 : fold * .34 * k))) });
    }
    const e = new THREE.Vector3(), f = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1]; n.crossVectors(e.subVectors(b.p, at), f.subVectors(a.p, at)).normalize(); if (out) n.lerp(out, follow).normalize();
      const tone = i % 2 ? .84 : 1.1;
      this.corner(at, n, ink, tone * foot, 0); this.corner(b.p, n, ink, tone * (b.tip ? 1.12 : .9), stir * b.far); this.corner(a.p, n, ink, tone * (a.tip ? 1.12 : .9), stir * a.far);
    }
    return this;
  }

  /** A thin dark stalk or twig, flat: two triangles from one place to another. */
  stalk(from: THREE.Vector3, to: THREE.Vector3, thick: number, ink: THREE.Color, stir = 0, face = new THREE.Vector3(0, 0, 1)): this {
    const d = to.clone().sub(from).normalize(), s = new THREE.Vector3().crossVectors(d, face); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize().multiplyScalar(thick / 2);
    const n = new THREE.Vector3().crossVectors(s, d).normalize(), a = from.clone().add(s), b = from.clone().sub(s), c = to.clone().addScaledVector(s, .5), e = to.clone().addScaledVector(s, -.5);
    for (const [p, w] of [[a, 0], [c, stir], [b, 0], [b, 0], [c, stir], [e, stir]] as const) this.corner(p, n, ink, 1, w);
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (const [name, data] of [['position', this.p], ['normal', this.n], ['color', this.c]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

/** Lifts a piece until its lowest leaf is at 0. */
function onto(model: GroveModel): GroveModel { const low = model.leaf!.boundingBox!.min.y; for (const g of [model.geometry!, model.leaf!]) { g.translate(0, -low, 0); g.computeBoundingSphere(); } return model; }

/** The greens of one plant: most leaves near its own, one in a dozen yellow, now and then a dead one. */
interface Greens { deep: string; own: string; light: string; old: string; dead: number }
const FIG: Greens = { deep: INK.leafDark, own: INK.leaf, light: INK.leafLight, old: INK.leafDry, dead: .05 };
const COLD: Greens = { deep: INK.leafDark, own: INK.leafBlue, light: INK.leaf, old: INK.leafLight, dead: .03 };
const FEVER: Greens = { deep: INK.leaf, own: INK.leafLight, light: INK.bamboo, old: INK.leafDry, dead: .08 };
function green(g: Greens, dice: Dice): THREE.Color {
  if (dice.next() < g.dead) return mix(g.old, INK.leafDead, dice.range(0, .7));
  const k = dice.next(); return (k < .55 ? mix(g.deep, g.own, k / .55 * .8 + .2) : mix(g.own, g.light, (k - .55) / .45 * .75)).multiplyScalar(dice.range(.88, 1.12));
}

interface Tuft { leaves: number; long: number; half: number; /** from the axis, radians: 0 hangs like a brush, a quarter turn lies flat */ open: number; shape?: Outline | 'hand'; curl?: number; fold?: number; greens?: Greens; stir?: number }
/** Leaves round the end of a twig, all falling away from it. */
function tuft(f: Foliage, dice: Dice, at: THREE.Vector3, axis: THREE.Vector3, { leaves, long, half, open, shape = OVAL, curl = .7, fold = .4, greens = FIG, stir = .07 }: Tuft): void {
  const a = axis.clone().normalize(), e = new THREE.Vector3().crossVectors(Math.abs(a.y) > .8 ? v(1, 0, 0) : UP, a).normalize(), g = new THREE.Vector3().crossVectors(a, e), turn = dice.next() * TAU;
  for (let i = 0; i < leaves; i++) {
    const w = turn + (i + dice.range(-.28, .28)) / leaves * TAU, o = open * dice.range(.72, 1.2), r = e.clone().multiplyScalar(Math.cos(w)).addScaledVector(g, Math.sin(w)), size = dice.range(.78, 1.16);
    const way = a.clone().multiplyScalar(Math.cos(o)).addScaledVector(r, Math.sin(o)), face = r.clone().multiplyScalar(Math.cos(o)).addScaledVector(a, -Math.sin(o));
    const leaf: Blade = { at: at.clone().addScaledVector(way, long * .1), way, face, long: long * size, half: half * size, ink: green(greens, dice), curl: curl * dice.range(.6, 1.3), fold: fold * dice.range(.5, 1.3), stir };
    if (shape === 'hand') f.hand(leaf); else f.blade({ ...leaf, shape });
  }
}

interface Mass {
  leaves: number; long: number; half: number; greens?: Greens; stir?: number; curl?: number;
  /** `mixed`: plain ones on top, fine ones where they are seen from below. */
  shape?: Outline | 'sliver' | 'mixed';
  /** How much the leaves stand off it rather than hang down over it. */
  off?: number;
  /** How much of it is a solid dark lump inside, 0 to 1. */
  core?: number;
}
/** A cloud of leaves: from the middle outward, one over the other like shingles, hanging; a dark lump inside lets no sky through. */
function mass(f: Foliage, wood: THREE.BufferGeometry[], dice: Dice, at: THREE.Vector3, size: THREE.Vector3, { leaves, long, half, shape = 'mixed', greens = FIG, off = .5, stir = .06, core = .4, curl = .7 }: Mass): void {
  const turn = dice.next() * TAU;
  if (core > 0) {
    const g = new THREE.IcosahedronGeometry(1, 0), p = g.getAttribute('position'), n = new Float32Array(p.count * 3), c = new Float32Array(p.count * 3), ink = mix(greens.deep, INK.leaf, .12), q = v(0, 0, 0), seed = dice.next() * 40;
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p as THREE.BufferAttribute, i); q.clone().divide(size).normalize().toArray(n, i * 3);
      const k = core * (1 + .3 * noise3(q.x * 1.7 + seed, q.y * 1.7, q.z * 1.7)); p.setXYZ(i, at.x + q.x * size.x * k, at.y + q.y * size.y * k, at.z + q.z * size.z * k);
      ink.clone().multiplyScalar(.7 - .2 * q.y).toArray(c, i * 3);
    }
    g.deleteAttribute('uv'); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); wood.push(g);
  }
  for (let i = 0; i < leaves; i++) {
    const y = 1 - (i + .5) / leaves * 1.9, r = Math.sqrt(Math.max(0, 1 - y * y)), w = turn + i * 2.39996 + dice.range(-.3, .3), on = v(Math.cos(w) * r, y, Math.sin(w) * r), out = on.clone().divide(size).normalize(), much = dice.range(.78, 1.25);
    const way = out.clone().multiplyScalar(off + .3 * Math.max(0, y)).addScaledVector(DOWN, .62).add(v(dice.range(-.35, .35), dice.range(-.1, .3), dice.range(-.35, .35))).normalize();
    // Underneath they hang straight, and look to some side.
    const face = out.clone().add(v(Math.cos(w) * Math.max(0, -y), .15, Math.sin(w) * Math.max(0, -y)));
    // (its foot goes in under its neighbours: a third of it lies inside)
    const foot = at.clone().add(on.multiply(size).multiplyScalar(dice.range(.72, .98))).addScaledVector(way, -long * much * .42);
    const leaf: Blade = { at: foot, way, face, long: long * much, half: half * much, ink: green(greens, dice).multiplyScalar(lerp(.8, 1.08, (y + 1) / 2)), curl: curl * dice.range(.3, 1.3), fold: dice.range(.2, .6), stir, out, foot: .42 };
    if (shape === 'sliver') f.sliver(leaf); else f.blade({ ...leaf, shape: shape === 'mixed' ? i < leaves * .5 && i % 4 ? KITE : OVAL : shape });
  }
}

// -------------------------------------------------------------------------------------------------------------- wood

/** Colours a corner: its place, the way it looks out from the middle of its limb, how far along it is. */
type Coat = (c: THREE.Color, p: THREE.Vector3, out: THREE.Vector3, t: number) => void;
const along = (values: readonly number[], t: number): number => { const x = clamp(t, 0, 1) * (values.length - 1), i = Math.min(values.length - 2, Math.floor(x)); return lerp(values[i], values[i + 1], x - i); };
/** A limb through given places, its thickness given at even steps along them. It begins inside something, and is open there
 * unless it is `free`. */
function limb(places: readonly THREE.Vector3[], thick: readonly number[], rings: number, sides: number, coat: Coat, lobe?: (t: number, w: number) => number, free = false): THREE.BufferGeometry {
  const line = new THREE.CatmullRomCurve3([...places], false, 'centripetal'), list = Array.from({ length: rings + 1 }, (_, i) => ({ at: line.getPoint(i / rings), radius: along(thick, i / rings) })), out = v(0, 0, 0);
  const g = sweep(list, sides, '#ffffff', lobe, (p, t, _w, c) => { coat(c, p, out.subVectors(p, list[Math.round(t * rings)].at).normalize(), t); });
  if (!free) { const all = Array.from(g.index!.array); all.splice(rings * sides * 6, sides * 3); g.setIndex(all); }
  return g;
}
/** Leaves out the faces nobody can see: `keep` is asked for their three corners. */
function trimmed(g: THREE.BufferGeometry, keep: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => boolean): THREE.BufferGeometry {
  const index = g.index!, p = g.getAttribute('position') as THREE.BufferAttribute, left: number[] = [], [a, b, c] = [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)];
  for (let i = 0; i < index.count; i += 3) { const [x, y, z] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (keep(a.fromBufferAttribute(p, x), b.fromBufferAttribute(p, y), c.fromBufferAttribute(p, z))) left.push(x, y, z); }
  g.setIndex(left); return g;
}
const buried = (g: THREE.BufferGeometry): THREE.BufferGeometry => trimmed(g, (a, b, c) => Math.max(a.y, b.y, c.y) > -.12);

/** Bark: dark in its folds and underneath, pale where it stands out, moss on what looks up. */
function bark(own: THREE.Color, pale: THREE.Color, seed: number, { moss = .5, mossTo = 5, damp = 1.2 } = {}): Coat {
  const green = mix(INK.moss, INK.leafDark, .35);
  return (c, p, out) => {
    const lump = fbm(p.x * .8 + seed, p.y * .5, p.z * .8 - seed) + .38 * noise3(p.x * 5 + seed, p.y * .4, p.z * 5);
    c.copy(own).lerp(pale, clamp(.42 + .9 * lump + .3 * out.y, 0, 1));
    c.lerp(green, moss * smooth((mossTo - p.y) / 2.5) * smooth(.45 + .9 * out.y + 1.1 * noise3(p.x * .7, p.y * .4 + seed, p.z * .7)));
    contact(c, p.y, damp, .45);
  };
}

// ----------------------------------------------------------------------------------------------------------- banyan

interface BanyanPlan {
  /** Bodies it stands on: where, how thick, and where they lean to at the height of the fork. */
  bodies: readonly { at: readonly [number, number]; to: readonly [number, number]; thick: number; strands: number }[];
  fork: number;
  /** Great limbs: direction, reach, height of the tip, sag of the elbow. */
  limbs: readonly (readonly [turn: number, reach: number, end: number, sag: number])[];
  crown: number; twist: number; seed: number;
}
const BANYANS: readonly BanyanPlan[] = [
  // The hunched one: one body, two long arms before it.
  { bodies: [{ at: [0, 0], to: [.7, -.2], thick: 1.34, strands: 11 }], fork: 5.6, crown: 11.4, twist: .16, seed: 3, limbs: [[1.35, 8.6, 8.4, -.5], [-1.2, 8.2, 7.6, .7], [.25, 6.9, 9.6, .3], [2.5, 7.4, 9.2, .2], [-2.6, 7.6, 10, -.2]] },
  // It stands on two legs, with a black way in between them.
  { bodies: [{ at: [-1.35, .1], to: [-.35, 0], thick: .92, strands: 6 }, { at: [1.45, -.2], to: [.45, 0], thick: .8, strands: 6 }], fork: 5.9, crown: 11.6, twist: -.12, seed: 11, limbs: [[1.6, 8.8, 9.3, .8], [-1.55, 8.2, 8.2, -.4], [-.35, 7, 10.2, .1], [2.9, 7.2, 8.8, .5], [.7, 7.2, 8, .5]] },
  // It leans, and has let itself down on props.
  { bodies: [{ at: [-1, .1], to: [1.5, .3], thick: 1.2, strands: 10 }], fork: 5, crown: 10.9, twist: .3, seed: 23, limbs: [[1.75, 9, 7.4, .9], [.9, 7.6, 8.6, .4], [-1.45, 7.6, 10.4, -.6], [-2.7, 7, 9.4, .1], [2.7, 7.4, 8.2, .6]] },
];
function banyan(variant: number): GroveModel {
  const plan = BANYANS[variant % BANYANS.length], dice = new Dice(9100 + plan.seed * 37), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [];
  const own = mix(INK.bark, INK.root, .4), pale = mix(INK.barkPale, '#b8ab90', .5), skin = bark(own, pale, plan.seed, { moss: .4, mossTo: 4 }), limbs = bark(mix(INK.bark, INK.barkDark, .3), mix(INK.barkPale, INK.root, .4), plan.seed + 5, { moss: .5, mossTo: 14, damp: .1 });
  const top = v(0, plan.fork, 0);
  for (const { at, to, thick, strands } of plan.bodies) {
    const foot = v(at[0], -.3, at[1]), head = v(to[0], plan.fork, to[1]), axis = (y: number): THREE.Vector3 => foot.clone().lerp(head, Math.min(1.1, Math.max(0, y / plan.fork) ** 1.15)).setY(y);
    top.x += to[0] / plan.bodies.length; top.z += to[1] / plan.bodies.length;
    // Black inside: what is seen between the strands is a hole.
    wood.push(limb([axis(-.3), axis(1.5), axis(3.2), axis(plan.fork - .5)], [thick * .8, thick * .6, thick * .56, thick * .4], 4, 7, c => { c.set(INK.scorch).multiplyScalar(.6); }));
    const turn = dice.next() * TAU;
    for (let i = 0; i < strands; i++) {
      // A strand comes down the body, winds, thickens over the ground and snakes away along it. Each third winds against the rest and lies over them.
      const against = i % 3 === 1, w = turn + (i + dice.range(-.2, .2)) / strands * TAU, thin = against ? dice.range(.55, .75) : dice.range(.85, 1.3), far = thick + (i % 3 === 2 ? dice.range(.7, 1.2) : dice.range(1.9, 3.7)), bend = dice.range(-.6, .6), k = thick * .29 * thin, wind = plan.twist * (against ? -1.5 : 1), over = against ? 1.1 : 1;
      const place = (y: number, r: number, turned = 0): THREE.Vector3 => axis(Math.max(y, 0)).add(round(w + wind * y + turned, r)).setY(y);
      wood.push(buried(limb([
        place(-.42, far, bend), place(.02 + .1 * thin, lerp(far, thick * 1.35, .5), bend * .15), place(.66 * thin + .14, thick * 1.24), place(1.7, thick * .94 * over), place(3.1, thick * .8 * over * dice.range(.92, 1.14)), place(4.5, thick * .74 * over), place(plan.fork + dice.range(.4, 1.3), thick * .3),
      ], [k * .3, k * .9, k * 1.5, k * 1.12, k, k * .9, k * .4], 9, 5, (c, p, out, t) => {
        skin(c, p, out, t);
        // dark where it looks at its neighbours and at the body
        const mid = axis(p.y), away = clamp(((p.x - mid.x) * out.x + (p.z - mid.z) * out.z) / (Math.hypot(p.x - mid.x, p.z - mid.z) || 1), -1, 1); if (p.y > .25) c.multiplyScalar(lerp(.2, 1.12, smooth((away + .6) / 1.35)));
      }, (t, a) => 1 + .16 * Math.sin(a * 2 + t * 9 + i) + .13 * Math.sin(t * 23 + i * 2))));
    }
  }
  // Where all of it has grown together, under the arms.
  wood.push(limb([v(top.x, plan.fork - 1.3, top.z), v(top.x, plan.fork, top.z), v(top.x * .95, plan.fork + 1.5, top.z)], [.4, .92, .5], 3, 8, skin, (t, a) => 1 + .14 * Math.sin(a * 3 + plan.seed) + .05 * Math.sin(a * 5 + t * 4)));
  // Arms: they rise, break at the elbow, and end in bare fingers that reach out under the leaves.
  const hang: { at: THREE.Vector3; prop: boolean; k: number }[] = [];
  plan.limbs.forEach(([turn, reach, end, sag], i) => {
    const side = (a: number, r: number, y: number): THREE.Vector3 => round(turn + a, r, y).add(v(top.x, 0, top.z)), kink = dice.range(.2, .36) * (i % 2 ? 1 : -1), r = .6 - .04 * i;
    const line = [side(0, .1, plan.fork - 1), side(0, .8, plan.fork + .3), side(kink, reach * .3, lerp(plan.fork, end, .62) + 1), side(kink * .2, reach * .52, lerp(plan.fork, end, .8) - sag * .7), side(-kink * .6, reach * .76, end + .1), side(-kink * 1.1, reach * .96, end - .8 - .4 * Math.abs(sag))];
    wood.push(limb(line, [r * .7, r * 1.15, r * .84, r * .76, r * .42, .07], 9, 6, limbs, (t, a) => 1 + .13 * Math.sin(a * 2 + t * 8) + .2 * Math.max(0, Math.sin(t * 21 + i * 2))));
    const curve = new THREE.CatmullRomCurve3(line, false, 'centripetal');
    for (const [k, up, out] of [[.5, 1.9, .6], [.72, 1.5, -.7]] as const) {
      const from = curve.getPoint(k), to = from.clone().add(round(turn + out * (i % 2 ? 1 : -1), reach * .26, up * dice.range(.75, 1.2)));
      wood.push(limb([from, from.clone().lerp(to, .5).add(v(0, .4, 0)), to], [r * .46, r * .32, .06], 3, 4, limbs));
      mass(leaves, wood, dice, to.clone().add(v(0, .1, 0)), v(dice.range(1.55, 2), dice.range(.95, 1.25), dice.range(1.5, 1.9)), { leaves: 24, long: 1.25, half: .37, stir: .07 });
    }
    mass(leaves, wood, dice, curve.getPoint(.9).add(v(0, .75, 0)), v(1.7, .95, 1.6), { leaves: 22, long: 1.25, half: .37, stir: .08 });
    const hand = curve.getPoint(.9);
    for (const f of [-.75, .05, .8]) { const a = turn - kink + f, long = dice.range(1.5, 2.4); wood.push(limb([hand, hand.clone().add(round(a, long * .5, -.15)), hand.clone().add(round(a - f * .3, long * .86, -.75)), hand.clone().add(round(a - f * .7, long * .92, -1.6))], [.1, .075, .055, .015], 4, 3, limbs)); }
    let props = 0; for (const k of [.3, .38, .45, .52, .58, .64, .7, .78]) if (dice.next() < .5 && hang.length < 15) { const prop = k < .5 && props < 1 && dice.next() < .6; props += +prop; hang.push({ at: curve.getPoint(k), prop, k }); }
  });
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + .6, to = v(top.x, plan.crown - .5, top.z).add(round(a, 1.5)); wood.push(limb([v(top.x, plan.fork, top.z), round(a + .5, .8, plan.fork + 2.4).add(v(top.x, 0, top.z)), to], [.36, .24, .06], 4, 5, limbs));
    mass(leaves, wood, dice, to.add(v(0, .1, 0)), v(2.2, 1.45, 2.1), { leaves: 27, long: 1.35, half: .4 });
  }
  for (const { at, prop, k } of hang) {
    // Those near the body reach the ground and stand as props; the others end in the air, two or three from one place.
    const sway = (): number => dice.range(-.2, .2);
    for (let i = 0; i < (prop ? 1 : k > .5 ? 2 : 1); i++) {
      const thick = prop ? dice.range(.12, .19) : dice.range(.042, .075), x = at.x + i * dice.range(-.35, .35), z = at.z + i * dice.range(-.35, .35), end = prop ? -.25 : Math.max(k > .55 ? 3.3 : 1.2, at.y - dice.range(2.4, 6));
      const line = [at.clone().add(v(0, .1, 0)), v(x + sway(), lerp(at.y, end, .35), z + sway()), v(x + sway(), lerp(at.y, end, .7), z + sway()), v(x + sway() * 1.4, end, z + sway() * 1.4)];
      wood.push(limb(line, prop ? [thick * 1.5, thick, thick * 1.2, thick * 2.6] : [thick * 1.3, thick, thick * .9, thick * .2], prop ? 5 : 3, prop ? 5 : 3, prop ? skin : limbs));
    }
  }
  return { geometry: join(wood), leaf: leaves.build() };
}

// ------------------------------------------------------------------------------------------------ roots down a house

function wallRoots(variant: number): GroveModel {
  const flip = variant % 2 ? -1 : 1, dice = new Dice(1207 + (variant % 2) * 91), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [];
  const coat = bark(mix(INK.root, INK.barkPale, .35), mix(INK.barkPale, '#c0b498', .4), 40 + variant, { moss: .3, mossTo: 3, damp: .7 });
  /** A root against the wall: half of it is in the wall and is left out. */
  const root = (places: readonly (readonly [number, number, number])[], thick: readonly number[], rings: number): void => {
    const g = limb(places.map(([x, y, z]) => v(x * flip, y, z)), thick, rings, 6, (c, p, out, t) => { coat(c, p, out, t); c.multiplyScalar(lerp(.34, 1.05, smooth((out.z + .5) / 1.1))); }, (t, a) => 1 + .17 * Math.sin(a * 2 + t * 11 + thick[0] * 40) + .14 * Math.sin(t * 27 + thick[0] * 90));
    const p = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) p.setZ(i, 0);
    wood.push(trimmed(g, (a, b, c) => Math.max(a.z, b.z, c.z) > .004 && Math.max(a.y, b.y, c.y) > -.1));
  };
  // The bole sits on the parapet like a fist; from it the great roots spread, come down, split, cross and grip.
  const PLANS = [
    { bole: [[-3, 6.6, .05], [-1.7, 6.95, .2], [-.7, 7, .4], [.2, 6.85, .46], [1.3, 7.05, .26], [2.9, 6.7, .04]], thick: [.05, .17, .5, .56, .22, .05], roots: [[-1.2, -2.85, .2], [-.8, -1.5, .3], [-.25, -.35, .26], [.2, 1.05, .34], [.8, 2.75, .22]], cross: [[0, 4.9, 1, 3.5], [1, 3.9, 2, 2.6], [2, 5.1, 3, 3.9], [3, 3.2, 4, 1.7], [2, 2.2, 1, .9], [4, 5, 3, 4.3], [3, 1.9, 2, .5], [1, 2.4, 0, 1.3], [1, 5.4, 2, 4.3]] },
    // (this one has left the door free: its roots part over it)
    { bole: [[-2.8, 6.75, .05], [-1.6, 6.9, .36], [-.8, 7, .48], [.4, 6.8, .3], [1.6, 7, .16], [3, 6.75, .04]], thick: [.05, .44, .6, .32, .14, .05], roots: [[-1.7, -2.95, .24], [-1.2, -2.05, .3], [-.75, -1.15, .36], [0, 1.6, .36], [.7, 2.95, .2]], cross: [[2, 5.3, 3, 4.7], [3, 5.7, 2, 5], [1, 4.4, 0, 3], [1, 3.4, 2, 2.2], [2, 4, 1, 2.8], [3, 4, 4, 2.6], [3, 2.6, 4, 1.2], [1, 1.9, 0, .6], [2, 1.7, 1, .5], [4, 4.6, 3, 3.6]] },
  ] as const, plan = PLANS[variant % 2];
  root(plan.bole, plan.thick, 9);
  const downs: THREE.CatmullRomCurve3[] = [];
  plan.roots.forEach(([from, to, thick], i) => {
    // First out along the wall, then down it.
    const wave = (): number => dice.range(-.24, .24), x = (k: number): number => lerp(from, to, k), line: [number, number, number][] = [[from, 6.95, .3], [x(.34) + wave() * .5, 6.05, thick * 1.05], [x(.66) + wave(), 4.6, thick * .72], [x(.86) + wave(), 3.1, thick * .5], [x(.97) + wave(), 1.6, thick * .4], [to + wave() * .4, .35, thick * .4], [to + wave(), -.2, thick * .8]];
    downs.push(new THREE.CatmullRomCurve3(line.map(p => v(...p)), false, 'centripetal'));
    root(line, [thick * 1.45, thick * 1.2, thick * .95, thick * .66, thick * .5, thick * .46, thick * .4], 9);
    // Each lets go a finger or two on its way down.
    for (const k of i % 2 ? [1, 2, 3] : [2, 3, 4]) {
      const [px, py, pz] = line[k], s = variant % 2 && (i === 2 || i === 3) ? i * 2 - 5 : k % 2 === i % 2 ? 1 : -1, out = dice.range(.6, 1.25), down = dice.range(1.4, 2.5);
      root([[px, py, pz], [px + s * out * .5, py - down * .28, pz * .7], [px + s * out, py - down * .7, thick * .3], [px + s * out * 1.1 + wave(), Math.max(-.15, py - down * 1.25), .04]], [thick * .55, thick * .42, thick * .27, .03], 4);
    }
  });
  // Others go across from one to the next, and grow together with it.
  const at = (root: number, y: number): THREE.Vector3 => { let near = v(0, 0, 0), off = 9; for (let t = 0; t <= 1; t += .02) { const p = downs[root].getPoint(t); if (Math.abs(p.y - y) < off) { off = Math.abs(p.y - y); near = p; } } return near; };
  for (const [from, y0, to, y1] of plan.cross) { const a = at(from, y0), b = at(to, y1); root([[a.x, a.y, a.z * .8], [lerp(a.x, b.x, .35), lerp(a.y, b.y, .22), .16], [lerp(a.x, b.x, .7), lerp(a.y, b.y, .72), .14], [b.x, b.y, b.z * .8]], [.15, .1, .09, .13], 5); }
  // The crown over the parapet: heavy, and hanging down before the wall.
  for (const [i, [x, y]] of plan.bole.entries()) {
    const middle = plan.thick[i] / .56;
    mass(leaves, wood, dice, v(x * flip * .92, y + .32 + .42 * middle, .3), v(1 + .25 * middle, .66 + .5 * middle, .72), { leaves: 14 + Math.round(8 * middle), long: 1, half: .29, stir: .06, core: .42 });
  }
  return { geometry: put(join(wood), 0, 0, 0, 0, [.92, .91, .92]), leaf: put(leaves.build(), 0, 0, 0, 0, [.92, .91, .92]) };
}

// ----------------------------------------------------------------------------------------------------------- bamboo

function bamboo(variant: number): GroveModel {
  const k = variant % 4, dice = new Dice(4400 + k * 61), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [], culms = [18, 14, 20, 16][k], across = [2, 1.6, 2.5, 1.9][k], lean = [3.9, 3.1, 4.5, 3.6][k];
  const twig = mix(INK.bambooDry, INK.bambooDark, .5), greens: Greens = { deep: INK.bambooDark, own: INK.leaf, light: INK.leafLight, old: INK.bambooDry, dead: .08 };
  for (let i = 0; i < culms; i++) {
    const r = Math.sqrt((i + .5) / culms) * across / 2, w = i * 2.39996 + k, foot = v(Math.cos(w) * r, -.25, Math.sin(w) * r * .85), long = dice.range(8.6, 11), stiff = i % 5 === 2, arch = lean * (stiff ? .45 : dice.range(.7, 1.12)), fan = foot.z * dice.range(.6, 1.6) + dice.range(-.4, .4), front = i % 3 === 0;
    // It rises nearly straight for two thirds of its length, and then goes over.
    const top = long * dice.range(.79, .86) * (stiff ? 1.08 : 1), line = [foot, v(foot.x * 1.25 + arch * .02, long * .22, foot.z + fan * .12), v(foot.x * 1.45 + arch * .09, long * .45, foot.z + fan * .3), v(foot.x * 1.5 + arch * .27, long * .66, foot.z + fan * .52), v(foot.x * 1.4 + arch * .56, top * .97, foot.z + fan * .76), v(foot.x + arch * .88, top * .95, foot.z + fan), v(foot.x + arch * 1.14, top * .8, foot.z + fan * 1.1)];
    const curve = new THREE.CatmullRomCurve3(line, false, 'centripetal'), own = dice.next() < .16 ? mix(INK.bambooDry, INK.bamboo, .3) : mix(INK.bamboo, INK.bambooDark, dice.range(.15, .9)), knot = mix(INK.bambooDry, INK.cream, .25), thick = dice.range(.06, .085) * (front ? 1.08 : .92), taper = (t: number): number => thick * (1 - .8 * t ** 1.6);
    // Joints: a thick pale ring, and over it the stem is thin again. Every third has them all; the others are plain.
    const list: { at: THREE.Vector3; radius: number; joint: boolean }[] = [], add = (t: number, joint = false, much = 1): void => { list.push({ at: curve.getPoint(t), radius: taper(t) * much, joint }); };
    if (front) for (let n = 0; n < 8; n++) { add(n / 8 * .52, true, 1.36); add(n / 8 * .52 + .013, false, .96); }
    for (const t of front ? [.53, .62, .71, .8, .9, 1] : [0, .17, .34, .5, .59, .68, .77, .88, 1]) add(t);
    wood.push(sweep(list, front ? 4 : 3, '#ffffff', undefined, (p, t, a, c) => {
      const ring = list[Math.round(t * (list.length - 1))]; c.copy(ring.joint ? knot : own).multiplyScalar(ring.joint ? 1.1 : .9 + .16 * Math.cos(a)); if (!front) c.multiplyScalar(.82); contact(c, p.y, 1.6, .55);
    }));
    // Along the part that hangs, plumes: each a handful of narrow leaves, or of twigs full of them, falling away from the stem.
    const plumes = [7, 9, 5, 7][k]; for (let n = 0; n < plumes; n++) {
      const t = lerp(stiff ? .56 : .44, 1, (n + dice.range(.2, .95)) / plumes), at = curve.getPoint(t), way = curve.getTangent(t), turn = dice.next() * TAU, twigEnd = n % 3 === 1 ? at.clone().add(v(way.x * .3 + dice.range(-.2, .3), -dice.range(.5, .95), dice.range(-.45, .45))) : at;
      if (twigEnd !== at) leaves.stalk(at, twigEnd, .026, twig, .05);
      for (let q = 0; q < 5; q++) {
        const w2 = turn + q / 5 * TAU, up = q === 0 && t > .5 && n % 2 === 0, dir = v(Math.cos(w2) * .55 + way.x * (up ? 1 : .45), up ? .35 : -dice.range(.55, 1.15), Math.sin(w2) * .62);
        leaves.sliver({ at: twigEnd, way: dir, face: v(Math.cos(w2), .5, Math.sin(w2)), long: dice.range(.6, 1.12), half: dice.range(.06, .092), ink: green(greens, dice), stir: .12, foot: .75, fold: .35 }, .4);
      }
    }
  }
  // The tangle at the foot: thorny side twigs, and what has fallen into them.
  for (let i = 0; i < 34; i++) {
    const w = dice.next() * TAU, r = across * dice.range(.3, .6), from = v(Math.cos(w) * r, dice.range(.1, 1.7), Math.sin(w) * r), a = w + dice.range(-1.2, 1.2), to = from.clone().add(v(Math.cos(a) * dice.range(.4, 1), dice.range(-.35, .6), Math.sin(a) * dice.range(.4, 1)));
    to.y = Math.max(.02, to.y); leaves.stalk(from, to, .045, twig, .02, v(Math.sin(a), 0, -Math.cos(a) + .3));
    if (i % 2) leaves.sliver({ at: to, way: v(Math.cos(a), dice.range(-.7, .3), Math.sin(a)), face: UP, long: dice.range(.35, .6), half: .055, ink: green(greens, dice), stir: .05, foot: .8 }, .36);
  }
  return { geometry: join(wood), leaf: leaves.build() };
}

// ------------------------------------------------------------------------------------------------------- rubber tree

function rubber(variant: number): GroveModel {
  const k = variant % 2, dice = new Dice(5100 + k * 17), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [], stem = new THREE.Color('#bab5a3'), dark = new THREE.Color('#837d6d'), tip = k ? .16 : -.1;
  const line = (y: number): THREE.Vector3 => v(tip * (y / 5) ** 2 + .03 * Math.sin(y * 1.3 + k), y, .05 * Math.sin(y * .9 + k * 2)), thick = (y: number): number => .15 + .07 * Math.exp(-Math.max(0, y) / .35) - .006 * y;
  const heights = [-.25, .12, .7, 1.7, 3, 4.5, 4.95];
  wood.push(sweep(heights.map(y => ({ at: line(y), radius: thick(y) })), 8, '#ffffff', undefined, (p, _t, w, c) => {
    c.copy(stem).lerp(dark, clamp(.4 + .8 * noise3(p.x * 5, p.y * 1.4 + k * 9, p.z * 5) + .15 * Math.cos(w * 2), 0, 1)).lerp(new THREE.Color(INK.moss), .22 * smooth((.9 - p.y) / .8)); contact(c, p.y, .5, .5);
  }));
  // The cut: half round the stem, falling from left to right, the shaved bark under it, a pale thread of milk, a spout and the cup.
  const strip = (y0: number, y1: number, high: number, lift: number, ink: THREE.Color): void => {
    const n = 6, p: number[] = [], c: number[] = [], m: number[] = [];
    for (let i = 0; i < n; i++) for (const [q, h] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const t = (i + q) / n, a = lerp(-1.45, 1.45, t), y = lerp(y0, y1, t) + h * high, at = line(y), r = thick(y) + lift; p.push(at.x + Math.sin(a) * r, y, at.z + Math.cos(a) * r); m.push(Math.sin(a), 0, Math.cos(a)); c.push(ink.r, ink.g, ink.b);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); wood.push(g);
  };
  strip(1.34, 1.12, .17, .006, mix('#7a5236', INK.barkDark, .25)); strip(1.31, 1.09, .035, .014, new THREE.Color('#f0e8d4'));
  const low = line(1), cup = v(low.x + .16, .84, low.z + .19), clayInk = new THREE.Color('#d9cdb2');
  wood.push(sweep([{ at: v(cup.x, cup.y, cup.z), radius: .055 }, { at: v(cup.x, cup.y + .05, cup.z), radius: .095 }, { at: v(cup.x, cup.y + .13, cup.z), radius: .115 }], 7, clayInk, undefined, (p, t, _w, c) => { if (t === 1 && Math.hypot(p.x - cup.x, p.z - cup.z) < .02) c.set('#f6f0e0'); }));
  wood.push(sweep([{ at: v(low.x + .1, 1.13, low.z + .12), radius: .02 }, { at: v(cup.x, 1, cup.z), radius: .028 }], 3, INK.ironPale));
  // Forks, steep and even; small-leaved clouds, closing with those of the next tree.
  const wooden: Coat = (c, p, out) => { c.copy(stem).lerp(dark, .45 - .3 * out.y + .3 * noise3(p.x, p.y, p.z)); };
  const greens: Greens = { deep: INK.leafDark, own: INK.leaf, light: INK.leafLight, old: INK.leafDry, dead: .04 }, fork = line(4.7);
  const arms = k ? [[.4, 1.5, 8.6], [2.4, 1.7, 9.4], [4.4, 1.6, 8]] : [[1.1, 1.7, 9.2], [3, 1.4, 8.2], [5.2, 1.6, 9.6]];
  arms.forEach(([a, reach, y], i) => {
    const to = round(a, reach, y).add(v(fork.x, 0, 0));
    wood.push(limb([fork.clone().add(v(0, -.3 + i * .25, 0)), round(a, reach * .42, lerp(4.7, y, .5)).add(v(fork.x, 0, 0)), to], [.13, .09, .035], 3, 4, wooden));
    mass(leaves, wood, dice, to, v(1.35, .85, 1.3), { leaves: 48, long: .7, half: .16, shape: 'sliver', greens, off: .8 });
    mass(leaves, wood, dice, round(a + .9, reach * .95, y - 1.35).add(v(fork.x, 0, 0)), v(1.1, .65, 1.1), { leaves: 38, long: .68, half: .16, shape: 'sliver', greens, off: .8 });
  });
  mass(leaves, wood, dice, v(fork.x, 10.1, 0), v(1.45, .9, 1.4), { leaves: 52, long: .7, half: .16, shape: 'sliver', greens, off: .8 });
  return { geometry: join(wood), leaf: leaves.build() };
}

// --------------------------------------------------------------------------------------- foot of a tree out of sight

function forestGiant(variant: number): GroveModel {
  const k = variant % 3, dice = new Dice(6200 + k * 43), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [], thick = [.66, .56, .74][k], fins = [5, 4, 6][k], high = [2.6, 3, 2.2][k], turn = [.35, .1, .8][k];
  const own = [mix(INK.bark, '#8a7f6c', .4), mix(INK.barkDark, INK.bark, .6), mix(INK.barkPale, '#8d8a7a', .5)][k], coat = bark(own, own.clone().lerp(new THREE.Color('#c4b99e'), .4), 60 + k, { moss: .42, mossTo: 4, damp: 1 });
  const lean = (y: number): number => (k - 1) * .035 * y;
  // Planks: walls of wood no thicker than a hand's length, running out from the stem. Four corners to each, no more.
  const plan = Array.from({ length: fins }, (_, i) => ({ a: turn + (i + dice.range(-.17, .17)) / fins * TAU, far: dice.range(1.25, 2.05), high: high * dice.range(.78, 1.12), bend: dice.range(-.16, .16) }));
  const levels = [-.3, .12, .5, 1, 1.7, 2.5, 3.6, 5.6, 9, 13], position: number[] = [], colors: number[] = [], index: number[] = [], p = v(0, 0, 0), out = v(0, 0, 0), c = new THREE.Color(), sides = fins * 4;
  levels.forEach(y => plan.forEach(({ a, far, high: h, bend }, i) => {
    const next = plan[(i + 1) % fins].a + (i === fins - 1 ? TAU : 0), up = clamp(Math.max(0, y) / h, 0, 1), slim = thick * (1 - .013 * Math.max(0, y)), edge = slim + far * (1 - up) ** 2.3, half = Math.min(.42, lerp(.085, .24, up) / edge * 1.05), foot = Math.min(.5, .16 / thick), hollow = lerp(.8, .95, up);
    for (const [angle, r, deep] of [[a - half + bend * (1 - up), edge, 1], [a + half + bend * (1 - up), edge, 1], [a + foot + .1 * up, slim * 1.01 * hollow, .38], [lerp(a, next, .5) + (next - a) * .1, slim * hollow, .6]] as const) {
      p.set(Math.sin(angle) * r + lean(y), y, Math.cos(angle) * r); out.set(Math.sin(angle), .2, Math.cos(angle)); coat(c, p, out, 0); c.multiplyScalar(lerp(deep, lerp(deep, 1, .7), up)); position.push(p.x, p.y, p.z); colors.push(c.r, c.g, c.b);
    }
  }));
  for (let i = 0; i < levels.length - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
  const base = new THREE.BufferGeometry(); base.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); base.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); base.setIndex(index); base.computeVertexNormals(); wood.push(base);
  // Lianas: one winds round it, others hang beside it.
  const vine = bark(mix(INK.bark, INK.barkDark, .3), mix(INK.root, INK.moss, .3), 71, { moss: .3, mossTo: 13 }), wind = dice.next() * TAU;
  wood.push(limb(Array.from({ length: 7 }, (_, i) => { const y = i * 2.15 - .1; return round(wind + i * 1.05, thick * (i ? 1.06 : 1.9), y).add(v(lean(y), 0, 0)); }), [.09, .11, .08, .07], 14, 4, vine));
  for (let i = 0; i < 3; i++) { const a = .5 + i * 1.9 + k, r = thick + dice.range(.35, .8); wood.push(limb([round(a, thick * .9, 13).add(v(lean(13), 0, 0)), round(a, r, 9), round(a + .2, r * dice.range(.9, 1.2), 4.5), round(a + dice.range(-.3, .4), r * 1.2, i ? dice.range(1.6, 3) : -.1)], [.05, .06, .05, .03], 6, 3, vine)); }
  // Nests of fern where something could take hold.
  for (const [a, y, big] of [[[.2, 5.4, 1.1], [2.4, 8.6, .9]], [[-.7, 6.6, 1.2], [1.2, 9.4, .8]], [[.9, 4.6, 1], [-.8, 7.8, 1.15]]][k]) {
    const at = round(a, thick * .92, y).add(v(lean(y), 0, 0)), away = round(a, 1);
    for (let i = 0; i < 11; i++) { const w = i / 11 * TAU + .2, dir = away.clone().multiplyScalar(.55 + .5 * Math.cos(w)).add(v(Math.cos(a) * Math.sin(w), .75, -Math.sin(a) * Math.sin(w))); leaves.blade({ at, way: dir, face: UP.clone().addScaledVector(away, -.3), long: big * dice.range(.85, 1.2), half: .1 * big + .03, ink: green(FEVER, dice), shape: OVAL, curl: 1.7, fold: .35, stir: .05 }); }
    mass(leaves, wood, dice, at.clone().add(v(0, -.1, 0)), v(.3, .28, .3), { leaves: 5, long: .7, half: .07, greens: { ...FEVER, own: INK.leafDead, dead: 1 }, shape: KITE, off: .2, core: 0 });
  }
  // A climber with big leaves on its lower half.
  for (let i = 0; i < 16; i++) { const y = lerp(2.4, 7.5, i / 16) + dice.range(-.2, .2), a = wind + y * .5 + dice.range(-.5, .5), away = round(a, 1); leaves.blade({ at: away.clone().multiplyScalar(thick * 1.02).add(v(lean(y), y, 0)), way: away.clone().multiplyScalar(.6).add(v(dice.range(-.3, .3), -.7, dice.range(-.3, .3))), face: away, long: dice.range(.5, .75), half: .2, ink: green(FIG, dice), shape: HEART, stir: .04 }); }
  return { geometry: join(wood), leaf: leaves.build() };
}

// --------------------------------------------------------------------------------------------- the roof over the lane

function roof(variant: number): GroveModel {
  const k = variant % 4, dice = new Dice(7300 + k * 101), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [], greens = [FIG, COLD, FIG, FEVER][k];
  const coat = bark(mix(INK.barkDark, INK.bark, .45), mix(INK.bark, INK.barkPale, .45), 80 + k, { moss: .4, mossTo: 99, damp: .01 });
  // Two or three limbs from the sides of the lane, never straight, crossing.
  const PLANS = [
    [[[-6.4, 1.5, -1.6], [-3, 1.75, -.7], [.2, 1.35, -1.2], [3.2, 1.6, .5], [5.6, 1.2, 1.7]], [[6.2, 1.8, -3.2], [3, 1.5, -2.7], [-.4, 1.9, -3.4], [-3.4, 1.55, -3]], [[-5.9, 1.3, 3.2], [-2.6, 1.6, 2.2], [.7, 1.3, 2.9], [2.6, 1.5, 3.8]]],
    [[[6.4, 1.4, 1.2], [3.1, 1.75, .3], [0, 1.4, 1.1], [-3.4, 1.7, -.3], [-5.4, 1.3, -1.2]], [[-6.3, 1.7, -3.4], [-2.8, 1.5, -2.6], [.6, 1.7, -3.3]], [[5.8, 1.5, 3.8], [2, 1.7, 3], [-2.4, 1.3, 3.4], [-4.8, 1.5, 2.8]]],
    [[[-6.2, 1.6, .6], [-2.6, 1.3, 1.2], [.8, 1.75, .2], [4, 1.4, -.9], [6, 1.6, -2.6]], [[-5.6, 1.6, -3.6], [-1.8, 1.8, -2.9], [1.6, 1.4, -3.5]], [[6.3, 1.5, 3], [3.4, 1.4, 2.4], [1, 1.8, 3.3]]],
    [[[6.3, 1.6, -1.4], [2.6, 1.3, -.6], [-.7, 1.7, -1.5], [-4, 1.4, -.8], [-5.8, 1.2, .6]], [[-6.2, 1.5, 3.4], [-2.8, 1.8, 2.5], [.6, 1.4, 3.1], [3.8, 1.6, 2.1], [5.4, 1.3, 2.7]], [[5.6, 1.7, -3.7], [2.4, 1.5, -3.2], [-1, 1.7, -3.9]]],
  ] as const;
  const lines = PLANS[k].map(line => line.map(p => v(...(p as unknown as [number, number, number]))));
  lines.forEach((line, i) => wood.push(limb(line, i ? [.19, .14, .1, .04] : [.3, .23, .18, .12, .05], line.length * 2, 5, coat, (t, a) => 1 + .16 * Math.sin(a * 2 + t * 9) + .2 * Math.max(0, Math.sin(t * 19 + i)), true)));
  const curves = lines.map(line => new THREE.CatmullRomCurve3(line, false, 'centripetal'));
  // Where a twig ends, leaves fall away from it on all sides. Places keep their distance from one another, and that is all the order there is.
  const ends: THREE.Vector3[] = [];
  for (let tries = 0; ends.length < 21 && tries < 400; tries++) {
    const x = dice.range(-6, 6), z = dice.range(-4.5, 4.5); if ((Math.abs(x) / 6.2) ** 5 + (Math.abs(z) / 4.7) ** 5 > .8 + .3 * noise3(x * .7 + k * 9, z * .7)) continue;
    if (ends.some(e => Math.hypot(e.x - x, e.z - z) < 1.75)) continue;
    ends.push(v(x, dice.range(.95, 1.7), z));
  }
  ends.forEach((at, i) => {
    let from = at, best = 9; for (const curve of curves) for (let t = .08; t < 1; t += .115) { const p = curve.getPoint(t), d = p.distanceTo(at) + .6 * Math.abs(p.x - at.x); if (d < best && d > .4) { best = d; from = p; } }
    if (from !== at) wood.push(limb([from, from.clone().lerp(at, .55).add(v(0, .22, 0)), at.clone().add(v(0, .1, 0))], [.075, .055, .03], 2, 3, coat));
    const lobed = (i + k) % 3 === 0;
    tuft(leaves, dice, at.clone().add(v(0, .08, 0)), v(dice.range(-.25, .25), -1, dice.range(-.25, .25)), lobed ? { leaves: 5, long: 1.3, half: .5, open: 1.05, shape: 'hand', greens, stir: .09, curl: .8 } : { leaves: 7, long: 1.42, half: .37, open: 1.08, shape: i % 2 ? DRIP : OVAL, greens, stir: .09, curl: .85 });
  });
  // Some hang lower, one by one, on long stalks: they are what is seen against the light.
  for (let i = 0; i < 16; i++) {
    const near = ends[i % ends.length], from = near.clone().add(v(dice.range(-.6, .6), -.1, dice.range(-.6, .6))), a = dice.next() * TAU, to = v(from.x + Math.sin(a) * .15, dice.range(.72, 1.15), from.z + Math.cos(a) * .15);
    leaves.blade({ at: to, way: v(Math.sin(a) * .3, -1, Math.cos(a) * .3), face: v(Math.sin(a) + dice.range(-.4, .4), .3, Math.cos(a) * 1.5), long: Math.min(to.y * .96, dice.range(.7, 1)), half: .25, ink: green(greens, dice), shape: DRIP, curl: .3, fold: .45, stir: .1 });
  }
  // Over them great dark leaves lie flat, so that no sky comes through but in the gaps that are meant.
  for (const at of ends) for (let i = 0, a = dice.next() * TAU; i < 2; i++, a += dice.range(2.2, 3.8)) {
    leaves.blade({ at: at.clone().add(v(0, .5, 0)), way: v(Math.sin(a), .3, Math.cos(a)), face: UP, long: dice.range(1.5, 2.1), half: dice.range(.42, .58), ink: green({ ...greens, own: greens.deep, dead: 0 }, dice).multiplyScalar(.75), curl: .9, fold: -.3, stir: .05, foot: .8 });
  }
  return onto({ geometry: join(wood), leaf: leaves.build() });
}

function corner(variant: number): GroveModel {
  const k = variant % 2, dice = new Dice(8100 + k * 29), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [], coat = bark(mix(INK.barkDark, INK.bark, .6), mix(INK.bark, INK.barkPale, .5), 90 + k, { moss: .4, mossTo: 99, damp: .01 });
  const line = k ? [v(-2.7, 3.1, -.2), v(-1.4, 2.75, .15), v(0, 2.7, -.1), v(1.2, 2.3, .15), v(2.1, 1.75, .1)] : [v(-2.7, 2.5, .1), v(-1.5, 2.85, -.15), v(-.2, 2.6, .1), v(1, 2.65, -.1), v(2.1, 2.2, 0)], curve = new THREE.CatmullRomCurve3(line, false, 'centripetal');
  wood.push(limb(line, [.2, .17, .13, .09, .03], 8, 6, coat, (t, a) => 1 + .15 * Math.sin(a * 2 + t * 9) + .2 * Math.max(0, Math.sin(t * 17)), true));
  const drops = k ? [[.12, .5, .7], [.3, -.8, 1.1], [.42, .9, .5], [.55, -.5, 1.3], [.66, .6, .9], [.8, -.6, .5], [.9, .3, .9], [1, 0, .3]] : [[.08, -.6, .6], [.24, .7, 1], [.36, -.9, .5], [.5, .5, 1.25], [.6, -.6, .9], [.74, .8, .5], [.86, -.3, 1], [1, .1, .35]];
  drops.forEach(([t, side, drop], i) => {
    const from = curve.getPoint(t), at = from.clone().add(v(dice.range(-.1, .35), -drop, side * 1.05)); wood.push(limb([from, from.clone().lerp(at, .5).add(v(0, .2, side * .15)), at], [.05, .035, .022], 2, 3, coat));
    tuft(leaves, dice, at, v(dice.range(-.1, .25), -1, dice.range(-.2, .2)), (i + k) % 2 ? { leaves: 6, long: 1.22, half: .34, open: .82, shape: DRIP, stir: .1, curl: .55 } : { leaves: 5, long: 1.12, half: .5, open: .9, shape: 'hand', stir: .1, curl: .7 });
  });
  return onto({ geometry: join(wood), leaf: leaves.build() });
}

/** A curtain of lianas: some hang straight, some swing from one hold to the next. */
function lianas(variant: number): GroveModel {
  const k = variant % 3, dice = new Dice(8800 + k * 53), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [], coat = bark(mix(INK.barkDark, INK.root, .5), mix(INK.barkPale, INK.moss, .3), 100 + k, { moss: .3, mossTo: 99, damp: .001 });
  const loops = [[[-1.9, .4, 3.1], [-.6, 1.8, 2]], [[-1.7, 1.6, 4.2]], [[-1.9, -.5, 1.7], [-.9, .9, 3.6], [.5, 1.9, 2.3]]][k];
  for (const [a, b, sag] of loops) { const z = dice.range(-.3, .3); wood.push(limb([[0, 0, 0], [.07, .5, 0], [.24, .86, .08], [.46, 1, .15], [.7, .88, .1], [.92, .5, 0], [1, 0, 0]].map(([t, y, out]) => v(lerp(a, b, t), .1 - sag * y, z + out)), [.07, .055, .06, .05, .06], 12, 3, coat, (t, w) => 1 + .25 * Math.sin(t * 40 + w))); }
  const n = [10, 12, 9][k];
  for (let i = 0; i < n; i++) {
    const x = lerp(-1.95, 1.95, (i + dice.range(.15, .85)) / n), z = dice.range(-.4, .4), long = i % 4 === k ? dice.range(5.2, 6) : dice.range(2, 5), thick = i % 4 === k ? .055 : dice.range(.02, .035), s = (): number => dice.range(-.14, .14);
    const line = [v(x, .1, z), v(x + s(), -long * .3, z + s()), v(x + s(), -long * .68, z + s()), v(x + s() * 1.5, -long, z + s())]; wood.push(limb(line, [thick * 1.2, thick, thick, thick * .4], 3, 3, coat));
    const curve = new THREE.CatmullRomCurve3(line, false, 'centripetal'); let turn = dice.next() * TAU;
    for (let q = 0; q < (i % 3 === 0 ? 4 : i % 3 === 1 ? 2 : 0); q++) { turn += 2.3; const at = curve.getPoint(dice.range(.2, .96)); leaves.blade({ at, way: v(Math.sin(turn) * .6, -.8, Math.cos(turn) * .6), face: v(Math.sin(turn), .5, Math.cos(turn)), long: dice.range(.38, .6), half: .15, ink: green(FIG, dice), shape: k === 1 ? HEART : OVAL, stir: .09, foot: .8 }); }
  }
  for (let i = 0; i < 3; i++) tuft(leaves, dice, v(dice.range(-.5, .5) + (i - 1) * 1.3, -.1, dice.range(-.3, .3)), DOWN, { leaves: 4, long: .8, half: .22, open: .9, stir: .05 });
  return { geometry: join(wood), leaf: leaves.build() };
}

/** The depth behind the first plants: a black sheet with a ragged edge, and large leaves over it and out past its edge. Only its front is worth a look. */
function wall(variant: number): GroveModel {
  const k = variant % 3, dice = new Dice(9900 + k * 71), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [], greens = [FIG, COLD, FIG][k];
  const top = (x: number): number => 7.6 + 1.1 * noise3(x * .35 + k * 7, 3.3) + .5 * Math.sin(x * .9 + k), coat = bark(mix(INK.barkDark, INK.bark, .5), mix(INK.bark, INK.barkPale, .3), 120 + k, { moss: .5, mossTo: 9 });
  const across = 8, up = 5, sheet = new THREE.PlaneGeometry(1, 1, across, up), at = sheet.getAttribute('position'), black = mix(INK.leafDark, INK.scorch, .55), c: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i) * 2, h = at.getY(i) + .5, x = u * 3.8 * (1 + .3 * noise3(Math.round(h * up) * 2.7 + k, Math.sign(u) * 3.1) * Math.abs(u)), edge = Math.abs(u) > .9 || h > .9;
    at.setXYZ(i, x, lerp(-.2, top(x) - 1.1, h) + (h > .9 ? .5 * noise3(i * 3.7, k + .5) : 0), -.8 + .35 * noise3(x * .8, h * 5, k)); black.clone().multiplyScalar(edge ? .45 : .7 + .5 * noise3(i * 1.9, k * 3.1)).toArray(c, i * 3);
  }
  sheet.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); sheet.computeVertexNormals(); wood.push(sheet);
  for (let i = 0; i < 3; i++) { const x = lerp(-3.9, 3.9, (i + dice.range(.1, .9)) / 3), z = dice.range(-.4, .1), s = dice.range(-.8, .8); wood.push(limb([v(x, -.2, z), v(x + s * .3, 3, z + .1), v(x + s, top(x + s) - .5, z - .2)], [dice.range(.1, .22), .11, .05], 3, 4, coat)); }
  const deep: Greens = { ...greens, own: greens.deep, light: greens.own, dead: 0 };
  // Along its edge, and here and there before it, heads of leaves.
  for (let i = 0; i < 7; i++) { const x = lerp(-4.6, 4.6, (i + .5) / 7) + dice.range(-.3, .3); tuft(leaves, dice, v(x, top(x) - .5 - 1.3 * (Math.abs(x) / 5) ** 4, dice.range(-.7, -.3)), v(x * .1, -.6, .5), { leaves: 4, long: 1.7, half: .46, open: 1.2, greens: i % 2 ? greens : deep, curl: .8 }); }
  for (const side of [-1, 1]) for (const y of [2.5, 4.7]) tuft(leaves, dice, v(side * dice.range(3.9, 4.4), y + dice.range(-.4, .4), -.6), v(side * .9, -.6, .4), { leaves: 3, long: 1.7, half: .48, open: .8, greens: deep, curl: .7 });
  for (let i = 0; i < 7; i++) { const x = lerp(-3.9, 3.9, (i * .61803 + k * .2 + .1) % 1), y = lerp(2.3, 5.8, ((i * .381966 + .2) % 1)); tuft(leaves, dice, v(x, y, dice.range(-.2, .2)), v(dice.range(-.3, .3), -.75, .45), { leaves: 3, long: 1.55, half: .42, open: 1, greens: i % 3 ? deep : greens, curl: .6 }); }
  // Out of the ground the great leaves of taro, two or three from one foot, and ginger bending over between them.
  for (let i = 0; i < 6; i++) {
    const x = lerp(-4.6, 4.6, (i + dice.range(.2, .8)) / 6), z = dice.range(.35, .7), turn = dice.range(-.4, .4);
    for (let q = 0; q < 2; q++) {
      const a = turn + (q ? .75 : -.6) + dice.range(-.2, .2);
      if (i % 2 === k % 2) { const end = v(x + a * .8, dice.range(1, 2.1) + q * .5, z + .15 - q * .25); leaves.stalk(v(x, -.1, z), end, .07, mix(INK.leaf, INK.leafDark, .5), .02); leaves.blade({ at: end, way: v(a * 1.3, -.7 + q * .4, .55), face: v(a * .9, .75, .6), long: dice.range(1.2, 1.7), half: dice.range(.46, .62), ink: green(greens, dice), shape: HEART, curl: .7, fold: .42, stir: .06, foot: .7 }); }
      else leaves.blade({ at: v(x, -.1, z), way: v(a * .8, 1.7, .15), face: v(-a, .3, -1), long: dice.range(2.3, 3.3), half: .3, ink: green(greens, dice), curl: 1.45, fold: .45, stir: .09, foot: .5 });
    }
  }
  return { geometry: join(wood), leaf: leaves.build() };
}

// ------------------------------------------------------------------------------------------------------- street tree

function limed(variant: number): GroveModel {
  const k = variant % 2, dice = new Dice(3300 + k * 47), leaves = new Foliage(), wood: THREE.BufferGeometry[] = [], own = k ? mix(INK.barkDark, INK.bark, .55) : mix(INK.barkPale, '#97907e', .6), coat = bark(own, own.clone().lerp(new THREE.Color('#c9bfa6'), .35), 130 + k, { moss: .22, mossTo: 4, damp: .4 });
  const lean = (y: number): number => (k ? -.018 : .012) * y + .05 * Math.sin(y * .5 + k), thick = (y: number): number => .335 + .16 * Math.exp(-Math.max(0, y) / .3) - .011 * y;
  const flute = (a: number, y: number): number => 1 + .045 * Math.sin(a * 5 + k) * smooth((5 - y) / 4) + .03 * Math.sin(a * 3 + y);
  const heights = [-.3, .06, .5, 1.5, 3.2, 5.4, 7.6, 9];
  wood.push(sweep(heights.map(y => ({ at: v(lean(y), y, 0), radius: thick(y) })), 10, '#ffffff', (t, w) => flute(w, heights[Math.round(t * (heights.length - 1))]), (p, _t, w, c) => { coat(c, p, v(Math.cos(w), 0, 0), 0); }));
  // Lime, laid on with a broom, once a year for as long as there was somebody to do it: grey now, and washed off in runs.
  const n = 16, p: number[] = [], c: number[] = [], m: number[] = [], lime = new THREE.Color('#a9a492'), dirt = new THREE.Color(INK.damp), side = (a: number, y: number): THREE.Vector3 => v(lean(y) + Math.cos(a) * (thick(y) * 1.045 + .014), y, Math.sin(a) * (thick(y) * 1.045 + .014)), edge = Array.from({ length: n }, (_, i) => 1.2 + .1 * noise3(i * 1.7, k * 5 + .5) + (i % 3 === 0 ? -.09 : .05) * dice.next());
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) for (const [q, h] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) {
    const a = (i + q) / n * TAU, steps = [-.1, .22, .7, edge[(i + q) % n]], y = steps[j + h], at = side(a, y); p.push(at.x, at.y, at.z); m.push(Math.cos(a), .05, Math.sin(a));
    const ink = lime.clone().lerp(dirt, clamp(.75 * (1 - smooth(y / .34)) + .7 * smooth(noise3(a * 2.2, y * .9, k * 3) * 1.5 + .25) + (j + h === 3 ? .16 : 0), 0, .9)); c.push(ink.r, ink.g, ink.b);
  }
  const band = new THREE.BufferGeometry(); band.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); band.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3)); band.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); wood.push(band);
  // The crown: tier over tier for the dipterocarp, one broad feathery roof for the tamarind.
  const arms = k ? [[.5, 2.6, 9.7, 8], [1.9, 2.4, 10.4, 8.3], [3.3, 2.7, 9.8, 8.1], [4.6, 2.5, 10.6, 8.5], [5.6, 2.1, 11.4, 8.8]] : [[.2, 2.5, 9.3, 8], [2.2, 2.4, 9.9, 8.4], [4.1, 2.6, 9.5, 8.2], [1.2, 1.8, 11.2, 8.9], [3.3, 1.9, 11.6, 8.9], [5.4, 1.7, 11.3, 8.9]];
  for (const [a, reach, y, from] of arms) {
    const to = round(a, reach, y).add(v(lean(9), 0, 0)); wood.push(limb([v(lean(from), from, 0), round(a + .2, reach * .5, lerp(from, y, .35)).add(v(lean(9), 0, 0)), to], [.17, .12, .04], 3, 4, coat));
    mass(leaves, wood, dice, to, k ? v(1.6, .75, 1.55) : v(1.4, .95, 1.35), { leaves: k ? 30 : 25, long: k ? .85 : 1.05, half: k ? .22 : .3, shape: KITE, off: k ? .75 : .55 });
  }
  wood.push(limb([v(lean(8.6), 8.6, 0), v(lean(9) + .1, 10.3, .1), v(lean(9), 11.8, 0)], [.26, .15, .05], 3, 5, coat));
  mass(leaves, wood, dice, v(lean(9), k ? 11.9 : 12.3, 0), k ? v(1.8, .85, 1.7) : v(1.35, .95, 1.3), { leaves: 32, long: k ? .85 : 1.05, half: k ? .22 : .3, shape: KITE, off: k ? .75 : .55 });
  return { geometry: join(wood), leaf: leaves.build() };
}

export const GROVE_JUNGLE: Record<string, GroveModelSpec> = {
  grovebanyan: { label: 'Banyan', variants: 3, size: [18.4, 13.4, 14.1], build: banyan },
  groveroots: { label: 'Banyan roots on a wall', variants: 2, size: [7.2, 8.3, 1.9], build: wallRoots },
  grovebamboo: { label: 'Thorny bamboo', variants: 4, size: [7.7, 9.1, 5], build: bamboo },
  groverubber: { label: 'Rubber tree', variants: 2, size: [6, 11.6, 5.7], build: rubber },
  grovetall: { label: 'Foot of a forest giant', variants: 3, size: [4.5, 13.3, 4.1], build: forestGiant },
  groveroof: { label: 'Roof of leaves', variants: 4, size: [13.4, 2.6, 11.2], build: roof },
  grovecorner: { label: 'Limb with hanging leaves', variants: 2, size: [5.9, 3.1, 3.4], build: corner },
  groveliana: { label: 'Curtain of lianas (hangs)', variants: 3, size: [4.1, 5.9, 1.2], build: lianas },
  grovewall: { label: 'Wall of leaves', variants: 3, size: [11.4, 8.2, 3.6], build: wall },
  grovelimed: { label: 'Tree of an avenue, limed long ago', variants: 2, size: [6.9, 13.6, 7.3], build: limed },
};
