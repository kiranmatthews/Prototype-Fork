import { clamp, curve, distances, inside, lengthOf, lerp, lift, offset, pointAt, sideways, turning, type Curve, type Point } from '../../../parkKit/curves';
import { fill } from '../../../parkKit/fill';
import type { PutOptions, Zone } from '../../../parkKit/plan';
import { section, type Surface } from '../../../parkKit/surfaces';

// THE SHORE: rock, planting, benches, driftwood, the lifeguard's tower and the boats.
//
// Each of these puts one thing down: `(z, name, place, options)`. A place is [x, y, z, bearing]: the ground it stands on
// and the way it faces (0 north, 90 east; south, where the riders come from, unless it says). Things that stand apart may
// share a name: they are then one part of the level, which keeps it small. Things that touch want names of their own,
// for the line between them.

/** Where a thing stands, and the bearing it faces: [x, y, z, degrees]. */
export type Place = readonly [number, number, number, number?];
type V = readonly [number, number, number];
type Flat = readonly [number, number];

// ---- shapes: loose triangles, made as if the thing stood at nothing and faced north (x to its right, z behind it) ----

/** Corners, and three of them to a triangle. */
interface Shape { at: V[]; tri: number[] }

const RAD = Math.PI / 180, UP: V = [0, 1, 0];
/** Cut stone: every face of it takes the light by itself, so its corners are shared whatever they turn. */
const CUT: ReadonlySet<string> = new Set(['rock', 'rock-dark', 'hill', 'hill-pale', 'cliff']);
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const size = (a: V): number => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V): V => { const l = size(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const count = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
/** Numbers from 0 to 1, the same ones each time for one seed. */
const chance = (seed: number): (() => number) => { let s = seed * 7919 + 13 >>> 0; return () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/** The triangles inside a ring of corners that lie in one plane, going round as the ring does. */
function lid(ring: readonly V[]): number[] {
  const n = ring.length; if (n === 3) return [0, 1, 2];
  let up: V = [0, 0, 0]; for (let i = 0; i < n; i++) up = add(up, cross(sub(ring[i], ring[0]), sub(ring[(i + 1) % n], ring[0])));
  const [x, y, z] = up.map(Math.abs), flat = ring.map((p): Flat => x > y && x > z ? [p[1], p[2]] : y > z ? [p[2], p[0]] : [p[0], p[1]]);
  const turn = (a: Flat, b: Flat, c: Flat): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const way = Math.sign(flat.reduce((s, p, i) => s + p[0] * flat[(i + 1) % n][1] - flat[(i + 1) % n][0] * p[1], 0)) || 1;
  if (flat.every((p, i) => turn(flat[(i + n - 1) % n], p, flat[(i + 1) % n]) * way > -1e-9)) return count(n - 2, i => [0, i + 1, i + 2]).flat();
  // (one with bays in it: filled as a floor is, on a small plan of its own that carries each corner's number for its height)
  const wide = Math.max(...flat.map(p => Math.abs(p[0] - flat[0][0])), ...flat.map(p => Math.abs(p[1] - flat[0][1]))), k = 2 / wide;
  const { points, triangles } = fill({ closed: true, points: flat.map((p, i) => [p[0] * k, i, p[1] * k]) }, [], { spacing: 1e3 }), out: number[] = [];
  for (let t = 0; t < triangles.length; t += 3) { const [a, b, c] = [0, 1, 2].map(j => Math.round(points[triangles[t + j]][1])); if (turn(flat[a], flat[b], flat[c]) * way > 0) out.push(a, b, c); else out.push(a, c, b); }
  return out;
}

interface SkinOptions {
  /** Its rings are open lines, and what they carry is a sheet that faces this way. */
  sheet?: V;
  /** Which of its two ends are closed (both). */
  ends?: 'both' | 'first' | 'last' | 'none';
  /** Its last ring joins its first. */
  loop?: boolean;
}
/** A skin over rings of corners, every ring listed the same way round. It faces out. */
function skin(rings: readonly (readonly V[])[], o: SkinOptions = {}): Shape {
  const { sheet, ends = 'both', loop = false } = o, n = rings[0].length, wide = n + (sheet ? 0 : 1), long = rings.length + (loop ? 1 : 0), out: Shape = { at: [], tri: [] };
  for (let r = 0; r < long; r++) {
    const ring = rings[r % rings.length]; for (let k = 0; k < wide; k++) out.at.push(ring[k % n]);
  }
  for (let r = 0; r + 1 < long; r++) for (let k = 0; k + 1 < wide; k++) {
    const a = r * wide + k, b = a + 1, c = a + wide, d = c + 1, { at } = out;
    if (size(sub(at[a], at[d])) <= size(sub(at[b], at[c]))) out.tri.push(a, c, d, a, d, b); else out.tri.push(a, c, b, b, c, d);
  }
  if (!sheet && !loop) for (const [end, ring] of [['first', rings[0]], ['last', rings[rings.length - 1]]] as const) {
    if (ends !== 'both' && ends !== end) continue;
    const first = out.at.length, faces = lid(ring); out.at.push(...ring);
    for (let t = 0; t < faces.length; t += 3) { const [a, b, c] = [first + faces[t], first + faces[t + 1], first + faces[t + 2]]; if (end === 'first') out.tri.push(a, b, c); else out.tri.push(a, c, b); }
  }
  // Turned to face out of the middle of what it holds, or the way a sheet is told.
  const middle = out.at.reduce((s, p) => add(s, p, 1 / out.at.length), [0, 0, 0] as V); let way = 0;
  for (let t = 0; t < out.tri.length; t += 3) { const [a, b, c] = [out.at[out.tri[t]], out.at[out.tri[t + 1]], out.at[out.tri[t + 2]]], face = cross(sub(b, a), sub(c, a)); way += dot(face, sheet ?? sub(a, middle)); }
  return way < 0 ? turnedOver(out) : out;
}
const turnedOver = (s: Shape): Shape => ({ ...s, tri: s.tri.map((_, i) => s.tri[i % 3 ? i + 3 - 2 * (i % 3) : i]) });

/** A shape stood somewhere: rolled about its front, tipped back and turned to its right (degrees), then moved. */
function stood(s: Shape, to: V, yaw = 0, tip = 0, roll = 0): Shape {
  const [cy, sy, ct, st, cr, sr] = [yaw, tip, roll].flatMap(a => [Math.cos(a * RAD), Math.sin(a * RAD)]);
  return { ...s, at: s.at.map(([x, y, z]) => { [x, y] = [x * cr - y * sr, x * sr + y * cr]; [y, z] = [y * ct - z * st, y * st + z * ct]; return [x * cy - z * sy + to[0], y + to[1], x * sy + z * cy + to[2]]; }) };
}
const mirrored = (s: Shape): Shape => turnedOver({ ...s, at: s.at.map(p => [-p[0], p[1], p[2]]) });
const both = (s: Shape): Shape[] => [s, mirrored(s)];
/** The faces of a shape that pass a test of the way they look, and the others. */
function parted(s: Shape, test: (way: V, middle: V) => boolean): [Shape, Shape] {
  const out: [number[], number[]] = [[], []];
  for (let t = 0; t < s.tri.length; t += 3) { const f = s.tri.slice(t, t + 3), [a, b, c] = f.map(i => s.at[i]); out[test(unit(cross(sub(b, a), sub(c, a))), mix(mix(a, b, .5), c, 1 / 3)) ? 0 : 1].push(...f); }
  return [{ ...s, tri: out[0] }, { ...s, tri: out[1] }];
}

const oblong = (x: Flat, z: Flat, y: number, less = 0): V[] => [[x[0] + less, y, z[0] + less], [x[1] - less, y, z[0] + less], [x[1] - less, y, z[1] - less], [x[0] + less, y, z[1] - less]];
/** A box from x to x, from y to y and from z to z, its top (and its foot) smaller by so much on each side. */
const box = (x: Flat, y: Flat, z: Flat, top = 0, foot = 0): Shape => skin([oblong(x, z, y[0], foot), oblong(x, z, y[1], top)]);
/** A squared timber from a to b, so wide and so high. */
function beam(a: V, b: V, wide: number, high: number): Shape {
  const way = unit(sub(b, a)), side = unit(cross(way, Math.abs(way[1]) > .98 ? [0, 0, 1] : UP)), up = cross(side, way);
  return skin([a, b].map(p => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([s, u]) => add(add(p, side, s * wide / 2), up, u * high / 2))));
}
/** A many-sided limb along a line of points, so thick at each. */
function limb(line: readonly V[], thick: number | ((i: number) => number), sides = 6, roll = 0, o: SkinOptions = {}): Shape {
  let side: V | null = null;
  return skin(line.map((p, i) => {
    const way = unit(sub(line[o.loop ? (i + 1) % line.length : Math.min(i + 1, line.length - 1)], line[o.loop ? (i + line.length - 1) % line.length : Math.max(0, i - 1)])), r = typeof thick === 'number' ? thick : thick(i);
    const seed: V = side ?? (Math.abs(way[1]) > .9 ? [1, 0, 0] : UP); side = unit(sub(seed, [way[0] * dot(seed, way), way[1] * dot(seed, way), way[2] * dot(seed, way)]));
    const other = cross(way, side), own = side;
    return count(sides, k => { const a = (k / sides * 360 + roll) * RAD; return add(add(p, own, Math.cos(a) * r), other, Math.sin(a) * r); });
  }), o);
}
/** A post: a limb that stands up, thinner at its top. */
const post = (x: number, z: number, y0: number, y1: number, r: number, top = r * .86, sides = 8, lean: Flat = [0, 0]): Shape => limb([[x, y0, z], [x + lean[0], y1, z + lean[1]]], i => i ? top : r, sides, 180 / sides);
/** A shape turned on a wheel: [radius, height] from its foot up. */
const wheel = (outline: readonly Flat[], sides = 10, turn = 0): Shape => skin(outline.map(([r, y]) => count(sides, k => { const a = (k / sides * 360 + turn) * RAD; return [Math.cos(a) * r, y, Math.sin(a) * r] as V; })), { ends: outline[0][0] < 1e-6 ? outline[outline.length - 1][0] < 1e-6 ? 'none' : 'last' : outline[outline.length - 1][0] < 1e-6 ? 'first' : 'both' });
/** A wheel's shape laid so that its top looks out in front. */
const faced = (s: Shape): Shape => ({ ...s, at: s.at.map(([x, y, z]) => [x, z, -y]) });
/** An outline as it is seen from in front (x, y), cut out of a board from z to z. */
const plate = (outline: readonly Flat[], z0: number, z1: number): Shape => skin([z0, z1].map(z => outline.map(([x, y]) => [x, y, z] as V)));
/** One that is seen from its side: (z, y), from x to x. */
const fin = (outline: readonly Flat[], x0: number, x1: number): Shape => skin([x0, x1].map(x => outline.map(([z, y]) => [x, y, z] as V)));
/** A rope from a to b that sags by so much. */
const rope = (a: V, b: V, sag = 0, thick = .035, pieces = sag ? 6 : 1): Shape => limb(count(pieces + 1, i => { const t = i / pieces; return add(mix(a, b, t), UP, -4 * sag * t * (1 - t)); }), thick, 3);

/** A thing being made on its spot. */
class Spot {
  private readonly cos: number; private readonly sin: number;
  constructor(readonly z: Zone, private readonly place: Place, turn = 0) { const a = ((place[3] ?? 180) + turn) * RAD; this.cos = Math.cos(a); this.sin = Math.sin(a); }
  /** One of its own places, in the level. */
  at(p: V): Point { return [this.place[0] + p[0] * this.cos - p[2] * this.sin, this.place[1] + p[1], this.place[2] + p[0] * this.sin + p[2] * this.cos]; }
  line(points: readonly V[], closed = false): Curve { return curve(points.map(p => this.at(p)), closed); }
  /** Shapes in one paint. Corners are shared wherever a shape runs on without a sharp edge (`crease`, degrees): the light is worked out from that. */
  put(name: string, paint: string, shapes: Shape | readonly (Shape | Shape[])[], o: PutOptions & { crease?: number } = {}): void {
    const limit = CUT.has(paint) ? -2 : Math.cos((o.crease ?? 30) * RAD), out: Surface = { positions: [], normals: [], uvs: [], indices: [] }, near = (v: number): number => Math.round(v * 1e3);
    for (const s of Array.isArray(shapes) ? shapes.flat() as Shape[] : [shapes as Shape]) {
      const at = s.at.map(p => this.at(p)), shared = new Map<string, { id: number; way: V }[]>();
      for (let t = 0; t < s.tri.length; t += 3) {
        const f = [s.tri[t], s.tri[t + 1], s.tri[t + 2]], full = cross(sub(at[f[1]], at[f[0]]), sub(at[f[2]], at[f[0]])); if (size(full) < 1e-6) continue;
        const way = unit(full);
        for (const i of f) {
          const p = at[i], key = `${near(p[0])} ${near(p[1])} ${near(p[2])}`; let list = shared.get(key); if (!list) shared.set(key, list = []);
          let corner = list.find(c => dot(c.way, way) > limit);
          if (!corner) { list.push(corner = { id: out.positions.length / 3, way }); out.positions.push(...p); out.normals.push(0, 0, 0); out.uvs.push(p[0], p[2]); }
          for (let k = 0; k < 3; k++) out.normals[corner.id * 3 + k] += full[k];
          out.indices.push(corner.id);
        }
      }
    }
    for (let i = 0; i < out.normals.length; i += 3) { const n = unit([out.normals[i], out.normals[i + 1], out.normals[i + 2]]); for (let k = 0; k < 3; k++) out.normals[i + k] = n[k]; }
    this.z.put(name, paint, out, o);
  }
  /** What is felt and not seen: a plain body for something that has too many corners to ride into. */
  body(name: string, shapes: Shape | readonly (Shape | Shape[])[]): void { this.put(name, 'trim', shapes, { visible: false }); }
  /** A line to grind on. */
  edge(points: readonly V[], name?: string): void { this.z.rail(this.line(points), { bare: true, ...(name ? { name } : {}) }); }
  /** A cloth: its corners from its lower left round to its upper left as one looks at it. */
  sheet(name: string, paint: string, corners: readonly [V, V, V, V]): void { this.z.quad(name, paint, corners.map(p => this.at(p)) as [Point, Point, Point, Point]); }
}
const LOOSE = { solid: false } as const;

// ---- rock ----------------------------------------------------------------------------------------------------------

/** A stone as a chisel leaves it: a block so wide, so high and so deep, cut by so many planes. Every face is flat. */
function stone([wide, high, deep]: V, seed: number, o: { cuts?: number; flat?: boolean; sunk?: number; square?: number; /** Its foot is seen. */ foot?: boolean } = {}): Shape {
  const { cuts = 13, flat = false, sunk = .3, square = .4, foot = false } = o, rand = chance(seed), half: V = [wide / 2, high * .72, deep / 2], heart = high * .28, planes: [V, number][] = [[[0, -1, 0], heart + sunk]], turn = rand() * 6.28;
  for (let i = 0; i < cuts; i++) {
    const y = lerp(flat ? .55 : .97, -.45, (i + .5 + (rand() - .5) * .6) / cuts), a = turn + i * 2.39996 + (rand() - .5) * .7, r = Math.sqrt(1 - y * y), n: V = [Math.cos(a) * r, y, Math.sin(a) * r];
    const round = Math.hypot(n[0] * half[0], n[1] * half[1], n[2] * half[2]), block = Math.abs(n[0]) * half[0] + Math.abs(n[1]) * half[1] + Math.abs(n[2]) * half[2];
    planes.push([n, lerp(round, block, square) * (.8 + .2 * rand())]);
  }
  planes.push(flat ? [UP, high - heart] : [unit([(rand() - .5) * .7, 1, (rand() - .5) * .7]), (high - heart) * .93]);
  // Its corners: wherever three planes meet and no other cuts the place off.
  const faces = planes.map(() => [] as V[]);
  for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) for (let k = j + 1; k < planes.length; k++) {
    const [[a, p], [b, q], [c, r]] = [planes[i], planes[j], planes[k]], bc = cross(b, c), d = dot(a, bc); if (Math.abs(d) < 1e-6) continue;
    const at = add(add([bc[0] * p / d, bc[1] * p / d, bc[2] * p / d], cross(c, a), q / d), cross(a, b), r / d);
    if (planes.every(([n, far]) => dot(n, at) < far + 1e-6)) for (const f of [i, j, k]) if (!faces[f].some(v => size(sub(v, at)) < 1e-4)) faces[f].push(at);
  }
  const out: Shape = { at: [], tri: [] };
  faces.forEach((ring, f) => {
    if (ring.length < 3 || f === 0 && !foot) return; // (what it stands on is not seen)
    const n = planes[f][0], middle = ring.reduce((s, p) => add(s, p, 1 / ring.length), [0, 0, 0] as V), side = unit(sub(ring[0], middle)), other = cross(n, side), first = out.at.length;
    const angle = (p: V): number => Math.atan2(dot(sub(p, middle), other), dot(sub(p, middle), side)); ring.sort((p, q) => angle(p) - angle(q));
    for (const p of ring) { out.at.push([p[0], p[1] + heart, p[2]]); }
    for (let i = 1; i + 1 < ring.length; i++) out.tri.push(first, first + i, first + i + 1);
  });
  return out;
}

export type RockKind = 'boulder' | 'flat' | 'tall' | 'pebble';
export interface RockOptions extends PutOptions { size?: number; seed?: number; kind?: RockKind; paint?: string; /** What its upper faces are painted: worn stone ('rock'), or moss ('grass'). */ top?: string }
const STONE = { paint: 'rock-dark', top: 'rock' };
/** A stone in two paints: its upper faces are worn paler than its sides, so that its shape is read in any light. */
function cutStone(spot: Spot, name: string, shape: Shape, paint: string, top: string, o: PutOptions = {}): void {
  const [upper, sides] = parted(shape, way => way[1] > .5);
  spot.put(name, paint, sides, { crease: 8, ...o }); spot.put(name, top, upper, { crease: 8, ...o });
}
/** A rock `size` metres across: a boulder, a flat one to stand on, a tall leaning one or a pebble. */
export function rock(z: Zone, name: string, place: Place, o: RockOptions = {}): void {
  const { size: s = 2.4, seed = 1, kind = 'boulder', paint = STONE.paint, top = STONE.top, ...rest } = o, spot = new Spot(z, place, seed * 47);
  const [w, h, d, cuts] = { boulder: [1, .74, .84, 13], flat: [1, .3, .8, 11], tall: [.66, 1.45, .56, 14], pebble: [1, .6, .8, 9] }[kind], shape = stone([s * w, s * h, s * d], seed, { cuts, flat: kind === 'flat', sunk: s * .12 });
  // (a tall one draws in towards its top and leans)
  cutStone(spot, name, kind === 'tall' ? { ...shape, at: shape.at.map(p => [p[0] * (1.12 - .5 * p[1] / (s * h)) + p[1] * .16, p[1], p[2] * (1.1 - .42 * p[1] / (s * h))]) } : shape, paint, top, rest);
}

export interface RocksOptions { size?: number; count?: number; seed?: number; paint?: string; top?: string; /** Fern and flowers in its lee. */ plants?: boolean }
/** Rocks that have lain together for a long time: a big one, one that leans on it, a flat one to step on, small ones in front. */
export function rocks(z: Zone, name: string, place: Place, o: RocksOptions = {}): void {
  const { size: s = 3, count: many = 6, seed = 1, paint = STONE.paint, top = STONE.top, plants = false } = o, spot = new Spot(z, place), rand = chance(seed + 90);
  const lie: readonly (readonly [number, number, number, RockKind])[] = [[0, 0, 1, 'boulder'], [.74, .1, .62, 'tall'], [-.74, -.3, .7, 'flat'], [.28, -.72, .36, 'boulder'], [-.2, -.74, .22, 'pebble'], [1.12, -.42, .26, 'pebble'], [-1.2, .14, .3, 'boulder'], [.72, -.86, .15, 'pebble']];
  lie.slice(0, many).forEach(([x, zz, k, kind], i) => {
    const p = spot.at([(x + (rand() - .5) * .12) * s, 0, (zz + (rand() - .5) * .12) * s]);
    rock(z, `${name}${['', ' b', ' c'][i % 3]}`, [p[0], p[1], p[2], place[3]], { size: s * k, seed: seed * 7 + i, kind, paint, top });
  });
  if (plants) { z.plant('fern', spot.at([-.3 * s, 0, -.6 * s]), s * .28); z.plant('broadleaf', spot.at([.66 * s, 0, .56 * s]), s * .3); z.plant('flowers', spot.at([-.95 * s, 0, -.66 * s]), s * .24); }
}

export interface StackOptions { height?: number; seed?: number; paint?: string; top?: string; palms?: number }
/** A sea stack: what the waves have left of a headland, three great blocks one on another with green on top. Its place is the sea's level. */
export function seaStack(z: Zone, name: string, place: Place, o: StackOptions = {}): void {
  const { height: h = 15, seed = 1, paint = STONE.paint, top = STONE.top, palms = 2 } = o, spot = new Spot(z, place), rand = chance(seed + 400);
  const block = (part: string, s: V, at: V, k: number, flat = false, turn = rand() * 360): void => cutStone(spot, `${name}${part}`, stood(stone(s, seed * 11 + k, { flat, cuts: 12, sunk: .2, square: .55, foot: at[1] > 0 }), at, turn, (rand() - .5) * 7, (rand() - .5) * 7), paint, top);
  block('', [h * .7, h * .42, h * .58], [0, -2.4, 0], 1); block(' b', [h * .5, h * .42, h * .44], [h * .03, h * .17, -h * .02], 2); block('', [h * .56, h * .36, h * .48], [-h * .03, h * .5, h * .02], 3, true);
  block(' c', [h * .24, h * .62, h * .22], [h * .33, -2.4, -h * .1], 4); block(' b', [h * .26, h * .2, h * .22], [-h * .34, -2, -h * .16], 5, true); block(' c', [h * .15, h * .12, h * .14], [h * .12, -1.2, -h * .4], 6);
  // (its cap of turf hangs over the edge a little)
  const cap = h * .86; spot.put(`${name} turf`, 'grass', stood(stone([h * .5, h * .09, h * .42], seed + 77, { cuts: 9, sunk: h * .02, square: .3, foot: true }), [-h * .03, cap - h * .03, h * .02], 30), { crease: 8 });
  for (let i = 0; i < palms; i++) z.palm(spot.at([-h * .03 + (i ? -.11 : .07) * h, cap + h * .03, (i ? .05 : -.04) * h]), h * (i ? .42 : .56), rand() * 360);
  z.plant('broadleaf', spot.at([h * .1, cap + h * .02, h * .06]), h * .1); z.plant('fern', spot.at([-h * .16, cap + h * .02, -h * .08]), h * .1);
}
/** A sea arch: a bridge of stone the waves have cut through, some `span` metres wide inside. Its place is the sea's level, midway between its feet. */
export function seaArch(z: Zone, name: string, place: Place, o: StackOptions & { span?: number } = {}): void {
  const { height: h = 15, span = 9, seed = 1, paint = STONE.paint, top = STONE.top, palms = 1 } = o, spot = new Spot(z, place), rand = chance(seed + 500), w = span / 2;
  const line: V[] = [[-w - h * .26, -3, 0], [-w - h * .2, h * .16, .3], [-w - h * .11, h * .46, 0], [-w * .62, h * .74, -.3], [w * .1, h * .84, 0], [w * .82, h * .76, .3], [w + h * .1, h * .47, .2], [w + h * .14, h * .18, -.2], [w + h * .2, -3, 0]], thick = [.27, .2, .17, .16, .15, .165, .16, .18, .25];
  const rough = limb(line, i => thick[i] * h, 7, 14, {}), knots = new Map<string, V>(), key = (p: V): string => p.map(v => v.toFixed(3)).join();
  for (const p of rough.at) if (!knots.has(key(p))) knots.set(key(p), add(p, [(rand() - .5) * h * .07, (rand() - .5) * h * .06, (rand() - .5) * h * .08]));
  cutStone(spot, name, { ...rough, at: rough.at.map(p => knots.get(key(p))!) }, paint, top);
  spot.put(`${name} turf`, 'grass', stood(stone([w * 1.7, h * .1, h * .3], seed + 31, { cuts: 9, sunk: h * .03, square: .4, foot: true }), [w * .05, h * .945, 0], 0, 0, -3), { crease: 8 });
  for (let i = 0; i < palms; i++) z.palm(spot.at([w * (.3 - .7 * i), h * .99, .3]), h * .42, 40 + 120 * i);
  z.plant('fern', spot.at([-w * .5, h * .98, 0]), h * .1);
  rock(z, `${name} b`, [...spot.at([-w - h * .3, -1.4, -h * .16]), place[3]] as unknown as Place, { size: h * .3, seed: seed + 3, paint, top }); rock(z, `${name} b`, [...spot.at([w + h * .24, -1.6, -h * .14]), place[3]] as unknown as Place, { size: h * .26, seed: seed + 5, paint, top, kind: 'flat' });
}

// ---- planting --------------------------------------------------------------------------------------------------------

export interface PlantOptions { seed?: number; /** How many palms, and how tall. */ palms?: number; rise?: number; /** How full it is (1). */ dense?: number; /** How much larger than usual its plants are. */ scale?: number; flowers?: boolean }
/** Plants inside a closed line at the height of its points: palms off its middle, broad leaves at their feet, ferns between, flowers along its edge. */
export function plantBed(z: Zone, area: Curve, o: PlantOptions = {}): void {
  const { seed = 1, palms = 1, rise = 10, dense = 1, scale = 1, flowers = true } = o, rand = chance(seed + 700), xs = area.points.map(p => p[0]), zs = area.points.map(p => p[2]), taken: [number, number, number][] = [];
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], ground = area.points.reduce((s, p) => s + p[1] / area.points.length, 0), room = Math.sqrt((x1 - x0) * (z1 - z0));
  const fromEdge = (x: number, zz: number): number => { let d = Infinity; const { points: p } = area; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (zz - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - dx * t, zz - a[2] - dz * t)); } return d; };
  /** A place at least so far from the edge and clear of what stands there, or none. */
  const spot = (clear: number, inner: number, outer = Infinity): Flat | null => {
    for (let n = 0; n < 60; n++) { const x = lerp(x0, x1, rand()), zz = lerp(z0, z1, rand()), d = inside(area, x, zz) ? fromEdge(x, zz) : -1; if (d >= inner && d <= outer && taken.every(([a, b, r]) => Math.hypot(a - x, b - zz) > (r + clear) * .5)) { taken.push([x, zz, clear]); return [x, zz]; } }
    return null;
  };
  const deep = Math.max(...count(80, () => { const x = lerp(x0, x1, rand()), zz = lerp(z0, z1, rand()); return inside(area, x, zz) ? fromEdge(x, zz) : 0; }));
  for (let i = 0; i < palms; i++) { const p = spot(Math.min(4.4, room * .5), deep * .55); if (p) z.palm([p[0], ground - .1, p[1]], rise * (i ? .68 + rand() * .2 : 1), rand() * 360); }
  const many = (each: number): number => Math.max(1, Math.round((x1 - x0) * (z1 - z0) * .78 / each * dense));
  for (let i = 0; i < many(7); i++) { const p = spot(2.1 * scale, Math.min(.8, deep * .5)); if (p) z.plant('broadleaf', [p[0], ground - .05, p[1]], scale * (.85 + rand() * .4), rand() * 360); }
  for (let i = 0; i < many(4.5); i++) { const p = spot(1.6 * scale, .35); if (p) z.plant('fern', [p[0], ground - .04, p[1]], scale * (.8 + rand() * .35), rand() * 360); }
  if (flowers) for (let i = 0; i < many(5); i++) { const p = spot(1 * scale, .2, .9); if (p) z.plant('flowers', [p[0], ground, p[1]], scale * (.8 + rand() * .3), rand() * 360); }
}
/** Plants in groups along a line (the ground), as they grow at the foot of a wall or behind a beach: a palm with its undergrowth, a gap, some ferns, flowers... */
export function plantLine(z: Zone, line: Curve, o: PlantOptions & { /** Metres from group to group, and how far they stray from the line. */ every?: number; wide?: number } = {}): void {
  const { seed = 1, palms = Infinity, rise = 10, scale = 1, every = 7, wide = 2, flowers = true } = o, rand = chance(seed + 800), total = lengthOf(line), n = Math.max(1, Math.round(total / every)), at = distances(line), away = sideways(line, 'left'); let stood = 0;
  for (let i = 0; i < n; i++) {
    const s = total * (i + .5 + (rand() - .5) * .4) / n, put = (ds: number, dw: number): Point => { const p = pointAt(line, clamp(s + ds, 0, total), at), k = Math.min(away.length - 1, Math.round((s + ds) / total * (away.length - 1))), [ax, az] = away[Math.max(0, k)]; return [p[0] + ax * dw * wide * .5, p[1] - .05, p[2] + az * dw * wide * .5]; }, turn = rand() * 360;
    if (i % 2 === 0 && stood < palms) { stood++; z.palm(put(0, .1), rise * (.75 + rand() * .4), turn); if (rand() < .45) z.palm(put(1.5, -.5), rise * (.55 + rand() * .2), turn + 150); z.plant('broadleaf', put(-1.3, .5), scale * (1 + rand() * .3), turn); z.plant('fern', put(1.2, .6), scale, turn + 90); }
    else { z.plant('fern', put(-.9, -.3), scale * (.9 + rand() * .3), turn); z.plant(rand() < .6 ? 'broadleaf' : 'fern', put(.8, .5), scale * (.7 + rand() * .3), turn + 60); }
    if (flowers) z.plant('flowers', put(-2.2 + rand() * .6, -.7), scale * (.8 + rand() * .3), turn + 30);
  }
}

