import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import type { ParkPlan, PutOptions, Stand, Zone } from '../../parkKit/plan';
import { some, surface, type Surface } from '../../parkKit/surfaces';
import { SEA, SHORE, TOWN, sand } from './lines';
import { Props, type Prop } from './props/props';
import * as T from './props/town';

// THE TOWN BEHIND THE PIER, and the coast on both sides of it.
//
// It is the background: nobody rides here. All of its ground is `ward`: it is seen like any ground, and whoever comes down on it is taken back. The park's own beach and
// promenade lie between |x| = TOWN.side; there, along `SEAM`, this coast takes over from them, height for height. In the middle the town begins with the kerb at
// z = TOWN.front, level with the promenade.
//
// The coast runs straight on past the park for a little and then swings away to the south, so that there is a bay on either side, with a headland at its end. Everything
// along it is laid out as if it ran straight: `on` and `along` say where that really is.

type V = readonly [number, number, number];
/** Ground nobody skates on; it lies too far off to throw a shadow. What stands on it is only seen. */
const GROUND: PutOptions = { ward: true, shadow: false }, SEEN: PutOptions = { solid: false, shadow: false }, DEGREES = 180 / Math.PI;
const series = (from: number, to: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n), { chance } = T;

// ---- the line of the coast ---------------------------------------------------------------------------------------------------
const swing = (x: number): number => (x < 0 ? 62 : 54) * C.ramp(Math.abs(x), TOWN.side, 370);
/** A place given as if the coast ran straight, where it really is. */
const on = (x: number, z: number, y = 0): Point => [x, y, z + swing(x)];
/** Something that stands there and looks to a bearing given the same way (0: over the road to the sea). */
const along = (x: number, z: number, faces = 0, y = 0, size = 1): Stand => [...on(x, z, y), Math.round((faces + Math.atan(swing(x + .5) - swing(x - .5)) * DEGREES) * 10) / 10, size];
/** The front of the first row: over the road and its pavement from the park's promenade. */
const ROW = TOWN.front + 17;

const facing = (a: V, b: V, c: V): V => {
  const u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
};
/** Rows of corners sewn into one skin that looks up (or `way`). */
function sewn(rows: readonly (readonly V[])[], way: V = [0, 1, 0]): Surface {
  const s = surface(), n = rows[0].length; for (const p of rows.flat()) { s.positions.push(...p); s.normals.push(...way); s.uvs.push(p[0], p[2]); }
  const at = (i: number): V => s.positions.slice(i * 3, i * 3 + 3) as unknown as V, far = (a: number, b: number): number => Math.hypot(...at(a).map((v, k) => v - at(b)[k]));
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    for (const [p, q, r] of far(a, d) <= far(b, c) ? [[a, b, d], [a, d, c]] : [[a, b, c], [b, d, c]]) {
      const m = facing(at(p), at(q), at(r)); if (Math.hypot(...m) < 1e-4) continue;
      if (m[0] * way[0] + m[1] * way[1] + m[2] * way[2] >= 0) s.indices.push(p, q, r); else s.indices.push(p, r, q);
    }
  }
  return s;
}

// ---- the beach, the sea wall, the promenade and the road ----------------------------------------------------------------------
/** Where the sand has its corners, from the wall out: dry, then wet, then under the water. */
const DRY = [0, 12, 26, 44, 62].map(d => SHORE.wall - d), WET = [8, -8, -24, -42].map(z => z + SHORE.tide + 8), DEEP = -13.4;
/** (it is the park's own beach at the seam; further on it lies in long swells) */
const bed = (x: number, z: number): number => (z <= WET[WET.length - 1] + 1 ? DEEP : sand(x, z))
  + .36 * Math.sin(x * .055) * C.ramp(Math.abs(x), TOWN.side + 4, 160) * C.ramp(z, SHORE.wall - 14, SHORE.tide + 16);
const edge = (x: number): Curve => C.curve([...DRY, ...WET.slice(1)].map((z): Point => [x, Math.round(bed(x, z) * 10) / 10, z]));
/** The edge of this coast's sand against the park's own, west and east, from the wall down into the sea: its corners, as the level keeps them. Whoever lays the park's beach
 * may end it on these very corners. */
