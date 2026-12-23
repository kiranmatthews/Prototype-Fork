import * as C from '../../parkKit/curves';
import type { Curve, Knot, Point } from '../../parkKit/curves';
import { fill } from '../../parkKit/fill';
import type { PutOptions, Zone } from '../../parkKit/plan';
import { surface, type Surface } from '../../parkKit/surfaces';
import { SEA, type XZ } from './lines';
import { woods } from './props/green';

// THE TOWN'S GROUND. The park is the point in the middle of a bay: west of it a long beach under a promenade and a boulevard, east of it
// the marina behind its mole, behind it the town, and round everything a green ridge that runs out into two capes. Nobody rides here. All
// of this ground is `outOfBounds`: whoever lands on it, or swims across to it, is taken back into the park. So nothing that stands on it
// has to be solid, and what is far away is built for the eye of someone in the park.

/** The levels of the town: its streets and promenades, the quay the boats lie at, the sand under the sea wall. */
export const TOWN = { street: .6, quay: -2.2, sand: -2.75 } as const;
/** How far behind the middle of the street the woods begin: the town has what lies between. */
export const WOODS = 108;
/** How it is put down: felt by whoever leaves the park, and too far off to throw a shadow. */
const GROUND: PutOptions = { ward: true, shadow: false };
const flat = (knots: readonly Knot[], y: number, step = 7): Curve => C.lift(C.spline(knots, { step }), y);

// ---- its shores, each listed from the park outwards
/** The edge of the west promenade: the top of the sea wall, with the sand to its RIGHT. It begins at the promenade's head, beside the high road, where the visitors come in. */
export const BEACH_WALL = flat([[-108.8, 55], [-108.6, 67], [-110.4, 80], [-117, 93], [-129, 104.4], [-147, 112.6], [-169, 116.4], [-193, 116], [-217, 111], [-238, 101.6], [-257, 88], [-272, 71], [-283, 50.6], [-290, 28], [-293.4, 3], [-293.4, -22], [-290.4, -46], [-284, -69]], TOWN.street, 6);
/** Where the town's beach begins: the park's own ends on this line across the sand, at the high road's third pier, and the visitors' fence stands along it. From there the sand runs in under the arches. */
export const SAND_LINE = 38;
const LEAD = flat([[-96.2, SAND_LINE], [-96.4, 42], [-99, 48], [-104.6, 53]], TOWN.street, 4);
/** THE HEAD OF THE PROMENADE, beside the high road's arches: its north side, where the sea wall turns the corner and the visitors go down to the sand. */
export const HEAD = { north: 54.9, west: -108.8, east: -90 } as const;
/** The edge of the quay in the east, with the water to its LEFT: along the marina, then north along the foot of the eastern town. */
export const QUAY = flat([[50, 90], [66, 97.6], [76, 101.4], [90, 105.6], [106, 108.6], [124, 110], [150, 110], [178, 109], [204, 106.6], [226, 100.6], [243, 89.4], [254.6, 73.6], [261.6, 54], [265.4, 32], [266.6, 10], [265.6, -14], [262, -38], [255.6, -60]], TOWN.quay, 6);
/** The mole that shelters the boats, from the eastern shore to its light. */
export const MOLE = flat([[267, 3], [250, -3.4], [229, -4.4], [208, -.6], [190, 7.4], [175, 18.6]], -1.4, 5);
/** The capes: where their rock goes under the water, from the end of the town's shore out to the tip and round it to the sea's side. */
const WEST_CAPE: readonly Knot[] = [[-266, -76], [-262, -96], [-262, -116], [-256, -134], [-244, -150], [-232, -163], [-229, -174], [-238, -183], [-256, -186], [-280, -192], [-312, -194], [-352, -184]];
const EAST_CAPE: readonly Knot[] = [[248, -72], [246, -92], [238, -110], [226, -126], [214, -140], [203, -152], [199, -163], [208, -172], [226, -176], [252, -182], [290, -180], [334, -168]];

