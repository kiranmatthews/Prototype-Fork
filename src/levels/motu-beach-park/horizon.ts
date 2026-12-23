import type { Point } from '../../parkKit/curves';
import type { Zone } from '../../parkKit/plan';
import { surface, type Surface } from '../../parkKit/surfaces';

// THE FAR SIDE OF THE LAGOON: other islands on the horizon, flat shapes in the haze. Nobody gets there.

const seeded = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/** An old volcano seen from far off: a body of ridges and valleys round a peak that has fallen in on one side. */
function island(at: Point, wide: number, tall: number, seed: number): Surface {
  const out = surface(), rand = seeded(seed), ribs = 22, rows = 6, lean = rand() * 6.28, points: Point[][] = [], cut = Array.from({ length: ribs }, () => .82 + .36 * rand());
  for (let r = 0; r <= rows; r++) {
    const t = r / rows, ring: Point[] = [];
    for (let k = 0; k < ribs; k++) {
      const a = k / ribs * Math.PI * 2, ridge = k % 2 ? .86 : 1.1, out = wide / 2 * (1 - t) ** 1.25 * (1 + (ridge * cut[k] - 1) * Math.sin(Math.PI * Math.min(1, .25 + t))) + wide * .035 * (1 - Math.abs(2 * t - 1) * .4);
      ring.push([at[0] + Math.cos(a) * out * 1.35, at[1] + tall * t * (r === rows ? 1 - .28 * (.5 + .5 * Math.cos(a - lean)) : 1 + .12 * (cut[k] - 1)), at[2] + Math.sin(a) * out]);
    }
    points.push(ring);
  }
  const put = (a: Point, b: Point, c: Point): void => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, first = out.positions.length / 3;
    for (const p of [a, b, c]) { out.positions.push(...p); out.normals.push(n[0] / l, n[1] / l, n[2] / l); out.uvs.push(p[0], p[2]); }
    out.indices.push(first, first + 1, first + 2);
  };
  for (let r = 0; r < rows; r++) for (let k = 0; k < ribs; k++) { const m = (k + 1) % ribs, a = points[r][k], b = points[r][m], c = points[r + 1][k], d = points[r + 1][m]; put(a, c, b); put(b, c, d); }
  const top = points[rows].reduce((s, p) => [s[0] + p[0] / ribs, s[1] + p[1] / ribs, s[2] + p[2] / ribs] as Point, [0, 0, 0] as Point);
  for (let k = 0; k < ribs; k++) put(points[rows][k], top, points[rows][(k + 1) % ribs]);
  return out;
}

export function horizon(z: Zone, sea: number): void {
  const far: readonly (readonly [number, number, number, number, string, number])[] = [
    [-330, -520, 210, 92, 'far-blue', 3], [-190, -640, 150, 40, 'far-haze', 8], [250, -600, 260, 70, 'far-haze', 12], [430, -380, 150, 58, 'far-blue', 21], [560, 60, 210, 84, 'far-haze', 27], [-560, -90, 230, 66, 'far-haze', 33], [-420, 300, 190, 88, 'far-blue', 41],
  ];
  for (const [x, zz, wide, tall, paint, seed] of far) z.put(`Far island ${seed}`, paint, island([x, sea - 1, zz], wide, tall, seed), { solid: false, shadow: false });
}
