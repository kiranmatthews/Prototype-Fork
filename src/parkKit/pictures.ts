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
 * the floor. `wall` is what the wall itself was drawn by. */
export function onWall(z: Zone, name: string, picture: string, lip: Curve, wall: Omit<WallOptions, 'name' | 'bands'>, o: PictureSize & { at: number; top?: number }): void {
  const { at, wide, tall, top = .65, lift = .03 } = o, sums = distances(lip), total = sums[sums.length - 1], ways = sideways(lip, wall.down), n = lip.points.length, out = surface(), COLUMNS = 20, ROWS = 10;
  for (let c = 0; c <= COLUMNS; c++) {
    let s = at - wide / 2 + wide * c / COLUMNS; if (lip.closed) s = (s % total + total) % total;
    let i = 1; while (i < sums.length - 1 && sums[i] < s) i++;
    const k = (s - sums[i - 1]) / (sums[i] - sums[i - 1] || 1), a = lip.points[i - 1], b = lip.points[i % n], wa = ways[i - 1], wb = ways[i % n], t = s / total, p = [0, 1, 2].map(q => a[q] + (b[q] - a[q]) * k) as unknown as Point;
    const wx = wa[0] + (wb[0] - wa[0]) * k, wz = wa[1] + (wb[1] - wa[1]) * k, l = Math.hypot(wx, wz), to = along(wall.to, t, p, i), cut = section(p[1] - to, along(wall.foot, t, p, i), along(wall.crown ?? 0, t, p, i), along(wall.steepest ?? 90, t, p, i));
    // (seen from its floor, is the lip walked from left to right?)
    const right = (b[0] - a[0]) * wz - (b[2] - a[2]) * wx > 0;
    for (let r = 0; r <= ROWS; r++) {
      const d = cut.length - top - tall * (1 - r / ROWS), q = d > 0 ? cut.at(d) : { x: d, y: 0, slope: 0 }, far = cut.run - q.x + Math.sin(q.slope) * lift;
      out.positions.push(p[0] + wx / l * far, to + q.y + Math.cos(q.slope) * lift, p[2] + wz / l * far); out.normals.push(wx / l * Math.sin(q.slope), Math.cos(q.slope), wz / l * Math.sin(q.slope)); out.uvs.push(right ? c / COLUMNS : 1 - c / COLUMNS, r / ROWS);
    }
  }
  lattice(out, COLUMNS + 1, ROWS + 1);
  z.put(name, picture, out, { solid: false, shadow: false });
}
