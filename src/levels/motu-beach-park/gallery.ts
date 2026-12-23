import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { hang } from '../../parkKit/pictures';
import type { PutOptions, Zone } from '../../parkKit/plan';
import { painted, stripe } from '../../parkKit/shore';
import { ground, lattice, surface, type Rib, type Surface } from '../../parkKit/surfaces';
import { EAST_COAST, EAST_ROAD, FINALS, GALLERY, SEA, Y } from './lines';
import { canoe, driftwood, parasol, rock, seaArch, surfboard, type Place } from './props/beach';
import { brazier } from './props/event';
import type { Site } from './site';

// THE GALLERY: an aqueduct from the second terrace over the street and along behind the stands, with its feet on the beach. It
// carries a branch of the spring's water to the finals, swells like a set of waves, each longer and higher than the last, and
// breaks as a wave of timber round the platform the finals start from. Its sea-side parapet is ONE line of a hundred and fifty-five
// metres to grind: a kerb, a wall to carve where the road bends, a kerb, a second wall across from the road through the stands, a
// kerb, the lip of the timber wave, and the hubba down the drop.

// ---- the road: metres along it (s), metres to its right (r), a height (y) ----------------------------------------------

const AXIS = C.spline(GALLERY.points.map(p => [p[0], p[2]] as const), { step: .5 }), FAR = C.distances(AXIS), LONG = FAR[FAR.length - 1];
/** A place on the gallery, and the way it runs there. */
const way = (s: number): readonly [Point, number, number] => { const p = C.pointAt(AXIS, s, FAR), a = C.pointAt(AXIS, Math.max(0, s - .8), FAR), b = C.pointAt(AXIS, Math.min(LONG, s + .8), FAR), l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [p, (b[0] - a[0]) / l, (b[2] - a[2]) / l]; };
const spot = (s: number, r: number, y: number): Point => { const [p, x, z] = way(s); return [p[0] - z * r, y, p[2] + x * r]; };
/** Half the road between its parapets, how wide a parapet is, half the body under it. */
const LANE = 3, KERB = .7, HALF = 3.2;

/** Where its piers stand, and THE SET: a crest over every arch and a hollow over every pier. The third crest lies on the arena's axis. */
const SET = [[62.6, 74.2, .45], [74.2, 85.8, .6], [85.8, 98.8, .8], [98.8, LONG, .95]] as const, PIERS = [10, 30, 62.6, 74.2, 85.8, 98.8, LONG - 1], TOWER = { from: 42.4, to: 53.8, a: 45.4, b: 50.6 };
/** The great arch over East road 2 lifts the road too. (Its beginning lies a hair over the terrace it runs out of.) */
const GATE = { a: 11, b: 29, top: 20, to: 32, high: .95 };
const road = (s: number): number => { for (const [a, b, high] of SET) if (s > a && s < b) return Y.second + high * (1 - Math.cos((s - a) / (b - a) * 2 * Math.PI)) / 2; return Y.second + (s < GATE.top ? C.lerp(.02, GATE.high, C.ramp(s, 5, GATE.top)) : GATE.high * C.ramp(s, GATE.to, GATE.top)); };

/** Its doors to the west: to the Grandstand steps, to the crowd's stair, to the Royal road (arena.ts). Each has the height of what begins behind it. */
const beside = (z: number): number => { let a = 40, b = LONG; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (spot(m, -LANE - KERB, 0)[2] > z) a = m; else b = m; } return a; };
const DOORS = [{ a: beside(12.5), b: beside(6.5), y: Y.second, soft: [0, 3] }, { a: beside(-5.5), b: beside(-8.5), y: Y.second, soft: [1.2, 1.2] }, { a: beside(-19.5), b: beside(-28.5), y: Y.second + .5, soft: [2, 2] }] as const;
/** Its street-side parapet comes up out of the road at its beginning, and sinks into it beside its doors and at the platform. */
const curb = (s: number): number => .06 + .44 * C.ramp(s, 0, 3) * C.ramp(s, LONG, LONG - 3) * DOORS.reduce((v, { a, b, soft: [p, q] }) => v * (s <= a ? p ? C.ramp(s, a, a - p) : 1 : s >= b ? q ? C.ramp(s, b, b + q) : 1 : 0), 1);
/** The road's street side: it leans to the height of what begins at a door. */
const side = (s: number, k: number): number => DOORS.reduce((v, { a, b, y }) => v + (y - v) * k * C.ramp(s, a - 1.4, a) * C.ramp(s, b + 1.4, b), road(s));

/** THE ELBOW in the bend and THE EXEDRA across from the Royal road: there the road widens to the sea and its parapet stands up as a wall. */
const WALLS = [{ from: 22, full: 37, less: 46, to: DOORS[0].a, wide: 3.3, high: 1.9, paint: 'lagoon', band: 'band' }, { from: 82.4, full: 90.2, less: 94.4, to: 102.2, wide: 2.3, high: 1.5, paint: 'sun', band: 'band-coral' }] as const;
const bulge = (s: number, key: 'wide' | 'high'): number => WALLS.reduce((v, w) => v + w[key] * C.ramp(s, w.from, w.full) * C.ramp(s, w.to, w.less), 0);
const inner = (s: number): number => LANE + bulge(s, 'wide'), high = (s: number): number => .06 + .44 * C.ramp(s, 0, 3) + bulge(s, 'high');
/** A wall curls as far as it is high; a kerb does not. */
const curl = (h: number): number => Math.max(.04, .92 * h * C.ramp(h, .55, 1.15));

