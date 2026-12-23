// PARK KIT: plan curves.
//
// A sculpted park is drawn from above, as a skate-park builder draws one: a coping is a line on the plan with a
// height, and the wall under it, the deck behind it and the floor it runs down to are all hung on that one line.
// Two surfaces that meet share the same `Curve`, corner for corner, so there is never a crack or a T-joint between
// them for a wheel to find.
//
// Everything is in the level's own metres: X east, Y up, Z south (the way a course is drawn in this game, with north
// along -Z). A point is [x, y, z].

export type Point = readonly [number, number, number];

export interface Curve {
  readonly points: readonly Point[];
  /** The last point joins the first (the first is not repeated). */
  readonly closed: boolean;
}

/** A number, or one worked out for each station of a curve: `t` runs 0..1 along it, `i` is the point's index. */
export type Along = number | ((t: number, at: Point, i: number) => number);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number): number => v < lo ? lo : v > hi ? hi : v;
export const smooth = (t: number): number => { const s = clamp(t, 0, 1); return s * s * (3 - 2 * s); };
/** 0 before `from`, 1 after `to`, eased between (either way round). */
export const ramp = (v: number, from: number, to: number): number => smooth((v - from) / (to - from));

const flat = (a: Point, b: Point): number => Math.hypot(b[0] - a[0], b[2] - a[2]);
const full = (a: Point, b: Point): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** The points as a curve, without repeats. */
export function curve(points: readonly Point[], closed = false): Curve {
  const out: Point[] = [];
  for (const p of points) {
    if (!p.every(Number.isFinite)) throw new Error(`park kit: a corner of a line is not a number (${p.join(', ')})`);
    if (!out.length || full(out[out.length - 1], p) > 1e-6) out.push(p);
  }
  if (closed && out.length > 1 && full(out[0], out[out.length - 1]) <= 1e-6) out.pop();
  return { points: out, closed };
}

/** How far along the plan each point lies; a closed curve has one more, its whole way round. */
export function distances(c: Curve): number[] {
  const at = [0];
  for (let i = 1; i < c.points.length; i++) at.push(at[i - 1] + flat(c.points[i - 1], c.points[i]));
  if (c.closed) at.push(at[at.length - 1] + flat(c.points[c.points.length - 1], c.points[0]));
  return at;
}
export const lengthOf = (c: Curve): number => { const at = distances(c); return at[at.length - 1]; };

/** The place `s` metres along the plan (a closed curve goes round as often as it must). */
export function pointAt(c: Curve, s: number, at = distances(c)): Point {
  const total = at[at.length - 1], n = c.points.length;
  let d = c.closed ? ((s % total) + total) % total : clamp(s, 0, total);
  let i = 1;
  while (i < at.length - 1 && at[i] < d) i++;
  const a = c.points[i - 1], b = c.points[i % n], span = at[i] - at[i - 1];
  d = span > 1e-9 ? (d - at[i - 1]) / span : 0;
  return [lerp(a[0], b[0], d), lerp(a[1], b[1], d), lerp(a[2], b[2], d)];
}

/** The same line with its points about `step` metres apart. */
export function resample(c: Curve, step: number): Curve {
  const at = distances(c), total = at[at.length - 1], n = Math.max(c.closed ? 3 : 1, Math.round(total / step));
  const points: Point[] = [];
  for (let i = 0; i < n + (c.closed ? 0 : 1); i++) points.push(pointAt(c, total * i / n, at));
  return curve(points, c.closed);
}

/** A knot of a spline: [x, z] with a height of its own, or the height its neighbours give it. */
export type Knot = readonly [number, number] | readonly [number, number, number];

const heights = (knots: readonly Knot[], y: number): Point[] => knots.map(k => [k[0], k[2] ?? y, k[1]]);

