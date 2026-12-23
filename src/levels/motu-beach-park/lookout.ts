import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { surface } from '../../parkKit/surfaces';
import type { Stand } from '../../parkKit/plan';
import { stripe } from '../../parkKit/shore';
import { GARDEN_WALL } from './hill';
import { GATE, JOIN, CHANNEL, CHANNEL_WALLS, WEST_ROAD, Y, pro, type XZ } from './lines';
import { creeper } from './props/beach';
import { bannerFlag, bench, boardStand, peakTent, speakerMast, tableWithBottles } from './props/contest';
import { cafeTable, kiosk, pathLight, railing, treePit } from './props/street';
import { body, box, framed, gantry, type Place } from './props/town';
import { STEPS, level, type Site } from './site';

// THE LOOKOUT and what belongs to the hill. One idea is said three times: a round, and a wall to ride about it. Big, the banked wall round
// the town's reservoir, behind the place he starts from; long, the High Wall on the outside of the high road's bend; small, the band
// shell on the shore. (The ground of all of them is channels.ts, the hill they are cut into hill.ts.)

/** The reservoir: its middle and how far its edge is from it. */
const POOL = [-12.6, 92.4, 7.3] as const;
const WALL = { paint: 'poured', bands: [[.6, 'tile']] } as const, PALE = { top: 'trim', side: 'stone-pale' } as const;
/** The lip of the banked wall about it. */
const LIP = C.flow([[-29, 89.6, .25], [-30.6, 92.6, 1.6], [-31.6, 97, 3], [-29.8, 102.6, 4], [-25.2, 107.2, 4.5], [-18.8, 109.6, 4.6], [-12, 110, 4.6], [-4.6, 108.4, 4.5], [1.6, 104.6, 4], [6.6, 100.4, 3.2], [12, 97.2, 2.6], [17.4, 95.4, 2.5], [21.4, 93.6, 1.2], [23.9, 92.1, .15]].map(([x, q, h]) => [x, q, Y.rim + h] as const), { most: 2.4 }), LONG = C.lengthOf(LIP);

export function lookout(site: Site): void {
  reservoir(site); walk(site); belvedere(site); gate(site); bandShell(site); handle(site); highRoad(site); grove(site);
}

/** THE RESERVOIR: still water in a round of pale stone, and about it a banked wall in a horseshoe. Its lip rises out of the lookout in the
 * west, runs along the hill's foot and comes down where the flume begins, so that one turn round the water throws him down the flume. */
