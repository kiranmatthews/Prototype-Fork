import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { letters } from '../../parkKit/letters';
import type { PutOptions, Zone } from '../../parkKit/plan';
import { surface, type Surface } from '../../parkKit/surfaces';
import { painted, stripe } from '../../parkKit/shore';
import { EAST_COAST, FINALS, BATHS, SEA, STANDS, Y, bank } from './lines';
import { podium, scoreTower, stand } from './props/buildings';
import { boardStand, lightMast, mediaTower, speakerMast, tripodCamera } from './props/contest';
import { box, flag, framed, type Place } from './props/town';
import { STEPS, type Site } from './site';

// THE ARENA: the east basin of the baths (its walls belong to the one lip of them all), the deck of the finals beside it, and its stands.
//
// It hangs on one axis. The pool's east arm runs into the finals wall and rises in THE CROWN there, nine metres over its bed; the deck
// carries that line on: over the Crown, down its back and up through a cut in the grandstand to the crest of the viaduct's third wave.
// Beside it the stands open like two wings, with one long ledge at their feet, and round the northern one swings THE OVERPASS, a bar
// that leaves the viaduct and comes home to it.

/** The axis (z); half the width of the cut through the stands; and where the steps from the viaduct's door come down. */
const AXIS = -24, CUT = 4.5, DOOR = 9.5;
/** The viaduct's western edge, where the flights begin, and the height the road through the stands begins at: half way up the wave the viaduct makes there. */
const WEST = 94.7, HEAD = Y.second + .5;
/** One step for every flight here: as steep as the rows of the stands beside it (31 degrees). */
const STEP = { rise: (Y.second - Y.bank) / 27, run: .395, steps: 27 };
/** The long ledge at the feet of the stands: its edge, how deep and how high it is, and the three lengths of it (from the south). */
const LEDGE = { x: STANDS.x, deep: .95, y: Y.bank + 1.05, parts: [[5.5, -5.5], [-8.5, -19.5], [-28.5, -39.5]] } as const;
/** The bend at its northern end: it throws its rider into the mouth of the finals, and takes up who comes out of it. */
const BEND = { r: 8.5, turn: 45 };
/** The stands: rows of .75 x 1.25 m behind the ledge. */
const ROWS = { front: LEDGE.x + LEDGE.deep, run: 1.25, depth: 1.6 + 7 * 1.25 };

/** The deck is level, and comes up to the Crown as a hip: longer on the axis than before the stands. */
const hip = (x: number, q: number): number => { if (q > 0 || q < -46) return Y.bank; const e = C.reach(BATHS, x, q); return C.lerp(e.y, Y.bank, C.ramp(e.distance, 2.4, C.lerp(9, 10, C.ramp(Math.abs(q - AXIS), 9, 4)))); };
const laid = (c: Curve): Curve => C.lift(c, (_, p) => hip(p[0], p[2]));
/** A straight line from the south to the north, at one height. */
const north = (x: number, y: number, s: number, n: number): Curve => C.straight([x, y, s], [x, y, n], 60);

export function arena({ plan }: Site): void {
  const z = plan.zone('Arena');
  deck(z); standRoad(z); grandstand(z); grandstandSteps(z); northEnd(z); overpass(z); southDeck(z); saturday(plan.zone('Contest at the arena'));
}

// ---- THE CONTEST'S SATURDAY: white, slim, on feet of its own, and where nobody rides -----------------------------------------------------

