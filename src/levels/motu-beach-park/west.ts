import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';
import { painted, stripe } from '../../parkKit/shore';
import { pane, surface, type Rib } from '../../parkKit/surfaces';
import type { Channels } from './channels';
import { SAND_LINE } from './coast';
import { BATHS, BATH_ENDS, SEA, WEST_COAST, bank, levee } from './lines';
import * as B from './props/beach';
import { surfClub } from './props/buildings';
import { bench, coolBox, peakTent } from './props/contest';
import { skiff } from './props/harbour';
import * as S from './props/street';
import { box, framed, type Place } from './props/town';
import type { Site } from './site';

// THE WEST: the locals' side of the waterfront. The plaza lies between the baths' levee and the sea wall, and is narrow: so the surf
// club goes out over the beach on stilts, and everything here is a run-up to the sand. A boardwalk leaves the high road's foot,
// lifts itself onto the porch, passes the counter and ends in THE NOSERIDER, a springboard of planks fifteen metres long, drawn like a
// longboard, whose nose stands out over the beach and points at the pier. The wind has blown a dune under it to land on, and a drift
// against the sea wall further north, over which one rides back up. The other way up is the Slip, and in line with it, at the beach's
// far end, the lifeguards' ramp.
//
// Built over the sand: timber. Built on the plaza: a pale cap on a stone side. What is coral is a line to grind, and leads to the
// pier's own. A step is .24, a seat .48, the porch .96.

const PLANKS = { tread: 'deck-pale', riser: 'timber', side: 'timber' } as const;
/** The porch: its height, its edges towards the sea, the plaza, the south and the north; where it crosses the sea wall; how far its bank
 * reaches along its front; where on its south side the Slip ends and the beach stair begins, and where that ends. */
const PORCH = { y: .96, sea: -106, front: -88.8, south: -.8, north: -19.6, wall: -93.05, bank: -8.2, slip: -98.7, stair: -101.6 } as const;
/** The planks that lead up to it: gentle enough to be ridden at any speed, one section for the plaza's side and the sand's. */
const RISE = { crown: 4, steepest: 20 } as const;
const CLUB = [-101.6, -12.2] as const;
/** The club's terrace: as wide as the porch, and this far out over the beach. */
const TERRACE = -110.6;
/** The springboard on it: the middle of its tail, where it points (the pier's own bearing), its length. */
const BOARD = { tail: [-92.6, -9], way: 350, long: 15 } as const;
/** THE SAND. How high it lies against the sea wall (`d` metres out from it): a wall's height below the plaza; blown up to its very
 * edge in a dune north of the porch and in the Drift before the pier; a little lower again under the pier. The Drift has grown out
 * from the wall: its foot runs away from it to the north-west, square to the way one comes up it. Between the two the sand is
 * banked up against the wall, so that one rolls down to the beach there and never drops. */
const heap = (z: number, d = 0): number => {
  const dune = C.ramp(z, -19.3, -25.8) * C.ramp(z, -34.3, -28.3), drift = C.ramp(z + .8 * Math.min(d, 6), -33.4, -40.2), gate = C.ramp(z, -22, -26.5) * (1 - C.smooth(C.clamp((d - 1) / 4.6, 0, 1)));
  return C.lerp(C.lerp(-2.7, -.03, Math.max(dune, drift, gate)), C.lerp(-.5, -.3, C.ramp(z, -76, -83)), C.ramp(z, -51, -60));
};
/** The Slip's planks near their foot, and the sand the wind has left against their side: over it one rolls off them to the right and on
 * along the beach. */
