import { circle, clamp, curve, distances, inside, lengthOf, lerp, lift, offset, path, pointAt, resample, sideways, smooth, turning, type Along, type Curve, type Point, type Side } from '../../../parkKit/curves';
import { fill } from '../../../parkKit/fill';
import type { PutOptions, Zone } from '../../../parkKit/plan';
import { section, type Surface } from '../../../parkKit/surfaces';

// THE ISLAND AND ITS BEACH LIFE: lava stone, planting, timber, the surf club and its boards, and the boats.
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

/** Corners, where each lies on its pattern (metres), and three of them to a triangle. */
interface Shape { at: V[]; uv: Flat[]; tri: number[] }

const RAD = Math.PI / 180, UP: V = [0, 1, 0];
/** Paints that are laid over the map and up the walls: where they lie on their own surface is not kept (any other paint's is). */
const PLAIN: ReadonlySet<string> = new Set('trunk plaza terrace promenade basalt basalt-dark sand wet-sand grass deck deck-pale deck-grey stone stone-pale trim white cream teal navy coral yellow mint dark tread riser bamboo timber thatch rail rail-coral rail-teal rail-navy rail-white lava-glow lamp flame leaf leaf-dark lava-stone coping'.split(' '));
/** Cut stone: every face of it takes the light by itself, so its corners are shared whatever they turn. */
const CUT: ReadonlySet<string> = new Set(['rock', 'rock-dark', 'cinder', 'cinder-red', 'cinder-dark']);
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
  /** Where a corner lies on the pattern (metres along the rings and round them, unless it says). */
  uv?: (ring: number, k: number) => Flat;
  /** The pattern goes round every ring in so many metres, however wide the ring is: a whole number of its figures. */
  round?: number;
}
/** A skin over rings of corners, every ring listed the same way round. It faces out. */
function skin(rings: readonly (readonly V[])[], o: SkinOptions = {}): Shape {
  const { sheet, ends = 'both', loop = false } = o, n = rings[0].length, wide = n + (sheet ? 0 : 1), long = rings.length + (loop ? 1 : 0), out: Shape = { at: [], uv: [], tri: [] };
  let run = 0;
  for (let r = 0; r < long; r++) {
    const ring = rings[r % rings.length], before = rings[Math.max(0, r - 1)]; let round = 0;
    if (r) run += size(sub(mix(ring[0], ring[n >> 1], .5), mix(before[0], before[n >> 1], .5)));
    const full = o.round ? ring.reduce((s, p, i) => s + size(sub(p, ring[(i + 1) % n])), 0) / o.round : 1;
    for (let k = 0; k < wide; k++) { if (k) round += size(sub(ring[k % n], ring[k - 1])) / full; out.at.push(ring[k % n]); out.uv.push(o.uv ? o.uv(r, k) : [run, round]); }
  }
  for (let r = 0; r + 1 < long; r++) for (let k = 0; k + 1 < wide; k++) {
    const a = r * wide + k, b = a + 1, c = a + wide, d = c + 1, { at } = out;
    if (size(sub(at[a], at[d])) <= size(sub(at[b], at[c]))) out.tri.push(a, c, d, a, d, b); else out.tri.push(a, c, b, b, c, d);
  }
  if (!sheet && !loop) for (const [end, ring] of [['first', rings[0]], ['last', rings[rings.length - 1]]] as const) {
    if (ends !== 'both' && ends !== end) continue;
    const first = out.at.length, faces = lid(ring), across = ring.map((p): Flat => [p[0] + p[2], p[1]]);
    out.at.push(...ring); out.uv.push(...across);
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
const scaled = (s: Shape, k: V): Shape => ({ ...s, at: s.at.map(p => [p[0] * k[0], p[1] * k[1], p[2] * k[2]]) });
/** The faces of a shape that pass a test of the way they look, and the others. */
function parted(s: Shape, test: (way: V, middle: V) => boolean): [Shape, Shape] {
  const out: [number[], number[]] = [[], []];
  for (let t = 0; t < s.tri.length; t += 3) { const f = s.tri.slice(t, t + 3), [a, b, c] = f.map(i => s.at[i]); out[test(unit(cross(sub(b, a), sub(c, a))), mix(mix(a, b, .5), c, 1 / 3)) ? 0 : 1].push(...f); }
  return [{ ...s, tri: out[0] }, { ...s, tri: out[1] }];
}

/** A shape without the faces that look these ways: against a wall, or under something. */
const bare = (s: Shape, ...ways: V[]): Shape => parted(s, w => ways.some(q => dot(w, q) > .8))[1];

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
    const own = !PLAIN.has(paint) && !CUT.has(paint), limit = CUT.has(paint) ? -2 : Math.cos((o.crease ?? 30) * RAD), out: Surface = { positions: [], normals: [], uvs: [], indices: [] }, near = (v: number): number => Math.round(v * 1e3);
    for (const s of Array.isArray(shapes) ? shapes.flat() as Shape[] : [shapes as Shape]) {
      const at = s.at.map(p => this.at(p)), shared = new Map<string, { id: number; way: V }[]>();
      for (let t = 0; t < s.tri.length; t += 3) {
        const f = [s.tri[t], s.tri[t + 1], s.tri[t + 2]], full = cross(sub(at[f[1]], at[f[0]]), sub(at[f[2]], at[f[0]])); if (size(full) < 1e-6) continue;
        const way = unit(full);
        for (const i of f) {
          const p = at[i], uv = own ? s.uv[i] : [p[0], p[2]], key = `${near(p[0])} ${near(p[1])} ${near(p[2])}${own ? ` ${near(uv[0])} ${near(uv[1])}` : ''}`; let list = shared.get(key); if (!list) shared.set(key, list = []);
          let corner = list.find(c => dot(c.way, way) > limit);
          if (!corner) { list.push(corner = { id: out.positions.length / 3, way }); out.positions.push(...p); out.normals.push(0, 0, 0); out.uvs.push(uv[0], uv[1]); }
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
  /** A cloth or a picture: its corners from its lower left round to its upper left as one looks at it. */
  sheet(name: string, paint: string, corners: readonly [V, V, V, V]): void { this.z.quad(name, paint, corners.map(p => this.at(p)) as [Point, Point, Point, Point]); }
}
const LOOSE = { solid: false } as const;

// ---- lava stone ----------------------------------------------------------------------------------------------------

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
  const out: Shape = { at: [], uv: [], tri: [] };
  faces.forEach((ring, f) => {
    if (ring.length < 3 || f === 0 && !foot) return; // (what it stands on is not seen)
    const n = planes[f][0], middle = ring.reduce((s, p) => add(s, p, 1 / ring.length), [0, 0, 0] as V), side = unit(sub(ring[0], middle)), other = cross(n, side), first = out.at.length;
    const angle = (p: V): number => Math.atan2(dot(sub(p, middle), other), dot(sub(p, middle), side)); ring.sort((p, q) => angle(p) - angle(q));
    for (const p of ring) { out.at.push([p[0], p[1] + heart, p[2]]); out.uv.push([p[0], p[2]]); }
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
/** A lava rock `size` metres across: a boulder, a flat one to stand on, a tall leaning one or a pebble. */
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

// ---- basalt: six-sided columns, side by side ------------------------------------------------------------------------

/** The top of a six-sided column. */
const hexagon = (x: number, z: number, r: number, y: number, turn = 0): V[] => count(6, k => { const a = (k * 60 + turn) * RAD; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; });
interface Column { top: readonly V[]; foot: number; /** Which third of the honeycomb it is of: no two that touch are of one. */ third: number }
/** Columns side by side. Each third has a name of its own, so there is a line down every joint. */
function columns(spot: Spot, name: string, list: readonly Column[], paint: { top: string; side: string }, o: PutOptions = {}): void {
  for (let third = 0; third < 3; third++) {
    const own = list.filter(c => c.third === third), called = `${name}${['', ' b', ' c'][third]}`; if (!own.length) continue;
    spot.put(called, paint.side, own.map(c => skin([c.top.map(p => [p[0], c.foot, p[2]] as V), c.top], { ends: 'none' })), { crease: 8, ...o });
    spot.put(called, paint.top, own.map(c => ({ at: [...c.top], uv: c.top.map((p): Flat => [p[0], p[2]]), tri: up(c.top) })), o);
  }
}
/** The triangles inside a level ring, looking up. */
const up = (ring: readonly V[]): number[] => { const t = lid(ring), n = cross(sub(ring[t[1]], ring[t[0]]), sub(ring[t[2]], ring[t[0]])); return n[1] > 0 ? t : t.map((_, i) => t[i % 3 ? i + 3 - 2 * (i % 3) : i]); };
const BASALT = { top: 'rock', side: 'rock-dark' };
/** A cell of the honeycomb, `wide` across its flats: the one in place i of row j. */
const cell = (i: number, j: number, wide: number): { x: number; z: number; third: number } => ({ x: (i + (j & 1) / 2) * wide, z: j * wide * .8660254, third: ((i - (j >> 1) - j) % 3 + 3) % 3 });

export interface BasaltOptions { radius?: number; height?: number; /** How wide a column is, across its flats. */ column?: number; seed?: number; paint?: { top: string; side: string } }
/** An outcrop of basalt columns: tall in the middle, falling away in steps that can be climbed. */
export function basalt(z: Zone, name: string, place: Place, o: BasaltOptions = {}): void {
  const { radius = 4.4, height = 3.6, column = 1.35, seed = 1, paint = BASALT } = o, spot = new Spot(z, place), rand = chance(seed), n = Math.ceil(radius / column) + 1, list: Column[] = [], [ox, oz] = [(rand() - .5) * radius * .6, (rand() - .2) * radius * .5];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const { x, z: zz, third } = cell(i, j, column), y = Math.round((height * (1 - (Math.hypot(x - ox, zz - oz) / radius) ** 1.4) + (rand() - .5) * height * .36) / .6) * .6;
    if (Math.hypot(x, zz) < radius && y > .5) list.push({ top: hexagon(x, zz, column * .57735, y, 30), foot: -.4, third });
  }
  columns(spot, name, list, paint);
}
/** Basalt columns as a flight: `steps` rows of them, each a step higher than the one before. Its place is the middle of its foot; it is climbed the way that lies behind it. */
export function basaltSteps(z: Zone, name: string, place: Place, o: { width?: number; steps?: number; rise?: number; column?: number; seed?: number; paint?: { top: string; side: string } } = {}): void {
  const { width = 8, steps = 4, rise = .45, column = 1.35, seed = 1, paint = BASALT } = o, spot = new Spot(z, place), rand = chance(seed), n = Math.ceil(width / column / 2), list: Column[] = [];
  for (let j = 0; j < steps; j++) for (let i = -n; i <= n; i++) {
    const { x, z: zz, third } = cell(i, j, column); if (Math.abs(x) > width / 2) continue;
    // (its ends are ragged: a column or two stands proud there)
    const end = Math.abs(x) > width / 2 - column, y = (j + 1) * rise + (end ? rise * Math.round(rand() * 2) : 0);
    list.push({ top: hexagon(x, zz + column * .58, column * .57735, y, 30), foot: -.4, third });
  }
  columns(spot, name, list, paint);
}
/** Basalt columns of uneven height in a row along a line: an edging, a low wall (`rows` deep). The line gives the ground. */
export function basaltEdge(z: Zone, name: string, line: Curve, o: { height?: number; vary?: number; rows?: number; column?: number; seed?: number; paint?: { top: string; side: string } } & PutOptions = {}): void {
  const { height = .9, vary = .6, rows = 1, column = 1.1, seed = 1, paint = BASALT, ...rest } = o, rand = chance(seed), total = lengthOf(line), n = Math.max(1, Math.round(total / column)), wide = total / n, list: Column[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < n + (line.closed ? 0 : 1 - (j & 1)); i++) {
    const s = (i + (j & 1) / 2) * wide, p = pointAt(line, s), q = pointAt(line, s + (line.closed || s + .1 < total ? .1 : -.1)), k = line.closed || s + .1 < total ? 1 : -1, l = Math.hypot(q[0] - p[0], q[2] - p[2]) * k || 1, [dx, dz] = [(q[0] - p[0]) / l, (q[2] - p[2]) / l], away = j * wide * .866;
    const y = p[1] + height * (1 + (rand() - .5) * 2 * vary) + j * height * .3; list.push({ top: hexagon(p[0] - dz * away, p[2] + dx * away, wide * .57735, y, Math.atan2(dz, dx) / RAD + 30), foot: p[1] - .3, third: ((i - (j >> 1) - j) % 3 + 3) % 3 });
  }
  columns(new Spot(z, [0, 0, 0, 0]), name, list, paint, rest);
}
/** A ledge of basalt columns sawn off level along a line of tops, their cut faces outward: both its long edges are ground on. */
export function basaltLedge(z: Zone, name: string, line: Curve, o: { width?: number; base: Along; edges?: 'both' | 'left' | 'right' | 'none'; column?: number; paint?: { top: string; side: string } } & PutOptions): void {
  const { width = 1.4, base, edges = 'both', column = 1.1, paint = BASALT, ...rest } = o, total = lengthOf(line), n = Math.max(1, Math.round(total / column)), wide = total / n, half = width / 2, r = wide * .57735, at = distances(line), list: Column[] = [], rows = Math.ceil(half / (wide * .866)) + 1;
  const lay = (s: number, w: number): V => { const p = pointAt(line, s, at), d = .05, a = pointAt(line, line.closed ? s - d : clamp(s - d, 0, total), at), b = pointAt(line, line.closed ? s + d : clamp(s + d, 0, total), at), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [p[0] - (b[2] - a[2]) / l * w, p[1], p[2] + (b[0] - a[0]) / l * w]; };
  /** What of a cell lies on one side of a sawn edge. */
  const sawn = (ring: Flat[], inside: (p: Flat) => number): Flat[] => ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length], a = inside(p), b = inside(q), cut: Flat = [lerp(p[0], q[0], a / (a - b)), lerp(p[1], q[1], a / (a - b))]; return a >= 0 ? b >= 0 ? [p] : a > 1e-6 ? [p, cut] : [p] : b > 1e-6 ? [cut] : []; });
  for (let j = -rows; j <= rows; j++) for (let i = -1; i <= n + 1; i++) {
    if (line.closed && (i < 0 || i >= n)) continue;
    const c = cell(i, j, wide); let ring: Flat[] = count(6, k => [c.x + Math.cos((k * 60 + 30) * RAD) * r, c.z + Math.sin((k * 60 + 30) * RAD) * r]);
    for (const cut of [(p: Flat) => half - p[1], (p: Flat) => half + p[1], ...(line.closed ? [] : [(p: Flat) => p[0], (p: Flat) => total - p[0]])]) ring = sawn(ring, cut);
    if (ring.length < 3) continue;
    const top = ring.map(([s, w]) => lay(s, w)), middle = lay(c.x, 0), foot = typeof base === 'number' ? base : base(clamp(c.x / total, 0, 1), middle, 0); list.push({ top, foot, third: c.third });
  }
  columns(new Spot(z, [0, 0, 0, 0]), name, list, paint, rest);
  if (edges === 'both' || edges === 'left') z.rail(offset(line, half, 'left'), { bare: true });
  if (edges === 'both' || edges === 'right') z.rail(offset(line, half, 'right'), { bare: true });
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
/** A round one, `radius` metres to its rim's edge: seat-high, to be ridden round and ground. */
export const roundPlanter = (z: Zone, name: string, place: Place, o: PlanterOptions & { radius?: number } = {}): void => planter(z, name, circle(place[0], place[2], o.radius ?? 2.5, { y: place[1], pieces: Math.max(16, Math.round((o.radius ?? 2.5) * 8)) }), o);
/** A long one, `width` metres wide along a line on the ground, its ends round. */
export function longPlanter(z: Zone, name: string, line: Curve, o: PlanterOptions & { width?: number } = {}): void {
  const { width = 3, ...rest } = o, own = resample(line, 1.4), n = own.points.length, left = offset(own, width / 2, 'left').points, right = offset(own, width / 2, 'right').points;
  const round = (i: number, from: Point): Point[] => { const c = own.points[i], a = Math.atan2(from[2] - c[2], from[0] - c[0]); return count(5, k => { const q = a + (k + 1) / 6 * Math.PI; return [c[0] + Math.cos(q) * width / 2, c[1], c[2] + Math.sin(q) * width / 2] as Point; }); };
  planter(z, name, { closed: true, points: [...left, ...round(n - 1, left[n - 1]), ...[...right].reverse(), ...round(0, right[0])] }, { palms: Math.round(lengthOf(line) / 7), ...rest });
}
/** A three-cornered one for the corner of a square: its three corners on the plan, rounded. */
export const cornerPlanter = (z: Zone, name: string, corners: readonly [Flat, Flat, Flat], y: number, o: PlanterOptions & { round?: number } = {}): void => planter(z, name, path(corners.map(([x, zz]) => [x, zz, o.round ?? 1.1] as const), { closed: true, y, step: .5, straight: 2.5 }), o);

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
/** So far to the left of a line's way (to its right below nothing). */
const aside = (p: V, way: V, by: number, up = 0): V => [p[0] + way[2] * by, p[1] + up, p[2] - way[0] * by];

export interface PostsOptions {
  /** The underside of the deck they carry, and the ground (or the floor of the sea) they stand on. */
  top: Along; to: Along;
  every?: number; radius?: number;
  /** One bay in so many has crossed braces, where it is high enough (0: none has). */
  braced?: number;
  /** A beam along their heads. */
  beam?: boolean;
  /** The height of the water they stand in: they are dark below it, with a collar of weed, and their braces stay clear of it. */
  tide?: number;
  paint?: string; seed?: number;
}
/** Round posts along a line under a deck: a beam along their heads on short bolsters, crossed braces between them. */
export function deckPosts(z: Zone, name: string, line: Curve, o: PostsOptions): void {
  const { top, to, every = 4, radius = .24, braced = 2, beam: head = true, tide, paint = 'timber', seed = 1 } = o, spot = new Spot(z, GROUND), rand = chance(seed + 30), here = (y: Along, t: number, p: V): number => typeof y === 'number' ? y : y(t, p, 0);
  const posts = stations(line, every).map(({ p, way, t }) => ({ p, way, high: here(top, t, p) - (head ? .56 : .01), low: here(to, t, p) - .3, r: radius * (.92 + rand() * .18), turn: rand() * 40 })), wet: Shape[] = [], dry: Shape[] = [], weed: Shape[] = [], braces: Shape[] = [];
  for (const { p, way, high, low, r, turn } of posts) {
    const water = tide !== undefined && low < tide ? Math.min(high, tide + .35) : low, stem = (a: number, b: number): Shape => limb([[p[0], a, p[2]], [p[0], b, p[2]]], i => r * (i ? .95 : 1.05), 7, turn);
    if (water > low) { wet.push(stem(low, water)); weed.push(stood(wheel([[r, -.16], [r * 1.42, -.05], [r * 1.3, .1], [r, .16]], 7, turn), [p[0], water, p[2]])); }
    if (high > water) dry.push(stem(water, high));
    if (head) dry.push(beam(add([p[0], high + .13, p[2]], way, -.62), add([p[0], high + .13, p[2]], way, .62), r * 1.7, .26));
  }
  for (let i = 0; braced && i + (line.closed ? 0 : 1) < posts.length; i += braced) {
    const a = posts[i], b = posts[(i + 1) % posts.length], low = Math.max(a.low + .9, b.low + .9, (tide ?? -1e9) + .55), high = Math.min(a.high, b.high) - .3; if (high - low < 1.3) continue;
    for (const s of [1, -1]) braces.push(beam(aside([a.p[0], s > 0 ? low : high, a.p[2]], a.way, s * a.r * .9), aside([b.p[0], s > 0 ? high : low, b.p[2]], b.way, s * b.r * .9), .1, .18));
  }
  spot.put(name, paint, dry); spot.put(`${name} foot`, 'riser-dark', wet); spot.put(`${name} weed`, 'leaf-dark', weed); spot.put(`${name} braces`, paint, braces);
  if (head) spot.put(`${name} beam`, paint, run(lift(line, (t, p) => here(top, t, p as V) - .01).points, .26, .3, line.closed));
}

export interface FenceOptions { height?: number; every?: number; /** Ropes that sag from post to post, a net knotted in between them, or a pole along the posts' heads: that one is ground on. */ kind?: 'rope' | 'net' | 'rail'; paint?: string; rope?: string; seed?: number }
/** A fence along a line on the ground. Its posts do not stand quite straight, and no two are of one height. */
export function fence(z: Zone, name: string, line: Curve, o: FenceOptions = {}): void {
  const { kind = 'rope', height = kind === 'rail' ? .66 : 1.5, every = kind === 'rail' ? 2.8 : 3, paint = 'timber', rope: cord = 'cream', seed = 1 } = o, spot = new Spot(z, GROUND), rand = chance(seed + 20), posts = stations(line, every, kind === 'rail' ? .5 : .15), wood: Shape[] = [], ties: Shape[] = [], ropes: Shape[] = [], tops: V[] = [], n = posts.length;
  for (const { p } of posts) {
    const h = height * (kind === 'rail' ? 1 : .95 + rand() * .16) - (kind === 'rail' ? .1 : 0), lean: Flat = kind === 'rail' ? [0, 0] : [(rand() - .5) * .16, (rand() - .5) * .16], r = .13 + rand() * .03; tops.push([p[0] + lean[0], p[1] + h, p[2] + lean[1]]);
    wood.push(post(p[0], p[2], p[1] - .25, p[1] + h, r, r * .9, 6, lean)); if (kind !== 'rail') ties.push(stood(wheel([[r * 1.22, -.07], [r * 1.22, .07]], 6, 30), mix(p as V, tops[tops.length - 1], .86)));
  }
  if (kind === 'rail') { const top = lift(line, (_, p) => p[1] + height - .1); spot.put(`${name} pole`, 'bamboo', limb(top.points, .1, 6, 0, { loop: line.closed })); z.rail(lift(line, (_, p) => p[1] + height - .005), { bare: true }); }
  else for (let i = 0; i + (line.closed ? 0 : 1) < n; i++) {
    const a = posts[i].p, b = posts[(i + 1) % n].p, ta = tops[i], tb = tops[(i + 1) % n], long = size(sub(b, a)), sag = long * (.05 + rand() * .03), up = (t: number, k: number): V => add(mix(mix(a, b, t), mix(ta, tb, t), k), UP, -4 * sag * t * (1 - t) * (k > .5 ? 1 : .5));
    ropes.push(rope(mix(a, ta, .86), mix(b, tb, .86), sag, .042), rope(mix(a, ta, kind === 'net' ? .08 : .45), mix(b, tb, kind === 'net' ? .08 : .45), sag * (kind === 'net' ? .3 : 1), .042));
    if (kind === 'net') { const across = height * .78 / long, knots = Math.max(4, Math.round(long / .5)); for (const way of [1, -1]) for (let k = -Math.ceil(across * knots); k < knots; k++) { // (each strand runs from the lower rope to the upper one, or to a post)
      const [u0, u1] = way > 0 ? [k / knots, k / knots + across] : [k / knots + across, k / knots], cut = (u: number): number => (u - u0) / (u1 - u0), [v0, v1] = [cut(0), cut(1)].sort((x, y) => x - y), from = Math.max(0, v0), to = Math.min(1, v1); if (to - from < .08) continue;
      ropes.push(limb([from, to].map(v => up(lerp(u0, u1, v), .08 + .76 * v)), .022, 3, 0, { ends: 'none' })); } }
  }
  spot.put(name, paint, wood); spot.put(`${name} rope`, cord, [...ties, ...ropes], LOOSE);
}

/** The edge of a boardwalk: a line along the edge of its deck at its top, the open side on its `side`. A board along it, the ends of the joists under that, and a log on blocks a board's length in, to be ground on (`log`: how high its top stands, or none). */
export function boardwalkEdge(z: Zone, name: string, line: Curve, side: Side, o: { log?: number | false; joists?: number; paint?: string } = {}): void {
  const { log = .5, joists = 1.6, paint = 'timber' } = o, spot = new Spot(z, GROUND), [sx, sz] = sideways(line, side)[0], out = sx * flatWay(line.points[0], line.points[1])[2] - sz * flatWay(line.points[0], line.points[1])[0] > 0 ? 1 : -1;
  spot.put(`${name} board`, 'deck-pale', run(lift(offset(line, .05, side), (_, p) => p[1] - .04).points, .1, .36, line.closed), LOOSE);
  spot.put(name, paint, stations(line, joists, .4).map(({ p, way }) => beam(aside(p, way, -.3 * out, -.5), aside(p, way, .34 * out, -.5), .17, .22)), LOOSE);
  if (log === false) return;
  const r = .17, middle = offset(line, .55, side === 'left' ? 'right' : side === 'right' ? 'left' : side === 'in' ? 'out' : 'in'), top = lift(middle, (_, p) => p[1] + log);
  spot.put(name, paint, stations(middle, 2.8, .7).map(({ p, way }) => beam(aside(p, way, -.3, (log - r * 1.5) / 2), aside(p, way, .3, (log - r * 1.5) / 2), .34, log - r * 1.5)));
  spot.put(`${name} log`, paint, limb(lift(top, (_, p) => p[1] - r).points, r, 8, 22.5, { loop: line.closed, ends: 'none' }));
  if (!line.closed) spot.put(`${name} log`, 'tread', [0, top.points.length - 1].map(i => { const p = top.points[i], q = top.points[i ? i - 1 : 1], way = unit(sub(p, q)); return limb([add(add(p, UP, -r), way, -.02), add(add(p, UP, -r), way, .012)], r * .97, 8, 22.5); }));
  z.rail(top, { bare: true });
}

/** A ladder from a jetty down into the water: its place is the edge of the deck, and it faces out over the water. `down` is how far it goes. */
export function jettyLadder(z: Zone, name: string, place: Place, o: { down?: number; paint?: string } = {}): void {
  const { down = 4, paint = 'timber' } = o, spot = new Spot(z, place);
  spot.put(name, paint, both(limb([[.52, -down, -.42], [.5, -.4, -.16], [.5, 1.35, -.12]], i => [.09, .1, .1][i], 7)));
  spot.put(`${name} rungs`, 'riser', count(Math.floor(down / .5), i => { const y = -.42 - i * .5; return box([-.62, .62], [y - .06, y + .05], [-.32 - (i * .5) * .072, -.1 - (i * .5) * .072]); }));
  spot.put(`${name} ties`, 'cream', [...both(stood(wheel([[.125, -.13], [.125, .13]], 7), [.5, 1.05, -.12])), ...both(stood(wheel([[.125, -.05], [.125, .05]], 7), [.5, .7, -.13]))], LOOSE);
}
/** A mooring post: a stout pile that stands up through a deck or out of the shallows, a rope round its neck. */
export function mooring(z: Zone, name: string, place: Place, o: { height?: number; radius?: number; seed?: number; paint?: string } = {}): void {
  const { height = 1.5, radius = .3, seed = 1, paint = 'timber' } = o, spot = new Spot(z, place, seed * 67), r = radius;
  spot.put(name, paint, wheel([[r * 1.04, -.5], [r, height * .62], [r * .86, height * .68], [r * .86, height * .84], [r * 1.02, height * .88], [r * .98, height * .97]], 8)); spot.put(name, 'tread', wheel([[r * .98, height * .97], [r * .8, height], [0, height]], 8));
  spot.put(`${name} rope`, 'cream', [.73, .81].map((k, i) => stood(skin([[r * .8, -.05], [r * 1.08, -.07], [r * 1.08, .06], [r * .8, .04]].map(([q, y]) => count(8, j => [Math.cos(j * 45 * RAD) * q, y, Math.sin(j * 45 * RAD) * q] as V)), { ends: 'none' }), [0, height * k, 0], 0, i * 9 - 4)), LOOSE);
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

/** A screen of bamboo along a line on the ground: thick canes side by side, no two of one height, with poles lashed across them. */
export function bambooScreen(z: Zone, name: string, line: Curve, o: { height?: number; cane?: number; seed?: number } = {}): void {
  const { height = 3, cane = .24, seed = 1 } = o, spot = new Spot(z, GROUND), rand = chance(seed + 5), canes: Shape[][] = [[], []];
  stations(line, cane, cane / 2).forEach(({ p, way }, i) => {
    const h = height * (.93 + rand() * .13), r = cane * .56, slope = (rand() - .5) * .8, side: V = [way[2], 0, -way[0]], ring = (y: number, cut = 0): V[] => ([[0, 1], [.86, .5], [.86, -.5], [0, -1], [-.86, -.5], [-.86, .5]] as const).map(([a, b]) => { const q = add(add(p, way, a * r), side, b * r); return [q[0], p[1] + y + cut * a * r, q[2]]; });
    canes[i % 2].push(skin([ring(-.2), ring(h, slope)], { ends: 'last' }));
  });
  canes.forEach((own, i) => spot.put(`${name}${i ? ' b' : ''}`, 'bamboo', own, { crease: 20 }));
  const bars = [.26, .82].flatMap(k => [1, -1].map(s => limb(line.points.map((p, i) => aside(p, flatWay(line.points[Math.max(0, i - 1)], line.points[Math.min(line.points.length - 1, i + 1)]), s * cane * .72, height * k)), .065, 5))); spot.put(`${name} bars`, 'timber', bars, LOOSE);
}

// ---- light ----------------------------------------------------------------------------------------------------------

/** A flame: a tongue that draws in to a point and leans as it goes. */
const flame = (high: number, wide: number, lean: Flat, sides = 6, turn = 0): Shape => skin(([[.7, 0], [1, .26], [.68, .56], [.3, .8], [0, 1]] as const).map(([r, y]) => count(sides, k => { const a = (k * 360 / sides + turn + y * 70) * RAD; return [Math.cos(a) * r * wide + lean[0] * y * y, y * high, Math.sin(a) * r * wide + lean[1] * y * y] as V; })), { ends: 'none' });
/** A fire: tongues of two colours that stand in one another. */
function fire(spot: Spot, name: string, at: V, s: number, seed: number): void {
  const rand = chance(seed), tongues = count(4, i => { const a = i * 90 + rand() * 50, r = .3 * s; return stood(flame(s * (.75 + rand() * .3), s * .2, [Math.cos(a * RAD) * .2 * s, Math.sin(a * RAD) * .2 * s], 5, rand() * 90), add(at, [Math.cos(a * RAD) * r, 0, Math.sin(a * RAD) * r])); });
  spot.put(`${name} fire`, 'flame', stood(flame(s * 1.5, s * .36, [.18 * s, .1 * s], 6), at), LOOSE); spot.put(`${name} fire`, 'lava-glow', tongues, LOOSE);
}
/** A torch: a cane that leans a little, a woven cone at its head, a flame. */
export function torch(z: Zone, name: string, place: Place, o: { height?: number; lean?: number; seed?: number } = {}): void {
  const { height = 3.8, lean = 4, seed = 1 } = o, spot = new Spot(z, place, seed * 83), tip = Math.tan(lean * RAD) * height, r = .3;
  spot.put(name, 'bamboo', limb([[0, -.3, 0], [tip, height, 0]], .085, 6)); spot.put(`${name} head`, 'mat', stood(wheel([[.08, -.62], [r * .8, -.06], [r, .1], [r * .8, .1], [.1, -.05]], 8), [tip, height, 0]));
  spot.put(`${name} ties`, 'dark', [stood(wheel([[r * .92, -.05], [r * 1.12, -.02], [r * 1.12, .06], [r * .92, .08]], 8), [tip, height, 0]), stood(wheel([[.12, -.66], [.12, -.5]], 6), [tip, height, 0])], LOOSE); fire(spot, name, [tip, height + .04, 0], .55, seed);
}
/** A fire in a bowl of lava stone on three stones, seat-high. */
export function fireBowl(z: Zone, name: string, place: Place, o: { radius?: number; seed?: number } = {}): void {
  const { radius: r = 1.1, seed = 1 } = o, spot = new Spot(z, place, seed * 40);
  spot.put(`${name} feet`, 'rock-dark', count(3, i => stood(stone([r * .7, .5, r * .6], seed * 5 + i, { cuts: 9, sunk: .15 }), [Math.cos(i * 120 * RAD) * r * .62, 0, Math.sin(i * 120 * RAD) * r * .62], i * 77)), { crease: 8 });
  spot.put(name, 'lava-stone', wheel([[r * .5, .28], [r * .96, .62], [r, .82], [r * .84, .82], [r * .7, .66], [0, .6]], 12)); spot.put(`${name} embers`, 'lava-glow', wheel([[r * .74, .69], [0, .76]], 9), LOOSE);
  spot.put(`${name} logs`, 'timber', [[0, 20], [70, -14], [130, 8]].map(([a, t]) => stood(limb([[-r * .62, .8, 0], [r * .62, .92, 0]], .09, 5), [0, 0, 0], a, 0, t * .2)), LOOSE); fire(spot, name, [0, .78, 0], r * .9, seed);
}

export interface LanternOptions { /** Metres from one to the next. */ each?: number; sag?: number; kind?: 'paper' | 'shell'; /** The ground under the line: a pole stands on it at each of its points. */ poles?: number; seed?: number; size?: number }
/** Lanterns on a line that hangs from point to point (the points as they are in the level): of paper, in the festival's colours, or a shell with a lamp under it. */
export function lanterns(z: Zone, name: string, points: readonly Point[], o: LanternOptions = {}): void {
  const { each = 2.4, sag = .7, kind = 'paper', poles, seed = 1, size: s = 1 } = o, spot = new Spot(z, GROUND), rand = chance(seed), ropes: Shape[] = [], parts = new Map<string, Shape[]>(), lay = (paint: string, shape: Shape): void => { const list = parts.get(paint); if (list) list.push(shape); else parts.set(paint, [shape]); }, caps = ['coral', 'yellow', 'teal', 'mint'];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1], own = sag * size(sub(b, a)) / 10, n = Math.max(1, Math.round(size(sub(b, a)) / each)); ropes.push(rope(a, b, own, .03, 8));
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / n, p = add(mix(a, b, t), UP, -4 * own * t * (1 - t)), turn = rand() * 360, big = s * (.88 + rand() * .3), at = (shape: Shape): Shape => stood(scaled(shape, [big, big, big]), add(p, UP, -.12), turn, (rand() - .5) * 8), cap = caps[(k + i + seed) % caps.length];
      ropes.push(rope(p, add(p, UP, -.16), 0, .02));
      if (kind === 'paper') { const tall = k % 3 === 1; const y = tall ? -.95 : -.71; lay(cap, at(skin((tall ? [[.17, y], [.27, y + .22], [.27, -.24], [.17, -.03]] : [[.19, y], [.38, y + .22], [.38, -.25], [.19, -.03]]).map(([r, v]) => count(7, q => [Math.cos(q / 7 * Math.PI * 2) * r, v, Math.sin(q / 7 * Math.PI * 2) * r] as V)), { ends: 'none' }))); lay('trim', at(wheel([[.23, -.05], [0, .08]], 7))); lay('lamp', at(wheel([[.15, y - .07], [.2, y + .03]], 7))); }
      else { lay('trim', at(shellBowl(.46, .34))); lay('lamp', at(stood(wheel([[0, -.2], [.14, -.12], [.16, 0], [.1, .1]], 7), [0, -.28, 0]))); }
    }
  }
  spot.put(`${name} line`, 'dark', ropes, LOOSE); for (const [paint, list] of parts) spot.put(name, paint, list, LOOSE);
  if (poles !== undefined) spot.put(`${name} poles`, 'bamboo', points.map((p, i) => limb([[p[0], poles - .3, p[2]], add(p, [(i % 2 - .5) * .1, .25, 0])], .1, 6)));
}
/** A scallop shell hung by its back: a fluted bowl that looks down. */
const shellBowl = (r: number, high: number, flutes = 7): Shape => skin(([[.12, 0], [.62, -.24], [1, -1], [.9, -.98], [.5, -.4]] as const).map(([k, y], ring) => count(flutes * 2, i => { const a = i / flutes * Math.PI, out = r * k * (i % 2 ? 1 : ring && ring < 4 ? .84 : 1); return [Math.cos(a) * out, y * high + (i % 2 || ring < 2 ? 0 : .05), Math.sin(a) * out] as V; })), { ends: 'both' });

// ---- carved guardians ------------------------------------------------------------------------------------------------

/** A squared post with its corners cut off, through these heights: [height, half its width, half its depth]. */
const squared = (outline: readonly V[], cut = .3, round?: number): Shape => skin(outline.map(([y, w, d]) => { const c = Math.min(w, d) * cut; return [[w - c, y, -d], [w, y, c - d], [w, y, d - c], [w - c, y, d], [c - w, y, d], [-w, y, d - c], [-w, y, c - d], [c - w, y, -d]] as V[]; }), { round });
const flipped = (outline: readonly Flat[]): Flat[] => outline.map(([x, y]) => [-x, y]);
/** An outline and the same turned over to the other side, as two boards. */
const pair = (outline: readonly Flat[], z0: number, z1: number): Shape[] => [plate(outline, z0, z1), plate(flipped(outline), z0, z1)];
/** A tongue of flame as it is seen from in front: from its foot, bending to one side and back. */
const tongue = (x: number, y: number, w: number, h: number, lean: number): Flat[] => ([[-1, 0, 0], [-1.06, .24, 0], [-.66, .5, .1], [-.7, .74, .5], [.1, 1, 1], [.18, .72, .42], [.7, .5, .1], [1.04, .24, 0], [1, 0, 0]] as const).map(([a, b, l]) => [x + a * w + l * lean, y + b * h]);
const disc = (x: number, y: number, r: number, sides = 8, squash = 1): Flat[] => count(sides, k => { const a = (k + (sides > 4 ? .5 : 0)) / sides * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r * squash]; });

