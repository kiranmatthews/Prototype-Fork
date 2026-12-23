import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';
import { stripe } from '../../parkKit/shore';
import { pane, surface } from '../../parkKit/surfaces';
import { BRIDGE, EAST_COAST, EAST_ROAD, PARADE, SECOND, Y, bank, levee, pro, xz } from './lines';
import { coolBox, peakTent, tableWithBottles } from './props/contest';
import { lawnBed, treePit } from './props/street';
import { barrier, box, framed, type Place as Spot } from './props/town';
import { level, type Site } from './site';

// THE EAST STREET: a square at the height of the baths' bank, between the lowest terrace wall, the pool and the arena, and the
// footbridge that carries the Parade over the baths' east arm.
//
// Two blocks stand beside the Parade, and each has one side square to it and one side parallel to its own water: THE PROW in
// the west, a planted wedge whose point looks up the steps, and THE MARKET in the east, a stone platform under a folded canopy.
// Between them and over the bridge runs THE LONG GRIND, from the terrace to the forum's court.

/** A place in the street: metres down the Parade, metres to its right. */
type Place = readonly [s: number, r: number];
const G: number = Y.bank, TIER = .8, LEAN = PARADE * Math.PI / 180, WALL = 'stone', CAP = 'trim';
const on = ([s, r]: Place, y = G): Point => pro(s, r, y);
const line = (y: number, ...places: Place[]): Curve => C.curve(places.map(p => on(p, y)));
const area = (y: number, ...places: Place[]): Curve => C.curve(places.map(p => on(p, y)), true);
/** How far to the right of the Parade a meridian lies, `s` metres down it. */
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
 * whoever lets it run from the rim meets it with thirty metres a second, and whoever comes from the baths with five. */
const SLOPE = [[0, .015], [.9, .13], [1.9, .4], [3.2, .8], [5.3, 1.6]] as const, HEAD = .7;
/** That slope `tall` metres up from its toe, `s` metres down the Parade, northward (`way` -1: southward); `west` and `east` say from which
 * height on its sides stand free. What one sees of a side stops nobody, and what stops stands two hands lower: the board looks for walls well
 * ahead of itself, and would find the sides of its own slope on the way up. Its head is level for `HEAD` metres before any wall begins, for the
 * same reason. (`soft`: nothing stops there at all.) Returns how far down the Parade it ends. */
