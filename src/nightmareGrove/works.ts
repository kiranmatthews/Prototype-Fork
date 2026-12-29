import * as THREE from 'three';
import { Dice, INK, clamp, contact, join, lerp, noise3, put, smooth, sweep, type GroveModel, type GroveModelSpec } from './model';

/** WHAT THE SAPPERS LEFT. They came to clear the wood with dynamite, put up their safety sheets, dug themselves in, and went
 * off one night in a hurry. Everything of theirs is hand-built, crooked and too thick: rough timber with pale worn edges,
 * bulging sacks, rope round every joint. Red is on the dynamite only; what burns is dull orange, and unlit. */

/** The flat place on a `groveboard` where the printed sheet goes, the same on both: `centre` is the middle of the sheet,
 * `tilt` how far its top leans back (rotation.x = -tilt), `size` across and up the slope. Nothing of the stand comes through
 * that plane but the rope ties at its rim; the planks lie 3 cm behind it. */
export const BOARD_FACE = { centre: [0, 2.28, .25], tilt: 22, size: [4.4, 3.3] } as const;
/** How high the mouth of each `grovebrazier` stands: the fire's foot goes there, over the pivot. */
export const BRAZIER_MOUTH = [1.25, 1, 2.1] as const;
/** The middle of the pane of each `grovelamp`, where its light comes from. */
export const LAMP_PANE = [[.47, 1.5, .06], [.62, 1.3, .2]] as const;

// ---- the workshop ----------------------------------------------------------------------------------------------------------

type V3 = readonly [number, number, number];
type Ink = THREE.ColorRepresentation;
const vec = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const blend = (a: Ink, b: Ink, t: number): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t, 0, 1));
const TAU = Math.PI * 2, RAD = Math.PI / 180;
// (moonlight is blue already: iron and stone are kept on the warm side of grey, so that they do not turn into slate)
const IRON = blend(INK.iron, '#54463a', .5), STEEL = blend(INK.ironPale, '#91836f', .55), ROCK = '#86817a', ROCK_DARK = '#625f5c', STRAW = blend(INK.dry, '#c2a45c', .6), CHALK = new THREE.Color(INK.chalk).multiplyScalar(.88);

/** A corner as the brush meets it: where it is and which way it faces, which stretch and which side of the solid it belongs
 * to, which ring, and which end (0: the side of it, 1 and 2: the two ends). */
interface Dab { p: THREE.Vector3; n: THREE.Vector3; seg: number; ring: number; side: number; cap: 0 | 1 | 2 }
type Brush = (c: THREE.Color, dab: Dab) => void;
interface Loft {
  /** Round rather than cut. The ends keep a hard rim unless `soft`. */
  smooth?: boolean; soft?: boolean;
  /** Which ends are closed: 1 the first, 2 the last, 3 both. */
  caps?: 0 | 1 | 2 | 3;
  /** How far the middle of each end stands out. */
  crown?: readonly [number, number];
  /** Ends that are splintered: every facet on its own. */
  ragged?: boolean;
  /** The last ring is the first one again. */
  loop?: boolean;
}
/** A solid drawn over rings that have the same number of corners each. It turns itself the right way out. */
function loft(rings: readonly (readonly THREE.Vector3[])[], ink: Ink, brush?: Brush, o: Loft = {}): THREE.BufferGeometry {
  const n = rings.length, m = rings[0].length, caps = o.caps ?? 3, base = new THREE.Color(ink);
  interface Corner { p: THREE.Vector3; key: string; ring: number }
  interface Face { a: Corner; b: Corner; c: Corner; seg: number; side: number; cap: 0 | 1 | 2; flat: string; n: THREE.Vector3 }
  const faces: Face[] = [], middle = vec(0, 0, 0); let count = 0;
  for (const ring of rings) for (const p of ring) { middle.add(p); count++; }
  middle.multiplyScalar(1 / count);
  const at = (i: number, j: number, group = 0): Corner => ({ p: rings[i][j % m], key: `${group}:${o.loop ? i % (n - 1) : i}:${j % m}`, ring: i });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) {
    const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j), flat = `${i}:${j}`;
    faces.push({ a, b, c, seg: i, side: j, cap: 0, flat, n: vec(0, 0, 0) }, { a, b: c, c: d, seg: i, side: j, cap: 0, flat, n: vec(0, 0, 0) });
  }
  const centre = (ring: readonly THREE.Vector3[]): THREE.Vector3 => ring.reduce((s, p) => s.add(p), vec(0, 0, 0)).multiplyScalar(1 / m);
  for (const cap of [1, 2] as const) if (caps & cap) {
    const i = cap === 1 ? 0 : n - 1, hub = centre(rings[i]), out = hub.clone().sub(centre(rings[cap === 1 ? 1 : n - 2])).normalize(), group = o.soft ? 0 : cap;
    hub.addScaledVector(out, o.crown?.[cap - 1] ?? 0);
    const mid: Corner = { p: hub, key: `hub${cap}`, ring: i };
    for (let j = 0; j < m; j++) {
      const a = at(i, j, group), b = at(i, j + 1, group);
      faces.push({ a: cap === 1 ? b : a, b: cap === 1 ? a : b, c: mid, seg: i, side: j, cap, flat: o.ragged || o.crown ? `cap${cap}:${j}` : `cap${cap}`, n: vec(0, 0, 0) });
    }
  }
  let volume = 0; const e = vec(0, 0, 0), f = vec(0, 0, 0), g = vec(0, 0, 0);
  for (const face of faces) { e.subVectors(face.a.p, middle); f.subVectors(face.b.p, middle); g.subVectors(face.c.p, middle); volume += e.dot(f.cross(g)); }
  const normals = new Map<string, THREE.Vector3>(), sum = (key: string, by: THREE.Vector3): void => { const have = normals.get(key); if (have) have.add(by); else normals.set(key, by.clone()); };
  const kept: Face[] = [];
  for (const face of faces) {
    if (volume < 0) { const b = face.b; face.b = face.c; face.c = b; }
    face.n.subVectors(face.b.p, face.a.p).cross(e.subVectors(face.c.p, face.a.p));
    if (face.n.lengthSq() < 1e-14) continue;
    kept.push(face);
    if (o.smooth) for (const corner of [face.a, face.b, face.c]) sum(corner.key, face.n); else sum(face.flat, face.n);
  }
  for (const normal of normals.values()) normal.normalize();
  const position = new Float32Array(kept.length * 9), normal = new Float32Array(kept.length * 9), color = new Float32Array(kept.length * 9), c = new THREE.Color();
  let to = 0;
  for (const face of kept) for (const corner of [face.a, face.b, face.c]) {
    const nn = normals.get(o.smooth ? corner.key : face.flat)!;
    c.copy(base); brush?.(c, { p: corner.p, n: nn, seg: face.seg, ring: corner.ring, side: face.side, cap: face.cap });
    position.set([corner.p.x, corner.p.y, corner.p.z], to); normal.set([nn.x, nn.y, nn.z], to); color.set([c.r, c.g, c.b], to); to += 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3)); out.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return out;
}

interface Timber {
  ink?: Ink; end?: Ink;
  /** How much of its long edges is cut off, metres; `full`: all four of them, else the upper two only. */
  bevel?: number; full?: boolean;
  /** How far its tone strays from the ink's. */
  vary?: number;
  /** Which ends are broken off, not sawn: 1 the first, 2 the last. */
  jag?: 0 | 1 | 2 | 3;
  /** How much thinner it is at its last end, and how far it is wrung along its length. */
  taper?: number; roll?: number;
  up?: V3;
  /** Its thickness at each place of the line, of what is given. */
  girths?: readonly number[];
}
/** A piece of timber along a line: `w` across, `h` along its up. Its cut edges are worn pale, its ends show the wood. */
function beam(dice: Dice, line: readonly V3[], w: number, h: number, o: Timber = {}): THREE.BufferGeometry {
  const n = line.length, b = Math.min(o.bevel ?? .022, w * .42, h * .42), pts = line.map(p => vec(...p)), along = vec(0, 0, 0), side = vec(0, 0, 0), up = vec(0, 0, 0), hint = vec(...(o.up ?? [0, 1, 0]));
  const x = w / 2, y = h / 2, q = o.full ? [[-x + b, y], [x - b, y], [x, y - b], [x, -y + b], [x - b, -y], [-x + b, -y], [-x, -y + b], [-x, y - b]] : [[-x + b, y], [x - b, y], [x, y - b], [x, -y], [-x, -y], [-x, y - b]];
  const tone = o.full ? [1.06, 1.24, .9, .8, .66, .8, .9, 1.24] : [1.06, 1.26, .88, .64, .88, 1.26];
  const rings = pts.map((p, i) => {
    const t = i / (n - 1), a = (o.roll ?? 0) * (t - .5), k = lerp(1, o.taper ?? 1, t) * (o.girths?.[i] ?? 1), jag = i === 0 ? o.jag! & 1 : i === n - 1 ? o.jag! & 2 : 0;
    along.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); side.crossVectors(along, hint).normalize(); up.crossVectors(side, along);
    return q.map(([sx, sy], j) => p.clone().addScaledVector(side, (sx * Math.cos(a) - sy * Math.sin(a)) * k).addScaledVector(up, (sx * Math.sin(a) + sy * Math.cos(a)) * k)
      .addScaledVector(along, jag ? (i ? 1 : -1) * (j % 2 ? -1 : .55) * dice.range(.25, .8) * Math.max(w, h) * .55 : 0));
  });
  const own = 1 + (dice.next() * 2 - 1) * (o.vary ?? .13), seed = dice.range(0, 90), end = new THREE.Color(o.end ?? INK.heart).multiplyScalar(own);
  return loft(rings, o.ink ?? INK.timber, (c, d) => {
    if (d.cap) { c.copy(end); if (d.p !== pts[0] && (o.jag ?? 0) & d.cap) c.multiplyScalar(1.12); return; }
    c.multiplyScalar(own * tone[d.side] * (1 + .1 * noise3(d.p.x * 2.3 + seed, d.p.y * 2.3, d.p.z * 2.3)));
  }, { ragged: !!o.jag, crown: o.jag ? [o.jag & 1 ? -w * .2 : 0, o.jag & 2 ? -w * .2 : 0] : undefined });
}
/** A round bar from one place to another. */
function rod(a: V3, b: V3, r: number, r2: number, sides: number, ink: Ink, brush?: Brush, caps: 0 | 1 | 2 | 3 = 3, crown = 0): THREE.BufferGeometry {
  const from = vec(...a), to = vec(...b), along = to.clone().sub(from).normalize(), side = vec(Math.abs(along.y) > .9 ? 1 : 0, Math.abs(along.y) > .9 ? 0 : 1, 0).cross(along).normalize(), up = along.clone().cross(side);
  const ring = (p: THREE.Vector3, k: number): THREE.Vector3[] => Array.from({ length: sides }, (_, j) => { const w = (j + .5) / sides * TAU; return p.clone().addScaledVector(side, Math.cos(w) * k).addScaledVector(up, Math.sin(w) * k); });
  return loft([ring(from, r), ring(to, r2)], ink, brush, { smooth: true, caps, crown: crown ? [crown, crown] : undefined });
}
/** Rope or cable along a line; its lay shows as a twist of light and dark. */
function cord(line: readonly V3[], r: number, ink: Ink = INK.rope, sides = 5, twist = .16): THREE.BufferGeometry {
  let k = 0;
  return sweep(line.map(p => ({ at: vec(...p), radius: r })), sides, ink, () => 1, (_p, t, w, c) => { k = Math.round(t * (line.length - 1)) + Math.round(w / TAU * sides); c.multiplyScalar(k % 2 ? 1 + twist : 1 - twist); });
}
/** The same line, rounded: `n` places along a smooth curve through the ones given. */
function curve(line: readonly V3[], n: number): V3[] {
  const through = new THREE.CatmullRomCurve3(line.map(p => vec(...p)), false, 'centripetal'), p = vec(0, 0, 0);
  return Array.from({ length: n + 1 }, (_, i) => { through.getPoint(i / n, p); return [p.x, p.y, p.z] as const; });
}
/** A flat iron bar along a line, `up` its broad side: four-sided, for where there are many. */
function strap(line: readonly V3[], w: number, thick: number, up: V3, ink: Ink = IRON, taper = 1): THREE.BufferGeometry {
  const pts = line.map(p => vec(...p)), hint = vec(...up), along = vec(0, 0, 0), side = vec(0, 0, 0), over = vec(0, 0, 0);
  return loft(pts.map((p, i) => {
    along.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); side.crossVectors(along, hint).normalize(); over.crossVectors(side, along);
    const k = lerp(1, taper, i / (pts.length - 1)); return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => p.clone().addScaledVector(side, x * w / 2 * k).addScaledVector(over, y * thick / 2 * k));
  }), ink, (c, d) => c.multiplyScalar(d.cap ? 1.5 : [1.18, .86, .7, .86][d.side]));
}
/** A line that hangs between two places, `dip` deep in its middle. */
function hang(a: V3, b: V3, dip: number, n: number): V3[] {
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - dip * 4 * t * (1 - t), lerp(a[2], b[2], t)] as const; });
}
/** A few turns of rope round a post at `at` that runs along `along`: open at both ends, the post fills it. */
function lash(at: V3, along: V3, r: number, tall: number, ink: Ink = INK.rope, sides = 7): THREE.BufferGeometry {
  const a = vec(...along).normalize(), p = vec(...at), side = vec(Math.abs(a.y) > .9 ? 1 : 0, Math.abs(a.y) > .9 ? 0 : 1, 0).cross(a).normalize(), up = a.clone().cross(side);
  const ring = (k: number, up1: number): THREE.Vector3[] => Array.from({ length: sides }, (_, j) => { const w = j / sides * TAU; return p.clone().addScaledVector(side, Math.cos(w) * r * k).addScaledVector(up, Math.sin(w) * r * k).addScaledVector(a, up1 * tall); });
  return loft([ring(.6, -.5), ring(1.12, -.3), ring(1.12, .3), ring(.6, .5)], ink, (c, d) => { c.multiplyScalar((d.ring % 2 ? 1.1 : .72) * (d.side % 2 ? .92 : 1.04)); }, { caps: 0, smooth: true });
}
/** A stone with a few flat faces: `w` across, `h` high, `d` deep, standing on y = 0 with its foot in the ground. */
function stone(dice: Dice, w: number, h: number, d: number, ink: Ink, sides = 6, sink = .06): THREE.BufferGeometry {
  const turn = dice.range(0, TAU), lean = [dice.range(-.08, .08) * w, dice.range(-.08, .08) * d], spread = Array.from({ length: sides }, () => dice.range(.86, 1.1));
  const ring = (y: number, k: number, stray: number): THREE.Vector3[] => spread.map((s, j) => { const a = turn + j / sides * TAU, r = k * s * (1 + dice.range(-stray, stray)); return vec(Math.cos(a) * r * w / 2 + lean[0] * y / h, y + (y > h * .8 ? dice.range(-.1, .05) * h : 0), Math.sin(a) * r * d / 2 + lean[1] * y / h); });
  const own = dice.range(.86, 1.12);
  return loft([ring(-sink, .92, 0), ring(h * .52, 1.06, .06), ring(h, .66, .1)], ink, (c, q) => c.multiplyScalar(own * (q.cap ? 1.14 : q.seg ? 1.02 : .8) * (1 + .07 * Math.sin(q.side * 2.4 + turn))), { caps: 2, crown: [0, h * .05] });
}
/** A round heap: earth, straw, powder. */
function heap(rx: number, rz: number, h: number, sides: number, ink: Ink, seed: number, brush?: Brush, rough = .16): THREE.BufferGeometry {
  const ring = (k: number, y: number): THREE.Vector3[] => Array.from({ length: sides }, (_, j) => { const w = j / sides * TAU, c = Math.cos(w), s = Math.sin(w), r = k * (1 + rough * noise3(c * 1.7 + seed, s * 1.7, k)); return vec(c * r * rx, y * (1 + rough * 1.4 * noise3(c * 2 + seed, s * 2 + 9, y * 3)), s * r * rz); });
  return loft([ring(1.08, -.09), ring(.9, h * .24), ring(.56, h * .72), ring(.22, h)], ink, brush, { smooth: true, soft: true, caps: 2, crown: [0, h * .05] });
}
/** Cloth over a grid of places, `thick` metres of it, painted by where on it one is and on which face (1 the outer, -1 the
 * inner, 0 its hem). The outer face is the one u × v points out of. */