const slipFoot = (z: number): number => sand(PORCH.slip, 11.4) + .015 + .067 * (11.4 - z) ** 2;
const blown = (x: number, z: number): number => { const under = sand(x, z) - .05, k = (1 - C.smooth(C.clamp((PORCH.slip - x) / 2.6, 0, 1))) * C.ramp(z, 7.8, 8.6); return under + (slipFoot(Math.min(z, 11.4)) - .03 - under) * k; };
const SHORE: Curve = { closed: false, points: C.plot(WEST_COAST, [-94.4, 0, 27], [-96, 0, 36], [-96.2, 0, SAND_LINE]).points };
/** A level berm, as wide as people need to lie on it and to ride past the porch; then the foreshore down into the sea; under the pier it falls evenly. */
const BERM = 16.5, sand = (x: number, z: number): number => {
  const d = C.reach(SHORE, x, z).distance, W = heap(z, d), berm = -2.7 - .02 * Math.min(d, BERM) - .33 * Math.max(0, d - BERM), even = W - d * .47;
  return C.lerp(C.lerp(W, berm, C.smooth((d - .6) / 9.5)), even, C.ramp(z, -52, -62));
};

export function west({ plan, town }: Site, { channel }: Channels): void {
  const z = plan.zone('West plaza'), coast = WEST_COAST, ground = levee(0), lip = channel.left, edge = C.part(C.offset(lip, .7, 'left'), C.lengthOf(lip) * .76, 1e3);
  // THE BOARDWALK, flush in the plaza: from the high road's foot to the pier's
  const middle = C.spline([[-89, 16.7], [-89, 11], [-87.2, 3], [-84.4, -5], [-83.6, -14], [-83.7, -26], [-83.4, -38], [-82.2, -48]], { step: 3 }), walk = (_: number, p: Point): number => C.lerp(3.6, 2.7, C.ramp(p[2], 16, 2));
  // (it begins as wide as the road's mouth; its left edge runs along the sea wall's cap and under the porch's bank; its last boards lie under the foot of the pier's)
  const boards = C.lift(C.plot([-92.45, 0, 16.7], [-92.45, 0, 1.4], [-88.6, 0, -.8], [-87, 0, -7.4], { closed: false, points: C.offset(middle, walk, 'left').points.filter(p => p[2] < -8.2) }, [-84.95, 0, -52.1], [-78.65, 0, -53.4], { closed: false, points: [...C.offset(middle, walk, 'right').points].reverse().filter(p => p[2] < 3) }, [-86.4, 0, 10.4], [-88.1, 0, 17.4]), (_, p) => ground(p[0], p[2])), in_ = { closed: true, points: boards.points };
  // (its last corner in the north lies a hand deeper: the great wave's deck begins on it)
  painted(z, 'West plaza', C.plot(C.lift(bank(BATH_ENDS.west, [-74.5, -80]), (_, p) => p[1] - (p[2] < -79 ? .08 : 0)), [-78.5, .2, -83], coast, [-91, 0, 24], [-92.6, 0, 32], [-93.4, 0, 39.2], [-91.2, 0, 39.9], [-91.2, 0, 44.4], C.lift(edge, (_, p) => Math.min(p[1] - .02, ground(p[0], p[2])))), [],
    { spacing: (x, q) => C.reach(BATHS, x, q).distance < 13 ? 2.7 : 6, finest: 2.7, relief: (x, q, y) => q > 20 ? y : ground(x, q), lines: [in_] }, (x, q) => C.inside(in_, x, q) ? 'deck-pale' : 'plaza');
  // (a narrow course of paler stone along each side of it)
  const course = (side: 'left' | 'right', to: number): void => stripe(z, 'Boardwalk edge', 'stone-pale', C.lift({ closed: false, points: C.offset(middle, (t, p) => walk(t, p) + .32, side).points.filter(p => p[2] > -52 && p[2] < to) }, (_, p) => ground(p[0], p[2])), .64, .02);
  course('right', 3); course('left', -20.5);
  z.face('West sea wall', 'stone', coast, -3.4, 'right');
  z.loft('Sea wall cap', 'trim', C.lift(C.resample(C.slice(coast, [-91.4, -51.6], [-92.6, 18.4]), 4), (_, p) => Math.max(p[1], ground(p[0] + .5, p[2]))), [[0, -.3], [.14, -.3], [.14, .03], [-.5, .03]], { closed: false });

  // THE LEI: one coral rail laid over the levee's shoulder, from the road's foot round the tree towards the pier.
  // (Its height is for those who roll down the levee and touch no button: a bar less than .3 m over their feet trips them, a higher one they hop)
  z.rail(C.lift(C.spline([[-83.4, 9], [-80.2, 4.4], [-77.6, -.8], [-76.3, -6.4], [-76.8, -12], [-78.6, -17.6], [-80.3, -23], [-80.9, -28.6], [-80, -34.2]], { step: 2 }), (_, p) => ground(p[0], p[2]) + .7), { paint: 'rail-coral', height: .7, posts: 4, radius: .08, name: 'The Lei' });
  // and its straight sister on the sea wall
  z.rail(C.lift(C.offset(C.slice(coast, [-93, 1.7], [-92.7, 17]), .22, 'left'), (_, p) => ground(p[0], p[2]) + .55), { paint: 'rail-coral', height: .55, posts: 3, name: 'Sea wall rail' });

  porch(plan.zone('Porch'));

  // THE TREE, in a ring one grinds all the way round
  const t = plan.zone('Tree'), ring = C.circle(-74.6, -28, 4.4, { pieces: 28 });
  B.planter(t, 'Tree ring', ring, { wall: 'stone', cap: 'timber', height: .62, rim: .95, palms: 0, dense: .6, scale: .9, seed: 4 });
  B.greatTree(t, 'Great tree', [-74.6, .45, -28], { spread: 9.4, height: 13.4, props: 0, roots: 3.9, seed: 3 });

  // THE LONG SEAT: it peels away from the sea wall towards the end of the pier's String and runs out into the ground there, so that
  // one rolls up it from the pier as well as off it; something grows in the corner it leaves behind it. (Between it and the String
  // is the door from the Drift to the plaza: keep it open.)
  const s = plan.zone('Long seat'), front = C.spline([[-91.95, -34], [-91.35, -36.3], [-90.5, -38.4], [-89.5, -40.2]], { step: 1.2 }), broad = (t: number): number => C.lerp(.56, .96, C.smooth(Math.min(1, t * 2)));
  const slab = (wide: number): Rib[] => [[-.06, -.48], [-.06, -.16], [0, -.16], [0, 0], [-wide, 0], [-wide, -.48]], cap = ['stone', 'trim', 'trim', 'trim', 'stone'], behind = C.offset(front, (t: number) => broad(t) - .1, 'left').points, last = front.points[front.points.length - 1];
  s.loft('Long seat', cap, C.curve([...C.lift(front, .48).points, ...[.25, .5, .75, 1].map(t => [last[0] + .84 * t, .48 - .43 * t, last[2] - 1.5 * t] as Point)]), t => slab(broad(t)), { capPaint: 'stone' });
  s.loft('Long seat', cap, C.curve([behind[behind.length - 1], [-91.25, 0, -40.7], [-92.12, 0, -39.2], [-92.24, 0, -35.8]].map(p => [p[0], .48, p[2]] as Point)), slab(.34), { capPaint: 'stone' });
  s.ground('Long seat earth', 'grass', { closed: true, points: [...behind.slice(1), [-91.2, 0, -40.55], [-91.95, 0, -39.2], [-92.2, 0, -36.2]].map(p => [p[0], .35, p[2]] as Point) }, [], { spacing: 1.4, relief: (_x, _q, y) => y + .16 });
  s.rail(C.lift(front, .48), { bare: true, name: 'Long seat edge' });
  for (const [x, q, h] of [[-91.05, -40, 11.5], [-91.62, -38.5, 9]] as const) s.palm([x, .3, q], h);
  for (const [kind, x, q, size] of [['broadleaf', -90.85, -40.2, 1], ['fern', -91.6, -39.4, .9], ['fern', -91.9, -37.6, .7]] as const) s.plant(kind, [x, .4, q], size);

  // where the high road, the storm channel and the plaza meet: a bed between their walls, and three palms that climb with the road
  const k = plan.zone('Road palms');
  S.lawnBed(k, 'Palm bed', C.curve([[-86.35, .83, 23.5], [-83.7, 1.3, 25], [-84.7, 1.22, 27.6], [-85.5, .92, 29.2], [-86.75, .5, 31.2], [-87.75, .15, 33.2], [-89.1, .02, 36.2], [-89.5, .02, 35], [-89.1, .14, 33], [-88.6, .32, 31], [-88.1, .55, 29], [-87.6, .7, 27.2], [-87, .8, 25.4]], true), { swell: .12 });
  for (const [x, y, q, rise] of [[-85.5, 1.1, 25.9, 13], [-86.7, .8, 29.2, 14.5], [-88.1, .3, 32.5, 16]] as const) k.palm([x, y, q], rise);

  town.stand('lamp', [-80.7, 0, -7, 270]); town.stand('bin', [-106.1, PORCH.y, -1.5, 0]);

  beach(plan.zone('West beach'));
}

