import { board, looseBoards, nailedBoards } from '../../parkKit/boards';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { ParkPlan, type PutOptions, type Stand, type Zone } from '../../parkKit/plan';
import { ball, beam, block, cutout, disc, flipped, moved, space } from '../../parkKit/shapes';
import { ground, type Surface } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { HOME, HOME_DOORS, TRACK, beach } from './lines';
import { ARMOUR, ARMOUR_FALLEN, BATTLEMENT, CHANDELIER, FENCE, FLAT_GHOST, GATEPOST, JAW_TEETH, SHUTTERS, TURRET_ROOF, WEB, WINDOW, WINDOW_LIT, door, founder, upsideDown, wreckable } from './props/castle';
import { FELT, FLAT, SEEN, type Prop } from './props/props';
import { BOOMBOX, GULL, KELP, PILE, SOFA, WEEDS, bulbs, sheet as cloth } from './props/ruin';
import type { Site } from './site';
import { RAD, dice, tentacle, trestle, underside, type XYZ, type XZ } from './works';

// THE CASTLE OF FEAR, which has a bad temper, and the witch who looks over its shoulder.

type XY = readonly [number, number];

// ---- its own measure: `a` metres to the left of its nose as one looks at its face, `c` out from the middle of its hall towards whoever looks -----------------
const O: XZ = [72, -2], S = Math.SQRT1_2, FLOOR = 1, WALLS = 8.4, HALL = 11, HALF = 15, FRONT = 16.4;
/** It stands a third of a degree off the diagonal. (The paint of a wall is laid from the east or from the south, whichever it faces more. On one that stands exactly between the two that choice fell out differently from
 * dot to dot, and all its walls were speckled.) */
const SKEW = .3, S1 = Math.sin((45 + SKEW) * RAD), C1 = Math.cos((45 + SKEW) * RAD);
const at = (a: number, c: number, y = 0): Point => [O[0] - a * S1 - c * C1, y, O[1] - a * C1 + c * S1];
/** A place on a round about the hall's middle: 0 degrees is the gate, 90 to the left of it as one looks at the face, 180 the back door. */
const spin = (r: number, q: number, y = FLOOR): Point => at(r * Math.sin(q * RAD), r * Math.cos(q * RAD), y);
const arc = (r: number, from: number, to: number, y: number | ((q: number) => number) = FLOOR, step = 6): Point[] => { const n = Math.max(1, Math.round(Math.abs(to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => { const q = C.lerp(from, to, i / n); return spin(r, q, typeof y === 'number' ? y : y(q)); }); };
/** The same about another place. */
const about = (m: Point, r: number, from: number, to: number, n: number): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => { const p = spin(r, C.lerp(from, to, i / n), 0); return [m[0] + p[0] - O[0], m[1], m[2] + p[2] - O[1]]; });
/** A place on its face as one looks at it: metres to the right of its nose, up, and out from the wall. */
const look = (r: number, y: number, d = 0): Point => at(-r, FRONT + d, y);

const UP: XYZ = [0, 1, 0], DOWNWARD: XYZ = [0, -1, 0], OUTWARD: XYZ = [-S, 0, S];
const facing = (s: Surface, way: XYZ | ((p: Point) => XYZ)): number => { const p = s.positions; let sum = 0;
  for (let t = 0; t < s.indices.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => s.indices[t + k] * 3), u = [0, 1, 2].map(k => p[b + k] - p[a + k]), v = [0, 1, 2].map(k => p[c + k] - p[a + k]),
      w = typeof way === 'function' ? way([p[a], p[a + 1], p[a + 2]]) : way; sum += (u[1] * v[2] - u[2] * v[1]) * w[0] + (u[2] * v[0] - u[0] * v[2]) * w[1] + (u[0] * v[1] - u[1] * v[0]) * w[2]; }
  return sum; };
/** A sheet over rows of corners that looks this way on the whole: nobody has to think about which way round they are listed. */
const sheet = (rows: readonly (readonly Point[])[], way: XYZ | ((p: Point) => XYZ), uv: (c: number, k: number) => readonly [number, number] = (c, k) => [c, k]): Surface =>
  { const s = net(rows, 1, uv); return facing(s, way) < 0 ? flipped(s) : s; };
/** The same for a surface that is there already. */
const sheetOf = (s: Surface, way: XYZ): Surface => facing(s, way) < 0 ? flipped(s) : s;
/** An upright face hung from a line, looking this way. */
const wallOf = (z: Zone, name: string, paint: string, top: readonly Point[], low: number | ((p: Point, i: number) => number), way: XYZ | ((p: Point) => XYZ), o: PutOptions = {}): void =>
  z.put(name, paint, sheet(top.map((p, i) => [[p[0], typeof low === 'number' ? low : low(p, i), p[2]] as Point, p]), way), o);
const inwards = (p: Point): XYZ => [O[0] - p[0], 0, O[1] - p[2]], outwards = (p: Point): XYZ => [p[0] - O[0], 0, p[2] - O[1]];
/** Something cut out of boards, put upright: `m` is its foot, `bearing` where its front looks (as a prop's), drawn as one looks at it. */
const plate = (z: Zone, name: string, paint: { front: string; edge?: string; back?: string }, m: Point, bearing: number, outline: readonly XY[], thick: number,
    o: { holes?: readonly (readonly XY[])[] } & PutOptions = {}): void => { const { holes = [], ...put } = o, made = cutout(outline, thick, holes),
    to = { turn: [0, 180 - bearing, 0], at: m } as const; z.put(name, paint.front, moved(made.front, to), put); z.put(name, paint.edge ?? paint.front, moved(made.edge, to), put);
  if (paint.back) z.put(name, paint.back, moved(made.back, to), put); };
/** (the bearing its face looks to, and where on the hall's round due south lies) */
const FACES = 225 - SKEW, SOUTHWARD = 315 + SKEW;

/** The green door: it looks north into the hall, and what is behind it goes due south, down under the south turret. (Half as wide as it is, in degrees of the hall's round.) */
const GREEN = { x0: 70.1, x1: 73.9 } as const, GREEN_HALF = Math.asin((GREEN.x1 - GREEN.x0) / 2 / HALL) / RAD;

/** Half as wide as its back door is, and where that begins on the hall's round. */
const BACKDOOR = 2.95, BACK_Q = 180 - Math.asin(BACKDOOR / HALL) / RAD, LINTEL = 7.7; // (outside it is as tall as the wall: his camera follows him out of it, and comes in after him, well over his head)

// ---- the walk on its walls ---------------------------------------------------------------------------------------------------------------------------------
/** Where the walls meet the way home, which runs through the East Tower: along this edge the track has no guard boards. */
const SILL: Curve = C.offset(C.part(HOME, C.reach(HOME, ...HOME_DOORS.walls[0]).s, C.reach(HOME, ...HOME_DOORS.walls[1]).s), TRACK / 2, 'right');
/** How high the walk is: level, but it climbs to the way home, and ends a board's thickness over it. (The track's side is an upright face that climbs as well: whoever came along it a little lower would run into it.) */
const walk = (x: number, z: number): number => { const e = C.reach(SILL, x, z), t = C.clamp((e.distance - 1) / 15, 0, 1);
  return C.lerp(e.y, WALLS, C.lerp(t, C.smooth(t), .4)) + .07 * (1 - C.smooth((e.distance - .5) / 2)); };
const up = (p: Point): Point => [p[0], walk(p[0], p[2]), p[2]];
const WEST = at(13.8, 13.8), NORTH = at(13.4, -13.4), SOUTH = at(-13.4, 13.4), EAST: Point = [92.65, 0, -2];
const fine = (...p: Point[]): Point[] => C.resample(C.curve(p), 2.4).points as Point[];
/** The hole of the hall in it. Over the gate a balcony stands out into the hall: there the Winding comes up. */
const RIM: Curve = { closed: true, points: [...arc(HALL, 42, 300, 0), ...arc(7.05, 300, 372, 0), ...[380, 387, 394].map(q => spin(C.lerp(7.05, HALL, C.smooth((q - 372) / 30)), q, 0))].map(up) };
/** Its outside, from the west turret round by the north. Through the right eye it goes on to the outside of the face. */
const WALK: Curve = C.plot(...[...fine(at(HALF, 11), at(HALF, -9.6)), ...about(NORTH, 4.1, 24, 246, 14), ...fine(at(9.6, -HALF), at(-9.4, -HALF)).slice(0, -1)].map(up),
    ...SILL.points.map(p => up(p as Point)),
  ...[...fine(at(-HALF, -9.4), at(-HALF, 9.4)).slice(1), ...about(SOUTH, 4.2, 206, 424, 14), at(-8.4, HALF), at(-8.4, 16.8), at(-4, 16.8), at(-4, HALF), at(0, HALF), at(5, HALF), at(10.6, HALF),
      at(12.4, 13.4)].map(up));
/** (the loose piece of it over the back door) */
const ROTTEN: Curve = { closed: true, points: [at(2.7, -11.35), at(2.7, -14.6), at(-2.7, -14.6), at(-2.7, -11.35)].map(up) };

function walls(site: Site, z: Zone): void {
  z.ground('Castle walk', 'deck-pale', WALK, [RIM, ROTTEN], { spacing: 4, relief: walk });
  // outside: they stand with their feet apart
  const on = (p: XZ): number => C.reach(WALK, at(...p)[0], at(...p)[2]).s, away = C.turning(WALK) > 0 ? 'left' : 'right';
  // (over the back door it is open; and under the track's edge its top lies lower, out of the way of whoever crosses there)
  const outer = (from: number, to: number, low = -1.2): void => { const line = C.part(WALK, from, to), n = C.sideways(line, away),
      sill = line.points.map(p => C.reach(SILL, p[0], p[2]).distance < .05);
    const under: readonly XY[] = low > 0 ? [[.02, low]] : [[.42, 1.6], [.95, -1.2]], row = (i: number, less: number): Point[] => ([[0, line.points[i][1] - less] as XY, ...under]).map(([d, y]) =>
        [line.points[i][0] + n[i][0] * d, y, line.points[i][2] + n[i][1] * d]);
    z.put('Castle wall', 'castle', sheet(line.points.flatMap((_, i) => !sill[i] ? [row(i, 0)] : i &&
          !sill[i - 1] ? [row(i, 0), row(i, .4)] : sill[i + 1] === false ? [row(i, .4), row(i, 0)] : [row(i, .4)]), outwards)); };
  const [d0, d1] = [on([BACKDOOR, -HALF]), on([-BACKDOOR, -HALF])]; outer(0, d0); outer(d0, d1, LINTEL); outer(d1, on([-9.6, HALF]));
  // the hall's inside, blue; over the ways out it goes on
  const inner = (from: number, to: number, low: number): void => wallOf(z, 'Castle hall', 'castle-blue', arc(HALL, from, to, 0).map(up), low, inwards);
  inner(27.04, BACK_Q, FLOOR); inner(BACK_Q, 360 - BACK_Q, 5.9); inner(360 - BACK_Q, SOUTHWARD - GREEN_HALF, FLOOR); inner(SOUTHWARD - GREEN_HALF, SOUTHWARD + GREEN_HALF, 5.4); inner(SOUTHWARD + GREEN_HALF, 332.96, FLOOR);
  // round the hole of the hall runs a rail, well over half the way
  // (it ends well before the top of the Winding: whoever hops off there on to the walk must not come down on it)
  { const line = C.curve(arc(HALL + .16, 46, 272, 0).map(up).map(([x, y, q]): Point => [x, y + .5, q])); z.rail(line, { bare: true, name: 'Round the crown' });
    z.tube('Crown rail', 'rail', C.curve(line.points.filter((_, i) => i % 2 === 0 || i === line.points.length - 1)), .095, { sides: 4, solid: false });
    for (const q of [48, 88, 128, 208, 248, 270]) { const p = up(spin(HALL + .16, q, 0));
      z.put('Crown rail', 'rail', beam([p[0], p[1] - .05, p[2]], [p[0], p[1] + .46, p[2]], .12, .12, false), SEEN); } }
  // on the wall runs a parapet, a ledge to grind. It ends where one has room to land, turned towards the walk; and by the north tower, where the fire had the corner, somebody has laid it on across
  // the walk: from behind
  // the face to the way home in one go
  const bend = (a: number, c: number, r: number, from: number, to: number): Point[] => { const n = Math.ceil(Math.abs(to - from) * RAD * r / 1.3);
    return Array.from({ length: n + 1 }, (_, i) => { const q = C.lerp(from, to, i / n) * RAD; return at(a + r * Math.cos(q), c + r * Math.sin(q)); }); };
  // (its ends run down into the walk: one can roll up on it, and nobody who comes by meets a blunt end. There its front leans: an upright one would be a wall to him however low)
  const parapet = (name: string, way: Point[]): void => {
    const whole = C.curve(way), w = C.distances(whole), all = w[w.length - 1], n = Math.round((all - 4) / 1.6),
      at = [0, .5, 1, 1.5, ...Array.from({ length: n + 1 }, (_, i) => 2 + (all - 4) * i / n), all - 1.5, all - 1, all - .5, all];
    const line = C.curve(at.map(s => up(C.pointAt(whole, s, w) as Point))), e = away === 'left' ? -1 : 1, high = at.map(s => .02 + .48 * C.smooth(Math.min(s, all - s) / 2)),
      lean = high.map(h => h > .45 ? 0 : .42);
    z.loft('Parapet', ['castle-dark', 'castle-trim', 'castle-dark', 'castle-dark'], C.offset(line, .72, away),
        (_t, _p, i) => [[(-.72 - lean[i]) * e, -1.4], [-.72 * e, high[i]], [.74 * e, high[i]], [(.74 + lean[i] * .4) * e, -.15]], { capPaint: 'castle-dark', rock: true });
    z.rail(C.raise(C.offset(C.curve(line.points.slice(4, -4)), .04, away), .5), { bare: true, name }); };
  parapet('Parapet, the long one', [...bend(9, 3, 6, 69, 0), ...bend(6, -6, 9, 0, -90), ...bend(-3, -7, 8, -90, -128)]);
  parapet('Parapet, the short one', [...bend(-7, -3, 8, 218, 180), ...bend(-9, 3, 6, 180, 111)]);
  // its battlements stand behind that, out over the wall; and where it is gone, on the walk's edge
  const teeth = (a: number, c: number, faces: number, ledge = true): void => { const p = at(a, c), k = (ledge ? 16.02 : 15.1) / HALF,
      q = at(a * (Math.abs(a) === HALF ? k : 1), c * (Math.abs(c) === HALF ? k : 1)); site.props.stand(BATTLEMENT, [q[0], walk(p[0], p[2]) + (ledge ? .46 : -.02), q[2], faces - SKEW]); };
  for (const c of [1.3, -2, -5.3]) teeth(HALF, c, 315); for (const a of [4.5, 1.2, -2.1]) teeth(a, -HALF, 45); for (const c of [1.7, -1.6]) teeth(-HALF, c, 135); teeth(HALF, 8.4, 315, false);
  teeth(-HALF, 8.2, 135, false);
  // windows, for whoever comes by outside
  const hang = (p: Prop, a: number, c: number, y: number, faces: number, size = 1.15): void => { const q = at(a, c); site.props.stand(p, [q[0], y, q[2], faces - SKEW, size]); };
  hang(SHUTTERS, HALF + .22, 6.4, 2.8, 315); hang(WINDOW_LIT, HALF + .26, .2, 2.4, 315); hang(WINDOW, HALF + .22, -6.6, 3, 315); hang(WINDOW, 7.6, -HALF - .24, 2.6, 45);
  hang(WINDOW_LIT, -6.8, -HALF - .22, 3, 45); hang(SHUTTERS, -HALF - .24, -4.6, 2.6, 135); hang(WINDOW, -HALF - .22, 2.4, 3, 135);
}

