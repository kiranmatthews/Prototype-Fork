import * as THREE from 'three';
import { Dice, INK, Kit, clamp, contact, join, lerp, noise3, put, smooth, sweep, type GroveModel, type GroveModelSpec, type SweepRing } from './model';

// WHAT GROWS BESIDE THE ROAD, from the ground to a man's reach and beyond: banana, nipa, elephant ears, fern, coarse grass,
// creepers; what has taken the still water, rushes and lilies; and the two palms that stand over it. They are nearest to the fires, so they are what is green in the
// picture: big leaves, lit against black.
//
// A leaf is one sheet, and it is told at night by three things. It has a FOLD along its rib, so that one half takes the fire
// and the other does not. It is TORN or lobed, so that its edge is not a line but an outline. And it DROOPS, so that it is
// lit along its bend and dark where it turns away. Toward the heart of a plant everything is darkened: the lit leaves are to
// stand before something black.

type V = THREE.Vector3;
const v = (x = 0, y = 0, z = 0): V => new THREE.Vector3(x, y, z);
const TURN = Math.PI * 2, GOLDEN = 2.39996, _d = new THREE.Color();
const mix = (a: THREE.ColorRepresentation, b: THREE.ColorRepresentation, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(_d.set(b), clamp(k, 0, 1)).multiplyScalar(times);
/** Greens for firelight. A flame gives twice as much red as green: a leaf with any red in it turns olive there. */
const GREEN = '#3c862c', DEEP = '#1d5129', LIT = '#5fb038';
const wrap = (i: number, n: number): number => ((Math.floor(i) % n) + n) % n;

/** Thin things under construction. Corners shared between triangles are lit smoothly; where a leaf is folded or torn, each
 * side has corners of its own. The lit side of a triangle is that from which it runs counter-clockwise. */
class Skin {
  private readonly position: number[] = []; private readonly color: number[] = []; private readonly stir: number[] = []; private readonly index: number[] = [];
  /** `deep` answers how much of its light a place keeps, 1 at the outside and less in the heart of the plant. */
  constructor(private readonly deep: (p: V) => number = () => 1) {}
  dot(p: V, c: THREE.Color, stir = 0): number { const k = this.deep(p); this.position.push(p.x, p.y, p.z); this.color.push(c.r * k, c.g * k, c.b * k); this.stir.push(stir); return this.stir.length - 1; }
  tri(a: number, b: number, c: number): this { this.index.push(a, b, c); return this; }
  /** `turned`: the corners were given the other way round (the left half of what was worked out for the right). */
  quad(a: number, b: number, c: number, d: number, turned = false): this { return turned ? this.tri(a, c, b).tri(a, d, c) : this.tri(a, b, c).tri(a, c, d); }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.stir, 1));
    g.setIndex(this.index); g.computeVertexNormals();
    return join([g]);
  }
}
/** The heart of a plant is dark: `r` metres from its middle line all light is back, and at `low` metres up. */
const heart = (r: number, low: number, dark = .42) => (p: V): number => lerp(dark, 1, smooth(.75 * Math.hypot(p.x, p.z) / r + .6 * Math.max(0, p.y) / low - .15));

