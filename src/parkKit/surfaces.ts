import { curve, along, distances, folded, sideways, type Along, type Curve, type Point, type Side } from './curves';
import { fill, type FillOptions } from './fill';

// PARK KIT: the surfaces.
//
// Each of these gives plain triangles that face the rider, with a normal at every corner and a pair of numbers that
// say where on the surface it is, in metres (across the plan for a floor; along the coping and up the wall for a
// transition), so that boards keep their size and follow the shape they are on.

export interface Surface { positions: number[]; normals: number[]; uvs: number[]; indices: number[] }

export const surface = (): Surface => ({ positions: [], normals: [], uvs: [], indices: [] });
/** Lay one surface's triangles into another. */
export function merge(into: Surface, from: Surface): Surface {
  const first = into.positions.length / 3;
  for (const v of from.positions) into.positions.push(v);
  for (const v of from.normals) into.normals.push(v);
  for (const v of from.uvs) into.uvs.push(v);
  for (const i of from.indices) into.indices.push(first + i);
  return into;
}

/** Some of a surface's triangles as a surface of their own. */
export function some(s: Surface, triangles: readonly number[]): Surface {
  const out = surface(), ids = new Map<number, number>();
  for (const i of triangles) {
    let id = ids.get(i);
    if (id === undefined) {
      ids.set(i, id = ids.size);
      out.positions.push(...s.positions.slice(i * 3, i * 3 + 3)); out.normals.push(...s.normals.slice(i * 3, i * 3 + 3)); out.uvs.push(...s.uvs.slice(i * 2, i * 2 + 2));
    }
    out.indices.push(id);
  }
  return out;
}
/** What of a sheet's triangles stands clear of a `lid` that lies over it: all of one, nothing of it, or the pieces that are left where the sheet
 * goes in under the lid. (The line they are cut along gets corners of its own, which the triangles on both sides of an edge share.) */
export function above(s: Surface, lid: (at: Point) => number | null): (...corners: [number, number, number]) => [number, number, number][] {
  const P = s.positions, spot = (k: number): Point => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], lies = ([x, y, q]: readonly number[]): boolean => { const h = lid([x, y, q]); return h !== null && y < h; };
  const deep = Array.from({ length: P.length / 3 }, (_, k) => lies(spot(k))), cuts = new Map<string, number>();
  const cut = (up: number, down: number): number => {
    const known = cuts.get(`${up} ${down}`); if (known !== undefined) return known;
    const a = spot(up), b = spot(down), long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), mix = (list: readonly number[], n: number, t: number): number[] => Array.from({ length: n }, (_, j) => list[up * n + j] + (list[down * n + j] - list[up * n + j]) * t);
    let t = 0, end = 1; for (let n = 0; n < 16; n++) { const half = (t + end) / 2; if (lies(mix(P, 3, half))) end = half; else t = half; }
    let k = P.length / 3; // (a centimetre from a corner it is that corner)
    if (t * long < .01) k = up; else if ((1 - t) * long < .01) k = down; else { const own = [mix(P, 3, t), mix(s.normals, 3, t), mix(s.uvs, 2, t)]; P.push(...own[0]); s.normals.push(...own[1]); s.uvs.push(...own[2]); }
    cuts.set(`${up} ${down}`, k); return k;
  };
  return (...corners) => {
    const low = corners.filter(k => deep[k]).length; if (!low) return [corners]; if (low === 3) return [];
    const first = corners.findIndex(k => deep[k] === (low === 1)), [p, q, r] = [0, 1, 2].map(j => corners[(first + j) % 3]); // (the one that is alone on its side)
    const left: [number, number, number][] = low === 1 ? [[cut(q, p), q, r], [cut(q, p), r, cut(r, p)]] : [[p, cut(p, q), cut(p, r)]];
    return left.filter(([a, b, c]) => a !== b && b !== c && a !== c);
  };
}
/** A sheet without what of it goes in under a `lid`. */
export function standing(s: Surface, lid: (at: Point) => number | null): Surface {
  const over = above(s, lid), left: number[] = []; for (let k = 0; k < s.indices.length; k += 3) for (const t of over(s.indices[k], s.indices[k + 1], s.indices[k + 2])) left.push(...t);
  return some(s, left);
}

