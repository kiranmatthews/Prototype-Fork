import { looseBoards, nailedBoards } from '../../parkKit/boards';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { edgeOf, grown, limb } from '../../parkKit/field';
import * as P from '../../parkKit/parts';
import type { PutOptions, Stand, Zone } from '../../parkKit/plan';
import { ball, beam, block, cutout, disc, moved, ring, space, type Move } from '../../parkKit/shapes';
import { faced, ground, merge, mitred, pane, section, some, surface, tube, turned, type Rib, type Surface } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { CAROUSEL, DECK, FIELD, HEAD, HOLES, PIT, ROAD, SEA, STAGE, TRAIN, TRAPS, WALL, beach, bed, deckY, head } from './lines';
import { FELT, SEEN, type Prop } from './props/props';
import { ANCHOR, BENCH } from './props/pier';
import { SWAN } from './props/rides';
import { BOOMBOX, BROOM, BUOY, CRAB, CRAB_POTS, CRATES, DECKS, DRIFTWOOD, GULL, GULL_CROSS, PILE, PILE_BENT, PILE_CLUSTER, PILE_STUB, ROWBOAT, SOFA, TYRES, WEEDS } from './props/ruin';
import type { Site } from './site';
import { SEAM } from './town';
import { broken, dice } from './works';

// LOW TIDE: THE WORLD BELOW, between the sea wall and the water.
//
// Nobody was ever meant to see the pier from here. The kraken is a hull of planks that lies with its head in the sand; between its arms run the streets of the underworld, and at the end of each the sea is
// bright. Whatever the pier has lost in all those years has come down here, and the skaters use every piece of it. The best of it is what nobody shows you: in the sea wall, behind boards that say there is
// nothing behind them, a storm drain goes in, and comes out again where the evening sun lies on a bowl that somebody dug into the beach by hand.

type XZ = readonly [number, number];

// ---- THE SAND ----------------------------------------------------------------------------------------------------------------------
/** The landing stage: where its boards begin in the south and in the west. */
const DOCK = { south: 3, west: 4, east: 46 } as const;
/** The tide runs hard between the piles and has carried the sand away there: one rolls down from the open Slot into the pier's own hollow, and has headroom in it. */
const scour = (x: number, z: number): number => -1.35 * C.ramp(z, 63.4, 56.5) * C.ramp(Math.abs(x + 14), 66, 56) * C.clamp((z - 5) / 40, 0, 1) - .6 * C.ramp(Math.hypot(x + 56, z - 13), 21, 9) * C.ramp(z, 1, 8);
/** Where the beast's head lies on the beach: 1 under its brow, where its belly rests in the sand, 0 where one gets by. */
const brow = (x: number, z: number): number => C.ramp(Math.hypot(Math.max(0, Math.abs(x) - 2), (z - 48) * (z < 48 ? .73 : 1.04)), 17.5, 9.5);
/** THE GUT: the gully that the ebb has cut between its cheek and its arm, straight on to the landing stage. */
const GUT = C.spline([[19, 60], [19, 50], [20.4, 36], [21, 22], [20.6, 8]], { step: 2 });
const gut = (x: number, z: number): number => -.5 * C.ramp(C.reach(GUT, x, z).distance, 5.4, 2.2) * C.ramp(z, 60, 52) * C.ramp(z, 8, 16);
/** How far a place lies outside the landing stage. */
const offDock = (x: number, z: number): number => { const dx = Math.max(DOCK.west - x, x - DOCK.east), dz = z - DOCK.south; return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz); };
/** THE DIG: a bowl that somebody has dug into the beach and lined with ply, at the pier's south-western corner, where the evening sun comes in under the deck: a round pocket about a pile that nobody could
 * move, and a small one to come in by. Its lip, its floor, and that pile. */
const DIG = { field: grown([limb([[-74.8, 50.8]], 9.4), limb([[-62.6, 51.6]], 6.2)], 7), lip: -7.2, floor: -9.75, pile: [-73.2, 50.2] as XZ } as const;
const digLip = edgeOf(DIG.field, [-88, 37, -52, 65], { y: () => DIG.lip, knot: 1.8, most: 3.6, turn: 16 });
/** THE LOW WALK: boards along the edge of the tide, from the landing stage round to the western beach: a ramp up, four equal spans between the heads of old piles, a ramp down to the sand. It lies so high that one can
 * swim in under it from the sea. Its bends: where they are, and the way it goes on from each. */
const SPAN = 8.4, STEP = SPAN + 2.9, HIGH = -8.45, WALK_AT = ((): { at: Point; way: number }[] => { const ways = [283, 276, 262, 247, 233], out: { at: Point; way: number }[] = [{ at: [4.4, STAGE, -13], way: 283 }]; let [x, z] = [4.4, -13]; ways.forEach((way, i) => { const [dx, dz] = P.bearing(way), l = i ? STEP : 8.6; x += dx * l; z += dz * l; out.push({ at: [x, HIGH, z], way: ways[i + 1] ?? 226 }); }); const [dx, dz] = P.bearing(226); out.push({ at: [x + dx * 10.4, 0, z + dz * 10.4], way: 226 }); return out; })(), WALK = C.curve(WALK_AT.map(h => h.at));
/** Where the sea wall is a quarter-pipe: from so far west to so far east. */
const QUARTERS: readonly XZ[] = [[-84, -57], [-24.6, 1], [17, 82]];
/** WHAT THE TIDE LEFT STANDING: pools with a soft edge, that nobody minds riding through: how high the water stands in each, and where its edge runs. In the Gut, where the dolphins' tank has leaked for years, and in the runnels
 * that every ebb leaves along a beach. */
const POOLS: readonly { level: number; edge: Curve }[] = ([
  [-9.84, [[20.4, 34], [22.6, 30.6], [24, 25.6], [24.3, 19.8], [22.8, 15.6], [20, 14.4], [17.8, 16.4], [17, 21], [17.9, 26.4], [18.4, 31]]], [-9.93, [[-64.6, 7.4], [-60.4, 7], [-56.6, 4.6], [-51, 5], [-49, 8.6], [-45.2, 10.6], [-45, 15.4], [-48.6, 18], [-50.6, 22], [-56.4, 23.4], [-60, 20.8], [-64.8, 19.8], [-67.6, 14.6], [-65.6, 10.8]]],
  [-9.6, [[-36.4, 7.6], [-29, 5.2], [-20, 5.6], [-14.2, 8.4], [-19, 10.4], [-27.6, 9.4], [-34, 10.2]]], [-9.55, [[-109, 3], [-101, .8], [-92, 1], [-86.4, 3], [-91.6, 5], [-100, 4.4], [-107, 5.4]]], [-9.55, [[92, 1], [101, -.8], [110, .6], [114, 3.4], [107, 4], [98, 3.2]]],
] as [number, XZ[]][]).map(([level, knots]) => ({ level, edge: C.flow(knots, { closed: true, most: 3, turn: 14, y: level }) }));
/** The beach under the pier as it really lies. (`beach`, which the others' legs stand on, is what it is like out in the open.) */
export const sandAt = (x: number, z: number): number => {
  // (under a quarter it lies deeper than its foot: nothing of it shows through)
  if (z > WALL - 5.5 && QUARTERS.some(([a, b]) => x > a + .1 && x < b - .1)) return sandAt(x, WALL - 5.6) - .14 * (z - WALL + 5.6);
  // (along the water the swash has set it in low cusps: so the sea's own edge comes in lobes)
  const d = offDock(x, z), cusps = .2 * Math.sin(x * .43 + .8) * Math.sin(x * .13 + 2) * C.ramp(z, 3, -4) * C.ramp(z, -14, -9) * C.ramp(d, 2, 8), low = C.lerp(beach(x, z) + scour(x, z) + gut(x, z), -5.1, brow(x, z)) + cusps;
  const shore = C.lerp(low, STAGE - .02, (d > 0 ? C.ramp(d, 8, .3) : C.ramp(d, -3, -.2)) * C.ramp(z, -9, -2));
  if (x < -46 && z > 28) return C.lerp(shore, DIG.lip - .02, C.ramp(DIG.field(x, z), 7, 2.6));
  if (z < 38) for (const { level, edge } of POOLS) { const m = edge.points[0]; if (Math.hypot(x - m[0], z - m[2]) > 34) continue; const near = C.reach(edge, x, z).distance; if (C.inside(edge, x, z)) return level - .22 * C.ramp(near, 0, 1.9); if (near < 3.4) return C.lerp(shore, level, C.ramp(near, 3.4, 0)); }
  return shore;
};
/** A line as the swash draws it: lobe after lobe that ran up the beach, no two as broad or as long, and between them the cusps that point back to the sea. */
const swash = (route: Curve, reachOf: (p: Point) => number, seed: number, broad = 9.5): Curve => {
  const line = C.resample(route, 1.3), total = C.lengthOf(line), lobes: [number, number, number][] = []; for (let s = 0, i = 0; s < total; i++) { const l = broad * (.55 + .95 * dice(seed + i * 3.7)); lobes.push([s, l, .45 + .75 * dice(seed + i * 5.3)]); s += l; }
  return C.thinned(C.offset(line, (t, p) => { const s = t * total, [from, l, k] = lobes.filter(b => b[0] <= s + .01).pop()!; return reachOf(p) * k * Math.sin(Math.PI * C.clamp((s - from) / l, 0, 1)) ** .62; }, 'right'), .1);
};
/** How far the sand is wet: a line across the beach, with a tongue up the Gut. */
const TIDE = swash(C.spline([[-118, 8], [-101, 10], [-85, 7.4], [-75, 17], [-66, 25.6], [-54, 27], [-44, 22.6], [-37, 13.6], [-22, 12.4], [-6, 16.4], [6, 19.6], [12.4, 24], [14.8, 31], [15.6, 39], [16.4, 46.6], [18, 52], [20.4, 53.4], [22.6, 51], [23.8, 44.6], [25, 37], [26.6, 29], [29, 20], [37, 12.6], [50, 8.4], [66, 3], [82, 8], [100, 5.6], [118, 8]], { step: 1.3 }), ([x]) => x > 12 && x < 31 ? 1 : 1.8 * C.ramp(Math.abs(x), 118, 106), 5);

function sands(z: Zone): (x: number, z: number) => number {
  const last = (c: Curve): Point => c.points[c.points.length - 1], top = beach(0, WALL), south = C.curve([-118, -101, ...QUARTERS.flatMap(([a, b]) => [a - .2, a + .2, (a + b) / 2, b - .2, b + .2]), -48, -40, -32, 9, 93, 105, 118].sort((a, b) => a - b).map((x): Point => [x, x > -84 && x < 82 && QUARTERS.some(([a, b]) => x > a && x < b) ? sandAt(x, WALL) : top, WALL])), north = C.resample(C.curve([last(SEAM.west), last(SEAM.east)]), 14);
  const fine = (x: number, q: number): number => { const b = brow(x, q), d = offDock(x, q); return d < -4 || q < -11 ? 12 : q < -3 && x > -62 && x < 8 ? 6 : Math.abs(x + 12) > 76 ? 12 : b > .97 ? 9 : b > .03 || q > 55 && Math.abs(x) < 80 || C.reach(GUT, x, q).distance < 6.4 || Math.abs(DIG.field(x, q) - 5) < 3.4 || q < 9 && d < 8 ? 4 : 8; }, wet: Curve = { closed: true, points: [...TIDE.points, [118, 0, -60], [-118, 0, -60]] };
  // (along the landing stage the sand has corners of its own: it lies up against its boards)
  const quay = C.resample(C.curve([[DOCK.west - .15, STAGE - .02, -7], [DOCK.west - .15, STAGE - .02, DOCK.south + .15], [DOCK.east + .15, STAGE - .02, DOCK.south + .15], [DOCK.east + .15, STAGE - .02, -7]]), 5);
  // (and along the foot of each quarter, corner for corner: only behind that does it dip)
  const feet = QUARTERS.map(([a, b]) => C.lift(C.straight([a, 0, WALL - 5.6], [b, 0, WALL - 5.6], 11), (_, p) => sandAt(p[0], WALL - 5.6)));
  const s = ground(C.plot(SEAM.west, south, SEAM.east, north), [C.offset(digLip, 2.2, 'out')], { spacing: fine, finest: 4, relief: (x, q) => sandAt(x, q), lines: [C.lift(TIDE, (_, p) => sandAt(p[0], p[2])), quay, ...feet, ...POOLS.map(p => p.edge)] }), dry: number[] = [], damp: number[] = [];
  for (let k = 0; k < s.indices.length; k += 3) { const t = s.indices.slice(k, k + 3), mid = (a: number): number => t.reduce((v, i) => v + s.positions[i * 3 + a], 0) / 3; (C.inside(wet, mid(0), mid(2)) ? damp : dry).push(...t); }
  z.put('Beach', 'sand', some(s, dry)); z.put('Beach', 'wet-sand', some(s, damp));
  for (const { edge } of POOLS) z.ground('Standing water', 'water', C.raise(edge, .02), [], { spacing: 40, solid: false, shadow: false });
  const P3 = s.positions, cells = new Map<string, number[]>(); for (let k = 0; k < s.indices.length; k += 3) { const xs = [0, 1, 2].map(i => P3[s.indices[k + i] * 3]), zs = [0, 1, 2].map(i => P3[s.indices[k + i] * 3 + 2]); for (let a = Math.floor(Math.min(...xs) / 6); a <= Math.floor(Math.max(...xs) / 6); a++) for (let b = Math.floor(Math.min(...zs) / 6); b <= Math.floor(Math.max(...zs) / 6); b++) { const key = `${a},${b}`, list = cells.get(key); if (list) list.push(k); else cells.set(key, [k]); } }
  return (x, q) => { for (const k of cells.get(`${Math.floor(x / 6)},${Math.floor(q / 6)}`) ?? []) { const [a, b, c] = [0, 1, 2].map(i => s.indices[k + i] * 3), d = (P3[b + 2] - P3[c + 2]) * (P3[a] - P3[c]) + (P3[c] - P3[b]) * (P3[a + 2] - P3[c + 2]), u = ((P3[b + 2] - P3[c + 2]) * (x - P3[c]) + (P3[c] - P3[b]) * (q - P3[c + 2])) / d, v = ((P3[c + 2] - P3[a + 2]) * (x - P3[c]) + (P3[a] - P3[c]) * (q - P3[c + 2])) / d; if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) return u * P3[a + 1] + v * P3[b + 1] + (1 - u - v) * P3[c + 1]; } return sandAt(x, q); };
}