function cloth(nu: number, nv: number, at: (u: number, v: number) => V3, thick: number, paint: (u: number, v: number, face: number, c: THREE.Color) => void): THREE.BufferGeometry {
  const place: THREE.Vector3[][] = [], out: THREE.Vector3[][] = [];
  for (let i = 0; i <= nu; i++) { place.push([]); out.push([]); for (let j = 0; j <= nv; j++) { place[i].push(vec(...at(i / nu, j / nv))); out[i].push(vec(0, 0, 0)); } }
  const a = vec(0, 0, 0), b = vec(0, 0, 0);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    a.subVectors(place[i + 1][j + 1], place[i][j]); b.subVectors(place[i][j + 1], place[i + 1][j]); a.cross(b);
    for (const [k, l] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) out[k][l].add(a);
  }
  for (const row of out) for (const n of row) n.normalize();
  const position: number[] = [], normal: number[] = [], color: number[] = [], c = new THREE.Color();
  const corner = (i: number, j: number, face: number, n?: THREE.Vector3, ci = i, cj = j): void => {
    const p = place[i][j], o = out[i][j], s = face || 1;
    position.push(p.x + o.x * s * thick / 2, p.y + o.y * s * thick / 2, p.z + o.z * s * thick / 2);
    if (n) normal.push(n.x, n.y, n.z); else normal.push(o.x * s, o.y * s, o.z * s);
    c.set(1, 1, 1); paint(ci / nu, cj / nv, n ? 0 : face, c); color.push(c.r, c.g, c.b);
  };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const s of [1, -1]) {
    // (each cell is painted as its own middle, so that seams and patches are crisp)
    for (const [k, l] of s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] : [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) corner(i + k, j + l, s, undefined, i + .5 + (k - .5) * .98, j + .5 + (l - .5) * .98);
  }
  const hem = (i: number, j: number, k: number, l: number): void => {
    const n = a.subVectors(place[k][l], place[i][j]).cross(b.copy(out[i][j]).add(out[k][l])).normalize().clone();
    for (const [p, q, s] of [[i, j, -1], [k, l, -1], [k, l, 1], [i, j, -1], [k, l, 1], [i, j, 1]]) corner(p, q, s, n);
  };
  for (let i = 0; i < nu; i++) { hem(i, 0, i + 1, 0); hem(i + 1, nv, i, nv); }
  for (let j = 0; j < nv; j++) { hem(nu, j, nu, j + 1); hem(0, j + 1, 0, j); }
  const g = new THREE.BufferGeometry();
  for (const [name, data] of [['position', position], ['normal', normal], ['color', color]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  return g;
}
/** A thing with neither inside nor thickness, seen from both sides: a pennant, a wisp of straw. */
function rag(faces: readonly (readonly [V3, V3, V3])[], ink: Ink, brush?: (c: THREE.Color, p: V3, back: boolean) => void): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], color: number[] = [], c = new THREE.Color(), n = vec(0, 0, 0), e = vec(0, 0, 0);
  for (const [a, b, d] of faces) for (const back of [false, true]) {
    n.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(e.set(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize().multiplyScalar(back ? -1 : 1);
    for (const p of back ? [a, d, b] : [a, b, d]) { position.push(...p); normal.push(n.x, n.y, n.z); c.set(ink); brush?.(c, p, back); color.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data] of [['position', position], ['normal', normal], ['color', color]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  return g;
}
/** A flat shape cut out of a board, lying in the x-y plane with its face at z = `thick`, its rim cut by `bevel`. */
function cutout(outline: readonly (readonly [number, number])[], thick: number, bevel: number, ink: Ink, brush?: Brush, back = false): THREE.BufferGeometry {
  const n = outline.length; let area = 0;
  outline.forEach(([x, y], i) => { const [u, v] = outline[(i + 1) % n]; area += x * v - u * y; });
  const inner = outline.map(([x, y], i) => {
    const [px, py] = outline[(i + n - 1) % n], [qx, qy] = outline[(i + 1) % n], a = Math.hypot(x - px, y - py), b = Math.hypot(qx - x, qy - y), s = area > 0 ? 1 : -1;
    const ax = -(y - py) / a * s, ay = (x - px) / a * s, bx = -(qy - y) / b * s, by = (qx - x) / b * s, k = Math.max(.4, 1 + ax * bx + ay * by);
    return [x + (ax + bx) / k * bevel, y + (ay + by) / k * bevel] as const;
  });
  const ring = (points: readonly (readonly [number, number])[], z: number): THREE.Vector3[] => points.map(([x, y]) => vec(x, y, z));
  return loft([ring(outline, 0), ring(outline, thick - bevel), ring(inner, thick)], ink, brush ?? ((c, d) => c.multiplyScalar(d.cap ? 1.04 : d.seg ? 1.2 : .74)), { caps: back ? 3 : 2 });
}
/** The same without the cut rim, for small dark things on a face: holes, teeth, knots. */
const tile = (outline: readonly (readonly [number, number])[], thick: number, ink: Ink): THREE.BufferGeometry => loft([0, thick].map(z => outline.map(([x, y]) => vec(x, y, z))), ink, undefined, { caps: 2 });
/** A star with `n` points. */
const star = (n: number, r: number, inner: number, dice?: Dice): [number, number][] => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + i / n * Math.PI, k = i % 2 ? inner : r * (dice ? dice.range(.84, 1.14) : 1); return [Math.cos(a) * k, Math.sin(a) * k]; });

interface Weather {
  /** Darkened towards the ground: how far up, and by how much. */
  reach?: number; by?: number;
  /** Moss and damp that climbs out of the ground: how much, and how far up. */
  moss?: number; mossTo?: number; seed?: number;
}
/** Where a piece is put together: its parts, each with how far it stirs. */
class Bench {
  private readonly parts: { g: THREE.BufferGeometry; sway?: (p: THREE.Vector3) => number; dry?: boolean }[] = [];
  private readonly lights: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: number | V3 = 1): this { this.parts.push({ g: put(g, x, y, z, ry, s, rx, rz) }); return this; }
  /** The same for what the air moves: `sway` in metres, by where a corner ends up. */
  loose(g: THREE.BufferGeometry, sway: (p: THREE.Vector3) => number): this { this.parts.push({ g, sway }); return this; }
  glow(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: number | V3 = 1): this { this.lights.push(put(g, x, y, z, ry, s, rx, rz)); return this; }
  /** The part added last. */
  last(): THREE.BufferGeometry { return this.parts[this.parts.length - 1].g; }
  /** No moss on the part added last: it has not lain there long. */
  fresh(): this { this.parts[this.parts.length - 1].dry = true; return this; }
  /** Everything of another bench, moved as one. `sink`: let it down (or up) until its lowest corner is that far under y. */
  take(other: Bench, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s: number | V3 = 1, sink?: number): this {
    for (const { g } of other.parts) put(g, 0, 0, 0, ry, s, rx, rz);
    for (const g of other.lights) put(g, 0, 0, 0, ry, s, rx, rz);
    let low = 0;
    if (sink !== undefined) { low = Infinity; for (const { g } of other.parts) { g.computeBoundingBox(); low = Math.min(low, g.boundingBox!.min.y); } low += sink; }
    for (const { g, sway, dry } of other.parts) this.parts.push({ g: put(g, x, y - low, z), sway, dry });
    for (const g of other.lights) this.lights.push(put(g, x, y - low, z));
    return this;
  }
  finish({ reach = .5, by = .42, moss = 0, mossTo = .4, seed = 3 }: Weather = {}): GroveModel {
    const stir = this.parts.some(part => part.sway), sways: number[] = [], p = vec(0, 0, 0), c = new THREE.Color(), green = new THREE.Color(INK.mossDark).lerp(new THREE.Color(INK.mossBlue), .4);
    if (stir) for (const { g, sway } of this.parts) { const at = g.getAttribute('position'), n = g.index?.count ?? at.count; for (let i = 0; i < n; i++) sways.push(sway ? sway(p.fromBufferAttribute(at, g.index ? g.index.getX(i) : i)) : 0); }
    const dry: boolean[] = []; if (moss) for (const part of this.parts) for (let i = part.g.index?.count ?? part.g.getAttribute('position').count; i > 0; i--) dry.push(!!part.dry);
    const geometry = join(this.parts.map(part => part.g)), at = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), color = geometry.getAttribute('color');
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i); c.setRGB(color.getX(i), color.getY(i), color.getZ(i));
      const up = n.getY(i);
      if (moss && !dry[i]) c.lerp(green, clamp(moss * smooth((mossTo - p.y + .22 * noise3(p.x * 2.6 + seed, p.y * 2, p.z * 2.6)) / mossTo) * (.55 + .45 * up), 0, 1));
      c.multiplyScalar(1 + .1 * Math.max(0, up) - .2 * Math.max(0, -up)); contact(c, Math.max(0, p.y), reach, by);
      color.setXYZ(i, c.r, c.g, c.b);
    }
    if (stir) geometry.setAttribute('aSway', new THREE.Float32BufferAttribute(sways, 1));
    return this.lights.length ? { geometry, glow: join(this.lights) } : { geometry };
  }
}

// ---- dynamite ---------------------------------------------------------------------------------------------------------------