export interface PlanterOptions extends PlantOptions { height?: number; /** How wide its rim is to sit, stand or grind on. */ rim?: number; cap?: string; wall?: string; earth?: string; /** Its outer edge is ground on (it is). */ edge?: boolean }
/** A planter inside any closed outline on the ground: a low wall under a broad cap that stands out over it, heaped earth, plants. */
export function planter(z: Zone, name: string, outline: Curve, o: PlanterOptions = {}): void {
  const { height = .62, rim = .75, cap = 'trim', wall = 'teal', earth = 'grass', edge = true, ...plants } = o, inward = turning(outline) > 0 ? 1 : -1, top = lift(outline, (_, p) => p[1] + height);
  // (its foot stands back from its wall, as a shadow; the cap hides the joint)
  z.loft(name, [wall, wall, cap, cap, cap, earth], outline, [[.1, -.05], [.1, height - .17], [0, height - .17], [0, height], [rim, height], [rim, height - .3]].map(([w, y]) => [w * inward, y] as const), { closed: false });
  const bed = lift(offset(outline, rim, 'in'), (_, p) => p[1] + height - .16), heap = Math.min(.5, Math.sqrt(Math.abs(turning(bed)) / 2) * .11);
  z.ground(`${name} earth`, earth, bed, [], { spacing: 1.6, relief: (_x, _z, y) => y + heap });
  if (edge) z.rail(top, { bare: true });
  plantBed(z, lift(bed, (_, p) => p[1] + heap * .6), plants);
}

