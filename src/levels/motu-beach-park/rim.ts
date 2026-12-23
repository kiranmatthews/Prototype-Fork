import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { hang } from '../../parkKit/pictures';
import type { Zone } from '../../parkKit/plan';
import { surface } from '../../parkKit/surfaces';
import { GATE, JOIN, SNAKE, SNAKE_WALLS, WEST_ROAD, Y, type XZ } from './lines';
import { bench, guardian } from './props/beach';
import { clockPost, flagPole, startArch } from './props/event';
import { DARK, level, type Site } from './site';

// THE RIM and what belongs to the mountain. One idea is said three times: a fire in the middle and a wall to ride round it. Big, the Ring
// of Fire round the lake of lava in the broken crater, behind the place he starts from; long, the High Wall on the outside of the high
// road's bend; small, the clam at the Hearth, under the first of the lava falls. (The ground of all of them is fire.ts, the rock
// volcano.ts, the streams on the ground ways.ts.)

/** The lake: its middle and how far its shore is from it. */
const LAKE = [-12.6, 92.4, 7.3] as const;
const LAVA = { paint: 'lava', bands: [[.6, 'band-lava']] } as const;

export function rim(site: Site): void {
  crater(site); gate(site); hearth(site); highRoad(site);
}

/** THE RING OF FIRE: a banked wall in a horseshoe round the lake of lava. Its lip rises out of the rim in the west, runs under the
 * crater's crown and comes down where the flume begins, so that one turn round the fire throws him into the water. */
