import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import type { PutOptions, Stand, Zone } from '../../parkKit/plan';
import { surface, turned, type Surface } from '../../parkKit/surfaces';
import { beside, land, MOLE, QUAY, ribbon, TOWN } from './coast';
import { SEA } from './lines';
import type { Site } from './site';
import { rock } from './props/beach';
import { eventFence } from './props/contest';
import * as H from './props/harbour';
import { terraceHouses } from './props/houses';
import { bollard, treePit } from './props/street';
import type { Stocked } from './props/stock';
import { body, box, framed, type Place } from './props/town';

// THE HARBOUR. The other half of the picture from the terraces, the loop and the viaduct: a marina behind its mole; a quay of granite and
// over it a walk under one row of palms; the old town, a straight front of narrow houses with more of them up the slope behind; the market
// hall where the quay bends away; flats round the bend, where the evening sun stands on them, and villas over them. Nobody rides here and
// nothing of it is solid. What stands in more than one place is built once and repeated (and best built where it looks due north: its
// numbers are short there).

const SEEN: PutOptions = { solid: false }, FAR: PutOptions = { solid: false, shadow: false };
/** The front of the houses: the back edge of the pavement across the street. */
const FRONT = C.offset(QUAY, 27.8, 'right');
/** What stands on the ground `off` metres behind the quay's edge (less than nothing: out over the water), `s` along it, looking at the water unless it is turned. */
const at = (s: number, off: number, turn = 0, over = 0): Place => beside(QUAY, s, off, 'right', turn, over);
/** The same on the water. */
const afloat = (s: number, off: number, turn = 0): Place => at(s, off, turn, SEA - TOWN.street);
/** A house whose middle lies `deep` metres behind that front, `a` metres along it. */
const house = (a: number, deep: number): Stand => beside(FRONT, a, deep, 'right');
/** A house on its own ground. */
const on = (x: number, q: number, faces: number, over = 0): Stand => [x, land(x, q) + over, q, faces];
const own = (p: Stand): Place => p as unknown as Place;
/** The same place in short numbers: a hand's breadth is enough for a house or a boat, and every part of every copy writes its place down. */
const brief = ([x, y, z, faces = 180, size = 1]: Stand): Stand => [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10, Math.round(faces), size];
/** Places at one spacing along a line, their fronts to its left. */
const row = (line: Curve, from: number, to: number, every: number): Stand[] => Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => { const s = from + every * i, p = C.pointAt(line, s), q = C.pointAt(line, s + .5), o = C.pointAt(line, Math.max(0, s - .5)); return [p[0], p[1], p[2], Math.atan2(q[0] - o[0], o[2] - q[2]) * 180 / Math.PI - 90]; });

/** THE HARBOUR: the marina behind its mole, the quay, the old town over it. */
export function harbour(site: Site): void {
  marina(site); waterside(site); oldTown(site); eastTown(site); mole(site); yard(site);
}

/** Two pontoons alike, square to the old town's quay, far enough apart for a boat to turn between them, and clear of what is ridden on the water west of them: where each leaves the quay. */
const PONTOONS = [[172, 109.3], [226, 100.5]] as const;
/** Whatever lies on its own anchor looks into the same wind. */
const WIND = 68;