function reservoir(site: Site): void {
  const z = site.plan.zone('Reservoir'), y = Y.rim;
  const wall = z.walls('Reservoir wall', { ...WALL }, LIP, { down: 'left', to: y, foot: (_, p) => Math.max(.7, (p[1] - y) * .92), vert: true }); z.coping(C.part(LIP, LONG * .07, LONG * .92), 'left');
  // its floor: a round of smooth concrete about the water, that lies a finger over the lookout's own and runs out to the flume
  const [lx, lz, lr] = POOL, shore = C.circle(lx, lz, lr, { y: y + .02, step: 1.7 }), round = (a: number): [number, number] => [lx + Math.cos(a / 57.3) * 10.9, lz + Math.sin(a / 57.3) * 10.9];
  const verge = C.flow([[-28.6, 89], [-26.4, 87.75], [-23.8, 86.3], [-21.2, 84.85], round(236), round(250), round(270), round(290), round(310), round(330), round(346), [.8, 91.1], [6, 91.6], [14, 91.5], [23.6, 91.9]], { y: y + .02, most: 1.7 });
  z.ground('Reservoir floor', 'concrete-mid', C.plot(...verge.points.slice(0, -1), C.reverse(C.lift(wall.foot, y + .02)), [-29.05, y + .02, 89.6]), [shore], { spacing: 4 }); site.keep(level(C.plot(verge, C.reverse(LIP)), y), { ledge: .3, slope: 5 });
  // THE PARADE begins here: its granite leads from the water to the head of the stairs
  stripe(z, 'Parade', 'granite', C.straight(pro(-14.2, 0, y), pro(.1, 0, y), 2), 6.6, .055);

  // THE WATER stands a hand under its rim, and whoever falls in is brought back
  const n = 24, r = lr + .1; z.turned('Reservoir water', 'water', [lx, lz], [[r, 0], [0, .01]], { y: y + .3, sides: n, solid: false, shadow: false });
  z.add({ t: 'mesh', p: [lx, y - .15, lz], nm: 'Reservoir bed', paint: 'water', tex: 'solid', vertices: [0, 0, 0, ...Array.from({ length: n }, (_, k) => [Math.cos(k / n * Math.PI * 2) * (r + .3), 0, Math.sin(k / n * Math.PI * 2) * (r + .3)]).flat()], indices: Array.from({ length: n }, (_, k) => [0, (k + 1) % n + 1, k + 1]).flat(), invisible: true, outOfBounds: true, castShadow: false, edgeGrinding: false });
  P.ledge(z, 'Reservoir ring', PALE, C.circle(lx, lz, lr + .45, { y: y + .5, step: 1.5 }), { width: .8, base: y, edges: 'left' });

  // THE ROAD'S END: the gate's bank goes on round the corner, so that the high road runs straight up onto the rim and into the ring
  // (it begins on the gate's own bank and lies a hand's breadth over the upright side in which that one ends, or a wheel would feel it)
  const g = GATE.points, from = g.length - 3, over = [.03, .05, .09, .08, .07, .06, .05, .04], turn: Curve = { closed: false, points: [...g.slice(from), ...[.2, .42, .64, .82, 1].map(t => [C.lerp(-27, -28.6, t) + .03, y, C.lerp(83.4, 89, t)] as Point)].map((p, i) => [p[0], y + over[i], p[2]] as Point) }, soft = (a: number, b: number) => (_t: number, _p: Point, i: number): number => C.lerp(a, b, C.ramp(i, 2, 5));
  z.wall('West gate', 'concrete-mid', turn, { down: 'right', to: (_t, _p, i) => Y.landing + C.lerp(over[i] * .8, .022, C.ramp(i, 2, 4)), steepest: soft(30, 22), crown: soft(3, 9), foot: soft(5, 6) }); z.face('West gate lip', 'concrete-mid', turn, y - .06, 'left', { solid: false, shadow: false });
  z.ground('Road end', 'promenade', C.lift(C.plot([-38.5, 0, 79.7], [-37, 0, 79.9], [-37.4, 0, 84.4], [-37.6, 0, 84.4]), Y.landing + .012)); z.face('Road end', 'stone', C.straight([-38.5, Y.landing + .012, 79.7], [-37, Y.landing + .012, 79.9], 9), Y.landing - 1.6, 'left');
  // (at its other end, beside the gate's pier, it ends in a cheek to grind down on, and behind that a planted bank closes the corner, high
  // enough that a wheel rolls back over the cheek)
  P.ledge(z, 'Gate cheek', PALE, C.curve([[-19.6, y + .18, 74.36], [-19.9, y + .2, 74.12], [-20.41, y + .2, 73.72], [-20.98, y - .08, 73.28], [-22.42, y - 1.14, 72.15], [-23.86, y - 2.19, 71.02], [-24.33, y - 2.5, 70.66], [-25.32, y - 2.96, 69.88], [-26.3, y - 3.08, 69.12]]), { width: .8, base: (_, p) => p[1] - 1.5 });
  z.ground('Gate bank', 'grass', C.plot([-25.8, Y.landing - .03, 69.4], [-24.3, Y.landing + .52, 70.6], [-22.4, y - 1.32, 72.1], [-20.9, y - .26, 73.3], [-19.5, y - .04, 74.3], [-19.42, y - 1.7, 71.1], [-20.83, y - 2.4, 71.1], [-20.83, Y.landing - .03, 69.9]), [], { spacing: 2.4, rock: true });
  // (north of the landing it falls, a little under the spillway's rim, to a wall behind the band shell: no gorge between the two channels)
  const cliff: Point[] = [[-25.9, 14.6, 62.4], [-24.4, 14, 61.15], [-18.95, 11.8, 58.45]];
  const crest: Point[] = [[-24, 16.6, 64.5], [-23.4, 17.6, 65.5], [-23.3, Y.landing - .06, 66.3], [-24.1, Y.landing - .06, 67.2], [-22.3, Y.landing - .06, 69.3], [-20.7, Y.landing - .06, 70.1], [-20.83, 18.6, 68.1], [-19, 18.6, 68.1], [-19, 18, 66]];
  z.ground('Gate bank', 'grass', C.plot(...[...cliff].reverse(), [-24.7, 15.6, 63.4], ...crest, [-19, 15, 62.5]), [], { spacing: 3, rock: true }); site.keep(C.plot(...crest), { under: .9, ledge: .1, slope: 3 });
  for (const [x, q, size, kind] of [[-22.3, 68.6, 1.1, 'broadleaf'], [-21.6, 67.2, .9, 'fern'], [-22.9, 66.9, 1, 'flowers'], [-22.2, 71.2, .9, 'fern']] as const) z.plant(kind, [x, Y.landing + (q > 70 ? 1.1 : x > -22 ? -.7 : -.1), q], size, x * 90);
  z.face('Gate bank', 'concrete-dark', { closed: false, points: cliff }, 0, 'left', { rock: true });
  // (and over in the east a floor for the corner between the flume and the terrace under it)
  z.ground('Terrace corner', 'terrace', C.plot([28.5, Y.first - .015, 79.1], [30, Y.first - .015, 83.7], [25.6, Y.first - .015, 82.4], [26.4, Y.first - .015, 80.9]), [], { spacing: 9 });
}

