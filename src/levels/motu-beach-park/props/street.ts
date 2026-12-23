import * as C from '../../../parkKit/curves';
import type { Curve, Point } from '../../../parkKit/curves';
import type { PutOptions, Stand, Zone } from '../../../parkKit/plan';
import { loft, surface, tube, type LoftOptions, type Rib, type Surface } from '../../../parkKit/surfaces';
import { body, box, framed, type Place } from './town';

// MOTU BEACH: what stands in the town's streets, on its promenades and on its beach.
//
// One family, and one kind of each thing: charcoal steel, oiled timber, pale concrete, cream canvas. A place is the middle of a thing's
// foot on level ground and the way its front looks (0 north, 90 east, 180 south); right and left are those of whoever looks at its front.
// A line lies on the ground too, under the middle of what is carried along it. No line of anything here is ground on.
// What is wanted in many places is built once and repeated: `z.repeat(places, (q, p) => seat(q, 'Seat', p as Place))`. Only what is made of
// many equal parts (bicycle racks, railings, pergolas) is called for each place by itself: it repeats its parts, and within a repeat all of
// them would be built out. What nobody can reach takes `solid: false`.
// Boards that lie side by side have two names by turns (`middle`, `panel`): ink is drawn between them.

type Frame = ReturnType<typeof framed>;
type Span = readonly [from: number, to: number];
type Own = readonly [right: number, up: number, out: number];
const SEEN: PutOptions = { solid: false }, LIGHT: PutOptions = { solid: false, shadow: false }, FELT: PutOptions = { visible: false, shadow: false };
const RAD = Math.PI / 180, WALLS = [0, 1, 2, 3], OPEN = [0, 1, 2, 3, 4], HUNG = [0, 1, 2, 3, 5];

// ---- how these things are made

/** Some of a thing's own points, where it stands. */
const set = (at: Frame, ...points: readonly Own[]): Point[] => points.map(p => at(p));
/** A flat piece inside a ring of corners (with no bay in it), looking the way it is told. */
function plate(s: Surface, ring: readonly Point[], way: Point): void {
  const f = s.positions.length / 3, [a, b, c] = ring, u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]);
  const on = (u[1] * v[2] - u[2] * v[1]) * way[0] + (u[2] * v[0] - u[0] * v[2]) * way[1] + (u[0] * v[1] - u[1] * v[0]) * way[2] >= 0;
  for (const p of ring) { s.positions.push(...p); s.normals.push(...way); s.uvs.push(p[0], p[2]); }
  for (let k = 1; k < ring.length - 1; k++) s.indices.push(f, ...(on ? [f + k, f + k + 1] : [f + k + 1, f + k]));
}
/** A skin over rings of corners that are listed the same way round, with a lid on the last of them and, where asked, a floor under the first.
 * A ring on one spot makes a point. `round`: the light runs on round it. */
function skin(s: Surface, rings: readonly (readonly Point[])[], o: { foot?: boolean; lid?: boolean; round?: boolean } = {}): Surface {
  const { foot = false, lid = true, round = false } = o, n = rings[0].length, all = rings.flat(), mid = [0, 1, 2].map(k => all.reduce((a, p) => a + p[k], 0) / all.length), first = s.indices.length;
  const put = (p: Point): number => { s.positions.push(...p); s.normals.push(0, 1, 0); s.uvs.push(p[0], p[2]); return s.positions.length / 3 - 1; }, own = (i: number, k: number): number => s.positions[i * 3 + k];
  const tri = (...t: [number, number, number]): void => { if (t.every((a, i) => Math.hypot(...[0, 1, 2].map(k => own(a, k) - own(t[(i + 1) % 3], k))) > .004)) s.indices.push(...t); };
  rings.slice(1).forEach((up, i) => {
    const low = rings[i], A = round ? low.map(put) : [], B = round ? up.map(put) : [];
    for (let k = 0; k < n; k++) { const m = (k + 1) % n, [a, b, c, d] = round ? [A[k], A[m], B[m], B[k]] : [low[k], low[m], up[m], up[k]].map(put); tri(a, b, c); tri(a, c, d); }
  });
  for (const ring of [...(lid ? [rings[rings.length - 1]] : []), ...(foot ? [[...rings[0]].reverse()] : [])]) { const a = ring.map(put); for (let k = 1; k < n - 1; k++) tri(a[0], a[k], a[k + 1]); }
  let out = 0; for (let i = first; i < s.indices.length; i += 3) { const [a, b, c] = [0, 1, 2].map(j => [0, 1, 2].map(k => own(s.indices[i + j], k) - mid[k])); out += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  if (out < 0) for (let i = first; i < s.indices.length; i += 3) [s.indices[i + 1], s.indices[i + 2]] = [s.indices[i + 2], s.indices[i + 1]];
  return s;
}
/** An upright post `r` to the right and `out` in front: how thick it is at each height, from its foot up. */
const post = (s: Surface, at: Frame, [r, out]: Span, rings: readonly (readonly [thick: number, up: number])[], sides = 6, o: { foot?: boolean; lid?: boolean } = {}): Surface =>
  skin(s, rings.map(([w, u]) => Array.from({ length: sides }, (_, k) => { const a = (k + .5) / sides * 2 * Math.PI; return at([r + Math.cos(a) * w, u, out + Math.sin(a) * w]); })), { round: sides > 5, ...o });
/** A thin bar through some of a thing's own points. (`shut`: its two ends are seen, and closed.) */
const rod = (at: Frame, points: readonly Own[], thick: number, sides = 4, shut = false): Surface => tube(C.curve(set(at, ...points)), thick, sides, shut);
/** A square let into the ground: a frame `wide` across, and what lies within it at the same height, side by side with it and never over it. */
function inlay(z: Zone, at: Frame, half: number, wide: number, up: number, frame: readonly [name: string, paint: string], field: readonly [name: string, paint: string]): void {
  const s = surface(), h = half, i = half - wide; carry(z, ...frame, C.curve([[-h, -h], [h, -h], [h, h], [-h, h]].map(([r, d]) => at([r, 0, d])), true), [[0, 0], [0, up], [wide, up]], { closed: false, faces: 'up', ...LIGHT });
  z.put(...field, box(s, at, [-i, i], [0, up], [-i, i], [4]), LIGHT);
}
/** A section seen from a thing's right side ([out, up], round it) carried across the thing from `r0` to `r1`. */
const across = (z: Zone, name: string, paint: string | readonly string[], at: Frame, [r0, r1]: Span, ribs: readonly Rib[], o: PutOptions & { closed?: boolean; capPaint?: string } = {}): void =>
  z.loft(name, paint, C.curve([at([r0, 0, 0]), at([r1, 0, 0])]), ribs, { crease: 1, ...o });
/** Where a line turns a corner its two runs share points, and would share one light along their whole length: here each gets points of its own. (`near`: how alike two faces look that go on sharing.) */
function crisp(s: Surface, near = .75): Surface {
  const { positions: p, indices: t } = s, out = surface(), made = new Map<number, number[]>(), at = (i: number, k: number): number => p[i * 3 + k];
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [t[i], t[i + 1], t[i + 2]], u = [0, 1, 2].map(k => at(b, k) - at(a, k)), v = [0, 1, 2].map(k => at(c, k) - at(a, k)), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (const j of [a, b, c]) {
      const own = made.get(j) ?? made.set(j, []).get(j)!; let id = own.find(q => (out.normals[q * 3] * n[0] + out.normals[q * 3 + 1] * n[1] + out.normals[q * 3 + 2] * n[2]) / l > near);
      if (id === undefined) { own.push(id = out.positions.length / 3); out.positions.push(at(j, 0), at(j, 1), at(j, 2)); out.normals.push(n[0] / l, n[1] / l, n[2] / l); out.uvs.push(s.uvs[j * 2], s.uvs[j * 2 + 1]); }
      out.indices.push(id);
    }
  }
  return out;
}
/** A section ([right, up], round it) carried along a line. */
function carry(z: Zone, name: string, paint: string, line: Curve, ribs: readonly Rib[], o: PutOptions & LoftOptions = {}): void {
  const { sides, caps } = loft(line, ribs, { crease: 1, ...o }); z.put(name, paint, [...sides, ...(caps ? [caps] : [])].map(s => crisp(s)), o);
}
/** The same open below ([right, up], from its right foot over to its left one), with its two ends closed. */
function run(z: Zone, name: string, paint: string, line: Curve, ribs: readonly Rib[], o: PutOptions = {}): void {
  carry(z, name, paint, line, ribs, { closed: false, faces: 'up', ...o }); ends(z, name, paint, line, ribs, o);
}
function ends(z: Zone, name: string, paint: string, line: Curve, ribs: readonly Rib[], o: PutOptions): void {
  const way = C.sideways(line, 'right'), n = line.points.length, s = surface(); if (line.closed) return;
  for (const i of [0, n - 1]) { const p = line.points[i], q = line.points[i ? n - 2 : 1]; plate(s, ribs.map(([r, u]): Point => [p[0] + way[i][0] * r, p[1] + u, p[2] + way[i][1] * r]), [p[0] - q[0], 0, p[2] - q[2]]); }
  z.put(name, paint, s, o);
}
/** Places along a line about so far apart, one at each end. Each looks to the line's right, so that its own right runs along the line. */
function along(line: Curve, every: number, inset = 0): Place[] {
  const at = C.distances(line), long = at[at.length - 1], n = Math.max(1, Math.round((long - 2 * inset) / every));
  return Array.from({ length: n + (line.closed ? 0 : 1) }, (_, i) => { const m = inset + (long - 2 * inset) * i / n; return [...C.pointAt(line, m, at), heading(C.pointAt(line, m - .2, at), C.pointAt(line, m + .2, at))]; });
}
const heading = (a: Place | Point, b: Place | Point): number => Math.atan2(b[0] - a[0], a[2] - b[2]) / RAD + 90;
/** What comes again within a thing: as copies, or built out where the thing itself is being repeated. */
function again(z: Zone, places: readonly Place[], make: (z: Zone, place: Place) => void): void {
  if (z.plan.groups.some(g => g.nm === 'Repeated')) for (const p of places) make(z, p); else z.repeat(places as readonly Stand[], (q, p) => make(q, p as Place));
}