function crater(site: Site): void {
  const z = site.plan.zone('Crater'), y = Y.rim;
  const lip = C.flow([[-29, 89.6, y + .25], [-30.6, 92.6, y + 1.6], [-31.6, 97, y + 3], [-29.8, 102.6, y + 4], [-25.2, 107.2, y + 4.5], [-18.8, 109.6, y + 4.6], [-12, 110, y + 4.6], [-4.6, 108.4, y + 4.5], [1.6, 104.6, y + 4], [6.6, 100.4, y + 3.2], [12, 97.2, y + 2.6], [17.4, 95.4, y + 2.5], [21.4, 93.6, y + 1.2], [23.9, 92.1, y + .15]], { most: 2.4 }), long = C.lengthOf(lip), at = (x: number, q: number): number => C.reach(lip, x, q).s / long;
  const wall = z.walls('Crater wall', { ...LAVA }, lip, { down: 'left', to: y, foot: (_, p) => Math.max(.7, (p[1] - y) * .92), vert: true }); z.coping(C.part(lip, long * .07, long * .92), 'left');
  // the deck behind it, and where it widens in the east the shelf where one waits for one's turn
  const [s0, s1] = [at(4.6, 102), at(18.6, 95)], shelf = (t: number): number => 3.6 * C.ramp(t, s0 - .02, s0 + .05) * (1 - C.ramp(t, s1 - .04, s1 + .03)), deep = (less: number) => (t: number): number => (2.5 + shelf(t)) * C.ramp(t, .02, .2) * (1 - .55 * C.ramp(t, .9, 1)) + .3 - less;
  const brink = C.offset(lip, deep(0), 'right'); z.ground('Crater deck', 'basalt', C.plot(lip, C.reverse(brink)), [], { spacing: 4 }); z.face('Crater deck', 'lava-stone', brink, (_, p) => p[1] - 3, 'right');
  site.keep(C.plot(lip, C.reverse(C.offset(lip, deep(.5), 'right'))), { under: .5, slope: 2.3, ledge: .1 });
  // (a gutter of fire runs behind it, into which the falls come down)
  const gutter = C.part(C.offset(lip, t => deep(.75)(t), 'right'), long * .16, long * .66); z.loft('Gutter', 'lava-glow', C.raise(gutter, .05), t => { const w = .45 * Math.sin(Math.PI * t) ** .4 + .02; return [[w, 0], [-w, 0]]; }, { closed: false, solid: false, shadow: false });

  // its floor: a round of dark stone about the fire, that lies a finger over the rim's own and runs out to the flume
  const [lx, lz, lr] = LAKE, shore = C.circle(lx, lz, lr, { y: y + .02, step: 1.7 }), round = (a: number): [number, number] => [lx + Math.cos(a / 57.3) * 10.9, lz + Math.sin(a / 57.3) * 10.9];
  const verge = C.flow([[-28.6, 89], [-25.7, 88.6], round(205), round(230), round(250), round(270), round(290), round(310), round(330), round(346), [.8, 91.1], [6, 91.6], [14, 91.5], [23.6, 91.9]], { y: y + .02, most: 1.7 });
  z.ground('Crater floor', 'basalt-dark', C.plot(...verge.points.slice(0, -1), C.reverse(C.lift(wall.foot, y + .02)), [-29.05, y + .02, 89.6]), [shore], { spacing: 4 }); site.keep(level(C.plot(verge, C.reverse(lip)), y), { ledge: .3, slope: 5 });

  // THE LAKE: its shore, the lava with plates of crust on it, an island that burns; and the ledge round it
  const lake = y - .9, on = (a: number, r: number): XZ => [lx + Math.cos(a / 57.3) * r, lz + Math.sin(a / 57.3) * r]; z.turned('Fire pit', 'cinder-dark', [lx, lz], [[lr, .02], [lr - .5, -1.3]], { y, sides: shore.points.length });
  z.turned('Lava lake', 'lava-glow', [lx, lz], [[lr - .2, 0], [0, .02]], { y: lake, sides: 22, solid: false, shadow: false }); z.turned('Lava lake core', 'lava-hot', [lx, lz], [[lr * .62, 0], [0, .02]], { y: lake + .04, sides: 13, solid: false, shadow: false });
  for (const [a, r, w] of [[14, 5.3, 1.1], [58, 4.3, .8], [104, 5.6, 1.2], [152, 4.4, .9], [196, 5.6, 1], [246, 4.8, 1.2], [292, 5.7, .8], [330, 4.3, 1]] as const) z.turned('Crust', 'cinder-dark', on(a, r), [[w, 0], [0, .03]], { y: lake + .1, sides: 5 + a % 2, from: a, to: a + 360, solid: false, shadow: false });
  z.turned('Fire island', 'cinder-dark', [lx, lz], [[2.7, -.2], [1.9, 1], [1.6, 2], [1.1, 2.7], [.8, 2.3], [.001, 2.3]], { y: lake, sides: 7, crease: 8 }); flames(z, [lx, lake + 2.3, lz], 1.7);
  // (whoever falls in is brought back)
  const n = 12; z.add({ t: 'mesh', p: [lx, lake - .15, lz], nm: 'Lava', paint: 'lava-glow', tex: 'solid', vertices: [0, 0, 0, ...Array.from({ length: n }, (_, k) => [Math.cos(k / n * Math.PI * 2) * (lr + .1), 0, Math.sin(k / n * Math.PI * 2) * (lr + .1)]).flat()], indices: Array.from({ length: n }, (_, k) => [0, (k + 1) % n + 1, k + 1]).flat(), invisible: true, outOfBounds: true, castShadow: false, edgeGrinding: false });
  P.ledge(z, 'Fire ring', DARK, C.circle(lx, lz, lr + .45, { y: y + .5, step: 1.5 }), { width: .8, base: y, edges: 'left' });

  // THE SHELF: seats, the horn that calls the next one, the flags
  const back = C.offset(lip, t => deep(.9)(t), 'right'), stand = (k: number): Point => C.pointAt(back, C.lengthOf(back) * C.lerp(s0, s1, k)), towards = ([x, , q]: Point): number => Math.atan2(lx - x, q - lz) * 57.3;
  for (const k of [.36, .62]) { const p = stand(k); bench(z, 'Bench', [...p, towards(p)]); }
  const h = stand(.88), f = stand(.12), c = stand(.49); clockPost(z, 'Rim clock', [...c, towards(c)], { height: 4.2 }); horn(z, h, towards(h) + 24); flagPole(z, 'Shelf flag', [...f, towards(f)], 'flag-teeth');
  // THE ROAD'S END: the gate's bank goes on round the corner, so that the high road runs straight up onto the rim and into the ring
  // (it begins on the gate's own bank and lies a hand's breadth over the upright side in which that one ends, or a wheel would feel it)
  const g = GATE.points, from = g.length - 3, over = [.03, .05, .09, .08, .07, .06, .05, .04], turn: Curve = { closed: false, points: [...g.slice(from), ...[.2, .42, .64, .82, 1].map(t => [C.lerp(-27, -28.6, t) + .03, y, C.lerp(83.4, 89, t)] as Point)].map((p, i) => [p[0], y + over[i], p[2]] as Point) }, soft = (a: number, b: number) => (_t: number, _p: Point, i: number): number => C.lerp(a, b, C.ramp(i, 2, 5));
  z.wall('West gate', 'ember', turn, { down: 'right', to: (_t, _p, i) => Y.landing + C.lerp(over[i] * .8, .022, C.ramp(i, 2, 4)), steepest: soft(30, 22), crown: soft(3, 9), foot: soft(5, 6) }); z.face('West gate lip', 'ember', turn, y - .06, 'left', { solid: false, shadow: false });
  z.ground('Road end', 'basalt', C.lift(C.plot([-38.5, 0, 79.7], [-37, 0, 79.9], [-37.4, 0, 84.4], [-37.6, 0, 84.4]), Y.landing + .012)); z.face('Road end', 'lava-stone', C.straight([-38.5, Y.landing + .012, 79.7], [-37, Y.landing + .012, 79.9], 9), Y.landing - 1.6, 'right');
  // (at its other end, beside the gate's pier, it ends in a cheek to grind down on, and behind that rock closes the corner, high enough
  // that a wheel rolls back over the cheek)
  P.ledge(z, 'Gate cheek', DARK, C.curve([[-19.6, y + .18, 74.36], [-19.9, y + .2, 74.12], [-20.41, y + .2, 73.72], [-20.98, y - .08, 73.28], [-22.42, y - 1.14, 72.15], [-23.86, y - 2.19, 71.02], [-24.33, y - 2.5, 70.66], [-25.32, y - 2.96, 69.88], [-26.3, y - 3.08, 69.12]]), { width: .8, base: (_, p) => p[1] - 1.5 });
  z.ground('Gate rocks', 'cinder', C.plot([-25.8, Y.landing - .03, 69.4], [-24.3, Y.landing + .52, 70.6], [-22.4, y - 1.32, 72.1], [-20.9, y - .26, 73.3], [-19.5, y - .04, 74.3], [-19.42, y - 1.7, 71.1], [-20.83, y - 2.4, 71.1], [-20.83, Y.landing - .03, 69.9]), [], { spacing: 2.4, rock: true });
  // (north of the landing it falls, a little under the tongue's rim, to a cliff behind the Hearth's stage: no gorge between tongue and snake)
  const cliff: Point[] = [[-25.9, 14.6, 62.4], [-24.4, 14, 61.15], [-18.95, 11.8, 58.45]];
  z.ground('Gate rocks', 'cinder', C.plot(...[...cliff].reverse(), [-24.7, 15.6, 63.4], [-24, 16.6, 64.5], [-23.4, 17.6, 65.5], [-23.3, Y.landing - .06, 66.3], [-24.1, Y.landing - .06, 67.2], [-22.3, Y.landing - .06, 69.3], [-20.7, Y.landing - .06, 70.1], [-20.83, 18.6, 68.1], [-19, 18.6, 68.1], [-19, 18, 66], [-19, 15, 62.5]), [], { spacing: 3, rock: true });
  z.face('Gate rocks', 'lava-stone', { closed: false, points: cliff }, 0, 'left', { rock: true });
  // (and over in the east a floor for the corner between the flume and the terrace under it)
  z.ground('Terrace corner', 'basalt', C.plot([27.1, Y.first - .015, 79.1], [29.8, Y.first - .015, 83.5], [25.6, Y.first - .015, 82.4], [26.4, Y.first - .015, 80.9]), [], { spacing: 9 });
  // and THE WATCHER beside it, on the block that closes it against the rock
  // (its top rises from the rim and from the ring's lip, so that nothing upright stands in the way of who comes round the fire)
  const high = y + .7, ledge: Curve = { closed: false, points: C.part(lip, 0, 7.4).points.map(p => [p[0], Math.min(p[1] - .03, high), p[2]] as Point) };
  z.block('West block', { top: 'basalt', side: 'lava-stone' }, C.plot([-28.6, y + .05, 89], ledge, [-35.4, high, 96.8], [-38.9, high, 93], [-38.9, high, 85.8], [-31.6, high, 88.07]), Y.landing - 3, { spacing: 2.4 });
  // (up the climb the lava runs down its side; to the road it says where one is going)
  hang(z, 'Lava mural', 'mural-lava', [-35.2, high - .05 - 2.5, 86.95], 17.3, { wide: 7.2, tall: 2.5 }); hang(z, 'Start sign', 'sign-start', [-38.9, y - 1.3, 88.3], 270, { wide: 4.4, tall: 1.1, lift: .05 });
  guardian(z, 'Watcher', [-31.4, y + .7, 90.3, 50], { kind: 'fire', height: 5.4 }); flagPole(z, 'West flag', [-34.4, y + .7, 91.2, 60], 'flag-rays'); bench(z, 'View bench', [-36.9, y + .7, 89.1, 290]);
}

