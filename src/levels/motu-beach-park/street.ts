import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { hang } from '../../parkKit/pictures';
import type { Zone } from '../../parkKit/plan';
import { stripe } from '../../parkKit/shore';
import { pane } from '../../parkKit/surfaces';
import { BRIDGE, EAST_COAST, EAST_ROAD, GALLERY, PROCESSION, SECOND, Y, bank, levee, pro, xz } from './lines';
import { boardsLeaning, coolBox } from './props/beach';
import { bunting, festoon, flagPole } from './props/event';
import { level, type Site } from './site';

// THE EAST STREET: a plaza at the height of the river's bank, between the lowest terrace wall, the lagoon and the arena, and the
// bridge that carries the Procession over the river's east arm.
//
// Two blocks stand beside the Procession, and each has one side square to it and one side parallel to its own water: THE PROW in
// the west, a planted wedge that parts the flow like a bow, and THE MARKET in the east, a stone platform under a folded canopy.
// Between them and over the bridge runs THE LONG GRIND, from the terrace to the temple's court.

/** A place in the street: metres down the Procession, metres to its right. */
type Place = readonly [s: number, r: number];
const G: number = Y.bank, TIER = .8, LEAN = PROCESSION * Math.PI / 180, WALL = 'teal', CAP = 'trim';
const on = ([s, r]: Place, y = G): Point => pro(s, r, y);
const line = (y: number, ...places: Place[]): Curve => C.curve(places.map(p => on(p, y)));
const area = (y: number, ...places: Place[]): Curve => C.curve(places.map(p => on(p, y)), true);
/** How far to the right of the Procession a meridian lies, `s` metres down it. */
const meridian = (x: number, s: number): number => (x - 3 - Math.sin(LEAN) * s) / Math.cos(LEAN);

/** A wall on a plinth under a cap that stands out over it, along its own top edge: its outside is on the right of the line (`out` -1: on its
 * left), or all round a closed one. Its edge is ground on. Returns the inner edge of the cap. */
function capped(z: Zone, name: string, top: Curve, base: number, o: { wide?: number; edge?: boolean; side?: string; out?: 1 | -1 } = {}): Curve {
  const { wide = .5, edge = true, side = WALL } = o, k = o.out ?? (top.closed ? C.turning(top) > 0 ? -1 : 1 : 1);
  z.loft(name, [CAP, CAP, side, CAP, CAP, CAP], top, (_, p) => { const h = base - p[1]; return [[0, h], [0, h + .16], [-.07 * k, h + .16], [-.07 * k, -.16], [0, -.16], [0, 0], [-wide * k, 0]]; }, { closed: false });
  if (edge) z.rail(top, { bare: true });
  return C.offset(top, wide, k > 0 ? 'left' : 'right');
}
/** The one slope everything here is ridden up by: metres in from its toe, metres up. It has no curve that a board would take for a quarter, for
 * whoever lets it run from the rim meets it with thirty metres a second, and whoever comes from the lagoon with five. */
const SLOPE = [[0, .015], [.9, .13], [1.9, .4], [3.2, .8], [5.3, 1.6]] as const, HEAD = .7;
/** That slope `tall` metres up from its toe, `s` metres down the Procession, northward (`way` -1: southward); `west` and `east` say from which
 * height on its sides stand free. What one sees of a side stops nobody, and what stops stands two hands lower: the board looks for walls well
 * ahead of itself, and would find the sides of its own slope on the way up. Its head is level for `HEAD` metres before any wall begins, for the
 * same reason. (`soft`: nothing stops there at all.) Returns how far down the Procession it ends. */