// ---- lights

/** THE STREET LIGHT, one kind for the whole town: a slim post in a sleeve, and on one arm or two a flat head that looks down. 8.6 high; its head
 * reaches 2.2 out to where it faces (with two arms as far behind it), .48 wide. Its post is solid. In a row about every 24 metres; `height: 6` in a side street. */
export function streetLight(z: Zone, name: string, place: Place, o: { arms?: 1 | 2; height?: number; reach?: number; paint?: string; solid?: boolean } = {}): void {
  const { arms = 1, height: H = 8.6, reach = 2.2, paint = 'dark', solid = true } = o, at = framed(place), shaft = surface(), head = surface(), light = surface();
  post(shaft, at, [0, 0], [[.15, 0], [.15, 1.15]]); post(shaft, at, [0, 0], [[.095, 1.15], [.07, H]]);
  for (const k of arms === 2 ? [1, -1] : [1]) {
    const to = (a: number, b: number): Span => k > 0 ? [a, b] : [-b, -a];
    box(head, at, [-.05, .05], [H - .19, H - .09], to(.04, reach - 1.2)); box(head, at, [-.24, .24], [H - .2, H - .08], to(reach - 1.3, reach)); box(light, at, [-.17, .17], [H - .23, H - .2], to(reach - 1.16, reach - .12), HUNG);
  }
  z.put(name, paint, shaft, { solid }); z.put(solid ? `${name} head` : name, paint, head, SEEN); z.put(`${name} light`, 'lamp', light, LIGHT);
}

/** The same light at the height of a hip, for paths and planting: a square post with a flat head to where it faces. 1.3 high, .24 x .75. Its post is solid. Every 6 to 8 metres. */
export function pathLight(z: Zone, name: string, place: Place, o: { height?: number; paint?: string; solid?: boolean } = {}): void {
  const { height: H = 1.3, paint = 'dark', solid = true } = o, at = framed(place), s = surface(), head = surface(), light = surface();
  box(s, at, [-.09, .09], [0, H - .08], [-.09, .09], WALLS); box(head, at, [-.12, .12], [H - .1, H], [-.12, .63]); box(light, at, [-.08, .08], [H - .13, H - .1], [.16, .57], HUNG);
  z.put(name, paint, s, { solid }); z.put(solid ? `${name} head` : name, paint, head, SEEN); z.put(`${name} light`, 'lamp', light, LIGHT);
}

// ---- places to sit

/** THE TOWN'S BENCH: planks of timber on blocks of concrete, with a back that leans on steel. `long` metres (4.4) and 1.17 deep (.43 before its place, .74 behind it), its seat .72 high, its back 1.4.
 * It is a place to sit: nothing of it is ground on. Solid as one plain body. */
export function seat(z: Zone, name: string, place: Place, o: { long?: number; back?: boolean; wood?: string; solid?: boolean } = {}): void {
  const { long = 4.4, back = true, wood = 'timber', solid = true } = o, at = framed(place), h = long / 2, n = Math.max(2, Math.ceil(long / 2.7)), planks = surface(), middle = surface(), stone = surface(), steel = surface();
  for (let i = 0; i < n; i++) {
    const r = -h + .62 + (long - 1.24) * i / (n - 1); box(stone, at, [r - .2, r + .2], [0, .57], [-.33, .33], OPEN); box(steel, at, [r - .05, r + .05], [.55, .64], [-.4, .4], WALLS);
    if (back) body(steel, set(at, [r - .05, .57, -.52], [r + .05, .57, -.52], [r + .05, .57, -.4], [r - .05, .57, -.4], [r - .05, 1.4, -.74], [r + .05, 1.4, -.74], [r + .05, 1.4, -.67], [r - .05, 1.4, -.67]));
  }
  for (const d of [-.43, -.13, .17]) box(d === -.13 ? middle : planks, at, [-h, h], [.62, .72], [d, d + .26]);
  if (back) for (const u of [.93, 1.19]) { const d = (v: number): number => -.4 - (v - .57) * .325; body(planks, set(at, [-h, u, d(u)], [h, u, d(u)], [h, u, d(u) + .07], [-h, u, d(u) + .07], [-h, u + .22, d(u + .22)], [h, u + .22, d(u + .22)], [h, u + .22, d(u + .22) + .07], [-h, u + .22, d(u + .22) + .07])); }
  z.put(name, wood, planks, SEEN); z.put(`${name} middle`, wood, middle, SEEN); z.put(`${name} foot`, 'concrete', stone, SEEN); z.put(`${name} steel`, 'dark', steel, SEEN);
  if (solid) across(z, `${name} body`, 'white', at, [-h, h], back ? [[.43, 0], [.43, .72], [-.48, .72], [-.48, 1.4], [-.74, 1.4], [-.74, 0]] : [[.43, 0], [.43, .72], [-.43, .72], [-.43, 0]], FELT);
}