// ---- WALLS TO RIDE, in few rows: half the corners of the kit's own, and a board does not feel it --------------------------------------------------------------
interface WallOf { to: (p: Point) => number; foot: (p: Point, i: number) => number; steep?: (p: Point, i: number) => number; paint: string; /** Its strip under the lip: how deep, and its paint. */ band: readonly [number, string]; rows?: number; /** The paint of its two ends, down to `base`. */ ends?: string; base?: number; /** Another paint from this height down, and in how many of its rows. */ low?: readonly [y: number, paint: string, rows: number] }
/** Puts it down under a lip, on that side of it, and gives the line it meets its floor on. */
function ridden(z: Zone, name: string, lip: Curve, side: 'left' | 'right' | 'in', { to, foot, steep = () => 90, paint, band, rows = 7, ends, base = -8, low: under }: WallOf): Curve {
  const dirs = mitred(lip, side), at = C.distances(lip), n = lip.points.length, cuts = lip.points.map((p, i) => section(p[1] - to(p), foot(p, i), 0, steep(p, i))), low = lip.points.map(p => to(p) + .015);
  const place = (i: number, l: number): Point => { const p = lip.points[i], s = cuts[i]; if (l >= s.length - 1e-6) return p; const q = s.at(Math.max(0, l)), off = s.run - q.x; return [p[0] + dirs[i][0] * off, low[i] + q.y * (p[1] - low[i]) / (p[1] - low[i] + .015), p[2] + dirs[i][1] * off]; };
  const columns = lip.closed ? n + 1 : n, sheet = (from: (l: number, i: number) => number, down: (l: number, i: number) => number, count: number): Point[][] => Array.from({ length: columns }, (_, c) => { const i = c % n, l = cuts[i].length; return Array.from({ length: count + 1 }, (_, r) => place(i, C.lerp(from(l, i), down(l, i), r / count))); });
  // (how far up its curve a height is)
  const mark = lip.points.map((_, i) => { let a = 0, b = under ? cuts[i].length : 0; for (let k = 0; under && k < 20; k++) { const m = (a + b) / 2; if (place(i, m)[1] < under[0]) a = m; else b = m; } return a; }), wet = under?.[2] ?? 0;
  // (which way a sheet looks: into the bowl, away from the lip's own side)
  const upper = sheet(l => l, l => Math.max(0, l - band[0]), 1), lower = sheet(l => Math.max(0, l - band[0]), (_, i) => mark[i], rows - wet), a = lower[0][2], b = lower[1][2], c = lower[0][3], out = ((): 1 | -1 => { const m = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]); return m[0] * dirs[0][0] + m[2] * dirs[0][1] + m[1] >= 0 ? 1 : -1; })();
  const uv = (off: number) => (k: number, r: number): readonly [number, number] => [at[k] ?? at[at.length - 1], off - r * .9]; z.put(name, band[1], net(upper, out, uv(.5)), { vert: true }); z.put(name, paint, net(lower, out, uv(rows * .9)), { vert: true });
  if (under) { const foul = sheet((_, i) => mark[i], () => 0, wet); z.put(name, under[1], net(foul, out, uv(wet * .9)), { vert: true }); foul.forEach((col, i) => lower[i].push(...col.slice(1))); }
  if (ends) for (const i of [0, n - 1]) { const col = [...upper[i], ...lower[i].slice(1)], p = lip.points[i], q = lip.points[i ? n - 2 : 1], f = col[col.length - 1]; z.put(`${name}, ends`, ends, pane([...[...col].reverse(), [p[0], base, p[2]], [f[0], base, f[2]]], [p[0] - q[0], p[2] - q[2]])); }
  return { closed: lip.closed, points: lower.map(col => col[rows]).slice(0, n) };
}
/** Ways in and out of a wall: where it lies back, how broad, how steep it still is there, and the curve at its foot. */
const laidBack = (lip: Curve, mouths: readonly (readonly [at: XZ, width: number, steep: number, foot: number])[], foot: number): { foot: (p: Point, i: number) => number; steep: (p: Point, i: number) => number; copings: Curve[] } => {
  const at = C.distances(lip), total = at[at.length - 1], n = lip.points.length, open = mouths.map(([where, width, steep, own]) => ({ s: at[C.nearest(lip, where[0], where[1])], width, steep, own })), much = (i: number, m: typeof open[number]): number => { const d = Math.abs(at[i] - m.s); return C.ramp(Math.min(d, total - d), m.width / 2 + 3.4, m.width / 2); };
  const bare = lip.points.map((_, i) => open.some(m => much(i, m) > .12)), copings: Curve[] = [], first = Math.max(0, bare.indexOf(true)); let run: Point[] = []; for (let k = 0; k <= n; k++) { const i = (first + k) % n; if (bare[i]) { if (run.length > 2) copings.push(C.curve(run)); run = []; } else run.push(lip.points[i]); } if (run.length > 2) copings.push(C.curve(run));
  return { foot: (_, i) => open.reduce((v, m) => C.lerp(v, m.own, much(i, m)), foot), steep: (_, i) => open.reduce((v, m) => C.lerp(v, m.steep, much(i, m)), 90), copings };
};

// ---- THE SEA WALL: a quarter-pipe six and a half metres high under the open slot between town and pier ----------------------------------------------
/** Where the gangway to the midway lands on the wall. (hill.ts) */
const STREET: XZ = [38.15, 50.65];
const STEPS = { tread: 'tread', riser: 'riser', side: 'concrete-dark' } as const;
/** So high the sea has stood against it twice a day for sixty years: below that it is dark. */
const TIDEMARK = -5.1;
function seaWall(z: Zone): void {
  for (const [a, b] of QUARTERS) ridden(z, 'Sea wall', C.straight([a, 0, WALL], [b, 0, WALL], 11), 'left', { to: p => sandAt(p[0], WALL - 5.6), foot: () => 5.7, paint: 'poured', band: [.55, 'concrete-pale'], rows: 8, ends: 'concrete-dark', low: [TIDEMARK, 'concrete-dark', 4] });
  for (const [a, b] of [[-84, -57], [-24.6, 1], [17, STREET[0] - .3], [STREET[1] + .3, 82]] as const) z.coping(C.straight([a, 0, WALL], [b, 0, WALL], 11), 'left');
  // (where it is no quarter it is the plain old wall; between -57 and -41, and 1 and 17, the drain's mouths are in it)
  for (const [a, b] of [[-118, -84], [-41, -24.6], [93, 118]] as const) { z.face('Sea wall', 'seawall', C.straight([a, 0, WALL], [b, 0, WALL], 17), TIDEMARK, 'left'); z.face('Sea wall', 'concrete-dark', C.straight([a, TIDEMARK, WALL], [b, TIDEMARK, WALL], 17), beach(0, WALL) - .4, 'left'); }
  // two flights of steps down along it to the west, a long hubba on their outer side: whoever comes off it has the open beach before him
  z.repeat([[-27, 0, WALL - 1.5, 270], [-86.4, 0, WALL - 1.5, 270]], w => {
    const x = -27, s = P.stairs(w, 'Harbour steps', { at: [x, WALL - 1.5], top: 0, way: 270, width: 2.9, steps: 33, base: -7.2, paint: STEPS });
    w.box('Harbour steps', { top: 'concrete-pale', side: 'concrete-dark' }, [x + 1.2, WALL - 1.5], [2.4, 3], 0, -7.2); P.hubba(w, 'Harbour steps, hubba', { top: 'concrete-pale', side: 'concrete-dark' }, s, 1.95, { width: .9, base: -7.2, over: .55 });
  });
}

// ---- THE DRAIN: a storm drain that goes in under the promenade and comes out again further west; half way it is the old cistern the dolphins' water came from -----------------------
const DRAIN = { at: [-20.25, 41.75] as XZ, r: 40.7 } as const;
/** A place in it: `t` 0 at its eastern mouth, 1 at its western one; `off` metres from its middle line, outwards (south). Its ends lie in the face of the sea wall, however it meets that. */
const inDrain = (t: number, off: number, y: number): Point => { const r = DRAIN.r + off, a = Math.asin((WALL - DRAIN.at[1]) / r), q = C.lerp(a, Math.PI - a, t); return [DRAIN.at[0] + r * Math.cos(q), y, DRAIN.at[1] + r * Math.sin(q)]; };
/** How much of a hall it is: 0 in the pipe, 1 in the cistern. */
const hall = (t: number): number => C.ramp(t, .18, .4) * C.ramp(t, .82, .6);
const BANK = 4, ARCH = 8, RINGS = 20;
/** Its section: half the width of its floor, the floor's height, its banks (from the floor out and up), where its upright walls begin and end, and its roof. */
function cut(t: number): { floor: number; low: number; bank: [number, number][]; lip: number; top: number; roof: [number, number][] } {
  const b = hall(t), low = beach(0, WALL) - .75 * C.ramp(Math.min(t, 1 - t), 0, .17) - 1.9 * b, s = section(.9 + 1.8 * b, 2.6 + 1.2 * b, 0, 38), floor = 2.6 + 4.4 * b, lip = floor + s.run, top = -4.2;
  return { floor, low, bank: Array.from({ length: BANK + 1 }, (_, k): [number, number] => { const q = s.at(s.length * k / BANK); return [floor + q.x, low + q.y]; }), lip, top, roof: Array.from({ length: ARCH + 1 }, (_, k): [number, number] => { const q = Math.PI * k / ARCH; return [-Math.cos(q) * lip, top + Math.sin(q) * 2.95]; }) };
}
function drain(z: Zone): void {
  const N = RINGS, ts = Array.from({ length: N + 1 }, (_, i) => i / N), H = ts.map(cut), uv = (c: number, r: number): [number, number] => [c * 2.1, r];
  /** A sheet of it in the paint of the pipe, and in that of the cistern where it is one. */
  const sheet = (name: string, paints: readonly [string, string], rows: (t: number, i: number) => Point[], out: 1 | -1): void => { for (const [a, b, k] of [[0, 6, 0], [6, 14, 1], [14, N, 0]] as const) z.put(name, paints[k], net(ts.slice(a, b + 1).map((t, i) => rows(t, a + i)), out, uv)); };
  sheet('Drain', ['concrete-dark', 'basin'], (t, i) => [-1, 0, 1].map(k => inDrain(t, k * H[i].floor, H[i].low)), 1);
  for (const e of [-1, 1] as const) { sheet('Drain', ['concrete-dark', 'basin'], (t, i) => H[i].bank.map(([x, y]) => inDrain(t, e * x, y)), e); sheet('Drain walls', ['stone', 'basin-wall'], (t, i) => [H[i].bank[BANK][1], H[i].top].map(y => inDrain(t, e * H[i].lip, y)), e); }
  sheet('Drain roof', ['stone', 'plaster-green'], (t, i) => H[i].roof.map(([x, y]) => inDrain(t, x, y)), -1);
  // the columns that hold its roof up. (On two of them the old coaster stands: its legs come down that far)
  z.repeat(([[.357, 5.5], [.43, 3.4], [.64, 5.5], [.36, -5.5], [.5, -5.7], [.64, -5.5]] as const).map(([t, off]): Stand => { const p = inDrain(t, off, 0), c = cut(t); return [p[0], c.top + 2.95 * Math.sqrt(1 - (off / c.lip) ** 2) + .25, p[2], Math.round(70 * (t - .5))]; }), w => {
    const ring = (half: number, y: number): V[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * half, y, b * half]); w.put('Columns', 'plaster-green', skin([ring(.46, -8.4), ring(.46, -1.1), ring(.8, -.5), ring(.8, 0)], false)); w.put('Columns', 'basin-tile', skin([ring(.51, -8.4), ring(.51, -6.4)], false), SEEN);
  }, [0, 0, 0, 0]);
  // its two mouths in the sea wall, a ring of dressed stones round each
  for (const [t, a, b] of [[0, 1, 17], [1, -57, -41]] as const) {
    const h = cut(t), at = (off: number, y: number, more = 0): Point => { const p = inDrain(t, off, y); return [p[0], p[1], p[2] - more]; }, mouth = [...h.bank.map(([x, y]) => at(x, y)), ...[...h.roof].reverse().map(([x, y]) => at(x, y)), ...[...h.bank].reverse().map(([x, y]) => at(-x, y))], [first, second] = t ? [b, a] : [b, a], low = beach(0, WALL) - .5;
    const round = t ? [...mouth].reverse() : mouth, above = round.filter(p => p[1] > TIDEMARK), k0 = round.indexOf(above[0]), k1 = round.indexOf(above[above.length - 1]), jamb = (p: Point): Point => [p[0], TIDEMARK, p[2]];
    z.put('Sea wall', 'seawall', pane([[first, 0, WALL], [first, TIDEMARK, WALL], jamb(above[0]), ...above, jamb(above[above.length - 1]), [second, TIDEMARK, WALL], [second, 0, WALL]], [0, -1]));
    z.put('Sea wall', 'concrete-dark', all(pane([[first, TIDEMARK, WALL], [first, low, WALL], ...round.slice(0, k0), jamb(above[0])], [0, -1]), pane([[second, TIDEMARK, WALL], jamb(above[above.length - 1]), ...round.slice(k1 + 1), [second, low, WALL]], [0, -1])));
    const ring = (out: number, more: number): Point[] => [at(-h.lip, h.top - 1.4), ...h.roof.map(([x, y]) => at(x, y)), at(h.lip, h.top - 1.4)].map((p, i, all) => { const m = at(0, h.top), dx = p[0] - m[0], dy = i === 0 || i === all.length - 1 ? 0 : (p[1] - m[1]) * 1.5, l = Math.hypot(dx, dy); return [p[0] + dx / l * out, p[1] + dy / l * out, WALL - more]; });
    const [i0, i1, o1, o0] = [ring(0, 0), ring(0, .14), ring(.8, .14), ring(.8, 0)], rows = i0.map((_, i) => [i0[i], i1[i], o1[i], o0[i]]); for (let r = 0; r < 3; r++) z.put('Drain mouth', 'kerb', net(rows.map(q => [q[r], q[r + 1]]), t ? 1 : -1, uv), { solid: false });
  }
}

// ---- THE DIG ------------------------------------------------------------------------------------------------------------------
function dig(z: Zone): void {
  const ways = laidBack(digLip, [[[-58, 55.8], 6, 34, 4], [[-62, 45.2], 5, 34, 4], [[-84.2, 52.4], 6.5, 31, 4.4]], 2.3), foot = ridden(z, 'The Dig', digLip, 'in', { to: () => DIG.floor, foot: ways.foot, steep: ways.steep, paint: 'ply', band: [.5, 'deck-green'], rows: 6 });
  for (const c of ways.copings) z.coping(c, C.turning(digLip) > 0 ? 'right' : 'left');
  // (the pile nobody could move has a cone of ply about it, to carve round)
  const cone = z.wall('The Dig', 'ply', C.circle(...DIG.pile, .75, { y: DIG.lip - 1, pieces: 10 }), { down: 'out', to: DIG.floor + .015, steepest: 40, foot: 2.2, vert: true });
  z.ground('The Dig', 'ply', foot, [cone], { spacing: 5, vert: true }); z.ground('The Dig, rim', 'ply', C.offset(digLip, 2.2, 'out'), [digLip], { spacing: 6 });
}

