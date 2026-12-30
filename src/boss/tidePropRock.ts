import * as THREE from 'three';
import { KING } from '../levels/king-tide';
import type { V3 } from './tideBones';
import { dice, type Dice } from './tidePropRigs';
import { sandHeight } from './tideSea';
import { ease } from './tideProxy';
import type { TideScene } from './tideTypes';

// THE ROCK he has his throne on, and what the tide has left round the edge of the sand: the grey body of each piece of it, in flat
// facets, and how the buoy lies and swims. What stands in their places when somebody has modelled them is in tideSet.ts.
//
// The rock is in layers, as the sea has cut it, and the sea has left its marks on it: three pale lines, two of them where it will
// stand again before the day is out. Its top is a clean round table, as big as what is stood on: the ledge in front of the throne
// is a place to be, and says so by its edge.

const { rock: ROCK, sea: SEA, bank: BANK } = KING, TAU = Math.PI * 2;
/** Where the lines are, and how high each is (m). */
const LINES = [.62, SEA.flood, SEA.race] as const, LINE = .27;

/** Flat facets, each in one colour. */
class Facets {
  private readonly P: number[] = []; private readonly C: number[] = [];
  /** (One with nothing in it, as at the middle of a disc, is none.) */
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, colour: THREE.Color): void { if (a.equals(b) || b.equals(c) || c.equals(a)) return; for (const p of [a, b, c]) { this.P.push(p.x, p.y, p.z); this.C.push(colour.r, colour.g, colour.b); } }
  /** Corners in order, seen from outside against the clock. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, colour: THREE.Color): void { this.tri(a, b, c, colour); this.tri(a, c, d, colour); }
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, colour: (p: THREE.Vector3, out: THREE.Color) => void): void {
    const f = g.index ? g.toNonIndexed() : g, at = f.applyMatrix4(m).getAttribute('position'), p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], mid = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < at.count; i += 3) { p.forEach((v, k) => v.fromBufferAttribute(at, i + k)); colour(mid.copy(p[0]).add(p[1]).add(p[2]).divideScalar(3), c); this.tri(p[0], p[1], p[2], c); }
    if (f !== g) g.dispose(); f.dispose();
  }
  /** Measured from that place. */
  geometry([x, y, z]: V3 = [0, 0, 0]): THREE.BufferGeometry { const at = [x, y, z], g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.P.map((v, i) => v - at[i % 3]), 3)).setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}

const STONES = ['#83828a', '#74737c', '#8d8b90', '#7a7982'].map(c => new THREE.Color(c)), PALE = new THREE.Color('#d3d4cb'), WEED = new THREE.Color('#4f5a50'), TABLE = new THREE.Color('#98969b'), LIP = new THREE.Color('#b3b1b2'), DARK = new THREE.Color('#5b5a63');

/** One layer: an uneven many-sided slab from `low` to `high`, its upper edge broken off. `round(k)`: how far out its corners are, at the foot and at the top. */
function layer(f: Facets, x: number, z: number, low: number, high: number, sides: number, turn: number, round: (a: number, k: number) => readonly [number, number], colour: THREE.Color, top: THREE.Color, chip = .16, lines = true, lip = .15): void {
  const cuts = [low]; if (lines) for (const y of LINES) for (const e of [y - LINE / 2, y + LINE / 2]) if (e > low + .02 && e < high - chip - .02) cuts.push(e); if (.1 > low + .1 && .1 < high - chip - .1) cuts.push(.1); cuts.push(high - chip); cuts.sort((a, b) => a - b);
  const shape = Array.from({ length: sides }, (_, k) => { const a = turn + k / sides * TAU; return { a, r: round(a, k) }; }), at = (k: number, y: number, inward = 0): THREE.Vector3 => { const { a, r: [r0, r1] } = shape[k % sides], r = r0 + (r1 - r0) * (y - low) / (high - low) - inward; return new THREE.Vector3(x + Math.sin(a) * r, y, z + Math.cos(a) * r); };
  const mid = new THREE.Vector3(x, high, z), c = new THREE.Color();
  for (let k = 0; k < sides; k++) {
    for (let i = 0; i + 1 < cuts.length; i++) { const y = (cuts[i] + cuts[i + 1]) / 2, line = lines && LINES.some(l => Math.abs(l - y) < LINE / 2); c.copy(colour).offsetHSL(0, 0, ((k * 7 + 3) % 5 - 2) * .006); if (line) c.copy(PALE); else c.lerp(WEED, ease(.5, -.4, y) * .8); f.quad(at(k, cuts[i]), at(k + 1, cuts[i]), at(k + 1, cuts[i + 1]), at(k, cuts[i + 1]), c); }
    f.quad(at(k, high - chip), at(k + 1, high - chip), at(k + 1, high, chip * .8), at(k, high, chip * .8), c.copy(colour).lerp(LIP, lip));
    f.tri(at(k, high, chip * .8), at(k + 1, high, chip * .8), mid, top);
  }
}