/** The open side of a bank. The game takes a triangle's highest corner for the height of the wall it belongs to, so that one long
 * triangle under the planks holds a board on them like a fence. What is felt of a side is therefore a ladder of low steps, a hand
 * under the edge (`low`): one rolls off over it, and still runs against it from outside. What is seen of it is whole. */
function cheek(z: Zone, line: readonly Point[], base: number, low: number, felt: (p: Point) => boolean = () => true, seen = true): void {
  const steps = line.flatMap((p, i): Point[] => { const q = line[i + 1], n = q ? Math.max(1, Math.ceil(Math.abs(q[1] - p[1]) / .1)) : 1; return Array.from({ length: n }, (_, k) => q ? [C.lerp(p[0], q[0], k / n), C.lerp(p[1], q[1], k / n), C.lerp(p[2], q[2], k / n)] : p); });
  if (seen) z.face('Porch bank side', 'timber', C.curve([...line]), base, 'left', { solid: false });
  z.face('Porch bank back', 'timber', C.lift(C.curve(steps.filter(felt)), (_, p) => p[1] - low), base, 'left', { visible: false });
}

/** A flight of steps between two lines from north to south, down to the south (`way` 1) or to the north (-1). Its treads and its sides
 * are laid apart, so that its sides are felt in low steps too: a flight in one piece would fence off the Slip beside it, and the
 * seat. (`sides`: which of them are seen.) */
