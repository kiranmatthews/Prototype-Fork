import { distances, pointAt, type Curve, type Point } from './curves';
import type { PutOptions, Zone } from './plan';
import { surface, type Surface } from './surfaces';

// PARK KIT: single boards.
//
// A sound deck is one flat surface with its planks painted on. Boards that are loose, broken or nailed up by hand are laid one by one: each a
// little crooked, none quite as long as the next, with a gap to its neighbour and an ink line of its own. So a rider sees from afar what will
// hold him and what will not, and when it goes it goes board by board (wreck.ts). What the wheels feel of a loose floor is one clean unseen
// slab: it looks rough and rides smooth.

type Three = readonly [number, number, number];
export interface BoardPaints { /** Its broad face. */ top: string; /** Its edges and ends (as `top`, unless it says). */ side?: string }
const sub = (a: Three, b: Three): [number, number, number] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: Three, b: Three): [number, number, number] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Three): [number, number, number] => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** A steady scatter from 0 to 1: the same number gives the same place for ever. */
export const scatter = (n: number): number => { const v = Math.sin(n * 127.1 + 74.7) * 43758.5453; return v - Math.floor(v); };

/** One board: from the middle of one end of its broad face to the middle of the other, so wide and so thick. `up` is the way its broad face
 * looks (up, unless it says), `tilt` turns it about its own length by so many degrees. Its back is left open unless `closed`. */