const STOPS: readonly number[] = (() => {
  const must = [0, 3, 8, GATE.top, GATE.to, ...WALLS.flatMap(w => [w.from, w.to]), ...DOORS.flatMap(d => [d.a - d.soft[0], d.a, d.b, d.b + d.soft[1]]), LONG - 3, ...SET.flatMap(([a, b]) => [a, (a + b) / 2]), LONG].sort((p, q) => p - q).filter((v, i, all) => !i || v - all[i - 1] > .005), out: number[] = [];
  must.forEach((a, i) => { const b = must[i + 1] ?? a, n = Math.max(1, Math.ceil((b - a) / (a < SET[0][0] - .1 ? 2.5 : 1.8) - .1)); for (let k = 0; k < n; k++) out.push(a + (b - a) * k / n); });
  return out;
})();
const ix = (s: number): number => STOPS.reduce((best, v, i) => Math.abs(v - s) < Math.abs(STOPS[best] - s) ? i : best, 0);
const edge = (r: (s: number) => number, y: (s: number) => number, stops = STOPS): Curve => ({ closed: false, points: stops.map(s => spot(s, r(s), y(s))) });
const at = (r: number) => (): number => r;

// ---- skins and panes ---------------------------------------------------------------------------------------------------

const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: Point): Point => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lay = (out: Surface, p: Point, n: Point, u: number, v: number): void => { out.positions.push(...p); out.normals.push(...n); out.uvs.push(u, v); };
/** A skin over lines that have the same stations, each strip in its own paint, flat across and smooth along. Lines listed from the right to the left make it look up. */
function skin(z: Zone, name: string, paints: readonly string[], lines: readonly Curve[], o: PutOptions = {}): void {
  for (let k = 0; k + 1 < lines.length; k++) {
    const a = lines[k].points, b = lines[k + 1].points, n = a.length, out = surface(); let far = 0;
    for (let i = 0; i < n; i++) {
      const before = Math.max(0, i - 1), after = Math.min(n - 1, i + 1), p = minus(b[after], b[before]), q = minus(a[after], a[before]), up = unit(cross([p[0] + q[0], p[1] + q[1], p[2] + q[2]], minus(b[i], a[i])));
      if (i) far += Math.hypot(a[i][0] - a[i - 1][0], a[i][2] - a[i - 1][2]);
      lay(out, a[i], up, far, 0); lay(out, b[i], up, far, Math.hypot(...minus(b[i], a[i])));
    }
    lattice(out, n, 2); z.put(name, paints[Math.min(k, paints.length - 1)], out, o);
  }
}
/** A flat pane of four corners that faces a way. */
function plate(out: Surface, corners: readonly [Point, Point, Point, Point], face: Point): void {
  const first = out.positions.length / 3, [a, b, c, d] = corners, n = unit(face), u = unit(minus(b, a));
  for (const p of [a, b, d, c]) { const q = minus(p, a); lay(out, p, n, q[0] * u[0] + q[1] * u[1] + q[2] * u[2], p[1]); }
  lattice(out, 2, 2, first);
}
/** A beam from corner to corner, closed on all six sides: one rides under it. */
function beam(z: Zone, name: string, paint: string, [x0, y0, z0]: Point, [x1, y1, z1]: Point): void {
  const out = surface(), p = (i: number, j: number, k: number): Point => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
  for (const e of [0, 1]) { const n = e * 2 - 1; plate(out, [p(e, 0, 0), p(e, 0, 1), p(e, 1, 1), p(e, 1, 0)], [n, 0, 0]); plate(out, [p(0, e, 0), p(1, e, 0), p(1, e, 1), p(0, e, 1)], [0, n, 0]); plate(out, [p(0, 0, e), p(1, 0, e), p(1, 1, e), p(0, 1, e)], [0, 0, n]); }
  z.put(name, paint, out, { solid: false });
}
/** A flat board: an outline of [across, up] in the upright plane that looks to the west and the east, turned about its foot. */
function board(z: Zone, name: string, paint: string, [x, y, q]: Point, outline: readonly (readonly [number, number])[], turn = 0, thick = .12): void {
  const out = surface(), c = Math.cos(turn), s = Math.sin(turn), n = outline.length, put = (o: number, [a, b]: readonly [number, number]): Point => [x + o, y + b * c - a * s, q + a * c + b * s];
  for (const e of [-1, 1]) { const first = out.positions.length / 3; for (const p of outline) lay(out, put(e * thick / 2, p), [e, 0, 0], p[0], p[1]); for (let i = 1; i + 1 < n; i++) out.indices.push(first, ...(e < 0 ? [first + i, first + i + 1] : [first + i + 1, first + i])); }
  for (let i = 0; i < n; i++) { const a = outline[i], b = outline[(i + 1) % n], [da, db] = [b[1] - a[1], a[0] - b[0]]; plate(out, [put(-thick / 2, a), put(thick / 2, a), put(thick / 2, b), put(-thick / 2, b)], [0, db * c - da * s, da * c + db * s]); }
  z.put(name, paint, out, { solid: false });
}

// ---- its arches -------------------------------------------------------------------------------------------------------

