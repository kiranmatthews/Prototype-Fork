// MOTU BEACH: THE LINES THE WHOLE PARK HANGS ON. Every curve that two districts share is drawn here, once.
//
// The law of the plan: WATER CUTS, HANDS BUILD. What lies under the street is cut by water and has no straight line in it;
// what stands over the street is built by hand and has straight edges. The river's outer banks are cut banks (high, upright,
// with a coping); the shores of its islands are point bars (low, laid back, rolled over). Water lies level: the river's bed is
// at one height all the way from the snake's mouth to the wave.
//
// The figure of the plan: fire comes down from the mountain in the south, runs as a river round the turtle and round the
// temple's island in a figure of eight, and leaves the park in the north as a wave.
import * as C from '../../parkKit/curves';
import type { Curve, Knot, Point } from '../../parkKit/curves';
import type { ShoreMouth } from '../../parkKit/shore';
import { section } from '../../parkKit/surfaces';

export type XZ = readonly [number, number];
/** The sea lies well under the river's bed, which is dry: a ground less than a metre over it would let it show through. */
export const SEA = -4.4, BED = -3.2;
/** The levels, each 3.2 over the last (the first terrace and the rim are two apart). */
export const Y = { street: 0, bank: 3.2, temple: 6.4, second: 9.6, first: 16, landing: 19.2, rim: 22.4 } as const;
export const xz = (p: Point): XZ => [p[0], p[2]];
const at = (p: Point): Knot => [p[0], p[2], p[1]];

// ---- LAVA: the snake, a hundred metres of gully that joins the river as a stream joins a stream. Its outer lip and the river's
// west bank are one line; its inner lip and the pool it curls round stand back to back.
const RAD = Math.PI / 180, HEAD = 28, H: XZ = [Math.sin(HEAD * RAD), -Math.cos(HEAD * RAD)], Q: XZ = [-H[1], H[0]];
/** Where the snake's floor meets the river's bed, half its width, and which way it runs there. */
export const JOIN = { at: [-75.2, 27.5] as XZ, half: 7, way: HEAD };
/** A place on the bed before the snake's mouth: so far ahead of it, so far to its right. */
export const beside = (ahead: number, right: number, y: number): Point => [JOIN.at[0] + H[0] * ahead + Q[0] * right, y, JOIN.at[1] + H[1] * ahead + Q[1] * right];
/** The round pool in the snake's curl. */
export const KETTLE = { at: [-62.5, 45] as XZ, r: 10 };
/** The snake's floor: from the west landing a bend of 14 metres, a sweep of 19.5 round the Kettle, and out. */
export const SNAKE: Curve = (() => {
  // (how high its floor stands after so many metres: it falls 20 in a hundred at first, then 26, and is level at the end)
  const y = (m: number): number => Math.max(BED, m < 12 ? Y.landing - .2 * m : Y.landing - 2.4 - .26 * (m - 12)), knots: [number, number, number][] = [[-30, 70.5, Y.landing]];
  for (const d of [-30, -52, -75, -98, -120]) knots.push([-44.6 + 14 * Math.cos(d * RAD), 73.2 + 14 * Math.sin(d * RAD), y(5 + (-30 - d) * .2443)]);
  for (const d of [62, 84, 105, 126, 147, 168, 188, 206]) knots.push([KETTLE.at[0] + 19.5 * Math.cos(d * RAD), KETTLE.at[1] + 19.5 * Math.sin(d * RAD), y(29 + (d - 60) * .3403)]);
  for (const [m, h] of [[6, 1.35], [3, .48], [1.5, .12]] as const) knots.push([JOIN.at[0] - H[0] * m, JOIN.at[1] - H[1] * m, BED + h]);
  return { closed: false, points: [...C.spline(knots, { step: 1.9 }).points, beside(0, 0, BED)] };
})();
/** A value drawn through places along a line: [how far, how much]. */
export const table = (rows: readonly (readonly [number, number])[]) => (q: number): number => { let k = 1; while (k < rows.length - 1 && rows[k][0] < q) k++; return C.lerp(rows[k - 1][1], rows[k][1], C.ramp(q, rows[k - 1][0], rows[k][0])); };
/** How high its two walls stand over its floor: always the outer one higher, as fast water cuts it. */
export const SNAKE_WALLS = { outer: table([[0, 0], [.09, 2.6], [.34, 3], [.5, 4.8], [.86, 4.8], [1, 4.7]]), inner: table([[0, 0], [.09, 3.6], [.3, 3.8], [.46, 2.8], [.9, 2.6], [1, -BED]]) };
const SNAKE_INNER: Curve = (() => { const far = C.distances(SNAKE), total = far[far.length - 1], plan = C.offset(SNAKE, JOIN.half, 'right'); return { closed: false, points: plan.points.map((p, i) => [p[0], SNAKE.points[i][1] + SNAKE_WALLS.inner(far[i] / total), p[2]] as Point) }; })();

