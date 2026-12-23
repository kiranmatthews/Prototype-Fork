import { spline, type Curve, type Point } from '../../parkKit/curves';
import { bearing, type Mouth } from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';

// THE GREAT HONU: a turtle fifty metres long, asleep in the lagoon in the middle of the park.
//
// All of it is ridden. Its edge is a coping over the river, that runs round four flippers and into the coves between them; its
// front flippers lift like kickers towards the shore, its tail and hind flippers lie down into the river as ramps, its shell
// is a dome to roll over or to leap from, and its head the last bump before the water.

/** Where it lies: its middle, the way it looks (a bearing: 0 north), the height of its skin; and how large it is (1: 52 by 57 m). */
export interface HonuOptions { at: readonly [number, number]; way?: number; y?: number; size?: number; shell?: number }
export interface Honu {
  /** Its edge, with its heights: the lip of an island for the bowl it lies in; and where that lip lies back. */
  lip: Curve; mouths: Mouth[];
  /** A place on it from metres to its right and metres before its middle, and how high it is there. */
  place(right: number, ahead: number): readonly [number, number]; height(x: number, z: number): number;
}

type XY = readonly [number, number];
const RAD = Math.PI / 180, blend = (v: number, a: number, b: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Its right side, from the tip of its nose to the tip of its tail: metres to the right, metres ahead. */
const SIDE: readonly XY[] = [[3.3, 25.9], [4.9, 22.6], [5, 19.6], [7.2, 16.7], [11.4, 15.8], [17.4, 15.2], [22.8, 12.2], [26.7, 7], [28.4, 1.2], [27.2, -2.2], [24.4, -1.6], [22.9, 1.9], [18.6, 4.7], [14.4, 2.6], [12.7, -2.4], [12.5, -7],
  [14.6, -11.2], [18.4, -14.4], [20.6, -18.6], [18.9, -21.8], [15, -21.4], [10.8, -19.4], [6.8, -19.2], [3.6, -21.6]];
const NOSE: XY = [0, 27], TAIL: XY = [0, -25.6];
/** Its shell: the middle of it, and how far it reaches to the side and ahead. */
const SHELL = { ahead: 1.2, wide: 11.3, long: 14.6 }, RIM = .85;
/** The spots of its skin: to the right, ahead, radius. */
const SPOTS: readonly (readonly [number, number, number])[] = [[16.4, 10.6, 1.7], [20.6, 8.9, 1.6], [23.7, 5.4, 1.35], [25.6, 1.6, 1], [14.6, -15.4, 1.35], [17.3, -18.5, 1.15]], BROW: readonly (readonly [number, number, number])[] = [[0, 23.9, 1.35], [-1.9, 21.2, 1.05], [1.9, 21.2, 1.05]];

export function honu(z: Zone, name: string, o: HonuOptions): Honu {
  const { at, way = 0, y = 0, size = 1, shell = 3.2 } = o, f = bearing(way), r = bearing(way + 90);
  const place = (right: number, ahead: number): readonly [number, number] => [at[0] + (r[0] * right + f[0] * ahead) * size, at[1] + (r[1] * right + f[1] * ahead) * size];
  const own = (x: number, zz: number): XY => { const dx = (x - at[0]) / size, dz = (zz - at[1]) / size; return [dx * r[0] + dz * r[1], dx * f[0] + dz * f[1]]; };
  // ---- how high it lies: skin with lifted flippers and a brow, and the dome of the shell on it
  const wideAt = (a: number): number => SHELL.wide * (1 + .05 * (a - SHELL.ahead) / SHELL.long), out = (u: number, a: number): number => Math.hypot(u / wideAt(a), (a - SHELL.ahead) / SHELL.long);
  const skin = (u: number, a: number): number => { const s = Math.abs(u), d = Math.hypot(u, a - 22.4) / 4.6; return y + 1.05 * blend(s, 14, 27) * blend(a, -7, -2) + 1.35 * (d < 1 ? (1 - d * d) ** 2 : 0); };
  const dome = (p: number): number => shell * (1 - p * p) * (1 - .25 * p * p), high = (u: number, a: number): number => { const p = out(u, a); return p < 1 ? Math.max(skin(u, a), y + dome(p)) : skin(u, a); };
  const point = (u: number, a: number): Point => { const [x, zz] = place(u, a); return [x, high(u, a), zz]; }, relief = (x: number, zz: number): number => high(...own(x, zz));
  // ---- its edge
  const round: XY[] = [NOSE, ...SIDE, TAIL, ...[...SIDE].reverse().map(([u, a]) => [-u, a] as const)], rough = spline(round.map(([u, a]) => place(u, a)), { closed: true, step: 1.1 });
  const lip: Curve = { closed: true, points: rough.points.map(([x, , zz]) => [x, relief(x, zz), zz]) };
  // ---- its shell, scute by scute: corners in shares of its reach, and between them edges cut fine enough for its curve
  const share = (u: number, a: number): XY => { const ahead = SHELL.ahead + a * SHELL.long; return [u * wideAt(ahead), ahead]; }, ring = (deg: number, p: number): XY => share(Math.sin(deg * RAD) * p, Math.cos(deg * RAD) * p);
  const edge = (a: XY, b: XY): XY[] => { const n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 1.25)); return Array.from({ length: n }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n] as const); };
  const arc = (from: number, to: number, p: number): XY[] => { const n = Math.max(1, Math.round(Math.abs(to - from) / 5)); return Array.from({ length: n }, (_, i) => ring(from + (to - from) * i / n, p)); };
  const closed = (...sides: XY[][]): XY[] => sides.flat();
  const lay = (corners: readonly XY[], paint: string, holes: readonly (readonly XY[])[] = []): void => { const c = (l: readonly XY[]): Curve => ({ closed: true, points: l.map(([u, a]) => point(u, a)) }); z.ground(name, paint, c(corners), holes.map(c), { spacing: 1.7, relief }); };
  const scute = (corners: XY[], paint: string): void => {
    const m = corners.reduce<[number, number]>((s, p) => [s[0] + p[0] / corners.length, s[1] + p[1] / corners.length], [0, 0]), small = (k: number): XY[] => corners.map(([u, a]) => [m[0] + (u - m[0]) * k, m[1] + (a - m[1]) * k]);
    lay(corners, paint, [small(.76)]); lay(small(.76), 'scute-line', [small(.66)]); lay(small(.66), 'scute');
  };
  const F = [.46, .13, -.2, -.52], M = [.63, .295, -.035, -.36, -.66], S = [38, 68, 95, 122, 146], v = (side: number, i: number): XY => share(side * .17, F[i]), m = (side: number, i: number): XY => share(side * .33, M[i]), q = (side: number, deg: number): XY => ring(side * deg, RIM);
  for (let i = 0; i < 5; i++) { // down its back
    const front = i === 0 ? closed(edge(m(-1, 0), q(-1, 13)), arc(-13, 13, RIM), edge(q(1, 13), m(1, 0))) : closed(edge(m(-1, i), v(-1, i - 1)), edge(v(-1, i - 1), v(1, i - 1)), edge(v(1, i - 1), m(1, i)));
    const back = i === 4 ? closed(edge(m(1, 4), q(1, 167)), arc(167, 193, RIM), edge(q(-1, 167), m(-1, 4))) : closed(edge(m(1, i), v(1, i)), edge(v(1, i), v(-1, i)), edge(v(-1, i), m(-1, i)));
    scute([...front, ...back], i % 2 ? 'scute-b' : 'scute-a');
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) scute(closed(edge(m(side, i), q(side, S[i])), arc(side * S[i], side * S[i + 1], RIM), edge(q(side, S[i + 1]), m(side, i + 1)), edge(m(side, i + 1), v(side, i)), edge(v(side, i), m(side, i))), i % 2 ? 'scute-c' : 'scute-d');
    lay(closed(edge(m(side, 0), q(side, 13)), arc(side * 13, side * S[0], RIM), edge(q(side, S[0]), m(side, 0))), 'scute-c'); lay(closed(edge(m(side, 4), q(side, S[4])), arc(side * S[4], side * 167, RIM), edge(q(side, 167), m(side, 4))), 'scute-d');
  }
  const STEP = 360 / 26; for (let i = 0; i < 26; i++) { const a = (i - .5) * STEP, b = a + STEP; lay(closed(arc(a, b, 1), edge(ring(b, 1), ring(b, RIM)), arc(b, a, RIM), edge(ring(a, RIM), ring(a, 1))), i % 2 ? 'scute-rim' : 'scute-edge'); }
  // ---- its skin, and the spots of it
  const spots = [...SPOTS, ...SPOTS.map(([u, a, s]) => [-u, a, s] as const), ...BROW].map(([u, a, s], i): XY[] => Array.from({ length: 14 }, (_, k) => { const t = k / 14 * Math.PI * 2, l = s * (1 + .1 * Math.sin(3 * t + i)); return [u + Math.cos(t) * l, a + Math.sin(t) * l] as const; }));
  z.ground(name, 'honu-skin', lip, [{ closed: true, points: closed(...Array.from({ length: 26 }, (_, i) => arc((i - .5) * STEP, (i + .5) * STEP, 1))).map(([u, a]) => point(u, a)) }, ...spots.map(s => ({ closed: true, points: s.map(([u, a]) => point(u, a)) }))], { spacing: 2.1, relief });
  for (const s of spots) lay(s, 'honu-spot');
  // ---- its eyes (what of the balls stands out of its head)
  const ball = (u: number, a: number, h: number, radius: number, paint: string): void => { const [x, zz] = place(u, a); z.turned(`${name}'s eyes`, paint, [x, zz], Array.from({ length: 7 }, (_, k) => { const t = (k / 6 * .76 - .26) * Math.PI; return [Math.max(.001, Math.cos(t) * radius * size), Math.sin(t) * radius * size] as const; }), { y: high(u, a) + h, sides: 14, crease: 60, solid: false }); };
  for (const side of [-1, 1]) { ball(side * 3.35, 23.9, .42, .92, 'white'); ball(side * 3.78, 24.35, .55, .58, 'dark'); }
  const rear: XY = [20.3, -20.2];
  return { lip, height: relief, place, mouths: [
    { at: place(...TAIL), width: 6 * size, ease: 6, steepest: 30, foot: 6.5, crown: 4 }, { at: place(...NOSE), width: 6 * size, ease: 6, steepest: 32, foot: 6, crown: 4 },
    { at: place(...rear), width: 4 * size, ease: 5, steepest: 31, foot: 6, crown: 3 }, { at: place(-rear[0], rear[1]), width: 4 * size, ease: 5, steepest: 31, foot: 6, crown: 3 }] };
}
