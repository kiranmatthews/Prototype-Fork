import * as THREE from 'three';
import { Dice, INK, Kit, clamp, contact, join, lerp, noise3, smooth, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHAT GROWS LOW IN THE GROVE, and what it grows round: ferns, grass, night mushrooms, thorns, roots, boulders, the pale
// kerb stones along every safe edge and the leaves that fell. All of it is seen from above and from ten metres off, so each
// piece is a shape first and a colour second. Leaves are thin: what faces down is a plainer copy of what faces up.

type V = THREE.Vector3;
type P3 = readonly [number, number, number];
const v = (x = 0, y = 0, z = 0): V => new THREE.Vector3(x, y, z);
const ink = (c: string): THREE.Color => new THREE.Color(c);
const mix = (a: THREE.Color, b: THREE.Color, t: number): THREE.Color => new THREE.Color().lerpColors(a, b, clamp(t, 0, 1));
const UP = v(0, 1, 0), GOLDEN = 2.39996;

/** A corner of a thin thing: where it is, which way it is lit from, its colour, and how far the air moves it. */
interface Corner { p: V; n: V; c: THREE.Color; s?: number }
/** Loose triangles, every corner with its own normal, for leaves, caps and spots. */
class Skin {
  private readonly position: number[] = []; private readonly normal: number[] = []; private readonly color: number[] = []; private readonly stir: number[] = [];
  tri(a: Corner, b: Corner, c: Corner): this {
    for (const { p, n, c: k, s } of [a, b, c]) { this.position.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.color.push(k.r, k.g, k.b); this.stir.push(s ?? 0); }
    return this;
  }
  quad(a: Corner, b: Corner, c: Corner, d: Corner): this { return this.tri(a, b, c).tri(a, c, d); }
  build(sways = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (const [name, data] of [['position', this.position], ['normal', this.normal], ['color', this.color]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
    if (sways) g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.stir, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
/** Paints a finished solid over, by where each corner is and which way it faces. */
function dress(g: THREE.BufferGeometry, paint: (p: V, n: V, c: THREE.Color) => void): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), at = v(), to = v(), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { at.fromBufferAttribute(p, i); to.fromBufferAttribute(n, i); k.fromBufferAttribute(c, i); paint(at, to, k); c.setXYZ(i, k.r, k.g, k.b); }
  return g;
}

// ---- ferns and grass --------------------------------------------------------------------------------------------------

interface Frond { long: number; /** How steeply it leaves the ground, and how far it has bent over by its tip (radians). */ rise: number; droop: number; wide: number; cuts: number; /** Lightness. */ tone: number; /** Which way it swings aside. */ swing?: number }
const FERN = [ink('#16302c'), ink('#5a8451'), ink('#b3bd6d')] as const;
/** One frond: a bent rib, and on both sides of it a row of lobes cut in to the rib, each swept toward the tip. */
function frond(k: Skin, root: V, turn: number, o: Frond): void {
  const n = o.cuts, rib: V[] = [], over: V[] = [], across: V[] = [], p = root.clone();
  for (let i = 0; i <= n + 1; i++) {
    const s = i / n, a = turn + (o.swing ?? 0) * s * s, e = o.rise - o.droop * s ** 1.25, dir = v(Math.cos(a), 0, Math.sin(a));
    rib.push(p.clone()); across.push(v(-dir.z, 0, dir.x)); over.push(dir.clone().multiplyScalar(-Math.sin(e)).addScaledVector(UP, Math.cos(e)));
    p.addScaledVector(dir, Math.cos(e) * o.long / n).addScaledVector(UP, Math.sin(e) * o.long / n);
  }
  const wide = (s: number): number => o.wide * smooth(s / .42 + .1) * (1 - .9 * smooth((s - .36) / .74));
  /** So many cuts along it, and so far out to one side. */
  const at = (x: number, out: number, side: number): V => {
    const i = Math.min(n, Math.floor(x)), t = x - i;
    return rib[i].clone().lerp(rib[i + 1], t).addScaledVector(across[i], out * side).addScaledVector(over[i], -out * .32);
  };
  const corner = (x: number, w: number, out: number, side: number): Corner => {
    const s = Math.min(1, x / n), i = Math.min(n, Math.floor(x)), c = mix(FERN[0], FERN[1], smooth(s * 1.75 + out * .3 - .12)).lerp(FERN[2], clamp((.62 * smooth((s - .32) / .7) + .3 * smooth(s * 1.6)) * (.3 + .7 * out), 0, 1)).multiplyScalar(o.tone);
    return { p: at(x, w, side), c, s: .085 * s * s, n: over[i].clone().multiplyScalar(.8).addScaledVector(across[i], side * .6 * out).addScaledVector(UP, .5).normalize() };
  };
  for (const side of [1, -1]) for (let i = 0; i < n; i++) {
    const w = wide((i + .8) / n), a = corner(i, 0, 0, side), b = corner(i + 1, 0, 0, side), full = i > 0 && i < n - 3;
    const tip = i === n - 1 ? corner(i + .3, w * 1.4, 1, side) : corner(i + 1.34, w, 1, side), end = i === n - 1 ? corner(i + 1, 0, 1, side) : b;
    const run = full ? [a, corner(i + .5, w * .78, .7, side), tip, end] : [a, tip, end]; if (side < 0) run.reverse();
    for (let q = 1; q < run.length - 1; q++) k.tri(run[0], run[q], run[q + 1]);
  }
  // What is seen of it from below: a plain dark blade, a little narrower.
  const low = (x: number, half: number, side: number): Corner => {
    const i = Math.min(n, Math.floor(x)), s = x / n;
    return { p: at(x, half, side).addScaledVector(over[i], -.012), c: mix(FERN[0], FERN[1], .25 + s * 1.3).multiplyScalar(o.tone * .9), s: .085 * s * s, n: over[i].clone().negate().addScaledVector(UP, .7).normalize() };
  };
  const half = n * .46, end = n * .9, w = wide(.46) * .5;
  k.quad(low(0, .016, 1), low(0, .016, -1), low(half, w, -1), low(half, w, 1)); k.quad(low(half, w, 1), low(half, w, -1), low(end, wide(.9) * .5, -1), low(end, wide(.9) * .5, 1));
}
/** A young frond, still rolled up. */
function crosier(turn: number, high: number, curl: number, thick: number): THREE.BufferGeometry {
  const dir = v(Math.cos(turn), 0, Math.sin(turn)), rings = [{ at: v(0, -.12, 0), radius: thick * 1.1 }, { at: dir.clone().multiplyScalar(-high * .06).setY(high * .5), radius: thick * .95 }];
  const heart = dir.clone().multiplyScalar(high * .02 + curl).setY(high - curl);
  for (let i = 0; i < 5; i++) { const w = Math.PI - i * 1.12, r = curl * (1 - i * .15); rings.push({ at: heart.clone().addScaledVector(dir, Math.cos(w) * r).addScaledVector(UP, Math.sin(w) * r), radius: thick * (1 - i * .02) }); }
  return sweep(rings, 3, INK.fern, () => 1, (_p, t, _w, c) => { c.lerpColors(FERN[0], CURL, smooth(t * 1.7)); }).toNonIndexed();
}
const CURL = ink('#c2bf74');
function grovefern(variant: number): GroveModel {
  const which = variant % 4, dice = new Dice(0x51f3 + which * 977), k = new Skin(), curls: THREE.BufferGeometry[] = [];
  /** A ring of fronds; `over` skews it, longer on one side than on the other. */
  const ring = (n: number, from: number, o: Frond, over = 0): void => {
    for (let i = 0; i < n; i++) {
      const a = from + (i + dice.range(-.16, .16)) / n * Math.PI * 2, far = 1 + over * Math.cos(a - .9) + dice.range(-.09, .09);
      frond(k, v(Math.cos(a) * .03, -.05, Math.sin(a) * .03), a, { ...o, long: o.long * far, rise: o.rise + dice.range(-.1, .1), droop: o.droop + dice.range(-.12, .12), wide: o.wide * (.7 + .3 * far), tone: o.tone * dice.range(.9, 1.1), swing: dice.range(-.45, .45) });
    }
  };
  if (which === 0) { ring(5, .3, { long: 1.12, rise: 1.12, droop: 1.72, wide: .25, cuts: 8, tone: .86 }); ring(2, 1.1, { long: .92, rise: 1.42, droop: 1.3, wide: .2, cuts: 8, tone: 1.1 }); }
  else if (which === 1) ring(7, .1, { long: 1.2, rise: 1.2, droop: 1.82, wide: .28, cuts: 8, tone: .9 });
  else if (which === 2) ring(7, .5, { long: 1.36, rise: 1.5, droop: 1.45, wide: .2, cuts: 8, tone: .98 });
  else {
    ring(4, .95, { long: 1.02, rise: 1, droop: 1.6, wide: .26, cuts: 8, tone: .92 }, .22); ring(1, 4.1, { long: .5, rise: .8, droop: 1.3, wide: .17, cuts: 5, tone: 1.05 });
    curls.push(crosier(2.7, 1, .13, .045), crosier(5.9, .7, .1, .038));
  }
  // The dark heart they all come out of.
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, b = a + Math.PI * .4, foot = (w: number): Corner => ({ p: v(Math.cos(w) * .15, -.16, Math.sin(w) * .15), n: v(Math.cos(w), .6, Math.sin(w)).normalize(), c: FERN[0] }); k.tri({ p: v(0, .1, 0), n: UP, c: FERN[0] }, foot(b), foot(a)); }
  const g = k.build(true);
  return { geometry: curls.length ? stirred([g, ...curls], .05, 1) : g };
}
/** Puts leaves and rolled fronds together, and gives all of it its stir again: by how far a corner stands from the foot. */
function stirred(parts: THREE.BufferGeometry[], by: number, reach: number): THREE.BufferGeometry {
  const g = join(parts), p = g.getAttribute('position'), s = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) s[i] = by * Math.min(1.3, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) / reach) ** 2;
  g.setAttribute('aSway', new THREE.BufferAttribute(s, 1));
  return g;
}