function slope(z: Zone, name: string, s: number, from: number, to: number, tall: number, sides: { west?: number; east?: number; soft?: boolean; paint?: string }, way: 1 | -1 = 1): number {
  const k = SLOPE.findIndex(([, y]) => y >= tall - .01), [x0, y0] = SLOPE[k - 1], [x1, y1] = SLOPE[k], head = C.lerp(x0, x1, (tall - y0) / (y1 - y0)), end = head + HEAD, LOW = .45;
  const up = [...SLOPE.slice(0, k), [head, tall] as const, [end, tall] as const];
  z.loft(name, 'basalt', way > 0 ? line(G, [s, to], [s, from]) : line(G, [s, from], [s, to]), up.map(([x, y]): [number, number] => [x, y]), { closed: false, caps: false, crease: 14, rock: true });
  for (const [r, out, low] of [[from, -1, sides.west], [to, 1, sides.east]] as const) {
    if (low === undefined) continue;
    const side = (drop: number): Point[] => { const top = up.map(([x, y]) => [x, y - drop] as const).filter(([, y]) => y >= low - .01 && y > 0); return top.length < 2 ? [] : [on([s + way * top[0][0], r], G + low), ...top.map(([x, y]) => on([s + way * x, r], G + y)), on([s + way * end, r], G + low)]; };
    const facing = [Math.cos(LEAN) * out, Math.sin(LEAN) * out] as const, below = side(LOW);
    z.put(`${name} side`, sides.paint ?? WALL, pane(side(0), facing), { solid: false }); if (below.length && !sides.soft) z.put(`${name} side`, WALL, pane(below, facing), { visible: false, rock: true });
  }
  return s + way * end;
}

/** `wall` is the foot of the terrace wall behind it. */
export function street(site: Site, wall: Curve): void {
  const { plan } = site;
  floor(site, plan.zone('East street'), wall); bridge(plan.zone('Bridge')); prow(plan.zone('Prow')); market(plan.zone('Market'));
  // (the hubbas of the flight behind end in a nose each: whoever grinds home over the river along the Prow or the Market is in line with them)
  for (const r of [-4, 4]) slope(plan.zone('Market'), 'Flight 3 nose', 69.7, r - .5, r + .5, .5, { west: 0, east: 0, soft: true, paint: 'stone-pale' }, -1);
  quay(plan.zone('Quay')); undercroft(plan.zone('Undercroft'));
}

function floor(site: Site, z: Zone, wall: Curve): void {
  const end = EAST_COAST.points[EAST_COAST.points.length - 1], inner = bank([58.2, 22.7], [-1, 36]), low = levee(G, 2, 8), { from, half } = BRIDGE;
  // (the bank's lip on both sides of the bridge: the bridge begins where the street ends)
  const far = C.distances(inner), right = (p: Point): number => (p[0] - 3) * Math.cos(LEAN) + (p[2] - 77) * Math.sin(LEAN), cross = (r: number): number => { const i = inner.points.findIndex((p, k) => k > 0 && p[2] < 0 && right(p) < r), a = right(inner.points[i - 1]), b = right(inner.points[i]); return C.lerp(far[i - 1], far[i], (r - a) / (b - a)); };
  const east = C.part(inner, 0, cross(half)), west = C.part(inner, cross(-half), far[far.length - 1]);
  z.ground('East street', 'plaza', C.plot(wall, [10.6, G, 25.4], [6.2, 1, 36], [2.2, .1, 46], [-.4, 0, 46.2], [-.4, 0, 44.4], C.reverse(west), on([from, -half]), on([from, half]), C.reverse(east), [58.2, G, 26], [70, G, 26], [84, G, 26], end, [88.1, G, 40.67], [87, G, 43], [86, G, 48], [80, G, 58], [73.6, G, 66], [70, G, 76]), [],
    { spacing: 4, relief: (x, q, y) => x < 11 && q > 16 ? y : Math.min(G, C.lerp(low(x, q), y, q > 6 && x < 16 ? C.ramp(q, 6, 16) : 0)) });
  site.keep(level(C.plot(SECOND, [10.6, 0, 25.4], [5.4, 0, 36], [1.4, 0, 46], C.reverse(inner), [88.6, 0, 24], [89, 0, 40], [84, 0, 52], [76, 0, 64]), G));
}

/** THE BRIDGE: eight metres wide and level, with nothing standing in the river: it hangs in two arched girders. Its parapets are low and
 * broad, and are ground on from bank to bank. */