export function plank(from: Point, to: Point, wide: number, thick: number, options: { up?: Three; tilt?: number; closed?: boolean } = {}): { top: Surface; side: Surface } {
  const long = unit(sub(to, from)), { up = [0, 1, 0], tilt = 0, closed = false } = options, across0 = unit(cross(long, up)), out0 = cross(across0, long), a = tilt * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const across = across0.map((v, i) => v * c + out0[i] * s) as [number, number, number], out = out0.map((v, i) => v * c - across0[i] * s) as [number, number, number];
  const corner = (end: number, side: number, deep: number): [number, number, number] => { const base = end ? to : from; return [0, 1, 2].map(i => base[i] + across[i] * side * wide / 2 - out[i] * deep * thick) as [number, number, number]; };
  const face = (into: Surface, corners: readonly Three[], normal: Three, sizes: readonly [number, number]): void => {
    const first = into.positions.length / 3; for (const q of corners) { into.positions.push(...q); into.normals.push(...normal); } into.uvs.push(0, 0, sizes[0], 0, sizes[0], sizes[1], 0, sizes[1]); into.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const length = Math.hypot(...sub(to, from)), top = surface(), side = surface(), back = (v: Three): Three => [-v[0], -v[1], -v[2]];
  face(top, [corner(0, 1, 0), corner(1, 1, 0), corner(1, -1, 0), corner(0, -1, 0)], out, [length, wide]);
  face(side, [corner(0, 1, 1), corner(1, 1, 1), corner(1, 1, 0), corner(0, 1, 0)], across, [length, thick]);
  face(side, [corner(1, -1, 1), corner(0, -1, 1), corner(0, -1, 0), corner(1, -1, 0)], back(across), [length, thick]);
  face(side, [corner(1, 1, 1), corner(1, -1, 1), corner(1, -1, 0), corner(1, 1, 0)], long, [wide, thick]);
  face(side, [corner(0, -1, 1), corner(0, 1, 1), corner(0, 1, 0), corner(0, -1, 0)], back(long), [wide, thick]);
  if (closed) face(side, [corner(0, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(0, 1, 1)], back(out), [length, wide]);
  return { top, side };
}
/** The same, put down. */
export function board(z: Zone, name: string, paints: BoardPaints, from: Point, to: Point, wide: number, thick: number, options: Parameters<typeof plank>[4] & PutOptions = {}): void {
  const made = plank(from, to, wide, thick, options), put = { solid: false, ...options }; z.put(name, paints.top, made.top, put); z.put(name, paints.side ?? paints.top, made.side, put);
}

export interface LooseOptions {
  /** What its boards are painted in, one after the other as the scatter will have it. */
  paints?: readonly string[]; side?: string;
  /** How wide a board is (.62), how thick (.13), the gap between two (.07). */
  wide?: number; thick?: number; gap?: number;
  /** How crooked they lie: 1 is a floor one can just trust. */
  crooked?: number;
  /** How many of them are gone already (0 to 1). The slab under them is whole: what is missing is only seen. */
  missing?: number;
  /** Beams under them, along the line, this far in from either side (.5); false for none. */
  beams?: number | false; beam?: string;
  /** The unseen slab one rides on, this thick (.3); false for boards that are only seen. */
  slab?: number | false;
  /** Whether its boards have undersides (yes): they show from under a pier, through a gap, and as they tumble. */
  closed?: boolean;
  seed?: number; shadow?: boolean;
}
/** A floor of loose boards laid across a line (the middle of a walk, a bridge, a track): `width` wide, its top at the line's own height, climbing with it. */
export function looseBoards(z: Zone, name: string, line: Curve, width: number | ((t: number) => number), options: LooseOptions = {}): void {
  const { paints = ['loose', 'loose-pale', 'loose-dark'], side = 'timber', wide = .62, thick = .13, gap = .07, crooked = 1, missing = 0, beams = .5, beam = 'timber-dark', slab = .3, closed = true, seed = 1, shadow = true } = options;
  const run = distances(line), total = run[run.length - 1], count = Math.max(1, Math.round(total / (wide + gap))), step = total / count, broad = typeof width === 'number' ? () => width : width, put = { solid: false, shadow };
  const place = (s: number): { p: Point; way: [number, number]; rise: number } => { const p = pointAt(line, s, run), a = pointAt(line, Math.max(0, s - .2), run), b = pointAt(line, Math.min(total, s + .2), run), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return { p, way: [(b[0] - a[0]) / l, (b[2] - a[2]) / l], rise: (b[1] - a[1]) / l }; };
  for (let i = 0; i < count; i++) {
    const n = seed * 97 + i * 7.3; if (scatter(n + .1) < missing) continue;
    const { p, way: [dx, dz], rise } = place((i + .5) * step), w = broad((i + .5) / count) / 2, off = (scatter(n + 1) - .5) * .3 * crooked, skew = (scatter(n + 2) - .5) * .11 * crooked, l = w + (scatter(n + 3) - .35) * .34 * crooked, r = w + (scatter(n + 4) - .35) * .34 * crooked, lift = (k: number): number => (scatter(n + k) - .45) * .05 * crooked;
    // (it lies across the way: from its left end to its right, a little askew. Its top is a hair over the slab's, so that the wheels never seem to sink in)
    const left: Point = [p[0] + dz * (l + off) - dx * skew * w, p[1] + .02 + lift(5), p[2] - dx * (l + off) - dz * skew * w], right: Point = [p[0] - dz * (r - off) + dx * skew * w, p[1] + .02 + lift(6), p[2] + dx * (r - off) + dz * skew * w], normal = unit([-dx * rise, 1, -dz * rise]);
    board(z, name, { top: paints[Math.floor(scatter(n + 7) * paints.length) % paints.length], side }, left, right, wide * (.88 + .16 * scatter(n + 8)), thick, { up: normal, closed, ...put });
  }
  if (beams !== false) for (const s of [-1, 1]) for (let i = 0, n = Math.max(1, Math.round(total / 4)); i < n; i++) {
    const a = place(total * i / n + .04), b = place(total * (i + 1) / n - .04), end = ({ p, way: [dx, dz] }: typeof a, t: number): Point => { const w = (broad(t) / 2 - beams) * s; return [p[0] + dz * w, p[1] - thick - .03, p[2] - dx * w]; };
    board(z, name, { top: beam }, end(a, i / n), end(b, (i + 1) / n), .24, .3, put);
  }
  if (slab !== false) { // (its edges run where the boards end on average; below it is open)
    const n = Math.max(1, Math.ceil(total / 2)), s = surface(), row = Array.from({ length: n + 1 }, (_, i) => { const { p, way: [dx, dz] } = place(total * i / n), w = broad(i / n) / 2; return [[p[0] + dz * w, p[1], p[2] - dx * w], [p[0] - dz * w, p[1], p[2] + dx * w]] as [Three, Three]; });
    const quad = (a: Three, b: Three, c: Three, d: Three): void => { const first = s.positions.length / 3, m = unit(cross(sub(b, a), sub(d, a))); for (const q of [a, b, c, d]) { s.positions.push(...q); s.normals.push(...m); s.uvs.push(q[0], q[2]); } s.indices.push(first, first + 1, first + 2, first, first + 2, first + 3); }, low = (q: Three): Three => [q[0], q[1] - slab, q[2]];
    row.slice(1).forEach(([l1, r1], i) => { const [l0, r0] = row[i]; quad(l0, r0, r1, l1); quad(l0, l1, low(l1), low(l0)); quad(r1, r0, low(r0), low(r1)); });
    const [l0, r0] = row[0], [l1, r1] = row[n]; quad(r0, l0, low(l0), low(r0)); quad(l1, r1, low(r1), low(l1));
    z.put(`${name}, felt`, paints[0], s, { visible: false, shadow: false });
  }
}

/** Boards nailed crooked over an opening: `from` and `to` are its two lower corners as one looks at it from the outside, `high` how tall it is. An unseen
 * pane behind them stops whoever does not burst through (`wreck.ts`, `smashes`). */
export function nailedBoards(z: Zone, name: string, from: Point, to: Point, high: number, options: Omit<LooseOptions, 'beams' | 'beam' | 'slab' | 'missing'> & { /** Two boards crossed over the others. */ crossed?: boolean; /** How thick the pane is (.3); false for none. */ pane?: number | false } = {}): void {
  const { paints = ['loose', 'loose-pale', 'loose-dark'], side = 'timber', wide = .6, thick = .1, gap = .22, crooked = 1, seed = 1, shadow = true, crossed = false, pane = .3 } = options, dx = to[0] - from[0], dz = to[2] - from[2], long = Math.hypot(dx, dz), ux = dx / long, uz = dz / long, out: Three = [-uz, 0, ux], put = { solid: false, shadow };
  const rows = Math.max(2, Math.round((high - .1) / (wide + gap))), at = (u: number, h: number, off: number): Point => [from[0] + ux * u + out[0] * off, from[1] + (to[1] - from[1]) * u / long + h, from[2] + uz * u + out[2] * off];
  for (let i = 0; i < rows; i++) { const n = seed * 61 + i * 5.7, h = (i + .5) * high / rows; board(z, name, { top: paints[Math.floor(scatter(n) * paints.length) % paints.length], side }, at(-.25 - .35 * scatter(n + 1), h + (scatter(n + 2) - .5) * .5 * crooked, .08 + .03 * (i % 2)), at(long + .25 + .35 * scatter(n + 3), h + (scatter(n + 4) - .5) * .5 * crooked, .08 + .03 * (i % 2)), wide * (.85 + .25 * scatter(n + 5)), thick, { up: out, closed: true, ...put }); }
  if (crossed) for (const k of [0, 1]) board(z, name, { top: paints[k % paints.length], side }, at(k ? long + .1 : -.1, .25, .24 + .12 * k), at(k ? -.1 : long + .1, high - .25, .24 + .12 * k), wide * .9, thick, { up: out, closed: true, ...put });
  if (pane !== false) { const s = surface(), quad = (q: readonly Three[], m: Three): void => { const first = s.positions.length / 3; for (const c of q) { s.positions.push(...c); s.normals.push(...m); s.uvs.push(0, 0); } s.indices.push(first, first + 1, first + 2, first, first + 2, first + 3); }, b = -pane;
    quad([at(0, 0, 0), at(long, 0, 0), at(long, high, 0), at(0, high, 0)], out); quad([at(long, 0, b), at(0, 0, b), at(0, high, b), at(long, high, b)], [-out[0], 0, -out[2]]); quad([at(0, high, 0), at(long, high, 0), at(long, high, b), at(0, high, b)], [0, 1, 0]); quad([at(0, 0, b), at(0, 0, 0), at(0, high, 0), at(0, high, b)], [-ux, 0, -uz]); quad([at(long, 0, 0), at(long, 0, b), at(long, high, b), at(long, high, 0)], [ux, 0, uz]);
    z.put(`${name}, felt`, paints[0], s, { visible: false, shadow: false }); }
}