const at = (p: Stand): Place => [p[0], p[1], p[2], p[3]];
/** How far the upper walk reaches behind the lip at its two ends; between them it goes up to the garden wall. And how high its back lies: level
 * with the lip, but before the café it is evened out. */
const deep = (t: number): number => 2.5 * C.ramp(t, .02, .2) * (1 - .55 * C.ramp(t, .9, 1)) + .3;
const back = (y: number, t: number): number => C.lerp(y, Y.rim + 2.95, C.ramp(t, .62, .75) * (1 - C.ramp(t, .885, .94)));
/** A place on it, `m` along the garden wall and `out` before that wall. It looks away from the wall, over the lip to the bay. */
const before = (m: number, out: number, turn = 0): Stand => {
  const [a, p, b] = [-.4, 0, .4].map(d => C.pointAt(GARDEN_WALL, m + d)), l = Math.hypot(b[0] - a[0], b[2] - a[2]), [u, v] = [(b[0] - a[0]) / l, (b[2] - a[2]) / l], x = p[0] + v * out, q = p[2] - u * out, near = C.reach(LIP, x, q), t = near.s / LONG, lip = C.pointAt(LIP, near.s);
  return [x, C.lerp(near.y, back(near.y, t), Math.min(1, near.distance / (C.reach(GARDEN_WALL, lip[0], lip[2]).distance - .25))), q, Math.atan2(v, u) * 57.3 + turn];
};
/** Where the steps from the belvedere arrive on it: the place on the lip, the way they come up, and `out` from there towards the garden wall. */
const LANDING = (() => { const p = C.pointAt(LIP, LONG * .225), a = C.pointAt(LIP, LONG * .225 - .5), way = Math.atan2(a[0] - p[0], p[2] - a[2]); return { p, way: way * 57.3, out: (m: number): XZ => [p[0] - Math.cos(way) * m, p[2] - Math.sin(way) * m] }; })();

/** THE UPPER WALK: a terrace behind the lip, under the garden wall. A row of palms goes round with the pool, seats stand between them, and
 * in the east, where it is widest, the café takes one place in that row. */