/** One stick, lying along x about its middle: red paper, pale ends. */
function stick(dice: Dice, r = .072, long = .62, sides = 6): THREE.BufferGeometry {
  const own = dice.range(.84, 1.14), dark = new THREE.Color(INK.tntDark), end = new THREE.Color(INK.tntCap);
  return rod([-long / 2, 0, 0], [long / 2, 0, 0], r, r, sides, INK.tnt, (c, d) => { if (d.cap) { c.copy(end); return; } c.multiplyScalar(own).lerp(dark, clamp(-d.n.y * .55, 0, .6)); });
}
/** A fuse that stands out of a stick's end and curls over. */
const fuse = (from: V3, to: V3, up = .1): THREE.BufferGeometry => cord([from, [lerp(from[0], to[0], .45), Math.max(from[1], to[1]) + up, lerp(from[2], to[2], .45)], to], .017, INK.stem, 4, .1);
/** Seven sticks held together with a strap, lying along x about their middle. */
function bundle(dice: Dice, r = .078, long = .66): Bench {
  const b = new Bench();
  for (let i = 0; i < 7; i++) { const a = i / 6 * TAU, k = i < 6 ? r * 2.02 : 0; b.add(stick(dice, r, long * dice.range(.95, 1.03)), dice.range(-.025, .025), Math.sin(a) * k, Math.cos(a) * k); }
  const hex = (x: number, k: number): THREE.Vector3[] => Array.from({ length: 6 }, (_, j) => { const a = j / 6 * TAU; return vec(x, Math.sin(a) * k, Math.cos(a) * k); });
  b.add(loft([hex(-.075, r * 3), hex(-.06, r * 3.2), hex(.06, r * 3.2), hex(.075, r * 3)], INK.strap, (c, d) => c.multiplyScalar(d.seg === 1 ? 1.1 : .7), { caps: 0 }));
  b.add(fuse([long / 2 - .02, 0, 0], [long / 2 + .24, r * 1.4, r * 1.2], .06));
  return b;
}
/** Wisps of straw over a heap. */
function straws(dice: Dice, n: number, rx: number, rz: number, y: number, long = .3): THREE.BufferGeometry {
  const faces: [V3, V3, V3][] = [];
  for (let i = 0; i < n; i++) {
    const a = dice.range(0, TAU), k = Math.sqrt(dice.next()), x = Math.cos(a) * rx * k, z = Math.sin(a) * rz * k, w = dice.range(0, TAU), l = long * dice.range(.7, 1.3), c = Math.cos(w), s = Math.sin(w), up = dice.range(.02, .5) * l;
    faces.push([[x - s * .028, y, z + c * .028], [x + s * .028, y, z - c * .028], [x + c * l, y + up, z + s * l]]);
  }
  return rag(faces, STRAW, c => c.multiplyScalar(1.2));
}

// ---- sandbags ---------------------------------------------------------------------------------------------------------------

/** One full sack lying along x, its tied ear toward +x, and `poke` metres to +z: `sag` is how far its ends hang over what it lies on. */
function sack(dice: Dice, long: number, wide: number, high: number, sag = .03, poke = 0): THREE.BufferGeometry {
  const sides = 8, own = dice.next(), ink = blend(own < .5 ? blend(INK.sack, INK.canvasShade, .5 - own) : blend(INK.sack, INK.sackDark, own * 1.5 - .7), '#b08a58', dice.range(0, .4)), turn = dice.range(-.1, .1), seed = dice.range(0, 50), lift = dice.range(.02, .1);
  const ring = (t: number, w: number, h: number, y = 0, z = 0): THREE.Vector3[] => Array.from({ length: sides }, (_, j) => {
    // A soft square: flat under, full above.
    const a = (j + .5) / sides * TAU + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 2.7 + Math.abs(s) ** 2.7) ** (-1 / 2.7), x = t * long;
    return vec(x, high * .5 + y + s * k * h * high * .5 - sag * (t * 2) ** 2, c * k * w * wide * .5 + z + turn * x + .02 * noise3(t * 4 + seed, a));
  });
  const rings = [ring(-.5, .62, .36, -.03), ring(-.4, .94, .82), ring(-.02, 1.02, 1.06), ring(.36, .95, .8), ring(.475, .2, .26, lift * .6, poke * .7), ring(.585, .5, .3, lift * 1.4 + .02, poke)];
  return loft(rings, ink, (c, d) => {
    const t = d.p.x / long;
    if (d.ring === 4) c.set(INK.rope).multiplyScalar(.6); else if (d.ring === 5) c.multiplyScalar(1.2);
    // the creases between one sack and the next are dark, their crowns worn pale
    c.multiplyScalar(lerp(.6, 1.16, smooth((d.p.y + sag) / high + .12)) * (d.ring === 0 ? .78 : 1) * (1 + .07 * noise3(t * 5 + seed, d.p.y * 6, d.p.z * 5)));
  }, { smooth: true, soft: true, crown: [.03, .015] });
}
function bags(variant: number): GroveModel {
  const v = variant % 4, b = new Bench(), dice = new Dice(7301 + v * 97);
  const lay = (x: number, y: number, z: number, ry: number, long = .8, wide = .58, high = .4, sag = .03, rz = 0): void => { b.add(sack(dice, long, wide, high, sag, (Math.cos(ry) < 0 ? -1 : 1) * dice.range(.12, .3)), x, y, z, ry + dice.range(-.07, .07), dice.range(-.05, .05), rz + dice.range(-.03, .03)); };
  const back = Math.PI;
  if (v === 0) {
    [-1.13, -.38, .37, 1.12].forEach((x, i) => lay(x, -.03, dice.range(-.03, .03), i % 2 ? back : 0, .83, .66, .41, .01));
    [-1.02, -.3, .47, 1.16].forEach((x, i) => lay(x, .33, dice.range(-.04, .04), i % 3 ? 0 : back, .8, .57, .39, .05));
    [-.72, .06, .82].forEach((x, i) => lay(x, .67 - (i === 1 ? .03 : 0), dice.range(-.04, .04), i === 2 ? back : 0, .82, .5, .38, .07, i ? -.05 : .04));
  } else if (v === 1) {
    // Round the front of a hole, its ends bent back towards -Z.
    const on = (a: number, y: number, r: number, turn: number, long: number, wide: number, high: number, sag: number): void => lay(Math.sin(a) * r, y, Math.cos(a) * r - 1.62, a + turn, long, wide, high, sag);
    [-.74, -.25, .25, .74].forEach((a, i) => on(a, -.03, 1.78, i % 2 ? back : 0, .86, .64, .41, .01));
    [-.86, -.42, .04, .52].forEach((a, i) => on(a, .33, 1.76, i % 2 ? 0 : back, .8, .56, .39, .05));
    [-.62, -.14].forEach((a, i) => on(a, .67, 1.74, i ? 0 : back, .82, .5, .38, .07));
    lay(.72, .67, .13, 1.2, .78, .5, .36, .06, -.12);
  } else if (v === 2) {
    // The end of a wall, stepped down; one sack has burst and run out.
    [-.42, .36].forEach((x, i) => lay(x, -.03, 0, i ? 0 : back, .84, .66, .41, .01));
    lay(-.5, .33, .02, 0, .8, .58, .39, .05); lay(.16, .35, -.02, 1.45, .62, .52, .37, .03);
    lay(-.34, .69, 0, .12, .82, .5, .37, .08, -.06);
    lay(.62, .04, .34, .9, .66, .5, .33, .02, -.2);
    const cone = ([[.52, -.03], [.36, .07], [.15, .19]] as const).map(([r, y]) => Array.from({ length: 9 }, (_, q) => { const a = q / 9 * TAU, k = r * (1 + .3 * noise3(Math.cos(a) * 1.4 + 4, Math.sin(a) * 1.4, 2)); return vec(Math.cos(a) * k, y, Math.sin(a) * k * .8); }));
    b.add(loft(cone, blend(INK.pathWarm, '#dcc084', .6), (c, d) => c.multiplyScalar(.85 + 1.7 * Math.max(0, d.p.y)), { smooth: true, soft: true, caps: 2, crown: [0, .03] }), .26, 0, .62, -.5).fresh();
  } else {
    [-1.14, -.38, .38, 1.13].forEach((x, i) => lay(x, -.03, dice.range(-.05, .05), i % 2 ? 0 : back, .84, .64, .33, .01));
    [-.86, -.06].forEach((x, i) => lay(x, .25, dice.range(-.04, .04), i ? back : 0, .82, .54, .32, .07));
    lay(.82, .22, .06, .5, .8, .5, .32, .05, -.2);
    lay(1.02, .0, .47, -.5, .7, .5, .3, .02);
  }
  return b.finish({ reach: .55, by: .42, moss: .55, mossTo: .38, seed: v * 7 });
}

// ---- the stand for a printed sheet --------------------------------------------------------------------------------------------

function board(variant: number): GroveModel {
  const v = variant % 2, b = new Bench(), dice = new Dice(411 + v * 53), tilt = -BOARD_FACE.tilt * RAD, [, cy, cz] = BOARD_FACE.centre, front: V3 = [0, 0, 1];
  /** In the plane of the sheet: x across, y up the slope from its middle, z out of it. */
  const face = new Bench(), planks = v ? 5 : 6, tall = 3.74 / planks;
  for (let i = 0; i < planks; i++) {
    const y = -1.81 + tall * (i + .5), l = -2.44 - dice.range(0, .12), r = 2.44 + dice.range(0, .12), slant = dice.range(-.018, .018), z = -.03 - .05;
    face.add(beam(dice, [[l, y - slant, z], [r, y + slant, z]], tall * .965, .1, { up: front, ink: blend(INK.timber, INK.timberDark, .3 + dice.range(0, .4)), bevel: .03 }));
  }
  // The frame stands proud of the sheet, and outside it: nothing of it is square.
  const rail = (line: V3[], w: number): void => { face.add(beam(dice, line, w, .18, { up: front, ink: INK.timberPale, bevel: .04, vary: .07, full: false })); };
  if (v) { rail([[-2.45, -2.05, .03], [-2.36, .1, .04], [-2.5, 1.98, .03]], .27); rail([[2.38, -1.98, .03], [2.44, 0, .04], [2.36, 2.02, .03]], .27); }
  else { rail([[-2.38, -1.98, .03], [-2.44, .3, .04], [-2.36, 2.02, .03]], .27); rail([[2.52, -2.08, .03], [2.37, -.2, .04], [2.44, 1.98, .03]], .27); }
  const top = v ? .07 : -.06;
  rail([[-2.8, 1.9 + top, .08], [.2, 1.82, .09], [2.76, 1.88 - top, .08]], .29);
  rail([[-2.72, -1.88 - top, .08], [-.3, -1.82, .09], [2.8, -1.88 + top, .08]], .29);
  // Canvas is held by rope over the frame, its short end hooked over the hem.
  const tie = (x: number, y: number, dx: number, dy: number): void => { face.add(cord([[x + dx * .38, y + dy * .38, .05], [x + dx * .24, y + dy * .24, .22], [x - dx * .06, y - dy * .06, .03]], .045, INK.rope, 4, .22)); };
  for (const [x, y, dx, dy] of [[-1.9, 1.65, -.15, 1], ...(v ? [] : [[-.75, 1.65, .1, 1]]), [1.95, 1.65, .1, 1], [-2.2, -1.42, -1, 0], [2.2, -1.38, 1, 0]]) tie(x, y, dx, dy);
  b.take(face, 0, cy, cz, 0, tilt);
  // The posts it hangs on lean with it; two props keep it from going over.
  const on = (y: number, off: number): number => cz + (y - cy) * Math.tan(tilt) - off;
  for (const s of [-1, 1]) {
    const tip = s < 0 === !v ? 4.42 : 4.2, line = [-.35, .8, 2.5, tip].map((y, i) => [s * (2.5 + [.16, .02, .1, -.02][i]) + dice.range(-.03, .03), y, on(y, .2)] as const);
    b.add(beam(dice, line, .38, .36, { up: front, full: true, bevel: .11, ink: v ? blend(INK.barkPale, INK.timber, .92) : blend(INK.timberDark, INK.timber, .3), taper: .84, vary: .06 }));
    b.add(beam(dice, [[s * 1.72, -.3, -1.42], [s * 1.8, 2.75, -.14]], .24, .22, { full: true, bevel: .06, ink: INK.timberDark, up: front }));
    b.add(lash([line[2][0] + (line[3][0] - line[2][0]) * .62, 3.62, on(3.62, .2)], [0, 1, Math.tan(tilt)], .245, .3, INK.rope, 8));
  }
  if (v === 0) {
    // On the top rail: the sappers' mark.
    b.take(new Bench().add(cutout(star(9, .5, .28, dice), .1, .03, CHALK, undefined, true)).add(cutout(star(7, .24, .13), .05, .015, INK.hazardInk), 0, 0, .1), .25, 4.24, on(4.24, .04), 0, tilt, .1);
  } else {
    // A gable of two boards to keep the rain off, and somebody's hat on the taller post.
    b.add(beam(dice, [[-2.95, 3.82, on(3.82, .06)], [.12, 4.66, on(4.66, .06)]], .28, .12, { up: front, ink: INK.timber, bevel: .035 }));
    b.add(beam(dice, [[2.9, 3.86, on(3.86, .1)], [-.16, 4.62, on(4.62, .1)]], .28, .12, { up: front, ink: INK.timberPale, bevel: .035 }));
    b.take(hat(dice), 2.5, 4.34, on(4.34, .2), .3, .1, -.2, 1.1);
  }
  return b.finish({ reach: .9, by: .5, moss: .5, mossTo: .55, seed: v * 5 });
}

// ---- what fires burn in ---------------------------------------------------------------------------------------------------------