function flight(z: Zone, name: string, o: { x: readonly [number, number]; from: number; way: 1 | -1; top: number; steps: number; run: number; base: number; sides: readonly ('west' | 'east')[] }): P.Stairs {
  const { x: [west, east], from, way, top, steps: n, run, base } = o, rise = .24, ribs: Rib[] = [[0, 0], [.015, 0]], paints: string[] = [PLANKS.tread], mid = (west + east) / 2, long = run * (n - 1), low = base - top;
  for (let k = 0; k < n; k++) { ribs.push([k * run + .015, -(k + 1) * rise]); paints.push(PLANKS.riser); if (k < n - 1) { ribs.push([(k + 1) * run + .015, -(k + 1) * rise]); paints.push(PLANKS.tread); } }
  if (low < -n * rise - 1e-4) { ribs.push([long + .015, low]); paints.push(PLANKS.riser); }
  z.loft(name, paints, C.straight([way > 0 ? west : east, top, from], [way > 0 ? east : west, top, from], 1e3), ribs, { crease: 10, closed: false });
  for (const side of o.sides) z.put(name, PLANKS.side, pane([...ribs, [0, low]].map(([d, h]) => [side === 'west' ? west : east, top + h, from + way * d] as Point), [side === 'west' ? -1 : 1, 0]), { solid: false });
  for (const side of o.sides) { const foot: Point = [side === 'west' ? west : east, top - n * rise, from + way * long], head: Point = [foot[0], top, from]; cheek(z, (side === 'west') === way > 0 ? [foot, head] : [head, foot], base, .15, undefined, false); }
  return { y: top - n * rise, run: long, foot: [mid, from + way * long], at: (a, right, over = 0) => [mid - way * right, top - Math.min(n, Math.max(0, a / run + (a > 0 ? 1 : 0))) * rise + over, from + way * a] };
}