function marina({ plan }: Site): void {
  const z = plan.zone('Marina'), feet = PONTOONS.map(([x, q]): Stand => [x, SEA, q, 0]); let berths: Stand[] = [];
  z.repeat(feet, (q, p) => {
    const to = framed(own(p)), high = TOWN.quay - SEA, bar = (r0: number, r1: number, u0: number, u1: number, sides: readonly number[]): Surface => body(surface(), [[r0, high + u0, 0], [r1, high + u0, 0], [r1, .9 + u0, 9.4], [r0, .9 + u0, 9.4], [r0, high + u1, 0], [r1, high + u1, 0], [r1, .9 + u1, 9.4], [r0, .9 + u1, 9.4]].map(c => to(c as unknown as Point)), sides);
    berths = H.pontoon(q, 'Pontoon', C.curve([[p[0], SEA, p[2] - 9], [p[0], SEA, p[2] - 64.8]]), { every: 13.6, lamps: false });
    q.put('Gangway', 'driftwood', bar(-.9, .9, -.16, .04, [4, 5]), SEEN); for (const k of [-.96, .88]) q.put('Gangway side', 'rail-white', bar(k, k + .08, -.2, 1.1, [1, 2, 3, 4]), SEEN);
  });
  // who lies where: sailing yachts large and small, motor yachts between them, here and there nobody (no berths before the office's pier, nor in the corner where the quay turns towards the second pontoon, nor where the large ones have to pass)
  const sail: Stand[] = [], motor: Stand[] = [], free = feet.flatMap(([x, , q]) => berths.map(([a, y, b, faces]): Stand => [a + x - feet[0][0], y, b + q - feet[0][2], faces])).filter(([x, , q]) => x < 172 ? q < 90 : x < 226 || q < 78 && q > 54), order = 'LsMLL.sLM.LLsM.LsL.MsL.sML';
  free.forEach((b, i) => { const k = order[i % order.length], [long, size] = k === 'L' ? [17.5, 1] : k === 's' ? [14.2, .8] : [16.8, 1]; if (k === '.') return; const [x, y, q, faces] = H.berthed(b, long, i % 5 === 3 ? 'in' : 'out'); (k === 'M' ? motor : sail).push([x, y, q, faces, size]); });
  // along the quay lie the large ones, their sterns to it; behind the mole, on their own anchors, those who stay a night
  motor.push(...([[275, 13.6, 1.45], [285, 12.6, 1.35]] as const).map(([s, off, size]): Stand => [...afloat(s, -off), size] as unknown as Stand));
  sail.push(...([[197, 20, 1], [214, 14, .9], [232, 13, 1.1]] as const).map(([x, q, size]): Stand => [x, SEA, q, WIND, size]));
  z.repeat(sail.map(brief), (q, p) => H.sailBoat(q, 'Sailing yacht', own(p))); z.repeat(motor.map(brief), (q, p) => H.motorYacht(q, 'Motor yacht', own(p)));
  z.repeat([[172, SEA, 39.4, 90], ...[149, 168].map(s => brief(afloat(s, -3.6, 90) as unknown as Stand))], (q, p) => H.fishingBoat(q, 'Fishing boat', own(p)));
  ferry(z, afloat(334, -5.6, 90));
}

/** THE FERRY at the quay outside the mole: 35 long, two decks with long windows under white slabs, the upper one open behind, the wheelhouse over them. */
function ferry(z: Zone, place: Place): void {
  const to = framed(place), white = surface(), glass = surface(), navy = surface();
  // (a body between two outlines: half as wide behind as before, from its tail to its front, at one height and at another)
  const part = (s: Surface, [w0, a0, b0, u0]: readonly number[], [w1, a1, b1, u1]: readonly number[], nose = 1, sides?: readonly number[]): Surface => body(s, [[w0, u0, a0], [w0 * nose, u0, b0], [-w0 * nose, u0, b0], [-w0, u0, a0], [w1, u1, a1], [w1 * nose, u1, b1], [-w1 * nose, u1, b1], [-w1, u1, a1]].map(p => to(p as unknown as Point)), sides);
  for (const [s, u0, u1, w0, w1, n0, n1] of [[navy, -.3, 1.1, 3.9, 4.3, 14.4, 15.4], [white, 1.1, 3, 4.3, 4.8, 15.4, 17.6]] as const) { part(s, [w0, -17, 8, u0], [w1, -17.4, 8, u1], 1, [0, 2, 3, 4]); part(s, [w0, 8, n0, u0], [w1, 8, n1, u1], .04, [0, 1, 2, 4]); }
  part(white, [4.2, -14.6, 9.6, 3], [4.2, -14.6, 8, 7.2], .8, [0, 1, 2, 3]); part(glass, [4.32, -13.4, 7, 4.5], [4.32, -13.4, 6.6, 6.3], 1, [0, 1, 2, 3]); part(white, [4.7, -17, 9.4, 7.2], [4.7, -17, 9.4, 7.5]);
  part(white, [3.5, -6, 6.6, 7.5], [3.5, -6, 5.4, 11.2], .85, [0, 1, 2, 3]); part(glass, [3.62, -5, 5.2, 8.8], [3.62, -5, 4.8, 10.4], 1, [0, 1, 2, 3]); part(white, [4.1, -15, 6.8, 11.2], [4.1, -15, 6.8, 11.5]); for (const k of [-3.7, 3.7]) box(white, to, [k - .14, k + .14], [7.5, 11.2], [-14.5, -14.2], [0, 1, 2, 3]);
  part(white, [2.2, 1.4, 5.4, 11.5], [2.2, 1.4, 5.5, 12.3], .8, [0, 1, 2, 3]); part(glass, [2.2, 1.4, 5.5, 12.3], [2.3, 1.4, 6, 14], .8, [0, 1, 2, 3]); part(white, [2.6, 1, 6.4, 14], [2.6, 1, 6.4, 14.25], .8); part(navy, [.8, -4.2, -1.9, 11.5], [.7, -4.6, -2.6, 14.4], 1, [0, 1, 2, 3, 4]); box(white, to, [-.09, .09], [14.2, 17.6], [2.6, 2.8], [0, 1, 2, 3]);
  z.put('Ferry', 'white', white, SEEN); z.put('Ferry windows', 'glass-dark', glass, SEEN); z.put('Ferry foot', 'hull-navy', navy, SEEN);
}