/** A low wall of limestone to sit on, along a line on the ground, with a top of three boards (or, `timber: false`, of pale stone). .72 high, .9 wide; solid. It is not ground on, unless a line is
 * laid over each of its edges: `for (const side of ['left', 'right'] as const) z.rail(C.raise(C.offset(path, .45, side), .72), { bare: true })`. */
export function seatWall(z: Zone, name: string, path: Curve, o: { height?: number; wide?: number; timber?: boolean; down?: number; solid?: boolean } = {}): void {
  const { height: H = .72, wide = .9, timber = true, down = .06, solid = true } = o, line = C.thinned(path, .03), w = wide / 2, T = timber ? .1 : .14, v = w - .05;
  run(z, name, 'stone-pale', line, [[v, -down], [v, H - T], [-v, H - T], [-v, -down]], { solid });
  const top: Rib[] = [[v, H - T], [w, H - T], [w, H], [-w, H], [-w, H - T], [-v, H - T]], third = w / 3; if (!timber) return run(z, `${name} top`, 'trim', line, top, { solid });
  for (const [part, a, b, ribs] of [['top', third, w, [...top.slice(0, 3), [third, H]]], ['middle', -third, third, [[third, H], [-third, H]]], ['top', -w, -third, [[-third, H], ...top.slice(3)]]] as [string, number, number, Rib[]][]) {
    carry(z, `${name} ${part}`, 'timber', line, ribs, { solid, closed: false, faces: 'up' }); ends(z, `${name} ${part}`, 'timber', line, [[a, H - T], [b, H - T], [b, H], [a, H]], { solid });
  }
}

// ---- small things along a pavement

/** A litter bin: a dark steel core under a flat lid, clad in timber; `pair`: two side by side. .8 square and 1.45 high, a pair 1.7 wide; solid. */
export function bin(z: Zone, name: string, place: Place, o: { pair?: boolean; solid?: boolean } = {}): void {
  const { pair = false, solid = true } = o, at = framed(place), core = surface(), coat = surface(), felt = surface();
  for (const r of pair ? [-.45, .45] : [0]) { box(core, at, [r - .25, r + .25], [0, 1.39], [-.25, .25], WALLS); box(coat, at, [r - .37, r + .37], [.1, 1.12], [-.37, .37]); box(core, at, [r - .4, r + .4], [1.37, 1.45], [-.4, .4]); }
  z.put(name, 'dark', core, SEEN); z.put(`${name} coat`, 'timber', coat, SEEN);
  if (solid) z.put(`${name} body`, 'white', box(felt, at, pair ? [-.82, .82] : [-.37, .37], [0, 1.45], [-.37, .37], OPEN), FELT);
}

/** A bollard of dark steel, 1.45 high and .24 thick; solid. In a row 2 to 2.4 apart: a board rolls through between them. (At 1.2 it sticks fast in the gap; from 1.6 on it never does.) */
export function bollard(z: Zone, name: string, place: Place, o: { height?: number; paint?: string; solid?: boolean } = {}): void {
  const { height: H = 1.45, paint = 'dark', solid = true } = o; z.put(name, paint, post(surface(), framed(place), [0, 0], [[.12, 0], [.12, H - .08], [.07, H]]), { solid });
}

/** One plain town bicycle, its middle at the place, its front wheel to where it faces. 2.8 long, 1.65 high. */
function bicycle(z: Zone, name: string, place: Place, paint?: string): void {
  const at = framed(place), tyres = surface(), R = .54, n = 12, hub = [-.82, .86], top: Own = [0, 1.26, -.36], crank: Own = [0, .46, -.1], neck: Own = [0, 1.34, .52], fork: Own = [0, 1.12, .6], rear: Own = [0, R, hub[0]], front: Own = [0, R, hub[1]], bars: Own[][] = [[top, neck], [crank, fork], [crank, [0, 1.48, -.42]], [rear, crank], [rear, top], [front, [0, 1.62, .48]]];
  if (paint) return z.put(name, paint, bars.map(p => rod(at, p, .042, 3)), SEEN);
  // (a tyre has three sides: two slopes that meet at its tread, and a flat one within)
  for (const o of hub) skin(tyres, [-.04, 0, .04, -.04].map(w => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * Math.PI, r = w ? R - .09 : R; return at([w, R + Math.sin(a) * r, o + Math.cos(a) * r]); })), { lid: false, round: true });
  body(tyres, set(at, [-.11, 1.48, -.62], [.11, 1.48, -.62], [.04, 1.48, -.2], [-.04, 1.48, -.2], [-.11, 1.55, -.62], [.11, 1.55, -.62], [.04, 1.55, -.2], [-.04, 1.55, -.2]));
  z.put(`${name} tyres`, 'rubber', [tyres, rod(at, [[-.42, 1.62, .36], [-.3, 1.62, .48], [.3, 1.62, .48], [.42, 1.62, .36]], .032, 3, true)], SEEN);
}

/** Hoops of steel for bicycles, side by side along the kerb: `hoops` of them (4), 1.5 apart, each 1.25 high and 1.1 deep, and how many bicycles stand at them
 * (0). Each hoop is solid as a thin box, and so is each bicycle (2.8 long). Bicycles are dear: give it all its places at once (a list) rather than repeating it. */
export function bikeRack(z: Zone, name: string, place: Place | readonly Place[], o: { hoops?: number; bikes?: number; every?: number; paints?: readonly string[]; solid?: boolean } = {}): void {
  const { hoops = 4, bikes = 0, every = 1.5, paints = ['teal', 'white'], solid = true } = o, racks = (typeof place[0] === 'number' ? [place] : place) as readonly Place[];
  const spots = (n: number, right: number): Place[] => racks.flatMap(p => Array.from({ length: n }, (_, i): Place => [...framed(p)([(i - (hoops - 1) / 2) * every + right, 0, 0]), p[3]]));
  const free = spots(hoops, 0), taken = spots(Math.min(bikes, hoops), .24).map(([x, y, q, f = 180], i): Place => [x, y, q, f + (i % 3 === 1 ? 180 : 0)]);
  again(z, free, (q, p) => q.put(name, 'dark', rod(framed(p), [[0, 0, -.52], [0, .96, -.52], [0, 1.2, -.3], [0, 1.2, .3], [0, .96, .52], [0, 0, .52]], .05), SEEN));
  if (solid) again(z, free, (q, p) => q.put(`${name} body`, 'white', box(surface(), framed(p), [-.06, .06], [0, 1.24], [-.56, .56], OPEN), FELT)); if (!taken.length) return;
  again(z, taken, (q, p) => bicycle(q, `${name} bicycle`, p)); paints.forEach((paint, k) => { const own = taken.filter((_, i) => i % paints.length === k); if (own.length) again(z, own, (q, p) => bicycle(q, `${name} bicycle`, p, paint)); });
  if (solid) again(z, taken, (q, p) => q.put(`${name} bicycle body`, 'white', box(surface(), framed(p), [-.1, .1], [0, 1.5], [-1.3, 1.3], OPEN), FELT));
}