export interface GuardianOptions { kind?: 'fire' | 'turtle' | 'wave'; height?: number }
/** A carved and painted post on a lava stone, 3 to 6 metres tall. Fire is charred black and burns inside, under a crown of flames; the wave breaks over its own head, on painted swells; the turtle carries its shell on its breast. (They are patterns of eyes, brows, teeth and swells, of no people's and of no god's.) */
export function guardian(z: Zone, name: string, place: Place, o: GuardianOptions = {}): void {
  const { kind = 'fire', height = kind === 'fire' ? 5.2 : 4.8 } = o, spot = new Spot(z, place), k = height / 5, seed = { fire: 3, turtle: 5, wave: 8 }[kind];
  const big = (s: Shape): Shape => scaled(s, [k, k, k]), cut = (part: string, paint: string, shapes: Shape | Shape[], o2: PutOptions = {}): void => spot.put(part ? `${name} ${part}` : name, paint, (Array.isArray(shapes) ? shapes : [shapes]).map(big), o2);
  cutStone(spot, `${name} stone`, big(stone([2, .62, 1.9], seed, { cuts: 9, flat: true, sunk: .2, square: .6 })), 'rock-dark', 'rock');
  // Its shaft, carved all over, between two plain rings; its head, a block that stands out over it, with bands painted round it.
  cut('', 'carved', squared([[.4, .5, .5], [2.02, .44, .44]], .3, 3.84)); cut('ring', kind === 'fire' ? 'coral' : kind === 'wave' ? 'teal' : 'leaf', [squared([[.56, .6, .6], [.8, .6, .6]]), squared([[1.94, .58, .56], [2.16, .62, .6]])]);
  cut('head', kind === 'fire' ? 'dark' : kind === 'wave' ? 'navy' : 'leaf-dark', squared([[2.12, .6, .56], [2.42, .74, .66], [3.2, .8, .7], [3.56, .66, .58]])); const front = -.7;
  // (what is laid on its face has no back: that would lie inside the head)
  const relief = (outline: readonly Flat[], z0: number, z1: number): Shape => bare(plate(outline, z0, z1), [0, 0, 1]), eyes = (outline: readonly Flat[], z0: number, z1: number): Shape[] => pair(outline, z0, z1).map(s => bare(s, [0, 0, 1]));
  const band = (y: number, high: number, w = .79, d = .7): Shape => squared([[y, w, d], [y + high, w + .01, d + .01]]);
  // (the back of its head carries one figure, of rings that lie in one another)
  const rings = (paints: readonly string[], sides: number, squash = 1): void => paints.forEach((paint, i) => cut(`back${i ? ` ${i}` : ''}`, paint, bare(plate(disc(0, 2.84, .5 - i * .115, sides, squash), .5, .74 + i * .035), [0, 0, -1]), LOOSE));
  if (kind === 'fire') {
    rings(['coral', 'lava-glow', 'dark', 'lava-glow'], 4); cut('bands', 'coral', band(3.2, .1, .83, .73)); cut('brow', 'coral', plate([[0, 2.94], [.66, 3.2], [.94, 3.56], [.5, 3.38], [0, 3.2], [-.5, 3.38], [-.94, 3.56], [-.66, 3.2]], front - .2, front + .1));
    // (its eyes and its maw are cut right through to the fire in it)
    cut('eyes', 'lava-glow', eyes([[.14, 2.86], [.36, 2.78], [.64, 2.94], [.72, 3.16], [.42, 3.08]], front - .05, front + .1), LOOSE); cut('nose', 'coral', relief([[0, 3], [.12, 2.74], [0, 2.66], [-.12, 2.74]], front - .14, front + .1));
    cut('maw', 'lava-glow', relief([[.64, 2.62], [.56, 2.3], [-.56, 2.3], [-.64, 2.62], [-.3, 2.66], [.3, 2.66]], front - .03, front + .14), LOOSE);
    cut('teeth', 'dark', [...count(5, i => relief([[-.6 + i * .24, 2.7], [-.36 + i * .24, 2.7], [-.48 + i * .24, 2.44]], front - .1, front)), ...count(4, i => relief([[-.47 + i * .24, 2.22], [-.36 + i * .24, 2.46], [-.25 + i * .24, 2.22]], front - .1, front + .15))], LOOSE);
    cut('flames', 'coral', [plate(tongue(0, 3.5, .27, 1.5, .16), .08, .3), plate(tongue(.44, 3.48, .24, 1.12, .18), .06, .28), plate(tongue(-.42, 3.48, .24, 1.2, -.14), .06, .28), plate(tongue(.74, 3.3, .17, .84, .22), .04, .26), plate(tongue(-.74, 3.3, .17, .8, -.24), .04, .26)]);
    cut('flames b', 'yellow', [plate(tongue(.22, 3.5, .2, .94, .1), -.26, -.04), plate(tongue(-.2, 3.5, .2, 1.02, -.12), -.26, -.04), plate(tongue(.54, 3.48, .15, .66, .14), -.24, -.02), plate(tongue(-.54, 3.48, .15, .62, -.14), -.24, -.02)]);
    cut('flames c', 'ember', [plate(tongue(.02, 3.5, .16, .56, .06), -.5, -.3), plate(tongue(.36, 3.5, .12, .4, .08), -.48, -.28), plate(tongue(-.36, 3.5, .12, .42, -.08), -.48, -.28)]);
  } else if (kind === 'wave') {
    rings(['mint', 'navy', 'mint', 'navy', 'mint'], 14, .8);
    // (the crest: out of the back of its head, up and over, down to a curl; the foam along its edge)
    const curl = (r0: number, r1: number, from: number, to: number, x: number, y: number): Flat[] => count(15, i => { const t = i / 14, a = lerp(from, to, t) * RAD, r = lerp(r0, r1, t ** .85); return [x + Math.cos(a) * r, y + Math.sin(a) * r * 1.02]; });
    cut('crest', 'teal', plate([[-.78, 3.36], ...curl(1.02, .4, 205, -95, .06, 3.96), ...curl(.5, .16, 215, -95, .12, 3.84).reverse(), [-.2, 3.36]], -.34, .36)); cut('foam', 'trim', plate([...curl(1.13, .5, 160, -60, .06, 3.97), ...curl(.93, .37, 160, -60, .06, 3.97).reverse()], -.42, .44)); cut('crest b', 'teal', plate([[.62, 3.4], [.7, 3.62], [.44, 3.78], [.1, 3.6], [-.24, 3.62], [-.4, 3.4]], -.44, .4));
    // Three swells painted across it from side to side, and rings, as a stone makes them in still water, for eyes.
    const swell = (y: number, high: number, amp: number): Flat[] => { const row = (up: number): Flat[] => count(13, i => { const x = (i / 6 - 1) * .64; return [x, y + up + Math.cos(i / 12 * Math.PI * 4) * amp]; }); return [...row(0), ...row(high).reverse()]; };
    cut('swells', 'mint', relief(swell(2.62, .09, .045), front - .05, front + .12), LOOSE); cut('swells b', 'teal', [relief(swell(2.44, .1, .045), front - .04, front + .16), band(3.24, .09, .82, .72)]); cut('swells c', 'trim', relief(swell(2.28, .08, .04), front - .03, front + .2), LOOSE);
    cut('brow', 'teal', plate([[0, 3.14], [.3, 3.3], [.62, 3.28], [.9, 3.1], [.86, 3.36], [.56, 3.5], [.24, 3.48], [0, 3.36], [-.24, 3.48], [-.56, 3.5], [-.86, 3.36], [-.9, 3.1], [-.62, 3.28], [-.3, 3.3]], front - .16, front + .1));
    cut('rings', 'mint', eyes(disc(.4, 3, .24, 12), front - .06, front + .1)); cut('rings b', 'navy', eyes(disc(.4, 3, .16, 10), front - .1, front), LOOSE); cut('rings c', 'mint', eyes(disc(.4, 3, .08, 8), front - .13, front), LOOSE); cut('drop', 'mint', relief([[0, 3.02], [.09, 2.84], [0, 2.77], [-.09, 2.84]], front - .08, front + .1), LOOSE);
  } else {
    rings(['mint', 'leaf', 'mint', 'leaf-dark'], 6, .84);
    // (four flippers, and the shell between them: a rim, plates round a middle one)
    const paddle = (x: number, y: number, a: number, l: number, w: number): Shape => plate(([[0, -.5], [.4, -.62], [.8, -.4], [1, .1], [.86, .42], [.45, .5], [0, .5]] as const).map(([u, v]) => { const [c, s] = [Math.cos(a * RAD), Math.sin(a * RAD)]; return [x + u * l * c - v * w * s, y + u * l * s + v * w * c] as Flat; }), -.68, -.5);
    cut('flippers', 'leaf', [paddle(.3, 1.72, 28, .98, .4), paddle(-.3, 1.72, 152, .98, -.4), paddle(.26, .98, -38, .72, .34), paddle(-.26, .98, 218, .72, -.34)]);
    const on = (s: Shape): Shape => stood(faced(s), [0, 1.34, -.46]); cut('shell', 'leaf-dark', on(wheel([[.74, 0], [.78, .16], [.68, .28]], 12))); cut('shell b', 'mint', on(wheel([[.66, .24], [.6, .36], [.1, .42]], 12, 15)));
    const plates = [on(wheel([[.24, .36], [.2, .5], [0, .53]], 6)), ...count(6, i => { const a = (i * 60 + 30) * RAD; return on(stood(wheel([[.19, .3], [.15, .43], [0, .455]], 5, i * 60 + 30), [Math.cos(a) * .42, 0, Math.sin(a) * .42])); })];
    cut('plates', 'leaf', plates); cut('bands', 'mint', band(2.44, .08, .76, .68));
    // Two cells of the honeycomb for eyes under one long brow, a chevron between them, and a second shell for a hat.
    cut('brow', 'leaf', plate([[0, 3.2], [.42, 3.36], [.86, 3.18], [.92, 3.36], [.44, 3.6], [0, 3.44], [-.44, 3.6], [-.92, 3.36], [-.86, 3.18], [-.42, 3.36]], front - .16, front + .1));
    cut('rings', 'mint', eyes(disc(.41, 3, .26, 6), front - .06, front + .1)); cut('rings b', 'leaf-dark', eyes(disc(.41, 3, .175, 6), front - .1, front), LOOSE); cut('rings c', 'mint', eyes(disc(.41, 3, .09, 6), front - .13, front), LOOSE);
    const chevron = (y: number, w: number): Shape => relief([[0, y - .1], [w, y + .12], [w, y + .22], [0, y], [-w, y + .22], [-w, y + .12]], front - .07, front + .12); cut('chevrons', 'mint', chevron(2.76, .3), LOOSE); cut('chevrons b', 'leaf', chevron(2.6, .46), LOOSE);
    cut('hat', 'leaf-dark', wheel([[.86, 3.5], [.98, 3.58], [.96, 3.7], [.8, 3.76]], 12)); cut('hat b', 'mint', wheel([[.84, 3.72], [.7, 4.02], [.4, 4.24], [0, 4.3]], 12, 15));
    cut('hat c', 'leaf', [stood(wheel([[.3, 0], [.24, .12], [0, .14]], 6), [0, 4.22, 0]), ...count(6, i => stood(wheel([[.24, 0], [.19, .1], [0, .12]], 5, 90), [Math.cos((i * 60 + 30) * RAD) * .62, 3.98, Math.sin((i * 60 + 30) * RAD) * .62], i * 60 - 60, 47))]);
  }
}

