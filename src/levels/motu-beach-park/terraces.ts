import { arcade } from '../../parkKit/arcade';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';
import { shore, stripe } from '../../parkKit/shore';
import { section, surface, tube } from '../../parkKit/surfaces';
import type { Channels } from './channels';
import { EAST_ROAD, FIRST, VIADUCT, PARADE, RIM, SECOND, Y, pro, xz, type XZ } from './lines';
import { creeper } from './props/beach';
import { bikeRack, cafeTable, drinkingFountain, lawnBed, parasol, railing, seatWall, treePit } from './props/street';
import { box, framed, type Place } from './props/town';
import { PALE, STEPS_DARK, level, loop, type Site } from './site';
import { yard } from './street';

// THE TERRACES: the hillside from the lookout down to the street, in three walls one over the other. On the first ledge lies THE GARDEN
// TERRACE, slabs of stone among planting, with THE DIVING STONE, which stands out over the wall; on the second THE SPRING, an old
// swimming pool. The Parade comes down on their west side in three flights, the flume on their east.
//
// The garden's rule: every edge of it runs one of three ways, 37, 97 or 157 degrees: 37 is the way of the dive. What stands along the
// Parade is square to it.

/** A frame of its own on the plan: metres ahead on a bearing, metres to the right of it, and a height. */
const frame = (at: XZ, way: number) => { const [x, z] = P.bearing(way); return (ahead: number, right = 0, y = 0): Point => [at[0] + x * ahead - z * right, y, at[1] + z * ahead + x * right]; };
/** The dive: metres from the lookout's lip (the wall's foot is at 6, the first terrace's edge at 24.3, the second's at 52.7). */
const dive = frame([21.3, 82.1], 37);
/** The spring: metres along it (towards the gallery) and metres from its middle towards the hill. */
const spring = frame([32.5, 45.8], 113);
const DEEP = 2.8;
/** The west side of all that stands beside the Parade (metres to its right), and THE MEASURE of it: so far apart stand the palms down to the Prow, and the piers of the gallery. One is at the second
 * terrace's corner, 34.9 metres down the way. */
const WEST = -7.2, MEASURE = 6.33, nth = (k: number): number => 34.9 + k * MEASURE;
/** Its lip: two round ends that a hip parts on the side of the view, and a straight shore on the side of the hill. */
const SPRING: Curve = (() => {
  const arc = (u: number, v: number, r: number, from: number, to: number, n: number): Point[] => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return spring(u + Math.cos(a) * r, -(v + Math.sin(a) * r), Y.second); });
  return C.plot(...arc(-3.6, 0, 5, 270, 57.2, 18), ...arc(.194, 5.88, 2, 237.2, 301.5, 4), ...arc(3.8, 0, 4.9, 121.5, -90, 18), ...[-.75, -.5, -.25].map(k => spring(.1 + k * -7.4 - 3.7, 4.95, Y.second)));
})();

// The way back up, by the sea. From the street the East road climbs along the wall; from the second terrace THE SEA LOOP goes on, out over
// the surf on arches and round to the first. It begins on THE BASTION, behind the flume's end.
/** The middle of the loop's road, from the bastion down. Round its head it is all but level, and it takes its fall behind it: whoever came
 * fast into a bend that sank was too fast for it. */
const LOOP: Curve = C.spline([[73, 83.2, 16], [79.6, 85.6, 15.85], [86.6, 86.8, 15.65], [93.1, 84.3, 15.42], [95.9, 78.2, 14.7], [93.4, 72, 13.4], [87.2, 69.3, 12.1], [81.6, 70.1, 11], [76.4, 71.4, 10.05], [71.4, 71, 9.6]], { step: 1.9 });
const LANE = 3.5, side = (c: Curve, s: 'left' | 'right', off = LANE): Curve => C.offset(c, off, s), first = (c: Curve): Point => c.points[0], last = (c: Curve): Point => c.points[c.points.length - 1];