type Floor = (x: number, z: number) => number;
interface Bay { from: number; to: number; /** Its opening. */ a: number; b: number; crown: number; spring: number; /** How full its shoulders are: 2 is round. */ full?: number; /** It leans out so much for each metre down. */ batter?: number; proud?: number; ends?: boolean }
/** A length of the aqueduct's body with an opening in it: two faces and a barrel that follow the road's bend, a ring of pale stones, a keystone. */
function bay(z: Zone, floor: Floor, o: Bay): void {
  const { from, to, a, b, crown, spring, full = 2, batter = 0, proud = 0, ends = false } = o, mid = (a + b) / 2, c = (b - a) / 2, rise = crown - spring, N = c > 6 ? 16 : c > 3.5 ? 12 : 8, top = (s: number): number => road(s) - .66;
  const wide = (s: number, k: number, y: number): number => k * ((k > 0 ? inner(s) + .2 : HALF) + proud + batter * (top(s) - y)), foot = (s: number, k: number): number => { const p = spot(s, wide(s, k, 0), 0); return floor(p[0], p[2]) - 1; };
  const bow = (k: number, more = 0): readonly [s: number, y: number, ds: number, dy: number] => { const e = Math.PI * k / N, co = Math.cos(e), u = Math.sign(co) * Math.abs(co) ** (2 / full), v = Math.abs(Math.sin(e)) ** (2 / full); return [mid - (c + more) * u, spring + (rise + more) * v, Math.sign(co) * Math.abs(u) ** (full - 1) / c, -(v ** (full - 1)) / rise]; };
  const arch = Array.from({ length: N + 1 }, (_, k) => bow(k)), barrel = surface(), rings = surface(), keys = surface();
  for (const e of [-1, 1]) {
    const face = surface(), low: [number, number][] = [[from, foot(from, e)], [a, foot(a, e)], ...arch.map(([s, y]): [number, number] => [s, y]), [b, foot(b, e)], [to, foot(to, e)]];
    for (const [s, y] of low) { const [, x, q] = way(s); for (const h of [top(s), y]) lay(face, spot(s, wide(s, e, h), h), unit([-q * e, batter, x * e]), s, h); }
    lattice(face, low.length, 2); z.put('Gallery arches', 'stone-pale', face);
    // (its ring stands a hand's breadth out of the wall, its keystone further)
    const lip = (s: number, y: number, out: number): Point => spot(s, wide(s, e, y) + e * out, y), first = rings.positions.length / 3;
    for (let k = 0; k <= N; k++) { const [, x, q] = way(bow(k)[0]); for (const [m, n] of [bow(k), bow(k, .62)]) lay(rings, lip(m, n, .1), [-q * e, 0, x * e], k, n); }
    lattice(rings, N + 1, 2, first); const second = rings.positions.length / 3;
    for (let k = 0; k <= N; k++) { const [s, y, ds, dy] = bow(k), [, x, q] = way(s), n = unit([x * ds, dy, q * ds]); for (const out of [.1, -.02]) lay(rings, lip(s, y, out), n, k, out); }
    lattice(rings, N + 1, 2, second);
    const [, kx, kz] = way(mid), K = (s: number, y: number, out = .24): Point => lip(mid + s, y, out), lo = crown - .2, hi = crown + .94;
    plate(keys, [K(-.36, lo), K(.36, lo), K(.52, hi), K(-.52, hi)], [-kz * e, 0, kx * e]); plate(keys, [K(-.36, lo, 0), K(.36, lo, 0), K(.36, lo), K(-.36, lo)], [0, -1, 0]);
    for (const j of [-1, 1]) plate(keys, [K(.36 * j, lo, 0), K(.36 * j, lo), K(.52 * j, hi), K(.52 * j, hi, 0)], [kx * j, 0, kz * j]);
  }
  for (const [s, y, ds, dy] of arch) { const [, x, q] = way(s), n = unit([x * ds, dy, q * ds]); for (const e of [-1, 1]) lay(barrel, spot(s, wide(s, e, y), y), n, s, e * HALF); }
  lattice(barrel, N + 1, 2);
  const shut = (s: number, y: number, j: number): void => { const [, x, q] = way(s), p = (e: number, h: number): Point => spot(s, wide(s, e, h), h); plate(barrel, [p(-1, foot(s, -1)), p(1, foot(s, 1)), p(1, y), p(-1, y)], [x * j, 0, q * j]); };
  shut(a, spring, 1); shut(b, spring, -1); if (ends) { shut(from, top(from), -1); shut(to, top(to), 1); }
  z.put('Gallery arches', 'stone-pale', barrel); z.put('Gallery rings', 'trim', rings, { solid: false }); z.put('Gallery keystones', 'trim', keys, { solid: false });
}
/** A pier: a plinth, a shaft that leans in, a moulding where the arches spring, and from there a pilaster (set back into the masonry) up to the road. */
function pier(z: Zone, floor: Floor, s: number, spring: number, h: number): void {
  const left = spot(s, -HALF - .22, 0), right = spot(s, inner(s) + .42, 0), g = Math.min(floor(left[0], left[2]), floor(right[0], right[2])), top = road(s) - .66, low = C.clamp(spring - .85 - g, .3, 1.02);
  const half: Rib[] = [[h + .42, g - 1.2], [h + .42, g + low - .22], [h + .2, g + low], [h, spring - .7], [h + .24, spring - .5], [h + .24, spring - .06], [h - .12, spring + .06], [h - .12, top]], p = 'stone-pale', t = 'trim';
  z.loft('Gallery piers', [p, p, p, t, t, t, p, p, p, t, t, t, p, p, p], C.curve([right, left]), [...half, ...half.map(([x, y]) => [-x, y] as Rib).reverse()], { crease: 12, capPaint: p });
}

// ---- the beach --------------------------------------------------------------------------------------------------------