/** The strip behind the stands, along the viaduct's street side: its middle (x), its height, and the one step of all that stands on it, counted from z 0. */
const ROW = { x: 94.1, y: Y.second + .5, step: 3.8 } as const;
function saturday(z: Zone): void {
  // THE ROW: six coral flags between two light masts, in one line and at one distance (it leaves out the crowd's stair and the portal); a clipped hedge at their feet
  // hides the backs of the stands. (The viaduct's parapet beside them is ground on: nothing here stops anybody.)
  z.repeat([0, -1, -3, -4, -8, -9].map((k): Place => [ROW.x, ROW.y, k * ROW.step, 62]), (q, p) => {
    const at = framed(p as Place), pole = surface(); box(pole, at, [-.07, .07], [0, 9.2], [-.07, .07], [0, 1, 2, 3, 4]); box(pole, at, [.07, 1.8], [8.98, 9.06], [-.035, .035], [0, 1, 2, 4, 5]);
    q.put('Row flag', 'rail-white', pole, { solid: false }); q.quad('Row flag cloth', 'flag-coral', [at([.12, 2.98, 0]), at([1.72, 2.98, 0]), at([1.72, 8.98, 0]), at([.12, 8.98, 0])]);
  });
  z.repeat([0, -13.2, -34.9].map((q): Point => [ROW.x, ROW.y, q]), (g, [x, y, q]) => {
    const row = (name: string, paint: string, long: number, ribs: [number, number][]): void => g.loft(name, paint, C.straight([x, y, q + long], [x, y, q - long], 1e3), ribs, { solid: false, crease: 10 });
    row('Row hedge', 'hedge', 4.3, [[.16, .2], [.21, .88], [.13, 1], [-.27, 1], [-.35, .88], [-.3, .2]]); row('Row trough', 'concrete', 4.4, [[.26, 0], [.26, .34], [-.4, .34], [-.4, 0]]);
  });
  // (their base plates lie under the floor)
  z.repeat([1, -10].map((k): Place => [ROW.x, ROW.y - .72, k * ROW.step, 270]), (q, p) => lightMast(Object.assign(Object.create(q) as Zone, { put: (name: string, paint: string, s: Surface, o?: PutOptions) => { if (!name.endsWith('foot')) q.put(name, paint, s, { ...o, solid: false }); } }), 'Light mast', p as Place, { height: 14.4 }));
  mediaTower(z, 'Media tower', [62.1, Y.second, 44.9, 0]);
  speakerMast(z, 'Speaker mast', [88.2, Y.bank, 33.4, 310], { boxes: 4 });
  // THE RIDERS' BOARDS, flat against the pier between the two ways to the beach: nobody comes through there.
  boardStand(z, 'Riders boards', [92.4, Y.bank, 23.42, 284], { boards: 4, colours: ['navy', 'timber-pale'] });
  tripodCamera(z, 'Crown camera', [78.4, hip(78.4, -18.6) - .2, -18.6, 285]);
}

/** Under the joint between the viaduct's edge, which is bent, and what is laid straight against it: stone shines through there, and not the sea. */
const joint = (z: Zone, q: number, width: number, y: number): void => stripe(z, 'Joint', 'stone-pale', C.straight([WEST + .03, y, q - width / 2], [WEST + .03, y, q + width / 2], 1e3), .22, -.03);