type V3 = [number, number, number];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** A flat or gently warped piece of ground. */
export function ground(outer: Curve, holes: readonly Curve[] = [], options: FillOptions = {}): Surface {
  const { points, triangles } = fill(outer, holes, options), out = surface();
  const sums = points.map(() => [0, 0, 0] as V3);
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [points[triangles[i]], points[triangles[i + 1]], points[triangles[i + 2]]];
    const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    for (let k = 0; k < 3; k++) { const s = sums[triangles[i + k]]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; }
  }
  points.forEach((p, i) => { out.positions.push(...p); out.normals.push(...unit(sums[i])); out.uvs.push(p[0], p[2]); });
  out.indices = triangles;
  return out;
}

// ---- the section of a transition --------------------------------------------------------------------------------
//
//   lip  o======= deck            A wall is drawn by three numbers, and each may change along its coping:
//        |  crown (round-over)    the radius of the curve at its foot, the steepest it gets (90 = a vertical lip),
//        /  straight              and the radius of a round-over at its top (0 = a sharp lip with a coping).
//      _/   foot                  A low lip takes only the first part of the curve, so a coping that sinks to the
//  ===o     floor                 floor carries its wall down into a bank and out into nothing.

interface Section {
  length: number; run: number;
  /** Where its foot's curve ends and where its crown begins, along it. */
  stops: readonly [number, number];
  /** The rows each of its three parts earns for a stretch of itself. */
  earns(part: number, l: number): number;
  at(l: number): { x: number; y: number; slope: number };
}

export function section(height: number, foot: number, crown: number, steepest: number): Section {
  const h = Math.max(0, height), curve = Math.max(1e-6, foot + crown);
  let a = Math.min(steepest, 90) * Math.PI / 180;
  if (curve * (1 - Math.cos(a)) > h) a = Math.acos(1 - h / curve);
  const sin = Math.sin(a), cos = Math.cos(a), rest = Math.max(0, h - curve * (1 - cos)), straight = sin > 1e-6 ? rest / sin : 0;
  const la = foot * a, lb = la + straight, length = lb + crown * a, xa = foot * sin, xb = xa + straight * cos, run = xb + crown * sin;
  const STEP = Math.PI / 180 * 8, LONG = 2.4;
  return {
    length, run, stops: [la, lb],
    earns: (part, l) => l < 1e-6 ? 0 : part === 1 ? l / LONG : l / Math.max(1e-6, part ? crown : foot) / STEP,
    at(l) {
      if (l <= la) { const t = foot > 0 ? l / foot : 0; return { x: foot * Math.sin(t), y: foot * (1 - Math.cos(t)), slope: t }; }
      if (l <= lb) return { x: xa + (l - la) * cos, y: foot * (1 - cos) + (l - la) * sin, slope: a };
      const t = crown > 0 ? a - (l - lb) / crown : a;
      return { x: run - crown * Math.sin(t), y: h - crown * (1 - Math.cos(t)), slope: t };
    },
  };
}

export interface WallOptions {
  /** The side of the lip its floor is on. */
  down: Side;
  /** The height of its floor. */
  to: Along;
  /** The radius of the curve at its foot. */
  foot: Along;
  /** The radius of the round-over at its top; none leaves a sharp lip. */
  crown?: Along;
  /** The steepest it gets, in degrees (90 unless it is a bank). */
  steepest?: Along;
  /** Painted bands from the lip down, in metres of wall, before the rest of it. */
  bands?: readonly number[];
  /** Where something lies over the wall, a floor or another wall: how high it is there, or null. The wall ends in it: on a ridden wall the board feels that wall alone, and would roll on through the floor, or in under it. */
  lid?: (at: Point) => number | null;
  name?: string;
}
export interface Wall {
  /** One surface for each band from the lip down, then the rest of the wall. */
  surfaces: Surface[];
  /** Where it meets its floor. */
  foot: Curve;
  /** The line of the wall from its foot to its lip, at the first and the last end of an open lip. */
  ends: [Point[], Point[]];
}