const GRASS = [ink('#213a2a'), ink('#768a4c'), ink('#d6bd80')] as const;
/** One blade: broad at the foot, bent over once, drawn out to a point. Its back is one plain piece under the bend. */
function blade(k: Skin, root: V, turn: number, long: number, rise: number, droop: number, half: number, dry: number): void {
  const dir = v(Math.cos(turn), 0, Math.sin(turn)), side = v(-dir.z, 0, dir.x), mid = root.clone().addScaledVector(dir, Math.cos(rise) * long * .5).addScaledVector(UP, Math.sin(rise) * long * .5), tip = mid.clone().addScaledVector(dir, Math.cos(rise - droop) * long * .55).addScaledVector(UP, Math.sin(rise - droop) * long * .55);
  const n = (e: number): V => dir.clone().multiplyScalar(-Math.sin(e) * .6).addScaledVector(UP, Math.max(.15, Math.cos(e)) + .45).normalize(), reach = .075 * Math.min(1.3, long / .5), belly = mix(GRASS[1], GRASS[2], dry * .45), end = mix(GRASS[1], GRASS[2], dry);
  const a = (s: number): Corner => ({ p: root.clone().addScaledVector(side, s * half), n: n(rise), c: GRASS[0], s: 0 }), b = (s: number): Corner => ({ p: mid.clone().addScaledVector(side, s * half * .86), n: n(rise - droop * .5), c: belly, s: reach * .25 }), t: Corner = { p: tip, n: n(rise - droop), c: end, s: reach };
  k.quad(a(1), b(1), b(-1), a(-1)).tri(b(1), t, b(-1));
  const down = dir.clone().multiplyScalar(.7).addScaledVector(UP, .5).normalize(), under = (q: Corner, by: number): Corner => ({ ...q, n: down, c: mix(GRASS[0], q.c, by) });
  k.tri(under(a(1), 0), under(a(-1), 0), under(t, .75));
}
function grovegrass(variant: number): GroveModel {
  const which = variant % 4, dice = new Dice(0x7a21 + which * 1511), k = new Skin();
  const tuft = (n: number, x: number, z: number, o: { long: number; rise: number; droop: number; half: number; spread: number; dry: number; lean?: number; fan?: number }): void => {
    for (let i = 0; i < n; i++) {
      const w = i * GOLDEN + dice.range(-.3, .3), out = Math.sqrt((i + .3) / n), a = o.lean === undefined ? w : o.lean + Math.sin(w) * (o.fan ?? .9);
      blade(k, v(x + Math.cos(w) * out * o.spread, -.1, z + Math.sin(w) * out * o.spread), a, o.long * dice.range(.78, 1.15) * (1.1 - .25 * out), o.rise - out * .5 + dice.range(-.08, .08), o.droop * dice.range(.75, 1.2), o.half * dice.range(.85, 1.15), clamp(o.dry * dice.range(.3, 1.25), 0, 1));
    }
  };
  if (which === 0) tuft(22, 0, 0, { long: .66, rise: 1.56, droop: .95, half: .044, spread: .13, dry: .6 });
  else if (which === 1) tuft(22, .2, 0, { long: .84, rise: 1.44, droop: 1.12, half: .046, spread: .18, dry: .85, lean: Math.PI * .94, fan: .8 });
  else if (which === 2) { tuft(9, .02, 0, { long: .7, rise: 1.6, droop: .6, half: .038, spread: .09, dry: 1.1 }); tuft(13, 0, .02, { long: .5, rise: 1.36, droop: 1, half: .05, spread: .1, dry: .25 }); }
  else { tuft(12, -.23, .05, { long: .5, rise: 1.54, droop: 1.05, half: .044, spread: .12, dry: .3 }); tuft(10, .23, -.07, { long: .44, rise: 1.5, droop: 1.05, half: .042, spread: .1, dry: .95 }); }
  return { geometry: k.build(true) };
}

// ---- mushrooms --------------------------------------------------------------------------------------------------------