/** A cloud of leaves: a soft dome with a hem of leaf tips all round it. */
function leaves(at: V, wide: number, high: number, seed: number): Shape {
  const rand = chance(seed), lump = rand() * 6.28, sides = Math.max(9, Math.round(wide * 1.7)), ring = (r: number, y: number, tooth = 0): V[] => count(sides * 2, k => { const a = k / sides * Math.PI, own = r * (1 + .08 * Math.sin(a * 3 + lump) + .05 * Math.sin(a * 5 - lump)) * (1 + (k % 2 ? tooth : -tooth * .4)); return [at[0] + Math.cos(a) * own * wide / 2, at[1] + y * high, at[2] + Math.sin(a) * own * wide / 2]; });
  return skin([ring(0, 1), ring(.5, .88), ring(.88, .46), ring(1, -.08, .1).map((p, k): V => [p[0], p[1] - (k % 2 ? .35 + rand() * .3 : 0), p[2]]), ring(.74, 0)], { ends: 'last' });
}
export interface TreeOptions { height?: number; /** How far its leaves reach from its trunk. */ spread?: number; seed?: number; /** How many of its hanging roots have reached the ground. */ props?: number; bark?: string }
/** A great old tree: many stems grown into one, limbs that reach far out, roots let down from them to the ground like posts, and a roof of leaves in clouds. */
export function greatTree(z: Zone, name: string, place: Place, o: TreeOptions = {}): void {
  const { height = 14, spread = 10.5, seed = 1, props = 7, bark = 'timber' } = o, spot = new Spot(z, place), rand = chance(seed + 60), h = height / 14, w = spread / 10, turn = rand() * 360;
  const at = (deg: number, r: number, y: number): V => [Math.cos((deg + turn) * RAD) * r * w, y * h, Math.sin((deg + turn) * RAD) * r * w], stems: Shape[][] = [[], []];
  for (let i = 0; i < 6; i++) { const a = i * 60 + rand() * 24; stems[i % 2].push(limb([[1.7, -.3], [1.25, 1], [.86, 2.6], [.66, 4.2], [.5, 5.4]].map(([r, y], k) => at(a + k * 16, r, y)), k => [.72, .58, .52, .5, .3][k] * w, 6)); }
  // Its roots run out over the ground from between its stems.
  for (let i = 0; i < 7; i++) { const a = i * 51.4 + 24 + rand() * 16, far = 3.4 + rand() * 1.5; stems[i % 2].push(limb([at(a, .9, 1.5), at(a + 5, 1.9, .62), at(a + 8, far * .75, .14), at(a + 16 - rand() * 20, far, -.16)], k => [.5, .4, .27, .1][k] * w, 6)); }
  // Its lower limbs and what each carries, a big cloud and a small one beside it; its upper limbs; its crown.
  const clouds: [V, number, number, number][] = [], arms: V[][] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 51.4 + rand() * 22, r = 5.2 + rand() * 2, y = 8 + rand() * 1.5, arm = [at(a - 18, .5, 4.3), at(a - 8, 1.9, 6.1), at(a, r * .62, y - 1), at(a + 5, r, y + .5)]; arms.push(arm);
    stems[i % 2].push(limb(arm, k => [.5, .4, .3, .16][k] * w, 6)); clouds.push([at(a + 3, r * 1.02, y), (5.6 + rand() * 2.2) * w, (2.2 + rand() * .7) * h, i % 2]);
    if (i % 2) clouds.push([at(a + 26, r * 1.12, y - .5), (3.2 + rand()) * w, 1.6 * h, 1]);
  }
  for (let i = 0; i < 4; i++) { const a = i * 90 + 30 + rand() * 20, y = 10.4 + rand(); stems[i % 2].push(limb([at(a, .3, 5), at(a + 6, 1.1, 7.6), at(a, 2.6, y + .4)], k => [.42, .32, .18][k] * w, 6)); clouds.push([at(a, 3.1, y), (5.6 + rand() * 1.4) * w, 2.6 * h, 1 + i % 2]); }
  clouds.push([at(20, .5, 11.9), 5.6 * w, 2.4 * h, 2]);
  // Roots that hang from the limbs: some stand on the ground by now, two by two, some are still on their way.
  const hung = count(props + 6, i => {
    const down = i < props, arm = arms[(down ? i >> 1 : i * 2) % arms.length], top = mix(arm[2], arm[3], .3 + rand() * .55), r = (down ? .13 + rand() * .13 : .07) * w, sway: V = [rand() - .5, 0, rand() - .5], foot: V = [top[0] + sway[0], down ? -.2 : top[1] * (.35 + rand() * .3), top[2] + sway[2]];
    return limb([top, mix(add(top, [sway[2] * .9, 0, -sway[0] * .9]), foot, .5), mix(top, foot, .9), foot], k => [.8, 1, down ? 1.05 : .7, down ? 2.3 : 0][k] * r, 5);
  });
  stems.forEach((own, i) => spot.put(`${name}${i ? ' b' : ''}`, bark, own)); spot.put(`${name} roots`, bark, hung);
  ['leaf-dark', 'leaf', 'frond-pale'].forEach((paint, k) => clouds.filter(c => c[3] === k).forEach(([p, wide, high], i) => spot.put(`${name} leaves${['', ' b', ' c'][i % 3]}`, paint, leaves(p, wide, high, seed * 31 + i + k * 9), { ...LOOSE, crease: 45 })));
}