// ---- the hall ----------------------------------------------------------------------------------------------------------------------------------------------
/** The Winding's height: steep while he is fast, so that it is over the back door by the time it comes there (and over the camera of whoever goes through under it), and easier from then on. */
const WIND = { from: 32, to: 300, r: 9, back: 6.6 } as const, wind = (q: number): number => {
  const s = (v: number): number => (v - WIND.from) * RAD * WIND.r, half = s(180), end = s(WIND.to), g1 = (WIND.back - FLOOR) / (half - 1.4), g2 = (WALLS - WIND.back - .02 - 1.4 * g1) / (end - half - 2.8), v = s(q);
  const area = (x: number, x0: number, from: number, to: number): number => { const t = C.clamp((x - x0) / 2.8, 0, 1), l = Math.max(0, x - x0 - 2.8);
    return 2.8 * (from * t + (to - from) * t * t / 2) + to * l; }; // (each slope is eased into the next over 2.8 m)
  return FLOOR + .02 + area(Math.min(v, half), 0, 0, g1) + (v > half ? area(v, half, g1, g2) - (v > end - 2.8 ? area(v, end - 2.8, 0, g2) : 0) : 0);
};
const PIT = { a0: -4.9, a1: 1.3, c0: -5.2, c1: 4.7 } as const, MID = (PIT.a0 + PIT.a1) / 2;
const TRAP: Curve = { closed: true, points: [at(PIT.a0, PIT.c1, FLOOR), at(PIT.a1, PIT.c1, FLOOR), at(PIT.a1, PIT.c0, FLOOR), at(PIT.a0, PIT.c0, FLOOR)] };
function hall(z: Zone): void {
  const floor = C.plot(at(5, FRONT, FLOOR), ...arc(HALL, 27.04, BACK_Q), at(BACKDOOR, -15.9, FLOOR), at(-BACKDOOR, -15.9, FLOOR), ...arc(HALL, 360 - BACK_Q, 332.96), at(-5, FRONT, FLOOR));
  z.ground('Hall floor', 'deck', floor, [TRAP], { spacing: 5 });
  z.wreck('Trapdoor', { does: 'gives', hold: .42, back: 12, sheds: false }, w => { looseBoards(w, 'Trapdoor', C.straight(at(MID, PIT.c1 - .05, FLOOR), at(MID, PIT.c0 + .05, FLOOR), 20), PIT.a1 - PIT.a0 + .2,
        { paints: ['white', 'sky'], seed: 3 }); under(w, 'Trapdoor', TRAP, 5); word(w, 'Safe', 'spray-red', 'SAFE', at(MID + 2.95, 2.9, FLOOR + .13), [S, 0, S], [S, 0, -S], 1.9, 4); });
  z.wreck('Rotten walk', { does: 'gives', hold: .5, back: 14 }, w => { looseBoards(w, 'Rotten walk', C.straight(up(at(2.72, -13)), up(at(-2.72, -13)), 20), 3.6, { seed: 8, crooked: 1.3 });
      under(w, 'Rotten walk', ROTTEN, 3); });
  const line = C.curve([...arc(WIND.r, WIND.from, WIND.to, wind, 7.5), spin(WIND.r, WIND.to + 3.6, WALLS - .025)]), d = C.distances(line),
    guard = d.map(v => .62 * C.clamp(v / 3, 0, 1) * C.clamp((d[d.length - 1] - v) / 2.4, 0, 1) + .02);
  z.loft('The Winding', ['timber', 'new', 'new', 'new', 'ply', 'timber', 'timber'], line, (_t, _p, i) => [[2, -.45], [2, guard[i]], [1.8, guard[i]], [1.8, 0], [-2.05, 0], [-2.05, -.45]]);
  const bar = C.curve(C.offset(line, 1.9, 'right').points.map((p, i): Point => [p[0], p[1] + guard[i] + .06, p[2]]).filter((_, i) => guard[i] > .5));
  z.rail(bar, { bare: true, name: 'The Winding, its rail' }); z.tube('The Winding, its rail', 'rail', C.curve(bar.points.filter((_, i, l) => i % 2 === 0 || i === l.length - 1)), .1,
      { sides: 4, solid: false });
  // the gate's sides and its ceiling; the back door's way out
  for (const e of [-1, 1]) { const way: XYZ = [e * S, 0, e * S]; wallOf(z, 'Gate', 'castle-blue', [at(5 * e, 15.2, WALLS), spin(HALL, e > 0 ? 27.04 : 332.96, WALLS)], FLOOR, way);
    wallOf(z, 'Back door', 'castle-blue', [up(spin(HALL, e > 0 ? BACK_Q : 360 - BACK_Q, 0)), up(at(BACKDOOR * e, -15.1))], FLOOR, way);
    wallOf(z, 'Back door', 'castle-blue', [at(BACKDOOR * e, -15.1, LINTEL), at(BACKDOOR * e, -15.95, LINTEL)], FLOOR, way); }
  wallOf(z, 'Back door', 'castle-dark', [at(BACKDOOR, -15.9, FLOOR), at(-BACKDOOR, -15.9, FLOOR)], -1.2, [S, 0, -S]);
  plate(z, 'Back door, its stones', { front: 'castle-trim', back: 'castle-dark' }, at(0, -16.02, -1.2), 45 - SKEW, [[-3.7, 0], [3.6, 0], [3.66, 7.9], [2.5, 9.1], [-.4, 9.45], [-2.9, 8.9], [-3.7, 7.7]], .5,
      { ...SEEN, holes: [[[-BACKDOOR + .02, 2.14], [BACKDOOR - .02, 2.14], [BACKDOOR - .06, 7.3], [1.9, 8.3], [-.3, 8.55], [-2.1, 8.2], [-BACKDOOR + .06, 7.2]]] });
  underside(z, 'Balcony', 'timber', C.plot(...arc(7.05, 300, 372, WALLS), ...[380, 387, 394].map(q => spin(C.lerp(7.05, HALL, C.smooth((q - 372) / 30)), q, WALLS)), at(5, 9.9, WALLS),
        at(5, 15.2, WALLS), at(-5, 15.2, WALLS), at(-5, 9.8, WALLS), ...arc(HALL, 332.96, 300, WALLS)), [], .5);
  wallOf(z, 'Balcony', 'timber', [...arc(7.05, 300, 372, WALLS), ...[380, 387, 394].map(q => spin(C.lerp(7.05, HALL, C.smooth((q - 372) / 30)), q, WALLS))], WALLS - .5, inwards);
  // behind the green door: a shaft down under the south turret
  const { x0, x1 } = GREEN, low = (q: number): number => FLOOR - .42 - (q - 9.4) * .53, high = (q: number): number => Math.min(5.4, 5.4 - (q - 9.6) * .53);
  for (const [x, way] of [[x0, 1], [x1, -1]] as const) { z.put('Cellar', 'castle-blue', sheet([8.8, 13, 17.5, 22].map(q => [[x, low(q) - .3, q], [x, high(q), q]] as Point[]), [way, 0, 0]));
    z.put('Cellar', 'castle-dark', sheet([12, 17.5, 22].map(q => [[x - way * .22, low(q) - .5, q], [x - way * .22, Math.max(-1.3, low(q) + 3.8), q]] as Point[]), [-way, 0, 0])); }
  wallOf(z, 'Cellar', 'timber-dark', [[x0 - .22, .3, 9.42], [x1 + .22, .3, 9.42]], -1.2, [0, 0, 1], SEEN);
  z.put('Cellar', 'timber-dark', sheet([8.8, 13, 17.5, 22].map(q => [[x0, high(q), q], [x1, high(q), q]] as Point[]), DOWNWARD));
}

// ---- its stomach, and the ways out of it ---------------------------------------------------------------------------------------------------------------------
const BOTTOM = -4.3;
/** From under the trapdoor round under its front and out to the Well. */
const GUT = space([at(MID, 1.6, BOTTOM), at(MID, 5.2, BOTTOM - .3), [66.4, -5.3, 5.6], [64.6, -5.85, 9.2], [64.4, -6.45, 14], [65.2, -6.95, 19.4], [66.6, -7.25, 25.6], [68.4, -7.4, 31],
      [69.2, -7.42, 35.2]], 2);
const SLIDE = space([[72, FLOOR - .1, 8.6], [72, FLOOR - .42, 9.4], [72, FLOOR - .42 - 4.1 * .53, 13.5], [72, FLOOR - .42 - 11.6 * .53, 21], [72.4, -6.5, 25], [74, -7.25, 30.6], [75.2, -7.42, 35.2]],
    1.9);