/** Directions to `side`, stretched at a sharp corner so that a wall keeps its width round it. */
export function mitred(c: Curve, side: Side): [number, number][] {
  const p = c.points, n = p.length;
  return sideways(c, side).map(([x, z], i) => {
    if (!c.closed && (i === 0 || i === n - 1)) return [x, z];
    const a = p[(i + n - 1) % n], b = p[i], d = p[(i + 1) % n];
    const ax = b[0] - a[0], az = b[2] - a[2], bx = d[0] - b[0], bz = d[2] - b[2];
    const cos = (ax * bx + az * bz) / ((Math.hypot(ax, az) || 1) * (Math.hypot(bx, bz) || 1));
    const stretch = 1 / Math.max(.5, Math.sqrt(Math.max(0, (1 + cos) / 2)));
    return [x * stretch, z * stretch];
  });
}

/** The wall under a lip: a quarter, a bank or a roll-in, or one that turns from one into another along its way. (`checked` is false
 * for whoever only wants to know where a wall lies that somebody else has built.) */
export function wall(lip: Curve, options: WallOptions, checked = true): Wall {
  const at = distances(lip), total = at[at.length - 1] || 1, dirs = mitred(lip, options.down), n = lip.points.length;
  const plain = sideways(lip, options.down);
  const stations = lip.points.map((p, i) => {
    const t = at[i] / total, to = along(options.to, t, p, i);
    return { p, to, s: section(p[1] - to, along(options.foot, t, p, i), along(options.crown ?? 0, t, p, i), along(options.steepest ?? 90, t, p, i)) };
  });
  const foot: Curve = { closed: lip.closed, points: stations.map(({ p, to, s }, i) => [p[0] + dirs[i][0] * s.run, to, p[2] + dirs[i][1] * s.run] as Point) };
  const bad = checked && folded(lip, foot);
  if (bad) throw new Error(`park kit: the foot of ${options.name ?? 'a wall'} folds over itself near (${bad[0].toFixed(1)}, ${bad[2].toFixed(1)}): its bend is tighter than its run`);
  const bands = [...(options.bands ?? [])], surfaces: Surface[] = [];
  let above = 0;
  for (let b = 0; b <= bands.length; b++) {
    const top = above, bottom = b < bands.length ? above + bands[b] : Infinity;
    above = bottom;
    // The part of each section this band covers: so much of its foot, of its straight and of its crown. Each of the three has
    // its own rows, the same number at every station (none of any length where a station has no such part), so that a row
    // stays on one part of the wall all along it: where a crown grows out of a sharp lip, the rows below it do not move.
    const spans = stations.map(({ s }) => {
      const hi = Math.max(0, s.length - top), lo = Math.max(0, s.length - bottom), stop = (l: number): number => Math.min(hi, Math.max(lo, l));
      return [lo, stop(s.stops[0]), stop(s.stops[1]), hi];
    });
    const counts = [0, 1, 2].map(k => Math.ceil(Math.max(...spans.map((q, i) => stations[i].s.earns(k, q[k + 1] - q[k]))) - 1e-6));
    if (!(counts[0] + counts[1] + counts[2])) counts[1] = 1;
    const marks = counts.flatMap((c, k) => Array.from({ length: c }, (_, r) => [k, r / c] as const)), rows = marks.length, out = surface();
    marks.push([2, 1]);
    for (let i = 0; i < n + (lip.closed ? 1 : 0); i++) {
      const k = i % n, { p, to, s } = stations[k], span = spans[k];
      for (let r = 0; r <= rows; r++) {
        // (its ends exactly, so that two bands share their corners)
        const [part, t] = marks[r], l = r === 0 ? span[0] : r === rows ? span[3] : span[part] + (span[part + 1] - span[part]) * t, q = s.at(l), out2 = s.run - q.x;
        const last = r === rows && b === 0, x = last ? p[0] : p[0] + dirs[k][0] * out2, z = last ? p[2] : p[2] + dirs[k][1] * out2;
        out.positions.push(x, last ? p[1] : to + q.y, z);
        out.normals.push(plain[k][0] * Math.sin(q.slope), Math.cos(q.slope), plain[k][1] * Math.sin(q.slope));
        // (metres along the lip, and metres up from the band's own lower edge)
        out.uvs.push(at[i], b < bands.length ? l - (s.length - bottom) : l);
      }
    }
    lattice(out, n + (lip.closed ? 1 : 0), rows + 1);
    surfaces.push(out);
  }
  // (its own corners, from its foot up: what closes an end shares them)
  const end = (i: number): Point[] => curve(surfaces.slice().reverse().flatMap(({ positions: q }) => { const rows = q.length / 3 / (n + (lip.closed ? 1 : 0)); return Array.from({ length: rows }, (_, r) => q.slice((i * rows + r) * 3, (i * rows + r) * 3 + 3) as unknown as Point); })).points as Point[];
  return { surfaces, foot, ends: [end(0), end(n - 1)] };
}