/** The line its sand begins at: under the great wave's end, the sea wall's foot, then under the East road (its wall stands well inside its edge), then under the terrace. */
const EDGE = C.curve([[72.6, 0, -60.1], ...EAST_COAST.points, ...C.part(C.reverse(C.offset(EAST_ROAD, t => 1.4 + 1.8 * C.ramp(t, .84, .96), 'right')), .3, 35.4).points, [70.6, 0, 70.6], [70.4, 0, 75], [71.6, 0, 80], [74.6, 0, 85], [79, 0, 89]]);
const SHORE = C.spline([[72, -73], [76, -72], [90, -71], [103, -61], [108.5, -46], [110, -27], [111.5, -8], [114.4, 6], [119, 17], [122, 28], [120, 39.5], [111.4, 52], [101, 63], [94.6, 73], [90, 82], [83, 89]], { step: 4 });
const LAND = C.plot(EDGE, C.reverse(SHORE));
/** What the last wave has not reached. */
const DRY = C.plot(EDGE, C.reverse(C.offset(SHORE, 2.4, 'right')));
/** How high the sand lies against that line: low, a little heaped at the tunnel, up to the street in THE STRAND and under the great arch, low again beside the road, and a planted bank in the corner under the terrace. */
const heap = (x: number, z: number): number => {
  const flat = Y.bank - .015, low = .3 + Math.min(flat - .3, 1.1 * C.ramp(z, 4, 12) * C.ramp(z, 45, 35) + 1.8 * C.ramp(Math.abs((z - 31.6) * .9 - (x - 89.9) * .44), 8.4, 3.9));
  // (beside the East road's first metres it goes up with the road)
  const top = flat + .155 * Math.min(3.4, Math.max(0, z - 41.2)) * C.ramp(x, 93, 89.4);
  return C.lerp(low, top, C.ramp(Math.hypot(x - 88.2, (z - 40.6) * .8), 15, 2.6)) + 3.1 * C.ramp(Math.hypot(x - 75.5, z - 74), 17, 5);
};
const sandAt = (x: number, z: number): number => {
  const a = C.reach(EDGE, x, z), b = C.reach(SHORE, x, z); if (!C.inside(LAND, x, z) && a.distance > .3) return SEA - .16 * b.distance;
  return C.lerp(C.lerp(heap(x, z), SEA, (a.distance / Math.max(.01, a.distance + b.distance)) ** 1.45), SEA - 1.4, C.ramp(z + (x - 78) * .3, 79, 88));
};
/** What is under the gallery: the street, the deck behind the sea wall, or the sand. */
const under: Floor = (x, z) => z > 38 && x < 88.5 || C.reach(EAST_COAST, x, z).distance > .1 && x < C.pointAt(EAST_COAST, C.reach(EAST_COAST, x, z).s)[0] ? Y.bank : sandAt(x, z);

// -------------------------------------------------------------------------------------------------------------------------

export function gallery({ plan }: Site): void {
  aqueduct(plan.zone('Gallery')); platform(plan.zone('Finals platform')); beach(plan.zone('East beach'));
}

