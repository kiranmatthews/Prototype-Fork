import * as C from '../../parkKit/curves';
import type { Point } from '../../parkKit/curves';
import type { Zone } from '../../parkKit/plan';
import { surface, tube, type Surface } from '../../parkKit/surfaces';

// THE HORIZON: other islands, long and low in the haze, and yachts out for the afternoon. Nobody gets there.

const seeded = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

function facet(out: Surface, a: Point, b: Point, c: Point): void {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, first = out.positions.length / 3;
  for (const p of [a, b, c]) { out.positions.push(...p); out.normals.push(n[0] / l, n[1] / l, n[2] / l); out.uvs.push(p[0], p[2]); }
  out.indices.push(first, first + 1, first + 2);
}

/** An island seen from far off: a long low back with a few soft tops along it. */
function island(at: Point, wide: number, tall: number, seed: number): Surface {
  const out = surface(), rand = seeded(seed), n = 26, rows = 4, tops = Array.from({ length: 3 }, (_, k) => [.2 + .3 * k + .12 * (rand() - .5), .55 + .45 * rand(), .1 + .1 * rand()] as const), turn = (rand() - .5) * .5, [c, s] = [Math.cos(turn), Math.sin(turn)];
  const back = (t: number): number => Math.sin(Math.PI * t) ** .7 * (.3 + .7 * Math.max(...tops.map(([m, h, w]) => h * Math.exp(-(((t - m) / w) ** 2))))), points: Point[][] = [];
  for (let r = 0; r <= rows; r++) { const v = r / rows; points.push(Array.from({ length: n + 1 }, (_, k): Point => { const t = k / n, u = (t - .5) * wide, o = (1 - v) * wide * .2 * Math.sin(Math.PI * t) ** .5 * (k % 2 ? 1 : .9); return [at[0] + u * c - o * s, at[1] + tall * back(t) * (1 - (1 - v) ** 1.6), at[2] + u * s + o * c].map(Math.round) as unknown as Point; })); }
  const flip = at[2] > 0; // (only its side towards the park is made)
  for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) { const mirror = (p: Point): Point => flip ? [p[0], p[1], 2 * at[2] - p[2]] : p, [a, b, d, e] = [points[r][k], points[r][k + 1], points[r + 1][k], points[r + 1][k + 1]].map(mirror); if (flip) { facet(out, a, d, b); facet(out, b, d, e); } else { facet(out, a, b, d); facet(out, b, e, d); } }
  return out;
}

/** A yacht under sail, far out, heading `way` degrees round from north. */
function yacht(z: Zone, name: string, x: number, q: number, way: number, sea: number): void {
  const a = way * Math.PI / 180, SEEN = { solid: false, shadow: false }, at = (r: number, u: number, f: number): Point => [x + r * Math.cos(a) + f * Math.sin(a), sea + u, q + r * Math.sin(a) - f * Math.cos(a)], heel = (r: number, u: number, f: number): Point => at(r + u * .12, u, f);
  z.loft(name, 'white', C.curve([-6, -4.6, -1, 3, 5.6, 7].map(f => at(0, 1.15 + .012 * f * f * (f > 0 ? 1.4 : .6), f))), t => { const w = 1.7 * Math.sin(Math.PI * Math.min(.97, .16 + .84 * t)) ** .7; return [[w, 0], [w * .55, -1.3], [-w * .55, -1.3], [-w, 0]]; }, SEEN);
  z.put(name, 'white', tube(C.curve([heel(0, 1, 1.2), heel(0, 17, .6)]), .12, 4), SEEN);
  const sails = surface(), both = (p: Point, r: Point, t: Point): void => { facet(sails, p, r, t); facet(sails, p, t, r); };
  // (each sail bellies a little to leeward)
  for (const [foot, tack, head] of [[[-5.4, 2.4], [.9, 2.3], [.6, 16.6]], [[1.6, 2.2], [6.7, 1.9], [.9, 14.6]]] as const) { const [f0, f1, h] = [foot, tack, head].map(([f, u]) => heel(0, u, f)), mid = heel(1.1, (foot[1] + tack[1] + head[1]) / 3, (foot[0] + tack[0] + head[0]) / 3); both(f0, f1, mid); both(f1, h, mid); both(h, f0, mid); }
  z.put(name, 'canvas', sails, SEEN);
}

export function horizon(z: Zone, sea: number): void {
  yacht(z, 'Yacht 1', -72, -240, 88, sea); yacht(z, 'Yacht 2', -158, -196, 75, sea); yacht(z, 'Yacht 3', -206, -66, 78, sea); yacht(z, 'Yacht 4', 118, -236, 280, sea); yacht(z, 'Yacht 5', 40, -330, 95, sea);
  const far: readonly (readonly [number, number, number, number, string, number])[] = [
    [-330, -520, 420, 60, 'far-blue', 3], [-110, -660, 330, 34, 'far-haze', 8], [250, -600, 460, 52, 'far-haze', 12], [450, -380, 260, 38, 'far-blue', 21],
  ];
  for (const [x, zz, wide, tall, paint, seed] of far) z.put(`Far island ${seed}`, paint, island([x, sea - 1, zz], wide, tall, seed), { solid: false, shadow: false });
}