/** Returns the foot of the lowest wall: the street is laid up to it. */
export function terraces(site: Site, { spillway, flume }: Channels): Curve {
  const { plan } = site, z = plan.zone('Terraces'), s1 = Y.first, s2 = Y.second, half = 12.8;
  // ---- THE THREE WALLS, of plain concrete, with paler mouths where one rides down them. (Each begins beside its flight, in the hubba's
  // stone: laid back into its bank it is higher than the steps are, and would come out between them)
  const by = (lip: Curve, s: number, r = 4): number => C.reach(lip, ...xz(pro(s, r))).s, end3 = C.reach(SECOND, 68.45, 61.4).s, edge2 = C.part(SECOND, 0, end3);
  const tops = [C.part(RIM, by(RIM, 0), C.lengthOf(RIM)), C.part(FIRST, by(FIRST, 26), C.lengthOf(FIRST)), C.part(SECOND, by(SECOND, 52), end3)] as const, lows = [s1, s2, Y.bank] as const, flights = [0, 26, 52] as const, fall = dive(24.3);
  const walls = tops.map((lip, k) => shore(z, `Terrace wall ${k + 1}`, lip, {
    down: 'left', foot: 5.8, to: lows[k],
    // (the undercroft's bank and its deck lie over the foot of the lowest wall)
    lid: ([x, , q]) => k === 2 ? yard(x, q) : null,
    mouths: [{ at: xz(pro(flights[k], 8)), width: 7.4, ease: 4.5, steepest: 33, foot: 5.4, crown: 3.4, paint: 'concrete-mid' }, ...(k === 2 ? [{ at: [58.6, 40.5] as XZ, width: 9, ease: 5, steepest: 33, foot: 6, crown: 3.6, paint: 'concrete-mid' }] : k === 1 ? [{ at: [58.8, 78] as XZ, width: 8.4, ease: 2.8, steepest: 34, foot: 5.4, crown: 3.4, paint: 'concrete-mid' }] : [])],
    gaps: [...(k === 2 ? [{ at: xz(VIADUCT.points[0]), width: 8.4 }] : k === 1 ? [{ at: xz(fall), width: 7 }] : [])],
    divide: null, paint: () => ['tile', 'poured'],
  })), feet = walls.map(w => w.foot);
  const corner = shore(z, 'Terrace wall 1 west', C.part(RIM, 0, by(RIM, 0, -4)), { down: 'left', foot: 5.8, to: s1, coping: false, divide: null, paint: () => ['tile', 'poured'] }).foot; z.coping(C.part(RIM, 0, by(RIM, 0, -4) - 2), 'left'); // (it stops before the hubba of the first flight: a line that runs into a body takes him in with it)
  cheek(z, walls[0].made.ends[1], s1, 'left', { deck: 0 }); cheek(z, walls[1].made.ends[1], s2, 'left', { deck: 0 });
  // (over the first cheek, on to the flume's body: one looked under the rim there)
  z.face('Terrace side', 'stone', C.curve([[23.6, Y.rim, 83.8], [25.58, Y.rim, 82.91]]), s1 - 2.5, 'left');

  // ---- THE GROUNDS, and the hill kept well under them (a rock's edge close under a deck is a lip to the board)
  const rimOf = (a: XZ, b: XZ, y: number): Curve => C.lift(C.offset(C.slice(spillway.right, a, b), 1, 'right'), y), w1 = rimOf([-6, 70], [-3, 51], s1);
  // (terrace 1 ends along the flume's inner rim: the flume's own floor runs out to the lip, and a plate lies close under it)
  const shoreline = level(C.offset(flume.left, .86, 'left'), s1), bend = C.part(shoreline, C.reach(shoreline, 25.2, 84.6).s, 1e3);
  z.ground('Terrace 1', 'terrace', C.plot(feet[0], corner, C.reverse(w1), C.part(FIRST, 0, C.reach(FIRST, last(bend)[0], 78).s), bend), [], { spacing: 6 });
  z.ground('Plate', 'pool-floor', C.path([[53.2, 77.97], [64, 77.97], [64, 84.4], [53.2, 84.4]], { closed: true, y: s1 - .05, straight: 1e3 }), [], { spacing: 1e3 });
  z.ground('Terrace 1', 'terrace', C.path([[24.8, 82.2], [26.3, 82.2], [26.3, 83.5], [24.8, 83.5]], { closed: true, y: s1 - .05, straight: 1e3 }), [], { spacing: 1e3 });
  site.keep(level(C.plot(RIM, C.reverse(w1), FIRST, [66, 0, 81.4], [62.4, 0, 87], [51.4, 0, 91], [38, 0, 90], [25, 0, 85]), s1), { under: 1.5 });
  site.keep(level(loop(RIM, C.offset(RIM, 10, 'right')), Y.rim), { under: 1.6 });
  const tall = C.curve([...w1.points, FIRST.points[0], pro(26.02, WEST, s1)]); z.face('Terrace side', 'stone-pale', tall, -1, 'left'); cap(z, tall);
  // (terrace 2: its west side is a straight wall along the Parade; in the east it goes on to the two roads and the bastion)
  const west = [pro(34.9, -4.55, s2), pro(34.9, -7.2, s2), pro(52, -7.2, s2)] as const, east: readonly Point[] = [first(side(EAST_ROAD, 'left')), first(side(EAST_ROAD, 'right')), last(side(LOOP, 'right')), last(side(LOOP, 'left')), first(side(LOOP, 'left')), [65, s2, 78] as Point].map(q => [q[0], s2, q[2]] as Point);
  z.ground('Terrace 2', 'terrace', C.plot(feet[1], ...west, edge2, ...east), [SPRING], { spacing: 6 });
  z.face('Terrace side', 'stone', C.curve(east.slice(1, 5)), -5.6, 'left');
  // (in the crook of the two roads one looked in under the terrace)
  z.face('Terrace side', 'stone', C.curve([[71.7, s2, 67.7], [71.92, s2 - .5, 67]]), -5.6, 'right');
  site.keep(level(C.plot(FIRST, ...west, edge2, ...east), s2), { under: 1.5 });
  site.keep(level(loop(FIRST, C.offset(FIRST, 9, 'right')), s1), { under: 1.6 });
  site.keep(level(SPRING, s2 - DEEP), { under: 1, ledge: 1.5 });

  // ---- THE THREE FLIGHTS of the Grand Steps
  const STONE = { ...STEPS_DARK, side: 'stone-pale' };
  const step = (name: string, s: number, top: number, steps: number, run: number, paint: { tread: string; riser: string; side: string }, base?: number): P.Stairs => P.stairs(z, name, { at: xz(pro(s)), top, way: PARADE, width: 7, steps, run, paint, base });
  const one = step('Flight 1', 0, Y.rim, 32, .42, STONE);
  for (const r of [-4, 4]) P.hubba(z, 'Flight 1 hubba', PALE, one, r, { over: .5, width: 1, before: 2.4, after: 2 });
  P.handrail(z, one, 0, { paint: 'rail-coral', before: 2, after: 1.6 });
  // the second has a landing half way, which goes on to the west as THE BALCONY; one long rail down over all of it
  const up = step('Flight 2', 26, s1, 16, .38, STONE, s2), down = step('Flight 2 foot', 34.9, half, 16, .38, STONE);
  const balcony = ([[26.02, WEST], [25.88, -7.05], [25.88, 3.55], [34.9, 3.55], [34.9, WEST]] as const).map(([q, r]) => pro(q, r, half)); // (its west side is the gallery's front)
  z.ground('Balcony', PALE.top, C.curve(balcony, true), [], { spacing: 1e3 }); z.face('Balcony', PALE.side, C.curve(balcony), (_, _p, i) => i < 2 ? -1 : s2 - .1, 'right');
  z.face('Balcony wall', 'stone', C.part(FIRST, 2.3, 4.9), half - .1, 'left');
  // (its east hubba is one stone all the way, as the rail is; the west one leaves the balcony open)
  P.ledge(z, 'Flight 2 hubba', PALE, C.curve([pro(23.6, 4, s1 + .5), pro(26, 4, s1 + .5), pro(31.7, 4, half + .5), pro(34.9, 4, half + .5), pro(40.6, 4, s2 + .5), pro(42.6, 4, s2 + .5)]), { width: 1, base: s2 });
  P.hubba(z, 'Flight 2 hubba', PALE, up, -4, { over: .5, width: 1, before: 2.4, after: .1, base: half }); P.hubba(z, 'Flight 2 hubba', PALE, down, -4, { over: .5, width: 1, before: .1, after: 2 });
  z.rail(C.curve([pro(24, 0, s1 + .85), pro(26, 0, s1 + .85), pro(31.7, 0, half + .85), pro(34.9, 0, half + .85), pro(40.6, 0, s2 + .85), pro(42.2, 0, s2 + .85)]), { paint: 'rail-coral', height: .85, posts: 2.6 });
  const three = step('Flight 3', 52, s2, 32, .42, STONE);
  for (const r of [-4, 4]) P.hubba(z, 'Flight 3 hubba', PALE, three, r, { over: .5, width: 1, before: 2.4, after: 1.335 }); // (each goes on in a nose: street.ts)
  P.handrail(z, three, 0, { paint: 'rail-coral', before: 2, after: 1.6 });
  // THE PARADE's granite, laid from hubba to hubba: over the terraces and the landing it is one band from the lookout to the bridge
  for (const [from, to, y] of [[13.42, 26, s1], [32, 34.9, half], [40.9, 52, s2], [65.4, 88.15, Y.bank]] as const) stripe(z, 'Parade', 'granite', C.straight(pro(from, 0, y), pro(to, 0, y), 1e3), 7, .05);
  // THE PARAPET: three ledges in one line down the Parade's west side, each 3.2 m under the last, over the baths
  for (const [from, to, y] of [[14, 25.7, s1], [27.7, 34.7, half], [36, 51.8, s2]] as const) P.ledge(z, 'Parapet', PALE, C.lift(C.straight(pro(from, -6.65), pro(to, -6.65), 20), y + .62), { width: 1.1, base: y });

  // ---- THE GARDEN TERRACE. THE DIVING STONE: a long stone that rises half a metre and stands out two metres over the wall
  // (its flanks are laid back as far as the edge: whoever comes along the terrace rolls over it)
  const tilt = (t: number): number => s1 - .02 + .52 * (t - 15.5) / 10.8, stone = [15.5, 18, 21, 24, 24.6, 25.6, 26.3];
  z.loft('Diving stone', ['stone', 'concrete-mid', 'stone', 'stone'], C.curve(stone.map(t => dive(t, 0, tilt(t)))), (_, p, i) => { const w = [2.5, 2.4, 2.25, 2.1, 2.05, 2, .9][i], f = i < 4 ? .15 + Math.max(0, p[1] - s1) * 5 : 0, d = i < 4 ? p[1] - s1 + .02 : [.9, .8, .5][i - 4]; return [[w + f, -d], [w, 0], [-w, 0], [-w - f, -d]]; });
  // THE STEPPING SLABS: three slabs of stone, each half a metre over the last. (They stand back from the terrace's edge: between them
  // and the stone's low root goes the way from the Parade to the sea)
  const steps = frame([34.7, 77.6], 157);
  for (const [a, r, long, high] of [[0, 0, 8.6, .45], [0, 3, 7, .9], [-.6, 6, 5, 1.4]] as const) slab(z, xz(steps(a, r)), 157, [2.5, long], s1 + high, s1);
  slab(z, [44.6, 81.6], 97, [2.8, 8], s1 + .45, s1);
  garden(z, [44.8, 84.3], s1, flume.left);
  // (the wedge between the slabs and the flume's wall is one bed, and a row of trees stands in it before the wall)
  const G1 = plan.zone('Garden terrace'), along = (x: number): Point => { const p = shoreline.points, i = p.findIndex(q => q[0] > x), [a, b] = [p[i - 1], p[i]]; return [x, s1, C.lerp(a[2], b[2], (x - a[0]) / (b[0] - a[0]))]; };
  lawnBed(G1, 'Garden bed', C.curve([[29.9, s1, 82.05], [36.7, s1, 82.05], [40, s1, 84.7], [41, s1, 86.2], ...[41.1, 39.2, 37.7, 36, 34.1, 32, 29.7, 27.2].map(along)], true), { kerb: .14, swell: .3, grass: 'grass' });
  for (const [x, q, rise, turn] of [[31.8, 82.85, 5.6, 20], [35.8, 84, 5.4, 140], [39.6, 85.6, 5, 260]] as const) G1.round([x, s1, q], rise, turn);
  for (const [kind, x, q, size] of [['fern', 29.9, 82.55, .8], ['broadleaf', 33.8, 83.1, .8], ['fern', 34.8, 82.8, .9], ['broadleaf', 37.5, 84.2, .9], ['fern', 36.8, 83.1, .9], ['fern', 38.6, 84.4, .85], ['broadleaf', 40.2, 86.2, .8]] as const) G1.plant(kind, [x, s1 + .15, q], size, x * 77);

  // (the flume's wall behind them is plain stone, and never in the sun: creepers hang over its edge)
  const brow = C.offset(flume.left, .92, 'left'), sAt = (x: number, q: number): number => C.reach(brow, x, q).s;
  creeper(G1, 'Garden creeper', C.part(brow, sAt(26.6, 82.5), sAt(41.5, 86.6)), 'left', t => C.lerp(1.9, 1.1, t) * (1 + .3 * Math.sin(t * 13)), { seed: 3, fine: .55 });
  // (and before the bed a wall to sit on, its back to the trees)
  seatWall(G1, 'Garden seat', C.straight([37.1, s1, 81.75], [39.95, s1, 84.05], 20));

  // ---- THE SPRING
  const bottom = shore(z, 'Spring', SPRING, { down: 'in', to: s2 - DEEP, foot: 2.4, paint: () => ['tile', 'poured'], mouthPaint: 'concrete-mid', divide: null, mouths: [{ at: xz(spring(.1, 4.95)), width: 6.4, ease: 3.6, steepest: 36, foot: 3.6, crown: 2 }] }).foot;
  z.ground('Spring', 'pool-floor', bottom, [], { spacing: 2.4 });
  // (the view's frame: one line of stone for whoever comes out of the gallery, high at first and then low)
  for (const [from, to, high] of [[-5.2, 2.6, .45], [2.6, 9.6, .87]] as const) P.ledge(z, 'Spring ledge', PALE, C.lift(C.straight(spring(from, -7.6), spring(to, -7.6), 20), s2 + high), { width: 1.2, base: s2 });
  seaside(site, z, side(flume.right, 'right', .9));

  gallery(plan.zone('Gallery')); row(plan.zone('Parade palms'));
  // the first terrace's west edge: the town's railing, and two tables with the whole shore before them
  const west1 = C.offset(w1, .4, 'right'), W = plan.zone('West edge');
  railing(W, 'Terrace railing', C.curve([...C.part(west1, 1.6, C.lengthOf(west1)).points, [.12, s1, 49.98], pro(25.55, -7.7, s1)]));
  W.repeat([-3.5, -2.5].map(k => [...pro(nth(k), -8.75, s1), PARADE + 270] as const), (q, p) => { cafeTable(q, 'West table', p as Place, { chairs: 3, solid: false }); parasol(q, 'West parasol', p as Place, { wide: 3.4 }); });
  drinkingFountain(W, 'Terrace fountain', [...pro(9.2, -8.75, s1), PARADE + 90], { solid: false }); // (at the foot of the great stair, its back to the railing. Who drops in off the lookout beside the gantry lands here: it stops nobody)
  // THE SECOND TERRACE, a square with a row of trees along its south side, between the way out of the spring and the way in from the sea, seats between them, and a bed in the corner under the wall
  const Q = plan.zone('Terrace square');
  Q.repeat([46, 51, 56].map((x, i) => [x, s2, 60.2, 90 * i] as const), (q, p) => treePit(q, 'Square tree', p as Place, { tree: 'round', rise: 10.6, solid: false }));
  site.town.stand('seat', [53.5, s2, 60.5, 0]);
  lawnBed(Q, 'Corner bed', C.curve([[46.9, s2, 66.3], [50.6, s2, 65.3], [52.7, s2, 65.9], [51.5, s2, 69.6], [51.1, s2, 70.5], [50.4, s2, 70.2], [49.4, s2, 69.5], [48.7, s2, 68.8], [47.9, s2, 67.7]], true), { kerb: .14, swell: .3, grass: 'grass' });
  // (nothing taller than a fern in it: over it one flies down from the first terrace)
  for (const [kind, x, q, size] of [['broadleaf', 48.6, 67.1, 1], ['fern', 49.7, 66.4, .9], ['fern', 51.7, 66.6, .9], ['broadleaf', 51.1, 68.7, .9], ['fern', 50.1, 68.4, 1]] as const) Q.plant(kind, [x, s2 + .15, q], size, x * 77);
  railing(Q, 'Square railing', C.curve([[68.02, s2, 56.2], [68.16, s2, 60.7]])); bikeRack(Q, 'Terrace bicycles', [66.8, s2, 58.5, 270], { hoops: 3, bikes: 3 });
  return C.curve([pro(57.8, -4.5, Y.bank), ...feet[2].points]);
}