const COAL = '#26222a', EMBER = '#d8641c';
/** A bit of something: five sides and a crown. */
function lump(dice: Dice, wide: number, high: number, ink: Ink): THREE.BufferGeometry {
  const ring = (k: number, y: number): THREE.Vector3[] => Array.from({ length: 5 }, (_, j) => { const a = j / 5 * TAU, r = wide * k * dice.range(.44, .56); return vec(Math.cos(a) * r, y + dice.range(-.08, .08) * high, Math.sin(a) * r); });
  const own = dice.range(.85, 1.2); return loft([ring(1.1, -.04), ring(.72, high)], ink, (c, d) => c.multiplyScalar(own * (d.cap ? 1.5 : .9 + .16 * (d.side % 2))), { caps: 2, crown: [0, high * .16] });
}
/** A bed of coals `r` wide whose top is at y = 0, and the cracks that still glow between them. */
function coals(b: Bench, dice: Dice, r: number, y: number, n = 7): void {
  const disc = (k: number, h: number): THREE.Vector3[] => Array.from({ length: 8 }, (_, j) => vec(Math.cos(j / 8 * TAU) * k, h, Math.sin(j / 8 * TAU) * k));
  b.add(loft([disc(r, y - .16), disc(r * .97, y - .05)], '#1b181d', undefined, { caps: 2 }));
  // The heat is under them: a dull disc, darker to its rim, that shows wherever two lumps do not meet.
  b.glow(loft([disc(r * .8, y - .045), disc(r * .5, y - .02)], EMBER, (c, d) => c.multiplyScalar(d.cap || d.ring ? Math.max(.42, 1 - Math.hypot(d.p.x, d.p.z) / r * 1.2) : .12), { caps: 2, smooth: true }));
  for (let i = 0; i < n; i++) {
    const a = i / (n - 1) * TAU + dice.range(-.12, .12), k = i < n - 1 ? r * .6 : r * .08, s = r * (i < n - 1 ? dice.range(.5, .64) * 6 / (n - 1) ** .9 : .5);
    b.add(lump(dice, s, r * .3, COAL), Math.cos(a) * k, y - .05, Math.sin(a) * k, a);
  }
}
/** An iron hoop lying level: flat outside, open. */
function hoop(r: number, tall: number, thick: number, sides: number, ink: Ink = IRON, squash = 1): THREE.BufferGeometry {
  const ring = Array.from({ length: sides + 1 }, (_, i) => { const a = i % sides / sides * TAU, c = Math.cos(a), s = Math.sin(a) * squash; return [[r, -tall / 2], [r + thick, -tall * .3], [r + thick, tall * .3], [r, tall / 2]].map(([k, y]) => vec(c * k, y, s * k)); });
  return loft(ring, ink, (c, d) => c.multiplyScalar(d.side === 2 ? 1.5 : d.side === 1 ? 1.05 + .14 * Math.sin(d.seg * 2.3) : .6), { caps: 0, loop: true });
}
function brazier(variant: number): GroveModel {
  const v = variant % 3, b = new Bench(), dice = new Dice(911 + v * 37), mouth = BRAZIER_MOUTH[v];
  /** An open basket of bars, its mouth at y = 0. */
  const basket = (r: number, foot: number, deep: number, bars: number): Bench => {
    const k = new Bench();
    k.add(hoop(r, .11, .05, 10, STEEL)); k.add(hoop(lerp(foot, r, .55) + .01, .08, .035, 7), 0, -deep * .56);
    for (let i = 0; i < bars; i++) {
      const a = i / bars * TAU + .2, at = (q: number, y: number): V3 => [Math.cos(a) * q, y, Math.sin(a) * q], out = dice.range(.05, .12);
      k.add(strap([at(foot * .9, -deep), at(lerp(foot, r, .66) + .03, -deep * .5), at(r + .03, .02), at(r + out, .19)], .09, .055, [Math.cos(a), 0, Math.sin(a)]));
    }
    k.add(loft([0, .08].map(y => Array.from({ length: 7 }, (_, j) => vec(Math.cos(j / 7 * TAU) * foot, y - deep - .03, Math.sin(j / 7 * TAU) * foot))), IRON, undefined, { caps: 3 }));
    return k;
  };
  if (v === 0) {
    b.take(basket(.43, .24, .5, 7), 0, mouth);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * TAU + .5, at = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
      b.add(strap([at(.66, -.12), at(.42, .4), at(.21, .72), at(.36, 1.0)], .13, .1, [-Math.sin(a), 0, Math.cos(a)]));
    }
    b.add(lash([0, .7, 0], [0, 1, 0], .26, .15, STEEL, 8));
    coals(b, dice, .38, mouth, 7);
  } else if (v === 1) {
    [[1.0, .26, .94], [.74, .26, .72]].forEach(([w, h, d], i) => b.add(stone(dice, w, h + .06, d, i ? ROCK : ROCK_DARK, 7, .16), i * .03, i * .22, 0));
    const bowl = [[.2, .42], [.36, .5], [.58, .78], [.64, .94], [.58, 1.0], [.48, .93]];
    b.add(loft(bowl.map(([r, y]) => Array.from({ length: 10 }, (_, j) => vec(Math.cos(j / 10 * TAU) * r, y, Math.sin(j / 10 * TAU) * r))), IRON, (c, d) => c.multiplyScalar(d.seg === 3 ? 1.75 : d.seg === 4 ? .5 : .85 + .1 * (d.side % 2) + .12 * d.seg), { caps: 0 }));
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + .55, at = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
      b.add(beam(dice, [at(.42, .3), at(.65, .66), at(.73, 1.02), at(.63, 1.2)], .15, .08, { ink: STEEL, end: STEEL, up: [Math.cos(a), 0, Math.sin(a)], bevel: .02, taper: .6, vary: .06 }));
    }
    coals(b, dice, .5, mouth, 8);
  } else {
    b.add(beam(dice, [[.08, -.35, 0], [-.07, .6, .03], [.06, 1.2, -.02], [0, 1.66, 0]], .24, .23, { full: true, bevel: .07, ink: blend(INK.timberDark, INK.timber, .4), up: [0, 0, 1], taper: .8 }));
    b.take(basket(.42, .18, .5, 6), 0, mouth);
    b.add(lash([.03, 1.08, -.01], [0, 1, 0], .14, .26));
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + .9; b.add(stone(dice, dice.range(.4, .54), dice.range(.22, .34), .4, i ? ROCK_DARK : ROCK, 6, .12), Math.cos(a) * .25, 0, Math.sin(a) * .25, a); }
    coals(b, dice, .37, mouth, 6);
  }
  return b.finish({ reach: .6, by: .4, moss: v ? .5 : .2, mossTo: .3, seed: v });
}
function campfire(): GroveModel {
  const b = new Bench(), dice = new Dice(5521), char = new THREE.Color('#1d191c'), wood = blend(INK.barkPale, INK.timberPale, .55);
  const disc = (r: number, y: number, n: number): THREE.Vector3[] => Array.from({ length: n }, (_, j) => vec(Math.cos(j / n * TAU) * r, y, Math.sin(j / n * TAU) * r));
  b.add(loft([disc(1.0, -.05, 12), disc(.95, .035, 12)], INK.scorch, (c, d) => { if (d.cap && Math.hypot(d.p.x, d.p.z) < .1) c.lerp(new THREE.Color(INK.ash), .35); }, { caps: 2, crown: [0, .05] }));
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU + dice.range(-.06, .06), big = i % 3 === 1 ? 1.24 : dice.range(.9, 1.05);
    b.add(stone(dice, .58 * big, dice.range(.26, .34) * big, .42 * big, blend(ROCK, ROCK_DARK, dice.next()), 6, .1), Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05, -a + Math.PI / 2, 0, dice.range(-.1, .1));
  }
  // Three logs thrown over each other: burnt to charcoal where they cross, their ends still wood.
  for (const [a, low, high, y0, y1, r, bend] of [[.5, -1.02, .92, .16, .2, .15, .05], [1.62, -.86, 1.0, .5, .17, .135, -.04], [2.62, -.94, .96, .2, .56, .13, .03]] as const) {
    const at = (t: number): V3 => { const k = lerp(low, high, t), w = bend * Math.sin(t * Math.PI); return [Math.cos(a) * k - Math.sin(a) * w, lerp(y0, y1, t), Math.sin(a) * k + Math.cos(a) * w]; }, seed = a * 7;
    b.add(beam(dice, [0, .27, .5, .73, 1].map(at), r * 2, r * 1.9, { full: true, bevel: r * .56, ink: wood, girths: [1.04, 1, .86, .94, .98], vary: .06 }), 0, 0, 0);
    const burnt = b.last(), p = burnt.getAttribute('position'), c = burnt.getAttribute('color'), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const out = Math.hypot(p.getX(i), p.getZ(i)); k.setRGB(c.getX(i), c.getY(i), c.getZ(i)).lerp(char, smooth((.86 - out + .1 * noise3(p.getX(i) * 5 + seed, p.getY(i) * 5, p.getZ(i) * 5)) / .3)); c.setXYZ(i, k.r, k.g, k.b); }
  }
  b.glow(loft([disc(.5, .05, 8), disc(.24, .12, 8)], EMBER, (c, d) => c.multiplyScalar(d.cap ? .9 : d.ring ? .8 : .12), { caps: 2, smooth: true }));
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 1.1, s = dice.range(.24, .32); b.add(lump(dice, s, .15, COAL), Math.cos(a) * .36, .04, Math.sin(a) * .36, a); }
  return b.finish({ reach: .3, by: .35, moss: .2, mossTo: .14 });
}

// ---- rope fences and walkways ----------------------------------------------------------------------------------------------------

const PALE = new THREE.Color(INK.chalk).multiplyScalar(.86), DARK = new THREE.Color(INK.cloth).multiplyScalar(.62);
/** A little three-cornered flag hanging from (x, y, z), its cloth blown a little to one side. */
function pennant(at: V3, wide: number, long: number, turn: number, blow: number, ink: THREE.Color): THREE.BufferGeometry {
  const c = Math.cos(turn), s = Math.sin(turn), p = (u: number, v: number, w: number): V3 => [at[0] + c * u - s * w, at[1] - v, at[2] + s * u + c * w], a = p(-wide / 2, -.02, 0), b = p(wide / 2, -.02, 0), d = p(-wide * .27, long * .48, blow), e = p(wide * .3, long * .46, blow * 1.3), f = p(wide * .04, long, blow * .5);
  return rag([[a, d, b], [b, d, e], [d, f, e]], ink, (k, q, back) => k.multiplyScalar(lerp(1.05, .82, (at[1] - q[1]) / long) * (back ? .9 : 1)));
}
function fence(variant: number): GroveModel {
  const v = variant % 3, b = new Bench(), dice = new Dice(2203 + v * 71);
  const stake = (x: number, tall: number, lean: number, z = 0, tip = 0): V3 => {
    const knee = lean * .4 + dice.range(-.03, .03), top: V3 = [x + lean, tall, z + tip];
    b.add(beam(dice, [[x, -.38, z], [x + knee, tall * .52, z + tip * .5], [x + lean * .97, tall * .93, z + tip * .94], top], .15, .14, { full: true, bevel: .045, up: [0, 0, 1], ink: blend(INK.timber, INK.barkPale, dice.range(0, .22)), taper: .66 }));
    return [lerp(x + knee, x + lean, .78), tall * .87, z + tip * .84];
  };
  const quiver = (a: V3, c: V3) => (p: THREE.Vector3): number => { const t = clamp((p.x - a[0]) / (c[0] - a[0] || 1), 0, 1); return .04 * Math.sin(t * Math.PI) + .08 * clamp((lerp(a[1], c[1], t) - p.y - .22) / .4, 0, 1) * Math.min(1, Math.sin(t * Math.PI) * 2.4 + .25); };
  const rope = (a: V3, c: V3, dip: number, flags: number): void => {
    const line = hang(a, c, dip, 5), sway = quiver(a, c); b.loose(cord(line, .036, INK.rope, 4), sway);
    for (let i = 0; i < flags; i++) { const t = (i + .55 + dice.range(-.1, .1)) / flags, x = lerp(a[0], c[0], t); b.loose(pennant([x, lerp(a[1], c[1], t) - dip * 4 * t * (1 - t), lerp(a[2], c[2], t)], .32, dice.range(.36, .46), Math.atan2(c[2] - a[2], c[0] - a[0]) + dice.range(-.2, .2), dice.range(.03, .1), (i + v) % 2 ? DARK : PALE), sway); }
  };
  const knot = (p: V3): void => { b.add(lash(p, [0, 1, 0], .085, .13, INK.rope, 5)); };
  if (v === 0) {
    const p = [stake(-1.92, 1.22, .06), stake(.08, 1.12, -.12, .05, .06), stake(1.9, 1.26, .1)];
    p.forEach(knot); rope(p[0], p[1], .2, 4); rope(p[1], p[2], .16, 4);
  } else if (v === 1) {
    const p = [stake(-1.9, 1.16, -.12), stake(1.86, 1.24, .14, 0, .05)];
    p.forEach(knot); rope(p[0], p[1], .36, 8);
  } else {
    const p = [stake(-1.92, 1.24, .1), stake(-.12, 1.08, .16, 0, .1)];
    p.forEach(knot); rope(p[0], p[1], .2, 4);
    // Something went through it here: the rope lies on the ground, the last stake is a splinter.
    const line: V3[] = [p[1], [.42, .5, .16], [.78, .1, .26], [1.2, .03, .2], [1.55, .035, .42], [1.9, .03, .34]], still = (q: THREE.Vector3): number => .05 * smooth(q.y / .5) * smooth((q.x + .1) / .5);
    b.loose(cord(line, .036, INK.rope, 4), still);
    b.loose(pennant([.33, .6, .14], .3, .4, .5, .05, PALE), still);
    for (const [x, z, a, ink] of [[1.0, .24, .3, DARK], [1.5, .38, -.4, PALE]] as const) b.add(put(pennant([0, 0, 0], .32, .42, 0, .05, ink), x, .06, z, a, 1, -1.45));
    b.add(beam(dice, [[1.86, -.3, 0], [1.9, .2, 0], [1.96, .5, .03]], .16, .15, { full: true, bevel: .045, up: [0, 0, 1], jag: 2, ink: INK.timber }));
    b.add(beam(dice, [[.98, .07, -.24], [1.72, .09, -.3]], .13, .12, { full: true, bevel: .04, jag: 1, taper: .7, ink: INK.timber }));
  }
  return b.finish({ reach: .5, by: .42, moss: .5, mossTo: .35, seed: v });
}
function duckboard(variant: number): GroveModel {
  const v = variant % 2, b = new Bench(), dice = new Dice(631 + v * 29), n = 7, gone = v ? 4 : 2;
  for (const x of [-.72, .7]) b.add(beam(dice, [[x, .01, -1], [x + dice.range(-.03, .03), .01, 1]], .16, .1, { ink: INK.timberDark, bevel: .015 }));
  for (let i = 0; i < n; i++) {
    const z = -.87 + i * .29, ink = blend(INK.timberPale, INK.canvasShade, dice.range(.05, .4)), skew = dice.range(-.035, .035), lift = (x: number): number => .088 + .012 * Math.sin(x * 2 + i * 1.7), l = -1.08 + dice.range(-.04, .06), r = 1.08 + dice.range(-.06, .04), o = { ink, vary: .12, roll: dice.range(-.1, .1), bevel: .024, end: INK.canvasShade };
    if (i === gone) {
      // Trodden through: one half has dropped, the other stands up.
      const at = v ? .24 : -.3;
      b.add(beam(dice, [[l, lift(l), z - skew], [at - .1, v ? .03 : .17, z]], .24, .062, { ...o, jag: 2 }));
      b.add(beam(dice, [[at + .14, v ? .16 : .02, z + .03], [r, lift(r), z + skew]], .24, .062, { ...o, jag: 1 }));
    } else if (v && i === 1) b.add(beam(dice, [[l + .12, lift(l), z + .06], [r + .1, lift(r), z - .1]], .25, .062, o));
    else b.add(beam(dice, [[l, lift(l), z - skew], [0, lift(0) - .008, z], [r, lift(r), z + skew]], .245, .062, o));
    if (i !== gone) for (const x of [-.72, .7]) b.add(rag([[[x - .03, .127, z], [x, .127, z + .032], [x + .03, .127, z]], [[x - .03, .127, z], [x + .03, .127, z], [x, .127, z - .032]]], IRON));
  }
  return b.finish({ reach: .12, by: .3, moss: .3, mossTo: .1, seed: v * 3 });
}