function bridge(z: Zone): void {
  const { from, to, half } = BRIDGE, rail = 3.85, w = .35, way = (a: number, b: number, r: number, y: number, step: number): Curve => C.straight(on([a, r], y), on([b, r], y), step), bow = (q: number): number => C.lerp(-.6, 2.5, 1 - ((q - 100.3) / 10.2) ** 2);
  // (its deck comes up out of the paving on both banks: with an edge there, however low, one could get in under it)
  P.strip(z, 'Bridge', 'deck', C.curve([[-1, -.05], [-.4, 0], [.2, .05], [.8, .1]].flatMap(([q, y]) => [[from + q, y], [to - q, y]]).concat(Array.from({ length: 9 }, (_, i) => [C.lerp(from + 3, to - 3, i / 8), .1])).sort((m, n) => m[0] - n[0]).map(([q, y]) => on([q, 0], G + y))), half * 2, { thick: .5, side: 'timber' });
  // (the river's two lips run on beneath it. Whoever crosses a lip slowly drops in over it, through the deck, unless the first thing in front of
  // its wall is something else: so one plank stands before each, inside the deck)
  for (const [a, b, d] of [[89.45, 91.1, 1], [109.35, 111.3, -1]] as const) { const p = on([a, -4.3]), q = on([b, 4.3]); z.put('Bridge plank', 'timber', pane([[p[0], G - .75, p[2]], [q[0], G - .75, q[2]], [q[0], G + .02, q[2]], [p[0], G + .02, p[2]]], [(q[2] - p[2]) * d, (p[0] - q[0]) * d]), { visible: false, rock: true }); }
  for (const k of [-1, 1]) {
    const name = `Parapet ${k < 0 ? 'west' : 'east'}`;
    // (one can roll up onto it as well: whoever comes off the flight's own ledge is in line with it)
    const [a, b] = [slope(z, `${name} nose`, from - 3.9, k * rail - w, k * rail + w, TIER, { west: 0, east: 0, soft: true }), slope(z, `${name} nose`, to + 4.2, k * rail - w, k * rail + w, TIER, { west: 0, east: 0, soft: true }, -1)], top = way(a, b, k * rail, G + TIER, 1e3);
    z.loft(name, CAP, top, [[w, 0], [-w, 0]], { closed: false, rock: true });
    const side = (n: string, l: Curve, e: number): void => { const ribs: [number, number][] = [[w * e, 0], [w * e, -.16], [(w - .07) * e, -.16], [(w - .07) * e, -TIER - .5]]; z.loft(n, e < 0 ? [CAP, CAP, WALL] : [WALL, CAP, CAP], l, e < 0 ? ribs : ribs.reverse(), { closed: false, solid: false, crease: 1, faces: e > 0 ? 'right' : 'left' }); };
    for (const e of [1, -1]) { side(name, top, e); z.rail(C.offset(top, w, e > 0 ? 'right' : 'left'), { bare: true, name: 'Edge' }); }
    // (what stops a rider beside it begins as a thin fin in the middle of its nose and widens over five metres, so that it turns him aside)
    const fin = [[-1.8, .01, .04], [-.7, .35, .12], [-.01, .35, .17], [0, TIER - .03, .17], [2.8, TIER - .03, w - .02]] as const, core = [...fin.map(([q, y, u]) => [a + q, y, u] as const), ...fin.map(([q, y, u]) => [b - q, y, u] as const).reverse()];
    z.loft(`${name} core`, WALL, C.curve(core.map(([q, y]) => on([q, k * rail], G + y))), (_, p) => { const u = core[core.findIndex(([q]) => Math.hypot(on([q, k * rail])[0] - p[0], on([q, k * rail])[2] - p[2]) < .005)][2], h = G - .5 - p[1]; return [[u, h], [u, 0], [-u, 0], [-u, h]]; }, { visible: false, rock: true });
    // (from bank to bank under the deck, with a post to it every other metre or so)
    z.loft('Bridge girder', 'timber', C.curve(Array.from({ length: 13 }, (_, i) => { const q = C.lerp(89.3, 111.3, i / 12); return on([q, k * 3.55], bow(q)); })), [[.17, -.5], [.17, 0], [-.17, 0], [-.17, -.5]]);
    for (const q of [91.6, 94, 96.6, 104, 106.6, 109]) z.turned('Bridge girder', 'timber', xz(on([q, k * 3.55])), [[.12, 0], [.12, G - .3 - bow(q)]], { y: bow(q) - .1, sides: 4 });
  }
  for (const q of [91.6, 94, 96.6, 104, 106.6, 109]) z.loft('Bridge beam', 'timber', C.curve([on([q, -3.8], G - .39), on([q, 3.8], G - .39)]), [[.13, -.3], [.13, 0], [-.13, 0], [-.13, -.3]]);
  // (the middle beam reaches out on both sides and carries the lanterns: on the banks they would stand where people fly into the river)
  z.loft('Bridge beam', 'timber', C.curve([on([100.3, -5.6], G - .39), on([100.3, 5.6], G - .39)]), [[.22, -.34], [.22, 0], [-.22, 0], [-.22, -.34]]);
  for (const k of [-1, 1]) lamp(z, on([100.3, k * 5.15], G - .39));
}
/** A carved post with a lantern on its head. */
function lamp(z: Zone, [x, y, q]: Point): void {
  z.turned('Lamp post', 'carved', [x, q], [[.3, 0], [.34, .3], [.2, .5], [.17, 3.3], [.3, 3.5]], { y, sides: 8 });
  z.turned('Lamp', 'lamp', [x, q], [[.22, 0], [.36, .3], [.3, .72]], { y: y + 3.5, sides: 8, solid: false });
  z.turned('Lamp cap', 'coral', [x, q], [[0, 0], [.52, 0], [.3, .3], [.08, .5], [0, .85]], { y: y + 4.2, sides: 8, solid: false });
}