function walk(site: Site): void {
  const z = site.plan.zone('Upper walk'), palms = [55.5, 65.1, 74.7, 84.3, 93.9], stone = C.offset(GARDEN_WALL, .25, 'left'), end = C.pointAt(LIP, LONG * .91), strip = (a: number, b: number): Curve => C.offset(C.part(LIP, LONG * a, LONG * b), t => deep(C.lerp(a, b, t)), 'right');
  const long = C.lift(C.part(stone, C.reach(stone, ...LANDING.out(5.65)).s + .4, C.reach(stone, end[0], end[2]).s), (_, p) => { const r = C.reach(LIP, p[0], p[2]); return back(r.y, r.s / LONG); }), [inner, outer] = [2.75, 5.66].map((m): Point => { const [x, q] = LANDING.out(m); return [x, LANDING.p[1], q]; }), west = C.curve([...strip(0, .225).points.slice(0, -1), inner]), east = strip(.935, 1), floor = C.plot(LIP, C.reverse(east), C.reverse(long), outer, C.reverse(west));
  z.ground('Reservoir deck', 'terrace', floor, [], { spacing: 4 }); site.keep(floor, { under: .5, slope: 2.3, ledge: .1 });
  for (const side of [west, C.curve([long.points[long.points.length - 1], ...east.points])]) z.face('Reservoir deck', 'stone', side, (_, p) => p[1] - 3, 'right');
  // (from the belvedere to the last table the floors reach the garden wall: no hill is left under them, and nothing that would grow on it)
  const behind = C.offset(GARDEN_WALL, .95, 'right'), from = C.reach(behind, -40.6, 95.2).s, to = C.reach(behind, 22, 101.4).s;
  site.keep(C.lift(C.plot([-40, 0, 94.4], [-38.2, 0, 86.6], [-31, 0, 88.8], C.part(LIP, 1, LONG * .9), C.reverse(C.part(behind, from, to))), 60));
  z.repeat(palms.map(m => before(m, 1.65, m * 40)), (q, p) => treePit(q, 'Palm', at(p), { tree: 'palm', rise: 13, kerb: .08 }));
  z.palm([23, Y.rim + 1.85, 99.1], 13.4, 60);
  site.town.stand('seat', ...palms.slice(0, 3).map(m => before(m + 4.8, 1.2))); site.town.stand('bin', before(82.2, .9), before(98.2, .9));
  const [x, y, q, way] = before(103.5, 3.4), place: Place = [x, y + .1, q, way]; kiosk(z, 'Kiosk', place, { down: .6 });
  // (behind it a timber store fills the way between its back and the garden wall, which is too narrow to ride)
  z.put('Kiosk store', 'timber', box(surface(), framed(place), [-3.36, 3.36], [-.2, 2.3], [-3.5, -2.25], [1, 3, 4]));
  // (a ride along the garden wall ends in it, and it has no door: whoever gets in is taken back)
  z.put('Kiosk store floor', 'stone', box(surface(), framed(place), [-3.3, 3.3], [-.2, .1], [-3.5, -2.25], [4]), { visible: false, shadow: false, ward: true });
  // (the floor falls away under them: each is let down until its lowest chair stands)
  z.repeat(([[87, .1], [91.6, .14], [96.2, .02], [110.8, .42]] as const).map(([m, down]): Stand => { const p = C.pointAt(GARDEN_WALL, m), [x, y, q, turn] = before(m, C.reach(LIP, p[0], p[2]).distance - 4.1); return [x, y - down, q, turn]; }), (q, p) => cafeTable(q, 'Table', at(p), { parasol: true }));
}

/** THE BELVEDERE closes the lookout in the west, over the end of the high road: from here the riders are called to the start. Behind it steps
 * lead along the garden wall to the upper walk. */
function belvedere(site: Site): void {
  // (its top rises from the lookout and from the ring's lip, so that nothing upright stands in the way of who comes round the water)
  const z = site.plan.zone('Belvedere'), y = Y.rim, high = y + .7, wall = C.offset(GARDEN_WALL, .25, 'left'), s = (x: number, q: number): number => C.reach(wall, x, q).s, edge = C.curve([[-41, high, 94.9], [-38.9, high, 85.8], [-31.6, high, 88.07], [-28.6, y + .05, 89]]);
  const floor = C.plot(edge, C.lift(C.part(LIP, 0, 17.4), (_, p) => Math.min(p[1] - .03, high)), C.lift(C.reverse(C.part(wall, s(-41, 94.9), s(-32.8, 107.6))), high));
  z.ground('West block', 'terrace', floor, [], { spacing: 4 }); z.face('West block', 'stone', edge, Y.landing - 3, 'left'); site.keep(level(floor, high), { slope: 2, ledge: .1 });
  // (beside the end of the banked wall, and under that end: only seen, for the floor lies low enough there to roll onto)
  const under = [[-28.6, .05, 89], [-29, .25, 89.6], [-28.95, .2, 89.63], [-28.89, .15, 89.66], [-28.83, .11, 89.7], [-28.76, .07, 89.74], [-28.54, .02, 89.86]].map(([x, up, q]): Point => [x, y + up, q]);
  z.face('West block', 'stone', C.curve(under), y - .02, 'left', { solid: false });
  railing(z, 'West railing', C.part(C.raise(C.offset(edge, .3, 'right'), .02), .3, C.lengthOf(edge) - 4));
  const { p, way, out } = LANDING, n = 13;
  P.stairs(z, 'Garden steps', { at: out(4.2), top: p[1], way, width: 2.9, steps: n, rise: (p[1] - high) / n, run: .54, paint: STEPS });
  // (the first keeps a body's width and more from the railing's corner behind it)
  z.repeat([[-37.7, 87.95], [-39.8, 94.4]].map(([x, q]): Stand => [x, high, q, 240]), (q, p) => bannerFlag(q, 'Start flag', at(p)));
  railing(z, 'Walk railing', C.offset(C.part(LIP, 6.5, LONG * .222), (_, q) => deep(C.reach(LIP, q[0], q[2]).s / LONG) - .3, 'right'));
  peakTent(z, 'Start tent', [-35.7, high, 92, 15]); tableWithBottles(z, 'Start table', [-36.3, high, 93.6, 15]); bench(z, 'Start bench', [-34.6, high, 91.7, 285]); boardStand(z, 'Boards', [-33.6, high, 96, 300]); speakerMast(z, 'Start loudspeakers', [-37.6, high, 97.2, 50]);
}

