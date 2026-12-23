import { along, distances, lengthOf, lerp, part, smooth, type Along, type Curve, type Point } from './curves';
import type { Zone } from './plan';
import { lattice, mitred, surface, type Surface } from './surfaces';

// PARK KIT: A WAVE THAT BREAKS. A vert wall whose lip climbs and falls like a swell coming in, with a foam crest standing
// behind it, and a stretch where that crest is thrown over the rider's head into a barrel he can ride through.
//
// The wall and its coping are an ordinary transition (surfaces.ts `wall`). The crest stands on the deck behind the lip: a
// shell that leans over the park a little where the wave is only standing up, and curls right over where it breaks.

/** A sheet of corners (`columns` of rows) with the light of a round surface; it looks the way `out` says (+1: columns x rows). */
export function net(columns: readonly (readonly Point[])[], out: 1 | -1, uv: (c: number, r: number) => readonly [number, number]): Surface {
  const s = surface(), rows = columns[0].length, n = columns.length;
  for (let c = 0; c < n; c++) for (let r = 0; r < rows; r++) {
    const p = columns[c][r], a = columns[Math.max(0, c - 1)][r], b = columns[Math.min(n - 1, c + 1)][r], d = columns[c][Math.max(0, r - 1)], e = columns[c][Math.min(rows - 1, r + 1)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - d[0], e[1] - d[1], e[2] - d[2]];
    const x = (u[1] * v[2] - u[2] * v[1]) * out, y = (u[2] * v[0] - u[0] * v[2]) * out, z = (u[0] * v[1] - u[1] * v[0]) * out, l = Math.hypot(x, y, z) || 1;
    s.positions.push(p[0], p[1], p[2]); s.normals.push(x / l, y / l, z / l); s.uvs.push(...uv(c, r));
  }
  lattice(s, n, rows);
  return s;
}

export interface CrestOptions {
  /** The height of the floor under the lip, and of the water (or the ground) the back of the wave runs down to. */
  to: number; sea: number;
  /** The ledge between the lip and the crest. */
  deck?: number;
  /** How tall the crest stands over the lip where it does not break. */
  crest?: Along;
  /** Where it breaks: the metres along the lip it begins and ends at, the radius of the tube, how far round it is thrown
   * (degrees), and over how many metres it goes over at each end. */
  curl?: { from: number; to: number; radius: number; turn?: number; ease?: number };
  /** How far out its back runs, and over how many metres it draws in to nothing at each end. */
  back?: Along; fade?: number;
  paint?: { inside?: string; outside?: string; back?: string; foam?: string; deck?: string };
}
export interface BreakerOptions extends CrestOptions {
  /** The radius of the curve at its foot (.9 of its height unless it says). */
  foot?: Along;
  paint?: CrestOptions['paint'] & { wall?: string; band?: string };
  coping?: string;
}
/** A breaking wave along its lip: the land lies to the RIGHT of the lip as it is listed, the sea to its left. Returns the
 * line where it meets its floor, and the line its back goes under the water by. */
export function breaker(z: Zone, name: string, lip: Curve, o: BreakerOptions): { foot: Curve; back: Curve } {
  const { to } = o, { wall = 'wave', band = 'band' } = o.paint ?? {}, long = lengthOf(lip), at = distances(lip);
  const foot = z.wall(name, { paint: wall, bands: [[.6, band]] }, lip, { down: 'right', to, foot: o.foot ?? ((_, p) => Math.max(.5, (p[1] - to) * .9)) });
  // (its coping stops where there is no wall left to hang from)
  const tall = (s: number): boolean => { let k = 1; while (k < at.length - 1 && at[k] < s) k++; const t = (s - at[k - 1]) / (at[k] - at[k - 1] || 1); return lerp(lip.points[k - 1][1], lip.points[k][1], t) - to > 1; };
  let first = 0, last = long; while (first < long && !tall(first)) first += .5; while (last > first && !tall(last)) last -= .5;
  if (last - first > 2) z.coping(part(lip, first, last), 'right', { paint: o.coping ?? 'coping' });
  return { foot, back: crest(z, name, lip, o) };
}

/** Only what stands behind the lip of a wave: its ledge, its crest and its back. (Its wall may belong to a longer shore.) The
 * land lies to the RIGHT of the lip. Returns the line its back goes under the water by. */