/** THE PROW: a wedge of planted ground whose point looks up at the mountain. Its east side is a ledge along the Procession, its west side
 * one along the lagoon. */
function prow(z: Zone): void {
  const top = G + TIER, S = slope(z, 'Prow nose', 71, -6.8, -4.2, TIER, { west: 0, east: 0 }), plan = area(top, [S, -4.2], [81, -4.2], [81, -10.4], [S, -6.8]), bed = C.offset(plan, 1.1, 'in');
  capped(z, 'Prow', line(top, [S, -4.2], [81, -4.2], [81, -10.4], [S, -6.8]), G, { wide: 1.1, edge: false }); z.face('Prow foot', CAP, C.lift(plan, G + .02), G - .4, 'out'); 
  // (no line lies across the head of the slope: it would trip whoever rolls up)
  for (const [a, b] of [[[81, -5.6], [81, -10.4]], [[S, -6.8], [80.6, -10.17]]] as const) z.rail(line(top, a, b), { bare: true });
  // (its ledge comes down at the far end too, beside the nose of the bridge's parapet: whoever grinds home over the river drops onto it)
  slope(z, 'Prow nose', 84.9, -5.3, -4.2, TIER, { west: 0, east: 0, soft: true }, -1);
  z.rail(C.curve([on([71.4, -4.2], G + .08), on([S, -4.2], top), on([81, -4.2], top), on([84.5, -4.2], G + .08)]), { bare: true });
  z.ground('Prow', CAP, area(top - .012, [S, -4.4], [S + 1.8, -4.4], [S + 1.8, -7.4], [S, -6.7]), []); z.ground('Prow bed', 'grass', bed, [], { spacing: 1.4, relief: (_x, _z, y) => y + .3 });
  // (what grows and stands in it keeps a rider's width off the ledge along the Procession, and out of his camera's way)
  flagPole(z, 'Prow flag', [...on([79.8, -9], top + .1), 193.3], 'flag-swell', { height: 9.8, bow: -2.2 }); z.palm(on([77.6, -7.3], top + .2), 8.6, 250);
  for (const [kind, s, r, size] of [['broadleaf', 79.4, -7.7, 1.2], ['broadleaf', 78.3, -8, 1.1], ['fern', 76.5, -6.9, 1], ['flowers', 79.6, -6.6, 1], ['flowers', 77.4, -6.5, .9], ['fern', 78.6, -6.8, .9], ['flowers', 75.8, -6.4, .8]] as const) z.plant(kind, on([s, r], top + .22), size, s * 77);
}