// ---- on the beach ----------------------------------------------------------------------------------------------------

/** The pattern on a shape drawn so many times smaller. */
const finer = (s: Shape, k: number): Shape => ({ ...s, uv: s.uv.map(([u, v]) => [u * k, v * k]) });
/** Shapes sorted by their paint. */
class Paints {
  private readonly lists = new Map<string, Shape[]>();
  lay(paint: string, ...shapes: Shape[]): void { const list = this.lists.get(paint); if (list) list.push(...shapes); else this.lists.set(paint, [...shapes]); }
  put(spot: Spot, name: string, o: PutOptions & { crease?: number } = {}, move: (s: Shape) => Shape = s => s): void { for (const [paint, list] of this.lists) spot.put(name, paint, list.map(move), o); }
}

export interface ParasolOptions { /** How far it reaches from its pole, and how high its tip is. */ radius?: number; height?: number; /** Degrees it leans over, to its right. */ lean?: number; colours?: readonly [string, string]; open?: boolean; /** What holds its foot: a heap of sand, or a block of stone. */ foot?: 'sand' | 'block'; seed?: number }
/** A parasol: panels of two colours in turn, a scalloped hem, a pole that leans. */
export function parasol(z: Zone, name: string, place: Place, o: ParasolOptions = {}): void {
  const { radius: r = 2.5, height: h = 4, lean = 10, colours = ['coral', 'white'], open = true, foot = 'sand', seed = 1 } = o, spot = new Spot(z, place, seed * 31), n = 8, canopy = new Paints(), tilt = (s: Shape): Shape => stood(s, [0, 0, 0], 0, 0, -lean);
  const at = (k: number, y: number, a: number): V => [Math.cos(a) * r * k, h + y * r, Math.sin(a) * r * k], TURN = Math.PI * 2 / n;
  if (open) for (let i = 0; i < n; i++) {
    const [a, b, c] = [i * TURN, (i + .5) * TURN, (i + 1) * TURN], row = (k: number, y: number, dip = 0, sink = 0): V[] => [at(k, y - sink, a), at(k * (1 - dip), y - sink, b), at(k, y - sink, c)];
    const rows = (sink: number): V[][] => [row(0, 0, 0, sink), row(.55, -.13, .02, sink), row(1, -.4, .06, sink)], hem: V[] = [at(1, -.47, a), at(.95, -.56, b), at(1, -.47, c)], out: V = [Math.cos(b), 1, Math.sin(b)];
    canopy.lay(colours[i % 2], skin([...rows(0), hem], { sheet: out }), skin([...rows(.02), hem], { sheet: [-out[0], -2, -out[2]] }));
  } else for (let i = 0; i < n; i++) canopy.lay(colours[i % 2], skin(([[.02, 0], [.09, -.3], [.12, -.9], [.07, -1.12]] as const).map(([k, y]) => [at(k, y, i * TURN), at(k * 1.5, y, (i + .5) * TURN), at(k, y, (i + 1) * TURN), [0, h + y * r, 0] as V]), { ends: 'both' }));
  canopy.put(spot, `${name} cloth`, { ...LOOSE, crease: 40 }, tilt);
  spot.put(`${name} pole`, 'white', tilt(limb([[0, -.4, 0], [0, h - .05, 0]], .06, 6))); spot.put(`${name} tip`, 'yellow', tilt(wheel([[0, h - .06], [.1, h + .02], [.08, h + .12], [0, h + .16]], 6)), LOOSE);
  if (foot === 'sand') spot.put(`${name} heap`, 'sand', wheel([[.72, -.06], [.42, .1], [.12, .24], [0, .25]], 9, 10), LOOSE); else spot.put(`${name} block`, 'lava-stone', wheel([[.5, 0], [.52, .16], [.42, .26], [0, .26]], 10));
}
/** A hat of thatch: courses of straw one over another, each with a ragged hem. (Its radius at the eaves, how high its tip stands over them.) */
function thatched(r: number, high: number, courses: number, seed: number, sides = 11): Shape[] {
  const rand = chance(seed);
  return count(courses, c => {
    const up = .08 + (courses - 1 - c) * .12, ring = (k: number, lift: number, rag = 0): V[] => count(sides * 2, i => { const a = (i / sides / 2 + c * .07) * Math.PI * 2, own = k + (i % 2 ? rag * (.5 + rand() * .7) : 0); return [Math.cos(a) * r * own, high * (1 - own) + up + lift, Math.sin(a) * r * own]; });
    const k0 = c / courses, k1 = (c + 1) / courses, hem = ring(k1, 0, .13);
    return skin([ring(Math.max(0, k0 - .06), .02), hem, hem.map((p): V => [p[0] * .97, p[1] - .1, p[2] * .97]), ring(k1 - .12, -.1)], { ends: c === courses - 1 ? 'last' : 'none' });
  });
}
/** A shade of thatch on a post, for a beach where a parasol would blow away. */
export function thatchShade(z: Zone, name: string, place: Place, o: { radius?: number; height?: number; seed?: number; table?: boolean } = {}): void {
  const { radius: r = 2.7, height: h = 3.3, seed = 1, table = true } = o, spot = new Spot(z, place, seed * 53);
  thatched(r, r * .56, 3, seed).forEach((s, i) => spot.put(`${name} roof${['', ' b', ' c'][i]}`, 'thatch', stood(s, [0, h, 0]), { ...LOOSE, crease: 20 }));
  spot.put(name, 'timber', [post(0, 0, -.3, h + r * .4, .15, .12, 7), ...count(4, i => { const a = (i * 90 + 45) * RAD, [x, zz] = [Math.cos(a), Math.sin(a)]; return beam([x * .1, h - .75, zz * .1], [x * r * .62, h + .12, zz * r * .62], .09, .12); })]);
  spot.put(`${name} ties`, 'cream', wheel([[.17, h - .9], [.2, h - .86], [.2, h - .66], [.17, h - .62]], 7), LOOSE);
  if (table) spot.put(`${name} table`, 'deck-pale', wheel([[.72, 1.16], [.78, 1.2], [.78, 1.3], [0, 1.3]], 12));
}