function rock(f: Facets, roll: Dice): void {
  const { x, z, r: R, top } = ROCK;
  // From the seabed up. In front nothing stands out past the table: whoever falls off it falls clear.
  const LAYERS = [[-6, -1.2, .5], [-1.2, .25, .35], [.25, 1.35, .1], [1.35, 2.45, .3], [2.45, 3.75, .1]] as const;
  for (const [i, [low, high, wide]] of LAYERS.entries()) layer(f, x, z, low, high + .02, 13 - i % 3, i * 1.7, a => { const front = ease(-.25, .35, Math.cos(a)), r = R + wide + .5 * roll() * (1 - front); return [r + .12, front > .4 ? Math.min(r, R - .1 - .16 * roll()) : r].map(v => front > .4 && low > -1 ? Math.min(v, R - .08) : v) as unknown as readonly [number, number]; }, STONES[i % 4], STONES[(i + 2) % 4]);
  layer(f, x, z, 3.75, top, 16, Math.PI / 16, () => [R - .14, R + .02], STONES[0], TABLE, .11, true, .7);
  // What is left of the rest of it, behind him: two shoulders and a back, lower than his seat, and outside of what can be stood on.
  // (what of them would come up through the table is cut off along its edge)
  const out = R / 3.75, rim = R + .1, clear = (px: number, pz: number, a: number, r: number): number => { const b = px * Math.sin(a) + pz * Math.cos(a), d = b * b - px * px - pz * pz + rim * rim; return b < 0 && d > 0 ? Math.min(r, -b - Math.sqrt(d)) : r; };
  for (const [dx, dz, low, high, wide, sides, turn] of [[-3.7, -3.9, -6, 5.6, 2.3, 8, .3], [-3.9, -3.9, 5.2, 6.7, 1.4, 7, 1], [3.9, -4, -6, 6.1, 2.4, 8, .9], [4.2, -4.2, 5.7, 7.6, 1.5, 7, .2], [0, -5.4, -6, 6.4, 2.9, 9, .5], [.5, -5.5, 6, 7.3, 2.1, 8, 0], [-5.9, -1.9, -6, 1.5, 1.3, 7, .4], [6, -1.5, -6, .9, 1.4, 7, 1.2]] as const)
    layer(f, x + dx * out, z + dz * out, low, high, sides, turn, a => { const r = wide * (.9 + .24 * roll()); return [clear(dx * out, dz * out, a, r * 1.06), clear(dx * out, dz * out, a, r)]; }, STONES[(sides + Math.round(high)) % 4], STONES[2], .2);
}
/** Broken off it, and lying at its foot. */
function boulders(f: Facets, roll: Dice): void {
  const { x, z, r: R } = ROCK;
  for (const [dx, dz, s] of [[-4.9, 2.2, .85], [-6.2, 1, .6], [5, 2.5, .7], [6.5, 1.2, .95], [-7.6, -.6, .5], [7.9, -.4, .55]] as const) {
    const px = x + dx * R / 4.2, pz = z + dz * R / 4.2, g = new THREE.IcosahedronGeometry(s, 0), at = g.getAttribute('position') as THREE.BufferAttribute, seen = new Map<string, number>();
    for (let i = 0; i < at.count; i++) { const key = [at.getX(i), at.getY(i), at.getZ(i)].map(v => v.toFixed(3)).join(); let k = seen.get(key); if (!k) seen.set(key, k = .8 + .34 * roll()); at.setXYZ(i, at.getX(i) * k * 1.15, at.getY(i) * k * .8, at.getZ(i) * k); }
    f.add(g, new THREE.Matrix4().makeRotationY(roll() * TAU).setPosition(px, sandHeight(px, pz) + s * .12, pz), (p, out) => { out.copy(STONES[Math.floor(roll() * 4)]).lerp(WEED, ease(.35, -.2, p.y - sandHeight(px, pz)) * .7); });
  }
}