// ---- a rib, and what hangs on it -------------------------------------------------------------------------------------
interface Frame { at: V; /** Along the rib; to its right; out of its upper face. */ dir: V; side: V; up: V; t: number }
interface Bend { turn: number; /** How steeply it leaves (radians), and how far it has bent over by its end. */ rise: number; droop: number; long: number; n: number; /** Where it bends: 1 evenly, 2 and more only near the tip. */ late?: number; swing?: number; /** Rolled about itself. */ roll?: number }
/** A rib grown from its root: it leaves at an angle and its own weight bends it over. */
function rib(root: V, o: Bend): Frame[] {
  const out: Frame[] = [], p = root.clone(), late = o.late ?? 1.3;
  for (let i = 0; i <= o.n; i++) {
    const t = i / o.n, e = o.rise - o.droop * t ** late, a = o.turn + (o.swing ?? 0) * t * t, dir = v(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), side = v(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(dir, (o.roll ?? 0) * smooth(t * 2)), up = v().crossVectors(side, dir);
    out.push({ at: p.clone(), dir, side, up, t });
    const mid = o.rise - o.droop * (t + .5 / o.n) ** late; p.addScaledVector(v(Math.cos(a) * Math.cos(mid), Math.sin(mid), Math.sin(a) * Math.cos(mid)), o.long / o.n);
  }
  return out;
}
/** Anywhere on it, between its frames. */
function on(f: readonly Frame[], t: number): Frame {
  const x = clamp(t, 0, 1) * (f.length - 1), i = Math.min(f.length - 2, Math.floor(x)), k = x - i, a = f[i], b = f[i + 1];
  return { at: a.at.clone().lerp(b.at, k), dir: a.dir.clone().lerp(b.dir, k).normalize(), side: a.side.clone().lerp(b.side, k).normalize(), up: a.up.clone().lerp(b.up, k).normalize(), t };
}
/** The rib itself, a narrow pale band, through so many of its frames. */
function spine(k: Skin, f: readonly Frame[], every: number, half: (t: number) => number, paint: (t: number) => THREE.Color, stir: (t: number) => number, raise = 0): void {
  let last: [number, number] | null = null;
  for (let i = 0; i < f.length; i += Math.min(every, Math.max(1, f.length - 1 - i))) {
    const { at, side, up, t } = f[i], c = paint(t), w = half(t), l = k.dot(at.clone().addScaledVector(side, -w).addScaledVector(up, raise), c, stir(t)), r = k.dot(at.clone().addScaledVector(side, w).addScaledVector(up, raise), c, stir(t));
    if (last) k.quad(last[0], last[1], r, l);
    last = [l, r];
  }
}

interface Blade { /** Half its width at each part of its length. */ half: (t: number) => number; /** How far its halves are raised (+) or hang (-), radians. */ fold: (t: number) => number; paint: (t: number, out: number, side: number) => THREE.Color; stir: number; /** A wave along its edge, metres. */ wave?: number; seed?: number; from?: number }
/** A whole leaf along a rib, folded along the middle: two sheets. */
function blade(k: Skin, f: readonly Frame[], o: Blade): void {
  const n = f.length - 1, first = Math.round((o.from ?? 0) * n);
  for (const s of [1, -1]) {
    let last: [number, number] | null = null;
    for (let i = first; i <= n; i++) {
      const { at, side, up, t } = f[i], u = (i - first) / (n - first), w = o.half(u), e = o.fold(u), much = o.stir * t * t, mid = k.dot(at.clone(), o.paint(u, 0, s), much);
      if (w < .004) { if (last) { if (s > 0) k.tri(last[0], last[1], mid); else k.tri(last[0], mid, last[1]); } last = [mid, mid]; continue; }
      const lip = (o.wave ?? 0) * Math.sin(i * 2.6 + s + (o.seed ?? 0)), edge = k.dot(at.clone().addScaledVector(side, s * w * Math.cos(e)).addScaledVector(up, w * Math.sin(e) + lip), o.paint(u, 1, s), much * 1.15);
      if (last) { if (last[0] === last[1]) { if (s > 0) k.tri(last[0], edge, mid); else k.tri(last[0], mid, edge); } else k.quad(last[0], last[1], edge, mid, s < 0); }
      last = [mid, edge];
    }
  }
}

interface Plume { /** Where along the rib the leaflets begin, and how many pairs. */ from: number; pairs: number; long: (t: number) => number; wide: number; /** How far they are swept toward the tip (radians), raised, and dragged down by their weight. */ ahead: (t: number) => number; lift: (t: number) => number; hang: number; /** Folded as a roof (+) or as a gutter (-). */ fold: number; paint: (t: number, out: number, tone: number) => THREE.Color; stir: number; /** Where along it a leaflet is broadest. */ belly?: number; ragged?: number }
/** Leaflets in two ranks: each is two triangles, folded along its own rib. */
function plume(k: Skin, f: readonly Frame[], dice: Dice, o: Plume): void {
  for (let i = 0; i < o.pairs; i++) for (const s of [1, -1]) {
    const t = lerp(o.from, .985, (i + (s > 0 ? .5 : 0) * .6) / (o.pairs - .4)), u = (t - o.from) / (1 - o.from), { at, dir, side, up } = on(f, t), ragged = o.ragged ?? .1;
    const long = o.long(u) * (1 + dice.range(-ragged, ragged)), ahead = o.ahead(u) + dice.range(-.09, .09), lift = o.lift(u) + dice.range(-.1, .1), hang = o.hang * dice.range(.7, 1.35), tone = dice.range(.84, 1.16);
    const d = side.clone().multiplyScalar(s * Math.cos(ahead)).addScaledVector(dir, Math.sin(ahead)).multiplyScalar(Math.cos(lift)).addScaledVector(up, Math.sin(lift)), over = up.clone().addScaledVector(d, -up.dot(d)).normalize(), q = v().crossVectors(d, over).normalize(), wide = o.wide * (.55 + .45 * Math.min(1, long / Math.max(.01, o.long(.4))));
    const belly = o.belly ?? .38, tip = at.clone().addScaledVector(d, long); tip.y -= hang * long; const mid = (w: number): V => { const p = at.clone().addScaledVector(d, long * belly).addScaledVector(q, w * wide).addScaledVector(over, -o.fold * wide); p.y -= hang * long * belly * .45; return p; };
    const m0 = o.stir * t * t, m1 = m0 + .035 * long, near = o.paint(u, 0, tone), far = o.paint(u, 1, tone), body = o.paint(u, .5, tone);
    for (const w of [1, -1]) { const a = k.dot(at, near, m0), b = k.dot(mid(w), body, (m0 + m1) / 2), c = k.dot(tip, far, m1); if (w > 0) k.tri(a, b, c); else k.tri(a, c, b); }
  }
}
/** A soft round limb between points. */
const limb = (points: readonly (readonly [V, number])[]): SweepRing[] => points.map(([at, radius]) => ({ at, radius }));
/** A smooth line through a few points, as rings: thickness goes from one to the other. */
function run(points: readonly V[], n: number, thick: (t: number) => number): SweepRing[] { const line = new THREE.CatmullRomCurve3(points.map(p => p.clone()), false, 'centripetal'); return Array.from({ length: n + 1 }, (_, i) => ({ at: line.getPoint(i / n), radius: thick(i / n) })); }

// ---- banana ----------------------------------------------------------------------------------------------------------
/** One leaf of it: a stalk, a pale rib as thick as a thumb, and on both sides a blade that the wind has torn into strips, each
 * hanging as it likes. `age` 0 stands nearly upright and is whole and pale, 1 hangs and is in rags. */
function bananaLeaf(k: Skin, dice: Dice, root: V, o: { turn: number; age: number; long: number; wide: number; strips: number; dead?: boolean }): void {
  const { age, strips, dead } = o, stalk = dead ? .5 : lerp(.3, .55, age), whole = stalk + o.long, n = strips + 1, seed = dice.range(0, 90);
  const f = rib(root, dead ? { turn: o.turn, rise: .25, droop: 1.95, late: .42, long: whole * .84, n, swing: dice.range(-.3, .3) } : { turn: o.turn, rise: lerp(1.38, .8, age), droop: lerp(.95, 1.95, age) + dice.range(-.14, .14), late: 1.5, long: whole, n, swing: dice.range(-.55, .55), roll: dice.range(-.5, .5) });
  const pale = dead ? mix(INK.leafDry, INK.leafDead, .35) : mix(LIT, INK.bambooDry, .4, 1.05), tone = dice.range(.82, 1.14);
  const body = dead ? mix(INK.leafDead, INK.leafDry, dice.range(.05, .4)) : age < .28 ? mix(GREEN, LIT, .75) : age > .8 && dice.next() < .5 ? mix(GREEN, INK.leafDry, .4) : mix(DEEP, GREEN, dice.range(.35, 1));
  const stir = (t: number): number => (dead ? .035 : .1) * t * t;
  spine(k, f, 2, t => (dead ? .03 : .05) * (1 - .78 * t), () => pale, stir);
  const half = (u: number): number => o.wide / 2 * (dead ? .5 : 1) * Math.sin(Math.PI * clamp(u * .9 + .075, 0, 1)) ** .5, start = stalk / whole;
  for (const s of [1, -1]) {
    const lean = Array.from({ length: strips }, (_, i) => { const u = (i + .5) / strips; return (dead ? -1.15 : lerp(lerp(.5, .1, age), lerp(-.05, -.75, age), u)) + dice.range(-1, 1) * (dead ? .35 : lerp(.05, .4, age)); });
    const torn = Array.from({ length: strips + 1 }, (_, i) => i > 0 && i < strips && dice.next() < lerp(.12, .85, age) ? dice.range(.12, .3) : 0);
    for (let i = 0; i < strips; i++) {
      const u0 = i / strips, u1 = (i + 1) / strips, at = (u: number, out: number, e: number, w: number): V => { const { at: p, side, up } = on(f, lerp(start, 1, clamp(u, 0, 1))), r = Math.max(.012, out * w); return p.clone().addScaledVector(side, s * r * Math.cos(e)).addScaledVector(up, r * Math.sin(e)); };
      const ahead = .55 / strips, e0 = torn[i] ? lean[i] : i ? (lean[i] + lean[i - 1]) / 2 : lean[i], e1 = torn[i + 1] ? lean[i] : i < strips - 1 ? (lean[i] + lean[i + 1]) / 2 : lean[i];
      const rag = age * .16, w0 = half(u0 + torn[i] / strips) * (1 + rag * noise3(i * 3.7, s, seed)), w1 = half(u1 - torn[i + 1] / strips) * (1 + rag * noise3(i * 3.7 + 1.9, s, seed)), step = tone * (i % 2 ? 1.13 : .9) * (1 + .1 * noise3(i * 1.7, s * 3, seed));
      const inner = body.clone().lerp(pale, .25).multiplyScalar(step), outer = body.clone().lerp(_d.set(INK.leafDry), dead ? .1 : .22 * age * (torn[i] || torn[i + 1] ? 1.3 : .5)).multiplyScalar(step * .88), m0 = stir(lerp(start, 1, u0)), m1 = stir(lerp(start, 1, u1));
      const a = k.dot(at(u0, .06, 0, .3), inner, m0), b = k.dot(at(u0 + torn[i] / strips + ahead, 1, e0, w0), outer, m0 * 1.2 + .012), c = k.dot(at(u1 - torn[i + 1] / strips + ahead * (i === strips - 1 ? 0 : 1), 1, e1, w1), outer, m1 * 1.2 + .012), d = k.dot(at(u1, .06, 0, .3), inner, m1);
      k.quad(a, b, c, d, s < 0);
    }
  }
}
function grovebanana(variant: number): GroveModel {
  const which = wrap(variant, 4), dice = new Dice(0x31c7 + which * 6151), k = new Skin(heart(1.3, 3, .45)), solid: THREE.BufferGeometry[] = [];
  // x, z, height of the stem, its leaves, their size, dead ones.
  const plan: readonly (readonly [number, number, number, number, number, number])[] = [
    [[-.45, .1, 1.95, 9, 1, 2], [.5, .3, 1.35, 8, .92, 1], [.12, -.5, 2.2, 9, 1, 1]],
    [[-.1, 0, 2.3, 9, 1.05, 2], [.66, .12, 1.15, 7, .82, 0], [-.64, .32, .8, 5, .7, 1], [-.35, -.55, 1.7, 7, .9, 0]],
    [[-.78, -.1, 1.45, 8, .92, 1], [.0, .2, 2.0, 8, 1, 1], [.8, -.2, 1.6, 7, .92, 1], [.3, .66, .5, 4, .62, 0]],
    [[.05, -.05, 2.35, 8, 1.05, 2], [-.64, .32, 1.2, 7, .9, 1], [.62, -.35, 1.55, 7, .92, 1]],
  ][which] as never;
  for (const [x, z, high, leaves, size, dead] of plan) {
    const out = Math.atan2(z, x), lean = dice.range(.1, .22) * high * Math.hypot(x, z), top = v(x + Math.cos(out) * lean + dice.range(-.08, .08), high, z + Math.sin(out) * lean), foot = v(x, -.25, z), thick = .15 * (.65 + .35 * size), seed = dice.range(0, 50);
    solid.push(sweep(limb([[foot, thick * 1.18], [foot.clone().lerp(top, .22), thick], [foot.clone().lerp(top, .6).add(v(lean * -.12, 0, 0)), thick * .82], [top, thick * .62], [top.clone().add(v(0, .24, 0)), thick * .3]]), 6, GREEN, (t, w) => 1 + .1 * Math.cos(w * 2 + t * 7 + seed), (p, t, w, c) => {
      // Sheath over sheath: pale green, wine-brown where the old ones have dried.
      const old = smooth(1.25 - t * 1.5 + .8 * noise3(w * .9 + seed, p.y * 1.9)); c.copy(mix(mix(INK.bambooDark, GREEN, t), mix(INK.barkDark, INK.leafDead, .55), old * .9, .85 + .2 * noise3(w * 2, p.y * 3, seed))); contact(c, p.y, .9, .5); }));
    const from = dice.range(0, TURN);
    for (let i = 0; i < leaves; i++) {
      const age = leaves < 2 ? 0 : (i + .4) / (leaves - .2), turn = from + i * GOLDEN + dice.range(-.2, .2), root = top.clone().add(v(Math.cos(turn) * thick * .3, .16 - .22 * age, Math.sin(turn) * thick * .3));
      bananaLeaf(k, dice, root, { turn, age, long: lerp(1.7, 2.3, Math.sin(Math.PI * clamp(age + .15, 0, 1))) * size * dice.range(.93, 1.06), wide: lerp(.46, .74, smooth(age * 2)) * size, strips: size < .75 ? 5 : 7 });
    }
    // The newest is still rolled up, a pale spear out of the heart of it.
    const spear = v(dice.range(-.12, .12), 1.15 * size, dice.range(-.12, .12)); solid.push(sweep(limb([[top.clone(), .035], [top.clone().addScaledVector(spear, .55), .06 * size], [top.clone().add(spear), .012]]), 4, LIT, () => 1, (_p, t, _w, c) => { c.copy(mix(LIT, INK.bone, .25 * t)); }));
    for (let i = 0; i < dead; i++) { const turn = from + 1.1 + i * 2.6 + dice.range(-.3, .3); bananaLeaf(k, dice, top.clone().add(v(Math.cos(turn) * thick * .5, -.12, Math.sin(turn) * thick * .5)), { turn, age: 1, long: 1.5 * size, wide: .5 * size, strips: 4, dead: true }); }
    // In flower: a stalk hangs out of the crown, on it two hands of green fruit and at its end the big dark bud.
    if (which === 3 && high > 2.2) {
      const w = .9, d = v(Math.cos(w), 0, Math.sin(w)), line = run([top.clone().add(v(0, .1, 0)), top.clone().addScaledVector(d, .42).add(v(0, .2, 0)), top.clone().addScaledVector(d, .72).add(v(0, -.3, 0)), top.clone().addScaledVector(d, .78).add(v(0, -1.0, 0))], 6, () => .035);
      solid.push(sweep(line, 4, INK.bamboo));
      const end = line[6].at; solid.push(sweep(limb([[end.clone().add(v(0, .04, 0)), .06], [end.clone().add(v(0, -.12, 0)), .125], [end.clone().add(v(.01, -.27, 0)), .1], [end.clone().add(v(.03, -.42, 0)), .02]]), 6, '#4c393a', (_t, a) => 1 + .08 * Math.cos(a * 3), (_p, t, _w, c) => { c.copy(mix('#634a48', '#35272a', t)); }));
      for (const [hand, count] of [[3.5, 6], [4.35, 5]] as const) { const at = on2(line, hand / 6); for (let i = 0; i < count; i++) { const a = i / count * TURN + hand, b = v(Math.cos(a), 0, Math.sin(a)); solid.push(sweep(limb([[at.clone().addScaledVector(b, .03), .024], [at.clone().addScaledVector(b, .13).add(v(0, .04, 0)), .036], [at.clone().addScaledVector(b, .17).add(v(0, .19, 0)), .016]]), 3, LIT, () => 1, (_p, t, _w, c) => { c.copy(mix(LIT, GREEN, .5 - t * .5)); })); } }
    }
  }
  return { geometry: join(solid), leaf: k.build() };
}
/** A limb without its root end, which is inside what it grows from (and, for a root that goes into the soil, without its tip). */
function stub(rings: readonly SweepRing[], sides: number, color: THREE.ColorRepresentation, lobe?: (t: number, w: number) => number, paint?: (p: V, t: number, w: number, c: THREE.Color) => void, tip = true): THREE.BufferGeometry {
  const g = sweep(rings, sides, color, lobe, paint), all = Array.from(g.index!.array), body = all.slice(0, -6 * sides); if (tip) body.push(...all.slice(-3 * sides)); g.setIndex(body);
  return g;
}
/** A place on a line of rings. */
function on2(line: readonly SweepRing[], t: number): V { const x = clamp(t, 0, 1) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(x)); return line[i].at.clone().lerp(line[i + 1].at, x - i); }

// ---- palms -----------------------------------------------------------------------------------------------------------
/** Nipa. It has no trunk: the fronds stand straight up out of the mud from one place, thick as an arm at their foot, and only
 * their upper third bends over. */