/** A lounger: a frame of boards with a striped cushion, its back propped up. It faces the way one looks who lies in it. */
export function lounger(z: Zone, name: string, place: Place, o: { stripes?: string; back?: number; frame?: string } = {}): void {
  const { stripes = 'awning-teal', back = 38, frame = 'deck-pale' } = o, spot = new Spot(z, place), c = Math.cos(back * RAD), s = Math.sin(back * RAD), hinge: Flat = [.5, .5], head: Flat = [hinge[0] + 1.25 * c, hinge[1] + 1.25 * s];
  spot.put(name, frame, [...both(beam([.52, .42, -1.62], [.52, .42, 1.2], .1, .17)), ...both(post(.52, -1.3, -.05, .36, .07, .07, 5)), ...both(post(.52, .9, -.05, .36, .07, .07, 5)), box([-.5, .5], [.35, .46], [-1.6, -1.48])]);
  spot.put(`${name} prop`, frame, both(beam([.4, .42, head[0] - .15], [.4, head[1] - .35, head[0] - .35], .07, .07)), LOOSE);
  const pad = ([[-1.55, .5], hinge, head] as const).map(([zz, y], i): V[] => { const [nz, ny] = i === 2 ? [-s, c] : i ? [-Math.sin(back / 2 * RAD), Math.cos(back / 2 * RAD)] : [0, 1]; return [[-.46, y, zz], [.46, y, zz], [.46, y + ny * .13, zz + nz * .13], [-.46, y + ny * .13, zz + nz * .13]]; });
  spot.put(`${name} cushion`, stripes, finer(skin(pad), 2.3)); spot.put(`${name} pillow`, 'white', stood(skin([oblong([-.36, .36], [-.18, .18], 0, .06), oblong([-.38, .38], [-.2, .2], .07), oblong([-.36, .36], [-.18, .18], .14, .06)]), [0, head[1] - .28 * s + .13 * c, head[0] - .28 * c - .13 * s], 0, -back), LOOSE);
}
/** A towel laid out, not quite flat, in one of the patterned paints ('awning-coral', 'sun', 'flower', 'teeth', 'lagoon'...). */
export function towel(z: Zone, name: string, place: Place, o: { paint?: string; seed?: number; size?: Flat; fine?: number } = {}): void {
  const { paint = 'awning-coral', seed = 1, size: [w, l] = [1.5, 3], fine = 2 } = o, spot = new Spot(z, place), rand = chance(seed + 3), n = 5;
  spot.put(name, paint, finer(skin(count(n + 1, i => { const zz = (i / n - .5) * l, y = .035 + rand() * .06, x = (rand() - .5) * .08; return [[-w / 2 + x, y, zz], [w / 2 + x, y + rand() * .03, zz], [w / 2 + x, -.02, zz], [-w / 2 + x, -.02, zz]] as V[]; })), fine), { ...LOOSE, shadow: false });
}
/** A beach ball in six colours' worth of gores. */
export function beachBall(z: Zone, name: string, place: Place, o: { radius?: number; seed?: number; colours?: readonly string[] } = {}): void {
  const { radius: r = .5, seed = 1, colours = ['coral', 'white', 'teal', 'white', 'yellow', 'white'] } = o, spot = new Spot(z, place), n = colours.length * 2, rows = 6, rand = chance(seed), way: [number, number, number] = [rand() * 360, 30 + rand() * 40, rand() * 60];
  const ball = new Paints(); colours.forEach((paint, g) => ball.lay(paint, skin(count(rows + 1, j => count(3, (k): V => { const a = (g * 2 + k) / n * Math.PI * 2, b = j / rows * Math.PI; return [Math.cos(a) * Math.sin(b) * r, Math.cos(b) * r, Math.sin(a) * Math.sin(b) * r]; })), { sheet: [Math.cos((g * 2 + 1) / n * Math.PI * 2), 0, Math.sin((g * 2 + 1) / n * Math.PI * 2)] })));
  ball.put(spot, name, { ...LOOSE, crease: 60 }, s => stood(s, [0, r, 0], ...way));
}
/** A cool box with a pale lid and a handle. */
export function coolBox(z: Zone, name: string, place: Place, o: { paint?: string; size?: number } = {}): void {
  const { paint = 'coral', size: s = 1 } = o, spot = new Spot(z, place), big = (x: Shape): Shape => scaled(x, [s, s, s]);
  spot.put(name, paint, big(box([-.56, .56], [0, .54], [-.36, .36], 0, .06))); spot.put(`${name} lid`, 'white', big(skin([oblong([-.6, .6], [-.4, .4], .54), oblong([-.6, .6], [-.4, .4], .66), oblong([-.6, .6], [-.4, .4], .72, .07)])));
  spot.put(`${name} handle`, 'navy', [big(limb([[.62, .46, 0], [.62, .8, .1], [.5, .9, .13], [-.5, .9, .13], [-.62, .8, .1], [-.62, .46, 0]], .035, 5)), big(box([-.09, .09], [.4, .56], [-.41, -.34]))], LOOSE);
}

// ---- surfboards ------------------------------------------------------------------------------------------------------

/** How a board is cut: long, wide, thick; half its width from tail to nose (as parts of its widest); its tail; how much its nose turns up; its fins as [from the middle, from the tail]. */
interface Cut { long: number; wide: number; thick: number; plan: readonly number[]; tail?: number; nose: number; fins: readonly Flat[]; wood?: boolean }
const CUTS: readonly Cut[] = [
  { long: 4.3, wide: .92, thick: .13, plan: [.52, .72, .88, .99, 1, .97, .86, .66, .34], nose: .2, fins: [[0, .3]] },               // a longboard
  { long: 2.95, wide: .9, thick: .13, plan: [.62, .8, .93, 1, .98, .92, .76, .5, .08], tail: .34, nose: .12, fins: [[.22, .42], [-.22, .42]] },    // a fish, its tail in two
  { long: 3.1, wide: .8, thick: .11, plan: [.4, .62, .84, .98, 1, .92, .7, .42, .03], nose: .22, fins: [[.2, .55], [-.2, .55], [0, .28]] },     // a shortboard
  { long: 4.6, wide: .8, thick: .12, plan: [.05, .36, .7, .94, 1, .9, .64, .36, .03], nose: .3, fins: [[0, .5]] },                  // a gun, for the big days
  { long: 3.4, wide: .92, thick: .14, plan: [.3, .68, .9, 1, 1, .98, .88, .66, .26], nose: .16, fins: [[.2, .5], [-.2, .5], [0, .3]] },        // an egg
  { long: 3.8, wide: .9, thick: .13, plan: [.44, .7, .88, .99, 1, .95, .8, .58, .2], nose: .2, fins: [[0, .32], [.22, .55], [-.22, .55]] },     // half way between
  { long: 2.1, wide: .86, thick: .08, plan: [.92, .97, 1, 1, .98, .96, .9, .74, .4], nose: .16, fins: [], wood: true },               // a paipo, ridden lying down
  { long: 3.5, wide: .74, thick: .06, plan: [.86, .92, .97, 1, .98, .95, .88, .72, .36], nose: .1, fins: [], wood: true },              // an alaia, a plain plank
];
/** What they are painted: the board, its second colour, its stripe. */
const SCHEMES: readonly (readonly [string, string, string])[] = [['cream', 'coral', 'navy'], ['teal', 'cream', 'yellow'], ['yellow', 'white', 'coral'], ['coral', 'cream', 'teal'], ['white', 'teal', 'coral'], ['mint', 'navy', 'cream'], ['timber', 'riser', 'cream'], ['navy', 'mint', 'yellow']];
/** A board lying with its deck up and its nose to the front, its middle at nothing, in paints: its colours lie across it in bands (with a point to them) or along it. */
function boardShape(kind: number, scheme: number, design: number): { paints: Paints; long: number } {
  const own = CUTS[kind % CUTS.length], [base, second, stripe] = SCHEMES[(own.wood ? 6 : scheme) % SCHEMES.length], { long, wide, thick, plan, tail = 0, nose } = own, paints = new Paints();
  // Its bands: [from, to] as parts of its length from the tail, and the paint of each; the rest is the board's own colour.
  const DESIGNS: readonly (readonly (readonly [number, number, string])[])[] = [[[.8, 1, second], [.74, .775, stripe]], [[0, .3, second], [.335, .37, stripe]], [[.44, .62, second], [.4, .425, stripe], [.635, .66, stripe]], [], [[0, .16, stripe], [.6, .64, second], [.67, .71, second], [.74, .78, second]]], bands = DESIGNS[design % 5], along = design % 5 === 3 || design % 5 === 0, point = design % 2 ? .3 : -.24;
  const cuts = [...new Set([0, .05, .14, .3, .5, .7, .86, .95, 1, ...bands.flatMap(b => [b[0], b[1]])])].sort((a, b) => a - b), across = along ? [-1, -.78, -.07, .07, .78, 1] : [-1, -.78, .78, 1], n = across.length + 2;
  const half = (t: number): number => { const s = t * (plan.length - 1), i = Math.min(plan.length - 2, Math.floor(s)); return lerp(plan[i], plan[i + 1], s - i) * wide / 2; };
  const ring = (t: number): V[] => {
    const w = half(t), y = nose * Math.max(0, t - .45) ** 2 * 3.2 + nose * .25 * Math.max(0, .3 - t) ** 2 * 6, th = thick / 2 * Math.min(1, .3 + 5 * Math.min(t + .04, 1.02 - t)), bend = Math.sin(clamp(t, 0, 1) * Math.PI) * point;
    const at = (x: number, up: number): V => [x * w, y + up * th, (.5 - t) * long + Math.abs(x) * w * bend - (t < .001 ? tail * Math.max(0, 1 - Math.abs(x) * 1.25) : 0)];
    return [...across.map((x, i) => at(x, i % (n - 3) ? 1 : 0)), at(.78, -1), at(-.78, -1)];
  };
  const rings = cuts.map(ring);
  for (let r = 0; r + 1 < rings.length; r++) {
    const t = (cuts[r] + cuts[r + 1]) / 2, band = bands.find(b => t > b[0] && t < b[1]), main = band ? band[2] : base;
    for (let k = 0; k < n; k++) { // (the middle strip of the deck is its stringer, or a stripe down it; its underside is one colour)
      const [a, b, c, d] = [rings[r][k], rings[r][(k + 1) % n], rings[r + 1][(k + 1) % n], rings[r + 1][k]], face: Shape = { at: [a, b, c, d], uv: [a, b, c, d].map((p): Flat => [p[0], p[2]]), tri: [0, 1, 2, 0, 2, 3] };
      paints.lay(k === 2 && along && !band ? stripe : main, face);
    }
  }
  for (const [end, r] of [[true, 0], [false, rings.length - 1]] as const) { const q = rings[r]; paints.lay(end && bands.some(b => b[0] === 0) ? bands.find(b => b[0] === 0)![2] : base, { at: [...q], uv: q.map((p): Flat => [p[0], p[1]]), tri: count(n - 2, i => end ? [0, i + 2, i + 1] : [0, i + 1, i + 2]).flat() }); }
  own.fins.forEach(([x, back]) => { const zz = long / 2 - back; paints.lay(stripe, fin([[zz - .2, -.04], [zz + .06, -.04], [zz + .16, -.34], [zz + .04, -.3]], x - .015, x + .015)); });
  return { paints, long };
}