/** An upright pane inside a closed outline of points that lie in one upright plane, facing `way`. */
export function pane(outline: readonly Point[], way: readonly [number, number]): Surface {
  const l = Math.hypot(way[0], way[1]) || 1, nx = way[0] / l, nz = way[1] / l, o = outline[0], out = surface();
  // (filled on a flat plan of its own, where a height stands in for the plan's second axis)
  const plan: Point[] = [];
  for (const p of outline) {
    const u = (p[0] - o[0]) * nz - (p[2] - o[2]) * nx, last = plan[plan.length - 1];
    if (!last || Math.hypot(u - last[0], p[1] - last[2]) > 1e-4) plan.push([u, 0, p[1]]);
  }
  while (plan.length > 1 && Math.hypot(plan[0][0] - plan[plan.length - 1][0], plan[0][2] - plan[plan.length - 1][2]) < 1e-4) plan.pop();
  if (plan.length < 3) return out;
  const flat = fill({ closed: true, points: plan }, [], { spacing: 1e3 });
  for (const [u, , y] of flat.points) { out.positions.push(o[0] + nz * u, y, o[2] - nx * u); out.normals.push(nx, 0, nz); out.uvs.push(u, y); }
  out.indices = flat.triangles;
  return faced(out);
}

/** Join a lattice of corners (`across` columns of `rows`) into triangles that face the way their normals do. */
export function lattice(out: Surface, columns: number, rows: number, first = 0): void {
  const { positions: P, normals: N, indices } = out;
  const add = (a: number, b: number, c: number): void => {
    const ab: V3 = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
    const ac: V3 = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]], n = cross(ab, ac);
    if (Math.hypot(...n) < 1e-6) return;
    const facing = n[0] * (N[a * 3] + N[b * 3] + N[c * 3]) + n[1] * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + n[2] * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]);
    if (facing >= 0) indices.push(a, b, c); else indices.push(a, c, b);
  };
  const far = (a: number, b: number): number => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
  for (let i = 0; i + 1 < columns; i++) for (let r = 0; r + 1 < rows; r++) {
    const a = first + i * rows + r, b = a + 1, c = a + rows, d = c + 1;
    if (far(a, d) <= far(b, c)) { add(a, c, d); add(a, d, b); } else { add(a, c, b); add(b, c, d); }
  }
}

// ---- lofts: a section carried along a line --------------------------------------------------------------------

/** A corner of a section: metres to the right of the line and metres above it. */
export type Rib = readonly [number, number];
export interface LoftOptions {
  /** The section is a closed outline (a solid) rather than an open one (a sheet). */
  closed?: boolean;
  /** Close its two ends. */
  caps?: boolean;
  /** Corners that bend less than this (degrees) are rounded over in the light. */
  crease?: number;
  /** Which way an open sheet faces (a solid faces out): up, unless it says. One that stands says to which side of its line. */
  faces?: 'up' | 'down' | 'left' | 'right';
}
export interface Loft { sides: Surface[]; caps: Surface | null }

/** A section carried along a line, upright all the way: its ribs may change from station to station. Gives one surface
 * for each side of the section, in the order its corners are listed, so that a top, a face and an end may be painted apart. */