// ---- THE RIVER: the one lip of its outer bank, with the clock, from the snake's mouth round by the west, the wave, the arena, the
// lagoon's east and south shore and the Kettle back to the snake's mouth. Its water lies to its RIGHT.
export const RIVER: Curve = (() => {
  // the Kettle's western wall runs along the snake's inner lip, with a ridge of two and a half metres between them
  const ridge = C.offset(SNAKE_INNER, 2.5, 'right'), long = C.lengthOf(ridge), pool = (d: number, y: number): Knot => [KETTLE.at[0] + KETTLE.r * Math.cos(d * RAD), KETTLE.at[1] + KETTLE.r * Math.sin(d * RAD), y], wall = (back: number): Knot => { const p = C.pointAt(ridge, long - back); return [p[0], p[2], Math.min(4.4, p[1])]; };
  const middle = C.flow([
    at(beside(1.5, -JOIN.half, 1.5)), at(beside(3.4, -JOIN.half, 1.6)),
    // the west bank: one long bend, and a nose
    [-76.4, 14.6, 2.6], [-73.2, 7, 3.2], [-69.6, -.6, 3.2], [-65.6, -7.4, 3.2], [-63.4, -15, 2.8], [-59, -23, 2.1], [-50.5, -28.4, 1.4], [-39, -31.2, 1.2], [-28.4, -31.8, 1.2],
    // the Neck: the cape's point, a spine between the two rings
    [-27.4, -32.5, 1.2], [-28.4, -33.2, 1.2], [-39.3, -32.6, 1.2], [-49.5, -30.3, 1.2],
    // the west arm
    [-58, -31.6, 1], [-65, -37, .6], [-70, -46, .2], [-73.5, -57, 0], [-76, -69, 0],
    // THE BREAK: from nothing, 5, 6, then 13.8 metres; there it plunges, and breaks over a wall of five
    [-74.5, -80, .4], [-66, -90, 1.4], [-53, -96, 2.2], [-39, -97, 2.4], [-25, -93.4, 2.4], [-11, -92, 3.2], [2, -94.4, 4.8], [15, -99, 7.2], [27, -103, 9.6], [37, -104.6, 10.6], [44.5, -103, 9.6], [50.5, -99.2, 5.6], [55.8, -94.2, 2.6], [61.4, -87.4, 2], [66, -79.6, 2], [69.4, -71.4, 2.2], [71.6, -62, 3], [72.4, -53, 3.2],
    // the arena: a straight finals wall with THE CROWN in its middle, nine metres over the bed, then its round south end cut into the terrace
    [72.5, -44, 3.2], [72.5, -37, 3.6], [72.5, -30.5, 5.4], [72.5, -24, 5.9], [72.5, -17.5, 5.4], [72.5, -11, 3.6], [72.5, -4, 3.2], [72.4, 8.5, 3.2], [70.4, 15.6, 3.2], [65.3, 20.8, 3.2], [58.2, 22.7, 3.2], [51.1, 20.8, 3.2], [46, 15.6, 3.2], [44.1, 8.5, 3.2], [43.6, 0, 3.2],
    // the south shore of the east arm, and the East Cape
    [40, -7.4, 3.2], [31, -9.8, 3.2], [20, -10.4, 3.2], [9, -12, 2.2], [3.2, -14.8, 1.3], [1, -13.8, 1.3], [1.2, -9.6, 1.7],
    // the lagoon's east bank
    [3.8, -2, 3], [6, 8, 3.2], [5.6, 19, 2.4], [1.6, 31, .6],
    // its south shore, where fire meets water: low, so that the start sees over it
    [-9, 40, 0], [-22, 41.8, 0], [-36, 41.8, 0], [-44.5, 41, 0], [-49.6, 41.6, .1],
    // THE KETTLE: its wall climbs to the snake's own lip
    pool(14, .3), pool(38, .7), pool(62, 1.1), pool(86, 1.6), pool(110, 2.2), pool(134, 2.8), pool(158, 3.3), pool(182, 3.3), pool(200, 2.5), wall(9), wall(5.5), wall(3),
    // the ridge's point, and back along the snake
    at(beside(2.8, JOIN.half + 1.5, 0)), at(beside(2.4, JOIN.half + .25, 0)), at(beside(1.3, JOIN.half, 0)),
  ]);
  return { closed: false, points: [beside(0, -JOIN.half, 1.5), ...middle.points, beside(0, JOIN.half, 0)] };
})();
/** Where one rides into it over a bank instead of a coping: from the Tongue, from the terraces, and from the start of the finals. */
export const MOUTHS = {
  south: { at: [-8.6, 40], width: 15, ease: 6, steepest: 30, foot: 7, crown: 5, paint: 'ember' },
  arena: { at: [58.4, 22.7], width: 9, ease: 6, steepest: 38, foot: 5, crown: 3.2 },
  finals: { at: [72.4, -52.5], width: 11, ease: 5, steepest: 38, foot: 5, crown: 3.2 },
} satisfies Record<string, ShoreMouth>;
/** Its two ends, at the snake's mouth: where the west plaza and the Hearth begin. */
export const RIVER_ENDS = { west: xz(RIVER.points[0]), south: xz(RIVER.points[RIVER.points.length - 1]) };
/** A stretch of the river's lip, with the clock from one place to another. */
export const bank = (from: XZ, to: XZ): Curve => C.slice(RIVER, from, to);
/** THE RAPIDS: standing waves in the straight of the east arm, before the bridge, under it and after it. */
export const RAPIDS = { from: 5, long: 13, count: 3, high: .6 } as const;
/** The river's bed: level but for the Rapids; in the north-west it runs out on the beach. */
export const bed = (x: number, z: number): number => {
  const q = (x - RAPIDS.from) / RAPIDS.long, swell = q > 0 && q < RAPIDS.count && z > -36 && z < -4 ? RAPIDS.high * (1 - Math.cos(q * 2 * Math.PI)) / 2 : 0;
  return C.lerp(BED, 0, C.ramp(x, -52, -73.5) * C.ramp(z, -42, -56)) + swell;
};
/** How high the land lies behind the river's lip: `level` ground that comes up (or down) to the lip's own height, with `flat`
 * metres level behind the coping and a bank after them. */