function waterside(site: Site): void {
  const z = site.plan.zone('Waterside'), walk = C.lift(C.offset(QUAY, 8.3, 'right'), TOWN.street + .02), long = C.lengthOf(walk), every = 19;
  // one row for everything on the walk: a palm, a lamp midway to the next, a seat beside every third palm
  const palms = row(walk, 10 + every, long - 6, every); z.repeat(palms, (q, p) => treePit(q, 'Palm pit', own(p), { solid: false, kerb: .14 }));
  palms.forEach(([x, y, q], i) => z.palm([x, y, q], 13.4 + (i * 7 % 5) * .55, i * 67 % 360));
  site.town.stand('lamp', ...row(walk, 19.5, long - 10, every)); site.town.stand('seat', ...row(walk, 71.6, long - 10, every * 3));
  // the wall over the quay ends in a kerb one can sit on
  for (const [from, to] of [[0, 154], [157, 356]] as const) z.loft('Quay wall cap', 'trim', C.thinned(C.lift(C.offset(C.part(QUAY, from, to), 6.2, 'right'), TOWN.street), .3), [[-.3, -.2], [-.3, .5], [.35, .5], [.35, 0]], { closed: false, ...FAR });
  // (it is open where the ramp goes down along the wall to the pontoons)
  const way = C.part(QUAY, 128.5, 155.5), y = (t: number): number => C.lerp(TOWN.quay, TOWN.street + .03, Math.min(1, t * 1.07)); ribbon(z, 'Quay ramp', 'terrace', way, 'right', 3.9, 6.2, y, y, { ...FAR, ward: false }); z.face('Quay ramp side', 'stone-pale', C.lift(C.offset(way, 3.9, 'right'), y), TOWN.quay - .1, 'left', FAR);
  z.repeat(row(C.lift(C.offset(QUAY, .7, 'right'), TOWN.quay), 26, 354, every), (q, p) => bollard(q, 'Bollard', own(p), { solid: false }));
  // out over the water: the restaurant on its piles, the harbour office on a pier of its own at the first pontoon's foot
  const table: Place = [121, TOWN.quay, 101.8, 0]; H.restaurant(z, 'Restaurant', table, { canvas: 'canvas-navy', piles: 2.8 }); z.put('Planted roof', 'lawn', box(surface(), framed(table), [-14.3, 14.3], [5.8, 5.94], [-10.5, 3.7], [0, 1, 2, 3, 4]), SEEN); // (its roof is what one sees of it from the loop)
  const office: Place = [157.5, TOWN.quay, 104.3, 0]; z.put('Office pier', 'concrete', box(surface(), framed(office), [-9.4, 9.4], [-2.6, .02], [-5.7, 6.6], [0, 1, 2, 3, 4]), SEEN); H.harbourOffice(z, 'Harbour office', office);
  // the street: cars along its houses (none before the lane)
  const kerb = C.lift(C.offset(QUAY, 23.1, 'right'), TOWN.street - .1); site.town.park(...H.parking(C.part(kerb, 46, 150), 'left', { full: .45, seed: 2 }), ...H.parking(C.part(kerb, 200, 392), 'left', { full: .18, seed: 8 }));
}