function stomach(site: Site, z: Zone): void {
  // a tub under the floor: a quarter at its far end throws him back, and down the gut he goes
  // (its lip lies a metre under the floor: level with it, it stopped whoever rode by over the boards, as any lip does, for him to drop in)
  const { a0, a1, c0 } = PIT, low = FLOOR - 1.05, lip = C.straight(at(a0 - .1, c0, low), at(a1 + .1, c0, low), 2.4), made = z.walls('Stomach', 'ply', lip, { down: 'left', to: BOTTOM, foot: 3.8 });
  wallOf(z, 'Stomach side', 'castle-blue', [at(a0 - .1, c0, FLOOR), at(a1 + .1, c0, FLOOR)], low, OUTWARD);
  z.ground('Stomach', 'ply', C.plot(made.foot, at(a1 + .1, 1.7, BOTTOM), at(a0 - .1, 1.7, BOTTOM)), [], { spacing: 4 });
  for (const [a, e] of [[a0 - .1, -1], [a1 + .1, 1]] as const) wallOf(z, 'Stomach side', 'castle-blue', [at(a, c0, FLOOR), at(a, 5.4, FLOOR)], BOTTOM - .4, [e * S, 0, e * S]);
  trestle(site, z, 'The Gut', GUT, { wide: 6.4, foot: beach, guard: (s, side) => s < 2 ? 0 : side === 'right' ? 1.1 : .6, wood: 'timber-dark', every: 6, legless: [[0, 5]] });
  // (it has swallowed worse: one rides through its ribs. They do not meet: over them is his camera)
  { const w = C.distances(GUT), side = C.sideways(GUT, 'right'), stand = (s: number, size: number): Stand =>
      { const p = C.pointAt(GUT, s, w), d = side[Math.min(side.length - 1, Math.round(s / w[w.length - 1] * (side.length - 1)))]; return [p[0], p[1], p[2], Math.atan2(d[0], -d[1]) / RAD + 90, size];
      };
    z.repeat([[9.5, .92], [13, 1], [16.6, 1.08], [20.2, 1.02], [23.8, .94]].map(([s, k]) => stand(s, k)),
        r => { for (const e of [-1, 1]) r.tube('Ribs', 'bone', C.curve([[2.4, -.42], [3.75, -.5], [4.2, .7], [4.1, 2.4], [3.2, 3.8],
          [1.35, 4.65]].map(([x, y]): Point => [e * x, y + e * .12, 0])), t => .32 - .2 * t, { sides: 4, solid: false }); }, [0, 0, 0, 180]); }
  word(z, 'Oof', 'spray-black', 'OOF', at(MID + 1.1, c0 + .06, low + .12), [S, 0, S], [0, 1, 0], .8, 9);
  // behind the green door
  trestle(site, z, 'Green slide', SLIDE, { wide: 3.8, foot: beach, guard: s => s < 13 ? 0 : .6, wood: 'timber-dark', every: 6, legless: [[0, 12]] });
}
/** What it stands on: a floor of beams on piles of its own; and under it hangs the tub. Seen from the beach. */
function underneath(site: Site, z: Zone): void {
  const LOW = -1.16, base = C.plot(...about(WEST, 4.9, -58, 156, 12), ...about(NORTH, 4.9, 29, 241, 12), ...about(EAST, 4.7, 106, 344, 12), ...about(SOUTH, 5, 209, 412, 12)), flat = C.lift(base, LOW);
  const { a0, a1, c0 } = PIT, tub: Point[] = [at(a0 - .5, c0 - .5, LOW), at(a1 + .5, c0 - .5, LOW), at(a1 + .5, 5.3, LOW), at(a0 - .5, 5.3, LOW)], { x0, x1 } = GREEN,
    shaft: Curve = { closed: true, points: [[x0 - .22, LOW, 9.4], [x1 + .22, LOW, 9.4], [x1 + .22, LOW, 20.8], [x0 - .22, LOW, 20.8]] };
  // (its throat: from under the floor's edge the ceiling comes down slowly, over the camera of whoever slides out below)
  const THROAT = 10.6, HIGH = .4; z.put('Underneath', 'timber-dark', sheetOf(ground(flat, [{ closed: true, points: [tub[0], tub[1], at(a1 + .5, THROAT, LOW), at(a0 - .5, THROAT, LOW)] }, shaft], { spacing: 9 }),
      DOWNWARD), SEEN);
  wallOf(z, 'Stomach side', 'castle-blue', [at(PIT.a0 - .1, PIT.c1, FLOOR), at(PIT.a1 + .1, PIT.c1, FLOOR)], HIGH, [S, 0, -S]);
  z.put('Underneath', 'timber-dark', sheet([[at(a0 - .5, PIT.c1, HIGH), at(a1 + .5, PIT.c1, HIGH)], [at(a0 - .5, THROAT, LOW), at(a1 + .5, THROAT, LOW)]], DOWNWARD), SEEN);
  for (const [a, e] of [[a0 - .5, -1], [a1 + .5, 1]] as const) z.put('Underneath', 'timber-dark', sheet([[at(a, PIT.c1, HIGH), at(a, PIT.c1, LOW)], [at(a, THROAT, LOW), at(a, THROAT, LOW - .01)]], [e * S, 0,
      e * S]), SEEN);
  // (its joists, and piles where nobody rides)
  for (let c = -13; c < 16; c += 5.6) { const reach = Math.abs(c) > 12 ? 9 : 13.6; for (const [from, to] of c > c0 - 1 &&
        c < 6 ? [[-reach, a0 - .6], [a1 + .6, reach]] as const : c > 6 ? [[c > 11 ? -3 : 2.4, reach]] as const : [[-reach, reach]] as const) z.put('Joists', 'timber',
        beam(at(from, c, LOW - .2), at(to, c, LOW - .2), .4, .5), SEEN); }
  const piles: Stand[] = []; for (const [a, c] of [[-12, -12], [-4, -13], [5, -13], [12.4, -12.6], [-12.6, -4], [12.8, -3.6], [12.8, 5], [13.8, 13.6], [6.4, 10.6], [6.2, -2.6], [-8, -7.4],
        [-9.8, 2.2], [-14.6, 4.6], [-16.8, 12.6]] as const) { const p = at(a, c);
    if (C.reach(GUT, p[0], p[2]).distance > 4.4 && C.reach(SLIDE, p[0], p[2]).distance > 3) piles.push([p[0], LOW - .3, p[2], a * 31 + c * 17]); } site.props.stand(PILE, ...piles);
  // the tub: a barrel of a stomach, hooped
  const deep = BOTTOM - .5, skin = (from: Point, to: Point, way: XYZ, low = deep): void => wallOf(z, 'Stomach, from below', 'timber', [from, to], low, way, SEEN), [p, q, r, t] = tub;
  skin(p, q, [S, 0, -S]); skin(q, r, [-S, 0, -S], deep - .3); skin(t, p, [S, 0, S], deep - .3);
  z.put('Stomach, from below', 'timber-dark', sheetOf(ground({ closed: true, points: tub.map(([x, , y]): Point => [x, deep, y]) }, [], { spacing: 99 }), DOWNWARD), SEEN);
  for (const c of [-3.8, 1]) for (const a of [a0 - .56, a1 + .56]) z.put('Stomach, from below', 'iron', beam(at(a, c, LOW), at(a, c, deep - .1), .3, .14), SEEN);
}
/** Out of the back door, up onto the way home. */
function redRamp(site: Site, z: Zone): void {
  // (it comes alongside the track and runs into it: the last of it is ply laid over the track's own boards, as these lie, and its edges there lean, so that one can come onto it and leave it anywhere)
  const merge = [[-36, 5.4], [-40, 3.6], [-45, 1.2], [-49, .2], [-51, 0]].map(([q, off]): Point =>
      { const e = C.reach(HOME, 91, q), p = C.pointAt(HOME, e.s), d = C.pointAt(HOME, e.s + 1), l = Math.hypot(d[0] - p[0], d[2] - p[2]);
      return [p[0] - (d[2] - p[2]) / l * off, p[1], p[2] + (d[0] - p[0]) / l * off]; });
  // (round the bend behind the door it is wide on its outer side: whoever comes through straight on has the room to find out that it turns, and is glanced round it)
  const line = space([at(0, -15.2, FLOOR), at(0, -17.4, FLOOR + .4), [85.5, 2.65, -17.6], [86.5, 4.15, -22.2], [86.9, 6.05, -28.8], ...merge], 2.2), s = C.distances(line), all = s[s.length - 1],
    side = C.sideways(line, 'right'), B = 2.5, RIM = .22;
  const met = C.reach(line, merge[0][0], merge[0][2]).s - 1, over = C.reach(line, merge[2][0], merge[2][2]).s, guard = (v: number, end: number): number => .6 * C.clamp(Math.min(v, end - v) / 3, 0, 1);
  /** (its left guard ends standing wide, out of the way of whoever comes off the track) */
  const wide = (i: number): number => B + .5 * C.clamp(1 - Math.abs(s[i] - over) / 3, 0, 1), roomy = (i: number): number => B + 1.1 * C.smooth(1 - Math.abs(s[i] - 7.5) / 6);
  /** How much higher it lies `x` metres to the right of its middle than there. */
  const lie = (p: Point, i: number, x: number): number => C.ramp(s[i], met, met + 3) *
    (C.reach(HOME, p[0] + side[i][0] * x, p[2] + side[i][1] * x).y + .04 * C.clamp((all - s[i]) / 1.2, .2, 1) - p[1]);
  z.loft('Red door ramp', ['timber-white', 'timber-white', 'timber-white', 'ply', 'timber-white', 'timber-white', 'timber-white', 'timber-white'], line,
      (_t, p, i) => { const l = Math.max(.02, guard(s[i], over)), r = Math.max(.02, guard(s[i], met)), W = wide(i), E = roomy(i);
    return [...(s[i] > met ? [[B + .16, -.08], [B + .08, -.04], [B, 0], [B - RIM, 0]] : [[E, -.4], [E, r], [E - RIM, r], [E - RIM, 0]]),
        ...(s[i] > over ? [[-W + RIM, 0], [-W, 0], [-W - .08, -.04], [-W - .16, -.08]] : [[-W + RIM, 0], [-W + RIM, l], [-W, l], [-W, -.4]])].map(([x, y]): XY => [x, y + lie(p, i, x)]); },
      { crease: 12, capPaint: 'timber-white' });
  for (const [e, end] of [[-1, over], [1, met]] as const) z.rail(C.curve(line.points.flatMap((p, i): Point[] => { const h = guard(s[i], end), x = e * ((e < 0 ? wide(i) : roomy(i)) - RIM / 2 - .02);
        return h > .45 && (e < 0 || s[i] < end - 3.4) ? [[p[0] + side[i][0] * x, p[1] + h + lie(p, i, x), p[2] + side[i][1] * x]] : []; })), { bare: true, name: `Red door ramp, ${e < 0 ? 'left' : 'right'} guard` });
  trestle(site, new ParkPlan().zone('nowhere'), 'Legs', C.part(line, 4, over - 6), { wide: 2 * B, foot: () => -12 }); // (its legs alone)
  // which way: one sees it as soon as the door is gone. (A board of the skaters', newer than the fire like all that says where to go)
  { const m = [89.2, -20.3] as const, tilt = 5 * RAD, lie = (l: readonly XY[]): XY[] => l.map(([x, y]) => [x * Math.cos(tilt) - y * Math.sin(tilt), 5.5 + x * Math.sin(tilt) + y * Math.cos(tilt)]);
    for (const x of [-1.7, 1.8]) z.put('This way', 'new', beam([m[0] + x * S + .16, .9, m[1] + x * S - .16], [m[0] + x * S + .16, 6.6, m[1] + x * S - .16], .24, .24), SEEN);
    plate(z, 'This way', { front: 'ply', edge: 'new', back: 'new' }, [m[0], 0, m[1]], FACES, lie([[-2.9, -1.15], [2.85, -1.05], [2.9, 1.1], [-2.8, 1.2]]), .14, SEEN);
    z.put('This way', 'spray-red', moved(cutout(lie([[2.3, -.6], [.3, -.75], [-.6, -.6], [-2.5, -.35], [-2.5, .1], [-.55, .15], [-.95, .55], [-.65, .85], [.4, .5], [1.5, .6], [2.3, .4]]), .02).front, { turn: [0,
        180 - FACES, 0], at: [m[0] - .05, 0, m[1] + .05] }), FLAT); }
}

/** What else is in the hall. */
function inside(site: Site, z: Zone): void {
  // the Winding stands on brackets, each of them between two doors
  for (const q of [81, 102, 123, 144, 161, 197.7, 218.5, 241.3, 265.2, 289]) { const h = wind(q) - .45, b = Math.min(2.6, h - FLOOR - .2);
    z.put('Brackets', 'timber', beam(spin(11.1, q, h - b), spin(7.7, q, h - .06), .34, .34, false), SEEN); }
  // THE FOUNDER hangs over the way up, as large as the wall allows, and keeps an eye on everybody. (The other one is his son.)
  for (const [q, more, size] of [[87, .3, 1.5], [116, 1, .95]] as const) founder(site.props, z, q < 100 ? 'The founder looks' : 'His son looks', [...spin(WALL_AT + .05, q, wind(q) + more), inwardsAt(q), size]);
  site.props.stand(ARMOUR, [...spin(10.1, 296), inwardsAt(296)]); { const p = at(3.8, 13.8, 4.7); site.props.stand(WEB, [p[0], p[1], p[2], 90]); } // (in the corner of its mouth)
  // THE CHANDELIER hangs from the ring over the hall and swings out over the last of the Winding: one sees it all the way up
  const HANG = CROWN - .2, HOOK = 10.5;
  z.wreck('Chandelier', { does: 'swings', pivot: at(0, 0, HANG), angle: 37, every: 5.2, late: 2.6, axis: [-S, 0, S], knocks: true }, w => {
    w.repeat([at(0, 0, HOOK)], wreckable(CHANDELIER), [0, 0, 0, 180]); w.tube('Chain', 'iron', C.curve([at(0, 0, HOOK - .1), at(0, 0, HANG)]), .07, { sides: 4, solid: false });
    w.put('Wheel, felt', 'timber', moved(block([4.2, .5, 4.2], { closed: true }), { at: at(0, 0, HOOK - 3.8) }), FELT);
  });
}
/** THE FOUNDER'S TABLE, under his picture. Its legs have gone at both ends, so that one rides up on it, along it, and down again to the red door; dinner is still on it. What is felt of it is one body without
 * an end that stands up. */