export interface BoardOptions { /** 0 to 7: a longboard, a fish, a shortboard, a gun, an egg, a mini-mal, a paipo, an alaia. */ shape?: number; seed?: number; /** Lying on the ground, or stuck in the sand by its tail. */ stand?: 'lying' | 'upright' }
/** A surfboard, 2 to 4.6 metres long. */
export function surfboard(z: Zone, name: string, place: Place, o: BoardOptions = {}): void {
  const { seed = 1, shape = seed, stand = 'lying' } = o, { paints, long } = boardShape(shape, seed * 3 + shape, seed + shape), spot = new Spot(z, place), rand = chance(seed), turn = 180 + (rand() - .5) * 30, tip = 84 + rand() * 4;
  paints.put(spot, name, { ...LOOSE, crease: 40 }, stand === 'lying' ? s => stood(s, [0, CUTS[shape % 8].fins.length ? .38 : .08, 0], 0, 2, CUTS[shape % 8].fins.length ? 5 : 0) : s => stood(s, [0, long / 2 - .55, 0], turn, tip));
  if (stand === 'upright') spot.put(`${name} heap`, 'sand', wheel([[.6, -.06], [.34, .1], [.1, .2], [0, .21]], 8), LOOSE);
}
/** Boards leaning on a wall: the place is the foot of the wall, and faces away from it. `room` is how high the wall is. */
export function boardsLeaning(z: Zone, name: string, place: Place, o: { count?: number; seed?: number; room?: number; apart?: number } = {}): void {
  const { count: many = 3, seed = 1, room = 6, apart = 1.15 } = o, spot = new Spot(z, place), rand = chance(seed + 2), fits = CUTS.map((_, i) => i).filter(i => CUTS[i].long * .97 < room);
  for (let i = 0; i < many; i++) { const { paints, long } = boardShape(fits[(i * 3 + seed) % fits.length], i * 3 + seed, i + seed), a = 76 + rand() * 4, x = ((many - 1) / 2 - i) * apart + (rand() - .5) * .2, roll = (rand() - .5) * 6; paints.put(spot, `${name}${['', ' b'][i % 2]}`, { ...LOOSE, crease: 40 }, s => stood(s, [x, Math.sin(a * RAD) * long / 2 + .02, -Math.cos(a * RAD) * long / 2 - .16], 180, a, roll)); }
}
/** A rack of boards stood on their tails: two trestles, a bar to lean on with a peg between each and the next, a trough for their tails. */
export function boardRack(z: Zone, name: string, place: Place, o: { boards?: number; seed?: number; paint?: string } = {}): void {
  const { boards = 6, seed = 1, paint = 'timber' } = o, spot = new Spot(z, place), apart = 1.06, w = boards * apart / 2 + .15, rand = chance(seed + 9);
  spot.put(name, paint, [...both(beam([w, 0, .95], [w, 2.35, .18], .16, .16)), ...both(beam([w, 0, -.72], [w, 2.35, .26], .16, .16)), beam([-w - .3, 2.2, .06], [w + .3, 2.2, .06], .15, .15)]);
  spot.put(`${name} foot`, paint, [beam([-w, .1, -.72], [w, .1, -.72], .14, .2), beam([-w, .1, -.34], [w, .1, -.34], .14, .2), ...both(beam([w, .5, -.5], [w, .5, .8], .1, .14))]); spot.put(`${name} pegs`, 'cream', count(boards + 1, i => limb([[(i - boards / 2) * apart, 2.2, .1], [(i - boards / 2) * apart, 2.36, -.42]], .045, 5)), LOOSE);
  for (let i = 0; i < boards; i++) { const { paints, long } = boardShape((i * 3 + seed) % 6, i + seed * 2, i * 2 + seed), a = 77.5, x = (i - (boards - 1) / 2) * apart, roll = (rand() - .5) * 2; paints.put(spot, `${name} board${i % 2 ? ' b' : ''}`, { ...LOOSE, crease: 40 }, s => stood(s, [x, Math.sin(a * RAD) * long / 2 + .1, -.53 + Math.cos(a * RAD) * long / 2 - .02], 180, a, roll)); }
}

export interface BenchOptions { length?: number; /** Planks on two blocks of lava stone, or a surfboard that has become a seat. */ kind?: 'planks' | 'board'; paint?: string; /** Its long edges are ground on (they are). */ edge?: boolean }
/** A bench, .62 metres high and made to be ground on: its long edges carry a line. It faces across its length. */
export function bench(z: Zone, name: string, place: Place, o: BenchOptions = {}): void {
  const { length = 4.6, kind = 'planks', paint = kind === 'board' ? 'coral' : 'deck-pale', edge = true } = o, spot = new Spot(z, place), h = .62, l = length / 2;
  spot.put(`${name} blocks`, 'lava-stone', both(skin([oblong([l * .5, l * .74], [-.36, .36], -.05), oblong([l * .5, l * .74], [-.36, .36], h - .2), oblong([l * .47, l * .77], [-.42, .42], h - .14)], { ends: 'both' })), { crease: 8 });
  if (kind === 'planks') { spot.put(name, paint, [box([-l, l], [h - .14, h], [-.48, -.03]), box([-l, l], [h - .14, h], [.03, .48])]); spot.put(`${name} straps`, 'dark', both(box([l * .55, l * .69], [h - .18, h - .04], [-.5, .5])), LOOSE); }
  else {
    const half = (t: number): number => .5 * Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 3.4)), ring = (k: number, y: number): V[] => { const side = count(11, i => { const t = i / 10; return [lerp(-l, l, t), half(t) * k] as Flat; }); return [...side.map(([x, w]): V => [x * (.98 + .02 * k), y, -w]), ...side.slice(1, -1).reverse().map(([x, w]): V => [x * (.98 + .02 * k), y, w])]; };
    spot.put(name, paint, skin([ring(.86, h - .15), ring(1, h - .08), ring(.97, h)])); spot.put(`${name} stripe`, 'cream', box([-l * .96, l * .96], [h - .02, h + .018], [-.05, .05]), LOOSE); spot.put(`${name} bands`, 'navy', [box([l * .5, l * .56], [h - .02, h + .032], [-half(.77) * .97, half(.77) * .97]), box([l * .62, l * .68], [h - .02, h + .032], [-half(.83) * .97, half(.83) * .97])], LOOSE);
  }
  if (edge) { const w = kind === 'board' ? .44 : .47, e = kind === 'board' ? l * .72 : l; spot.edge([[-e, h, -w], [e, h, -w]]); spot.edge([[-e, h, w], [e, h, w]]); }
}

/** A beach shower: a round of stone to stand on, a post with an arm to each side, a shell at its head. */
export function shower(z: Zone, name: string, place: Place, o: { colours?: readonly [string, string] } = {}): void {
  const { colours: [main, second] = ['teal', 'coral'] } = o, spot = new Spot(z, place);
  spot.put(`${name} step`, 'trim', wheel([[1.6, -.05], [1.6, .1], [1.5, .15], [1.24, .15], [1.18, .1]], 16)); spot.put(`${name} step`, main, wheel([[1.2, .1], [1.17, .12], [0, .11]], 16)); // (low enough to be rolled over)
  spot.put(name, main, squared([[.05, .26, .26], [3.6, .2, .2]])); spot.put(`${name} bands`, 'white', [squared([[.62, .28, .28], [.74, .28, .28]]), squared([[3.2, .24, .24], [3.32, .24, .24]])]); spot.put(`${name} bands b`, second, squared([[.8, .27, .27], [1.12, .27, .27]]));
  spot.put(`${name} arms`, 'coping', both(limb([[.1, 3.42, 0], [.5, 3.66, 0], [.86, 3.62, 0], [.98, 3.4, 0]], .05, 6)), LOOSE); spot.put(`${name} roses`, 'coping', both(stood(wheel([[.22, 0], [.2, .06], [.06, .13], [0, .13]], 9), [1, 3.28, 0], 0, 0, 14)), LOOSE);
  spot.put(`${name} taps`, 'yellow', [stood(faced(wheel([[.12, 0], [.13, .06], [0, .08]], 6)), [0, 1.62, -.25]), ...both(stood(wheel([[.12, 0], [.13, .06], [0, .08]], 6), [.24, 1.62, 0], 0, 0, -90))], LOOSE);
  // (its shell: seven ribs that spread from its hinge)
  const lobe = (r: number): Flat[] => count(15, i => { const a = lerp(200, -20, i / 14) * RAD, out = r * (i % 2 ? 1 : .88); return [Math.cos(a) * out, 3.92 + Math.sin(a) * out]; });
  spot.put(`${name} shell`, 'white', plate([[-.2, 3.56], ...lobe(.62), [.2, 3.56]], -.1, .1)); spot.put(`${name} ribs`, second, count(5, i => { const a = lerp(158, 22, i / 4) * RAD; return beam([Math.cos(a) * .12, 3.76, 0], [Math.cos(a) * .52, 3.92 + Math.sin(a) * .5, 0], .27, .045); }), LOOSE);
}

/** Bins side by side in a frame of timber, a lid of its own colour on each. */
export function bins(z: Zone, name: string, place: Place, o: { colours?: readonly string[] } = {}): void {
  const { colours = ['coral', 'teal', 'yellow'] } = o, spot = new Spot(z, place), n = colours.length, w = n * 1.02 / 2;
  spot.put(name, 'timber', [box([-w - .12, w + .12], [0, .12], [-.5, .5]), ...[-1, 1].flatMap(s => [-1, 1].map(d => beam([s * (w + .05), .05, d * .43], [s * (w + .05), 1.05, d * .43], .12, .12))), beam([-w - .1, .98, .48], [w + .1, .98, .48], .08, .14), beam([-w - .1, .98, -.48], [w + .1, .98, -.48], .08, .14), beam([-w - .1, .5, -.48], [w + .1, .5, -.48], .06, .12)]);
  colours.forEach((paint, i) => { const x = (i - (n - 1) / 2) * 1.02, at = (s: Shape): Shape => stood(s, [x, 0, 0]); spot.put(`${name} bin${i}`, 'cream', at(wheel([[.35, .12], [.42, 1.16]], 10))); spot.put(`${name} bin${i}`, paint, at(wheel([[.45, 1.12], [.46, 1.24], [.36, 1.42], [.2, 1.5], [0, 1.5]], 10))); spot.put(`${name} mouth${i}`, 'dark', at(box([-.2, .2], [1.22, 1.34], [-.48, -.3])), LOOSE); });
}

/** A fishing net hung up to dry between poles, floats along its head. It faces across its length. */
export function fishingNet(z: Zone, name: string, place: Place, o: { length?: number; height?: number; seed?: number; paint?: string } = {}): void {
  const { length: l = 9, height: h = 3.6, seed = 1, paint = 'trim' } = o, spot = new Spot(z, place), rand = chance(seed + 6), bays = Math.max(1, Math.round(l / 3)), wide = l / bays, poles = count(bays + 1, (i): [V, V] => { const x = i * wide - l / 2; return [[x, -.3, .1], [x + (rand() - .5) * .3, h * (.96 + rand() * .1), (rand() - .5) * .3]]; });
  const strands: Shape[] = [], floats = new Paints(), colours = ['coral', 'yellow', 'white'];
  spot.put(name, 'timber', poles.map(([a, b]) => limb([a, b], i => i ? .085 : .11, 6)));
  for (let i = 0; i < bays; i++) {
    const [a, b] = [poles[i][1], poles[i + 1][1]], sag = .5 + rand() * .3, low = .35 + rand() * .3, head = (t: number): V => add(mix(a, b, t), UP, -.12 - 4 * sag * t * (1 - t)), at = (t: number, v: number): V => { const top = head(t); return [top[0], lerp(low + .5 * (2 * t - 1) ** 2, top[1], v), top[2] + Math.sin(t * Math.PI) * (1 - v) * .5]; };
    strands.push(limb(count(7, k => head(k / 6)), .035, 4), limb(count(6, k => at(k / 5, 0)), .03, 3));
    const n = 7, across = .62; for (const way of [1, -1]) for (let k = -Math.ceil(across * n); k < n; k++) { const u0 = way > 0 ? k / n : k / n + across, u1 = way > 0 ? k / n + across : k / n, [v0, v1] = [(0 - u0) / (u1 - u0), (1 - u0) / (u1 - u0)].sort((p, q) => p - q), from = Math.max(0, v0), to = Math.min(1, v1); if (to - from > .1) strands.push(limb(count(3, j => { const v = lerp(from, to, j / 2); return at(lerp(u0, u1, v), v); }), .018, 3, 0, { ends: 'none' })); }
    for (let k = 0; k < 4; k++) floats.lay(colours[(k + i) % 3], stood(wheel([[0, -.16], [.12, -.1], [.15, 0], [.12, .1], [0, .16]], 6), head((k + .7) / 4.4), 0, 0, 80));
  }
  spot.put(`${name} net`, paint, strands, LOOSE); floats.put(spot, `${name} floats`, LOOSE);
}

/** A camp on the beach some 7 metres across: a parasol over two loungers or two towels, a cool box, a ball, a board stood in the sand. */
export function beachCamp(z: Zone, name: string, place: Place, o: { seed?: number; kind?: 'loungers' | 'towels' } = {}): void {
  const { seed = 1, kind = seed % 2 ? 'loungers' : 'towels' } = o, spot = new Spot(z, place), face = place[3] ?? 180, rand = chance(seed + 77), there = (x: number, zz: number, turn: number): Place => [...spot.at([x, 0, zz]), face + turn] as unknown as Place, pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length) % list.length];
  const colours = pick([['coral', 'white'], ['teal', 'yellow'], ['navy', 'white'], ['yellow', 'coral'], ['white', 'teal']] as const), stripes = pick(['awning-teal', 'awning-coral', 'awning-navy', 'awning-yellow']), side = rand() < .5 ? 1 : -1;
  parasol(z, `${name} parasol`, there(0, .9, 0), { colours, seed: seed * 3 + 1, lean: 8 + rand() * 6 });
  if (kind === 'loungers') { lounger(z, `${name} lounger`, there(1.35, .1, -6 + rand() * 12), { stripes }); lounger(z, `${name} lounger`, there(-1.35, 0, -6 + rand() * 12), { stripes, back: 20 + rand() * 25 }); }
  else { const mats = ['awning-coral', 'sun', 'flower', 'lagoon', 'teeth', 'awning-navy'], first = Math.floor(rand() * mats.length); towel(z, `${name} towel`, there(1.2, -.2, 6 + rand() * 8), { paint: mats[first], seed }); towel(z, `${name} towel b`, there(-1.1, 0, -8 + rand() * 8), { paint: mats[(first + 2) % mats.length], seed: seed + 1 }); }
  coolBox(z, `${name} box`, there(side * .1, -.2, 160 + rand() * 40), { paint: pick(['coral', 'teal', 'navy']), size: .8 }); if (rand() < .75) beachBall(z, `${name} ball`, there(-side * 2.6, -1.6, 0), { seed }); if (rand() < .75) surfboard(z, `${name} board`, there(side * 3, 1.1, 0), { shape: Math.floor(rand() * 6), seed: seed + 2, stand: 'upright' });
}

// ---- buildings -------------------------------------------------------------------------------------------------------