/** THE PORCH, the club on it, and the ways on and off: a hip of planks from the road, steps to the pier, the Slip and a stair to the sand, and the Noserider. */
function porch(z: Zone): void {
  const { y, sea, front, south, north, wall, bank: end, slip, stair } = PORCH, [cx, cz] = CLUB;
  // the hip: one bank round three sides of the porch's corner, up from the road, from the baths and from the pier
  const lip = C.path([[wall, south], [front, south, 3.2], [front, end + .5]], { y, step: .8, straight: 5 }), hip = C.path([[wall, south], [front, south, 3.2], [front, end, .5], [front - 1.2, end]], { y, step: .3, straight: 5 });
  const planks = (line: Curve, to: (x: number) => number, foot: number): readonly [Point[], Point[]] => z.walls('Porch bank', 'deck-pale', line, { down: 'right', to: (_, p) => to(p[0]) + .015, foot, ...RISE }).ends;
  cheek(z, planks(hip, () => 0, 3)[0], 0, .05);
  // its floor, let into it the club's own
  const own: Curve = { closed: true, points: [[cx - 3.9, y, cz - 6.5], [cx + 4.3, y, cz - 6.5], [cx + 4.3, y, cz + 6.5], [cx - 3.9, y, cz + 6.5]] };
  z.ground('Porch', 'deck', C.plot(lip, [front, y, north], [wall, y, north], [sea, y, north], [sea, y, south], [stair, y, south], [slip, y, south]), [own], { spacing: 9 });
  z.face('Porch', 'timber', C.curve([[front, y, end], [front, y, north], [wall, y, north]]), 0, 'right');
  z.face('Porch', 'timber', C.curve([[wall, y, north], [sea, y, north], [sea, y, south], [stair, y, south]]), y - .42, 'right');
  z.face('Porch wall', 'stone', C.curve([[wall, y - .02, north], [wall, y - .02, south]]), -.02, 'right');
  under(z, 'Porch', 'timber', [sea, wall], [north, south], y - .42);
  // the seat along its front: two edges to grind, one over the other, both run out onto the bank
  z.loft('Porch seat', ['timber', 'trim', 'trim', 'trim', 'timber'], C.straight([front + .5, .48, -9.3], [front + .5, .48, north - 3.84], 8), [[.54, -.48], [.54, -.16], [.6, -.16], [.6, 0], [-.5, 0], [-.5, -.48]], { capPaint: 'timber' });
  z.rail(C.straight([front + 1.1, .48, -9.9], [front + 1.1, .48, north - 3.84], 20), { bare: true, name: 'Seat edge' });
  z.rail(C.straight([front, y, end - .2], [front, y, north + 1.6], 20), { bare: true, name: 'Porch edge' });
  // north: four broad steps, ridden up as well as down, the seat for a cheek
  const steps = flight(z, 'Porch steps', { x: [front - 3.8, front], from: north, way: -1, top: y, steps: 4, run: .96, base: 0, sides: ['west', 'east'] });
  P.handrail(z, steps, -.35, { over: .88, before: 3.6, after: 1.5, paint: 'rail-coral' });
  // south: the Slip, planks down to the sand; a stair beside it
  const sides = planks(C.straight([slip, y, south], [wall, y, south], 3.2), x => sand(x, 11.4), 7);
  cheek(z, sides[0], -3.4, .15, p => p[2] < 8.8);
  // (the sea wall curves away from it: a last plank reaches to its face)
  const last = surface(), inner = sides[1].filter(p => p[2] > 1.7);
  inner.forEach((p, i) => { for (const dx of [0, .52]) { last.positions.push(p[0] + dx, p[1], p[2]); last.normals.push(0, 1, 0); last.uvs.push(p[0] + dx - slip, p[2]); } if (i) last.indices.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); });
  z.put('Porch bank', 'deck-pale', last);
  z.face('Porch bank back', 'timber', C.curve([[wall, y - .42, south - .02], [slip, y - .42, south - .02]]), -3.4, 'right');
  const down = flight(z, 'Beach steps', { x: [stair, slip], from: south, way: 1, top: y, steps: 16, run: .48, base: -3.4, sides: ['west'] });
  P.handrail(z, down, 0, { over: .9, before: 2, after: 1.6, paint: 'rail-coral' });
  // what it stands on: beams from the sea wall to one row of posts near the water, so that the hall under it is free to ride through
  for (const q of [-1.3, -5.7, -10.1, -14.6, -19.1]) {
    const x = sea + .7;
    z.loft('Beam', 'timber', C.straight([sea + .1, y - .42, q], [wall + .1, y - .42, q], 20), [[.16, -.36], [.16, 0], [-.16, 0], [-.16, -.36]]);
    z.turned('Stilt', 'timber', [x, q], [[.36, 0], [.29, y - .7 - (sand(x, q) - .8)]], { y: sand(x, q) - .8, sides: 7 });
    z.loft('Brace', 'timber', C.straight([x + .1, y - 1.95, q], [x + 1.25, y - .8, q], 9), [[.11, -.14], [.11, .14], [-.11, .14], [-.11, -.14]], { solid: false });
  }

  // THE NOSERIDER: it lies on the planks; its nose lifts off them and stands out over the beach
  const { tail, way, long } = BOARD, [dx, dz] = P.bearing(way), lift = (m: number): number => .05 + (m > 4.6 ? 32 - Math.sqrt(32 ** 2 - (m - 4.6) ** 2) : 0), at = [0, .15, .4, .9, 1.8, 3.2, 4.6, 5.8, 7, 8.2, 9.4, 10.6, 11.8, 12.9, 13.8, 14.4, 14.75, long];
  const on = (m: number, right = 0): Point => [tail[0] + dx * m - dz * right, y + lift(m), tail[1] + dz * m + dx * right];
  springboard(z, 'Noserider', { closed: false, points: at.map(m => on(m)) }, 1.55);
  // (it lies on its tail and on a trestle at the porch's end: nothing stands in the sand under it)
  for (const m of [8.4, 10.2]) z.loft('Trestle', 'timber', C.straight([...on(m, -1.2).slice(0, 1), y - .02, on(m, -1.2)[2]] as unknown as Point, [on(m, 1.2)[0], y - .02, on(m, 1.2)[2]], 9), [[.14, 0], [.14, lift(m) - .2], [-.14, lift(m) - .2], [-.14, 0]]);

  // the club, and a bench that looks out over the sea
  surfClub(z, 'Surf club', [cx, y - .2, cz, 90]);
  S.boardRack(z, 'Boards for hire', [-102.9, y, -4.1, 180], { n: 4 });
  terrace(z.plan.zone('Sea terrace'));
}