function aqueduct(z: Zone): void {
  const last = STOPS.length - 1, cut = (c: Curve, a: number, b: number): Curve => C.between(c, a, b), w = (s: number): number => inner(s) + KERB, lip = edge(inner, s => road(s) + high(s));
  // the walls to carve: upright at their lip, curled as far as they are high
  const right = STOPS.map(s => spot(s, inner(s) - .04, road(s)));
  for (const { from, to, paint, band } of WALLS) {
    const a = ix(from), b = ix(to), h = (i: number): number => high(STOPS[a + i]);
    z.wall('Gallery', { paint, bands: [[.6, band]] }, cut(lip, a, b), { down: 'left', to: (_, p, i) => p[1] - h(i), foot: (_t, _p, i) => curl(h(i)), steepest: 90, vert: true }).points.forEach((p, i) => { right[a + i] = p; });
  }
  const foot: Curve = { closed: false, points: right }, left = edge(at(-LANE), s => side(s, .7)), rim = edge(at(-LANE - KERB), s => side(s, 1)), stone = 'stone-pale';
  // the road, its cornices and its parapets
  skin(z, 'Gallery', [stone, 'trim', stone, 'trim'], [edge(s => inner(s) + .2, s => road(s) - .7), edge(w, s => road(s) - .38), edge(w, road), edge(w, s => road(s) + high(s)), lip]);
  [0, ...WALLS.map(v => ix(v.to))].forEach((a, k) => skin(z, 'Gallery', [stone], [cut(lip, a, k < WALLS.length ? ix(WALLS[k].from) : last), cut(foot, a, k < WALLS.length ? ix(WALLS[k].from) : last)]));
  skin(z, 'Gallery', ['promenade'], [foot, edge(at(-1.2), road), left]);
  skin(z, 'Gallery', ['trim', stone], [rim, edge(at(-LANE - KERB), s => side(s, 1) - .38), edge(at(-HALF), s => road(s) - .7)]);
  const ends = surface(), top = edge(at(-LANE), s => side(s, .7) + curb(s)), out = edge(at(-LANE - KERB), s => side(s, 1) + curb(s)), jamb = (i: number, r: number, e: number, y: (k: number) => number, h: number): void => { const s = STOPS[i], [, x, q] = way(s); plate(ends, [spot(s, LANE * r, y(.7)), spot(s, (LANE + KERB) * r, y(1)), spot(s, (LANE + KERB) * r, y(1) + h), spot(s, LANE * r, y(.7) + h)], [x * e, 0, q * e]); };
  [0, ...DOORS.map(d => ix(d.b))].forEach((a, k) => {
    const b = k < DOORS.length ? ix(DOORS[k].a) : last;
    skin(z, 'Gallery', [stone, 'trim', stone], [left, top, out, rim].map(c => cut(c, a, b)));
    for (const [i, e] of [[a, -1], [b, 1]]) jamb(i, -1, e, j => side(STOPS[i], j), curb(STOPS[i]));
    if (k < DOORS.length) skin(z, 'Gallery', ['promenade'], [left, rim].map(c => cut(c, b, ix(DOORS[k].b))));
    // (what is ground on begins where it is a hand high)
    const grind = cut(top, a, b), soft = k ? DOORS[k - 1].soft[1] : 3, tail = k < DOORS.length ? DOORS[k].soft[0] : 3; z.rail(C.part(grind, soft * .45, C.lengthOf(grind) - Math.max(.15, tail * .45)), { bare: true, name: 'Parapet' });
  });
  jamb(0, 1, -1, () => road(0), high(0)); z.put('Gallery', stone, ends);
  z.rail(C.join(C.part(lip, 1.4, 1e3), CREST, HUBBA), { bare: true, name: 'The long line' });
  // the water it carries, and a line of foam on every crest: there he pops
  for (const [paint, half, over] of [['white', 1.3, .03], ['lagoon-floor', 1.06, .05]] as const) skin(z, 'Aqueduct water', [paint], [edge(at(half), s => road(s) + over), edge(at(-half), s => road(s) + over)], { solid: false, shadow: false });
  for (const s of [GATE.top, ...SET.map(([a, b]) => (a + b) / 2)]) for (const [back, thick] of [[-.7, .3], [0, .2], [.6, .12]]) {
    const foam = surface(); for (let k = 0; k <= 6; k++) { const r = 1.06 * (1 - k / 3), t = s + back + .55 * (1 - (k / 3 - 1) ** 2); for (const e of [thick / 2, -thick / 2]) lay(foam, spot(t + e, r, road(t + e) + .065), [0, 1, 0], r, e); }
    lattice(foam, 7, 2); z.put('Aqueduct water', 'white', foam, { solid: false, shadow: false });
  }

  // (it leaves the stream on the second terrace, over whose edge it lies)
  const branch = C.spline([[61.9, 57], [63.6, 53.5], [66, 52.12], [66.75, 51.97]], { step: 1.1, y: Y.second });
  for (const [paint, half, over] of [['white', 1.3, .03], ['lagoon-floor', 1.06, .05]] as const) z.loft('Aqueduct water', paint, C.lift(branch, (t, p) => p[1] + over + .04 * (1 - C.ramp(t, .6, 1))), q => { const w = half + .5 * (1 - q) ** 2; return [[w, 0], [-w, 0]]; }, { closed: false, solid: false, shadow: false });

  // its body: the arch over the terrace's wall, the great arch over the street, the arch of the Strand, the gate tower, the door's arch, the Set
  bay(z, under, { from: .9, to: PIERS[0], a: 4.3, b: 9, crown: 8.7, spring: 5.9 });
  // (a pane inside the abutment, before the terrace wall's lip: without it the board takes the road's beginning for a deck to drop in from)
  const inside = surface(), [, ix2, iz2] = way(2.6); plate(inside, [spot(2.6, -3.6, 8.2), spot(2.6, 3.6, 8.2), spot(2.6, 3.6, Y.second - .1), spot(2.6, -3.6, Y.second - .1)], [ix2, 0, iz2]); z.put('Gallery arches', stone, inside);
  bay(z, under, { from: PIERS[0], to: PIERS[1], a: GATE.a, b: GATE.b, crown: 9.5, spring: 6.4, full: 2.7 });
  bay(z, under, { from: PIERS[1], to: TOWER.from + .1, a: 31, b: 42.1, crown: 8.55, spring: 3.1 });
  bay(z, under, { ...TOWER, crown: 8.1, spring: 5.5, batter: .06, proud: .3, ends: true });
  bay(z, under, { from: TOWER.to - .1, to: PIERS[2], a: 54.1, b: 61.6, crown: 8.5, spring: 4.75 });
  SET.forEach(([a, b], k) => { const c = road((a + b) / 2) - 1.05; bay(z, under, { from: a, to: b, a: a + 1, b: b - (k === 3 ? 2 : 1), crown: c, spring: c - (b - a - (k === 3 ? 3 : 2)) / 2 }); });
  PIERS.forEach((s, k) => pier(z, under, s, [5.9, 3.15, 4.2, 4.2, 3.85, 3.8, 3.8][k], 1.07));
}

// ---- the platform -----------------------------------------------------------------------------------------------------

const DROP = { south: -48.2, north: -60.4, foot: 77.4, fall: [-52.3, -56.3] } as const;
/** The timber wave's lip: it goes on from the parapet, stands up on a quarter of a circle that is carved at full speed, and runs down as the hubba beside the drop: one slope from the crest to the deck. */
const FALL = .635, CREST = ((): Curve => {
  const { west, y } = FINALS, r = -DROP.north - 47.7, n = 14, p = spot(LONG, LANE, y + .5);
  return { closed: false, points: [p, [west + r, y + .52, -46.4], ...Array.from({ length: n + 1 }, (_, i): Point => { const q = i / n, a = q * Math.PI / 2, x = west + r * Math.cos(a); return [x, Math.min(y + .55 + 1.95 * C.ramp(q, 0, .45), 3.8 + FALL * (x - DROP.foot)), -47.7 - r * Math.sin(a)]; })] };
})();
const HUBBA = C.curve([[FINALS.west, 3.8 + FALL * (FINALS.west - DROP.foot), DROP.north], [DROP.foot, 3.8, DROP.north], [75, 3.8, DROP.north]]);