/** A smooth line through every knot (a centripetal Catmull-Rom: it never overshoots or loops at a tight knot). */
export function spline(knots: readonly Knot[], options: { closed?: boolean; step?: number; y?: number } = {}): Curve {
  const { closed = false, step = 1.2, y = 0 } = options, p = heights(knots, y), n = p.length;
  const fine: Point[] = [];
  const get = (i: number): Point => {
    if (closed) return p[((i % n) + n) % n];
    if (i < 0) return [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1], 2 * p[0][2] - p[1][2]];
    if (i >= n) return [2 * p[n - 1][0] - p[n - 2][0], 2 * p[n - 1][1] - p[n - 2][1], 2 * p[n - 1][2] - p[n - 2][2]];
    return p[i];
  };
  const segments = closed ? n : n - 1;
  for (let s = 0; s < segments; s++) {
    const a = get(s - 1), b = get(s), c = get(s + 1), d = get(s + 2);
    const t0 = 0, t1 = t0 + Math.sqrt(Math.max(1e-6, flat(a, b))), t2 = t1 + Math.sqrt(Math.max(1e-6, flat(b, c))),
      t3 = t2 + Math.sqrt(Math.max(1e-6, flat(c, d)));
    const pieces = Math.max(8, Math.ceil(flat(b, c) / (step * .25)));
    for (let k = 0; k < pieces; k++) {
      const t = lerp(t1, t2, k / pieces), out: number[] = [];
      for (let axis = 0; axis < 3; axis++) {
        const a1 = (a[axis] * (t1 - t) + b[axis] * (t - t0)) / (t1 - t0), a2 = (b[axis] * (t2 - t) + c[axis] * (t - t1)) / (t2 - t1),
          a3 = (c[axis] * (t3 - t) + d[axis] * (t - t2)) / (t3 - t2);
        const b1 = (a1 * (t2 - t) + a2 * (t - t0)) / (t2 - t0), b2 = (a2 * (t3 - t) + a3 * (t - t1)) / (t3 - t1);
        out.push((b1 * (t2 - t) + b2 * (t - t1)) / (t2 - t1));
      }
      fine.push(out as unknown as Point);
    }
  }
  if (!closed) fine.push(p[n - 1]);
  return resample(curve(fine, closed), step);
}

/** The same line without the points nobody would miss: none of it moves by more than `most` metres. (Its ends stay, and so
 * does the first point of a closed line.) */
export function thinned(line: Curve, most: number): Curve {
  const p = line.closed ? [...line.points, line.points[0]] : line.points, keep = new Set([0, p.length - 1]), spans: [number, number][] = [[0, p.length - 1]];
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [a, b] = span, d = [0, 1, 2].map(k => p[b][k] - p[a][k]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; let far = most, at = -1;
    for (let i = a + 1; i < b; i++) {
      const v = [0, 1, 2].map(k => p[i][k] - p[a][k]), t = l ? Math.min(1, Math.max(0, (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l)) : 0, off = Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t);
      if (off > far) { far = off; at = i; }
    }
    if (at > 0) { keep.add(at); spans.push([a, at], [at, b]); }
  }
  return { points: p.filter((_, i) => keep.has(i) && (i < p.length - 1 || !line.closed)), closed: line.closed };
}

/** The same smooth line with its points where it bends: no more than `turn` degrees or `most` metres between two of them.
 * A long lip needs about half as many as at even steps, and none of its curves is coarser. */
export function flow(knots: readonly Knot[], options: { closed?: boolean; most?: number; turn?: number; y?: number } = {}): Curve {
  const { closed = false, most = 2.2, turn = 7.5, y = 0 } = options, p = spline(knots, { closed, step: .22, y }).points, n = p.length, out: Point[] = [p[0]];
  let bend = 0, run = 0;
  for (let i = 1; i < n; i++) {
    const a = p[i - 1], b = p[i], c = p[(i + 1) % n];
    run += flat(a, b);
    if (i < n - 1 || closed) {
      const by = Math.atan2(c[2] - b[2], c[0] - b[0]) - Math.atan2(b[2] - a[2], b[0] - a[0]);
      bend += Math.abs(Math.atan2(Math.sin(by), Math.cos(by)));
    }
    if (bend * 180 / Math.PI >= turn || run >= most || i === n - 1 && !closed) { out.push(b); bend = 0; run = 0; }
  }
  if (closed && out.length > 3 && flat(out[0], out[out.length - 1]) < .4) out.pop();
  return { points: out, closed };
}

/** A corner of a path: [x, z, corner radius, height]. */
export type Corner = readonly [number, number] | readonly [number, number, number] | readonly [number, number, number, number];