// ---- stores ----------------------------------------------------------------------------------------------------------------------

/** A spoked wheel standing across z, its hub at the middle; `arc` of its rim is left (1: all of it). */
function wheel(dice: Dice, r: number, arc = 1): Bench {
  const b = new Bench(), n = 12, whole = arc >= 1, steps = Math.round(n * arc), w = .06;
  const rings = Array.from({ length: steps + 1 }, (_, i) => { const a = (whole ? i % n : i) / n * TAU, c = Math.cos(a), s = Math.sin(a); return [[r * .8, -w], [r * .8, w], [r, w], [r, -w]].map(([k, z]) => vec(c * k, s * k, z)); });
  b.add(loft(rings, INK.timberPale, (c, d) => { if (d.cap) c.set(INK.heart); else if (d.side === 2) c.copy(STEEL).multiplyScalar(.9); else c.multiplyScalar(d.side === 1 || d.side === 3 ? 1 + .14 * (d.seg % 2) : .5); }, whole ? { caps: 0, loop: true } : { caps: 3 }));
  for (let i = 0; i < 6; i++) {
    const a = (i + .5) / 6 * TAU, kept = whole || a < arc * TAU, reach = kept ? r * .84 : r * dice.range(.42, .6), c = Math.cos(a), s = Math.sin(a);
    b.add(strap([[c * r * .14, s * r * .14, 0], [c * reach, s * reach, 0]], .1, .07, [0, 0, 1], INK.timberPale));
  }
  b.add(rod([0, 0, -.14], [0, 0, .14], r * .21, r * .21, 7, INK.timberDark, (c, d) => { if (d.cap) c.copy(STEEL); }, 3, .03));
  return b;
}
function cart(): GroveModel {
  const b = new Bench(), dice = new Dice(8807), up = new Bench();
  // Built standing, load side up: x along it, the shafts toward +x; then it is thrown on its side.
  const bed = .12, wide = .98, long = 1.5;
  for (let i = 0; i < 4; i++) { const z = (i - 1.5) * wide / 4; up.add(beam(dice, [[-long / 2 + dice.range(-.06, .03), bed, z], [long / 2 + dice.range(-.03, .06), bed, z]], wide / 4 * .95, .07, { ink: INK.timber })); }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) up.add(beam(dice, [[-long / 2 - .02, bed + .16 + i * .24, s * (wide / 2 + .02 + i * .03)], [long / 2 + dice.range(0, .06), bed + .16 + i * .24, s * (wide / 2 + .02 + i * .03)]], .225, .07, { up: [0, 0, s], ink: i ? INK.timberPale : INK.timber }));
    for (const x of [-.56, .56]) up.add(strap([[x, bed - .06, s * (wide / 2 + .07)], [x, bed + .55, s * (wide / 2 + .13)]], .13, .08, [0, 0, s], INK.timberDark));
    up.add(beam(dice, [[-long / 2 - .05, bed - .1, s * .36], [long / 2, bed - .1, s * .38], [long / 2 + .4, bed - .02, s * .42], [long / 2 + .72, bed + .14, s * .4]], .125, .12, { bevel: .035, ink: INK.timberPale, taper: .8 }));
  }
  up.add(beam(dice, [[-long / 2, bed + .26, -wide / 2], [-long / 2 - .03, bed + .26, wide / 2]], .42, .07, { up: [-1, 0, 0], ink: INK.timber }));
  up.add(strap([[long / 2 + .62, bed + .12, -.5], [long / 2 + .64, bed + .12, .5]], .11, .11, [0, 1, 0], INK.timberDark));
  up.add(strap([[-.1, -.06, -.8], [-.1, -.06, .66]], .14, .14, [0, 1, 0], INK.timberDark));
  up.take(wheel(dice, .6), -.1, -.06, -.8, 0, .1, .3);
  b.take(up, -.12, 0, -.3, .12, 64 * RAD, .06, 1, .05);
  // The other wheel came off first.
  b.take(wheel(dice, .6, .62), -.86, .1, .62, .5, -80 * RAD, .4);
  // Its load: still packed in the corner, on the lip, and all over the ground.
  b.take(bundle(dice), .2, .42, -.02, .15, .3, .12);
  b.take(bundle(dice), -.12, .25, .5, -.42, .5); b.take(bundle(dice), .84, .24, .52, .9, .1);
  for (const [x, y, z, a] of [[.36, .07, .94, .3], [1.2, .07, .12, 2.1], [-.44, .07, .98, 1.0]] as const) b.add(stick(dice, .078, .66), x, y, z, a);
  b.add(fuse([.06, .08, 1.03], [-.12, .03, 1.12], .05));
  return b.finish({ reach: .35, by: .34, moss: .35, mossTo: .22 });
}
function openBox(variant: number): GroveModel {
  const v = variant % 2, b = new Bench(), dice = new Dice(1471 + v * 17), w = 1.16, d = .8, h = .56, box = new Bench(), front: V3 = [0, 0, 1];
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const y = .15 + i * .27; if (v && s === 1 && i) box.add(beam(dice, [[-w / 2, y, s * d / 2], [.12, y - .02, s * d / 2]], .26, .07, { up: [0, 0, s], ink: INK.timberPale, jag: 2 }));
    else box.add(beam(dice, [[-w / 2, y, s * d / 2], [w / 2, y + dice.range(-.015, .015), s * d / 2]], .26, .07, { up: [0, 0, s], ink: i ? INK.timberPale : INK.timber }));
    box.add(beam(dice, [[s * (w / 2 - .035), y, -d / 2], [s * (w / 2 - .035), y, d / 2]], .26, .07, { up: [s, 0, 0], ink: i ? INK.timberPale : INK.timber }));
  }
  for (const s of [-1, 1]) for (const x of [-1, 1]) box.add(beam(dice, [[x * (w / 2 - .1), 0, s * (d / 2 + .055)], [x * (w / 2 - .1), h + .02, s * (d / 2 + .055)]], .15, .06, { up: [0, 0, s], ink: INK.timberDark }));
  for (const s of [-1, 1]) box.add(cord(curve([[s * (w / 2 + .01), .36, -.2], [s * (w / 2 + .12), .25, -.08], [s * (w / 2 + .12), .25, .08], [s * (w / 2 + .01), .36, .2]], 5), .032, INK.rope, 4));
  box.add(cutout(star(7, .19, .1, dice), .025, .008, CHALK), v ? -.06 : 0, .25, d / 2 + .035, 0, 0, .2);
  box.add(heap(w * .47, d * .44, v ? .2 : .12, 8, STRAW, 3 + v, (c, q) => c.multiplyScalar(q.ring % 2 ? 1.1 : .85), .1), 0, v ? .3 : .36, 0);
  if (v === 0) {
    for (let i = 0; i < 6; i++) box.add(stick(dice, .078, .66), -.43 + i * .172, .5 + .025 * Math.sin(i * 1.9), .01, Math.PI / 2 + dice.range(-.05, .05), 0, 0);
    box.add(stick(dice, .078, .66), -.17, .64, .03, 1.2); box.add(stick(dice, .078, .66), .14, .645, -.02, 1.95); box.add(stick(dice, .078, .64), .33, .62, .22, .3, 0, .12);
    box.add(fuse([-.05, .64, .33], [.02, .56, .52], .06)); box.add(straws(dice, 13, w * .5, d * .52, .53, .26));
  } else {
    box.add(stick(dice, .084, .7), -.14, .53, .03, .5, 0, .12); box.add(stick(dice, .084, .68), .22, .5, -.04, -.35, 0, -.08);
    box.add(straws(dice, 26, w * .5, d * .5, .46, .28));
  }
  b.take(box, v ? .14 : .1, 0, -.04, v ? -.16 : .1, 0, v ? .05 : 0, 1, .03);
  // The lid, prised off.
  const lid = new Bench();
  for (let i = 0; i < 3; i++) lid.add(beam(dice, [[-.6, (i - 1) * .27, 0], [.6 + dice.range(-.04, .04), (i - 1) * .27, 0]], .255, .06, { up: front, ink: INK.timberPale }));
  for (const x of [-.4, .4]) lid.add(beam(dice, [[x, -.4, .055], [x + .03, .4, .055]], .13, .055, { up: front, ink: INK.timberDark }));
  if (v) { b.take(lid, -.42, .05, .7, .5, -1.52, 0, .94); b.add(straws(dice, 6, .3, .2, .03, .3), .5, 0, .62); } else b.take(lid, -.62, .4, .3, -1.0, -.34, .06, .94);
  return b.finish({ reach: .3, by: .36, moss: .35, mossTo: .16, seed: v });
}