function platform(z: Zone): void {
  const { west, south, y } = FINALS, name = 'Finals platform', to = Y.bank, drop = { down: 'left', to, steepest: 38, foot: 5, crown: 3.4 } as const, [f0, f1] = DROP.fall, lip = (a: number, b: number): Curve => C.curve([[west, y, a], [west, y, b]]);
  const foot = z.wall(name, { paint: 'lagoon', bands: [[.6, 'band']] }, CREST, { down: 'left', to: y, foot: (_, p) => curl(p[1] - y), steepest: 90, vert: true });
  z.loft(name, 'timber', CREST, [[1.15, -.3], [1.15, 0], [0, 0]], { closed: false });
  const feet = C.curve(C.reverse(foot).points.map((p): Point => [Math.max(west, p[0]), p[1], p[2]])); // (from the drop's edge on)
  const deck = C.plot([west, y, south], lip(DROP.south, f0 + .35), lip(f0, f1), lip(f1 - .35, feet.points[0][2]), feet, [94.5, y, south]); z.ground(name, 'deck', deck, [], { spacing: 5 }); stripe(z, name, 'timber', C.straight([94.6, y, south + .03], [100.6, y, south + .03], 1e3), .22, -.03); // (and a board under its joint with the road)
  const below = ground(C.lift(C.plot([west, y, south], C.reverse(CREST)), y - .72), [], { spacing: 1e3 }); below.normals = below.normals.map(v => -v); for (let i = 0; i < below.indices.length; i += 3) [below.indices[i], below.indices[i + 1]] = [below.indices[i + 1], below.indices[i]]; z.put('Finals floor', 'timber', below);
  // THE DROP: the water falls down the middle of it; steps on one side, the hubba on the other
  P.ramp(z, name, 'ply', lip(DROP.south, f0 + .35), { ...drop, coping: false, side: 'timber', open: ['last'] }); P.ramp(z, name, 'ply', lip(f1 - .35, DROP.north), { ...drop, coping: false, side: 'timber', open: ['first'] });
  for (const [a, b, paint] of [[f0 + .35, f0, 'white'], [f0, f1, 'falls'], [f1, f1 - .35, 'white']] as const) z.wall(name, paint, lip(a, b), { ...drop, to: to + .015 });
  z.face(`${name} back`, 'timber', lip(DROP.south, DROP.north), to, 'right');
  const steps = P.stairs(z, 'Finals steps', { at: [west, (south + DROP.south) / 2], top: y, way: 270, width: south - DROP.south, steps: 28, rise: 6.4 / 28, run: .31, paint: { tread: 'deck-pale', riser: 'timber', side: 'timber' } });
  P.handrail(z, steps, -.2, { before: 1.6, after: .5 });
  P.ledge(z, 'Finals hubba', { top: 'trim', side: 'timber' }, C.offset(HUBBA, .5, 'right'), { width: 1, base: (_, p) => p[0] > 80 ? -1.6 : to, edges: 'none' });
  // the water runs on over the platform, and spreads over the deck into the mouth
  const run = C.spline([[98.2, -45], [97.8, -48.8], [95.7, -52.2], [92.3, -54], [88.5, (f0 + f1) / 2]], { step: 1.4, y }), wide = (q: number): number => C.lerp(1.06, (f0 - f1) / 2, C.ramp(q, .2, 1));
  for (const [paint, more, over] of [['white', .3, .03], ['lagoon-floor', 0, .05]] as const) {
    z.loft('Aqueduct water', paint, C.raise(run, over), q => [[wide(q) + more, 0], [-wide(q) - more, 0]], { closed: false, solid: false, shadow: false });
    const fan = (from: number, end: number, e: number): Curve => ({ closed: false, points: Array.from({ length: 8 }, (_, i): Point => { const q = i / 7; return [C.lerp(DROP.foot + .5, end < -50 ? 71.9 : 72.36, q), to + over + .02, C.lerp(from, end, q ** 1.6) + e * more]; }) });
    skin(z, 'Aqueduct water', [paint], [fan(f1, -59.1, -1), fan(f0, -45.3, 1)], { solid: false, shadow: false });
  }

  // THE CURL: behind the lip the timber wave climbs on and breaks over whoever grinds it. (It stands well back from the lip: the camera
  // that follows him runs outside the circle he is on.)
  const swell = (q: number): number => C.ramp(q, .06, .42) * C.ramp(q, .96, .64), hue = (n: number, paint: string): string[] => Array.from({ length: n }, () => paint);
  z.loft('Finals curl', [...hue(7, 'lagoon'), ...hue(2, 'white'), ...hue(5, 'deck-grey'), ...hue(2, 'timber')], CREST, (q, p) => {
    const k = swell(q), over = C.ramp(k, .62, 1), h = p[1] - y + .75, face = ([[.42, 0], [1.15, .32], [1.85, 1.1], [2.2, 2.15], [2.1, 3.2], [1.6, 4], [.75, 4.5], [-.35, 4.55]] as const).map(([r, u], i): Rib => [.42 + (r - .42) * (i < 5 ? k : k * over), .02 + u * k]);
    return [...face, [.38 - 1.6 * k * over, .02 + 4 * k], [.38 - .6 * k * over, .06 + 4.95 * k], [.5 + .8 * k * over, .08 + 5 * k], [.55 + 1.75 * k, .08 + 4.4 * k], [.6 + 2.3 * k, .06 + 3.3 * k], [.62 + 2.4 * k, .05 + 2 * k], [.9 + 1.7 * k, -.35 * h], [.45, -h], [0, -h]];
  }, { crease: 34, solid: false });
  z.face('Finals net', 'net-cream', C.raise(C.offset(C.join(C.part(CREST, 1.5, 1e3), C.part(HUBBA, 0, 9)), 1.05, 'right'), 3.4), (_, p) => p[1] - 4.2, 'left', { visible: false, shadow: false });
  // (where the wave is low one sees what holds him: ropes between posts that stand on its outer edge)
  const edge = C.offset(C.join(C.part(CREST, 1.5, 1e3), C.part(HUBBA, 0, 9)), 1.26, 'right'), all = C.lengthOf(edge);
  for (const [a, b] of [[0, 5.6], [all - 12.6, all]] as const) {
    const line = C.part(edge, a, b), long = C.lengthOf(line), n = Math.round(long / 2.8);
    for (const up of [.8, 1.75, 2.7]) z.loft('Finals ropes', 'cream', C.raise(line, up), [[.045, -.03], [0, .05], [-.045, -.03]], { solid: false, shadow: false });
    for (let i = 0; i <= n; i++) { const [px, py, pz] = C.pointAt(line, long * i / n); z.box('Finals ropes', { top: 'white', side: 'timber' }, [px, pz], [.2, .2], py + 3, py - .5, { solid: false }); }
  }

  // THE GATE of the finals: two prows, the sign, and a crown of boards; two fires beside it
  const x = west + .8, [s, n] = [-49.1, -62], mid = -54.95;
  for (const [q, e] of [[s, 1], [n, -1]]) z.tube('Finals gate', 'timber', C.curve([[0, -1.6], [.05, 0], [-.08, 2], [-.05, 4], [.3, 5.7], [.95, 7], [1.75, 7.9], [2.7, 8.4]].map(([o, h]): Point => [x, y + h, q + o * e])), t => C.lerp(.4, .34, t) * (1 - C.ramp(t, .45, 1.04)) + .03, { sides: 8 });
  for (const [h, long] of [[4.62, .5], [6.95, .1]]) beam(z, 'Finals gate', 'timber', [x - .18, y + h - .2, n - long], [x + .18, y + h + .2, s + long]);
  beam(z, 'Finals gate sign', 'coral', [x - .13, y + 4.86, mid - 3.8], [x + .13, y + 6.72, mid + 3.8]);
  for (const [o, faces] of [[-.13, 270], [.13, 90]]) hang(z, 'Finals gate sign', 'sign-start', [x + o, y + 4.95, mid], faces, { wide: 6.8, tall: 1.7 });
  ['coral', 'yellow', 'navy', 'yellow', 'coral'].forEach((paint, k) => { const l = [2.9, 3.3, 3.6, 3.3, 2.9][k]; board(z, 'Finals boards', paint, [x + (k % 2 ? .1 : -.1), y + 6.7, mid + (k - 2) * 1.15], [[-.2, 0], [-.36, .1], [-.46, .34], [-.44, .6], [-.3, .84], [-.12, .96], [0, 1], [.12, .96], [.3, .84], [.44, .6], [.46, .34], [.36, .1], [.2, 0]].map(([a, b]) => [a * 1.1, b * l] as const).reverse(), (k - 2) * .27); });
  beam(z, 'Finals fire stand', 'timber', [x - .8, y - .5, n - 2.4], [x + 1.6, y, n + .6]);
  for (const p of [[x + .4, y, n - 1.5, 270], [90.6, y, -42.9, 270]] as const) brazier(z, 'Finals fire', p);
  // it stands on braced piles over the beach
  z.face(`${name} side`, 'timber', C.curve([[94.7, y, south], [west, y, south]]), y - .75, 'left');
  const outer = C.offset(CREST, .8, 'left'), piles = [1.6, 6.8, 12, 17.2, 21.8].map(d => C.pointAt(outer, d)), pile = (p: Point): void => z.turned('Finals pile', 'timber', [p[0], p[2]], [[.36, 0], [.29, y - .7 - (SEA - 2)]], { y: SEA - 2, sides: 7 });
  for (const p of [...piles, [94.8, 0, south - .6], [95, 0, -53], [89.1, 0, -59.6], [90.2, 0, n - 1.9]] as const) pile([p[0], 0, p[2]]);
  piles.forEach((p, i) => { const q = piles[i + 1]; if (q) for (const [u, v] of [[2.4, 8.4], [8.4, 2.4]]) z.tube('Finals brace', 'timber', C.curve([[p[0], u, p[2]], [q[0], v, q[2]]]), .13, { sides: 4 }); });
}