export const SEAM = { west: edge(-TOWN.side), east: edge(TOWN.side) } as const;
/** Where the parapet of the sea wall still stands, west and east. */
const PARAPET = [[[121, 168], [176, 243], [262, 352]], [[121, 151], [165, 214], [222, 300], [312, 352]]] as const;

function coast(z: Zone): void {
  for (const k of [-1, 1]) {
    const west = k < 0, xs = [TOWN.side, 126, ...series(140, 386, 15)].map(x => x * k), rows = (zs: readonly number[]): V[][] => zs.map(q => xs.map((x): V => [x, bed(x, q), q + swing(x)]));
    z.put('Sand', 'sand', sewn(rows([...DRY.slice(0, -1), WET[0]])), GROUND); z.put('Sand', 'wet-sand', sewn(rows(WET)), GROUND);
    // (and its cut edge: however the park's own beach lies there, nobody looks in under this one)
    const seam = west ? SEAM.west : SEAM.east; z.put('Sand edge', 'wet-sand', sewn([seam.points, C.raise(seam, -2).points], [-k, 0, 0]), SEEN);
    const quay = xs.filter(x => Math.abs(x) < 374), line = C.curve((west ? [...quay].reverse() : quay).map(x => on(x, SHORE.wall)));
    z.face('Sea wall', 'seawall', line, (_t, p) => sand(p[0], SHORE.wall) - .6, 'left', GROUND);
    // (a parapet along that very line; stretches of it have gone over into the sand)
    const place = (x: number): number => { const [px, , pz] = on(x, SHORE.wall); return C.reach(line, px, pz).s; };
    for (const [from, to] of PARAPET[west ? 0 : 1])
      z.loft('Parapet', 'concrete-pale', C.part(line, place(west ? -to : from), place(west ? -from : to)), [[-.15, -.4], [-.15, 1.05], [.65, 1.05], [.65, 0]], { closed: false, ward: true });
    const strip = (name: string, paint: string, from: number, to: number): void => z.put(name, paint, sewn([from, to].map(q => quay.map((x): V => on(x, q)))), GROUND);
    strip('Promenade', 'promenade', SHORE.wall, 92); strip('Verge', 'grass', 92, TOWN.front);
  }
  // (the road and what lies along it: straight in the middle, so it needs its corners only where the coast bends. It is highest at the kerb on the sea side: nobody looks in
  // under that)
  const out = [TOWN.side, 136, ...series(154, 370, 12)], xs = [...out.map(x => -x).reverse(), ...out], front = TOWN.front;
  const strip = (name: string, paint: string, from: number, to: number, y0: number, y1 = y0): void =>
    z.put(name, paint, sewn([[from, y0], [to, y1]].map(([q, y]) => xs.map((x): V => on(x, q, y)))), GROUND);
  strip('Kerb', 'kerb', front, front + .6, 0); strip('Road', 'road', front + .5, front + 12.5, -.02, -.2); strip('Pavement', 'concrete', front + 12.4, ROW + .5, 0);
  z.face('Kerb', 'kerb', C.curve(xs.map(x => on(x, front + 12.4))), -.3, 'left', GROUND);
  strip('Town ground', 'house', ROW, 206, -.1); strip('Town ground', 'grass-dark', 205.6, 262, -.1);
}

