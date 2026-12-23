// MOTU BEACH: THE LINES THE WHOLE PARK HANGS ON. Every curve that two districts share is drawn here, once.
//
// The law of the plan: WATER CUTS, HANDS BUILD. What lies under the street follows the water and has no straight line in it; what
// stands over the street has straight edges. The baths' outer walls are cut banks (high, upright, with a coping); the shores of their
// islands are point bars (low, laid back, rolled over). Water lies level: the bed of the baths is at one height all the way from the
// storm channel's mouth to the breakwater. (They lie drained while the contest is on.)
//
// The figure of the plan: water comes down from the reservoir on the hill in the south, runs from basin to basin round the turtle and
// round the forum in a figure of eight, and leaves the park in the north under a breakwater that is drawn like a wave.
import * as C from '../../parkKit/curves';
import type { Curve, Knot, Point } from '../../parkKit/curves';
import type { ShoreMouth } from '../../parkKit/shore';
import { section } from '../../parkKit/surfaces';

export type XZ = readonly [number, number];
/** The sea lies well under the baths' bed, which is dry: a ground less than a metre over it would let it show through. */
export const SEA = -4.4, BED = -3.2;
/** The levels, each 3.2 over the last (the first terrace and the lookout are two apart). */
export const Y = { street: 0, bank: 3.2, court: 6.4, second: 9.6, first: 16, landing: 19.2, rim: 22.4 } as const;
export const xz = (p: Point): XZ => [p[0], p[2]];
const at = (p: Point): Knot => [p[0], p[2], p[1]];

// ---- THE STORM CHANNEL, a hundred metres of gully that joins the baths as a stream joins a stream. Its outer lip and
// their west bank are one line; its inner lip and the pool it curls round stand back to back.
const RAD = Math.PI / 180, HEAD = 28, H: XZ = [Math.sin(HEAD * RAD), -Math.cos(HEAD * RAD)], Q: XZ = [-H[1], H[0]];
/** Where the channel's floor meets the baths' bed, half its width, and which way it runs there. */
export const JOIN = { at: [-75.2, 27.5] as XZ, half: 7, way: HEAD };
/** A place on the bed before the channel's mouth: so far ahead of it, so far to its right. */
export const beside = (ahead: number, right: number, y: number): Point => [JOIN.at[0] + H[0] * ahead + Q[0] * right, y, JOIN.at[1] + H[1] * ahead + Q[1] * right];
/** THE ROUND POOL in its curl. */
export const ROUND_POOL = { at: [-62.5, 45] as XZ, r: 10 };
/** The channel's floor: from the west landing a bend of 14 metres, a sweep of 19.5 round the pool, and out. */
export const CHANNEL: Curve = (() => {
  // (how high its floor stands after so many metres: it falls 20 in a hundred at first, then 26, and is level at the end)
  const y = (m: number): number => Math.max(BED, m < 12 ? Y.landing - .2 * m : Y.landing - 2.4 - .26 * (m - 12)), knots: [number, number, number][] = [[-30, 70.5, Y.landing]];
  for (const d of [-30, -52, -75, -98, -120]) knots.push([-44.6 + 14 * Math.cos(d * RAD), 73.2 + 14 * Math.sin(d * RAD), y(5 + (-30 - d) * .2443)]);
  for (const d of [62, 84, 105, 126, 147, 168, 188, 206]) knots.push([ROUND_POOL.at[0] + 19.5 * Math.cos(d * RAD), ROUND_POOL.at[1] + 19.5 * Math.sin(d * RAD), y(29 + (d - 60) * .3403)]);
  for (const [m, h] of [[6, 1.35], [3, .48], [1.5, .12]] as const) knots.push([JOIN.at[0] - H[0] * m, JOIN.at[1] - H[1] * m, BED + h]);
  return { closed: false, points: [...C.spline(knots, { step: 1.9 }).points, beside(0, 0, BED)] };
})();
/** A value drawn through places along a line: [how far, how much]. */
export const table = (rows: readonly (readonly [number, number])[]) => (q: number): number => { let k = 1; while (k < rows.length - 1 && rows[k][0] < q) k++; return C.lerp(rows[k - 1][1], rows[k][1], C.ramp(q, rows[k - 1][0], rows[k][0])); };
/** How high its two walls stand over its floor: always the outer one higher, as fast water cuts it. */
export const CHANNEL_WALLS = { outer: table([[0, 0], [.09, 2.6], [.34, 3], [.5, 4.8], [.86, 4.8], [1, 4.7]]), inner: table([[0, 0], [.09, 3.6], [.3, 3.8], [.46, 2.8], [.9, 2.6], [1, -BED]]) };
const CHANNEL_INNER: Curve = (() => { const far = C.distances(CHANNEL), total = far[far.length - 1], plan = C.offset(CHANNEL, JOIN.half, 'right'); return { closed: false, points: plan.points.map((p, i) => [p[0], CHANNEL.points[i][1] + CHANNEL_WALLS.inner(far[i] / total), p[2]] as Point) }; })();