// ---- what the tide has left

const BLEACHED = new THREE.Color('#b8ae9e'), GREY = new THREE.Color('#8f8678'), ROPE = new THREE.Color('#6d6a5a'), CORK = new THREE.Color('#d9d6c8');
/** A trunk or a branch: it tapers, and is bent once. One that `lies` does so along all of it, a little sunk in, however the sand goes. */
function limb(f: Facets, from: THREE.Vector3, over: THREE.Vector3, to: THREE.Vector3, thick: number, thin: number, lies = false): void {
  const n = 7, m = 6, curve = new THREE.QuadraticBezierCurve3(from, over, to), rows: THREE.Vector3[][] = [], up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let i = 0; i <= m; i++) { const p = curve.getPoint(i / m), t = curve.getTangent(i / m), x = new THREE.Vector3().crossVectors(up, t).normalize(), y = new THREE.Vector3().crossVectors(t, x), r = thick + (thin - thick) * i / m; if (lies) p.y = sandHeight(p.x, p.z) + r * .82; rows.push(Array.from({ length: n }, (_, k) => { const a = k / n * TAU, w = r * (1 + .12 * Math.sin(k * 2.1 + i)); return p.clone().addScaledVector(x, Math.cos(a) * w).addScaledVector(y, Math.sin(a) * w); })); }
  for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; f.quad(rows[i][k], rows[i][j], rows[i + 1][j], rows[i + 1][k], c.copy(BLEACHED).lerp(GREY, ((k * 3 + i * 5) % 7) / 9)); }
  for (const [row, flip] of [[rows[0], true], [rows[m], false]] as const) { const p = row.reduce((q, v) => q.add(v), new THREE.Vector3()).divideScalar(n); for (let k = 0; k < n; k++) { const a = row[k], b = row[(k + 1) % n]; if (flip) f.tri(b, a, p, CORK); else f.tri(a, b, p, CORK); } }
}
const on = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, sandHeight(x, z) + y, z);
/** Two trees, on either side, well outside of where anybody walks. */
function trunkLeft(f: Facets): void {
  limb(f, on(-19.6, -4.6, .34), on(-18, -6.6, .75), on(-17.4, -9.6, .3), .42, .2, true); limb(f, on(-18.4, -6.2, .45), on(-19.4, -7.4, 1.1), on(-20.6, -7.4, 1.35), .2, .07); limb(f, on(-19.5, -4.8, .3), on(-20.4, -4.4, .8), on(-20.9, -3.7, 1.2), .2, .06); limb(f, on(-17.7, -8.4, .3), on(-17, -9, .8), on(-16.9, -9.8, 1.15), .14, .05);
}
function trunkRight(f: Facets): void {
  limb(f, on(19.4, 5.2, .3), on(18.9, 2.6, .5), on(20.3, .2, .2), .36, .17, true); limb(f, on(19.2, 3.4, .35), on(20.2, 3.2, .9), on(20.8, 2.4, 1.2), .16, .05);
}
/** Two branches at the edge of the water, and three planks. */
function planks(f: Facets): void {
  const roll = dice(5); limb(f, on(11.2, -13.6, .14), on(12.6, -13.9, .2), on(14, -13.2, .1), .17, .1, true); limb(f, on(-12.8, -13.2, .1), on(-11.6, -13.9, .24), on(-10.2, -13.9, .1), .15, .07, true);
  for (const [x, z, a, l] of [[17.5, -7.2, .5, 2.1], [18.4, -6.7, 1.1, 1.6], [-17.8, 3.4, -.4, 1.9]] as const) {
    // (flat on the sand, however that slopes there)
    const ends = [1, -1].map(k => on(x + k * Math.sin(a) * l / 2, z + k * Math.cos(a) * l / 2)), along = ends[0].clone().sub(ends[1]).normalize(), up = on(x + Math.cos(a) * .17, z - Math.sin(a) * .17).sub(on(x - Math.cos(a) * .17, z + Math.sin(a) * .17)).cross(along).negate().normalize();
    f.add(new THREE.BoxGeometry(.34, .07, l), new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, along), up, along).setPosition(ends[0].lerp(ends[1], .5).addScaledVector(up, .02)), (_p, out) => { out.copy(BLEACHED).lerp(GREY, .3 + .4 * roll()); });
  }
}
/** A net that has given up: over a stake, along the sand, half of it gone; its corks lie where it ends. */
function net(f: Facets): void {
  const corner = on(17.3, -10.9), knot = (i: number, k: number): THREE.Vector3 => { const x = corner.x + i * .42 + .1 * Math.sin(k * 1.9), z = corner.z - k * .4 + .13 * Math.sin(i * 1.3 + k), hang = 1.15 * Math.exp(-((i - 2) ** 2 + (k - 2) ** 2) / 3.4) * ease(-.4, 1.6, k); return new THREE.Vector3(x, sandHeight(x, z) + .045 + hang, z); }, up = new THREE.Vector3(0, 1, 0);
  const cord = (a: THREE.Vector3, b: THREE.Vector3): void => { const d = b.clone().sub(a), l = d.length(); f.add(new THREE.CylinderGeometry(.022, .022, l, 3, 1, true), new THREE.Matrix4().compose(a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(up, d.divideScalar(l)), new THREE.Vector3(1, 1, 1)), (_p, out) => { out.copy(ROPE); }); };
  for (let i = 0; i < 8; i++) for (let k = 0; k < 7; k++) { const torn = (i > 4 && k > 3 && (i + k) % 3 !== 0) || (i === 6 && k < 3); if (torn) continue; if (i < 7) cord(knot(i, k), knot(i + 1, k)); if (k < 6) cord(knot(i, k), knot(i, k + 1)); }
  limb(f, knot(2, 2).setY(corner.y - .3), knot(2, 2).setY(corner.y + .6), knot(2, 2).add(new THREE.Vector3(.1, .35, 0)), .1, .08);
  for (let i = 0; i < 6; i++) { const p = knot(i, 0); f.add(new THREE.IcosahedronGeometry(.13, 1), new THREE.Matrix4().makeScale(1.35, 1, 1).setPosition(p.x, p.y + .07, p.z), (_q, out) => { out.copy(CORK); }); }
}

