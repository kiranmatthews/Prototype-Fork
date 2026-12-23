import { curve, distances, folded, lerp, pointAt, type Along, type Curve, type Point, type Side } from '../../../parkKit/curves';
import { fill } from '../../../parkKit/fill';
import { bearing } from '../../../parkKit/parts';
import type { PutOptions, Zone } from '../../../parkKit/plan';
import { mitred, surface, tube, type Rib, type Surface } from '../../../parkKit/surfaces';

// MOTU BEACH: what the contest brings with it.
//
// Stands, the judges' tower, the start gate, the radio hut, podium, boards, barriers, flags and lights: put up by the
// island's own carpenters out of lava stone, squared timber, bamboo, thatch and striped cloth. Each is a plain function
// that takes a zone, a name and a place, and leaves closed bodies behind. Edges that ask to be ground are yellow.

/** A place: x, y, z, and the bearing its face looks to (0 north, 90 east, 180 south). */
export type Place = readonly [x: number, y: number, z: number, faces?: number];
/** A point of a thing in its own frame: metres to the right as one looks at its face, up, and out of its face. */
type Own = readonly [right: number, up: number, out: number];
type Span = readonly [from: number, to: number];
type XY = readonly [number, number];

const RAD = Math.PI / 180, SEEN: PutOptions = { solid: false };
const plus = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const minus = (a: Point, b: Point): Point => plus(a, b, -1);
const mix = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const far = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (a: Point): Point => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const steps = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => i / n);
/** Numbers from 0 to 1, the same ones every time for the same seed. */
function dice(seed: number): () => number {
  let a = Math.imul(seed + 1, 0x9E3779B1);
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---- how things are put together ---------------------------------------------------------------------------------

/** The paints that go by a surface's own metres, and how wide their cells are (the others lie over the map). */
const CELLS: Readonly<Record<string, number>> = { carved: .96, mat: 1.28, teeth: 1.6, band: .6, 'band-coral': .6, 'band-lava': .6, 'awning-coral': 1.28, 'awning-teal': 1.28, 'awning-navy': 1.28, 'awning-yellow': 1.28 };
/** A length in whole cells of a paint. */
const whole = (paint: string, length: number): number => { const c = CELLS[paint]; return c ? c * Math.max(1, Math.round(length / c)) : length; };

/** A flat face laid into a surface, its corners listed round it; it is turned to look `toward` a way, if one is given. */
function lay(s: Surface, corners: readonly Point[], uv?: readonly XY[], toward?: Point): void {
  const first = s.positions.length / 3, last = corners.length - 1; let n: Point = [0, 0, 0];
  for (let i = 1; i < last; i++) n = plus(n, cross(minus(corners[i], corners[0]), minus(corners[i + 1], corners[0])));
  const back = toward !== undefined && dot(n, toward) < 0; n = unit(n);
  corners.forEach((p, i) => { s.positions.push(...p); s.normals.push(...(back ? plus([0, 0, 0], n, -1) : n)); s.uvs.push(...(uv ? uv[i] : [p[0], p[2]])); });
  for (let i = 1; i < last; i++) if (Math.hypot(...cross(minus(corners[i], corners[0]), minus(corners[i + 1], corners[0]))) > 1e-6) s.indices.push(first, ...(back ? [first + i + 1, first + i] : [first + i, first + i + 1]));
}
/** Turn a closed body's faces out of it, whichever way its corners were listed. */
function outward(s: Surface): Surface {
  const { positions: P, indices: I } = s, at = (i: number): Point => [P[i * 3] - P[0], P[i * 3 + 1] - P[1], P[i * 3 + 2] - P[2]]; let volume = 0;
  for (let t = 0; t < I.length; t += 3) volume += dot(at(I[t]), cross(at(I[t + 1]), at(I[t + 2])));
  if (volume < 0) for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]];
  return s;
}
/** A body through rings of corners, each listed the same way round: flat faces, crisp edges, its two ends closed. */
function solid(rings: readonly (readonly Point[])[]): Surface {
  const s = surface(), n = rings[0].length, last = rings.length - 1; let up = 0;
  for (let k = 0; k < last; k++) {
    const long = far(rings[k][0], rings[k + 1][0]); let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, wide = Math.max(far(rings[k][i], rings[k][j]), far(rings[k + 1][i], rings[k + 1][j]));
      lay(s, [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], [[u, up], [u + wide, up], [u + wide, up + long], [u, up + long]]); u += wide;
    }
    up += long;
  }
  lay(s, [...rings[0]].reverse(), rings[0].map(() => [0, 0] as const)); lay(s, rings[last], rings[last].map(() => [0, 0] as const));
  return outward(s);
}
/** Stiff cloth: a net of points (columns of rows), so thick, seen from both sides. With `stripes` every so many columns are
 * one stripe, dark and pale in turn (its paint is one of the awnings'), with a crease between two. */
function sheet(net: readonly (readonly Point[])[], thick: number, stripes = 0): Surface {
  const s = surface(), n = net.length, m = net[0].length, wide = [0];
  for (let c = 1; c < n; c++) wide.push(wide[c - 1] + far(net[c][m - 1], net[c - 1][m - 1]));
  const face = net.map((column, c) => column.map((_, r) => unit(cross(minus(net[Math.min(n - 1, c + 1)][r], net[Math.max(0, c - 1)][r]), minus(column[Math.min(m - 1, r + 1)], column[Math.max(0, r - 1)])))));
  const at = (c: number, r: number, k: number): Point => plus(net[c][r], face[c][r], thick * k), uv = (c: number, r: number, own: number): XY => [stripes ? Math.floor(own / stripes) % 2 * .64 : wide[c], far(net[c][0], net[c][r])];
  for (let c = 0; c + 1 < n; c++) for (let r = 0; r + 1 < m; r++) {
    const four = [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]] as const, spots = four.map(([a, b]) => uv(a, b, c));
    lay(s, four.map(([a, b]) => at(a, b, .5)), spots); lay(s, [...four].reverse().map(([a, b]) => at(a, b, -.5)), [...spots].reverse());
  }
  const edge = (c: number, r: number, d: number, q: number, own: number): void => lay(s, [at(c, r, -.5), at(d, q, -.5), at(d, q, .5), at(c, r, .5)], [uv(c, r, own), uv(d, q, own), uv(d, q, own), uv(c, r, own)]);
  for (let c = 0; c + 1 < n; c++) { edge(c, 0, c + 1, 0, c); edge(c + 1, m - 1, c, m - 1, c); }
  for (let r = 0; r + 1 < m; r++) { edge(0, r + 1, 0, r, 0); edge(n - 1, r, n - 1, r + 1, n - 2); }
  return outward(s);
}

// Rings of corners, for a body's sections: a square and a round one that lie flat, and a round one that faces out.
const square = (r: number, u: number, o: number, w: number, d = w): Own[] => [[r - w, u, o - d], [r + w, u, o - d], [r + w, u, o + d], [r - w, u, o + d]];
const round = (r: number, u: number, o: number, radius: number, sides = 8): Own[] => steps(sides).slice(1).map(t => [r + radius * Math.cos((t * 2 + 1 / sides) * Math.PI), u, o + radius * Math.sin((t * 2 + 1 / sides) * Math.PI)]);
const disc = (r: number, u: number, o: number, radius: number, sides = 12): Own[] => steps(sides).slice(1).map(t => [r + radius * Math.cos((t * 2 + 1 / sides) * Math.PI), u + radius * Math.sin((t * 2 + 1 / sides) * Math.PI), o]);
/** An oblong on the plan (right and out) with its corners cut off. */
const oblong = (w: number, d: number, cut: number, r = 0, o = 0): XY[] => ([[-w + cut, -d], [w - cut, -d], [w, -d + cut], [w, d - cut], [w - cut, d], [-w + cut, d], [-w, d - cut], [-w, -d + cut]] as XY[]).map(([a, b]) => [a + r, b + o]);

/** A thing at its place: what it is made of is given in its own frame. */
class Thing {
  constructor(readonly z: Zone, readonly name: string, readonly at: (p: Own) => Point) {}
  static at(z: Zone, name: string, [x, y, zz, faces = 180]: Place): Thing {
    const [ox, oz] = bearing(faces);
    return new Thing(z, name, ([r, u, o]) => [x + r * oz + o * ox, y + u, zz - r * ox + o * oz]);
  }
  /** A length of something that runs from one point to another, left to right as one looks at its face, and climbs with them. */
  static along(z: Zone, name: string, a: Point, b: Point): Thing {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, x = (b[0] - a[0]) / l, zz = (b[2] - a[2]) / l, m = mix(a, b, .5), climb = (b[1] - a[1]) / l;
    return new Thing(z, name, ([r, u, o]) => [m[0] + r * x - o * zz, m[1] + u + r * climb, m[2] + r * zz + o * x]);
  }
  /** A part with a frame of its own: moved, and turned so many degrees (to the left as one looks down on it). */
  askew(r: number, u: number, o: number, turn = 0): Thing {
    const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD);
    return new Thing(this.z, this.name, ([a, b, d]) => this.at([r + a * c + d * s, u + b, o - a * s + d * c]));
  }
  put(part: string, paint: string, s: Surface, options?: PutOptions): void {
    if (!CELLS[paint]) for (let i = 0; i < s.positions.length / 3; i++) { s.uvs[i * 2] = s.positions[i * 3]; s.uvs[i * 2 + 1] = s.positions[i * 3 + 2]; }
    this.z.put(part ? `${this.name} ${part}` : this.name, paint, s, options);
  }
  solid(part: string, paint: string, rings: readonly (readonly Own[])[], options?: PutOptions): void { this.put(part, paint, solid(rings.map(ring => ring.map(this.at))), options); }
  box(part: string, paint: string, [r0, r1]: Span, [u0, u1]: Span, [o0, o1]: Span, options?: PutOptions): void {
    this.solid(part, paint, [u0, u1].map(u => [[r0, u, o0], [r1, u, o0], [r1, u, o1], [r0, u, o1]] as Own[]), options);
  }
  /** A squared timber from one point to another: its width on the plan and its height (for a post: its width and its depth). */
  beam(part: string, paint: string, a: Own, b: Own, wide: number, tall = wide, options?: PutOptions): void {
    const t = unit(minus(b, a)), post = Math.abs(t[1]) > .8, x = post ? unit(plus([1, 0, 0], t, -t[0])) : unit(cross([0, 1, 0], t)), y = cross(t, x);
    this.solid(part, paint, [a, b].map(p => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => plus(plus(p, x, i * wide / 2), y, j * tall / 2))), options);
  }
  /** A round pole or a rope along a line. */
  pole(part: string, paint: string, line: readonly Own[], radius: Along, options: PutOptions & { sides?: number } = {}): void {
    this.put(part, paint, tube(curve(line.map(this.at)), radius, options.sides ?? 6), options);
  }
  /** A flat-topped body over an outline on the plan (right and out), its foot so much wider all round. */
  slab(part: string, paints: { top: string; side: string; under?: string }, outline: readonly XY[], [u0, u1]: Span, batter = 0, options?: PutOptions): void {
    const top = outline.map(([r, o]) => this.at([r, u1, o])), foot = outline.map(([r, o]) => this.at([r + Math.sign(r) * batter, u0, o + Math.sign(o) * batter])), lid = surface(), sides = surface(), mid = this.at([outline.reduce((a, q) => a + q[0], 0) / outline.length, u1, outline.reduce((a, q) => a + q[1], 0) / outline.length]);
    lay(lid, top, undefined, [0, 1, 0]); let u = 0;
    top.forEach((p, i) => { const j = (i + 1) % top.length, w = far(p, top[j]); lay(sides, [foot[i], foot[j], top[j], p], [[u, u0], [u + w, u0], [u + w, u1], [u, u1]], minus(mix(p, top[j], .5), mid)); u += w; });
    this.put(part, paints.top, lid, options); this.put(part, paints.side, sides, options);
    if (paints.under) { const low = surface(); lay(low, foot, undefined, [0, -1, 0]); this.put(part, paints.under, low, options); }
  }
  /** An upright board between two places on the plan (right and out), its pattern in whole cells across and up it. */
  plank(part: string, paint: string, a: XY, b: XY, [u0, u1]: Span, thick: number, options?: PutOptions): void {
    const s = surface(), long = Math.hypot(b[0] - a[0], b[1] - a[1]), [x, y] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], w = whole(paint, long), h = whole(paint, u1 - u0), at = (p: XY, u: number, k: number): Point => this.at([p[0] - y * k * thick / 2, u, p[1] + x * k * thick / 2]);
    for (const k of [1, -1]) lay(s, [at(a, u0, k), at(b, u0, k), at(b, u1, k), at(a, u1, k)], [[0, 0], [w, 0], [w, h], [0, h]], minus(at(a, u0, k), at(a, u0, -k)));
    const none: XY[] = [[0, 0], [0, 0], [0, 0], [0, 0]];
    for (const [u, k] of [[u1, 1], [u0, -1]] as const) lay(s, [at(a, u, 1), at(b, u, 1), at(b, u, -1), at(a, u, -1)], none, [0, k, 0]);
    for (const [p, q] of [[a, b], [b, a]] as const) lay(s, [at(p, u0, 1), at(p, u1, 1), at(p, u1, -1), at(p, u0, -1)], none, minus(at(p, u0, 0), at(q, u0, 0)));
    this.put(part, paint, s, options);
  }
  /** A board cut to an outline (right and up, listed round it), its face at `out` and so thick behind that. `lean` brings it
   * out by so much for each metre up. */
  board(part: string, paint: string, outline: readonly XY[], out: number, thick: number, options: PutOptions & { lean?: number; edge?: string } = {}): void {
    const { lean = 0, edge = paint } = options, face = surface(), rim = surface(), flat = fill({ closed: true, points: outline.map(([r, u]) => [r, 0, u] as Point) }, [], { spacing: 1e3 });
    const at = ([r, u]: XY, back = 0): Point => this.at([r, u, out + lean * u - back]), front = minus(this.at([0, 0, 1]), this.at([0, 0, 0]));
    for (let t = 0; t < flat.triangles.length; t += 3) {
      const three = [0, 1, 2].map(k => { const p = flat.points[flat.triangles[t + k]]; return [p[0], p[2]] as XY; });
      lay(face, three.map(p => at(p)), three, front); lay(face, three.map(p => at(p, thick)), three, minus([0, 0, 0], front));
    }
    const turn = outline.reduce((a, p, i) => { const q = outline[(i + 1) % outline.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1, zero = this.at([0, 0, 0]);
    outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; lay(rim, [at(p), at(q), at(q, thick), at(p, thick)], [[0, 0], [0, 0], [0, 0], [0, 0]], minus(this.at([(q[1] - p[1]) * turn, (p[0] - q[0]) * turn, 0]), zero)); });
    this.put(part, paint, face, options); this.put(part, edge, rim, options);
  }
  /** A bent board or beam along a line, its ends cut plumb: so thick from front to back, and so tall. */
  bent(part: string, paint: string, line: readonly Own[], thick: number, tall: number, options?: PutOptions): void {
    this.solid(part, paint, line.map(([r, u, o]) => [[r, u - tall / 2, o - thick / 2], [r, u - tall / 2, o + thick / 2], [r, u + tall / 2, o + thick / 2], [r, u + tall / 2, o - thick / 2]] as Own[]), options);
  }
  /** One of the look's pictures, its middle at a point, laid a little off what is under it. */
  picture(paint: string, [r, u, o]: Own, wide: number, tall: number, lean = 0): void {
    const at = (i: number, j: number): Point => this.at([r + i * wide / 2, u + j * tall / 2, o + j * tall / 2 * lean]);
    this.z.quad(`${this.name} picture`, paint, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]);
  }
  /** A cloth hung by its top edge, its upper left corner at a point as one looks at its face. */
  cloth(paint: string, [r, u, o]: Own, wide: number, tall: number): void {
    this.z.quad(`${this.name} cloth`, paint, [this.at([r, u - tall, o]), this.at([r + wide, u - tall, o]), this.at([r + wide, u, o]), this.at([r, u, o])]);
  }
}

