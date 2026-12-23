import { along, distances, inside, nearest, ramp, raise, thinned, turning, type Along, type Curve, type Point, type Side } from './curves';
import type { FillOptions } from './fill';
import type { CopingOptions, PutOptions, Zone } from './plan';
import { ground, surface, wall, type Surface, type Wall, type WallOptions } from './surfaces';

// PARK KIT: LONG SHORES. One wall under one lip that goes on for hundreds of metres, whose height, steepness and paint change on
// its way, with mouths laid back into it where one rides in and out; and ground that changes its paint along drawn lines.

/** Some of a surface's triangles as a surface of their own. */
function some(s: Surface, triangles: readonly number[]): Surface {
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
const sorted = <K>(lists: Map<K, number[]>, key: K, ...ids: number[]): void => { const list = lists.get(key); if (list) list.push(...ids); else lists.set(key, ids); };

/** Where a shore lies back into a bank: the middle of it, how wide it is, and over how many metres it stands up again. */
export interface ShoreMouth {
  at: readonly [number, number]; width: number; ease?: number; steepest?: number; foot?: number; crown?: number;
  /** What it is painted where it lies back (`mouthPaint` of the shore unless it says). */
  paint?: string;
}
export interface ShoreOptions extends Omit<WallOptions, 'bands' | 'name'> {
  /** What it is painted at each corner of its lip: the band under the coping, and the wall. */
  paint: (at: Point, i: number) => readonly [band: string, wall: string];
  /** How deep the band is. */
  band?: number;
  /** The plain upright strip between two paints that meet. */
  divide?: string | null;
  /** What a mouth is painted where it lies back: in another colour than the wall beside it, so that it is read as a way in. */
  mouthPaint?: string;
  mouths?: readonly ShoreMouth[];
  /** Stretches of the lip without a coping, though the wall stands there (a bridge or a flight lands on it): the middle and the width. */
  gaps?: readonly { at: readonly [number, number]; width: number }[];
  /** Where a floor lies over the wall: how high it is there, or null. The wall ends in it: on a ridden wall the board feels that wall alone, and would roll on down through the floor. */
  floor?: (at: Point) => number | null;
  /** A wall lower than this has no coping. */
  least?: number;
  coping?: CopingOptions | false;
  /** Lines that its first coping comes from and that its last one goes on in: one coping with them (a gully that joins an open shore). */
  lead?: Curve; tail?: Curve;
}
/** ONE wall under one lip (one body to the board), with its mouths, its paints, and its copings wherever it stands up. */
export function shore(z: Zone, name: string, lip: Curve, o: ShoreOptions): { foot: Curve; made: Wall; copings: Curve[] } {
  const { paint, band = .6, divide = 'trim', mouthPaint, mouths = [], gaps = [], least = 1.3, coping = {}, lead, tail, floor, ...rest } = o, at = distances(lip), total = at[at.length - 1], n = lip.points.length;
  const near = (q: readonly [number, number]): number => at[nearest(lip, q[0], q[1])], away = (i: number, s: number): number => { const d = Math.abs(at[i] - s); return lip.closed ? Math.min(d, total - d) : d; };
  const open = mouths.map(m => ({ ease: 7, steepest: 33, foot: 6, crown: 3.4, ...m, s: near(m.at) }));
  const mixed = (own: Along, key: 'steepest' | 'foot' | 'crown'): Along => (t, p, i) => open.reduce((v, m) => v + (m[key] - v) * ramp(away(i, m.s), m.width / 2 + m.ease, m.width / 2), along(own, t, p, i));
  const steepest = mixed(rest.steepest ?? 90, 'steepest'), foot = mixed(rest.foot, 'foot'), round = mixed(rest.crown ?? 0, 'crown');
  // (a round-over is there or it is not: one of a few centimetres is of no use to the board, and would cost the whole wall its rows)
  const crown: Along = (t, p, i) => { const r = along(round, t, p, i); return r < 1 ? 0 : r; };
  const made = wall(lip, { ...rest, steepest, foot, crown, name, bands: [band] }), columns = n + (lip.closed ? 1 : 0);
  const paints = lip.points.map((p, i) => { const own = open.find(m => away(i, m.s) < m.width / 2 + m.ease * .45), plain = own && (own.paint ?? mouthPaint); return plain ? [plain, plain] as const : paint(p, i); });
  made.surfaces.forEach((s, part) => { // (the band first, then the wall under it)
    const rows = s.positions.length / 3 / columns, parts = new Map<string, number[]>(), P = s.positions;
    // (from the rib's crest down to its foot: what would lie under the floor is laid into the line where the rib meets it)
    if (floor) for (let i = 0; i < columns; i++) for (let r = rows - 2, end: Point | null = null; r >= 0; r--) {
      const k = (i * rows + r) * 3, h: number | null = end ? null : floor([P[k], P[k + 1], P[k + 2]]);
      if (h !== null && P[k + 1] < h && P[k + 4] > h) { const t: number = (P[k + 4] - h) / (P[k + 4] - P[k + 1]); end = [P[k + 3] + (P[k] - P[k + 3]) * t, h, P[k + 5] + (P[k + 2] - P[k + 5]) * t]; }
      if (end) [P[k], P[k + 1], P[k + 2]] = end;
    }
    const one = (a: number, b: number): boolean => [0, 1, 2].every(c => Math.abs(P[a * 3 + c] - P[b * 3 + c]) < 1e-6);
    for (let k = 0; k < s.indices.length; k += 3) {
      if (floor && (one(s.indices[k], s.indices[k + 1]) || one(s.indices[k + 1], s.indices[k + 2]) || one(s.indices[k], s.indices[k + 2]))) continue;
      const i = Math.floor(Math.min(s.indices[k], s.indices[k + 1], s.indices[k + 2]) / rows) % n, own = paints[i][part], next = paints[(i + 1) % n][part];
      sorted(parts, divide && own !== next && (lip.closed || i < n - 2) ? divide : own, s.indices[k], s.indices[k + 1], s.indices[k + 2]);
    }
    for (const [key, list] of parts) z.put(name, key, some(s, list), { vert: true });
  });
  const copings: Curve[] = [];
  if (coping) {
    const gone = gaps.map(g => ({ s: near(g.at), width: g.width })), bare = lip.points.map((p, i) => {
      const t = at[i] / total, lean = along(steepest, t, p, i), h = p[1] - along(rest.to, t, p, i), r = along(foot, t, p, i), real = Math.min(lean, h < r ? Math.acos(1 - h / r) * 180 / Math.PI : 90);
      return h < least || real < 62 || along(crown, t, p, i) > .12 || gone.some(g => away(i, g.s) < g.width / 2);
    });
    const side: Side = o.down === 'in' ? turning(lip) > 0 ? 'right' : 'left' : o.down === 'out' ? turning(lip) > 0 ? 'left' : 'right' : o.down;
    if (lip.closed && !bare.includes(true)) { copings.push(lip); z.coping(lip, o.down, coping); }
    else {
      const first = lip.closed ? bare.indexOf(true) : 0, runs: number[][] = []; let run: number[] = [];
      const end = (): void => { if (run.length > 3) runs.push(run); run = []; };
      for (let k = 0; k < columns; k++) { const i = (first + k) % n; if (bare[i]) end(); else run.push(i); }
      end();
      const lines: Point[][] = runs.map(r => r.map(i => lip.points[i])), last = runs[runs.length - 1];
      // (a gully's coping is one with the shore's where that reaches the lip's end, and a line of its own where it does not)
      if (lead && !lip.closed) { if (runs[0]?.[0] === 0) lines[0] = [...lead.points.slice(0, -1), ...lines[0]]; else lines.unshift([...lead.points]); }
      if (tail && !lip.closed) { if (last?.[last.length - 1] === n - 1) lines.push([...lines.pop()!.slice(0, -1), ...tail.points]); else lines.push([...tail.points]); }
      copings.push(...lines.map(points => ({ points, closed: false })));
      for (const c of copings) z.coping(c, side, coping);
    }
  }
  return { foot: made.foot, made, copings };
}

/** Lines that cross one another, each with a corner at every crossing: ground is held to them side by side, never over cross. */
function knotted(lines: readonly Curve[]): Curve[] {
  return lines.map((line, n) => {
    const p = line.points, out: Point[] = [];
    p.forEach((a, i) => {
      out.push(a); const b = p[i + 1]; if (!b) return;
      const u = [b[0] - a[0], b[2] - a[2]], cuts: number[] = [];
      lines.forEach((other, m) => { if (m !== n) other.points.forEach((c, k) => {
        const d = other.points[k + 1]; if (!d) return;
        const v = [d[0] - c[0], d[2] - c[2]], w = [c[0] - a[0], c[2] - a[2]], det = u[0] * v[1] - u[1] * v[0], t = (w[0] * v[1] - w[1] * v[0]) / det, s = (w[0] * u[1] - w[1] * u[0]) / det;
        if (Math.abs(det) > 1e-9 && t > 1e-5 && t < 1 - 1e-5 && s > -1e-5 && s < 1 + 1e-5) cuts.push(t);
      }); });
      for (const t of cuts.sort((x, y) => x - y)) out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    });
    return { points: out, closed: line.closed };
  });
}
/** Ground whose paint changes from place to place: along the `lines` drawn over it (they begin and end on corners of its edges,
 * and may cross), or, without one, along the nearest edges of its triangles. */
export function painted(z: Zone, name: string, outer: Curve, holes: readonly Curve[], o: FillOptions & PutOptions, paint: (x: number, z: number) => string): void {
  const s = ground(outer, holes, { ...o, lines: o.lines && knotted(o.lines) }), parts = new Map<string, number[]>();
  for (let k = 0; k < s.indices.length; k += 3) {
    const t = [s.indices[k], s.indices[k + 1], s.indices[k + 2]], mid = (axis: number): number => t.reduce((v, i) => v + s.positions[i * 3 + axis], 0) / 3;
    sorted(parts, paint(mid(0), mid(2)), ...t);
  }
  for (const [key, list] of parts) z.put(name, key, some(s, list), o);
}

/** A thin line painted on the ground: seen, never felt. */
export function stripe(z: Zone, name: string, paint: string, line: Curve, width: number, over = .035): void {
  z.loft(name, paint, raise(thinned(line, .012), over), [[width / 2, 0], [-width / 2, 0]], { closed: false, solid: false, shadow: false });
}

/** A closed line moved to where it has room: smoothed, and at least `room` metres off every foot of a wall, on that side of it where most of
 * the line lies (it is drawn out from under a bank that it crosses). */
export function roomy(line: Curve, feet: readonly Curve[], room: number): Curve {
  let p = line.points.map(q => [q[0], q[1], q[2]] as [number, number, number]); const n = p.length;
  const walls = feet.map(f => { const foot = { points: f.points, closed: true }; return { foot, home: p.filter(q => inside(foot, q[0], q[2])).length > n / 2 }; });
  for (let pass = 0; pass < 30; pass++) p = p.map((q, i) => {
    const a = p[(i + n - 1) % n], b = p[(i + 1) % n], v: [number, number, number] = [(q[0] * 2 + a[0] + b[0]) / 4, q[1], (q[2] * 2 + a[2] + b[2]) / 4];
    for (const { foot, home } of walls) {
      const c = foot.points[nearest(foot, v[0], v[2])], l = Math.hypot(v[0] - c[0], v[2] - c[2]), d = inside(foot, v[0], v[2]) === home ? l : -l;
      if (d < room && l > .01) { v[0] += (v[0] - c[0]) / d * (room - d) * .6; v[2] += (v[2] - c[2]) / d * (room - d) * .6; }
    }
    return v;
  });
  return { points: p, closed: line.closed };
}