export const levee = (level: number, flat = 3, long = 9) => (x: number, z: number): number => { const e = C.reach(RIVER, x, z); return C.lerp(e.y, level, C.ramp(e.distance, flat, flat + long)); };

// ---- THE GREAT HONU (honu.ts): where he swims, north-east, his nose at the meeting of the waters
export const HONU = { at: [-31, 4] as XZ, way: 35, size: .93 };

// ---- THE MARAE: an island of slabs between the river's two arms. Low in the west, a street over the river in the east.
export const MARAE_SHORE = C.flow([
  [-5.4, -30.4, 0], [-7.6, -32.6, 0], [-14.5, -42, 0], [-24.5, -52.6, 0], [-34, -62, 0], [-38, -67, 0], [-36, -70.2, .3], [-28, -71, 1.7], [-18, -70, 3.2],
  [0, -69, 3.2], [20, -69, 3.2], [33, -69.4, 3.2], [40, -68.2, 3.2], [43.8, -64, 3.2], [44.5, -57, 3.2], [44.5, -48, 3.2], [44.2, -39, 3.2], [41.4, -33.6, 3.2],
  [35, -31.2, 3.2], [28, -30.9, 3.2], [18, -31.2, 3.2], [8.5, -31.2, 1.4], [0, -29.8, .1]], { closed: true });
/** Its façade towards the setting sun: the corner it starts from in the south-east, the way it runs (north-west), the way it looks (south-west). */
export const FACE = { at: [14, -35.5] as XZ, along: [-.696, -.718] as XZ, out: [-.718, .696] as XZ, long: 43, way: 225.9 };
/** A place on the façade: metres along it, metres out from it, and a height. */
export const facade = (a: number, out: number, y: number): Point => [FACE.at[0] + FACE.along[0] * a + FACE.out[0] * out, y, FACE.at[1] + FACE.along[1] * a + FACE.out[1] * out];

/** The judges' house stands on the temple's terrace and looks over the arena: the middle of its foot, and the way it faces. */
export const JUDGES = { at: [31, -52] as XZ, faces: 103.3 };

// ---- THE PROCESSION: the one straight line, from the fire over three terraces, a bridge and a court to the temple
const WAY = 13.3 * Math.PI / 180;
export const PROCESSION = 13.3;
/** Metres down the way (0 at the rim, 26 the first terrace's edge, 52 the second's), metres to its right, and a height. */
export const pro = (s: number, right = 0, y = 0): Point => [3 + Math.sin(WAY) * s + Math.cos(WAY) * right, y, 77 - Math.cos(WAY) * s + Math.sin(WAY) * right];
/** Where the bridge over the river's east arm begins and ends (metres down the way), and half its width. */
export const BRIDGE = { from: 88.2, to: 112.4, half: 4 };