/** A cap of pale stone along the top of a wall that looks to the left of its line. */
function cap(z: Zone, top: Curve): void { z.loft('Terrace cap', 'trim', C.thinned(top, .02), [[.03, -.45], [.03, -.005], [-.14, -.005], [-.14, -.45]], { solid: false, crease: 1 }); }

/** THE GALLERY in the great wall under the second terrace: a base as high as the street, three square bays on the measure of the palms, and far back in their shade glass, timber and doors. (The wall as it was still stands
 * there, unseen: nobody gets in.) */
function gallery(z: Zone): void {
  const sill = Y.bank, head = 8.53, deep = 3.3, high = head - sill, up = [12.8, Y.second] as const, wall = 'stone-pale', SEEN = { solid: false } as const;
  const at = (s: number, y: number, inn = 0): Point => pro(s, WEST + inn, y), line = (y: number, a: number, b: number, inn = 0): Curve => C.curve([at(a, y, inn), at(b, y, inn)]);
  const bays = [-1, 0, 1].map(k => [nth(k) + .5, nth(k + 1) - .5] as const), marks = [26.02, ...bays[0], nth(0), ...bays[1], ...bays[2], 52], from = bays[0][0], to = bays[2][1];
  for (const [k, [a, b]] of ([[0, [26.02, nth(0)]], [1, [nth(0), 52]]] as const)) { z.face('West front', wall, line(up[k], a, b), -1, 'left', { visible: false }); cap(z, k ? C.curve([at(a, up[k]), at(b, up[k]), pro(52, -4.5, up[k])]) : line(up[k], a, b)); }
  marks.slice(1).forEach((b, i) => {
    const a = marks[i]; z.face('West base', 'stone', line(sill, a, b), -1, 'left', SEEN);
    if (!bays.some(([p]) => p === a)) z.face('West front', wall, line(head, a, b), sill, 'left', SEEN); z.face('West front', wall, line(a < 34 ? up[0] : up[1], a, b), head, 'left', SEEN);
  });
  const end = C.curve([at(52, up[1]), pro(52, -4.5, up[1])]); z.face('West front', wall, end, sill, 'left'); z.face('West base', 'stone', C.raise(end, sill - up[1]), -1, 'left');
  z.loft('West course', 'trim', C.curve([at(26.02, sill), at(52, sill), pro(52, -4.5, sill)]), [[0, -.3], [0, 0], [-.12, 0], [-.12, -.3]], { ...SEEN, crease: 1 });
  // (the two ends of the hall reach to its back, the piers between the bays only so far that one sees past them)
  bays.forEach(([a, b], i) => { for (const [s, side, d] of [[a, 'left', i ? 1 : deep], [b, 'right', i < 2 ? 1 : deep]] as const) z.face('Gallery pier', wall, C.curve([at(s, head), at(s, head, d)]), sill, side, SEEN); });
  z.loft('Gallery ceiling', 'timber', line(head, from, to), [[0, 0], [deep, 0]], { closed: false, faces: 'down', ...SEEN }); z.loft('Gallery floor', 'terrace', line(sill, from, to), [[0, 0], [deep, 0]], { closed: false, ...SEEN });
  z.face('Gallery glass', 'glass-dark', line(head, from, to, deep), sill, 'left', SEEN);
  z.repeat(bays.map(([a, b]) => [...at((a + b) / 2, sill, deep), PARADE + 270] as const), (q, p) => {
    const on = framed(p as Place), w = (bays[0][1] - bays[0][0]) / 2, wood = surface(), door = surface();
    for (const r of [-w + .02, -w / 2, 0, w / 2, w - .02]) box(wood, on, [r - .09, r + .09], [0, high], [.02, .18], [1, 2, 3]);
    for (const [u, t] of [[0, .22], [3.4, .18], [high - .2, .2]] as const) box(wood, on, [-w, w], [u, u + t], [.02, .15], [2, 4, 5]);
    for (const k of [-1, 1]) box(door, on, [k > 0 ? .1 : -w / 2 + .1, k > 0 ? w / 2 - .1 : -.1], [.22, 3.4], [.02, .08], [2]);
    q.put('Gallery frame', 'timber', wood, SEEN); q.put('Gallery door', 'timber-pale', door, SEEN);
    railing(q, 'Gallery railing', C.curve([on([-w, 0, deep - .2]), on([w, 0, deep - .2])]), { solid: false });
  });
}

