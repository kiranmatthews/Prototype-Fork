import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import type { Zone } from '../../parkKit/plan';
import { faced, ground, section, type Surface } from '../../parkKit/surfaces';
import type { Lava } from './fire';
import { BED, GATE, RIVER, Y, beside, xz, type XZ } from './lines';
import type { Site } from './site';

// THE FIRE ON THE GROUND: glowing streams, flush paint, that run where the rider runs: from the emblem at his feet down the Tongue and
// down the Snake, and out over the lagoon's bed. (The embers they are born in at the start are ways.ts.)

/** How high the ground is at a place on the plan. */
type Height = (x: number, q: number) => number;

/** The tongue's fire: from the stream at his feet over the brink, down in arms that part and meet as lava does, across the pavement
 * and over the lagoon's lip, and out along its bed in lobes. All of it is flush paint. (`banks`: the lagoon's wall, whose paint it wears.) */
export function delta({ plan }: Site, tongue: Lava['tongue'], banks: readonly Surface[]): void {
  const flat = { spacing: 1e3, solid: false, shadow: false }, ends = tongue.feet.map(c => c.points[c.points.length - 1]), apron = ground({ closed: true, points: [...ends, ...C.slice(RIVER, [-1.6, 34.8], [-14, 41.3]).points.map(([x, y, q]): Point => [x, y + .03, q])] }, [], flat), slope = under([apron, ...banks], [-20, 24, 2, 45]);
  const height: Height = (x, q) => q > 77 ? Y.rim + .01 + .03 * C.ramp(q, 77.5, 77.1) : floorAt(tongue, x, q) ?? Math.max(slope(x, q) ?? (C.inside({ closed: true, points: RIVER.points }, x, q) ? BED : .03), BED + .02);
  plan.zone('Lava').put('Tongue', 'ember', apron, flat);
  plan.zone('River').ground('River', 'ember', C.spline([[-17, 33.4], [-16.6, 30.8], [-16.1, 28.4], [-15.2, 26.8], [-14, 26.5], [-12.9, 27.4], [-12.1, 28.3], [-11.2, 27.6], [-10.6, 26.2], [-9.6, 25.4], [-8.5, 25.9], [-7.8, 27], [-7, 26.6], [-6.4, 24.6], [-6, 22.2], [-5.3, 20.2], [-4.1, 19.5], [-3, 20.3], [-2.7, 22.4], [-2.9, 25], [-3, 27.4], [-3.4, 29.6], [-5, 33], [-10, 35.5]], { closed: true, step: .6, y: BED + .04 }), [], flat);
  // (each knot with its width)
  const main: readonly C.Knot[] = [[-13, 77.8, 1.8], [-13, 76.9, 2.65], [-12.7, 73.5, 2.6], [-12.1, 70, 2.1], [-12.4, 66, 1.7], [-13.2, 62, 1.9], [-12.9, 58, 1.7], [-11.5, 54, 1.7], [-10, 50, 2], [-9.7, 46, 2.3], [-9.8, 43, 2.4], [-9.8, 40, 2.3], [-9.7, 36.5, 2.2], [-8.8, 32.5, 2.1], [-7.4, 28.6, 1.9], [-5.9, 25, 1.7], [-4.7, 21.8, 1.4]];
  const arms: readonly (readonly [readonly C.Knot[], round: boolean])[] = [[main, true],
    [[[-12, 69.6, .5], [-10.6, 66, .9], [-9.3, 62, 1.1], [-8.9, 58, 1], [-9.4, 54.5, .9], [-10.2, 51.2, .6]], false],
    [[[-9.2, 61.4, .4], [-7.5, 56.5, .8], [-6, 51.5, .9], [-5.2, 47, .9], [-5, 43.4, .9], [-5.2, 40, .9], [-5.3, 37, .9], [-5, 33.5, .9], [-4.4, 30, .8], [-4, 27.4, .7]], true],
    [[[-12.9, 61, .5], [-14.2, 57, .9], [-14.7, 52.5, 1], [-14.3, 48, 1], [-14, 44, 1.1], [-14.1, 41, 1.1], [-14.5, 38, 1.1], [-14.9, 34.5, 1.1], [-14.9, 31, 1], [-14.4, 28.4, .8]], true],
    [[[-9, 33.6, .5], [-10, 30.8, .8], [-9.8, 27.6, .7]], true],
  ];
  streams(plan.zone('Glow'), arms, height);
}
/** The snake's fire: down the west gate, over the landing, from wall to wall through the gully's bends, and out along the river's bed. */
export function gullyFire({ plan }: Site, snake: Lava['snake'], gate: Curve): void {
  const flat = { spacing: 1e3, solid: false, shadow: false }, lava = plan.zone('Lava'), [a, b] = snake.feet, n = a.points.length - 1, [g, e] = [GATE.points[0], GATE.points[GATE.points.length - 1]], gone = Math.hypot(e[0] - g[0], e[2] - g[2]);
  const brow = section(Y.rim - Y.landing, 5, 3, 30), roll: Point[] = Array.from({ length: 17 }, (_, i) => { const p = brow.at(brow.length * i / 16); return [p.x, p.y, 0]; });
  /** How far a place on the gate's bank is from its foot. */
  const up = (x: number, q: number): number => brow.run - ((g[0] - x) * (e[2] - g[2]) - (g[2] - q) * (e[0] - g[0])) / gone;
  // (its edge runs in under the bank, and it lies flush where the gully begins)
  const apron = ground(C.plot(C.lift(C.offset(gate, .7, 'left'), Y.landing + .03), [a.points[0][0], Y.landing + .02, a.points[0][2]], [b.points[0][0], Y.landing + .02, b.points[0][2]]), [], flat), on = under([apron], [-60, 40, 0, 99]); lava.put('Snake', 'ember', apron, flat);
  const height: Height = (x, q) => {
    const d = up(x, q), i = Math.max(1, roll.findIndex(p => p[0] > d)), [p, r] = [roll[i - 1], roll[i]];
    return Math.max(d > brow.run ? Y.rim + .01 : d > 0 ? Y.landing + C.lerp(p[1], r[1], (d - p[0]) / (r[0] - p[0])) : -99, on(x, q) ?? -99, floorAt(snake, x, q) ?? BED + .02);
  };
  const out = (ahead: number, right: number): XZ => xz(beside(ahead, right, 0));
  plan.zone('River').ground('River', 'ember', C.spline([[-1, -2.7], [3, -2.8], [6, -2.9], [8.4, -2.7], [9.5, -1.9], [9.5, -1.1], [10.4, -.6], [13, -.9], [16, -1.1], [18.6, -.9], [20, 0], [19.2, 1.1], [16.4, 1.7], [13.4, 2], [12.4, 2.7], [13.4, 3.4], [15, 4.1], [15.6, 5.1], [14.6, 6], [11.6, 6.1], [8, 5.7], [4, 4.9], [-1, 4]].map(([u, v]) => out(u, v)), { closed: true, step: .7, y: BED + .04 }), [], flat);
  /** On the gully's floor: how far down it, how far to the right (-1 and 1 are the feet of its walls), how wide. Then on the bed. */
  const inside = (k: number, u: number, w: number): C.Knot => { const i = Math.min(n - 1, Math.floor(k * n)), t = k * n - i, at = (c: Curve, j: 0 | 2): number => C.lerp(c.points[i][j], c.points[i + 1][j], t); return [C.lerp(at(a, 0), at(b, 0), (u + 1) / 2), C.lerp(at(a, 2), at(b, 2), (u + 1) / 2), w]; };
  const beyond = (ahead: number, right: number, w: number): C.Knot => [...out(ahead, right), w];
  streams(plan.zone('Glow'), [
    [[[-14.35, 79.1, .45], [-18.4, 79.3, .95], [-21.6, 79, 1.6], [-23.4, 78.6, 2.1], [-25.4, 77.3, 2.3], [-27.6, 75, 2.2], [-29.4, 72.1, 2.1], inside(.04, 0, 2.1), inside(.12, .25, 1.8), inside(.2, .45, 1.6), inside(.28, .1, 1.6), inside(.36, -.35, 1.7), inside(.44, -.5, 1.7), inside(.52, -.15, 1.8), inside(.6, .3, 1.9), inside(.68, .4, 1.9), inside(.76, 0, 1.9), inside(.84, -.35, 2), inside(.92, -.15, 2.2), beyond(0, .8, 2.4), beyond(5, .9, 2.4), beyond(10, .8, 2.2), beyond(14.5, .4, 1.9), beyond(17.8, .1, 1.5)], true],
    [[inside(.1, .15, .5), inside(.15, -.4, .9), inside(.21, -.55, 1), inside(.27, -.45, .9), inside(.33, -.3, .6)], false],
    [[inside(.37, -.35, .5), inside(.43, .35, .9), inside(.49, .6, 1), inside(.55, .6, .9), inside(.61, .4, .6)], false],
    [[inside(.67, .45, .5), inside(.74, .65, .9), inside(.82, .6, 1), inside(.9, .6, 1.1), beyond(0, 2.9, 1.1), beyond(4.5, 3.7, 1.1), beyond(9, 4.5, 1), beyond(13.3, 4.9, .8)], true],
    [[inside(.79, -.2, .5), inside(.86, -.72, .8), inside(.93, -.66, .9), beyond(0, -1.5, .9), beyond(3.4, -1.8, .9), beyond(7.4, -1.9, .8)], true],
  ], height);
}
/** Streams of fire: each a line of knots with their widths, `round` where it ends by itself. The first has a hot heart. */
function streams(z: Zone, arms: readonly (readonly [knots: readonly C.Knot[], round: boolean])[], height: Height): void {
  arms.forEach(([knots, round], k) => {
    const [whole, heart] = vein(C.spline(knots, { step: 1 }), height, round), flat = { solid: false, shadow: false };
    z.put('Stream', 'lava-glow', whole, flat); if (!k) z.put('Stream', 'lava-hot', heart, flat);
  });
}
/** What lies under a place on the plan, by the triangles of some surfaces inside a box (x0, z0, x1, z1): the height there, or null. */
function under(surfaces: readonly Surface[], [x0, z0, x1, z1]: readonly [number, number, number, number]): (...at: Parameters<Height>) => number | null {
  const faces: Point[][] = []; for (const { positions: p, indices } of surfaces) for (let i = 0; i < indices.length; i += 3) {
    const t = [0, 1, 2].map(k => { const v = indices[i + k] * 3; return [p[v], p[v + 1], p[v + 2]] as Point; }); if (t.every(c => c[0] > x0 && c[0] < x1 && c[2] > z0 && c[2] < z1)) faces.push(t);
  }
  return (x, q) => {
    for (const [a, b, c] of faces) { const d = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]), u = ((x - a[0]) * (c[2] - a[2]) - (q - a[2]) * (c[0] - a[0])) / d, v = ((b[0] - a[0]) * (q - a[2]) - (b[2] - a[2]) * (x - a[0])) / d; if (u >= -.001 && v >= -.001 && u + v <= 1.001) return a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v; }
    return null;
  };
}
/** How high the floor of a gully is at a place on the plan, or null past its end. (Its stations lie aslant where its walls draw apart;
 * one that is far off says nothing, for the gully bends.) */