function grovenipa(variant: number): GroveModel {
  const which = wrap(variant, 3), dice = new Dice(0x5e2b + which * 4391), k = new Skin(heart(1.5, 3.2, .45)), solid: THREE.BufferGeometry[] = [];
  const count = [9, 11, 8][which], tall = [5.5, 4.9, 5.9][which], lean = [0, 0, -.22][which];
  for (let i = 0; i < count; i++) {
    const turn = i * GOLDEN + dice.range(-.25, .25) + which, outer = (i + .5) / count, long = tall * lerp(.92, 1.04, dice.next()) * (1 - .14 * outer), root = v(Math.cos(turn) * lerp(.08, .42, outer), -.3, Math.sin(turn) * lerp(.08, .42, outer) * .8);
    const f = rib(root, { turn, rise: lerp(1.52, 1.27, outer) + lean * Math.cos(turn), droop: lerp(1.0, 1.75, outer) + dice.range(-.15, .15), late: 2.7, long: long + .3, n: 6, swing: dice.range(-.4, .4), roll: dice.range(-.5, .5) }), tone = dice.range(.84, 1.12), dry = i === count - 1 ? .7 : dice.range(0, .16);
    solid.push(sweep([0, .16, .36].map((t, j) => ({ at: on(f, t).at.addScaledVector(on(f, t).up, -.02), radius: [.115, .07, .035][j] })), 4, INK.bamboo, () => 1, (p, t, _w, c) => { c.copy(mix(mix(INK.barkDark, INK.leafDead, .4), mix(INK.bamboo, INK.leafDry, .3), smooth(t * 2.2))); contact(c, p.y, .7, .45); }));
    spine(k, f.slice(2), 1, t => .042 * (1.1 - t), t => dry > .5 ? mix(INK.leafDead, INK.leafDry, .5) : mix(INK.bamboo, LIT, t, 1.08), t => .13 * t * t);
    plume(k, f, dice, { from: .2, pairs: [26, 21, 29][which], long: u => 1.12 * Math.sin(Math.PI * clamp(u * .8 + .16, 0, 1)) ** .6, wide: .068, ahead: u => lerp(.42, .98, u), lift: u => lerp(.42, .1, u), hang: .1, fold: .7, belly: .3, stir: .13,
      paint: (u, out, q) => mix(mix(DEEP, GREEN, .45 + .4 * u), dry > .5 ? mix(INK.leafDead, INK.leafDry, .25) : LIT, dry > .5 ? .9 : .12 + .4 * out + .25 * u * out, tone * q) });
  }
  // The fruit: a dark knobbed ball the size of a head, on its own short stalk.
  if (which !== 1) { const a = 1.2 + which, at = v(Math.cos(a) * .62, .62, Math.sin(a) * .62); solid.push(sweep(limb([[v(Math.cos(a) * .2, -.2, Math.sin(a) * .2), .05], [at.clone().add(v(0, -.1, 0)), .045]]), 4, INK.leafDead)); const g = new THREE.IcosahedronGeometry(.21, 1); solid.push(new Kit(dice).add(g, INK.leafDead, { x: at.x, y: at.y, z: at.z, sy: .92 }, .1, (p, c) => { c.lerp(_d.set(INK.barkDark), .5 + .5 * Math.sin(p.x * 60 + p.y * 43)); }).build()); }
  return { geometry: join(solid), leaf: k.build() };
}
/** Areca: a pole with rings round it, a green sleeve, and a small stiff crown. */
function groveareca(variant: number): GroveModel {
  const which = wrap(variant, 2), dice = new Dice(0x2ab1 + which * 7331), high = [8.9, 9.3][which], k = new Skin(p => lerp(.5, 1, smooth(Math.hypot(p.x, p.z) / .8))), lean = [.12, -.2][which], solid: THREE.BufferGeometry[] = [], rings: SweepRing[] = [], n = 34;
  const at = (t: number): V => v(lean * t * t, lerp(-.3, high, t), .05 * Math.sin(t * 4));
  for (let i = 0; i <= n; i++) { const t = i / n; rings.push({ at: at(t), radius: .082 + .05 * (1 - smooth(t * 9)) + (i % 2 ? .006 : 0) }); }
  // (a leaf scar at every step: pale ring, dark ring)
  solid.push(sweep(rings, 5, INK.barkPale, () => 1, (p, t, w, c) => { const i = Math.round(t * n); c.copy(mix(i % 2 ? '#b9b2a0' : INK.bark, INK.moss, .35 * smooth(noise3(p.y * .5, w, which) + .2), i % 2 ? .95 : .8)); contact(c, p.y, 1.1, .5); }));
  const neck = at(1), crown = neck.clone().add(v(lean * .1, .95, 0));
  solid.push(sweep(limb([[neck.clone().add(v(0, -.06, 0)), .092], [neck.clone().add(v(0, .2, 0)), .135], [neck.clone().add(v(0, .62, 0)), .105], [crown, .05]]), 6, GREEN, () => 1, (_p, t, _w, c) => { c.copy(mix(LIT, GREEN, t, 1.05)); }));
  // The nuts hang in bunches under the sleeve.
  for (const a of which ? [1, 3.4] : [2.2]) { const kit = new Kit(dice); for (let i = 0; i < 4 - which; i++) kit.add(new THREE.OctahedronGeometry(.075), i % 2 ? mix(INK.leafDry, LIT, .5) : INK.bambooDark, { x: neck.x + Math.cos(a + i * .5) * (.17 + .05 * i), y: neck.y - .05 - .1 * i, z: neck.z + Math.sin(a + i * .5) * (.17 + .05 * i), sy: 1.3 }, .1); solid.push(kit.build()); }
  const fronds = 8;
  for (let i = 0; i < fronds; i++) {
    const age = (i + .3) / fronds, turn = i * GOLDEN + which, f = rib(crown.clone().add(v(0, -.08 - .22 * age, 0)), { turn, rise: lerp(1.35, .55, age), droop: lerp(1.3, 1.9, age), late: 1.15, long: 1.2, n: 4, swing: dice.range(-.3, .3), roll: dice.range(-.4, .4) }), tone = dice.range(.85, 1.12);
    spine(k, f, 1, t => .026 * (1.15 - t), () => mix(INK.bamboo, LIT, .5), t => .07 * t * t);
    plume(k, f, dice, { from: .2, pairs: 9, long: u => .56 * Math.sin(Math.PI * clamp(u * .74 + .2, 0, 1)) ** .6, wide: .062, ahead: u => lerp(.35, 1, u), lift: () => .28, hang: .16, fold: .6, belly: .45, stir: .07, paint: (u, out, q) => mix(mix(DEEP, GREEN, .6), LIT, .15 + .35 * out + .15 * u, tone * q) });
  }
  return { geometry: join(solid), leaf: k.build() };
}
/** Coconut: a trunk that leans out and then rises, a big loose crown, nuts in the heart of it. */
function grovecoconut(variant: number): GroveModel {
  const which = wrap(variant, 2), dice = new Dice(0x77d1 + which * 5237), solid: THREE.BufferGeometry[] = [], side = which ? -1 : 1, high = [8.3, 7.7][which], bow = [2.1, 3.1][which] * side;
  const line = run([v(0, -.35, 0), v(bow * .28, high * .16, .1), v(bow * .74, high * .58, .1), v(bow, high, 0)], 15, t => lerp(.165, .115, t) + .17 * (1 - smooth(t * 8)));
  solid.push(sweep(line, 7, INK.barkPale, (t, w) => 1 + .05 * Math.cos(w * 2 + t * 5), (p, t, w, c) => { const i = Math.round(t * 15); c.copy(mix(i % 2 ? '#a89a80' : INK.bark, INK.moss, .4 * smooth(noise3(p.y * .4, w * .8, which + 3) + .1), i % 2 ? 1 : .86)); contact(c, p.y, 1.2, .5); }));
  const top = line[15].at, k = new Skin(p => lerp(.4, 1, smooth(Math.hypot(p.x - top.x, p.z - top.z) / 1.7)));
  solid.push(sweep(limb([[top.clone().add(v(0, -.12, 0)), .12], [top.clone().add(v(0, .1, 0)), .19], [top.clone().add(v(0, .42, 0)), .07]]), 5, INK.leafDead, () => 1, (_p, t, _w, c) => { c.copy(mix(INK.leafDead, INK.bamboo, t)); }));
  const nuts = new Kit(dice); for (let i = 0; i < 5; i++) { const a = i * 1.35 + which, low = i % 2 * .16; nuts.add(new THREE.IcosahedronGeometry(.155, 0), i < 3 ? mix(GREEN, INK.leafDry, .35) : INK.bambooDry, { x: top.x + Math.cos(a) * .27, y: top.y - .1 - low, z: top.z + Math.sin(a) * .27, sy: 1.2, ry: a }, .12); } solid.push(nuts.build());
  const fronds = 12, pairs = 19;
  for (let i = 0; i < fronds; i++) {
    const age = i / (fronds - 1), turn = i * GOLDEN + which * 1.3, dead = i === fronds - 1, long = lerp(3.4, 4.15, Math.sin(Math.PI * clamp(age + .2, 0, 1))), tone = dice.range(.82, 1.12);
    const f = rib(top.clone().add(v(Math.cos(turn) * .08, .3 - .28 * age, Math.sin(turn) * .08)), dead ? { turn, rise: -.5, droop: .95, late: .5, long: 3.1, n: 5, swing: .2 } : { turn, rise: lerp(1.35, .12, age), droop: lerp(1.35, 1.5, age) + dice.range(-.12, .12), late: 1.35, long, n: 5, swing: dice.range(-.35, .35), roll: dice.range(-.45, .45) });
    spine(k, f, 1, t => .06 * (1.1 - t), t => dead ? mix(INK.leafDry, INK.leafDead, .4) : mix(INK.bambooDry, LIT, .4 + .5 * t), t => .14 * t * t);
    plume(k, f, dice, { from: .17, pairs: dead ? 14 : pairs, long: u => (dead ? .62 : .95) * Math.sin(Math.PI * clamp(u * .76 + .2, 0, 1)) ** .55, wide: .066, ahead: u => lerp(.35, 1.02, u), lift: () => -.12, hang: dead ? .7 : lerp(.22, .55, age), fold: .7, belly: .34, stir: .14, ragged: .16,
      paint: (u, out, q) => dead ? mix(INK.leafDead, INK.leafDry, .3 + .5 * out, q) : mix(mix(DEEP, GREEN, .7), age < .2 ? LIT : INK.leafDry, age < .2 ? .5 : .1 + .22 * out * (1 - u), tone * q) });
  }
  return { geometry: join(solid), leaf: k.build() };
}