/** THE DECK: paved, and of poured concrete where it rises to the Crown. */
function deck(z: Zone): void {
  const coast = EAST_COAST, end = coast.points[coast.points.length - 1], lip = bank([71.9, -59.5], [58.2, 22.7]);
  const a = C.corner(lip, [72.5, -42.4]), b = C.corner(lip, [72.5, -6.1]), mid = (a[2] + b[2]) / 2, half = (b[2] - a[2]) / 2;
  const rim = (q: number): Point => [72.5 + 9.9 * Math.sqrt(Math.max(0, 1 - ((q - mid) / half) ** 2)), 0, q];
  const turns = Array.from({ length: 21 }, (_, i) => mid - half * Math.cos((i + 1) / 22 * Math.PI));
  const seam = laid({ closed: false, points: [a, ...turns.map(rim), b] }), within = (x: number, q: number): boolean => q > a[2] && q < b[2] && x < rim(q)[0];
  // (no floor inside the closed bodies that stand on it: the stands, the road and the stairs between them, the bastion)
  const inside = [...LEDGE.parts.map(([from, to]) => [ROWS.front + .05, ROWS.front + ROWS.depth, from - .55, to + .55]), [87.4, 93.5, AXIS + CUT + .45, AXIS - CUT - .45], [86, 92.9, DOOR + 2.8, 5.05], [86, 93.5, -5.05, -8.95], [84.5, 93.5, FINALS.south + 5.95, FINALS.south + 1]];
  const holes = inside.map(([x0, x1, s, n]) => C.plot([x0, Y.bank, n], [x1, Y.bank, n], [x1, Y.bank, s], [x0, Y.bank, s]));
  // (rock: its rise to the Crown is ground to roll over, not a wall that a slow board stops on)
  painted(z, 'Finals deck', C.plot(lip, [58.2, Y.bank, 26], [70, Y.bank, 26], [84, Y.bank, 26], end, coast), holes, { rock: true, spacing: (x, q) => x > 84 || q < -46 || q > -2 ? 7 : q < AXIS - 2.4 ? (q > -41 && x < 83 ? .95 : 1.8) : 2.6, finest: .95, lines: [seam], relief: hip },
    (x, q) => within(x, q) ? 'concrete' : 'promenade');
  z.face('East sea wall', 'stone', coast, SEA - 1.5, 'left');
  // (and round its northern corner to the lip, where the flank of the wave stands against it)
  z.face('East sea wall', 'stone', C.curve([lip.points[0], coast.points[0]]), SEA - 1.5, 'left');
  // (between the two ways to the beach it goes on to the viaduct's pier: a slot there would take whoever rolls into it)
  const [a0, a1, a2, a3]: Point[] = [[91.76, Y.bank, 21.5], [93.35, Y.bank, 21.76], [92.55, Y.bank, 24.61], [91.3, Y.bank, 24.256]], seat = C.curve([a3, C.corner(coast, [91.4, 23.5]), a0]);
  z.ground('Finals deck', 'promenade', C.curve([a0, a1, a2, ...seat.points.slice(0, 2)], true), [], { rock: true }); stripe(z, 'Finals deck joint', 'promenade', seat, .2, -.03);
  z.face('East sea wall', 'stone', C.curve([a3, a2]), SEA - 1.5, 'right'); z.face('East sea wall', 'stone', C.curve([a0, a1]), Y.bank - .6, 'left');
}

/** THE ROAD THROUGH THE STANDS: down from the crest of the viaduct's wave between them, under a white portal with the contest's name. */
function standRoad(z: Zone): void {
  const line = (s: number, n: number): Curve => north(WEST, HEAD, s, n); joint(z, AXIS, 2 * CUT, HEAD);
  P.ramp(z, 'Stand road', 'poured', line(AXIS + CUT, AXIS - CUT), { down: 'left', to: Y.bank, steepest: 38, foot: 5, crown: 3.2, coping: false, side: 'stone-pale' });
  z.face('Stand road back', 'stone-pale', line(AXIS + CUT, AXIS - CUT), Y.bank, 'right');
  for (const k of [-1, 1]) {
    const q = AXIS + k * 5.3;
    z.box('Portal foot', { top: 'trim', side: 'stone-pale' }, [94.12, q], [1.12, 1.56], Y.second + .8, Y.bank);
    // (a ride along the stand's wall ends in it, and it has no door: whoever gets in is taken back)
    z.box('Portal foot floor', { top: 'stone', side: 'stone' }, [94.12, q], [1, 1.44], Y.bank + .1, Y.bank - .1, { visible: false, shadow: false, ward: true });
    z.box('Portal', { top: 'white', side: 'white' }, [94.12, q], [.36, .5], 14.9, Y.second + .78);
  }
  slab(z, 'Portal', 'white', [93.8, 94.4], [AXIS - 5.9, AXIS + 5.9], 16.3, 14.8);
  letters(z, 'Portal letters', 'INVITATIONAL', [93.8, 15.1, AXIS], 270, { high: .9, deep: .06, paint: 'navy', shadow: false, flush: true });
}