/** Straight runs joined by true arcs. `step` is the spacing round the arcs, `straight` along the runs. */
export function path(corners: readonly Corner[], options: { closed?: boolean; step?: number; straight?: number; y?: number } = {}): Curve {
  const { closed = false, step = 1, straight = 3, y = 0 } = options;
  // (two corners on one spot are one)
  const clean = corners.filter((c, i) => { const q = corners[i ? i - 1 : corners.length - 1]; return !i && !closed || Math.hypot(c[0] - q[0], c[1] - q[1]) > 1e-6; }), n = clean.length;
  const at = clean.map(c => [c[0], c[3] ?? y, c[1]] as Point), out: Point[] = [];
  const line = (a: Point, b: Point): void => {
    const pieces = Math.max(1, Math.ceil(flat(a, b) / straight - 1e-6));
    for (let k = 0; k < pieces; k++) out.push([lerp(a[0], b[0], k / pieces), lerp(a[1], b[1], k / pieces), lerp(a[2], b[2], k / pieces)]);
  };
  let from: Point | null = null, first: Point | null = null;
  for (let i = 0; i < n; i++) {
    const here = at[i], radius = clean[i][2] ?? 0;
    if (!closed && (i === 0 || i === n - 1)) {
      if (from) line(from, here);
      from = here; if (!first) first = here;
      continue;
    }
    const before = at[(i + n - 1) % n], after = at[(i + 1) % n], la = flat(here, before), lb = flat(here, after);
    const ux = (before[0] - here[0]) / la, uz = (before[2] - here[2]) / la, vx = (after[0] - here[0]) / lb, vz = (after[2] - here[2]) / lb;
    const angle = Math.acos(clamp(ux * vx + uz * vz, -1, 1)), turn = Math.PI - angle;
    if (radius <= 0 || turn < 1e-3) {
      if (from) line(from, here);
      from = here; if (!first) first = here;
      continue;
    }
    const back = Math.min(radius / Math.tan(angle / 2), la * .4999, lb * .4999), r = back * Math.tan(angle / 2);
    const a: Point = [here[0] + ux * back, lerp(here[1], before[1], back / la), here[2] + uz * back];
    const b: Point = [here[0] + vx * back, lerp(here[1], after[1], back / lb), here[2] + vz * back];
    if (from) line(from, a);
    if (!first) first = a;
    const bis = Math.hypot(ux + vx, uz + vz), centre = r / Math.sin(angle / 2);
    const cx = here[0] + (ux + vx) / bis * centre, cz = here[2] + (uz + vz) / bis * centre;
    const a0 = Math.atan2(a[2] - cz, a[0] - cx); let a1 = Math.atan2(b[2] - cz, b[0] - cx);
    while (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
    while (a1 - a0 < -Math.PI) a1 += Math.PI * 2;
    const pieces = Math.max(2, Math.ceil(Math.max(Math.abs(a1 - a0) * r / step, Math.abs(a1 - a0) / (Math.PI / 14))));
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces, q = lerp(a0, a1, t);
      out.push([cx + Math.cos(q) * r, lerp(a[1], b[1], t), cz + Math.sin(q) * r]);
    }
    from = b;
  }
  if (closed) line(from!, first!); else out.push(from!);
  return curve(out, closed);
}

/** Part of a circle, from angle `from` to `to` in degrees (0 is east, 90 south); all of it by default. */
export function circle(x: number, z: number, radius: number, options: { y?: number; step?: number; from?: number; to?: number; pieces?: number } = {}): Curve {
  const { y = 0, step = 1, from = 0, to = 360 } = options, sweep = (to - from) * Math.PI / 180, closed = Math.abs(to - from) >= 359.999;
  const pieces = options.pieces ?? Math.max(8, Math.ceil(Math.abs(sweep) * radius / step)), points: Point[] = [];
  for (let i = 0; i < pieces + (closed ? 0 : 1); i++) {
    const a = from * Math.PI / 180 + sweep * i / pieces;
    points.push([x + Math.cos(a) * radius, y, z + Math.sin(a) * radius]);
  }
  return curve(points, closed);
}

export const straight = (a: Point, b: Point, step = 3): Curve => resample(curve([a, b]), Math.min(step, Math.max(.01, flat(a, b))));