// ---- THE BATHS: the one lip of their outer bank, with the clock, from the channel's mouth round by the west, the
// breakwater, the arena, the east and south shore and the round pool back to the channel's mouth. Their water lies to its RIGHT.
export const BATHS: Curve = (() => {
  // the round pool's western wall runs along the channel's inner lip, with a ridge of two and a half metres between them
  const ridge = C.offset(CHANNEL_INNER, 2.5, 'right'), long = C.lengthOf(ridge), pool = (d: number, y: number): Knot => [ROUND_POOL.at[0] + ROUND_POOL.r * Math.cos(d * RAD), ROUND_POOL.at[1] + ROUND_POOL.r * Math.sin(d * RAD), y], wall = (back: number): Knot => { const p = C.pointAt(ridge, long - back); return [p[0], p[2], Math.min(4.4, p[1])]; };
  const middle = C.flow([
    at(beside(1.5, -JOIN.half, 1.5)), at(beside(3.4, -JOIN.half, 1.6)),
    // the west bank: one long bend, and a nose
    [-76.4, 14.6, 2.6], [-73.2, 7, 3.2], [-69.6, -.6, 3.2], [-65.6, -7.4, 3.2], [-63.4, -15, 2.8], [-59, -23, 2.1], [-50.5, -28.4, 1.4], [-39, -31.2, 1.2], [-28.4, -31.8, 1.2],
    // the Neck: the cape's point, a spine between the two rings
    [-27.4, -32.5, 1.2], [-28.4, -33.2, 1.2], [-39.3, -32.6, 1.2], [-49.5, -30.3, 1.2],
    // the west arm
    [-58, -31.6, 1], [-65, -37, .6], [-70, -46, .2], [-73.5, -57, 0], [-76, -69, 0],
    // THE BREAKWATER: from nothing, 5, 6, then 13.8 metres; there it plunges, and breaks over a wall of five
    [-74.5, -80, .4], [-66, -90, 1.4], [-53, -96, 2.2], [-39, -97, 2.4], [-25, -93.4, 2.4], [-11, -92, 3.2], [2, -94.4, 4.8], [15, -99, 7.2], [27, -103, 9.6], [37, -104.6, 10.6], [44.5, -103, 9.6], [50.5, -99.2, 5.6], [55.8, -94.2, 2.6], [61.4, -87.4, 2], [66, -79.6, 2], [69.4, -71.4, 2.2], [71.6, -62, 3], [72.4, -53, 3.2],
    // the arena: a straight finals wall with THE CROWN in its middle, nine metres over the bed, then its round south end cut into the terrace
    [72.5, -44, 3.2], [72.5, -37, 3.6], [72.5, -30.5, 5.4], [72.5, -24, 5.9], [72.5, -17.5, 5.4], [72.5, -11, 3.6], [72.5, -4, 3.2], [72.4, 8.5, 3.2], [70.4, 15.6, 3.2], [65.3, 20.8, 3.2], [58.2, 22.7, 3.2], [51.1, 20.8, 3.2], [46, 15.6, 3.2], [44.1, 8.5, 3.2], [43.6, 0, 3.2],
    // the south shore of the east arm, and the East Cape
    [40, -7.4, 3.2], [31, -9.8, 3.2], [20, -10.4, 3.2], [9, -12, 2.2], [3.2, -14.8, 1.3], [1, -13.8, 1.3], [1.2, -9.6, 1.7],
    // the turtle basin's east bank
    [3.8, -2, 3], [6, 8, 3.2], [5.6, 19, 2.4], [1.6, 31, .6],
    // its south shore, where the channels come in: low, so that the start sees over it
    [-9, 40, 0], [-22, 41.8, 0], [-36, 41.8, 0], [-44.5, 41, 0], [-49.6, 41.6, .1],
    // THE ROUND POOL: its wall climbs to the channel's own lip
    pool(14, .3), pool(38, .7), pool(62, 1.1), pool(86, 1.6), pool(110, 2.2), pool(134, 2.8), pool(158, 3.3), pool(182, 3.3), pool(200, 2.5), wall(9), wall(5.5), wall(3),
    // the ridge's point, and back along the channel
    at(beside(2.8, JOIN.half + 1.5, 0)), at(beside(2.4, JOIN.half + .25, 0)), at(beside(1.3, JOIN.half, 0)),
  ]);
  return { closed: false, points: [beside(0, -JOIN.half, 1.5), ...middle.points, beside(0, JOIN.half, 0)] };
})();
/** Where one rides into it over a bank instead of a coping: from the spillway, from the terraces, and from the start of the finals. */
export const MOUTHS = {
  south: { at: [-8.6, 40], width: 15, ease: 6, steepest: 30, foot: 7, crown: 5, paint: 'concrete-mid' },
  arena: { at: [58.4, 22.7], width: 9, ease: 6, steepest: 38, foot: 5, crown: 3.2 },
  finals: { at: [72.4, -51.3], width: 13.4, ease: 5, steepest: 38, foot: 5, crown: 3.2 },
} satisfies Record<string, ShoreMouth>;
/** Its two ends, at the channel's mouth: where the west plaza and the shore begin. */
export const BATH_ENDS = { west: xz(BATHS.points[0]), south: xz(BATHS.points[BATHS.points.length - 1]) };
/** A stretch of the baths' lip, with the clock from one place to another. */
export const bank = (from: XZ, to: XZ): Curve => C.slice(BATHS, from, to);
/** THE RAPIDS: three swells of its floor in the straight of the east arm, before the bridge, under it and after it. */
export const RAPIDS = { from: 5, long: 13, count: 3, high: .6 } as const;
/** The bed of the baths: level but for the Rapids; in the north-west it runs out on the beach. */
export const bed = (x: number, z: number): number => {
  const q = (x - RAPIDS.from) / RAPIDS.long, swell = q > 0 && q < RAPIDS.count && z > -36 && z < -4 ? RAPIDS.high * (1 - Math.cos(q * 2 * Math.PI)) / 2 : 0;
  return C.lerp(BED, 0, C.ramp(x, -52, -73.5) * C.ramp(z, -42, -56)) + swell;
};
/** How high the land lies behind the baths' lip: `level` ground that comes up (or down) to the lip's own height, with `flat`
 * metres level behind the coping and a bank after them. */