/** A squared body that is closed all round (it is seen from below): from and to in x and z, its top and its base. */
function slab(z: Zone, name: string, paint: string, [x0, x1]: readonly [number, number], [q0, q1]: readonly [number, number], top: number, base: number, solid = false): void {
  const w = (x1 - x0) / 2, x = (x0 + x1) / 2; z.loft(name, paint, C.curve([[x, top, q0], [x, top, q1]]), [[w, base - top], [w, 0], [-w, 0], [-w, base - top]], { capPaint: paint, solid });
}

/** A ledge along its edge (from the south to the north, its rider to the west of it), as deep as the line behind it.
 * (It falls by a finger's breadth to its back: there the lip of the stands lies over it.) */
function ledge(z: Zone, name: string, edge: Curve, back: number): void {
  const p = edge.points, y = p[0][1], low = y - .015, inner = C.offset(edge, .26, 'right').points.map(q => [Math.min(q[0], back), q[1], q[2]] as Point), n = p.length - 1;
  z.ground(name, 'trim', C.curve([...inner, [back, low, p[n][2]], [back, low, p[0][2]]], true), [], { spacing: 9 });
  z.loft(name, 'trim', edge, [[.26, 0], [0, 0], [0, -.16]], { closed: false });
  z.face(name, 'stone', C.lift(edge, y - .16), Y.bank, 'left');
  z.face(name, 'stone', C.curve([p[n], inner[n], [back, low, p[n][2]]]), Y.bank, 'left'); z.face(name, 'stone', C.curve([[back, low, p[0][2]], inner[0], p[0]]), Y.bank, 'left');
  z.rail(edge, { bare: true });
}
/** A ledge that comes down beside steps. */
function hubba(z: Zone, name: string, line: Curve, width: number, base: number, edges: readonly C.Side[] = ['left', 'right'], side = 'stone-pale'): void {
  const w = width / 2;
  z.loft(name, [side, 'trim', 'trim', 'trim', 'trim', 'trim', side, side], line, (_, q) => { const b = base - q[1]; return [[w, b], [w, -.16], [w, 0], [w - .22, 0], [.22 - w, 0], [-w, 0], [-w, -.16], [-w, b]]; }, { capPaint: side });
  for (const s of edges) z.rail(C.offset(line, w, s), { bare: true });
}

/** THE GRANDSTAND: a wing on each side of the road, the southern one cut once more by the crowd's own stair, and THE LONG LEDGE. */
function grandstand(z: Zone): void {
  LEDGE.parts.forEach(([s, n], k) => {
    stand(z, 'Grandstand', [ROWS.front, Y.bank, (s + n) / 2, 270], s - n - 1, { run: ROWS.run, down: 0 });
    // (its end walls run down with its rows: each is a hubba, but for the one beside the bastion)
    for (const q of k < 2 ? [s - .25, n + .25] : [s - .25]) z.rail(C.curve([[ROWS.front + ROWS.depth - 2.7, Y.bank + C.lerp(1.35, 7.6, 1 - 2.7 / ROWS.depth), q], [ROWS.front, Y.bank + 1.35, q]]), { bare: true });
    const { x, y } = LEDGE, from = n + BEND.r * Math.sin(BEND.turn * Math.PI / 180);
    const edge = k < 2 ? north(x, y, s, n) : C.curve([[x, y, s], ...Array.from({ length: 8 }, (_, i): Point => { const a = i / 7 * BEND.turn * Math.PI / 180; return [x - BEND.r * (1 - Math.cos(a)), y, from - BEND.r * Math.sin(a)]; })]);
    ledge(z, 'Long ledge', edge, ROWS.front);
    // a floor over the gap between its back and the viaduct
    const back = ROWS.front + ROWS.depth + .2; z.box('Grandstand back', { top: 'terrace', side: 'stone-pale' }, [(back + WEST) / 2, (s + n) / 2], [WEST - back, s - n], Y.second + .5, Y.second - .5); joint(z, (s + n) / 2, s - n, Y.second + .5);
  });
  P.stairs(z, 'Crowd stair', { at: [WEST - .02, -7], top: Y.second, way: 270, width: 3, ...STEP, paint: STEPS });
  z.box('Grandstand buttress', { top: 'terrace', side: 'stone-pale' }, [94.75, -4.9], [2.4, 1.3], 6.2, -1.5); joint(z, -7, 3, Y.second); // (the ledge behind the stands is narrower than he is here)
}
/** THE GRANDSTAND STEPS, from the viaduct's door down to the round end of the bowl. */
function grandstandSteps(z: Zone): void {
  const s = P.stairs(z, 'Grandstand steps', { at: [WEST - .02, DOOR], top: Y.second, way: 270, width: 6, ...STEP, paint: STEPS }); joint(z, DOOR, 6, Y.second);
  for (const side of [-1, 1]) { const [a, b] = [s.at(0, side * 3.5, .5), s.at(s.run, side * 3.5, .5)]; hubba(z, 'Grandstand hubba', C.curve([a, [b[0], s.y + .5, b[2]], [b[0] - .7, s.y + .5, b[2]]]), 1, Y.bank, side > 0 ? ['left'] : ['left', 'right']); }
  P.handrail(z, s, 0, { over: .9, before: .3, after: .9, paint: 'rail-coral' });
}

