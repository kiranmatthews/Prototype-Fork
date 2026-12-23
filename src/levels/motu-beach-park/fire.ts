import { arcade } from '../../parkKit/arcade';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';
import { faced, surface, type Surface } from '../../parkKit/surfaces';
import { BED, FLUME, GATE, JOIN, RIM, RIVER, RIVER_ENDS, SNAKE, SNAKE_WALLS, TONGUE, WEST_ROAD, Y, bank, type XZ } from './lines';
import { level, loop, type Site } from './site';

// FIRE: the rim he starts on with the crater at his back, the two ways the lava comes down (the Snake, the Tongue) and the way the
// mountain's warm water does (the Flume), the ground at their feet (the Hearth), and the high road that climbs back. (The rock they
// run in is volcano.ts, the streams on the ground are ways.ts.)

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
  // where they reach the water the glow runs on along the bed in a point
  flame(glow, JOIN.at, 27, 22, 6.4); flame(glow, [-7.7, 34.2], 14, 19, 11);
  // and falls of lava come over the cliff under the snake
  const cliff = C.offset(snake.right, 1.2, 'right');
  for (const [m, w] of [[12, 2.6], [21, 1.7], [39, 2.2]] as const) { const p = C.pointAt(cliff, m), q = C.pointAt(cliff, m + .5), l = Math.hypot(q[0] - p[0], q[2] - p[2]); fall(glow, p, m > 30 ? 1.6 : 0, [-(q[2] - p[2]) / l, (q[0] - p[0]) / l], w); }

  // THE RIM, where he starts, with the fire at his back; and the landing under it in the west
  const z = plan.zone('Rim'), pit = C.circle(-13, 91, 9.2, { y: Y.rim, from: 180, to: 360, step: 1.8 }), top = t.points[0], tl = tongue.left.points[0], tr = tongue.right.points[0], sl = snake.left.points[0], sr = snake.right.points[0];
  const deck = C.plot(RIM, flume.left.points[0], FLUME.points[0], flume.right.points[0], [12, Y.rim, 92.8], C.reverse(pit), [-24, Y.rim, 92.5], [-28.6, Y.rim, 89], C.reverse(GATE), tl, top, tr);
  z.ground('Rim', 'basalt', deck, [], { spacing: 4 }); site.keep(level(deck, Y.rim), { ledge: 1.2 });
  const gate = P.ramp(z, 'West gate', 'ember', GATE, { down: 'right', to: Y.landing, steepest: 30, foot: 5, crown: 3, coping: false, side: 'lava-stone', base: Y.landing - 3, open: ['last'] });
  const landing = C.plot(gate.foot, [-33.5, Y.landing, 90.5], [-37.8, Y.landing, 86.8], [-37.2, Y.landing, 80.2], sl, s.points[0], sr, [-20.8, Y.landing, 70]);
  z.ground('West landing', 'basalt', landing, [], { spacing: 4 });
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

/** Where the lava runs out: three fingers of glowing paint on the river's bed, round at their ends as lava is (a point would look like
 * a thing that stands there). `FINGERS`: how far out, how far to the right, in parts of its length and of half its width. */
const FINGERS: readonly XZ[] = [[0, 1], [.2, 1], [.4, .96], [.52, .8], [.5, .62], [.41, .5], [.5, .37], [.74, .31], [.93, .2], [1, 0], [.93, -.2], [.72, -.29], [.42, -.35], [.31, -.47], [.42, -.59], [.62, -.65], [.7, -.8], [.58, -.95], [.3, -1], [0, -1]];
function flame(z: Zone, from: XZ, way: number, long: number, wide: number): void {
  const a = way * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a);
  for (const [paint, k, up] of [['ember', 1, .1], ['lava-glow', .46, .125]] as const) {
    const at = FINGERS.map(([u, v]): XZ => [u * long * (.55 + .45 * k), v * wide / 2 * k]);
    z.ground('Flame', paint, { closed: true, points: C.spline(at.map(([u, v]): XZ => [from[0] + dx * u - dz * v, from[1] + dz * u + dx * v]), { step: .7, y: BED + up }).points }, [], { spacing: 1e3, solid: false, shadow: false });
  }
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