/** The start gate stands over the tongue, eight metres past the brink: from his place one reads it against the sky, the island lies
 * under its beam, and one drops in through it. */
function gate(site: Site): void {
  const z = site.plan.zone('Start gate'), [x, y, q] = [-12.7, 21.6, 69.6];
  for (const [k, base] of [[-1, 17], [1, 15]] as const) z.box('Gate pier', { top: 'basalt', side: 'stone' }, [x + k * 6.98, q], [2.3, 3], y + .02, base);
  startArch(z, 'Start gate', [x, y, q, 180], { wide: 12, clear: 4.4, fire: false });
}

/** THE HEARTH: under the first of the lava falls a clam to turn in, a stage with a fire on it behind; along the cliff the ORGAN, columns
 * of basalt as lava leaves them when it cools, tallest beside the falls, and at their feet a ledge that leads along the shore. */
function hearth(site: Site): void {
  const z = site.plan.zone('Hearth stage'), top = 2.2, [cx, cz, r] = [-24.4, 47.6, 6.2];
  const lip = C.circle(cx, cz, r, { y: top, from: 155, to: 26, step: 1.1 }), cliff = C.offset(inner(), 1.2, 'right'), E = lip.points[lip.points.length - 1];
  P.ramp(z, 'Clam', { ...LAVA }, lip, { down: 'left', to: 0, foot: 2, side: 'lava-stone', coping: false }); z.coping(C.part(lip, 0, C.lengthOf(lip) - 1.5), 'left');
  z.ground('Clam floor', 'plaza', C.plot([-30, 0, 51.5], [-19, 0, 49], C.lift(C.reverse({ closed: false, points: lip.points.filter(([x, , q]) => q > 51.5 - (x + 30) * .227 + .06) }), 0)), [], { spacing: 3 });
  // (the stage begins a finger behind the clam's lip, under the coping, or their sides would lie in one plane)
  const deck = C.plot(C.circle(cx, cz, r + .05, { y: top, from: 155, to: 26, step: 1.1 }), [E[0], top, 58.6], [-24.4, top, 61.4], C.lift(C.offset(C.slice(inner(), [-25.6, 63], [-33.4, 55.4]), .9, 'right'), top), [-32.6, top, 51.6]);
  // (it has no front: that would stand a hand behind the clam's lip and stop whoever rides up it)
  z.ground('Stage', 'basalt', deck, [], { spacing: 4 }); z.face('Stage', 'lava-stone', C.curve([...deck.points.slice(lip.points.length - 1), deck.points[0]]), -.3, 'left'); site.keep(level(deck, top), { slope: 2.6, ledge: .2 }); site.keep(level(C.plot([-30.6, 0, 48.6], [-18.6, 0, 48.6], C.reverse(lip)), -.2), { slope: 2, ledge: .1 });
  // the basin the fall comes down in, a fire, and seats of short columns round it
  const b: XZ = [-28.7, 56.2]; z.turned('Basin', 'lava-stone', b, [[1.7, 0], [1.75, .7], [1.25, .7], [1.2, .4]], { y: top, sides: 8, crease: 10 }); z.turned('Basin glow', 'lava-hot', b, [[1.3, 0], [0, .02]], { y: top + .5, sides: 8, solid: false, shadow: false });
  const f: XZ = [-23, 57]; z.turned('Hearth fire', 'cinder-dark', f, [[.95, 0], [1, .45], [.7, .45], [.6, .3]], { y: top, sides: 7, crease: 10 }); flames(z, [f[0], top + .3, f[1]], .95);
  const pipes: Pipe[] = [[-25.6, 57.6, .62, top + .55, top], [-24.4, 59.2, .7, top + .7, top], [-20.8, 57.4, .6, top + .6, top], [-19.9, 58.7, .86, 6.6, top - .2], [-21.4, 59.4, .95, 8.8, top - .2], [-22.95, 60.15, .95, 7.4, top - .2], [-24.45, 60.9, .95, 5.6, top - .2], [-26.3, 61, 1.15, 7.6, top - .2]];
  // the organ
  const falls = [12, 21, 39], rand = seeded(5), stand = (m: number, out: number, wide: number, high: (y: number) => number, base = 0): void => { const p = C.pointAt(cliff, m), q = C.pointAt(cliff, m + .5), l = Math.hypot(q[0] - p[0], q[2] - p[2]); pipes.push([p[0] - (q[2] - p[2]) / l * out, p[2] + (q[0] - p[0]) / l * out, wide, high(p[1]), base]); };
  const near = (m: number): number => Math.min(...falls.map(v => Math.abs(v - m)));
  for (let m = 5.22; m < 36.6; m += 1.62) if (near(m) > 1.75) stand(m, .15 + .5 * rand(), .98, y => y * (.93 - .075 * near(m)) * (.92 + .16 * rand()), m < 14 ? top - .2 : 0);
  const tall = pipes.length;
  for (let m = 14.3; m < 19.4; m += 1.55) stand(m, 1.85, .9, y => y * (.36 - .05 * near(m)) * (.85 + .3 * rand()));
  for (let m = 15.2; m < 19; m += 1.45) stand(m, 3.2, .84, () => 1.3 + .7 * rand()); for (let m = 16.4; m < 19; m += 1.4) stand(m, 4.4, .78, () => .5 + .45 * rand());
  for (const k of [0, 1, 2]) columns(z, `Organ ${'abc'[k]}`, pipes.filter((_, i) => i % 3 === k));
  // (between its pipes one sees the fire behind them)
  for (let i = 3; i < tall; i++) {
    const [x, q, r, h, base] = pipes[i], [u, v, r2, h2] = pipes[i + 1], d = Math.hypot(u - x, v - q); if (d > 2.4 || i + 1 >= tall) continue;
    const side: XZ = [(u - x) / d, (v - q) / d], out: XZ = [-side[1], side[0]], deep = Math.sqrt(Math.max(.01, (Math.min(r, r2) * .93) ** 2 - d * d / 4)) + .1, up = Math.min(h, h2) - .35, at = (k: number, y: number): Point => [(x + u) / 2 + side[0] * k + out[0] * deep, y, (q + v) / 2 + side[1] * k + out[1] * deep];
    z.quad('Organ fire', 'lava-glow', [at(-.3, base), at(.3, base), at(.2, up), at(-.2, up)], { solid: false, shadow: false });
  }
  P.ledge(z, 'Shore ledge', DARK, C.straight([-35.4, .5, 49.7], [-46, .5, 49.7], 4), { width: 1, base: 0, edges: 'right' });
  // (what the falls bring runs on over the ground into the lagoon)
  for (const way of [[[-37.1, 49.6], [-37.8, 46.6], [-37, 44.2], [-37.6, 41.9]]] as const) for (const [paint, wide, up] of [['ember', 1.5, .03], ['lava-glow', .7, .05]] as const) z.loft('Runnel', paint, C.spline(way.map(([x, q]) => [x, q, up + (x < -50 ? .5 : 0)] as [number, number, number]), { step: 1.2 }), t => { const w = wide / 2 * (1 - .3 * Math.sin(t * 9)); return [[w, 0], [-w, 0]]; }, { closed: false, solid: false, shadow: false });
  z.palm([-33.5, 0, 50.9], 12);
}

