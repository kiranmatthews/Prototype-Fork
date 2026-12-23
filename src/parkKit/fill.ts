import { inside, type Curve, type Point } from './curves';

// PARK KIT: the ground between the lines.
//
// A floor or a deck is whatever lies inside one closed curve and outside others (the bowls cut into it). It is filled
// with evenly sized triangles that keep every corner of those curves, so it meets its neighbours exactly. Its height is
// theirs at the edges and is stretched between them like a skin (a flat plate where they are level, a gentle warp where
// a coping climbs), and a `relief` can then push the inside of it up or down: a hump, a crater, a roller.
//
// The triangles are a constrained Delaunay triangulation: the plainest way to have no slivers for a wheel to
// catch on, and none of the long fans a polygon clipper leaves.

export interface Filled { points: Point[]; triangles: number[] }

export interface FillOptions {
  /** Roughly how far apart its inner points are (metres), everywhere or at each place. */
  spacing?: number | ((x: number, z: number) => number);
  /** The finest spacing a `spacing` function gives. */
  finest?: number;
  /** Lines the triangles must follow inside it (a crest, the edge of a painted figure). */
  lines?: readonly Curve[];
  /** The height of an inner point, from the height the skin gives it there. */
  relief?: (x: number, z: number, y: number) => number;
}

class Delaunay {
  readonly x: number[] = []; readonly z: number[] = [];
  /** Three corners to a triangle, and the triangle across the side that faces each. */
  readonly v: number[] = []; readonly n: number[] = [];
  /** A triangle at each point. */
  private readonly at: number[] = [];
  private last = 0;