const KEG: readonly (readonly [number, number])[] = [[.27, 0], [.335, .2], [.365, .45], [.335, .7], [.27, .9]];
const girth = (y: number): number => { for (let i = 1; i < KEG.length; i++) if (y <= KEG[i][1]) return lerp(KEG[i - 1][0], KEG[i][0], (y - KEG[i - 1][1]) / (KEG[i][1] - KEG[i - 1][1])); return KEG[4][0]; };
/** A whole keg on its foot. */
function keg(dice: Dice, standing: boolean): Bench {
  const b = new Bench(), n = 10, tone = Array.from({ length: n }, () => dice.range(.84, 1.16)), ring = (r: number, y: number): THREE.Vector3[] => Array.from({ length: n }, (_, j) => vec(Math.cos(j / n * TAU) * r, y, Math.sin(j / n * TAU) * r));
  b.add(loft([...KEG.map(([r, y]) => ring(r, y)), ring(.225, .9), ring(.225, .85)], INK.timber, (c, d) => { if (d.cap) c.set(d.cap === 2 ? INK.timberPale : INK.timberDark).multiplyScalar(.96); else c.multiplyScalar(d.seg === 4 ? 1.5 : d.seg === 5 ? .5 : tone[d.side]); }, { caps: standing ? 2 : 3 }));
  for (const [y, h] of [[.09, .085], [.27, .065], [.63, .065], [.81, .085]]) b.add(band(y, h, n));
  if (standing) b.add(rod([0, .84, .1], [0, .9, .1], .055, .045, 6, INK.canvasShade, undefined, 2));
  return b;
}
function band(y: number, h: number, n: number): THREE.BufferGeometry {
  const at = (yy: number, out: number): THREE.Vector3[] => Array.from({ length: n }, (_, j) => vec(Math.cos(j / n * TAU) * (girth(yy) + out), yy, Math.sin(j / n * TAU) * (girth(yy) + out)));
  return loft([at(y - h / 2, .022), at(y + h * .3, .024), at(y + h / 2, .001)], IRON, (c, d) => c.multiplyScalar(d.seg ? 1.7 : 1.05 + .16 * Math.sin(d.side * 2.1)), { caps: 0 });
}
const POWDER = '#2a2830';
/** The mark on what goes off: a burst of chalk, on the side of a keg toward +z. */
function burst(dice: Dice, r = .17): THREE.BufferGeometry {
  return cutout(star(7, r, r * .46, dice), .03, .008, CHALK);
}
function kegs(variant: number): GroveModel {
  const v = variant % 3, b = new Bench(), dice = new Dice(3301 + v * 41);
  if (v === 0) {
    b.take(keg(dice, true).add(burst(dice, .2), .02, .45, .345, .05), 0, 0, 0, .1, .02, -.05, 1, .03);
    b.add(cord(curve([[.05, .9, .1], [.06, 1.02, .12], [.17, 1.04, .22], [.24, .97, .34]], 4), .024, INK.stem, 4, .1));
  } else if (v === 1) {
    b.take(keg(dice, false).add(burst(dice, .2), .02, .45, .345, .05), -.42, 0, .1, .35, -.1, -1.5, 1, .04);
    b.add(heap(.32, .22, .13, 7, POWDER, 4), .14, 0, .06, .5).fresh();
  } else {
    // Gone off with a sigh rather than a bang: it lies there split open like a joke cigar, and the powder has run out.
    const k = new Bench(), n = 8, ring = (r: number, y: number): THREE.Vector3[] => Array.from({ length: n }, (_, j) => vec(Math.cos(j / n * TAU) * r, y, Math.sin(j / n * TAU) * r));
    k.add(loft([ring(.25, .03), ring(.28, .1)], INK.timberDark, undefined, { caps: 1 }));
    for (let i = 0; i < n; i++) {
      const a = (i + .5) / n * TAU, c = Math.cos(a), s = Math.sin(a), open = dice.range(.7, 1.3), long = i % 5 === 1 ? .5 : dice.range(.85, 1.1), at = (r: number, y: number): V3 => [c * r, y, s * r];
      k.add(strap([at(.265, 0), at(.345, .27), at(.37, .5), at(.37 + .27 * open * long, .5 + .36 * long)], .275, .055, [c, 0, s], blend(INK.timber, INK.timberPale, .3).multiplyScalar(dice.range(.8, 1.2)), 1.02));
    }
    k.add(band(.1, .1, n)).add(band(.33, .08, n), 0, 0, .01, 0, .07, .1, 1.06);
    k.add(loft([ring(.33, .4), ring(.2, .56)], POWDER, (c, d) => c.multiplyScalar(d.cap ? 1.3 : 1), { caps: 2, crown: [0, .05], smooth: true, soft: true }));
    b.take(k, -.36, 0, -.2, -.62, 0, -1.32, .88, .05);
    b.add(heap(.44, .34, .2, 7, POWDER, 7), .28, 0, .28, -.6);
  }
  return b.finish({ reach: .35, by: .35, moss: v === 2 ? 0 : .3, mossTo: .18, seed: v });
}

const CABLE = '#23252e';
function reel(variant: number): GroveModel {
  const v = variant % 2, b = new Bench(), dice = new Dice(5011 + v * 23), k = new Bench(), n = 12;
  /** Its axle along z, its middle at the origin. */
  for (const s of [-1, 1]) {
    const ring = (r: number, z: number): THREE.Vector3[] => Array.from({ length: n }, (_, j) => { const a = (j + .5) / n * TAU, q = v && s > 0 && (j === 2 || j === 3) ? r * .7 : r; return vec(Math.cos(a) * q, Math.sin(a) * q, z); });
    k.add(loft([ring(.5, s * .24), ring(.5, s * .3), ring(.455, s * .33)], INK.timber, (c, d) => c.multiplyScalar(d.cap ? 1.02 : d.seg ? 1.5 : .95 + .1 * (d.side % 2))));
    for (const a of [.35, .35 + Math.PI / 2]) k.add(strap([[Math.cos(a) * -.42, Math.sin(a) * -.42, s * .345], [Math.cos(a) * .42, Math.sin(a) * .42, s * .345]], .15, .06, [0, 0, s], INK.timberPale));
    k.add(rod([0, 0, s * .3], [0, 0, s * .43], .11, .09, 7, IRON, (c, d) => { if (d.cap) c.set('#15151a'); }, 2));
  }
  const coil = [-.24, -.15, -.1, .02, .07, .17, .24].map((z, i) => Array.from({ length: 9 }, (_, j) => vec(Math.cos(j / 9 * TAU) * (i % 2 ? .4 : .34), Math.sin(j / 9 * TAU) * (i % 2 ? .4 : .34), z)));
  k.add(loft(coil, CABLE, (c, d) => c.multiplyScalar(d.ring % 2 ? 1.9 : .7), { caps: 0, smooth: true }));
  if (v === 0) {
    b.take(k, 0, 0, 0, .6, 0, 0, 1, .03);
    b.add(cord(curve([[.24, .3, .2], [.3, .12, .42], [.12, .035, .62], [-.2, .035, .6], [-.34, .04, .78], [-.1, .035, .92]], 9), .038, CABLE, 4, .3));
    b.add(stone(dice, .24, .17, .22, ROCK, 5), .36, 0, -.04); b.add(stone(dice, .2, .14, .2, ROCK_DARK, 5), -.36, 0, .04);
  } else {
    b.take(k, -.1, 0, -.14, .3, -1.32, 0, 1, .05);
    b.add(cord(curve([[.2, .34, .14], [.44, .1, .2], [.42, .035, .46], [.02, .035, .5], [-.34, .035, .62], [-.14, .035, .82], [.3, .035, .74], [.66, .035, .86], [.86, .035, .66]], 16), .038, CABLE, 4, .3));
  }
  return b.finish({ reach: .3, by: .34, moss: .2, mossTo: .12, seed: v });
}

// ---- tools, and who had them -----------------------------------------------------------------------------------------------------

const EARTH: Brush = (c, d) => { c.lerp(new THREE.Color(INK.dug), clamp(d.p.y * 1.6 + .25 * noise3(d.p.x * 6, d.p.y * 6, d.p.z * 6), 0, .8)); };
function spade(variant: number): GroveModel {
  const v = variant % 2, b = new Bench(), dice = new Dice(6101 + v * 13), front: V3 = [0, 0, 1];
  if (v === 0) {
    b.add(heap(.6, .5, .34, 9, INK.dugDark, 12, EARTH, .2)); b.add(heap(.28, .24, .17, 6, INK.dugDark, 3, EARTH, .2), .52, 0, .24);
    const s = new Bench();
    s.add(cutout([[-.19, .24], [-.18, -.06], [0, -.24], [.18, -.06], [.19, .24]], .055, .02, STEEL, undefined, true), 0, .34, -.02);
    s.add(beam(dice, [[0, .42, .02], [.03, .85, .01], [0, 1.24, 0]], .085, .08, { bevel: .026, up: front, ink: INK.timberPale }));
    s.add(beam(dice, [[-.17, 1.32, 0], [.17, 1.34, 0]], .1, .1, { full: true, bevel: .03, up: front, ink: INK.timber }));
    for (const x of [-1, 1]) s.add(strap([[x * .01, 1.15, 0], [x * .125, 1.32, 0]], .06, .06, front, INK.timberPale));
    b.take(s, -.02, 0, .02, .35, -.1, -.14);
  } else {
    const ring = (r: number, y: number): THREE.Vector3[] => Array.from({ length: 9 }, (_, j) => vec(Math.cos(j / 9 * TAU) * r, y, Math.sin(j / 9 * TAU) * r));
    b.add(loft([ring(.23, -.03), ring(.285, .27), ring(.3, .3), ring(.33, .42), ring(.29, .42), ring(.27, .34)], IRON, (c, d) => { if (d.cap) c.set(INK.dug); else c.multiplyScalar([1.05, .7, 1.25, 1.75, .5][d.seg] + .1 * (d.side % 2)); }, { caps: 2, crown: [0, .1] }), .14, 0, 0, 0, 0, -.05);
    const p = new Bench();
    p.add(beam(dice, [[0, 0, 0], [.03, .6, 0], [0, 1.24, 0]], .09, .085, { bevel: .026, up: front, ink: INK.timberPale }));
    p.add(beam(dice, [[-.56, .9, 0], [-.3, 1.08, 0], [0, 1.15, 0], [.3, 1.09, 0], [.54, .94, 0]], .13, .13, { bevel: .035, up: [0, 1, 0], ink: STEEL, end: STEEL, vary: 0, girths: [.22, .85, 1.12, .85, .3] }));
    b.take(p, -.34, -.06, .34, -.15, -.34, -.3);
    b.add(cord(curve([[.45, .38, .02], [.44, .2, .24], [.16, .15, .37], [-.1, .24, .24], [-.17, .4, .02]], 6), .024, STEEL, 4, .1));
  }
  return b.finish({ reach: .3, by: .3, moss: .25, mossTo: .14 });
}
/** A steel hat, wide in the brim and dented, its rim at y = 0. */
function hat(dice: Dice): Bench {
  const n = 13, b = new Bench(), seed = dice.range(0, 9), ring = (r: number, y: number): THREE.Vector3[] => Array.from({ length: n }, (_, j) => {
    // One blow on the brow has pushed the crown in.
    const a = j / n * TAU, c = Math.cos(a), s = Math.sin(a), dent = smooth((c * .35 + s * .94 - .45) / .4) * smooth((y - .06) / .1) * .1;
    return vec(c * r * 1.04 - c * dent, y - dent * .35 + (y < .03 ? .022 * Math.sin(a * 2 + seed) : 0), s * r - s * dent);
  });
  b.add(loft([ring(.25, .0), ring(.385, -.035), ring(.395, -.005), ring(.275, .045), ring(.262, .16), ring(.2, .25), ring(.1, .295)], '#6b675a', (c, d) => { if (d.cap === 1) c.set('#1c1d1c'); else c.multiplyScalar([.5, 1.3, 1.8, .74, 1.1, 1.3, 1.4][d.ring]); }, { smooth: true, crown: [-.12, .012] }));
  return b;
}
function hats(variant: number): GroveModel {
  const v = variant % 3, b = new Bench(), dice = new Dice(7717 + v * 19);
  if (v === 0) {
    b.add(beam(dice, [[.04, -.3, 0], [-.05, .5, .02], [.02, 1.06, 0]], .115, .105, { full: true, bevel: .034, up: [0, 0, 1], ink: blend(INK.barkPale, INK.timber, .5), taper: .8 }));
    b.add(beam(dice, [[-.3, .7, .05], [.3, .8, .06]], .095, .09, { full: true, bevel: .03, up: [0, 0, 1], ink: INK.timber })); b.add(lash([0, .75, .02], [.1, 1, 0], .09, .15));
    b.take(hat(dice), .02, 1.0, 0, 0, .3, -.2, 1.16);
    b.add(cord(curve([[.29, .95, .06], [.26, .72, .14], [.1, .58, .16], [-.14, .7, .16], [-.28, 1.02, .08]], 5), .024, INK.strap, 4, .1));
    b.add(stone(dice, .34, .2, .3, ROCK, 6), .14, 0, .1); b.add(stone(dice, .28, .15, .26, ROCK_DARK, 6), -.16, 0, .06);
  } else if (v === 1) {
    /** A boot in slices from its sole up, its toe toward +z; the shaft hangs over by `flop`. */
    const boot = (side: number, flop: number): THREE.BufferGeometry => {
      const n = 9, at = (y: number, wide: number, heel: number, toe: number, x = 0): THREE.Vector3[] => Array.from({ length: n }, (_, j) => { const a = j / n * TAU + Math.PI / 18, s = Math.sin(a); return vec(x + Math.cos(a) * wide * (1 + (s > 0 ? .16 : 0)) + (s > .5 ? side * .015 : 0), y, s > 0 ? s * toe : s * heel); });
      return loft([at(0, .135, .165, .34), at(.075, .14, .17, .355), at(.08, .118, .148, .325), at(.185, .135, .145, .31), at(.27, .118, .13, .17), at(.36, .108, .125, .118), at(.6, .138, .15, .145, flop), at(.66, .15, .165, .16, flop * 1.15), at(.655, .118, .125, .125, flop * 1.15), at(.5, .1, .1, .1, flop * .4)], '#6a4c38',
        (c, d) => { if (d.cap) c.set('#14100f'); else if (d.seg < 2) c.set('#2a2326').multiplyScalar(d.seg ? 1.7 : 1); else c.multiplyScalar(d.seg === 6 || d.seg === 7 ? 1.7 : d.seg > 7 ? .3 : d.seg === 3 ? 1.35 : d.seg === 2 ? .9 : 1.05); }, { caps: 2 });
    };
    b.add(boot(1, -.02), .19, -.01, .02, .22); b.add(boot(-1, -.15), -.2, -.01, -.06, -.2);
    for (const [x, z, a, f] of [[.19, .02, .22, 0], [-.2, -.06, -.2, -.02]] as const) for (const y of [.27, .38]) b.add(strap([[-.11 + f, y, .175 - (y - .26) * .4], [.11 + f, y + .025, .175 - (y - .26) * .4]], .04, .035, [0, 0, 1], INK.rope), x, 0, z, a);
  } else {
    const hide = '#7a573c', n = 10, slice = (y: number, wide: number, deep: number): THREE.Vector3[] => Array.from({ length: n }, (_, j) => { const a = (j + .5) / n * TAU, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (-1 / 3); return vec(c * k * wide, y, s * k * deep); });
    const s = new Bench();
    s.add(loft([slice(-.02, .28, .14), slice(.12, .35, .2), slice(.3, .34, .18), slice(.44, .3, .11)], hide, (c, d) => c.multiplyScalar(d.cap ? 1.1 : .8 + .14 * d.ring), { smooth: true, crown: [0, .01] }));
    s.add(cloth(2, 3, (u, w) => [lerp(-.34, .34, u), [.48, .47, .31, .15][Math.round(w * 3)], [-.08, .16, .24, .255][Math.round(w * 3)]], .045, (_u, w, f, c) => c.set(hide).multiplyScalar(f ? 1.4 - .1 * w : 1.9)));
    for (const x of [-.17, .17]) s.add(cutout([[-.05, -.055], [.05, -.055], [.05, .055], [-.05, .055]], .03, .01, INK.brass), x, .19, .265);
    b.take(s, .02, 0, 0, -.12, -.12);
    // What they went by: a sheet, rolled up and put in.
    const paper = rod([-.44, 0, 0], [.42, 0, 0], .1, .108, 8, INK.canvasShade, (c, d) => { if (d.cap) c.multiplyScalar(1.12); else c.multiplyScalar(.95 + .1 * (d.side % 2)); }), curl = (x: number): THREE.BufferGeometry => rod([x, .01, 0], [x + .012, .01, 0], .055, .055, 6, INK.sackDark, c => c.multiplyScalar(.6), 2);
    b.take(new Bench().add(paper).add(curl(.421)).add(lash([.08, 0, 0], [1, 0, 0], .108, .1, INK.strap, 8)), .1, .5, -.04, -.35, 0, .5);
    b.add(cord(curve([[-.3, .42, -.02], [-.46, .52, .06], [-.62, .3, .16], [-.6, .04, .28], [-.36, .03, .44], [-.06, .03, .42], [.2, .03, .5]], 11), .028, INK.strap, 4, .1));
  }
  return b.finish({ reach: .25, by: .3, moss: .2, mossTo: .12, seed: v });
}