/** The start gantry stands over the spillway, seven metres past the brink: from his place one reads it against the sky, the town lies
 * under its beam, and one drops in through it. */
function gate(site: Site): void {
  const z = site.plan.zone('Start gantry'), [x, y, q] = [-12.7, 21.6, 69.6];
  for (const [k, base] of [[-1, 17], [1, 15]] as const) z.box('Gantry pier', { top: 'trim', side: 'concrete' }, [x + k * 6.5, q], [1.7, 3], y + .02, base);
  gantry(z, 'Start gantry', [x, y, q, 180], { wide: 12.4, clear: 5.6 });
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
  z.ground('Stage', 'deck', deck, [], { spacing: 4 }); z.face('Stage', 'concrete-dark', C.curve([...deck.points.slice(lip.points.length - 1), deck.points[0], lip.points[0]]), -.3, 'left'); site.keep(level(deck, top), { slope: 2.6, ledge: .2 }); site.keep(level(C.plot([-30.6, 0, 48.6], [-18.6, 0, 48.6], C.reverse(lip)), -.2), { slope: 2, ledge: .1 });
  // the fins: [where, how thick, how high, its foot, which way it stands out from the wall]
  const fins: Fin[] = [], stand = (m: number, out: number, high: (y: number) => number, base = 0): void => { const p = C.pointAt(cliff, m), q = C.pointAt(cliff, m + .5), l = Math.hypot(q[0] - p[0], q[2] - p[2]), way: XZ = [-(q[2] - p[2]) / l, (q[0] - p[0]) / l]; fins.push([p[0] + way[0] * out, p[2] + way[1] * out, high(p[1]), base, way]); };
  // (without its second one: where the two rows meet, it left whoever fell behind them from the hill too narrow a gap to come out by)
  for (let m = 5.22; m < 36.6; m += 1.62) if (m < 6 || m > 7) stand(m, .5, y => y * .86, m < 14 ? top - .2 : 0);
  for (const [x, q, high, turn] of [[-19.9, 58.7, 6.6, 200], [-21.4, 59.4, 8.2, 203], [-22.95, 60.15, 8.8, 206], [-24.45, 60.9, 8.4, 209], [-26.3, 61, 7.6, 212]] as const) fins.push([x, q, high, top - .2, [Math.sin(turn / 57.3), -Math.cos(turn / 57.3)]]);
  const slabs = surface();
  for (const [x, q, high, base, [u, v]] of fins) { const at = (a: number, o: number, y: number): Point => [x - v * a + u * o, y, q + u * a + v * o], w = .17, d = .62; body(slabs, [...[[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, o]) => at(a, o, base - .3)), ...[[-w, -d], [w, -d], [w, d * .5], [-w, d * .5]].map(([a, o]) => at(a, o, high))], [0, 1, 2, 3, 4]); }
  z.put('Fins', 'concrete', slabs);
  // (creepers over the wall's edge: from the baths wall, fins and hill are one large body in the shade. They begin where one no longer sees them from the start)
  creeper(z, 'Shore creeper', C.part(cliff, 7, 50), 'right', t => (1.5 + 3.6 * Math.max(0, Math.sin(t * 11 - .4)) ** 3) * (1 - .5 * t), { seed: 7 });
  P.ledge(z, 'Shore ledge', PALE, C.straight([-35.4, .5, 49.7], [-46, .5, 49.7], 4), { width: 1, base: 0, edges: 'right' });
  // (behind the ledge and on to the stage a planted bed as high as the ledge, or whoever comes over it falls into a pocket between two fins)
  const row = fins.filter(f => f[0] > -46.4 && f[3] === 0).sort((a, b) => a[0] - b[0]), corner: Point = [-30.06, .46, 50.24];
  z.block('Shore bed', { top: 'grass', side: 'stone-pale' }, C.plot([row[0][0], .46, 50.05], corner, [-32.4, .46, 51.7], C.reverse(C.curve(row.map(([x, q, , , [u, v]]): Point => [x - u * .8, .46, q - v * .8])))), -.1);
  z.loft('Shore bed kerb', 'trim', C.straight([-35.4, .46, 50.17], corner, 3), [[-.03, -.5], [-.03, .05], [.22, .05], [.22, -.05]], { closed: false, crease: 1 });
  row.slice(1, -1).forEach(([x, q], i) => z.plant('fern', [(x + row[i][0]) / 2, .44, (q + row[i][1]) / 2 + .1], .62 + (i > 4 ? .3 : 0), i * 67));
  z.plant('flowers', [-31.7, .44, 50.8], .7); z.plant('broadleaf', [-32.9, .44, 51.6], .9, 40); z.plant('flowers', [-36.4, .44, 50.9], .7, 90);
  const trunk = surface(); body(trunk, [.4, 4].flatMap(y => ([[-.46, -.46], [.46, -.46], [.46, .46], [-.46, .46]] as const).map(([a, b]): Point => [-34.5 + a, y, 51.5 + b])), [0, 1, 2, 3, 4]);
  z.tree([-34.5, .42, 51.5], 10.1); z.put('Shore tree trunk', 'white', trunk, { visible: false });
  site.town.stand('seat', [-24.4, top, 57.4, 0]);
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
  const { back } = P.ramp(z, 'High wall', { ...WALL }, top, { down: 'left', to: (_t, _p, i) => base.points[i][1], foot: (_t, _p, i) => .06 + 1.5 * ends(i, 0, 2.6) + 1.04 * ends(i, 2.6, 8), deck: .6, deckPaint: 'trim', side: 'stone', base: (_t, _p, i) => base.points[i][1] - .9, inset: 5.3 });
  // (one line to grind from the baths to the lookout: along the parapet, over the wall by the outer edge of its top, and on. If it ended where
  // the wall begins, he would be thrown against its rise, and from there into the sea. At its upper end it turns in over the road)
  const low = C.raise(C.offset(WEST_ROAD, 3, 'right'), .5), end = C.lengthOf(low) - 10;
  z.rail(C.join(C.part(low, 2.5, s(low, -95.4, 60) - 2), back, C.part(low, s(low, -64, 88) + 2, end - 2), C.curve([C.pointAt(C.raise(C.offset(WEST_ROAD, 2.4, 'right'), .5), end)])), { bare: true, name: 'Parapet' });
  z.loft('High wall foot', 'stone', C.raise(C.part(C.offset(WEST_ROAD, 3.7, 'right'), s(C.offset(WEST_ROAD, 3.7, 'right'), -95.6, 63), s(C.offset(WEST_ROAD, 3.7, 'right'), -67, 87.6)), -.9), t => { const w = .95 * C.ramp(t, 0, .12) * (1 - C.ramp(t, .88, 1)) + .02; return [[w, 0], [-.1, 0], [-.1, -.9 * w]]; }, { crease: 10 });
  // (between its back and the parapet it is hollow, a body wide: an unseen floor takes back whoever gets in there)
  const hollow = (out: (i: number) => number): Curve => C.raise(C.part(C.offset(base, (_, __, i = 0) => out(i), 'right'), 5, long - 5), -.8);
  z.ground('High wall floor', 'stone', C.plot(hollow(() => .84), C.reverse(hollow(i => Math.max(.86, 1.17 * ends(i, 2.6, 8) + .48)))), [], { visible: false, shadow: false, spacing: 99, ward: true });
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
  // (below it, where the road and the storm channel run side by side, a planted bed fills the slot between them, from where a body no longer
  // goes into it, and level with the parapet: any deeper, whoever comes over the parapet is caught between its inner face and the channel's wall)
  const inside = C.offset(WEST_ROAD, 3.5, 'left'), slot = C.raise(C.part(inside, s(inside, -90.2, 37), s(inside, -90.7, 54.5)), .47), rim = C.offset(outer(), 1, 'left');
  z.block('Slot', { top: 'grass', side: 'stone' }, C.plot(slot, C.reverse({ closed: false, points: slot.points.map(p => { const q = C.pointAt(rim, C.reach(rim, p[0], p[2]).s); return [q[0], p[1], q[2]] as Point; }) })), (_, p) => p[1] - .8, { spacing: 4, rock: true });
  // (the parapets are hollow: who steps off one on foot is now and then pushed into it by its own face, and does not get out again. An unseen
  // floor in there, a hand under the road, takes him back)
  for (const side of ['left', 'right'] as const) { const [near, far] = [3.03, 3.67].map(out => { const c = C.raise(C.offset(WEST_ROAD, out, side), -.2); return C.part(c, 1.5, C.lengthOf(c)); }); z.ground('Parapet floor', 'stone', C.plot(near, C.reverse(far)), [], { visible: false, shadow: false, spacing: 99, ward: true }); }
  // lamps along the road at one distance, on the channel's side; none where one flies over it
  site.town.stand('lamp', ...[8, 30, 74, 96].map((m): Stand => { const c = C.offset(WEST_ROAD, 4.5, 'left'), p = C.pointAt(c, m), q = C.pointAt(c, m + .4); return [p[0], p[1] - .4, p[2], Math.atan2(q[0] - p[0], p[2] - q[2]) * 57.3 + 90]; }));
}
/** THE GROVE: where the road and the storm channel part, the ground between them widens into a bed that is gently crowned, up to the lookout's
 * landing. Norfolk pines stand in it in one row beside the road, and a path leads along the channel to two seats over the bay. */