// ---- timber ----------------------------------------------------------------------------------------------------------

/** The level's own ground: for what follows a line on it. */
const GROUND: Place = [0, 0, 0, 0];
const flatWay = (a: V, b: V): V => unit([b[0] - a[0], 0, b[2] - a[2]]);
/** A squared timber along a line of points, mitred at each of them: the middle of its top follows the line. */
function run(line: readonly V[], wide: number, high: number, closed = false): Shape {
  const n = line.length;
  return skin(line.map((p, i) => {
    const a = closed || i ? flatWay(line[(i + n - 1) % n], p) : null, b = closed || i < n - 1 ? flatWay(p, line[(i + 1) % n]) : null, d = unit(add(a ?? b!, b ?? a!)), k = 1 / Math.max(.5, Math.sqrt((1 + dot(a ?? b!, b ?? a!)) / 2)) * wide / 2;
    return ([[-1, 0], [1, 0], [1, 1], [-1, 1]] as const).map(([s, u]): V => [p[0] - d[2] * k * s, p[1] - u * high, p[2] + d[0] * k * s]);
  }), { loop: closed });
}
/** Places along a line about `every` metres apart, its two ends included: the place, the way on, and how far along it is (0 to 1). */
function stations(line: Curve, every: number, inset = 0): { p: V; way: V; t: number }[] {
  const at = distances(line), total = at[at.length - 1], long = line.closed ? total : total - 2 * inset, n = Math.max(1, Math.round(long / every));
  return count(n + (line.closed ? 0 : 1), i => { const s = (line.closed ? 0 : inset) + long * i / n, a = pointAt(line, line.closed ? s - .2 : Math.max(0, s - .2), at), b = pointAt(line, line.closed ? s + .2 : Math.min(total, s + .2), at); return { p: pointAt(line, s, at), way: flatWay(a, b), t: s / total }; });
}