// (violet enough to stay violet under a blue moon)
const CAP = { crown: ink('#a582c8'), deep: ink('#66468c'), rim: ink('#c9bdee'), stem: ink('#eed6a8'), foot: ink('#80655a'), gill: ink('#ac9bdf'), gillDeep: ink('#6e5cae'), spot: ink('#cfc4ef') } as const;
/** Profiles of caps, from the crown out to the lip (across, up), in cap radii and cap heights. */
const PROFILES = {
  parasol: [[.44, .88], [.8, .54], [1, .08]], button: [[.5, .9], [.9, .5], [1, .02]], bell: [[.34, .8], [.66, .42], [1, 0]],
} as const;
interface Toadstool { foot: P3; /** Where the cap sits. */ top: P3; stem: number; r: number; dome: number; shape: keyof typeof PROFILES; /** Tilts the cap: toward which side, how far. */ tilt?: readonly [number, number]; sides: number; spots: number; seed: number }
function toadstool(k: Skin, glow: Skin, o: Toadstool): void {
  const n = o.sides, foot = v(...o.foot), top = v(...o.top), [way, much] = o.tilt ?? [0, 0];
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, v(Math.cos(way) * Math.sin(much), Math.cos(much), Math.sin(way) * Math.sin(much))), profile = PROFILES[o.shape];
  const wob = (w: number): number => 1 + .055 * noise3(Math.cos(w) * 1.3 + o.seed, Math.sin(w) * 1.3, o.seed * .7) + .03 * Math.cos(w * 3 + o.seed);
  const place = (r: number, y: number, w: number): V => v(Math.cos(w) * r * o.r * wob(w), y * o.dome, Math.sin(w) * r * o.r * wob(w)).applyQuaternion(turn).add(top);
  const lit = (out: number, w: number): V => v(Math.cos(w) * out, Math.sqrt(Math.max(.02, 1 - out * out)), Math.sin(w) * out).applyQuaternion(turn);
  const step = Math.PI * 2 / n, lip = Math.min(.5, .13 + .012 / o.dome), out = [.42, .72, .93];
  const shade = (i: number, w: number): THREE.Color => (i ? mix(CAP.crown, CAP.deep, i === 1 ? .55 : 1) : CAP.crown.clone()).multiplyScalar(1 + .1 * noise3(w * 2, i, o.seed));
  // (its own normals: smooth over the dome)
  const ring = (i: number, w: number): Corner => ({ p: place(profile[i][0], profile[i][1], w), n: lit(out[i], w), c: shade(i, w) });
  const crown: Corner = { p: place(0, 1, 0), n: lit(0, 0), c: CAP.crown.clone().multiplyScalar(1.12) };
  for (let j = 0; j < n; j++) {
    const a = j * step, b = a + step;
    k.tri(crown, ring(0, b), ring(0, a)); for (const i of [0, 1]) k.quad(ring(i, a), ring(i, b), ring(i + 1, b), ring(i + 1, a));
    // The lip and the gills behind it shine a little of themselves.
    const edge = (y: number, r: number, w: number, c: THREE.Color): Corner => ({ p: place(r, y, w), n: lit(1, w), c }), high = profile[2][1], g = j % 2 ? .82 : 1.08;
    glow.quad(edge(high, 1, a, CAP.rim), edge(high, 1, b, CAP.rim), edge(high - lip, .97, b, CAP.gill), edge(high - lip, .97, a, CAP.gill));
    glow.tri(edge(high - lip, .97, a, CAP.gill.clone().multiplyScalar(g)), edge(high - lip, .97, b, CAP.gill.clone().multiplyScalar(g)), edge(high + .2, 0, 0, CAP.gillDeep.clone().multiplyScalar(g)));
  }
  // Spots, laid on the dome: the greatest near the crown.
  const height = (r: number): number => { let r0 = 0, y0 = 1; for (const [r1, y1] of profile) { if (r <= r1) return lerp(y0, y1, (r - r0) / (r1 - r0)); r0 = r1; y0 = y1; } return y0; };
  for (let i = 0; i < o.spots; i++) {
    const w = i * GOLDEN + o.seed, x = i ? .36 + .4 * ((i * .618 + o.seed * .3) % 1) : o.shape === 'bell' ? .3 : .08, size = (i ? .15 : .2) * (1 - .3 * x) * (.85 + .3 * ((i * .37) % 1)), steep = 1 / Math.hypot(1, (height(x + .1) - height(Math.max(0, x - .1))) / .2 * o.dome / o.r);
    const rim = (q: number): Corner => {
      const a = q / 6 * Math.PI * 2 + i, along = x + Math.cos(a) * size * steep, aside = Math.sin(a) * size * .9, r = Math.min(.99, Math.hypot(along, aside)), to = w + Math.atan2(aside, along), up = lit(r * .9, to);
      return { p: place(r, height(r), to).addScaledVector(up, .007 + size * size * o.r * 1.1), n: up, c: CAP.spot };
    };
    for (let q = 1; q < 5; q++) glow.tri(rim(0), rim(q + 1), rim(q));
  }
  // The stem: fat at the foot, waisted, leaning into its cap.
  const m = n > 9 ? 6 : 5, rows = n > 10 ? 3 : 2, bend = v(foot.x, lerp(foot.y, top.y, .55), foot.z);
  const row = (i: number, w: number): Corner => {
    const t = i / rows, u = 1 - t, r = o.stem * (1.28 - 1.0 * t + .62 * t * t), c = mix(CAP.foot, CAP.stem, smooth(t * 1.6 + .1)).lerp(CAP.gill, .3 * smooth((t - .45) / .55));
    const at = foot.clone().multiplyScalar(u * u).addScaledVector(bend, 2 * u * t).addScaledVector(top, t * t), d = v(Math.cos(w), .12, Math.sin(w));
    return { p: at.add(v(Math.cos(w) * r, i === rows ? o.dome * .16 : 0, Math.sin(w) * r)), n: d.normalize(), c };
  };
  for (let i = 0; i < rows; i++) for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2, b = (j + 1) / m * Math.PI * 2; k.quad(row(i, a), row(i + 1, a), row(i + 1, b), row(i, b)); }
}
const FAMILIES: readonly (readonly Toadstool[])[] = [
  // A parent and its young.
  [{ foot: [-.08, -.12, -.05], top: [-.02, .82, -.08], stem: .13, r: .52, dome: .34, shape: 'parasol', tilt: [1.2, .16], sides: 13, spots: 6, seed: 1 },
    { foot: [.3, -.1, .16], top: [.52, .42, .26], stem: .09, r: .31, dome: .24, shape: 'parasol', tilt: [.3, .34], sides: 10, spots: 4, seed: 2.3 },
    { foot: [-.3, -.1, .2], top: [-.46, .27, .32], stem: .07, r: .2, dome: .19, shape: 'button', tilt: [2.5, .4], sides: 9, spots: 3, seed: 3.1 }],
  // Tall bells that lean apart.
  [{ foot: [.06, -.12, 0], top: [.2, 1.02, -.06], stem: .1, r: .35, dome: .44, shape: 'bell', tilt: [.2, .22], sides: 11, spots: 5, seed: 4.4 },
    { foot: [-.1, -.12, .06], top: [-.32, .68, .1], stem: .09, r: .3, dome: .38, shape: 'bell', tilt: [2.9, .34], sides: 10, spots: 4, seed: 5.2 },
    { foot: [.12, -.1, .2], top: [.2, .4, .36], stem: .07, r: .21, dome: .26, shape: 'bell', tilt: [1.3, .3], sides: 9, spots: 3, seed: 6.6 }],
  // Fat buttons, shoulder to shoulder.
  [{ foot: [0, -.12, -.12], top: [.02, .4, -.14], stem: .2, r: .42, dome: .42, shape: 'button', tilt: [4.4, .1], sides: 13, spots: 6, seed: 7.7 },
    { foot: [.42, -.12, .08], top: [.5, .24, .12], stem: .14, r: .29, dome: .3, shape: 'button', tilt: [.4, .24], sides: 10, spots: 4, seed: 8.1 },
    { foot: [-.36, -.12, .12], top: [-.42, .2, .18], stem: .13, r: .26, dome: .27, shape: 'button', tilt: [2.6, .24], sides: 10, spots: 3, seed: 9.9 }],
  // One great table, thrown back so that what is under it is seen, and two in its light.
  [{ foot: [-.1, -.12, .1], top: [-.16, .74, -.2], stem: .15, r: .66, dome: .24, shape: 'parasol', tilt: [4.5, .62], sides: 14, spots: 4, seed: 10.5 },
    { foot: [.42, -.1, .22], top: [.56, .34, .26], stem: .08, r: .26, dome: .22, shape: 'parasol', tilt: [.8, .3], sides: 10, spots: 4, seed: 11.3 },
    { foot: [-.42, -.1, .36], top: [-.5, .2, .44], stem: .06, r: .17, dome: .16, shape: 'button', tilt: [2.1, .3], sides: 9, spots: 3, seed: 12.8 }],
];
function grovecaps(variant: number): GroveModel {
  const k = new Skin(), glow = new Skin(); for (const one of FAMILIES[variant % 4]) toadstool(k, glow, one);
  return { geometry: k.build(), glow: glow.build() };
}