/** THE NORTH END: between the steps of the finals and the stands the score tower on its bastion. */
function northEnd(z: Zone): void {
  const edge = FINALS.south, slope = 6.4 / 28 / .31, top = (x: number): number => Y.second + .1 - (FINALS.west - x) * slope, X = 86.4, Q = edge + 3.22, up = Y.second;
  // (the cheek of the steps: it begins level with the platform, and nobody grinds it: the overpass runs above it)
  const q = edge + .46; hubba(z, 'Finals hubba', C.curve([[FINALS.west + .03, up + .004, q], [FINALS.west - .13, up + .004, q], [80.8, top(80.8), q], [80.2, top(80.8), q]]), .94, Y.bank, []);
  // (one floor from the stand to the platform. The walls that are only seen from the beach, through the arches, end three millimetres under it: in its very
  // plane they break through the seam as a row of dots.)
  const [w, e, s, n] = [84.32, WEST - .01, Q + 2.28, Q - 2.28], wall = C.curve([[e, up, s], [w, up, s], [w, up, n], [FINALS.west + .02, up, n]]), behind = C.curve([[FINALS.west + .02, up - .003, edge], [e, up - .003, edge], [e, up - .003, s]]);
  z.ground('Bastion', 'terrace', C.curve([...wall.points, [FINALS.west + .02, up, edge], [e, up, edge]], true));
  z.face('Bastion', 'trim', wall, up - .32, 'left'); for (const c of [C.lift(wall, up - .32), behind]) z.face('Bastion', 'stone-pale', c, Y.bank, 'left');
  scoreTower(z, 'Score tower', [X, up, Q, 270]);
  flag(z, 'Tower flag', [X, up + 9.6, Q, 270], 'flag-coral', { height: 5.4, tall: 2.6 });
  // what grows at the foot of its wall: no higher than the board, which is read from the bowl
  z.palm([82.2, Y.bank, -40.3], 4.8, 225); z.palm([83.4, Y.bank, -42.9], 3.7, 160);
  for (const [x, q, kind, size] of [[83.9, -42.7, 'broadleaf', 1.2], [83, -40.6, 'fern', 1.1], [82.2, -41.2, 'flowers', .9]] as const) z.plant(kind, [x, Y.bank, q], size);
}
/** THE OVERPASS: a coral bar round the northern stand. It grows out of the parapet of the viaduct at its last crest, swings round behind the
 * tower and out over the deck before the rows, and comes home to the head of the road through the stands: as high there as where it began,
 * so it is ridden both ways. At its lowest it is five metres over the deck: whoever rides there passes under it. */