// ---- THE WRECK: half a hull on the western beach, its open side to the park: its planks are a quarter-pipe against the sunset, its ribs stand up out of them ------------------------------
const HULL = C.spline([[-106.6, 58.6], [-107.9, 52], [-108.2, 45], [-107.4, 37.4], [-105, 30.4], [-101.2, 24.4]], { step: 3.1 });
const hullLip = C.lift(HULL, (t, p) => beach(p[0], p[2]) + 3.6 - 1.5 * Math.abs(t * 2 - 1.06) ** 3);
function wreck(z: Zone): void {
  const floor = (p: Point): number => beach(p[0] + 4, p[2]), line = hullLip, long = C.lengthOf(line), out = (s: number): XZ => { const a = C.pointAt(line, Math.max(0, s - .5)), b = C.pointAt(line, Math.min(long, s + .5)), l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [(b[2] - a[2]) / l, -(b[0] - a[0]) / l]; };
  ridden(z, 'The wreck', line, 'right', { to: floor, foot: p => (p[1] - floor(p)) * .92, paint: 'deck-grey-uv', band: [.5, 'red'], rows: 6, ends: 'timber-dark', base: -9 }); z.coping(line, 'right');
  const back = C.offset(line, .45, 'left'); z.ground('The wreck, rail', 'timber', { closed: true, points: [...line.points, ...[...back.points].reverse()] }, [], { spacing: 8 }); z.face('The wreck, back', 'timber-dark', back, -9, 'left'); for (const i of [0, line.points.length - 1]) { const p = line.points[i], q = back.points[i], o = line.points[i ? i - 1 : 1]; z.put('The wreck, back', 'timber-dark', pane([p, [p[0], -9, p[2]], [q[0], -9, q[2]], q], [p[0] - o[0], p[2] - o[2]])); }
  // (a rib: out from behind the planks, up, and in again over whoever hangs on the lip; no two are as long as each other. Nobody runs into them: they stand behind the lip)
  const ribs: Stand[] = []; for (let s = .8, i = 0; s < long; s += 2.05 + .5 * dice(i * 5 + 1), i++) { const p = C.pointAt(line, s), o = out(s), t = s / long, tall = .5 + .75 * Math.sin(Math.PI * C.clamp(t, .06, .94)) ** .7 * (.62 + .5 * dice(i * 3.7 + 4)); ribs.push([p[0] + o[0] * .3, p[1] - 1.5, p[2] + o[1] * .3, Math.round(Math.atan2(-o[0], o[1]) * 180 / Math.PI), Math.round(tall * 100) / 100]); }
  z.repeat(ribs, w => { const s = surface(), knots: readonly (readonly [number, number, number])[] = [[-.35, 0, .5], [-.75, 1.9, .46], [-.85, 3.7, .4], [-.45, 5.3, .32], [.25, 6.4, .1]]; for (let k = 1; k < knots.length; k++) { const [a, b] = [knots[k - 1], knots[k]]; merge(s, tapered([0, a[1], a[0]], [0, b[1], b[0]], a[2], b[2])); } w.put('Ribs', 'timber-dark', s, SEEN); }, [0, 0, 0, 180]);
  // her stem, and what is left of the planks between her ribs
  const s = surface(), stem = space([[-102, -9, 26], [-100.4, -5.8, 23], [-98.4, -2, 20.8], [-97, 1.6, 19.6]], 2.2).points; for (let i = 1; i < stem.length; i++) merge(s, tapered(stem[i - 1], stem[i], .95 - .1 * i, .85 - .1 * i)); z.put('Ribs', 'timber-dark', s, SEEN);
  for (const [from, to, up, k] of [[1.6, 9.4, 1.15, 0], [6.8, 16, 2.05, 1], [14.6, 26.6, 1.2, 2], [21, 29.6, 2.2, 3], [27.4, 34.6, 1.3, 4]] as const) { if (to > long) continue; const strake = surface(), pts: Point[] = []; for (let q = from; q <= to + .01; q += (to - from) / 2) { const p = C.pointAt(line, q), o = out(q); pts.push([p[0] + o[0] * (.98 + .12 * up), p[1] + up + .1 * dice(q + k), p[2] + o[1] * (.98 + .12 * up)]); } for (let i = 1; i < pts.length; i++) merge(strake, tapered(pts[i - 1], pts[i], .12, .12, i === 1 ? .5 : .62, i === 2 ? .22 : .62, true)); z.put('Strakes', k % 2 ? 'timber' : 'red', strake, SEEN); }
}
/** A squared timber from place to place that gets thinner (or broken off) on its way: its breadth at either end, and its height where that is another. */
function tapered(a: Point, b: Point, w0: number, w1: number, h0 = w0, h1 = w1, ends = false): Surface { const s = beam(a, b, 1, 1, ends), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, upright = Math.abs(d[1]) / Math.sqrt(l2) > .985, u = upright ? [1, 0, 0] : ((q: number): number[] => [-d[2] / q, 0, d[0] / q])(Math.hypot(d[0], d[2]));
  for (let i = 0; i < s.positions.length; i += 3) { const p = [0, 1, 2].map(k => s.positions[i + k]), t = [0, 1, 2].reduce((v, k) => v + (p[k] - a[k]) * d[k], 0) / l2, c = [0, 1, 2].map(k => a[k] + d[k] * t), o = p.map((v, k) => v - c[k]), across = o.reduce((v, n, k) => v + n * u[k], 0), w = C.lerp(w0, w1, t), h = C.lerp(h0, h1, t); for (let k = 0; k < 3; k++) s.positions[i + k] = c[k] + u[k] * across * w + (o[k] - u[k] * across) * h; } return s; }

// ---- THE ROAD BELOW ------------------------------------------------------------------------------------------------------------
const road = (() => { const all = C.lengthOf(ROAD), line = C.resample(C.part(C.lift(ROAD, () => 0), 2.6, all), 4), total = C.lengthOf(line); return C.lift(line, (t, p) => { const s = t * total; return Math.max(sandAt(p[0], p[2]) + .09 + .21 * C.ramp(s, 1, 9), STAGE + .03 - 9 * C.ramp(s, total - 11, total - 26)); }); })();
function roadBelow(z: Zone): void {
  const total = C.lengthOf(road), swell = (s: number, from: number, to: number): number => C.ramp(s, from, from + 11) * C.ramp(s, to, to - 11), left = (s: number): number => 1.5 * swell(s, 8, 46), right = (s: number): number => 1.2 * swell(s, 42, 68);
  // (a berm is the road's own edge curled up: from flat to forty degrees; its back is closed down to the sand)
  const berm = (h: number, e: 1 | -1): Rib[] => { const most = Math.acos(1 - Math.max(.02, h) / 6.4), N = 4; return Array.from({ length: N }, (_, k): Rib => { const a = most * (k + 1) / N; return [e * (3 + 6.4 * Math.sin(a)), 6.4 * (1 - Math.cos(a))]; }); };
  z.loft('Road below', ['new', ...Array(9).fill('ply'), 'new', 'new'], road, (t) => { const r = berm(right(t * total), 1), l = berm(left(t * total), -1); return [[r[3][0], -.5], ...[...r].reverse(), [3, 0], [-3, 0], ...l, [l[3][0], -.5]] as Rib[]; }, { crease: 24, capPaint: 'new' });
}

// ---- THE LANDING STAGE ----------------------------------------------------------------------------------------------------------
const stage = ((): Curve => { const low = { y: STAGE }; return C.plot([DOCK.west, STAGE, DOCK.south], [DOCK.east, STAGE, DOCK.south], [DOCK.east, STAGE, -34], ...broken([36, -47], [31, -61], { ...low, seed: 31 }), ...broken([28, -63], [8, -62], { ...low, seed: 32 }), [6, STAGE, -40]); })();
function landingStage(z: Zone): void {
  z.ground('Landing stage', 'deck', stage, [], { spacing: 7 }); z.face('Landing stage', 'timber-dark', stage, STAGE - .8, 'out');
}

// ---- THE LOW WALK -------------------------------------------------------------------------------------------------------------
function lowWalk(z: Zone): void {
  const heads = WALK_AT.slice(1, -1), last = WALK_AT[WALK_AT.length - 1].at;
  // (its spans fall behind whoever comes over them; the water under them is knee-deep)
  z.repeat(heads.slice(0, -1).map(({ at: [x, y, q], way }): Stand => { const [dx, dz] = P.bearing(way); return [x + dx * STEP / 2, y, q + dz * STEP / 2, way]; }), w => w.wreck('Low walk, loose', { does: 'gives', hold: .55, back: 20 }, v => looseBoards(v, 'Low walk, loose', C.straight([0, 0, SPAN / 2], [0, 0, -SPAN / 2], SPAN), 4.2, { seed: 11, wide: .86, gap: .1, crooked: 1.4, beams: .7 })), [0, 0, 0, 0]);
  z.repeat(heads.map(({ at: [x, y, q], way }, i): Stand => [x, y, q, way + 11 * i]), w => { w.block('Low walk', { top: 'deck', side: 'timber-dark' }, C.circle(0, 0, 2.5, { pieces: 9 }), -.55); w.put('Low walk, piles', 'pile', all(...[[-1.5, .4], [1.4, -.6]].map(([x, q]) => tube(C.curve([[x, -.5, q], [x * 1.08, -4.6, q]]), .3, 6))), SEEN); }, [0, 0, 0, 0]);
  // (its two ends are sound: up from the stage, down to the sand; each is level until it is clear of the round head it lies on)
  const from = WALK_AT[0], first = heads[0].at, d0 = P.bearing(from.way), end = heads[heads.length - 1].at, d1 = P.bearing(226), foot = sandAt(last[0], last[2]);
  P.strip(z, 'Low walk', 'deck', C.curve([[from.at[0] - d0[0] * 2.4, STAGE + .02, from.at[2] - d0[1] * 2.4], [from.at[0] + d0[0] * .4, STAGE + .06, from.at[2] + d0[1] * .4], [first[0] - d0[0] * 2.6, HIGH + .02, first[2] - d0[1] * 2.6], [first[0] - d0[0] * 1.3, HIGH + .02, first[2] - d0[1] * 1.3]]), 4.2, { thick: .34, side: 'timber-dark' });
  P.strip(z, 'Low walk', 'deck', C.curve([[end[0] + d1[0] * 1.3, HIGH + .02, end[2] + d1[1] * 1.3], [end[0] + d1[0] * 2.6, HIGH + .02, end[2] + d1[1] * 2.6], [last[0], foot + .02, last[2]], [last[0] + d1[0] * 1.4, foot - .16, last[2] + d1[1] * 1.4]]), 4.2, { thick: .34, side: 'timber-dark' });
}

// ---- THE FOREST OF PILES ---------------------------------------------------------------------------------------------------------
/** The ways through it, each with the room it needs on either side. */
const WAYS: readonly (readonly [Curve, number])[] = [
  [C.curve([[19, 0, 64], [19, 0, 50], [20.6, 0, 34], [21, 0, 20], [20.4, 0, -10], [20.4, 0, -64]]), 4.2], [ROAD, 6.2], [TRAIN, 3], [WALK, 3.4],
  [C.spline([[-46.5, .4], [-49, 9], [-51, 20], [-55, 32], [-60, 41], [-62, 47]], { step: 2 }), 4], [C.spline([[-49, 70], [-54.6, 64.4], [-58.4, 56]], { step: 2 }), 5],
  [C.curve([[21, 0, 2], [22.4, 0, -10], [24.4, 0, -22], [25, 0, -30], [25, 0, -37], [27, 0, -46]]), 3.6], [C.spline([[-19, 66], [-19, 50], [-22.6, 40], [-25.6, 28], [-24, 14], [-14, 4], [4, 0]], { step: 2 }), 3.8], [C.straight([-84, 0, 64.6], [80, 0, 64.6]), 3], [C.curve([[14.7, 0, -40], [15, 0, -64]]), 5], [C.curve([[CAROUSEL.at[0], 0, CAROUSEL.at[1]], [CAROUSEL.at[0] + 1, 0, CAROUSEL.at[1]]]), 8.4], [C.curve([[39.4, 0, -2], [39, 0, -20], [30, 0, -40], [28, 0, -62]]), 4],
];
/** A pile as it stands under the pier's head, where one only sees it against the light: its shaft, thin at the waist, and the crust the tides have left on it. */
const PILE_BEYOND: Prop = z => { z.put('Pile', 'pile', turned(0, 0, [[.46, -8.4], [.38, -6.4], [.43, 0]], { sides: 6 }), SEEN); z.put('Pile', 'barnacle', turned(0, 0, [[.66, -11.2], [.68, -8.6], [.44, -7.7]], { sides: 6 }), SEEN); z.put('Pile, felt', 'timber', moved(block([.7, 11.1, .7]), { at: [0, -11.2, 0] }), FELT); };
function piles(site: Site): void {
  const clear = (x: number, z: number): boolean => WAYS.every(([way, room]) => C.reach(way, x, z).distance > room) && [...HOLES, ...TRAPS].every(h => !C.inside(h, x, z) && C.reach(h, x, z).distance > 1.2) && DIG.field(x, z) > 2.8, stands: [number, number][] = [], up: Stand[] = [], bent: Stand[] = [];
  const put = (x: number, z: number, top: number): void => { if (stands.some(([a, b]) => Math.hypot(a - x, b - z) < 5.4)) return; stands.push([x, z]); const n = x * 3.1 + z * 7.7; (dice(n + 5) < .07 ? bent : up).push([Math.round(x * 10) / 10, top, Math.round(z * 10) / 10, Math.round(dice(n) * 360), Math.round((.94 + .16 * dice(n + 1)) * 100) / 100]); };
  for (let q = 59; q >= -52; q -= 8.8) for (let x = -77; x <= 56; x += 8.6) { const f = FIELD(x, q); if (!C.inside(DECK, x, q) || !C.inside(DECK, x, q - 1.4) || f > -4.1 && f < 1.5 || brow(x, q) > .05 || !clear(x, q)) continue; put(x, q, (f < 0 ? bed(x, q) - .4 : deckY(x, q) - 1.02)); }
  site.props.stand(PILE, ...up); site.props.stand(PILE_BENT, ...bent);
  // (under the pier's head, and what is left of the pier in the Bite)
  const far: Stand[] = []; for (let x = -56; x <= 48; x += 9.4) for (let q = -80; q >= -118; q -= 9) if (C.inside(HEAD, x, q) && C.inside(HEAD, x, q + 2) && C.reach(PIT, x, q).distance > 1.4 && !C.inside(PIT, x, q)) far.push([x, head(x, q) - .7, q, Math.round(dice(x * 2 + q) * 360)]); site.props.stand(PILE_BEYOND, ...far);
  const stubs: Stand[] = [], clusters: Stand[] = []; for (let x = -74; x <= 58; x += 9.5) for (const q of [-58, -67]) { const n = x * 1.7 + q; if (C.inside(HEAD, x, q) || Math.abs(x - 17) < 15 || Math.abs(x) < 9 || dice(n) < .35) continue; (dice(n + 3) < .25 ? clusters : stubs).push([x + dice(n + 1) * 2, SEA, q + dice(n + 2) * 3, Math.round(dice(n + 4) * 360), Math.round((.7 + dice(n + 5) * .4) * 100) / 100]); }
  site.props.stand(PILE_STUB, ...stubs); site.props.stand(PILE_CLUSTER, ...clusters);
}

function slipway(z: Zone): void {
  P.strip(z, 'Slipway', 'concrete', C.straight([87.5, beach(87, WALL) + .05, WALL - 1], [87.5, .02, 104], 5), 11, { thick: .6, side: 'concrete-dark' }); // (out of the world below on foot or with a push: eleven degrees)
}

// ---- a small toolbox --------------------------------------------------------------------------------------------------------------
type V = readonly [number, number, number];
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const all = (...list: readonly Surface[]): Surface => list.reduce(merge, surface());
/** A limb through places in space, so thick at each: few sides, open where it runs into something. */
const limbOf = (places: readonly V[], thick: number | readonly number[], sides = 4, caps = true): Surface => tube(C.curve(places.map(p => [p[0], p[1], p[2]] as Point)), (_t, _p, i) => typeof thick === 'number' ? thick : thick[i], sides, caps);
/** A flat many-cornered piece that looks one way. */
const plate = (corners: readonly V[], way: V): Surface => { const s = surface(); for (const c of corners) { s.positions.push(...c); s.normals.push(...way); s.uvs.push(0, 0); } for (let i = 1; i + 1 < corners.length; i++) s.indices.push(0, i, i + 1); return faced(s); };
/** A thing turned on a wheel about an upright axis: its rings, [radius, height], open below. */
const lathe = (at: V, rings: readonly (readonly [number, number])[], sides: number, turn = 0): Surface => moved(turned(0, 0, rings, { sides, crease: 40 }), { turn: [0, turn, 0], at });