// ---- the east beach -----------------------------------------------------------------------------------------------------

/** THE SHORE BREAK: the last wave of the set, run up on the sand in front of the tunnel. Whoever shoots out of there at 24 m/s goes round
 * on its face, and down the strand. */
const BREAK = ((): Curve => {
  const line = C.spline([[111.6, 47], [116.4, 43], [120.2, 37.4], [121.6, 30.8], [120.2, 24.4], [116.4, 19.4], [111, 16.8], [104.6, 16.2]], { step: 1.7 }), long = C.lengthOf(line);
  return C.lift(line, (t, p) => C.lerp(sandAt(p[0], p[2]) - .5, -.7, C.ramp(t * long, 0, 9) * C.ramp(t * long, long, long - 8)));
})();
function shoreBreak(z: Zone): void {
  const name = 'Shore break', inner = C.offset(BREAK, 3, 'left'), floor = (i: number): number => Math.min(BREAK.points[i][1] - .05, sandAt(inner.points[i][0], inner.points[i][2])), high = (i: number): number => BREAK.points[i][1] - floor(i);
  z.wall(name, { paint: 'wave', bands: [[.4, 'foam']] }, BREAK, { down: 'left', to: (_t, _p, i) => floor(i), foot: (_t, _p, i) => Math.max(.3, curl(high(i))), steepest: 90, vert: true }); z.coping(C.part(BREAK, 7, C.lengthOf(BREAK) - 7), 'left');
  // (at both ends, where it is lower than a knee, sand is washed up against its back)
  const low = BREAK.points.map((_, i) => i).filter(i => high(i) < .42), split = low.findIndex((i, k) => k > 0 && i > low[k - 1] + 1);
  for (const end of [low.slice(0, split), low.slice(split)]) z.loft(`${name} bank`, 'sand', { closed: false, points: end.map(i => BREAK.points[i]) }, (_t, _p, k) => [[-.004, -.012], [1.7 * high(end[k]) + .1, -high(end[k]) - .25]], { closed: false, rock: true });
  // its crest leans over the lip in a hand of foam, and its back runs down into the sea
  const tall = BREAK.points.map((_, i) => i).filter(i => high(i) > .22), from = tall[0], till = tall[tall.length - 1] + 1;
  z.loft(`${name} crest`, ['foam', 'wave', 'wave', 'foam', 'foam', 'wave-back', 'wave-back', 'wave-back'], { closed: false, points: BREAK.points.slice(from, till) }, (_t, p, i) => {
    const k = Math.min(1, high(i + from) / 3), finger = .22 * Math.abs(Math.sin(i * 1.9));
    return ([[0, 0], [.7, .02], [1.1, .6], [.9, 1.25], [.35 - finger, 1.6 + finger], [1.15, 1.75], [2.1, 1.05], [3.4, -.6]] as const).map(([r, u]): Rib => [r * k, u * k]).concat([[5.4 * k, Math.max(SEA - .6 - p[1], -8 * k - .5)]]);
  }, { crease: 40, solid: false });
}