export function loft(line: Curve, ribs: readonly Rib[] | ((t: number, at: Point, i: number) => readonly Rib[]), options: LoftOptions = {}): Loft {
  const { closed = true, caps = !line.closed, crease = 32 } = options, at = distances(line), total = at[at.length - 1] || 1;
  const right = mitred(line, 'right'), n = line.points.length, columns = n + (line.closed ? 1 : 0);
  const sections = line.points.map((p, i) => typeof ribs === 'function' ? ribs(at[i] / total, p, i) : ribs);
  const count = sections[0].length, edges = closed ? count : count - 1;
  // Which way round its corners are listed: a solid is made to face out of itself, a sheet up (or down, or to a side).
  const { faces = 'up' } = options, aside = faces === 'left' || faces === 'right'; let turn = 0, stands = 0;
  for (const ribs of sections) for (let k = 0; k < edges; k++) { const a = ribs[k], b = ribs[(k + 1) % count]; turn += closed ? a[0] * b[1] - b[0] * a[1] : aside ? b[1] - a[1] : a[0] - b[0]; stands += Math.abs(b[1] - a[1]); }
  // (a sheet that stands has no up: a few centimetres of lip would turn the whole of it)
  if (!closed && !options.faces && Math.abs(turn) < stands * .1) throw new Error(`park kit: an open section stands upright near (${line.points[0][0].toFixed(1)}, ${line.points[0][2].toFixed(1)}): say which way it faces`);
  const sign = (turn >= 0 ? 1 : -1) * (faces === 'down' || faces === 'left' ? -1 : 1);
  const place = (i: number, k: number): V3 => {
    const p = line.points[i], r = sections[i][k];
    return [p[0] + right[i][0] * r[0], p[1] + r[1], p[2] + right[i][1] * r[0]];
  };
  for (let k = 0; k < count; k++) {
    const bad = folded(line, { closed: line.closed, points: line.points.map((_, i) => place(i, k)) });
    if (bad) throw new Error(`park kit: a section folds over itself near (${bad[0].toFixed(1)}, ${bad[2].toFixed(1)}): its bend is tighter than it is wide`);
  }
  // Each side's own facing at each station, from its corners there and along the line.
  const facing: V3[][] = line.points.map((_, i) => {
    const a = line.closed ? (i + n - 1) % n : Math.max(0, i - 1), b = line.closed ? (i + 1) % n : Math.min(n - 1, i + 1);
    return Array.from({ length: edges }, (_, k) => {
      const m = (k + 1) % count, p = place(i, k), q = place(i, m), before = place(a, k), after = place(b, k), before2 = place(a, m), after2 = place(b, m);
      const up: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const way: V3 = [after[0] - before[0] + after2[0] - before2[0], after[1] - before[1] + after2[1] - before2[1], after[2] - before[2] + after2[2] - before2[2]];
      const face = cross(way, up);
      return unit([face[0] * sign, face[1] * sign, face[2] * sign]);
    });
  });
  const limit = Math.cos(crease * Math.PI / 180), sides: Surface[] = [];
  const around = (i: number): number[] => { const s = [0]; for (let k = 0; k < edges; k++) { const a = sections[i][k], b = sections[i][(k + 1) % count]; s.push(s[k] + Math.hypot(b[0] - a[0], b[1] - a[1])); } return s; };
  const lengths = line.points.map((_, i) => around(i));
  for (let k = 0; k < edges; k++) {
    const out = surface(), m = (k + 1) % count;
    for (let c = 0; c < columns; c++) {
      const i = c % n, own = facing[i][k];
      for (const end of [0, 1]) {
        const other = end ? (k + 1 < edges ? k + 1 : closed ? 0 : -1) : (k > 0 ? k - 1 : closed ? edges - 1 : -1);
        let normal = own;
        if (other >= 0) {
          const f = facing[i][other];
          if (f[0] * own[0] + f[1] * own[1] + f[2] * own[2] > limit) normal = unit([own[0] + f[0], own[1] + f[1], own[2] + f[2]]);
        }
        out.positions.push(...place(i, end ? m : k)); out.normals.push(...normal); out.uvs.push(at[c], lengths[i][k + end]);
      }
    }
    lattice(out, columns, 2);
    sides.push(out);
  }
  let ends: Surface | null = null;
  if (caps && closed && !line.closed) {
    ends = surface();
    for (const i of [0, n - 1]) {
      const p = line.points[i], q = line.points[i ? n - 2 : 1], l = Math.hypot(p[0] - q[0], p[2] - q[2]) || 1;
      const normal: V3 = [(p[0] - q[0]) / l, 0, (p[2] - q[2]) / l];
      // The end is filled on a flat plan of its own, where a rib's height stands in for the plan's second axis.
      const plan: Curve = { closed: true, points: sections[i].map(r => [r[0], 0, r[1]] as Point) }, flat = fill(plan, [], { spacing: 1e3 });
      const first = ends.positions.length / 3;
      for (const [x, , y] of flat.points) {
        ends.positions.push(p[0] + right[i][0] * x, p[1] + y, p[2] + right[i][1] * x);
        ends.normals.push(...normal); ends.uvs.push(x, y);
      }
      for (let t = 0; t < flat.triangles.length; t += 3) {
        const tri = [flat.triangles[t], flat.triangles[t + 1], flat.triangles[t + 2]].map(v => first + v);
        const [a, b, c] = tri.map(v => ends!.positions.slice(v * 3, v * 3 + 3) as V3);
        const f = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
        if (f[0] * normal[0] + f[2] * normal[2] >= 0) ends.indices.push(tri[0], tri[1], tri[2]); else ends.indices.push(tri[0], tri[2], tri[1]);
      }
    }
  }
  return { sides, caps: ends };
}

