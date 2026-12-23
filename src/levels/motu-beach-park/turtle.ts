import { spline, type Curve, type Point } from '../../parkKit/curves';
import { bearing, type Mouth } from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';

// THE TURTLE: an island fifty metres long in the middle of the baths, in the shape of the animal that comes up on the town's beach.
//
// All of it is ridden. Its edge is a coping over the pool, that runs round four flippers and into the coves between them; its
// front flippers lift like kickers towards the shore, its tail and hind flippers lie down into the pool as ramps, its shell
// is a dome to roll over or to leap from, and its head the last bump before the water.

/** Where it lies: its middle, the way it looks (a bearing: 0 north), the height of its skin; and how large it is (1: 52 by 57 m). */
export interface TurtleOptions { at: readonly [number, number]; way?: number; y?: number; size?: number; shell?: number }
export interface Turtle {
  /** Its edge, with its heights: the lip of an island for the bowl it lies in; and where that lip lies back. */
  lip: Curve; mouths: Mouth[];
  /** A place on it from metres to its right and metres before its middle, and how high it is there. */
  place(right: number, ahead: number): readonly [number, number]; height(x: number, z: number): number;
}

type XY = readonly [number, number];
const blend = (v: number, a: number, b: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Its right side, from the tip of its nose to the tip of its tail: metres to the right, metres ahead. */
const SIDE: readonly XY[] = [[3.3, 25.9], [4.9, 22.6], [5, 19.6], [7.2, 16.7], [11.4, 15.8], [17.4, 15.2], [22.8, 12.2], [26.7, 7], [28.4, 1.2], [27.2, -2.2], [24.4, -1.6], [22.9, 1.9], [18.6, 4.7], [14.4, 2.6], [12.7, -2.4], [12.5, -7],
  [14.6, -11.2], [18.4, -14.4], [20.6, -18.6], [18.9, -21.8], [15, -21.4], [10.8, -19.4], [6.8, -19.2], [3.6, -21.6]];
const NOSE: XY = [0, 27], TAIL: XY = [0, -25.6];
/** Its shell: the middle of it, and how far it reaches to the side and ahead. */
const SHELL = { ahead: 1.2, wide: 11.3, long: 14.6 };

export function turtle(z: Zone, name: string, o: TurtleOptions): Turtle {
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
  // ---- its shell, one smooth dome, and its skin round it
  const foot: Curve = { closed: true, points: Array.from({ length: 78 }, (_, i) => { const a = i / 78 * 2 * Math.PI, ahead = SHELL.ahead + Math.cos(a) * SHELL.long; return point(Math.sin(a) * wideAt(ahead), ahead); }) };
  z.ground(name, 'shell', foot, [], { spacing: 1.7, relief }); z.ground(name, 'turtle', lip, [foot], { spacing: 2.1, relief });
  const rear: XY = [20.3, -20.2];
  return { lip, height: relief, place, mouths: [
    { at: place(...TAIL), width: 6 * size, ease: 6, steepest: 30, foot: 6.5, crown: 4 }, { at: place(...NOSE), width: 6 * size, ease: 6, steepest: 32, foot: 6, crown: 4 },
    { at: place(...rear), width: 4 * size, ease: 5, steepest: 31, foot: 6, crown: 3 }, { at: place(-rear[0], rear[1]), width: 4 * size, ease: 5, steepest: 31, foot: 6, crown: 3 }] };
}
