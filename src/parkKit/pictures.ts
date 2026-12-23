import { along, distances, sideways, type Curve, type Point } from './curves';
import { bearing } from './parts';
import type { Zone } from './plan';
import { lattice, section, surface, type WallOptions } from './surfaces';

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
 * the floor. `wall` is what the wall itself was drawn by. (It has the wall's own corners and no others: a straight bank takes four of them.) */
export function onWall(z: Zone, name: string, picture: string, lip: Curve, wall: Omit<WallOptions, 'name' | 'bands'>, o: PictureSize & { at: number; top?: number }): void {
  const { at, wide, tall, top = .65, lift = .03 } = o, sums = distances(lip), total = sums[sums.length - 1], ways = sideways(lip, wall.down), n = lip.points.length, from = at - wide / 2, turns = lip.closed ? [-total, 0, total] : [0];
  const columns = [from, ...turns.flatMap(k => sums.map(s => s + k)).filter(s => s > from + .05 && s < from + wide - .05), from + wide].sort((a, b) => a - b).map(whole => {
    const s = lip.closed ? (whole % total + total) % total : whole; let i = 1; while (i < sums.length - 1 && sums[i] < s) i++;
    const k = (s - sums[i - 1]) / (sums[i] - sums[i - 1] || 1), a = lip.points[i - 1], b = lip.points[i % n], wa = ways[i - 1], wb = ways[i % n], t = s / total, p = [0, 1, 2].map(q => a[q] + (b[q] - a[q]) * k) as unknown as Point;
    const wx = wa[0] + (wb[0] - wa[0]) * k, wz = wa[1] + (wb[1] - wa[1]) * k, l = Math.hypot(wx, wz), to = along(wall.to, t, p, i), cut = section(p[1] - to, along(wall.foot, t, p, i), along(wall.crown ?? 0, t, p, i), along(wall.steepest ?? 90, t, p, i));
    // (how far up the wall its lower edge lies, below nothing on the floor before it; then where it passes from floor to foot, to straight, to crown)
    const low = cut.length - top - tall, high = low + tall, stop = (d: number): number => Math.min(high, Math.max(low, d));
    // (seen from its floor, is the lip walked from left to right?)
    return { u: (b[0] - a[0]) * wz - (b[2] - a[2]) * wx > 0 ? (whole - from) / wide : 1 - (whole - from) / wide, p, to, cut, way: [wx / l, wz / l], low, stops: [low, stop(0), stop(cut.stops[0]), stop(cut.stops[1]), high] };
  });
  const counts = [0, 1, 2, 3].map(k => Math.ceil(Math.max(...columns.map(({ stops: q, cut }) => k ? cut.earns(k - 1, q[k + 1] - q[k]) : q[1] - q[0] > 1e-6 ? 1 : 0)) - 1e-6)), rows = [...counts.flatMap((c, k) => Array.from({ length: c }, (_, r) => [k, r / c] as const)), [3, 1] as const], out = surface();
  for (const { u, p, to, cut, way, low, stops } of columns) for (const [k, t] of rows) {
    const d = stops[k] + (stops[k + 1] - stops[k]) * t, q = d > 0 ? cut.at(d) : { x: d, y: 0, slope: 0 }, far = cut.run - q.x + Math.sin(q.slope) * lift;
    out.positions.push(p[0] + way[0] * far, to + q.y + Math.cos(q.slope) * lift, p[2] + way[1] * far); out.normals.push(way[0] * Math.sin(q.slope), Math.cos(q.slope), way[1] * Math.sin(q.slope)); out.uvs.push(u, (d - low) / tall);
  }
  lattice(out, columns.length, rows.length);
  z.put(name, picture, out, { solid: false, shadow: false });
}