// ---- the hills and the headlands ---------------------------------------------------------------------------------------------
// One skin round the whole bay, from the western headland's point over the hills behind the town to the eastern one's: its foot, and its crest, beyond which nobody sees.
const FOOT: readonly V[] = [
  [-412, SEA - 2, -108], [-402, SEA - 2, -100], [-392, SEA - 2, -72], [-390, SEA - 2, -40], [-388, SEA - 2, -6], [-386, SEA - 2, 30], [-382, SEA - 1, 66], [-374, -9, 104],
  [-364, -3, 152], [-352, -1.4, 210], [-332, -1.4, 250], [-300, -1.4, 262], [-250, -1.4, 258], [-206, -1.4, 254], [-160, -1.4, 260], [-112, -1.4, 262], [-64, -1.4, 258],
  [-18, -1.4, 254], [30, -1.4, 256], [76, -1.4, 262], [120, -1.4, 264], [170, -1.4, 260], [226, -1.4, 256], [270, -1.4, 260], [306, -1.4, 260], [334, -1.4, 246], [352, -1.4, 206],
  [362, -3, 150], [372, -9, 102], [380, SEA - 1, 64], [384, SEA - 2, 30], [386, SEA - 2, -4], [388, SEA - 2, -40], [390, SEA - 2, -72], [398, SEA - 2, -102], [406, SEA - 2, -110],
];
const CREST: readonly V[] = [
  [-416, SEA - 2, -106], [-420, 9, -86], [-428, 17, -62], [-434, 24, -34], [-436, 28, 0], [-436, 32, 44], [-434, 35, 92], [-430, 39, 140], [-426, 43, 190], [-412, 46, 246],
  [-376, 52, 306], [-322, 66, 346], [-268, 84, 360], [-210, 70, 366], [-160, 48, 372], [-112, 38, 374], [-64, 54, 372], [-18, 76, 368], [30, 68, 366], [76, 44, 368],
  [120, 32, 372], [170, 42, 372], [226, 72, 366], [276, 88, 356], [326, 66, 336], [372, 54, 302], [410, 46, 246], [424, 42, 190], [430, 38, 140], [434, 33, 92], [436, 30, 44],
  [434, 28, 4], [430, 25, -32], [424, 19, -62], [414, 11, -88], [410, SEA - 2, -108],
];
/** A place on that skin: so far along it (0 to 1, from west to east), and so far up it. */
const slope = (s: number, up: number): V => {
  const at = (list: readonly V[]): V => {
    const f = s * (list.length - 1), i = Math.min(list.length - 2, Math.floor(f)); return [0, 1, 2].map(k => C.lerp(list[i][k], list[i + 1][k], f - i)) as unknown as V;
  };
  const a = at(FOOT), b = at(CREST), sea = C.ramp(Math.min(s, 1 - s), .26, .17); // (steep where the sea has cut into it; behind the town it rises slowly at first)
  return [C.lerp(a[0], b[0], up), C.lerp(a[1], b[1], C.lerp(up ** 1.35, Math.min(1, up * 2.1) * .55 + up * .45, sea)), C.lerp(a[2], b[2], up)];
};
function hills(z: Zone): void {
  const n = 66, rows = [0, .2, .44, .72, 1].map((up, r) => series(0, 1, n).map((s, i): V => {
    const p = slope(s, up), loose = r > 0 && r < 4 ? 1 : 0, w = (k: number): number => chance(i * 7.7 + r * 3.1 + k) - .5;
    return [p[0] + w(1) * 9 * loose, p[1] + w(2) * (loose ? 7 * up + 2 : r ? 4 : 0), p[2] + w(3) * 9 * loose];
  }));
  const whole = sewn(rows), coats = new Map<string, number[]>();
  for (let t = 0; t < whole.indices.length; t += 3) {
    const f = whole.indices.slice(t, t + 3), [a, b, c] = f.map(i => whole.positions.slice(i * 3, i * 3 + 3) as unknown as V), m = facing(a, b, c), level = m[1] / Math.hypot(...m);
    const y = (a[1] + b[1] + c[1]) / 3, seaside = Math.abs(a[0]) > 356 && a[2] < 170, paint = seaside && (y < 5 || level < .62) ? 'cliff' : chance(t * .7) > .72 ? 'hill-dark' : 'hill';
    const list = coats.get(paint); if (list) list.push(...f); else coats.set(paint, [...f]);
  }
  for (const [paint, list] of coats) z.put('Hills', paint, some(whole, list), GROUND);
}