/** The old houses: which of the kit's nine each letter is, and how wide. */
const OLD: Readonly<Record<string, readonly [kind: number, wide: number]>> = { a: [0, 9], b: [3, 8], c: [4, 9], d: [5, 10.4] };

function oldTown(site: Site): void {
  const z = site.plan.zone('Old town'), places: Record<string, Stand[]> = { a: [], b: [], c: [], d: [] };
  // the front, dead straight from the lane to the market; west of the lane it turns with the street
  const LANE = 131, Z = 138; let x = LANE + 4; for (const k of 'bdcabcda') { const wide = OLD[k][1]; places[k].push([x + wide / 2, TOWN.street, Z + 7, 0]); x += wide; }
  // (one house beside the other along a line, at one height, each looking at it)
  const terrace = (line: Curve, from: number, kinds: string, high: number = TOWN.street): void => { for (const k of kinds) { const wide = OLD[k][1], [px, , pq, faces] = beside(line, from + wide / 2, 7, 'right'); places[k].push([px, high, pq, faces]); from += wide; } };
  terrace(FRONT, 68, 'dab');
  // up the slope behind, two streets more, each level on a wall of its own, its houses along the upper side; the lane climbs to the first between its own walls
  const half = 4.2, lane: Curve = C.curve([[LANE, TOWN.street + .05, Z - 1], [LANE, TOWN.street + .05, 160], [LANE, 9.7, 212.6]]);
  for (const [from, to, high, rows, open] of [[[108, 226.5], [184, 197.4], 9.7, [[2.5, 'cb'], [29.5, 'acbda']], true], [[130, 237], [188, 212.2], 24.1, [[5, 'bcdca']], false]] as const) {
    const way = C.curve([[from[0], high, from[1]], [to[0], high, to[1]]]), [a, d] = C.lift(way, high + .9).points, [b, c] = C.lift(C.offset(way, 5, 'left'), high + .9).points, mouth = (px: number): Point => [px, b[1], C.lerp(b[2], c[2], (px - b[0]) / (c[0] - b[0]))];
    ribbon(z, 'Upper street', 'terrace', way, 'left', 0, 5, high, high, { ...FAR, ward: false });
    for (const run of open ? [[a, b, mouth(LANE - half)], [mouth(LANE + half), c, d]] : [[a, b, c, d]]) z.face('Upper street wall', 'stone-pale', C.curve(run), high - 6, 'left', FAR);
    for (const [s, kinds] of rows) terrace(way, s, kinds, high);
  }
  for (const k of Object.keys(places)) z.repeat(places[k].map(brief), (q, p) => terraceHouses(q, `Old house ${k}`, own(p), 1, { first: OLD[k][0], down: 3 }));
  ribbon(z, 'Lane', 'terrace', lane, 'right', -half, half, (_, p) => p[1], (_, p) => p[1], { ...FAR, ward: false }); for (const side of ['left', 'right'] as const) z.face('Lane wall', 'stone-pale', C.offset(lane, half, side), TOWN.street - .4, side, FAR);
  for (const q of [166, 178, 190]) for (const x of [LANE - 6.6, LANE + 6.6]) z.round([x, land(x, q), q], 9.5 + (q + x) % 3 * .6, q * 7 % 360);
  // the market hall closes the row; the quay leaves it here, and what lies between is its square
  const TOP = TOWN.street + .5, edge = C.lift(C.offset(C.part(FRONT, C.reach(FRONT, 208, 137).s, C.reach(FRONT, 262, 112).s), .3, 'left'), TOP), end = edge.points[edge.points.length - 1];
  z.ground('Market square', 'terrace', C.plot(edge, [end[0], TOP, Z - 1], [252, TOP, Z + 2], [208, TOP, Z + 2]), [], { spacing: 1e3, ...FAR }); z.face('Market step', 'stone-pale', edge, TOWN.street, 'left', FAR);
  z.repeat([220, 241.6].map((x): Stand => [x, TOP + .2, Z + 8.5, 0]), (q, p) => H.marketHall(q, 'Market hall', own(p), { folds: 3, down: .6 }));
  for (const [a, rise] of [[210, 9.5], [218, 11], [226, 10]] as const) { const [x, , q] = house(a, 7); z.round([x, TOP - .1, q], rise, a * 40); }
}