/** LETTERS AS SOMEBODY SPRAYS THEM on a sheet or a board: a few strokes each. (Those of `letters.ts` are a sign maker's, and cost ten times as much.) */
const HAND: Readonly<Record<string, readonly (readonly XZ[])[]>> = {
  A: [[[0, 0], [.32, 1], [.64, 0]], [[.14, .36], [.5, .36]]], B: [[[0, 0], [0, 1], [.42, .92], [.46, .62], [.06, .52], [.56, .4], [.5, .06], [0, 0]]], C: [[[.6, .84], [.3, 1], [.02, .6], [.1, .14], [.36, 0], [.62, .16]]], D: [[[0, 0], [0, 1], [.4, .88], [.6, .5], [.4, .08], [0, 0]]],
  E: [[[.52, 1], [0, .96], [0, 0], [.54, .02]], [[0, .5], [.42, .52]]], F: [[[.52, 1], [0, .96], [0, 0]], [[0, .52], [.42, .54]]], G: [[[.6, .86], [.3, 1], [.02, .6], [.1, .12], [.4, 0], [.62, .2], [.6, .46], [.34, .44]]], H: [[[0, 0], [0, 1]], [[.56, 1], [.56, 0]], [[0, .48], [.56, .54]]], I: [[[.04, 0], [.06, 1]]],
  K: [[[0, 0], [0, 1]], [[.54, 1], [.04, .46], [.58, 0]]], L: [[[0, 1], [0, .02], [.5, 0]]], N: [[[0, 0], [.02, 1], [.54, .04], [.56, 1]]], O: [[[.32, 1], [.02, .68], [.06, .2], [.34, 0], [.62, .26], [.6, .74], [.32, 1]]], P: [[[0, 0], [0, 1], [.46, .9], [.5, .6], [.02, .48]]], R: [[[0, 0], [0, 1], [.46, .9], [.48, .62], [.04, .5], [.56, 0]]],
  S: [[[.54, .88], [.26, 1], [.02, .78], [.5, .3], [.3, 0], [.02, .12]]], T: [[[0, .96], [.6, 1]], [[.3, .98], [.3, 0]]], U: [[[0, 1], [.04, .2], [.3, 0], [.54, .2], [.56, 1]]], V: [[[0, 1], [.28, 0], [.58, 1]]], X: [[[0, 0], [.56, 1]], [[0, 1], [.58, 0]]], Y: [[[0, 1], [.28, .5], [.58, 1]], [[.28, .5], [.26, 0]]], M: [[[0, 0], [.06, 1], [.34, .4], [.62, 1], [.68, 0]]], 1: [[[.02, .76], [.24, 1], [.24, 0]]], 2: [[[.04, .8], [.28, 1], [.5, .76], [.02, 0], [.54, .02]]], 3: [[[.06, .9], [.32, 1], [.46, .78], [.2, .54], [.5, .3], [.3, 0], [.02, .12]]], 4: [[[.4, 0], [.42, 1], [.02, .34], [.58, .34]]], 5: [[[.5, 1], [.08, .98], [.04, .56], [.46, .56], [.52, .2], [.26, 0], [0, .1]]],
  8: [[[.28, .54], [.04, .78], [.28, 1], [.5, .78], [.28, .54], [.02, .24], [.28, 0], [.54, .24], [.28, .54]]], 9: [[[.5, .7], [.26, .5], [.02, .74], [.24, 1], [.5, .76], [.44, 0]]], '.': [[[.02, .02], [.12, .02]]], "'": [[[.06, 1], [.04, .72]]],
};
/** One line of it: from its lower left corner along `across`, `up` high; `size` is how tall a letter is. It looks the way across x up does. */
function scrawl(z: Zone, name: string, paint: string, text: string, from: V, across: V, size: number, up: V = [0, 1, 0], thick = .14, bend?: (along: number, high: number) => { at: V; way: V }, piece = size < 1.5 ? 9 : 1.1 / size): void {
  const s = surface(), flat = unit(cross(across, up)); let x = 0; // (`bend`: on a wall that is not flat: where a place of the writing lies on it, and which way it looks there)
  [...text].forEach((c, n) => {
    const own = HAND[c]; if (!own) { x += .36; return; } const lean = (dice(n * 3.3 + x) - .5) * .16, drop = (dice(n * 5.1 + 2) - .5) * .12, wide = Math.max(...own.flat().map(p => p[0]));
    for (const line of own) { const put = (piece > 8 ? line : line.flatMap((p, i): XZ[] => { if (!i) return [p]; const o = line[i - 1], n = Math.ceil(Math.hypot(p[0] - o[0], p[1] - o[1]) / piece); return Array.from({ length: n }, (_, k): XZ => [C.lerp(o[0], p[0], (k + 1) / n), C.lerp(o[1], p[1], (k + 1) / n)]); })).map(([a, b]) => [(x + a + b * lean) * size, (b + drop + a * lean * .6) * size] as const), p = put.map(([u, v]): V => bend ? bend(u, v).at : add(add(from, across, u), up, v)), first = s.positions.length / 3;
      p.forEach((q, i) => { const way = bend ? bend(...put[i]).way : flat, d = unit(add(p[Math.min(p.length - 1, i + 1)], p[Math.max(0, i - 1)], -1)), m = cross(way, d); for (const e of [-1, 1]) { s.positions.push(...add(q, m, e * thick * size / 2)); s.normals.push(...way); s.uvs.push(0, 0); } if (i) s.indices.push(first + i * 2 - 2, first + i * 2 - 1, first + i * 2, first + i * 2 - 1, first + i * 2 + 1, first + i * 2); }); }
    x += wide + .24;
  });
  z.put(name, paint, faced(s), { solid: false, shadow: false });
}
/** How wide such a line is. */
const wide = (text: string, size: number): number => [...text].reduce((x, c) => x + (HAND[c] ? Math.max(...HAND[c].flat().map(p => p[0])) + .24 : .36), -.24) * size;

// ---- WHAT BREAKS AND WHAT IS FUNNY -------------------------------------------------------------------------------------------------
/** A place on a quarter of the sea wall: `along` metres west of `from`, and `high` metres up its curve from `foot` metres over its foot; and which way the wall looks there. (The wall is laid in few rows: between two of them it
 * stands three centimetres before its curve, so what is painted on it lies `over` that.) */
type OnWall = (along: number, high: number) => { at: V; way: V };
const onWall = (from: number, foot: number, over = .065): OnWall => (along, high) => { const x = from - along, low = sandAt(x, WALL - 5.6), s = section(-low, 5.7, 0, 90), q = s.at(foot + high), e = s.at(foot + high + .1), way = unit([0, e.x - q.x, q.y - e.y]); return { at: add([x, low + q.y, WALL - s.run + q.x], way, over), way }; };
/** A band painted on it from place to place, so broad to either side. */
function streak(into: Surface, on: OnWall, path: readonly XZ[], half: (i: number) => number): void {
  path.forEach(([u, h], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = half(i), f = into.positions.length / 3; for (const e of [-1, 1]) { const { at, way } = on(u - (b[1] - a[1]) / l * w * e, h + (b[0] - a[0]) / l * w * e); into.positions.push(...at); into.normals.push(...way); into.uvs.push(0, 0); } if (i) into.indices.push(f - 2, f - 1, f, f - 1, f + 1, f); });
}
/** THE WRITING ON THE SEA WALL: what the council had painted there in letters two metres high, right under the edge that everybody drops in from, and what the skaters say to it; a gauge for the tide, and what else they
 * measure by it; the marks of their wheels; and the weed that hangs from the line the sea comes up to. */
function notices(z: Zone): void {
  const flat = { solid: false, shadow: false } as const;
  scrawl(z, 'No diving', 'door-white', 'NO DIVING', [0, 0, 0], [-1, 0, 0], 2.1, [0, 1, 0], .16, onWall(66.4, 5.5)); scrawl(z, 'No diving', 'spray-red', 'OK', [0, 0, 0], [-1, 0, 0], 1.45, [0, 1, 0], .13, onWall(57.4, 3.3));
  scrawl(z, 'No dogs', 'door-white', 'NO DOGS', [0, 0, 0], [-1, 0, 0], 2.1, [0, 1, 0], .16, onWall(35.8, 5.7)); scrawl(z, 'No dogs', 'spray-red', 'THANKS', [0, 0, 0], [-1, 0, 0], 1.3, [0, 1, 0], .13, onWall(30.4, 3.9));
  // whoever falls through something lands down here, and no stairs are in sight: so somebody has sprayed on the wall where they are, once towards the Well and once towards the harbour's steps
  const again = surface(); for (const [from, tail, tip] of [[47.4, -.9, -5], [-13, 4, 8.1]] as const) {
    const on = onWall(from, 3.2), back = tip - Math.sign(tip) * 1.35; scrawl(z, 'Up again', 'spray-white', 'UP', [0, 0, 0], [-1, 0, 0], 1.95, [0, 1, 0], .19, on);
    streak(again, on, [[tail, .95], [(tail + tip) / 2, 1.02], [tip, .95]], () => .18); for (const h of [2.05, -.15]) streak(again, on, [[back, h], [tip, .95]], () => .18); }
  z.put('Up again', 'spray-white', faced(again), flat);
  // the gauge: a white staff with black teeth, a number at every other metre
  const G = -3.4, staff = surface(), teeth = surface(), ups = [.9, 2, 3, 4, 5, 6, 7, 8, 9.1]; streak(staff, onWall(G, 0, .06), ups.map(h => [0, h]), () => .5); for (let h = 1; h < 9; h++) streak(teeth, onWall(G, 0, .085), [[h % 2 ? -.25 : .25, h], [h % 2 ? -.25 : .25, h + .5]], () => .25);
  z.put('Tide gauge', 'door-white', faced(staff), flat); z.put('Tide gauge', 'dark', faced(teeth), flat); [2, 4, 6].forEach((h, i) => scrawl(z, 'Tide gauge', 'door-white', String(h / 2 + i), [0, 0, 0], [-1, 0, 0], .9, [0, 1, 0], .17, onWall(G - .8, h), .5));
  const line = (paint: string, h: number, who: string, long: number): void => { const s = surface(); streak(s, onWall(G, 0), [[.7, h], [long * .5, h + .08], [long, h - .05]], i => .09 - .03 * i); z.put('Who was how high', paint, faced(s), flat); scrawl(z, 'Who was how high', paint, who, [0, 0, 0], [-1, 0, 0], .95, [0, 1, 0], .16, onWall(G - 1.9, h + .22), .5); }; line('spray-black', 4.9, 'ME', 3.6); line('spray-red', 7.3, 'GRAN', 5.4);
  // what their wheels have left where they turn: black, under the coping, a few over each other, and here and there a long one that goes along
  const marks = surface(); for (const [x, n] of [[21.4, 4], [-9, 5], [-19, 2], [56, 3], [73, 3], [-68, 3]] as const) for (let i = 0; i < n; i++) { const k = x * 3 + i * 7.3, long = (i ? 1.7 : 3.4) + 1.6 * dice(k), rise = (dice(k + 1) - .35) * (i ? 1.6 : .5), u = (dice(k + 2) - .5) * 5, h = 7 + 1.7 * dice(k + 3); for (const e of i ? [0] : [-.12, .12]) streak(marks, onWall(x, 0, .07), [0, .5, 1].map((t): XZ => [u + long * t, h + rise * t * (1.15 - .15 * t) + e]), j => [.012, .065, .012][j]); } z.put('Wheel marks', 'timber-dark', faced(marks), flat);
  // (the weed is one ragged curtain wherever it hangs: strand beside strand, a few of them long)
  const rags = surface(), hang = (x0: number, x1: number, on: (x: number, down: number) => { at: V; way: V }): void => { const put = (x: number, down: number): number => { const { at, way } = on(x, down); rags.positions.push(...at); rags.normals.push(...way); rags.uvs.push(0, 0); return rags.positions.length / 3 - 1; }; let top = put(x0, 0); for (let x = x0, i = 0; x < x1; i++) { const w = .17 + .3 * dice(i * 3 + x0), next = put(x + w, -.05 * dice(i + x0)), low = put(x + w * (.2 + .6 * dice(i * 5 + x0)) + .12, .12 + 1.9 * dice(i * 7.7 + x0) ** 3.2 * Math.sin(Math.PI * C.clamp((x - x0) / (x1 - x0), .1, .9))); rags.indices.push(top, next, low); top = next; x += w; } };
  const curved = (x: number, down: number): { at: V; way: V } => { const low = sandAt(x, WALL - 5.6), up = 5.7 * Math.acos(1 - (TIDEMARK - low) / 5.7); return onWall(x, 0, .08)(0, up - down); }, plain = (x: number, down: number): { at: V; way: V } => ({ at: [x, TIDEMARK - down, WALL - .05], way: [0, 0, -1] });
  for (const [a, b] of [[-82, -78.6], [-62.4, -58], [-23.6, -19], [-1.8, .7], [17.4, 22], [36.6, 40.4], [69, 73], [78, 81]] as const) hang(a, b, curved); hang(-40.6, -37.6, plain); hang(13.4, 16.8, plain); z.put('Weed on the wall', 'weed-dark', faced(rags), flat);
}
/** LOCALS ONLY, as the real ones wrote it under theirs: right across the road, for whoever comes in from the Well. */
function localsOnly(z: Zone): void {
  const at = C.distances(road); for (const [text, size, from, long] of [['ONLY', 1.6, 27.6, 6.4], ['LOCALS', 1.2, 35.6, 7.6]] as const) { const half = wide(text, size) / 2; scrawl(z, 'Locals only', 'spray-black', text, [0, 0, 0], [1, 0, 0], size, [0, 1, 0], .2, (u, v) => { const s = from + v / size * long, p = C.pointAt(road, s, at), a = C.pointAt(road, s - .6, at), b = C.pointAt(road, s + .6, at), l = Math.hypot(b[0] - a[0], b[2] - a[2]), o = u - half; return { at: [p[0] - (b[2] - a[2]) / l * o, p[1] + .05, p[2] + (b[0] - a[0]) / l * o], way: [0, 1, 0] }; }, .4); }
}
/** THE HOARDINGS before the drain: whoever is slower than a run finds a wall, and the gap beside it. Each has a notice of its own. */
function hoardings(z: Zone): void {
  const y = beach(0, WALL), q = WALL - .34, places = [[6.95, ['NOTHING', 'IN HERE']], [-48.65, ['NOTHING', 'HERE EITHER']]] as const;
  z.repeat(places.map(([x]): Stand => [x, y, q, 180]), w => w.wreck('Hoarding', { does: 'smashes', speed: 6, back: 18 }, v => nailedBoards(v, 'Hoarding', [3.95, .1, 0], [-3.95, .1, 0], 4.5, { seed: 3, crossed: true, wide: .66, gap: .24 })), [0, 0, 0, 180]);
  for (const [i, [x, lines]] of places.entries()) z.wreck(`Notice ${i + 1}`, { does: 'smashes', speed: 6, back: 18 }, w => {
    const m = x + .2, h = .95 * lines.length + .5, long = Math.max(...lines.map(l => wide(l, .74))) / 2 + .35, a = y + 3.9, c = (k: number): V[] => [[m + long, a, k], [m - long, a - .16, k], [m - long + .1, a - h - .1, k], [m + long - .06, a - h, k]];
    // (the lowest plank goes with it: who runs into the boards anywhere meets that, and both burst at once. What hangs over his board alone he never meets)
    w.put('Notice', 'timber-pale', beam([x - 3.95, y + .3, q - .16], [x + 3.95, y + .22, q - .16], .1, .52), SEEN);
    w.put('Notice', 'sheet', all(plate(c(q - .5), [0, 0, -1]), plate(c(q - .49), [0, 0, 1])), SEEN); lines.forEach((l, k) => scrawl(w, 'Notice', 'spray-black', l, [m + wide(l, .74) / 2, a - .98 - k * .95, q - .53], [-1, 0, 0], .74));
  });
}

/** THE SANDCASTLE: somebody has built the Castle of Fear in sand, with its bad temper, right in the way. One rides through it. (Whoever built it builds it again.) It looks south. */
export function sandcastle(z: Zone, [x, y, q]: V): void {
  z.wreck('Sandcastle', { does: 'smashes', speed: 5, back: 16 }, w => {
    const at = (a: number, h: number, b: number): V => [x + a, y + h, q + b], put = (paint: string, ...s: readonly Surface[]): void => w.put('Sandcastle', paint, all(...s));
    put('sand', lathe(at(0, -.1, 0), [[2.9, 0], [2.5, .55], [0, .62]], 8, 9), moved(block([2.5, 1.35, 1.3], { taper: [.94, .9] }), { at: [x, y + .5, q + .1] }), lathe(at(-1.35, .4, .25), [[.82, 0], [.66, 1.7], [.8, 1.74], [.78, 2.04], [0, 2.04]], 7), lathe(at(1.3, .4, .2), [[.7, 0], [.56, 1.25], [.68, 1.3], [.66, 1.54], [0, 1.54]], 7), lathe(at(.35, 1.7, -.35), [[.5, 0], [.36, 1.15], [.5, 1.2], [0, 2.1]], 6));
    for (const [cx, h, r, n] of [[-1.35, 2.42, .6, 4], [1.3, 1.92, .5, 3]] as const) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .4; put('sand', moved(block([.3, .3, .3]), { turn: [0, -a * 57.3, 0], at: [x + cx + Math.cos(a) * r, y + h, q + .25 + Math.sin(a) * r] })); }
    // (its face: two shells for eyes, driftwood for brows, and a mouth with teeth of broken plates)
    const f = q + .1 + .66; for (const e of [-1, 1]) { put('bone', disc([x + e * .55, y + 1.45, f - .03], [e * .1, .1, 1], .27, .08, 7)); put('night', disc([x + e * .52 + .05, y + 1.41, f + .05], [0, 0, 1], .1, .04, 5, false)); put('timber-pale', beam([x + e * .16, y + 1.6, f + .1], [x + e * .92, y + 1.94, f + .02], .12, .14)); }
    put('night', plate([[x - .62, y + .62, f + .05], [x + .62, y + .62, f + .05], [x + .56, y + 1.06, f + .03], [x, y + 1.16, f + .03], [x - .56, y + 1.06, f + .03]], [0, .06, 1])); for (let i = -2; i <= 2; i++) put('bone', plate([[x + i * .24 - .1, y + 1.08, f + .08], [x + i * .24 + .1, y + 1.08, f + .08], [x + i * .24 + .02, y + .78, f + .09]], [0, 0, 1]));
    put('timber-pale', limbOf([at(.35, 3.6, -.35), at(.42, 5, -.4)], .035, 3)); w.put('Sandcastle', 'spray-red', all(...[1, -1].map(k => plate([at(.41, 4.95, -.4), at(.4, 4.45, -.4), at(1.2, 4.62, -.32)], [0, 0, k]))), SEEN);
  });
  // (the builder has left his bucket: he means to come back)
  z.put('Bucket', 'door-red', lathe([x + 3.3, y - .05, q + 1.5], [[.26, 0], [.36, .56], [.3, .56], [.24, .1], [0, .1]], 7), SEEN);
}