export const levee = (level: number, flat = 3, long = 9) => (x: number, z: number): number => { const e = C.reach(BATHS, x, z); return C.lerp(e.y, level, C.ramp(e.distance, flat, flat + long)); };

// ---- THE TURTLE (turtle.ts): where it lies, its head to the north-east, where the two arms meet
export const TURTLE = { at: [-31, 4] as XZ, way: 35, size: .93 };

// ---- THE FORUM: an island of slabs between the two arms of the baths. Low in the west, a street over the water in the east.
export const FORUM_SHORE = C.flow([
  [-5.4, -30.4, 0], [-7.6, -32.6, 0], [-14.5, -42, 0], [-24.5, -52.6, 0], [-34, -62, 0], [-38, -67, 0], [-36, -70.2, .3], [-28, -71, 1.7], [-18, -70, 3.2],
  [0, -69, 3.2], [20, -69, 3.2], [33, -69.4, 3.2], [40, -68.2, 3.2], [43.8, -64, 3.2], [44.5, -57, 3.2], [44.5, -48, 3.2], [44.2, -39, 3.2], [41.4, -33.6, 3.2],
  [35, -31.2, 3.2], [28, -30.9, 3.2], [18, -31.2, 3.2], [8.5, -31.2, 1.4], [0, -29.8, .1]], { closed: true });
/** Its front towards the setting sun: the corner it starts from in the south-east, the way it runs (north-west), the way it looks (south-west). */
export const FACE = { at: [14, -35.5] as XZ, along: [-.696, -.718] as XZ, out: [-.718, .696] as XZ, long: 43, way: 225.9 };
/** A place on that front: metres along it, metres out from it, and a height. */
export const facade = (a: number, out: number, y: number): Point => [FACE.at[0] + FACE.along[0] * a + FACE.out[0] * out, y, FACE.at[1] + FACE.along[1] * a + FACE.out[1] * out];