/** Thatch from a ridge down to an eave (the same number of points along each), laid in courses that lap over each other
 * with ragged ends. Its rafters' underside is closed in matting or boards. */
function thatch(t: Thing, part: string, ridge: readonly Own[], eave: readonly Own[], o: { courses?: number; thick?: number; sag?: number; under?: string } = {}): void {
  const { courses = 3, thick = .34, sag = .22, under = 'timber' } = o, n = ridge.length, bed = (i: number, q: number): Own => plus(mix(ridge[i], eave[i], q), [0, -sag * 4 * q * (1 - q), 0]);
  const over = ridge.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), v = unit(cross(minus(mix(ridge[b], eave[b], .5), mix(ridge[a], eave[a], .5)), minus(eave[i], ridge[i]))); return v[1] < 0 ? minus([0, 0, 0], v) : v; });
  const at = (i: number, q: number, h: number): Point => t.at(plus(bed(i, q), over[i], h)), way = (a: Own, b: Own): Point => minus(t.at(b), t.at(a)), low = (i: number, k: number): number => (k + 1) / courses + (k + 1 < courses ? .6 : 1) * (i % 2 ? .045 : -.025);
  for (let k = 0; k < courses; k++) {
    const s = surface(), top = k ? k / courses - .07 : 0, end = k + 1 < courses ? .5 : 0;
    for (let i = 0; i + 1 < n; i++) {
      const j = i + 1, down = way(bed(i, 0), bed(i, 1)), up = way([0, 0, 0], over[i]);
      lay(s, [at(i, top, thick * .6), at(j, top, thick * .6), at(j, low(j, k), thick * 1.1), at(i, low(i, k), thick * 1.1)], undefined, up);
      lay(s, [at(i, low(i, k), thick * 1.1), at(j, low(j, k), thick * 1.1), at(j, low(j, k), thick * end), at(i, low(i, k), thick * end)], undefined, down);
      if (!k) lay(s, [at(i, 0, 0), at(j, 0, 0), at(j, 0, thick * .6), at(i, 0, thick * .6)], undefined, minus([0, 0, 0], down));
      if (end) lay(s, [at(i, top, thick * .3), at(j, top, thick * .3), at(j, low(j, k), thick * end), at(i, low(i, k), thick * end)], undefined, minus([0, 0, 0], up));
    }
    for (const [i, j] of [[0, 1], [n - 1, n - 2]]) lay(s, [at(i, top, 0), at(i, low(i, k), 0), at(i, low(i, k), thick * 1.1), at(i, top, thick * .6)], undefined, way(ridge[j], ridge[i]));
    t.put(`${part} ${k + 1}`, 'thatch', s);
  }
  const s = surface(), rest = (i: number, k: number): number => k < courses ? k / courses : low(i, k - 1);
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < courses; k++) lay(s, [at(i, rest(i, k), 0), at(i + 1, rest(i + 1, k), 0), at(i + 1, rest(i + 1, k + 1), 0), at(i, rest(i, k + 1), 0)], undefined, minus([0, 0, 0], way([0, 0, 0], over[i])));
  t.put(`${part} under`, under, s);
}
/** A bell (a horn, a loudspeaker): it opens from its throat at one point to its mouth at another, painted outside and in. */
function bell(t: Thing, part: string, a: Own, b: Own, throat: number, mouth: number, outside: string, inside: string, sides = 10): void {
  const n = unit(minus(b, a)), x = unit(cross([0, 1, 0], n)), y = cross(n, x), long = far(a, b), outer = surface(), inner = surface();
  const axis = (q: number): Own => plus(a, n, long * q), ring = (q: number, less = 0): Own[] => steps(sides).slice(1).map(v => plus(plus(axis(q), x, (lerp(throat, mouth, q ** 2.4) - less) * Math.cos(v * 2 * Math.PI)), y, (lerp(throat, mouth, q ** 2.4) - less) * Math.sin(v * 2 * Math.PI)));
  const wrap = (s: Surface, p: readonly Own[], q: readonly Own[], from: Own, k: number): void => p.forEach((_, i) => { const j = (i + 1) % sides, m = mix(p[i], p[j], .5); lay(s, [p[i], p[j], q[j], q[i]].map(t.at), undefined, minus(t.at(plus(from, minus(m, from), 1 + k)), t.at(m))); });
  const at = [0, .4, .7, .88, 1], last = at.length - 1;
  for (let i = 0; i < last; i++) { wrap(outer, ring(at[i]), ring(at[i + 1]), axis(at[i]), .5); if (i) wrap(inner, ring(at[i], .05), ring(at[i + 1], .05), axis(at[i]), -.5); }
  const lip = ring(1), rim = ring(1, .05); lip.forEach((p, i) => { const j = (i + 1) % sides; lay(outer, [p, lip[j], rim[j], rim[i]].map(t.at), undefined, minus(t.at(b), t.at(a))); });
  lay(outer, ring(0).map(t.at), undefined, minus(t.at(a), t.at(b))); lay(inner, ring(at[1], .05).map(t.at), undefined, minus(t.at(b), t.at(a)));
  t.put(part, outside, outer); t.put(part, inside, inner);
}
/** The hanging edge of an awning: a scallop to each stripe, along a line of points, seen from both sides. */
function valance(t: Thing, part: string, paint: string, edge: readonly Own[], drop: number): void {
  const s = surface();
  for (let i = 0; i + 1 < edge.length; i++) {
    const a = edge[i], b = edge[i + 1], down = (p: Own, d: number): Own => [p[0], p[1] - d, p[2]], five = [a, b, down(b, drop * .6), down(mix(a, b, .5), drop), down(a, drop * .6)].map(t.at), u = i % 2 * .64, spots = five.map(() => [u, 0] as const);
    lay(s, five, spots); lay(s, [...five].reverse(), spots);
  }
  t.put(part, paint, s, SEEN);
}

/** Stiff striped cloth in the shape of a scallop shell, opening from its hinge at the frame's own middle: so wide to each side, so
 * long, leaning so far up from level, and dished. Gives the place of a point of it (degrees from its middle, 0 to 1 outward). */
function shell(t: Thing, part: string, paint: string, o: { half: number; long: number; tilt: number; dish: number; open?: number; hinge?: string }): (degrees: number, q: number) => Own {
  const { half, long, dish, open = 86, hinge = 'timber' } = o, tilt = o.tilt * RAD, stripes = 7;
  const at = (degrees: number, q: number, k = 1): Own => { const a = degrees * RAD, reach = k / Math.hypot(Math.sin(a) / half, Math.cos(a) / long) * q, up = reach * Math.cos(a), h = dish * q * Math.cos(a) ** 2; return [reach * Math.sin(a), up * Math.sin(tilt) + h * Math.cos(tilt), up * Math.cos(tilt) - h * Math.sin(tilt)]; };
  t.put(part, paint, sheet(steps(stripes * 2).map((v, c) => [.07, 1].map(q => t.at(at(lerp(-open, open, v), q, c % 2 ? 1.08 : 1)))), .15, 2), SEEN);
  // (the shell comes back as it rises: its hinge is deep enough to stand clear of it there too)
  t.board(`${part} hinge`, hinge, steps(6).map(q => [-.15 * half * 1.8 * Math.cos(q * Math.PI), .22 * half * Math.sin(q * Math.PI) - .05] as XY), .27, .38 + dish * .22 * half / long, { ...SEEN, lean: Math.cos(tilt) * .8 });
  return at;
}

// ---- stands ------------------------------------------------------------------------------------------------------