// ---- lamps, tents, signs, and the box that sets it all off --------------------------------------------------------------------------

/** A storm lantern hanging by its handle, the middle of its pane at the origin. */
function lantern(b: Bench, dice: Dice, x: number, y: number, z: number, ry: number, rz: number): void {
  const k = new Bench(), n = 6, ring = (r: number, h: number, turn = 0): THREE.Vector3[] => Array.from({ length: n }, (_, j) => vec(Math.cos((j + turn) / n * TAU) * r, h, Math.sin((j + turn) / n * TAU) * r));
  k.add(loft([ring(.15, -.31), ring(.2, -.27), ring(.2, -.17), ring(.165, -.14)], IRON, (c, d) => c.multiplyScalar(d.seg === 2 ? 1.7 : 1.05), {}));
  k.add(loft([ring(.24, .16), ring(.25, .2), ring(.12, .33), ring(.1, .4), ring(.055, .42)], IRON, (c, d) => c.multiplyScalar(d.seg === 1 ? 1.35 + .15 * (d.side % 2) : d.seg === 0 ? 1.8 : 1.1), {}));
  for (let j = 0; j < n; j += 1) if (j % 2 === 0) { const a = j / n * TAU, c = Math.cos(a), s = Math.sin(a); k.add(beam(dice, [[c * .185, -.18, s * .185], [c * .205, .18, s * .205]], .04, .035, { ink: STEEL, up: [c, 0, s], bevel: .01 })); }
  k.add(cord([[-.09, .36, 0], [-.09, .5, 0], [0, .57, 0], [.09, .5, 0], [.09, .36, 0]], .02, STEEL, 4, .05));
  k.glow(loft([ring(.13, -.15), ring(.165, -.02), ring(.15, .17)], '#d9822a', (c, d) => c.multiplyScalar([.8, .95, .42][d.ring]), { caps: 0, smooth: true }));
  b.take(k, x, y, z, ry, 0, rz);
}
function lamp(variant: number): GroveModel {
  const v = variant % 2, b = new Bench(), dice = new Dice(4409 + v * 61), [x, y, z] = LAMP_PANE[v];
  const line: V3[] = v ? [[-.42, -.35, -.04], [-.26, .5, .04], [-.06, 1.1, .02], [.12, 1.66, .08], [.3, 2.02, .12], [.5, 2.14, .17], [.65, 2.04, .2], [.65, 1.88, .2]] : [[-.12, -.35, 0], [-.22, .6, .03], [-.08, 1.2, -.03], [-.16, 1.8, 0], [-.05, 2.24, .02], [.2, 2.4, .05], [.42, 2.28, .06], [.48, 2.1, .06]];
  const round = curve(line, 12), n = round.length - 1;
  b.add(sweep(round.map((p, i) => ({ at: vec(...p), radius: lerp(.115, .045, (i / n) ** .8) * (i === n ? 1.3 : 1) })), 7, blend(INK.barkPale, INK.timber, .85), (t, w) => 1 + .12 * Math.cos(w * 2 + t * 9), (_p, t, w, c) => c.multiplyScalar(1 + .2 * Math.sin(w * 3 + t * 4))));
  lantern(b, dice, x, y, z, .3, v ? -.12 : .05);
  b.add(lash(v ? [-.19, .7, .035] : [-.18, .82, .01], [v ? .3 : .1, 1, 0], .13, .24));
  // Wedged with stones where it was driven in.
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + v, cx = line[0][0] + (line[1][0] - line[0][0]) * .4; b.add(stone(dice, dice.range(.28, .44), dice.range(.15, .27), .32, blend(ROCK, ROCK_DARK, dice.next()), 6, .1), cx + Math.cos(a) * .22, 0, Math.sin(a) * .2, a); }
  return b.finish({ reach: .7, by: .45, moss: .5, mossTo: .35, seed: v * 3 });
}

function tent(variant: number): GroveModel {
  const v = variant % 2, b = new Bench(), dice = new Dice(9103 + v * 7), CANVAS = blend(INK.canvasShade, '#8c7a55', .55), INNER = blend(INK.cloth, INK.barkDark, .5), MENDED = blend(INK.sack, '#8a5f36', .5), long = 1.45, ridge = 2.32;
  /** How high the ridge hangs at v from front to back; without its second leg the front of it has come down. */
  const crest = (w: number): number => ridge - Math.sin(w * Math.PI) * .13 - (v ? .42 * (1 - w) ** 1.5 : 0);
  /** Sewn out of strips, no two bleached alike. */
  const strip = (w: number): number => [1.05, .88, 1, .84, .96][clamp(Math.floor(w * 5 - .001), 0, 4)];
  /** One slope of it: u from the ridge down to the eave, v from the front to the back. Canvas hangs in between. */
  const slope = (s: number, eave: number, foot: number, sag: number): THREE.BufferGeometry => cloth(4, 5, (u, w) => {
    const z = lerp(long, -long, w) * (1 + .04 * u), k = u ** .92, belly = Math.sin(u * Math.PI) * sag * (1 + .35 * Math.sin(w * 9 + s)), wave = u > .9 ? .05 * Math.cos(w * 5 * TAU / 2) : 0;
    return [s * (lerp(.03, eave, k) - belly * .45), lerp(crest(w), foot, k) - belly + wave, z];
  }, .06, (u, w, f, c) => {
    // (over the ridge the strip runs the other way: there its inner face is the one that points out)
    if (f * s < 0) c.copy(INNER).multiplyScalar(.75 + .3 * u); else {
      // (one square of each side has been mended with sacking)
      const patch = f && u > .5 && u < .75 && (s > 0 ? w > .2 && w < .4 : w > .6 && w < .8);
      c.copy(patch ? MENDED : CANVAS).multiplyScalar(f ? strip(w) * lerp(1.16, .8, u) : 1.3);
    }
  });
  b.add(slope(-1, 1.86, .1, .16));
  const pole = (points: V3[], r = .16, jag: 0 | 1 | 2 | 3 = 0): void => { b.add(beam(dice, points, r, r, { full: true, bevel: r * .3, up: [0, 0, 1], ink: INK.timber, jag })); };
  /** Two legs crossed, and the rope where they cross. */
  const legs = (z: number, both: boolean): void => {
    pole([[-1.72, -.25, z], [-.84, 1.12, z + .02], [.2, 2.62, z]]); if (both) pole([[1.72, -.25, z - .07], [.8, 1.16, z - .07], [-.2, 2.56, z - .07]]);
    b.add(lash([.01, 2.33, z + .01], [.57, .82, 0], .135, .2)); if (both) b.add(lash([-.02, 2.31, z - .08], [-.6, .8, 0], .135, .2));
  };
  legs(-long - .02, true);
  if (v === 0) {
    b.add(slope(1, 1.86, .1, .18)); legs(long + .02, true);
    pole([[0, ridge - .02, long + .3], [0, ridge - .15, 0], [0, ridge - .02, -long - .3]], .11);
  } else {
    // The other leg has gone: its half of the canvas has fallen in over a box and lies in folds.
    const fall = [[.03, 1], [.2, .66], [.42, .32], [.95, .3], [1.36, .1], [1.98, .03]];
    b.add(cloth(5, 5, (u, w) => {
      const [x, h] = fall[Math.round(u * 5)], z = lerp(long, -long, w) * (1 + .1 * u), i = Math.round(u * 5), back = smooth((w - .55) / .45);
      const heapy = i === 2 || i === 3 ? .42 * Math.exp(-(((w - .42) / .2) ** 2)) : 0, crease = .09 * Math.sin(w * 15 + i * 2.1) * Math.min(1, i / 2);
      // (at the back it still hangs from the pole)
      const y = lerp(crest(w) * h + heapy, lerp(crest(w), .06, u ** .92), back) + crease;
      return [lerp(x + crease * .8, lerp(.03, 1.86, u), back), Math.max(.04 + .01 * i, y), z];
    }, .06, (u, w, f, c) => { if (f < 0) c.copy(INNER).multiplyScalar(.8); else c.copy(CANVAS).multiplyScalar(f ? strip(w) * lerp(1.14, .86, u) * (1 + .1 * Math.sin(w * 15 + u * 10)) : 1.3); }));
    pole([[-1.72, -.25, long + .02], [-.84, 1.12, long + .04], [.2, 2.42, long + .02]]); b.add(lash([-.02, 2.14, long + .02], [.63, .78, 0], .135, .24));
    pole([[1.74, -.25, long + .1], [1.62, .3, long + .14], [1.5, .68, long + .16]], .16, 2);
    pole([[.5, .1, long + .62], [1.58, .13, long + .4]], .15, 1);
    pole([[0, crest(0) + .02, long + .3], [0, crest(.5) - .02, 0], [0, ridge - .02, -long - .3]], .11);
  }
  // Its back is laced shut.
  b.add(cloth(4, 2, (u, w) => { const x = lerp(-1.8, 1.8, u), top = Math.max(.1, ridge - .05 - Math.abs(x) * 1.2); return [x, lerp(.02, top, w), -long + .1 + .05 * Math.sin(u * 9)]; }, .05, (_u, w, f, c) => { if (f > 0) c.copy(INNER).multiplyScalar(1.05 - .3 * w); else c.copy(CANVAS).multiplyScalar(.7); }));
  // Guy ropes and pegs.
  for (const s of v ? [-1] : [-1, 1]) for (const z of [long - .1, -long + .1]) { b.add(cord([[s * 1.8, .2, z], [s * 1.93, .04, z * 1.06]], .035, INK.rope, 4)); b.add(strap([[s * 1.88, -.15, z * 1.05], [s * 2.0, .22, z * 1.07]], .1, .1, [0, 0, 1], INK.timberPale)); }
  // A bedroll and a box: someone meant to come back.
  const roll = new Bench(), blanket = blend(blend(INK.cloth, INK.mossBlue, .4), '#8a6f5a', .3);
  roll.add(rod([-.44, 0, 0], [.44, 0, 0], .22, .22, 9, blanket, (c, d) => { if (d.cap) c.set(Math.hypot(d.p.y, d.p.z) < .1 ? INK.barkDark : INK.canvasShade); else c.multiplyScalar(1.15 + .12 * (d.side % 2)); }));
  for (const x of [-.22, .24]) roll.add(lash([x, 0, 0], [1, 0, 0], .22, .1, INK.strap, 9));
  b.take(roll, -.74, .22, .62, .25);
  b.add(cloth(1, 3, (u, w) => [lerp(-1.12, -.36, u), .05 + .03 * Math.sin(w * 9), lerp(.35, -1.1, w)], .06, (_u, w, f, c) => c.copy(blanket).multiplyScalar(f ? 1.25 - .2 * (Math.floor(w * 3 - .01) % 2) : 1.6)));
  if (v === 0) {
    const box = new Bench();
    box.add(beam(dice, [[-.34, .23, 0], [.34, .23, 0]], .5, .46, { full: true, bevel: .035, ink: INK.timber, end: INK.timber })); box.add(beam(dice, [[-.38, .49, 0], [.38, .49, .02]], .56, .08, { ink: INK.timberPale, bevel: .025 }));
    for (const x of [-.22, .22]) box.add(strap([[x, 0, .265], [x, .45, .265]], .1, .05, [0, 0, 1], INK.timberDark));
    b.take(box, .62, 0, .35, -.3);
  }
  return b.finish({ reach: .7, by: .4, moss: .45, mossTo: .35, seed: v });
}
/** An arrow cut out of one plank, pointing along +x: from -l/2 to l/2. */
const arrow = (l: number, h: number, head: number, wing: number): [number, number][] => [[-l / 2, -h / 2], [l / 2 - head, -h / 2], [l / 2 - head, -h / 2 - wing], [l / 2, 0], [l / 2 - head, h / 2 + wing], [l / 2 - head, h / 2], [-l / 2, h / 2], [-l / 2 + h * .3, 0]];
function sign(variant: number): GroveModel {
  const v = variant % 4, b = new Bench(), dice = new Dice(1931 + v * 43), front: V3 = [0, 0, 1];
  const lean = [-.12, .07, -.06, .1][v], tall = [2.0, 2.02, 1.95, 1.9][v];
  b.add(beam(dice, [[0, -.35, -.06], [lean * .2 + .04, .7, -.05], [lean * .7 - .03, 1.4, -.06], [lean, tall, -.08]], .2, .18, { full: true, bevel: .058, up: front, ink: blend(INK.timberDark, INK.timber, .25), taper: .84 }));
  const top = [lean * .75, 1.5, .04];
  if (v === 0) {
    const k = new Bench();
    k.add(cutout(arrow(1.5, .48, .52, .19), .11, .035, INK.timberPale, undefined, true)).add(cutout(arrow(1.08, .16, .34, .14), .04, .012, CHALK), .03, 0, .105);
    for (const y of [-.16, .16]) k.add(tile(star(5, .035, .03), .02, IRON), -.32, y, .105);
    b.take(k, top[0] + .2, top[1], top[2], -.08, 0, .05);
  } else if (v === 1) {
    const k = new Bench();
    k.add(cutout([[-.46, -.52], [.46, -.52], [.5, .3], [0, .72], [-.5, .3]], .11, .035, INK.timberPale, undefined, true));
    for (const y of [-.3, -.01, .28]) for (const s of [-1, 1]) k.add(cutout(s > 0 ? [[0, .02], [.34, -.2], [.34, -.05], [0, .17]] : [[0, .02], [0, .17], [-.34, -.05], [-.34, -.2]], .035, .01, CHALK), 0, y, .105);
    b.take(k, top[0], top[1] - .08, top[2], .05, -.06, -.05);
  } else if (v === 2) {
    for (let i = 0; i < 3; i++) b.add(beam(dice, [[-.62 + dice.range(-.06, .06), 1.12 + i * .32, .05], [.62 + dice.range(-.06, .06), 1.12 + i * .32 + dice.range(-.03, .03), .05]], .31, .09, { up: front, ink: INK.timber, jag: i === 2 ? 2 : i === 0 ? 1 : 0 }), top[0], 0, 0);
    const k = new Bench(), half: [number, number][] = [[.1, .315], [.23, .25], [.3, .1], [.275, -.04], [.18, -.12], [.165, -.25], [.08, -.28]];
    // Two sticks of the red stuff for bones.
    for (const s of [-1, 1]) k.add(stick(dice, .066, 1.1), 0, -.1, .02 + s * .012, 0, 0, s * .5);
    k.add(cutout([...half, ...half.map(([x, y]) => [-x, y] as [number, number]).reverse()], .13, .035, CHALK));
    const hole = (points: [number, number][], x: number, y: number): void => { k.add(tile(points, .016, blend(INK.hazardInk, '#000000', .3)), x, y, .128); };
    for (const s of [-1, 1]) hole([[-.075, .03], [-.05, -.07], [.04, -.075], [.085, .01], [.05, .075], [-.03, .08]].map(([x, y]) => [x * s, y]), s * .125, .05);
    hole([[0, .055], [-.04, -.03], [.04, -.03]], 0, -.075); for (const x of [-.06, 0, .06]) hole([[-.013, -.06], [.013, -.06], [.013, .05], [-.013, .05]], x, -.2);
    b.take(k, top[0], 1.48, .1, 0, 0, .06);
  } else {
    const k = new Bench();
    k.add(cutout(star(9, .68, .39, dice), .11, .035, INK.timberPale, undefined, true)).add(cutout(star(9, .48, .26, dice), .04, .012, CHALK), 0, 0, .1, 0, 0, .06).add(tile(star(7, .19, .11, dice), .02, INK.hazardInk), 0, 0, .138);
    b.take(k, top[0], 1.5, top[2], 0, -.04, .08);
  }
  for (let i = 0; i < 2; i++) b.add(stone(dice, dice.range(.28, .42), dice.range(.16, .26), .32, i ? ROCK : ROCK_DARK, 6, .1), i ? .17 : -.16, 0, i ? .06 : .1, i);
  return b.finish({ reach: .6, by: .45, moss: .5, mossTo: .35, seed: v * 3 });
}