// ---- elephant ears ----------------------------------------------------------------------------------------------------
/** Half the outline of the leaf, from the notch over the lobe to the tip: along it, and out. Odd corners are where a vein runs out. */
const HEART = [[-.1, .035], [-.36, .15], [-.35, .3], [-.18, .455], [.06, .49], [.3, .425], [.52, .315], [.74, .185]] as const;
/** A leaf like a shield, hung on its stalk by the middle: the lobes behind the stalk, the point ahead. Every vein is a ridge. */
function heartLeaf(k: Skin, at: V, o: { turn: number; pitch: number; roll: number; long: number; wide: number; curl: number; fold: number; body: THREE.Color; vein: THREE.Color; stir: number; ruffle?: number; veins?: boolean }): void {
  const dir = v(Math.cos(o.turn) * Math.cos(o.pitch), Math.sin(o.pitch), Math.sin(o.turn) * Math.cos(o.pitch)), side = v(-Math.sin(o.turn), 0, Math.cos(o.turn)).applyAxisAngle(dir, o.roll), up = v().crossVectors(side, dir), ruffle = o.ruffle ?? .06;
  // (folded along the rib, the two halves raised like a gutter; the point and the lobes bend away)
  const place = (x: number, y: number, s: number, high: number): V => at.clone().addScaledVector(dir, x * o.long).addScaledVector(side, s * y * o.long * o.wide * Math.cos(o.fold)).addScaledVector(up, (y * o.wide * Math.sin(o.fold) + high - o.curl * (x > 0 ? x * x : 1.5 * x * x)) * o.long);
  const still = (x: number, y: number): number => o.stir * (Math.max(0, x) ** 2 + .6 * y);
  const spots = [0, .3, .62, 1], list = o.veins === false ? HEART.filter((_, i) => i % 2) : HEART;
  for (const s of [1, -1]) {
    const mid = spots.map(x => k.dot(place(x, 0, s, 0), mix(o.body, o.vein, .75), still(x, 0))), tone = s > 0 ? 1.05 : .95;
    const edge = list.map(([x, y], i) => { const vein = i % 2 === 1; return k.dot(place(x, y, s, (vein ? .5 : -1) * ruffle), (vein ? mix(o.body, o.vein, .62) : o.body.clone().multiplyScalar(.6)).multiplyScalar(tone), still(x, y)); });
    // Which place of the rib each stretch of the edge hangs from.
    const last = edge.length - 1; let from = 0; const hang = (i: number): number => { const x = list[i][0]; return x > .56 ? 2 : x > .2 ? 1 : 0; };
    const tri = (a: number, b: number, c: number): void => { if (s > 0) k.tri(a, b, c); else k.tri(a, c, b); };
    for (let i = 0; i < last; i++) { const next = hang(i + 1); tri(mid[from], edge[i], edge[i + 1]); while (from < next) { tri(mid[from], edge[i + 1], mid[from + 1]); from++; } }
    while (from < 2) { tri(mid[from], edge[last], mid[from + 1]); from++; }
    tri(mid[2], edge[last], mid[3]);
  }
}
function grovetaro(variant: number): GroveModel {
  const which = wrap(variant, 4), dice = new Dice(0x6c4d + which * 3163), k = new Skin(heart(.7, 1.2, .5)), solid: THREE.BufferGeometry[] = [];
  // Two sorts: that of the ditch, whose leaves hang from their stalks point down; and the giant, that lifts them.
  const giant = which === 1 || which === 3, count = [8, 7, 8, 7][which], high = [1.35, 1.35, 1.0, 1.05][which], size = [.84, .98, .66, .8][which], dark = [.15, .5, .0, .75][which];
  for (let i = 0; i < count; i++) {
    const outer = (i + .35) / count, turn = i * GOLDEN + which * .9 + dice.range(-.3, .3), up = high * lerp(1.02, .5, outer) * dice.range(.93, 1.07), out = lerp(.14, .74, smooth(outer * 1.1)) * (.6 + .4 * high), d = v(Math.cos(turn), 0, Math.sin(turn));
    const line = run([d.clone().multiplyScalar(.04).setY(-.2), d.clone().multiplyScalar(out * .3).setY(up * .62), d.clone().multiplyScalar(out).setY(up)], 4, t => lerp(.036, .017, t) * (giant ? 1.2 : 1)), young = i === 0;
    solid.push(sweep(line, 3, GREEN, () => 1, (p, t, _w, c) => { c.copy(mix(mix(DEEP, INK.leafDead, giant ? .1 : .45), LIT, .75 * smooth(t))); contact(c, p.y, .45, .45); }));
    const long = size * (young ? .72 : lerp(1.06, .86, outer)) * dice.range(.93, 1.08), old = i === count - 1 && which !== 2, body = old ? mix(GREEN, INK.leafDry, .5, .85) : mix(mix(GREEN, INK.leafBlue, dark), young ? LIT : DEEP, young ? .5 : dice.range(0, .5));
    heartLeaf(k, line[4].at, { turn: turn + dice.range(-.35, .35), pitch: (giant ? lerp(.95, -.1, outer) : lerp(-.45, -.95, outer)) + dice.range(-.12, .12), roll: dice.range(-.3, .3), long, wide: giant ? .92 : 1, curl: giant ? .3 : .16, fold: giant ? .4 : .26, body, vein: mix(LIT, INK.bone, .15), stir: .05 });
  }
  return { geometry: join(solid), leaf: k.build() };
}

// ---- fern, grass, low plants -------------------------------------------------------------------------------------------
function grovefern(variant: number): GroveModel {
  const which = wrap(variant, 4), dice = new Dice(0x1fe5 + which * 2741), k = new Skin(heart(.5, .8, .38));
  if (which === 3) {
    // A bird's nest: whole leaves, long as an arm, in a funnel, with one dark rib each.
    for (let i = 0; i < 13; i++) {
      const outer = (i + .4) / 13, turn = i * GOLDEN, long = lerp(.85, 1.15, dice.next()) * lerp(.85, 1, outer), f = rib(v(Math.cos(turn) * .06, -.02, Math.sin(turn) * .06), { turn, rise: lerp(1.42, .72, outer), droop: lerp(.55, 1.5, outer), late: 1.7, long, n: 5, swing: dice.range(-.35, .35), roll: dice.range(-.3, .3) }), tone = dice.range(.85, 1.14), body = outer > .9 ? mix(GREEN, INK.leafDry, .6) : mix(GREEN, LIT, lerp(.75, .1, outer));
      blade(k, f, { half: u => .098 * Math.sin(Math.PI * clamp(u * .84 + .16, 0, 1)) ** .7, fold: u => lerp(.75, .25, u), wave: .018, seed: i, stir: .06, paint: (u, out, s) => (out ? mix(body, LIT, .25 * u) : mix(DEEP, INK.barkDark, .35)).multiplyScalar(tone * (s > 0 ? 1.06 : .94)) });
      spine(k, f, 1, t => .012 * (1.2 - t), () => mix(INK.barkDark, INK.leafDead, .4), t => .06 * t * t, .004);
    }
    return { geometry: join([sweep(limb([[v(0, -.2, 0), .1], [v(0, .1, 0), .12]]), 5, INK.barkDark)]), leaf: k.build() };
  }
  const [count, long, wide, pairs, rise, droop] = [[9, 1.36, .32, 10, 1.45, 1.75], [8, 1.3, .44, 11, 1.32, 1.6], [9, 1.5, .22, 10, 1.54, 1.55]][which];
  for (let i = 0; i < count; i++) {
    const outer = (i + .4) / count, turn = i * GOLDEN + which + dice.range(-.2, .2), l = long * lerp(.85, 1.08, dice.next()), f = rib(v(Math.cos(turn) * .05, -.06, Math.sin(turn) * .05), { turn, rise: rise * lerp(1.06, .72, outer), droop: droop * lerp(.8, 1.05, outer), late: 1.5, long: l, n: 4, swing: dice.range(-.5, .5), roll: dice.range(-.35, .35) }), tone = dice.range(.82, 1.14), dry = i === count - 1 ? .75 : 0;
    spine(k, f, 2, t => .016 * (1.2 - t), () => mix(INK.leafDead, INK.bambooDark, .5), t => .07 * t * t);
    plume(k, f, dice, { from: which === 1 ? .22 : .12, pairs, long: u => wide * (which === 1 ? lerp(1.15, .16, u ** .8) : Math.sin(Math.PI * clamp(u * .72 + .24, 0, 1)) ** .8), wide: l / pairs * .62, ahead: u => lerp(.18, .75, u), lift: () => .12, hang: .12, fold: .32, belly: .42, stir: .07, ragged: .06,
      paint: (u, out, q) => mix(mix(DEEP, GREEN, .35 + .5 * u), dry ? INK.leafDry : LIT, dry || .1 + .45 * out + .2 * u, tone * q) });
  }
  return { leaf: k.build() };
}
/** A blade of coarse grass: a gutter that bends over near its end. */
function grass(k: Skin, dice: Dice, root: V, o: { turn: number; rise: number; droop: number; long: number; half: number; n?: number; body: THREE.Color; tip: THREE.Color; stir: number; late?: number }): Frame[] {
  const f = rib(root, { turn: o.turn, rise: o.rise, droop: o.droop, late: o.late ?? 2, long: o.long, n: o.n ?? 3, swing: dice.range(-.5, .5), roll: dice.range(-.7, .7) });
  blade(k, f, { half: u => u > .99 ? 0 : o.half * (1 - .45 * u ** 2) * (u < .01 ? .75 : 1), fold: () => .6, stir: o.stir, paint: (u, out, s) => mix(o.body, o.tip, u ** 1.4, (out ? 1 : 1.2) * (s > 0 ? 1.08 : .88)) });
  return f;
}
function grovereed(variant: number): GroveModel {
  const which = wrap(variant, 4), dice = new Dice(0x4d93 + which * 1997), k = new Skin(heart(.55, 1.25, .36));
  const [count, tall, half, spread, dry, plumes] = [[28, 2.0, .052, .3, .22, 0], [19, 2.2, .05, .26, .4, 3], [29, 1.55, .05, .42, .1, 0], [27, 2.4, .058, .3, .6, 0]][which];
  for (let i = 0; i < count; i++) {
    const out = Math.sqrt((i + .4) / count), w = i * GOLDEN, turn = w + dice.range(-.4, .4), gone = dice.next() < dry * .5, tone = dice.range(.78, 1.2);
    grass(k, dice, v(Math.cos(w) * out * spread * (which === 2 ? 1.5 : 1), -.12, Math.sin(w) * out * spread * .8), { turn, rise: 1.54 - .42 * out + dice.range(-.07, .07), droop: lerp(.5, 1.6, dice.next()) * (which === 3 ? .8 : 1), long: tall * dice.range(.72, 1.14) * (1.08 - .22 * out), half: half * dice.range(.85, 1.2), stir: .12,
      body: (gone ? mix(INK.leafDead, INK.leafDry, .5) : mix(DEEP, GREEN, .55)).multiplyScalar(tone), tip: (gone ? new THREE.Color(INK.leafDry) : mix(LIT, INK.leafDry, dry * .7)).multiplyScalar(tone) });
  }
  // In seed: silver plumes above the leaves, as along every ditch.
  for (let i = 0; i < plumes; i++) {
    const turn = i * 1.9 + .4, f = rib(v(Math.cos(turn) * .1, 0, Math.sin(turn) * .1), { turn, rise: 1.5 - i * .06, droop: .62, late: 3, long: tall * (1.03 + .07 * (i % 3)), n: 3 }), silver = (_u: number, out: number, tone: number): THREE.Color => mix(INK.bone, INK.bambooDry, .15 + .45 * (1 - out), tone);
    spine(k, f, 1, () => .012, () => mix(INK.bambooDry, INK.leafDry, .4), t => .13 * t * t);
    const seed = rib(f[3].at, { turn, rise: 1.25 - i * .08, droop: 1.35, late: 1.6, long: .74, n: 3 }); spine(k, seed, 1, () => .011, () => mix(INK.bambooDry, INK.bone, .3), () => .13);
    plume(k, seed, dice, { from: 0, pairs: 6, long: u => .1 + .26 * Math.sin(Math.PI * clamp(u * .8 + .12, 0, 1)), wide: .026, ahead: () => 1.18, lift: () => .05, hang: .3, fold: .5, paint: silver, stir: .05, belly: .55 });
  }
  return { leaf: k.build() };
}
/** What comes up first on bare ground: a rosette, a seedling with leaves in pairs, a tuft, three broad leaves of wild ginger. */
function groveshoot(variant: number): GroveModel {
  const which = wrap(variant, 4), dice = new Dice(0x3b07 + which * 1409), k = new Skin(heart(.22, .34, .45));
  const whole = (at: V, o: Bend & { half: number; body: THREE.Color; fold?: number }): void => blade(k, rib(at, o), { half: u => u < .01 || u > .99 ? 0 : o.half * Math.sin(Math.PI * u ** .8) ** .6, fold: () => o.fold ?? .42, stir: .03, paint: (u, out, s) => (out ? o.body.clone() : mix(o.body, LIT, .55)).multiplyScalar((s > 0 ? 1.08 : .9) * lerp(.9, 1.1, u)) });
  if (which === 0) for (let i = 0; i < 9; i++) { const outer = i / 8; whole(v(), { turn: i * GOLDEN, rise: lerp(1.35, .55, outer), droop: lerp(.7, 1.1, outer), long: lerp(.36, .52, outer), n: 4, half: .098, body: mix(LIT, GREEN, .3 + .7 * outer, dice.range(.85, 1.1)) }); }
  else if (which === 1) {
    const stem = rib(v(0, -.05, 0), { turn: .6, rise: 1.45, droop: .3, long: .5, n: 3 }); spine(k, stem, 1, () => .012, () => mix(INK.leafDead, INK.bamboo, .5), t => .03 * t);
    for (let i = 0; i < 9; i++) { const t = .4 + .6 * Math.floor(i / 2) / 4, turn = Math.floor(i / 2) * 1.57 + (i % 2) * Math.PI + .5; whole(on(stem, t).at, { turn, rise: lerp(.25, .95, t), droop: 1.0, long: lerp(.36, .24, t), n: 3, half: .1, body: mix(DEEP, LIT, t * t * .9, dice.range(.9, 1.12)) }); }
  } else if (which === 2) for (let i = 0; i < 17; i++) { const w = i * GOLDEN, out = Math.sqrt(i / 17); grass(k, dice, v(Math.cos(w) * out * .1, -.03, Math.sin(w) * out * .1), { turn: w, rise: 1.5 - .6 * out, droop: dice.range(.6, 1.5), long: dice.range(.32, .55), half: .021, n: 2, body: mix(DEEP, GREEN, .7, dice.range(.8, 1.15)), tip: mix(LIT, INK.leafDry, dice.range(0, .8)), stir: .035 }); }
  else {
    for (let i = 0; i < 5; i++) { const turn = i * 1.45 + .3, up = lerp(.4, .2, i / 4), f = rib(v(), { turn, rise: 1.4, droop: .7, long: up * 1.15, n: 2 }); spine(k, f, 1, () => .012, () => mix(GREEN, INK.leafDead, .3), t => .02 * t);
      heartLeaf(k, f[2].at, { turn: turn + dice.range(-.3, .3), pitch: lerp(-.1, -.55, i / 4), roll: dice.range(-.3, .3), long: .33 + .04 * (i % 2), wide: 1, curl: .2, fold: .35, body: mix(GREEN, INK.leafBlue, .2 * i, dice.range(.9, 1.12)), vein: new THREE.Color(LIT), stir: .03 }); }
  }
  return { leaf: k.build() };
}