/** THE SIGNPOST where paths meet: a slim square post of dark steel, and at its head three plain pale blades, one to its right, one to its left, one to its front. No word on them. 4 high; the blades reach 1.4 out
 * and hang clear above a rider's head. Its post is solid. It is turned so that its blades lie along the paths. */
export function signpost(z: Zone, name: string, place: Place, o: { height?: number; paint?: string; field?: string; solid?: boolean } = {}): void {
  const { height: H = 4, paint = 'dark', field = 'white', solid = true } = o, at = framed(place), blades = surface(), thick: Span = [-.035, .035], long: Span = [.07, 1.4];
  box(blades, at, long, [H - .38, H - .12], thick, [0, 1, 2, 4, 5]); box(blades, at, [-1.4, -.07], [H - .7, H - .44], thick, [0, 2, 3, 4, 5]);
  z.put(name, paint, box(surface(), at, [-.07, .07], [0, H], [-.07, .07], OPEN), { solid }); z.put(`${name} blade`, field, blades, SEEN);
  z.put(`${name} front blade`, field, box(surface(), at, thick, [H - 1.02, H - .76], long, [1, 2, 3, 4, 5]), SEEN); // (a name of its own: a line parts it from the others where it is seen before them)
}

/** A drinking fountain: a slab of limestone that stands up, a shallow steel basin that reaches out of it, a short spout over the water. .7 wide, 1.06 deep, 1.9 high, its basin at 1.36; solid as one box. */
export function drinkingFountain(z: Zone, name: string, place: Place, o: { solid?: boolean } = {}): void {
  const { solid = true } = o, at = framed(place), stone = surface(), steel = surface(), wet = surface();
  box(stone, at, [-.35, .35], [0, 1.9], [-.5, -.12], OPEN); box(steel, at, [-.35, .35], [1.2, 1.36], [-.12, .56], [1, 2, 3, 4, 5]); box(steel, at, [-.05, .05], [1.6, 1.68], [-.12, .2], [1, 2, 3, 4, 5]);
  post(wet, at, [0, .24], [[.21, 1.36], [.2, 1.39]], 8);
  z.put(name, 'stone-pale', stone, SEEN); z.put(`${name} basin`, 'coping', steel, SEEN); z.put(`${name} water`, 'glass', wet, LIGHT);
  if (solid) z.put(`${name} body`, 'white', box(surface(), at, [-.35, .35], [0, 1.9], [-.5, .5], OPEN), FELT);
}

/** A shower for whoever comes up from the beach: a square steel post with a flat head on each side and a button under each, in a floor of slats within a frame of stone. The floor is 2.4 square and lies .04 over the ground: a board
 * rolls over it. 3.8 high; only the post is solid. */
export function beachShower(z: Zone, name: string, place: Place, o: { paint?: string; solid?: boolean } = {}): void {
  const { paint = 'coping', solid = true } = o, at = framed(place), heads = surface(); inlay(z, at, 1.2, .2, .04, [`${name} pad`, 'stone-pale'], [`${name} slats`, 'deck-grey']);
  box(heads, at, [-.95, .95], [3.54, 3.62], [-.04, .04]); for (const k of [-1, 1]) { box(heads, at, [k * .74 - .21, k * .74 + .21], [3.47, 3.54], [-.21, .21]); box(heads, at, k > 0 ? [.08, .14] : [-.14, -.08], [1.66, 1.86], [-.05, .05], [0, 2, 4, 5, k > 0 ? 1 : 3]); }
  z.put(name, paint, box(surface(), at, [-.08, .08], [0, 3.8], [-.08, .08], OPEN), { solid }); z.put(`${name} head`, paint, heads, SEEN);
}

// ---- planting

export type Tree = 'round' | 'shade' | 'palm' | 'pine';
/** How thick a tree is at a rider's height, for one so tall. */
const TRUNK: Readonly<Record<Tree, number>> = { round: .03, shade: .045, palm: .034, pine: .02 }, RISE: Readonly<Record<Tree, number>> = { round: 10, shade: 15, palm: 14, pine: 32 };
/** A TREE IN THE PAVING: a square frame of steel, level with the paving but for a finger's breadth, earth in it to its brim, and the tree it was made for (none unless it is named). `rise`: how tall the tree is (a round one 10, a shade
 * tree 15, a palm 14, a pine 32), best a little different from one to the next. `size` 2.6; `kerb`: how high the frame stands (.04; .14 where it is only seen from far away). Only an unseen post where the trunk is stops a rider. */
export function treePit(z: Zone, name: string, place: Place, o: { size?: number; tree?: Tree; rise?: number; kerb?: number; paint?: string; solid?: boolean } = {}): void {
  const { size = 2.6, tree, kerb = .04, paint = 'dark', solid = true } = o, rise = o.rise ?? (tree ? RISE[tree] : 0), at = framed(place), foot = at([0, 0, 0]);
  inlay(z, at, size / 2, .1, kerb, [name, paint], [`${name} earth`, 'soil']); if (!tree) return;
  if (tree === 'round') z.round(foot, rise, place[3]); else if (tree === 'shade') z.tree(foot, rise, place[3]); else if (tree === 'palm') z.palm(foot, rise, place[3]); else z.pine(foot, rise, place[3]);
  if (solid) { const t = rise * TRUNK[tree]; z.put(`${name} trunk`, 'white', box(surface(), at, [-t, t], [0, 3.6], [-t, t], OPEN), FELT); }
}

/** A long trough of pale concrete along a line on the ground, walled at its ends too, 1.3 wide and .95 high, and in it a clipped hedge that stands `green` over its rim (.75), or soft `grasses`, or bare earth. Its concrete and its earth
 * are solid. */
export function trough(z: Zone, name: string, path: Curve, o: { wide?: number; height?: number; with?: 'hedge' | 'grasses' | 'earth'; green?: number; down?: number; paint?: string; solid?: boolean } = {}): void {
  const { wide = 1.3, height: H = .95, with: grows = 'hedge', green = .75, down = 0, paint = 'concrete', solid = true } = o, line = C.thinned(path, .03), long = C.lengthOf(line), t = .13, v = wide / 2 - t;
  const [right, left] = (['right', 'left'] as const).map(side => C.offset(line, wide / 2, side)), within = (d: number): Curve => line.closed ? line : C.part(line, d, long - d);
  // (its wall is one rim carried round the whole outline; a ring has two, and its earth lies to the left of the right one)
  for (const [rim, k] of line.closed ? [[right, -t], [left, t]] as const : [[C.curve([...right.points, ...[...left.points].reverse()], true), -t]] as const) carry(z, name, paint, rim, [[0, -down], [0, H], [k, H], [k, H - .15]], { closed: false, faces: 'up', solid });
  // (under grasses it is heaped up to the rim along its middle: their leaves then hang over the rim, and none goes through the concrete)
  z.loft(`${name} earth`, 'soil', within(t), [[v, H - .1], ...(grows === 'grasses' ? [[0, H - .01] as Rib] : []), [-v, H - .1]], { closed: false, solid, shadow: false });
  if (grows === 'hedge') run(z, `${name} hedge`, 'hedge', within(.2), [[v - .04, H - .12], [v - .02, H + green - .12], [v - .14, H + green], [-v + .14, H + green], [-v + .02, H + green - .12], [-v + .04, H - .12]], SEEN);
  else if (grows === 'grasses') along(within(.2), 1.15, .4).forEach(([x, y, q, a = 0], i) => z.plant('fern', [x, y + H, q], .62 + .1 * (i % 3), a + i * 67));
}