/** A skin over rings of corners, each listed the same way round: it faces out, its two ends closed. */
function skin(rings: readonly (readonly V[])[], ends = true): Surface {
  const s = surface(), n = rings[0].length, mid = (r: readonly V[]): V => r.reduce((v, p) => add(v, p, 1 / n), [0, 0, 0] as V);
  rings.forEach(r => { const m = mid(r); for (const p of r) { s.positions.push(...p); s.normals.push(...unit(add(p, m, -1))); s.uvs.push(0, 0); } });
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) { const a = (i - 1) * n + k, b = (i - 1) * n + (k + 1) % n, c = i * n + k, d = i * n + (k + 1) % n; s.indices.push(a, b, d, a, d, c); }
  faced(s); if (ends) for (const [i, j] of [[0, 1], [rings.length - 1, rings.length - 2]] as const) merge(s, plate(rings[i], unit(add(mid(rings[i]), mid(rings[j]), -1))));
  return s;
}
/** A ribbon through places, so broad, seen from both sides (a rib, a strap). */
const ribbon = (places: readonly V[], broad: number, up: V = [0, 1, 0]): Surface => all(...places.slice(1).map((b, i) => { const a = places[i], w = unit(cross(add(b, a, -1), up)), h = broad / 2; return all(...[1, -1].map(k => plate([add(a, up, -h), add(b, up, -h), add(b, up, h), add(a, up, h)], [w[0] * k, w[1] * k, w[2] * k]))); }));

/** THE PIANO, a white grand from the ballroom, hangs from a rope over the road. It comes down in front of whoever rides up to it, and lies there with its front legs broken: a ramp, over its keys and up its lid. (Drawn about the
 * origin: the middle of its keyboard; it lies to the north.) */
const CASE: readonly XZ[] = [[-1.45, 0], [-1.45, -4.3], [-1.15, -4.68], [-.35, -4.75], [.25, -4.45], [.55, -3.5], [.95, -2.7], [1.38, -2.1], [1.45, -1.5], [1.45, 0]];
export function piano(z: Zone, [x, y, q, way]: readonly [number, number, number, number], roof = 7.9): void {
  const top = (b: number): number => .24 + (-b) * .27;
  z.repeat([[x, y, q, way]], w => w.wreck('Piano', { does: 'topples', pivot: [0, .7, -2.3], from: { turn: 36, move: [.1, 3.95, 0] }, zone: [0, 1.6, 17, 9, 4, 20], hold: .2, seconds: .62, back: 45 }, v => {
    const lid = CASE.map(([a, b]): V => [a, top(b), b]), put = (paint: string, ...s: readonly Surface[]): void => v.put('Piano', paint, all(...s), SEEN), low = (b: number): number => Math.max(.02, top(b) - .74);
    put('white-trim', plate(lid, [0, 1, .27])); put('white', skin([CASE.map(([a, b]): V => [a, top(b) - .1, b]), CASE.map(([a, b]): V => [a, low(b), b])], false)); put('brass', skin([CASE.map(([a, b]): V => [a * 1.025, top(b), b - .02]), CASE.map(([a, b]): V => [a * 1.025, top(b) - .1, b - .02])], false));
    // (its keys grin at him)
    put('night', plate([[-1.3, .14, .02], [1.3, .14, .02], [1.3, .16, .62], [-1.3, .16, .62]].map(([a, h, b]): V => [a, h, b]), [0, 1, 0]), plate([[-1.45, .02, .62], [1.45, .02, .62], [1.45, .15, .62], [-1.45, .15, .62]].map(([a, h, b]): V => [a, h, b]), [0, 0, 1]));
    for (const e of [-1, 1]) put('white', moved(block([.17, .3, .64]), { at: [e * 1.37, .02, .3] }));
    put('bone', ...Array.from({ length: 12 }, (_, i) => plate([[-1.26 + i * .211, .185, .58], [-1.08 + i * .211, .185, .58], [-1.08 + i * .211, .2, .06], [-1.26 + i * .211, .2, .06]].map(([a, h, b]): V => [a, h + .03 * (i === 4 || i === 9 ? 2 : 0), b]), [0, 1, 0]))); put('dark', ...[0, 1, 3, 4, 5, 7, 8, 10].map(i => plate([[-1.12 + i * .211, .235, .36], [-1.01 + i * .211, .235, .36], [-1.01 + i * .211, .25, .06], [-1.12 + i * .211, .25, .06]], [0, 1, 0])));
    put('white', limbOf([[-.95, low(-4), -3.95], [-.95, .02, -4.1]], [.17, .09], 6), limbOf([[1.1, .12, -.2], [2.3, .1, .3]], [.16, .09], 6), limbOf([[-1.5, .13, -.9], [-2.2, .1, -2]], [.16, .09], 6)); put('brass', lathe([-.95, 0, -4.1], [[.13, 0], [.13, .14], [0, .16]], 6));
    // (the rope has parted at the knot; two turns of it are still round him)
    put('timber-pale', ...[-1.3, -3.2].map(b => { const e = b > -2 ? 1.47 : .74; return ribbon([[-1.49, low(b), b], [-1.49, top(b) + .03, b], [e, top(b) + .03, b], [e, low(b), b]], .13, [0, .26, -.97]); }));
    // (what a wheel feels of it: one clean wedge)
    const s = surface(), line = [[.95, .02], [-1.6, top(-1.6)], [-4.7, top(-4.7)]] as const; for (const [i, [b, h]] of line.slice(1).entries()) { const [b0, h0] = line[i]; merge(s, plate([[-1.4, h0, b0], [1.4, h0, b0], [1.4, h, b], [-1.4, h, b]], [0, 1, .26])); for (const e of [-1, 1]) merge(s, plate([[e * 1.4, 0, b0], [e * 1.4, 0, b], [e * 1.4, h, b], [e * 1.4, h0, b0]], [e, 0, 0])); }
    merge(s, plate([[-1.4, 0, -4.7], [1.4, 0, -4.7], [1.4, top(-4.7), -4.7], [-1.4, top(-4.7), -4.7]], [0, 0, -1]));
    v.put('Piano, felt', 'white', s, FELT);
  }), [0, 0, 0, 0]);
  // its stool, set out for whoever is to play, and a cross where it will come down; over it the hoist, and the rope's end
  const [dx, dz] = P.bearing(way), at = (a: number, h: number, b: number): V => [x - dz * a - dx * b, y + h, q + dx * a - dz * b];
  z.wreck('Stool', { does: 'smashes', speed: 3, back: 20 }, w => { w.put('Stool', 'red', lathe(at(0, .78, 2), [[.44, 0], [.46, .12], [0, .17]], 8)); w.put('Stool', 'white', all(...[0, 120, 240].map(a => limbOf([at(Math.cos(a / 57.3) * .2, .8, 2 + Math.sin(a / 57.3) * .2), at(Math.cos(a / 57.3) * .46, 0, 2 + Math.sin(a / 57.3) * .46)], .06, 4)))); });
  z.put('Chalk cross', 'spray-white', all(...[-1, 1].map(k => plate([[-1.25, -.16], [-1.05, .16], [1.25, .16], [1.05, -.16]].map(([a, b]) => at(a * .72 - b * k * .72, .05 + (k > 0 ? .02 : 0), -2.3 + (a * k + b) * .72)), [0, 1, 0]))), { solid: false, shadow: false });
  z.put('Hoist', 'timber', beam(at(-2.6, roof - .3, -3.9), at(2.6, roof - .3, -3.9), .5, .5), SEEN); z.put('Hoist', 'rust', moved(turned(0, 0, [[.34, -.12], [.42, -.12], [.42, .12], [.34, .12]], { sides: 9 }), { turn: [90, 0, 0], at: at(0, roof - .72, -3.9) }), SEEN); z.put('Hoist', 'timber-pale', limbOf([at(0, roof - .5, -3.9), at(-.5, 6.5, -3.85)], .07, 4), SEEN);
}

/** A BANANA of the banana train, 6.4 m from stalk to tip, lying on its side along a bend: about the origin, its stalk to the south, bent to the east. */
const BEND = 62 / 57.3, ROUND = 6.4 / BEND, FAT: readonly (readonly [t: number, thick: number, high: number])[] = [[0, .13, .98], [.06, .17, .96], [.17, .42, .8], [.34, .6, .68], [.5, .65, .65], [.68, .59, .67], [.84, .4, .8], [.95, .17, .95], [1, .1, .98]];
const onBanana = (t: number, off = 0): XZ => { const a = (t - .5) * BEND; return [(Math.cos(a) - Math.cos(BEND / 2)) * ROUND * .55 + ROUND * .45 * (Math.cos(a) - 1) + off, -Math.sin(a) * ROUND]; };
const bananaTop = (t: number): number => { let k = 1; while (k < FAT.length - 1 && FAT[k][0] < t) k++; const [a, b] = [FAT[k - 1], FAT[k]], f = (t - a[0]) / (b[0] - a[0]); return C.lerp(a[1] + a[2], b[1] + b[2], f); };
/** Its parts, moved to where it is wanted. */
function oneBanana(w: Zone, move: Move = {}, felt = true): void {
  const ring = (t: number, r: number, h: number): V[] => { const [x, q] = onBanana(t), a = (t - .5) * BEND; return Array.from({ length: 5 }, (_, k): V => { const b = (90 + k * 72) / 57.3; return [x + Math.cos(b) * r * Math.cos(a), h + Math.sin(b) * r, q + Math.cos(b) * r * Math.sin(a)]; }); }, put = (name: string, paint: string, s: Surface, o: PutOptions = SEEN): void => w.put(name, paint, moved(s, move), o);
  put('Banana', 'door-yellow', skin(FAT.slice(1, -1).map(([t, r, h]) => ring(t, r, h)), false)); put('Banana ends', 'timber-dark', all(skin([ring(-.03, .15, 1.02), ring(.06, .172, .96)]), skin([ring(.95, .172, .95), ring(1.005, .09, .98)])));
  // (it has been lying here for a while)
  put('Banana ends', 'rust-dark', all(...[[.3, 40, .2], [.36, 150, .13], [.5, 30, .16], [.62, 140, .22], [.7, 60, .12], [.44, 120, .1]].map(([t, a, r]) => { const [x, q] = onBanana(t), k = FAT.findIndex(f => f[0] >= t), thick = C.lerp(FAT[k - 1][1], FAT[k][1], .5), n: V = [Math.cos(a / 57.3), Math.sin(a / 57.3), 0]; return disc([x + n[0] * thick * .84, .67 + n[1] * thick * .84, q], n, r, .03, 6, false); })), { solid: false, shadow: false });
  put('Banana wheels', 'rust', all(...[.3, .68].flatMap(t => [.32, 1.02].map(h => { const [x, q] = onBanana(t); return moved(turned(0, 0, [[.33, 0], [.33, .12], [0, .12]], { sides: 6 }), { turn: [0, 0, -90], at: [x + .66, h, q] }); })), beam([onBanana(.24)[0] + .6, .66, onBanana(.24)[1]], [onBanana(.74)[0] + .6, .66, onBanana(.74)[1]], .5, .12)));
  if (felt) put('Banana, felt', 'door-yellow', skin(FAT.filter((_, i) => i % 2 === 0).map(([t, r, h]) => ring(t, r * .96, h - .02))), { ...FELT, rock: true });
}
export const banana = (z: Zone, places: readonly Stand[]): void => z.repeat(places, w => oneBanana(w), [0, 0, 0, 0]);

/** ONE WHO WAITS: a passenger who has been sitting here for a while. He looks south from a seat .86 high. */
const SEAT = .86;
export const sitter: Prop = z => {
  const put = (paint: string, ...s: readonly Surface[]): void => z.put('Passenger', paint, all(...s), SEEN), y = SEAT, bone = (a: V, b: V, r = .07, r2 = r): Surface => limbOf([a, b], [r, r2], 4);
  put('bone', moved(ball([.4, .38, .41], { sides: 8, rings: 5 }), { at: [0, y + 1.5, .06] }), moved(block([.44, .2, .34], { taper: [1.12, 1] }), { at: [0, y + 1.02, .16] }), limbOf([[0, y + .08, -.1], [0, y + .5, -.16], [0, y + 1.12, -.02]], [.09, .075, .07], 4), moved(block([.56, .22, .3], { taper: .8 }), { at: [0, y - .02, -.08] }));
  for (const [h, r, d] of [[.96, .3, .22], [.78, .37, .3], [.6, .35, .29], [.44, .26, .2]] as const) put('bone', ribbon([-150, -95, -40, 40, 95, 150].map((a): V => [Math.sin(a / 57.3) * r, y + h - .05 * Math.cos(a / 57.3), Math.cos(a / 57.3) * d - .06]), .1));
  for (const e of [-1, 1]) put('bone', bone([e * .12, y + 1.02, -.04], [e * .42, y + .98, -.06], .06), bone([e * .42, y + .98, -.06], [e * .5, y + .46, .06]), bone([e * .5, y + .46, .06], [e * .3, y + .22, .6], .06), moved(block([.2, .09, .24]), { at: [e * .28, y + .16, .68] }), bone([e * .2, y + .06, 0], [e * .3, y + .1, .82], .085), bone([e * .3, y + .1, .82], [e * .3, .1, .86], .075), moved(block([.22, .13, .5], { taper: [.8, .7] }), { at: [e * .32, 0, 1.02] }));
  put('night', disc([-.155, y + 1.5, .43], [-.25, 0, 1], .115, .035, 6, false), disc([.155, y + 1.5, .43], [.25, 0, 1], .115, .035, 6, false), plate([[-.05, y + 1.3, .455], [.05, y + 1.3, .455], [0, y + 1.41, .465]], [0, 0, 1]), plate([[-.17, y + 1.1, .345], [.17, y + 1.1, .345], [.17, y + 1.125, .345], [-.17, y + 1.125, .345]], [0, 0, 1]));
};

/** THE BANANA TRAIN went through the deck beside the road: five of them lie on the sand in one snaking ledge, the driver in front; the last still sticks in its hole. */
function bananas(z: Zone): void {
  const line = C.part(TRAIN, 1.2, 33.4), n = 5, each = C.lengthOf(line) / n, stands: Stand[] = [], ridge: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = C.pointAt(line, each * i), b = C.pointAt(line, each * (i + 1)), m = C.pointAt(line, each * (i + .5)), way = Math.atan2(b[0] - a[0], -(b[2] - a[2])) * 180 / Math.PI, flip = i % 2, y = sandAt(m[0], m[2]) - .06, faces = way + (flip ? 180 : 0), [dx, dz] = P.bearing(faces); stands.push([m[0], y, m[2], faces]);
    for (let k = 0; k <= 8; k++) { const t = flip ? 1 - k / 8 : k / 8, [x, q] = onBanana(t); if (i && !k || i === n - 1 && k > 5) continue; ridge.push([m[0] - dz * x - dx * q, y + bananaTop(t) + .02, m[2] + dx * x - dz * q]); }
  }
  // (the last one stands in the hole, its stalk over the street)
  banana(z, stands); oneBanana(z, { turn: [70, 24, -8], at: [42.6, -3.5, 3.2] }, false); z.rail(C.curve(ridge), { bare: true, name: 'Banana train' });
  // the driver's face: he saw it coming
  const [x, y, q, way] = stands[0], [dx, dz] = P.bearing(way!), at = (a: number, h: number, b: number): V => [x - dz * a - dx * b, y + h, q + dx * a - dz * b], side: V = [dz, 0, -dx];
  for (const e of [-1, 1]) z.put('Banana face', 'white', disc(at(-.62, .92 + .12 * e, .5 + e * .42), side, .3, .1, 8), SEEN);
  // (and he has not taken his eyes off the road since: they follow whoever comes along it)
  z.wreck('The driver, his eyes', { does: 'watches', pivot: at(-.74, .92, .56), looks: side, slide: [.15, .12] }, w => w.put('Banana pupils', 'night', all(...[-1, 1].map(e => disc(at(-.74, .92 + .12 * e, .52 + e * .42), side, .13, .03, 6, false))), { solid: false, shadow: false }));
}