function eastTown(site: Site): void {
  const z = site.plan.zone('East town'), town = site.town;
  town.stand('stepped flats', house(255, 13)); town.stand('bow flats', house(300, 14)); town.stand('small flats', house(404, 12));
  z.repeat([20, 8.4, -3.2, -14.8].map((q): Stand => [309, TOWN.street, q, 270]), (q, p) => H.boatShed(q, 'Boat shed', own(p), { count: 1, open: [], down: .6 }));
  const [north, south] = [26, -21].map(q => C.reach(FRONT, 296, q).s).sort((a, b) => a - b), yard = TOWN.street + .03; z.ground('Shed yard', 'terrace', C.plot(C.lift(C.part(FRONT, north, south), yard), [302, yard, -21], [302, yard, 26]), [], { spacing: 1e3, ...FAR });
  // up the slope: villas in two rows
  const villas: readonly (readonly [Stocked, number, number])[] = [['court villa', 210, 66], ['long villa', 234, 52], ['tall villa', 272, 50], ['court villa', 312, 76], ['stepped villa', 326, 50], ['long villa', 340, 80], ['court villa', 372, 50], ['crossed villa', 388, 78], ['tall villa', 414, 50]];
  for (const [what, a, deep] of villas) town.stand(what, house(a, deep));
  // the cape: three villas that look over the marina
  town.stand('stepped villa', on(268, -118, 232)); town.stand('long villa', on(294, -104, 238)); town.stand('crossed villa', on(316, -84, 246));
  // the street ends in a turning place round one great tree
  const end: Point = [274, TOWN.street + .06, -66], ring = C.circle(end[0], end[2], 12, { y: end[1], pieces: 16 }), island = C.circle(end[0], end[2], 4.4, { y: end[1], pieces: 8 });
  z.ground('Turning place', 'road', ring, [island], { spacing: 1e3, ...FAR }); z.ground('Turning island', 'lawn', island, [], { spacing: 1e3, ...FAR });
  z.tree([end[0], end[1] + .2, end[2]], 15, 40);
  // round trees where the flats leave room along the pavement; green between the houses, up the slope and over the cape
  for (const [a, deep, rise] of [[277, 9, 10.5], [279, 17, 9], [322, 8, 10], [323, 17, 11.5], [381, 9, 10], [386, 17, 11.5]] as const) { const [x, y, q] = house(a, deep); z.round([x, y, q], rise, a * 50); }
  const behind = (a0: number, a1: number, near: number, far: number): Curve => { const way = C.part(FRONT, a0, a1); return C.curve([...C.offset(way, near, 'right').points, ...C.offset(way, far, 'right').points.slice().reverse()], true); };
  gardens(z, [C.curve([[212, 0, -166], [214, 0, -150], [236, 0, -128], [252, 0, -112], [262, 0, -96], [300, 0, -78], [322, 0, -62], [340, 0, -84], [330, 0, -108], [300, 0, -128], [270, 0, -146], [230, 0, -170]], true), behind(204, 421, 38, 100), C.curve([[88, 0, 240], [122, 0, 238], [132, 0, 254], [192, 0, 232], [194, 0, 180], [222, 0, 170], [214, 0, 214], [196, 0, 250], [130, 0, 268], [88, 0, 262]], true), C.curve([[112, 0, 174], [123, 0, 174], [123, 0, 208], [112, 0, 212]], true), C.curve([[140, 0, 172], [182, 0, 166], [184, 0, 182], [140, 0, 202]], true), C.curve([[208, 0, 196], [224, 0, 180], [250, 0, 190], [276, 0, 204], [270, 0, 236], [240, 0, 250], [204, 0, 244]], true)],
    [...villas.map(([, a, deep]) => house(a, deep)), on(268, -118, 0), on(294, -104, 0), on(316, -84, 0), house(255, 13), house(300, 14)]);
}