// ---- its hills
/** A back of hills: places along its crest, how high it stands there and how far its flank reaches down. */
type Crest = readonly (readonly [x: number, z: number, high: number, wide: number])[];
const RIDGE: Crest = [[-246, -168, 15, 26], [-274, -150, 27, 40], [-326, -134, 40, 50], [-392, -100, 38, 54], [-440, -44, 56, 64], [-462, 24, 50, 68], [-454, 100, 74, 86], [-420, 176, 66, 94], [-362, 246, 96, 114], [-284, 300, 84, 120], [-190, 338, 118, 134], [-84, 356, 100, 132], [28, 354, 128, 138], [134, 332, 98, 124], [228, 294, 108, 120], [306, 240, 76, 98], [362, 172, 84, 88], [392, 96, 56, 70], [398, 18, 62, 64], [378, -54, 40, 52], [334, -112, 38, 47], [276, -142, 26, 38], [222, -160, 15, 25]];
/** Spurs that run down from it into the town, and give its back folds. */
const SPURS: readonly Crest[] = [
  [[-454, 96, 62, 56], [-404, 92, 36, 42], [-368, 88, 14, 30]], [[-362, 246, 84, 62], [-318, 204, 44, 46], [-290, 172, 16, 32]], [[-190, 338, 108, 66], [-176, 276, 58, 50], [-166, 226, 20, 34]],
  [[28, 354, 114, 66], [22, 288, 60, 50], [18, 236, 20, 36]], [[228, 294, 92, 60], [206, 236, 44, 44], [194, 192, 14, 30]], [[392, 92, 60, 50], [350, 84, 30, 36], [324, 80, 10, 26]],
];
const chance = (seed: number): (() => number) => () => { seed = seed + 0x6D2B79F5 >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** How high a crest lifts the land at a place: steep under its top, hollow at its foot. */
function lifted(crest: Crest, x: number, z: number): number {
  let best = 0;
  for (let i = 1; i < crest.length; i++) {
    const [ax, az, ah, aw] = crest[i - 1], [bx, bz, bh, bw] = crest[i], dx = bx - ax, dz = bz - az, t = C.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t) / C.lerp(aw, bw, t);
    if (d < 1) best = Math.max(best, C.lerp(ah, bh, t) * (1 - d) ** 1.35 * (1 + .5 * d));
  }
  return best;
}

// ---- where the land is
const deep = (knots: readonly Knot[]): Curve => C.thinned(flat(knots, SEA - 3.4, 5), .9);
const OUTER: readonly XZ[] = [[-396, -164], [-478, -112], [-522, -24], [-530, 90], [-494, 206], [-424, 296], [-326, 366], [-206, 412], [-78, 434], [46, 430], [162, 404], [268, 358], [362, 288], [426, 200], [458, 98], [460, -4], [432, -88], [382, -146]];
/** How far along the sea wall and the quay the promenades go. */
const WEST_END = C.lengthOf(BEACH_WALL) - 10, EAST_END = C.lengthOf(QUAY) - 10;
/** (and where they end the land comes up through their last metres as the capes' rock) */
const under = (line: Curve, s: number, off: number, side: 'left' | 'right', y: number): Point => { const p = C.pointAt(C.offset(line, off, side), s); return [p[0], y, p[2]]; };
/** The height of the town's ground at a place, before it is laid in faces (`ground` below is how it is drawn). */
export function land(x: number, z: number): number {
  const up = Math.max(lifted(RIDGE, x, z), ...SPURS.map(s => lifted(s, x, z)));
  // (folds along its flanks, none in the streets)
  const fold = Math.sin(x * .043 + 1.3 * Math.sin(z * .027)) * Math.sin(z * .039 + 1.1 * Math.sin(x * .021)) * C.ramp(up, 6, 40) * 5;
  return TOWN.street - .1 + up + fold;
}

/** THE STREET, the middle of its carriageway: from the west cape along the beach as the boulevard, round behind the park's hill, and along the marina to the east cape. The
 * park and the sea lie to its LEFT, the town to its RIGHT. */