export interface FenceOptions { height?: number; every?: number; /** Ropes that sag from post to post, a net knotted in between them, or a pole along the posts' heads: that one is ground on. */ kind?: 'rope' | 'net' | 'rail'; paint?: string; rope?: string; seed?: number }
/** A fence along a line on the ground. Its posts do not stand quite straight, and no two are of one height. */
export function fence(z: Zone, name: string, line: Curve, o: FenceOptions = {}): void {
  const { kind = 'rope', height = kind === 'rail' ? .66 : 1.5, every = kind === 'rail' ? 2.8 : 3, paint = 'timber', rope: cord = 'cream', seed = 1 } = o, spot = new Spot(z, GROUND), rand = chance(seed + 20), posts = stations(line, every, kind === 'rail' ? .5 : .15), wood: Shape[] = [], ties: Shape[] = [], ropes: Shape[] = [], tops: V[] = [], n = posts.length;
  for (const { p } of posts) {
    const h = height * (kind === 'rail' ? 1 : .95 + rand() * .16) - (kind === 'rail' ? .1 : 0), lean: Flat = kind === 'rail' ? [0, 0] : [(rand() - .5) * .16, (rand() - .5) * .16], r = .13 + rand() * .03; tops.push([p[0] + lean[0], p[1] + h, p[2] + lean[1]]);
    wood.push(post(p[0], p[2], p[1] - .25, p[1] + h, r, r * .9, 6, lean)); if (kind !== 'rail') ties.push(stood(wheel([[r * 1.22, -.07], [r * 1.22, .07]], 6, 30), mix(p as V, tops[tops.length - 1], .86)));
  }
  if (kind === 'rail') { const top = lift(line, (_, p) => p[1] + height - .1); spot.put(`${name} pole`, 'timber-pale', limb(top.points, .1, 6, 0, { loop: line.closed })); z.rail(lift(line, (_, p) => p[1] + height - .005), { bare: true }); }
  else for (let i = 0; i + (line.closed ? 0 : 1) < n; i++) {
    const a = posts[i].p, b = posts[(i + 1) % n].p, ta = tops[i], tb = tops[(i + 1) % n], long = size(sub(b, a)), sag = long * (.05 + rand() * .03), up = (t: number, k: number): V => add(mix(mix(a, b, t), mix(ta, tb, t), k), UP, -4 * sag * t * (1 - t) * (k > .5 ? 1 : .5));
    ropes.push(rope(mix(a, ta, .86), mix(b, tb, .86), sag, .042), rope(mix(a, ta, kind === 'net' ? .08 : .45), mix(b, tb, kind === 'net' ? .08 : .45), sag * (kind === 'net' ? .3 : 1), .042));
    if (kind === 'net') { const across = height * .78 / long, knots = Math.max(4, Math.round(long / .5)); for (const way of [1, -1]) for (let k = -Math.ceil(across * knots); k < knots; k++) { // (each strand runs from the lower rope to the upper one, or to a post)
      const [u0, u1] = way > 0 ? [k / knots, k / knots + across] : [k / knots + across, k / knots], cut = (u: number): number => (u - u0) / (u1 - u0), [v0, v1] = [cut(0), cut(1)].sort((x, y) => x - y), from = Math.max(0, v0), to = Math.min(1, v1); if (to - from < .08) continue;
      ropes.push(limb([from, to].map(v => up(lerp(u0, u1, v), .08 + .76 * v)), .022, 3, 0, { ends: 'none' })); } }
  }
  spot.put(name, paint, wood); spot.put(`${name} rope`, cord, [...ties, ...ropes], LOOSE);
}