/** A lawn within a closed outline on the ground (the outer edge of its kerb): a kerb of pale stone .2 wide, and grass that lies just under its top or swells by `swell` metres in its middle. All of it is solid, and a board rolls
 * up onto it. */
export function lawnBed(z: Zone, name: string, edge: Curve, o: { kerb?: number; swell?: number; paint?: string; grass?: string; solid?: boolean } = {}): void {
  const { kerb = .16, swell = 0, paint = 'trim', grass = 'lawn', solid = true } = o, outline = C.thinned(edge, .02), w = .2, inside = C.raise(C.offset(outline, w, 'in'), kerb - .03), right = C.turning(outline) > 0 ? 1 : -1;
  carry(z, name, paint, outline, [[0, -.05], [0, kerb], [w * right, kerb], [w * right, kerb - .06]], { closed: false, faces: 'up', solid });
  z.ground(`${name} grass`, grass, inside, [], { solid, spacing: swell ? 3 : 1e3, ...(swell ? { relief: (x: number, q: number, y: number) => y + swell * C.smooth(C.reach(inside, x, q).distance / 5) } : {}) });
}

// ---- canvas, tables, and the beach

/** A PARASOL of plain canvas, open or folded. 4.2 wide and 3.96 to its tip, clear to 3; folded, a spindle .5 thick. On paving it stands on a slab of concrete .9 square (`base: false` for sand). Nothing of it is solid. */
export function parasol(z: Zone, name: string, place: Place, o: { canvas?: string; wide?: number; height?: number; folded?: boolean; square?: boolean; base?: boolean; pole?: string } = {}): void {
  const { canvas = 'canvas', wide = 4.2, height: H = 3.8, folded = false, square = false, base = true, pole = 'white' } = o, at = framed(place), cloth = surface(), stick = surface(), w = wide / 2, n = square ? 4 : 8;
  if (folded) post(cloth, at, [0, 0], [[.1, 1.35], [.24, 1.6], [.13, 2.75], [.17, 3.1], [.03, H + .1]], 6, { foot: true });
  else { const r = square ? w * Math.SQRT2 : w / Math.cos(Math.PI / 8); post(cloth, at, [0, 0], [[0, H - .14], [r, H - .78], [r, H - .58], [0, H]], n, { lid: false }); }
  post(stick, at, [0, 0], [[.05, base ? .12 : 0], [.05, H - .1]], 4, { lid: false }); if (!folded) post(stick, at, [0, 0], [[.04, H - .04], [.02, H + .16]], 4);
  z.put(name, canvas, cloth, SEEN); z.put(`${name} pole`, pole, stick, SEEN); if (base) z.put(`${name} foot`, 'concrete', box(surface(), at, [-.45, .45], [0, .12], [-.45, .45], OPEN), SEEN);
}

/** A light chair: a bent shell on four legs, its front to where it faces. .66 wide, .85 deep, 1.38 high. */
function chair(z: Zone, name: string, place: Place, shell: string, legs: string): void {
  const at = framed(place); across(z, `${name} chair`, shell, at, [-.32, .32], [[.34, .66], [.34, .72], [-.24, .7], [-.4, 1.38], [-.46, 1.36], [-.3, .64]], SEEN);
  z.put(`${name} legs`, legs, [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([r, d]) => rod(at, [[r * .26, .66, d * .24 + .02], [r * .31, 0, d * .36]], .03, 3)), SEEN);
}
/** A CAFE TABLE with 2 to 4 light chairs drawn up to it, and a parasol over it if it is asked for (true for cream, or a canvas paint). 2.9 across with its chairs, its parasol 4.2; its top 1.2 high. The
 * table is solid as a plain block, its chairs are not. With parasols 4.5 from one to the next. */
export function cafeTable(z: Zone, name: string, place: Place, o: { chairs?: 0 | 2 | 3 | 4; parasol?: boolean | string; top?: string; shell?: string; legs?: string; solid?: boolean } = {}): void {
  const { chairs = 4, parasol: shade = false, top = 'white', shell = 'timber-pale', legs = 'dark', solid = true } = o, at = framed(place), board = surface(), foot = surface(), way = place[3] ?? 180;
  post(board, at, [0, 0], [[.62, 1.14], [.62, 1.2]], 10, { foot: true }); box(foot, at, [-.3, .3], [0, .05], [-.3, .3], OPEN); if (!shade) box(foot, at, [-.05, .05], [.05, 1.16], [-.05, .05], WALLS);
  z.put(`${name} top`, top, board, SEEN); z.put(`${name} legs`, legs, foot, SEEN);
  if (shade) parasol(z, `${name} parasol`, place, { canvas: shade === true ? 'canvas' : shade, base: false });
  again(z, Array.from({ length: chairs }, (_, i): Place => { const a = (i + (chairs === 4 ? .5 : 0)) / chairs * 360, p = framed([...at([0, 0, 0]), way + a])([0, 0, .98]); return [...p, way + a + 180]; }), (q, p) => chair(q, name, p, shell, legs));
  if (solid) z.put(`${name} body`, 'white', box(surface(), at, [-.5, .5], [0, 1.2], [-.5, .5], OPEN), FELT);
}

/** TWO LOUNGERS with a parasol between their heads, their feet to where they face (the sea). 3.4 x 3.1, with the parasol 4.2 x 4.4 (2.85 of it behind its place); for the beach, and nothing of it is solid. In rows 5 from one to the next.
 * `one`: a single lounger without a parasol, 1.1 x 3.1, for a pool. */
export function lounger(z: Zone, name: string, place: Place, o: { one?: boolean; canvas?: string; cloth?: string; frame?: string; folded?: boolean; base?: boolean } = {}): void {
  const { one = false, canvas = 'canvas', cloth = 'white', frame = 'timber-pale', folded = false, base = false } = o, at = framed(place), wood = surface();
  for (const r of one ? [0] : [-1.12, 1.12]) {
    across(z, `${name} cloth`, cloth, at, [r - .46, r + .46], [[1.52, .5], [1.52, .62], [-.42, .62], [-1.36, 1.28], [-1.42, 1.18], [-.46, .5]], SEEN);
    for (const k of [-1, 1]) { box(wood, at, [r + k * .5 - .05, r + k * .5 + .05], [.42, .52], [-1.5, 1.56]); for (const d of [-1.3, 1.3]) box(wood, at, [r + k * .5 - .05, r + k * .5 + .05], [0, .42], [d - .05, d + .05], WALLS); }
  }
  z.put(name, frame, wood, SEEN); if (!one) parasol(z, `${name} parasol`, [...at([0, 0, -.75]), place[3]], { canvas, folded, base });
}