// ---- LIGHT ------------------------------------------------------------------------------------------------------------------------
/** A string of the skaters' bulbs from place to place, hung on what is there: ten metres of it, one bulb in six dead. */
const STRING: Prop = z => {
  const line = Array.from({ length: 9 }, (_, i): V => [0, -1.05 * 4 * (i / 8) * (1 - i / 8), -i * 1.25]); z.put('Bulbs, wire', 'timber-dark', limbOf(line.filter((_, i) => i % 2 === 0), .035, 3, false), { solid: false, shadow: false });
  const bulb = ([x, y, q]: V): Surface => lathe([x, y - .4, q], [[0, 0], [.19, .17], [.05, .4]], 4); z.put('Bulbs', 'bulb', all(...[1, 2, 3, 5, 6, 7].map(i => bulb(line[i]))), { solid: false, shadow: false }); z.put('Bulbs, dead', 'bulb-dead', bulb(line[4]), { solid: false, shadow: false });
};
function lights(site: Site, z: Zone): void {
  const strings: Stand[] = [], hang = (...p: readonly V[]): void => { for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[2] - a[2]); strings.push([a[0], (a[1] + b[1]) / 2, a[2], Math.round(Math.atan2(b[0] - a[0], -(b[2] - a[2])) * 1800 / Math.PI) / 10, Math.round(l) / 10]); } };
  // along the road below, over the Gut, in the hall
  hang([52, -1.9, 47], [45.6, -1.9, 41.4], [38.6, -1.9, 35.6]); hang([32.6, -1.9, 15.6], [27.4, -1.9, 6.6]); hang([16.9, -2, 46], [16.4, -2, 37]); hang([-13.4, -4.2, 3.4], [-22, -4.2, 8.6]); hang([-30.4, -1.9, 35], [-21, -1.9, 39.4], [-16.4, -1.9, 48]);
  // through the drain
  const crown = (t: number): V => { const p = inDrain(t, 0, cut(t).top + 2.75); return [p[0], p[1], p[2]]; }; hang(...[.05, .2, .35, .5, .65, .8, .95].map(crown));
  z.repeat(strings, STRING, [0, 0, 0, 0]); void site;
}

// ---- UNDER THE CAROUSEL -------------------------------------------------------------------------------------------------------------
/** NOBODY KNOWS WHAT TURNS THE CAROUSEL. This does: a horse, or what is left of him, who goes round and round down here after a carrot. He goes as fast as the ride above him turns. */
export function horse(z: Zone, [x, y, q]: V, roof: number): void {
  const bone = (a: V, b: V, r = .08, r2 = r): Surface => limbOf([a, b], [r, r2], 4), parts: Record<string, Surface[]> = {}, put = (paint: string, ...s: readonly Surface[]): void => { (parts[paint] ??= []).push(...s); };
  // (drawn with his nose to the north, his middle over the origin)
  put('bone', limbOf([[0, 1.5, 1.02], [0, 1.78, .62], [0, 1.72, .1], [0, 1.86, -.5], [0, 2.2, -.86], [0, 2.62, -1.12]], [.08, .1, .09, .11, .1, .09], 5), limbOf([[0, 1.55, 1], [0, 1.2, 1.3], [0, .7, 1.36]], [.07, .05, .02], 4), skin([[.13, .1, -1.06, 2.66], [.19, .17, -1.3, 2.6], [.17, .15, -1.52, 2.42], [.1, .1, -1.86, 2.16], [.12, .1, -2.02, 2.04]].map(([w, h, b, m]) => [[-w, m, b - .03], [-w * .6, m + h, b], [w * .6, m + h, b], [w, m, b - .03], [w * .5, m - h * .8, b - .05], [-w * .5, m - h * .8, b - .05]] as V[])), bone([0, 2.34, -1.18], [0, 1.98, -1.9], .07, .06));
  for (const [i, b] of [-.34, -.08, .18, .42].entries()) { const w = [.29, .35, .33, .23][i], h = [.66, .72, .62, .42][i]; put('bone', ribbon([-168, -100, -36, 36, 100, 168].map((a): V => [Math.sin(a / 57.3) * w, 1.74 - h * (1 + Math.cos(a / 57.3)) / 2, b]), .09, [0, 0, 1])); }
  put('bone', moved(block([.5, .2, .34], { taper: .8 }), { at: [0, 1.62, .62] }), moved(block([.44, .24, .24], { taper: .7 }), { at: [0, 1.5, -.5] }));
  for (const [e, f, r] of [[-1, -.34, .2], [1, .16, -.3]] as const) put('bone', limbOf([[e * .2, 1.56, -.5], [e * .22, .92, -.52 + f * .5], [e * .22, .3, -.5 + f]], [.09, .075, .055], 4), moved(block([.16, .3, .24], { taper: .7 }), { at: [e * .22, 0, -.54 + f] }), limbOf([[e * .2, 1.66, .64], [e * .22, 1.02, .5 + r * .5], [e * .22, .72, .82 + r * .8], [e * .22, .28, .68 + r]], [.1, .08, .06, .055], 4), moved(block([.16, .28, .24], { taper: .7 }), { at: [e * .22, 0, .64 + r] }));
  put('night', disc([-.19, 2.62, -1.3], [-1, .1, -.3], .075, .02, 5, false), disc([.19, 2.62, -1.3], [1, .1, -.3], .075, .02, 5, false));
  // his straw hat, his collar, and the carrot
  put('mustard', moved(lathe([0, 0, 0], [[.5, 0], [.46, .05], [.24, .08], [.2, .28], [0, .32]], 8), { turn: [-14, 0, 6], at: [0, 2.8, -1.1] })); put('red', moved(ring(.36, .085, { sides: 9, round: 4 }), { turn: [58, 0, 0], at: [0, 1.86, -.6] }));
  put('timber-pale', limbOf([[.1, 1.9, .1], [.1, 3.3, -1.4], [.06, 3.7, -2.7]], [.045, .035, .02], 3), limbOf([[.06, 3.7, -2.7], [.06, 2.62, -2.74]], .012, 3)); put('door-orange', moved(lathe([0, 0, 0], [[0, -.5], [.09, -.1], [.1, 0], [0, .04]], 6), { at: [.06, 2.6, -2.74] })); put('weed', ...[0, 120, 240].map(a => plate([[.06, 2.6, -2.74], [.06 + .16 * Math.cos(a / 57.3), 2.86, -2.74 + .16 * Math.sin(a / 57.3)], [.06 + .06 * Math.cos(a / 57.3 + .7), 2.9, -2.74 + .06 * Math.sin(a / 57.3 + .7)]], [Math.sin(a / 57.3), 0, -Math.cos(a / 57.3)])));
  const R = 4.9;
  z.wreck('What turns the carousel', { does: 'turns', speed: 24, pivot: [x, y, q] }, w => {
    for (const [paint, list] of Object.entries(parts)) w.put('Horse', paint, moved(all(...list), { size: 1.3, at: [x + R, y, q] }), SEEN);
    w.put('Mill lights', 'bulb', all(...[0, 90, 180, 270].map(a => lathe([x + 2.1 * Math.cos(a / 57.3), y + 3.06, q + 2.1 * Math.sin(a / 57.3)], [[0, 0], [.2, .18], [.07, .46]], 5))), { solid: false, shadow: false });
    w.put('Capstan', 'timber', all(tube(C.curve([[x, y - .4, q], [x, roof, q]]), .42, 8), beam([x - 2.2, y + 2.1, q], [x + R - .6, y + 2.1, q], .24, .26), beam([x, y + 3.6, q - 2.1], [x, y + 3.6, q + 2.1], .22, .22), beam([x - 2.1, y + 3.6, q], [x + 2.1, y + 3.6, q], .22, .22)), SEEN); w.put('Capstan', 'rust', all(...[.9, 2.2, 5.2].map(h => tube(C.curve([[x, y + h, q], [x, y + h + .26, q]]), .47, 8))), SEEN);
    // (the traces, from his collar to the bar)
    w.put('Capstan', 'timber-dark', all(limbOf([[x + R - .42, y + 2.2, q - .8], [x + R - .6, y + 2.1, q]], .035, 3), limbOf([[x + R + .42, y + 2.2, q - .8], [x + R - .6, y + 2.1, q + .08]], .035, 3)), SEEN);
    // the great cog under the deck
    const cog = Array.from({ length: 28 }, (_, i): XZ => { const a = i / 28 * Math.PI * 2, r = i % 4 < 2 ? 2.35 : 1.95; return [Math.cos(a) * r, Math.sin(a) * r]; }), c = cutout(cog, .3); w.put('Cog', 'mustard', moved(c.front, { turn: [90, 0, 0], at: [x, roof - .62, q] }), SEEN); w.put('Cog', 'rust', moved(all(c.edge, c.back), { turn: [90, 0, 0], at: [x, roof - .62, q] }), SEEN);
  });
  z.put('Capstan, felt', 'timber', moved(block([.7, roof - y, .7]), { at: [x, y, q] }), FELT);
}