// ---- what creeps, what stands in water ----------------------------------------------------------------------------------
function grovecreeper(variant: number): GroveModel {
  const which = wrap(variant, 3), dice = new Dice(0x7e15 + which * 2333), k = new Skin(p => lerp(.55, 1, smooth(p.y / .12)));
  // Runners from one side to the other (0: a mat; 1: from a corner, thinning out; 2: a long tongue), and leaves along both sides of each.
  const lines: V[][] = [];
  if (which === 0) for (let i = 0; i < 6; i++) { const z = lerp(-.52, .52, i / 5); lines.push([v(-1.1 + dice.range(-.1, .2), .03, z), v(-.4, .07, z + dice.range(-.34, .34)), v(.35, .06, z + dice.range(-.34, .34)), v(1.08 + dice.range(-.2, .1), .02, z + dice.range(-.15, .15))]); }
  else if (which === 1) for (let i = 0; i < 6; i++) { const a = -.5 + i * .3, l = dice.range(1.75, 2.35) * (1 - .3 * Math.abs(a - .3)); const at = (t: number, y: number, off = 0): V => v(-1.05 + Math.cos(a) * l * t * 1.12, y, Math.min(.62, -.5 + Math.sin(a) * l * t * .68 + off)); lines.push([at(0, .06), at(.35, .1, dice.range(-.1, .1)), at(.7, .05, dice.range(-.12, .12)), at(1, .02)]); }
  else for (let i = 0; i < 5; i++) { const z = lerp(-.34, .34, i / 4); lines.push([v(-1.15 + .1 * i, .03, z * 1.7), v(-.5, .1, z * .8 + dice.range(-.1, .1)), v(.3, .09, z * .7 + dice.range(-.1, .1)), v(1.2 - .12 * Math.abs(i - 2), .02, z * 1.5)]); }
  const each = [10, 10, 12][which];
  for (const [n, line] of lines.entries()) {
    const curve = new THREE.CatmullRomCurve3(line), frames: Frame[] = Array.from({ length: 6 }, (_, i) => { const t = i / 5, dir = curve.getTangent(t), side = v(-dir.z, 0, dir.x).normalize(); return { at: curve.getPoint(t), dir, side, up: v(0, 1, 0), t }; });
    spine(k, frames, 1, () => .014, t => mix(INK.leafDead, INK.bamboo, .3 + .6 * t), () => 0);
    for (let i = 0; i < each; i++) {
      const t = (i + .5) / each, s = i % 2 ? 1 : -1, { at, dir } = on(frames, t), a = Math.atan2(dir.z, dir.x) + s * dice.range(.5, 1.5), size = dice.range(.22, .33) * (1 - .3 * smooth(t * 2 - 1)), root = at.clone().add(v(Math.cos(a) * .04, dice.range(.03, .11), Math.sin(a) * .04)), body = dice.next() < .08 ? mix(INK.leafDry, GREEN, .3) : mix(DEEP, LIT, clamp(.15 + .75 * t * dice.next() + .35 * dice.next(), 0, 1), dice.range(.85, 1.15));
      ivy(k, root, a, dice.range(-.35, .3), dice.range(-.35, .35), size, body);
    }
    // A pale bell here and there.
    if (n % 2 === which % 2) bell(k, on(frames, .55).at.add(v(0, .16, 0)), .075, dice.range(0, 6), mix(INK.bone, INK.flower, .2), INK.straw);
  }
  return { leaf: k.build() };
}
/** A small heart-shaped leaf of six triangles, folded. */
function ivy(k: Skin, at: V, turn: number, pitch: number, roll: number, size: number, body: THREE.Color): void {
  const dir = v(Math.cos(turn) * Math.cos(pitch), Math.sin(pitch), Math.sin(turn) * Math.cos(pitch)), side = v(-Math.sin(turn), 0, Math.cos(turn)).applyAxisAngle(dir, roll), up = v().crossVectors(side, dir), vein = mix(body, LIT, .5);
  const place = (x: number, y: number, h: number): V => { const p = at.clone().addScaledVector(dir, x * size).addScaledVector(side, y * size).addScaledVector(up, h * size); p.y = Math.max(.012, p.y); return p; };
  for (const s of [1, -1]) {
    const c = body.clone().multiplyScalar(s > 0 ? 1.08 : .86), a = k.dot(place(0, 0, 0), vein), b = k.dot(place(-.22, s * .3, .06), c, .008), d = k.dot(place(.3, s * .46, .15), c, .012), e = k.dot(place(1, 0, -.12), c, .016);
    if (s > 0) k.tri(a, b, d).tri(a, d, e); else k.tri(a, d, b).tri(a, e, d);
  }
}
/** A small open flower of five petals. */
function bell(k: Skin, at: V, r: number, turn: number, petal: THREE.Color, eye: string, tilt = .35, petals = 5, broad = .85): void {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * Math.cos(turn), turn, tilt * Math.sin(turn))), place = (a: number, out: number, y: number): V => v(Math.cos(a) * out * r, y * r, Math.sin(a) * out * r).applyQuaternion(q).add(at);
  for (let i = 0; i < petals; i++) { const a = i / petals * TURN, h = Math.PI / petals; k.tri(k.dot(place(0, 0, -.25), mix(eye, petal, .15), .01), k.dot(place(a + h * broad, 1, .3), petal, .02), k.dot(place(a - h * broad, 1.02, .12), petal, .02)); }
}
/** What stands in the water where nobody has cut it: rushes, straight up and close together, some of them snapped, and on a few the brown
 * head of a bulrush. */