/** THE ROW of palms down the Parade's west side, from below the balcony to the Prow: under the second terrace in one long bed that lies level with the ground and goes down with it, in the street each in its pit. They
 * lean a little towards the water. (Nobody is stopped by them: whoever comes off the parapet lands along the row. On the terraces above there are none: they would stand in the first view from the start, and hang before
 * the eyes of whoever flies down to the balcony) */
function row(z: Zone): void {
  const R = -8.2, bed = [[26.4, -9.45, .4, .4], [29.4, -9.2, .42, .4], [31.6, -9.4, .5, .36], [35, -9.4, .72, .5], [38, -9.4, .9, .68], [41, -9.4, 1.08, .84], [44, -9.4, 1.34, 1], [47, -9.4, 1.72, 1.3], [50, -9.4, 2.14, 1.66], [52, -9.4, 2.52, 2], [55.6, -9.4, 2.76, 2.52]] as const;
  const inner = bed.map(([s, , y]) => pro(s, WEST + .02, y)), outer = bed.map(([s, r, , y]) => pro(s, r, y));
  z.block('West bed', { top: 'grass', side: 'stone-pale' }, { closed: true, points: [...inner, ...[...outer].reverse()] }, -.9);
  z.loft('West bed kerb', 'trim', C.curve([...outer.slice(1), pro(55.6, WEST, 2.76)]), [[-.03, -.3], [-.03, .05], [.22, .05], [.22, -.05]], { closed: false, crease: 1 });
  for (let i = 0; i < 13; i++) { const s = nth(-1) - MEASURE / 6 + i * MEASURE / 3, k = bed.findIndex(b => b[0] > s), [a, b] = [bed[k - 1], bed[k]]; z.plant('fern', pro(s, -7.9, C.lerp(a[2], b[2], (s - a[0]) / (b[0] - a[0])) - .05), .95 + .12 * (i % 3), i * 67); }
  const pit = (s: number, y: (s: number, r: number) => number): void => { const ring = (h: number): Curve => C.curve(([[-h, -h], [h, -h], [h, h], [-h, h]] as const).map(([a, b]) => pro(s + a, R + b, y(s + a, R + b) + .04)), true), o = { solid: false, shadow: false, spacing: 1e3 } as const; z.ground('Palm pit', 'dark', ring(1), [ring(.88)], o); z.ground('Palm pit earth', 'soil', ring(.88), [], o); };
  const street = (s: number, r: number): number => { const k = C.clamp((s - 59.7) / 6.5, 0, 1), side = (r + 9.5) / 2.2; return s < 67.3 ? C.lerp(C.lerp(2.73, 2.95, side), 3.1, k) : Y.bank; };
  for (const [k, y, rise] of [[0, .6, 21], [1, .97, 20.6], [2, 1.55, 19.9], [3, 2.6, 18.7], [4, 2.85, 18], [5, 3.1, 17.4], [6, 3.2, 17], [7, 4.3, 15.7]] as const) {
    z.palm(pro(nth(k), k > 6 ? -7.4 : R, y - .15), rise, 166.7 + [8, -14, 4, 18, -9, 12, -4][(k + 3) % 7]); if (k > 3 && k < 7) pit(nth(k), street);
  }
}