/** A picture of the look's on the front of something: its middle, its width and its height. */
const picture = (spot: Spot, name: string, paint: string, [x, y, zz]: V, wide: number, high: number): void => spot.sheet(name, paint, [[x + wide / 2, y - high / 2, zz], [x - wide / 2, y - high / 2, zz], [x - wide / 2, y + high / 2, zz], [x + wide / 2, y + high / 2, zz]]);
/** A slope of thatch in courses with ragged hems. `at` gives its surface: u runs from one end of the ridge to the other (-1 to 1), v from the ridge (0) down to the eaves (1). (The backs of the courses, and the underside of the first, are never seen.) */
function thatchSlope(at: (u: number, v: number) => V, courses: number, steps: number, seed: number): Shape[] {
  const rand = chance(seed), rise = unit(sub(at(0, 0), at(0, 1)));
  return count(courses, c => {
    const lift = (courses - 1 - c) * .14, v0 = Math.max(0, c / courses - .06), v1 = (c + 1) / courses;
    return bare(skin(count(steps * 2 + 1, i => { const u = i / steps - 1, a = at(u, v0), b = at(u, v1 + (i % 2 ? .015 + rand() * .035 : -.012)); return [add(a, UP, lift + .05), add(b, UP, lift + .13), add(b, UP, lift - .1), add(a, UP, lift - .12)]; })), rise, ...(c ? [] : [[0, -1, 0] as V]));
  });
}
/** A stiff awning: striped panels from its upper edge to its lower one, a scalloped hem, seen from above and below. From x to x; its two edges as [z, y]. */
function awning(x: Flat, upper: Flat, lower: Flat, stripes: number, sag = .08): Shape {
  const wide = (x[1] - x[0]) / stripes, sheet = (k: number, sink: number): Shape => {
    const a = x[0] + k * wide, b = a + wide, row = (t: number, drop = 0, dip = 0): V[] => [a, (a + b) / 2, b].map((xx, i): V => [xx, lerp(upper[1], lower[1], t) - Math.sin(t * Math.PI) * sag - drop - (i === 1 ? dip : 0) - sink, lerp(upper[0], lower[0], t)]);
    return skin([row(0), row(.5), row(1), row(1, .2, .14)], { sheet: sink ? [0, -1, .2] : [0, 1, -.2], uv: () => [k % 2 ? .64 : 0, 0] });
  };
  const all = count(stripes, k => [sheet(k, 0), sheet(k, .03)]).flat(); return all.reduce((s, p) => ({ at: [...s.at, ...p.at], uv: [...s.uv, ...p.uv], tri: [...s.tri, ...p.tri.map(i => i + s.at.length)] }));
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

/** A stool at a counter. */
function stool(spot: Spot, name: string, at: V, seat = 'coral'): void {
  spot.put(`${name} stools`, 'timber', stood(wheel([[.25, 0], [.09, .16], [.08, .84]], 6), at)); spot.put(`${name} seats`, seat, stood(wheel([[.28, .82], [.33, .94], [0, .99]], 8), at));
}

export interface ClubOptions { seed?: number; /** What stands on its sign: a picture 6 metres by 1.5. */ sign?: string; /** The colours of its walls and of its awning. */ wall?: string; stripes?: string; /** Boards on its wall, lanterns on its eaves, plants at its corners. */ dressed?: boolean }
/** The surf club: a boarded house under a great saddle of thatch, 13 metres by 8 on a low deck of its own, with a counter that opens on a terrace, a striped awning, boards leaning on its wall and its name over the eaves. */
export function surfClub(z: Zone, name: string, place: Place, o: ClubOptions = {}): void {
  const { seed = 1, sign = 'sign-surf-club', wall = 'teal', stripes = 'awning-coral', dressed = true } = o, spot = new Spot(z, place), face = place[3] ?? 180, F = .2, put = (part: string, paint: string, shapes: Shape | (Shape | Shape[])[], o2?: PutOptions & { crease?: number }): void => spot.put(`${name} ${part}`, paint, shapes, o2);
  // The deck it stands on, low enough to roll up to; its back and sides are the edge of a footing of lava stone.
  put('deck', 'deck', { at: oblong([-6.5, 6.5], [-4.3, 3.9], F), uv: [[0, 0], [1, 0], [1, 1], [0, 1]], tri: [0, 2, 1, 0, 3, 2] }); put('footing', 'lava-stone', skin([oblong([-6.55, 6.55], [-4.35, 3.95], -.1, -.12), oblong([-6.55, 6.55], [-4.35, 3.95], F - .03)], { ends: 'last' }));
  // Its walls: boards painted to breast height, white over them, a rail along the joint, battens.
  const long = (x: Flat, zz: Flat, y0 = 0, y1 = 4.1): void => { put('wall', wall, box(x, [y0, 1.72], zz)); put('wall b', 'white', box([x[0] + .02, x[1] - .02], [1.7, y1], [zz[0] + .02, zz[1] - .02])); };
  long([-5.7, 5.7], [3.2, 3.42]); long([-5.7, -5.48], [-1.6, 3.2]); long([5.48, 5.7], [-1.6, 3.2]); long([-5.48, -4.5], [-1.6, -1.38]); long([2.3, 5.48], [-1.6, -1.38]);
  put('trim', 'trim', [box([-5.76, 5.76], [1.66, 1.8], [3.14, 3.48]), ...both(box([5.44, 5.76], [1.66, 1.8], [-1.6, 3.2])), box([2.34, 5.5], [1.66, 1.8], [-1.66, -1.36]), box([-5.5, -4.54], [1.66, 1.8], [-1.66, -1.36])], LOOSE);
  put('battens', wall, [...count(8, i => bare(box([-4.9 + i * 1.4 - .05, -4.9 + i * 1.4 + .05], [.2, 1.66], [3.42, 3.46]), UP, [0, -1, 0], [0, 0, -1])), ...count(3, i => both(bare(box([5.7, 5.74], [.2, 1.66], [-.5 + i * 1.3 - .05, -.5 + i * 1.3 + .05]), UP, [0, -1, 0], [-1, 0, 0])))], LOOSE);
  // The counter: a wave painted under it, a slab of timber on it, the shop behind.
  put('front', 'wave', finer(skin([oblong([-4.52, 2.32], [-1.62, -1.36], 0), oblong([-4.52, 2.32], [-1.62, -1.36], 1.72)], { uv: (r, k) => [k === 1 || k === 2 ? 6.84 : 0, r * 1.72] }), 1.35)); put('counter', 'timber', box([-4.75, 2.55], [1.72, 1.9], [-2.3, -1.15]));
  put('trim', 'trim', box([-4.52, 2.32], [3.72, 4.1], [-1.64, -1.36]), LOOSE); put('shelf', 'timber', [box([-4.6, 1.8], [2.5, 2.6], [2.6, 3.2]), box([-4.6, 1.8], [1.5, 1.6], [2.6, 3.2])], LOOSE);
  const goods = new Paints(), rand = chance(seed + 40); for (const y of [1.6, 2.6]) for (let x = -4.3; x < 1.6; x += .62 + rand() * .3) { const w = .2 + rand() * .22, h = .3 + rand() * .45; goods.lay(['coral', 'yellow', 'mint', 'white', 'navy'][Math.floor(rand() * 5)], box([x, x + w], [y, y + h], [2.7, 3.05])); } goods.put(spot, `${name} goods`, LOOSE);
  put('lamps', 'lamp', [-3, .8].map(x => stood(wheel([[.06, .3], [.22, .06], [.2, 0], [0, 0]], 8), [x, 3.2, .4])), LOOSE); put('lines', 'dark', [-3, .8].map(x => rope([x, 3.4, .4], [x, 5, .4], 0, .02)), LOOSE);
  // Its posts: logs at the corners of the terrace and of the house, a beam along the eaves.
  put('posts', 'timber', [...[-6.1, -2.1, 2.6, 6.1].map(x => post(x, -3.75, F - .1, 3.86, .2, .17, 7)), ...both(post(5.75, 3.45, 0, 4.3, .22, .19, 7)), ...both(post(5.75, -1.6, 0, 4.6, .22, .19, 7))]); put('beam', 'timber', [box([-7, 7], [3.78, 4.02], [-3.9, -3.62]), box([-7, 7], [4.1, 4.34], [3.2, 3.46]), ...both(beam([5.85, 4.16, -4.1], [5.85, 4.16, 3.7], .2, .22))]);
  // The roof: a saddle, its ridge higher at its ends, the eaves lifting a little with it.
  const roof = (side: number) => (u: number, v: number): V => [u * lerp(7.7, 7.05, v), lerp(6.5 + 1.55 * u * u, 3.98 + .3 * u * u, v) - Math.sin(v * Math.PI) * .32, side * v * 4.75];
  [-1, 1].forEach((side, i) => thatchSlope(roof(side), 3, 9, seed * 5 + i).forEach((s, c) => put(`roof${['', ' b', ' c'][c]}`, 'thatch', s, { ...LOOSE, crease: 20 })));
  const ridge = count(9, i => add(roof(1)(i / 4 - 1, 0), UP, .42)); put('ridge', 'mat', limb(ridge, .3, 7), LOOSE); put('ridge ties', 'navy', [1, 3, 5, 7].map(i => { const way = unit(sub(ridge[i + 1], ridge[i - 1])); return limb([add(ridge[i], way, -.16), add(ridge[i], way, .16)], .335, 7); }), LOOSE);
  // Its gables: the boards along the edge of the thatch, crossed like horns over the ridge, and a sun coming up in each.
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) { const edge = count(6, i => add(roof(side)(end * 1.01, 1.03 - i * .235), UP, .16)); put('horns', 'coral', skin(edge.map(p => [[p[0] - .07, p[1] - .22, p[2]], [p[0] + .07, p[1] - .22, p[2]], [p[0] + .07, p[1] + .22, p[2]], [p[0] - .07, p[1] + .22, p[2]]] as V[])), LOOSE); }
    const top = count(9, i => { const v = Math.abs(i - 4) / 4 * .69, q = roof(i < 4 ? -1 : 1)(end * .77, v); return [q[2], q[1] - .06] as Flat; }), gable = (x: number): V[] => [[x, 4.05, -3.28], ...top.map(([zz, y]): V => [x, Math.max(4.06, y), zz]), [x, 4.05, 3.28]];
    const sun = skin([gable(end * 5.62), gable(end * 5.42)]); put('gable', 'sun', { ...sun, uv: sun.at.map((p): Flat => [p[2] / 2.35 + 1.28, (p[1] - 4.1) / 2.35 + 1.28]) }, LOOSE);
  }
  put('screen', 'mat', skin([-1.56, -1.44].map(zz => [[-5.5, 4.08, zz], ...count(9, (i): V => { const q = roof(-1)((i / 4 - 1) * .74, .32); return [q[0], q[1] - .02, zz]; }), [5.5, 4.08, zz]])), LOOSE);
  // The awning on its two props, and the name over it.
  put('awning', stripes, awning([-5.2, 3.2], [-4.55, 3.86], [-6.3, 3.12], 14), { ...LOOSE, crease: 40 }); put('props', 'bamboo', [-5, 3].map(x => limb([[x, 2.3, -3.8], [x, 3.12, -6.24]], .05, 5)), LOOSE); put('props', 'bamboo', limb([[-5.3, 3.08, -6.26], [3.3, 3.08, -6.26]], .055, 6), LOOSE);
  put('sign', 'timber', [box([-3.35, 3.35], [4.52, 6.42], [-4.92, -4.78]), ...both(beam([2.4, 4.1, -4.4], [2.4, 6.1, -4.72], .14, .14)), ...both(beam([2.4, 5.9, -4.8], [2.4, 5.4, -2.4], .1, .1))], LOOSE); put('trim', 'trim', plate([[-3.2, 4.66], [3.2, 4.66], [3.2, 6.28], [-3.2, 6.28]], -4.95, -4.9), LOOSE); picture(spot, `${name} picture`, sign, [0, 5.47, -4.975], 6, 1.5);
  shutter(spot, name, [.9, 2.75, -5.7], 1.7, 1.2, 'coral', 90); shutter(spot, name, [-.9, 2.75, -5.7], 1.7, 1.2, 'coral', -90); shutter(spot, name, [-2.6, 2.75, -3.42], 1.7, 1.2, 'coral', 180);
  put('door', 'timber', box([-3.4, -1.9], [.2, 3.2], [3.3, 3.5]), LOOSE); put('trim', 'trim', [box([-3.54, -3.4], [.2, 3.34], [3.3, 3.53]), box([-1.9, -1.76], [.2, 3.34], [3.3, 3.53]), box([-3.4, -1.9], [3.2, 3.34], [3.3, 3.53])], LOOSE); put('knob', 'yellow', stood(wheel([[0, -.07], [.07, 0], [0, .07]], 6), [-2.1, 1.6, 3.55]), LOOSE);
  spot.body(`${name} body`, [fin([[-4.7, 3.7], [0, 6.6], [4.7, 3.7]], -7.2, 7.2)]);
  if (!dressed) return;
  for (const x of [-3.6, -2, -.4, 1.2]) stool(spot, name, [x, F, -2.9]);
  const by = (x: number, y: number, zz: number, turn = 0): Place => [...spot.at([x, y, zz]), face + turn] as unknown as Place;
  boardsLeaning(z, `${name} boards`, by(4.1, F, -1.62), { count: 3, seed: seed + 1, room: 3.9, apart: .98 }); boardsLeaning(z, `${name} boards`, by(4.7, 0, 3.6, 180), { count: 2, seed: seed + 4, room: 4 });
  lanterns(z, `${name} lanterns`, [spot.at([-6.1, 3.7, -4.1]), spot.at([-2.1, 3.7, -4.1]), spot.at([2.6, 3.7, -4.1]), spot.at([6.1, 3.7, -4.1])], { each: 2.1, sag: .4, seed, size: .8 }); lifeRing(spot, `${name} ring`, [-5, 2.9, -1.68], .4);
  for (const [x, zz, kind, k] of [[-6.9, -4.6, 'broadleaf', 1.1], [-7.4, -3.6, 'flowers', 1.1], [6.95, -4.4, 'fern', 1.1], [7.2, -2.6, 'broadleaf', 1.2], [-7.1, 2.6, 'broadleaf', 1.3], [6.9, 3.6, 'fern', 1.2]] as const) z.plant(kind, spot.at([x, 0, zz]), k);
}

/** The snack kiosk: eight-sided, woven walls between posts of bamboo, a counter, a striped skirt, a sign, and on its roof half a coconut with a straw in it. Five metres across, eight tall. */
export function snackKiosk(z: Zone, name: string, place: Place, o: { seed?: number; sign?: string; stripes?: string; stools?: boolean } = {}): void {
  const { seed = 1, sign = 'sign-shack', stripes = 'awning-teal', stools = true } = o, spot = new Spot(z, place), F = .18, T = 22.5, put = (part: string, paint: string, shapes: Shape | (Shape | Shape[])[], o2?: PutOptions & { crease?: number }): void => spot.put(`${name} ${part}`, paint, shapes, o2);
  const corner = (k: number, r: number, y: number): V => [Math.cos((k * 45 + T) * RAD) * r, y, Math.sin((k * 45 + T) * RAD) * r], along = (k: number, t: number, r: number, y: number): V => mix(corner(k, r, y), corner(k + 1, r, y), t);
  put('step', 'lava-stone', wheel([[2.75, -.05], [2.75, F - .06], [2.68, F], [0, F]], 8, T)); put('wall', 'mat', finer(skin([.1, 1.66].map(y => count(8, k => corner(k, 2.02, y))), { ends: 'none', round: 12.8 }), 2)); put('posts', 'bamboo', count(8, k => limb([corner(k, 2.1, 0), corner(k, 2.1, 3.62)], .085, 6)));
  put('counter', 'timber', skin([[2.1, .1], [2.1, .34], [1.9, .34]].map(([r, y]) => count(8, k => corner(k, r, y))), { ends: 'none' })); put('counter', 'timber', wheel([[2, 1.64], [2.5, 1.64], [2.5, 1.8], [0, 1.8]], 8, T)); put('head', 'trim', wheel([[2.2, 3.4], [2.24, 3.74], [0, 3.74]], 8, T), LOOSE);
  // (of its eight sides the three at its back are closed; a cupboard stands against them, a lamp hangs in the middle)
  put('back', 'coral', [0, 1, 2].map(k => skin([[2.06, 1.8], [2.06, 3.42]].map(([r, y]) => [corner(k, r, y), corner(k + 1, r, y), corner(k + 1, r - .1, y), corner(k, r - .1, y)])))); put('shelf', 'white', box([-1.1, 1.1], [1.8, 3], [1.1, 1.7])); put('shelf b', 'navy', [box([-1, -.06], [1.9, 2.9], [1.07, 1.12]), box([.06, 1], [1.9, 2.9], [1.07, 1.12])], LOOSE);
  put('lamp', 'lamp', stood(wheel([[.08, .26], [.24, .06], [.22, 0], [0, 0]], 8), [0, 2.95, -.2]), LOOSE);
  const cups = new Paints(); [[-1.2, -1.6, 0], [-.62, -1.95, 1], [1.35, -1.5, 2]].forEach(([x, zz, k]) => { const at = (q: Shape): Shape => stood(q, [x, 1.8, zz]); cups.lay('timber', at(wheel([[.09, 0], [.18, .1], [.2, .22]], 8))); cups.lay('white', at(wheel([[.2, .2], [.2, .25], [0, .23]], 8))); cups.lay(['coral', 'yellow', 'teal'][k], at(limb([[.02, .2, 0], [.1, .62, .04]], .022, 4))); }); cups.put(spot, `${name} cups`, LOOSE);
  // The skirt: two stripes to a side, a point to each.
  const strip = (k: number, half: number, sink: number): Shape => { const row = (r: number, y: number, dip = 0): V[] => [0, .5, 1].map(t => add(along(k, (half + t) / 2, r, y - sink), UP, t === .5 ? -dip : 0)); return skin([row(2.22, 3.62), row(3.4, 3.06), row(3.44, 2.84, .14)], { sheet: sink ? add([0, -1, 0], along(k, .5, .2, 0), -1) : add(UP, along(k, .5, .3, 0)), uv: () => [half ? .64 : 0, 0] }); };
  put('skirt', stripes, count(8, k => [strip(k, 0, 0), strip(k, 0, .03), strip(k, 1, 0), strip(k, 1, .03)]).flat(), { ...LOOSE, crease: 40 });
  thatched(2.5, 1, 2, seed, 8).forEach((s, i) => put(`roof${i ? ' b' : ''}`, 'thatch', stood(s, [0, 3.7, 0]), { crease: 20 }));
  // The coconut: husk, flesh, what is in it, a straw in stripes, a parasol for its size.
  const nut = (s: Shape): Shape => stood(scaled(s, [1.28, 1.28, 1.28]), [0, 4.44, .15], 0, 12, 5), drink = new Paints(); drink.lay('husk', wheel([[.3, 0], [.86, .3], [1.18, .82], [1.22, 1.14]], 12)); drink.lay('white', wheel([[1.22, 1.12], [1.22, 1.24], [1.0, 1.24], [.96, 1.12]], 12)); drink.lay('mint', wheel([[1, 1.13], [.98, 1.17], [0, 1.17]], 12));
  const straw: V[] = [[.3, 1.1, .1], [.42, 1.6, .16], [.54, 2.1, .22], [.66, 2.6, .28], [1.06, 2.84, .3]]; for (let i = 0; i < 4; i++) drink.lay(i % 2 ? 'white' : 'coral', limb([straw[i], straw[i + 1]], .12, 6));
  const shade = (s: Shape): Shape => stood(s, [-.42, 1.1, -.2], 0, -8, 16); drink.lay('white', shade(limb([[0, 0, 0], [0, 1.5, 0]], .035, 4))); for (let i = 0; i < 8; i++) { const [a, b] = [i, i + 1].map(k => [Math.cos(k * 45 * RAD) * .72, 1.12, Math.sin(k * 45 * RAD) * .72] as V), tip: V = [0, 1.46, 0]; drink.lay(i % 2 ? 'yellow' : 'coral', shade({ at: [tip, a, b, tip, b, a], uv: count(6, () => [0, 0] as Flat), tri: [0, 2, 1, 3, 5, 4] })); }
  drink.put(spot, `${name} coconut`, LOOSE, nut);
  put('sign', 'timber', [box([-2, 2], [3.34, 4.48], [-3.08, -2.96]), ...both(beam([1.55, 3.08, -3], [1.55, 3.5, -3], .1, .1)), ...both(beam([1.5, 4.2, -2.98], [1.5, 4.1, -1.2], .08, .08))], LOOSE); picture(spot, `${name} picture`, sign, [0, 3.91, -3.105], 3.6, .9);
  if (stools) for (const [x, zz] of [[-.9, -3.1], [.9, -3.1], [2.75, -1.5]]) stool(spot, name, [x, 0, zz], 'yellow');
  spot.body(`${name} body`, wheel([[2.2, 3.4], [2.6, 3.7], [1.4, 4.4], [1.4, 5.9], [0, 5.9]], 8, T));
}