export const STREET = ((): Curve => {
  const west = C.reverse(C.offset(BEACH_WALL, 13.6, 'left')), east = C.offset(QUAY, 19, 'right'), w = C.reach(west, -131.3, 121.2).s, e = C.reach(east, 88.6, 124.8).s, at = (line: Curve, s: number): Knot => { const p = C.pointAt(line, s); return [p[0], p[2]]; };
  const round = C.spline([at(west, w - 6), at(west, w), [-120, 117.4], [-108, 116.6], [-96.6, 120.8], [-86, 129.4], [-75, 140.4], [-52, 156.4], [-26, 165], [2, 165.6], [28, 158], [46, 144.4], [53.4, 135], [61.6, 127.8], [71.6, 124], at(east, e), at(east, e + 6)], { step: 6 });
  return C.lift(C.join(C.part(west, 0, w - 1), C.part(round, C.reach(round, ...at(west, w) as [number, number]).s, C.reach(round, ...at(east, e) as [number, number]).s), C.part(east, e + 1, 1e4)), TOWN.street);
})();
/** Where along it the head of the beach promenade, the stretch behind the hill and the head of the quay begin and end. */
const along = (x: number, z: number): number => C.reach(STREET, x, z).s;
export const BEND = { west: along(-90, 126), east: along(57, 131) } as const;
/** THE AVENUE: the Parade's own line carried on behind the hill, from that street up to the head of the valley. */
export const AVENUE = flat([[-17.8, 165.4], [-26.4, 196], [-34.2, 229], [-39, 250]], TOWN.street, 8);
/** Something that stands `s` metres along a line and `off` metres to one side of it, on the ground there, and looks at the line (turned by `turn` degrees). */
export function beside(line: Curve, s: number, off: number, side: 'left' | 'right', turn = 0, over = 0): [number, number, number, number] {
  const long = C.lengthOf(line), p = C.pointAt(line, s), a = C.pointAt(line, Math.max(0, s - 1)), b = C.pointAt(line, Math.min(long, s + 1)), l = Math.hypot(b[0] - a[0], b[2] - a[2]), k = side === 'left' ? 1 : -1, n = [(b[2] - a[2]) / l * k, -(b[0] - a[0]) / l * k], x = p[0] + n[0] * off, q = p[2] + n[1] * off;
  return [x, Math.max(TOWN.street, ground(x, q)) + over, q, (Math.atan2(-n[0], n[1]) * 180 / Math.PI + 360 + turn) % 360];
}

/** A strip of ground between two lines with the same number of corners. */
function strip(a: Curve, b: Curve): Surface {
  const s = surface(), n = a.points.length;
  for (let i = 0; i < n; i++) for (const p of [a.points[i], b.points[i]]) { s.positions.push(...p); s.normals.push(0, 1, 0); s.uvs.push(p[0], p[2]); }
  for (let i = 0; i + 1 < n; i++) for (const t of [[0, 1, 3], [0, 3, 2]]) {
    const [p, q, r] = t.map(k => i * 2 + k), P = (k: number, m: number): number => s.positions[k * 3 + m], up = (P(q, 2) - P(p, 2)) * (P(r, 0) - P(p, 0)) - (P(q, 0) - P(p, 0)) * (P(r, 2) - P(p, 2));
    s.indices.push(p, ...(up > 0 ? [q, r] : [r, q]));
  }
  return s;
}
/** The strips along a shore: [paint, from, to] in metres off its line on one side, and the height at each edge. */
export function ribbon(z: Zone, name: string, paint: string, line: Curve, side: 'left' | 'right', from: C.Along, to: C.Along, y0: C.Along, y1: C.Along, o: PutOptions = {}): void {
  const off = (d: C.Along, y: C.Along): Curve => C.lift(C.offset(line, d, side), y);
  z.put(name, paint, strip(off(from, y0), off(to, y1)), { ...GROUND, ...o });
}