/** The front line of something long: what stands so far along it, so far behind it and so high over it. */
class Front {
  readonly stations: number[]; readonly length: number; readonly line: Curve;
  /** 1 where its back is on the line's right, -1 where it is on its left. */
  readonly turn: number;
  private readonly dirs: [number, number][];
  /** (It has as few corners as its bends allow.) */
  constructor(front: Curve, readonly side: Side) {
    const at = distances(front), total = this.length = at[at.length - 1], p = front.points, keep = [0]; let bend = 0;
    for (let i = 1; i + (front.closed ? 0 : 1) < p.length; i++) {
      const a = p[i - 1], b = p[i], c = p[(i + 1) % p.length], [x, zz, u, w] = [b[0] - a[0], b[2] - a[2], c[0] - b[0], c[2] - b[2]];
      bend += Math.abs(Math.atan2(x * w - zz * u, x * u + zz * w)) / RAD;
      if (bend > 7) { keep.push(at[i]); bend = 0; }
    }
    this.stations = front.closed ? keep : [...keep.filter(s => s < total - .5), total];
    this.line = curve(this.stations.map(s => pointAt(front, s, at)), front.closed); this.dirs = mitred(this.line, side);
    const a = this.at(0, 0, 0), b = this.at(.5, 0, 0), q = this.at(0, 1, 0); this.turn = (b[0] - a[0]) * (q[2] - a[2]) - (b[2] - a[2]) * (q[0] - a[0]) > 0 ? 1 : -1;
  }
  at(s: number, back: number, up: number): Point {
    const all = this.stations, n = all.length; let k = 0; while (k < n - (this.line.closed ? 1 : 2) && all[k + 1] < s) k++;
    const m = (k + 1) % n, t = (s - all[k]) / ((all[k + 1] ?? this.length) - all[k]), p = mix(this.line.points[k], this.line.points[m], t);
    return [p[0] + lerp(this.dirs[k][0], this.dirs[m][0], t) * back, p[1] + up, p[2] + lerp(this.dirs[k][1], this.dirs[m][1], t) * back];
  }
  /** Two places along it and every corner between them. */
  span(from: number, to: number): number[] { return [from, ...this.stations.filter(s => s > from + .05 && s < to - .05), to]; }
  /** A frame at a place along it: its face looks to the front, `back` behind the line. */
  thing(z: Zone, name: string, s: number, back = 0, up = 0): Thing {
    const o = this.at(s, back, up), q = this.at(s, back + 1, up), l = Math.hypot(o[0] - q[0], o[2] - q[2]) || 1, [ox, oz] = [(o[0] - q[0]) / l, (o[2] - q[2]) / l];
    return new Thing(z, name, ([r, u, out]) => [o[0] + r * oz + out * ox, o[1] + u, o[2] - r * ox + out * oz]);
  }
  /** The same line cut into straight lengths of so many metres or a little more. */
  lengths(least: number, up = 0): Curve {
    const n = Math.max(this.line.closed ? 3 : 1, Math.floor(this.length / least + 1e-6)), all = steps(n).map(t => this.at(this.length * t, 0, up));
    return curve(this.line.closed ? all.slice(0, -1) : all, this.line.closed);
  }
  /** A frame for each of them, its right to the right of one who looks at its face, and how long each is. */
  each(z: Zone, name: string, cut: Curve): { thing: Thing; wide: number }[] {
    const p = cut.points, n = p.length;
    return Array.from({ length: cut.closed ? n : n - 1 }, (_, i) => { const a = p[i], b = p[(i + 1) % n]; return { thing: this.turn < 0 ? Thing.along(z, name, a, b) : Thing.along(z, name, b, a), wide: Math.hypot(b[0] - a[0], b[2] - a[2]) }; });
  }
}

/** A length of something that has the same section all along a front: its corners as [metres behind the line, up]. */
const course = (f: Front, section: readonly XY[], from: number, to: number): Surface => solid(f.span(from, to).map(s => section.map(([back, up]) => f.at(s, back, up))));

export interface StandsOptions {
  /** The side of the front line its rows rise away to. */
  side: Side;
  /** How many rows, how high and how deep each is. */
  rows?: number; rise?: number; run?: number;
  /** The height of its front ledge over the front line, and how wide the walk on top of it is. */
  wall?: number; walk?: number;
  /** Where its back, its ends and its posts stand (the height of the front line unless it says). */
  base?: Along;
  /** How many aisles, or how far along the front each is; and how wide. */
  aisles?: number | readonly number[]; aisle?: number;
  canopy?: 'shells' | 'thatch' | 'awning' | 'sails' | 'none';
  /** Its seats' colours in turn, the colour between them, and the figure they make: teeth, whole blocks, or blocks cut across by a slant. */
  colours?: readonly string[]; ground?: string; pattern?: 'teeth' | 'blocks' | 'slants';
  /** Timber on an open frame, or solid: lava stone or pale stone. */
  body?: 'timber' | 'lava' | 'pale';
  /** Pictures along its front wall, by turns (made for 3.6 x .9 m), at least so far apart from middle to middle. */
  pictures?: readonly string[]; every?: number;
  /** Its front ledge and the tops of its ends are ground on. */
  grind?: boolean;
}
export interface Stands {
  /** From its front line to its back wall, and the height of its last row over the front line. */
  depth: number; top: number;
  /** A place on the benches every so many metres, clear of the aisles, looking to the front. */
  seats: (apart?: number) => Place[];
}

const BODIES = {
  timber: { tread: 'tread', riser: 'riser', side: 'deck-pale', wall: 'teal', back: 'timber', under: 'deck-pale' },
  lava: { tread: 'tread-dark', riser: 'riser-dark', side: 'stone', wall: 'stone', back: 'stone', under: 'stone' },
  pale: { tread: 'tread', riser: 'riser', side: 'stone-pale', wall: 'stone-pale', back: 'stone-pale', under: 'stone-pale' },
} as const;

/** Stands along any front line, straight or bent: a ledge to grind, rows of benches in blocks of colour, stepped aisles, end walls whose
 * tops run down with the rows, and a canopy. As they come: 7 rows of .75 x 1.35 m behind a ledge of 1.05 m, 11.3 m deep (12.5 with
 * their masts), 7.6 m to the top of their back wall and 12.7 m to the tips of their shells; the end walls stand .5 m outside the ends
 * of the front line. (Where they fill the inside of a bend, it must be wider than they are deep.) */
export function stands(z: Zone, name: string, front: Curve, o: StandsOptions): Stands {
  const { rows = 7, rise = .75, run = 1.35, wall = 1.05, walk = 1.6, aisle = 1.5, canopy = 'shells', colours = ['coral', 'yellow', 'teal'], ground = 'cream', pattern = 'teeth', body = 'timber', grind = true } = o;
  const f = new Front(front, o.side), total = f.length, paint = BODIES[body], depth = walk + rows * run, top = wall + rows * rise, open = body === 'timber', ends = f.line.closed ? 0 : 1;
  const count = typeof o.aisles === 'number' ? o.aisles : Math.max(1, Math.round(total / 11) - ends), middles = typeof o.aisles === 'object' ? [...o.aisles] : Array.from({ length: count }, (_, i) => total * (i + (ends ? 1 : .5)) / (count + ends));
  const bad = folded(f.line, curve(f.stations.map(s => f.at(s, depth + 1, 0)), f.line.closed)); if (bad) throw new Error(`stands: ${name} fold over themselves near (${bad[0].toFixed(1)}, ${bad[2].toFixed(1)}): the bend of their front is tighter than their ${depth.toFixed(1)} m of depth`);
  const low = (s: number): number => { const p = f.at(s, 0, 0); return o.base === undefined ? 0 : (typeof o.base === 'number' ? o.base : o.base(s / total, p, 0)) - p[1]; };
  // Its steps, from the front ledge to the back wall, and what they stand on, a little into the ground. (Listed to the right of the line.)
  const ribs = (_: number, __: Point, i: number): Rib[] => {
    const b = low(f.stations[i]) - .06, out: XY[] = [[0, b], [0, wall - .17], [-.05, wall - .17], [-.05, wall], [walk, wall]];
    for (let r = 0; r < rows; r++) out.push([walk + r * run, wall + (r + 1) * rise], [walk + (r + 1) * run, wall + (r + 1) * rise]);
    out.push([depth, top + 1.3], [depth + .25, top + 1.3]);
    if (open) out.push([depth + .25, top - .55], [walk, wall - .5], [walk, b]); else out.push([depth + .25, b]);
    return out.map(([x, y]) => [x * f.turn, y]);
  };
  z.loft(name, [paint.wall, 'yellow', 'yellow', paint.tread, ...Array.from({ length: rows }, () => [paint.riser, paint.tread]).flat(), paint.back, paint.back, paint.under], f.line, ribs, { crease: 1, capPaint: paint.side });
  if (grind) z.rail(curve(f.stations.map(s => f.at(s, -.05, wall)), f.line.closed), { bare: true });
  // A row of teeth along the top of its back, a little off the wall.
  const belt = surface(), rear = f.span(0, total).map(s => f.at(s, depth + .28, top + .7)), run0 = distances(curve(rear)), long = whole('band', run0[run0.length - 1]) / run0[run0.length - 1];
  for (let i = 0; i + 1 < rear.length; i++) { const [a, b, u, v] = [rear[i], rear[i + 1], run0[i] * long, run0[i + 1] * long], up = (p: Point): Point => plus(p, [0, .6, 0]); lay(belt, [a, b, up(b), up(a)], [[u, 0], [v, 0], [v, .6], [u, .6]], minus(f.at((f.stations[i]), 1, 0), f.at(f.stations[i], 0, 0))); }
  z.put(`${name} belt`, 'band', belt, SEEN);
  // Benches, in blocks between the aisles, their fronts deep enough to be seen from below.
  const edges = [0, ...middles.flatMap(s => [s - aisle / 2, s + aisle / 2]), total], bench = (r: number, all: readonly (readonly [number, number, string])[]): void => {
    const runs = all.filter(([p, q]) => q - p > .05);
    const x = walk + r * run, y = wall + (r + 1) * rise, at = (s: number, back: number, up: number): Point => f.at(s, x + back, y + up), lie = ([p, q]: readonly [number, number], line: (s: number) => [Point, Point], s: Surface, way: Point): void => { const all = f.span(p, q); for (let i = 0; i + 1 < all.length; i++) { const [a, b] = line(all[i]), [c, d] = line(all[i + 1]); lay(s, [a, c, d, b], undefined, way); } };
    runs.forEach(([p, q, colour], i) => {
      const s = surface(), out = minus(at(p, 0, 0), at(p, 1, 0));
      lie([p, q], v => [at(v, -.09, -.38), at(v, -.09, .1)], s, out); lie([p, q], v => [at(v, -.09, .1), at(v, .62, .1)], s, [0, 1, 0]); lie([p, q], v => [at(v, .62, .1), at(v, .62, -.02)], s, minus([0, 0, 0], out)); lie([p, q], v => [at(v, -.09, -.38), at(v, 0, -.38)], s, [0, -1, 0]);
      for (const [here, there] of [[p, q], [q, p]]) if (here === p ? !i : i === runs.length - 1) { const way = minus(at(here, 0, 0), at(there, 0, 0)); lay(s, [at(here, -.09, -.38), at(here, 0, -.38), at(here, 0, .1), at(here, -.09, .1)], undefined, way); lay(s, [at(here, 0, -.02), at(here, .62, -.02), at(here, .62, .1), at(here, 0, .1)], undefined, way); }
      z.put(name, colour, s);
    });
  };
  for (let k = 0; k + 1 < edges.length; k += 2) {
    const from = edges[k] + .1, to = edges[k + 1] - .1, figures = Math.max(1, Math.round((to - from) / 9)), wide = (to - from) / figures;
    for (let r = 0; r < rows; r++) {
      if (pattern === 'blocks') { bench(r, [[from, to, colours[k / 2 % colours.length]]]); continue; }
      if (pattern === 'slants') {
        const own = colours[k / 2 % colours.length], t = (r + .5) / rows, left = k % 4 === 0, cut = left ? lerp(to, from, t) : lerp(from, to, t);
        bench(r, [[from, cut, left ? own : ground], [cut, to, left ? ground : own]]); continue;
      }
      const runs: [number, number, string][] = []; let at = from;
      for (let t = 0; t < figures; t++) { const half = wide / 2 * (1 - (r + .3) / rows), mid = from + (t + .5) * wide; runs.push([at, mid - half, ground], [mid - half, mid + half, colours[(k / 2 * figures + t) % colours.length]]); at = mid + half; }
      bench(r, [...runs, [at, to, ground]]);
    }
  }
  // Steps up the aisles: two on each row, bent where the front is.
  for (const s of middles) for (let r = 0; r < rows; r++) {
    const x = walk + r * run, y = wall + r * rise, w = aisle / 2, wide = f.span(s - w, s + w), part = [[-.9, -.02], [-.9, rise / 3], [-.45, rise / 3], [-.45, rise * 2 / 3], [0, rise * 2 / 3]] as const, step = surface(), at = (q: number, [a, b]: XY): Point => f.at(q, x + a, y + b), out = minus(at(s, [0, 0]), at(s, [1, 0]));
    for (let v = 0; v + 1 < wide.length; v++) for (let i = 0; i < 4; i++) lay(step, [at(wide[v], part[i]), at(wide[v + 1], part[i]), at(wide[v + 1], part[i + 1]), at(wide[v], part[i + 1])], undefined, i % 2 ? [0, 1, 0] : out);
    for (const k of [-1, 1]) for (const [d0, d1, h] of [[-.9, -.45, rise / 3], [-.45, 0, rise * 2 / 3]]) lay(step, [at(s + k * w, [d0, -.02]), at(s + k * w, [d1, -.02]), at(s + k * w, [d1, h]), at(s + k * w, [d0, h])], undefined, minus(at(s + k, [0, 0]), at(s, [0, 0])));
    z.put(`${name} aisle`, 'white', step);
  }
  if (ends) for (const end of [0, 1]) cheek(z, name, f, end ? total : 0, { depth, top, wall, walk, open, low: low(end ? total : 0), paint: paint.side, grind });
  if (open) frame(z, name, f, { depth, top, wall, walk, low });
  const roof = { depth, top, rows, run, rise, wall, walk, colours, low };
  if (canopy === 'shells') shells(z, name, f, roof); else if (canopy === 'thatch') longhouse(z, name, f, roof); else if (canopy === 'awning') awnings(z, name, f, roof); else if (canopy === 'sails') sails(z, name, f, roof);
  if (o.pictures?.length) {
    const n = Math.max(1, Math.floor(total / (o.every ?? 5.2))), half = Math.min(1.72, total / n / 2 - .1), high = Math.min(.86, wall - .22);
    for (let i = 0; i < n; i++) { const m = (i + .5) * total / n, all = f.span(m - half, m + half), s = surface(), left = f.turn < 0; for (let k = 0; k + 1 < all.length; k++) { const [a, b] = left ? [all[k], all[k + 1]] : [all[k + 1], all[k]], u = (v: number): number => (left ? v - m + half : m + half - v) / half / 2, y = (wall - .17 - high) / 2; lay(s, [f.at(a, -.03, y), f.at(b, -.03, y), f.at(b, -.03, y + high), f.at(a, -.03, y + high)], [[u(a), 0], [u(b), 0], [u(b), 1], [u(a), 1]], minus(f.at(a, 0, 0), f.at(a, 1, 0))); } z.put(`${name} picture ${i + 1}`, o.pictures[i % o.pictures.length], s, SEEN); }
  }
  const seats = (apart = 1.15): Place[] => edges.flatMap((_, k) => k % 2 ? [] : Array.from({ length: rows }, (_, r) => r).flatMap(r => {
    const from = edges[k] + .5, long = edges[k + 1] - .5 - from, n = Math.max(1, Math.floor(long / apart));
    return steps(n).slice(1).map((t): Place => { const s = from + long * (t - .5 / n), p = f.at(s, walk + r * run + .3, wall + (r + 1) * rise + .1), q = f.at(s, walk + r * run - .7, 0); return [...p, Math.atan2(q[0] - p[0], p[2] - q[2]) / RAD]; });
  }));
  return { depth, top, seats };
}