function table(site: Site, z: Zone): void {
  const F = at(3.15, 4.2), B = at(3, -4.9), long = Math.hypot(B[0] - F[0], B[2] - F[2]), u: XYZ = [(B[0] - F[0]) / long, 0, (B[2] - F[2]) / long], W = .95, TOP = .86;
  /** `s` metres from its near end, `r` to the right as one comes in at the gate, `h` over the floor. */
  const on = (s: number, r: number, h: number): Point => [F[0] + u[0] * s - u[2] * r, FLOOR + h, F[2] + u[2] * s + u[0] * r], high = (s: number): number => .03 + (TOP - .03) * Math.min(1, s / 2.9,
      (long - s) / 2.2), marks = [0, 1.45, 2.9, long - 2.2, long - 1.1, long];
  z.put('Table, felt', 'timber', sheet(marks.map(s => [on(s, -W - .02 - high(s) * .26, -.02), on(s, -W, high(s) + (s > 2.8 && s < long - 2.3 ? .01 : .03)), on(s, W,
      high(s) + (s > 2.8 && s < long - 2.3 ? .01 : .03)), on(s, W + .02 + high(s) * .26, -.02)]), UP), FELT);
  // in its middle it is still the old table; where it broke, the skaters have nailed ply over it from the floor up
  const s0 = 2.9, s1 = long - 2.2, across = (s: number, d = 0): Point[] => [on(s, -W, high(s) - d), on(s, W, high(s) - d)], edge = (name: string, paint: string, l: readonly number[], thick: number): void =>
      { for (const e of [-1, 1])
    z.put(name, paint, sheet(l.map(s => [on(s, e * W, high(s) - thick), on(s, e * W, high(s))]), [-u[2] * e, 0, u[0] * e]), SEEN); };
  for (const [k, [r0, r1]] of ([[-W, -.33], [-.3, .3], [.33, W]] as const).entries()) z.put('Table', k === 1 ? 'timber' : 'timber-pale', sheet([s0, s1].map(s => [on(s, r0, TOP), on(s, r1, TOP)]), UP), SEEN);
  edge('Table', 'timber-dark', [s0, s1], .16); z.put('Table', 'timber-dark', sheet([s0, s1].map(s => across(s, .16)), DOWNWARD), SEEN);
  for (const [l, end] of [[[0, 1.45, s0 + .12], 0], [[s1 - .12, long - 1.1, long], 1]] as const) { z.put('Table, mended', 'ply', sheet(l.map(s => across(s, -.03)), UP, (c, q) => [l[c], q * W * 2]), SEEN);
      edge('Table, mended', 'new', l, .05);
    z.put('Table, mended', 'ply-dark', sheet([l[end], l[1 + end]].map(s => across(s, .05)), DOWNWARD), SEEN); }
  for (const s of [3.3, long - 2.6]) { for (const e of [-1, 1]) z.put('Table legs', 'timber-dark', beam(on(s, e * .78, 0), on(s + e * .1, -e * .5, TOP - .1), .2, .2, false), SEEN); z.put('Table legs',
      'timber-dark', beam(on(s, -.9, TOP - .22), on(s, .9, TOP - .22), .2, .18), SEEN); }
  for (const [s, r, t, q] of [[.4, -1.5, 1.35, -1.9], [long - 1.5, -1.6, long - .4, -1.3]] as const) z.put('Table legs', 'timber-dark', beam(on(s, r, .1), on(t, q, .1), .2, .2, false), SEEN); // (two that it lost)
  for (const e of [-1, 1]) z.rail(C.curve([on(2.9, e * (W - .05), TOP), on(long - 2.2, e * (W - .05), TOP)]), { bare: true, name: `The table, ${e < 0 ? 'left' : 'right'} edge` });
  // a cloth, a plate for everybody, and nobody
  z.put('Tablecloth', 'red', sheet([[s0 + .25, .1], [s0 + 1.6, 0], [s1 - .5, .3]].map(([s, more]) => [on(s - more, -.52, TOP + .03), on(s + more, 0, TOP + .03), on(s - more * .6, .52, TOP + .03)]), UP), FLAT);
  for (const [s, r, k] of [[3.5, -.7, 1], [4.8, -.74, 1.1], [6.1, -.68, 1], [3.7, .72, 1], [5.2, .7, .9], [6.4, .72, 1], [4.6, .02, 1.7]] as const) { const p = on(s, r, TOP + .05);
    z.put('Plates', 'bone', disc(p, UP, .27 * k, .03, 8, false), FLAT); if (k > 1.5) z.put('Plates', 'bone-dark', disc([p[0], p[1] + .02, p[2]], UP, .33, .03, 7, false), FLAT); }
  // and one who has been waiting since they shut
  { const p = at(6.3, -3.3, FLOOR); site.props.stand(FLAT_GHOST, [p[0], p[1], p[2], inwardsAt(118) + 8, .92]); }
}
// ---- a door of every colour, and what is behind each ------------------------------------------------------------------------------------------------------------
/** On the hall's wall: a place there, and the bearing of whoever looks out of it into the hall. */
const inwardsAt = (q: number): number => { const p = spin(1, q, 0); return Math.atan2(O[0] - p[0], p[2] - O[1]) / RAD; }, WALL_AT = HALL - .16;
const pointed = (w: number, h: number): XY[] => ([[-.5, 0], [.5, 0], [.5, .62], [.4, .82], [.2, .95], [0, 1], [-.2, .95], [-.4, .82], [-.5, .62]] as const).map(([x, y]) => [x * w, y * h]);
/** Who rode through there: BoneMan, as his board and his bones would cut him out of a door. (Without `board` he has come off it.) */
const boneman = (size: number, board = true, x0 = 0, y0 = 0): XY[] => {
  const right: XY[] = [...(board ? [[0, .08], [1.35, .1], [1.62, .42], [.84, .46]] : [[.12, .3], [.5, .06], [1.02, .1], [1, .32], [.7, .4]]) as XY[], [.72, .95], [.42, 1.45], [.5, 1.75],
      [.42, 2.12], [.62, 2.38], [1.02, 2.46], [1.44, 2.9], [1.58, 3.2], [1.86, 3.14], [1.92, 3.38], [1.72, 3.5], [1.86, 3.78], [1.6, 3.76], [1.5, 3.98], [1.34, 3.66], [1.26, 3.24], [.94, 2.92],
      [.5, 2.84], [.3, 2.92], [.38, 3.1], [.64, 3.34], [.7, 3.78], [.44, 4.14], [0, 4.26]];
  const left = right.slice(1, -1).reverse().map(([x, y], i): XY => [-x + (i > 5 && i < 18 ? .08 : 0), y + (i > 8 && i < 17 ? -.34 : 0)]);
  return [...right, ...left].map(([x, y]) => [x0 + x * size, y0 + y * size]);
};
function doors(site: Site, z: Zone): void {
  const frame = (q: number, w: number, h: number): void => { const m = spin(WALL_AT, q), hole = pointed(w, h);
    plate(z, 'Door frames', { front: 'castle-trim' }, m, inwardsAt(q), [...hole.slice(1).map(([a, b]): XY => [a * 1.27, b * 1.12]), [-w * .635, 0]], .34,
        { ...SEEN, holes: [hole.map(([a, b]): XY => [a * .999, b + .001])] }); };
  // RED: the last one who left did not open it. Loose boards are nailed over the hole he made
  const red: XY[] = [[-2.8, 0], [2.8, 0], [2.86, 4.4], [1.4, 4.62], [-1.2, 4.2], [-2.86, 3.72]], him = boneman(1);
  plate(z, 'Red door, what is left of it', { front: 'door-red', back: 'door-red' }, at(0, -10.86, FLOOR), FACES, red, .22, { ...SEEN, holes: [him] });
  for (const x of [-1.9, 1.95]) for (const y of [.9, 2.6]) plate(z, 'Door iron', { front: 'iron' }, at(0, -10.8, FLOOR), FACES,
      [[x - .85, y - .12], [x + .85, y - .2], [x + .85, y + .06], [x - .85, y + .14]], .06, SEEN);
  plate(z, 'Red door frame', { front: 'castle-trim', back: 'castle-trim' }, at(0, -10.5, FLOOR), FACES,
      [[-3.4, 0], [3.4, 0], [3.42, 4.5], [2.9, 4.98], [1.3, 5.12], [-1.4, 4.62], [-3, 4.16], [-3.42, 3.7]], .8, { ...SEEN, holes: [red.map(([x, y]): XY => [x * .985, y + .002])] });
  z.wreck('Red door', { does: 'smashes', speed: 8, back: 14 }, w => nailedBoards(w, 'Red door', at(2.2, -11.45, FLOOR), at(-2.2, -11.45, FLOOR), 3.75, { crooked: .8, gap: .08, seed: 5 }));
  z.wreck('Eye patch', { does: 'smashes', speed: 7, back: 14 }, w => nailedBoards(w, 'Eye patch', look(4, WALLS, .1), look(8.4, WALLS, .1), 4.1, { crossed: true }));
  // YELLOW stands open. On a wall; somebody had been told that this was the way
  const y = 207, yb = inwardsAt(y), deeper = (q: number, more: number): Point => spin(WALL_AT + more, q);
  frame(y, 2.9, 3.9);
  { const put = (paint: string, outline: readonly XY[], d: number): void => z.put('Bricked up', paint, moved(cutout(outline, .1).front, { turn: [0, 180 - yb, 0], at: deeper(y, .08 - d) }), SEEN);
    put('plaster', pointed(3, 4), 0); let n = 0; for (let k = 0; k < 9; k++) for (let i = -2; i <= 2; i++) { const x = i * .82 + (k % 2 ? .4 : 0), y0 = .06 + k * .43, w = .36,
        top = Math.sqrt(Math.max(0, 1 - ((y0 + .3) / 3.95) ** 6)) * 1.5; if (Math.abs(x) + w > top + .18) continue; n++;
      put(n % 5 ? 'rust' : 'red', [[x - w, y0], [x + w, y0], [x + w, y0 + .36], [x - w, y0 + .36]], .05); }
    const [sx, sy] = [.05, .22]; put('bone', boneman(.82, false, sx, sy), .1); for (const e of [-1, 1]) for (const t of [-1, 1]) { const [cx, cy] = [sx + e * .24, sy + 3.02];
      put('night', [[-.17, -.05], [-.13, -.1], [.17, .05], [.13, .1]].map(([u, v]): XY => [cx + u, cy + v * t * 1.6]), .13); }
    for (const h of [1.5, 1.75, 2]) put('night', [[sx - .3, sy + h], [sx + .32, sy + h - .03], [sx + .32, sy + h + .06], [sx - .3, sy + h + .08]], .13); }
  plate(z, 'Yellow door', { front: 'door-yellow', back: 'door-yellow', edge: 'door-yellow' }, spin(WALL_AT - .3, y - 9.6), yb - 148, pointed(2.8, 3.8).map(([a, b]): XY => [a + 1.4, b]), .18, SEEN);
  // TEAL is taken
  const t = 230, tb = inwardsAt(t); frame(t, 2.9, 3.9); plate(z, 'Teal door', { front: 'night' }, deeper(t, .1), tb, pointed(3, 4), .02, SEEN);
  plate(z, 'Teal door', { front: 'door-teal' }, spin(WALL_AT - .04, t, FLOOR + .86), tb, pointed(2.8, 3), .12,
      { ...SEEN, holes: [Array.from({ length: 14 }, (_, i): XY => { const q = (i < 8 ? 100 + i * 200 / 7 : 300 - (i - 7) * 200 / 7) * RAD, r = i < 8 ? .36 : .27;
        return [Math.cos(q) * r + (i < 8 ? 0 : .15), 2.1 + Math.sin(q) * (i < 8 ? .36 : .31)]; })] });
  for (const e of [-1, 1]) { const foot = (a: number, d: number, h: number): Point => { const p = deeper(t, .06 - d), s = Math.sin((tb + 90) * RAD), c = -Math.cos((tb + 90) * RAD);
      return [p[0] - s * a, FLOOR + h, p[2] - c * a]; }; z.put('Somebody', 'bone', moved(block([.24, .7, .2]), { turn: [0, 180 - tb, 0], at: foot(e * .42, .1, .1) }), SEEN);
    z.put('Somebody', 'bone', moved(block([.34, .2, .72], { taper: .8 }), { turn: [0, 180 - tb + e * 14, 0], at: foot(e * .46, .34, 0) }), SEEN);
    z.put('Somebody', 'door-orange', moved(block([.6, .3, .46], { taper: .84 }), { turn: [0, 180 - tb + e * 9, 0], at: foot(e * .42, .14, .3) }), SEEN); }
  // WHITE: behind it is a door, and behind that a door
  const w0 = 253; frame(w0, 3, 4); { let [x, w, h, d] = [0, 2.86, 3.86, .06]; for (const paint of ['door-white', 'door-teal', 'door-orange', 'door-yellow', 'door-pink', 'night']) {
      plate(z, 'Doors in doors', { front: paint }, deeper(w0, .08 - d), inwardsAt(w0), pointed(w, h).map(([a, b]): XY => [a + x, b + .01]), .06, SEEN); x += w * .1; w *= .66; h *= .66; d += .06; } }
  // PINK is a cupboard, and it is full. Whoever they are in there, they have seen him
  { const p = 277, b = inwardsAt(p), lies = (l: readonly XY[], d: number): Surface => moved(cutout(l, .02).front, { turn: [0, 180 - b, 0], at: deeper(p, .1 - d) }), oval = (x: number, y: number, r: number,
      n: number, high = 1.25): XY[] =>
      Array.from({ length: n }, (_, i): XY => { const q = (i + .5) / n * 2 * Math.PI; return [x + Math.cos(q) * r, y + Math.sin(q) * r * high]; });
    frame(p, 2.9, 3.9); z.put('Cupboard', 'night', lies(pointed(3, 4), 0), SEEN);
    // (each pair: where its middle is, how large, how far apart, how much one of them is higher than the other)
    const all = ([[.1, 3.05, .27, .3, .05], [-.78, 2.2, .2, .24, -.05], [.62, 1.98, .31, .37, .1], [-.5, 1.12, .33, .36, 0], [.86, .98, .15, .17, .03], [.4, .34, .13, .15, -.02], [-1, .3, .11, .13, .02]] as const)
      .flatMap(([x, y, r, apart, more]) => [-1, 1].map(e => [x + e * apart, y + e * more, r] as const));
    for (const [x, y, r] of all) z.put('Cupboard eyes', 'ghost', lies(oval(x, y, r, r > .18 ? 8 : 6), .04), FLAT);
    z.wreck('Those in the cupboard', { does: 'watches', pivot: spin(WALL_AT, p, FLOOR + 1.8), looks: inwards(spin(WALL_AT, p)), slide: [.13, .1] }, w => { for (const [x, y, r] of all) w.put('Pupils', 'night',
        lies(oval(x, y, r * .5, r > .18 ? 6 : 5), .07), FLAT); });
    for (const e of [-1, 1]) plate(z, 'Pink door', { front: 'door-pink', back: 'door-pink' }, spin(WALL_AT - .1, p + e * 7.7), b + e * 48, ([[0, .05], [1.36, .1], [1.36, 3.86], [.82, 3.62], [.28, 3.1], [0,
        2.38]] as const).map(([x, h]): XY => [e * x, h]), .14, SEEN); }
  // ORANGE: whoever hung it held the plan the wrong way up
  site.props.stand(upsideDown(door('orange')), [...spin(WALL_AT + .02, 58, wind(58) + 5.1), inwardsAt(58)]);
  // GREEN: the oldest joke there is. (Its steps are boards, and under them it is a slide)
  { const m = spin(HALL * Math.cos(GREEN_HALF * RAD) - .12, SOUTHWARD), b = inwardsAt(SOUTHWARD), w = GREEN.x1 - GREEN.x0, hole = pointed(w - .06, 4.35).map(([a, h]): XY => [a, h + .002]);
    plate(z, 'Green door frame', { front: 'castle-trim', back: 'castle-trim' }, m, b, [[w * .5 + .55, 0], [w * .5 + .5, 3.1], [w * .42, 4.3], [w * .2, 4.85], [0, 5.05], [-w * .22, 4.8],
        [-w * .43, 4.2], [-w * .5 - .55, 3], [-w * .5 - .5, 0]], .5, { ...SEEN, holes: [hole] });
    for (const e of [-1, 1]) plate(z, 'Green door', { front: 'door-green', back: 'door-green' }, spin(HALL - .5, SOUTHWARD + e * (GREEN_HALF + 1.4)), b + e * 26,
        ([[0, .06], [1.8, .1], [1.8, 2.8], [.9, 3.9], [0, 4.2]] as const).map(([x, h]): XY => [e * x, h]), .16, SEEN); }
  plate(z, 'Stairs, a board', { front: 'timber-pale', back: 'timber' }, [72, FLOOR + 5.02, 8.62], 0, [[-2.1, 0], [2.05, .14], [2.1, 1.1], [-2.06, .98]], .4, SEEN);
  word(z, 'Stairs', 'spray-black', 'STAIRS', [73.75, FLOOR + 5.16, 8.58], [-.999, .03, 0], [0, 1, 0], .76, 6);
  z.wreck('Green stair', { does: 'gives', hold: .22, back: 10, sheds: false }, w => { for (let k = 0; k < 9; k++) { const q = 9.7 + k * .92, h = FLOOR - .42 - (q - 9.4) * .53 + .06;
        board(w, 'Green stair', { top: k % 2 ? 'loose' : 'loose-pale', side: 'timber' }, [72 - 1.72, h, q + .46], [72 + 1.72, h, q + .46], .92, .14,
        { solid: true, closed: true, tilt: (dice(k + 4) - .5) * 5 }); } });
}