/** Far out: what is left of the sand for him to sit on. */
function bank(f: Facets): void {
  const sand = new THREE.Color('#c0ae89'), wet = new THREE.Color('#8f8367'), [x, y, z] = BANK;
  const rings = [[0, 0], [1.5, -.015], [2.5, -.1], [3.4, -.3], [4.4, -.75], [6, -1.7]] as const, at = (i: number, k: number): THREE.Vector3 => { const [r, d] = rings[i], a = k / 26 * TAU, w = r * (1 + .1 * Math.sin(a * 2 + .6) + .05 * Math.sin(a * 5)); return new THREE.Vector3(x + Math.sin(a) * w * 1.15, y + d, z + Math.cos(a) * w * .85); }, c = new THREE.Color();
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < 26; k++) f.quad(at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), at(i, k), c.copy(sand).lerp(wet, ease(-.12, -.42, (rings[i][1] + rings[i + 1][1]) / 2)));
}

const buoy = (f: Facets): void => {
  const white = new THREE.Color('#dcdcd2'), green = new THREE.Color('#4f6f5e'), iron = new THREE.Color('#5d5f66');
  const turned = (rows: readonly (readonly [number, number])[], colour: (y: number) => THREE.Color): void => { const at = (i: number, k: number): THREE.Vector3 => { const a = k / 12 * TAU; return new THREE.Vector3(Math.sin(a) * rows[i][1], rows[i][0], Math.cos(a) * rows[i][1]); }; for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < 12; k++) f.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), colour((rows[i][0] + rows[i + 1][0]) / 2)); };
  turned([[-.55, .01], [-.5, .42], [-.2, .62], [.12, .66], [.32, .5], [.42, .22], [1.25, .13], [1.3, .24], [1.62, .22], [1.72, .01]], y => y > 1.26 ? DARK : y > .4 ? (y > .8 ? white : green) : y > .1 ? white : y > -.3 ? green : iron);
};