/** THE MARKET: a stone platform of two levels. From the south a bank and a quarter, from the west a ledge, eastward steps to the arena,
 * and northward an edge over the street. */
function market(z: Zone): void {
  const deck = G + 2 * TIER, stage = G + 3 * TIER, W = 6.5, M = 12.3, E = 36, STAIR = 33, S0 = 72.6, FOOT = 71.2, S2 = 77.3, N = 82.5, L = 81, e = (q: number): number => meridian(E, q), d = (q: number): number => meridian(STAIR, q);
  // its west tier, a ledge along the Procession that begins as a bank
  const A = slope(z, 'Market bank', FOOT, 4.2, W, TIER, { west: 0 });
  capped(z, 'Market ledge', line(G + TIER, [L, W], [L, 4.2], [A, 4.2]), G, { wide: .85, edge: false }); z.ground('Market ledge', CAP, area(G + TIER, [A, 5.05], [L - .85, 5.05], [L - .85, W], [A, W]), []); z.rail(C.curve([on([FOOT + .4, 4.2], G + .08), on([A, 4.2], G + TIER), on([L, 4.2], G + TIER), on([L + 3.5, 4.2], G + .08)]), { bare: true }); // (from the foot of the bank, where whoever comes off the hubba lands, and down again towards the bridge)
  slope(z, 'Market bank', L + 3.9, 4.2, 5.05, TIER, { west: 0, east: 0, soft: true }, -1);
  // the bank up to its deck, in line with the bank from the terrace
  const S1 = slope(z, 'Market bank', FOOT, W, M, 2 * TIER, { west: TIER, east: 0 });
  z.ground('Market deck', 'terrace', area(deck, [S1, M], [S2, M], [S2, d(S2)], [N - 1, d(N - 1)], [N - .5, d(N - 1)], [N - .5, W + .5], [S1, W + .5]), [], { spacing: 4 });
  // the deck's edge over the ledge, round the corner, and on past the steps
  capped(z, 'Market edge', line(deck, [S1, W], [N, W], [N, e(N)], [N - 1, e(N - 1)], [N - 1, d(N - 1)]), G, { wide: .5, out: -1 }); stripe(z, 'Market edge', CAP, C.straight(on([N - .5, d(N - 1) + .1], deck), on([N - .5, e(N) - .4], deck), 1e3), .2, -.03); // (where the edge comes back along itself, its own stone lies under the joint)
  // the stage, with its quarter towards the terrace wall
  const lip = line(stage, [S0, M], [S0, (M + e(S0)) / 2], [S0, e(S0)]), rim = capped(z, 'Market stage', line(stage, [S0, e(S0)], [S2, e(S2)], [S2, M], [S0, M]), G, { wide: .45 });
  z.ground('Market stage', 'terrace', C.plot(C.part(lip, 0, C.lengthOf(lip) - .47), { points: rim.points.slice(1), closed: false }), [], { spacing: 4 }); // (the lip's last piece lies under the edge's cap)
  P.ramp(z, 'Market quarter', { paint: 'mat', bands: [[.45, 'band']] }, lip, { down: 'right', to: G, steepest: 90, foot: 2.2, side: WALL });
  // the steps down to the arena
  const mid = (S2 + N - 1) / 2, x = on([mid, d(mid)]), flight = P.stairs(z, 'Market steps', { at: [STAIR, x[2]], top: deck, way: 90, width: 4.4, steps: 7, rise: 1.6 / 7, run: .48, paint: { tread: 'tread', riser: 'riser', side: WALL } });
  P.handrail(z, flight, 0, { over: .85, before: .1, after: 1.4, paint: 'rail-coral' });
  // what it says
  hang(z, 'Market sign', 'strip-wave', on([N + .0, 10.1], G + .2).map((v, i) => v + [-.07 * Math.sin(LEAN), 0, .07 * Math.cos(LEAN)][i]) as unknown as Point, PROCESSION, { wide: 6, tall: 1.2 });
  const side = on([(S0 + S2) / 2, e((S0 + S2) / 2)]); hang(z, 'Market sign', 'tag-wave', [E - .07, G + .2, side[2]], 90, { wide: 4.4, tall: 2 });
  // the canopy, folded like a paper boat
  const folds = 6, wide = 5.8, n = folds + 1, across: [number, number][] = Array.from({ length: n }, (_, i) => [wide / 2 - wide * i / folds, i % 2 ? .95 : 0]), hue = (i: number): string => i % 2 ? 'cream' : 'coral';
  z.loft('Canopy', [...across.slice(1).map((_, i) => hue(i)), 'cream', ...across.slice(1).map((_, i) => hue(folds - 1 - i)), 'coral'], line(stage + 4.6, [S0 + 1.3, 14.2], [S2 + 1.2, 14.2]), [...across, ...across.map(([r, y]): [number, number] => [r, y - .08]).reverse()], { solid: false });
  for (const [q, r] of [[S0 + 1.7, 12.9], [S0 + 1.7, 15.9], [S2 - .5, 12.9], [S2 - .5, 15]] as const) z.turned('Canopy post', 'timber', xz(on([q, r])), [[.13, 0], [.1, 4.9]], { y: stage, sides: 6 });
  for (const [q, r, k, paint] of [[75, 15.65, 1, 'yellow'], [75.9, 15.5, .9, 'coral'], [76.75, 14.2, 1.05, 'mint'], [75.55, 14.75, .75, 'yellow']] as const) basket(z, on([q, r], stage), k, paint);
  bunting(z, 'Market bunting', on([S2 + 1, 11.9], stage + 5.5), on([79.8, -9.4], 13), { sag: 1.2 });
}
/** A basket of fruit. */
function basket(z: Zone, [x, y, q]: Point, k: number, fruit: string): void {
  z.turned('Basket', 'bamboo', [x, q], [[.36 * k, 0], [.5 * k, .5 * k], [.42 * k, .5 * k]], { y, sides: 8 });
  z.turned('Fruit', fruit, [x, q], [[.44 * k, .46 * k], [.36 * k, .72 * k], [.18 * k, .9 * k], [0, .95 * k]], { y, sides: 7, solid: false });
}