/** The judges' pavilion stands on its upper terrace and looks over the arena: the middle of its foot, and the way it faces. */
export const JUDGES = { at: [31, -52] as XZ, faces: 103.3 };

// ---- THE PARADE: the one straight line, from the lookout over three terraces, a bridge and a court to the steps
const WAY = 13.3 * Math.PI / 180;
export const PARADE = 13.3;
/** Metres down the way (0 at the lookout's edge, 26 the first terrace's edge, 52 the second's), metres to its right, and a height. */
export const pro = (s: number, right = 0, y = 0): Point => [3 + Math.sin(WAY) * s + Math.cos(WAY) * right, y, 77 - Math.cos(WAY) * s + Math.sin(WAY) * right];
/** Where the bridge over the baths' east arm begins and ends (metres down the way), and half its width. */
export const BRIDGE = { from: 88.2, to: 112.4, half: 4 };

// ---- THE TERRACES: the edges of the lookout of the first and of the second
export const RIM = C.flow([at(pro(0, -10.4, Y.rim)), at(pro(0, 0, Y.rim)), at(pro(0, 9, Y.rim)), at(pro(0, 17, Y.rim)), [23.6, 83.8, Y.rim]], { most: 2 });
export const FIRST = C.flow([at(pro(26, -9.5, Y.first)), at(pro(26, 0, Y.first)), at(pro(26, 9, Y.first)), at(pro(26, 17, Y.first)), [34, 60.4, Y.first], [39.6, 67.6, Y.first], [44.2, 74, Y.first], [49.4, 77.4, Y.first], [54.4, 78, Y.first], [58.8, 78, Y.first], [65, 78, Y.first]], { most: 2 });
/** (its east half looks out over the arena: a straight stretch square to the arena's length, for the big roll-in) */
export const SECOND = C.flow([at(pro(52, -4.5, Y.second)), at(pro(52, 0, Y.second)), at(pro(52, 9, Y.second)), at(pro(52, 17, Y.second)), [41.5, 34.2, Y.second], [49, 38.4, Y.second], [55.5, 40.2, Y.second], [62, 40.8, Y.second], [66.6, 45.2, Y.second], [68.3, 53, Y.second], [68.3, 64, Y.second], [66.5, 75, Y.second]], { most: 2 });

// ---- THE CHANNELS: the spillway, the flume, and the way to the storm channel
/** The spillway's floor: over the brink, down 42 degrees, and out into the south mouth. */
export const SPILLWAY: Curve = (() => {
  const s = section(Y.rim, 16, 9, 42), plan = C.spline([[-13, 77], [-12.4, 66], [-10.9, 54], [-8.8, 42.6]], { step: .5 }), long = C.lengthOf(plan), k = long / s.run, n = 26;
  return { closed: false, points: Array.from({ length: n + 1 }, (_, i) => { const q = s.at(s.length * (1 - i / n)), p = C.pointAt(plan, (s.run - q.x) * k); return [p[0], q.y + .02, p[2]] as Point; }) };
})();
/** THE FLUME, the reservoir's overflow: from the lookout's east end a banked left-hander, down one terrace, square on to the big roll-in. */
export const FLUME: Curve = (() => { const arc = (d: number, y: number): [number, number, number] => [47.1 + 11.5 * Math.cos(d * RAD), 82.6 + 11.5 * Math.sin(d * RAD), y]; return C.spline([[24.6, 87.4, 22.4], [30, 88.7, 21.9], [37.6, 91.9, 20.7], arc(96, 19.2), arc(74, 18.4), arc(50, 17.5), arc(26, 16.7), arc(4, 16.1), [58.6, 78, 16]], { step: 1.9 }); })();
/** The bank from the lookout down to the west landing, where the channel begins and the high road ends. */
export const GATE = C.flow([[-19.8, 74.2, Y.rim], [-23.4, 78.8, Y.rim], [-27, 83.4, Y.rim]], { most: 1.6 });