function groverush(variant: number): GroveModel {
  const which = wrap(variant, 3), dice = new Dice(0x2c5f + which * 3581), k = new Skin(p => lerp(.4, 1, smooth(p.y / .9))), solid: THREE.BufferGeometry[] = [], [count, tall, wide, heads] = [[34, 1.25, 1.1, 3], [26, 1.6, .8, 4], [30, .85, 1.3, 0]][which];
  for (let i = 0; i < count; i++) {
    const w = i * GOLDEN, out = Math.sqrt((i + .5) / count), root = v(Math.cos(w) * out * wide, -.15, Math.sin(w) * out * .55), long = tall * dice.range(.62, 1.2), dead = dice.next() < .22, turn = dice.range(0, TURN), lean = dice.range(.02, .22), snapped = dice.next() < .14, bend = snapped ? dice.range(.45, .7) : .62;
    const d = v(Math.cos(turn) * lean, 1, Math.sin(turn) * lean), side = v(-Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(dice.range(.016, .026)), mid = root.clone().addScaledVector(d, long * bend), tip = snapped ? mid.clone().add(v(Math.cos(turn) * long * .4, -long * .1, Math.sin(turn) * long * .4)) : root.clone().addScaledVector(d, long).add(v(Math.cos(turn) * long * lean * .9, -long * lean * .22, Math.sin(turn) * long * lean * .9));
    const tone = dice.range(.75, 1.15), low = dead ? mix(INK.leafDead, INK.mudDark, .4, tone) : mix(DEEP, INK.leafBlue, .3, tone), high = dead ? mix(INK.leafDry, INK.leafDead, .4, tone) : mix(GREEN, LIT, dice.range(0, .55), tone), a = k.dot(root.clone().sub(side), low), b = k.dot(root.clone().add(side), low), l = k.dot(mid.clone().add(side), high, .03 * long), r = k.dot(mid.clone().sub(side), high, .03 * long), t = k.dot(tip, high, .09 * long);
    k.quad(a, b, l, r).tri(r, l, t);
  }
  for (let i = 0; i < heads; i++) { const w = i * 2.1 + which, foot = v(Math.cos(w) * .5 * wide, -.15, Math.sin(w) * .3), top = foot.clone().add(v(.1 * Math.cos(w * 2), tall * (1.02 + .12 * (i % 2)), .08 * Math.sin(w * 3))), neck = foot.clone().lerp(top, .82); solid.push(sweep(limb([[foot, .013], [neck, .011]]), 3, INK.leafDry), sweep(limb([[neck, .03], [neck.clone().lerp(top, .3), .036], [top, .028], [top.clone().add(v(0, .08, 0)), .006]]), 5, '#5a3a22')); }
  return { geometry: solid.length ? join(solid) : undefined, leaf: k.build() };
}
/** A round leaf on the water or above it: a shallow dish, split at one place if it floats. */
function pad(k: Skin, at: V, r: number, o: { turn: number; dish: number; tilt: number; body: THREE.Color; stir: number; split?: boolean; sides?: number }): void {
  const n = o.sides ?? 10, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.tilt * Math.cos(o.turn), 0, o.tilt * Math.sin(o.turn))), eye = k.dot(at, mix(o.body, LIT, .7), 0), ring = Array.from({ length: n + 1 }, (_, i) => { const a = o.turn + (o.split ? .22 + i / n * (TURN - .44) : i / n * TURN), out = r * (1 + .05 * Math.sin(i * 2.4 + o.turn)), vein = i % 2; return k.dot(v(Math.cos(a) * out, (o.dish + (vein ? .06 : -.02)) * r, Math.sin(a) * out).applyQuaternion(q).add(at), vein ? mix(o.body, LIT, .3) : o.body.clone().multiplyScalar(.82), o.stir); });
  for (let i = 0; i < n; i++) k.tri(eye, ring[i + 1], ring[i]);
}
function grovelily(variant: number): GroveModel {
  const which = wrap(variant, 2), dice = new Dice(0x68c9 + which * 911);
  if (which) {
    // Water hyacinth: rosettes of round shining leaves on swollen stalks, close together, and one pale spike.
    const k = new Skin(p => lerp(.5, 1, smooth(p.y / .22)));
    for (const [n, [x, z, size]] of ([[-.38, .2, 1], [.3, .32, .9], [.05, -.36, 1.05], [.6, -.2, .75], [-.62, -.28, .8]] as const).entries()) for (let i = 0; i < 5; i++) {
      const turn = i * GOLDEN + n, outer = i / 4, f = rib(v(x, -.02, z), { turn, rise: lerp(1.35, .7, outer), droop: .5, long: size * lerp(.25, .15, outer), n: 2 }), c = mix(GREEN, i < 2 ? LIT : DEEP, dice.range(.1, .5), dice.range(.9, 1.12));
      spine(k, f, 1, t => [.03, .034, .01][Math.round(t * 2)] * size, () => mix(LIT, INK.bamboo, .4), t => .015 * t);
      blade(k, rib(f[2].at, { turn, rise: lerp(1.1, .3, outer), droop: .8, long: .25 * size, n: 3 }), { half: u => u > .99 ? 0 : (.06 + .085 * Math.sin(Math.PI * u) ** .7) * size, fold: () => .5, stir: .025, paint: (_u, out, s) => (out ? c.clone() : mix(c, LIT, .45)).multiplyScalar(s > 0 ? 1.08 : .9) });
    }
    const top = v(.02, .3, .02); spine(k, rib(v(.03, 0, .02), { turn: 1, rise: 1.5, droop: .1, long: .32, n: 1 }), 1, () => .012, () => new THREE.Color(INK.bamboo), t => .02 * t);
    for (let i = 0; i < 4; i++) bell(k, top.clone().add(v(Math.cos(i * 2.2) * .035, i * .045, Math.sin(i * 2.2) * .035)), .072 - i * .006, i * 2.2, mix('#cfd0e2', INK.bone, .3), INK.straw, 1.0);
    return { leaf: k.build() };
  }
  const k = new Skin(p => p.y < .06 ? .82 : 1);
  // Water lilies: leaves flat on the water, close together and one over the edge of the next, a few of them eaten or brown; and one
  // pale flower that is open at night.
  for (const [i, [x, z, r]] of ([[-.42, .3, .27], [.1, .52, .24], [.56, .2, .25], [-.62, -.22, .22], [-.08, -.02, .31], [.4, -.36, .27], [-.3, -.52, .24], [.66, .58, .17], [.72, -.12, .19], [-.18, .74, .17], [-.8, .12, .16], [.1, -.66, .16]] as const).entries()) {
    const old = i % 5 === 3; pad(k, v(x, .012 + .006 * (i % 4), z), r, { turn: i * 1.7, dish: .03 + (i % 4 === 2 ? .12 : 0), tilt: .02 + (i % 4 === 2 ? .12 : 0), body: old ? mix(INK.leafDead, GREEN, .35) : mix(mix(INK.leafBlue, GREEN, .5), LIT, .1 * (i % 3), dice.range(.85, 1.1)), stir: .006, split: true, sides: 11 });
  }
  const flower = v(.02, .07, .24), white = mix(INK.bone, '#ffffff', .3);
  for (const [n, out, up] of [[8, 1, .5], [6, .62, .95]] as const) for (let i = 0; i < n; i++) { const a = i / n * TURN + out, at = (w: number, r: number, h: number): V => flower.clone().add(v(Math.cos(a + w) * r, h, Math.sin(a + w) * r)), foot = k.dot(flower, mix(white, INK.straw, .5), .01), tip = k.dot(at(0, .17 * out, .13 * up), white, .012); k.tri(foot, tip, k.dot(at(-.34, .11 * out, .05 * up), white, .01)).tri(foot, k.dot(at(.34, .11 * out, .05 * up), white, .01), tip); }
  return { leaf: k.build() };
}
/** Lotus: it stands on the lime water of Slimewire Stream. (The grove itself has water lilies.) */
function grovelotus(variant: number): GroveModel {
  const which = wrap(variant, 2), dice = new Dice(0x68c9 + which * 911), solid: THREE.BufferGeometry[] = [];
  if (which) {
    // Water hyacinth: rosettes of round shining leaves on swollen stalks, close together, and one pale spike.
    const k = new Skin(p => lerp(.5, 1, smooth(p.y / .22)));
    for (const [n, [x, z, size]] of ([[-.38, .2, 1], [.3, .32, .9], [.05, -.36, 1.05], [.6, -.2, .75], [-.62, -.28, .8]] as const).entries()) for (let i = 0; i < 5; i++) {
      const turn = i * GOLDEN + n, outer = i / 4, f = rib(v(x, -.02, z), { turn, rise: lerp(1.35, .7, outer), droop: .5, long: size * lerp(.25, .15, outer), n: 2 }), c = mix(GREEN, i < 2 ? LIT : DEEP, dice.range(.1, .5), dice.range(.9, 1.12));
      spine(k, f, 1, t => [.03, .034, .01][Math.round(t * 2)] * size, () => mix(LIT, INK.bamboo, .4), t => .015 * t);
      blade(k, rib(f[2].at, { turn, rise: lerp(1.1, .3, outer), droop: .8, long: .25 * size, n: 3 }), { half: u => u > .99 ? 0 : (.06 + .085 * Math.sin(Math.PI * u) ** .7) * size, fold: () => .5, stir: .025, paint: (_u, out, s) => (out ? c.clone() : mix(c, LIT, .45)).multiplyScalar(s > 0 ? 1.08 : .9) });
    }
    const top = v(.02, .3, .02); spine(k, rib(v(.03, 0, .02), { turn: 1, rise: 1.5, droop: .1, long: .32, n: 1 }), 1, () => .012, () => new THREE.Color(INK.bamboo), t => .02 * t);
    for (let i = 0; i < 4; i++) bell(k, top.clone().add(v(Math.cos(i * 2.2) * .035, i * .045, Math.sin(i * 2.2) * .035)), .072 - i * .006, i * 2.2, mix('#cfd0e2', INK.bone, .3), INK.straw, 1.0);
    return { leaf: k.build() };
  }
  const k = new Skin(p => p.y < .06 ? .82 : 1);
  // Lotus: leaves flat on the water, others held up over it like dishes; a bud, a flower, and last year's pod.
  for (const [i, [x, z, y, r]] of ([[-.42, .3, .015, .27], [.12, .5, .02, .24], [.56, .18, .015, .23], [-.6, -.24, .02, .2], [-.12, -.02, .44, .34], [.36, -.34, .58, .31], [-.4, -.44, .3, .26], [.42, .5, .25, .2], [.62, -.26, .02, .18], [-.16, .68, .015, .17]] as const).entries()) {
    pad(k, v(x, y, z), r, { turn: i * 1.7, dish: y > .1 ? .22 : .03, tilt: y > .1 ? .28 : .02, body: mix(mix(INK.leafBlue, GREEN, .45), LIT, .12 * (i % 3), dice.range(.9, 1.12)), stir: y > .1 ? .03 : .006, split: y < .1, sides: 12 });
    if (y > .1) solid.push(sweep(limb([[v(x * .85, -.25, z * .85), .012], [v(x, y, z), .012]]), 3, INK.bamboo));
  }
  const stalk = (x: number, z: number, y: number): V => { solid.push(sweep(limb([[v(x * .8, -.25, z * .8), .013], [v(x, y, z), .012]]), 3, INK.bamboo)); return v(x, y, z); }, flower = stalk(.02, .24, .62), bud = stalk(-.22, -.42, .72), pod = stalk(.64, -.1, .4), pink = mix(INK.flower, INK.bone, .45);
  for (const [n, out, up] of [[7, 1, .55], [5, .5, .95]] as const) for (let i = 0; i < n; i++) { const a = i / n * TURN + out, at = (w: number, r: number, h: number): V => flower.clone().add(v(Math.cos(a + w) * r, h, Math.sin(a + w) * r)), c = mix(pink, INK.bone, .3), foot = k.dot(flower, mix(pink, INK.straw, .5), .02), tip = k.dot(at(0, .19 * out, .19 * up), pink, .035); k.tri(foot, tip, k.dot(at(-.42, .13 * out, .08 * up), c, .03)).tri(foot, k.dot(at(.42, .13 * out, .08 * up), c, .03), tip); }
  solid.push(sweep(limb([[bud.clone(), .025], [bud.clone().add(v(0, .06, 0)), .05], [bud.clone().add(v(0, .17, 0)), .008]]), 5, pink, () => 1, (_p, t, _w, c) => { c.copy(mix(LIT, pink, t * 2)); }));
  solid.push(sweep(limb([[pod.clone().add(v(0, -.02, 0)), .012], [pod.clone().add(v(0, .08, 0)), .06]]), 6, INK.leafDead, () => 1, (_p, t, _w, c) => { c.copy(mix(INK.leafDead, INK.leafDry, t)); }));
  return { geometry: join(solid), leaf: k.build() };
}