/** A ladder from a jetty down into the water: its place is the edge of the deck, and it faces out over the water. `down` is how far it goes. */
export function jettyLadder(z: Zone, name: string, place: Place, o: { down?: number; paint?: string } = {}): void {
  const { down = 4, paint = 'timber' } = o, spot = new Spot(z, place);
  spot.put(name, paint, both(limb([[.52, -down, -.42], [.5, -.4, -.16], [.5, 1.35, -.12]], i => [.09, .1, .1][i], 7)));
  spot.put(`${name} rungs`, 'riser', count(Math.floor(down / .5), i => { const y = -.42 - i * .5; return box([-.62, .62], [y - .06, y + .05], [-.32 - (i * .5) * .072, -.1 - (i * .5) * .072]); }));
  spot.put(`${name} ties`, 'cream', [...both(stood(wheel([[.125, -.13], [.125, .13]], 7), [.5, 1.05, -.12])), ...both(stood(wheel([[.125, -.05], [.125, .05]], 7), [.5, .7, -.13]))], LOOSE);
}

/** A log or a snag the sea has brought in and the sun has bleached. A log can be ground on along its back (`grind`: it is then straight). */
export function driftwood(z: Zone, name: string, place: Place, o: { length?: number; thick?: number; seed?: number; grind?: boolean; paint?: string } = {}): void {
  const { length = 5, seed = 1, grind = false, thick = grind ? .3 : .28, paint = 'driftwood' } = o, spot = new Spot(z, place, 90), rand = chance(seed + 11), n = 6, bend = grind ? 0 : .5 + rand() * .5, side = rand() < .5 ? 1 : -1;
  const spine = count(n + 1, (i): V => { const t = i / n; return [grind ? 0 : side * bend * (4 * t * (1 - t) - .5) * length * .12, thick * .82 + (grind ? 0 : Math.sin(t * 5 + seed) * .06 + t * t * length * .05), (t - .5) * length]; });
  const parts = [limb(spine, i => thick * (grind ? 1 - .02 * i : 1.12 - .62 * i / n + (i === 0 ? .1 : 0)), 7, rand() * 50)];
  // (its roots at one end, a branch or two along it)
  for (let k = 0; k < 5; k++) { const a = (k * 72 + rand() * 30) * RAD, x = Math.cos(a), y = Math.sin(a), l = thick * (1.7 + rand() * 1.3); if (y < -.55) continue; const p = spine[0]; parts.push(limb([add(p, [0, 0, .24]), add(p, [x * l * .5, y * l * .5, -.08]), add(p, [x * l, y * l * .9, -.3 - rand() * .2])], i => thick * [.5, .3, .1][i], 5)); }
  for (let k = 0; k < (grind ? 1 : 2); k++) { const p = spine[2 + k * 2], s = (k ? 1 : -1) * side, l = thick * (2.4 + rand() * 1.6); parts.push(limb([p, add(p, [s * l * .55, grind ? 0 : l * .34, l * .2]), add(p, [s * l, grind ? -.04 : l * .8, l * .55])], i => thick * [.46, .3, .13][i], 5)); }
  spot.put(name, paint, parts);
  // (the splits the sun has opened in it, all along its grain)
  spot.put(`${name} splits`, 'riser-dark', count(7, k => { const i = k % (n - 1), t = .1 + rand() * .3, long = .5 + rand() * .5, a = (-115 + (k * 47 + rand() * 30) % 160) * RAD, at = (u: number, da: number): V => { const v = Math.min(n - .01, i + t + u * long), j = Math.floor(v), r = thick * (grind ? 1 - .02 * v : 1.12 - .62 * v / n) + .012; return add(mix(spine[j], spine[j + 1], v - j), [Math.sin(a + da) * r, Math.cos(a + da) * r, 0]); }; return skin([[at(0, 0), at(.5, .07)], [at(.5, -.07), at(1, 0)]], { sheet: [Math.sin(a), Math.cos(a), 0] }); }), LOOSE);
  if (grind) spot.edge([[0, thick * 1.82, -length / 2], [0, thick * 1.82, length / 2]], `${name} edge`);
}