// ---- thorns -----------------------------------------------------------------------------------------------------------

/** A limb through some points: how many rings, how many sides, how thick. */
function limb(points: readonly P3[], rings: number, sides: number, radius: (t: number) => number, color: THREE.ColorRepresentation, lobe?: (t: number, w: number) => number, paint?: (p: V, t: number, w: number, c: THREE.Color) => void): { g: THREE.BufferGeometry; line: THREE.CatmullRomCurve3 } {
  const line = new THREE.CatmullRomCurve3(points.map(p => v(...p)), false, 'centripetal'), run = [];
  for (let i = 0; i < rings; i++) { const t = i / (rings - 1); run.push({ at: line.getPointAt(t), radius: radius(t) }); }
  return { g: sweep(run, sides, color, lobe, paint), line };
}
const THORN = { runner: ink('#543c44'), shade: ink('#1f1722'), light: ink('#94767a'), tip: ink('#ffe5b4'), leaf: ink('#3d3148'), leafTip: ink('#7d8a5c') } as const;
/** One thorn: three sides, thick at the foot, hooked back along the runner. */
function thorn(k: Skin, at: V, out: V, back: V, long: number, thick: number): void {
  const side = out.clone().cross(back).normalize(), rows = [0, .42].map(h => {
    const c = at.clone().addScaledVector(out, h * long).addScaledVector(back, h * h * long * .5), r = thick * (1 - h * 1.05);
    return [0, 1, 2].map(j => { const w = j / 3 * Math.PI * 2; return c.clone().addScaledVector(back, Math.cos(w) * r * 1.4).addScaledVector(side, Math.sin(w) * r); });
  }), tip = at.clone().addScaledVector(out, long * .9).addScaledVector(back, long * .6), e = v(), f = v();
  const face = (a: V, b: V, c: V, ka: number, kb: number, kc: number): void => {
    e.subVectors(b, a); f.subVectors(c, a); const n = e.clone().cross(f).normalize(), paint = (h: number): THREE.Color => mix(THORN.light, THORN.tip, h);
    k.tri({ p: a, n, c: paint(ka) }, { p: b, n, c: paint(kb) }, { p: c, n, c: paint(kc) });
  };
  for (let j = 0; j < 3; j++) { const q = (j + 1) % 3, [a, b, c, d] = [rows[0][j], rows[0][q], rows[1][q], rows[1][j]]; face(a, c, b, 0, .8, 0); face(a, d, c, 0, .8, .8); face(d, tip, c, .8, 1, .8); }
}
/** A broad leaf folded along its rib, seen from both sides. */
function leaf(k: Skin, at: V, dir: V, long: number, half: number, foot: THREE.Color, end: THREE.Color): void {
  const side = v(-dir.z, 0, dir.x).normalize(), over = dir.clone().cross(side).normalize(); if (over.y < 0) { over.negate(); side.negate(); }
  const mid = at.clone().addScaledVector(dir, long * .5).addScaledVector(over, half * .2), tip = at.clone().addScaledVector(dir, long).addScaledVector(over, -long * .3);
  for (const s of [1, -1]) {
    const edge = at.clone().addScaledVector(dir, long * .4).addScaledVector(side, s * half).addScaledVector(over, -half * .3), n = over.clone().addScaledVector(side, s * .4).normalize(), back = n.clone().negate().addScaledVector(UP, .6).normalize();
    const c = (p: V, t: number): Corner => ({ p, n, c: mix(foot, end, t) }), dim = (q: Corner): Corner => ({ p: q.p, n: back, c: q.c.clone().multiplyScalar(.7) }), [a, b, t, q] = [c(at, 0), c(mid, .3), c(tip, 1), c(edge, .6)];
    // (`side` lies to the right of `dir` seen from above, or to its left: the first of these finds out which)
    const face = v().subVectors(mid, at).cross(v().subVectors(edge, at)).dot(over) > 0 ? (x: Corner, y: Corner, z: Corner) => k.tri(x, y, z) : (x: Corner, y: Corner, z: Corner) => k.tri(x, z, y);
    face(a, b, q); face(b, t, q); face(dim(a), dim(q), dim(t));
  }
}
interface Runner { path: readonly P3[]; from: number; to: number; rings: number; thorns: number }
/** A runner that rolls along the bank in loops, through the ground at the foot of each. */
const coil = (x0: number, x1: number, turns: number, r: number, deep: number, z: number, start: number): P3[] => Array.from({ length: Math.round(turns * 6) + 1 }, (_, i) => {
  const t = i / Math.round(turns * 6), w = start + t * turns * Math.PI * 2, big = r * (1 + .16 * Math.sin(t * 9 + z));
  return [lerp(x0, x1, t) + Math.sin(w) * big * .92, r * .72 - Math.cos(w) * big, z + deep * Math.sin(w * .5 + .4)];
});
const BRAMBLES: readonly (readonly Runner[])[] = [
  // Loops rolling along the bank, and runners thrown through them.
  [{ path: coil(-1.35, 1.3, 3.1, .7, .3, 0, -.35), from: .145, to: .1, rings: 31, thorns: 23 },
    { path: [[-1.95, -.3, .42], [-1.55, .55, .52], [-.85, .72, .44], [-.1, .3, .52], [.55, .62, .46], [1.2, 1.02, .1], [1.8, .7, -.2], [2, -.3, -.25]], from: .12, to: .08, rings: 13, thorns: 12 },
    { path: [[-1.0, -.3, -.5], [-.6, .72, -.42], [.1, .98, -.2], [.75, .6, -.4], [1.05, -.3, -.5]], from: .1, to: .08, rings: 8, thorns: 6 }],
  // A great wave of a runner with a knot under it.
  [{ path: [[-1.3, -.3, .2], [-1.36, .5, .22], [-1.0, 1.2, .05], [-.25, 1.52, -.15], [.42, 1.22, -.22], [.66, .7, -.05], [1.0, .5, .15], [1.36, .74, .2], [1.62, .3, .1], [1.66, -.3, .05]], from: .175, to: .09, rings: 20, thorns: 17 },
    { path: [[-.7, -.3, -.45], [-.52, .66, -.36], [.1, 1.06, .05], [.62, .7, .4], [.72, -.3, .55]], from: .125, to: .09, rings: 10, thorns: 8 },
    { path: [[1.35, -.3, -.45], [.9, .5, -.42], [.2, .7, -.3], [-.7, .8, -.02], [-1.5, .42, -.1], [-1.7, -.3, -.15]], from: .11, to: .08, rings: 10, thorns: 8 },
    { path: [[-.95, -.3, .5], [-.5, .36, .55], [.15, .4, .42], [1.1, .3, .5], [1.35, -.3, .55]], from: .1, to: .08, rings: 9, thorns: 7 }],
  // A long low one, creeping.
  [{ path: [[-2.2, -.3, .1], [-1.95, .4, .05], [-1.3, .74, -.1], [-.78, .2, -.14], [-.3, -.12, -.05], [.12, .4, .06], [.72, .8, .1], [1.2, .34, .02], [1.55, .1, -.1], [1.9, .42, -.14], [2.2, -.3, -.12]], from: .155, to: .095, rings: 21, thorns: 16 },
    { path: [[-1.7, -.3, .5], [-1.25, .42, .42], [-.6, .74, .2], [.05, .5, -.2], [.35, -.3, -.42]], from: .115, to: .085, rings: 10, thorns: 8 },
    { path: [[-.35, -.3, .55], [.25, .32, .5], [1.0, .5, .42], [1.65, .82, .18], [2.05, .3, .22], [2.12, -.3, .3]], from: .115, to: .08, rings: 11, thorns: 9 },
    { path: [[-1.95, -.3, -.42], [-1.3, .3, -.4], [-.5, .5, -.42], [.4, .24, -.5], [.75, -.3, -.5]], from: .1, to: .075, rings: 9, thorns: 7 }],
  // A claw: runners that rear up and reach over for whoever comes near.
  [{ path: [[-1.0, -.3, -.3], [-1.3, .6, -.42], [-1.12, 1.26, -.3], [-.62, 1.52, .1], [-.12, 1.36, .5], [.1, 1.05, .82]], from: .185, to: .035, rings: 12, thorns: 10 },
    { path: [[.12, -.3, -.45], [-.1, .66, -.52], [.02, 1.12, -.34], [.4, 1.26, .06], [.86, 1.1, .42], [1.06, .8, .7]], from: .165, to: .035, rings: 12, thorns: 9 },
    { path: [[1.0, -.3, -.3], [1.42, .36, -.42], [1.62, .8, -.2], [1.66, .96, .24], [1.5, .76, .62]], from: .135, to: .03, rings: 10, thorns: 7 },
    { path: [[-1.45, -.3, .35], [-.95, .36, .3], [-.3, .52, .02], [.4, .3, .16], [1.0, .46, .3], [1.5, -.3, .3]], from: .12, to: .09, rings: 11, thorns: 9 },
    { path: [[-.75, -.3, .55], [-.2, .3, .5], [.5, .4, -.1], [.85, -.3, -.4]], from: .1, to: .08, rings: 7, thorns: 4 }],
];
function grovebramble(variant: number): GroveModel {
  const which = variant % 4, dice = new Dice(0x3c6e + which * 2203), parts: THREE.BufferGeometry[] = [], k = new Skin(), t0 = v(), n1 = v(), n2 = v();
  BRAMBLES[which].forEach((o, q) => {
    const thick = (t: number): number => lerp(o.from, o.to, t) * (1 + .1 * Math.sin(t * o.rings * 1.7 + q)), { g, line } = limb(o.path, o.rings, 5, thick, THORN.runner);
    parts.push(dress(g, (p, n, c) => { c.lerp(THORN.light, .7 * smooth((n.y - .05) / .9)).lerp(THORN.shade, .85 * smooth(.25 - n.y * .75)).multiplyScalar(1 + .12 * noise3(p.x * 3, p.y * 3, p.z * 3 + q)); contact(c, p.y, .5, .5); }));
    for (let i = 0; i < o.thorns; i++) {
      const t = lerp(.05, .95, (i + .5 + dice.range(-.2, .2)) / o.thorns), at = line.getPointAt(t); if (at.y < .08) continue;
      line.getTangentAt(t, t0); n1.copy(UP).addScaledVector(t0, -t0.y); if (n1.lengthSq() < .04) n1.set(0, 0, 1); n1.normalize(); n2.crossVectors(t0, n1);
      // (they stand to the left, up, to the right, and up again)
      const a = [-1.15, .1, 1.15, -.1][i % 4] + dice.range(-.3, .3), out = n1.clone().multiplyScalar(Math.cos(a)).addScaledVector(n2, Math.sin(a)), r = thick(t);
      thorn(k, at.addScaledVector(out, r * .6), out, t0.clone().multiplyScalar(i % 3 ? 1 : -1), .15 + r * 1.5 + dice.range(-.02, .06), Math.min(.09, r * .74));
    }
    for (let i = 0; i < 2; i++) {
      const t = lerp(.3, .78, i) + dice.range(-.08, .08), at = line.getPointAt(t), a = dice.range(0, 6.28); if (at.y < .25) continue;
      leaf(k, at.setY(at.y + thick(t) * .5), v(Math.cos(a), .25, Math.sin(a)).normalize(), dice.range(.3, .4), dice.range(.12, .15), THORN.leaf, THORN.leafTip);
    }
  });
  return { geometry: join([...parts, k.build()]) };
}