// ---- the town -----------------------------------------------------------------------------------------------------------------
/** Who stands in the first row, from the west to the east: what, the middle of its front, how large, and how far it is turned out of the line. */
const FIRST: readonly (readonly [what: Prop, x: number, size?: number, turn?: number])[] = [
  [T.BUNGALOW, -263, 1, 3], [T.CREAM_FLATS, -247], [T.COTTAGE, -230, 1, -4], [T.MORE_SHOPS, -210], [T.BUNGALOW_ROSE, -190, 1.05], [T.FLATS, -173], [T.BOARDING_HOUSE, -155], [T.SHOPS, -133],
  [T.SURF_SHED, -112, 1, 3], [T.HOTEL, -90], [T.CINEMA, -56], [T.COTTAGE, -31.8], [T.BUNGALOW, -17.2], [T.DOUGHNUTS, 27],
  [T.COLONNADE, 63], [T.MORE_SHOPS, 88.5], [T.BOARDING_HOUSE, 108.5], [T.BUNGALOW_ROSE, 123], [T.CREAM_FLATS, 139], [T.MOTEL, 174], [T.COTTAGE, 199, 1, 4], [T.SHOPS, 217], [T.HOTEL, 242], [T.FLATS, 265],
];
/** THE STREET that runs south from the road, a little to the east, between the doughnut stand and the Colonnade: a place so far to its left (east) and so far up it. Nothing high
 * stands in its line: through there the evening falls on to the road. */
const street = (off: number, d: number, y = 0): Point => [42.4 + off + d * .13, y, ROW + d - off * .13];
const beside = (off: number, d: number, faces: number, y = 0, size = 1): Stand => [...street(off, d, y), faces, size];