/** THE QUAY: the corridor under the terrace wall. A rail bent along the arena's rim, eight metres off it. */
function quay(z: Zone): void {
  z.rail(C.spline([[42, 23.8], [45.8, 27], [50, 28.8], [54.8, 28.8]], { y: G + .55, step: 1.6 }), { paint: 'rail-coral', height: .55, posts: 2.6 });
}

/** THE UNDERCROFT: a yard in the shade between the terrace wall, the gallery's piers and the road that comes down under its great arch. At its
 * end a deck of pool blocks lies level with the road: a quarter in front of the great arch, and in front of the little one a bank, through which
 * one gets into THE KEYHOLE, a walled garden nobody sees from the street. */
function undercroft(z: Zone): void {
  const D = G + 2 * TIER, X = 74.2, LIP = 45.3, BANK = 46, road = C.offset(EAST_ROAD, 3.5, 'left'), kerb = C.nearest(road, 80.6, 48.4), south = C.between(road, C.nearest(road, 74.2, 59), C.nearest(road, 80.9, LIP + .2));
  const lip = C.straight([X, D, LIP], [80.95, D, LIP], 1.2), axis = C.spline(GALLERY.points.map(p => [p[0], p[2]] as const), { step: .5 });
  P.ramp(z, 'Undercroft quarter', { paint: 'cream', bands: [[.34, 'navy']] }, lip, { down: 'left', to: G, foot: 1.5, side: 'stone', coping: { paint: 'white', radius: .11 }, open: ['first', 'last'] });
  z.ground('Undercroft deck', 'basalt', C.plot(C.straight([69.6, D, BANK], [X, D, BANK], 1e3), lip, C.lift(C.reverse(south), D), [69.3, D, 59.5]), [], { spacing: 6 });
  // the bank to the little arch: it runs into the terrace's wall on its one side and falls off into the quarter on its other
  const down = [...SLOPE].reverse().map(([x, y]) => [5.3 - x, y - 2 * TIER] as const);
  z.loft('Undercroft bank', 'cream', C.straight([69.4, D, BANK], [X, D, BANK], 1e3), down.map(([x, y]): [number, number] => [-x, y]), { closed: false, caps: false, crease: 14, rock: true });
  z.loft('Undercroft bank', 'cream', C.curve(down.map(([x, y]) => [X, D + y, BANK - x])), (_, p) => [[0, 0], [-(p[1] - G) * 1.25, G - p[1] + .01]], { closed: false, caps: false, rock: true });
  // the road's edge, a ledge that grows out of the road and goes down with it into the street
  // (with a corner of its own where the deck beside it ends: up to there it lies above the deck)
  const whole = C.between(road, kerb, road.points.length - 1), m = C.reach(whole, 80.95, LIP - .05).s, edge = { closed: false, points: [...C.part(whole, 0, m).points, ...C.part(whole, m, C.lengthOf(whole)).points.slice(1)] };
  P.ledge(z, 'Road ledge', { top: 'coral', side: 'stone' }, C.lift(edge, (t, p) => Math.max(p[2] > LIP - .1 ? D + .02 : 0, p[1] + .03 + .47 * Math.min(1, t / .17, (1 - t) / .17))), { width: .5, base: G });
  barrier(z, C.straight([72.5, G, 36.6], [72.6, G, 29.6], 1e3)); barrier(z, C.straight([78.6, G, 41], [78.9, G, 34], 1e3));
  // lights from the little arch to the great one
  const face = C.offset(axis, 3.2, 'left'), a = C.pointAt(face, .9), b = C.pointAt(face, 11), crown = C.pointAt(face, 20);
  festoon(z, 'Undercroft lights', [C.lerp(a[0], b[0], .2), 9, C.lerp(a[2], b[2], .2) - .1], [crown[0], 9.5, crown[2] - .15], { sag: 1.35 }); bunting(z, 'Undercroft bunting', [b[0] + .2, 9.1, b[2] - .3], [crown[0] + 3.4, 9.6, crown[2] - 3.1], { sag: 1.1 });
  boardsLeaning(z, 'Undercroft boards', [77.6, D, 50.4, 70], { count: 3, seed: 4, room: 4 }); coolBox(z, 'Undercroft box', [77.45, D, 48.5, 66], { paint: 'yellow' });
  // THE KEYHOLE: a pocket behind the little arch, a sunny quarter round its end under the road, with the writing over it that one sees from the yard
  P.ramp(z, 'Keyhole wall', 'sun', C.lift(C.offset(C.between(road, C.nearest(road, 68.6, 61.4), C.nearest(road, 76.7, 56.5)), .03, 'left'), D + 2 * TIER), { down: 'left', to: D, foot: 1.7, side: 'stone', coping: false, open: ['first'] });
  const [p, q] = [[69.9, 61.02], [73.5, 59.46]] as const; hang(z, 'Undercroft tag', 'tag-fire', [(p[0] + q[0]) / 2, D + 1.72, (p[1] + q[1]) / 2], 360 - Math.atan2(p[1] - q[1], q[0] - p[0]) * 180 / Math.PI, { wide: 3, tall: 1.58, lift: .03 });
  z.palm([77.7, D, 54], 11, 30); for (const [kind, x, q, size] of [['broadleaf', 77.2, 54.9, 1.3], ['fern', 78.2, 53.2, 1.1], ['flowers', 76.9, 54.1, .9]] as const) z.plant(kind, [x, D, q], size, x * 77);
}
/** A road barrier, waist-high, ground on along its top. */
function barrier(z: Zone, foot: Curve): void {
  z.loft('Barrier', ['cream', 'cream', 'cream', 'coral', 'cream'], foot, [[.36, 0], [.36, .12], [.2, .36], [.13, .82], [-.13, .82], [-.2, .36], [-.36, .12], [-.36, 0]], { crease: 12 });
  z.rail(C.raise(foot, .82), { bare: true });
}