// ---- roots ------------------------------------------------------------------------------------------------------------

const ROOT = { bark: ink('#86685e'), dark: ink('#2c2129'), pale: ink('#c09f88'), moss: ink('#7c914e'), mossLow: ink('#3f5f45') } as const;
interface Root {
  path: readonly P3[]; from: number; to: number; rings: number; sides: number;
  /** Where it is knuckled, and how thick each knuckle stands out. */
  knots?: readonly (readonly [number, number])[];
  /** It grows out of the first one, so far along it; `back` when it leaves toward that one's foot. */
  off?: number; back?: boolean;
}
/** A root and what branches off it. Every second line of it stands proud, so it has ridges from end to end. */
function roots(all: readonly Root[], seed: number): THREE.BufferGeometry {
  let trunk: THREE.CatmullRomCurve3 | null = null; const parts: THREE.BufferGeometry[] = [];
  all.forEach((o, q) => {
    const away = o.back ? -.05 : .05, stem = o.off === undefined || !trunk ? [] : [trunk.getPointAt(clamp(o.off - away, 0, 1)), trunk.getPointAt(clamp(o.off + away, 0, 1))].map((p): P3 => [p.x, p.y - .06, p.z]), way = seed + q * 2.3;
    const { g, line } = limb([...stem, ...o.path], o.rings, o.sides, t => {
      let r = lerp(o.from, o.to, t ** (stem.length ? .62 : .8)) * (stem.length ? lerp(.36, 1, smooth(t / .26)) : 1) * (1 + .13 * noise3(t * o.rings * .55 + way, way)); for (const [at, by] of o.knots ?? []) r *= 1 + by * Math.exp(-(((t - at) / .06) ** 2));
      return r;
    }, ROOT.bark, (_t, w) => 1 + .17 * Math.cos(w * o.sides / 2), (_p, _t, w, c) => { if (Math.cos(w * o.sides / 2) > 0) c.lerp(ROOT.pale, .45); else c.lerp(ROOT.dark, .6); });
    trunk ??= line; parts.push(g);
  });
  return dress(join(parts), (p, n, c) => {
    const rough = noise3(p.x * 1.5 + seed, p.y * 1.5, p.z * 1.5), grain = noise3(p.x * 4.5, p.y * 4.5 + seed, p.z * 4.5);
    c.multiplyScalar(1 + .14 * grain).lerp(ROOT.pale, .35 * smooth(rough * 1.5)).lerp(ROOT.dark, .8 * smooth(.3 - n.y * 1.1));
    c.lerp(mix(ROOT.mossLow, ROOT.moss, .5 + .5 * grain + .5 * (n.y - .7)), .95 * smooth((n.y - .5 + rough * .5) / .26)); contact(c, p.y, .5, .55);
  });
}
const ROOTS: readonly (readonly Root[])[] = [
  // An arch a man could walk under.
  [{ path: [[-2.45, -.4, .1], [-2.2, .45, .16], [-1.72, 1.22, .02], [-.95, 1.5, -.16], [-.2, 1.78, -.08], [.6, 1.52, .08], [1.15, .92, .02], [1.75, .6, .16], [2.2, .1, .22], [2.5, -.35, .3]], from: .46, to: .15, rings: 16, sides: 10, knots: [[.36, .24], [.64, .3]] },
    { off: .2, back: true, path: [[-1.72, .4, .72], [-1.3, .1, 1.1], [-1.0, -.3, 1.3]], from: .36, to: .07, rings: 8, sides: 6 },
    { off: .17, back: true, path: [[-2.5, .26, -.45], [-2.7, -.3, -.8]], from: .36, to: .08, rings: 6, sides: 6 },
    { off: .5, path: [[.52, 1.36, .5], [.78, .72, .74], [1.18, .28, .92], [1.35, -.3, 1.15]], from: .28, to: .07, rings: 9, sides: 6, knots: [[.52, .3]] },
    { off: .72, path: [[1.75, .74, -.42], [2.15, .22, -.66], [2.35, -.3, -.8]], from: .23, to: .06, rings: 7, sides: 6 }],
  // A great one that comes down the bank and opens into toes.
  [{ path: [[.15, -.45, -2.0], [.1, .55, -1.72], [-.08, .98, -1.05], [.06, .84, -.3], [-.12, .4, .34], [-.42, .3, .95], [-.38, .06, 1.5], [-.62, -.35, 1.95]], from: .5, to: .12, rings: 15, sides: 10, knots: [[.38, .14], [.7, .3]] },
    { off: .34, path: [[.72, .7, -.22], [1.15, .28, .12], [1.72, .3, .42], [2.1, -.3, .85]], from: .4, to: .08, rings: 9, sides: 6, knots: [[.62, .3]] },
    { off: .3, path: [[-.78, .78, -.45], [-1.22, .34, -.2], [-1.8, .3, .1], [-2.25, -.3, .3]], from: .4, to: .08, rings: 9, sides: 6, knots: [[.62, .3]] },
    { off: .48, path: [[.5, .44, .62], [.72, .1, 1.2], [1.05, -.3, 1.6]], from: .32, to: .07, rings: 8, sides: 6 }],
  // A long one that goes in and out of the ground like something swimming.
  [{ path: [[-3.45, -.5, .15], [-3.05, .4, .1], [-2.4, 1.02, -.05], [-1.75, .62, -.14], [-1.3, -.22, -.05], [-.75, .2, .12], [-.1, .74, .2], [.55, .36, .1], [.98, -.2, 0], [1.5, .22, -.12], [2.0, .46, -.16], [2.6, .14, -.05], [3.35, -.3, .12]], from: .44, to: .1, rings: 25, sides: 8, knots: [[.17, .16], [.49, .24], [.78, .3]] },
    { off: .15, back: true, path: [[-2.55, .34, .62], [-2.1, .06, .95], [-1.9, -.3, 1.15]], from: .36, to: .07, rings: 7, sides: 6 },
    { off: .5, path: [[.42, .34, -.4], [.72, .02, -.7], [.85, -.3, -.85]], from: .25, to: .06, rings: 6, sides: 6 }],
  // A hand that has hold of the ground.
  [{ path: [[.25, -.45, -2.1], [.16, .4, -1.85], [.04, .94, -1.25], [0, 1.02, -.6], [-.03, 1.2, .05], [-.08, 1.14, .62], [-.1, .56, 1.06], [-.14, -.34, 1.16]], from: .46, to: .1, rings: 15, sides: 8, knots: [[.36, .2], [.7, .34]] },
    ...([[-1.72, -.4, .8, .27, .26], [-1.0, .72, 1.08, .28, .36], [.86, .86, 1.06, .27, .38], [1.66, -.12, .78, .24, .28]] as const).map(([x, z, h, r, off]): Root => ({
      off, path: [[x * .5, h * .96, lerp(-.8, z, .45)], [x * .78, h, lerp(-.7, z, .74)], [x * .97, h * .48, lerp(-.7, z, .97)], [x, -.34, z + .03]], from: r * 1.2, to: r * .3, rings: 9, sides: 6, knots: [[.6, .42]] }))],
  // Two that have wrung each other's necks.
  [...[0, Math.PI].map((turn): Root => ({ path: Array.from({ length: 13 }, (_, i): P3 => { const t = i / 12, w = turn + t * Math.PI * 3.4, near = Math.sin(Math.PI * t) ** .5, r = lerp(.62, .21, near), dip = Math.min(1, t * 1.02); return [lerp(-2.3, 2.3, t), -.5 + 1.42 * Math.sin(Math.PI * dip) ** .7 + Math.sin(w) * r * near, Math.cos(w) * r]; }), from: turn ? .23 : .29, to: turn ? .15 : .12, rings: 18, sides: 8, knots: turn ? [[.62, .25]] : [[.36, .22]] }))],
];
function groveroot(variant: number): GroveModel { const which = variant % 5; return { geometry: roots(ROOTS[which], which * 5.1 + 1) }; }