// ---- THE TERRACES: the edges of the rim, of the first and of the second
export const RIM = C.flow([at(pro(0, -10.4, Y.rim)), at(pro(0, 0, Y.rim)), at(pro(0, 9, Y.rim)), at(pro(0, 17, Y.rim)), [23.6, 83.8, Y.rim]], { most: 2 });
export const FIRST = C.flow([at(pro(26, -9.5, Y.first)), at(pro(26, 0, Y.first)), at(pro(26, 9, Y.first)), at(pro(26, 17, Y.first)), [34, 60.4, Y.first], [39.6, 67.6, Y.first], [44.2, 74, Y.first], [49.4, 77.4, Y.first], [54.4, 78, Y.first], [58.8, 78, Y.first], [65, 78, Y.first]], { most: 2 });
/** (its east half looks out over the arena: a straight stretch square to the arena's length, for the big roll-in) */
export const SECOND = C.flow([at(pro(52, -4.5, Y.second)), at(pro(52, 0, Y.second)), at(pro(52, 9, Y.second)), at(pro(52, 17, Y.second)), [41.5, 34.2, Y.second], [49, 38.4, Y.second], [55.5, 40.2, Y.second], [62, 40.8, Y.second], [66.6, 45.2, Y.second], [68.3, 53, Y.second], [68.3, 64, Y.second], [66.5, 75, Y.second]], { most: 2 });

// ---- FIRE: the tongue, and the way to the snake
/** The tongue's floor: over the brink, down 42 degrees, and out into the south mouth. */
export const TONGUE: Curve = (() => {
  const s = section(Y.rim, 16, 9, 42), plan = C.spline([[-13, 77], [-12.4, 66], [-10.9, 54], [-8.8, 42.6]], { step: .5 }), long = C.lengthOf(plan), k = long / s.run, n = 26;
  return { closed: false, points: Array.from({ length: n + 1 }, (_, i) => { const q = s.at(s.length * (1 - i / n)), p = C.pointAt(plan, (s.run - q.x) * k); return [p[0], q.y + .02, p[2]] as Point; }) };
})();
/** THE FLUME, the third stream, of warm water: from the rim's east end a banked left-hander, down one terrace, square on to the big roll-in. */
export const FLUME: Curve = (() => { const arc = (d: number, y: number): [number, number, number] => [47.1 + 11.5 * Math.cos(d * RAD), 82.6 + 11.5 * Math.sin(d * RAD), y]; return C.spline([[24.6, 87.4, 22.4], [30, 88.7, 21.9], [37.6, 91.9, 20.7], arc(96, 19.2), arc(74, 18.4), arc(50, 17.5), arc(26, 16.7), arc(4, 16.1), [58.6, 78, 16]], { step: 1.9 }); })();
/** The bank from the rim down to the west landing, where the snake begins and the high road ends. */
export const GATE = C.flow([[-19.8, 74.2, Y.rim], [-23.4, 78.8, Y.rim], [-27, 83.4, Y.rim]], { most: 1.6 });

// ---- THE WAYS BACK UP, each a road along the mountain's side
/** The high road: from the west plaza over the beach and round the mountain to the landing, on arches. */
export const WEST_ROAD = C.spline([[-89, 18, 0], [-93, 32, 2.4], [-94.6, 47, 5.2], [-91.4, 63, 8.2], [-82, 76, 11.4], [-66, 84, 14.6], [-49.5, 85.6, 17.4], [-37.5, 83.5, 19.2]], { step: 3 });
/** The east road: from the second terrace down to the street. (From there the Sea loop, terraces.ts, goes on up to the first.) */
export const EAST_ROAD = C.spline([[67.4, 65.5, 9.6], [76, 62, 8], [83, 53, 5.4], [85, 40, 3.2]], { step: 2.5 });

// ---- THE FINALS: the stands along the arena, the gallery on arches behind them, and the platform the finals start from
/** The stands' front line and how far along the arena they go; they look west, over the finals wall. */
export const STANDS = { x: 82, from: -43, to: 5 } as const;
/** The gallery's middle: from the second terrace over the street, along behind the stands with its feet on the beach, to the platform. */
export const GALLERY = C.spline([[66.6, 52, 9.6], [74, 50.6, 9.6], [83, 46, 9.6], [90.6, 38, 9.6], [95.8, 27, 9.6], [98.2, 14, 9.6], [98.4, 0, 9.6], [98.4, -15, 9.6], [98.4, -30, 9.6], [98.2, -45, 9.6]], { step: 3 });
/** Where the gallery's western parapet is open: a stair comes up to it from the finals deck, beside the stands. */
export const GALLERY_DOOR = { from: 6.5, to: 12.5 } as const;
/** The platform: its western edge is the lip of the first drop. */
export const FINALS = { west: 88.5, east: 102.4, north: -60, south: -45, y: Y.second } as const;