function overpass(z: Zone): void {
  const [x, r, s] = [86.25, 8.78, AXIS - 3.4], q = s - r, n = q - r, E = 95.5, crest = -37.7;
  const way = C.join(C.straight([94.2, 0, s], [x, 0, s], 2.7), C.circle(x, q, r, { from: 90, to: 270, pieces: 20 }), C.circle(E - crest + n, crest, crest - n, { from: 270, to: 360, pieces: 9 }));
  const at = C.distances(way), low = 94.2 - x + r * Math.PI / 2, long = C.lengthOf(way), bar = C.lift(way, (_, _p, i) => C.lerp(8.5, at[i] < low ? HEAD + .55 : 11.18, at[i] < low ? C.ramp(at[i], low, 1) : C.ramp(at[i], low, long))), p = bar.points;
  // before the crest one is on the parapet itself, a hand within its own line: from the road this one is the nearer
  z.rail(C.join(bar, C.curve([[E, 11.08, -36.5], [E, 10.86, -35.2], [E, 10.58, -33.9], [E, 10.28, -32.2], [E, 10.18, -30.5], [E, 10.08, -29.4]])), { bare: true, name: 'Overpass' });
  // (it is stouter than other bars, for it is seen from over the baths; it stands in the road's edge on one leg, and goes into the stone at its other end)
  z.tube('Overpass', 'rail-coral', C.lift(C.curve([[94.4, 9.6, s], [94.4, p[0][1] - .25, s], [94.35, p[0][1] - .08, s], ...p.slice(0, -1), [E - .05, 11.18, crest], [E - .1, 11, -36.3], [E - .4, 10.3, -34.4]]), (_, q) => q[1] - .04), .14, { sides: 6, solid: false });
  // two bent posts carry it before the stand: one out of the walk at its feet, one out of the plants beside it
  for (const [k, foot] of [[1, Y.bank + 1], [-1, Y.bank]] as const) {
    const [fx, fz] = [83.7, q + k * 4.95], tip = p[C.nearest(bar, 80.65, q + k * 6.65)], l = Math.hypot(tip[0] - fx, tip[2] - fz), [u, v] = [(tip[0] - fx) / l, (tip[2] - fz) / l], y = tip[1] - .08, side = (w: number): Point => [tip[0] + v * w, 0, tip[2] - u * w];
    z.loft('Overpass post', 'white', C.curve([side(.15), side(-.15)]), [[l - .32, foot], [l - .36, y - 2.6], [l - .75, y - 1.35], [1.75, y - .58], [.8, y - .2], [-.14, y - .04], [.85, y + .06], [1.95, y - .12], [l - .3, y - .85], [l + .16, y - 2.2], [l + .3, foot]], { capPaint: 'white', solid: false });
  }
}

/** THE SOUTH DECK, where those wait who ride next: the podium before the steps' sunlit wall. Its front is one line, from third over first to second. */
function southDeck(z: Zone): void {
  // (it ends short of x 86: whoever comes down East road 2 rolls out past it)
  const wide = 2.55, [x, q, half] = [93.72 - 1.5 * wide - .02, 15.2, 1.66], at = (h: number): number => Y.bank + h, E = x + wide / 2, W = x - wide / 2;
  // (its third place goes on into the viaduct's pier, and the deck is closed before it as far as the beach ramp: whoever fell between them hung there and never came out)
  podium(z, 'Podium', [x, Y.bank, q, 180], wide, 1.38);
  z.ground('Deck end', 'stone', { closed: true, points: [[91.9, 3.14, 16.8], [91.9, 3.14, 16.95], [94.42, 2.8, 17.37], [94.42, 2.8, 16.8]] }, [], { spacing: 1e3 });
  for (const [from, to, low, name] of [[E + 1.25, E, .55, 'Podium step 3'], [W - .7, W, .85, 'Podium step 2']] as const)
    z.loft(name, 'white', C.curve([[from, at(low) + .005, q], [to, at(1.2), q]]), (_, p) => [[half, at(low) - p[1]], [half, 0], [-half, 0], [-half, at(low) - p[1]]], { capPaint: 'white' });
  z.rail(C.curve([[E + 1.6, at(.55), q + half], [E + 1.25, at(.55), q + half], [E, at(1.2), q + half], [W, at(1.2), q + half], [W - .7, at(.85), q + half], [W - wide - .02, at(.85), q + half]]), { bare: true });
}