function grove(site: Site): void {
  const z = site.plan.zone('Grove'), inside = C.offset(WEST_ROAD, 3.5, 'left'), rim = C.offset(outer(), 1, 'left'), s = (c: Curve, x: number, q: number): number => C.reach(c, x, q).s;
  const road = C.raise(C.part(inside, s(inside, -82.4, 75.4), 1e4), -.35), shore = C.raise(C.part(rim, 0, s(rim, -82, 68)), -.35), bed = C.plot(road, [-36.5, 19.08, 80.1], [-35.6, 19.08, 74.1], shore);
  const swelling = (x: number, q: number): number => { let sum = 0, all = 0, near = Infinity; for (const p of bed.points) { const d = Math.hypot(p[0] - x, p[2] - q), w = 1 / Math.max(.01, d ** 3); sum += w * p[1]; all += w; near = Math.min(near, d); } return sum / all + .9 * C.ramp(near, .5, 7); }, on = (x: number, q: number): Point => [x, swelling(x, q), q];
  const way = C.flow([[-36, 77.4], [-42, 76.2], [-48, 74.6], [-54, 74.2], [-60, 75]], { y: 0, most: 2.2 }), [near, far] = (['left', 'right'] as const).map(side => C.lift(C.offset(way, t => C.lerp(1.2, 2.3, C.ramp(t, .8, .95)), side), (_, p) => swelling(p[0], p[2])));
  z.ground('Grove path', 'terrace', C.plot(near, C.reverse(far)), [], { spacing: 9 });
  z.ground('Planted bed', 'grass', C.plot(road, [-36.5, 19.08, 80.1], near, C.reverse(far), [-35.6, 19.08, 74.1], shore), [], { spacing: 4, rock: true, relief: swelling }); site.keep(bed, { under: .9, ledge: .5, slope: 1.6 }); // (the hill goes on under it: from under the road's arches one would see in)
  for (const [x, q, rise] of [[-53.3, 78.4, 27], [-60.4, 77.2, 31]] as const) z.pine([x, swelling(x, q) - .7, q], rise, x * 40);
  for (const [x, q, rise] of [[-39.4, 79, 14], [-39.8, 74.8, 13], [-46.4, 78.6, 16]] as const) z.palm(on(x, q), rise, x * 40);
  for (const [x, q, rise] of [[-48.4, 77.6, 6.2], [-45, 70.4, 5.6]] as const) z.round([x, swelling(x, q) - .15, q], rise, x * 40);
  z.repeat([7, 13, 19, 25].map((m): Stand => { const p = C.pointAt(C.offset(way, 1.5, 'right'), m); return [p[0], swelling(p[0], p[2]), p[2], 190]; }), (q, p) => pathLight(q, 'Path light', at(p), { solid: false }));
  site.town.stand('seat', ...[[-50.9, 76.5, 0], [-57, 76.9, .17]].map(([x, q, down]): Stand => [x, swelling(x, q) - down, q, 355]));
}
type Fin = [x: number, z: number, top: number, base: number, way: XZ];