/** The lip of the snake's inner wall (as fire.ts builds it), and of its outer. */
const lipOf = (side: 'left' | 'right', high: (q: number) => number): Curve => { const s = C.distances(SNAKE), long = s[s.length - 1]; return { closed: false, points: C.offset(SNAKE, JOIN.half, side).points.map((p, i) => [p[0], SNAKE.points[i][1] + high(s[i] / long), p[2]] as Point) }; };
const inner = (): Curve => lipOf('right', SNAKE_WALLS.inner), outer = (): Curve => lipOf('left', SNAKE_WALLS.outer);

/** On THE HIGH ROAD: a wall to ride on the outside of its bend, and where it runs beside the snake a bank that throws him over into it. */
function highRoad(site: Site): void {
  const z = site.plan.zone('High road dressing'), s = (c: Curve, x: number, q: number): number => C.reach(c, x, q).s;
  // THE HIGH WALL grows out of the parapet: first its foot, then its height, and goes back into it in the same way (a hand before its
  // side and a finger over its top, or they would lie in one plane)
  const edge = C.offset(WEST_ROAD, 2.88, 'right'), base = C.part(edge, s(edge, -95.4, 60), s(edge, -64, 88)), long = C.lengthOf(base), run = C.distances(base), ends = (i: number, from: number, to: number): number => C.ramp(Math.min(run[i], long - run[i]), from, to), rise = base.points.map((_, i) => .54 + 2.06 * ends(i, 2.6, 8));
  const lip = C.offset(base, (_, __, i = 0) => 1.17 * ends(i, 2.6, 8), 'right'), top = C.lift(lip, (_, __, i) => base.points[i][1] + rise[i]);
  P.ramp(z, 'High wall', { ...LAVA }, top, { down: 'left', to: (_t, _p, i) => base.points[i][1], foot: (_t, _p, i) => .06 + 1.5 * ends(i, 0, 2.6) + 1.04 * ends(i, 2.6, 8), deck: .6, deckPaint: 'basalt', side: 'stone', base: (_t, _p, i) => base.points[i][1] - .9, inset: 5.3 });
  z.loft('High wall foot', 'stone', C.raise(C.part(C.offset(WEST_ROAD, 3.7, 'right'), s(C.offset(WEST_ROAD, 3.7, 'right'), -95.6, 63), s(C.offset(WEST_ROAD, 3.7, 'right'), -67, 87.6)), -.9), t => { const w = .95 * C.ramp(t, 0, .12) * (1 - C.ramp(t, .88, 1)) + .02; return [[w, 0], [-.1, 0], [-.1, -.9 * w]]; }, { crease: 10 });
  // THE CHANNEL, over against it: a bank on the road that goes on as a deck over the parapet, and a table from there to the snake's outer
  // lip. The wall throws one back over the road, across and down the snake; whoever flies out of the snake lands on it and rolls off.
  // (it lies so far over the parapet and over the snake's rim that no wheel feels their upright sides)
  const line = C.part(WEST_ROAD, s(WEST_ROAD, -94.3, 51), s(WEST_ROAD, -81.4, 76.6)), n = line.points.length - 1, sides = C.sideways(line, 'left'), high = .82, swell = (i: number): number => .03 + (high - .03) * C.ramp(i / n, 0, .08) * (1 - C.ramp(i / n, .92, 1));
  const along = (out: (i: number) => number, up: (i: number) => number, from = 0, to = n): Curve => ({ closed: false, points: line.points.slice(from, to + 1).map((p, k) => { const i = k + from; return [p[0] + sides[i][0] * out(i), p[1] + up(i), p[2] + sides[i][1] * out(i)] as Point; }) });
  const deck = (a: Curve, b: Curve): void => z.ground('Channel', 'ember', C.plot(a, C.reverse(b)), [], { spacing: 3 }), brow = along(() => 2.3, swell);
  deck(along(i => 2.29 - 1.86 * (swell(i) - .03) / (high - .03), () => .03), brow); deck(brow, along(() => 3.04, swell));
  const [i0, i1] = [Math.round(n * .08), Math.round(n * .92)], over = along(() => 3.04, () => high, i0, i1), near = along(() => 3.72, () => high, i0, i1), beside = (out: number, up: (k: number) => number): Curve => { const c = C.offset(outer(), out, 'left'); return { closed: false, points: near.points.map((p, k) => { const q = C.pointAt(c, C.reach(c, p[0], p[2]).s); return [q[0], q[1] + up(k / (i1 - i0)), q[2]] as Point; }) }; };
  const ridge = beside(1.22, () => .35), lap = beside(.16, () => .04); deck(over, near); deck(near, ridge); deck(ridge, lap);
  // (its sides are only seen: a wheel that leaves it would feel their upper edge)
  for (const [k, side] of [[0, 'left'], [near.points.length - 1, 'right']] as const) for (const [a, b, low] of [[over, near, .4], [near, ridge, 2.6], [ridge, lap, .5]] as const) z.face('Channel side', 'lava-stone', C.straight(a.points[k], b.points[k], 9), (_, p) => p[1] - low, side, { solid: false });
  // (below it, where the road and the snake run side by side, rock fills the slot between them, a step under both)
  const inside = C.offset(WEST_ROAD, 3.5, 'left'), slot = C.part(inside, s(inside, -90.9, 43), s(inside, -90.7, 54.5)), rim = C.offset(outer(), 1, 'left');
  z.ground('Slot', 'cinder', C.plot(C.lift(slot, (_, p) => p[1] - .35), C.reverse({ closed: false, points: slot.points.map(p => { const q = C.pointAt(rim, C.reach(rim, p[0], p[2]).s); return [q[0], Math.min(q[1], p[1]) - .35, q[2]] as Point; }) })), [], { spacing: 4, rock: true });
  const upper = C.part(inside, s(inside, -82.4, 75.4), s(inside, -62.4, 81.4));
  z.ground('Slot', 'cinder', C.plot(C.raise(upper, -.35), [-61, 13.6, 79.3], [-59, 13.8, 76.7], [-56, 14.1, 75.1], [-52, 14.6, 73.6], [-49, 15.2, 72.2], [-46, 16.7, 71.2], [-43.6, 18.1, 71.1], [-41.5, 19, 71.9], [-39.4, 19.3, 73.4], C.raise(C.part(rim, s(rim, -38.5, 71.5), s(rim, -82, 68)), -.35)), [], { spacing: 4, rock: true });
  // torches along the parapet on the snake's side, and a bench where one sees it all
  for (const m of [30, 70, 87, 104]) { const p = C.pointAt(C.offset(WEST_ROAD, 4.1, 'left'), m); z.box('Torch foot', { top: 'stone-pale', side: 'stone' }, [p[0], p[2]], [.7, .7], p[1] + .3, p[1] - 1.2); torch(z, [p[0], p[1] + .3, p[2]], 2.6); }
}