  constructor(x0: number, z0: number, x1: number, z1: number) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, size = Math.max(x1 - x0, z1 - z0, 1) * 40;
    for (const [x, z] of [[cx - size, cz - size], [cx + size, cz - size], [cx, cz + size]]) { this.x.push(x); this.z.push(z); this.at.push(0); }
    this.v.push(0, 1, 2); this.n.push(-1, -1, -1);
    if (this.side(0, 1, 2) < 0) { this.v[1] = 2; this.v[2] = 1; }
  }

  /** Above zero where `c` lies to the inner side of a-b in this triangulation. */
  private side(a: number, b: number, c: number): number {
    const { x, z } = this;
    return (x[b] - x[a]) * (z[c] - z[a]) - (z[b] - z[a]) * (x[c] - x[a]);
  }
  private inCircle(a: number, b: number, c: number, d: number): boolean {
    const { x, z } = this, ax = x[a] - x[d], az = z[a] - z[d], bx = x[b] - x[d], bz = z[b] - z[d], cx = x[c] - x[d], cz = z[c] - z[d];
    const aa = ax * ax + az * az, bb = bx * bx + bz * bz, cc = cx * cx + cz * cz;
    return ax * (bz * cc - bb * cz) - az * (bx * cc - bb * cx) + aa * (bx * cz - bz * cx) > 1e-9 * (aa + bb + cc);
  }
  private relink(t: number, from: number, to: number): void {
    if (t < 0) return;
    for (let k = 0; k < 3; k++) if (this.n[t * 3 + k] === from) { this.n[t * 3 + k] = to; return; }
  }
  private set(t: number, a: number, b: number, c: number, na: number, nb: number, nc: number): void {
    const i = t * 3;
    this.v[i] = a; this.v[i + 1] = b; this.v[i + 2] = c; this.n[i] = na; this.n[i + 1] = nb; this.n[i + 2] = nc;
    this.at[a] = this.at[b] = this.at[c] = t;
  }
  /** Turn the side of `t` that faces its corner `k` into the other diagonal. */
  private flip(t: number, k: number): number {
    const { v, n } = this, u = n[t * 3 + k], p = v[t * 3 + k], a = v[t * 3 + (k + 1) % 3], b = v[t * 3 + (k + 2) % 3];
    let j = 0; while (n[u * 3 + j] !== t) j++;
    const q = v[u * 3 + j], nA = n[t * 3 + (k + 1) % 3], nB = n[t * 3 + (k + 2) % 3], nC = n[u * 3 + (j + 1) % 3], nD = n[u * 3 + (j + 2) % 3];
    this.set(t, p, a, q, nC, u, nB); this.set(u, p, q, b, nD, nA, t);
    this.relink(nC, u, t); this.relink(nA, t, u);
    return u;
  }

  add(x: number, z: number): number {
    const { v, n } = this, p = this.x.length;
    this.x.push(x); this.z.push(z); this.at.push(0);
    let t = this.last;
    walk: for (let guard = 0; guard < 1e6; guard++) {
      for (let k = 0; k < 3; k++) {
        const a = v[t * 3 + (k + 1) % 3], b = v[t * 3 + (k + 2) % 3];
        if (this.side(a, b, p) < -1e-9 && n[t * 3 + k] >= 0) { t = n[t * 3 + k]; continue walk; }
      }
      break;
    }
    const [a, b, c] = [v[t * 3], v[t * 3 + 1], v[t * 3 + 2]], [na, nb, nc] = [n[t * 3], n[t * 3 + 1], n[t * 3 + 2]];
    const t1 = v.length / 3, t2 = t1 + 1;
    v.push(0, 0, 0, 0, 0, 0); n.push(-1, -1, -1, -1, -1, -1);
    this.set(t, p, b, c, na, t1, t2); this.set(t1, p, c, a, nb, t2, t); this.set(t2, p, a, b, nc, t, t1);
    this.relink(nb, t, t1); this.relink(nc, t, t2);
    const open = [t, t1, t2];
    while (open.length) {
      const s = open.pop()!, u = n[s * 3];
      if (u < 0) continue;
      let j = 0; while (n[u * 3 + j] !== s) j++;
      const q = v[u * 3 + j], e = v[s * 3 + 1], f = v[s * 3 + 2];
      // (a point that lies on a side leaves a flat triangle there: its side is always turned)
      if (this.side(p, e, f) > 1e-10 && !this.inCircle(p, e, f, q)) continue;
      if (this.side(p, e, q) <= 0 || this.side(p, q, f) <= 0) continue;
      open.push(s, this.flip(s, 0));
    }
    this.last = t;
    return p;
  }

  /** The triangle with the side a-b (going round `a`), and the corner that faces it; null where they are not joined. */
  private edge(a: number, b: number): [number, number] | null {
    const { v, n } = this; let t = this.at[a];
    for (const way of [1, 2]) {
      const start = this.at[a]; t = start;
      do {
        let i = 0; while (v[t * 3 + i] !== a) i++;
        const p = v[t * 3 + (i + 1) % 3], q = v[t * 3 + (i + 2) % 3];
        if (p === b) return [t, (i + 2) % 3];
        if (q === b) return [t, (i + 1) % 3];
        t = n[t * 3 + (i + way) % 3];
      } while (t >= 0 && t !== start);
      if (t >= 0) break;
    }
    return null;
  }
  private crosses(a: number, b: number, c: number, d: number): boolean {
    if (a === c || a === d || b === c || b === d) return false;
    return this.side(a, b, c) * this.side(a, b, d) < 0 && this.side(c, d, a) * this.side(c, d, b) < 0;
  }

  /** (the sides that are held: a line that crosses one of them is a slip in the plan) */
  private readonly held = new Set<string>();
  private keep(a: number, b: number): void { this.held.add(`${Math.min(a, b)},${Math.max(a, b)}`); }
  /** Make a-b a side of the triangulation. */
  hold(a: number, b: number): void {
    if (a === b) return;
    if (this.edge(a, b)) { this.keep(a, b); return; }
    const { v, n } = this, cut: [number, number][] = [];
    // Round `a` to the triangle the line leaves it through...
    let t = -1, facing = -1;
    const start = this.at[a];
    for (const way of [1, 2]) {
      let s = start;
      do {
        let i = 0; while (v[s * 3 + i] !== a) i++;
        const p = v[s * 3 + (i + 1) % 3], q = v[s * 3 + (i + 2) % 3];
        for (const m of [p, q]) if (Math.abs(this.side(a, b, m)) < 1e-9 * (Math.abs(this.x[b] - this.x[a]) + Math.abs(this.z[b] - this.z[a]) + 1) &&
            (this.x[m] - this.x[a]) * (this.x[b] - this.x[a]) + (this.z[m] - this.z[a]) * (this.z[b] - this.z[a]) > 0) {
          // (another point lies on the line: hold each half)
          this.hold(a, m); this.hold(m, b); return;
        }
        if (this.crosses(a, b, p, q)) { t = s; facing = i; break; }
        s = n[s * 3 + (i + way) % 3];
      } while (s >= 0 && s !== start);
      if (t >= 0 || s === start) break;
    }
    if (t < 0) throw new Error(`park kit: no way from (${this.x[a].toFixed(2)}, ${this.z[a].toFixed(2)}) to (${this.x[b].toFixed(2)}, ${this.z[b].toFixed(2)})`);
    // ...then through every side it crosses...
    for (let guard = 0; guard < 1e5; guard++) {
      const p = v[t * 3 + (facing + 1) % 3], q = v[t * 3 + (facing + 2) % 3], u = n[t * 3 + facing];
      if (this.held.has(`${Math.min(p, q)},${Math.max(p, q)}`)) throw new Error(`park kit: two lines cross near (${this.x[p].toFixed(2)}, ${this.z[p].toFixed(2)})`);
      cut.push([p, q]);
      let j = 0; while (n[u * 3 + j] !== t) j++;
      const m = v[u * 3 + j];
      if (m === b) break;
      if (Math.abs(this.side(a, b, m)) < 1e-9) { this.hold(a, m); this.hold(m, b); return; }
      t = u;
      let next = -1;
      for (let k = 0; k < 3; k++) { const c = v[u * 3 + (k + 1) % 3], d = v[u * 3 + (k + 2) % 3]; if (k !== j && this.crosses(a, b, c, d)) next = k; }
      if (next < 0) throw new Error('park kit: lost a held line');
      facing = next;
    }
    // ...and those sides are turned until none of them crosses it.
    for (let guard = 0; cut.length && guard < 1e5; guard++) {
      const [p, q] = cut.shift()!, found = this.edge(p, q);
      if (!found) continue;
      const [s, k] = found, u = n[s * 3 + k];
      let j = 0; while (n[u * 3 + j] !== s) j++;
      const c = v[s * 3 + k], d = v[u * 3 + j];
      if (!this.crosses(c, d, p, q)) { cut.push([p, q]); continue; }
      this.flip(s, k);
      if (this.crosses(a, b, c, d)) cut.push([c, d]);
    }
    if (!this.edge(a, b)) throw new Error(`park kit: two lines cross near (${this.x[a].toFixed(2)}, ${this.z[a].toFixed(2)})`);
    this.keep(a, b);
  }
}