function rows(z: Zone, props: Props): void {
  for (const [what, x, size = 1, turn = 0] of FIRST) props.stand(what, along(x, ROW, turn, 0, size));
  // (the garage stands back, behind its pumps)
  props.stand(T.GARAGE, along(3, ROW + 5)); z.put('Forecourt', 'concrete', sewn([ROW + .5, ROW + 5.2].map(q => [-9.8, 15].map((x): V => [x, 0, q]))), GROUND);
  props.stand(T.DUNES, along(153.5, ROW - 1.5, -T.SUNWARD)); props.stand(T.WASHING, along(-73.8, ROW - 5));
  // what stands on its roofs
  props.stand(T.TANK, along(-80.6, ROW + 6, 0, 15.6), along(95, ROW + 6, 0, 12, .8), along(-168, ROW + 6, 0, 13.6, .8), along(232.8, ROW + 6, 0, 15.6), along(-214, ROW + 6, 0, 9.7, .7));
  const aerials = [[-14, 7, 7], [135, 5, 13.6], [-251, 5, 13.6], [-35, 6, 7], [81, 5, 12.2], [221, 5, 7], [102, 6, 12], [-127, 4, 7], [13, 9, 5.4]] as const;
  props.stand(T.AERIAL, ...aerials.map(([x, back, y]) => along(x, ROW + back, 0, y)));
  // the street: the houses on its east side have the sun in their faces; and a lane behind the first row
  z.put('Street', 'road', sewn([-5, 5].map(off => [.45, 40, 80, 126].map(d => street(off, d, -.02)))), GROUND);
  for (const k of [-1, 1]) z.put('Street pavement', 'concrete', sewn([4.9, 8].map(off => [0, 40, 80, 126].map(d => street(off * k, d, .08)))), GROUND);
  for (const [from, to] of [[-128, 35.5], [52, 128]]) z.put('Street', 'road', sewn([154.5, 160.5].map(q => [from, to].map((x): V => [x, .03, q]))), GROUND);
  props.stand(T.BOARDING_HOUSE, beside(9, 26, 277)); props.stand(T.BUNGALOW_ROSE, beside(9, 43, 277), beside(-14, 31, 5)); props.stand(T.COTTAGE, beside(9, 58, 277));
  props.stand(T.CREAM_FLATS, beside(9, 77, 277)); props.stand(T.BUNGALOW, beside(-13.6, 52, -4));
  // a second row in its own colours; then taller and plainer ones in the colours of the haze
  props.stand(T.CREAM_FLATS, along(-6, 168, 4), along(112, 164)); props.stand(T.FLATS, along(-46, 166, 0, 0, 1.15), along(92, 170, -3, 0, 1.2), along(-120, 166));
  props.stand(T.BOARDING_HOUSE, along(-28, 164, 6)); props.stand(T.BUNGALOW_ROSE, along(12, 162, -4)); props.stand(T.SHOPS, along(-86, 168, 0, 0, 1.1));
  const back = (what: Prop, ...list: readonly (readonly [x: number, z: number, size?: number])[]): void => props.stand(what, ...list.map(([x, q, size = 1]) => along(x, q, 0, 0, size)));
  back(T.BACK_FLATS, [-34, 196], [88, 192, 1.1], [-76, 194, 1.15], [-146, 178], [162, 178, 1.2], [208, 186], [-222, 182, 1.1], [254, 180], [-8, 208]);
  back(T.WORKS, [-110, 190], [132, 184], [-194, 190], [230, 202]); back(T.MISSION, [-20, 192, 1.1], [-168, 198], [186, 196, 1.15], [-54, 208], [-252, 188], [112, 204]);
  props.stand(T.ROOFS, ...[-250, -118, -12, 162, 288].map((x, i): Stand => [x, 0, 228 + 8 * (i % 2) + swing(x) * .4, 0, 1 + .1 * (i % 2)]));
  props.stand(T.MORE_ROOFS, ...[-184, -56, 102, 226].map((x, i): Stand => [x, 0, 234 - 8 * (i % 2) + swing(x) * .4, 0, 1.1]));
  props.stand(T.GAS_HOLDER, [-126, 0, 218, 0]); props.stand(T.DERRICK, [118, 0, 216, 0], [146, 22, 322, 0, 1.1]); props.stand(T.TANK, [-20, 0, 178, 0, 2.7]);
  props.stand(T.HOARDING, along(-24, ROW + 18), along(194, ROW + 20, -T.SUNWARD));
  // its palms: thin ones in rows up the street and behind the first row (their crowns are only made on the side to the pier), larger ones before it and along the promenades
  props.stand(T.PALM, ...[12, 30, 49, 68, 88, 110].flatMap((d, i) => [beside(7, d, -14, 0, .95 + .1 * (i % 3)), beside(-7, d + 7, -14, 0, 1.1 - .1 * (i % 3))]));
  const thin = [[-4, 150], [16, 152], [-20, 149], [-40, 150], [-71, 149], [-77, 156], [-104, 152], [-119, 154], [-124, 148], [79, 153], [101, 150], [116, 152], [131, 150], [149, 150], [192, 152],
    [206, 150], [230, 153], [-146, 150], [-164, 152], [-182, 150], [-200, 152], [-220, 150], [-238, 153]] as const;
  props.stand(T.PALM, ...thin.map(([x, q], i): Stand => [...on(x, q), Math.round(-Math.atan2(x, q) * DEGREES), Math.round((.92 + .3 * chance(i * 3.7)) * 100) / 100]));
  for (const [x, rise] of [[-40.3, 18], [-103.6, 17], [77.2, 16]]) z.palm(on(x, 130.6), rise);
  for (const k of [-1, 1]) for (let i = 0; i < 9; i++) z.palm(on(k * (132 + i * 19 + 5 * chance(i + k)), i % 2 ? 98 : 110), 15 + 6 * chance(i * 2.9 + k * 7));
  // poles along the road and up the street, and their wires
  const poles = Array.from({ length: 16 }, (_, i) => along(273.5 - T.SPAN * i, TOWN.front + 14)), upStreet = [16, 50, 84, 118].map(d => beside(-7.6, d, 97));
  props.stand(T.POLE, ...poles, ...upStreet);
  props.stand(T.WIRES, ...poles.slice(1).map((q, i): Stand => {
    const p = poles[i], [dx, dz] = [q[0] - p[0], q[2] - p[2]]; return [p[0], p[1], p[2], Math.atan2(dx, -dz) * DEGREES + 90, Math.hypot(dx, dz) / T.SPAN];
  }), ...upStreet.slice(0, -1));
  // cars, left where they stopped; what is left of the road's middle line; the few lights that are on
  const park = (car: Prop, ...xs: readonly number[]): void => props.stand(car, ...xs.map((x, i) => along(x, TOWN.front + 10.4, i % 2 ? 1.5 : -1, -.2)));
  park(T.SALOON, 58, -82, 214, -176); park(T.RED_CAR, 93, -140, 178, -230); park(T.VAN, -106, 136); park(T.WRECK, 16, -204, 242);
  props.stand(T.DASH, ...Array.from({ length: 27 }, (_, i) => i).filter(i => i % 7 !== 3).map(i => along(-117 + i * 9, TOWN.front + 6.4, 0, -.07)));
  const lit = [[-91.7, ROW, 11.2, 1], [251.3, ROW, 6.7, 1], [58, ROW, 7.8, .84], [132.4, ROW, 9.8, .62], [133.6, ROW, 9.8, .62], [-4.6, 167.9, 5.6, .62]] as const;
  props.stand(T.WARM, ...lit.map(([x, q, y, size]) => along(x, q - .02, 0, y, size)));
}