interface Rake { depth: number; top: number; wall: number; walk: number; low: (s: number) => number }
/** The wall at an end of a stand: its top runs down with the rows, to be ground, and sweeps up at the back like a prow. */
function cheek(z: Zone, name: string, f: Front, s: number, o: Omit<Rake, 'low'> & { open: boolean; low: number; paint: string; grind: boolean }): void {
  const { depth, top, wall, walk, open, paint } = o, low = o.low - .06, end = s > 0, back = depth + .25, y0 = wall + .3, y1 = top + 1.3, line = (x: number): number => lerp(y0, y1, x / depth), wide = .5, t = f.thing(z, `${name} end`, s), k = Math.sign(dot(minus(f.at(end ? s : .5, 0, 0), f.at(end ? s - .5 : 0, 0, 0)), minus(t.at([1, 0, 0]), t.at([0, 0, 0])))) * (end ? 1 : -1);
  // (drawn as one looks at the stand's end: back is to the right)
  const side = new Thing(z, `${name} end`, ([a, u, out]) => t.at([k * (out + wide), u, -a])), band = .62;
  const lower: XY[] = [[0, low], [0, y0 - band], [back, line(back) - band], ...(open ? [[back, top - .62], [walk - .1, wall - .58], [walk - .1, low]] as XY[] : [[back, low]] as XY[])];
  side.board('', paint, lower, 0, wide);
  // the band along its top, a row of teeth, and the prow at the back
  const strip = surface(), slope = Math.hypot(back, line(back) - y0), w = whole('band', slope), at = (x: number, u: number, d: number): Point => side.at([x, u, d]);
  for (const d of [.03, -wide - .03]) lay(strip, [at(-.03, y0 - band, d), at(back, line(back) - band, d), at(back, line(back), d), at(-.03, y0, d)], [[0, 0], [w, 0], [w, .6], [0, .6]], minus(at(0, 0, d), at(0, 0, -wide / 2)));
  side.put('', 'band', strip);
  const cap = surface(); lay(cap, [at(-.03, y0, .03), at(back, line(back), .03), at(back, line(back), -wide - .03), at(-.03, y0, -wide - .03)], undefined, [0, 1, 0]); lay(cap, [at(-.03, y0 - band, .03), at(-.03, y0, .03), at(-.03, y0, -wide - .03), at(-.03, y0 - band, -wide - .03)], undefined, minus(at(-1, 0, 0), at(0, 0, 0)));
  lay(cap, [at(back, line(back) - band, .03), at(back, line(back), .03), at(back, line(back), -wide - .03), at(back, line(back) - band, -wide - .03)], undefined, minus(at(1, 0, 0), at(0, 0, 0)));
  lay(cap, [at(-.03, y0 - band, .03), at(back, line(back) - band, .03), at(back, line(back) - band, -wide - .03), at(-.03, y0 - band, -wide - .03)], undefined, [0, -1, 0]);
  side.put('', 'yellow', cap);
  side.board('prow', 'timber', [[depth - 1.5, line(depth - 1.5) - .3], [back + .16, y1 - 1.2], [back + .5, y1 + .3], [back + .62, y1 + 1.35], [back + .3, y1 + 2.1], [back - .06, y1 + 2.2], [back - .08, y1 + 1.35], [back - .45, y1 + .7], [depth - .9, line(depth - .9) + .3]], -wide / 2 + .17, .34);
  if (o.grind) z.rail(curve([side.at([0, y0, -wide / 2]), side.at([depth - 1.2, line(depth - 1.2), -wide / 2])]), { bare: true });
}
/** The timber a stand is held up by: posts on stone, raking beams, braces and ties. */
function frame(z: Zone, name: string, f: Front, o: Rake): void {
  const { depth, top, wall, walk, low } = o, bays = Math.max(1, Math.round(f.length / 5)), back = depth + .05, under = (x: number): number => wall - .5 + (x - walk) * (top - .05 - wall) / (depth + .25 - walk), n = f.line.closed ? bays : bays + 1, spots = Array.from({ length: n }, (_, i) => f.line.closed ? f.length * i / bays : lerp(.35, f.length - .35, i / bays));
  spots.forEach((s, i) => {
    const b = low(s), t = f.thing(z, `${name} frame`, s), mid = lerp(walk, depth, .52), y = (x: number): number => under(x);
    t.beam('', 'timber', [0, y(walk - .12) - .16, .12 - walk], [0, y(back) - .16, -back], .24, .42);
    for (const [x, w] of [[mid, .26], [back, .32]]) { t.beam('', 'timber', [0, b, -x], [0, y(x) - .1, -x], w); t.solid('foot', 'rock', [square(0, b - .05, -x, .46), square(0, b + .38, -x, .34)]); }
    t.beam('brace', 'timber', [0, b + .7, -back + .1], [0, y(mid) - .5, -mid - .1], .16, .2);
    if (i + 1 < n || f.line.closed) {
      const s2 = f.line.closed && i + 1 === n ? f.length - 1e-3 : spots[i + 1], q = Thing.along(z, `${name} frame`, f.at(s, back, 0), f.at(s2, back, 0)), w = far(f.at(s, back, 0), f.at(s2, back, 0)) / 2, h = y(back) - .7;
      q.beam('', 'timber', [-w, h, 0], [w, h, 0], .14, .3);
      if (i % 2 === 0) for (const k of [-1, 1]) q.beam('brace', 'timber', [-k * (w - .1), b + .6, k * .11], [k * (w - .1), h - .1, k * .11], .12, .2);
    }
  });
}

interface Roof extends Rake { rows: number; run: number; rise: number; colours: readonly string[] }
/** A row of great shells of striped cloth behind the last row, open to the front, each stayed from a mast behind it. */
function shells(z: Zone, name: string, f: Front, o: Roof): void {
  const { depth, top, colours, low } = o, bays = Math.max(1, Math.round(f.length / 6.6)), y = top + 1.1;
  for (let b = 0; b < bays; b++) {
    const s = (b + .5) * f.length / bays, half = far(f.at(b * f.length / bays, depth, 0), f.at((b + 1) * f.length / bays, depth, 0)) * .455, t = f.thing(z, name, s, depth, y), at = shell(t, 'canopy', `awning-${colours[b % colours.length]}`, { half: Math.min(3.7, half), long: Math.min(5.5, half * 1.95), tilt: 52, dish: .95 });
    // the mast it is stayed from, and the stays
    t.pole('mast', 'bamboo', [[0, low(s) - y, -.54], [0, 3.8, -1.27]], .15);
    for (const a of [-48, 0, 48]) t.pole('stay', 'cream', [[0, 3.7, -1.25], plus(at(a, .82), [0, .1, -.1])], .03, { ...SEEN, sides: 3 });
  }
}
/** A long thatched roof on bamboo over the upper rows, its ridge rising at both ends. */
function longhouse(z: Zone, name: string, f: Front, o: Roof): void {
  const { depth, top, wall, walk, run, rise, rows, low } = o, t = new Thing(z, name, p => p), n = Math.max(6, Math.round(f.length / 2) * 2), spots = steps(n).map(q => q * f.length), sweep = (q: number): number => 1.1 * Math.abs(2 * q - 1) ** 3;
  const over = Math.min(.8, f.length * .03), at = (i: number, back: number, up: number): Point => { const q = i / n, s = lerp(-over, f.length + over, q), a = f.at(Math.min(Math.max(s, .01), f.length - .01), back, up), b = f.at(Math.min(Math.max(s, .01), f.length - .01) + (s < 0 ? .5 : -.5), back, up); return s < 0 || s > f.length ? plus(a, unit(minus(a, b)), Math.max(-s, s - f.length)) : a; };
  const ridge = spots.map((_, i) => at(i, depth - 1.6, top + 5.3 + sweep(i / n))), eave = (back: number, up: number): Point[] => spots.map((_, i) => at(i, back, top + up + sweep(i / n) * .5));
  thatch(t, 'roof', ridge, eave(depth - 7, 3.1)); thatch(t, 'roof', ridge, eave(depth + 1.5, 3.3), { courses: 2 });
  t.pole('ridge', 'trunk', ridge.map(p => plus(p, [0, .3, 0])), .27);
  const bays = Math.max(1, Math.round(f.length / 5.5)), r = Math.max(0, rows - 4), x = walk + r * run + .95, y = wall + (r + 1) * rise;
  for (const q of steps(bays)) { const s = lerp(.7, f.length - .7, q), p = f.thing(z, name, s); p.pole('posts', 'bamboo', [[0, low(s), -depth - .5], [0, top + 4, -depth - .5]], .15); p.pole('posts', 'bamboo', [[0, y, -x], [0, top + 3.75, -x + .25]], .13); p.beam('beams', 'timber', [0, top + 3.6, -x + .6], [0, top + 4.15, -depth - .9], .16, .28); }
}
/** Striped awnings in a row, one to a bay, each a shallow arch between its poles with a scalloped edge. */
function awnings(z: Zone, name: string, f: Front, o: Roof): void {
  const { depth, top, colours, walk, wall, run, rise, rows, low } = o, bays = Math.max(1, Math.round(f.length / 5.2)), r = Math.max(0, rows - 4), x = walk + r * run + .95, y = wall + (r + 1) * rise;
  for (let b = 0; b < bays; b++) {
    const s = (b + .5) * f.length / bays, t = f.thing(z, name, s), half = f.length / bays / 2 - .12, n = 2 * Math.max(3, Math.round(half / .72)) + 1, paint = `awning-${colours[b % colours.length]}`;
    const at = (q: number, d: number): Own => { const r = lerp(-half, half, q), arch = .55 * (1 - (2 * q - 1) ** 2); return [r * lerp(1.04, 1, d), top + lerp(4.6, 3.2, d) + arch, lerp(-depth - .7, -x + .7, d)]; };
    t.put('canopy', paint, sheet(steps(n).map(q => [0, 1].map(d => t.at(at(q, d)))), .15, 1), SEEN);
    valance(t, 'valance', paint, steps(n).map(q => plus(at(q, 1), [0, 0, .06])), .62); valance(t, 'valance', paint, steps(n).map(q => plus(at(q, 0), [0, 0, -.06])), .5);
  }
  for (const q of steps(bays)) { const s = lerp(.15, f.length - .15, q), p = f.thing(z, name, s); p.pole('posts', 'bamboo', [[0, low(s), -depth - .62], [0, top + 4.75, -depth - .62]], .13); p.pole('posts', 'bamboo', [[0, y, -x + .5], [0, top + 3.35, -x + .5]], .12); }
}
/** Tight sails between tall masts at the back and short ones in the rows. */
function sails(z: Zone, name: string, f: Front, o: Roof): void {
  const { depth, top, walk, wall, low } = o, bays = Math.max(1, Math.round(f.length / 9)), cloths = ['net-cream', 'flag-teeth', 'net-cream', 'flag-swell'];
  const mast = (s: number, back: number, foot: number, up: number): Point => { const p = f.thing(z, name, s); p.pole('posts', 'timber', [[0, foot, -back], [0, up, -back - .35]], q => lerp(.2, .11, q)); return p.at([0, up - .25, -back - .33]); };
  const backs = steps(bays).map((q, i) => { const s = lerp(.5, f.length - .5, q); return mast(s, depth + .55, low(s), top + (i % 2 ? 4.2 : 6.6)); }), fronts = steps(bays).slice(1).map((q, i) => mast(lerp(.5, f.length - .5, q - .5 / bays), walk * .5, wall, top + (i % 2 ? 2.2 : 3.4)));
  fronts.forEach((c, i) => { const [a, b] = [backs[i], backs[i + 1]]; z.quad(`${name} sail`, cloths[i % cloths.length], [a, b, c, plus(c, [0, -.01, 0])]); });
}