/** The bastion, the loop and the east road, with their parapets. `back` is the outer edge of the flume's rim, that sinks into the terrace. */
function seaside(site: Site, z: Zone, back: Curve): void {
  const s1 = Y.first, s2 = Y.second, road = EAST_ROAD, stone = 'stone-pale', paint = { deck: 'promenade', stone, ring: 'trim', trim: 'trim' };
  // THE BASTION. Its deck climbs in a bank to the flume's rim: one rolls over it into the water, or out of the water on to the road
  const lip = C.part(back, C.reach(back, 63.85, 85.2).s, C.lengthOf(back) - .6), S = first(lip), T = lip.points[1], l = Math.hypot(T[0] - S[0], T[2] - S[2]), u: XZ = [-(T[2] - S[2]) / l, (T[0] - S[0]) / l], L0 = first(side(LOOP, 'left')), R0 = first(side(LOOP, 'right')), A: Point = [65, s1, 78], S1: Point = [S[0], s1, S[2]];
  z.ground('Bastion', 'promenade', C.plot(A, L0, R0, S1, [63.9, s1, 84.5], [64.07, s1, 78]), [], { spacing: 9 });
  const full = 3, round = 2.6, grown = (p: Point): number => C.ramp(p[1], s1, s1 + 2.4);
  P.ramp(z, 'Bastion bank', 'concrete-mid', lip, { down: 'right', to: s1, steepest: 27, foot: (_, p) => C.lerp(.5, full, grown(p)), crown: (_, p) => C.lerp(.5, round, grown(p)), side: 'stone', coping: false });
  z.face('Bastion', 'stone', C.curve([A, L0]), s2 - .5, 'left'); z.face('Bastion', 'stone', C.curve([L0, R0, S1]), -5.6, 'left'); z.face('Bastion', 'stone', C.curve([[S[0], 9.3, S[2]], [64.2, 9.3, 78]]), -5.6, 'left');
  z.loft('Bastion course', 'trim', C.lift(C.curve([L0, R0, S1]), s2), [[.1, -.5], [.1, .2], [-.02, .2], [-.28, -.02], [-.28, -.28], [-.02, -.5]]);
  site.keep(level(C.plot(A, L0, R0, S1, [64, s1, 79]), s1), { under: 1.5 });
  // THE ROADS, on arches: the loop's piers stand in the surf, the east road leans on the terrace
  arcade(z, 'Sea loop', LOOP, { width: 2 * LANE, parapet: 0, span: 8.2, pier: 1.5, thick: 1.2, least: 3, ground: (x, q) => x < 74 && q < 77 ? s2 : -3.6, paint });
  arcade(z, 'East road', road, { width: 2 * LANE, parapet: 0, span: 8.4, pier: 1.6, thick: 1.2, least: 2.4, ground: x => x < 73.5 ? s2 : .3, paint });
  P.strip(z, 'East road core', 'stone', C.raise(C.part(C.offset(road, .75, 'left'), .1, C.lengthOf(C.offset(road, .75, 'left')) - .1), -.5), 5.4, { thick: 8.6 });
  for (const line of [LOOP, road]) site.keep(loop(C.offset(line, 3.9, 'left'), C.offset(line, 3.9, 'right')), { slope: 1.6, ledge: .6 });
  // THE SEA WALL, their outer side: from the flume's rim down the bank and round the loop, one line of sixty metres. (Its way at the bank
  // is the bank's own section.) Round the loop's head it is as high as a man: whoever is late, or jumps there, stays on the road
  const bank = section(S[1] - s1, full, round, 27), hub = [1, .9, .8, .5, .2, 0].map(k => { const { x, y } = bank.at(bank.length * k), d = Math.max(.15, bank.run - x); return [S[0] + u[0] * d + u[1] * .3, s1 + y, S[2] + u[1] * d - u[0] * .3] as Point; });
  const inner = Math.hypot(L0[0] - A[0], L0[2] - A[2]), v: XZ = [(L0[0] - A[0]) / inner, (L0[2] - A[2]) / inner];
  const edge = side(LOOP, 'right', LANE - .35), far = C.distances(edge), up = far.map(s => .55 + 1.45 * C.ramp(s, 12, 31) * (1 - C.ramp(s, 42, 55))), start = C.curve(hub), crest = C.lift(edge, (_, p, i) => p[1] + up[i]);
  parapet(z, 'Sea wall', C.join(start, edge), { ends: [false, true], deep: hub.length, high: p => up[C.nearest(edge, p[0], p[2])], bare: C.lengthOf(start) + 22 });
  z.walls('Sea wall face', { paint: 'stone-pale', bands: [[.5, 'tile']] }, C.between(C.offset(crest, .39, 'left'), 5, 23), { down: 'left', to: (_, _p, i) => LOOP.points[i + 5][1] + .01, foot: 0, solid: false, vert: false });
  // THE FISHING LINE: a bar that lies on the sea wall from the bastion on and, where the road bends away, goes straight on: out over the surf,
  // round the loop's head, and down over the beach to the wall of the East road. (Where it lies the wall has no edge of its own: one would
  // hold him on the road. It leaves the wall before that grows)
  const bar = C.spline([...C.raise(C.part(crest, 1, 19), .08).points.map(p => [p[0], p[2], p[1]] as const), [94.5, 88.1, 16.65], [98.4, 86.1, 16.2], [101.6, 83.1, 15.18], [103.8, 79.3, 14.05], [104.8, 75, 12.92], [104.5, 70.6, 11.79], [103, 66.5, 10.66], [100.3, 63, 9.53], [97, 60.2, 8.4], [93.6, 57.3, 7.31], [91.3, 55.4, 6.65], [89.3, 53.2, 6.04], [87.9, 50.5, 5.49], [87.3, 47.6, 5]], { step: 1.6 });
  z.rail(bar, { bare: true }); z.tube('Fishing line', 'rail-coral', C.thinned(bar, .05), .09, { sides: 5, solid: false });
  // (it stands on slim white posts at equal distances, clear of the gallery's bar in the surf and of the ways along the beach)
  for (const [m, low] of [[26, -5.4], [37, -5.4], [48, -5.6], [59, -2.9], [70, .9]] as const) { const q = C.pointAt(bar, m); z.put('Fishing posts', 'white', tube(C.curve([[q[0], low, q[2]], [q[0], q[1] - .06, q[2]]]), .13, 6, false), { solid: false }); }
  parapet(z, 'Loop wall', C.join(C.curve([[A[0] + v[0] * .8 - v[1] * .35, s1, A[2] + v[1] * .8 + v[0] * .35], [A[0] + v[0] * 2.4 - v[1] * .35, s1, A[2] + v[1] * 2.4 + v[0] * .35]]), side(LOOP, 'left', LANE - .35)));
  const out = side(road, 'right', LANE - .35), well = side(road, 'left', LANE - .35);
  parapet(z, 'Sea wall', C.part(out, .6, C.lengthOf(out) - 6), { bare: 5 }); parapet(z, 'Road wall', C.part(well, .6, C.reach(well, 79.6, 51.4).s), { bare: 99 }); // (no edge of its own: the Loose End lies on it, street.ts)
  // (between the bastion and the loop the terrace ends over a cove: a seat along its edge, and sand from the wall's foot into the surf)
  const E = last(side(LOOP, 'left')), seat = C.straight([E[0], s2, E[2]], [L0[0], s2, L0[2]], 20), m = C.lengthOf(seat); P.ledge(z, 'Cove seat', PALE, C.raise(C.offset(C.part(seat, .5, m - .3), .4, 'right'), .55), { width: .7, base: s2, edges: 'none' });
  z.ground('Cove', 'sand', { closed: true, points: [[72.4, 2.75, 66.6], [75.4, 2.7, 66.6], [75.6, 2.65, 70], [76.2, 2.65, 73], [77.2, 2.6, 76], [78.8, 2, 79], [79, 1.3, 82], [79.2, -1.6, 85], [78.2, -5.2, 89.5], [73.6, -5.2, 89.5], [71.4, 1, 84], [71.4, 2.6, 79], [69.6, 2.75, 74]] }, [], { spacing: 1e3 });
}
/** A low wall along a road's edge: both its edges are ground on. `line` is its middle, on the road; the first `deep` corners of it stand on
 * a bank, and go down to the bank's floor. An end that `ends` is cut stone, only its brow taken off: wheels would climb a nose that grows
 * out of the ground, and be caught on its side. It has no edges in its first `bare` metres. (They lie a hand before the stone: a wheel that
 * brushes the wall meets the edge first, and slides along it; the stone would throw him over to the other side) */
