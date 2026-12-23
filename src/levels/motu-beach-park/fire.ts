import { arcade } from '../../parkKit/arcade';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';
import { faced, ground, section, surface, type Surface } from '../../parkKit/surfaces';
import { BED, FLUME, GATE, JOIN, RIM, RIVER, RIVER_ENDS, SNAKE, SNAKE_WALLS, TONGUE, WEST_ROAD, Y, bank, beside, xz, type XZ } from './lines';
import { level, loop, type Site } from './site';

// FIRE: the rim he starts on with the crater at his back, the two ways the lava comes down (the Snake, the Tongue) and the way the
// mountain's warm water does (the Flume), the ground at their feet (the Hearth), and the high road that climbs back. (The rock they
// run in is volcano.ts, the streams on the ground are ways.ts.)

/** How high the ground is at a place on the plan. */
type Height = (x: number, q: number) => number;
/** The mountain's three streams as they were built: the river and the terraces are laid up to their lips. */
export interface Lava { tongue: ReturnType<typeof P.trough>; snake: ReturnType<typeof P.trough>; flume: ReturnType<typeof P.trough> }

export function fire(site: Site): Lava {
  const { plan } = site, lava = plan.zone('Lava'), glow = plan.zone('Glow'), t = TONGUE, s = SNAKE, W = SNAKE_WALLS;
  // THE TONGUE: 22 metres in one breath
  const half = (q: number): number => C.lerp(5.6, 8, C.ramp(q, .15, 1));
  const tongue = P.trough(lava, 'Tongue', { paint: 'lava', bands: [[.5, 'band-lava']] }, t, { half, left: q => 2.6 * C.ramp(q, .03, .3) * (1 - C.ramp(q, .76, .95)), foot: 2.6, floor: 'ember', coping: false, body: { base: () => -.6, rim: q => C.lerp(.05, 1, C.ramp(q, 0, .06)), rimPaint: 'basalt', side: 'lava-stone' } });
  site.keep(loop(level(C.offset(tongue.left, 1.1, 'left'), (_, i) => t.points[i][1]), level(C.offset(tongue.right, 1.1, 'right'), (_, i) => t.points[i][1])), { under: .8, slope: 2.4, ledge: .4 });
  // THE SNAKE: a hundred metres; the copings of its lips are the river's own, that go on up it (river.ts)
  const snake = P.trough(lava, 'Snake', { paint: 'lava', bands: [[.6, 'band-lava']] }, s, { half: JOIN.half, left: W.outer, rightLip: W.inner, foot: (_, p, i) => Math.max(.5, (p[1] - s.points[i][1]) * .9), floor: 'ember', coping: false, body: { base: () => BED - .5, rim: 1.2, rimPaint: 'basalt', side: 'lava-stone', open: ['last'] } });
  site.keep(loop(level(C.offset(snake.left, 1.3, 'left'), (_, i) => s.points[i][1]), level(C.offset(snake.right, 1.3, 'right'), (_, i) => s.points[i][1])), { under: .8, slope: 1.9, ledge: .5 });
  // THE FLUME: the mountain's warm water, a banked left-hander. Open on its inner side where it comes down on the terrace, a wall of
  // 3.4 metres on its outer
  const springs = plan.zone('Springs'), flume = P.trough(springs, 'Flume', { paint: 'lagoon', bands: [[.6, 'band']] }, FLUME, { half: 4.6, left: q => .9 * C.ramp(q, .02, .1) * (1 - C.ramp(q, .5, .72)), rightLip: q => 3.4 * C.ramp(q, .02, .2) * (1 - C.ramp(q, .78, .94)), foot: 2.9, floor: 'lagoon-floor', coping: false, body: { base: () => -5.5, rim: .9, rimPaint: 'trim', side: 'stone', open: ['last'] } });
  const edge = C.lengthOf(flume.right); springs.coping(C.part(flume.right, edge * .12, edge * .86), 'left');
  site.keep(loop(level(C.offset(flume.left, 1, 'left'), (_, i) => FLUME.points[i][1]), level(C.offset(flume.right, 1, 'right'), (_, i) => FLUME.points[i][1])), { under: .8, slope: 1.9, ledge: .4 });
  // falls of lava come over the cliff under the snake
  const cliff = C.offset(snake.right, 1.2, 'right');
  for (const [m, w] of [[12, 2.6], [21, 1.7], [39, 2.2]] as const) { const p = C.pointAt(cliff, m), q = C.pointAt(cliff, m + .5), l = Math.hypot(q[0] - p[0], q[2] - p[2]); fall(glow, p, m > 30 ? 1.6 : 0, [-(q[2] - p[2]) / l, (q[0] - p[0]) / l], w); }

  // THE RIM, where he starts, with the fire at his back; and the landing under it in the west
  const z = plan.zone('Rim'), pit = C.circle(-13, 91, 9.2, { y: Y.rim, from: 180, to: 360, step: 1.8 }), top = t.points[0], tl = tongue.left.points[0], tr = tongue.right.points[0], sl = snake.left.points[0], sr = snake.right.points[0];
  const deck = C.plot(RIM, flume.left.points[0], FLUME.points[0], flume.right.points[0], [12, Y.rim, 92.8], C.reverse(pit), [-24, Y.rim, 92.5], [-28.6, Y.rim, 89], C.reverse(GATE), tl, top, tr);
  z.ground('Rim', 'basalt', deck, [], { spacing: 4 }); site.keep(level(deck, Y.rim), { ledge: 1.2 });
  const gate = P.ramp(z, 'West gate', 'ember', GATE, { down: 'right', to: Y.landing, steepest: 30, foot: 5, crown: 3, coping: false, side: 'lava-stone', base: Y.landing - 3, open: ['last'] });
  const landing = C.plot(gate.foot, [-33.5, Y.landing, 90.5], [-37.8, Y.landing, 86.8], [-37.2, Y.landing, 80.2], sl, s.points[0], sr, [-20.8, Y.landing, 70]);
  z.ground('West landing', 'basalt', landing, [], { spacing: 4 });
  gullyFire(site, snake, gate.foot);
  site.keep(level(C.plot(GATE, [-28.6, 0, 89], [-33.5, 0, 91], [-38, 0, 87], [-37.2, 0, 80], sl, sr, [-19.6, 0, 69.5]), Y.landing), { ledge: .8 });

  // THE HEARTH: the ground between the cliff and the lagoon, and the ridge between the snake and the Kettle
  const south = bank([-1, 36], RIVER_ENDS.south), inside = C.part(C.offset(snake.right, .7, 'right'), 17, 1e3), ridge = C.lift(inside, (_, p) => Math.min(p[1] - .02, p[0] > -50 ? 0 : Math.max(0, C.reach(RIVER, p[0], p[2]).y)));
  const hearth = C.plot(south, C.reverse(ridge), [-30, 0, 51.5], [-19, 0, 49], [-17.4, 0, 42.9], [-.4, 0, 44.4]); // (its corner lies under the tongue's end)
  z.ground('Hearth', 'plaza', hearth, [], { spacing: 4.4 }); site.keep(level(hearth, -.2), { slope: 1.35, ledge: .3 });
  site.keep(level({ closed: true, points: RIVER.points }, BED - .3), { slope: 3, ledge: .3 });

  // THE HIGH ROAD back up
  arcade(z, 'High road', WEST_ROAD, { width: 7.4, ground: (x, q) => C.lerp(-2.2, -4, C.ramp(Math.hypot(x + 13, q - 60), 84, 96)), span: 10.5, nose: [3, 0], inset: [2.5, 2], covered: { right: [[-95.2, 60.8], [-64, 88]], left: [[-90.6, 64.6], [-81.4, 76.6]] } });
  site.keep(loop(C.offset(WEST_ROAD, 3.9, 'left'), C.offset(WEST_ROAD, 3.9, 'right')), { slope: 1.6, ledge: .6 });
  return { tongue, snake, flume };
}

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
function gullyFire({ plan }: Site, snake: Lava['snake'], gate: Curve): void {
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
  const inside = at.map((s, i) => [s, i]).filter(([s]) => s > .4 && s < end), within = (k: number): Point[] => inside.map(([s, i]) => { const [p, q] = edges.map(e => e[i]), t = .5 + k * .15 * half(s, end) / half(s, long); return [C.lerp(p[0], q[0], t), C.lerp(p[1], q[1], t) + .03, C.lerp(p[2], q[2], t)]; });
  return [band(edges), band([within(-1), within(1)])];
}