export const reverse = (c: Curve): Curve => ({ points: [...c.points].reverse(), closed: c.closed });
/** The same plan with other heights. */
export function lift(c: Curve, y: Along): Curve {
  const at = distances(c), total = at[at.length - 1] || 1;
  return { closed: c.closed, points: c.points.map((p, i) => [p[0], typeof y === 'number' ? y : y(at[i] / total, p, i), p[2]]) };
}
export const raise = (c: Curve, by: number): Curve => lift(c, (_, p) => p[1] + by);

/** The part of a curve between two of its points (round the end of a closed one if `to` is not past `from`). */
export function between(c: Curve, from: number, to: number): Curve {
  const n = c.points.length, out: Point[] = [];
  let end = to;
  if (c.closed) while (end <= from) end += n;
  for (let i = from; i <= end; i++) out.push(c.points[c.closed ? ((i % n) + n) % n : i]);
  return { points: out, closed: false };
}
/** The part of a curve between two distances along it, cut exactly there (round the end of a closed one if `to` is not past `from`). */
export function part(c: Curve, from: number, to: number): Curve {
  const at = distances(c), total = at[at.length - 1], n = c.points.length, end = c.closed && to <= from ? to + total : to, out: Point[] = [pointAt(c, from, at)];
  for (let turn = 0; turn < 2; turn++) for (let i = 0; i < n; i++) { const s = at[i] + turn * total; if (s > from + .05 && s < end - .05 && (c.closed || !turn)) out.push(c.points[i]); }
  out.push(pointAt(c, end, at));
  return curve(out);
}
/** The index of the point nearest a place on the plan. */
export function nearest(c: Curve, x: number, z: number): number {
  let best = 0, least = Infinity;
  c.points.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < least) { least = d; best = i; } });
  return best;
}
/** The part of a curve between the points nearest two places. */
export const slice = (c: Curve, a: readonly [number, number], b: readonly [number, number]): Curve => between(c, nearest(c, ...a), nearest(c, ...b));

/** Open curves laid end to end as one (each is turned round if its other end is the nearer). */
export function join(...parts: Curve[]): Curve {
  const out: Point[] = [...parts[0].points];
  for (let i = 1; i < parts.length; i++) {
    const p = parts[i].points;
    if (i === 1) {
      const start = out[0], end = out[out.length - 1], near = (q: Point): number => Math.min(full(q, p[0]), full(q, p[p.length - 1]));
      if (near(start) < near(end) - 1e-9) out.reverse();
    }
    const last = out[out.length - 1];
    out.push(...(full(last, p[0]) <= full(last, p[p.length - 1]) ? p : [...p].reverse()));
  }
  return curve(out);
}

/** The corner of a line that lies nearest to a place, as that very corner: what is laid out from it meets the line without a gap. */
export const corner = (c: Curve, q: readonly [number, number]): Point => c.points[nearest(c, q[0], q[1])];

/** A closed outline from lines and single corners laid end to end, each line turned to go on from where the last one ended. */
export function plot(...parts: readonly (Curve | Point)[]): Curve {
  const out: Point[] = [], isPoint = (part: Curve | Point): part is Point => Array.isArray(part);
  parts.forEach((part, k) => {
    if (isPoint(part)) { out.push(part); return; }
    const p = part.points, first = p[0], last = p[p.length - 1]; let forward: boolean;
    if (out.length) forward = flat(out[out.length - 1], first) <= flat(out[out.length - 1], last);
    else {
      // (the first line has nothing before it: it ends at whichever of its ends lies nearer to what comes next)
      const next = parts[(k + 1) % parts.length], q = isPoint(next) ? [next] : [next.points[0], next.points[next.points.length - 1]];
      forward = Math.min(...q.map(v => flat(v, last))) <= Math.min(...q.map(v => flat(v, first)));
    }
    out.push(...(forward ? p : [...p].reverse()));
  });
  // (two corners less than two centimetres apart are the same corner)
  const clean = out.filter((p, i) => !i || flat(out[i - 1], p) > .02);
  while (clean.length > 1 && flat(clean[0], clean[clean.length - 1]) <= .02) clean.pop();
  return { points: clean, closed: true };
}

/** Twice the signed area on the plan: above zero runs clockwise seen from above (Z points down the page). */
export function turning(c: Curve): number {
  let area = 0; const p = c.points;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; area += p[i][0] * q[2] - q[0] * p[i][2]; }
  return area;
}
export const areaOf = (c: Curve): number => Math.abs(turning(c)) / 2;

export type Side = 'left' | 'right' | 'in' | 'out';