export interface BenchOptions { length?: number; paint?: string; /** Its long edges are ground on (they are). */ edge?: boolean }
/** A bench: planks on two blocks of concrete, .62 metres high and made to be ground on: its long edges carry a line. It faces across its length. */
export function bench(z: Zone, name: string, place: Place, o: BenchOptions = {}): void {
  const { length = 4.6, paint = 'deck-pale', edge = true } = o, spot = new Spot(z, place), h = .62, l = length / 2;
  spot.put(`${name} blocks`, 'concrete-dark', both(skin([oblong([l * .5, l * .74], [-.36, .36], -.05), oblong([l * .5, l * .74], [-.36, .36], h - .2), oblong([l * .47, l * .77], [-.42, .42], h - .14)], { ends: 'both' })), { crease: 8 });
  spot.put(name, paint, [box([-l, l], [h - .14, h], [-.48, -.03]), box([-l, l], [h - .14, h], [.03, .48])]); spot.put(`${name} straps`, 'dark', both(box([l * .55, l * .69], [h - .18, h - .04], [-.5, .5])), LOOSE);
  if (edge) for (const w of [-.47, .47]) spot.edge([[-l, h, w], [l, h, w]]);
}
/** A ring to throw to a swimmer, in white with four bands, its middle at a point, looking out in front. */
function lifeRing(spot: Spot, name: string, at: V, r = .42, band = 'coral'): void {
  const part = (from: number, to: number, thick: number): Shape => stood(faced(limb(count(3, i => { const a = lerp(from, to, i / 2) * RAD; return [Math.cos(a) * r, 0, Math.sin(a) * r] as V; }), thick, 5)), at);
  spot.put(name, 'white', count(4, i => part(i * 90 + 14, i * 90 + 76, r * .24)), LOOSE); spot.put(name, band, count(4, i => part(i * 90 - 15, i * 90 + 15, r * .265)), LOOSE);
}
/** A shutter hung from its top edge and propped open, over a dark window in a frame: its middle and size on a wall whose face is at z. */
function shutter(spot: Spot, name: string, [x, y, zz]: V, wide: number, high: number, paint: string, turn = 0): void {
  const at = (s: Shape): Shape => stood(s, [0, 0, 0], turn), w = wide / 2, h = high / 2;
  spot.put(`${name} frame`, 'trim', [box([x - w - .12, x + w + .12], [y - h - .12, y - h], [zz - .07, zz + .1]), box([x - w - .12, x + w + .12], [y + h, y + h + .12], [zz - .07, zz + .1]), ...[-1, 1].map(s => box([x + s * (w + .06) - .06, x + s * (w + .06) + .06], [y - h, y + h], [zz - .07, zz + .1]))].map(at), LOOSE);
  spot.put(`${name} pane`, 'dark', at(box([x - w, x + w], [y - h, y + h], [zz - .02, zz + .1])), LOOSE);
  const out = 52 * RAD, lip: V = [0, y + h + .04 - Math.cos(out) * high, zz - .08 - Math.sin(out) * high]; spot.put(`${name} shutter`, paint, at(skin([[[x - w - .06, y + h + .04, zz - .06], [x + w + .06, y + h + .04, zz - .06], [x + w + .06, y + h + .1, zz - .02], [x - w - .06, y + h + .1, zz - .02]], [[x - w - .06, lip[1], lip[2]], [x + w + .06, lip[1], lip[2]], [x + w + .06, lip[1] + .05, lip[2] - .05], [x - w - .06, lip[1] + .05, lip[2] - .05]]])), LOOSE);
  spot.put(`${name} prop`, 'timber', at(beam([x + w * .6, y - h, zz - .07], [x + w * .6, lip[1] + .02, lip[2] + .06], .04, .04)), LOOSE);
}

export interface TowerOptions { /** The height of its platform. */ height?: number; /** How wide its ramp is; without one a ladder goes up to it. */ ramp?: number | false; flag?: string }
/** A lifeguard's tower: a hut on a platform on four raked legs that looks out over the water, a flag, a ring. A ramp comes up to its back: it is ridden down from (its top is level with the platform, its foot runs out on the ground). */
export function lifeguardTower(z: Zone, name: string, place: Place, o: TowerOptions = {}): void {
  const { height: H = 3.2, ramp: wide = 2.8, flag = 'flag-coral' } = o, wall = 'white', blind = 'timber-pale', spot = new Spot(z, place), put = (part: string, paint: string, shapes: Shape | (Shape | Shape[])[], o2?: PutOptions & { crease?: number }): void => spot.put(`${name} ${part}`, paint, shapes, o2);
  const back = 3.7, leg = (i: number, y: number): V => { const t = y / H, [x, zz] = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)[i]; return [x * lerp(2.5, 1.95, t), y, zz < 0 ? lerp(-2.4, -1.9, t) : lerp(3.4, 2.9, t)]; };
  put('legs', 'timber', count(4, i => beam(leg(i, -.3), leg(i, H - .16), .28, .28))); const aft: V = [0, 0, .06];
  put('braces', 'timber', ([[0, 1], [1, 2], [3, 0]] as const).flatMap(([a, b]) => [beam(leg(a, .5), leg(b, H - .6), .09, .18), beam(add(leg(b, .5), aft), add(leg(a, H - .6), aft), .09, .18)]));
  put('deck', 'deck', { at: oblong([-2.4, 2.4], [-2.4, back], H), tri: [0, 2, 1, 0, 3, 2] }); put('edge', 'trim', skin([oblong([-2.36, 2.36], [-2.36, back], H - .2), oblong([-2.4, 2.4], [-2.4, back], H - .2), oblong([-2.4, 2.4], [-2.4, back], H - .001)], { ends: 'first' })); put('joists', 'timber', [-1.7, .2, 1.9].map(zz => beam([-2.5, H - .3, zz], [2.5, H - .3, zz], .2, .2)));
  // The hut: a wide window over the water and one to each side, and a flat roof that reaches out over them.
  const [w, z0, z1] = [1.45, -1.55, 1.1], mid = (z0 + z1) / 2; put('hut', wall, box([-w, w], [H - .02, H + 2.8], [z0, z1]));
  put('roof', 'white', box([-w - .85, w + .85], [H + 2.78, H + 2.98], [z0 - 1.05, z1 + .8]));
  const middle = new Spot(z, [...spot.at([0, 0, mid]), place[3] ?? 180] as unknown as Place); shutter(spot, name, [0, H + 1.85, z0], 2, 1.05, blind); shutter(middle, name, [0, H + 1.85, -w], 1.3, 1.05, blind, 90); shutter(middle, name, [0, H + 1.85, -w], 1.3, 1.05, blind, -90);
  put('door', blind, box([-.55, .55], [H, H + 2.3], [z1 - .1, z1 + .08]), LOOSE); put('door b', 'trim', [...both(box([.55, .67], [H, H + 2.42], [z1 - .1, z1 + .11])), box([-.55, .55], [H + 2.3, H + 2.42], [z1 - .1, z1 + .11])], LOOSE);
  // Its railing: open at the back where the ramp comes in. (What is felt of it is a plain fence.)
  const gap = wide ? wide / 2 + .06 : .7, e = back - .1, line: V[] = [[-gap, H, e], [-2.3, H, e], [-2.3, H, -2.3], [2.3, H, -2.3], [2.3, H, e], [gap, H, e]], posts: V[] = [...line, [-2.3, H, .7], [2.3, H, .7], [-.8, H, -2.3], [.8, H, -2.3]], fence = (y: number): V[] => [[-2.34, y, e], [-2.28, y, e], [-2.28, y, -2.34], [2.28, y, -2.34], [2.28, y, e], [2.34, y, e], [2.34, y, -2.4], [-2.34, y, -2.4]];
  put('rails', 'white', [...[1.12, .6].map(y => limb(line.map(p => add(p, UP, y)), .05, 5)), ...posts.map(p => limb([add(p, UP, -.1), add(p, UP, 1.16)], .055, 5))], LOOSE); put('fence', 'white', skin([fence(H + .02), fence(H + 1.14)]), { visible: false });
  lifeRing(spot, `${name} ring`, [1.1, H + .72, -2.44], .4);
  put('mast', 'white', limb([[-1.75, H - .1, 1.7], [-1.75, H + 6.2, 1.7]], .06, 6), LOOSE); spot.sheet(`${name} flag`, flag, [[-1.8, H + 4.7, 1.7], [-4.4, H + 4.7, 1.7], [-4.4, H + 6.05, 1.7], [-1.8, H + 6.05, 1.7]]);
  if (!wide) return jettyLadder(z, `${name} ladder`, [...spot.at([0, H, back]), (place[3] ?? 180) + 180] as unknown as Place, { down: H });
  // The ramp: it rounds over from the platform, runs down at 24 degrees and rounds out on the ground.
  const cut = section(H, 5, 2.4, 24), n = 14, half = wide / 2, rows = count(n + 1, i => { const { x, y } = cut.at(cut.length * (1 - i / n)); return [back + cut.run - x, i === n ? .012 : y] as Flat; }), slab = (x0: number, x1: number, a: number, b: number): Shape => skin(rows.map(([zz, y]) => [[x0, y - a, zz], [x1, y - a, zz], [x1, y - b, zz], [x0, y - b, zz]] as V[]));
  put('ramp', 'deck', slab(-half, half, 0, .12), { crease: 40 }); put('strings', 'timber', both(beam([half - .1, rows[3][1] - .34, rows[3][0]], [half - .1, rows[n - 4][1] - .3, rows[n - 4][0]], .14, .3))); put('strings', 'trim', both(slab(half, half + .07, .012, .3)), { ...LOOSE, crease: 40 });
  for (const t of [.3, .62]) { const [zz, y] = rows[Math.round(n * t)]; put('props', 'timber', [...both(beam([half - .1, -.2, zz], [half - .1, y - .3, zz], .2, .2)), beam([-half - .1, y - .42, zz], [half + .1, y - .42, zz], .16, .2)]); }
}