export function coast(z: Zone): void {
  const street = TOWN.street;
  // ---- the west: sand that runs out under the water in long scallops, the wall over it, the promenade, the boulevard, a pavement
  const shore = C.join(LEAD, BEACH_WALL), wave = (m: number) => (_t: number, p: Point): number => m + (2.6 + 2 * Math.sin(p[0] * .061 + p[2] * .043) + 1.2 * Math.sin(p[0] * .13 - p[2] * .11 + 1)) * Math.max(C.ramp(p[2], SAND_LINE + 1, 66), C.ramp(p[0], -112, -130));
  // (its section is the park's own where the two meet: level for sixteen metres, then down into the water)
  const steps: readonly (readonly [string, C.Along, C.Along, number, number])[] = [['sand', .2, wave(10), TOWN.sand, TOWN.sand - .15], ['sand', wave(10), wave(16.5), TOWN.sand - .15, TOWN.sand - .28], ['sand', wave(16.5), wave(18.2), TOWN.sand - .28, SEA + .8], ['wet-sand', wave(18.2), wave(22), SEA + .8, SEA - .45], ['wet-sand', wave(22), 40, SEA - .45, SEA - 3.4]];
  for (const [paint, from, to, y0, y1] of steps) ribbon(z, 'Town beach', paint, shore, 'right', from, to, y0, y1);
  // (in under the arches, up to the wall across the promenade's head)
  z.ground('Town beach', 'sand', C.plot(C.lift(C.offset(LEAD, .2, 'right'), TOWN.sand), [HEAD.west, TOWN.sand, HEAD.north + .3], [HEAD.east, TOWN.sand, HEAD.north + .3], [HEAD.east, TOWN.sand, SAND_LINE]), [], { spacing: 1e3, ...GROUND });
  const edge = C.curve([[HEAD.east, street, HEAD.north], ...BEACH_WALL.points]);
  z.face('Sea wall', 'stone-pale', C.offset(edge, .25, 'right'), TOWN.sand - .4, 'right', GROUND);
  z.loft('Sea wall cap', 'trim', edge, [[-.35, -.35], [-.35, .06], [.6, .06], [.6, .02]].map(([o, y]) => [-o, y] as const), { closed: false, ...GROUND });
  // (its head is a square without a road. The carriageway runs on a little under the pavements beside it, or one would look through the joint)
  const at = (s: number): [number, number] => { const p = C.pointAt(STREET, s); return [p[0], p[2]]; }, beside = (from: number, to: number, off: number, side: 'left' | 'right', y: number): Curve => C.lift(C.offset(C.part(STREET, from, to), off, side), street + y), long = C.lengthOf(STREET), corner = (s: number): Point => C.pointAt(C.lift(C.offset(STREET, 8.6, 'left'), street + .02), C.reach(C.offset(STREET, 8.6, 'left'), ...at(s)).s);
  z.ground('Promenade', 'promenade', C.plot(C.lift(C.offset(BEACH_WALL, .5, 'left'), street + .02), beside(0, BEND.west, 4.2, 'left', .02), corner(BEND.west), [-76, street + .02, 110], [-80, street + .02, 84], [HEAD.east, street + .02, HEAD.north + .5]), [], { spacing: 1e3, ...GROUND });
  const open = C.part(STREET, 8, long - 8); ribbon(z, 'Street', 'road', open, 'left', -4.5, 4.5, street - .1, street - .1); ribbon(z, 'Pavement', 'terrace', open, 'right', 4.2, 8.6, street + .04, street + .04);
  z.face('Kerb', 'kerb', C.lift(C.offset(open, 4.2, 'right'), street + .04), street - .3, 'left', GROUND); // (the one that is seen from the park)
  ribbon(z, 'Pavement', 'terrace', C.part(STREET, BEND.west, BEND.east), 'left', 4.2, 8.6, street + .04, street + .04);
  // ---- the east: the quay the boats lie at, a wall, the upper walk, its street and a pavement
  z.face('Quay', 'stone', QUAY, SEA - 1.6, 'left', GROUND); ribbon(z, 'Quay', 'granite', QUAY, 'right', 0, 6.2, TOWN.quay, TOWN.quay);
  const upper = C.lift(C.offset(QUAY, 6.2, 'right'), street);
  z.face('Quay wall', 'stone-pale', upper, TOWN.quay - .1, 'left', GROUND); 
  z.ground('Quay walk', 'promenade', C.plot(C.lift(upper, street + .02), beside(BEND.east, long, 4.2, 'left', .02), corner(BEND.east), [48, street + .02, 114], [45, street + .02, 101]), [], { spacing: 1e3, ...GROUND });
  // ---- the mole: a road of concrete, rock heaped against its sea side
  z.loft('Mole', ['stone', 'concrete-mid', 'stone'], MOLE, [[-3.6, SEA - 2 + 1.4], [-3.2, 0], [3.2, 0], [3.6, SEA - 2 + 1.4]], { crease: 20, ...GROUND });
  // ---- the avenue (nobody in the park ever sees where it leaves the street), and the lawn between the street and the foot of the park's hill
  const up = C.part(AVENUE, 8.8, C.lengthOf(AVENUE));
  ribbon(z, 'Street', 'road', AVENUE, 'left', -7.7, 7.7, street + .16, street + .16); for (const side of ['left', 'right'] as const) ribbon(z, 'Pavement', 'terrace', up, side, 7.4, 11.8, street + .3, street + .3);
  z.ground('Lawn', 'lawn', C.plot(beside(BEND.west - 1, BEND.east + 1, 8.3, 'left', -.1), ...([[40, 116], [30, 130], [12, 142], [-14, 147], [-42, 140], [-60, 126], [-70, 112]] as const).map(([x, q]): Point => [x, street - 1, q])), [], { spacing: 1e3, ...GROUND });
  // ---- everything else is one ground
  terrain(z);
}