/** An upright face between a line and the same line at other heights, facing `side`. */
export function face(top: Curve, bottom: Along, side: Side, crease = 32): Surface {
  const at = distances(top), total = at[at.length - 1] || 1, n = top.points.length, columns = n + (top.closed ? 1 : 0), out = surface();
  const own: V3[] = [];
  const sign = sideways(top, side), flat = (i: number): V3 => {
    const a = top.points[i], b = top.points[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, s = sign[i];
    const x = (b[2] - a[2]) / l, z = -(b[0] - a[0]) / l, way = x * s[0] + z * s[1] >= 0 ? 1 : -1;
    return [x * way, 0, z * way];
  };
  for (let i = 0; i < columns - 1; i++) own.push(flat(i));
  const limit = Math.cos(crease * Math.PI / 180);
  for (let i = 0; i < columns - 1; i++) {
    const a = top.points[i], b = top.points[(i + 1) % n], f = own[i], before = own[i - 1] ?? (top.closed ? own[own.length - 1] : f), after = own[i + 1] ?? (top.closed ? own[0] : f);
    const na = before[0] * f[0] + before[2] * f[2] > limit ? unit([before[0] + f[0], 0, before[2] + f[2]]) : f;
    const nb = after[0] * f[0] + after[2] * f[2] > limit ? unit([after[0] + f[0], 0, after[2] + f[2]]) : f;
    const ya = along(bottom, at[i] / total, a, i), yb = along(bottom, at[i + 1] / total, b, (i + 1) % n), first = out.positions.length / 3;
    out.positions.push(a[0], Math.min(a[1], ya), a[2], ...a, b[0], Math.min(b[1], yb), b[2], ...b);
    out.normals.push(...na, ...na, ...nb, ...nb);
    out.uvs.push(at[i], ya, at[i], a[1], at[i + 1], yb, at[i + 1], b[1]);
    lattice(out, 2, 2, first);
  }
  return out;
}

/** A round bar along a line in space. */
export function tube(line: Curve, radius: Along, sides = 8, caps = true): Surface {
  const p = line.points, n = p.length, columns = n + (line.closed ? 1 : 0), at = [0], out = surface();
  for (let c = 1; c < columns; c++) at.push(at[c - 1] + Math.hypot(...p[c % n].map((v, k) => v - p[c - 1][k])));
  const total = at[at.length - 1] || 1;
  const way = (i: number): V3 => {
    const a = p[line.closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = p[line.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  };
  let up: V3 | undefined, first: V3 | undefined;
  for (let c = 0; c < columns; c++) {
    const i = c % n, t = way(i), r = along(radius, at[i] / total, p[i], i);
    const seed: V3 = c === n ? first! : up ?? (Math.abs(t[1]) > .97 ? cross(cross(t, [1, 0, 0]), t) : [0, 1, 0]), d = seed[0] * t[0] + seed[1] * t[1] + seed[2] * t[2];
    const v = unit([seed[0] - t[0] * d, seed[1] - t[1] * d, seed[2] - t[2] * d]), u = cross(t, v); up = v; first ??= v;
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * Math.PI * 2, nx = u[0] * Math.cos(a) + v[0] * Math.sin(a), ny = u[1] * Math.cos(a) + v[1] * Math.sin(a), nz = u[2] * Math.cos(a) + v[2] * Math.sin(a);
      out.positions.push(p[i][0] + nx * r, p[i][1] + ny * r, p[i][2] + nz * r); out.normals.push(nx, ny, nz); out.uvs.push(at[c], a * r);
    }
  }
  lattice(out, columns, sides + 1);
  if (caps && !line.closed) for (const i of [0, n - 1]) {
    const t = way(i), s = i ? 1 : -1, first = out.positions.length / 3, ring = (i ? columns - 1 : 0) * (sides + 1);
    out.positions.push(...p[i]); out.normals.push(t[0] * s, t[1] * s, t[2] * s); out.uvs.push(0, 0);
    for (let k = 0; k <= sides; k++) {
      out.positions.push(...out.positions.slice((ring + k) * 3, (ring + k) * 3 + 3)); out.normals.push(t[0] * s, t[1] * s, t[2] * s); out.uvs.push(0, 0);
    }
    for (let k = 1; k <= sides; k++) out.indices.push(first, ...(i ? [first + k, first + k + 1] : [first + k + 1, first + k]));
  }
  // (a bar's turn is not told by its lattice: every face is made to look out)
  return faced(out);
}

/** Turn every triangle to face the way its corners' normals do. */
export function faced(s: Surface): Surface {
  const { positions: P, normals: N, indices: I } = s;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
    const f = cross([P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]], [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]]);
    if (f[0] * (N[a * 3] + N[b * 3] + N[c * 3]) + f[1] * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + f[2] * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]) < 0) { I[t + 1] = c; I[t + 2] = b; }
  }
  return s;
}

