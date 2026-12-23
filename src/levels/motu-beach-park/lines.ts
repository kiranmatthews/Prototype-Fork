// MOTU BEACH: THE LINES THE WHOLE PARK HANGS ON. Every curve that two districts share is drawn here, once.
//
// The law of the plan: WATER CUTS, HANDS BUILD. What lies under the street is cut by water and has no straight line in it;
// what stands over the street is built by hand and has straight edges. The river's outer banks are cut banks (high, upright,
// with a coping); the shores of its islands are point bars (low, laid back, rolled over). Water lies level: the river's bed is
// at one height all the way from the lagoon to the wave.
//
// The figure of the plan: fire comes down from the mountain in the south, runs as a river round the turtle and round the
// temple's island in a figure of eight, and leaves the park in the north as a wave.
import * as C from '../../parkKit/curves';
import type { Curve, Knot, Point } from '../../parkKit/curves';
import { section } from '../../parkKit/surfaces';

export type XZ = readonly [number, number];
/** The sea lies well under the river's bed, which is dry: a ground less than a metre over it would let it show through. */
export const SEA = -4.4, BED = -3.2;
/** The levels, each 3.2 over the last (the first terrace and the rim are two apart). */
export const Y = { street: 0, bank: 3.2, temple: 6.4, second: 9.6, first: 16, landing: 19.2, rim: 22.4 } as const;
export const xz = (p: Point): XZ => [p[0], p[2]];
const at = (p: Point): Knot => [p[0], p[2], p[1]];

// ---- THE RIVER: one lip of its outer bank, from the south mouth round by the west, the wave, the arena and back (with the clock)
export const RIVER = C.flow([
  // the south shore of the lagoon, where fire meets water: low, so that the start sees over it
  [-9, 40, 0], [-22, 41.8, 0], [-37, 42, .2], [-51, 39.5, .1], [-60.5, 32.5, 0],
  // the west bank: two pockets and a nose between them
  [-68.5, 23, 1.2], [-72.5, 12, 3], [-70, 1.5, 3.2], [-64.8, -6.5, 3.2], [-63.4, -15, 2.8], [-59, -23, 2.1], [-50.5, -28.4, 1.4], [-39, -31.2, 1.2], [-28.4, -31.8, 1.2],
  // the Neck: the cape's point, a spine between the two rings
  [-27.4, -32.5, 1.2], [-28.4, -33.2, 1.2], [-39.3, -32.6, 1.2], [-49.5, -30.3, 1.2],
  // the west arm
  [-58, -31.6, 1], [-65, -37, .6], [-70, -46, .2], [-73.5, -57, 0], [-76, -69, 0],
  // THE BREAK: from nothing, 5, 6, then 13.5 metres, and down into the arena
  [-74.5, -80, .4], [-66, -90, 1.4], [-53, -96, 2.2], [-39, -97, 2.4], [-25, -93.4, 2.4], [-11, -92, 3.2], [2, -94.6, 5], [15, -99.6, 7.8], [26, -103.4, 9.8], [36, -104.2, 10.4], [46, -101.6, 8.6], [55, -95.8, 5.8], [62.4, -87.8, 4.2], [67.6, -78.5, 3.5], [70.8, -69, 3.2], [72.3, -59, 3.2], [72.5, -50, 3.2],
  // the arena: a straight finals wall, then its round south end cut into the terrace
  [72.5, -34, 3.2], [72.5, -18, 3.2], [72.5, -4, 3.2], [72.4, 8.5, 3.2], [70.4, 15.6, 3.2], [65.3, 20.8, 3.2], [58.2, 22.7, 3.2], [51.1, 20.8, 3.2], [46, 15.6, 3.2], [44.1, 8.5, 3.2], [43.6, 0, 3.2],
  // the south shore of the east arm, and the East Cape
  [40, -7.4, 3.2], [31, -9.8, 3.2], [20, -10.4, 3.2], [9, -12, 2.2], [3.2, -14.8, 1.3], [1, -13.8, 1.3], [1.2, -9.6, 1.7],
  // the lagoon's east bank
  [3.8, -2, 3], [6, 8, 3.2], [5.6, 19, 2.4], [1.6, 31, .6],
], { closed: true });
/** A stretch of the river's lip, with the clock from one place to another. */
export const bank = (from: XZ, to: XZ): Curve => C.slice(RIVER, from, to);
/** The river's bed: level; in the north-west it runs out on the beach. */
export const bed = (x: number, z: number): number => C.lerp(BED, 0, C.ramp(x, -52, -73.5) * C.ramp(z, -42, -56));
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

// ---- THE PROCESSION: the one straight line, from the fire over three terraces, a bridge and a court to the temple
const WAY = 13.3 * Math.PI / 180;
export const PROCESSION = 13.3;
/** Metres down the way (0 at the rim, 26 the first terrace's edge, 52 the second's), metres to its right, and a height. */
export const pro = (s: number, right = 0, y = 0): Point => [3 + Math.sin(WAY) * s + Math.cos(WAY) * right, y, 77 - Math.cos(WAY) * s + Math.sin(WAY) * right];
/** Where the bridge over the river's east arm begins and ends (metres down the way), and half its width. */
export const BRIDGE = { from: 88.2, to: 112.4, half: 4 };