// ---- THE FACE: plaster on boards, like the front of every funhouse. It has just been woken --------------------------------------------------------------------------
type Look = readonly [r: number, y: number, d: number];
const looks = (rows: readonly (readonly Look[])[]): Point[][] => rows.map(row => row.map(([r, y, d]) => look(r, y, d))),
  hill = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
const off = (x: number, y: number, [x0, y0]: XY, [x1, y1]: XY): number => { const t = C.clamp(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1);
  return Math.hypot(x - x0 - (x1 - x0) * t, y - y0 - (y1 - y0) * t); };
/** How far its plaster stands out of the wall: cheeks blown up, a muzzle, a ridge under either brow, the eyes deep in. */
const plaster = (r: number, y: number): number => {
  const e = Math.hypot(r / 5.5, (y - 1.6) / 5.7), fade = C.ramp(y, 16.6, 13);
  return .1 + 1.15 * Math.exp(-(((e - 1.02) / .3) ** 2)) * C.ramp(y, -.6, 1.4) + 1.35 * (hill(r, y, -8, 4.4, 1.9, 2.5) + hill(r, y, 7.9, 4.2, 1.8, 2.3)) + .95 * fade *
    (Math.exp(-((off(r, y, [-1.4, 13.1], [-9, 15]) / 1.2) ** 2)) + Math.exp(-((off(r, y, [1.4, 13.2], [9, 15.4]) / 1.2) ** 2)))
    - .45 * (hill(r, y, -6.2, 10.8, 2.3, 2) + hill(r, y, 6.2, 10.8, 2.3, 2)) + .8 * hill(r, y, .1, 11, 1.7, 2.6) + .1 * Math.sin(r * 1.3 + y * .7) + .08 * Math.sin(y * 1.9 - r * .8);
};
const MOUTH: readonly XY[] = [[-5, 1], [5, 1], [5.35, 2.4], [5.15, 4], [4.4, 5.5], [3.1, 6.6], [1.5, 7.15], [-.3, 7.25], [-2.1, 7], [-3.6, 6.25], [-4.7, 5], [-5.35, 3.4], [-5.4, 2]];
/** Its right eye is a way in and a way out: its lower lid is the end of the walk. */
const SOCKET: readonly XY[] = [[4, WALLS], [8.4, WALLS], [8.55, 10.2], [8.1, 11.8], [7, 12.7], [5.5, 12.8], [4.3, 12], [3.85, 10.3]];
const EYE = { at: [-6.2, 10.75] as XY, r: 2.1 };

function face(z: Zone): void {
  const outline: XY[] = [[-10.8, -1.2], [-7, -1.2], [-3.4, -1.2], [0, -1.2], [3.4, -1.2], [7, -1.2], [10.6, -1.2], [10.7, 2.4], [10.7, 6], [10.5, 9], [10.3, 12], [10.5, 14.4], [9.6, 15.9],
      [7.9, 15.6], [6.2, 15.1], [4.4, 15.7], [2.6, 16.8], [.2, 17.3], [-2.4, 16.8], [-4.6, 15.8], [-6.5, 15.4], [-8.2, 16.2], [-9.9, 16.4], [-10.9, 14.6], [-10.7, 11.4], [-10.9, 7.6], [-10.7, 3.6]];
  const flat = (l: readonly XY[]): Curve => ({ closed: true, points: l.map(([r, y]) => [r, plaster(r, y), -y] as Point) }),
    made = ground(flat(outline), [flat(MOUTH), flat(SOCKET)], { spacing: 1.25, relief: (r, q) => plaster(r, -q) }), front = { ...made, positions: made.positions.slice() };
  for (let i = 0; i < front.positions.length; i += 3) { const p = look(made.positions[i], -made.positions[i + 2], made.positions[i + 1]); for (let k = 0; k < 3; k++) front.positions[i + k] = p[k]; }
  z.put('The Face', 'castle', front); const BACK = -1.35; // (it is a wall of boards a stride thick; from behind one sees them)
  const rim = (l: readonly XY[], way: 1 | -1): void => { const c = l.reduce((m, p) => [m[0] + p[0] / l.length, m[1] + p[1] / l.length], [0, 0]);
    z.put('The Face', 'castle-dark', sheet(looks(l.map(([r, y]) => [[r, y, plaster(r, y)], [r, y, BACK]])),
        p => { const r = -(-(p[0] - O[0]) - (p[2] - O[1])) * S, m = [way * (r - c[0]), way * (p[1] - c[1])]; return [S * m[0], m[1], S * m[0]]; })); };
  rim([...outline, outline[0]], 1); rim([...MOUTH.slice(1), MOUTH[0]], -1); rim([...SOCKET.slice(1), SOCKET[0]], -1);
  plate(z, 'The Face', { front: 'timber' }, look(0, 0, BACK), FACES + 180, [[-10.5, WALLS - .6], [10.9, WALLS - .6], [10.7, 14.6], [9.9, 16.4], [8.2, 16.2], [6.5, 15.4], [4.6, 15.8], [2.4, 16.8],
        [-.2, 17.3], [-2.6, 16.8], [-4.4, 15.7], [-6.2, 15.1], [-7.9, 15.6], [-9.6, 15.9], [-10.4, 14.4], [-10.2, 12]], .02, { holes: [SOCKET.map(([r, y]): XY => [-r, y])] });

  // (it is propped from behind like every front in this park, and what glows in its eye is a lamp in a fish tank)
  for (const r of [-9.6, -3.2, -.4, 2.9, 9.3]) { const top = 14.4 - Math.abs(r) * .1;
    z.put('Studs', 'timber-dark', beam(look(r, WALLS - .1, BACK - .16), look(r + .2, top, BACK - .16), .34, .3), SEEN);
    if (Math.abs(r) > 1 && r !== 2.9) z.put('Studs', 'timber-dark', beam(look(r + .1, top - 1.4, BACK - .3), look(r - .2, WALLS, BACK - 2.1), .26, .26), SEEN); }
  for (const [a, b, y] of [[-10.3, 3.4, 12.9], [-10.3, 10, 14.1]] as const) z.put('Studs', 'timber-dark', beam(look(a, y, BACK - .36), look(b, y + .1, BACK - .36), .22, .34), SEEN);
  plate(z, 'Eye from behind', { front: 'timber-dark' }, look(EYE.at[0], EYE.at[1], BACK - .06), FACES + 180,
      Array.from({ length: 12 }, (_, i): XY => [Math.cos(i * 30 * RAD) * 1.75, Math.sin(i * 30 * RAD) * 1.75]), .06, SEEN);
  plate(z, 'Eye from behind', { front: 'bulb' }, look(EYE.at[0], EYE.at[1], BACK - .1), FACES + 180,
      Array.from({ length: 12 }, (_, i): XY => [Math.cos(i * 30 * RAD) * 1.45, Math.sin(i * 30 * RAD) * 1.45]), .04, { solid: false, shadow: false });
  // (the fish is still in it)
  z.put('Eye from behind', 'night', moved(cutout([[-.86, .02], [-.5, .3], [-.04, .36], [.36, .1], [.82, .4], [.7, 0], [.84, -.36], [.36, -.08], [-.04, -.3], [-.46, -.26]], .02).front,
      { turn: [0, 180 - FACES - 180, 8], at: look(EYE.at[0] + .2, EYE.at[1] - .3, BACK - .14) }), FLAT);

  // THE LEFT EYE, lit from behind, half shut; and what one sees round the other
  const [ex, ey] = EYE.at, R = EYE.r, ball: Look[][] = Array.from({ length: 5 }, (_, k) => { const v = k / 4 * 84 * RAD;
      return Array.from({ length: 15 }, (_, i): Look => { const q = i / 14 * 2 * Math.PI; return [ex + Math.sin(v) * Math.cos(q) * R, ey + Math.sin(v) * Math.sin(q) * R, -.45 + Math.cos(v) * 1.15];
        }); });
  z.put('Eye', 'bulb', sheet(looks(ball), OUTWARD), { solid: false, shadow: false });
  const lid = (cx: number, cy: number, r: number, cut: (u: number) => number, thick: number): Look[][] =>
    Array.from({ length: 11 }, (_, i) => { const u = -1 + 2 * i / 10, top = Math.sqrt(Math.max(0, 1 - u * u)), low = Math.min(top, cut(u)),
        dome = (v: number): number => -.45 + thick * Math.sqrt(Math.max(0, 1.04 - u * u * .98 - v * v * .98));
      return [[cx + u * r, cy + top * r, dome(top)], ...[.33, .66, 1].map((t): Look => { const v = C.lerp(top, low, t); return [cx + u * r, cy + v * r, dome(v)]; }),
        [cx + u * r, cy + (low + .02) * r, dome(low) - .45]] as Look[]; });
  z.put('Lid', 'castle-dark', sheet(looks(lid(ex, ey, R * 1.12, u => .2 - .3 * u, 1.45)), OUTWARD), SEEN);
  // (it looks after whoever comes by: its pupil rides on the front of a ball a little larger than its bulge)
  const BALL = 2.65, HEART = -1.79, spot = (x: number, y: number, r: number, n: number, out: number): Surface => sheet(looks([0, .75, 1].map(k => Array.from({ length: n + 1 }, (_, i): Look => {
    const q = i / n * 2 * Math.PI, u = x + Math.cos(q) * r * k, v = y + Math.sin(q) * r * k; return [ex + u, ey + v, HEART + Math.sqrt(BALL ** 2 - u * u - v * v) + (k < 1 ? out : out - .1)]; }))), OUTWARD);
  z.wreck('Its eye', { does: 'watches', pivot: look(ex, ey, HEART), looks: OUTWARD, turn: [42, 30] }, w => { w.put('Pupil', 'night', spot(.05, -.25, .76, 11, .02), FLAT); w.put('Glint', 'spray-white', spot(-.2,
      -.02, .2, 6, .05), FLAT); });
  for (const [cx, cy, r, k] of [[ex, ey, R, 0], [6.2, 10.6, 2.35, 1]] as const) z.tube('Bags', 'castle-dark',
      C.curve(looks([Array.from({ length: 8 }, (_, i): Look => { const q = (205 + i * 130 / 7) * RAD;
        return [cx + Math.cos(q) * r * 1.2, Math.min(cy + Math.sin(q) * r * 1.16, k ? WALLS - .25 : 99), plaster(cx + Math.cos(q) * r * 1.2, cy + Math.sin(q) * r * 1.2) + .12]; })])[0]),
      t => .12 + .26 * Math.sin(Math.PI * C.clamp(t, .04, .96)), { sides: 4, solid: false });
  // its brows are eaves
  for (const e of [-1, 1]) { const n = 7, line = C.curve(Array.from({ length: n + 1 },
        (_, i) => { const t = i / n; return look(e * C.lerp(1.5, 9.7, t), C.lerp(12.75, e < 0 ? 15.1 : 15.3, t ** .85) + .35 * Math.sin(t * Math.PI), .25); })),
      wide = (t: number): number => .62 + .62 * Math.sin(Math.PI * C.clamp(t * .92 + .1, 0, 1));
    z.loft('Brows', ['castle-roof', 'castle-roof', 'timber-dark', 'timber-dark'], line,
        t => { const w = wide(t); return [[-e * 0, .95 * w], [e * 1.95 * (.6 + .4 * w), .42 * w], [e * 1.95 * (.6 + .4 * w), -.72 * w], [-e * 0, -.3 * w]]; }, { ...SEEN, capPaint: 'timber-dark' }); }
  // a nose like a sack
  const nose = ([[12.1, .55, .05], [11.3, .7, .75], [10.3, .92, 1.25], [9.3, 1.3, 1.9], [8.5, 1.75, 2.5], [7.8, 1.85, 2.65], [7.2, 1.45, 2.3], [6.9, .7, 1.7],
        [6.85, .02, 1.3]] as const).map(([y, w, d], k): Look[] => Array.from({ length: 9 },
        (_, i): Look => { const q = i / 8 * Math.PI, x = .1 + .3 * Math.sin(k * .8); return [x - Math.cos(q) * w, y + .1 * Math.cos(q), plaster(0, y) * .6 + Math.sin(q) * d]; }));
  z.put('Nose', 'castle-trim', sheet(looks(nose), OUTWARD), SEEN);
  // the lips: the upper one hangs down at its corners
  z.tube('Upper lip', 'door-red', C.curve([[-6.1, 1.5], [-6, 2.6], ...MOUTH.slice(2).reverse().slice(1), [5.9, 2.6], [6.1, 1.3]].map(([r, y]) => look(r * 1.03, y + .2, plaster(r, y) + .05))),
      t => .16 + .38 * Math.sin(Math.PI * C.clamp(t, .06, .94)) ** .6, { sides: 5, solid: false });

  // THE LOWER JAW stands out: a terrace before the mouth, with a lip round it. The tongue lolls over it and lies on the deck, thin there, and closed all round
  const jaw: XY[] = [[-7.7, 0], [-7.5, 1.5], [-6.6, 2.9], [-5, 3.9], [-2.6, 4.4], [0, 4.5], [2.6, 4.4], [5, 3.9], [6.6, 2.9], [7.5, 1.5], [7.7, 0]], edge = jaw.map(([r, d]) => look(r, FLOOR, d));
  z.ground('Lower jaw', 'door-pink', C.plot(C.curve(edge), look(5, FLOOR), look(0, FLOOR), look(-5, FLOOR)), [], { spacing: 4 });
  z.put('Chin', 'castle', sheet(jaw.map(([r, d]) => [look(r, FLOOR - .02, d), look(r * 1.05, FLOOR - .9, d * 1.03 + .25), look(r * 1.04, FLOOR - 1.9, d + .1), look(r * .82, FLOOR - 3.4, d * .7),
        look(r * .45, FLOOR - 4.3, d * .4 - .3), look(r * .3, FLOOR - 4.2, -1)]), p => [p[0] - at(0, 13)[0], p[1] + 2, p[2] - at(0, 13)[2]]), { rock: true });
  z.tube('Lower lip', 'door-red', C.curve(jaw.map(([r, d]) => look(r * 1.03, FLOOR - .5, d * 1.02 + .06))), t => .2 + .28 * Math.sin(Math.PI * C.clamp(t, .08, .92)) ** .5, { sides: 5, solid: false });
  // (it begins behind the teeth, a hand thick, with a furrow down its middle)
  const rows = [12.2, 12.9, 14.4, 16.4, 18.4, 19.4, 20.3, 21.2, 22.1, 23, 23.9, 24.8, 25.6, 26.3, 26.9,
      27.3].map(c => { const w = Math.max(.5, 3.75 * Math.sqrt(Math.max(0, 1 - Math.max(0, (c - 24.4) / 2.95) ** 2)) * C.lerp(.84, 1, C.ramp(c, 12, 15))),
        y = C.lerp(FLOOR + .06 + .1 * hill(c, 0, 18.6, 0, 3, 1), .07, C.ramp(c, 20.5, 25.6)); return { c, w, y, low: c < 20.8 ? FLOOR - .03 : c > 22.6 ? -.04 : y - .42 }; });
  z.put('Tongue', 'door-red', sheet(rows.map(({ c, w, y, low }) => [at(-w, c, low), at(-w, c, y - .03), at(-w * .55, c, y + .03), at(0, c, y - .03), at(w * .55, c, y + .03), at(w, c, y - .03),
        at(w, c, low)]), UP));
  z.put('Tongue', 'door-red', sheet(rows.filter(r => r.c > 20 && r.c < 23.4).map(({ c, w, y, low }) => [at(w, c, Math.min(low, y - .42)), at(-w, c, Math.min(low, y - .42))]), DOWNWARD));
  for (const k of [0, rows.length - 1]) { const { c, w, y, low } = rows[k]; z.put('Tongue', 'door-red',
        sheet([[at(-w, c, low), at(-w, c, y - .03)], [at(0, c, low), at(0, c, y - .03)], [at(w, c, low), at(w, c, y - .03)]], k ? OUTWARD : [S, 0, -S])); }
}