function slope(z: Zone, name: string, s: number, from: number, to: number, tall: number, sides: { west?: number; east?: number; soft?: boolean; paint?: string }, way: 1 | -1 = 1): number {
  const k = SLOPE.findIndex(([, y]) => y >= tall - .01), [x0, y0] = SLOPE[k - 1], [x1, y1] = SLOPE[k], head = C.lerp(x0, x1, (tall - y0) / (y1 - y0)), end = head + HEAD, LOW = .45;
  const up = [...SLOPE.slice(0, k), [head, tall] as const, [end, tall] as const];
  z.loft(name, 'concrete-mid', way > 0 ? line(G, [s, to], [s, from]) : line(G, [s, from], [s, to]), up.map(([x, y]): [number, number] => [x, y]), { closed: false, caps: false, crease: 14, rock: true });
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
  floor(site, plan.zone('East street'), wall); bridge(site, plan.zone('Bridge')); prow(plan.zone('Prow')); market(plan.zone('Market')); court(site);
  // (the hubbas of the flight behind end in a nose each: whoever grinds home over the bridge along the Prow or the Market is in line with them)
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

/** THE BRIDGE: eight metres wide and level, with nothing standing in the pool: it hangs in two arched girders. Its parapets are low and
 * broad, and are ground on from bank to bank. */
function bridge(site: Site, z: Zone): void {
  const { from, to, half } = BRIDGE, rail = 3.85, w = .35, way = (a: number, b: number, r: number, y: number, step: number): Curve => C.straight(on([a, r], y), on([b, r], y), step), bow = (q: number): number => C.lerp(-.6, 2.5, 1 - ((q - 100.3) / 10.2) ** 2);
  // (its deck comes up out of the paving on both banks: with an edge there, however low, one could get in under it)
  P.strip(z, 'Bridge', 'deck', C.curve([[-1, -.05], [-.4, 0], [.2, .05], [.8, .1]].flatMap(([q, y]) => [[from + q, y], [to - q, y]]).concat(Array.from({ length: 9 }, (_, i) => [C.lerp(from + 3, to - 3, i / 8), .1])).sort((m, n) => m[0] - n[0]).map(([q, y]) => on([q, 0], G + y))), half * 2, { thick: .5, side: 'timber' });
  // (the pool's two lips run on beneath it. Whoever crosses a lip slowly drops in over it, through the deck, unless the first thing in front of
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
  // (the middle beam reaches out on both sides and carries the lamps: on the banks they would stand where people fly into the pool)
  z.loft('Bridge beam', 'timber', C.curve([on([100.3, -5.6], G - .39), on([100.3, 5.6], G - .39)]), [[.22, -.34], [.22, 0], [-.22, 0], [-.22, -.34]]);
  site.town.stand('lamp', ...[-1, 1].map(k => [...on([100.3, k * 5.3], G - .39), PARADE - 90 * k] as const));
}

/** THE PROW: a wedge of planted ground whose point looks up at the hill. Its east side is a ledge along the Parade, its west side
 * one along the pool. */
function prow(z: Zone): void {
  const top = G + TIER, S = slope(z, 'Prow nose', 71, -6.8, -4.2, TIER, { west: 0, east: 0 }), plan = area(top, [S, -4.2], [81, -4.2], [81, -10.4], [S, -6.8]), bed = C.offset(plan, 1.1, 'in');
  capped(z, 'Prow', line(top, [S, -4.2], [81, -4.2], [81, -10.4], [S, -6.8]), G, { wide: 1.1, edge: false }); z.face('Prow foot', CAP, C.lift(plan, G + .02), G - .4, 'out'); 
  // (no line lies across the head of the slope: it would trip whoever rolls up)
  for (const [a, b] of [[[81, -5.6], [81, -10.4]], [[S, -6.8], [80.6, -10.17]]] as const) z.rail(line(top, a, b), { bare: true });
  // (its ledge comes down at the far end too, beside the nose of the bridge's parapet: whoever grinds home over the bridge drops onto it)
  slope(z, 'Prow nose', 84.9, -5.3, -4.2, TIER, { west: 0, east: 0, soft: true }, -1);
  z.rail(C.curve([on([71.4, -4.2], G + .08), on([S, -4.2], top), on([81, -4.2], top), on([84.5, -4.2], G + .08)]), { bare: true });
  z.ground('Prow', CAP, area(top - .012, [S, -4.4], [S + 1.16, -4.4], [S + 1.16, -7.2], [S, -6.7]), []); z.ground('Prow bed', 'grass', bed, [], { spacing: 1.4, relief: (_x, _z, y) => y + .3 });
  // (what grows and stands in it keeps a rider's width off the ledge along the Parade, and out of his camera's way)
  for (const [kind, s, r, size] of [['broadleaf', 79.4, -7.7, 1.2], ['broadleaf', 78.3, -8, 1.1], ['fern', 76.5, -6.9, 1], ['flowers', 79.6, -6.6, 1], ['flowers', 77.4, -6.5, .9], ['fern', 78.6, -6.8, .9], ['flowers', 75.8, -6.4, .8]] as const) z.plant(kind, on([s, r], top + .22), size, s * 77);
}

/** THE MARKET: a stone platform of two levels. From the south a bank and a quarter, from the west a ledge, eastward steps to the arena,
 * and northward an edge over the street. */
function market(z: Zone): void {
  const deck = G + 2 * TIER, stage = G + 3 * TIER, W = 6.5, M = 12.3, E = 36, STAIR = 33, S0 = 72.6, FOOT = 71.2, S2 = 77.3, N = 82.5, L = 81, e = (q: number): number => meridian(E, q), d = (q: number): number => meridian(STAIR, q);
  // its west tier, a ledge along the Parade that begins as a bank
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
  P.ramp(z, 'Market quarter', { paint: 'concrete', bands: [[.45, 'tile']] }, lip, { down: 'right', to: G, steepest: 90, foot: 2.2, side: WALL });
  // the steps down to the arena
  const mid = (S2 + N - 1) / 2, x = on([mid, d(mid)]), flight = P.stairs(z, 'Market steps', { at: [STAIR, x[2]], top: deck, way: 90, width: 4.4, steps: 7, rise: 1.6 / 7, run: .48, paint: { tread: 'tread', riser: 'riser', side: WALL } });
  P.handrail(z, flight, 0, { over: .7, before: .8, after: 1.4, paint: 'rail-coral' });
  // the canopy: one folded plate of white concrete on four slim posts
  const folds = 6, wide = 5.8, n = folds + 1, across: [number, number][] = Array.from({ length: n }, (_, i) => [wide / 2 - wide * i / folds, i % 2 ? .95 : 0]);
  z.loft('Canopy', 'white', line(stage + 4.6, [S0 + 1.3, 14.2], [S2 + 1.2, 14.2]), [...across, ...across.map(([r, y]): [number, number] => [r, y - .12]).reverse()], { solid: false });
  for (const [q, r] of [[S0 + 1.7, 12.9], [S0 + 1.7, 15.9], [S2 - .5, 12.9], [S2 - .5, 15]] as const) z.turned('Canopy post', 'white', xz(on([q, r])), [[.11, 0], [.09, 4.9]], { y: stage, sides: 6 });
  // (under it the fruit: what stands on the stage leaves the half of it free that lies behind the quarter's lip)
  z.repeat([[35.15, stage, 7.5, 270]], (q, p) => fruit(q, 'Market table', p as Spot));
}
/** A market table 3.4 long: a cloth over it down to the ground, and on it six crates in two tiers, heaped with fruit. */
function fruit(z: Zone, name: string, place: Spot): void {
  const at = framed(place), cloth = surface(), top = surface(), SEEN = { solid: false } as const, crates = [0, 1].flatMap(tier => [-1, 0, 1].map(k => [...at([k * 1.08, tier ? 1.4 : 1.12, tier ? -.27 : .34]), place[3]!] as const));
  box(cloth, at, [-1.7, 1.7], [.04, 1.04], [-.56, .62], [0, 1, 2, 3]); box(top, at, [-1.76, 1.76], [1.04, 1.12], [-.62, .68]); box(top, at, [-1.64, 1.64], [1.12, 1.4], [-.56, .02], [0, 1, 2, 3, 4]); z.put(name, 'canvas', cloth); z.put(`${name} top`, 'timber-pale', top, SEEN);
  z.repeat(crates, (q, p) => q.put(`${name} crates`, 'timber', box(surface(), framed(p as Spot), [-.5, .5], [0, .26], [-.28, .28], [0, 1, 2, 3, 4]), SEEN));
  ['yellow', 'lawn', 'coral'].forEach((paint, i) => z.repeat(crates.filter((_, k) => (k + (k > 2 ? 2 : 0)) % 3 === i), (q, p) => { const own = framed(p as Spot), heap = box(surface(), own, [-.46, .46], [.2, .36], [-.24, .24], [0, 1, 2, 3, 4]); q.put(`${name} fruit`, paint, box(heap, own, [-.3, .26], [.36, .48], [-.13, .13], [0, 1, 2, 3, 4]), SEEN); }));
}

/** THE LOWER COURT between the market and the arena's rim. Along the rim stand two white tents of the contest's, open all round, their counters to whoever watches there, and after them trees, and a seat that looks down into the
 * arena. (North of the steps it stays free: there one rides to the forum, and sees the judges' pavilion) */
function court(site: Site): void {
  const z = site.plan.zone('Lower court'), tents: readonly Spot[] = [[39.3, G, 7.9, 87], [40.9, G, 12.5, 75]];
  z.repeat(tents, (q, p) => { peakTent(q, 'Food tent', p as Spot, { size: 4.2 }); const at = framed(p as Spot), s = surface(), top = surface(); box(s, at, [-1.7, 1.7], [0, 1.16], [.6, 1.4], [0, 1, 2, 3]); box(top, at, [-1.78, 1.78], [1.16, 1.24], [.52, 1.5]); q.put('Food counter', 'white', s); q.put('Food counter top', 'ply', top, { solid: false }); });
  tableWithBottles(z, 'Food table', [...framed(tents[0])([0, 0, -1.2]), 87]); coolBox(z, 'Food box', [...framed(tents[1])([-1, 0, -1.3]), 75]);
  z.repeat([[43.6, G, 18.2, 150], [47.7, G, 22.2, 240]], (q, p) => treePit(q, 'Court tree', p as Spot, { tree: 'round', rise: 9.8, solid: false }));
  site.town.stand('seat', [45.3, G, 20.5, 46]); site.town.stand('bin', [42.2, G, 15.7, 74]);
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
  const lip = C.straight([X, D, LIP], [80.95, D, LIP], 1.2);
  P.ramp(z, 'Undercroft quarter', { paint: 'concrete', bands: [[.34, 'tile']] }, lip, { down: 'left', to: G, foot: 1.5, side: 'stone', coping: { paint: 'white', radius: .11 }, open: ['first', 'last'] });
  z.ground('Undercroft deck', 'plaza', C.plot(C.straight([69.6, D, BANK], [X, D, BANK], 1e3), lip, C.lift(C.reverse(south), D), [69.3, D, 59.5]), [], { spacing: 6 });
  // the bank to the little arch: it runs into the terrace's wall on its one side and falls off into the quarter on its other
  const down = [...SLOPE].reverse().map(([x, y]) => [5.3 - x, y - 2 * TIER] as const);
  z.loft('Undercroft bank', 'concrete', C.straight([69.4, D, BANK], [X, D, BANK], 1e3), down.map(([x, y]): [number, number] => [-x, y]), { closed: false, caps: false, crease: 14, rock: true });
  z.loft('Undercroft bank', 'concrete', C.curve(down.map(([x, y]) => [X, D + y, BANK - x])), (_, p) => [[0, 0], [-(p[1] - G) * 1.25, G - p[1] + .01]], { closed: false, caps: false, rock: true });
  // the road's edge, a ledge that grows out of the road and goes down with it into the street
  // (with a corner of its own where the deck beside it ends: up to there it lies above the deck)
  const whole = C.between(road, kerb, road.points.length - 1), m = C.reach(whole, 80.95, LIP - .05).s, edge = { closed: false, points: [...C.part(whole, 0, m).points, ...C.part(whole, m, C.lengthOf(whole)).points.slice(1)] };
  const brow = (p: Point): number => p[2] > LIP - .1 ? D + .02 : G + .03 + Math.max(0, p[2] - 39.7) * .29;
  P.ledge(z, 'Road ledge', { top: 'trim', side: 'stone' }, C.lift(edge, (_, p) => brow(p)), { width: .5, base: G, edges: 'none' });
  // THE LOOSE END: a bar lies on the road's wall from the terrace down, along the side one rides by. Where the road grows steep it does not go
  // down with the wall: it comes loose, crosses over the ledge, and swings out over the forecourt in an S, towards the stands.
  // (At least seven tenths of it must stand free: of a bar that lies on stone for longer the game makes a kerb, and the S would trip whoever rolls into it.)
  const wall = C.offset(EAST_ROAD, 2.76, 'left'), stone = (p: Point): number => p[2] > 62.7 ? 9.6 : p[2] > 52.04 ? C.reach(road, p[0], p[2]).y + .55 : p[2] > 39.7 ? brow(p) : G;
  const bar = C.lift(C.curve([[65.4, 0, 63.2], ...C.part(wall, .75, C.reach(wall, 80.2, 52.4).s).points, ...C.path([[80.33, 52.05], [82.08, 35.21, 8.5], [74.84, 28.22, 9.5], [76.81, 21.79]], { step: 1.5, straight: 4.2 }).points]),
    (_, p) => p[2] > 62.7 ? 10.08 : p[2] < LIP ? G + .55 + .0203 * Math.max(0, p[2] - 37) ** 2 : Math.max(D + .35 + (p[2] - LIP) * .205, p[2] > 52.04 ? stone(p) + .035 : 0));
  z.rail(bar, { paint: 'rail-coral', height: (_, p) => p[1] - stone(p), posts: 3.4 });
  barrier(z, 'Barrier', C.straight([72.5, G, 36.6], [72.6, G, 29.6], 1e3), { height: .82 });
  // THE KEYHOLE: a pocket behind the little arch, a sunny quarter round its end under the road
  P.ramp(z, 'Keyhole wall', 'concrete', C.lift(C.offset(C.between(road, C.nearest(road, 68.6, 61.4), C.nearest(road, 76.7, 56.5)), .03, 'left'), D + 2 * TIER), { down: 'left', to: D, foot: 1.7, side: 'stone', coping: false, open: ['first'] });
  lawnBed(z, 'Keyhole bed', C.curve([[76.75, D, 53.3], [78.8, D, 52.45], [79.2, D, 52.75], [78.3, D, 54.9], [77.4, D, 55.45], [76.8, D, 54.7]], true), { kerb: .14, swell: .25, grass: 'grass' });
  z.palm([77.8, D + .1, 53.9], 11, 30); for (const [kind, x, q, size] of [['broadleaf', 77.4, 54.7, 1.1], ['fern', 78.4, 53, 1.1], ['fern', 77.2, 53.7, .9]] as const) z.plant(kind, [x, D + .12, q], size, x * 77);
  workshop(z, [77.505, D, 49.225, 67.4]);
}
/** THE WORKSHOP in the pier between the two arches: a timber front in the shade of the road, doors in its middle and boards hung on either side of them. (It lies flat on the stone, no higher than the vault begins: whoever
 * comes up out of the quarter has all the deck before it) */
function workshop(z: Zone, place: Spot): void {
  const at = framed(place), wood = surface(), frame = surface(), glass = surface(), W = 2.9, H = 2.4, SEEN = { solid: false } as const, way = [Math.sin(place[3]! * Math.PI / 180), -Math.cos(place[3]! * Math.PI / 180)] as const;
  box(wood, at, [-W, W], [0, H], [-.42, .1], [1, 2, 3]); box(frame, at, [-W - .12, W + .12], [H, H + .18], [-.42, .3], [1, 2, 3, 4, 5]); // (over its plinth the pier stands back)
  for (const r of [-W + .08, -1.2, 0, 1.2, W - .08]) box(frame, at, [r - .08, r + .08], [0, H], [.1, .2], [1, 2, 3]);
  for (const k of [-1, 1]) { box(frame, at, [k * .6 - .5, k * .6 + .5], [.1, 1.05], [.1, .14], [2, 4]); box(glass, at, [k * .6 - .5, k * .6 + .5], [1.05, H], [.1, .12], [2]); }
  z.put('Workshop', 'timber', wood, SEEN); z.put('Workshop frame', 'timber-pale', frame, SEEN); z.put('Workshop glass', 'glass-dark', glass, SEEN);
  const half = [[.07, 0], [.14, .06], [.17, .18], [.17, 1.14], [.14, 1.26], [.07, 1.32]] as const, outline = [...half, ...half.map(([r, u]) => [-r, u] as const).reverse()];
  [['hull', -2.5, 1.62], ['teal', -2.05, 2.52], ['timber-pale', -1.6, 2.06]].forEach(([paint, ...own]) => z.repeat((own as number[]).map(r => [...at([r, .6, .12]), place[3]!] as const), (q, p) => q.put('Workshop boards', paint as string, pane(outline.map(([r, u]) => framed(p as Spot)([r, u, 0])), way), SEEN)));
}