/** THE SEA TERRACE: the porch's own planks, carried on behind the club over the beach. Two tables, a shower and a fountain at the end where one comes up from the water. */
function terrace(z: Zone): void {
  const { y, sea, north, south } = PORCH, x = TERRACE, x1 = x + .7;
  z.ground('Sea terrace', 'deck', C.plot([sea, y, north], [x, y, north], [x, y, south], [sea, y, south]), [], { spacing: 99 }); z.face('Sea terrace', 'timber', C.curve([[sea, y, north], [x, y, north], [x, y, south], [sea, y, south]]), y - .42, 'right'); under(z, 'Sea terrace', 'timber', [x, sea], [north, south], y - .42);
  z.repeat([-19.1, -14.6, -10.1, -5.7, -1.3].map(q => [x1, sand(x1, q) - .8, q] as const), (b, [, low, q]) => { b.turned('Stilt', 'timber', [x1, q], [[.36, 0], [.29, y - .7 - low]], { y: low, sides: 7 }); b.loft('Beam', 'timber', C.straight([x + .1, y - .42, q], [sea + .1, y - .42, q], 20), [[.16, -.36], [.16, 0], [-.16, 0], [-.16, -.36]]); });
  S.railing(z, 'Terrace railing', C.curve([[sea + .1, y, north + .12], [x + .12, y, north + .12], [x + .12, y, south - .12], [sea + .1, y, south - .12]]), { rails: 2 });
  z.repeat([-12.3, -7.8].map(q => [-108.3, y, q, 270] as const), (b, p) => S.cafeTable(b, 'Table', p as Place, { parasol: true }));
  // (the contest's first aid beside the lifeguards' doors)
  const aid = z.plan.zone('First aid'); peakTent(aid, 'First aid', [-108.25, y, -16.7, 180], { size: 4, closed: ['back'] }); bench(aid, 'Couch', [-110.25, y, -16.7, 90]); coolBox(aid, 'Cool box', [-107.35, y, -18, 180], 'canvas-coral');
  S.beachShower(z, 'Shower', [-108.9, y, -3, 180]); S.drinkingFountain(z, 'Fountain', [-107, y, -1.45, 0]);
}