/** A tooth as one looks at it: crooked, and worn at its tip. (`h` below nothing: it stands up.) */
const tooth = (x: number, y: number, w: number, h: number, bent = 0): XY[] => ([[-.5, 0], [.5, 0], [.44, .5], [.2 + bent, .94], [bent - .04, 1], [-.22 + bent, .9],
      [-.46, .46]] as const).map(([a, b]) => [x + a * w, y - b * h]);
/** THE JAW: it grinds its teeth, and bites. It lies a man's height over the floor, and one of its teeth is gone: whoever knows that rides through there whatever its beat. */
function jaw(z: Zone): void {
  const open = 2.75, gum: XY[] = [[-5.1, 4.2], [-4.3, 4.3], [-3.4, 4.6], [-1.6, 4.5], [0, 4.55], [1.6, 4.45], [3.4, 4.65], [4.3, 4.45], [5.1, 4.3], [4.8, 5.55], [3.7, 5.95], [2.6, 7.3], [.8, 8],
      [-1, 7.95], [-2.8, 7.5],
      [-4.2, 6.7], [-4.9, 6]].map(([r, y]) => [r, y - .35]);
  z.wreck('Jaw', { does: 'slams', from: { move: [0, open, 0] }, beat: { every: 4.5, on: 1.1, late: 1.6 }, warn: .9, fall: .16, lift: 1.2 }, w => {
    plate(w, 'Gum', { front: 'door-pink', back: 'door-pink' }, look(0, 0, -.35), FACES, gum, .5);
    for (const [x, top, wide, long, bent, gold] of [[-4.35, 4.1, 1.3, 2.6, .1, 0], [-2.7, 4.31, 1.75, 3, -.08, 0], [2.15, 4.47, 1.7, 2.7, .1, 1], [3.85, 4.3, 1.6, 2.94, -.1, 0]] as const)
      plate(w, gold ? 'Gold tooth' : 'Upper teeth', { front: gold ? 'mustard' : 'bone', edge: gold ? 'mustard' : 'bone-dark', back: gold ? 'mustard' : 'bone' }, look(0, 0, -.22), FACES,
          tooth(x, top, wide, long, bent), .66);
    plate(w, 'Upper teeth', { front: 'bone', edge: 'bone-dark', back: 'bone' }, look(0, 0, -.22), FACES,
        [[-1.5, 4.5], [1, 4.5], [.7, 4.1], [.3, 3.95], [-.1, 4.15], [-.5, 3.85], [-.9, 4.1], [-1.3, 4]], .6); // (what is left of the one that is gone)
  });
}
/** Letters sawn out of boards by somebody in a hurry: a metre high, their width, their outline, and a hole. */
const SAWN: Record<string, readonly [number, readonly XY[], (readonly XY[])?]> = {
  C: [.72, [[.72, .24], [.5, 0], [.16, .04], [0, .4], [.06, .84], [.36, 1.02], [.7, .84], [.6, .66], [.38, .8], [.24, .68], [.2, .4], [.34, .2], [.6, .38]]],
  A: [.8, [[0, 0], [.2, -.02], [.27, .24], [.55, .22], [.62, -.02], [.82, .02], [.52, 1], [.3, 1.02]], [[.32, .4], [.5, .4], [.41, .74]]],
  S: [.64, [[.02, .06], [.42, -.02], [.64, .2], [.58, .5], [.24, .66], [.32, .8], [.6, .74], [.6, .94], [.26, 1.02], [.02, .82], [.06, .52], [.4, .36], [.4, .2], [.04, .28]]],
  T: [.7, [[.26, 0], [.46, .02], [.45, .8], [.7, .78], [.71, .98], [0, 1.02], [-.01, .82], [.27, .81]]],
  L: [.54, [[0, 0], [.54, .02], [.52, .22], [.2, .2], [.18, 1], [-.02, .98]]],
  E: [.6, [[0, 0], [.6, .02], [.58, .2], [.2, .19], [.2, .4], [.5, .42], [.5, .58], [.2, .58], [.19, .8], [.58, .8], [.6, 1], [.01, .98]]],
  O: [.8, [[.24, 0], [.56, -.01], [.8, .3], [.8, .7], [.54, 1], [.24, 1.01], [0, .7], [0, .3]], [[.32, .22], [.22, .36], [.22, .66], [.33, .8], [.48, .79], [.58, .64], [.58, .36], [.47, .22]]],
  F: [.58, [[0, 0], [.19, .01], [.2, .4], [.49, .41], [.49, .57], [.2, .58], [.19, .8], [.58, .81], [.58, 1], [0, .99]]],
  I: [.22, [[0, 0], [.21, .02], [.2, 1], [-.01, .98]]],
  R: [.7, [[0, 0], [.19, 0], [.2, .34], [.3, .34], [.48, -.02], [.72, .02], [.5, .38], [.68, .56], [.66, .86], [.44, 1], [.01, .99]], [[.2, .52], [.2, .82], [.4, .8], [.46, .66], [.38, .54]]],
};
/** A word of those letters, laid flat on something: its left end, the way it runs, the way its letters stand up. */
const word = (z: Zone, name: string, paint: string, text: string, from: Point, along: XYZ, upward: XYZ, high: number, seed = 1): void => { let u = 0;
  const way: XYZ = [along[1] * upward[2] - along[2] * upward[1], along[2] * upward[0] - along[0] * upward[2], along[0] * upward[1] - along[1] * upward[0]];
  for (const [i, c] of [...text].entries()) { const [wide, outline, hole] = SAWN[c], q = (dice(seed + i) - .5) * 14 * RAD,
      flat = (l: readonly XY[]): Curve => ({ closed: true, points: l.map(([a, b]) => [a - wide / 2, 0, b - .5] as Point) }), made = ground(flat(outline), hole ? [flat(hole)] : [], { spacing: 99 }),
      out: number[] = []; for (let k = 0; k < made.positions.length; k += 3) { const [a, b] = [made.positions[k], made.positions[k + 2]],
        x = (u + wide / 2 + a * Math.cos(q) - b * Math.sin(q)) * high, y = (.5 + a * Math.sin(q) + b * Math.cos(q)) * high; out.push(...[0, 1, 2].map(j => from[j] + along[j] * x + upward[j] * y)); }
    z.put(`${name} ${i}`, paint, sheetOf({ ...made, positions: out }, way), { solid: false, shadow: false }); u += wide + .16; } };
/** What stands on its head, and says what it is. The F has had enough: it has let itself down on its last wire, over the eave of the brow, and swings there head down. What is left says CASTLE OF EAR. */
function sign(z: Zone): void {
  const high = 1.42, foot = (m: number): number => 16.35 + 1.75 * Math.exp(-((m / 5) ** 2)); let r = -7.35;
  z.tube('Sign bar', 'iron', C.curve(Array.from({ length: 9 }, (_, i) => { const m = -7.3 + i * 1.8; return look(m, foot(m) + .7, -.3); })), .08, { sides: 4, solid: false });
  for (const m of [-6.9, -3.6, .2, 4, 6.9]) z.put('Sign bar', 'iron', beam(look(m, foot(m) - 1.9, -.5), look(m, foot(m) + .8, -.36), .15, .15, false), SEEN);
  for (const [k, c] of [...'CASTLE OF FEAR'].entries()) {
    if (c === ' ') { r += .62; continue; } const [wide, outline, hole] = SAWN[c], x = r, m = r + wide * high / 2, y = foot(m) + .14 * Math.sin(k * 2.7), tip = (dice(k + 20) - .5) * 10 * RAD;
    r += (wide + .14) * high;
    const lay = (l: readonly XY[], q: number, [px, py]: XY, [ox, oy]: XY): XY[] =>
      l.map(([u, v]) => { const [a, b] = [(u - ox) * high, (v - oy) * high]; return [px + a * Math.cos(q) - b * Math.sin(q), py + a * Math.sin(q) + b * Math.cos(q)]; });
    if (k !== 10) { plate(z, 'Sign', { front: 'bone', edge: 'bone-dark', back: 'timber' }, look(0, 0, -.02), FACES, lay(outline, tip, [x, y], [0, 0]), .22,
          { ...SEEN, holes: hole ? [lay(hole, tip, [x, y], [0, 0])] : [] }); continue; }
    // (it hangs so far under the line, and before so dark a thing, that nobody can read it into the word. It is a little larger than the others: it has come nearer)
    const eave = 14.16, nail = 13.86, D = 2.6, big = 1.12, hung = m - .1;
    z.wreck('The F', { does: 'swings', pivot: look(hung, eave, D - .1), angle: 9, every: 2.7, axis: OUTWARD }, w => {
      plate(w, 'Fallen letter', { front: 'bone', edge: 'bone-dark', back: 'timber' }, look(0, 0, D), FACES, lay(outline, 192.5 * RAD, [0, 0], [.1, .1]).map(([a, b]): XY => [hung + a * big, nail + b * big]), .22, SEEN);
      w.put('Its last wire', 'iron', beam(look(hung, eave, D - .1), look(hung + .02, nail - .1, D + .04), .08, .08, false), SEEN);
    });
    z.put('Sign bar', 'iron', beam(look(hung, foot(m) + .7, -.3), look(hung, eave, D - .1), .08, .08, false), SEEN); }
}
/** A round tower that leans: [height, radius] from its foot up; `lean` is how far its head stands over from its foot. */
const tower = (z: Zone, name: string, paint: string, m: Point, lean: XZ, outline: readonly XY[], sides = 14, o: PutOptions = { rock: true }): Point =>
  { const y0 = outline[0][0], y1 = outline[outline.length - 1][0], mid = (y: number): Point => { const t = (y - y0) / (y1 - y0); return [m[0] + lean[0] * t * t, y, m[2] + lean[1] * t * t]; };
  z.put(name, paint, sheet(outline.map(([y, r]) => { const c = mid(y); return Array.from({ length: sides + 1 },
      (_, i): Point => { const q = i / sides * 2 * Math.PI; return [c[0] + Math.cos(q) * r, y, c[2] + Math.sin(q) * r]; }); }), p => [p[0] - m[0], 0, p[2] - m[2]]), o); return mid(y1); };