/** What stands on the hills and the headlands: houses, lights in houses nobody sees, scrub. */
function hillside(props: Props): void {
  const tenth = (v: number): number => Math.round(v * 10) / 10, at = (s: number, up: number, y: number, faces: number, size: number): Stand => {
    const p = slope(s, up); return [Math.round(p[0]), tenth(p[1] + y), Math.round(p[2]), Math.round(faces), tenth(size)];
  };
  const scattered = (n: number, seed: number, [low, high]: readonly [number, number], y: number, [small, large]: readonly [number, number]): Stand[] => Array.from({ length: n }, (_, i) => {
    const s = .1 + .8 * (i + chance(i * 3.3 + seed)) / n; return at(s, C.lerp(low, high, chance(i * 5.9 + seed)), y, (s - .5) * -150, C.lerp(small, large, chance(i * 1.7 + seed)));
  });
  props.stand(T.HILL_HOUSE, ...scattered(26, 1, [.14, .5], .6, [.9, 1.3]).filter(p => Math.abs(p[0]) < 340), ...[.075, .115, .16, .845, .9].map((s, i) => at(s, .93, .4, (s - .5) * -150 + 10 * i, 1.2)));
  props.stand(T.LIGHT, ...scattered(34, 5, [.14, .76], 3, [.8, 1.5])); props.stand(T.SCRUB, ...scattered(54, 9, [.16, .94], -.6, [.8, 1.9]));
  // (alone on the eastern headland, a house with a pointed tower and one light; on the western one a water tower)
  props.stand(T.BOARDING_HOUSE, [418, 22, -6, 284, 1.25]); props.stand(T.LIGHT, [414.6, 32.4, -9.5, 284, .8]); props.stand(T.PALM, [421, 26, 22, 284, 1.1], [424, 28, 34, 284, .9]);
  props.stand(T.TANK, [-428, 25, 6, 76, 3]);
}

/** What stands on the beaches and the promenades. A groyne stands on either seam (the line that the ink draws between the two sands is the foot of its boards), and a row of
 * barriers across either promenade: there the park ends. */
function shoreline(props: Props): void {
  const down = (x: number, q: number, faces: number, sunk = 0, size = 1): Stand => along(x, q, faces, bed(x, q) - sunk, size);
  props.stand(T.GROYNE, ...[-118.3, 118.3, -186, 178, -262, 246, 312].map(x => along(x, SHORE.wall, 0, sand(x, SHORE.wall))));
  props.stand(T.HUT, down(-150, 34, 12), down(152, 28, -14), down(-226, 30, 6), down(270, 34, -8)); props.stand(T.BOAT, down(-134, 14, -24, .3), down(214, 12, 28, .3, 1.15));
  props.stand(T.LAMP, ...[-1, 1].flatMap(k => series(129, 345, 9).map(x => along(x * k, SHORE.wall + 3.4)))); props.stand(T.CAT, along(-123, SHORE.wall + .3, 30, 1.05));
  props.stand(T.PIER, ...PARAPET.flatMap((list, k) => list.flatMap(ends => ends.map(x => along(k ? x : -x, SHORE.wall + .25)))));
  for (const k of [-1, 1]) props.stand(T.BARRIER, ...[74, 81.5, 89, 97, 104.5, 111.5].map((q, i): Stand => [k * (119.2 + .5 * (i % 2)), 0, q, Math.round(-90 * k + 8 * (chance(i + k) - .5)), 1]));
}