// ---- THE TERRACES: the edges of the rim, of the first and of the second
export const RIM = C.flow([at(pro(0, -10.4, Y.rim)), at(pro(0, 0, Y.rim)), at(pro(0, 9, Y.rim)), at(pro(0, 17, Y.rim)), [23.6, 83.8, Y.rim]], { most: 2 });
export const FIRST = C.flow([at(pro(26, -9.5, Y.first)), at(pro(26, 0, Y.first)), at(pro(26, 9, Y.first)), at(pro(26, 17, Y.first)), [35, 61, Y.first], [42.5, 68.5, Y.first], [47.6, 77.6, Y.first]], { most: 2 });
/** (its east half looks out over the arena: a straight stretch square to the arena's length, for the big roll-in) */
export const SECOND = C.flow([at(pro(52, -4.5, Y.second)), at(pro(52, 0, Y.second)), at(pro(52, 9, Y.second)), at(pro(52, 17, Y.second)), [41.5, 34.2, Y.second], [49, 38.4, Y.second], [55.5, 40.2, Y.second], [62, 40.8, Y.second], [66.6, 45.2, Y.second], [68.3, 53, Y.second], [68.3, 64, Y.second], [66.5, 75, Y.second]], { most: 2 });

// ---- FIRE: the two ways it comes down
/** The snake's floor: from the west landing round the mountain's foot to the south-west mouth. */
export const SNAKE = C.spline([[-30, 70.5, 19.2], [-35.5, 61.5, 17.3], [-44, 54.9, 15.1], [-54, 53.5, 13], [-62.5, 57.3, 11], [-70, 59.6, 9.4], [-79.2, 56, 7.4], [-83, 47, 5.3], [-79.2, 38, 3.2], [-70.5, 34, 1.2], [-61.5, 32.2, .02]], { step: 1.8 });
/** The tongue's floor: over the brink, down 42 degrees, and out into the south mouth. */
export const TONGUE: Curve = (() => {
  const s = section(Y.rim, 16, 9, 42), plan = C.spline([[-13, 77], [-12.4, 66], [-10.9, 54], [-8.8, 42.6]], { step: .5 }), long = C.lengthOf(plan), k = long / s.run, n = 26;
  return { closed: false, points: Array.from({ length: n + 1 }, (_, i) => { const q = s.at(s.length * (1 - i / n)), p = C.pointAt(plan, (s.run - q.x) * k); return [p[0], q.y + .02, p[2]] as Point; }) };
})();
/** The bank from the rim down to the west landing, where the snake begins and the high road ends. */
export const GATE = C.flow([[-19.8, 74.2, Y.rim], [-23.4, 78.8, Y.rim], [-27, 83.4, Y.rim]], { most: 1.6 });

// ---- THE WAYS BACK UP, each a road along the mountain's side
/** The high road: from the west plaza over the beach and round the mountain to the landing, on arches. */
export const WEST_ROAD = C.spline([[-89, 18, 0], [-94, 32, 2.4], [-96.4, 48, 5.2], [-92, 65.5, 8.4], [-80.5, 78.5, 11.6], [-64, 86, 14.6], [-48, 87, 17.4], [-37.5, 83.5, 19.2]], { step: 3 });
export const EAST_ROAD = [
  C.spline([[24.2, 87.5, 22.4], [35, 91.5, 19.4], [47, 88.5, 16]], { step: 2.5 }),
  C.spline([[47.5, 81.2, 16], [58, 84, 12.8], [66.2, 79.5, 9.6]], { step: 2.5 }),
  C.spline([[67.4, 69.5, 9.6], [76, 66, 8], [83, 56, 5.4], [85, 42, 3.2]], { step: 2.5 }),
] as const;

// ---- THE PIER: straight as a plank, out over the sea
const OUT = -10 * Math.PI / 180;
/** Metres out from its root, metres to its right (its landward, eastern side), and a height. */
export const pier = (s: number, right = 0, y: number = Y.bank): Point => [-86 + Math.sin(OUT) * s + Math.cos(OUT) * right, y, -60 - Math.cos(OUT) * s + Math.sin(OUT) * right];

// ---- THE WAKA: a canoe that lies in the west basin, the river's third island
export const WAKA = { at: [-55.5, -66] as XZ, way: 338, half: 13, beam: 1.6 };
export const HULL: Curve = (() => {
  const a = WAKA.way * Math.PI / 180, f: XZ = [Math.sin(a), -Math.cos(a)], q: XZ = [-f[1], f[0]], n = 44;
  return { closed: true, points: Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, k = Math.cos(t), l = k * WAKA.half, b = WAKA.beam * Math.sign(Math.sin(t)) * (1 - k * k) ** .72; return [WAKA.at[0] + f[0] * l + q[0] * b, -.5 + 1.5 * Math.abs(k) ** 2.6, WAKA.at[1] + f[1] * l + q[1] * b] as Point; }) };
})();

// ---- THE COAST: where the built island ends
export const WEST_COAST = C.flow([[-78.5, -83, .2], [-86, -76, 0], [-90, -62, 0], [-92, -45, 0], [-93, -25, 0], [-93, -5, 0], [-92.6, 10, 0], [-92.6, 19, 0]], { most: 4 });
export const EAST_COAST = C.flow([[76.5, -63, 3.2], [86, -60, 3.2], [94.5, -52, 3.2], [96, -30, 3.2], [95.5, -6, 3.2], [93.5, 10, 3.2], [91, 26, 3.2], [88.6, 38, 3.2]], { most: 4 });