// ---- stones -----------------------------------------------------------------------------------------------------------

interface Plane { n: V; h: number }
/** Planes round a stone of these half axes: `sides` of them round about, tilted up by about `tilt`, then `tops`, and one `low` under its middle. */
function planesOf(dice: Dice, axes: P3, rows: readonly (readonly [number, number])[], tops: readonly P3[], low: number, close = .88): Plane[] {
  const reach = (n: V): number => Math.hypot(n.x * axes[0], n.y * axes[1], n.z * axes[2]), out: Plane[] = [];
  for (const [sides, tilt] of rows) {
    const from = dice.range(0, 6.28);
    for (let i = 0; i < sides; i++) { const w = from + (i + dice.range(-.26, .26)) / sides * Math.PI * 2, e = tilt + dice.range(-.16, .16), n = v(Math.cos(w) * Math.cos(e), Math.sin(e), Math.sin(w) * Math.cos(e)); out.push({ n, h: reach(n) * dice.range(close - .07, close + .07) }); }
  }
  for (const t of tops) { const n = v(...t).normalize(); out.push({ n, h: reach(n) * close }); }
  out.push({ n: v(0, -1, 0), h: low });
  return out;
}
/** A boulder: what is left between those planes, every edge cut off by about `bevel` metres and turned softly into its
 * neighbours, every side a little hollow or full. The paint is told which side it is on, and whether at its worn edge. */