/** Bushes and low trees between the houses: rounds of leaves, light ones and dark ones, scattered over these grounds, clear of what is built there. */
function gardens(z: Zone, grounds: readonly Curve[], built: readonly Stand[]): void {
  const light: Stand[] = [], dark: Stand[] = [], hash = (n: number): number => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); }; let n = 0;
  for (const area of grounds) { const xs = area.points.map(p => p[0]), qs = area.points.map(p => p[2]); for (let q = Math.min(...qs); q < Math.max(...qs); q += 13) for (let x = Math.min(...xs); x < Math.max(...xs); x += 14) {
    const px = Math.round(x + hash(n) * 9), pq = Math.round(q + hash(n + .3) * 8), lit = hash(n + .6), size = Math.round(6 + hash(n + .8) * 5) / 10; n++; if (lit < .36 || !C.inside(area, px, pq) || built.some(b => Math.hypot(b[0] - px, b[2] - pq) < 18)) continue;
    (lit < .68 ? dark : light).push([px, Math.round((Math.min(...[-4, 0, 4].flatMap(d => [land(px + d, pq), land(px, pq + d)])) - .4) * 10) / 10, pq, Math.round(lit * 36) * 10, size]);
  } }
  const dome = (x: number, q: number, r: number, high: number, y: number): Surface => turned(x, q, [[r, y], [r * .76, y + high * .68], [0, y + high]], { sides: 7 });
  for (const [places, name, paint, k] of [[light, 'Garden', 'leaf', 1], [dark, 'Garden shade', 'leaf-dark', -1]] as const) z.repeat(places, (own1, [x, y, q]) => own1.put(name, paint, [dome(x, q, 5.6, 6.6, y), dome(x + 5.4 * k, q + 2.2, 4.2, 4.6, y), dome(x - 2.6 * k, q + 4.8, 3.8, 3.8, y)], SEEN));
}

function mole({ plan, town }: Site): void {
  // rock along its sea side, and at the foot of the cape across the water; on it, seats that look back at the marina
  const z = plan.zone('Mole'), foot = C.lift(C.offset(MOLE, 4.6, 'right'), SEA - .5), far = C.curve([[251, SEA - .8, -68], [246, SEA - .8, -92], [238, SEA - .8, -110], [226, SEA - .8, -126], [214, SEA - .8, -140], [203, SEA - .8, -152]]);
  const armour = row(foot, 4, C.lengthOf(foot) - 1, 3).map(([x, y, q], i): Stand => [x + Math.sin(i * 2.1) * .5, y + (i % 3) * .25, q + Math.cos(i * 1.7) * .5, i * 97 % 360, .88 + (i * 5 % 4) * .12]);
  const fallen = ([[3, 1.7], [7.5, .9], [20, 1.3], [24.5, 1.9], [28.5, .9], [44, 1.4], [61, 1.8], [65.5, 1], [79, 1.2], [83, 1.7], [98, 1.5]] as const).map(([s, size]): Stand => { const [x, y, q] = C.pointAt(far, s); return [x, y, q, s * 37 % 360, size]; });
  z.repeat([...armour, ...fallen].map(brief), (q, p) => rock(q, 'Armour', own(p), { size: 3.6, seed: 5, solid: false }));
  town.stand('seat', ...row(C.offset(MOLE, 1.7, 'right'), 30, 80, 40));
  z.repeat([[176.6, -1.4, 17.5, 300], [...on(221, -159, 240, -.4), .5] as unknown as Stand], (q, p) => H.moleLight(q, 'Mole light', own(p))); // (and a small beacon of its kind at the cape's tip)
}

/** The contest's yard on the quay square: two closed vans with their masts up behind a fence. */
function yard({ plan }: Site): void {
  const z = plan.zone('Contest yard'), vans = [at(20, 11.2, 90), at(33, 11.2, 90)];
  z.repeat([[196, TOWN.street - .1, 127.6, 90], ...vans], (q, p) => H.van(q, 'White van', own(p), { closed: true })); // (and one that unloads before the market)
  z.repeat(vans.map((v): Stand => { const [x, y, q] = framed(v)([0, 0, -1]); return brief([x, y, q, 0]); }), (q, p) => { const mast = surface(); box(mast, framed(own(p)), [-.08, .08], [3.5, 12], [-.08, .08], [0, 1, 2, 3, 4]); box(mast, framed(own(p)), [-.3, .3], [11.4, 11.9], [-.1, .3]); q.put('Mast', 'rail-white', mast, SEEN); });
  eventFence(z, 'Yard fence', C.lift(C.offset(C.part(QUAY, 13, 38), 13.9, 'right'), TOWN.street), { solid: false });
}
