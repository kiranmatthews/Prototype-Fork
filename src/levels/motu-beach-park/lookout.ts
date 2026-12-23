import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { surface } from '../../parkKit/surfaces';
import { GATE, JOIN, CHANNEL, CHANNEL_WALLS, WEST_ROAD, Y, type XZ } from './lines';
import { bench } from './props/beach';
import { body, clock, flag, gantry, lamp } from './props/town';
import { DARK, level, type Site } from './site';

// THE LOOKOUT and what belongs to the hill. One idea is said three times: a round, and a wall to ride about it. Big, the banked wall round
// the town's reservoir, behind the place he starts from; long, the High Wall on the outside of the high road's bend; small, the band
// shell on the shore. (The ground of all of them is channels.ts, the hill they are cut into hill.ts.)

/** The reservoir: its middle and how far its edge is from it. */
const POOL = [-12.6, 92.4, 7.3] as const;
const WALL = { paint: 'concrete', bands: [[.6, 'tile']] } as const;

export function lookout(site: Site): void {
  reservoir(site); gate(site); bandShell(site); handle(site); highRoad(site);
}

/** THE RESERVOIR: still water in a round of dark stone, and about it a banked wall in a horseshoe. Its lip rises out of the lookout in the
 * west, runs along the hill's foot and comes down where the flume begins, so that one turn round the water throws him down the flume. */