function parapet(z: Zone, name: string, line: Curve, { ends = [true, true], deep = 0, high = () => .55, bare = 0, wide = .7 }: { ends?: readonly [boolean, boolean]; deep?: number; high?: (p: Point) => number; bare?: number; wide?: number } = {}): void {
  const long = C.lengthOf(line), [a, b] = ends.map(e => e ? .3 : 0), over = (c: Curve, less = 0): Curve => C.lift(c, (_, p) => p[1] + high(p) - less), up = over(C.part(line, a, long - b)), floor = line.points[Math.max(0, deep - 1)][1];
  const top = C.curve([...(ends[0] ? [over(line, .16).points[0]] : []), ...up.points, ...(ends[1] ? [last(over(line, .16))] : [])]);
  P.ledge(z, name, PALE, top, { width: wide, edges: 'none', base: (_, p, i) => i < deep ? floor - .04 : C.reach(line, p[0], p[2]).y - .05 });
  if (bare < long) for (const s of ['left', 'right'] as const) z.rail(C.offset(C.part(up, bare, C.lengthOf(up) - .7), wide / 2 + .1, s), { bare: true });
}
/** A cheek at the end of a quarter: it follows the wall's own curve, a hand higher, and runs out into the deck. */
function cheek(z: Zone, end: readonly Point[], floor: number, side: 'left' | 'right', o: { wide?: number; top?: string; deck?: number } = {}): void {
  const { wide = .9, top = 'trim', deck = 1.2 } = o, [a, b] = [end[0], end[end.length - 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]), way = [(b[0] - a[0]) / l, (b[2] - a[2]) / l], over = (p: Point): number => .3 * (deck ? 1 : C.ramp(b[1] - p[1], 0, 1.6) * C.ramp(Math.hypot(p[0] - a[0], p[2] - a[2]), .8, 3.4)), line: Point[] = [[a[0] - way[0] * .4, floor + over(a) + .01, a[2] - way[1] * .4]];
  for (const p of end) { const q = line[line.length - 1]; if (Math.hypot(p[0] - q[0], p[2] - q[2]) > .12 && Math.hypot(b[0] - p[0], b[2] - p[2]) > .06) line.push([p[0], p[1] + over(p), p[2]]); }
  line.push([b[0], b[1] + (deck ? .3 : .015), b[2]]); if (deck) line.push([b[0] + way[0] * deck, b[1] + .3, b[2] + way[1] * deck]);
  P.ledge(z, 'Cheek', { top, side: 'stone' }, C.offset(C.curve(line), wide / 2, side), { width: wide, base: floor, edges: 'none' });
}
/** THE GARDEN in the flume's bend: a horseshoe of planters behind the slab, highest in its middle, round a tree. (None is near the flume's
 * inner `rim`, nor as high: whoever cuts the bend flies over them.) */