function towers(site: Site, z: Zone): void {
  // west: fat, and it leans on its elbow on the street
  const top = tower(z, 'West tower', 'castle', WEST, [-1.3, .9], [[-1.2, 5.1], [2, 4.5], [7, 4.1], [11.4, 4.2], [13.6, 5.1]]);
  tower(z, 'West tower', 'castle-trim', [WEST[0] - 1, 0, WEST[2] + .7], [-.3, .2], [[13.3, 5.2], [13.9, 5.6], [15.2, 5.6], [15.3, 5.1]]);
  site.props.stand(TURRET_ROOF, [top[0], 15.2, top[2], 215, 2.05]);
  for (const [q, y, p, size] of [[-6, 5.6, WINDOW, 1.25], [38, 6.4, WINDOW_LIT, 1.2], [84, 4.4, SHUTTERS, 1.2]] as const) { const w = about([WEST[0] - .3, y, WEST[2] + .2], 4.22, q, q, 1)[0];
    site.props.stand(p, [w[0], y, w[2], FACES + q, size]); }
  z.block('Elbow', { top: 'deck-grey', side: 'timber-dark' }, C.plot([47.1, .03, 3.2], [51, .03, 3.2], [51, .03, -7.4], [45.9, .03, -7.4]), -.5);
  // its ears
  for (const [r, lean] of [[-9, -1.1], [8.9, 1]] as const) { const f = look(r, 0, -.9),
      t = tower(z, 'Ears', 'castle', f, [lean * S, lean * S], [[14.2, 1.45], [16.2, 1.3], [16.9, 1.6], [17.6, 1.65]], 9, SEEN);
    site.props.stand(TURRET_ROOF, [t[0], 17.5, t[2], FACES + (r < 0 ? 20 : -160), .66]); }
  // east: the way home runs through it, in at one door and out at the other, over what was its third floor
  const e = EAST; tower(z, 'East tower', 'castle', e, [0, 0], [[-1.2, 4.6], [2, 3.8], [7, 3.35], [10.1, 3.15]]);
  z.turned('East tower', 'timber-dark', [e[0], e[2]], [[3.15, 10.1], [0, 10.12]], { sides: 14 });
  for (const [x0, z0, x1, z1] of [[-4.6, -5.3, -2.9, -3.1], [-4.6, 5.3, -3.1, 2.7], [4.45, -2.3, 3.4, -2.4], [4.45, 2.3, 3, 3]] as const) z.put('East tower legs', 'castle-trim',
      beam([e[0] + x0, x0 < 0 ? walk(e[0] + x0 - .5, e[2] + z0) - .5 : 8.4, e[2] + z0], [e[0] + x1, 18.2, e[2] + z1], 1, 1));
  for (const k of [-1, 1]) z.put('East tower legs', 'castle-trim', beam([e[0] + 4.5, 8.8, e[2] + k * 2.3], [e[0] + 2.5, 4.6, e[2] + k * 1.7], .8, .8), SEEN);
  z.turned('East tower', 'castle', [e[0], e[2]], [[3.9, 17.9], [5.3, 17.9], [5, 20.4], [5.5, 21.6]], { sides: 14, solid: false });
  z.turned('East tower', 'castle-dark', [e[0], e[2]], [[0, 18.4], [3.9, 17.9]], { sides: 14, solid: false }); site.props.stand(TURRET_ROOF, [e[0], 21.5, e[2], 60, 1.95]);
  // north: the fire had that one. A stump, open to the walk, and its ribs
  const n = NORTH, ragged = (q: number): number => WALLS + 1.2 + 3.4 * Math.abs(Math.sin(q * 2.3 + 1)) * (.5 + .5 * Math.sin(q * 5.1)) + 1.6 * dice(Math.round(q * 9));
  { const N = 22, from = 62, to = 208, ring = (r: number, y: (q: number) => number): Point[] =>
      Array.from({ length: N + 1 }, (_, i) => { const q = C.lerp(from, to, i / N), p = about(n, r, q, q, 1)[0]; return [p[0], y(i / N * 5), p[2]]; }), low = (): number => WALLS - .4,
      out = ring(4.25, ragged), inn = ring(3.75, ragged), away = (p: Point): XYZ => [p[0] - n[0], 0, p[2] - n[2]], back = (p: Point): XYZ => [n[0] - p[0], 0, n[2] - p[2]];
    z.put('North tower', 'castle', sheet([ring(4.25, low), out], away), { rock: true }); z.put('North tower', 'castle-blue', sheet([ring(3.75, low), inn], back), { rock: true });
    z.put('North tower', 'castle-dark', sheet([out, inn], UP), { rock: true });
    for (const i of [0, N]) z.put('North tower', 'castle-dark', sheet([[out[i], [out[i][0], WALLS - .4, out[i][2]]], [inn[i], [inn[i][0], WALLS - .4, inn[i][2]]]],
          (() => { const k = i ? N - 1 : 1; return [out[i][0] - out[k][0], 0, out[i][2] - out[k][2]] as XYZ; })()), { rock: true });
    // (its ribs are of two kinds: some bend in over it as they once did, some broke off)
    for (const [places, high, tip] of [[[56, 106, 142, 214], 11.6, .86], [[78, 166, 190], 7, .5]] as const) z.repeat(places.map((q, i): Stand =>
          [n[0], WALLS, n[2], inwardsAt(q) + 180, 1 + .09 * (i % 3)]), w => w.tube('North tower ribs', 'timber', C.curve([0, .34, .67, 1].map((t): Point => [0, high * t, 3.95 * (1 - tip * t * t)])),
          t => .32 - .12 * t, { sides: 4, solid: false }), [0, 0, 0, 180]); }
}
/** Loose boards are open below, and between them: battens for whoever comes up under them or looks down through them, across a piece of floor of four corners. */
const under = (w: Zone, name: string, { points: [a, b, c, d] }: Curve, n: number): void =>
  { const mix = (p: Point, q: Point, t: number, deep: number): Point => [C.lerp(p[0], q[0], t), C.lerp(p[1], q[1], t) - deep, C.lerp(p[2], q[2], t)];
  for (let i = 0; i < n; i++) for (const [deep, way] of [[.22, DOWNWARD], [.19, UP]] as const) w.put(`${name}, below ${i}`, 'timber-dark',
      sheet([[mix(a, d, i / n, deep), mix(b, c, i / n, deep)], [mix(a, d, (i + .97) / n, deep), mix(b, c, (i + .97) / n, deep)]], way), SEEN); };
/** What is left of the roof: its ribs, that meet in a ring over the hall, and in the south some of its shingles. (Three kinds of rib, each cut once. It bulged like an onion: so they stand well outside the
 * camera of whoever grinds along its walls.) */
const CROWN = 20.4, RIBFOOT = 16.3, ribAt = (t: number): XY => { const w = t * Math.PI / 2; return [2.2 + (RIBFOOT - 2.2) * Math.cos(w) ** .8 + 2.3 * Math.sin(2 * w), (CROWN - WALLS + .4) * Math.sin(w)]; },
  rib = (q: number, t: number): Point => { const [r, y] = ribAt(t); return spin(r, q, WALLS - .4 + y); };
function crown(z: Zone): void {
  const WHOLE = [78, 101, 168, 191, 259, 282], stand = (q: number, size = 1): Stand => [O[0], WALLS - .4, O[1], inwardsAt(q) + 180, size];
  const make = (whole: number, n: number) => (w: Zone): void => { const line = C.curve(Array.from({ length: n + 1 }, (_, i): Point => { const [r, y] = ribAt(i / n * whole); return [0, y, r]; }));
    w.tube('Crown', 'timber', line, t => .36 - .1 * t, { sides: 4, solid: false }); if (whole < 1) { const [r, y] = ribAt(whole), [r1, y1] = ribAt(whole + .1);
      for (const k of [-1, 1]) w.tube('Crown', 'timber', C.curve([[0, y, r], [k * .2, y1 - .1 * k, r1 - k * .2]]), .12, { sides: 3, solid: false }); } };
  z.repeat(WHOLE.map(q => stand(q)), make(1, 5), [0, 0, 0, 180]); z.repeat([stand(62, 1.05), stand(149, 1.08), stand(301, 1.1)], make(.6, 4), [0, 0, 0, 180]);
  z.repeat([stand(123, 1.17)], make(.4, 3), [0, 0, 0, 180]); // (none over the rotten walk's far side, nor any shingles low down: there his camera follows him along the ledge)
  z.tube('Crown', 'timber', { closed: true, points: arc(2.2, 0, 315, CROWN, 45) }, .3, { sides: 4, solid: false });
  for (const [q0, q1, t] of [[78, 101, .34], [78, 101, .66], [168, 191, .34], [168, 191, .66], [259, 282, .3], [101, 118, .3]] as const) z.put('Crown', 'timber',
      beam(rib(q0, t), rib(q1, t + (q1 === 118 ? .06 : 0)), .3, .3), SEEN);
  // (one of its fields still has its shingles, or most of them, and the next a rag)
  for (const [q0, q1, t0, t1, seed] of [[259, 282, .36, .84, 3], [240, 259, .42, .74, 9]] as const) { const n = 4, m = 5,
      over = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, k): Point =>
        { const p = rib(C.lerp(q0, q1, i / n), C.lerp(t0, t1, k / m) + (k === m || k === 0 ? (dice(seed + i * 3 + k) - .5) * .2 : 0)); return [p[0], p[1] + .3, p[2]]; }));
    z.put('Roof', 'castle-roof', sheet(over, UP), SEEN); z.put('Roof', 'timber-dark', sheet(over.map(r => r.map(([x, y, q]): Point => [x, y - .14, q])), DOWNWARD), SEEN); }
}

// ---- THE WITCH: the tower on the south turret. She looks over the castle's shoulder and does not like what she sees. An arm of the kraken has her round the waist; when she comes down
// she lies from the walls to the street, and her back is one straight road of ply: whatever bulges on her, bulges to the front ------------------------------------------
const TIP = 37.6, PITCH = Math.asin((WALLS + .04) / TIP) / RAD;
const ALONG: XYZ = [-S * Math.cos(PITCH * RAD), -Math.sin(PITCH * RAD), S * Math.cos(PITCH * RAD)], OVER: XYZ = [-S * Math.sin(PITCH * RAD), Math.cos(PITCH * RAD), S * Math.sin(PITCH * RAD)],
  SIDE: XYZ = [S, 0, S];
/** A place on her as she lies: `h` metres up her, `r` to the right as one goes up her, `n` over her back. */
const her = (h: number, r = 0, n = 0): Point => { const e = at(-13.6, 16.9, WALLS + .02); return [0, 1, 2].map(k => e[k] + ALONG[k] * h + SIDE[k] * r + OVER[k] * n) as unknown as Point; },
  tall = (p: Point): number => { const e = her(0); return [0, 1, 2].reduce((v, k) => v + (p[k] - e[k]) * ALONG[k], 0); };
/** How thick she is: hips, a waist, a hunch with her head in it; her hat. */
const FIGURE: readonly XY[] = [[0, 2.5], [2.2, 2.42], [6, 2.5], [10.5, 2.1], [15, 1.9], [18.6, 1.95], [20.2, 2.5], [21.8, 3.2], [24.5, 3.42], [27.4, 3.3], [28.6, 3.05]],
  girth = (h: number): number => { let k = 1; while (k < FIGURE.length - 1 && FIGURE[k][0] < h) k++; const [h0, r0] = FIGURE[k - 1], [h1, r1] = FIGURE[k];
  return C.lerp(r0, r1, C.clamp((h - h0) / (h1 - h0), 0, 1)); };