function reservoir(site: Site): void {
  const z = site.plan.zone('Reservoir'), y = Y.rim;
  const lip = C.flow([[-29, 89.6, y + .25], [-30.6, 92.6, y + 1.6], [-31.6, 97, y + 3], [-29.8, 102.6, y + 4], [-25.2, 107.2, y + 4.5], [-18.8, 109.6, y + 4.6], [-12, 110, y + 4.6], [-4.6, 108.4, y + 4.5], [1.6, 104.6, y + 4], [6.6, 100.4, y + 3.2], [12, 97.2, y + 2.6], [17.4, 95.4, y + 2.5], [21.4, 93.6, y + 1.2], [23.9, 92.1, y + .15]], { most: 2.4 }), long = C.lengthOf(lip), at = (x: number, q: number): number => C.reach(lip, x, q).s / long;
  const wall = z.walls('Reservoir wall', { ...WALL }, lip, { down: 'left', to: y, foot: (_, p) => Math.max(.7, (p[1] - y) * .92), vert: true }); z.coping(C.part(lip, long * .07, long * .92), 'left');
  // the deck behind it, and where it widens in the east the shelf where one waits for one's turn
  const [s0, s1] = [at(4.6, 102), at(18.6, 95)], shelf = (t: number): number => 3.6 * C.ramp(t, s0 - .02, s0 + .05) * (1 - C.ramp(t, s1 - .04, s1 + .03)), deep = (less: number) => (t: number): number => (2.5 + shelf(t)) * C.ramp(t, .02, .2) * (1 - .55 * C.ramp(t, .9, 1)) + .3 - less;
  const brink = C.offset(lip, deep(0), 'right'); z.ground('Reservoir deck', 'granite', C.plot(lip, C.reverse(brink)), [], { spacing: 4 }); z.face('Reservoir deck', 'concrete-dark', brink, (_, p) => p[1] - 3, 'right');
  site.keep(C.plot(lip, C.reverse(C.offset(lip, deep(.5), 'right'))), { under: .5, slope: 2.3, ledge: .1 });

  // its floor: a round of dark stone about the water, that lies a finger over the lookout's own and runs out to the flume
  const [lx, lz, lr] = POOL, shore = C.circle(lx, lz, lr, { y: y + .02, step: 1.7 }), round = (a: number): [number, number] => [lx + Math.cos(a / 57.3) * 10.9, lz + Math.sin(a / 57.3) * 10.9];
  const verge = C.flow([[-28.6, 89], [-25.7, 88.6], round(205), round(230), round(250), round(270), round(290), round(310), round(330), round(346), [.8, 91.1], [6, 91.6], [14, 91.5], [23.6, 91.9]], { y: y + .02, most: 1.7 });
  z.ground('Reservoir floor', 'granite-dark', C.plot(...verge.points.slice(0, -1), C.reverse(C.lift(wall.foot, y + .02)), [-29.05, y + .02, 89.6]), [shore], { spacing: 4 }); site.keep(level(C.plot(verge, C.reverse(lip)), y), { ledge: .3, slope: 5 });

  // THE WATER: its edge, the water a step under it, and an island with three palms in its middle
  const low = y - .9; z.turned('Reservoir edge', 'stone-pale', [lx, lz], [[lr, .02], [lr - .06, -1.6]], { y, sides: shore.points.length });
  z.turned('Reservoir water', 'water', [lx, lz], [[lr, 0], [0, .01]], { y: low, sides: 20, solid: false, shadow: false });
  z.turned('Island', 'stone-pale', [lx, lz], [[2.5, -.6], [2.5, .55], [2.1, .55], [2.1, .35]], { y: low, sides: 18, crease: 40 }); z.turned('Island', 'grass', [lx, lz], [[2.12, .36], [0, .62]], { y: low, sides: 18, shadow: false });
  for (const [dx, dz, tall, turn] of [[-.7, .5, 9.5, 200], [.9, .3, 7.6, 20], [.1, -.9, 11.4, 110]] as const) z.palm([lx + dx, low + .4, lz + dz], tall, turn); z.plant('broadleaf', [lx - .6, low + .5, lz - .7], .8); z.plant('fern', [lx + .9, low + .5, lz + 1], .9); z.plant('flowers', [lx - 1.1, low + .5, lz + .9], 1);
  // (whoever falls in is brought back)
  const n = 12; z.add({ t: 'mesh', p: [lx, low - .15, lz], nm: 'Reservoir bed', paint: 'water', tex: 'solid', vertices: [0, 0, 0, ...Array.from({ length: n }, (_, k) => [Math.cos(k / n * Math.PI * 2) * (lr + .1), 0, Math.sin(k / n * Math.PI * 2) * (lr + .1)]).flat()], indices: Array.from({ length: n }, (_, k) => [0, (k + 1) % n + 1, k + 1]).flat(), invisible: true, outOfBounds: true, castShadow: false, edgeGrinding: false });
  P.ledge(z, 'Reservoir ring', DARK, C.circle(lx, lz, lr + .45, { y: y + .5, step: 1.5 }), { width: .8, base: y, edges: 'left' });

  // THE SHELF: seats, the clock, two flags
  const back = C.offset(lip, t => deep(.9)(t), 'right'), stand = (k: number): Point => C.pointAt(back, C.lengthOf(back) * C.lerp(s0, s1, k)), towards = ([x, , q]: Point): number => Math.atan2(lx - x, q - lz) * 57.3;
  for (const k of [.36, .62]) { const p = stand(k); bench(z, 'Bench', [...p, towards(p)]); }
  const h = stand(.88), f = stand(.12), c = stand(.49); clock(z, 'Lookout clock', [...c, towards(c)]); flag(z, 'Shelf flag', [...h, towards(h)], 'flag-white'); flag(z, 'Shelf flag', [...f, towards(f)], 'flag-white');
  // THE ROAD'S END: the gate's bank goes on round the corner, so that the high road runs straight up onto the rim and into the ring
  // (it begins on the gate's own bank and lies a hand's breadth over the upright side in which that one ends, or a wheel would feel it)
  const g = GATE.points, from = g.length - 3, over = [.03, .05, .09, .08, .07, .06, .05, .04], turn: Curve = { closed: false, points: [...g.slice(from), ...[.2, .42, .64, .82, 1].map(t => [C.lerp(-27, -28.6, t) + .03, y, C.lerp(83.4, 89, t)] as Point)].map((p, i) => [p[0], y + over[i], p[2]] as Point) }, soft = (a: number, b: number) => (_t: number, _p: Point, i: number): number => C.lerp(a, b, C.ramp(i, 2, 5));
  z.wall('West gate', 'concrete-mid', turn, { down: 'right', to: (_t, _p, i) => Y.landing + C.lerp(over[i] * .8, .022, C.ramp(i, 2, 4)), steepest: soft(30, 22), crown: soft(3, 9), foot: soft(5, 6) }); z.face('West gate lip', 'concrete-mid', turn, y - .06, 'left', { solid: false, shadow: false });
  z.ground('Road end', 'granite', C.lift(C.plot([-38.5, 0, 79.7], [-37, 0, 79.9], [-37.4, 0, 84.4], [-37.6, 0, 84.4]), Y.landing + .012)); z.face('Road end', 'concrete-dark', C.straight([-38.5, Y.landing + .012, 79.7], [-37, Y.landing + .012, 79.9], 9), Y.landing - 1.6, 'right');
  // (at its other end, beside the gate's pier, it ends in a cheek to grind down on, and behind that a planted bank closes the corner, high
  // enough that a wheel rolls back over the cheek)
  P.ledge(z, 'Gate cheek', DARK, C.curve([[-19.6, y + .18, 74.36], [-19.9, y + .2, 74.12], [-20.41, y + .2, 73.72], [-20.98, y - .08, 73.28], [-22.42, y - 1.14, 72.15], [-23.86, y - 2.19, 71.02], [-24.33, y - 2.5, 70.66], [-25.32, y - 2.96, 69.88], [-26.3, y - 3.08, 69.12]]), { width: .8, base: (_, p) => p[1] - 1.5 });
  z.ground('Gate bank', 'grass', C.plot([-25.8, Y.landing - .03, 69.4], [-24.3, Y.landing + .52, 70.6], [-22.4, y - 1.32, 72.1], [-20.9, y - .26, 73.3], [-19.5, y - .04, 74.3], [-19.42, y - 1.7, 71.1], [-20.83, y - 2.4, 71.1], [-20.83, Y.landing - .03, 69.9]), [], { spacing: 2.4, rock: true });
  // (north of the landing it falls, a little under the spillway's rim, to a wall behind the band shell: no gorge between the two channels)
  const cliff: Point[] = [[-25.9, 14.6, 62.4], [-24.4, 14, 61.15], [-18.95, 11.8, 58.45]];
  z.ground('Gate bank', 'grass', C.plot(...[...cliff].reverse(), [-24.7, 15.6, 63.4], [-24, 16.6, 64.5], [-23.4, 17.6, 65.5], [-23.3, Y.landing - .06, 66.3], [-24.1, Y.landing - .06, 67.2], [-22.3, Y.landing - .06, 69.3], [-20.7, Y.landing - .06, 70.1], [-20.83, 18.6, 68.1], [-19, 18.6, 68.1], [-19, 18, 66], [-19, 15, 62.5]), [], { spacing: 3, rock: true });
  z.face('Gate bank', 'concrete-dark', { closed: false, points: cliff }, 0, 'left', { rock: true });
  // (and over in the east a floor for the corner between the flume and the terrace under it)
  z.ground('Terrace corner', 'granite', C.plot([28.5, Y.first - .015, 79.1], [30, Y.first - .015, 83.7], [25.6, Y.first - .015, 82.4], [26.4, Y.first - .015, 80.9]), [], { spacing: 9 });
  // and beside it, on the block that closes it against the hill, the place to look out from
  // (its top rises from the lookout and from the ring's lip, so that nothing upright stands in the way of who comes round the water)
  const high = y + .7, ledge: Curve = { closed: false, points: C.part(lip, 0, 7.4).points.map(p => [p[0], Math.min(p[1] - .03, high), p[2]] as Point) };
  z.block('West block', { top: 'granite', side: 'concrete-dark' }, C.plot([-28.6, y + .05, 89], ledge, [-35.4, high, 96.8], [-38.9, high, 93], [-38.9, high, 85.8], [-31.6, high, 88.07]), Y.landing - 3, { spacing: 2.4 });
  bench(z, 'View bench', [-36.9, y + .7, 89.1, 290]); bench(z, 'View bench', [-34, y + .7, 90.4, 320]); flag(z, 'West flag', [-31.4, y + .7, 90.9, 60], 'flag-white');
}