// ---- THE PIER: straight as a plank, out over the sea
const OUT = -10 * Math.PI / 180;
/** Metres out from its root, metres to its right (its landward, eastern side), and a height. */
export const pier = (s: number, right = 0, y: number = Y.bank): Point => [-86 + Math.sin(OUT) * s + Math.cos(OUT) * right, y, -60 - Math.cos(OUT) * s + Math.sin(OUT) * right];

// ---- THE WAKA: a canoe that lies in the west basin, the river's third island
export const WAKA = { at: [-55.4, -54.6] as XZ, way: 332, half: 12.5, beam: 1.6 };
export const HULL: Curve = (() => {
  const a = WAKA.way * Math.PI / 180, f: XZ = [Math.sin(a), -Math.cos(a)], q: XZ = [-f[1], f[0]], n = 44;
  return { closed: true, points: Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, k = Math.cos(t), l = k * WAKA.half, b = WAKA.beam * Math.sign(Math.sin(t)) * (1 - k * k) ** .72; return [WAKA.at[0] + f[0] * l + q[0] * b, -.5 + 1.5 * Math.abs(k) ** 2.6, WAKA.at[1] + f[1] * l + q[1] * b] as Point; }) };
})();

// ---- THE COAST: where the built island ends
export const WEST_COAST = C.flow([[-78.5, -83, .2], [-86, -76, 0], [-90, -62, 0], [-92, -45, 0], [-93, -25, 0], [-93, -5, 0], [-92.6, 10, 0], [-92.6, 19, 0]], { most: 4 });
export const EAST_COAST = C.flow([[76.5, -63, 3.2], [86, -60, 3.2], [94.5, -52, 3.2], [96, -30, 3.2], [95.5, -6, 3.2], [93.5, 10, 3.2], [91, 26, 3.2], [88.6, 38, 3.2]], { most: 4 });

// ---- THE CURRENT: the two rings as they are ridden, drawn on the river's bed: round the turtle, and round the temple
export const ORBIT = C.flow([[-29, 36], [-20, 35.5], [-11, 33], [-4.5, 26], [-1.4, 18], [-.6, 10], [-1.4, 3], [-4, -4], [-6, -11], [-10, -20], [-17, -25.5], [-26, -24.5], [-34, -23.6], [-42, -23.6], [-50, -20.6], [-56, -15], [-60, -8], [-63, 0], [-65.6, 8], [-66, 16], [-62.6, 24.4], [-55, 31], [-45, 35], [-36, 35.8]], { closed: true, y: BED, most: 3 });
export const TEMPLE = C.flow([[-8, -22], [-14, -28.4], [-21, -37], [-30, -45.6], [-39.6, -54], [-47.4, -63.6], [-49.4, -74], [-42.4, -84], [-29, -86.6], [-14, -84.4], [-2, -84.8], [10, -88], [22, -91.4], [33, -93.6], [43, -93.8], [50.2, -90.6], [56, -84.8], [60.6, -77], [63.4, -69], [65.6, -58], [66, -48], [63.6, -36], [57, -27], [47, -21.6], [36, -20.4], [26, -21], [14, -22.4], [3, -22.6]], { closed: true, y: BED, most: 3 });

/** Where the land is hollow over the sea, in strips from north to south: [north, south, west, east], all of it well inside the shores.
 * Nobody swims there, and whoever gets under the land is taken back up (toonPark.ts `land`). */
const STRIPS = [[-111, -105, 14, 54], [-105, -96, 0, 56], [-101, -96, -54, -24], [-96, -78, -66, 56], [-78, -66, -88, 64], [-66, -54, -92, 94], [-54, -45, -98, 103], [-45, 36, -100, 105],
  [36, 45, -93, 108], [45, 66, -90, 94], [66, 76, -89, 87], [76, 86, -90, 69], [86, 111, -88, 56], [111, 126, -86, 53], [126, 141, -70, 41], [141, 152, -52, 17]] as const;
export const LAND = STRIPS.map(([minZ, maxZ, minX, maxX]) => ({ minX, maxX, minZ, maxZ }));