// ---- seats on what is already there ------------------------------------------------------------------------------

export interface TerraceOptions {
  /** The side of the edge the terrace is on. */
  side: Side;
  /** So many rows, each so far behind the one before and so far over it (the steps they lie on). */
  rows?: number; run?: number; rise?: number;
  /** How far the first is from the edge, and how long a seat is. */
  back?: number; long?: number;
  colours?: readonly string[];
  /** How many of its places have a cushion (0 to 1). */
  cushions?: number; seed?: number;
}
/** Seat boards on sleepers along a terrace's edge or the steps of a stair, with a cushion here and there. */
export function terraceSeats(z: Zone, name: string, edge: Curve, o: TerraceOptions): void {
  const { rows = 1, run = 1.44, rise = .72, back = .5, long = 3.4, colours = ['coral', 'yellow', 'teal'], cushions = .45, seed = 1 } = o, f = new Front(edge, o.side), n = Math.max(1, Math.floor((f.length + .3) / long)), each = f.length / n, roll = dice(seed);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const from = i * each + .25, to = (i + 1) * each - .25, b = back + r * run, u = r * rise, own = (i + r) % colours.length;
    z.put(name, colours[own], course(f, [[b, u + .1], [b, u + .25], [b + .7, u + .25], [b + .7, u + .1]], from, to));
    for (const s of [from + .45, to - .45]) f.thing(z, `${name} sleepers`, s, b, u).box('', 'timber', [-.11, .11], [-.04, .12], [-.62, -.08], SEEN);
    for (let s = from + .55; s < to - .4; s += 1.1) if (roll() < cushions) cushion(f.thing(z, `${name} cushions`, s, b + .34, u + .25).askew((roll() - .5) * .2, 0, 0, (roll() - .5) * 40), colours[(own + 1 + Math.floor(roll() * (colours.length - 1))) % colours.length]);
  }
}
/** A plump square cushion. */
function cushion(t: Thing, paint: string): void { t.solid('', paint, [square(0, -.01, 0, .29), square(0, .11, 0, .37), square(0, .25, 0, .24)], SEEN); }

// ---- the judges' tower -------------------------------------------------------------------------------------------

const star = (points: number, out: number, into: number): XY[] => steps(points * 2).slice(1).map((v, i) => { const r = i % 2 ? out : into; return [r * Math.sin(v * 2 * Math.PI), r * Math.cos(v * 2 * Math.PI)]; });
/** The three judges, from the left: their colours and their marks (a leaf, a sun, a bolt). */
const JUDGES: readonly { paint: string; mark: readonly XY[] }[] = [
  { paint: 'judge-moss', mark: [[0, -.55], [.34, -.26], [.42, .06], [.3, .36], [0, .62], [-.3, .36], [-.42, .06], [-.34, -.26]] },
  { paint: 'judge-sol', mark: star(8, .58, .36) },
  { paint: 'judge-voss', mark: [[-.14, -.62], [.4, .12], [.09, .13], [.22, .62], [-.38, -.08], [-.07, -.09]] },
];

/** A steep stair down from an edge at (0, high, 0), landing in front of it. */
function flight(t: Thing, high: number, run: number, wide: number): void {
  const n = Math.round(high / .34), w = wide / 2;
  for (let i = 1; i < n; i++) { const u = high * i / n, o = run * (1 - i / n); t.box('stair', 'deck-pale', [-w, w], [u - .1, u], [o - .04, o + .4]); }
  for (const k of [-w, w]) {
    t.beam('stair sides', 'timber', [k, .08, run + .12], [k, high - .14, .02], .16, .42);
    t.pole('stair rail', 'bamboo', [[k, 1.62, run - .05], [k, high + 1.55, -.05]], .075, SEEN);
    t.beam('stair posts', 'timber', [k, 0, run - .05], [k, 1.7, run - .05], .24);
  }
}
/** A balcony's rail along a line on the plan (right and out): posts, boards, and a handrail of bamboo. */
function balcony(t: Thing, line: readonly XY[], u: number, paint: string): void {
  const post = ([r, o]: XY): void => t.beam('rail posts', 'timber', [r, u - .02, o], [r, u + 1.66, o], .2);
  line.slice(1).forEach((b, i) => {
    const a = line[i], long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 2.4));
    t.plank('rail', paint, a, b, [u + .14, u + 1], .09); t.pole('handrail', 'bamboo', [[a[0], u + 1.56, a[1]], [b[0], u + 1.56, b[1]]], .09);
    for (let k = 1; k < n; k++) post([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
  });
  line.forEach(post);
}

export interface TowerOptions {
  /** Where its stair comes down (as one looks at its face). */
  stair?: 'back' | 'left' | 'right';
  /** The edge of its stone foot is ground on. */
  grind?: boolean;
  /** The two cloths under its corners. */
  banners?: readonly [string, string] | null;
}
export interface Tower {
  /** Where lines of pennants and lights may be tied: the head of its prow, the front corners of its eaves, the back of its ridge. */
  prow: Point; left: Point; right: Point; back: Point;
  /** The judges' seats, and the way each looks: Moss, Sol, Voss. */
  seats: Place[];
}
/** THE JUDGES' TOWER: a high desk for three on piers of lava stone, under a thatched roof that comes forward like the bow of a
 * great canoe. 10 x 8 m on the ground (and 3.7 m more for its stair), 14.2 m to the head of its prow. */
