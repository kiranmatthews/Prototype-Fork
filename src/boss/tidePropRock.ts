import * as THREE from 'three';
import { KING } from '../levels/king-tide';
import { dice } from './tidePropRigs';
import { sandHeight } from './tideSea';
import { ease } from './tideProxy';
import type { TideScene } from './tideTypes';

// THE ROCK he has his throne on, and what the tide has left round the edge of the sand. All of it is one mesh of flat facets and
// one draw, but for the buoy, which gets up and floats when the water comes.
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
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, colour: THREE.Color): void { for (const p of [a, b, c]) { this.P.push(p.x, p.y, p.z); this.C.push(colour.r, colour.g, colour.b); } }
  /** Corners in order, seen from outside against the clock. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, colour: THREE.Color): void { this.tri(a, b, c, colour); this.tri(a, c, d, colour); }
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, colour: (p: THREE.Vector3, out: THREE.Color) => void): void {
    const f = g.index ? g.toNonIndexed() : g, at = f.applyMatrix4(m).getAttribute('position'), p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], mid = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < at.count; i += 3) { p.forEach((v, k) => v.fromBufferAttribute(at, i + k)); colour(mid.copy(p[0]).add(p[1]).add(p[2]).divideScalar(3), c); this.tri(p[0], p[1], p[2], c); }
    if (f !== g) g.dispose(); f.dispose();
  }
  geometry(): THREE.BufferGeometry { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)).setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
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

function rock(f: Facets): void {
  const { x, z, r: R, top } = ROCK, roll = dice(77);
  // From the seabed up. In front nothing stands out past the table: whoever falls off it falls clear.
  const LAYERS = [[-6, -1.2, .5], [-1.2, .25, .35], [.25, 1.35, .1], [1.35, 2.45, .3], [2.45, 3.75, .1]] as const;
  for (const [i, [low, high, wide]] of LAYERS.entries()) layer(f, x, z, low, high + .02, 13 - i % 3, i * 1.7, a => { const front = ease(-.25, .35, Math.cos(a)), r = R + wide + .5 * roll() * (1 - front); return [r + .12, front > .4 ? Math.min(r, R - .1 - .16 * roll()) : r].map(v => front > .4 && low > -1 ? Math.min(v, R - .08) : v) as unknown as readonly [number, number]; }, STONES[i % 4], STONES[(i + 2) % 4]);
  layer(f, x, z, 3.75, top, 16, Math.PI / 16, () => [R - .14, R + .02], STONES[0], TABLE, .11, true, .7);
  // What is left of the rest of it, behind him: two shoulders and a back, lower than his seat, and outside of what can be stood on.
  const out = R / 3.75;
  for (const [dx, dz, low, high, wide, sides, turn] of [[-3.7, -3.9, -6, 5.6, 2.3, 8, .3], [-3.9, -3.9, 5.2, 6.7, 1.4, 7, 1], [3.9, -4, -6, 6.1, 2.4, 8, .9], [4.2, -4.2, 5.7, 7.6, 1.5, 7, .2], [0, -5.4, -6, 6.4, 2.9, 9, .5], [.5, -5.5, 6, 7.3, 2.1, 8, 0], [-5.9, -1.9, -6, 1.5, 1.3, 7, .4], [6, -1.5, -6, .9, 1.4, 7, 1.2]] as const)
    layer(f, x + dx * out, z + dz * out, low, high, sides, turn, () => { const r = wide * (.9 + .24 * roll()); return [r * 1.06, r]; }, STONES[(sides + Math.round(high)) % 4], STONES[2], .2);
  // Broken off, and lying at the foot of it.
  for (const [dx, dz, s] of [[-4.9, 2.2, .85], [-6.2, 1, .6], [5, 2.5, .7], [6.5, 1.2, .95], [-7.6, -.6, .5], [7.9, -.4, .55]] as const) {
    const px = x + dx * R / 4.2, pz = z + dz * R / 4.2, g = new THREE.IcosahedronGeometry(s, 0), at = g.getAttribute('position') as THREE.BufferAttribute, seen = new Map<string, number>();
    for (let i = 0; i < at.count; i++) { const key = [at.getX(i), at.getY(i), at.getZ(i)].map(v => v.toFixed(3)).join(); let k = seen.get(key); if (!k) seen.set(key, k = .8 + .34 * roll()); at.setXYZ(i, at.getX(i) * k * 1.15, at.getY(i) * k * .8, at.getZ(i) * k); }
    f.add(g, new THREE.Matrix4().makeRotationY(roll() * TAU).setPosition(px, sandHeight(px, pz) + s * .12, pz), (p, out) => { out.copy(STONES[Math.floor(roll() * 4)]).lerp(WEED, ease(.35, -.2, p.y - sandHeight(px, pz)) * .7); });
  }
}

// ---- what the tide has left

const BLEACHED = new THREE.Color('#b8ae9e'), GREY = new THREE.Color('#8f8678'), ROPE = new THREE.Color('#6d6a5a'), CORK = new THREE.Color('#d9d6c8');
/** A trunk or a branch: it tapers, and is bent once. */
function limb(f: Facets, from: THREE.Vector3, over: THREE.Vector3, to: THREE.Vector3, thick: number, thin: number): void {
  const n = 7, m = 6, curve = new THREE.QuadraticBezierCurve3(from, over, to), rows: THREE.Vector3[][] = [], up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let i = 0; i <= m; i++) { const p = curve.getPoint(i / m), t = curve.getTangent(i / m), x = new THREE.Vector3().crossVectors(up, t).normalize(), y = new THREE.Vector3().crossVectors(t, x), r = thick + (thin - thick) * i / m; rows.push(Array.from({ length: n }, (_, k) => { const a = k / n * TAU, w = r * (1 + .12 * Math.sin(k * 2.1 + i)); return p.clone().addScaledVector(x, Math.cos(a) * w).addScaledVector(y, Math.sin(a) * w); })); }
  for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; f.quad(rows[i][k], rows[i][j], rows[i + 1][j], rows[i + 1][k], c.copy(BLEACHED).lerp(GREY, ((k * 3 + i * 5) % 7) / 9)); }
  for (const [row, p, flip] of [[rows[0], from, true], [rows[m], to, false]] as const) for (let k = 0; k < n; k++) { const a = row[k], b = row[(k + 1) % n]; if (flip) f.tri(b, a, p, CORK); else f.tri(a, b, p, CORK); }
}
function leavings(f: Facets): void {
  const on = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, sandHeight(x, z) + y, z), roll = dice(5);
  // Two trees, on either side, well outside of where anybody walks.
  limb(f, on(-19.6, -4.6, .34), on(-18, -6.6, .75), on(-17.4, -9.6, .3), .42, .2); limb(f, on(-18.4, -6.2, .45), on(-19.4, -7.4, 1.1), on(-20.6, -7.4, 1.35), .2, .07); limb(f, on(-19.5, -4.8, .3), on(-20.4, -4.4, .8), on(-20.9, -3.7, 1.2), .2, .06); limb(f, on(-17.7, -8.4, .3), on(-17, -9, .8), on(-16.9, -9.8, 1.15), .14, .05);
  limb(f, on(19.4, 5.2, .3), on(18.9, 2.6, .5), on(20.3, .2, .2), .36, .17); limb(f, on(19.2, 3.4, .35), on(20.2, 3.2, .9), on(20.8, 2.4, 1.2), .16, .05);
  limb(f, on(11.2, -13.6, .14), on(12.6, -13.9, .2), on(14, -13.2, .1), .17, .1); limb(f, on(-12.8, -13.2, .1), on(-11.6, -13.9, .24), on(-10.2, -13.9, .1), .15, .07);
  for (const [x, z, a, l] of [[17.5, -7.2, .5, 2.1], [18.4, -6.7, 1.1, 1.6], [-17.8, 3.4, -.4, 1.9]] as const) f.add(new THREE.BoxGeometry(.34, .07, l), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.06, a, .05)).setPosition(on(x, z, .06)), (_p, out) => { out.copy(BLEACHED).lerp(GREY, .3 + .4 * roll()); });
  // A net that has given up: over a stake, along the sand, half of it gone.
  const corner = on(17.3, -10.9), knot = (i: number, k: number): THREE.Vector3 => { const x = corner.x + i * .42 + .1 * Math.sin(k * 1.9), z = corner.z - k * .4 + .13 * Math.sin(i * 1.3 + k), hang = 1.15 * Math.exp(-((i - 2) ** 2 + (k - 2) ** 2) / 3.4); return new THREE.Vector3(x, sandHeight(x, z) + .045 + hang, z); }, up = new THREE.Vector3(0, 1, 0);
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