// ---- roots, stones, what has fallen ---------------------------------------------------------------------------------------
/** Roots that the rain has washed out of a bank. They come over its edge as thick as a leg, turn and run along its face, fork, and
 * go in again; thin ones hang from the edge. */
function grovesnarl(variant: number): GroveModel {
  const which = wrap(variant, 4), dice = new Dice(0x59a3 + which * 4271), parts: THREE.BufferGeometry[] = [];
  const root = (points: readonly V[], thick: number, thin: number, n: number, sides: number): void => { const seed = dice.range(0, 60); parts.push((sides > 4 ? sweep : stub)(run(points, n, t => Math.max(.012, lerp(thick, thin, t ** .8) * (1 + .2 * noise3(t * 5, seed)) * smooth((t + .02) / .16) * smooth((1.02 - t) / .12))), sides, INK.root, (t, w) => 1 + .18 * Math.cos(w * 2 + t * 5 + seed), (p, t, w, c) => {
    c.copy(mix(mix(INK.root, INK.barkPale, .5 + .6 * noise3(w * 1.5, t * 8, seed)), INK.barkDark, .75 * smooth(.7 - p.z / .16))).multiplyScalar(1 + .16 * Math.sin(w * 4 + t * 5 + seed)); if (p.y > .5) c.lerp(_d.set(INK.moss), .7 * smooth(noise3(p.x * 2.4, p.z * 4, seed) + .4)); contact(c, p.y, .45, .4); })); };
  // Each: where it comes over, how far it runs, how thick, how low it runs along the face.
  const plan: readonly (readonly [number, number, number, number])[] = [
    [[-1.3, 1.75, .15, .5], [.95, -1.5, .13, .3], [.25, 1.15, .11, .44]],
    [[.1, 1.35, .16, .42], [-.12, -1.3, .15, .46], [1.2, -1.0, .09, .24]],
    [[-1.35, 2.6, .17, .38], [.55, -1.25, .11, .56], [1.0, .42, .1, .4]],
    [[1.4, -2.5, .17, .42], [-.5, 1.3, .11, .58], [-1.15, .5, .12, .36]],
  ][which] as never;
  for (const [i, [x, far, thick, low]] of plan.entries()) {
    const out = thick * .72 + .045 * i, wave = dice.range(.05, .1) * (i % 2 ? 1 : -1), at = (t: number, y: number, z = out): V => v(x + far * t, y, z);
    root([at(-.03, .86, -.14), at(.02, .84, out * .8), at(.16, .66), at(.4, low + wave), at(.66, low - wave), at(.88, .14 + low * .2), at(1, -.12, .02)], thick, thick * .4, 7, 5);
    // It forks twice, the parts going down more steeply than it.
    root([at(.3, low + .1 + wave * .6, out * .8), at(.4, low - .1, out * 1.1), at(.47, .12), at(.5, -.15, .03)], thick * .55, .026, 4, 4);
    if (i < 2) root([at(.62, low - wave * .7, out * .8), at(.76, low + .02, out * 1.2), at(.94, low - .04), at(1.06 > 1.5 / Math.abs(far) ? 1 : 1.06, low - .2, .01)], thick * .42, .022, 3, 4);
  }
  for (let i = 0; i < 4; i++) { const x = -1.2 + i * .78 + dice.range(-.2, .2), l = dice.range(.25, .6); root([v(x, .84, -.05), v(x + .02, .78, .07), v(x + dice.range(-.08, .08), .78 - l * .6, .09), v(x + dice.range(-.12, .12), .78 - l, .05)], .026, .01, 3, 3); }
  return { geometry: join(parts) };
}
interface Cut { n: V; far: number; /** An edge that was worn off, not a face. */ worn: boolean }
/** What is left of a flat cut when all the others have been made: its corners in order. */
function facet(cut: Cut, cuts: readonly Cut[]): V[] {
  const s = v(Math.abs(cut.n.y) > .9 ? 1 : 0, Math.abs(cut.n.y) > .9 ? 0 : 1, 0).cross(cut.n).normalize(), u = v().crossVectors(cut.n, s), at = cut.n.clone().multiplyScalar(cut.far); let poly = [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([a, b]) => at.clone().addScaledVector(s, a).addScaledVector(u, b));
  for (const other of cuts) {
    if (other === cut || !poly.length) continue; const next: V[] = [];
    poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = p.dot(other.n) - other.far, b = q.dot(other.n) - other.far; if (a <= 1e-6) next.push(p); if (a > 1e-6 !== b > 1e-6) next.push(p.clone().lerp(q, a / (a - b))); }); poly = next;
  }
  return poly.filter((p, i) => p.distanceTo(poly[(i + 1) % poly.length]) > 1e-3);
}
/** A boulder, struck out of a block by flat cuts, and its edges worn off pale. Laterite is brown-red and pitted; the others are grey.
 * All of them have moss where they look up and mud where they stand. */