export function judgesTower(z: Zone, name: string, place: Place, o: TowerOptions = {}): Tower {
  const { stair = 'back', grind = true, banners = ['flag-rays', 'flag-rays'] } = o, t = Thing.at(z, name, place), rear = t.askew(0, 0, 0, 180), sides = [-1, 1] as const, deck = 5.2;
  // its foot, with an edge to grind
  const edge = oblong(4.95, 3.95, 1);
  t.slab('foot', { top: 'stone', side: 'stone' }, oblong(4.88, 3.88, 1), [-.15, .4], .14); t.slab('foot', { top: 'tread-dark', side: 'yellow', under: 'stone' }, edge, [.36, .52]);
  if (grind) z.rail(curve(edge.map(([r, d]) => t.at([r, .52, d])), true), { bare: true });
  // the piers, the posts on them, and the braces that carry the deck
  for (const k of sides) for (const j of sides) {
    t.solid('piers', 'stone', [square(k * 3.72, .5, j * 2.72, .82), square(k * 3.52, 3.1, j * 2.55, .54)]);
    t.solid('caps', 'rock', [square(k * 3.52, 3.07, j * 2.55, .7), square(k * 3.52, 3.36, j * 2.55, .6)]);
    t.beam('posts', 'timber', [k * 3.52, 3.3, j * 2.55], [k * 3.52, deck - .24, j * 2.55], .46);
    t.beam('braces', 'timber', [k * 3.6, 3.6, j * 2.55], [k * 4.8, deck - .45, j * 2.55], .24, .28); t.beam('braces', 'timber', [k * 3.52, 3.6, j * 2.62], [k * 3.52, deck - .45, j * 3.85], .24, .28);
    t.beam('posts', 'timber', [k * 3.7, deck - .05, j * 2.6], [k * 4.1, 7.95, j * 2.75], .36);
  }
  // the room below, its door, and the scoreboard
  t.box('room', 'timber', [-2.8, 2.8], [.5, deck - .3], [-2.4, 2.3]); t.box('sill', 'stone', [-2.88, 2.88], [.5, 1.2], [2.2, 2.92]);
  for (const k of sides) t.plank('mats', 'mat', [k * 2.84, -1.85], [k * 2.84, 1.8], [.95, 4.45], .1);
  rear.board('door', 'teal', [[-2.3, .5], [-.7, .5], [-.7, 4], [-2.3, 4]], 2.5, .07); rear.board('door frame', 'cream', [[-2.5, .5], [-.5, .5], [-.5, 4.2], [-2.5, 4.2]], 2.45, .1);
  t.board('board', 'cream', oblong(2.72, 1.44, .3, 0, 2.99), 2.66, .4); t.picture('score-board', [0, 2.99, 2.69], 4.8, 2.4);
  // the deck
  t.slab('deck', { top: 'deck-pale', side: 'timber', under: 'timber' }, [[-4.6, -3.8], [4.6, -3.8], [4.6, 3.8], [-4.6, 3.8]], [deck - .34, deck]);
  for (const k of sides) { t.beam('beams', 'timber', [k * 3.52, deck - .54, -4.35], [k * 3.52, deck - .54, 4.4], .3, .42); t.beam('beams', 'timber', [-5.15, deck - .5, k * 2.55], [5.15, deck - .5, k * 2.55], .3, .4); }
  for (const k of sides) { t.plank('teeth', 'band', [-4.6, k * 3.85], [4.6, k * 3.85], [deck - .52, deck + .08], .1); t.plank('teeth', 'band', [k * 4.65, -3.8], [k * 4.65, 3.8], [deck - .52, deck + .08], .1); }
  // the desk: three panels, three marks, three high-backed chairs
  const seats = JUDGES.map(({ paint, mark }, i): Place => {
    const turn = (1 - i) * 13, d = t.askew((i - 1) * 2.52, deck, i === 1 ? 3.05 : 3.33, turn);
    d.board(`desk ${i + 1}`, paint, [[-1.24, .02], [1.24, .02], [1.27, 1.42], [-1.27, 1.42]], 0, .16, { lean: .1 }); d.board('marks', 'cream', mark.map(([r, u]) => [r, u + .73] as XY), .06, .1, { ...SEEN, lean: .1 });
    d.box('desk top', 'cream', [-1.34, 1.34], [1.42, 1.56], [-.95, .32]);
    d.board(`chair ${i + 1}`, paint, [[-.56, .2], [.56, .2], [.62, 1.3], [.92, 1.72], [.98, 2.2], [.76, 2.66], [.3, 2.92], [-.3, 2.92], [-.76, 2.66], [-.98, 2.2], [-.92, 1.72], [-.62, 1.3]], -1.8, .2); d.box(`chair ${i + 1}`, paint, [-.56, .56], [0, 1.02], [-1.85, -1.1]);
    const [x, y, zz] = d.at([0, 1.02, -1.4]); return [x, y, zz, (place[3] ?? 180) - turn];
  });
  // the balcony round the back, open where the stair comes up
  const gap = { back: [-2.5, -.5], left: [-2.4, -.4], right: [-2.4, -.4] }[stair];
  const round3: XY[][] = [[[3.98, 3.62], [4.48, 3.62]], [[4.48, 3.62], [4.48, -3.68]], [[4.48, -3.68], [-4.48, -3.68]], [[-4.48, -3.68], [-4.48, 3.62]], [[-4.48, 3.62], [-3.98, 3.62]]], open = { right: 1, back: 2, left: 3 }[stair];
  round3.forEach(([a, b], i) => { if (i !== open) return balcony(t, [a, b], deck, 'teal'); const at = (v: number): XY => stair === 'back' ? [v, a[1]] : [a[0], v], [p, q] = stair === 'left' ? gap : [gap[1], gap[0]]; balcony(t, [a, at(p)], deck, 'teal'); balcony(t, [at(q), b], deck, 'teal'); });
  flight(stair === 'back' ? rear.askew(1.5, 0, 3.8) : t.askew(stair === 'left' ? -4.6 : 4.6, 0, -1.4, stair === 'left' ? -90 : 90), deck, 3.6, 1.76);
  // the wall behind them, and the roof
  t.board('wall', 'cream', [[-2.9, deck], [2.9, deck], [2.9, 8.8], [0, 10.8], [-2.9, 8.8]], -.7, .2);
  const spots = steps(6), ridge = spots.map((q): Own => [0, 10.85 + .7 * Math.max(0, 1 - q / .4) ** 2 + 1.8 * Math.max(0, (q - .4) / .6) ** 2, lerp(-5, 5.9, q)]), eave = (k: number): Own[] => spots.map(q => [k * 4.7, 7.75 + .35 * (2 * q - 1) ** 2, lerp(-4.2, 4.5, q)]);
  for (const k of sides) {
    thatch(t, k < 0 ? 'roof left' : 'roof right', ridge, eave(k)); t.beam('plates', 'timber', [k * 4.12, 7.93, -3.9], [k * 4.12, 7.93, 4.15], .28, .3); t.beam('plates', 'timber', [-4.4, 8.07, k > 0 ? 3.5 : -2.8], [4.4, 8.07, k > 0 ? 3.5 : -2.8], .3, .34);
    // the boards along its gables: they cross at the ridge
    for (const i of [0, 6]) { const a = ridge[i], b = eave(k)[i], d = (i ? .09 : -.09) + k * .012; t.bent(`gable boards ${k < 0 ? 1 : 2}`, 'timber', [-.17, 0, .33, .66, 1.05].map((q): Own => plus(mix(a, b, q), [0, -.13 - .22 * 4 * Math.max(0, q * (1 - q)), d])), .18, .52); }
  }
  t.pole('ridge', 'trunk', ridge.map((p): Own => plus(p, [0, .37, 0])), .3); for (const i of [1, 3, 5]) t.pole('ridge ropes', 'cream', [plus(mix(ridge[i], ridge[i - 1], .12), [0, .37, 0]), plus(mix(ridge[i], ridge[i + 1], .12), [0, .37, 0])], .37, SEEN);
  // (the prow is drawn from the side: forward is to the left)
  t.askew(0, 0, 0, 90).board('prow', 'timber', [[-4.7, 11.7], [-5.7, 12.1], [-6.5, 12.75], [-7.02, 13.5], [-7.1, 14.15], [-6.6, 13.8], [-6.2, 13.45], [-5.7, 13.15], [-4.8, 12.65]], .19, .38, { edge: 'coral' });
  t.askew(0, 0, 0, 90).board('stern', 'timber', [[4, 11.2], [4.9, 11.35], [5.6, 11.75], [6, 12.4], [5.95, 12.95], [5.5, 12.55], [4.9, 12.2], [4, 11.85]], .19, .38, { edge: 'coral' });
  // its gables: rays in front, boards at the back
  const lean = .13, wide = 4.32, base = 8.15, high = 3.85, out = 3.62 - lean * base, hit = (d: number): XY => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD), l = wide * high / (high * Math.abs(c) + wide * s); return [c * l, base + s * l]; };
  for (let i = 0; i < 9; i++) t.board('rays', i % 2 ? 'coral' : 'cream', [[0, base], hit(i * 20), ...(i === 4 ? [[0, base + high] as XY] : []), hit(i * 20 + 20)], out, .16, { ...SEEN, lean });
  t.board('sign', 'timber', oblong(2.5, .69, .16, 0, 8.9), out + .14, .16, { ...SEEN, lean }); t.picture('judges-sign', [0, 8.9, out + lean * 8.9 + .17], 4.8, 1.2, lean);
  rear.board('gable', 'deck-pale', [[-4.2, 8.1], [4.2, 8.1], [0, 11.15]], 2.9, .16, SEEN);
  if (banners) [-1, 1].forEach((k, i) => t.cloth(banners[i], [k * 3.72 - .6, deck - .62, 4], 1.2, 3.1));
  return { prow: t.at([0, 13.6, 6.8]), left: t.at([-4.6, 7.9, 4.4]), right: t.at([4.6, 7.9, 4.4]), back: t.at([0, 12.6, -5.8]), seats };
}

// ---- the start gate ----------------------------------------------------------------------------------------------

export interface ArchOptions {
  /** The width left to ride through between its feet. */
  wide?: number;
  /** The height left to ride under. */
  clear?: number;
  /** What is painted on its back. */
  back?: 'sign-invitational' | 'sign-start' | 'none';
  /** Two bowls of fire beside it. */
  fire?: boolean;
}
/** The start gate: 'sign-invitational' under a thatched hat, between two feet of lava stone and two carved prows. One rides through
 * it: 8.1 m clear between its feet unless `wide` says more, 12 m over them, 15 m from tip to tip of its prows and 9.2 m high. */
export function startArch(z: Zone, name: string, place: Place, o: ArchOptions = {}): { left: Point; right: Point } {
  const { clear = 3.8, wide = 8.1, back = 'sign-invitational', fire = true } = o, t = Thing.at(z, name, place), rear = t.askew(0, 0, 0, 180), h = clear, e = (wide - 8.1) / 2, sides = [-1, 1] as const, apart = (line: readonly XY[]): XY[] => line.map(([r, u]) => [r + e, u]);
  for (const k of sides) {
    const side = k > 0 ? t : rear;
    t.solid('feet', 'stone', [square(k * (5 + e), -.3, 0, .95, 1.25), square(k * (4.95 + e), 1.5, 0, .68, .9)]); t.solid('caps', 'rock', [square(k * (4.95 + e), 1.46, 0, .82, 1.04), square(k * (4.95 + e), 1.76, 0, .72, .94)]);
    for (const j of sides) t.beam('posts', 'timber', [k * (4.6 + e), 1.7, j * .56], [k * (4.45 + e), h + 3.45, j * .42], .36);
    // a prow, curving out and up, and the painted board along it
    side.board('prows', 'timber', apart([[4.8, 1.72], [5.62, 1.72], [5.56, h - .6], [5.72, h + 1], [6.12, h + 2.4], [6.75, h + 3.5], [7.5, h + 4.25], [6.72, h + 4.1], [5.9, h + 3.45], [5.3, h + 2.5], [4.92, h + 1.2], [4.8, h - .4]]), .2, .4);
    side.board('prow boards', 'coral', apart([[5, 1.9], [5.42, 1.9], [5.36, h - .6], [5.5, h + 1], [5.86, h + 2.3], [6.3, h + 3.1], [5.72, h + 2.75], [5.3, h + 1.95], [5.08, h + 1], [5, h - .4]]), .26, .52, SEEN);
    if (fire) brazier(z, `${name} fire`, [...t.at([k * (6.9 + e), 0, 1.3]), place[3]] as unknown as Place);
  }
  // the board, and the beams it is held by
  t.board('board', 'timber', oblong(4.2, 1.34, .24, 0, h + 1.66), .2, .4); t.picture('sign-invitational', [0, h + 1.66, .23], 8, 2.4);
  if (back === 'sign-invitational') rear.picture(back, [0, h + 1.66, .23], 8, 2.4); else if (back === 'sign-start') { rear.board('back', 'cream', oblong(3.72, 1.06, .26, 0, h + 1.66), .28, .1); rear.picture(back, [0, h + 1.66, .31], 7, 1.75); }
  t.beam('beams', 'timber', [-5.75 - e, h + .16, 0], [5.75 + e, h + .16, 0], .62, .32); t.beam('beams', 'timber', [-6.3 - e, h + 3.16, 0], [6.3 + e, h + 3.16, 0], .62, .34);
  // its hat
  const spots = steps(6).map(v => v * 2 - 1), ridge = spots.map((v): Own => [v * (5.6 + e), h + 4.15 + .75 * Math.abs(v) ** 3, 0]), eave = (k: number): Own[] => spots.map(v => [v * (5.3 + e), h + 3.22 + .4 * Math.abs(v) ** 3, k * 1.55]);
  for (const k of sides) thatch(t, k < 0 ? 'hat back' : 'hat front', ridge, eave(k), { courses: 2, thick: .3, sag: .1 });
  t.pole('hat ridge', 'trunk', ridge.map(([r, u, d]): Own => [r * 1.05, u + .26, d]), .24); for (const i of [1, 3, 5]) t.pole('hat ropes', 'cream', [[ridge[i][0] - .17, ridge[i][1] + .27, 0], [ridge[i][0] + .17, ridge[i][1] + .27, 0]], .31, SEEN);
  return { left: t.at([-6.2 - e, h + 3, 0]), right: t.at([6.2 + e, h + 3, 0]) };
}
/** A bowl of fire on a stone foot. */
export function brazier(z: Zone, name: string, place: Place, o: { height?: number } = {}): void {
  const { height = 1.7 } = o, t = Thing.at(z, name, place), h = height;
  t.solid('foot', 'stone', [square(0, -.2, 0, .62), square(0, h - .34, 0, .36)]); t.solid('foot cap', 'rock', [square(0, h - .36, 0, .5), square(0, h - .12, 0, .42)]);
  t.solid('bowl', 'dark', [round(0, h - .14, 0, .3), round(0, h + .1, 0, .62), round(0, h + .5, 0, .84), round(0, h + .5, 0, .68), round(0, h + .34, 0, .5)]);
  // (low red tongues round a tall yellow one)
  for (const [r, d, wide, tall, tip, paint] of [[0, 0, .5, 1.75, .2, 'flame'], [.34, .22, .3, .8, .2, 'lava-glow'], [-.36, .16, .32, 1, -.2, 'lava-glow'], [.1, -.38, .32, .9, .05, 'lava-glow']] as const) t.solid('flame', paint, [round(r, h + .3, d, wide * .8, 6), round(r, h + .3 + tall * .3, d, wide, 6), round(r + tip * .1, h + .3 + tall * .58, d, wide * .66, 6), round(r + tip * .55, h + .3 + tall * .82, d, wide * .28, 6), round(r + tip, h + .3 + tall, d, 0, 6)], { ...SEEN, shadow: false });
}

// ---- the scoreboard ----------------------------------------------------------------------------------------------