const SHORES = [deep(WEST_CAPE), deep(EAST_CAPE)] as const, RIM: Curve = { closed: false, points: OUTER.map(([x, q]): Point => [x, 0, q]) }, CELL = 24;
const CRESTS = [RIDGE, ...SPURS].map((c): Curve => ({ closed: false, points: c.slice(1, -1).map(([x, q]): Point => [x, 0, q]) })).filter(c => c.points.length > 1);
/** The land as it is drawn, from the pavements to behind the ridge: its corners, its faces, and which of those lie in a square of the map. (Laid once: the whole town asks how high it is.) */
let laid: { points: readonly Point[]; triangles: readonly number[]; faces: ReadonlyMap<string, readonly number[]> } | undefined;
function drawn(): NonNullable<typeof laid> {
  if (laid) return laid;
  const rand = chance(5), [capeW, capeE] = SHORES, outer = C.curve([
    under(BEACH_WALL, WEST_END + 2, 22, 'right', SEA - 3.4), under(BEACH_WALL, WEST_END, 1, 'right', TOWN.sand - 1.6), under(BEACH_WALL, WEST_END, .2, 'left', TOWN.street - .16), ...C.thinned(C.lift(C.offset(C.part(STREET, 4, C.lengthOf(STREET) - 4), 7.5, 'right'), TOWN.street - .1), .6).points,
    under(QUAY, EAST_END, 6.5, 'right', TOWN.street - .16), under(QUAY, EAST_END, 5.9, 'right', TOWN.quay - .6), under(QUAY, EAST_END, .3, 'right', TOWN.quay - .6), under(QUAY, EAST_END, 0, 'right', SEA - 2.4), ...capeE.points, ...OUTER.slice().reverse().map(([x, q]): Point => [x, SEA - 4, q]), ...[...capeW.points].reverse(),
  ], true);
  const high = (x: number, q: number): number => {
    const sea = Math.min(...SHORES.map(c => C.reach(c, x, q).distance)), out = C.reach(RIM, x, q).distance;
    // (rock stands up out of the sea in one step, then the land goes on as it is)
    const h = land(x, q), cliff = C.lerp(SEA - 3, Math.max(h, 7.5), C.ramp(sea, 1.5, 11)); return Math.min(h, sea < 30 ? cliff : h, SEA - 4 + out * 1.6);
  };
  // (its corners: three lattices, each twice as fine as the last, so that hills far off have a tenth of what a cape has at its foot)
  const want = (x: number, q: number): number => { const sea = Math.min(...SHORES.map(c => C.reach(c, x, q).distance)), h = lifted(RIDGE, x, q); return sea < 20 ? 11 : C.reach(RIM, x, q).distance < 60 || h < 1 ? 44 : 24; }, inner: Curve[] = [], [x0, q0, x1, q1] = [-540, -210, 470, 440];
  for (const h of [44, 22, 11]) for (let r = 0; r * h * .866 < q1 - q0; r++) for (let c = 0; c * h < x1 - x0; c++) {
    const x = x0 + (c + (r % 2 ? .5 : 0)) * h, q = q0 + r * h * .866, w = want(x, q); if (w > h * 1.5 && h < 44 || w < h * .75 && h > 11 || !C.inside(outer, x, q) || C.reach(outer, x, q).distance < h * .45) continue;
    if (!inner.some(p => Math.hypot(p.points[0][0] - x, p.points[0][2] - q) < h * .7)) inner.push({ closed: false, points: [[x, 0, q]] });
  }
  const made = fill(outer, [], { spacing: 1e4, lines: [...CRESTS, ...inner] }), faces = new Map<string, number[]>();
  const edges = new Set(outer.points.map(p => `${p[0].toFixed(2)},${p[2].toFixed(2)}`)), points = made.points.map((p): Point => {
    if (edges.has(`${p[0].toFixed(2)},${p[2].toFixed(2)}`)) return p;
    const j = 3.4, x = p[0] + (rand() - .5) * j, q = p[2] + (rand() - .5) * j; return [x, 0, q];
  });
  // (a face that turned over with that goes back to where it was; then every corner gets its height)
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < made.triangles.length; i += 3) {
    const f = [0, 1, 2].map(k => made.triangles[i + k]), [a, b, c] = f.map(k => points[k]); if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 8) for (const k of f) points[k] = [made.points[k][0], points[k][1], made.points[k][2]];
  }
  points.forEach((p, i) => { if (!edges.has(`${made.points[i][0].toFixed(2)},${made.points[i][2].toFixed(2)}`)) points[i] = [p[0], high(p[0], p[2]), p[2]]; });
  for (let i = 0; i < made.triangles.length; i += 3) { const f = [0, 1, 2].map(k => points[made.triangles[i + k]]), [x0, x1, q0, q1] = [Math.min(...f.map(p => p[0])), Math.max(...f.map(p => p[0])), Math.min(...f.map(p => p[2])), Math.max(...f.map(p => p[2]))].map(v => Math.floor(v / CELL)); for (let x = x0; x <= x1; x++) for (let q = q0; q <= q1; q++) { const k = `${x},${q}`, list = faces.get(k); if (list) list.push(i); else faces.set(k, [i]); } }
  return laid = { points, triangles: made.triangles, faces };
}
/** How high the ground lies at a place as it is drawn. Its faces are up to forty metres wide: they cut across folds and hollows, and lie as much as two and a half metres over or under `land`. Whatever stands on a slope stands on this. */
export function ground(x: number, z: number): number {
  const { points, triangles, faces } = drawn();
  for (const i of faces.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) { const [a, b, c] = [0, 1, 2].map(k => points[triangles[i + k]]), den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]), u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / den, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / den; if (u >= 0 && v >= 0 && u + v <= 1) return a[1] * u + b[1] * v + c[1] * (1 - u - v); }
  return land(x, z);
}