/** A shape turned on a wheel: [radius, height] from its foot to its top, about an upright axis (or part of the way round). */
export function turned(x: number, z: number, outline: readonly (readonly [number, number])[], options: { y?: number; sides?: number; from?: number; to?: number; crease?: number } = {}): Surface {
  const { y = 0, sides = 20, from = 0, to = 360, crease = 32 } = options, out = surface(), limit = Math.cos(crease * Math.PI / 180), n = outline.length;
  const slope = outline.slice(1).map((b, i) => { const a = outline[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] as [number, number]; });
  let run = 0;
  for (let k = 0; k + 1 < n; k++) {
    const a = outline[k], b = outline[k + 1], own = slope[k], first = out.positions.length / 3, long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const mix = (o?: [number, number]): [number, number] => {
      if (!o || o[0] * own[0] + o[1] * own[1] < limit) return own;
      const l = Math.hypot(o[0] + own[0], o[1] + own[1]) || 1; return [(o[0] + own[0]) / l, (o[1] + own[1]) / l];
    };
    const na = mix(slope[k - 1]), nb = mix(slope[k + 1]);
    for (let i = 0; i <= sides; i++) {
      const q = (from + (to - from) * i / sides) * Math.PI / 180, c = Math.cos(q), s = Math.sin(q), u = q * Math.max(...outline.map(o => o[0]));
      out.positions.push(x + c * a[0], y + a[1], z + s * a[0], x + c * b[0], y + b[1], z + s * b[0]);
      out.normals.push(c * na[0], na[1], s * na[0], c * nb[0], nb[1], s * nb[0]);
      out.uvs.push(u, run, u, run + long);
    }
    lattice(out, sides + 1, 2, first); run += long;
  }
  return out;
}