/** 'score-board' on two masts, a striped shell over it, and a walk with a ladder behind it. `height` is the height of its lower edge. */
export function scoreboard(z: Zone, name: string, place: Place, o: { height?: number; shell?: string } = {}): { left: Point; right: Point } {
  const { height = 3.2, shell: cloth = 'awning-coral' } = o, t = Thing.at(z, name, place), rear = t.askew(0, 0, 0, 180), u = height + 1.4, sides = [-1, 1] as const;
  for (const k of sides) {
    t.solid('feet', 'rock', [square(k * 3, -.15, 0, .66), square(k * 3, .5, 0, .48)]); t.solid('feet', 'rock', [square(k * 3, -.15, -2.3, .5), square(k * 3, .3, -2.3, .36)]);
    t.beam('posts', 'timber', [k * 3, .4, 0], [k * 2.9, u + 2.5, 0], .42); t.beam('braces', 'timber', [k * 3, .25, -2.3], [k * 2.94, height + .9, -.2], .26, .3);
  }
  t.board('board', 'cream', oblong(2.7, 1.44, .3, 0, u), .42, .34); t.picture('score-board', [0, u, .45], 4.8, 2.4);
  rear.board('planks', 'deck-pale', oblong(2.62, 1.38, .26, 0, u), .02, .12);
  t.beam('beams', 'timber', [-3.6, height - .22, .1], [3.6, height - .22, .1], .5, .32); t.beam('beams', 'timber', [-3.7, u + 1.62, .1], [3.7, u + 1.62, .1], .5, .34);
  shell(t.askew(0, u + 1.72, .32), 'crown', cloth, { half: 3.3, long: 2.9, tilt: 84, dish: .4 });
  // the keeper's walk
  t.slab('walk', { top: 'deck-pale', side: 'timber', under: 'timber' }, [[-2.7, -1.6], [2.7, -1.6], [2.7, -.24], [-2.7, -.24]], [height - .42, height - .2]);
  balcony(t, [[-1.5, -1.52], [2.62, -1.52]], height - .2, 'teal');
  for (const k of [-.36, .36]) rear.beam('ladder', 'timber', [2.05 + k, -.05, 2.5], [2.05 + k, height + 1.1, 1.42], .1, .14);
  for (let v = .5; v < height - .2; v += .42) { const d = lerp(2.5, 1.42, v / (height + 1.15)); rear.beam('ladder', 'timber', [1.7, v, d], [2.4, v, d], .08, .09); }
  return { left: t.at([-3.5, u + 1.7, .1]), right: t.at([3.5, u + 1.7, .1]) };
}

// ---- the beach radio ---------------------------------------------------------------------------------------------

/** The beach radio: a hut with a counter, a striped shutter, a sign on its eave and a great horn on its ridge. 6.1 x 5.1 m on the
 * ground, 7.9 m to the lip of its horn. `sign` is a picture of 3.6 x .9 m. */
export function radioBooth(z: Zone, name: string, place: Place, o: { sign?: string | null; colour?: string; shutter?: string } = {}): void {
  const { sign = 'board-1', colour = 'teal', shutter = 'awning-coral' } = o, t = Thing.at(z, name, place), rear = t.askew(0, 0, 0, 180), sides = [-1, 1] as const, f = .32;
  t.slab('foot', { top: 'deck-pale', side: 'stone' }, oblong(2.95, 2.45, .4), [-.2, f], .1);
  // walls: boards below, plaster above, open over the counter
  for (const [paint, u0, u1] of [[colour, f, 1.56], ['cream', 1.52, 3.62]] as const) {
    const w = paint === colour ? .1 : .07; t.box('walls', paint, [-2.2, 2.2], [u0, u1], [-1.75 - w, -1.75 + w]); for (const k of sides) t.box('walls', paint, [k * 2.2 - w, k * 2.2 + w], [u0, u1], [-1.74, 1.74]);
    if (paint === colour) t.box('walls', paint, [-2.2, 2.2], [u0, u1], [1.65, 1.85]); else { for (const k of sides) t.box('walls', paint, [k > 0 ? 1.72 : -2.2, k > 0 ? 2.2 : -1.72], [u0, u1], [1.68, 1.82]); t.box('walls', paint, [-1.74, 1.74], [3.1, u1 - .01], [1.69, 1.81]); }
  }
  for (const k of sides) for (const j of sides) t.pole('posts', 'bamboo', [[k * 2.22, f - .05, j * 1.77], [k * 2.22, 3.7, j * 1.77]], .19);
  t.box('', colour, [-2.1, 2.1], [f, 3.05], [-1.7, 1.6], { visible: false });
  t.box('counter', 'yellow', [-1.95, 1.95], [1.54, 1.7], [1.35, 2.3]);
  // what is on the desk inside: two discs and a microphone
  t.box('desk', 'navy', [-1.5, .7], [1.2, 1.95], [.35, 1.2]); for (const [r, paint] of [[-1, 'coral'], [.2, 'yellow']] as const) { t.solid('discs', 'dark', [round(r, 1.94, .78, .4, 9), round(r, 2, .78, .4, 9)], SEEN); t.solid('labels', paint, [round(r, 1.98, .78, .15, 6), round(r, 2.03, .78, .15, 6)], SEEN); }
  t.pole('microphone', 'dark', [[1.2, 1.68, 1.5], [1.15, 2.2, 1.45], [.9, 2.36, 1.2]], .035, { ...SEEN, sides: 4 }); t.solid('microphone', 'dark', [disc(.98, 2.3, 1.2, .07, 6), disc(.86, 2.38, 1.12, .13, 6), disc(.72, 2.46, 1.02, .07, 6)], SEEN);
  // the shutter, propped open
  t.put('shutter', shutter, sheet(steps(7).map(q => [[lerp(-1.75, 1.75, q), 3.1, 1.92], [lerp(-1.85, 1.85, q), 3.42, 3.2]].map(p => t.at(p as unknown as Own))), .1, 1), SEEN);
  for (const k of sides) t.pole('props', 'bamboo', [[k * 1.7, 1.66, 2.15], [k * 1.76, 3.36, 3.05]], .05, { ...SEEN, sides: 4 });
  // the door behind, and a round window in each side
  rear.board('door', 'coral', [[-.75, f], [.75, f], [.75, 3.4], [-.75, 3.4]], 1.94, .14); rear.board('door knob', 'yellow', star(4, .1, .1).map(([r, u]) => [r + .5, u + 1.7] as XY), 2, .1, SEEN);
  for (const k of sides) { const side = t.askew(0, 0, 0, k * 90), ring = (r: number): XY[] => steps(8).slice(1).map(v => [r * Math.sin(v * 2 * Math.PI), 2.5 + r * Math.cos(v * 2 * Math.PI)]); side.board('windows', 'yellow', ring(.62), 2.34, .16, SEEN); side.board('panes', 'navy', ring(.46), 2.38, .12, SEEN); }
  // roof and gables
  const spots = steps(4).map(v => v * 2 - 1), ridge = spots.map((v): Own => [v * 2.9, 5.15 + .4 * v * v, 0]), eave = (k: number): Own[] => spots.map(v => [v * 2.75, 3.5 + .2 * v * v, k * 2.55]);
  for (const k of sides) { thatch(t, k < 0 ? 'roof back' : 'roof front', ridge, eave(k), { sag: .14, thick: .3 }); t.askew(0, 0, 0, k * 90).board('gables', 'cream', [[-1.86, 3.6], [1.86, 3.6], [1.86, 3.78], [0, 5.2], [-1.86, 3.78]], 2.28, .14, SEEN); }
  t.pole('ridge', 'trunk', ridge.map(([r, u, d]): Own => [r * 1.06, u + .26, d]), .24);
  if (sign) { t.board('sign', 'timber', oblong(1.92, .56, .14, 0, 4.42), 2.75, .14, { ...SEEN, lean: -.12 }); t.picture(sign, [0, 4.42, 2.75 - .12 * 4.42 + .03], 3.6, .9, -.12); for (const k of sides) t.beam('sign posts', 'timber', [k * 1.3, 3.62, 2.12], [k * 1.3, 4.7, 2], .14, .14, SEEN); }
  // the horn, and an aerial
  t.solid('horn foot', 'navy', [square(0, 5.2, 0, .6), square(0, 5.95, 0, .3)]); t.beam('horn cradle', 'timber', [0, 5.9, -.5], [0, 6.2, .5], .3, .24);
  bell(t, 'horn', [0, 6.1, -1.5], [0, 6.75, 1.35], .15, 1.12, 'yellow', 'coral', 12);
  t.pole('aerial', 'bamboo', [[-1.9, 3.7, -1.2], [-1.9, 8.4, -1.2]], .07, SEEN); for (const [u, w] of [[6.6, .85], [7.3, .6], [7.9, .36]]) t.beam('aerial', 'bamboo', [-1.9 - w, u, -1.2], [-1.9 + w, u, -1.2], .08, .08, SEEN);
  t.solid('aerial light', 'lava-glow', [round(-1.9, 8.38, -1.2, .1, 6), round(-1.9, 8.52, -1.2, .15, 6), round(-1.9, 8.66, -1.2, .06, 6)], { ...SEEN, shadow: false });
}
/** Loudspeakers, one on another and none quite straight, with a horn on top. */
export function speakerStack(z: Zone, name: string, place: Place, o: { cabinets?: number; seed?: number; colours?: readonly string[] } = {}): void {
  const { cabinets = 3, seed = 1, colours = ['navy', 'teal', 'coral'] } = o, t = Thing.at(z, name, place), roll = dice(seed), wheel = (r: number, u: number, n: number): XY[] => star(n / 2, r, r).map(([a, b]) => [a, b + u]); let u = .16;
  t.box('pallet', 'timber', [-1.12, 1.12], [-.1, .17], [-.8, .8]);
  for (let i = 0; i < cabinets; i++) {
    const w = 1.02 - i * .1, h = 1.62 - i * .16, s = t.askew((roll() - .5) * .14, u, (roll() - .5) * .08, (roll() - .5) * 12), r = h * .4;
    s.box(`cabinet ${i + 1}`, colours[i % colours.length], [-w, w], [0, h], [-.72, .62]); s.board('rims', 'cream', wheel(r, h / 2, 12), .7, .12); s.board('cones', 'dark', wheel(r * .78, h / 2, 10), .73, .1, SEEN); s.board('caps', 'yellow', wheel(r * .32, h / 2, 6), .78, .1, SEEN);
    u += h;
  }
  const top = t.askew(0, u, 0, (roll() - .5) * 30); top.box('horn foot', 'timber', [-.16, .16], [-.02, .34], [-.3, .3]); bell(top, 'horn', [0, .4, -.55], [0, .62, .75], .1, .56, 'yellow', 'dark', 8);
}

// ---- the podium and the clock ------------------------------------------------------------------------------------

/** The numbers 1 to 3, cut out of board: each 1 high. */
const NUMBERS: readonly (readonly XY[])[] = [
  [[-.12, 0], [.22, 0], [.18, 1], [-.08, 1], [-.36, .78], [-.3, .56], [-.12, .64]],
  [[-.38, 0], [.4, 0], [.37, .25], [.02, .25], [.38, .54], [.38, .84], [.2, 1], [-.2, 1], [-.38, .84], [-.36, .64], [-.08, .66], [-.04, .76], [.08, .74], [.08, .62], [-.38, .24]],
  [[-.38, .18], [-.2, 0], [.22, 0], [.4, .18], [.4, .4], [.28, .52], [.38, .64], [.36, .86], [.2, 1], [-.22, 1], [-.36, .86], [-.34, .7], [-.08, .72], [.06, .74], [.08, .63], [-.12, .6], [-.12, .43], [.1, .39], [.1, .26], [-.06, .23], [-.1, .33], [-.38, .32]],
];
/** The winners' podium: three steps (`wide` metres each, 3.3 m deep), 1.2, .85 and .55 m high, ground on front and back, and a great striped shell behind. */
export function podium(z: Zone, name: string, place: Place, o: { shell?: string | null; grind?: boolean; wide?: number } = {}): void {
  const { shell: cloth = 'awning-yellow', grind = true, wide = 3.4 } = o, w = wide / 2, t = Thing.at(z, name, place), sides = [-1, 1] as const;
  ([[0, 1.2, 'coral'], [-wide - .02, .85, 'teal'], [wide + .02, .55, 'navy']] as const).forEach(([r, h, paint], i) => {
    t.box(`step ${i + 1}`, paint, [r - w, r + w], [-.1, h - .14], [-1.6, 1.6]); t.slab(`step ${i + 1}`, { top: 'tread', side: 'yellow', under: 'tread' }, [[r - w, -1.66], [r + w, -1.66], [r + w, 1.66], [r - w, 1.66]], [h - .15, h]);
    const tall = h * .7 - .02; t.board('numbers', 'cream', NUMBERS[i].map(([a, b]) => [r + a * tall * 1.15, .06 + b * tall] as XY), 1.66, .1, SEEN);
    if (grind) for (const k of sides) z.rail(curve([t.at([r - w, h, k * 1.66]), t.at([r + w, h, k * 1.66])]), { bare: true });
  });
  if (!cloth) return;
  const s = t.askew(0, 1.05, -2.5); shell(s, 'shell', cloth, { half: 4.9, long: 4.7, tilt: 86, dish: .6, hinge: 'navy' });
  s.beam('shell frame', 'timber', [-4.6, -.12, -.1], [4.6, -.12, -.1], .4, .34); for (const k of sides) { t.beam('shell frame', 'timber', [k * 3.6, -.1, -2.6], [k * 3.6, 1.1, -2.6], .34); t.beam('shell frame', 'timber', [k * 1.4, .1, -4], [k * 1.4, 3.4, -2.95], .2, .24); t.beam('shell frame', 'timber', [k * 1.4, .08, -4.1], [k * 1.4, .08, -2.5], .24, .24); }
}