/** A fall of lava down an upright face, `off` before it, into a basin of stone at its foot. */
function fall(z: Zone, top: Point, low: number, way: XZ, wide: number, off = .35): void {
  const at = (y: number, o: number): Point => [top[0] + way[0] * o, y, top[2] + way[1] * o], line: Curve = { closed: false, points: [at(top[1] + .12, -1.5), at(top[1] + .14, -.4), at(top[1] - .2, off * .8), at(top[1] - 1.4, off), at(C.lerp(top[1], low, .5), off * 1.1), at(low + .7, off * 1.3)] };
  const side: XZ = [-way[1], way[0]], sheet = (paint: string, w: number, o: number): void => z.put('Lava fall', paint, ribbon(line, w, side, way, o), { solid: false, shadow: false });
  sheet('lava-glow', wide, 0); sheet('lava-fall', wide * .8, .07);
  const c: XZ = [top[0] + way[0] * 1.5, top[2] + way[1] * 1.5];
  z.turned('Lava basin', 'lava-stone', c, [[wide * .95, 0], [wide * .95, .75], [wide * .7, .75], [wide * .7, .5]], { y: low, sides: 9 }); z.turned('Lava basin glow', 'lava-hot', c, [[wide * .72, 0], [.01, .02]], { y: low + .55, sides: 9, solid: false, shadow: false });
}
/** A sheet along a line that hangs in an upright plane: `side` is the way of its width, `way` where it looks. */
function ribbon(line: Curve, wide: number, side: XZ, way: XZ, out: number): Surface {
  const s = surface(), at = [0]; // (metres down it: a plan's distances do not count height)
  for (let i = 1; i < line.points.length; i++) { const [a, b] = [line.points[i - 1], line.points[i]]; at.push(at[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
  line.points.forEach((p, i) => { for (const k of [-1, 1]) { const w = wide / 2 * (1 + .12 * Math.sin(i * 2.1 + k)); s.positions.push(p[0] + side[0] * w * k + way[0] * out, p[1] + out * .5, p[2] + side[1] * w * k + way[1] * out); s.normals.push(way[0], .2, way[1]); s.uvs.push(k * w, -at[i]); } });
  for (let i = 0; i < line.points.length - 1; i++) { const a = i * 2; s.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return faced(s);
}