/** The start gantry stands over the spillway, eight metres past the brink: from his place one reads it against the sky, the town lies
 * under its beam, and one drops in through it. */
function gate(site: Site): void {
  const z = site.plan.zone('Start gantry'), [x, y, q] = [-12.7, 21.6, 69.6];
  for (const [k, base] of [[-1, 17], [1, 15]] as const) z.box('Gantry pier', { top: 'granite', side: 'concrete-dark' }, [x + k * 6.5, q], [1.7, 3], y + .02, base);
  gantry(z, 'Start gantry', [x, y, q, 180], { wide: 12.4, clear: 4.6 });
}

/** THE BAND SHELL: a round bank to turn in, open to the shore, with a stage behind its lip; along the wall behind that stand THE FINS, slabs
 * of concrete that hold the hill, tallest beside the stage, and at their feet a ledge leads along the shore. */
function bandShell(site: Site): void {
  const z = site.plan.zone('Band shell'), top = 2.2, [cx, cz, r] = [-24.4, 47.6, 6.2];
  const lip = C.circle(cx, cz, r, { y: top, from: 155, to: 26, step: 1.1 }), cliff = C.offset(inner(), 1.2, 'right'), E = lip.points[lip.points.length - 1];
  P.ramp(z, 'Band shell', { ...WALL }, lip, { down: 'left', to: 0, foot: 2, side: 'concrete-dark', coping: false }); z.coping(C.part(lip, 0, C.lengthOf(lip) - 1.5), 'left');
  z.ground('Band shell floor', 'plaza', C.plot([-30, 0, 51.5], [-19, 0, 49], C.lift(C.reverse({ closed: false, points: lip.points.filter(([x, , q]) => q > 51.5 - (x + 30) * .227 + .06) }), 0)), [], { spacing: 3 });
  // (the stage begins a finger behind the shell's lip, under the coping, or their sides would lie in one plane)
  const deck = C.plot(C.circle(cx, cz, r + .05, { y: top, from: 155, to: 26, step: 1.1 }), [E[0], top, 58.6], [-24.4, top, 61.4], C.lift(C.offset(C.slice(inner(), [-25.6, 63], [-33.4, 55.4]), .9, 'right'), top), [-32.6, top, 51.6]);
  // (it has no front: that would stand a hand behind the shell's lip and stop whoever rides up it)
  z.ground('Stage', 'granite', deck, [], { spacing: 4 }); z.face('Stage', 'concrete-dark', C.curve([...deck.points.slice(lip.points.length - 1), deck.points[0]]), -.3, 'left'); site.keep(level(deck, top), { slope: 2.6, ledge: .2 }); site.keep(level(C.plot([-30.6, 0, 48.6], [-18.6, 0, 48.6], C.reverse(lip)), -.2), { slope: 2, ledge: .1 });
  // the fins: [where, how thick, how high, its foot, which way it stands out from the wall]
  const fins: Fin[] = [], stand = (m: number, out: number, high: (y: number) => number, base = 0): void => { const p = C.pointAt(cliff, m), q = C.pointAt(cliff, m + .5), l = Math.hypot(q[0] - p[0], q[2] - p[2]), way: XZ = [-(q[2] - p[2]) / l, (q[0] - p[0]) / l]; fins.push([p[0] + way[0] * out, p[2] + way[1] * out, high(p[1]), base, way]); };
  for (let m = 5.22; m < 36.6; m += 1.62) stand(m, .5, y => y * .86, m < 14 ? top - .2 : 0);
  for (const [x, q, high, turn] of [[-19.9, 58.7, 6.6, 200], [-21.4, 59.4, 8.2, 203], [-22.95, 60.15, 8.8, 206], [-24.45, 60.9, 8.4, 209], [-26.3, 61, 7.6, 212]] as const) fins.push([x, q, high, top - .2, [Math.sin(turn / 57.3), -Math.cos(turn / 57.3)]]);
  const slabs = surface();
  for (const [x, q, high, base, [u, v]] of fins) { const at = (a: number, o: number, y: number): Point => [x - v * a + u * o, y, q + u * a + v * o], w = .17, d = .62; body(slabs, [...[[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, o]) => at(a, o, base - .3)), ...[[-w, -d], [w, -d], [w, d * .5], [-w, d * .5]].map(([a, o]) => at(a, o, high))], [0, 1, 2, 3, 4]); }
  z.put('Fins', 'concrete', slabs);
  P.ledge(z, 'Shore ledge', DARK, C.straight([-35.4, .5, 49.7], [-46, .5, 49.7], 4), { width: 1, base: 0, edges: 'right' });
  z.palm([-33.5, 0, 50.9], 12);
  // (on the spillway's other side the terraces' bed fills the corner between them)
  z.block('Corner bed', { top: 'grass', side: 'stone-pale' }, C.plot([-.4, .39, 46.2], [.84, .39, 46.25], [-.05, .39, 49.1], [-.3, .39, 49.7], [-1.2, .39, 50], [-1.1, .39, 49]), -.6);
  z.plant('broadleaf', [.3, .34, 48.6], .8, 40); z.plant('fern', [-.1, .36, 47], .55, 110); z.plant('flowers', [.9, .4, 47.6], .8);
}