export interface TowerOptions { /** The height of its platform. */ height?: number; /** How wide its ramp is; without one a ladder goes up to it. */ ramp?: number | false; colours?: { wall?: string; band?: string; roof?: string; shutter?: string }; flag?: string }
/** A lifeguard's tower: a hut on a platform on four raked legs that looks out over the water, a flag, a rescue board, a ring. A ramp comes up to its back: it is ridden down from (its top is level with the platform, its foot runs out on the ground). */
export function lifeguardTower(z: Zone, name: string, place: Place, o: TowerOptions = {}): void {
  const { height: H = 3.2, ramp: wide = 2.8, colours = {}, flag = 'flag-rays' } = o, { wall = 'white', band = 'coral', roof = 'coral', shutter: blind = 'teal' } = colours, spot = new Spot(z, place), put = (part: string, paint: string, shapes: Shape | (Shape | Shape[])[], o2?: PutOptions & { crease?: number }): void => spot.put(`${name} ${part}`, paint, shapes, o2);
  const back = 3.7, leg = (i: number, y: number): V => { const t = y / H, [x, zz] = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)[i]; return [x * lerp(2.5, 1.95, t), y, zz < 0 ? lerp(-2.4, -1.9, t) : lerp(3.4, 2.9, t)]; };
  put('legs', 'timber', count(4, i => beam(leg(i, -.3), leg(i, H - .16), .28, .28))); const aft: V = [0, 0, .06];
  put('braces', 'timber', ([[0, 1], [1, 2], [3, 0]] as const).flatMap(([a, b]) => [beam(leg(a, .5), leg(b, H - .6), .09, .18), beam(add(leg(b, .5), aft), add(leg(a, H - .6), aft), .09, .18)]));
  put('deck', 'deck', { at: oblong([-2.4, 2.4], [-2.4, back], H), uv: [[0, 0], [1, 0], [1, 1], [0, 1]], tri: [0, 2, 1, 0, 3, 2] }); put('edge', 'trim', skin([oblong([-2.36, 2.36], [-2.36, back], H - .2), oblong([-2.4, 2.4], [-2.4, back], H - .2), oblong([-2.4, 2.4], [-2.4, back], H - .001)], { ends: 'first' })); put('joists', 'timber', [-1.7, .2, 1.9].map(zz => beam([-2.5, H - .3, zz], [2.5, H - .3, zz], .2, .2)));
  // The hut: a band round its waist, a wide window over the water and one to each side, a roof with a rim.
  const [w, z0, z1] = [1.45, -1.55, 1.1], mid = (z0 + z1) / 2; put('hut', wall, box([-w, w], [H - .02, H + 2.8], [z0, z1])); put('band', band, skin([oblong([-w - .05, w + .05], [z0 - .05, z1 + .05], H + .72), oblong([-w - .05, w + .05], [z0 - .05, z1 + .05], H + 1.12)]));
  put('roof', roof, skin([oblong([-w - .62, w + .62], [z0 - .72, z1 + .55], H + 2.98), oblong([-w + .75, w - .75], [z0 + 1.1, z1 - 1.1], H + 4)], { ends: 'both' }), { crease: 8 }); put('rim', 'trim', box([-w - .66, w + .66], [H + 2.78, H + 2.98], [z0 - .76, z1 + .59])); put('knob', 'yellow', stood(wheel([[.12, 0], [.18, .14], [0, .34]], 7), [0, H + 3.96, mid]), LOOSE);
  const middle = new Spot(z, [...spot.at([0, 0, mid]), place[3] ?? 180] as unknown as Place); shutter(spot, name, [0, H + 1.85, z0], 2, 1.05, blind); shutter(middle, name, [0, H + 1.85, -w], 1.3, 1.05, blind, 90); shutter(middle, name, [0, H + 1.85, -w], 1.3, 1.05, blind, -90);
  put('door', blind, box([-.55, .55], [H, H + 2.3], [z1 - .1, z1 + .08]), LOOSE); put('door b', 'trim', [...both(box([.55, .67], [H, H + 2.42], [z1 - .1, z1 + .11])), box([-.55, .55], [H + 2.3, H + 2.42], [z1 - .1, z1 + .11])], LOOSE);
  // Its railing: open at the back where the ramp comes in. (What is felt of it is a plain fence.)
  const gap = wide ? wide / 2 + .06 : .7, e = back - .1, line: V[] = [[-gap, H, e], [-2.3, H, e], [-2.3, H, -2.3], [2.3, H, -2.3], [2.3, H, e], [gap, H, e]], posts: V[] = [...line, [-2.3, H, .7], [2.3, H, .7], [-.8, H, -2.3], [.8, H, -2.3]], fence = (y: number): V[] => [[-2.34, y, e], [-2.28, y, e], [-2.28, y, -2.34], [2.28, y, -2.34], [2.28, y, e], [2.34, y, e], [2.34, y, -2.4], [-2.34, y, -2.4]];
  put('rails', 'white', [...[1.12, .6].map(y => limb(line.map(p => add(p, UP, y)), .05, 5)), ...posts.map(p => limb([add(p, UP, -.1), add(p, UP, 1.16)], .055, 5))], LOOSE); put('fence', 'white', skin([fence(H + .02), fence(H + 1.14)]), { visible: false });
  lifeRing(spot, `${name} ring`, [1.1, H + .72, -2.44], .4); const { paints } = boardShape(0, 2, 2); paints.put(spot, `${name} board`, { ...LOOSE, crease: 40 }, s => stood(stood(s, [0, 0, 0], 0, 0, -90), [2.52, H + .62, .7], 0));
  put('mast', 'white', limb([[-1.75, H - .1, 1.7], [-1.75, H + 6.2, 1.7]], .06, 6), LOOSE); put('mast', 'yellow', stood(wheel([[.1, 0], [.12, .1], [0, .22]], 6), [-1.75, H + 6.15, 1.7]), LOOSE); spot.sheet(`${name} flag`, flag, [[-1.8, H + 4.7, 1.7], [-4.4, H + 4.7, 1.7], [-4.4, H + 6.05, 1.7], [-1.8, H + 6.05, 1.7]]);
  if (!wide) return jettyLadder(z, `${name} ladder`, [...spot.at([0, H, back]), (place[3] ?? 180) + 180] as unknown as Place, { down: H });
  // The ramp: it rounds over from the platform, runs down at 24 degrees and rounds out on the ground.
  const cut = section(H, 5, 2.4, 24), n = 14, half = wide / 2, rows = count(n + 1, i => { const { x, y } = cut.at(cut.length * (1 - i / n)); return [back + cut.run - x, i === n ? .012 : y] as Flat; }), slab = (x0: number, x1: number, a: number, b: number): Shape => skin(rows.map(([zz, y]) => [[x0, y - a, zz], [x1, y - a, zz], [x1, y - b, zz], [x0, y - b, zz]] as V[]));
  put('ramp', 'deck', slab(-half, half, 0, .12), { crease: 40 }); put('strings', 'timber', both(beam([half - .1, rows[3][1] - .34, rows[3][0]], [half - .1, rows[n - 4][1] - .3, rows[n - 4][0]], .14, .3))); put('strings', 'trim', both(slab(half, half + .07, .012, .3)), { ...LOOSE, crease: 40 });
  for (const t of [.3, .62]) { const [zz, y] = rows[Math.round(n * t)]; put('props', 'timber', [...both(beam([half - .1, -.2, zz], [half - .1, y - .3, zz], .2, .2)), beam([-half - .1, y - .42, zz], [half + .1, y - .42, zz], .16, .2)]); }
}

// ---- boats -----------------------------------------------------------------------------------------------------------

export interface VakaOptions {
  /** How far its yard and boom are swung out from its keel (degrees), or no mast and no sail at all. */
  sail?: number | false;
  /** The gores of its sail, from its yard to its boom. */
  gores?: readonly string[];
  /** What its half-pipe is painted, and the band under its lips. */
  ride?: { wall?: string; band?: string; floor?: string };
}
/** What a builder needs of it, in the level: its two grind lines from tip to tip, the middles of its two mouths (bow, stern) and the way it faces. */
export interface Vaka { lips: readonly [Curve, Curve]; mouths: readonly [Point, Point]; way: V }
/** THE VAKA: a voyaging canoe, two slim hulls with a half-pipe slung between them: 20 metres of hull, 25 from carving to
 * carving, 9 wide, its yard 16.4 high. It sails the way it faces.
 *
 * The pipe is 5.5 metres wide between its lips, 14 long and 1.8 deep in the middle (2.3 at its ends), open at bow and stern:
 * one rolls in between the prows. The inner gunwales are its copings, and spars take them on past both prows, 24 metres in
 * all: keep some 12 metres of ground open beyond them. The hulls beside the pipe are decked, up to 1.7 metres wide. Its
 * place is the middle of it, on the ground one rolls in from. Mast and sail stand clear of the pipe. */