/** The land put down: lawn where it is level, grass on the hills, bare rock where they are steep and where the sea reaches them; and the woods on it. */
function terrain(z: Zone): void {
  const { points, triangles } = drawn(), coats = new Map<string, { s: Surface; ids: Map<number, number> }>();
  const seaside = (x: number, q: number): boolean => [...SHORES, RIM].some(c => C.reach(c, x, q).distance < 40); // (inland a steep place is green like the rest)
  for (let i = 0; i < triangles.length; i += 3) {
    const f = [0, 1, 2].map(k => triangles[i + k]), [a, b, c] = f.map(k => points[k]), u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], level = Math.abs(n[1]) / (Math.hypot(...n) || 1), y = (a[1] + b[1] + c[1]) / 3;
    if (Math.max(a[1], b[1], c[1]) < SEA - 1) continue;
    const paint = y < 1.2 && level > .97 ? 'lawn' : Math.min(a[1], b[1], c[1]) < SEA || level < .66 && y < 13 && seaside((a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3) ? 'rock' : (Math.sin(a[0] * .031) + Math.sin(a[2] * .027 + 2) > .55) ? 'hill-pale' : 'hill';
    let coat = coats.get(paint); if (!coat) coats.set(paint, coat = { s: surface(), ids: new Map() });
    for (const k of f) { let id = coat.ids.get(k); if (id === undefined) { coat.ids.set(k, id = coat.ids.size); coat.s.positions.push(...points[k]); coat.s.normals.push(0, 1, 0); coat.s.uvs.push(points[k][0], points[k][2]); } coat.s.indices.push(id); }
  }
  for (const [paint, { s }] of coats) z.put('Land', paint, s, GROUND);
  // THE WOODS on the ridge, from above the town up over its crest, and along the capes' backs
  const back = CRESTS[0], town = C.offset(C.part(STREET, 30, C.lengthOf(STREET) - 30), WOODS, 'right'), spine = C.lengthOf(back), strip = (from: number, to: number): Curve => { const line = C.part(back, from, to); return C.curve([...C.offset(line, 24, 'left').points, ...C.offset(line, 24, 'right').points.slice().reverse()], true); };
  woods(z, 'Woods', [C.curve([...town.points, ...C.offset(C.part(back, 190, spine - 190), 14, 'right').points.slice().reverse()], true), strip(24, 190), strip(spine - 190, spine - 24)], ground, { every: 13.5, seed: 3, dense: .5, size: [1, 1.7], steep: true, clear: (x, q) => ground(x, q) < 7 });
}