function chiselled(planes: readonly Plane[], bevel: number, seed: number, paint: (p: V, n: V, edge: number, side: number, c: THREE.Color) => void, place = new THREE.Matrix4()): THREE.BufferGeometry {
  const tips: { p: V; on: number[] }[] = [], n = planes.length, a = v(), b = v(), k = new Skin();
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let q = j + 1; q < n; q++) {
    const [A, B, C] = [planes[i], planes[j], planes[q]], det = A.n.dot(a.crossVectors(B.n, C.n)); if (Math.abs(det) < 1e-4) continue;
    const p = a.clone().multiplyScalar(A.h).addScaledVector(b.crossVectors(C.n, A.n), B.h).addScaledVector(b.crossVectors(A.n, B.n), C.h).divideScalar(det);
    if (planes.every(({ n: m, h }, x) => x === i || x === j || x === q || m.dot(p) <= h)) tips.push({ p, on: [i, j, q] });
  }
  const corner = new Map<number, Corner>(), key = (side: number, tip: number): number => side * 1000 + tip, done = (p: V, m: V, edge: number, side: number): Corner => {
    const c = new THREE.Color(1, 1, 1), at = p.clone().applyMatrix4(place), to = m.clone().transformDirection(place); paint(at, to, edge, side, c); return { p: at, n: to, c };
  };
  const rims = planes.map((plane, side) => {
    const on = tips.map((_, i) => i).filter(i => tips[i].on.includes(side)); if (on.length < 3) return [];
    const mid = v(); for (const i of on) mid.addScaledVector(tips[i].p, 1 / on.length);
    const e = Math.abs(plane.n.y) > .9 ? v(1, 0, 0) : v(0, 1, 0), x = e.cross(plane.n).normalize(), y = plane.n.clone().cross(x), turn = (i: number): number => Math.atan2(a.subVectors(tips[i].p, mid).dot(y), a.dot(x));
    on.sort((i, j) => turn(i) - turn(j));
    for (const i of on) {
      const far = tips[i].p.distanceTo(mid), p = tips[i].p.clone().lerp(mid, Math.min(.42, bevel / far)), all = tips[i].on.reduce((sum, q) => sum.add(planes[q].n), v()).normalize();
      corner.set(key(side, i), done(p, plane.n.clone().lerp(all, .22).normalize(), 1, side));
    }
    const heart = done(mid.addScaledVector(plane.n, bevel * .5 * noise3(side * 3.7 + seed, seed)), plane.n, 0, side);
    on.forEach((i, q) => k.tri(heart, corner.get(key(side, i))!, corner.get(key(side, on[(q + 1) % on.length]))!));
    return on;
  });
  rims.forEach((on, side) => on.forEach((i, q) => {
    const j = on[(q + 1) % on.length], other = tips[i].on.find(x => x !== side && tips[j].on.includes(x)); if (other === undefined || other < side) return;
    const [w, x, y, z] = [corner.get(key(side, i)), corner.get(key(other, i)), corner.get(key(other, j)), corner.get(key(side, j))]; if (w && x && y && z) k.quad(w, x, y, z);
  }));
  tips.forEach(({ on }, i) => {
    const [x, y, z] = on.map(side => corner.get(key(side, i))); if (!x || !y || !z) return;
    const out = a.subVectors(y.p, x.p).cross(b.subVectors(z.p, x.p)).dot(v().add(x.n).add(y.n).add(z.n)) > 0; if (out) k.tri(x, y, z); else k.tri(x, z, y);
  });
  return k.build();
}
const ROCK = { face: ink('#837d7c'), light: ink('#c2b8ab'), damp: ink('#2e2f3a'), moss: ink('#768c4c'), mossLow: ink('#3b5a42'), fresh: ink('#b3a596') } as const;
/** Grey, paler where it is worn, wet and dark at the foot, and moss on whatever faces the sky. */
const rocky = (seed: number) => (p: V, n: V, edge: number, side: number, c: THREE.Color): void => {
  const broad = noise3(p.x * .8 + seed, p.y * .8, p.z * .8), own = noise3(side * 5.3 + seed, 1.7);
  c.copy(ROCK.face).multiplyScalar(1 + .14 * own + .1 * broad).lerp(ROCK.light, edge * (.16 + .3 * smooth(n.y * .8 + .3))).lerp(ROCK.damp, .85 * (1 - smooth((p.y + .08 - .12 * broad) / .62)));
  c.lerp(mix(ROCK.mossLow, ROCK.moss, .35 + .5 * edge + .5 * broad), smooth((n.y - .58 + broad * .5) / .2));
};
function groverock(variant: number): GroveModel {
  const which = variant % 5, dice = new Dice(0x1b87 + which * 3301), parts: THREE.BufferGeometry[] = [];
  const rock = (axes: P3, at: P3, bevel: number, rows: readonly (readonly [number, number])[], tops: readonly P3[], lean = 0): void => {
    const seed = which * 9 + parts.length * 3.3, place = new THREE.Matrix4().makeRotationZ(lean).setPosition(...at); parts.push(chiselled(planesOf(dice, axes, rows, tops, at[1] + .36), bevel, seed, rocky(seed), place));
  };
  if (which === 0) { rock([1.2, .95, .98], [-.1, .45, -.05], .15, [[7, .02], [5, .72]], [[.25, 1, .2], [-.4, 1, -.1]]); rock([.46, .36, .42], [1.1, .16, .62], .09, [[5, .1]], [[.15, 1, .2], [-.6, 1, 0]]); }
  else if (which === 1) { rock([1.35, .5, 1.0], [0, .17, 0], .13, [[8, -.04], [7, .8]], [[.05, 1, .06]]); rock([.4, .3, .36], [-1.25, .1, .72], .08, [[5, .15]], [[.1, 1, .1]]); }
  else if (which === 2) {
    // One stone once: both halves are cut from the same planes, and have fallen a little apart.
    const axes: P3 = [1.12, 1.05, .95], whole = planesOf(dice, axes, [[7, .02], [4, .72]], [[.3, 1, .15], [-.35, 1, .1]], .8);
    for (const s of [-1, 1]) {
      const paint = rocky(which * 9 + s), cut = whole.length, place = new THREE.Matrix4().makeRotationZ(-s * .16).setPosition(s * .26, s > 0 ? .36 : .46, s * .05);
      parts.push(chiselled([...whole, { n: v(-s, .1 * s, .16 * s).normalize(), h: .02 }], .11, s + 4, (p, n, edge, side, c) => { paint(p, n, edge, side, c); if (side === cut) c.lerp(ROCK.fresh, .6 * smooth((p.y - .1) / .5)); }, place));
    }
  } else if (which === 3) { rock([.86, 1.9, .72], [-.1, .75, 0], .15, [[7, .1], [4, .42]], [[.5, 1, .3], [-.8, 1, .1]], -.22); rock([.42, .34, .4], [-.85, .12, .5], .09, [[5, .1]], [[-.1, 1, .2]]); }
  else { rock([.62, .55, .56], [-.32, .24, -.08], .1, [[6, .04], [4, .7]], [[.2, 1, .15]]); rock([.42, .36, .4], [.46, .15, .2], .08, [[5, .1]], [[-.25, 1, .2], [.5, 1, 0]]); rock([.22, .2, .22], [.02, .08, .62], .05, [[5, .15]], [[0, 1, .1]]); }
  return { geometry: join(parts) };
}