/** A long springing deck drawn like a surfboard: `line` is its middle from its tail to its nose, `half` half its width. */
function springboard(z: Zone, name: string, line: Curve, half: number): void {
  const wide = (t: number): number => .12 + (half - .12) * Math.max(0, 1 - Math.abs(2 * t - 1) ** 6) ** .55, thick = .24;
  z.loft(name, ['white', 'deck-pale', 'white', 'timber'], line, t => { const w = wide(t); return [[w * .9, -thick], [w, 0], [-w, 0], [-w * .9, -thick]]; }, { crease: 40, capPaint: 'white' });
}

/** The underside of a deck. */
function under(z: Zone, name: string, paint: string, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], y: number): void {
  const s = surface(); for (const [x, q] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { s.positions.push(x, y, q); s.normals.push(0, -1, 0); s.uvs.push(x, q); }
  s.indices.push(0, 1, 2, 0, 2, 3); z.put(name, paint, s);
}

/** THE WEST BEACH. (Its sand counts as rock to the board: a dune climbs in a hollow curve too, and is no wall to hang on.) */
function beach(b: Zone): void {
  const deep = SEA - 2.4, far = C.flow([[-74.5, -94], [-86, -90], [-99.5, -73], [-107, -62], [-115.6, -49], [-120.4, -32], [-121, -8], [-121, 12], [-121.6, 26], [-122.6, SAND_LINE]], { most: 6, y: deep }), inner = C.lift(C.resample(SHORE, 2.2), (_, p) => sand(p[0], p[2]));
  // (as far as the sea runs up it is wet; people lie as far as the brow of the berm)
  const wash = C.resample(SHORE, 8.4).points.flatMap((p, i, all) => { const q = C.pointAt(far, C.lengthOf(far) * i / (all.length - 1)); let d = 0; for (let k = .5; k > .004; k /= 2) if (sand(C.lerp(p[0], q[0], d + k), C.lerp(p[2], q[2], d + k)) > SEA + .8) d += k; return d ? [[C.lerp(p[0], q[0], d), C.lerp(p[2], q[2], d)] as const] : []; });
  const laid = (c: Curve): Curve => C.lift(c, (_, p) => sand(p[0], p[2])), tide = laid(C.spline([...wash, [-114.4, SAND_LINE], [-96.2, SAND_LINE]], { step: 3.2 })), brow = laid(C.offset(C.resample(C.slice(SHORE, [-91.8, -48], [-96, 36]), 4.4), BERM, 'right')), dry = C.plot(C.slice(inner, [-78.5, -83], [-96.2, SAND_LINE]), C.reverse(tide));
  painted(b, 'West beach', C.plot(inner, C.reverse(far)), [], { spacing: (x, q) => q < -19 && q > -54 && x > -103 ? 1.9 : C.inside(dry, x, q) ? 4.4 : 9, finest: 1.9, lines: [tide, brow], relief: (x, q) => sand(x, q), rock: true }, (x, q) => C.inside(dry, x, q) ? 'sand' : 'wet-sand');
  b.ground('West beach', 'sand', C.lift(C.resample(C.plot([-98.4, 0, 7.7], [-98.4, 0, 11.8], [-99.6, 0, 12.3], [-101.4, 0, 11.4], [-101.5, 0, 8.6], [-100.4, 0, 7.7]), .8), (_, p) => blown(p[0], p[2])), [], { spacing: .9, finest: .8, relief: blown, rock: true });
  // the lifeguards' tower, square to the Parade: it looks into the evening sun, its ramp runs out towards the Slip
  B.lifeguardTower(b, 'Lifeguard tower', [-103, sand(-103, 36) + .06, 36, 193.3]);
  // a canoe turned over to dry, and a log the sea has left
  const on = (x: number, q: number, faces: number): readonly [number, number, number, number] => [x, sand(x, q), q, faces];
  B.canoe(b, 'Canoe', on(-105.4, 26.6, 13.3), { turned: true, colours: ['white', 'navy', 'trim'] });
  B.driftwood(b, 'Log', on(-103, -37.8, 95), { length: 4.4, grind: true, paint: 'driftwood' });
  // two rows of loungers before the wall, three palms behind them, and three where the beach is narrow, all at one distance; the lifeguards' boat, ready on its trailer
  const l = b.plan.zone('Lido');
  l.repeat([[-101, -43.1], [-101, -47.7], [-101, -52.3], [-106.2, -43.1], [-106.2, -47.7]].map(([x, q]) => on(x, q, 270)), (r, p) => S.lounger(r, 'Lounger', p as Place)); // (no sixth: at -52.3 the front row's sand is already in the sea)
  for (const [x, q, rise] of [[-97.4, -45.4, 14], [-97.4, -50, 13], [-97.4, -54.6, 14.5], [-95.4, 12.9, 13.5], [-95.7, 17.5, 12.5], [-96, 22.1, 14.5]] as const) l.palm([x, sand(x, q) - .1, q], rise);
  const [x, q] = [-108.4, -34.6], y = sand(x, q); skiff(l, 'Rescue boat', [x, y + 1.05, q, 0]); trailer(l, 'Trailer', [x, y, q, 0]);
}

/** A boat trailer: two beams on an axle, a bar to draw it by, and a post for the boat's bow. */
function trailer(z: Zone, name: string, place: Place): void {
  const at = framed(place), steel = surface();
  for (const r of [-.62, .5]) box(steel, at, [r, r + .12], [.58, .7], [-3.2, 2.6]); box(steel, at, [-1.2, 1.2], [.42, .54], [-.9, -.74]); box(steel, at, [-.62, .62], [.56, .68], [2.5, 2.66]); box(steel, at, [-.07, .07], [.54, .68], [2.6, 5.4]); box(steel, at, [-.06, .06], [0, .6], [5, 5.12]); box(steel, at, [-.06, .06], [.68, 1.7], [4.4, 4.52]);
  z.put(name, 'coping', steel, { solid: false });
  for (const r of [-1.2, 1.2]) z.tube(`${name} wheel`, 'rubber', C.curve([at([r - .13, .44, -.82]), at([r + .13, .44, -.82])]), .44, { sides: 10, solid: false });
  z.block(`${name} body`, { top: 'white', side: 'white' }, C.curve([[-1.3, -4.5], [1.3, -4.5], [1.3, 3.4], [.2, 4.6], [-.2, 4.6], [-1.3, 3.4]].map(([r, o]) => at([r, 2, o])), true), place[1] - .2, { visible: false });
}