/** A small steady scatter, so that a lattice has no four points on one circle. */
const scatter = (i: number, j: number, k: number): number => {
  const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s) - .5;
};

export function fill(outer: Curve, holes: readonly Curve[] = [], options: FillOptions = {}): Filled {
  const loops = [outer, ...holes], lines = options.lines ?? [];
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of outer.points) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  const mesh = new Delaunay(x0, z0, x1, z1), y: number[] = [0, 0, 0], ids = new Map<string, number>(), held: [number, number][] = [];
  const key = (p: Point): string => `${Math.round(p[0] * 1e4)},${Math.round(p[2] * 1e4)}`;
  const place = (p: Point): number => {
    const k = key(p); let id = ids.get(k);
    if (id === undefined) { ids.set(k, id = mesh.add(p[0], p[2])); y[id] = p[1]; }
    return id;
  };
  const cell = 4, near = new Map<string, [Point, Point][]>();
  for (const c of [...loops, ...lines]) {
    const at = c.points.map(place), n = at.length;
    for (let i = 0; i < n - (c.closed ? 0 : 1); i++) {
      const a = c.points[i], b = c.points[(i + 1) % n];
      held.push([at[i], at[(i + 1) % n]]);
      for (let gx = Math.floor((Math.min(a[0], b[0]) - 3) / cell); gx <= Math.floor((Math.max(a[0], b[0]) + 3) / cell); gx++)
        for (let gz = Math.floor((Math.min(a[2], b[2]) - 3) / cell); gz <= Math.floor((Math.max(a[2], b[2]) + 3) / cell); gz++) {
          const k = `${gx},${gz}`, list = near.get(k); if (list) list.push([a, b]); else near.set(k, [[a, b]]);
        }
    }
  }
  const edges = mesh.x.length;
  const clear = (x: number, z: number): number => {
    let best = 9;
    for (const [a, b] of near.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? []) {
      const dx = b[0] - a[0], dz = b[2] - a[2], l2 = dx * dx + dz * dz, t = l2 > 0 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / l2)) : 0;
      best = Math.min(best, (x - a[0] - dx * t) ** 2 + (z - a[2] - dz * t) ** 2);
    }
    return Math.sqrt(best);
  };
  // Inner points: a lattice of triangles, coarse first and then finer where it is asked to be.
  const spacing = options.spacing ?? 3, gap = typeof spacing === 'number' ? () => spacing : spacing;
  const finest = typeof spacing === 'number' ? spacing : options.finest ?? 1;
  const taken = new Map<string, Point[]>(), free = (x: number, z: number, d: number): boolean => {
    const g = Math.ceil(d / 2);
    for (let i = Math.floor(x / 2) - g; i <= Math.floor(x / 2) + g; i++) for (let j = Math.floor(z / 2) - g; j <= Math.floor(z / 2) + g; j++)
      for (const p of taken.get(`${i},${j}`) ?? []) if ((p[0] - x) ** 2 + (p[2] - z) ** 2 < d * d) return false;
    return true;
  };
  let levels = 0, size = finest;
  while (typeof spacing !== 'number' && size * 2 <= 8 && levels < 4) { size *= 2; levels++; }
  for (let level = levels; level >= 0; level--) {
    const h = finest * 2 ** level, rows = Math.ceil((z1 - z0) / (h * .866)), columns = Math.ceil((x1 - x0) / h);
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
      const x = x0 + (c + (r % 2 ? .5 : 0) + scatter(r, c, level) * .16) * h, z = z0 + (r + scatter(c, r, level + 9) * .16) * h * .866;
      const want = gap(x, z);
      if (typeof spacing !== 'number' && (want > h * 1.5 && level < levels || want < h * .75 && level > 0)) continue;
      if (!inside(outer, x, z) || holes.some(hole => inside(hole, x, z)) || clear(x, z) < Math.min(2.6, h * .6)) continue;
      if (levels && !free(x, z, h * .7)) continue;
      const id = mesh.add(x, z), k = `${Math.floor(x / 2)},${Math.floor(z / 2)}`, at: Point = [x, 0, z];
      y[id] = NaN;
      if (levels) { const list = taken.get(k); if (list) list.push(at); else taken.set(k, [at]); }
    }
  }
  for (const [a, b] of held) mesh.hold(a, b);
  const triangles: number[] = [], beside: number[][] = [];
  for (let t = 0; t < mesh.v.length; t += 3) {
    const [a, b, c] = [mesh.v[t], mesh.v[t + 1], mesh.v[t + 2]];
    if (a < 3 || b < 3 || c < 3) continue;
    const x = (mesh.x[a] + mesh.x[b] + mesh.x[c]) / 3, z = (mesh.z[a] + mesh.z[b] + mesh.z[c]) / 3;
    if (!inside(outer, x, z) || holes.some(hole => inside(hole, x, z))) continue;
    // (turned to face up)
    triangles.push(a, c, b);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { (beside[p] ??= []).push(q); (beside[q] ??= []).push(p); }
  }
  // The skin: every inner point settles at the mean of its neighbours.
  let low = Infinity, high = -Infinity;
  for (let i = 3; i < edges; i++) { low = Math.min(low, y[i]); high = Math.max(high, y[i]); }
  for (let i = edges; i < mesh.x.length; i++) y[i] = (low + high) / 2;
  if (high - low > 1e-6) for (let turn = 0; turn < 600; turn++) {
    let moved = 0;
    for (let i = edges; i < mesh.x.length; i++) {
      const list = beside[i]; if (!list) continue;
      let sum = 0; for (const j of list) sum += y[j];
      const step = (sum / list.length - y[i]) * 1.6; y[i] += step; moved = Math.max(moved, Math.abs(step));
    }
    if (moved < 1e-4) break;
  }
  if (options.relief) for (let i = edges; i < mesh.x.length; i++) y[i] = options.relief(mesh.x[i], mesh.z[i], y[i]);
  // Only the points a triangle uses, in order.
  const used = new Map<number, number>(), points: Point[] = [];
  const out = triangles.map(i => {
    let id = used.get(i);
    if (id === undefined) { used.set(i, id = points.length); points.push([mesh.x[i], y[i], mesh.z[i]]); }
    return id;
  });
  return { points, triangles: out };
}