/** A pebble: the room between some planes with its edges worn all the way round. The normals are the shape's own. */
function pebble(axes: P3, middle: P3, planes: readonly Plane[], worn: number, paint: (p: V, n: V, c: THREE.Color) => void): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 1), at = g.getAttribute('position'), to = g.getAttribute('normal'), color = new Float32Array(at.count * 3), d = v(), n = v(), c = new THREE.Color(); g.deleteAttribute('uv');
  for (let i = 0; i < at.count; i++) {
    d.fromBufferAttribute(at, i).multiply(v(...axes)); let sum = 0; n.set(0, 0, 0);
    for (const plane of planes) { const x = d.dot(plane.n) / plane.h; if (x <= 0) continue; const w = x ** worn; sum += w; n.addScaledVector(plane.n, w / x / plane.h); }
    d.multiplyScalar(sum ** (-1 / worn)).add(v(...middle)); n.normalize(); paint(d, n, c); at.setXYZ(i, d.x, d.y, d.z); to.setXYZ(i, n.x, n.y, n.z); c.toArray(color, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
const KERB = { face: ink('#e0d0aa'), top: ink('#f6e9c9'), foot: ink('#97896f'), damp: ink('#b9b48f') } as const;
function grovestone(variant: number): GroveModel {
  const which = variant % 6, dice = new Dice(0x2e41 + which * 1433), tone = [1, .97, 1.02, .95, 1, .98][which];
  const [axes, middle, sides, tilt, top, worn] = ([
    [[.29, .2, .21], [0, .1, 0], 6, .3, [.1, 1, .1], 6], [[.19, .18, .18], [0, .1, 0], 6, .4, [-.1, 1, .15], 5], [[.34, .15, .26], [0, .075, 0], 7, .25, [.03, 1, .06], 6.5],
    [[.2, .27, .19], [0, .15, 0], 5, .3, [.3, 1, .1], 6], [[.27, .22, .2], [0, .09, 0], 5, .16, [.55, 1, .2], 9], [[.25, .17, .25], [0, .09, 0], 5, .42, [0, 1, -.12], 5],
  ] as const)[which];
  return { geometry: pebble(axes, middle, planesOf(dice, axes, [[sides, tilt], [5, -.62]], [top], axes[1], .92), worn, (p, n, c) => {
    const mottle = noise3(p.x * 6 + which * 3, p.y * 6, p.z * 6);
    c.copy(KERB.face).lerp(KERB.top, .85 * smooth(n.y * 1.1)).lerp(KERB.damp, .22 * smooth(mottle * 1.6)).lerp(KERB.foot, .7 * (1 - smooth((p.y + .01) / .11))).multiplyScalar(tone * (1 + .04 * mottle));
  }) };
}

// ---- fallen leaves ----------------------------------------------------------------------------------------------------

const FALLEN = ['#7b626f', '#856d5b', '#8f7a5a', '#6f5c58', '#84656f', '#9a855f'].map(ink);
function groveleaves(variant: number): GroveModel {
  const which = variant % 3, dice = new Dice(0x4d0f + which * 911), k = new Skin(), n = 30, [wide, deep] = ([[.98, .74], [.68, .66], [1.36, .6]] as const)[which];
  for (let i = 0; i < n; i++) {
    const w = i * GOLDEN + dice.range(-.5, .5), out = ((i + .5) / n) ** .68, a = dice.range(0, 6.28), long = dice.range(.17, .3) * (1.12 - .3 * out), dir = v(Math.cos(a), 0, Math.sin(a)), side = v(-dir.z, 0, dir.x);
    const at = v(Math.cos(w) * out * wide, .008 + (i % 4) * .004, Math.sin(w) * out * deep + (which === 2 ? .3 * Math.sin(Math.cos(w) * out * 2.4) : 0)), c = FALLEN[(i * 5 + which) % FALLEN.length].clone().multiplyScalar(dice.range(.82, 1.08)), pale = c.clone().multiplyScalar(1.25);
    const corner = (f: number, s: number, y: number, k: THREE.Color): Corner => ({ p: at.clone().addScaledVector(dir, (f - .5) * long).addScaledVector(side, s * long).setY(at.y + y), n: v().addScaledVector(side, s * 1.4).addScaledVector(dir, .35 - f * .7).addScaledVector(UP, 1.2).normalize(), c: k });
    // Most are plain and pointed; every third has three points.
    const lift = (): number => dice.range(.003, .02), rim = i % 3 ? [corner(.3, .27, lift(), pale), corner(.68, .17, lift(), c), corner(1.05, 0, lift(), pale), corner(.68, -.17, lift(), c), corner(.3, -.27, lift(), pale)]
      : [corner(.42, .5, lift(), pale), corner(.52, .15, .003, c), corner(1.05, 0, lift(), pale), corner(.52, -.15, .003, c), corner(.42, -.5, lift(), pale)], foot = corner(-.02, 0, .002, c);
    for (let q = 0; q < 4; q++) k.tri(foot, rim[q], rim[q + 1]);
  }
  return { geometry: k.build() };
}

/** What lies about on a trodden way: pebbles, chips and a twig, all flat to the ground. */
function grovechips(variant: number): GroveModel {
  const dice = new Dice(0x6c1 + variant * 977), kit = new Kit(dice); dice.next();
  for (let i = 0; i < 12; i++) {
    const w = dice.next() * Math.PI * 2, r = 1.45 * Math.sqrt(dice.next()), size = dice.range(.04, .12) * (i < 3 ? 1.35 : 1), pale = dice.next();
    kit.add(new THREE.OctahedronGeometry(size, 0).scale(1.25, .4, 1), pale < .3 ? '#b09f80' : pale < .7 ? '#8a7859' : '#6b5c48', { x: Math.cos(w) * r, y: size * .16, z: Math.sin(w) * r, ry: w * 5 }, .14);
  }
  if (variant % 2) kit.tube(.022, .034, dice.range(.5, .9), 5, INK.bark, { x: dice.range(-.6, .6), y: .03, z: dice.range(-.6, .6), rz: Math.PI / 2, ry: dice.next() * 6 }, .1);
  return { geometry: kit.build() };
}
/** Where boots have gone: six prints pressed into the way, going on toward -Z. */
function grovetracks(variant: number): GroveModel {
  const dice = new Dice(0x3b7 + variant * 613), kit = new Kit(dice); dice.next();
  const oval = (w: number, l: number, x: number, z: number, turn: number): void => { kit.add(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2).scale(w, 1, l), '#86714f', { x, y: .012, z, ry: turn }, .06); };
  for (let i = 0; i < 6; i++) { const side = i % 2 ? 1 : -1, turn = side * -.12 + dice.range(-.1, .1), x = side * .15 + dice.range(-.04, .04) + .1 * Math.sin(i + variant * 2), z = 1.25 - i * .5; oval(.085, .14, x, z - .07, turn); oval(.07, .075, x + .02 * side, z + .15, turn); }
  return { geometry: kit.build() };
}

export const GROVE_GROWTH: Record<string, GroveModelSpec> = {
  grovefern: { label: 'Fern', variants: 4, size: [1.65, .86, 1.55], build: grovefern, sway: 1, castShadow: false },
  grovegrass: { label: 'Grass tuft', variants: 4, size: [1.05, .58, 1.1], build: grovegrass, sway: 1, castShadow: false },
  grovecaps: { label: 'Night mushrooms', variants: 4, size: [1.46, 1.29, 1.13], build: grovecaps, castShadow: false },
  grovebramble: { label: 'Thorn runners', variants: 4, size: [4.15, 1.98, 1.6], build: grovebramble },
  groveroot: { label: 'Great root', variants: 5, size: [5.5, 2.6, 2.2], build: groveroot },
  groverock: { label: 'Boulder', variants: 5, size: [2.8, 1.75, 2.1], build: groverock },
  grovestone: { label: 'Kerb stone', variants: 6, size: [.49, .38, .41], build: grovestone, castShadow: false },
  grovechips: { label: 'Pebbles and chips', variants: 4, size: [2.9, .1, 2.9], build: grovechips, castShadow: false },
  grovetracks: { label: 'Boot prints', variants: 3, size: [.6, .02, 3], build: grovetracks, castShadow: false },
  groveleaves: { label: 'Fallen leaves', variants: 3, size: [1.9, .04, 1.5], build: groveleaves, castShadow: false },
};