/** The rock and all that lies about: one mesh. */
export function shore(material: THREE.Material): THREE.Mesh {
  const f = new Facets(); rock(f); leavings(f); bank(f); const mesh = new THREE.Mesh(f.geometry(), material); mesh.name = 'Rock and leavings'; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.visualOnly = true; return mesh;
}

/** A buoy that has slipped its chain. On its side in the sand; and upright, nodding, once there is water under it. */
export class Buoy {
  readonly mesh: THREE.Mesh; private readonly at = new THREE.Vector3(-18.7, 0, -11.6); private readonly was = new THREE.Vector3(); private readonly now = new THREE.Vector3();
  private readonly wayWas = new THREE.Quaternion(); private readonly way = new THREE.Quaternion(); private v = 0; private y = 0; private leans = 1.2; private leaning = 0;
  constructor(material: THREE.Material) {
    const f = new Facets(), white = new THREE.Color('#dcdcd2'), green = new THREE.Color('#4f6f5e'), iron = new THREE.Color('#5d5f66');
    const turned = (rows: readonly (readonly [number, number])[], colour: (y: number) => THREE.Color): void => { const at = (i: number, k: number): THREE.Vector3 => { const a = k / 12 * TAU; return new THREE.Vector3(Math.sin(a) * rows[i][1], rows[i][0], Math.cos(a) * rows[i][1]); }; for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < 12; k++) f.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), colour((rows[i][0] + rows[i + 1][0]) / 2)); };
    turned([[-.55, .01], [-.5, .42], [-.2, .62], [.12, .66], [.32, .5], [.42, .22], [1.25, .13], [1.3, .24], [1.62, .22], [1.72, .01]], y => y > 1.26 ? DARK : y > .4 ? (y > .8 ? white : green) : y > .1 ? white : y > -.3 ? green : iron);
    this.mesh = new THREE.Mesh(f.geometry(), material); this.mesh.name = 'Buoy'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.visualOnly = true;
  }
  step(dt: number, { water, time }: TideScene, cut = false): void {
    const { at } = this, bed = sandHeight(at.x, at.z) + .42, floats = water.level + .12 + .06 * Math.sin(time * 1.7), up = ease(-.5, .1, water.level - bed); this.was.copy(this.now); this.wayWas.copy(this.way);
    const to = Math.max(bed, floats), lie = 1.25 * (1 - up) + up * .1 * Math.sin(time * 1.3);
    if (cut) { this.y = to; this.v = 0; this.leans = lie; this.leaning = 0; } else { this.v += ((to - this.y) * 40 - this.v * 7) * dt; this.y = Math.max(bed - .02, this.y + this.v * dt); this.leaning += ((lie - this.leans) * 16 - this.leaning * 3) * dt; this.leans += this.leaning * dt; }
    this.now.set(at.x + up * .3 * Math.sin(time * .5), this.y, at.z); this.way.setFromEuler(_e.set(.12 + up * .07 * Math.sin(time * 1.1), time * .11 * up, this.leans + up * .16 * Math.min(1, water.race / 2)));
    if (cut) { this.was.copy(this.now); this.wayWas.copy(this.way); }
  }
  present(alpha: number): void { this.mesh.position.lerpVectors(this.was, this.now, alpha); this.mesh.quaternion.slerpQuaternions(this.wayWas, this.way, alpha); }
}
const _e = new THREE.Euler();