// ---- small buildings

/** A flat roof. One more face lies hidden just under its top and looks down: the sun's shadow is drawn from the faces that look away from the sun, and starts .12 m behind them, so without it a line of sunlight would run along
 * the walls right under the roof. */
function flatRoof(on: Surface, at: Frame, r: Span, u: Span, o: Span): Surface {
  box(on, at, r, u, o); return box(on, at, [r[0] + .05, r[1] - .05], [u[1] - .03, u[1]], [o[0] + .05, o[1] - .05], [5]);
}

/** THE KIOSK: a pavilion of the town's family. A base of limestone, two white cheeks, a timber counter under three timber shutters that are swung up, deep shade behind it, and over everything a thin white roof
 * on slim posts that reaches 3 m out over whoever stands there. Base 8 x 5.2, roof 9.6 x 6.8, 4.46 high. Solid: its base (.16 high), its body, its posts. `open: false`: its shutters are down. Tables stand from 5.5 before its place on. */
export function kiosk(z: Zone, name: string, place: Place, o: { open?: boolean; down?: number; wall?: string; wood?: string; solid?: boolean } = {}): void {
  const { open = true, down = .06, wall = 'plaster', wood = 'timber', solid = true } = o, at = framed(place), F = .16, W = 3.4, B = -2.3, D = .7, base = surface(), white = surface(), timber = surface(), dark = surface(), glass = surface(), roof = surface(), posts = surface(), top = surface(), middle = surface(), steel = surface(), stays: Surface[] = [steel];
  box(base, at, [-4, 4], [-down, F], [-2.6, 2.6], OPEN); for (const r of [-W, 2.7]) box(white, at, [r, r + .7], [F, 3.7], [B, D], WALLS); box(white, at, [-2.7, 2.7], [F, 3.7], [B, B + .3], [0]); box(white, at, [-2.7, 2.7], [3.45, 3.7], [D - .3, D], [2, 5]);
  // its front: three panels under a long counter, and over it three shutters side by side, down on the counter or up on their stays
  box(top, at, [-2.85, 2.85], [1.6, 1.72], [D - .5, D + .5]);
  for (const r of [-1.8, 0, 1.8]) {
    const leaf = r ? timber : middle, a = r - .9, b = r + .9; box(leaf, at, [a, b], [F, 1.6], [D - .25, D - .04], [2]);
    if (open) body(leaf, set(at, [a, 3.38, D - .02], [b, 3.38, D - .02], [b, 3.76, D + 1.62], [a, 3.76, D + 1.62], [a, 3.46, D - .02], [b, 3.46, D - .02], [b, 3.84, D + 1.62], [a, 3.84, D + 1.62])); else box(leaf, at, [a, b], [1.72, 3.45], [D - .12, D - .04], [2]);
  }
  if (open) { // (what one sees through it: two slim posts, two shelves, deep shade)
    for (const r of [-.9, .9]) box(steel, at, [r - .04, r + .04], [1.72, 3.45], [D - .17, D - .07], WALLS); for (const r of [-2.68, -.9, .9, 2.68]) stays.push(rod(at, [[r, 2.5, D - .1], [r, 3.73, D + 1.36]], .025, 3));
    box(dark, at, [-2.7, 2.7], [F, 4.26], [B + .3, B + .5], [2]); for (const [r, side] of [[-2.72, 1], [2.7, 3]] as const) box(dark, at, [r, r + .02], [3.7, 4.26], [B + .5, D - .3], [side]); for (const u of [2.25, 2.95]) box(white, at, [-2.5, 2.5], [u, u + .07], [B + .5, B + .95], [1, 2, 3, 4, 5]);
  }
  box(timber, at, [-.75, .75], [F, 3.35], [B - .15, B], [0, 1, 3, 4]); box(glass, at, [-W + .12, W - .12], [3.7, 4.26], [B + .12, D - .12], WALLS); box(white, at, [-W, W], [3.66, 3.72], [B, D], [4]);
  flatRoof(roof, at, [-4.8, 4.8], [4.26, 4.46], [-3.1, 3.7]); for (const r of [-3.75, 3.75]) for (const d of [-2.35, 2.35]) box(posts, at, [r - .08, r + .08], [F, 4.26], [d - .08, d + .08], WALLS);
  z.put(`${name} base`, 'stone-pale', base, { solid }); z.put(name, wall, white, SEEN); z.put(`${name} timber`, wood, timber, SEEN); z.put(`${name} panel`, wood, middle, SEEN); z.put(`${name} counter`, 'white', top, SEEN); if (open) { z.put(`${name} inside`, 'glass-dark', dark, SEEN); z.put(`${name} stay`, 'dark', stays, SEEN); }
  z.put(`${name} glass`, 'glass', glass, SEEN); z.put(`${name} roof`, 'white', roof, SEEN); z.put(`${name} post`, 'white', posts, { solid });
  if (solid) z.put(`${name} body`, 'white', box(surface(), at, [-W, W], [F, 4.46], [B, D + .4], OPEN), FELT);
}

/** THE BUS STOP: a thin white roof on a wall of limestone at one end and two steel posts; at its back a low wall of the same stone with a top of timber, open to the view above it; a timber bench hung before it. It looks out over the
 * kerb, its place 2 behind that. 6.4 x 2.6 (1.4 of it before its place), 4 high. Its end, its low wall (1.4 high) and its bench are solid as plain boxes. (No glass: a pane is a plain colour in this light, and a pane so large would be a blue board.) */
export function busStop(z: Zone, name: string, place: Place, o: { solid?: boolean } = {}): void {
  const { solid = true } = o, at = framed(place), stone = surface(), steel = surface(), wood = surface(), roof = surface(), felt = surface();
  box(stone, at, [-2.96, -2.66], [0, 3.86], [-1, .7], WALLS); box(stone, at, [-2.96, -2.93], [0, 3.86], [-.95, .65], [1]); box(stone, at, [-2.66, 2.9], [0, 1.3], [-1, -.76], [0, 1, 2]); box(wood, at, [-2.66, 2.94], [1.3, 1.4], [-1.04, -.7], [0, 1, 2, 4, 5]);
  for (const r of [0, 2.7]) box(steel, at, [r - .06, r + .06], [1.4, 3.72], [-.94, -.82], WALLS); box(steel, at, [-2.66, 2.76], [3.72, 3.86], [-.96, -.8], [0, 1, 2, 5]);
  for (const d of [-.62, -.3]) box(wood, at, [-2.3, 2.3], [.62, .72], [d, d + .28]); for (const r of [-1.8, 0, 1.8]) box(steel, at, [r - .05, r + .05], [.5, .62], [-.76, -.08], [1, 2, 3, 5]);
  flatRoof(roof, at, [-3.2, 3.2], [3.86, 4.02], [-1.2, 1.4]); // (its end wall has a hidden face too, for the corner behind it)
  z.put(`${name} wall`, 'stone-pale', stone, SEEN); z.put(`${name} steel`, 'dark', steel, SEEN); z.put(`${name} bench`, 'timber', wood, SEEN); z.put(name, 'white', roof, SEEN);
  if (solid) { box(felt, at, [-2.96, -2.66], [0, 3.86], [-1.04, .7], OPEN); box(felt, at, [-2.66, 2.94], [0, 1.4], [-1.04, -.7], OPEN); box(felt, at, [-2.3, 2.3], [0, .72], [-.7, -.02], OPEN); z.put(`${name} body`, 'white', felt, FELT); }
}