export function crest(z: Zone, name: string, lip: Curve, o: CrestOptions): Curve {
  const { to, sea, deck = 1.4, crest: rises = 1.6, curl, fade = 9, back = (_, p) => 3 + (p[1] - sea) * 1.05 } = o;
  const { inside = 'wave', outside: shell = 'wave', back: far = 'wave-back', foam = 'foam', deck: top = 'foam' } = o.paint ?? {};
  const long = lengthOf(lip), at = distances(lip);
  // the crest in stretches: closer stations and more rows where it breaks (a finger of foam is FINGER metres wide)
  const FINGER = 2.7, dirsAt = mitred(lip, 'right'), under: Point[] = [];
  const station = (s: number): { p: Point; d: [number, number] } => { let k = 1; while (k < at.length - 1 && at[k] < s) k++; const t = Math.min(1, Math.max(0, (s - at[k - 1]) / (at[k] - at[k - 1] || 1))), a = lip.points[k - 1], b = lip.points[k], u = dirsAt[k - 1], v = dirsAt[k];
    return { p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], d: [lerp(u[0], v[0], t), lerp(u[1], v[1], t)] }; };
  const over = (s: number): number => { if (!curl) return 0; const e = curl.ease ?? 9; return Math.min(smooth((s - curl.from) / e), smooth((curl.to - s) / e)); };
  const stretch = (from: number, till: number, breaks: boolean): void => {
    if (till - from < .1) return;
    const ARC = breaks ? 9 : 3, TIP = 2, B = breaks ? 6 : 5, count = Math.ceil((till - from) / FINGER * (breaks ? 6 : 4));
    const insideNet: Point[][] = [], insideFoam: Point[][] = [], outsideFoam: Point[][] = [], outside: Point[][] = [], deckNet: Point[][] = [], backNet: Point[][] = [], S: number[] = [];
    for (let i = 0; i <= count; i++) {
      const s = from + (till - from) * i / count, { p, d } = station(s), k = over(s), high = p[1] - to, end = smooth(s / fade) * smooth((long - s) / fade), small = Math.min(1, high / 3) * Math.max(.04, end), t = s / long;
      const rise = Math.max(.1, along(rises, t, p, i) * small), radius = lerp(rise * 1.25, curl?.radius ?? 0, k), turn = lerp(56, curl?.turn ?? 200, k) * Math.PI / 180;
      // fingers of foam: the edge of the crest runs in and out by them, and the white begins further back between them
      const wave = s / FINGER * Math.PI, finger = Math.abs(Math.sin(wave)) ** .6, edge = turn + (finger - .7) * Math.min(.42, .95 / Math.max(.6, radius)) * (.5 + .5 * k), white = Math.max(.3 * turn, turn - (1.25 + .3 * Math.cos(2 * wave)) * Math.min(1, small + k) / Math.max(.8, radius));
      const thick = (.55 + .45 * k) * Math.max(.2, small), room = deck * Math.max(.2, small), centre = -room + radius;
      const point = (a: number, r: number): Point => { const u = centre - Math.cos(a) * r, h = p[1] + Math.sin(a) * r; return [p[0] + d[0] * u, h, p[2] + d[1] * u]; };
      const body = (a: number): number => thick * (1 - .8 * Math.min(1, a / edge) ** 1.4);
      insideNet.push(Array.from({ length: ARC + 1 }, (_, q) => point(white * q / ARC, radius)));
      insideFoam.push(Array.from({ length: TIP + 1 }, (_, q) => point(lerp(white, edge, q / TIP), radius)));
      outsideFoam.push(Array.from({ length: TIP + 1 }, (_, q) => { const a = lerp(edge, white * .8, q / TIP); return point(a, radius + (q === 0 ? 0 : body(a))); }));
      outside.push(Array.from({ length: ARC + 1 }, (_, q) => { const a = white * .8 * (1 - q / ARC); return point(a, radius + body(a)); }));
      deckNet.push([p, [p[0] - d[0] * room, p[1], p[2] - d[1] * room]]);
      // its back: round over the shoulder, then drawn out into the water
      const reach = along(back, t, p, i) * Math.max(.35, end), start = room + body(0), fall = p[1] - sea + 1.2;
      backNet.push(Array.from({ length: B + 1 }, (_, q) => { const w = q / B, x = start + reach * w, y = p[1] - fall * (w * w * (3 - 2 * w) * .55 + w * .45); return [p[0] - d[0] * x, y, p[2] - d[1] * x] as Point; }));
      under.push(backNet[i][B]); S.push(s);
    }
    // (its pattern counts up the inside to the tip, and over the outside to the tip again: what runs in it is thrown forward)
    const flat = (rows: readonly (readonly Point[])[], back = false) => { const run = rows.map(c => { const l = [0]; for (let r = 1; r < c.length; r++) l.push(l[r - 1] + Math.hypot(c[r][0] - c[r - 1][0], c[r][1] - c[r - 1][1], c[r][2] - c[r - 1][2])); return l; }); return (c: number, r: number): [number, number] => [S[c], back ? run[c][run[c].length - 1] - run[c][r] : run[c][r]]; };
    // (inside looks at the land, outside and back at the sea)
    z.put(`${name} crest`, inside, net(insideNet, 1, flat(insideNet)));
    z.put(`${name} crest`, foam, net(insideFoam, 1, flat(insideFoam)));
    z.put(`${name} crest`, foam, net(outsideFoam, 1, flat(outsideFoam, true)));
    z.put(`${name} crest`, shell, net(outside, 1, flat(outside, true)));
    z.put(`${name} deck`, top, net(deckNet, 1, flat(deckNet)));
    z.put(`${name} back`, far, net(backNet, 1, flat(backNet)));
  };
  // (a stretch ends at the middle of a gap between two fingers, so that both sides have a corner there)
  const snap = (s: number): number => Math.min(long, Math.max(0, Math.round(s / FINGER) * FINGER)), a = curl ? snap(curl.from) : long, b = curl ? snap(curl.to) : long;
  stretch(0, a, false); stretch(a, b, true); stretch(b, long, false);
  return { closed: false, points: under };
}