/** THE HANDLE of the Round Pool: one bar that sets out low along the shore, goes over the Round Pool in a single bow, and past the ridge's point
 * comes down over the baths. So there is an upper way beside the one round the turtle, both ways: from the band shell one comes down into it
 * with the clock, and who comes against the clock hops up to its end (it is two and a half metres over the bed: a hand higher, and the
 * point's own coping would take him). */
function handle(site: Site): void {
  const z = site.plan.zone('Handle'), line = C.thinned(C.spline([[-37.4, 45, .62], [-42.6, 45, .62], [-47.6, 45, .7], [-53.4, 44.1, 1.5], [-58.8, 41.6, 2.04], [-63.1, 37.6, 1.96], [-66.1, 32.5, 1.26], [-67.4, 28.7, .38], [-67.7, 25.8, -.62]], { step: 2.1 }), .02);
  const bar = (c: Curve, r: number, sides: number): void => z.tube('Handle', 'rail-coral', c, r, { sides, solid: false });
  // (its end on the shore is turned down to the ground)
  z.rail(line, { bare: true, name: 'Handle' }); bar(C.join(C.curve([[-36.9, .02, 45], [-37, .42, 45]]), line), .1, 6);
  for (const [m, wide] of [[1.8, .42], [6.8, .42], [12.8, .58], [C.lengthOf(line) - 4.9, .5]] as const) {
    const [a, b] = [C.pointAt(line, m), C.pointAt(line, m + .3)], l = Math.hypot(b[0] - a[0], b[2] - a[2]), foot = (k: number): Point => [a[0] - (b[2] - a[2]) / l * k, .02, a[2] + (b[0] - a[0]) / l * k];
    bar(C.curve([foot(-wide), [a[0], a[1] - .06, a[2]], foot(wide)]), .07, 4);
  }
}