// ---- what is drawn on the sand, and on the walls ------------------------------------------------------------------------------------
type On = (x: number, z: number) => number;
/** A ribbon laid on the sand along a line, so broad to either side of it at each of its corners (nothing at its ends). `on` gives the sand as it is laid, corner for corner. */
function onSand(s: Surface, line: Curve, on: On, half: (i: number) => number, over = .06): void {
  const keep = C.thinned(C.lift(line, (_, p) => on(p[0], p[2])), .03), m = C.sideways(keep, 'right'), last = keep.points.length - 1;
  keep.points.forEach(([x, , q], i) => { const w = i && i < last ? half(i) : .012, f = s.positions.length / 3; for (const e of [-1, 1]) { const px = x + m[i][0] * e * w, pq = q + m[i][1] * e * w; s.positions.push(px, on(px, pq) + over, pq); s.normals.push(0, 1, 0); s.uvs.push(0, 0); } if (i) s.indices.push(f - 2, f - 1, f, f - 1, f + 1, f); });
}
/** THE TRACKS. Many boards have been here before: the ruts of their wheels, two and two, that all go to a wall behind which there is nothing, and on from the other end of it. */
function tracks(z: Zone, on: On): void {
  const s = surface();
  for (const [knots, ...offs] of [[[[37, 63.4], [30, 65], [23.4, 63.6], [16.6, 65.2], [11.4, 68.2], [9.6, 69.9]], .9], [[[20.6, 38.6], [19.4, 47], [21.4, 54.6], [18, 60.6], [12.4, 65.2], [7.8, 69.9]], 0], [[[-48.4, 69.9], [-53.2, 65.2], [-57.6, 60.4], [-59.4, 58.2]], 0], [[[-46.4, 69.9], [-42, 64.4], [-33, 62.6], [-24, 58], [-20.4, 50], [-22.6, 40], [-26, 31], [-25, 23]], 0], [[[-86.4, 52.6], [-93, 52.4], [-100, 51.6], [-104, 51.2]], .5]] as readonly (readonly [readonly XZ[], ...number[]])[]) for (const off of offs) for (const wheel of [-.19, .19]) {
    onSand(s, C.offset(C.spline(knots, { step: .5 }), t => wheel + off * (.4 + 1.1 * Math.sin(t * 5 + off * 3) ** 2), 'right'), on, i => .055 + .035 * dice(i * 3.1 + off));
  }
  z.put('Tracks', 'wet-sand', faced(s), { solid: false, shadow: false });
}
/** THE LINES THE TIDES HAVE LEFT, each a little further up the beach than the last: across the streets between the piles they come up in tongues. [where, how far a lobe runs up, whether weed lies along it] */
const MARKS: readonly (readonly [knots: readonly XZ[], lobe: number, weed: 0 | 1])[] = [
  [[[-117, 13.6], [-104, 17], [-91, 14.6], [-79, 23]], 1.6, 0], [[[-117, 21], [-107, 23.4], [-92, 20.6], [-81, 30]], 1.4, 1], [[[-48, 34], [-40, 23], [-26, 19.4], [-12, 22.4]], 1.5, 1], [[[-50, 41], [-44, 33.6], [-30, 29], [-15.6, 31]], 1.3, 0],
  [[[-27.4, 53], [-23.4, 47.6], [-18.6, 50.4]], 1.1, 0], [[[-31, 60.4], [-24, 54.6], [-16, 58.4]], 1.3, 1], [[[13.6, 45], [14.2, 53], [20.4, 57], [25, 52], [26.4, 43]], .7, 0], [[[11, 59.4], [16, 60.6], [21, 61.6], [27, 58.6], [30, 53]], .8, 1], [[[31, 29], [30, 38], [35, 46], [44, 52], [54, 53]], 1, 1],
  [[[84, 15], [97, 12.4], [109, 15], [117, 13.6]], 1.7, 0], [[[85, 22.6], [99, 19], [111, 22.4], [117, 21]], 1.5, 1],
];
const marks = MARKS.map(([knots, lobe, weed], i) => ({ line: swash(C.spline(knots, { step: 1.3 }), () => lobe, 40 + i * 9, 7), weed }));
/** One of them: a thin arc of damp sand 8 m from the west to the east that bulges up the beach, to the south, thick in its middle. (It lies on a slope of three in a hundred, as the beach does.) */
const LEAN = .035, SWASH: Prop = z => { const s = surface(), n = 9; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, x = 4 * t, q = 1.5 * (1 - t * t) ** .8, w = i && i < n ? .05 + .09 * (1 - t * t) : .008; for (const e of [-1, 1]) { s.positions.push(x, (q + e * w) * LEAN, q + e * w); s.normals.push(0, 1, 0); s.uvs.push(0, 0); } if (i) s.indices.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } z.put('Tide marks', 'wet-sand', faced(s), { solid: false, shadow: false }); };
/** Where something flat that is so long lies on the sand, so near to level from end to end that it neither sinks in nor hangs in the air: its height and its bearing; null where the sand is too uneven. */
function lies(on: On, x: number, q: number, way: number, places: readonly (readonly [number, number, number])[], most: number): readonly [number, number, number, number] | null {
  const c = Math.cos(way), s = Math.sin(way), gaps = places.map(([u, h, v]) => on(x + u * c + v * s, q - u * s + v * c) - h), top = Math.max(...gaps);
  return top - Math.min(...gaps) > most ? null : [Math.round(x * 10) / 10, Math.round((top + .025) * 100) / 100, Math.round(q * 10) / 10, 180 - Math.round(way * 57.3)];
}
function tideMarks(site: Site, on: On): void {
  const stands: Stand[] = []; for (const [k, { line }] of marks.entries()) { const long = C.lengthOf(line); for (let s = 3.2, i = 0; s < long - 2; i++) {
    const size = .62 + .5 * dice(k * 13 + i * 3.1), [x, , q] = C.pointAt(line, s), a = C.pointAt(line, Math.max(0, s - 3)), b = C.pointAt(line, Math.min(long, s + 3)), way = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), at = lies(on, x, q, way, [[-3.6, 0, 0], [-2, .04, 1.1], [0, .05, 1.5], [2, .04, 1.1], [3.6, 0, 0]].map(([u, h, v]) => [u * size, h * size, v * size] as const), .12);
    if (at && [-3.6, 0, 3.6].every(u => bare(x + u * size, q, .7) && Math.hypot(x + u * size + 26.4, q - 50.4) > 4)) stands.push([...at, Math.round(size * 100) / 100]); s += 7 * size; } }
  site.props.stand(SWASH, ...stands);
}
/** One ripple of the many that the ebb leaves: 4.4 m of it, from the west to the east. */
const ripple = (paint: string): Prop => z => { const s = surface(), n = 7; for (let i = 0; i <= n; i++) { const x = -2.2 + 4.4 * i / n, w = i && i < n ? .05 + .04 * Math.sin(i * 1.4) ** 2 : .006, q = .13 * Math.sin(x * 2.25 + .6); for (const e of [-1, 1]) { s.positions.push(x, 0, q + e * w); s.normals.push(0, 1, 0); s.uvs.push(0, 0); } if (i) s.indices.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } z.put('Ripples', paint, faced(s), { solid: false, shadow: false }); };
const RIPPLE_WET = ripple('lath'), RIPPLE_DRY = ripple('wet-sand');
/** Whether a place is bare sand, with so much room about it. */
const bare = (x: number, z: number, room: number): boolean => z > -7 && offDock(x, z) > room && C.reach(road, x, z).distance > 4.6 + room && C.reach(TRAIN, x, z).distance > 1 + room && brow(x, z) < .5 && DIG.field(x, z) > 2.4 + room && POOLS.every(({ edge }) => !C.inside(edge, x, z) && C.reach(edge, x, z).distance > room);
function ripples(site: Site, on: On): void {
  const wet: Stand[] = [], dry: Stand[] = [], shore: Curve = { closed: true, points: [...TIDE.points, [118, 0, -60], [-118, 0, -60]] };
  // (fields of them: their middle, how many rows, how many in a row)
  for (const [k, [cx, cz, rows, many]] of ([[20.6, 45.6, 3, 1], [20.4, 38.4, 3, 1], [-24, 1.4, 3, 2], [-40, 3, 4, 2], [-12, 13, 3, 2], [-30, 14.8, 3, 1], [-27, 36, 4, 1], [-21, 24.6, 3, 2], [-39, 51.4, 3, 1], [-55, 29.4, 3, 2], [-98, 8, 3, 2], [-101, 30, 4, 2], [-90, 41, 3, 1], [33, 52.6, 4, 1], [50, 24, 3, 1], [58, 30, 4, 1], [100, 8, 3, 2], [104, 27, 3, 2], [95, 49, 4, 2]] as const).entries()) for (let r = 0; r < rows; r++) for (let i = 0; i < many; i++) {
    const n = k * 17 + r * 3.3 + i * 7.1, x = cx + (i - (many - 1) / 2) * 5.3 + (r % 2 ? 2.3 : 0) + (dice(n) - .5) * 1.4, q = cz + (r - (rows - 1) / 2) * 1.05 + (dice(n + 1) - .5) * .25; if (!bare(x, q, 1) || !bare(x - 2, q, .8) || !bare(x + 2, q, .8)) continue;
    const gx = on(x + 1.4, q) - on(x - 1.4, q), gq = on(x, q + 1.4) - on(x, q - 1.4), way = Math.abs(gx) < .9 * Math.abs(gq) ? Math.atan2(gx, gq) : 0, at = lies(on, x, q, way, [-2, -1, 0, 1, 2].map(u => [u, 0, 0] as const), .075); // (along the slope, level from end to end)
    if (at) (C.inside(shore, x, q) ? wet : dry).push([...at, Math.round((.75 + .4 * dice(n + 2)) * 100) / 100]);
  }
  site.props.stand(RIPPLE_WET, ...wet); site.props.stand(RIPPLE_DRY, ...dry);
}
/** THE CAVE PAINTINGS along the cistern's wall: the kraken, those who rode in it, and how it ended. Whoever was here before had a stick of tar and time. */
function paintings(z: Zone): void {
  // (a place on the southern wall as it is laid: straight from one of its uprights to the next; `u` metres west of its middle, `h` over the bank)
  const wall = (u: number, h: number): { at: V; way: V } => { const t = C.clamp(.5 + u / 60.5, 0, 1) * RINGS, i = Math.min(RINGS - 1, Math.floor(t)), [a, b] = [i, i + 1].map(k => { const c = cut(k / RINGS); return inDrain(k / RINGS, c.lip, c.bank[BANK][1]); }), way = unit([a[2] - b[2], 0, b[0] - a[0]]), p = add(a, add(b, a, -1), t - i); return { at: add([p[0], p[1] + h, p[2]], way, .035), way }; };
  const s = surface(), red = surface(), draw = (into: Surface, u: number, size: number, lines: readonly (readonly XZ[])[], thick = .09): void => { for (const line of lines) { const p = line.map(([a, b]) => wall(u + a * size, .12 + b * size)), first = into.positions.length / 3; p.forEach(({ at: q, way: n }, i) => { const d = unit(add(p[Math.min(p.length - 1, i + 1)].at, p[Math.max(0, i - 1)].at, -1)), m = cross(n, d); for (const e of [-1, 1]) { into.positions.push(...add(q, m, e * thick / 2 * (.7 + .6 * dice(i * 2.3 + u)))); into.normals.push(...n); into.uvs.push(0, 0); } if (i) into.indices.push(first + i * 2 - 2, first + i * 2 - 1, first + i * 2, first + i * 2 - 1, first + i * 2 + 1, first + i * 2); }); } };
  // (a rider: his board, legs, back, arms, head; leaning into it)
  const rider: readonly (readonly XZ[])[] = [[[0, .16], [.12, .06], [.72, .06], [.84, .18]], [[.24, .1], [.3, .34], [.46, .46], [.6, .3], [.62, .1]], [[.46, .46], [.4, .84]], [[.1, .66], [.4, .76], [.74, .9]], [[.4, .84], [.32, .96], [.42, 1.06], [.52, .96], [.4, .84]]];
  for (const [u, size] of [[-10.4, 1.4], [-8.2, 1.2], [-6, 1.6], [9.4, 1.5]] as const) draw(s, u, size, rider, .12);
  draw(red, -2.6, 1.9, [[[0, .5], [.16, .95], [.5, 1.1], [.84, .95], [1, .5]], [[0, .5], [-.3, .3], [-.8, .5], [-1.1, .3]], [[.1, .5], [-.1, .1], [-.5, .06]], [[.36, .5], [.3, .1], [.1, 0]], [[.64, .5], [.7, .1], [.9, 0]], [[.9, .5], [1.1, .1], [1.5, .06]], [[1, .5], [1.3, .3], [1.8, .5], [2.1, .3]], [[.24, .72], [.36, .66], [.42, .76]], [[.58, .76], [.64, .66], [.76, .72]]], .14);
  z.put('Cave paintings', 'dark', faced(s), { solid: false, shadow: false }); z.put('Cave paintings', 'door-red', faced(red), { solid: false, shadow: false });
  scrawl(z, 'Told you', 'spray-black', 'TOLD YOU', [0, 0, 0], [1, 0, 0], 1.12, [0, 1, 0], .16, (u, v) => wall(1.9 + u, .55 + v));
}

/** The Dig's front room: whoever dug it lives here in the evenings. */
function parlour(site: Site, z: Zone): void {
  const [px, pz] = DIG.pile; site.props.stand(PILE, [px, -1.06, pz, 40]); site.props.stand(TYRES, [px, DIG.lip - 1.02, pz, 20]);
  const y = (x: number, q: number): number => sandAt(x, q) - .02, on = (x: number, q: number, way: number, size = 1): Stand => [x, y(x, q), q, way, size];
  site.props.stand(SOFA, on(-66.6, 39.6, 262)); site.props.stand(BOOMBOX, on(-69.4, 37.4, 236)); site.props.stand(DECKS, on(-56, 47.4, 30)); site.props.stand(BROOM, on(-55, 45.4, 80)); site.props.stand(CRATES, on(-64.6, 36.6, 300));
  // the sand that came out of it, and the spades it came out with
  z.ground('Spoil', 'sand', C.lift(C.circle(-79.6, 37.2, 4.4, { pieces: 13 }), (_, p) => y(p[0], p[2]) - .06), [], { spacing: 1.9, relief: (x, q) => y(x, q) + 1.9 * C.ramp(Math.hypot(x + 79.6, (q - 37.2) * 1.15), 4.3, .4) + .12 * dice(x * 3 + q) }); for (const [x, q, lean] of [[-79.2, 36.8, .3], [-78.4, 38.2, -.24]] as const) { const h = y(x, q) + 1.7; z.put('Spades', 'timber-pale', limbOf([[x, h - .2, q], [x + lean, h + 1.5, q + .1]], .05, 4), SEEN); z.put('Spades', 'steel', beam([x, h - .3, q], [x + lean * .15, h + .3, q], .42, .05), SEEN); z.put('Spades', 'timber-pale', limbOf([[x + lean - .2, h + 1.5, q + .1], [x + lean + .2, h + 1.52, q + .1]], .045, 4), SEEN); }
}
/** Her name, on a plank that has come off her stern. */
function nameBoard(z: Zone): void {
  const o: V = [-97.4, beach(0, 62) - .12, 62.4], r = unit([-.86, .05, -.5]), up = unit([-.2, 1, .34]), w = unit(cross(r, up)), at = (a: number, b: number, k = 0): V => add(add(add(o, r, a), up, b), w, k); z.put('Name board', 'navy', skin([[at(-3.1, 0), at(3.1, 0), at(3.3, .6), at(3, 1.16), at(-3, 1.16), at(-3.3, .6)], [at(-3.1, 0, -.16), at(3.1, 0, -.16), at(3.3, .6, -.16), at(3, 1.16, -.16), at(-3, 1.16, -.16), at(-3.3, .6, -.16)]])); scrawl(z, 'Name board', 'door-white', 'UNSINKABLE', at(-2.72, .24, .03), r, .7, up, .15);
}
/** What stands about on the landing stage, and who waits there. */
function waiting(site: Site, z: Zone): void {
  const low = STAGE;
  // THE BLOWHOLE: the swell comes up through the stage, and throws whoever stands there through the hole in the pier's deck
  const [hx, , hz] = [25, 0, -34.6]; z.wreck('Blowhole', { does: 'blows', up: 28, high: 9, aside: [-3.2, -3.8], beat: { every: 5, on: 1.2 } }, w => w.put('Blowhole', 'night', plate(Array.from({ length: 10 }, (_, i): V => [hx + Math.cos(i / 10 * 6.2832) * 1.35, low + .03, hz + Math.sin(i / 10 * 6.2832) * 1.35]), [0, 1, 0]), { solid: false, shadow: false }));
  z.put('Blowhole rim', 'rail', moved(ring(1.5, .11, { sides: 12, round: 4 }), { at: [hx, low + .04, hz] }), SEEN); z.put('Blowhole rim', 'rust', all(...[-.7, 0, .7].map(a => beam([hx + a, low + .06, hz - Math.sqrt(2 - a * a)], [hx + a, low + .06, hz + Math.sqrt(2 - a * a)], .12, .08))), { solid: false, shadow: false });
  // (and whoever has been thrown up by it once has written it down for the others, in letters as long as he is)
  const boards = (u: number, v: number): { at: V; way: V } => ({ at: [22.6 + u + v * .1, low + .04, -12.4 - v], way: [0, 1, 0] }), arrow = surface(); streak(arrow, boards, [[1.5, 6.2], [1.5, 13.4]], () => .24); streak(arrow, boards, [[-.3, 11.4], [1.5, 13.6], [3.3, 11.4]], () => .24); z.put('This way up', 'spray-white', faced(arrow), { solid: false, shadow: false });
  scrawl(z, 'This way up', 'spray-white', 'UP', [0, 0, 0], [1, 0, 0], 2.3, [0, 1, 0], .2, (u, v) => boards(u, v * 2.1), 9);
  // (its beams along the water, ground on)
  for (const l of [C.curve([[45.55, low, .4], [45.55, low, -6]]), C.curve([[45.55, low, -12], [45.55, low, -24]]), C.curve([[4.5, low, 1.6], [4.62, low, -9.4]]), C.curve([[4.75, low, -16.6], [5.1, low, -25.6]]), C.curve([[5.6, low, -31.6], [6, low, -39]])]) { z.loft('Bull rail', ['timber', 'rail', 'timber', 'timber'], l, [[.2, -.1], [.2, .38], [-.2, .38], [-.2, -.1]], { capPaint: 'timber' }); z.rail(C.raise(l, .39), { bare: true, name: 'Bull rail' }); }
  z.repeat([[44.6, low, -26], [44.8, low, -32.4], [6, low, -23], [6.9, low, -34.4]], w => { w.put('Bollard', 'iron', lathe([44.6, low, -26], [[.44, 0], [.34, .1], [.28, .62], [.46, .7], [.44, .88], [0, .96]], 8)); });
  // out of the water again: boards let down into it on either side
  // (so gently that one pushes up them, and nobody gets in under them)
  for (const [x, e, q] of [[5.7, -1, -28.6], [45.8, 1, -9]] as const) z.loft('Boat ramp', ['timber-dark', 'deck-wet', 'timber-dark', 'timber-dark'], C.curve([[x - e * .8, low + .02, q], [x + e * .2, low + .02, q], [x + e * 13.8, low - 2.75, q]]), (_t, p) => [[2.1, -13.4 - p[1]], [2.1, 0], [-2.1, 0], [-2.1, -13.4 - p[1]]], { capPaint: 'timber-dark' });
  // THE PASSENGERS: the boat is late
  const [bx, bq, way] = [8.8, -3.4, 128], [dx, dz] = P.bearing(way), seat = (a: number, b = 0, h = 0): V => [bx - dz * a + dx * b, low + h, bq + dx * a + dz * b];
  site.props.stand(BENCH, [bx, low, bq, way]); site.props.stand(sitter, ...[-1.12, .02, 1.14].map((a, i): Stand => { const p = seat(a, .06); return [p[0], p[1], p[2], way + [9, -3, -14][i]]; })); const g = seat(1.14, .1, 2.72); site.props.stand(GULL, [g[0], g[1], g[2], 190]);
  z.put('Passengers, hats', 'night', all(lathe(seat(-1.12, .1, 2.66), [[.52, 0], [.5, .06], [.3, .08], [.33, .52], [0, .56]], 9)), SEEN); z.put('Passengers, hats', 'door-red', lathe(seat(-1.12, .1, 2.74), [[.32, 0], [.325, .1]], 9), SEEN);
  z.put('Passengers, hats', 'mustard', lathe(seat(.02, .06, 2.62), [[.72, 0], [.66, .07], [.34, .12], [.3, .34], [0, .4]], 10), SEEN); z.put('Passengers, hats', 'door-pink', all(...[0, 72, 144, 216, 288].map(a => disc(add(seat(.02, .3, 2.86), [Math.cos(a / 57.3) * .13 * -dz, Math.sin(a / 57.3) * .13, Math.cos(a / 57.3) * .13 * dx]), [dx, .1, dz], .1, .06, 5, false))), SEEN);
  for (const [a, b, w, h, d, turn, paint] of [[3.3, .5, 1.3, .86, .5, 12, 'rust'], [3.22, .5, .9, .6, .44, -14, 'plum'], [-3.2, .9, 1.1, .74, .46, 30, 'mustard']] as const) { const y = a === 3.22 ? .87 : 0, p = seat(a, b, y); z.put('Luggage', paint, moved(block([w, h, d], { taper: [.98, .94] }), { turn: [0, turn - way, 0], at: p })); z.put('Luggage', 'timber-dark', moved(all(ribbon([[-.18, h, 0], [-.14, h + .16, 0], [.14, h + .16, 0], [.18, h, 0]], .08, [0, 0, 1]), ...[-.3, .3].map(k => plate([[k * w - .05, 0, d / 2 + .012], [k * w + .05, 0, d / 2 + .012], [k * w + .05, h, d / 2 * .94 + .012], [k * w - .05, h, d / 2 * .94 + .012]], [0, 0, 1]))), { turn: [0, turn - way, 0], at: p }), SEEN); }
  const n = seat(5.6, .6), f: V = [dx, 0, dz], r: V = [dz, 0, -dx]; for (const e of [-1, 1]) z.put('Sign', 'timber', limbOf([add(n, r, e * 1.1), add(add(n, r, e * 1.14), [0, 3.7, 0])], .11, 4), SEEN);
  const o = add(add(n, r, -1.55), [0, 1.9, 0]), b = (u: number, h: number, k: number): V => add(add(add(o, r, u), [0, h, 0]), f, k); z.put('Sign', 'door-white', all(plate([b(0, .06, .14), b(3.1, -.04, .14), b(3.1, 1.74, .14), b(0, 1.84, .14)], f), plate([b(0, .06, .02), b(3.1, -.04, .02), b(3.1, 1.74, .02), b(0, 1.84, .02)], [-dx, 0, -dz])), SEEN); scrawl(z, 'Sign', 'dark', 'NEXT BOAT', b(.2, 1.1, .17), r, 2.7 / wide('NEXT BOAT', 1)); scrawl(z, 'Sign', 'dark', 'SOON', b(.72, .24, .17), r, 1.7 / wide('SOON', 1));
}