function garden(z: Zone, [x0, z0]: XZ, floor: number, rim: Curve): void {
  // (half a round towards the flume: a bed at the height of a seat, and a smaller one over it)
  for (const [r, high] of [[3.6, .5], [2.35, 1.1]] as const) {
    const n = 16, outline: Curve = { closed: true, points: Array.from({ length: n + 1 }, (_, i): Point => { const a = C.lerp(-92, 92, i / n) * Math.PI / 180; return [x0 + Math.sin(a) * r, floor + high, z0 + Math.cos(a) * r]; }) };
    z.block('Planter', { top: 'trim', side: 'stone' }, outline, floor - .1); z.ground('Planter bed', 'grass', C.raise(C.offset(outline, .24, 'in'), .05), [], { spacing: 2, solid: false, shadow: false });
  }
  z.palm([x0 - .5, floor + 1, z0 + 1.2], 8.4, 70); z.palm([x0 + .8, floor + 1, z0 + .8], 6.4, 250);
  for (const [kind, a, r, size] of [['broadleaf', -66, 3, 1], ['fern', -34, 3, .9], ['broadleaf', -4, 3, 1.1], ['flowers', 24, 3, .9], ['broadleaf', 48, 3, 1], ['fern', 74, 3, .9], ['fern', -50, 1.5, .9], ['flowers', 4, 1.6, .9], ['fern', 52, 1.5, .9]] as const) { const x = x0 + Math.sin(a * Math.PI / 180) * r, q = z0 + Math.cos(a * Math.PI / 180) * r; if (C.reach(rim, x, q).distance > 2.4) z.plant(kind, [x, floor + (r > 2.35 ? .5 : 1.1), q], size, a * 7); }
}
/** A slab of stone, six-sided, its long edges along a bearing, both of them to grind on. */
function slab(z: Zone, at: XZ, way: number, [wide, long]: XZ, top: number, floor: number): void {
  const p = frame(at, way), w = wide / 2, l = long / 2, k = l - wide * .2887;
  z.block('Garden slab', { top: 'terrace', side: 'stone' }, { closed: true, points: ([[l, 0], [k, w], [-k, w], [-l, 0], [-k, -w], [k, -w]] as const).map(([a, r]) => p(a, r, top)) }, floor);
  for (const r of [-1, 1]) { z.rail(C.straight(p(-k, r * w, top), p(k, r * w, top), 1e3), { bare: true }); stripe(z, 'Garden slab', 'trim', C.straight(p(-k, r * (w - .13), top), p(k, r * (w - .13), top), 1e3), .26, .02); }
}