/** For every point, the unit direction on the plan that points to `side`: left and right as one travels along the
 * curve and looks from above, in and out for a closed one. */
export function sideways(c: Curve, side: Side): [number, number][] {
  const p = c.points, n = p.length;
  let sign = side === 'left' ? 1 : -1;
  if (side === 'in' || side === 'out') sign = (turning(c) > 0 ? -1 : 1) * (side === 'in' ? 1 : -1);
  const unit = (a: Point, b: Point): [number, number] => { const l = flat(a, b) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; };
  return p.map((q, i) => {
    const a = c.closed || i > 0 ? unit(p[(i + n - 1) % n], q) : null, b = c.closed || i < n - 1 ? unit(q, p[(i + 1) % n]) : null;
    let x = (a?.[0] ?? 0) + (b?.[0] ?? 0), z = (a?.[1] ?? 0) + (b?.[1] ?? 0);
    const l = Math.hypot(x, z) || 1; x /= l; z /= l;
    return [z * sign, -x * sign];
  });
}

export const along = (value: Along, t: number, at: Point, i: number): number => typeof value === 'number' ? value : value(t, at, i);

/** The curve moved sideways, station by station. The mitre at a sharp corner is kept, so walls keep their width. */
export function offset(c: Curve, distance: Along, side: Side): Curve {
  const normal = sideways(c, side), p = c.points, n = p.length, at = distances(c), total = at[at.length - 1] || 1;
  return { closed: c.closed, points: p.map((q, i) => {
    const before = c.closed || i > 0 ? p[(i + n - 1) % n] : null, after = c.closed || i < n - 1 ? p[(i + 1) % n] : null;
    let stretch = 1;
    if (before && after) {
      const ax = q[0] - before[0], az = q[2] - before[2], bx = after[0] - q[0], bz = after[2] - q[2];
      const cos = (ax * bx + az * bz) / ((Math.hypot(ax, az) || 1) * (Math.hypot(bx, bz) || 1));
      stretch = 1 / Math.max(.5, Math.sqrt(clamp((1 + cos) / 2, 0, 1)));
    }
    const d = along(distance, at[i] / total, q, i) * stretch;
    return [q[0] + normal[i][0] * d, q[1], q[2] + normal[i][1] * d];
  }) };
}

/** Where a curve moved sideways has folded over itself: a place, or null. (A wall whose run is wider than the bend it
 * goes round folds there: the drawing is wrong, not the mesh.) */
export function folded(from: Curve, to: Curve): Point | null {
  const n = from.points.length;
  for (let i = 0; i < n - (from.closed ? 0 : 1); i++) {
    const a = from.points[i], b = from.points[(i + 1) % n], c = to.points[i], d = to.points[(i + 1) % n];
    const run = flat(c, d);
    if (run > .02 && (b[0] - a[0]) * (d[0] - c[0]) + (b[2] - a[2]) * (d[2] - c[2]) < 0) return c;
  }
  return null;
}

/** Is a place inside a closed curve? */
export function inside(c: Curve, x: number, z: number): boolean {
  const p = c.points; let odd = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[2] > z) !== (b[2] > z) && x < (b[0] - a[0]) * (z - a[2]) / (b[2] - a[2]) + a[0]) odd = !odd;
  }
  return odd;
}
/** How far a place is from a curve on the plan, and the height of the curve there. */
export function reach(c: Curve, x: number, z: number): { distance: number; y: number; s: number } {
  const p = c.points, n = p.length, last = c.closed ? n : n - 1;
  let best = Infinity, y = 0, s = 0, run = 0; // (`best` squared: this is asked hundreds of thousands of times while a park is built)
  for (let i = 0; i < last; i++) {
    const a = p[i], b = p[i + 1 < n ? i + 1 : 0], dx = b[0] - a[0], dz = b[2] - a[2], l2 = dx * dx + dz * dz, ex = x - a[0], ez = z - a[2];
    let t = l2 > 1e-12 ? (ex * dx + ez * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ox = ex - dx * t, oz = ez - dz * t, d = ox * ox + oz * oz, l = Math.sqrt(l2);
    if (d < best) { best = d; y = lerp(a[1], b[1], t); s = run + l * t; }
    run += l;
  }
  return { distance: Math.sqrt(best), y, s };
}