function beach(z: Zone): void {
  const near: Curve = { closed: false, points: EDGE.points.map(p => [p[0], sandAt(p[0], p[2]), p[2]] as Point) }, far = C.lift(C.offset(SHORE, 8, 'left'), SEA - 1.6);
  const tide = C.lift(C.offset(C.part(SHORE, 13, C.lengthOf(SHORE) - 5), 2.4, 'right'), (_, p) => sandAt(p[0], p[2]));
  painted(z, 'East beach', C.plot(near, C.reverse(far)), [], { spacing: 4.5, lines: [tide], relief: (x, q) => sandAt(x, q) }, (x, q) => C.inside(DRY, x, q) ? 'sand' : 'wet-sand');
  const a = spot(48, -5.75, 0), b = spot(48, 8.4, 0), low = sandAt(b[0], b[2]) + .07, line = C.lift(C.straight(a, b, 1.3), (t, p) => Math.max(sandAt(p[0], p[2]) + .14, C.lerp(Y.bank, low, C.ramp(t, -.06, 1.06))));
  P.strip(z, 'Beach ramp', 'deck-pale', line, 4.6, { thick: 2.4, side: 'timber' });

  for (const [name, q, wide, tall] of [['mural-palms', -10.4, 8.6, 2.3], ['tag-go', -22, 3.7, 2.6], ['mural-deck', -34, 7, 2.45], ['tag-honu', -.8, 5.4, 2.5]] as const) hang(z, 'Sea wall painting', name, [C.pointAt(EAST_COAST, C.reach(EAST_COAST, 96, q).s)[0] + .03, .55, q], 90, { wide, tall, lift: .05 });
  shoreBreak(z);

  // what the sea and the sun have left on it: a canoe turned over, a log, boards in the sand, a parasol; rocks in threes
  const on = (x: number, q: number, turn = 0, sunk = 0): Place => [x, sandAt(x, q) - sunk, q, turn];
  canoe(z, 'Canoe', on(108, 50.6, 30, .12), { turned: true, seed: 2 }); driftwood(z, 'Log', on(94.2, 54.1, 300, .06), { length: 8, grind: true, seed: 3, paint: 'driftwood' });
  parasol(z, 'Parasol', on(98.4, 50.4, 200), { colours: ['coral', 'white'], seed: 2 });
  ([[96.8, 53.4, 1, 14], [98, 54.2, 3, -8], [99.4, 54.2, 6, 20]] as const).forEach(([x, q, shape, turn]) => surfboard(z, 'Board', on(x, q, 210 + turn), { stand: 'upright', shape, seed: shape }));
  for (const [x, q, size, seed] of [[117.6, 13.4, 3.8, 3], [114.6, 9.6, 2.3, 8], [116.4, 7.4, 1.6, 5], [110.4, -21, 3.2, 6], [111.6, -25, 1.9, 2], [96.4, 76, 4.2, 9], [93.4, 80, 2.6, 4], [99.4, 71.6, 1.7, 7], [86.6, 66.6, 2.4, 11]] as const) rock(z, 'Rock', on(x, q, seed * 40, size * .12), { size, seed, rock: true });
  seaArch(z, 'Sea arch', [133, SEA, 35, 262], { height: 17, span: 11, seed: 4, palms: 1 });
  // (the terraces' Sea loop goes round two of them: their crowns stay under its road)
  for (const [x, q, rise] of [[81.2, 77.9, 7], [79.6, 76.2, 5.2], [90.6, 66.2, 10.8], [92.2, 68.2, 7.6], [106.6, 34.4, 10.4], [108.2, 37, 8.4], [108.6, 6.4, 11.4], [110, 1.6, 9.2], [107.2, -9.6, 10.6]] as const) z.palm(on(x, q).slice(0, 3) as unknown as Point, rise);
  for (const [kind, x, q, size] of [['broadleaf', 82, 65.6, 2.4], ['fern', 84.6, 64.6, 2], ['flowers', 80, 64.8, 1.6], ['broadleaf', 82.4, 76.4, 2.6], ['fern', 79.4, 78.6, 1.9], ['fern', 88.8, 67.8, 1.7], ['fern', 107, 36, 1.8], ['broadleaf', 109.2, 5, 1.9], ['fern', 87.4, 58.4, 1.6]] as const) z.plant(kind, on(x, q).slice(0, 3) as unknown as Point, size);
}