function boulder(seed: number, faces: number, size: readonly [number, number, number], red: boolean, worn = .05): THREE.BufferGeometry {
  const dice = new Dice(seed), cuts: Cut[] = Array.from({ length: faces }, (_, i) => { const y = 1 - (i + .5) / faces * 2, a = i * GOLDEN + dice.range(-.3, .3), r = Math.sqrt(1 - y * y); return { n: v(Math.cos(a) * r, y + dice.range(-.12, .12), Math.sin(a) * r).normalize(), far: dice.range(.7, 1), worn: false }; }), all = [...cuts];
  cuts.forEach((a, i) => { const poly = facet(a, cuts); for (const b of cuts.slice(i + 1)) { const edge = poly.filter(p => Math.abs(p.dot(b.n) - b.far) < 1e-4); if (edge.length < 2 || edge[0].distanceTo(edge[1]) < .22) continue; const n = a.n.clone().add(b.n).normalize(); all.push({ n, far: edge[0].clone().add(edge[1]).multiplyScalar(.5).dot(n) - worn * dice.range(.6, 1.3) * (1.35 - a.n.dot(b.n)), worn: true }); } });
  const position: number[] = [], colors: number[] = [], k = new THREE.Color(), lift = size[1] * .3;
  all.push({ n: v(0, -1, 0), far: (lift + .25) / size[1], worn: false }); // (what is under the ground is left out)
  for (const cut of all) {
    const poly = facet(cut, all).map(p => v(p.x * size[0], p.y * size[1] + lift, p.z * size[2])); if (poly.length < 3 || poly.every(p => p.y < -.02)) continue;
    const n = v().crossVectors(poly[1].clone().sub(poly[0]), poly[2].clone().sub(poly[0])).normalize(), dark = dice.range(-1, 1), paint = (p: V): void => {
      k.copy(red ? mix(mix(INK.lateriteDark, INK.mud, .35), INK.laterite, .26 + .3 * dark) : mix(INK.stoneDark, INK.stone, .5 + .45 * dark)); if (cut.worn) k.lerp(_d.set(red ? INK.dust : INK.bone), .1); k.multiplyScalar(1 + .3 * noise3(p.x * 3.1 + seed, p.y * 3.1, p.z * 3.1));
      k.lerp(_d.copy(mix(INK.moss, INK.bambooDark, .5 + .5 * dark)), (cut.worn ? .5 : .78) * smooth((n.y - .32) * 1.7 + 1.0 * noise3(p.x * 1.7, p.z * 1.7, seed))); k.lerp(_d.set(INK.mud), .7 * smooth(1.05 - p.y / (size[1] * .7) + .3 * noise3(p.x * 3, p.z * 3, 5))); contact(k, p.y, size[1] * .8, .5); };
    for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i], poly[i + 1]]) { position.push(p.x, p.y, p.z); paint(p); colors.push(k.r, k.g, k.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.computeVertexNormals();
  return g;
}
function groverock(variant: number): GroveModel {
  const which = wrap(variant, 3);
  if (which === 0) return { geometry: join([boulder(4211, 16, [1.06, 1.05, .84], true), put(boulder(977, 9, [.44, .46, .4], true, .07), 1.0, -.03, .52, .7)]) };
  if (which === 1) return { geometry: join([boulder(5077, 16, [1.4, .8, .88], false), put(boulder(3119, 9, [.42, .56, .38], false, .07), -.98, -.03, .7, 1.9)]) };
  return { geometry: join([boulder(6421, 16, [.86, 1.36, .78], false), put(boulder(881, 9, [.52, .44, .46], false, .07), .8, -.03, .5, .4)]) };
}
/** Dead leaves and twigs, flat on the ground. */
function grovelitter(variant: number): GroveModel {
  const which = wrap(variant, 4), dice = new Dice(0x44e9 + which * 1723), k = new Skin(), count = [22, 17, 24, 15][which];
  for (let i = 0; i < count; i++) {
    const a = i * GOLDEN + which, r = Math.sqrt((i + .5) / count) * .74 * dice.range(.8, 1.1), at = v(Math.cos(a) * r, dice.range(.012, .035), Math.sin(a) * r), long = dice.range(.1, .19) * (which === 3 ? 1.5 : 1) * (which === 2 ? .85 : 1), turn = dice.range(0, TURN), d = v(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(long), s = v(-d.z, 0, d.x).multiplyScalar(which === 1 ? .22 : .38), c = dice.next() < .14 ? mix(DEEP, INK.leafDry, .5) : mix(mix(INK.leafDead, INK.mudDark, .3), INK.leafDry, dice.next() ** 1.5, dice.range(.75, 1.1));
    for (const w of [1, -1]) { const t = c.clone().multiplyScalar(w > 0 ? 1.12 : .8), p = k.dot(at.clone().sub(d), t), q = k.dot(at.clone().addScaledVector(s, w).add(v(0, dice.range(.02, .06), 0)).addScaledVector(d, -.35), t), o = k.dot(at.clone().addScaledVector(s, w * .8).add(v(0, dice.range(.02, .06), 0)).addScaledVector(d, .35), t), e = k.dot(at.clone().add(d).add(v(0, dice.range(0, .04), 0)), t); if (w > 0) k.tri(p, q, o).tri(p, o, e); else k.tri(p, o, q).tri(p, e, o); }
  }
  // Twigs: a ridge of two faces each.
  for (let i = 0; i < [5, 9, 3, 6][which]; i++) {
    const a = dice.range(0, TURN), r = dice.range(.1, .6), turn = dice.range(0, TURN), long = dice.range(.22, .5), d = v(Math.cos(turn), 0, Math.sin(turn)), s = v(-d.z, 0, d.x), mid = v(Math.cos(a) * r, 0, Math.sin(a) * r), c = mix(INK.bark, INK.barkPale, dice.next(), .9);
    const p = (e: number, w: number, y: number): V => mid.clone().addScaledVector(d, e * long / 2).addScaledVector(s, w * .014 + .05 * long * (1 - e * e)).setY(y); let last: number[] | null = null;
    for (const e of [-1, 1]) { const row = [k.dot(p(e, -1, .003), c.clone().multiplyScalar(.7)), k.dot(p(e, 0, .032), c), k.dot(p(e, 1, .003), c.clone().multiplyScalar(.7))]; if (last) k.quad(last[0], last[1], row[1], row[0]).quad(last[1], last[2], row[2], row[1]); last = row; }
  }
  return { leaf: k.build() };
}
/** The bare frangipani: one stem, three arms, every arm forked and forked again and turned up at its end like a candlestick, hardly
 * thinner there than at its root, and blunt as a thumb. Nothing else in the grove looks like that: it is what the player steers by. */
function grovefrangipani(): GroveModel {
  const dice = new Dice(0x7b31), parts: THREE.BufferGeometry[] = [], k = new Skin(), ends: { at: V; dir: V }[] = [];
  const way = (a: number, up: number): V => v(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up));
  const bark = (p: V, t: number, w: number, c: THREE.Color, pale: number): void => { c.copy(mix('#867c68', '#c6bb9e', pale + .45 * noise3(w * 1.2, p.y * 5, p.x * 5))); c.multiplyScalar(1 - .2 * smooth(Math.sin(p.y * 34 + p.x * 21 + w * .6) * 2 - .8)); c.lerp(_d.set(INK.moss), .45 * smooth(noise3(p.x * 2, p.y * 1.7, p.z * 2 + 4) + .1) * (1 - t * .4) * (1.2 - pale)); contact(c, p.y, .7, .5); };
  /** An arm that leaves toward `a`, climbing by `up`, and what grows from its end. */
  const arm = (from: V, a: number, up: number, long: number, thick: number, order: number): void => {
    const first = way(a, up), then = way(a, Math.min(1.5, up + [0, .3, .5, .85][order])), elbow = from.clone().addScaledVector(first, long * .52), b = elbow.clone().addScaledVector(then, long * .5), last = order === 3;
    const line = [{ at: from.clone().addScaledVector(first, -thick * .6), radius: thick * .96 }, { at: elbow, radius: thick * .9 }, { at: b, radius: thick * (last ? 1 : 1.06) }]; line.push({ at: b.clone().addScaledVector(then, thick * (last ? .8 : .7)), radius: thick * .64 });
    parts.push(stub(line, 5, INK.barkPale, undefined, (p, t, w, c) => bark(p, t, w, c, .22 + .17 * order)));
    if (last) { ends.push({ at: b.clone().addScaledVector(then, thick), dir: then }); return; }
    // One goes on outward and one turns up, to either side of it.
    const s = dice.sign(), next = long * dice.range(.78, .9), heartOf = b.clone().addScaledVector(then, thick * .05);
    arm(heartOf, a + s * dice.range(.35, .7), dice.range(.12, .35), next, thick * .84, order + 1); arm(heartOf, a - s * dice.range(.6, 1.1), dice.range(.85, 1.1), next * .92, thick * .82, order + 1);
  };
  parts.push(sweep(limb([[v(0, -.3, 0), .3], [v(.0, .05, 0), .22], [v(.05, .4, .01), .17], [v(.02, .74, 0), .17], [v(-.02, .98, 0), .185], [v(-.02, 1.09, 0), .12]]), 7, INK.barkPale, (t, w) => 1 + (.14 * (1 - t) + .04) * Math.cos(w * 3 + 1 + t * 2), (p, t, w, c) => bark(p, t, w, c, .25)));
  for (const [a, up, long] of [[3.0, .54, .66], [.15, .46, .64], [1.5, .8, .5]] as const) arm(v(-.02, .93, 0), a, up, long, .13, 1);
  // A few flowers are left at the ends.
  ends.forEach(({ at, dir }, i) => { if (i % 3 !== 2) for (let j = 0; j < 2 - i % 2; j++) bell(k, at.clone().addScaledVector(dir, -.01).add(v(j * .13 - .05, .02 + j * .04, .06 - j * .09)), .1, i * 2 + j * 2.6, mix(INK.bone, '#ffffff', .5), '#e2b23a', .75, 5, .78); });
  return { geometry: join(parts), leaf: k.build() };
}
/** A limb that has come down: torn off with a tongue of pale wood, its leaves not yet dead. */
function grovebough(variant: number): GroveModel {
  const which = wrap(variant, 2), dice = new Dice(0x4f0b + which * 2917), s = which ? -1 : 1, parts: THREE.BufferGeometry[] = [], k = new Skin(p => lerp(.55, 1, smooth(p.y / .45)));
  const bark = (p: V, t: number, w: number, c: THREE.Color): void => { c.copy(mix(INK.bark, INK.barkPale, .5 + .6 * noise3(w * 1.6, t * 9, which))); c.multiplyScalar(1 + .14 * Math.sin(w * 5 + t * 8)); c.lerp(_d.set(INK.moss), .45 * smooth(noise3(p.x * 1.5, w, 7) + (p.y > .25 ? .3 : -.2))); contact(c, p.y, .3, .45); };
  const main = run(which ? [v(-1.95 * s, .2, .1), v(-1.1 * s, .27, -.05), v(0, .2, .12), v(1.05 * s, .22, -.15), v(1.8 * s, .5, -.05)] : [v(-1.9 * s, .19, -.1), v(-.9 * s, .24, .1), v(.2 * s, .3, 0), v(1.2 * s, .2, .18), v(1.95 * s, .3, .05)], 7, t => lerp(.2, .06, t) * (1 + .1 * Math.sin(t * 17)));
  parts.push(sweep(main, 7, INK.bark, (t, w) => 1 + .1 * Math.cos(w * 3 + t * 4), bark));
  // The break: splinters, long and short, all pointing back along the limb.
  const root = main[0].at, back = root.clone().sub(main[1].at).normalize(), across = v(-back.z, 0, back.x).normalize(), over = v().crossVectors(across, back).normalize();
  for (let i = 0; i < 9; i++) {
    const w = i / 9 * TURN + .3, r = i % 3 === 2 ? .05 : .12, long = [.5, .22, .34, .16, .42, .2, .28, .14, .36][(i + which * 2) % 9], at = root.clone().addScaledVector(across, Math.cos(w) * r).addScaledVector(over, Math.sin(w) * r);
    parts.push(sweep(limb([[at.clone().addScaledVector(back, -.08), .062], [at.clone().addScaledVector(back, long).addScaledVector(across, Math.cos(w) * .05).addScaledVector(over, Math.sin(w) * .05), .006]]), 3, INK.timberPale, () => 1, (_p, t, _w, c) => { c.copy(mix(INK.timberPale, INK.bone, .25 + .6 * t, i % 2 ? .86 : 1.04)); }));
  }
  // Side boughs, bent under their own leaves; and these all along them, left and right, hanging to the ground.
  const spray = (f: readonly Frame[], n: number, from: number): void => { for (let i = 0; i < n; i++) {
    const t = lerp(from, 1, (i + .5) / n), side = i % 2 ? 1 : -1, last = i === n - 1, { at, dir } = on(f, t), turn = Math.atan2(dir.z, dir.x) + (last ? 0 : side * dice.range(.75, 1.25)), wilt = dice.next() < .16, long = dice.range(.42, .58), body = wilt ? mix(INK.leafDead, INK.leafDry, .55) : mix(DEEP, mix(GREEN, LIT, .4), dice.next(), dice.range(.92, 1.15)), q = rib(at, { turn, rise: dice.range(.05, .6), droop: dice.range(1, 1.7), late: 1, long, n: 3, swing: dice.range(-.4, .4), roll: side * dice.range(-.2, .5) });
    for (const e of q) e.at.y = Math.max(.02 + .05 * e.t, e.at.y);
    blade(k, q, { half: u => u < .01 || u > .99 ? 0 : long * .23 * (u < .5 ? 1 : .8), fold: () => .42, stir: .035, paint: (u, out, w) => (out ? body.clone() : mix(body, LIT, .5)).multiplyScalar((w > 0 ? 1.12 : .86) * lerp(.9, 1.1, u)) }); } };
  for (const [i, [t, turn, long, rise]] of ([[.36, .62, 1.3, .5], [.5, -.7, 1.25, .35], [.66, .5, 1.05, .6], [.78, -.55, .9, .5]] as const).entries()) {
    const f = rib(on2(main, t), { turn: which ? Math.PI - turn : turn, rise: rise + .1 * which, droop: rise + .5, late: 1.6, long: long * (which && i === 0 ? 1.15 : 1), n: 3 }); for (const e of f) e.at.y = Math.max(.1, e.at.y);
    parts.push(stub(f.map(e => ({ at: e.at, radius: lerp(.07, .018, e.t) })), 4, INK.bark, undefined, bark)); spray(f, [8, 7, 7, 5][i], .3);
  }
  const tip = run(main.slice(4).map(q => q.at), 3, () => 0); spray(tip.map(({ at }, i) => ({ at, dir: tip[Math.min(3, i + 1)].at.clone().sub(tip[Math.max(0, i - 1)].at).normalize(), side: v(), up: v(), t: i / 3 })), 6, .45);
  return { geometry: join(parts), leaf: k.build() };
}

export const GROVE_GROWTH: Record<string, GroveModelSpec> = {
  grovebanana: { label: 'Banana clump', variants: 4, size: [4.9, 4.4, 4.5], build: grovebanana },
  grovenipa: { label: 'Nipa palm', variants: 3, size: [6, 5, 6], build: grovenipa },
  groveareca: { label: 'Areca palm', variants: 2, size: [2.4, 10.8, 2.4], build: groveareca },
  grovecoconut: { label: 'Coconut palm', variants: 2, size: [7.3, 11.4, 7.2], build: grovecoconut },
  grovetaro: { label: 'Elephant ears', variants: 4, size: [2.2, 1.6, 2.3], build: grovetaro },
  grovefern: { label: 'Fern', variants: 4, size: [2, 1, 2], build: grovefern },
  grovereed: { label: 'Coarse grass', variants: 4, size: [2.6, 1.95, 2.5], build: grovereed },
  groveshoot: { label: 'Low plant', variants: 4, size: [0.8, 0.3, 0.8], build: groveshoot, castShadow: false },
  grovecreeper: { label: 'Creeper', variants: 3, size: [2.3, 0.25, 1.8], build: grovecreeper, castShadow: false },
  groverush: { label: 'Rushes in water', variants: 3, size: [2.4, 1.4, 1.3], build: groverush, castShadow: false },
  grovelily: { label: 'Water lilies, hyacinth', variants: 2, size: [1.9, .25, 1.8], build: grovelily, castShadow: false },
  grovelotus: { label: 'Lotus and hyacinth', variants: 2, size: [1.6, 1.05, 1.55], build: grovelotus, castShadow: false },
  grovesnarl: { label: 'Roots in a bank', variants: 4, size: [2.9, 1.1, 0.42], build: grovesnarl },
  groverock: { label: 'Boulder', variants: 3, size: [2.4, 1.55, 1.65], build: groverock },
  grovelitter: { label: 'Dead leaves', variants: 4, size: [1.5, 0.08, 1.4], build: grovelitter, castShadow: false },
  grovefrangipani: { label: 'Bare frangipani', variants: 1, size: [2.6, 2.5, 1.45], build: grovefrangipani },
  grovebough: { label: 'Fallen limb', variants: 2, size: [4.7, 0.58, 2], build: grovebough },
};