/** The lip of the channel's inner wall (as channels.ts builds it), and of its outer. */
const lipOf = (side: 'left' | 'right', high: (q: number) => number): Curve => { const s = C.distances(CHANNEL), long = s[s.length - 1]; return { closed: false, points: C.offset(CHANNEL, JOIN.half, side).points.map((p, i) => [p[0], CHANNEL.points[i][1] + high(s[i] / long), p[2]] as Point) }; };
const inner = (): Curve => lipOf('right', CHANNEL_WALLS.inner), outer = (): Curve => lipOf('left', CHANNEL_WALLS.outer);

/** On THE HIGH ROAD: a wall to ride on the outside of its bend, and where it runs beside the channel a bank that throws him over into it. */
function highRoad(site: Site): void {
  const z = site.plan.zone('High road dressing'), s = (c: Curve, x: number, q: number): number => C.reach(c, x, q).s;
  // THE HIGH WALL grows out of the parapet: first its foot, then its height, and goes back into it in the same way (a hand before its
  // side and a finger over its top, or they would lie in one plane)
  const edge = C.offset(WEST_ROAD, 2.88, 'right'), base = C.part(edge, s(edge, -95.4, 60), s(edge, -64, 88)), long = C.lengthOf(base), run = C.distances(base), ends = (i: number, from: number, to: number): number => C.ramp(Math.min(run[i], long - run[i]), from, to), rise = base.points.map((_, i) => .54 + 2.06 * ends(i, 2.6, 8));
  const lip = C.offset(base, (_, __, i = 0) => 1.17 * ends(i, 2.6, 8), 'right'), top = C.lift(lip, (_, __, i) => base.points[i][1] + rise[i]);
  const { back } = P.ramp(z, 'High wall', { ...WALL }, top, { down: 'left', to: (_t, _p, i) => base.points[i][1], foot: (_t, _p, i) => .06 + 1.5 * ends(i, 0, 2.6) + 1.04 * ends(i, 2.6, 8), deck: .6, deckPaint: 'granite', side: 'stone', base: (_t, _p, i) => base.points[i][1] - .9, inset: 5.3 });
  // (one line to grind from the baths to the lookout: along the parapet, over the wall by the outer edge of its top, and on. If it ended where
  // the wall begins, he would be thrown against its rise, and from there into the sea. At its upper end it turns in over the road)
  const low = C.raise(C.offset(WEST_ROAD, 3, 'right'), .5), end = C.lengthOf(low) - 10;
  z.rail(C.join(C.part(low, 2.5, s(low, -95.4, 60) - 2), back, C.part(low, s(low, -64, 88) + 2, end - 2), C.curve([C.pointAt(C.raise(C.offset(WEST_ROAD, 2.4, 'right'), .5), end)])), { bare: true, name: 'Parapet' });
  z.loft('High wall foot', 'stone', C.raise(C.part(C.offset(WEST_ROAD, 3.7, 'right'), s(C.offset(WEST_ROAD, 3.7, 'right'), -95.6, 63), s(C.offset(WEST_ROAD, 3.7, 'right'), -67, 87.6)), -.9), t => { const w = .95 * C.ramp(t, 0, .12) * (1 - C.ramp(t, .88, 1)) + .02; return [[w, 0], [-.1, 0], [-.1, -.9 * w]]; }, { crease: 10 });
  // THE CHANNEL, over against it: a bank on the road that goes on as a deck over the parapet, and a table from there to the channel's outer
  // lip. The wall throws one back over the road, across and down the channel; whoever flies out of the channel lands on it and rolls off.
  // (it lies so far over the parapet and over the channel's rim that no wheel feels their upright sides)
  const line = C.part(WEST_ROAD, s(WEST_ROAD, -94.3, 51), s(WEST_ROAD, -81.4, 76.6)), n = line.points.length - 1, sides = C.sideways(line, 'left'), high = .82, swell = (i: number): number => .03 + (high - .03) * C.ramp(i / n, 0, .08) * (1 - C.ramp(i / n, .92, 1));
  const along = (out: (i: number) => number, up: (i: number) => number, from = 0, to = n): Curve => ({ closed: false, points: line.points.slice(from, to + 1).map((p, k) => { const i = k + from; return [p[0] + sides[i][0] * out(i), p[1] + up(i), p[2] + sides[i][1] * out(i)] as Point; }) });
  const deck = (a: Curve, b: Curve): void => z.ground('Channel', 'concrete-mid', C.plot(a, C.reverse(b)), [], { spacing: 3 }), brow = along(() => 2.3, swell);
  deck(along(i => 2.29 - 1.86 * (swell(i) - .03) / (high - .03), () => .03), brow); deck(brow, along(() => 3.04, swell));
  const [i0, i1] = [Math.round(n * .08), Math.round(n * .92)], over = along(() => 3.04, () => high, i0, i1), near = along(() => 3.72, () => high, i0, i1), beside = (out: number, up: (k: number) => number): Curve => { const c = C.offset(outer(), out, 'left'); return { closed: false, points: near.points.map((p, k) => { const q = C.pointAt(c, C.reach(c, p[0], p[2]).s); return [q[0], q[1] + up(k / (i1 - i0)), q[2]] as Point; }) }; };
  const ridge = beside(1.22, () => .35), lap = beside(.16, () => .04); deck(over, near); deck(near, ridge); deck(ridge, lap);
  // (its sides are only seen: a wheel that leaves it would feel their upper edge)
  for (const [k, side] of [[0, 'left'], [near.points.length - 1, 'right']] as const) for (const [a, b, low] of [[over, near, .4], [near, ridge, 2.6], [ridge, lap, .5]] as const) z.face('Channel side', 'concrete-dark', C.straight(a.points[k], b.points[k], 9), (_, p) => p[1] - low, side, { solid: false });
  // (below it, where the road and the storm channel run side by side, a planted bed fills the slot between them, a step under both)
  const inside = C.offset(WEST_ROAD, 3.5, 'left'), slot = C.part(inside, s(inside, -90.9, 43), s(inside, -90.7, 54.5)), rim = C.offset(outer(), 1, 'left');
  z.ground('Slot', 'grass', C.plot(C.lift(slot, (_, p) => p[1] - .35), C.reverse({ closed: false, points: slot.points.map(p => { const q = C.pointAt(rim, C.reach(rim, p[0], p[2]).s); return [q[0], Math.min(q[1], p[1]) - .35, q[2]] as Point; }) })), [], { spacing: 4, rock: true });
  // (above, where the two part, it widens into a bed that is gently crowned, up to the lookout's landing)
  const bed = C.plot(C.raise(C.part(inside, s(inside, -82.4, 75.4), 1e4), -.35), [-36.5, 19.08, 80.1], [-35.6, 19.08, 74.1], C.raise(C.part(rim, 0, s(rim, -82, 68)), -.35));
  const swelling = (x: number, q: number): number => { let sum = 0, all = 0, near = Infinity; for (const p of bed.points) { const d = Math.hypot(p[0] - x, p[2] - q), w = 1 / Math.max(.01, d ** 3); sum += w * p[1]; all += w; near = Math.min(near, d); } return sum / all + .9 * C.ramp(near, .5, 7); };
  z.ground('Planted bed', 'grass', bed, [], { spacing: 4, rock: true, relief: swelling }); site.keep(bed, { under: .9, ledge: .5, slope: 1.6 }); // (the hill goes on under it: from under the road's arches one would see in)
  // lamps along the parapet on the storm channel's side
  for (const m of [30, 70, 87, 104]) { const p = C.pointAt(C.offset(WEST_ROAD, 4.1, 'left'), m), q = C.pointAt(C.offset(WEST_ROAD, 4.1, 'left'), m + .4), turn = Math.atan2(q[0] - p[0], p[2] - q[2]) * 57.3 + 90; z.box('Lamp foot', { top: 'stone-pale', side: 'stone' }, [p[0], p[2]], [.7, .7], p[1] + .3, p[1] - 1.2); lamp(z, 'Road lamp', [p[0], p[1] + .3, p[2], turn], { height: 5 }); }
}
type Fin = [x: number, z: number, top: number, base: number, way: XZ];