// ---- small things --------------------------------------------------------------------------------------------------

const seeded = (seed: number) => (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
type Pipe = [x: number, z: number, r: number, top: number, base: number];
/** Six-sided columns of basalt. */
function columns(z: Zone, name: string, at: readonly Pipe[]): void {
  const body = surface(), cap = surface();
  at.forEach(([x, q, r, h, base], n) => {
    const turn = n * .37, c = (k: number): XZ => [x + Math.cos(turn + k * Math.PI / 3) * r, q + Math.sin(turn + k * Math.PI / 3) * r], first = cap.positions.length / 3;
    for (let k = 0; k < 6; k++) { const a = c(k), b = c(k + 1), m = turn + (k + .5) * Math.PI / 3, nx = Math.cos(m), nz = Math.sin(m); if (nz > .72) continue; const i = body.positions.length / 3; body.positions.push(a[0], base - .3, a[1], b[0], base - .3, b[1], b[0], h, b[1], a[0], h, a[1]); for (let j = 0; j < 4; j++) body.normals.push(nx, 0, nz); body.uvs.push(0, 0, r, 0, r, h, 0, h); body.indices.push(i, i + 2, i + 1, i, i + 3, i + 2); }
    for (let k = 0; k < 6; k++) { const a = c(k); cap.positions.push(a[0], h, a[1]); cap.normals.push(0, 1, 0); cap.uvs.push(a[0], a[1]); }
    for (let k = 1; k < 5; k++) cap.indices.push(first, first + k + 1, first + k);
  });
  z.put(name, 'rock', body); z.put(name, 'basalt', cap);
}
/** A fire: a tall yellow tongue, and low red ones round it. */
function flames(z: Zone, [x, y, q]: Point, s: number): void {
  const tongue = (paint: string, dx: number, dq: number, wide: number, tall: number, sides: number): void => z.turned('Flame', paint, [x + dx * s, q + dq * s], ([[.7, 0], [1, .22], [.62, .56], [.001, 1]] as const).map(([r, h]) => [r * wide * s, h * tall * s] as const), { y, sides, crease: 40, solid: false, shadow: false });
  tongue('flame', 0, 0, .5, 1.9, 6); tongue('lava-glow', .36, -.2, .34, 1, 4); tongue('lava-glow', -.38, -.14, .36, 1.2, 4); tongue('lava-glow', .04, .4, .34, .9, 4);
}
function torch(z: Zone, [x, y, q]: Point, tall: number): void {
  z.turned('Torch', 'timber', [x, q], [[.12, 0], [.09, tall]], { y, sides: 5 }); z.turned('Torch bowl', 'dark', [x, q], [[.12, 0], [.36, .4], [.28, .4]], { y: y + tall - .1, sides: 6 }); flames(z, [x, y + tall + .22, q], .52);
}
/** The horn that calls the next rider: long, bent up at its mouth, laid over a forked post. */
function horn(z: Zone, [x, y, q]: Point, faces: number): void {
  const a = faces / 57.3, [dx, dq] = [Math.sin(a), -Math.cos(a)], on = (u: number, h: number): Point => [x + dx * u, y + h, q + dq * u];
  z.tube('Horn', 'cream', C.spline([[-1.5, 1.35], [-.6, 1.42], [.4, 1.52], [1.2, 1.8], [1.75, 2.4]].map(([u, h]) => { const p = on(u, h); return [p[0], p[2], p[1]] as [number, number, number]; }), { step: .5 }), t => .07 + .1 * t + .42 * t ** 4, { sides: 7 });
  z.tube('Horn band', 'coral', C.curve([on(.2, 1.5), on(.5, 1.55)]), .24, { sides: 7, solid: false }); for (const u of [-.7, .7]) z.tube('Horn post', 'timber', C.curve([on(u, -.1), on(u, u < 0 ? 1.32 : 1.42)]), .11, { sides: 5 });
}