/** Round her: 0 degrees is her back, 90 her right side as one goes up her, 180 her face. */
const round = (h: number, q: number, r = girth(h), out = 0): Point => her(h, (r + out) * Math.sin(q * RAD), -r + (r + out) * Math.cos(q * RAD));
function witch(z: Zone): void {
  const LEAN = 4, foot = her(0, 0, -2.5), stand = at(-13.6, 13.5, WALLS), n = 12, away = (p: Point): XYZ => { const h = tall(p), m = her(h, 0, -2); return [p[0] - m[0], p[1] - m[1], p[2] - m[2]]; };
  z.wreck('Witch', { does: 'topples', pivot: foot, from: { turn: 90 - LEAN + PITCH, axis: [-S, 0, -S], move: [stand[0] - foot[0], stand[1] - foot[1], stand[2] - foot[2]] },
        /* (from the Exit's last landing: he sees her go, and she lies before he is in the street) */ zone: [43.8, 11, 96, 13, 9, 9], hold: .4, seconds: 1.6, back: 40 }, w => {
    const drum = (name: string, paint: string, l: readonly XY[], out = 0): void => w.put(name, paint, sheet(l.map(([h, r]) => Array.from({ length: n + 1 }, (_, i) => round(h, i / n * 360, r, out))), away));
    drum('Witch', 'castle', FIGURE.slice(0, 6)); drum('Witch', 'castle-dark', FIGURE.slice(5));
    drum('Witch hat', 'castle-roof', [[28.3, 4.55], [28.9, 4.5], [30, 2.75], [33, 1.95], [36.4, 1.02], [TIP - .3, .1]]);
    w.put('Witch hat', 'timber-dark', sheet([[28.6, 2.9], [28.3, 4.55]].map(([h, r]) => Array.from({ length: n + 1 }, (_, i) => round(h, i / n * 360, r))), ALONG.map(v => -v) as unknown as XYZ),
        SEEN); drum('Witch hat', 'door-orange', [[29.9, 2.96], [31.3, 2.52]], .04);
    // her face: two windows with a light on, a nose, one tooth
    const on = (h: number, q: number, out: number): Point => round(h, q, girth(h), out),
      patch = (name: string, paint: string, l: readonly XY[], out: number, o: PutOptions = SEEN): void =>
      w.put(name, paint, sheet([l.map(([q, h]) => on(h, q, out)), l.map(() => on(l.reduce((v, p) => v + p[1], 0) / l.length, l.reduce((v, p) => v + p[0], 0) / l.length, out + .05))], away), o);
    for (const e of [-1, 1]) { patch('Witch eyes', 'castle-roof', ([[13, 24.9], [38, 25.7], [44, 26.6], [36, 27.5], [18, 26.5], [11, 25.7], [13, 24.9]] as const).map(([q, h]): XY =>
          [180 + e * q, h]), .12); patch('Witch eyes', 'bulb', ([[17, 25.2], [35, 25.8], [39, 26.5], [33, 26.95], [20, 26.1], [15, 25.7], [17, 25.2]] as const).map(([q, h]): XY => [180 + e * q, h]),
          .2, { solid: false, shadow: false }); patch('Witch eyes', 'night', ([[21, 25.3], [26, 25.5], [27, 26.2], [22, 26.2], [21, 25.3]] as const).map(([q, h]): XY => [180 + e * q + 2, h]), .28,
          { solid: false, shadow: false }); }
    const nose = [[25.9, .3, .2], [25, .5, .9], [24, .62, 1.9], [23, .5, 2.7], [22.2, .3, 3],
        [21.8, .05, 2.8]].map(([h, wide, out]) => Array.from({ length: 6 }, (_, i): Point => { const q = i / 5 * Math.PI, r = girth(h);
          return her(h, -Math.cos(q) * wide, -2 * r - Math.sin(q) * out + .2); })); w.put('Witch nose', 'castle-trim', sheet(nose, OVER.map(v => -v) as unknown as XYZ), SEEN);
    patch('Witch mouth', 'night', [[158, 22.6], [170, 22.1], [186, 22.2], [201, 22.9], [188, 22.6], [172, 22.55], [158, 22.6]], .1);
    patch('Witch mouth', 'bone', [[183, 22.3], [189, 22.4], [187, 23], [184, 22.95], [183, 22.3]], .16);
    for (const [h, q] of [[5.4, 160], [11.6, 215], [15.4, 150]] as const) { patch('Witch windows', 'castle-trim',
          [[q - 17, h - .9], [q + 17, h - .9], [q + 17, h + .6], [q, h + 1.3], [q - 17, h + .6], [q - 17, h - .9]], .1);
      patch('Witch windows', h > 11 && h < 12 ? 'bulb' : 'glass-dark', [[q - 11, h - .7], [q + 11, h - .7], [q + 11, h + .5], [q, h + 1], [q - 11, h + .5], [q - 11, h - .7]], .17,
          { solid: false, shadow: false }); }
    // her back: ply from the walls to the tip of her hat and past it, on battens. (At its lower end it is a board's thickness over the street; its edges lean, and the last pieces are short: whoever
    // comes on a little beside it is
    // not stopped)
    const wide = (h: number): number => C.lerp(1.9, 1.72, C.ramp(h, 24, 34)), at = [...Array.from({ length: 13 }, (_, i) => -.7 + (TIP - 1.8) * i / 12), TIP - 1.1, TIP - .5, TIP],
      deck = at.map(h => { const b = wide(h); return [[-b - .05, -.09], [-b, .07], [b, .07], [b + .05, -.09]].map(([r, k]) => her(h, r, k)); }), end = deck[deck.length - 1];
    w.put('Witch road', 'ply', sheet(deck.map(r => [r[1], r[2]]), UP, (c, k) => [at[c], k * 3.6]));
    w.put('Witch road', 'new', sheet(deck.map(r => [r[0], r[1]]), SIDE.map(v => -v) as unknown as XYZ)); w.put('Witch road', 'new', sheet(deck.map(r => [r[2], r[3]]), SIDE));
    w.put('Witch road', 'ply-dark', sheet(deck.map(r => [r[3], r[0]]), DOWNWARD), SEEN); w.put('Witch road', 'new', sheet([[end[0], end[1]], [end[3], end[2]]], ALONG));
    for (let h = 30.5; h < TIP; h += 1.9) w.put('Battens', 'new', beam(her(h, -1.75, -.2), her(h, 1.75, -.2), .24, .2), SEEN);
    // (what somebody has hung on her hat is meant kindly)
    board(w, 'Free fall', { top: 'white', side: 'timber' }, her(36.35, -1.85, -2.95), her(36.35, 1.85, -2.95), 2.75, .16, { up: OVER.map(v => -v) as unknown as XYZ, closed: true, solid: false });
    for (const [t, h, r] of [['FREE', 36.42, -1.58], ['FALL', 35.16, -1.52]] as const) word(w, 'Free fall', 'spray-red', t, her(h, r, -3.05), SIDE, ALONG, 1.06, h);
    for (const e of [-1, 1]) w.put('Free fall', 'timber', beam(her(35.9, e * 1.3, -2.9), her(35.3, e * 1.3, -.1), .16, .16, false), SEEN);
    for (const e of [-1, 1]) w.rail(C.curve([her(1, e * 1.8, .1), her(20, e * 1.8, .1), her(28, e * 1.72, .1), her(TIP - 2, e * 1.62, .1)]), { bare: true, name: `Witch ${e < 0 ? 'left' : 'right'}` });
    // the arm that has her: it goes round her three times, but not over her back. There the skaters sawed it through: it is lath and plaster
    const hold = (from: number, to: number, h0: number, rise: number, thick: number, tip: number): void =>
      { const m = 9, line = Array.from({ length: m + 1 }, (_, i) => { const t = i / m, q = C.lerp(from, to, t), h = h0 + rise * t; return round(h, q, girth(h), C.lerp(thick, tip, t) * .84); });
      tentacle(w, 'Arm that has her', { closed: false, points: line }, { thick, tip, taper: 1, sides: 7, suckers: thick < .6 ? false : 1.55,
          holds: p => { const h = tall(p); return her(h - 1.9, 0, -girth(h)); } });
      for (const [i, j, r] of [[0, 1, thick], [m, m - 1, tip]] as const) { if (r < .6) continue; const d = [0, 1, 2].map(k => line[i][k] - line[j][k]) as unknown as XYZ;
        w.put('Sawn through', 'plaster', disc(line[i], d, r * .97, .03, 9, false), SEEN); w.put('Sawn through', 'night', disc(line[i], d, r * .62, .06, 8, false), SEEN); } };
    hold(81, 282, 1.2, 3.9, 1.32, 1.12); hold(437, 644, 7.2, 3.7, 1.05, .84); hold(792, 1010, 12.8, 3.6, .8, .58); hold(1150, 1330, 18, 1.6, .54, .1);
  });
}
/** Where that arm comes from: out of its gully, over the deck's corner, across the gap and round the turret. This much of it stays when she has gone. */
function arm(z: Zone): void {
  const t = SOUTH, on = (q: number, y: number, r: number): Point => { const p = about([t[0], y, t[2]], r, q, q, 1)[0]; return [p[0], y, p[2]]; };
  tentacle(z, 'Arm of the castle', space([[49.6, -2.6, 25.2], [51.6, .2, 26.9], [54.4, 1.9, 28.2], [57.6, .9, 28], [61, -.9, 26.4], [64.6, -1.1, 24.6], on(36, .3, 6.1), on(8, 2, 6),
        on(-24, 3.7, 5.8), on(-56, 5.4, 5.7), on(-84, 7.3, 5.4), on(-98, 9.3, 4.6), on(-104, 10.6, 4)], 1.7),
      { thick: 1.9, tip: 1.26, taper: .8, sides: 9, suckers: 1.4, foot: 10, holds: (p, k) => k < .16 ? [p[0] + .3, p[1] - .4, p[2] + 1] : k < .42 ? [p[0], p[1] + .4, p[2] - 1] : [t[0], p[1] + .3, t[2]] });
}

/** What stands about it: the gate of its grounds, who may go in, its beard, and what fell out of its head. */
function grounds(site: Site, z: Zone): void {
  const put = (p: Prop, a: number, c: number, y: number, faces: number, size = 1): void => { const q = at(a, c); site.props.stand(p, [q[0], y, q[2], faces - SKEW, size]); };
  put(GATEPOST, 6.3, 25.2, 0, 225); put(GATEPOST, -6.4, 25.4, 0, 205); for (const [a, c, turn] of [[9.2, 24.9, 4], [-9.6, 24.6, -9]] as const) put(FENCE, a, c, 0, 225 + turn);
  // its lower teeth stand on its lip; its beard is kelp
  put(JAW_TEETH, 5.75, 18.9, FLOOR - .06, 225 + 36, 1.05); put(JAW_TEETH, -5.75, 18.9, FLOOR - .06, 225 - 36, 1.05);
  for (const [r, d, turn, size] of [[-6.7, 3, 52, 1.5], [-4.4, 4.3, 22, 1.8], [-1.6, 4.75, 4, 1.4], [1.5, 4.8, -5, 1.7], [4.6, 4.2, -24, 1.5], [6.8, 2.8, -55, 1.7]] as const) {
    const p = look(r * 1.05, FLOOR - 1, d * 1.06 + .16); site.props.stand(KELP, [p[0], p[1], p[2], FACES + turn, size]); }
  { const p = look(.25, 9.62, 2); site.props.stand(GULL, [p[0], p[1], p[2], 200, 1.25]); }
  // (under the eye one comes out by, the skaters have boarded over the gap between the deck and its chin)
  { const pad = C.plot(at(-4.1, 23.2, .03), at(-9, 23.2, .03), at(-8.6, 18.6, .03), at(-4.1, 20.2, .03)); z.block('Boarded over', { top: 'ply', side: 'new' }, pad, -.3);
    underside(z, 'Boarded over', 'ply-dark', pad, [], .33); for (const a of [-4.7, -8.3]) z.put('Boarded over', 'new', beam(at(a, 22.7, -1), at(a, 20.4, -.3), .22, .22), SEEN); }
  // you must be this dead
  { const g = at(10.6, 27.4), m = [g[0] + 1, g[1], g[2]], b = 238, to = (x: number, y: number, d = 0): Point => { const s = Math.sin((b - 90) * RAD), c = -Math.cos((b - 90) * RAD), f = [Math.sin(b * RAD), -Math.cos(b * RAD)];
      return [m[0] + s * x + f[0] * d, y, m[2] + c * x + f[1] * d]; };
    for (const x of [-1.9, 1.9]) z.put('Measure', 'new', beam(to(x, -.05), to(x * .97, 4.7), .24, .24));
    [['YOU MUST', 4.55], ['BE THIS', 3.5], ['DEAD', 2.4]].forEach(([t, y], i) => cloth(to(-1.95, y as number, .16), to(1.95, (y as number) + .06 * (i - 1), .16), i === 2 ? 1.3 : .98, t as string,
          i === 2 ? 'spray-red' : 'spray-black')(z));
    plate(z, 'Bony finger', { front: 'bone', back: 'bone-dark' }, to(1.8, 2.42, .2), b,
        [[0, 0], [1.1, .02], [1.6, .1], [2.4, .16], [2.4, .34], [1.55, .38], [1.75, .56], [1.62, .68], [1, .56], [.4, .6], [0, .5]], .14, SEEN); }
  // who else is about: a ghost by the gut, that has been saying boo for sixty years; and behind the face the skaters' sofa, their music and their lights
  site.props.stand(FLAT_GHOST, [60.6, -6.9, 15.6, 28, 1.3]); z.put('Boo', 'timber', beam([60.5, beach(60, 16) - .6, 15.7], [60.6, -5.4, 15.4], .34, .34));
  { const q = at(-.9, 14.05), r = at(1.9, 14.2); site.props.stand(SOFA, [q[0], WALLS, q[2], 45]); site.props.stand(BOOMBOX, [r[0], WALLS, r[2], 32]); }
  { const q = at(13.6, -13.9); site.props.stand(ARMOUR_FALLEN, [q[0], WALLS, q[2], 200]);
    for (const [a, c, y, k] of [[7.6, 25.9, 0, 1.1], [-5, 24.4, 0, .8], [12, 26.4, 0, 1], [-12.6, 8.8, WALLS, .8], [10.9, 10.4, WALLS, .9]] as const) { const w = at(a, c, y);
      site.props.stand(WEEDS, [w[0], w[1], w[2], a * 40, k]); } }
  bulbs(look(-3.3, 12.9, -1.8), spin(2.2, 40, CROWN - .3), 1.6)(z); bulbs(spin(2.2, 200, CROWN - .3), spin(16.6, 191, 13.4), 1.2)(z);
  // the other eye: it fell out long ago, and lies on the sand and looks up
  { const m: Point = [58.4, beach(58.4, 12) + .75, 12.4], R = 2.05; z.put('Lost eye', 'plaster', moved(ball(R, { sides: 12, rings: 7 }), { at: m }), { rock: true }); const w: XYZ = [-.5, .62, .6];
    for (const [r, out, paint] of [[1.15, 1.74, 'mustard'], [.62, 1.98, 'night']] as const) z.put('Lost eye', paint, disc([m[0] + w[0] * out, m[1] + w[1] * out, m[2] + w[2] * out], w, r, .12, 11),
        SEEN); }
}

export function castle(site: Site): void {
  const z = site.plan.zone('Castle'), h = site.plan.zone('Hall'), w = site.plan.zone('Witch');
  walls(site, z); arm(w); grounds(site, z); face(z); jaw(z); sign(z); towers(site, z); crown(z); hall(h); stomach(site, h); underneath(site, h); doors(site, h); inside(site, h); table(site, h); redRamp(site, z);
  witch(w);
}