// ---- out at sea --------------------------------------------------------------------------------------------------------------
/** Land far off: a line along its crest from one end to the other ([x, height, z]), and how far its foot lies before it on the park's side. */
function headland(z: Zone, name: string, paint: string, crest: readonly V[], foot: number, seed: number): void {
  const n = crest.length, line = Array.from({ length: (n - 1) * 3 + 1 }, (_, i): V => {
    const k = Math.min(n - 2, Math.floor(i / 3)), t = i / 3 - k, bump = i % 3 ? (chance(i * 3.7 + seed) - .5) * 5 : 0;
    return [0, 1, 2].map(a => C.lerp(crest[k][a], crest[k + 1][a], t) + (a === 1 ? bump : 0)) as unknown as V;
  });
  z.put(name, paint, sewn([0, .38, 1].map(t => line.map(([x, y, q], i): V => {
    const l = Math.hypot(x, q) || 1, o = foot * (1 - t) * (.75 + .5 * chance(i * 1.3 + t * 9 + seed)); return [x - x / l * o, C.lerp(SEA - 1, y, t ** .7), q - q / l * o];
  }))), SEEN);
}
function horizon(z: Zone, props: Props): void {
  // (the side of the sun, the west-south-west, stays free)
  headland(z, 'North-western headland', 'far-blue', [[-830, -10, -120], [-770, 14, -170], [-700, 34, -240], [-630, 45, -300], [-560, 42, -336], [-480, 27, -362], [-420, 20, -380], [-366, 14, -394],
    [-330, 11, -402], [-312, -10, -406]], 44, 3);
  headland(z, 'North-eastern headland', 'far-blue', [[404, -10, -372], [430, 9, -366], [480, 22, -350], [540, 34, -322], [600, 38, -286], [660, 30, -236], [710, 14, -180], [750, -10, -120]], 44, 11);
  headland(z, 'Farther headland', 'far-haze', [[268, -10, -640], [310, 14, -632], [370, 26, -610], [440, 24, -580], [520, 40, -540], [600, 34, -480], [660, 12, -430], [690, -10, -400]], 50, 7);
  props.stand(T.LIGHTHOUSE, [-398, 14, -382, 140]);
  // the bank, and what lies on it: the far point left of the middle as one looks out from the start, clear of the burnt wheel
  const [x, q] = [-165, -188], round = (r: number, y: number): V[] => series(0, 1, 18).map((t): V => {
    const a = t * Math.PI * 2, w = 1 + .14 * Math.sin(a * 3 + 1) + .08 * Math.sin(a * 5); return [x + Math.cos(a) * r * 1.5 * w, y, q + Math.sin(a) * r * .62 * w];
  });
  z.put('Bank', 'sand', sewn([round(30, SEA + .3), round(12, SEA + 1.1), round(.5, SEA + 1.2)]), GROUND); z.put('Bank', 'wet-sand', sewn([round(46, SEA - 3), round(30, SEA + .3)]), GROUND);
  props.stand(T.SHIP, [x, SEA + 1, q, 176]);
}

export function town(plan: ParkPlan): void {
  const shore = plan.zone('Coast'), z = plan.zone('Town'), far = plan.zone('Horizon'), [onShore, inTown, atSea] = [new Props(), new Props(), new Props()];
  coast(shore); hills(shore); shoreline(onShore); onShore.build(shore);
  rows(z, inTown); hillside(inTown); inTown.build(z);
  horizon(far, atSea); atSea.build(far);
}