// ---- THE WAYS BACK UP, each a road along the hill's side
/** The high road: from the west plaza over the beach and round the hill to the landing, on arches. */
export const WEST_ROAD = C.spline([[-89, 18, 0], [-93, 32, 2.4], [-94.6, 47, 5.2], [-91.4, 63, 8.2], [-82, 76, 11.4], [-66, 84, 14.6], [-49.5, 85.6, 17.4], [-37.5, 83.5, 19.2]], { step: 3 });
/** The east road: from the second terrace down to the street. (From there the Sea loop, terraces.ts, goes on up to the first.) */
export const EAST_ROAD = C.spline([[67.4, 65.5, 9.6], [76, 62, 8], [83, 53, 5.4], [85, 40, 3.2]], { step: 2.5 });

// ---- THE FINALS: the stands along the arena, the viaduct behind them, and the platform the finals start from
/** The stands' front line and how far along the arena they go; they look west, over the finals wall. */
export const STANDS = { x: 82, from: -43, to: 5 } as const;
/** The viaduct's middle: from the second terrace over the street, along behind the stands with its feet on the beach, to the platform. */
export const VIADUCT = C.spline([[66.6, 52, 9.6], [74, 50.6, 9.6], [83, 46, 9.6], [90.6, 38, 9.6], [95.8, 27, 9.6], [98.2, 14, 9.6], [98.4, 0, 9.6], [98.4, -15, 9.6], [98.4, -30, 9.6], [98.2, -45, 9.6]], { step: 3 });
/** Where the viaduct's western parapet is open: a stair comes up to it from the finals deck, beside the stands. */
export const VIADUCT_DOOR = { from: 6.5, to: 12.5 } as const;
/** The platform: its western edge is the lip of the first drop. */
export const FINALS = { west: 88.5, east: 102.4, north: -60, south: -45, y: Y.second } as const;

// ---- THE PIER: straight as a plank, out over the sea
const OUT = -10 * Math.PI / 180;
/** Metres out from its root, metres to its right (its landward, eastern side), and a height. */
export const pier = (s: number, right = 0, y: number = Y.bank): Point => [-86 + Math.sin(OUT) * s + Math.cos(OUT) * right, y, -60 - Math.cos(OUT) * s + Math.sin(OUT) * right];

// ---- THE LONG BOAT: an island drawn like a boat in the west basin
export const BOAT = { at: [-55.4, -54.6] as XZ, way: 332, half: 12.5, beam: 1.6 };
export const HULL: Curve = (() => {
  const a = BOAT.way * Math.PI / 180, f: XZ = [Math.sin(a), -Math.cos(a)], q: XZ = [-f[1], f[0]], n = 44;
  return { closed: true, points: Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, k = Math.cos(t), l = k * BOAT.half, b = BOAT.beam * Math.sign(Math.sin(t)) * (1 - k * k) ** .72; return [BOAT.at[0] + f[0] * l + q[0] * b, -.5 + 1.5 * Math.abs(k) ** 2.6, BOAT.at[1] + f[1] * l + q[1] * b] as Point; }) };
})();

// ---- THE COAST: where the built island ends
export const WEST_COAST = C.flow([[-78.5, -83, .2], [-86, -76, 0], [-90, -62, 0], [-92, -45, 0], [-93, -25, 0], [-93, -5, 0], [-92.6, 10, 0], [-92.6, 19, 0]], { most: 4 });
export const EAST_COAST = C.flow([[76.5, -63, 3.2], [86, -60, 3.2], [94.5, -52, 3.2], [96, -30, 3.2], [95.5, -6, 3.2], [93.5, 10, 3.2], [91, 26, 3.2], [88.6, 38, 3.2]], { most: 4 });

/** Where the land is hollow over the sea, in strips from north to south: [north, south, west, east], all of it well inside the shores.
 * Nobody swims there, and whoever gets under the land is taken back up (toonPark.ts `land`). */
const STRIPS = [[-111, -105, 14, 54], [-105, -96, 0, 56], [-101, -96, -54, -24], [-96, -78, -66, 56], [-78, -66, -88, 64], [-66, -54, -92, 94], [-54, -45, -98, 103], [-45, 36, -100, 105],
  [36, 45, -93, 108], [45, 66, -90, 94], [66, 76, -89, 87], [76, 86, -90, 69], [86, 111, -88, 56], [111, 126, -86, 53], [126, 141, -70, 41], [141, 152, -52, 17]] as const;
export const LAND = STRIPS.map(([minZ, maxZ, minX, maxX]) => ({ minX, maxX, minZ, maxZ }));