/** WEED, as the tide has laid it down: torn off with its root, all its straps trailing away from that to one side, wavy, broad in their middle, one over the other, with the bladders on them that children step on. 3.6 x 2.4 m,
 * its root to the south; one rides through it. */
const WEED: Prop = z => {
  const strap = (way: number, long: number, broad: number, k: number, high = 0): Surface => {
    const s = surface(), n = 5; let x = (k % 3 - 1) * .16, q = 1.5, a = way;
    for (let i = 0; i <= n; i++) { const b = [.4, .9, 1, .85, .8, 0][i], w = broad * b / 2, h = .05 + high * Math.sin(Math.PI * Math.min(1, i / 3.8)) + .035 * (k % 3); for (const e of b ? [-1, 1] : [0]) { s.positions.push(x - Math.sin(a) * e * w, h + e * .05 * (i % 2 ? 1 : -1), q + Math.cos(a) * e * w); s.normals.push(0, 1, 0); s.uvs.push(0, 0); } const m = s.positions.length / 3; if (i && b) s.indices.push(m - 4, m - 3, m - 2, m - 3, m - 1, m - 2); else if (i) s.indices.push(m - 3, m - 2, m - 1); a = way + .62 * Math.sin(i * 1.8 + k * 1.3); x += Math.cos(a) * long / n; q += Math.sin(a) * long / n; } return faced(s);
  };
  // (their bearings: north is -1.57 here)
  z.put('Weed, under', 'weed-dark', all(strap(-2.35, 2.9, .5, 1, .1), strap(-1.6, 3.4, .56, 2, .14), strap(-1, 2.9, .52, 4, .12)), SEEN); z.put('Weed', 'kelp', all(strap(-2, 3.2, .44, 6, .22), strap(-1.3, 3.1, .46, 7, .26)), SEEN); z.put('Weed, over', 'weed', all(strap(-1.75, 2.6, .36, 8, .34), strap(-.75, 2.1, .36, 3, .2)), SEEN);
  z.put('Weed, under', 'weed-dark', moved(lathe([0, 0, 0], [[.36, 0], [0, .36]], 5), { at: [0, -.03, 1.6] }), SEEN);
  z.put('Weed, bladders', 'weed-pale', all(...[[.5, .7, .36, .14], [-.42, .3, .34, .13], [.16, -.4, .42, .15], [-.75, -.6, .22, .12]].map(([x, q, h, r]) => disc([x, h, q], [0, 1, .5], r, 0, 6, false))), { solid: false, shadow: false });
};
function weed(site: Site, on: On): void {
  const stands: Stand[] = [], lay = (line: Curve, every: number, seed: number): void => { const long = C.lengthOf(line); for (let s = every * (.3 + .5 * dice(seed)), i = 0; s < long - 1; s += every * (.6 + .9 * dice(seed + i * 1.9)), i++) { const [x, , q] = C.pointAt(line, s); if (bare(x, q, 1.2)) stands.push([Math.round(x * 10) / 10, Math.round(on(x, q) * 100) / 100, Math.round(q * 10) / 10, 180 + Math.round(110 * (dice(seed + i) - .5)), Math.round((.7 + .6 * dice(i * 7.7 + seed)) * 100) / 100]); } };
  lay(TIDE, 22, 3); marks.forEach(({ line, weed: w }, i) => { if (w) lay(line, 12, 20 + i * 7); });
  site.props.stand(WEED, ...stands);
}

/** THE BATHER. Somebody's children have buried him up to the neck, and made him a mermaid's tail of sand while they were about it; then it was time for tea. He is still in a good mood. 5.6 x 1.7 x 1.5 m: his head lies in the
 * west, his feet stick out in the east; he looks south. (One rides through him; it is only sand.) */
const BATHER: Prop = z => {
  const put = (name: string, paint: string, ...s: readonly Surface[]): void => z.put(name, paint, all(...s), SEEN), body: readonly (readonly [x: number, half: number, high: number])[] = [[-1.75, .5, .2], [-1.4, .86, .5], [-.6, .6, .44], [.2, .82, .6], [1, .62, .5], [1.8, .3, .3], [2.1, .24, .22]];
  const hoop = ([x, w, h]: typeof body[number], more = 0): V[] => [-90, -48, 0, 48, 90].map((a): V => [x, Math.cos(a / 57.3) * (h + more) - .04, Math.sin(a / 57.3) * (w + more)]), at = (x: number): typeof body[number] => { let k = 1; while (k < body.length - 1 && body[k][0] < x) k++; const [p, q] = [body[k - 1], body[k]], t = (x - p[0]) / (q[0] - p[0]); return [x, C.lerp(p[1], q[1], t), C.lerp(p[2], q[2], t)]; };
  put('Bather, sand', 'wet-sand', net(body.map(b => hoop(b)), -1, (c, r) => [c, r]), ...[-1, 1].map(e => moved(lathe([0, 0, 0], [[.62, -.05], [.4, .2], [0, .27]], 6), { size: [1.35, 1, .62], turn: [0, e * 38, 0], at: [2.75, 0, -e * .52] })), moved(lathe([0, 0, 0], [[.8, -.05], [.5, .2], [0, .3]], 7), { at: [-2.3, 0, -.1] }));
  put('Bather, scales', 'sand', ...[.55, .95, 1.35, 1.75].map(x => { const a = hoop(at(x), .03), b = hoop(at(x + .15), .03); return net([a, b], -1, (c, r) => [c, r]); })); put('Bather, shells', 'bone', ...[-.36, .36].map(q => moved(lathe([0, 0, 0], [[.27, 0], [0, .17]], 7), { turn: [q > 0 ? 38 : -38, 0, 0], at: [-1.12, .44, q] })));
  // (his skull, propped up to see; sun-glasses, a straw hat with a red band)
  put('Bather', 'bone', moved(ball([.46, .44, .46], { sides: 8, rings: 4 }), { at: [-2.3, .84, 0] }), moved(block([.5, .3, .4], { taper: [1.12, 1] }), { at: [-2.3, .3, .12] }), ...[-1, 1].flatMap(e => [limbOf([[3, .05, e * .2], [3.4, .3, e * .24]], .09, 4), moved(block([.26, .52, .2], { taper: [.7, 1.1] }), { turn: [0, 0, -14], at: [3.42, .22, e * .24] })]));
  put('Bather, glasses', 'night', ...[-1, 1].map(e => disc([-2.3 + e * .2, .88, .4], [e * .25, 0, 1], .19, .06, 7, false)), plate([[-2.42, .9, .5], [-2.18, .9, .5], [-2.18, .96, .5], [-2.42, .96, .5]], [0, 0, 1]), plate([[-2.5, .5, .36], [-2.1, .5, .36], [-2.06, .56, .36], [-2.54, .56, .36]], [0, 0, 1]));
  put('Bather, hat', 'mustard', moved(lathe([0, 0, 0], [[.82, 0], [.4, .1], [.34, .4], [0, .46]], 8), { turn: [-12, 0, 9], at: [-2.32, 1.12, -.06] })); put('Bather, band', 'door-red', moved(lathe([0, 0, 0], [[.42, .09], [.39, .2]], 8), { turn: [-12, 0, 9], at: [-2.32, 1.12, -.06] }));
};
/** THE SIGN. In letters four metres high the pier's name once stood over its head, and they fell off it with the roof: DEAD has come ashore. WATER has not. Each letter stands on y 0 and looks south. */
const letter = (outline: readonly XZ[], hole?: readonly XZ[]): Prop => z => { const HIGH = 4.3, size = (l: readonly XZ[]): XZ[] => l.map(([x, y]): XZ => [(x - .38) * HIGH, y * HIGH]), c = cutout(size(outline), .62, hole ? [size(hole)] : []); z.put('Sign letter', 'white-trim', c.front, SEEN); z.put('Sign letter', 'green-trim', c.edge, SEEN); z.put('Sign letter', 'timber-pale', c.back, SEEN); };
const SIGN = {
  D: letter([[0, 0], [0, 1], [.48, 1], [.74, .8], [.74, .2], [.48, 0]], [[.25, .23], [.25, .77], [.4, .77], [.49, .68], [.49, .32], [.4, .23]]), E: letter([[0, 0], [0, 1], [.68, 1], [.68, .77], [.25, .77], [.25, .62], [.56, .62], [.56, .4], [.25, .4], [.25, .23], [.7, .23], [.7, 0]]),
  A: letter([[-.04, 0], [.24, 1], [.54, 1], [.82, 0], [.56, 0], [.52, .18], [.26, .18], [.22, 0]], [[.32, .4], [.46, .4], [.39, .72]]), W: letter([[-.12, 1], [.06, 0], [.29, 0], [.39, .42], [.49, 0], [.72, 0], [.9, 1], [.66, 1], [.58, .44], [.5, .78], [.28, .78], [.2, .44], [.12, 1]]),
  T: letter([[.26, 0], [.26, .77], [0, .77], [0, 1], [.76, 1], [.76, .77], [.51, .77], [.51, 0]]), R: letter([[0, 0], [0, 1], [.5, 1], [.72, .84], [.72, .56], [.57, .43], [.76, 0], [.5, 0], [.35, .37], [.25, .37], [.25, 0]], [[.25, .57], [.25, .78], [.42, .78], [.48, .72], [.48, .63], [.42, .57]]),
} as const;
function sign(site: Site, z: Zone, on: On): void {
  // (a letter that has sunk in crooked: a prop stands upright, so each is modelled once more as it leans)
  const stand = (key: keyof typeof SIGN, x: number, y: number, q: number, way: number, lean: number, back: number): void => { site.props.stand(leaning(key, lean, back), [x, y, q, way]); };
  stand('D', 95.6, on(95.6, 34) - .5, 34, 188, 7, -8); stand('E', 99.6, on(99.6, 33.4) - .9, 33.4, 178, -13, 5); stand('A', 108.2, on(108.2, 33) - .3, 33, 172, 5, -12); stand('D', 112.4, on(112.4, 32) - .45, 32, 184, -12, -6);
  stand('W', 98.4, SEA - .9, -13, 186, 9, -7); stand('A', 102.8, SEA - 1.5, -15, 176, -14, 4); stand('T', 107, SEA - .5, -13.2, 182, 17, -5); stand('E', 111, SEA - 1.3, -15, 171, -8, 9); stand('R', 115.4, SEA - .8, -13.4, 190, 12, -10);
  for (const [x, q, w] of [[95.6, 34, 3.2], [99.7, 33.4, 2.8], [108.2, 33, 3.2], [112.4, 32, 3.2]] as const) z.put('Sign, felt', 'timber', moved(block([w, 4.4, .7]), { at: [x, on(x, q) - .6, q - .3] }), FELT);
}
const leaning = (key: keyof typeof SIGN, lean: number, back: number): Prop => z => { const p: Parameters<Zone['put']>[] = []; SIGN[key]({ put: (...a: Parameters<Zone['put']>) => { p.push(a); } } as unknown as Zone); for (const [name, paint, s, o] of p) z.put(name, paint, moved(s as Surface, { turn: [back, 0, lean] }), o); };

/** Who else is about on the beaches: boats for hire on the tide line, that nobody hires; a crab that has found the bucket; and those who fish, or have given it up. */
function beachlife(site: Site, z: Zone, on: (x: number, z: number) => number): void {
  const at = (x: number, q: number, way: number, size = 1, low = 0): Stand => [x, Math.round((on(x, q) - low) * 100) / 100, q, way, size], stand = (prop: Prop, ...p: readonly Stand[]): void => site.props.stand(prop, ...p);
  stand(SWAN, at(-2.4, -5.6, 352, 1, .1), at(-6.9, -5.2, 8, 1, .1), at(-11.6, -5.9, 338, 1, .1)); stand(GULL, [-6.9, on(-6.9, -5.2) + 3.1, -5.9, 60], at(-15.6, -3.2, 120), at(26.6, 14.4, 210), at(-93.4, 31.6, 250)); stand(GULL_CROSS, at(-14.2, -2.2, 300));
  // the board they hang out for them
  const o: V = [-15.8, on(-15.8, -7) - .3, -7], r: V = unit([.94, 0, .3]), f: V = unit(cross(r, [0, 1, 0])), p = (a: number, h: number, k: number): V => add(add(add(o, r, a), [0, h, 0]), f, k); z.put('Boats', 'timber', limbOf([o, add(o, [.05, 2.9, 0])], .1, 4), SEEN); z.put('Boats', 'mustard', all(plate([p(-1.5, 1.7, .12), p(1.5, 1.6, .12), p(1.5, 2.8, .12), p(-1.5, 2.86, .12)], f), plate([p(-1.5, 1.7, .1), p(1.5, 1.6, .1), p(1.5, 2.8, .1), p(-1.5, 2.86, .1)], [-f[0], 0, -f[2]])), SEEN); scrawl(z, 'Boats', 'dark', 'PELICANS', p(-1.3, 1.96, .14), r, 2.6 / wide('PELICANS', 1));
  stand(CRAB, at(23.4, 11.4, 230, .8), at(-90.4, 24.6, 100), at(-58, 22, 40, .7)); stand(ROWBOAT, at(-107.6, 13.4, 252)); stand(CRAB_POTS, at(-111.6, 18.6, 60), at(112.4, 46, 330)); stand(ANCHOR, at(97.6, 13.4, 262, 1, .1)); stand(DRIFTWOOD, at(-78, 5.6, 14, 1, .1), at(103, 10.4, 160, 1, .1)); stand(WEEDS, at(-83, 65.2, 20), at(83.4, 66.6, 140), at(-113.4, 66.4, 80), at(46.6, 14.2, 10, .8)); stand(BUOY, at(110.6, 3.4, 40, 1, .3));
}

export function below(site: Site): void {
  const { plan } = site;
  const on = sands(plan.zone('Beach')); seaWall(plan.zone('Sea wall')); drain(plan.zone('Drain')); dig(plan.zone('The Dig')); wreck(plan.zone('Wreck')); roadBelow(plan.zone('Road below')); landingStage(plan.zone('Landing stage')); lowWalk(plan.zone('Low walk')); slipway(plan.zone('Slipway'));
  piles(site);
  notices(plan.zone('Sea wall')); localsOnly(plan.zone('Road below')); hoardings(plan.zone('Nothing in here')); sandcastle(plan.zone('Sandcastle'), [20.6, sandAt(20.6, 9), 9]);
  { const at = 54.8, p = C.pointAt(road, at), q = C.pointAt(road, at + 3), l = Math.hypot(q[0] - p[0], q[2] - p[2]), way = Math.atan2(q[0] - p[0], -(q[2] - p[2])) * 180 / Math.PI; piano(plan.zone('Piano'), [p[0] + (q[2] - p[2]) / l * 2.2, p[1], p[2] - (q[0] - p[0]) / l * 2.2, Math.round(way * 10) / 10], -1.1 - p[1]); }
  bananas(plan.zone('Banana train')); waiting(site, plan.zone('Landing stage')); lights(site, plan.zone('Light'));
  const [cx, cz] = CAROUSEL.at; horse(plan.zone('Under the carousel'), [cx, on(cx, cz), cz], -1.1); tracks(plan.zone('Beach'), on); paintings(plan.zone('Drain')); parlour(site, plan.zone('The Dig')); nameBoard(plan.zone('Wreck')); beachlife(site, plan.zone('Beach'), on); tideMarks(site, on); ripples(site, on); weed(site, on); site.props.stand(BATHER, [-26.4, on(-26.4, 50.4) - .03, 50.4, 176, 1.1]); sign(site, plan.zone('Beach'), on);
}