/** BATHING CABINS: `n` of them in a row (8) on a low timber deck, white timber between thin walls, a door each in one or two quiet colours, set back under one flat roof. 2.6 wide each, 4 deep with the deck, 4.08 high. Solid: the
 * deck (.3 high) and one plain body. Their back is blank: they stand before a wall, their place 2.1 from it. */
export function cabins(z: Zone, name: string, place: Place, o: { n?: number; doors?: string | readonly string[]; down?: number; wall?: string; solid?: boolean } = {}): void {
  const { n = 8, doors = ['shutter', 'plaster-sea'], down = .1, wall = 'white', solid = true } = o, tints = typeof doors === 'string' ? [doors] : doors, at = framed(place), w = 2.6, h = n * w / 2, F = .3, deck = surface(), walls = surface(), leaves = tints.map(() => surface());
  box(deck, at, [-h - .2, h + .2], [-down, F], [-2, 2], OPEN); box(walls, at, [-h, h], [F, 3.92], [-1.8, .3], WALLS);
  for (let i = 0; i <= n; i++) { const r = i === 0 ? -h : i === n ? h - .12 : -h + i * w - .06; box(walls, at, [r, r + .12], [F, 3.92], [.3, .85], [1, 2, 3]); }
  for (let i = 0; i < n; i++) box(leaves[i % tints.length], at, [-h + (i + .5) * w - .72, -h + (i + .5) * w + .72], [F, 3.5], [.3, .45], [1, 2, 3, 4]);
  z.put(`${name} deck`, 'deck-pale', deck, { solid }); z.put(name, wall, walls, SEEN); tints.forEach((t, i) => z.put(`${name} door`, t, leaves[i], SEEN)); z.put(`${name} roof`, 'roof-pale', flatRoof(surface(), at, [-h - .35, h + .35], [3.9, 4.08], [-2, 1.35]), SEEN);
  if (solid) z.put(`${name} body`, 'white', box(surface(), at, [-h, h], [F, 4.08], [-1.8, .85], OPEN), FELT);
}

/** SURFBOARDS IN A RACK: `n` of them (6) stand side by side in a timber frame and lean back on it, plain colours by turn. 1.02 wide each and .4 over, 1.45 deep, 4.05 high; solid as a plain box 2.3 high. */
export function boardRack(z: Zone, name: string, place: Place, o: { n?: number; paints?: readonly string[]; solid?: boolean } = {}): void {
  const { n = 6, paints = ['hull', 'hull-sand', 'hull', 'hull-sea'], solid = true } = o, at = framed(place), e = 1.02, h = n * e / 2, wood = surface(), lean = .16;
  const half = [[0, .15], [.08, .28], [.28, .4], [.58, .42], [.82, .33], [.95, .17], [1, .04]] as const, outline = [...half.map(([t, w]) => [w, t] as const), ...[...half].reverse().map(([t, w]) => [-w, t] as const)];
  const board = (q: Zone, p: Place, paint: string): void => { const on = framed(p), L = 3.9; q.put(`${name} boards`, paint, skin(surface(), [0, .1].map(d => outline.map(([r, t]) => on([r, .2 + t * L * Math.cos(lean), d - t * L * Math.sin(lean)]))), { foot: true }), SEEN); };
  for (const paint of new Set(paints)) { const own = Array.from({ length: n }, (_, i) => i).filter(i => paints[i % paints.length] === paint); if (own.length) again(z, own.map(i => [...at([(i + .5) * e - h, 0, .35]), place[3]]), (q, p) => board(q, p, paint)); }
  box(wood, at, [-h - .2, h + .2], [.1, .2], [.1, .6]); box(wood, at, [-h - .2, h + .2], [2, 2.14], [-.14, 0]); for (const r of [-h - .2, h + .06]) { box(wood, at, [r, r + .14], [0, .1], [-.75, .7], OPEN); box(wood, at, [r, r + .14], [.1, 2.3], [-.28, -.14], OPEN); }
  z.put(name, 'timber', wood, SEEN); if (solid) z.put(`${name} body`, 'white', box(surface(), at, [-h - .2, h + .2], [0, 2.3], [-.3, .5], OPEN), FELT);
}

// ---- along edges

/** The stretches of a line between its sharp corners, each with what it is: straight, or a bend (level, and long enough to be made of equal bays). */
function stretches(line: Curve, every: number): { line: Curve; bend: boolean }[] {
  const all = C.thinned(line, .012), p = all.closed ? [...all.points, all.points[0]] : all.points, parts: Point[][] = [[p[0]]];
  const turn = (a: Point, b: Point, c: Point): number => { const t = Math.atan2(c[0] - b[0], c[2] - b[2]) - Math.atan2(b[0] - a[0], b[2] - a[2]); return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / RAD; }, slope = (a: Point, b: Point): number => (b[1] - a[1]) / (Math.hypot(b[0] - a[0], b[2] - a[2]) || 1);
  for (let i = 1; i < p.length; i++) { parts[parts.length - 1].push(p[i]); if (i + 1 < p.length && (turn(p[i - 1], p[i], p[i + 1]) > 18 || Math.abs(slope(p[i], p[i + 1]) - slope(p[i - 1], p[i])) > .03)) parts.push([p[i]]); }
  return parts.map(q => { const l = C.curve(q); return { line: l, bend: q.length > 4 && q.every(v => Math.abs(v[1] - q[0][1]) < .01) && C.lengthOf(l) > every * 3 }; });
}
/** What stands along an edge in equal bays: its posts, what is carried from post to post, and what hangs in each bay (`wide` from post to post, its right end `rise` higher than its left).
 * On a straight stretch what is carried is laid in one piece; a bend is one bay, repeated. */
function fence(z: Zone, line: Curve, every: number, posts: (z: Zone, place: Place) => void, carried: (z: Zone, line: Curve) => void, pane?: (z: Zone, place: Place, wide: number, rise: number) => void): void {
  const feet: Place[] = []; let long: Point[] = []; const lay = (): void => { if (long.length > 1) carried(z, C.curve(long)); long = []; };
  for (const { line: l, bend } of stretches(line, every)) {
    const at = along(l, every), bays = at.slice(1).map((b, i): { place: Place; wide: number; rise: number } => { const a = at[i]; return { place: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, heading(a, b)], wide: Math.hypot(b[0] - a[0], b[2] - a[2]), rise: b[1] - a[1] }; }), wide = Math.max(...bays.map(b => b.wide));
    for (const p of at) if (!feet.some(f => Math.hypot(f[0] - p[0], f[1] - p[1], f[2] - p[2]) < .05)) feet.push(p);
    if (pane) again(z, bays.map(b => b.place), (q, p) => pane(q, p, wide, bays[0].rise));
    if (!bend) { long.push(...l.points.slice(long.length ? 1 : 0)); continue; }
    lay(); again(z, bays.map(b => b.place), (q, p) => { const on = framed(p), h = wide / 2 + .005; carried(q, C.curve([on([-h, 0, 0]), on([h, 0, 0])])); });
  }
  lay(); again(z, feet, posts);
}
/** What stops a board at a fence: one plain unseen face on each side of it. */
const felt = (z: Zone, name: string, line: Curve, height: number): void => { const l = C.thinned(line, .1); for (const side of l.closed ? ['in', 'out'] as const : ['left', 'right'] as const) z.face(`${name} body`, 'white', C.raise(l, height), (_t, p) => p[1] - height, side, FELT); };