export interface CanoeOptions {
  length?: number;
  seed?: number;
  /** Its hull, the strake along its gunwale and its inside. */
  colours?: readonly [string, string, string];
  /** A float on two booms, to its left. */
  outrigger?: boolean;
  /** Keel up on the ground, its keel shod to be ground on: a gentle arch 7.5 metres long, .75 metres high at its ends and .97 in the middle. */
  turned?: boolean;
}
/** A small canoe, 8.4 metres long, on its keel on the sand (for one afloat, its place lies .4 under the water). */
export function canoe(z: Zone, name: string, place: Place, o: CanoeOptions = {}): void {
  const { length = 8.4, seed = 1, outrigger = true, turned = false } = o, spot = new Spot(z, place), long = length / 2;
  const [hull, strake, inner] = o.colours ?? ([['teal', 'cream', 'trim'], ['coral', 'navy', 'cream'], ['yellow', 'coral', 'trim'], ['navy', 'mint', 'cream'], ['white', 'teal', 'trim']] as const)[(seed - 1) % 5];
  const deep = turned ? .86 : .98, rise = turned ? .06 : .4, half = (t: number): number => .05 + .58 * (1 - Math.abs(t) ** 2.3) ** .75, sheer = (t: number): number => deep + rise * Math.abs(t) ** 2.6, keel = (t: number): number => .3 * Math.abs(t) ** 3.2, at = [-1, -.9, -.72, -.4, 0, .4, .72, .9, 1];
  const lay = (s: Shape): Shape => turned ? stood(s, [0, deep + .06, 0], 0, 0, 180) : s, put = (part: string, paint: string, shapes: (Shape | Shape[])[], o2: PutOptions & { crease?: number } = LOOSE): void => spot.put(part ? `${name} ${part}` : name, paint, shapes.flat().map(lay), o2);
  // Round her from gunwale to gunwale by way of the keel; the inside a hand's breadth within.
  const shell = (t: number): V[] => { const w = half(t), y = sheer(t), k = keel(t), h = y - k; return ([[-1, y], [-1.03, y - .28], [-.8, k + h * .3], [-.3, k + .05], [0, k], [.3, k + .05], [.8, k + h * .3], [1.03, y - .28], [1, y]] as const).map(([x, v]) => [x * w, v, t * long]); };
  const within = (t: number): V[] => { const w = Math.max(.02, half(t) - .08), y = sheer(t), k = keel(t), h = y - k; return ([[-1, y], [-.86, k + h * .42], [-.3, k + .2], [.3, k + .2], [.86, k + h * .42], [1, y]] as const).map(([x, v]) => [x * w, v, t * long]); };
  const skins = (from: number, to: number, sheet: V): Shape => skin(at.map(t => shell(t).slice(from, to + 1)), { sheet });
  put('', strake, [skins(0, 1, [-1, 0, 0]), skins(7, 8, [1, 0, 0])], { ...LOOSE, crease: 50 }); put('', hull, [skins(1, 7, [0, -1, 0])], { ...LOOSE, crease: 40 });
  if (!turned) put('inside', inner, [skin(at.map(within), { sheet: UP })], { ...LOOSE, crease: 40 });
  put('rim', 'trim', both(skin(at.map((t): V[] => { const w = half(t), y = sheer(t); return [[w + .05, y - .09, t * long], [w + .05, y + .02, t * long], [w - .1, y + .02, t * long], [w - .1, y - .09, t * long]]; }))), { ...LOOSE, crease: 50 });
  // Her two stems.
  const T = sheer(1); if (!turned) for (const s of [-1, 1]) { const stem = (list: readonly Flat[]): Flat[] => list.map(([a, y]) => [s * (long + a), y]); put('stem', strake, [fin(stem([[-.3, .16], [.12, .3], [.4, .7], [.56, 1.2], [.6, T + .35], [.44, T + .62], [.24, T + .3], [-.3, T + .02]]), -.085, .085)]); put('stem b', 'trim', [fin(stem([[.42, T + .2], [.64, T + .2], [.68, T + .5], [.5, T + .78], [.36, T + .5]]), -.12, .12)]); }
  else {
    put('stem', strake, [-1, 1].map(s => fin([[s * (long - .5), .2], [s * (long + .1), .36], [s * (long + .2), .6], [s * (long + .16), T], [s * (long - .5), T]], -.09, .09)));
    const line = at.slice(1, -1).map((t): V => [0, deep + .06 - keel(t) + .05, t * long]); spot.put(`${name} keel`, 'trim', run(line, .16, .14)); spot.edge(line, `${name} edge`);
  }
  // Thwarts, and a paddle left lying on them.
  if (!turned) {
    put('thwarts', 'deck-pale', [-.5, .02, .52].map(t => { const w = half(t) - .04, y = sheer(t) - .2; return box([-w, w], [y - .07, y], [t * long - .17, t * long + .17]); }));
    put('paddle', 'timber', [limb([[.18, sheer(.4) - .13, 2.3], [.05, deep - .1, .15]], .035, 5)]); put('paddle', strake, [stood(plate([[-.1, 0], [-.2, .3], [-.16, .8], [0, .95], [.16, .8], [.2, .3], [.1, 0]], -.025, .025), [.06, deep - .11, .2], 4, 90)]);
  }
  if (outrigger && !turned) {
    const X = -2.35, F = .24, ends = [-1.45, 1.5]; put('float', hull, [limb([[X, F + .34, -3.1], [X, F + .06, -2.5], [X, F, -1.2], [X, F, 1.2], [X, F + .05, 2.4], [X, F + .22, 2.9]], i => [.05, .15, .21, .21, .15, .06][i], 7)]);
    put('booms', 'timber', ends.map(zz => limb([[.8, deep + .1, zz], [-.5, deep + .16, zz], [-1.5, deep + .02, zz], [X, F + .1, zz]], .065, 6))); put('ties', 'cream', ends.flatMap(zz => [box([X - .14, X + .14], [F - .04, F + .34], [zz - .1, zz + .1]), ...[-.58, .58].map(x => box([x - .1, x + .1], [deep - .1, deep + .24], [zz - .1, zz + .1]))]));
    spot.body(`${name} float`, box([X - .2, X + .2], [0, F + .24], [-2.6, 2.5], .04));
  }
  spot.body(name, lay(skin([-1, -.72, 0, .72, 1].map((t): V[] => { const w = half(t), y = sheer(t) - (turned ? 0 : .2); return [[-w, y, t * long], [-w * .7, keel(t) + .02, t * long], [w * .7, keel(t) + .02, t * long], [w, y, t * long]]; }))));
}