const PLUNGER_WEATHER: Weather = { reach: .25, by: .3, moss: .2, mossTo: .12 };
function plungerBenches(): { box: Bench; handle: Bench } {
  const b = new Bench(), dice = new Dice(6607), w = .62, d = .5, h = .54;
  b.add(beam(dice, [[-.38, .035, .22], [.38, .035, .22]], .13, .09, { ink: INK.timberDark })); b.add(beam(dice, [[-.38, .035, -.22], [.38, .035, -.22]], .13, .09, { ink: INK.timberDark }));
  b.add(beam(dice, [[-w / 2, .08 + h / 2, 0], [w / 2, .08 + h / 2, 0]], d, h, { full: true, bevel: .03, ink: blend(INK.timberDark, INK.timber, .4), end: blend(INK.timberDark, INK.timber, .4), vary: 0 }));
  b.add(beam(dice, [[-w / 2 - .04, .08 + h, 0], [w / 2 + .04, .08 + h, 0]], d + .08, .07, { ink: INK.timberPale, bevel: .022, vary: 0 }));
  // Brass on all its corners.
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(beam(dice, [[x * w / 2, .07, z * d / 2], [x * w / 2, .5, z * d / 2]], .12, .12, { bevel: .03, up: [0, 0, z], ink: INK.brass, end: INK.brass, vary: .05 }), x * -.03, 0, z * -.03);
  b.add(rod([0, .64, 0], [0, .69, 0], .115, .09, 8, INK.brass, (c, q) => { c.multiplyScalar(q.cap ? 1.2 : 1); }, 2));
  for (const x of [-.22, .22]) b.add(rod([x, .64, -.12], [x, .74, -.12], .045, .035, 6, INK.brass, undefined, 2));
  b.take(new Bench().add(cutout(star(9, .2, .11, dice), .03, .01, CHALK)).add(tile(star(5, .08, .05), .016, INK.hazardInk), 0, 0, .028), 0, .34, d / 2, 0, 0, .1);
  for (const x of [-1, 1]) b.add(cord([[x * .22, .72, -.13], [x * .24, .68, -.27], [x * .2, .4, -.36], [x * .15, .06, -.42], [x * .1, .03, -.58], [x * .13, .03, -.76]], .032, CABLE, 5, .25));
  const k = new Bench();
  k.add(rod([0, .5, 0], [0, .99, 0], .05, .05, 7, INK.brass, (c, q) => c.multiplyScalar(1 + .25 * q.n.y), 0));
  // Its handle is the size of a rolling pin, striped, and wants pushing.
  const grip: [number, number][] = [[-.45, .075], [-.41, .102], [-.26, .096], [-.25, .096], [-.13, .08], [.13, .08], [.25, .096], [.26, .096], [.41, .102], [.45, .075]];
  k.add(loft(grip.map(([x, r]) => Array.from({ length: 8 }, (_, j) => { const a = (j + .5) / 8 * TAU; return vec(x, 1.02 + Math.sin(a) * r, Math.cos(a) * r); })), INK.timberPale, (c, q) => { if (q.cap) c.set(INK.heart); else if (q.seg === 1 || q.seg === 7) c.set(CHALK); else if (q.seg === 4) c.set(INK.brass); else c.multiplyScalar(1.1); if (!q.cap) c.multiplyScalar(1 + .12 * Math.max(0, q.n.y)); }, { smooth: true }));
  return { box: b, handle: k };
}
function plunger(): GroveModel { const { box, handle } = plungerBenches(); return box.take(handle).finish(PLUNGER_WEATHER); }

function kerb(variant: number): GroveModel {
  const v = variant % 2, b = new Bench(), dice = new Dice(2801 + v * 31), widths = v ? [.32, .5, .26, .56, .36] : [.52, .3, .46, .24, .48], sum = widths.reduce((a, q) => a + q, 0);
  let x = -1;
  for (const w of widths) {
    const long = w * 2 / sum, wide = dice.range(.24, .36), tall = dice.range(.1, .17), skew = dice.range(-.035, .035), turn = dice.range(-.16, .16), ink = blend(INK.kerb, '#9a8d74', dice.range(0, .75));
    // Seven rough corners, no two stones alike.
    const start = dice.range(0, TAU), n = 7, plan = Array.from({ length: n }, (_, j) => { const a = start + (j + dice.range(-.22, .22)) / n * TAU, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 3.4 + Math.abs(s) ** 3.4) ** (-1 / 3.4); return [c * k * long * .52, s * k * wide * .5] as const; });
    const tip = dice.range(-.12, .12), roll = dice.range(-.14, .14), ring = (k: number, y: number, slant: number): THREE.Vector3[] => plan.map(([px, pz]) => vec(px * k, y + (tip * px + roll * pz) * slant, pz * k));
    b.add(loft([ring(1.02, -.08, 0), ring(1, tall - .045, 1), ring(.84, tall, 1)], ink, (k, d) => k.multiplyScalar(d.cap ? 1.02 : d.seg ? 1.16 : .66), { caps: 2 }), x + long / 2, 0, skew, turn);
    x += long;
  }
  return b.finish({ reach: .12, by: .25, moss: .45, mossTo: .09, seed: v * 11 });
}

// ---- the record ------------------------------------------------------------------------------------------------------------------

export const GROVE_WORKS: Record<string, GroveModelSpec> = {
  grovebags: { label: 'Sandbags', variants: 4, size: [3.16, 1.1, .86], build: bags },
  groveboard: { label: 'Stand for a printed sheet', variants: 2, size: [5.7, 5.08, 2.8], build: board },
  grovebrazier: { label: 'Brazier', variants: 3, size: [1.3, 1.6, 1.22], build: brazier },
  grovecampfire: { label: 'Camp fire ring', variants: 1, size: [2.5, .8, 2.5], build: campfire },
  grovefence: { label: 'Rope fence with pennants', variants: 3, size: [4.1, 1.65, .27], build: fence, sway: .1 },
  groveduck: { label: 'Duckboards', variants: 2, size: [2.23, .24, 2], build: duckboard, castShadow: false },
  grovecart: { label: 'Overturned dynamite cart', variants: 1, size: [2.9, 1.62, 2.55], build: cart },
  groveopenbox: { label: 'Open box of dynamite', variants: 2, size: [1.88, .83, 1.45], build: openBox },
  grovekeg: { label: 'Powder keg', variants: 3, size: [.75, 1.09, .76], build: kegs },
  grovereel: { label: 'Cable reel', variants: 2, size: [1.14, 1, 1.5], build: reel },
  grovespade: { label: 'Spade, pick and bucket', variants: 2, size: [1.32, 1.49, 1], build: spade },
  grovehat: { label: 'Hat, boots, satchel', variants: 3, size: [.92, 1.67, .87], build: hats },
  grovelamp: { label: 'Storm lantern on a hook', variants: 2, size: [1.28, 2.83, .76], build: lamp },
  grovetent: { label: 'Canvas shelter', variants: 2, size: [4.1, 2.96, 3.5], build: tent },
  grovesign: { label: 'Picture signpost', variants: 4, size: [1.5, 2.35, .42], build: sign },
  groveplunger: { label: 'Detonator box', variants: 1, size: [.9, 1.12, 1.07], build: plunger },
  grovekerb: { label: 'Edging stones', variants: 2, size: [2.03, .26, .37], build: kerb, castShadow: false },
};