function floorAt({ feet: [a, b] }: Lava['tongue'], x: number, q: number): number | null {
  let before = 0; for (let i = 0; i < a.points.length; i++) {
    const p = a.points[i], r = b.points[i], ahead = ((r[0] - p[0]) * (q - p[2]) - (r[2] - p[2]) * (x - p[0])) / Math.hypot(r[0] - p[0], r[2] - p[2]);
    if (ahead > 0 && Math.hypot(x - p[0], q - p[2]) < 20) return i ? C.lerp(a.points[i - 1][1], p[1], before / (before + ahead)) : p[1]; before = -ahead;
  }
  return null;
}
/** A stream laid over ground of that `height`: as wide as each point of its line is high, `round` at its far end, with corners only where it
 * or the ground bends; and its heart, which lies on it and begins and ends inside it. */
function vein(line: Curve, height: Height, round: boolean): readonly [whole: Surface, heart: Surface] {
  const long = C.lengthOf(line), r = line.points[line.points.length - 1][1] / 2, end = long - r * .6;
  const half = (s: number, to: number): number => { const k = round ? C.clamp((to - s) / r, 0, 1) : 1; return C.pointAt(line, s)[1] / 2 * Math.sqrt(1 - (1 - k) ** 2); };
  const all = [...Array.from({ length: Math.ceil(long / .5) }, (_, i) => i * .5).filter(s => s < long - (round ? r * 1.7 : .2)), ...(round ? [1.6, 1.3, 1, .65, .4, .15, .01].map(k => long - r * k) : [long])];
  const full = all.map((s): Point => { const [x, , q] = C.pointAt(line, s); return [x, height(x, q) + half(s, long), q]; }), kept = new Set(C.thinned({ closed: false, points: full }, .013).points), at = all.filter((s, i) => kept.has(full[i]) || s === .5 || round && s > long - r * 1.65);
  const mid: Curve = { closed: false, points: at.map(s => C.pointAt(line, s)) }, edges = (['left', 'right'] as const).map(side => C.offset(mid, (_t, _p, i) => half(at[i], long), side).points.map(([x, , q]): Point => [x, height(x, q) + .04, q]));
  const band = ([a, b]: readonly Point[][]): Surface => faced({ positions: a.flatMap((p, i) => [...p, ...b[i]]), normals: a.flatMap(() => [0, 1, 0, 0, 1, 0]), uvs: a.flatMap(() => [0, 0, 0, 0]), indices: a.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3]) });
  // (where the stream twists, over the foot of a bank that lies aslant, its heart lies as much higher as the triangles under it bend)
  const lean = (i: number): number => edges[1][i][1] - edges[0][i][1], bend = (i: number): number => .18 * Math.max(...[i - 1, i + 1].map(j => at[j] === undefined ? 0 : Math.abs(lean(i) - lean(j))));
  const inside = at.map((s, i) => [s, i]).filter(([s]) => s > .4 && s < end), within = (k: number): Point[] => inside.map(([s, i]) => { const [p, q] = edges.map(e => e[i]), t = .5 + k * .15 * half(s, end) / half(s, long); return [C.lerp(p[0], q[0], t), C.lerp(p[1], q[1], t) + .03 + bend(i), C.lerp(p[2], q[2], t)]; });
  return [band(edges), band([within(-1), within(1)])];
}