export function vaka(z: Zone, name: string, place: Place, o: VakaOptions = {}): Vaka {
  const { sail = 48, gores = ['coral', 'cream', 'yellow', 'cream', 'teal', 'cream', 'coral'], ride = {} } = o, { wall = 'mat', band = 'band', floor = 'deck-pale' } = ride, spot = new Spot(z, place), put = (part: string, paint: string, shapes: Shape | (Shape | Shape[])[], o2?: PutOptions & { crease?: number }): void => spot.put(part ? `${name} ${part}` : name, paint, shapes, o2);
  const END = 9.9, X = 3.6, half = (zz: number): number => .2 + .67 * Math.max(0, 1 - (Math.abs(zz) / END) ** 2.4) ** .8, sheer = (zz: number): number => { const a = Math.abs(zz); return 1.95 + .5 * (a / 7.4) ** 2.5 + (zz < 0 ? .75 : .95) * Math.max(0, (a - 6.6) / 3.3) ** 2; };
  const ground = (zz: number): number => lerp(.12, -.12, smooth((Math.abs(zz) - 6.8) / 3)), foot = (zz: number): number => lerp(.94 * Math.min(2.3, sheer(zz) - ground(zz)), .2, smooth((Math.abs(zz) - 6.1) / 3.4));
  const at = [-END, -9.18, -8.46, -7.74, -7.02, -6.7, -5.8, -4.9, -4, -2.7, -1.35, 0, 1.35, 2.7, 4, 4.9, 5.8, 6.7, 7.02, 7.74, 8.46, 9.18, END], LAST = at.length - 1;

  // The pipe: a wall under each inner gunwale, in one body with its floor; the wall draws up to a plain ship's side at its ends.
  const ROWS = 9, BAND = .55, rows = at.map(zz => { const cut = section(sheer(zz) - ground(zz), foot(zz), 0, 90); return count(ROWS + 2, r => { const l = r === ROWS + 1 ? cut.length : (cut.length - BAND) * r / ROWS, q = cut.at(l); return { x: X - half(zz) - (cut.run - q.x), y: ground(zz) + q.y, l }; }); });
  const face = (from: number, to: number, side: number, first: number, last: number): Shape => skin(at.slice(first, last + 1).map((zz, i) => rows[first + i].slice(from, to + 1).map((p): V => [side * p.x, p.y, zz])), { sheet: [-side, 1, 0], uv: (i, k) => [at[first + i], from === ROWS ? (k ? .6 : 0) : rows[first + i][from + k].l] });
  const under = (first: number, last: number): Shape => skin(at.slice(first, last + 1).map((zz, i) => [-1, 0, 1].map((k): V => [k * rows[first + i][0].x, ground(zz), zz])), { sheet: UP }), RIDE = { vert: true, crease: 50 } as const;
  // (woven from the fifth station to the fifth from the end, and bound there; beyond, its walls are the hulls' own planks)
  put('', wall, [1, -1].map(side => finer(face(0, ROWS, side, 5, LAST - 5), wall === 'mat' ? 1.6 : 1)), RIDE); put('', band, [1, -1].map(side => face(ROWS, ROWS + 1, side, 0, LAST)), RIDE); put('', 'timber', [1, -1].flatMap(side => [face(0, ROWS, side, 0, 4), face(0, ROWS, side, LAST - 4, LAST)]), RIDE);
  put('', 'trim', [4, LAST - 5].flatMap(i => [under(i, i + 1), ...[1, -1].map(side => face(0, ROWS, side, i, i + 1))]), RIDE); put('', floor, [under(0, 4), under(5, LAST - 5), under(LAST - 4, LAST)], RIDE);
  // Its copings lie on the inner gunwales. At the pipe's mouths a spar takes each of them on, inside the stem and out past it: a grind ends in the air, and not against the stem.
  const lip = (side: number): V[] => at.filter(zz => Math.abs(zz) < 7.5).map(zz => [side * (X - half(zz)), sheer(zz), zz]), boom = (side: number, way: number): V[] => [[2.96, .12, 7.8], [2.87, .24, 9.2], [2.76, .31, 10.7], [2.63, .34, 12.2]].map(([x, y, a]): V => [side * x, sheer(7.02) + y, way * a]);
  const lips = [-1, 1].map(side => spot.line([...boom(side, -1).reverse(), ...lip(side), ...boom(side, 1)])) as unknown as readonly [Curve, Curve];
  z.coping(lips[0], 'left', { name: `${name} coping`, bare: true }); z.coping(lips[1], 'right', { name: `${name} coping`, bare: true }); put('coping', 'coping', both(limb(lip(1), .085, 6)), LOOSE);
  for (const side of [1, -1]) for (const way of [1, -1]) {
    const [root, near, mid, far, end] = [lip(side)[way > 0 ? lip(side).length - 2 : 1], ...boom(side, way)].map(p => add(p, UP, -.03)), back = mix(far, end, .6), stay = mix(mid, far, .72);
    put('spars', 'timber', [limb([root, near, mid, back], i => .15 - i * .01, 6), bare(beam(add(stay, [-side * .16, -.2, 0]), [side * 3.5, stay[1] - .2, stay[2]], .2, .17), [side, 0, 0])], LOOSE); put('strake', 'coral', limb([back, end, add(end, [0, .02, way * .14])], i => [.14, .13, .06][i], 6), LOOSE);
    put('ties', 'cream', ([[root, near, .4], [mid, far, .72]] as const).map(([p, q, t]) => { const c = mix(p, q, t), d = unit(sub(q, p)); return limb([add(c, d, -.13), add(c, d, .13)], .19, 6); }), LOOSE);
  }

  // The hulls: planks below, a row of teeth, a painted strake above; decked over from gunwale to gunwale.
  const KEEL = -.3, line = (k: number, side: number): V[] => at.map(zz => { const w = half(zz), top = sheer(zz), out = X + w, h = top - KEEL, p: Flat = [[out + .015, top - .1], [out + .05, top - .5], [out + .03, top - .5 - Math.min(.6, h * .22)], [X + w * .8, KEEL + h * .3], [X + w * .34, KEEL]][k] as unknown as Flat; return [side * p[0], p[1], zz]; });
  const strake = (a: number, side: number, uv?: SkinOptions['uv']): Shape => { const [p, q] = [line(a, side), line(a + 1, side)]; return skin(p.map((v, i) => [v, q[i]]), { sheet: [side, 0, 0], uv }); };
  for (const side of [1, -1]) {
    put('strake', 'coral', strake(0, side), { crease: 50 }); put('hull', 'band', strake(1, side, (i, k) => [at[i], k ? .6 : 0]), { crease: 50 }); put('hull', 'timber', strake(2, side), { crease: 50 }); put('hull', 'navy', strake(3, side), { crease: 50 });
    // (its deck: a cream gunwale to each side, planks between; its inner edge is the pipe's lip)
    const over = (a: number, b: number, up = 0): Shape => skin(at.map(zz => { const w = half(zz), k = (t: number): V => [side * (X + lerp(-w, w + .05, t)), sheer(zz) + up, zz]; return [k(a), k(b)]; }), { sheet: UP });
    put('gunwale', 'trim', [over(0, .2), over(.8, 1), skin(at.map(zz => { const x = side * (X + half(zz) + .05), y = sheer(zz); return [[x, y, zz], [x, y - .12, zz]] as V[]; }), { sheet: [side, 0, 0] })], { crease: 50 }); put('planks', 'deck-pale', over(.2, .8), { crease: 50 });
    // The beams that carry the pipe come out through the hull, lashed.
    put('spars', 'timber', [-6.4, -3.2, 0, 3.2, 6.4].map(zz => beam([side * (X + half(zz) * .6), .82, zz], [side * (X + half(zz) + .42), .82, zz], .26, .26)), LOOSE); put('ties', 'cream', [-6.4, -3.2, 0, 3.2, 6.4].map(zz => box([Math.min(side * (X + half(zz) + .16), side * (X + half(zz) + .28)), Math.max(side * (X + half(zz) + .16), side * (X + half(zz) + .28))], [.66, .98], [zz - .16, zz + .16])), LOOSE);
    prow(spot, name, side * X, -END, sheer(-END), 'wave'); prow(spot, name, side * X, END, sheer(END), 'fire');
  }
  // A steering oar over the stern.
  put('spars', 'timber', limb([[4.75, .3, 9.3], [4.68, 2.4, 7.7], [4.45, 4.3, 6.2]], .075, 6), LOOSE); put('oar', 'coral', stood(plate([[-.3, 0], [-.34, 1.1], [-.12, 1.7], [.12, 1.7], [.34, 1.1], [.3, 0]], -.05, .05), [4.78, -.2, 9.7], 0, -40), LOOSE);
  if (sail !== false) rig(spot, name, sail, gores, sheer, half, X);
  const way = sub(spot.at([0, 0, -1]) as V, spot.at([0, 0, 0]) as V); return { lips, mouths: [spot.at([0, 0, -END]), spot.at([0, 0, END])], way };
}
/** A stem of the vaka: it carries the hull on in a sweep, up to a carving: a wave that curls back over the boat, or three flames. */
function prow(spot: Spot, name: string, x: number, from: number, top: number, kind: 'wave' | 'fire'): void {
  // (an outline lists metres beyond the hull's end, and metres over its gunwale there, or under it as far down as the keel)
  const s = Math.sign(from), w = .2, put = (part: string, paint: string, outline: readonly Flat[], thick: number): void => spot.put(`${name} ${part}`, paint, fin(outline.map(([a, y]) => [from + s * a, y]), x - thick, x + thick)), over = (list: readonly Flat[]): Flat[] => list.map(([a, y]) => [a, top + y]);
  const nose: Flat[] = [[.5, -.24], [1.1, .15], [1.6, .85], [1.98, 1.75], [2.22, 2.8], [2.34, top + .1], [2.34, top + .95]];
  put('stem', 'timber', [[-.05, -.3], ...nose.map(([a, y], i): Flat => [a - .09, y + (i < 2 ? .07 : 0)]), ...over([[1.1, .8], [.74, .4], [.36, .14], [-.05, -.1]])], w);
  put('strake', 'coral', [...nose, ...nose.map(([a, y], i): Flat => [a - .2 - i * .02, y + (i < 3 ? .2 : 0)]).reverse()], w + .05);
  put('carving', 'carved', [[.08, .3], [.62, .36], [1.1, .85], [1.46, 1.6], [1.7, 2.5], [1.84, top - .3], ...over([[1.88, .5], [1.32, .42], [.82, -.1], [.42, -.34], [.08, -.46]])], w + .025);
  put('gunwale', 'trim', over([[-.05, .03], [.34, .26], [.7, .52], [1.04, .92], [1.3, .84], [.92, .28], [.48, -.02], [-.05, -.24]]), w + .06); put('stem tie', 'cream', over([[.98, .74], [2.44, .84], [2.44, 1.1], [.98, 1.02]]), w + .1);
  if (kind === 'wave') {
    // Its outer edge goes round from the front over the top and down; the foam breaks along it.
    const N = 14, curl = (r0: number, r1: number, a0: number, a1: number, lumps = 0): Flat[] => count(N + 1, i => { const t = i / N, a = lerp(a0, a1, t) * RAD, r = lerp(r0, r1, t ** .85) + (i & 1 ? lumps : 0); return [1 + Math.cos(a) * r, 2.35 + Math.sin(a) * r]; });
    put('crest', 'teal', over([[2.3, 1.05], ...curl(1.42, .62, -24, 268), ...curl(.76, .3, -36, 246).reverse(), [1.12, .98]]), w + .04); put('crest', 'mint', over([...curl(1.12, .56, -8, 220), ...curl(1, .47, -8, 220).reverse()]), w + .075);
    put('foam', 'white', over([...curl(1.52, .74, 14, 262, .13), ...curl(1.26, .5, 14, 262).reverse()]), w + .12);
  } else {
    put('strake', 'coral', over([[2.3, 1.05], [2.62, 1.6], [2.72, 2.2], [2.5, 2.9], [2.52, 3.5], [2.95, 4.5], [2.2, 4], [1.86, 3.35], [1.78, 2.75], [1.6, 3.2], [1.15, 3.75], [1.2, 3.1], [1.08, 2.6], [1.04, 2.2], [.76, 2.5], [.26, 2.72], [.5, 2.2], [.64, 1.6], [1.1, .98]]), w + .04);
    put('foam', 'yellow', over([[2.1, 1.08], [2.3, 1.6], [2.28, 2.2], [2.12, 2.75], [2.32, 3.45], [1.84, 2.95], [1.68, 2.35], [1.58, 1.95], [1.38, 2.35], [1.1, 2.6], [1.2, 2.05], [1.18, 1.55], [1.32, 1.06]]), w + .1);
  }
}
/** The vaka's mast, on two legs that stand on its outer gunwales, and its sail: a claw between two curved spars. */
function rig(spot: Spot, name: string, swing: number, gores: readonly string[], sheer: (z: number) => number, half: (z: number) => number, X: number): void {
  const MAST = -1.4, foot: V = [X + half(MAST) - .18, sheer(MAST), MAST], head: V = [0, 12.4, MAST], put = (part: string, paint: string, shapes: Shape | (Shape | Shape[])[], o2: PutOptions & { crease?: number } = LOOSE): void => spot.put(`${name} ${part}`, paint, shapes, o2);
  put('mast', 'timber', both(limb([foot, mix(foot, head, .5), add(head, [-.05, .5, 0])], i => [.2, .17, .11][i], 7))); put('ties', 'cream', [stood(wheel([[.24, -.35], [.26, 0], [.2, .3]], 7), head), ...both(stood(wheel([[.25, 0], [.25, .3]], 7), foot))]); spot.body(`${name} mast`, both(limb([foot, mix(foot, head, .16)], .2, 6)));
  // Its spars from the tack: the yard goes up past the head of the mast, the boom sweeps back. A place on the sail is so far out from the tack (0 to 1), so far round from the yard to the boom (0 to 1).
  const c = Math.cos(swing * RAD), sn = Math.sin(swing * RAD), turn = ([x, y, zz]: V): V => [x * c - (zz - MAST) * sn, y, MAST + x * sn + (zz - MAST) * c], bow = (list: readonly V[], t: number): V => { const s = clamp(t, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(s)); return mix(list[i], list[i + 1], s - i); };
  const yard: V[] = [[0, 4.7, -5], [0, 7.1, -3.4], [0, 9.8, -2.1], [0, 12.4, -1.62], [0, 14.6, -1.75], [0, 16.4, -2.3]], boom: V[] = [[0, 4.7, -5], [0, 5.2, -2.6], [0, 5.9, 0], [0, 7, 2.5], [0, 8.5, 4.6], [0, 10.4, 6.1]];
  const cloth = (r: number, q: number, lift = 0): V => { const hollow = 1 - .3 * 4 * q * (1 - q) * r * r, p = mix(bow(yard, r * hollow), bow(boom, r * hollow), q); return turn([p[0] + 4 * q * (1 - q) * r * 1.4 + lift, p[1], p[2]]); };
  put('spars', 'timber', [yard, boom].map(list => limb(list.map(p => turn([p[0] - .06, p[1], p[2]])), i => [.13, .15, .14, .12, .1, .05][i], 6)));
  const n = gores.length, rings = [.04, .3, .55, .78, .9, 1], part = (q0: number, q1: number, from: number, to: number, uv?: SkinOptions['uv']): Shape[] => { const m = [q0, (q0 + q1) / 2, q1], rows = rings.slice(from, to + 1), side = unit(sub(turn([1, 0, 0]), turn([0, 0, 0]))); return [.02, -.02].map(l => skin(rows.map(r => m.map(q => cloth(r, q, l))), { sheet: l > 0 ? side : sub([0, 0, 0], side), uv })); };
  gores.forEach((paint, i) => put('sail', paint, part(i / n, (i + 1) / n, 0, 3), { ...LOOSE, crease: 50 }));
  // (along its hollow edge a row of teeth, then a hem)
  const long = size(sub(cloth(1, 0), cloth(1, .5))) + size(sub(cloth(1, .5), cloth(1, 1))), teeth = Math.round(long / .7) * .6 / long; for (let i = 0; i < n; i++) { put('hem', 'band', part(i / n, (i + 1) / n, 3, 4, (r, k) => [(i + k / 2) / n * long * teeth, r * .6]), { ...LOOSE, crease: 50 }); put('hem', 'coral', part(i / n, (i + 1) / n, 4, 5), { ...LOOSE, crease: 50 }); }
  put('ties', 'cream', [.2, .4, .6, .8, .97].flatMap(r => [yard, boom].map(list => stood(wheel([[.19, -.07], [.19, .07]], 6), turn(bow(list, r)), 0, list === yard ? 20 : 70))));
  // Its stays, and streamers at the ends of its spars.
  put('stays', 'dark', [-9.4, 9.4].flatMap(zz => both(rope(add(head, UP, .1), [X, sheer(zz) - .05, zz], .25, .035)))); const tip = turn(yard[5]), end = turn(boom[5]);
  spot.sheet(`${name} streamer`, 'pennant-yellow', [add(tip, [0, -.7, .1]), add(tip, [-2.8, -.7, .1]), add(tip, [-2.8, -.05, .1]), add(tip, [0, -.05, .1])]); spot.sheet(`${name} streamer b`, 'pennant-coral', [add(end, [0, -.6, .1]), add(end, [-2.2, -.6, .1]), add(end, [-2.2, -.05, .1]), add(end, [0, -.05, .1])]);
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

export interface BuoyOptions { height?: number; seed?: number; colours?: readonly [string, string]; /** A pennant cloth. */ flag?: string }
/** A buoy with a lamp and a pennant, 4.8 metres high. Its place is on the water. */
export function buoy(z: Zone, name: string, place: Place, o: BuoyOptions = {}): void {
  const { height = 4.8, seed = 1, colours = ['coral', 'white'], flag = 'pennant-yellow' } = o, rand = chance(seed), s = height / 4.8, tip = (rand() - .5) * 8, roll = (rand() - .5) * 10, spot = new Spot(z, place, rand() * 60 - 30), put = (part: string, paint: string, shapes: (Shape | Shape[])[], o2?: PutOptions & { crease?: number }): void => spot.put(part ? `${name} ${part}` : name, paint, shapes.flat().map(q => stood(scaled(q, [s, s, s]), [0, 0, 0], 0, tip, roll)), o2);
  const cone = (y: number): number => lerp(.92, .3, (y - .62) / 2.1), ring = (y0: number, y1: number): Shape => wheel([[cone(y0), y0], [cone(y1), y1]], 9);
  put('', colours[0], [wheel([[1, -.6], [1.42, -.2], [1.42, .22]], 9), ring(.62, 1.32), ring(1.98, 2.7)]); put('', colours[1], [ring(1.32, 1.98)]); put('float', 'trim', [wheel([[1.5, .16], [1.52, .4], [1.2, .62], [.9, .64]], 9)]);
  put('top', 'navy', [wheel([[.42, 2.66], [.42, 2.8]], 9), wheel([[.36, 3.28], [.3, 3.4], [0, 3.52]], 9)], LOOSE); put('lamp', 'lamp', [wheel([[.24, 2.8], [.28, 3.04], [.24, 3.28]], 7)], LOOSE); put('staff', 'white', [limb([[0, 3.4, 0], [0, 4.8, 0]], .045, 5)], LOOSE);
  const at = (p: V): V => stood({ at: [[p[0] * s, p[1] * s, p[2] * s]], uv: [], tri: [] }, [0, 0, 0], 0, tip, roll).at[0]; spot.sheet(`${name} flag`, flag, [at([-.05, 4, 0]), at([-1.7, 4, 0]), at([-1.7, 4.74, 0]), at([-.05, 4.74, 0])]);
}

/** A surf rescue boat, 5.8 metres long: two fat air tubes that meet at the bow, a motor at the stern. On the sand or afloat. */
export function raft(z: Zone, name: string, place: Place, o: { colours?: readonly [string, string, string] } = {}): void {
  const { colours: [tube, panel, motor] = ['coral', 'white', 'navy'] } = o, spot = new Spot(z, place), put = (part: string, paint: string, shapes: Shape | (Shape | Shape[])[], o2: PutOptions & { crease?: number } = LOOSE): void => spot.put(part ? `${name} ${part}` : name, paint, shapes, o2), R = .38, soft = { ...LOOSE, crease: 50 };
  // One tube from its cone at the stern round the bow and back; a length of it in the other colour on each side.
  const side: V[] = [[1.02, .46, 2.95], [1.02, .44, 2.4], [1.02, .44, 1.1], [1.02, .44, -.1], [.98, .47, -1.2], [.74, .56, -2.05], [.36, .67, -2.62], [0, .72, -2.8]], cone = (from: number, to: number): Shape => limb(side.slice(from, to + 1), i => from + i ? R : .16, 8, 22.5, { ends: from ? 'none' : 'first' });
  put('', tube, [...both(cone(0, 2)), limb([...side.slice(3), ...side.slice(3, -1).reverse().map(([x, y, zz]): V => [-x, y, zz])], i => R - .03 * Math.max(0, 1 - Math.abs(i - 4) / 3), 8, 22.5, { ends: 'none' })], soft); put('', panel, both(cone(2, 3)), soft);
  // (a dark rubbing strake along the outside, and a rope looped over the top of it)
  put('strake', motor, both(skin(side.slice(1).map((p, i, all) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]), out: V = i === all.length - 1 ? [0, 0, -1] : [-(b[2] - a[2]) / l, 0, (b[0] - a[0]) / l], q = add(p, out, R * .9); return [add(add(q, UP, -.1), out, -.05), add(add(q, UP, -.08), out, .08), add(add(q, UP, .08), out, .08), add(add(q, UP, .1), out, -.05)]; }))), soft);
  put('rope', 'cream', both(limb(count(13, i => { const t = i % 4 / 4, dip = 4 * t * (1 - t); return [1.3 + dip * .1, .72 - dip * .2, lerp(2.1, -1.3, i / 12)] as V; }), .032, 4)));
  put('floor', 'deck-grey', skin(([[.22, .6, -2.6], [.62, .47, -1.95], [.84, .3, -1.1], [.8, .3, 2.36]] as const).map(([x, y, zz]) => [[-x, y, zz], [x, y, zz], [x, y - .18, zz], [-x, y - .18, zz]] as V[]))); // (it rises with the bow)
  put('stern', motor, box([-.8, .8], [.12, .98], [2.28, 2.42])); put('seat', panel, box([-.78, .78], [.52, .62], [.5, .86]));
  // The motor, tipped up out of the sand, and a yellow rescue tube on the floor.
  const lift = (s: Shape): Shape => stood(s, [0, .98, 2.5], 0, -24); put('motor', motor, lift(squared([[.02, .2, .26], [.12, .27, .36], [.5, .27, .38], [.66, .2, .28]]))); put('motor', panel, lift(box([-.285, .285], [.26, .36], [-.3, .4]))); put('leg', 'dark', [lift(box([-.09, .09], [-.95, .04], [-.12, .16])), lift(box([-.05, .05], [-1.12, -.8], [-.2, .34])), lift(limb([[0, .3, -.3], [.02, .36, -.95]], .045, 5))]);
  put('tube', 'yellow', limb([[-.35, .4, -1], [-.4, .42, -.4], [-.32, .4, .2]], i => [.12, .17, .12][i], 6), soft);
  spot.body(name, skin([[[-1.4, 0, 2.7], [1.4, 0, 2.7], [1.4, 0, -1.2], [.5, .2, -3], [-.5, .2, -3], [-1.4, 0, -1.2]], [[-1.36, .8, 2.7], [1.36, .8, 2.7], [1.36, .8, -1.2], [.45, 1.05, -3.1], [-.45, 1.05, -3.1], [-1.36, .8, -1.2]]]));
}
