import { distances, sideways, type Curve, type Point } from './curves';
import { bearing } from './parts';
import type { Zone } from './plan';
import { lattice, surface, wall, type WallOptions } from './surfaces';

// PARK KIT: PICTURES. The look's painted signs, murals and marks (motuBeachPictures.ts), laid on the ground, hung on an upright face
// or bent onto a curved wall. They are seen, never felt.

export interface PictureSize { wide: number; tall: number; /** How far it stands off what it lies on. */ lift?: number }

/** A picture on level ground: its middle, and the bearing its upper edge points to. (A rider's camera is low: what is to be read from
 * afar is laid half as long again, or twice as long, as it was drawn.) */
export function onGround(z: Zone, name: string, picture: string, [x, y, zz]: Point, up: number, { wide, tall, lift = .03 }: PictureSize): void {
  const f = bearing(up), r = [-f[1], f[0]], corner = (u: number, v: number): Point => [x + r[0] * u + f[0] * v, y + lift, zz + r[1] * u + f[1] * v], w = wide / 2, h = tall / 2;
  z.quad(name, picture, [corner(-w, -h), corner(w, -h), corner(w, h), corner(-w, h)], { shadow: false });
}

/** A picture on an upright face that looks to a bearing: the middle of its lower edge, on the face. */
export function hang(z: Zone, name: string, picture: string, [x, y, zz]: Point, faces: number, { wide, tall, lift = .03 }: PictureSize): void {
  const f = bearing(faces), r = [f[1], -f[0]], corner = (u: number, v: number): Point => [x + r[0] * u + f[0] * lift, y + v, zz + r[1] * u + f[1] * lift], w = wide / 2;
  z.quad(name, picture, [corner(-w, 0), corner(w, 0), corner(w, tall), corner(-w, tall)], { shadow: false });
}

/** A picture on the wall under a lip, bent with it: its middle `at` metres along the lip, `wide` metres of the lip wide and `tall` metres
 * of the wall tall, its upper edge `top` metres of wall below the lip (below the band). What of it is taller than the wall runs on over
 * the floor. `made` is what the wall itself was drawn by, its bands too: the picture is cut out of that very surface, corner by corner, and
 * so stands off it by the same finger everywhere (one that is bent for itself dips behind a wall that is laid out coarser). */
export function onWall(z: Zone, name: string, picture: string, lip: Curve, made: Omit<WallOptions, 'name'>, o: PictureSize & { at: number; top?: number }): void {
  const { at, wide, tall, top = .65, lift = .03 } = o, sums = distances(lip), all = sums.length, total = sums[all - 1], ways = sideways(lip, made.down), n = lip.points.length, from = at - wide / 2, turns = lip.closed ? [-total, 0, total] : [0];
  // the wall's own corners, column by column from the foot up, each with the way the wall looks there (two bands share a row)
  const { surfaces } = wall(lip, made, false), grid = Array.from({ length: all }, (_, i) => surfaces.slice().reverse().flatMap(({ positions: p, normals: m }, band) => {
    const rows = p.length / 3 / all; return Array.from({ length: rows }, (_, r) => (i * rows + r) * 3).slice(band ? 1 : 0).map(k => [p[k], p[k + 1], p[k + 2], m[k], m[k + 1], m[k + 2]]);
  }));
  const between = (a: readonly number[], b: readonly number[], t: number): number[] => a.map((v, i) => v + (b[i] - v) * t);
  const columns = [from, ...turns.flatMap(k => sums.map(s => s + k)).filter(s => s > from + .05 && s < from + wide - .05), from + wide].sort((a, b) => a - b).map(whole => {
    const s = lip.closed ? (whole % total + total) % total : whole; let i = 1; while (i < all - 1 && sums[i] < s) i++;
    const k = (s - sums[i - 1]) / (sums[i] - sums[i - 1] || 1), own = grid[i - 1].map((a, r) => between(a, grid[i][r], k)), a = lip.points[i - 1], b = lip.points[i % n], [wx, wz] = between(ways[i - 1], ways[i % n], k), l = Math.hypot(wx, wz), toe = own[0];
    // (before its foot the floor goes on)
    const rows = [[toe[0] + wx / l * tall, toe[1], toe[2] + wz / l * tall, 0, 1, 0], ...own], up = [-tall]; for (let r = 1; r < rows.length; r++) up.push(up[r - 1] + Math.hypot(rows[r][0] - rows[r - 1][0], rows[r][1] - rows[r - 1][1], rows[r][2] - rows[r - 1][2]));
    // (seen from its floor, is the lip walked from left to right?)
    return { u: (b[0] - a[0]) * wz - (b[2] - a[2]) * wx > 0 ? (whole - from) / wide : 1 - (whole - from) / wide, rows, up, low: up[up.length - 1] - top - tall, high: up[up.length - 1] - top };
  });
  // the wall's rows it crosses anywhere, between its own two edges
  const inner = columns[0].up.map((_, r) => r).filter(r => columns.some(({ up, low, high }) => up[r] > low + .03 && up[r] < high - .03)), out = surface();
  for (const { u, rows, up, low, high } of columns) for (const d of [low, ...inner.map(r => Math.min(high, Math.max(low, up[r]))), high]) {
    let r = 1; while (r < up.length - 1 && up[r] < d) r++;
    const [x, y, q, ...way] = between(rows[r - 1], rows[r], (d - up[r - 1]) / (up[r] - up[r - 1] || 1)), l = Math.hypot(...way) || 1, [nx, ny, nz] = way.map(v => v / l);
    out.positions.push(x + nx * lift, y + ny * lift, q + nz * lift); out.normals.push(nx, ny, nz); out.uvs.push(u, (d - low) / tall);
  }
  lattice(out, columns.length, inner.length + 2);
  z.put(name, picture, out, { solid: false, shadow: false });
}