/** The grey bodies, each where it stands in the level; the buoy round its own middle. (The boulders' dice go on where the rock's leave off.) */
const BODIES = {
  rock: f => rock(f, dice(77)), boulders: f => { const roll = dice(77); rock(new Facets(), roll); boulders(f, roll); },
  trunk_left: trunkLeft, trunk_right: trunkRight, planks, net, bank, buoy,
} as const satisfies Record<string, (f: Facets) => void>;
export type SetId = keyof typeof BODIES;
/** One of them, measured from a place in the level. */
export function greyPiece(id: SetId, from: V3): THREE.BufferGeometry { const f = new Facets(); BODIES[id](f); return f.geometry(from); }

/** Where it lies, and swims. */
export const BUOY_AT: V3 = [-18.7, 0, -11.6];
/** A buoy that has slipped its chain. On its side in the sand, its belly dug in and its lamp on the ground; and upright, nodding, once there is water under it. */
export class Buoy {
  private readonly at = new THREE.Vector3(...BUOY_AT); private readonly was = new THREE.Vector3(); private readonly now = new THREE.Vector3();
  private readonly wayWas = new THREE.Quaternion(); private readonly way = new THREE.Quaternion(); private v = 0; private y = 0; private leans = 1.2; private leaning = 0;
  /** How high its middle lies then, and how far over. */
  private readonly bed: number; private readonly over: number;
  constructor(readonly object: THREE.Object3D) {
    const { x, z } = this.at, lamp = new THREE.Vector3(); this.bed = sandHeight(x, z) + .56; let over = 1.2;
    for (; over < 2.2; over += .01) { lamp.set(0, 1.46, 0).applyEuler(_e.set(LISTS, 0, over)); if (this.bed + lamp.y - .2 < sandHeight(x + lamp.x, z + lamp.z)) break; } this.over = over;
  }
  step(dt: number, { water, time }: TideScene, cut = false): void {
    const { at, bed } = this, floats = water.level + .12 + .06 * Math.sin(time * 1.7), up = ease(-.5, .1, water.level - bed); this.was.copy(this.now); this.wayWas.copy(this.way);
    const to = Math.max(bed, floats), lie = this.over * (1 - up) + up * .1 * Math.sin(time * 1.3);
    if (cut) { this.y = to; this.v = 0; this.leans = lie; this.leaning = 0; } else { this.v += ((to - this.y) * 40 - this.v * 7) * dt; this.y = Math.max(bed - .02, this.y + this.v * dt); this.leaning += ((lie - this.leans) * 16 - this.leaning * 3) * dt; this.leans += this.leaning * dt; }
    this.now.set(at.x + up * .3 * Math.sin(time * .5), this.y, at.z); this.way.setFromEuler(_e.set(LISTS + up * .07 * Math.sin(time * 1.1), time * .11 * up, this.leans + up * .16 * Math.min(1, water.race / 2)));
    if (cut) { this.was.copy(this.now); this.wayWas.copy(this.way); }
  }
  present(alpha: number): void { this.object.position.lerpVectors(this.was, this.now, alpha); this.object.quaternion.slerpQuaternions(this.wayWas, this.way, alpha); }
}
/** It has a list to it. */
const LISTS = .12, _e = new THREE.Euler();