/** The clock of the runs: a round face on both sides that shows how much of a run is left, over three starting lights. */
export function clockPost(z: Zone, name: string, place: Place, o: { height?: number; left?: number } = {}): void {
  const { height = 5.4, left = .7 } = o, t = Thing.at(z, name, place), wheel = (r: number, n = 14): XY[] => star(n / 2, r, r).map(([a, b]) => [a, b + height]);
  t.solid('foot', 'rock', [round(0, -.15, 0, .78, 7), round(0, .5, 0, .5, 7)]); t.beam('post', 'timber', [0, .4, 0], [0, height - .9, 0], .4); t.board('dial', 'navy', wheel(1.36), .2, .4);
  for (const side of [t, t.askew(0, 0, 0, 180)]) {
    side.board('face', 'cream', wheel(1.14), .24, .08, SEEN);
    // (the time that is left, from the top round to the right)
    side.board('time', 'coral', [[0, height], ...steps(Math.max(2, Math.round(left * 12))).map((v): XY => [.96 * Math.sin(v * left * 2 * Math.PI), height + .96 * Math.cos(v * left * 2 * Math.PI)])], .27, .06, SEEN);
    for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) side.board('marks', 'navy', [[-.08, -.08], [.08, -.08], [.08, .08], [-.08, .08]].map(([r, u]) => [r + a * 1.03, u + b * 1.03 + height] as XY), .3, .08, SEEN);
    side.board('hand', 'navy', ((c, s) => ([[-.07, -.2], [.07, -.2], [.05, .84], [-.05, .84]] as const).map(([a, b]) => [a * c + b * s, height - a * s + b * c] as XY))(Math.cos(left * 2 * Math.PI), Math.sin(left * 2 * Math.PI)), .33, .08, SEEN);
    side.board('lights', 'navy', oblong(.36, .92, .12, 0, height - 2.5), .3, .12, SEEN); (['coral', 'yellow', 'teal'] as const).forEach((paint, i) => side.board('lamps', paint, star(4, .21, .21).map(([a, b]) => [a, b + height - 1.92 - i * .58] as XY), .36, .1, SEEN));
  }
  t.board('fin', 'timber', [[-.6, height + 1.2], [.6, height + 1.2], [.42, height + 1.75], [.16, height + 1.62], [0, height + 2.15], [-.16, height + 1.62], [-.42, height + 1.75]], .1, .2, SEEN);
}

// ---- fences and boards -------------------------------------------------------------------------------------------

const across = (side: Side): Side => ({ left: 'right', right: 'left', in: 'out', out: 'in' } as const)[side];

export interface FenceOptions {
  height?: number;
  /** What is between its posts, by turns: bars, or a stretched panel in this paint. */
  fill?: readonly string[];
  /** How far apart its posts are, at least. */
  every?: number;
  rail?: string;
  grind?: boolean;
}
/** A barrier along a line (from its foot): timber posts on crosswise feet, a round rail on top to grind, bamboo bars or panels between. */
export function fence(z: Zone, name: string, line: Curve, o: FenceOptions = {}): void {
  const { height = 1.08, fill: fills = ['bars'], every = 2.5, rail = 'yellow', grind = true } = o, f = new Front(line, line.closed ? 'in' : 'left'), cut = f.lengths(every), top = f.lengths(every, height);
  f.each(z, name, cut).forEach(({ thing: t, wide }, i) => {
    const w = wide / 2, what = fills[i % fills.length], ends = i || line.closed ? [w * -f.turn] : [-w, w];
    // (to the board it is one plain wall under its rail)
    t.box('', 'timber', [-w, w], [-.02, height], [-.08, .08], { visible: false });
    for (const k of ends) { t.beam('posts', 'timber', [k, .05, 0], [k, height - .02, 0], .16, .2, SEEN); t.beam('feet', 'timber', [k, .07, -.55], [k, .07, .55], .2, .16, SEEN); }
    t.beam('bars', 'bamboo', [-w, .27, 0], [w, .27, 0], .1, .1, SEEN);
    if (what === 'bars') for (let k = 1; k < 6; k++) t.pole('bars', 'bamboo', [[lerp(-w, w, k / 6), .24, 0], [lerp(-w, w, k / 6), height - .05, 0]], .055, { ...SEEN, sides: 4 });
    else t.plank('panels', what, [-w + .14, 0], [w - .14, 0], [.36, height - .13], .06, SEEN);
  });
  z.put(`${name} rail`, rail, tube(top, .085, 6), SEEN); if (grind) z.rail(top, { bare: true });
}

export interface BoardsOptions {
  /** The side of the line their pictures look to. */
  side: Side;
  /** Their pictures by turns (each 3.6 x .9 m), and the colour of their backs. */
  pictures?: readonly string[]; back?: string;
  grind?: boolean;
}
/** Low boards along a line (from its foot), painted 'board-1' to 'board-6' by turns: 1.12 m high, with a cap that is ground. */
export function sponsorBoards(z: Zone, name: string, line: Curve, o: BoardsOptions): void {
  const { pictures = ['board-1', 'board-2', 'board-3', 'board-4', 'board-5', 'board-6'], back = 'navy', grind = true } = o, f = new Front(line, across(o.side)), cut = f.lengths(3.72), section = (corners: readonly Rib[]): Rib[] => corners.map(([x, y]) => [x * f.turn, y]);
  z.loft(name, back, cut, section([[0, -.05], [0, 1.02], [.16, 1.02], [.16, -.05]]), { crease: 1 }); z.loft(`${name} cap`, 'yellow', cut, section([[-.07, 1], [-.07, 1.12], [.23, 1.12], [.23, 1]]), { crease: 1 });
  f.each(z, name, cut).forEach(({ thing: t, wide }, i) => {
    t.picture(pictures[i % pictures.length], [0, .51, .03], 3.6, .9);
    for (const k of [-wide / 2 + .5, wide / 2 - .5]) { t.beam('feet', 'timber', [k, .06, -.1], [k, .06, -.95], .16, .16); t.beam('feet', 'timber', [k, .1, -.86], [k, .82, -.14], .14, .14); }
  });
  if (grind) z.rail(curve(cut.points.map((p): Point => [p[0], p[1] + 1.12, p[2]]), line.closed), { bare: true });
}

// ---- flags, pennants and lights ----------------------------------------------------------------------------------

export interface FlagOptions {
  height?: number;
  /** Its banner's size. */
  wide?: number; tall?: number;
  /** How far its head bows over, to the side its banner is on (its right, as one looks at its face). */
  bow?: number;
  /** What hangs from its tip. */
  drop?: string;
}
/** A festival pole: a bowed bamboo mast on a stone, a long banner hung from an arm, leaves and a carved drop at its tip. Gives its head. */
export function flagPole(z: Zone, name: string, place: Place, cloth: string, o: FlagOptions = {}): Point {
  const { height = 10.5, wide = 1.5, tall = 4.6, bow = 2.3, drop = 'coral' } = o, t = Thing.at(z, name, place), at = (q: number): Own => [bow * q ** 3.4, height * (q - .07 * q ** 6), 0], [r, u] = at(.72), tip = at(1), leaf = surface();
  t.solid('foot', 'rock', [round(0, -.15, 0, .66, 7), round(0, .5, 0, .42, 7)]); t.pole('mast', 'bamboo', steps(8).map(at), q => lerp(.17, .05, q));
  t.beam('arm', 'timber', [r - .32, u, 0], [r + wide + .42, u, 0], .1, .13, SEEN); t.cloth(cloth, [r + .24, u - .08, 0], wide, tall);
  for (const [q, long, lean] of [[.84, 1, -.3], [.9, 1.15, .28], [.96, 1.05, -.2], [1, .8, .34]]) { const [a, b] = at(q), four = ([[0, 0], [.14, -.4], [0, -1], [-.14, -.4]] as const).map(([x, y]) => t.at([a + x - y * lean * long * .5, b + y * long, x * 1.4])); lay(leaf, four); lay(leaf, [...four].reverse()); }
  z.put(`${name} leaves`, 'leaf', leaf, SEEN);
  t.pole('cord', 'cream', [tip, plus(tip, [0, -.75, 0])], .025, { ...SEEN, sides: 3 }); t.solid('drop', drop, [round(tip[0], tip[1] - .7, 0, .05, 6), round(tip[0], tip[1] - .92, 0, .2, 6), round(tip[0], tip[1] - 1.3, 0, 0, 6)], SEEN);
  return t.at(tip);
}
/** Festival poles along a line, at least so far apart, all facing its `side`, their cloths by turns. Gives their heads. */
export function flagRow(z: Zone, name: string, line: Curve, o: FlagOptions & { side: Side; every?: number; cloths?: readonly string[]; seed?: number }): Point[] {
  const { every = 7, cloths = ['flag-rays', 'flag-teeth', 'flag-swell'], seed = 1, height = 10.5 } = o, at = distances(line), long = at[at.length - 1], n = Math.max(1, Math.floor(long / every + 1e-6)), roll = dice(seed), dirs = mitred(line, o.side);
  return Array.from({ length: n + (line.closed ? 0 : 1) }, (_, i) => {
    const s = long * i / n, p = pointAt(line, s, at), k = Math.max(0, at.findIndex(v => v >= s - 1e-6)) % dirs.length, [x, zz] = dirs[k];
    return flagPole(z, name, [p[0], p[1], p[2], Math.atan2(x, -zz) / RAD + (roll() - .5) * 10], cloths[i % cloths.length], { ...o, height: height * lerp(.95, 1.05, roll()), drop: o.drop ?? ['coral', 'yellow', 'teal'][i % 3] });
  });
}

const hung = (a: Point, b: Point, sag: number) => (q: number): Point => plus(mix(a, b, q), [0, -4 * sag * q * (1 - q), 0]);
/** Pennants on a line from one point to another, in their colours by turns. */
export function bunting(z: Zone, name: string, a: Point, b: Point, o: { sag?: number; count?: number; cloths?: readonly string[]; seed?: number } = {}): void {
  const long = far(a, b), { sag = long * .07, count = Math.max(2, Math.round(long / 1.05)), cloths = ['pennant-coral', 'pennant-yellow', 'pennant-teal'], seed = 1 } = o, at = hung(a, b, sag), roll = dice(seed), out = unit([b[2] - a[2], 0, a[0] - b[0]]), wide = Math.min(.36, .4 / count);
  z.put(`${name} line`, 'cream', tube(curve(steps(Math.max(4, Math.round(long / 2.5))).map(at)), .035, 3), SEEN);
  for (let i = 0; i < count; i++) {
    const q = (i + .5) / count, p = at(q - wide), n = at(q + wide), tip = plus(plus(mix(p, n, .5), [0, 1, 0], -.95), out, (roll() - .5) * .5), s = surface(), three = [plus(p, [0, -.02, 0]), tip, plus(n, [0, -.02, 0])];
    lay(s, three); lay(s, [...three].reverse()); z.put(name, cloths[i % cloths.length], s, SEEN);
  }
}
/** Festoon lights: warm bulbs on a dark line from one point to another. */
export function festoon(z: Zone, name: string, a: Point, b: Point, o: { sag?: number; count?: number } = {}): void {
  const long = far(a, b), { sag = long * .08, count = Math.max(2, Math.round(long / 1.5)) } = o, at = hung(a, b, sag), t = new Thing(z, name, p => p);
  t.pole('line', 'dark', steps(Math.max(4, Math.round(long / 2.5))).map(at), .03, { ...SEEN, sides: 3 });
  for (let i = 0; i < count; i++) { const [x, y, zz] = at((i + .5) / count); t.solid('sockets', 'dark', [round(x, y - .02, zz, .05, 3), round(x, y - .17, zz, .07, 3)], SEEN); t.solid('bulbs', 'lamp', [round(x, y - .16, zz, .05, 5), round(x, y - .28, zz, .12, 5), round(x, y - .43, zz, 0, 5)], { ...SEEN, shadow: false }); }
}