/** THE RAILING, one kind for the whole town: slim steel posts, a round handrail, thin rails under it. Along any line on the ground, closed or open, also down a ramp. 1.65 high, a post every 2.4 (evened out). Solid as one plain
 * face on each side: whoever rolls is stopped, whoever pops flies over it. */
export function railing(z: Zone, name: string, line: Curve, o: { height?: number; rails?: number; every?: number; paint?: string; solid?: boolean } = {}): void {
  const { height: H = 1.65, rails = 3, every = 2.4, paint = 'rail-white', solid = true } = o;
  fence(z, line, every, (q, p) => q.put(`${name} post`, paint, box(surface(), framed(p), [-.035, .035], [0, H - .06], [-.06, .06], WALLS), SEEN), (q, l) => {
    q.put(name, paint, crisp(tube(C.raise(l, H - .055), .055, 6), .3), SEEN); for (let k = 0; k < rails; k++) q.put(name, paint, crisp(tube(C.raise(l, .28 + (H - .5) * k / Math.max(1, rails - .4)), .025, 4, false), .3), SEEN);
  });
  if (solid) felt(z, name, line, H);
}

/** A railing of glass for terraces: a pale pane from post to post, clear of the ground, under a flat white handrail. Along any line on the ground. 1.65 high; solid like the railing.
 * (Glass is a plain colour here: pale where the sun stands on it, a deep blue on a north or an east side. It is for short edges; along a promenade the open `railing` is right.) */
export function glassRailing(z: Zone, name: string, line: Curve, o: { height?: number; every?: number; paint?: string; solid?: boolean } = {}): void {
  const { height: H = 1.65, every = 2.4, paint = 'white', solid = true } = o;
  fence(z, line, every, (q, p) => q.put(`${name} post`, paint, box(surface(), framed(p), [-.035, .035], [0, H - .08], [-.06, .06], WALLS), SEEN), (q, l) => carry(q, name, paint, l, [[.08, H - .08], [.08, H], [-.08, H], [-.08, H - .08]], SEEN),
    (q, p, wide, rise) => { const h = wide / 2 - .03, k = rise / wide * h, u0 = .16, u1 = H - .2; q.put(`${name} glass`, 'glass-pale', body(surface(), set(framed(p), [-h, u0 - k, -.02], [h, u0 + k, -.02], [h, u0 + k, .02], [-h, u0 - k, .02], [-h, u1 - k, -.02], [h, u1 + k, -.02], [h, u1 + k, .02], [-h, u1 - k, .02])), SEEN); });
  if (solid) felt(z, name, line, H);
}

/** A PERGOLA over a walk or a terrace: white concrete posts and beams, timber slats across them. Along a line on the ground (its middle), straight or bent; a rectangle is a straight line and its `wide`. 5.6 wide over its slats, 3.9 between
 * its posts, 4.64 high, clear to 3.95. Its posts are solid. */
export function pergola(z: Zone, name: string, line: Curve, o: { wide?: number; height?: number; every?: number; slats?: number; down?: number; wood?: string; paint?: string; solid?: boolean } = {}): void {
  const { wide = 5.6, height: H = 4.4, every = 5, slats = .8, down = 0, wood = 'timber', paint = 'white', solid = true } = o, w = wide / 2 - .7, sides = [C.offset(line, w, 'left'), C.offset(line, w, 'right')], b = .17;
  for (const [k, l] of sides.entries()) {
    carry(z, name, paint, l, [[b, H - .45], [b, H], [-b, H], [-b, H - .45]], SEEN);
    again(z, along(line, every, .7).map(([x, y, q, a = 0]) => { const p = framed([x, y, q, a])([0, 0, k ? w : -w]); return [...p, a]; }), (q, p) => q.put(`${name} post`, paint, box(surface(), framed(p), [-.17, .17], [-down, H - .45], [-.17, .17], WALLS), { solid }));
  }
  again(z, along(line, slats, .25), (q, p) => q.put(`${name} slat`, wood, box(surface(), framed(p), [-.06, .06], [H - .02, H + .24], [-wide / 2, wide / 2]), SEEN));
}

/** STEPS FROM THE SEA WALL TO THE SAND, for the far town (nobody walks there, nothing is solid): concrete, between two low walls, a steel rail down their middle. Its place is the middle of its top edge, at the height of the wall's top; it
 * goes down to where it faces: `drop` 3.5, `wide` 4.6 between its walls (5.6 over them), and out by about twice its drop. A railing on the wall ends 2.6 to each side of it. */
export function beachSteps(z: Zone, name: string, place: Place, o: { drop?: number; wide?: number; rail?: boolean; paint?: string } = {}): void {
  const { drop = 3.5, wide = 4.6, rail = true, paint = 'stone-pale' } = o, at = framed(place), w = wide / 2, n = Math.max(2, Math.round(drop / .27)), up = drop / n, go = .52, far = (n - 1) * go, ribs: Rib[] = [[0, .02]], paints: string[] = [];
  for (let k = 0; k < n; k++) { const o0 = k ? k * go : .02; ribs.push([o0, k ? -k * up : .02], [o0, -(k + 1) * up - (k === n - 1 ? .3 : 0)]); paints.push('tread', 'riser'); }
  z.loft(name, paints, C.curve([at([-w, 0, 0]), at([w, 0, 0])]), ribs, { closed: false, crease: 1, faces: 'up', ...SEEN });
  z.put(`${name} back`, paint, box(surface(), at, [-w, w], [-drop - .5, -.02], [-.1, .02], [0]), SEEN);
  for (const r of [-w - .5, w]) across(z, `${name} wall`, paint, at, [r, r + .5], [[-.1, -drop - .5], [-.1, .55], [.5, .55], [far + .4, -drop + .75], [far + 1, -drop + .75], [far + 1, -drop - .5]], SEEN);
  if (rail) z.put(`${name} rail`, 'rail-white', [rod(at, [[0, 1.45, .1], [0, 1.45, .4], [0, -drop + 1.5, far + .1], [0, -drop + 1.5, far + .5]], .06, 4, true), ...[.35, far / 2, far + .2].map(d => rod(at, [[0, -Math.min(n, Math.floor(d / go) + 1) * up, d], [0, 1.45 - Math.max(0, Math.min(1, (d - .4) / (far - .3))) * (drop - .05), d]], .045))], SEEN);
}
