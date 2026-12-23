import * as C from '../../../parkKit/curves';
import type { Curve, Point, Side } from '../../../parkKit/curves';
import type { PutOptions, Stand, Zone } from '../../../parkKit/plan';
import { surface, type Surface } from '../../../parkKit/surfaces';
import { box, framed, type Place } from './town';

// MOTU BEACH: the harbour, and what drives and floats.
//
// The marina is white boats at grey timber walkways, seen from the park over the water. Every hull is drawn as a boatbuilder draws
// one, by a table of how wide and how high it is at each of its ribs. A boat's place is the middle of her on the water, a car's the
// middle of it on the road, and both look ahead to where they face. Nothing of it is solid unless it says so.

/** A point in a thing's own frame: metres to the right as one looks at its face, up, and out of its face (ahead, for what moves). */
type Own = readonly [right: number, up: number, out: number];
type Frame = (p: Own) => Point;
type Span = readonly [from: number, to: number];
const SEEN: PutOptions = { solid: false }, UNDER: Own = [0, -1e4, 0];

/** A flat piece of three or more corners, seen from the side that `behind` is not on. (Corners that fall together, as at a bow, are one.) */
function panel(s: Surface, at: Frame, corners: readonly Own[], behind: Own): void {
  let q = corners.filter((p, i) => { const r = corners[(i || corners.length) - 1]; return Math.abs(p[0] - r[0]) + Math.abs(p[1] - r[1]) + Math.abs(p[2] - r[2]) > 1e-3; }).map(at); const b = at(behind), n = [0, 1, 2].map(k => { const [i, j] = [(k + 1) % 3, (k + 2) % 3]; return q.reduce((a, p, m) => { const r = q[(m + 1) % q.length]; return a + (p[i] - r[i]) * (p[j] + r[j]); }, 0); }), l = Math.hypot(...n), mid = [0, 1, 2].map(k => q.reduce((a, p) => a + p[k], 0) / q.length);
  if (l < 2e-4) return;
  const out = n.reduce((a, v, k) => a + v * (mid[k] - b[k]), 0) >= 0, far = (i: number, j: number): number => Math.hypot(...q[i].map((v, k) => v - q[j][k]));
  if (q.length === 4 && far(1, 3) < far(0, 2) - 1e-6) q = [q[1], q[2], q[3], q[0]]; // (a bent panel is folded along its shorter way)
  const f = s.positions.length / 3; for (const p of q) { s.positions.push(...p); s.normals.push(...n.map(v => v / l * (out ? 1 : -1))); s.uvs.push(p[0], p[2]); }
  for (let i = 1; i + 1 < q.length; i++) s.indices.push(f, ...(out ? [f + i, f + i + 1] : [f + i + 1, f + i]));
}
const middle = (p: readonly Own[]): Own => [0, 1, 2].map(k => p.reduce((v, q) => v + q[k], 0) / p.length) as unknown as Own;
/** A skin over ribs that stand one behind the other, each a line of as many points; `to` gives the surface of each panel (between which
 * ribs, and which of a rib's sides it is). It looks away from the middle of its ribs, or from `behind`. */
function skin(at: Frame, ribs: readonly (readonly Own[])[], to: Surface | ((i: number, k: number) => Surface | null), behind?: Own): void {
  for (let i = 0; i + 1 < ribs.length; i++) {
    const a = ribs[i], b = ribs[i + 1], mid = middle([...a, ...b]);
    for (let k = 0; k + 1 < a.length; k++) { const s = typeof to === 'function' ? to(i, k) : to; if (s) panel(s, at, [a[k], a[k + 1], b[k + 1], b[k]], behind ?? mid); }
  }
}
/** A straight bar, `w` half as thick (`v` at its other end), without its ends. */
function bar(s: Surface, at: Frame, a: Own, b: Own, w: number, v = w, sides = 4): void {
  const d = [0, 1, 2].map(k => b[k] - a[k]), l = Math.hypot(...d) || 1, t = d.map(x => x / l), up = Math.abs(t[1]) > .9 ? [0, 0, 1] : [0, 1, 0], cross = (p: number[], q: number[]): number[] => { const c = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], m = Math.hypot(...c) || 1; return c.map(x => x / m); }, r = cross(t, up), u = cross(r, t), k = 1 / Math.cos(Math.PI / sides);
  const ring = (p: Own, h: number): Own[] => Array.from({ length: sides + 1 }, (_, i) => { const q = (i + .5) / sides * 2 * Math.PI, [x, y] = [Math.cos(q) * h * k, Math.sin(q) * h * k]; return [p[0] + r[0] * x + u[0] * y, p[1] + r[1] * x + u[1] * y, p[2] + r[2] * x + u[2] * y]; });
  skin(at, [ring(a, w), ring(b, v)], s);
}
/** What a thing is made of: a surface for each of its paints, and the word that goes behind its name there. */
function put(z: Zone, name: string, parts: readonly (readonly [word: string, paint: string, s: Surface])[], o: PutOptions = SEEN): void { for (const [word, paint, s] of parts) z.put(word ? `${name} ${word}` : name, paint, s, o); }

type Plan = readonly (readonly [right: number, out: number])[];
type Wall = readonly [Own, Own, Own, Own];
/** A body on an outline of a few corners [right, out], from one height to another. `upper`: its outline up there; `foot`, `top`: whether those are
 * made; `sides`: the surface of each of its walls; `within`: its walls are seen from inside it. Gives its walls, each the four corners round it. */
function block(s: Surface, at: Frame, plan: Plan, [u0, u1]: Span, o: { upper?: Plan; foot?: boolean; top?: boolean; sides?: (k: number) => Surface | null; within?: boolean } = {}): Wall[] {
  const { upper = plan, foot = false, within = false, top = !within, sides = () => s } = o, n = plan.length, a = plan.map(([r, q]): Own => [r, u0, q]), b = upper.map(([r, q]): Own => [r, u1, q]), mid = middle([...a, ...b]), walls = a.map((p, i): Wall => [p, a[(i + 1) % n], b[(i + 1) % n], b[i]]);
  walls.forEach((q, i) => { const w = sides(i); if (w) panel(w, at, q, within ? middle(q).map((v, k) => 2 * v - mid[k]) as unknown as Own : mid); });
  if (top) panel(s, at, b, mid); if (foot) panel(s, at, a, mid); return walls;
}
/** A window in a wall, a hand's breadth before it: from here to there along its foot (parts of its length), and between two parts of its height. (Closer
 * to the wall the two would flicker from across the bay; further from it than 10 centimetres it would hang in the air where one gets near.) */
function pane(s: Surface, at: Frame, [a, b, c, d]: Wall, [s0, s1]: Span, [t0, t1]: Span, behind: Own, proud = .085): void {
  const on = (v: number, t: number): number[] => [0, 1, 2].map(k => (a[k] + (b[k] - a[k]) * v) * (1 - t) + (d[k] + (c[k] - d[k]) * v) * t), q = [on(s0, t0), on(s1, t0), on(s1, t1), on(s0, t1)], [u, v] = [q[1].map((x, k) => x - q[0][k]), q[3].map((x, k) => x - q[0][k])];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, m = n.reduce((w, x, k) => w + x * (q[0][k] - behind[k]), 0) >= 0 ? 1 : -1; n = n.map(x => x / l * m * proud);
  panel(s, at, q.map(p => p.map((x, k) => x + n[k]) as unknown as Own), behind);
}
/** The same outline on both sides of a thing: the corners of its right side, from its back to its front. */
const both = (right: Plan): Plan => [...right, ...right.map(([r, q]) => [-r, q] as const).reverse()];

// ---- boats
/** A rib of a hull: how far ahead it stands at the deck and at the water, how high the deck is there, half as wide as she is there at the
 * deck and at the water, and (for a hull that is hollow or full between them) halfway down. */
type Rib = readonly [deck: number, water: number, high: number, wide: number, foot: number, waist?: number];
/** A hull from its ribs, stern first: its sides, the band of paint at the water, and its transom. Gives the edge of her deck on her right. */
function hull(at: Frame, ribs: readonly Rib[], side: Surface, foot: Surface, band = .3): Own[] {
  const line = ([o, w, h, a, c, b]: Rib, k: number): Own[] => { const u = (h + band) / 2, on = (y: number): number => w + (o - w) * y / h, m = b ?? c + (a - c) * u / h; return [[a * k, h, o], ...(b === undefined ? [] : [[m * k, u, on(u)] as const]), [(c + (m - c) * band / u) * k, band, on(band)], [c * k * .94, -.35, w]]; };
  const last = line(ribs[0], 1).length - 2;
  for (const k of [1, -1]) skin(at, ribs.map(r => line(r, k)), (_, i) => i < last ? side : foot, [0, .4, 0]);
  const [r, l] = [1, -1].map(k => line(ribs[0], k)); for (let i = 0; i <= last; i++) panel(i < last ? side : foot, at, [r[i], r[i + 1], l[i + 1], l[i]], [0, .5, 0]);
  return ribs.map(q => [q[3], q[2], q[0]]);
}
const flip = ([r, u, o]: Own): Own => [-r, u, o];
/** A deck between the edges of a hull, `open` to a cockpit that is so wide to each side (or so wide at each rib) as far ahead as its first few
 * ribs; and the cockpit's sides, its front and its floor (`tuck` times as wide as its opening, and at its front so far back as `rake` says). */
function deckOf(at: Frame, rim: readonly Own[], deck: Surface, open?: { wide: number | readonly number[]; ribs: number; floor: number; paint: Surface; sides?: Surface; tuck?: number; rake?: number }): void {
  const w = (i: number): number => typeof open?.wide === 'number' ? open.wide : open?.wide[i] ?? 0, n = open?.ribs ?? 0, f = open?.floor ?? 0, inner = (i: number, k: number, u = rim[i][1]): Own => [w(i) * k * (u === f ? open?.tuck ?? 1 : 1), u, rim[i][2] + (i ? 0 : .25) - (i === n && u === f ? open?.rake ?? 0 : 0)];
  for (let i = 0; i + 1 < rim.length; i++) for (const k of i < n ? [1, -1] : [0]) if (!open || i !== n) panel(deck, at, k ? [rim[i], rim[i + 1]].map(p => k < 0 ? flip(p) : p).concat([inner(i + 1, k), inner(i, k)]) : [rim[i], rim[i + 1], flip(rim[i + 1]), flip(rim[i])], UNDER);
  if (!open) return;
  for (const k of [1, -1]) panel(deck, at, [rim[n], rim[n + 1], inner(n, 1)].map(p => k < 0 ? flip(p) : p), UNDER); panel(deck, at, [inner(n, 1), rim[n + 1], flip(rim[n + 1]), inner(n, -1)], UNDER); // (it shares the corners of the opening)
  const { paint, sides = deck } = open; panel(sides, at, [inner(n, 1, f), inner(n, -1, f), inner(n, -1), inner(n, 1)], [0, 0, 1e4]); panel(sides, at, [inner(0, 1, f), inner(0, -1, f), inner(0, -1), inner(0, 1)], [0, 0, -1e4]); panel(deck, at, [rim[0], inner(0, 1), inner(0, -1), flip(rim[0])], UNDER);
  if (typeof open.wide === 'number') panel(paint, at, [inner(0, 1, f), inner(n, 1, f), inner(n, -1, f), inner(0, -1, f)], UNDER);
  for (let i = 0; i < n; i++) { if (typeof open.wide !== 'number') panel(paint, at, [inner(i, 1, f), inner(i + 1, 1, f), inner(i + 1, -1, f), inner(i, -1, f)], UNDER); for (const k of [1, -1]) panel(sides, at, [inner(i, k, f), inner(i + 1, k, f), inner(i + 1, k), inner(i, k)], [1e4 * k, 0, 0]); }
}
/** A bathing platform at a stern: a thin step just over the water. */
function platform(at: Frame, step: Surface, wood: Surface, w: number, o0: number, o1: number, u = .5): void { box(step, at, [-w, w], [u - .22, u], [o0, o1], [0, 1, 3, 5]); box(wood, at, [-w, w], [u, u + .06], [o0, o1], [0, 1, 3, 4]); }
/** A sail rolled up on its boom, from the mast to the boom's end. */
function furled(s: Surface, at: Frame, low: number, o0: number, o1: number, k = 1): void {
  const rib = (o: number, w: number, t: number): Own[] => [[-w * .6, low, o], [-w, low + t * .4, o], [0, low + t, o], [w, low + t * .4, o], [w * .6, low, o], [-w * .6, low, o]], ribs = [rib(o0, .3 * k, 1.05 * k), rib(o0 + (o1 - o0) * .45, .28 * k, .84 * k), rib(o1, .2 * k, .52 * k)];
  skin(at, ribs, s); for (const [e, o] of [[0, o1], [2, o0]]) panel(s, at, ribs[e].slice(0, 5), [0, low, o]);
}
/** A mast with its spreaders, the wires that hold it (to the deck's edge, and to the stern), and the foresail rolled up on its stay. */
function rig(at: Frame, spar: Surface, o: { mast: number; from: number; top: number; chain: readonly [right: number, up: number]; reach: number; bow: Own; stern?: Own; thick?: number }): void {
  const { mast: m, from, top, chain, reach: S, bow, stern, thick = .12 } = o; box(spar, at, [-thick, thick], [from, top], [m - thick * 1.4, m + thick * 1.4], [0, 1, 2, 3, 4]);
  for (const u of [.44, .72]) bar(spar, at, [-S, top * u, m - .2], [S, top * u, m - .2], .06);
  for (const k of [1, -1]) { bar(spar, at, [chain[0] * k, chain[1], m - .5], [S * k, top * .72, m - .2], .028, .028, 3); bar(spar, at, [S * k, top * .72, m - .2], [.1 * k, top - .4, m], .028, .028, 3); }
  if (stern) bar(spar, at, stern, [0, top - .1, m - .1], .028, .028, 3);
  bar(spar, at, bow, [0, top * .93, m + .25], .1, .045);
}

export interface SailOptions { size?: 'large' | 'small'; hull?: string; cover?: string }
/** A sailing yacht at her berth, her sails rolled up under their covers. Her place is the middle of her on the water; her bow points to where she faces.
 * `size`: 'large' (18.2 long with the step at her stern, 5.7 wide, her mast 24 high) or 'small' (14.4, 4.6, 18.5). `hull`: the paint of her sides
 * ('hull'), `cover`: that of the canvas over her sails ('canvas-navy'). */
export function sailBoat(z: Zone, name: string, place: Place, o: SailOptions = {}): void { yacht(z, name, place, o); }
/** (The same, or only her coat: her sides and her canvas; or only the rest of her, which is alike on all of her size.) */
function yacht(z: Zone, name: string, place: Place, { size = 'large', hull: sides = 'hull', cover = 'canvas-navy' }: SailOptions, only?: 'coat' | 'rest'): void {
  const big = size === 'large', at = framed(place), L = big ? 1 : .777, B = big ? 1 : .8, H = big ? 1 : .86;
  const side = surface(), foot = surface(), deck = surface(), wood = surface(), cabin = surface(), glass = surface(), cloth = surface(), spar = surface();
  const rim = hull(at, ([[-7.9, -8.5, 1.9, 2.3, 1.6, 2.1], [-5, -5, 1.88, 2.7, 2.15, 2.56], [-1.7, -1.7, 1.92, 2.85, 2.35, 2.72], [2.2, 2.2, 2.02, 2.5, 1.85, 2.3], [5.3, 5.2, 2.14, 1.66, 1, 1.4], [7.5, 7.25, 2.24, .8, .36, .6], [8.75, 8.35, 2.3, 0, 0, 0]] as const).map(([a, b, h, c, d, e]): Rib => [a * L, b * L, h * H, c * B, d * B, e * B]), side, foot);
  const D = 1.9 * H, C = 1.5 * B, F = D - .75, stern = rim[0][2], front = rim[2][2];
  deckOf(at, rim, deck, { wide: C, ribs: 2, floor: F, paint: wood }); platform(at, side, wood, 1.5 * B, stern - 1.5, stern - .3);
  for (const k of [1, -1]) box(wood, at, k > 0 ? [C - .62, C - .02] : [.02 - C, .62 - C], [F, D - .22], [stern + 1.5, front], [0, k > 0 ? 3 : 1, 4]);
  // (her cabin: a long low body with a dark band of windows, and the hood over its hatch)
  const house = ([[-1.66, 1.72, .78], [1.5, 1.6, .76], [4, 1.12, .6], [5.6, .62, .04]] as const).map(([d, w, h]): Own[] => { const y = 2.02 * H - .06, half: Own[] = [[w * B, y - .16, d * L], [w * B - .04, y + h * .36, d * L], [w * B - .26, y + h, d * L]]; return [...half, ...half.map(flip).reverse()]; });
  skin(at, house, (i, k) => (k === 1 || k === 3) && i < 2 ? glass : cabin); panel(cabin, at, house[0], [0, 1, 1e4]);
  const T = house[0][2][1], h = 1.42 * B, hood = (k: number): Own[] => [[h * k * 1.03, T - .7, -1.8 * L], [h * k * .92, T + .9, -2.3 * L], [h * k * .92, T + .84, -1.3 * L], [h * k, T - .02, -.1 * L]], [p, q] = [hood(1), hood(-1)];
  for (const k of [p, q]) panel(cloth, at, k, [0, T, -1.3 * L]); panel(cloth, at, [p[1], q[1], q[2], p[2]], UNDER); panel(glass, at, [p[2], q[2], q[3], p[3]], UNDER); panel(glass, at, [[h * 1.03, T - .7, -1.8 * L], [h * .925, T + .89, -2.26 * L], [-h * .925, T + .89, -2.26 * L], [-h * 1.03, T - .7, -1.8 * L]], [0, T, 1e4]);
  const m = 1.3 * L; rig(at, spar, { mast: m, from: T - .1, top: big ? 24 : 18.5, chain: [2.6 * B, D], reach: 1.5 * B, bow: [0, 2.25 * H, 8.3 * L], stern: [0, D, stern - .1] }); furled(cloth, at, T + 1.3, m - .2, -5.6 * L, big ? 1 : .85);
  if (only !== 'rest') put(z, name, [['', sides, side], ['foot', sides === 'hull' ? 'hull-navy' : 'hull', foot], ['cover', cover, cloth]]);
  if (only !== 'coat') put(z, name, [['deck', 'white', deck], ['timber', 'deck', wood], ['cabin', 'white', cabin], ['glass', 'glass-dark', glass], ['mast', 'rail-white', spar]]);
}

/** A sailing catamaran, 18.7 long, 10.9 wide, her mast 28 high: two slim hulls with steps down to the water at their sterns, a glazed cabin on the deck
 * between them whose roof reaches out over the cockpit, a net before it. */
export function catamaran(z: Zone, name: string, place: Place, o: { hull?: string; cover?: string } = {}): void {
  const { hull: sides = 'hull', cover = 'canvas-navy' } = o, at = framed(place), side = surface(), foot = surface(), deck = surface(), wood = surface(), cabin = surface(), glass = surface(), cloth = surface(), spar = surface(), net = surface(), W = 4.2, D = 2.3;
  for (const k of [-W, W]) {
    const on: Frame = ([r, u, q]) => at([r + k, u, q]), rim = hull(on, [[-9.1, -9.4, .75, 1.05, .95], [-6.2, -6.2, D - .06, 1.22, 1], [0, 0, D, 1.25, 1.05], [5.4, 5.3, D + .06, 1.05, .62], [9.3, 9, D + .12, 0, 0]], side, foot); deckOf(on, rim.slice(1), deck);
    // (three steps at each stern, down to the water between her sides)
    for (let i = 0; i < 3; i++) { const [p, q] = [i / 3, (i + 1) / 3].map(t => [0, 1, 2].map(v => rim[1][v] + (rim[0][v] - rim[1][v]) * t) as unknown as Own), c: Own = [p[0] - .16, q[1], p[2]]; panel(wood, on, [c, q, flip(q), flip(c)], UNDER); panel(deck, on, [p, c, flip(c), flip(p)], [0, q[1], 9]); for (const v of [1, -1]) panel(deck, on, [p, q, c].map(x => mirror(x, v)), [1e4 * v, 0, 0]); }
  }
  // (the deck between them, the cockpit at its back, the net at its front and the beam that holds it)
  box(deck, at, [-3.1, 3.1], [1.05, D - .02], [-6.2, 4.2], [0, 1, 2, 3]); panel(deck, at, [[3.2, D - .02, -2.8], [3.2, D - .02, 4.2], [-3.2, D - .02, 4.2], [-3.2, D - .02, -2.8]], UNDER); panel(wood, at, [[3.1, D - .02, -6.2], [3.1, D - .02, -2.8], [-3.1, D - .02, -2.8], [-3.1, D - .02, -6.2]], UNDER); for (const b of [-1e4, 1e4]) panel(net, at, [[3.2, D - .06, 4.2], [3.4, D, 8.1], [-3.4, D, 8.1], [-3.2, D - .06, 4.2]], [0, b, 0]); bar(spar, at, [-W, D, 8.2], [W, D, 8.2], .13);
  box(cabin, at, [-2.9, 2.9], [D - .02, D + .74], [-6.1, -5.4], [0, 1, 2, 3, 4]);
  const low = both([[4.15, -3], [4.15, 1.4], [2.5, 4.5]]), up = both([[3.85, -3], [3.85, .9], [2.2, 3.3]]), mid = low.map(([r, q], i) => [r + (up[i][0] - r) * .2, q + (up[i][1] - q) * .2] as const);
  block(cabin, at, low, [D - .04, D + .62], { upper: mid, top: false }); block(glass, at, mid, [D + .62, 5.35], { upper: up, top: false }); block(cabin, at, both([[4.1, -6.9], [4.2, .8], [2.5, 3.5]]), [5.3, 5.54], { foot: true }); for (const k of [-3.9, 3.9]) bar(cabin, at, [k, D, -6.3], [k, 5.35, -6.5], .1);
  rig(at, spar, { mast: 1.5, from: 5.5, top: 28, chain: [5.2, D], reach: 1.7, bow: [0, D, 8.2], thick: .15 }); furled(cloth, at, 6.7, 1.3, -6.9, 1.15);
  put(z, name, [['', sides, side], ['foot', sides === 'hull' ? 'hull-navy' : 'hull', foot], ['deck', 'white', deck], ['timber', 'deck', wood], ['cabin', 'white', cabin], ['glass', 'glass-dark', glass], ['cover', cover, cloth], ['mast', 'rail-white', spar], ['net', 'rubber', net]]);
}

/** A motor yacht. 'small': an open cruiser with a hard roof, 17.1 long, 5.5 wide, 4.4 high. 'large': 26.6 long, 7.9 wide, 9.4 high, with a saloon, an
 * upper steering deck and a roof over that. */
export function motorYacht(z: Zone, name: string, place: Place, o: { size?: 'small' | 'large'; hull?: string } = {}): void {
  const { size = 'small', hull: sides = 'hull' } = o, at = framed(place), side = surface(), foot = surface(), deck = surface(), wood = surface(), house = surface(), glass = surface(), soft = surface(), roof = surface();
  const port = (strake: Wall, along: Span, up: Span): void => { for (const k of RIGHT_LEFT) pane(glass, at, strake.map(p => mirror(p, k)) as unknown as Wall, along, up, [0, 2, 0]); }; // (a slim window in each side of her hull)
  if (size === 'small') {
    const rim = hull(at, [[-7.3, -7.3, 1.9, 2.55, 2.3, 2.5], [-3, -3, 1.98, 2.75, 2.4, 2.64], [.8, .8, 2.14, 2.75, 2.15, 2.52], [4.2, 4, 2.4, 2.3, 1.3, 1.78], [6.8, 6, 2.66, 1.25, .42, .76], [8.4, 7.1, 2.85, 0, 0, 0]], side, foot), F = .95;
    deckOf(at, rim, deck, { wide: 2.05, ribs: 1, floor: F, paint: wood }); platform(at, side, wood, 2.2, -8.7, -7.2); port([[2.52, 1.22, .8], [1.78, 1.35, 4.09], [2.3, 2.4, 4.2], [2.75, 2.14, .8]], [.06, .72], [.42, .7]);
    box(soft, at, [-1.95, 1.95], [F, F + .72], [-7.05, -6.1], [1, 2, 3, 4]); box(soft, at, [1.1, 1.98], [F, F + .72], [-6.1, -3.6], [0, 2, 3, 4]);
    // (a low cabin with glass all round it, closed by a dark wall over the cockpit; the wings that carry the roof go on from its sides)
    block(house, at, both([[2.15, -3.17], [2.15, 1.4], [1.1, 4.8]]), [1.9, 2.72], { upper: both([[2.05, -3.23], [2.05, 1.2], [.95, 4.1]]), sides: k => k === 5 ? null : house }); box(soft, at, [-.8, .8], [2.72, 2.84], [2.7, 3.9], [0, 1, 2, 3, 4]);
    block(glass, at, both([[2, -3.23], [2, 1], [1.3, 2.5]]), [2.72, 4.25], { upper: both([[1.75, -3.34], [1.75, -.4], [1.15, .5]]), top: false, sides: k => k === 5 ? null : glass });
    const end: readonly Own[] = [[2.05, F, -3.1], [2.15, 1.9, -3.17], [2.05, 2.72, -3.23], [1.75, 4.25, -3.34]]; panel(glass, at, [...end, ...end.map(flip).reverse()], [0, 2, 1e4]);
    block(roof, at, both([[1.75, -5.2], [1.95, -4.4], [1.95, -.5], [1.3, .7]]), [4.2, 4.38], { foot: true }); for (const k of [1, -1]) for (const b of [0, 9]) panel(roof, at, [[2.1 * k, 1.95, -3.17], [2.1 * k, 1.95, -4.1], [1.75 * k, 4.25, -4.8], [1.75 * k, 4.25, -3.34]], [b * k, 3, -3.6]);
  } else {
    const D = 2.8, F = 2, U = 6.1, rim = hull(at, [[-11.6, -11.8, 2.7, 3.6, 3.3, 3.6], [-6.2, -6.2, D, 3.9, 3.5, 3.82], [0, 0, 2.95, 3.95, 3.2, 3.72], [5.5, 5.2, 3.35, 3.4, 2.05, 2.8], [10, 9, 3.8, 1.95, .75, 1.3], [13.2, 11.2, 4.15, 0, 0, 0]], side, foot, .36);
    deckOf(at, rim, deck, { wide: 3.2, ribs: 1, floor: F, paint: wood }); port([[3.82, 1.58, -6.2], [3.72, 1.655, 0], [3.95, 2.95, 0], [3.9, 2.8, -6.2]], [.24, .96], [.4, .74]); platform(at, side, wood, 3.2, -13.4, -11.5, .6); box(soft, at, [-2.4, 2.4], [F, F + .74], [-11.2, -10.2], [0, 1, 2, 3, 4]);
    // (the saloon, dark all round under the upper deck, which reaches out over the cockpit)
    const low = both([[3.05, -6.3], [3.05, 2.6], [1.9, 7]]), mid = both([[2.98, -6.3], [2.98, 2.3], [1.8, 6.2]]), end: readonly Own[] = [[3.1, F, -6.3], [2.98, D + .9, -6.3], [2.75, U - .29, -6.3]]; block(house, at, low, [D - .1, D + .9], { upper: mid, sides: k => k === 5 ? null : house });
    block(glass, at, mid, [D + .9, U - .29], { upper: both([[2.75, -6.3], [2.75, 1.2], [1.6, 3.7]]), top: false, sides: k => k === 5 ? null : glass }); panel(glass, at, [...end, ...end.map(flip).reverse()], [0, 0, 1e4]);
    block(roof, at, both([[2.9, -10.9], [3.4, -9.4], [3.4, 1.1], [1.9, 4.1]]), [U - .34, U], { foot: true }); for (const k of [1, -1]) for (const b of [0, 9]) panel(roof, at, [[3.12 * k, D, -6.3], [3.12 * k, D, -8], [3.3 * k, U - .29, -9.3], [3.3 * k, U - .29, -6.9]], [b * k, 3, -7]);
    box(soft, at, [-1.3, 1.3], [3.5, 3.64], [7.4, 9.4], [0, 1, 2, 3, 4]);
    // (up there: a low wall round the steering deck, a strip of glass on its front, seats, and a roof on raked legs)
    const wall = both([[3.05, -5.4], [3.05, .8], [1.7, 3.2]]), brim = both([[3.12, -5.4], [3.12, .4], [1.75, 2.5]]); block(house, at, wall, [U, U + .95], { upper: brim, top: false, sides: k => k === 5 ? null : house }); block(house, at, wall.map(([r, q]) => [r * .93, q - .2] as const), [U, U + .95], { upper: brim.map(([r, q]) => [r * .93, q - .2] as const), within: true, sides: k => k === 5 ? null : house });
    skin(at, [brim.map(([r, q]): Own => [r, U + .95, q]), brim.map(([r, q]): Own => [r * .93, U + .95, q - .2])], house, UNDER); for (const k of RIGHT_LEFT) panel(house, at, ([[3.05, U, -5.4], [2.84, U, -5.6], [2.9, U + .95, -5.6], [3.12, U + .95, -5.4]] as const).map(p => mirror(p, k)), [0, U, 9]); box(wood, at, [-2.8, 2.8], [U, U + .12], [-10.4, .6], [0, 1, 3, 4]); box(soft, at, [-2.6, 2.6], [U, U + .8], [-1.2, -.2], [0, 1, 2, 3, 4]); box(soft, at, [1.7, 2.7], [U, U + .8], [-5, -1.2], [0, 1, 3, 4]);
    for (const within of [false, true]) block(glass, at, both([[2.9, -.2], [2.9, .3], [1.6, 2.4]]), [U + .95, U + 1.5], { upper: both([[2.8, -.5], [2.8, -.2], [1.5, 1.6]]), top: false, within, sides: k => k === 5 ? null : glass });
    block(roof, at, both([[2.5, -6.2], [2.7, -5.4], [2.7, -.6], [1.7, 1]]), [U + 3.1, U + 3.3], { foot: true }); for (const k of [1, -1]) { bar(roof, at, [2.9 * k, U + .5, -4.6], [2.55 * k, U + 3.15, -5.6], .2); bar(roof, at, [2.95 * k, U + .9, -.2], [2.5 * k, U + 3.15, -.9], .08); }
  }
  put(z, name, [['', sides, side], ['foot', sides === 'hull' ? 'hull-navy' : 'hull', foot], ['deck', 'white', deck], ['timber', 'deck', wood], ['cabin', 'white', house], ['glass', 'glass-dark', glass], ['roof', 'white', roof], ['seat', 'canvas', soft]]);
}

/** A small coastal fishing boat, 16.4 long, 5.6 wide, her mast 9.4 high: a high bow, a wheelhouse ahead of an open working deck, a mast with its boom, a drum of net. */
export function fishingBoat(z: Zone, name: string, place: Place, o: { hull?: string; net?: string } = {}): void {
  const { hull: sides = 'hull-sea', net = 'canvas-teal' } = o, at = framed(place), side = surface(), foot = surface(), deck = surface(), floor = surface(), house = surface(), glass = surface(), gear = surface(), drum = surface(), F = 1.15;
  const rim = hull(at, [[-7.8, -7.5, 2.1, 2.1, 1.7, 2.05], [-4.2, -4.2, 1.86, 2.65, 2.25, 2.6], [.2, .2, 1.92, 2.8, 2.35, 2.75], [4.2, 4.1, 2.45, 2.38, 1.5, 2.06], [6.9, 6.3, 3.12, 1.36, .55, .98], [8.6, 7.5, 3.8, 0, 0, 0]], side, foot, .36);
  deckOf(at, rim, deck, { wide: [1.82, 2.36, 2.5, 2.06], ribs: 3, floor: F, paint: floor, sides: house, tuck: .9 });
  const walls = block(house, at, both([[1.45, .8], [1.45, 3.2], [1, 4.4]]), [F, 5.05], { upper: both([[1.34, .95], [1.34, 3.1], [.9, 4.2]]), top: false }), core: Own = [0, 3, 2.4]; block(deck, at, both([[1.75, .3], [1.75, 3.4], [1.15, 4.85]]), [5, 5.2], { foot: true });
  for (const k of [0, 4]) for (const t of [.1, .55]) pane(glass, at, walls[k], [t, t + .36], [.56, .88], core); for (const k of [1, 3]) pane(glass, at, walls[k], [.12, .88], [.56, .88], core); pane(glass, at, walls[2], [.06, .94], [.56, .88], core); pane(gear, at, walls[5], [.3, .7], [0, .82], core);
  bar(gear, at, [0, 5.2, 1.6], [0, 9.4, 1.4], .1, .07); bar(gear, at, [0, 4.4, .7], [0, 6.6, -4.6], .08); bar(gear, at, [0, 9.2, 1.4], [0, 6.6, -4.6], .03, .03, 3); bar(gear, at, [-.8, 8.2, 1.45], [.8, 8.2, 1.45], .05);
  for (const k of [1, -1]) bar(gear, at, [1.6 * k, F, -6.9], [1.35 * k, 4.6, -7.1], .1); bar(gear, at, [-1.45, 4.6, -7.1], [1.45, 4.6, -7.1], .1);
  bar(drum, at, [-1.25, F + .55, -5.3], [1.25, F + .55, -5.3], .56, .56, 6); for (const k of [1, -1]) panel(drum, at, Array.from({ length: 6 }, (_, i): Own => { const a = (i + .5) / 3 * Math.PI, r = .56 / Math.cos(Math.PI / 6); return [1.25 * k, F + .55 + Math.sin(a) * r, -5.3 + Math.cos(a) * r]; }), [0, F, -5.3]);
  box(house, at, [-.9, .9], [F, F + .5], [-2.6, -.9], [0, 1, 2, 3, 4]);
  put(z, name, [['', sides, side], ['foot', sides === 'hull-navy' ? 'hull' : 'hull-navy', foot], ['deck', 'white', deck], ['floor', 'deck-grey', floor], ['cabin', 'hull', house], ['glass', 'glass-dark', glass], ['gear', 'timber', gear], ['net', net, drum]]);
}

/** The town's small ferry, 35.8 long, 9.6 wide, 14.4 high (her mast 18): two decks of windows under far-reaching white slabs, the upper one open at its back, and
 * the wheelhouse over them. Her wide doors look back over her stern deck; one colour stands along her foot. */
export function ferry(z: Zone, name: string, place: Place, o: { band?: string } = {}): void {
  const { band = 'hull-sea' } = o, at = framed(place), side = surface(), foot = surface(), slab = surface(), house = surface(), glass = surface(), wood = surface(), seat = surface(), D = 2.9, M = 7.3, U = 11.4, W = 14.4;
  const rim = hull(at, [[-17.4, -17.4, D, 4.1, 4], [-11.5, -11.5, D, 4.72, 4.62], [0, 0, D + .05, 4.8, 4.7], [9, 8.8, D + .4, 4.3, 3.5], [14.4, 13.3, D + .95, 2.6, 1.2], [18.4, 16.2, D + 1.6, 0, 0]], side, foot, 1.2); deckOf(at, rim, slab);
  const deckhouse = (plan: Plan, u: Span, t: Span, n: number): void => {
    const walls = block(house, at, plan, u, { top: false }), core: Own = [0, u[0], 0]; pane(glass, at, walls[2], [.08, .92], t, core, .14); pane(glass, at, walls[5], [.3, .7], [.02, t[1]], core, .14); for (const k of [1, 3]) pane(glass, at, walls[k], [.1, .9], t, core, .14);
    for (const k of [0, 4]) for (let i = 0; i < n; i++) pane(glass, at, walls[k], [(i + .13) / n, (i + .87) / n], t, core, .14);
  };
  deckhouse(both([[4.2, -14.6], [4.2, 7.4], [2.5, 11.4]]), [D, M + .05], [.36, .8], 8); block(slab, at, both([[4.65, -16.8], [4.75, 7.8], [2.75, 12.3]]), [M, M + .26], { foot: true });
  deckhouse(both([[3.6, -6], [3.6, 6.4], [2.3, 9]]), [M + .2, U + .05], [.33, .8], 5); block(slab, at, both([[4, -14.8], [4.1, 6.8], [2.55, 10]]), [U, U + .24], { foot: true });
  for (const k of [1, -1]) { box(house, at, k > 0 ? [4.3, 4.45] : [-4.45, -4.3], [M + .26, M + 1.8], [-16.4, -6]); for (const q of [-14.2, -10.2]) bar(house, at, [3.7 * k, M, q], [3.7 * k, U + .05, q], .1); } box(house, at, [-4.45, 4.45], [M + .26, M + 1.8], [-16.55, -16.4]);
  panel(wood, at, [[4.3, M + .4, -16.4], [4.3, M + .4, -6], [-4.3, M + .4, -6], [-4.3, M + .4, -16.4]], UNDER); for (const q of [-14.6, -12.2, -9.8]) box(seat, at, [-2.9, 2.9], [M + .28, M + 1], [q, q + .7], [0, 1, 2, 3, 4]);
  const low = both([[2.2, 2.6], [2.2, 5.6], [1.5, 7.4]]), mid = both([[2.2, 2.6], [2.25, 5.75], [1.55, 7.6]]); block(house, at, low, [U + .2, U + 1.5], { upper: mid, top: false }); block(glass, at, mid, [U + 1.5, W - .15], { upper: both([[2.2, 2.6], [2.3, 5.95], [1.6, 7.9]]), top: false }); block(slab, at, both([[2.6, 2], [2.65, 6.2], [1.8, 8.4]]), [W - .2, W], { foot: true });
  block(foot, at, both([[.8, -4], [.7, -1.9]]), [U + .2, U + 2.7], { upper: both([[.7, -4.3], [.6, -2.5]]) }); bar(house, at, [0, W, 3.4], [0, W + 3.6, 3], .11, .07); bar(house, at, [-1.1, W + 1.9, 3.2], [1.1, W + 1.9, 3.2], .06);
  put(z, name, [['', 'hull', side], ['band', band, foot], ['deck', 'white', slab], ['house', 'white', house], ['glass', 'glass-dark', glass], ['timber', 'deck', wood], ['seat', 'timber', seat]]);
}

/** An open boat with an outboard engine, 8.7 long with it, 2.8 wide, for a jetty, a mooring or the beach (her keel lies .35 under her place). */
export function skiff(z: Zone, name: string, place: Place, o: { hull?: string } = {}): void {
  const { hull: sides = 'hull' } = o, at = framed(place), side = surface(), foot = surface(), rim = surface(), floor = surface(), wood = surface(), engine = surface();
  const edge = hull(at, [[-3.9, -3.9, 1, 1.2, .95], [-1.2, -1.2, 1.02, 1.4, 1.12], [1.6, 1.5, 1.12, 1.24, .8], [3.2, 2.8, 1.3, .7, .3], [4.1, 3.4, 1.46, 0, 0]], side, foot, .2);
  deckOf(at, edge, rim, { wide: [1.05, 1.24, 1.08, .5], ribs: 3, floor: .3, paint: floor, tuck: .7, rake: .8 }); for (const [q, w] of [[-2, 1.14], [.5, 1.06]]) box(wood, at, [-w, w], [.66, .76], [q, q + .5]);
  box(engine, at, [-.3, .3], [1.1, 1.85], [-4.6, -3.85]); box(engine, at, [-.12, .12], [-.2, 1.1], [-4.4, -4.05], [0, 1, 2, 3]);
  put(z, name, [['', sides, side], ['foot', sides === 'hull' ? 'hull-navy' : 'hull', foot], ['rim', 'white', rim], ['floor', 'deck-pale', floor], ['timber', 'deck', wood], ['engine', 'dark', engine]]);
}

// ---- the marina
/** Numbers between 0 and 1 that are the same each time. */
const chance = (seed: number): (() => number) => () => { seed = seed + 0x6D2B79F5 >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** A place `m` metres along a line, `off` metres to its right, and the bearing the line runs on there. */
function beside(line: Curve, m: number, off = 0): { at: Point; way: number } {
  const long = C.lengthOf(line), p = C.pointAt(line, m), a = C.pointAt(line, Math.max(0, m - .3)), b = C.pointAt(line, Math.min(long, m + .3)), way = Math.atan2(b[0] - a[0], a[2] - b[2]), [s, c] = [Math.sin(way), Math.cos(way)];
  return { at: [p[0] + c * off, p[1], p[2] + s * off], way: way * 180 / Math.PI };
}

export interface PontoonOptions { wide?: number; over?: number; every?: number; finger?: number; sides?: 'both' | 'left' | 'right' | 'none'; quay?: number; lamps?: boolean }
/** A floating walkway of grey timber along a straight line on the water, round piles beside it, and fingers between its berths. Gives its berths: each is
 * the place of a boat 17.5 metres long that lies with her stern to the walkway (`berthed` moves one for a boat of another length). Its boats reach 20
 * metres to each side of the line, so two lines with boats between them lie 42 metres apart or more. `wide`: its walkway (3.2); `over`: its boards over
 * the water (.8); `every`: from finger to finger, two boats lie between them (14.6); `finger`: how long they are (11); `sides`: on which sides of the line
 * they are ('both'; with 'none' it is a plain jetty and gives no berths); `quay`: how high over the water the quay lies that the line begins at, a gangway
 * goes down from it over the first 9 metres (none without it); `lamps`: low ones along it (true). Its boards run north and south, so
 * lay it that way or square to it. (Several alike are cheapest as one inside `Zone.repeat`, its berths moved along for the others.) */
export function pontoon(z: Zone, name: string, line: Curve, o: PontoonOptions = {}): Stand[] {
  const { wide = 3.2, over = .8, every = 14.6, finger = 11, sides = 'both', quay, lamps = true } = o, long = C.lengthOf(line), from = quay === undefined ? 0 : 9, n = Math.max(1, Math.floor((long - from - 1.4) / every)), step = (long - from - 1.4) / n, w = wide / 2, ways = sides === 'none' ? [] : sides === 'both' ? [1, -1] : [sides === 'right' ? 1 : -1];
  const { way } = beside(line, long / 2), walk = framed([...C.pointAt(line, 0), way]), boards = surface(), beam = surface(); // (this frame looks along the line)
  box(boards, walk, [-w, w], [over - .1, over], [from, long]); box(beam, walk, [-w + .06, w - .06], [-.3, over - .06], [from + .06, long - .06], [0, 1, 2, 3]);
  z.put(name, 'deck-grey', boards, SEEN); z.put(`${name} float`, 'concrete-dark', beam, SEEN);
  if (quay !== undefined) { const bridge = surface(), steel = surface(), at = (r: number, t: number, u: number): Own => [r, quay + (over + .06 - quay) * t + u, 9.6 * t];
    skin(walk, [0, 1].map(t => [at(-.85, t, -.16), at(-.85, t, .04), at(.85, t, .04), at(.85, t, -.16), at(-.85, t, -.16)]), bridge); for (const r of [-.9, .9]) { for (const [u, h] of [[1.6, .05], [.8, .035]]) bar(steel, walk, at(r, 0, u), at(r, 1, u), h, h, 3); for (const t of [.02, .34, .66, .98]) bar(steel, walk, at(r, t, -.1), at(r, t, 1.6), .045, .045, 3); }
    z.put(`${name} gangway`, 'deck-grey', bridge, SEEN); z.put(`${name} rail`, 'rail-white', steel, SEEN); }
  // (what stands along it: a finger at each end of every bay, a pile at each finger's tip, a lamp at its root)
  const tips: Stand[] = [], fingers: Stand[] = [], lights: Stand[] = [], berths: Stand[] = [];
  for (const k of ways) for (let i = 0; i <= n; i++) { const m = from + .7 + step * i, a = beside(line, m, w * k), b = beside(line, m, (w + finger + .1) * k); fingers.push([...a.at, way + 90 * k]); tips.push([...b.at, way]); if (i < n) for (const d of [.255, .745]) berths.push([...beside(line, m + step * d, (w + .9 + 8.75) * k).at, way + 90 * k]); }
  for (let i = 0; i <= n; i++) { const m = from + .7 + step * i; if (!ways.length) for (const k of [1, -1]) tips.push([...beside(line, m, (w + .4) * k).at, way]); if (i % 2 === 0) lights.push([...beside(line, m, (w - .3) * (i % 4 ? 1 : -1)).at, way]); } if (ways.length) for (const k of [1, -1]) tips.push([...beside(line, long - .1, (w + .4) * k).at, way]);
  z.repeat(fingers, (q, p) => { const at = framed(p as unknown as Place), top = surface(), under = surface(); box(top, at, [-.65, .65], [over - .1, over], [0, finger], [1, 2, 3, 4, 5]); box(under, at, [-.55, .55], [-.3, over - .06], [0, finger - .1], [1, 2, 3]);
    for (const k of [1, -1]) { const g = (u: number): Own[] => [[.65 * k, u, 0], [.65 * k, u, 1.6], [1.9 * k, u, 0]], [a, b] = [g(over), g(over - .1)]; panel(top, at, a, UNDER); panel(top, at, b, [0, 9, 0]); panel(top, at, [a[1], a[2], b[2], b[1]], [0, over, 0]); } q.put(`${name} finger`, 'deck-grey', top, SEEN); q.put(`${name} finger float`, 'concrete-dark', under, SEEN); });
  z.repeat(tips, (q, p) => { const at = framed(p as unknown as Place), post = surface(), cap = surface(), ring = (r: number, u: number): Own[] => Array.from({ length: 7 }, (_, i) => [Math.cos(i / 3 * Math.PI) * r, u, Math.sin(i / 3 * Math.PI) * r]); skin(at, [ring(.3, -.4), ring(.3, 3.4)], post); skin(at, [ring(.36, 3.3), ring(.36, 3.5), ring(0, 3.95)], cap); q.put(`${name} pile`, 'concrete-dark', post, SEEN); q.put(`${name} pile cap`, 'white', cap, SEEN); });
  if (lamps) z.repeat(lights, (q, p) => { const at = framed(p as unknown as Place), post = surface(), light = surface(); box(post, at, [-.14, .14], [over, over + 1.5], [-.14, .14], [0, 1, 2, 3]); box(light, at, [-.14, .14], [over + 1.5, over + 1.68], [-.14, .14], [0, 1, 2, 3]); box(post, at, [-.18, .18], [over + 1.68, over + 1.76], [-.18, .18], [0, 1, 2, 3, 4]); q.put(`${name} lamp`, 'white', post, SEEN); q.put(`${name} light`, 'lamp', light, { ...SEEN, shadow: false }); });
  return berths;
}
/** A berth of a pontoon for a boat that is so long, her stern to the walkway or her bow. */
export const berthed = ([x, y, q, faces = 180]: Stand, long: number, bow: 'out' | 'in' = 'out'): Stand => { const a = faces * Math.PI / 180, d = (long - 17.5) / 2; return [x + Math.sin(a) * d, y, q - Math.cos(a) * d, bow === 'out' ? faces : faces + 180]; };

/** A marina's boats on these berths: sailing yachts of two sizes and small motor yachts, white and navy, here and there an empty place. Each kind is
 * built once, so give it the berths of all pontoons together. `full`: how many of the berths are taken (.88). */
export function moored(z: Zone, name: string, berths: readonly Stand[], o: { full?: number; seed?: number } = {}): void {
  const { full = .88, seed = 1 } = o, rand = chance(seed * 7919), kinds: readonly { share: number; long: number; like?: SailOptions }[] = [
    { share: 5, long: 17.5, like: {} }, { share: 3, long: 17.5, like: { hull: 'hull-navy', cover: 'canvas' } }, { share: 4, long: 14.2, like: { size: 'small', cover: 'canvas' } }, { share: 2, long: 14.2, like: { size: 'small', hull: 'hull-sea' } }, { share: 4, long: 16.8 },
  ], places: Stand[][] = kinds.map(() => []), all = kinds.reduce((n, k) => n + k.share, 0); let last = -1;
  for (const b of berths) { const empty = rand() > full, bow = rand() < .62 ? 'out' : 'in'; let t = rand() * all, k = 0; while (k < kinds.length - 1 && t >= kinds[k].share) t -= kinds[k++].share; if (empty) { last = -1; continue; } if (k === last) k = (k + 1 + Math.floor(rand() * 3)) % kinds.length; last = k; places[k].push(berthed(b, kinds[k].long, bow)); }
  // (two yachts of one size differ in their coats only: what is alike on both is built once)
  kinds.forEach(({ like }, i) => z.repeat(places[i], (q, p) => like ? yacht(q, `${name} ${'ABCD'[i]}`, p as unknown as Place, like, 'coat') : motorYacht(q, `${name} E`, p as unknown as Place)));
  for (const [size, i] of [['large', 0], ['small', 2]] as const) z.repeat([...places[i], ...places[i + 1]], (q, p) => yacht(q, `${name} ${size}`, p as unknown as Place, { size }, 'rest'));
}

// ---- cars
/** What a car's body is drawn by: the line of its shoulder and the line its windows stand on, from its tail to its nose on its right side; its sill;
 * its axles and how large its wheels are; the feet of its rear window and its windscreen (points of its belt), and its roof. */
interface Shape { shoulder: readonly Own[]; belt: readonly Own[]; sill: number; axles: Span; wheel: number; glass: Span; roof: { back: number; front: number; wide: number; high: number; thick: number }; pillar: number }
const SHAPES: Readonly<Record<'hatch' | 'saloon' | 'suv', Shape>> = {
  hatch: { shoulder: [[1, 1.14, -3.24], [1.42, 1.22, -2.86], [1.45, 1.2, 1.6], [1.38, 1.02, 2.82], [.98, .84, 3.28]], belt: [[.94, 1.5, -3.1], [1.33, 1.62, -2.72], [1.36, 1.5, 1.6], [1.27, 1.26, 2.72], [.9, 1.08, 3.12]], sill: .42, axles: [-2.02, 2.06], wheel: .52, glass: [1, 2], roof: { back: -2.34, front: .4, wide: 1.06, high: 2.24, thick: .14 }, pillar: .2 },
  saloon: { shoulder: [[1.02, 1.12, -3.68], [1.42, 1.2, -3.28], [1.46, 1.2, -2], [1.46, 1.16, 1.7], [1.38, .98, 3.1], [.98, .82, 3.6]], belt: [[.96, 1.42, -3.56], [1.32, 1.52, -3.16], [1.36, 1.52, -2.36], [1.36, 1.44, 1.7], [1.26, 1.2, 3], [.9, 1.04, 3.46]], sill: .4, axles: [-2.24, 2.26], wheel: .52, glass: [2, 3], roof: { back: -1.62, front: .44, wide: 1.06, high: 2.14, thick: .13 }, pillar: .14 },
  suv: { shoulder: [[1.06, 1.3, -3.42], [1.48, 1.42, -3.04], [1.52, 1.4, 1.8], [1.46, 1.22, 3.04], [1.06, 1, 3.5]], belt: [[1, 1.72, -3.3], [1.4, 1.82, -2.94], [1.43, 1.72, 1.8], [1.35, 1.5, 2.96], [.98, 1.3, 3.36]], sill: .56, axles: [-2.14, 2.2], wheel: .6, glass: [1, 2], roof: { back: -2.7, front: .72, wide: 1.14, high: 2.56, thick: .15 }, pillar: .16 },
};
export type CarKind = keyof typeof SHAPES;
interface Made { body: Surface; glass: Surface; tyre: Surface; hub: Surface; light: Surface; tail: Surface }
const made = (): Made => ({ body: surface(), glass: surface(), tyre: surface(), hub: surface(), light: surface(), tail: surface() });
const RIGHT_LEFT = [1, -1] as const, mirror = (p: Own, k: number): Own => k > 0 ? p : flip(p);
/** A panel in another paint than those beside it: it laps over them a little on all its sides, for copies are laid to the centimetre. */
const lapped = (q: readonly Own[]): Own[] => q.map((p, i) => { const by = [q[(i + 1) % q.length], q[(i + q.length - 1) % q.length]].map(r => p.map((v, k) => (v - r[k]) * .015 / Math.hypot(...p.map((w, m) => w - r[m])))); return p.map((v, k) => v + by[0][k] + by[1][k]) as unknown as Own; });

/** The triangles of an outline of any shape as it is seen from the side: one corner after the other is cut off it. */
function ears(p: readonly Own[]): number[][] {
  const left = p.map((_, i) => i), out: number[][] = [], area = (a: number, b: number, c: number): number => (p[b][2] - p[a][2]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][2] - p[a][2]), way = Math.sign(p.reduce((v, _, i) => v + area(0, i, (i + 1) % p.length), 0)), round3 = (i: number): [number, number, number] => [left[(i + left.length - 1) % left.length], left[i], left[(i + 1) % left.length]];
  // (of the corners that can go, the one whose triangle is least like a splinter)
  const worth = (i: number): number => { const [a, b, c] = round3(i), v = area(a, b, c) * way; if (v < 1e-5 || left.some(q => q !== a && q !== b && q !== c && area(a, b, q) * way > -1e-9 && area(b, c, q) * way > -1e-9 && area(c, a, q) * way > -1e-9)) return -1; return v / Math.max(...[[a, b], [b, c], [c, a]].map(([m, n]) => (p[m][1] - p[n][1]) ** 2 + (p[m][2] - p[n][2]) ** 2)); };
  while (left.length > 2) { const each = left.map((_, i) => worth(i)), i = each.indexOf(Math.max(...each)); out.push(round3(i)); left.splice(i, 1); }
  return out;
}
/** The side of a body between its shoulder and its sill, with an arch over each wheel; what is dark under it; and its wheels. */
function undercarriage(m: Made, at: Frame, shoulder: readonly Own[], sill: number, axles: readonly number[], R: number): void {
  const n = shoulder.length - 1, [tail, nose] = [shoulder[0], shoulder[n]], A = R * 1.22;
  // (it leans in a little under its shoulder, and between two corners of that it is flat, whatever is cut out of it)
  const on = (u: number, o: number): Own => { let i = 1; while (i < n && shoulder[i][2] < o) i++; const [a, b] = [shoulder[i - 1], shoulder[i]], t = (o - a[2]) / (b[2] - a[2]); return [a[0] + (b[0] - a[0]) * t - .05 * (a[1] + (b[1] - a[1]) * t - u), u, o]; }, wide = (o: number): number => on(R, o)[0];
  const low: Own[] = [on(sill + .06, tail[2] + .06), on(sill, shoulder[1][2]), ...axles.flatMap(x => [180, 122, 58, 0].map(a => on(Math.max(sill, R + Math.sin(a * Math.PI / 180) * A), x + Math.cos(a * Math.PI / 180) * A))), on(sill, shoulder[n - 1][2]), on(sill + .04, nose[2] - .06)];
  for (const [, , o] of shoulder.slice(2, n - 1)) { const i = low.findIndex(q => q[2] > o), [a, b] = [low[i - 1], low[i]]; if (o - a[2] > .01 && b[2] - o > .01) low.splice(i, 0, on(a[1] + (b[1] - a[1]) * (o - a[2]) / (b[2] - a[2]), o)); }
  for (let i = 0; i < n; i++) { const part = [...low.filter(q => q[2] > shoulder[i][2] - .02 && q[2] < shoulder[i + 1][2] + .02), shoulder[i + 1], shoulder[i]]; for (const t of ears(part)) for (const k of RIGHT_LEFT) panel(m.body, at, t.map(v => mirror(part[v], k)), [0, 1, part[t[0]][2]]); }
  for (const k of RIGHT_LEFT) for (const x of axles) {
    const f = (wide(x) + .02) * k, rim = (r: number, h: number): Own[] => Array.from({ length: 9 }, (_, v) => { const a = (v + .5) / 4 * Math.PI; return [h, R + Math.sin(a) * r, x + Math.cos(a) * r]; }), face = rim(R / Math.cos(Math.PI / 8), f);
    panel(m.tyre, at, face.slice(0, 8), [0, R, x]); panel(m.hub, at, rim(R * .62, f + .04 * k).slice(0, 8), [0, R, x]); for (const v of [3, 4, 6, 7]) panel(m.tyre, at, [face[v], face[v + 1], [f - .5 * k, face[v + 1][1], face[v + 1][2]], [f - .5 * k, face[v][1], face[v][2]]], [f, R, x]);
    panel(m.tyre, at, [3, 4, 5, 6, 7, 8].map((v): Own => [f - .5 * k, face[v][1], face[v][2]]), [f, R, x]); // (its inner side, as one sees it under the car from across the street)
  }
  const top = R + A * .86, [z0, z1] = [Math.max(axles[0] - A - .3, shoulder[1][2] + .12), Math.min(axles[1] + A + .3, shoulder[n - 1][2] - .12)]; box(m.tyre, at, [.12 - wide(0), wide(0) - .12], [sill - .05, top], [z0, z1], [1, 3]); // (close behind the arches: nobody looks through them)
  // (two plates that look down close it from below, one over its arches and one between its wheels: or spots of false sunlight lie in its shadow)
  const under = Math.max(R, sill + .06); for (const half of [[on(top, z0), on(top, z1)], [on(under, tail[2] + .06), on(under, shoulder[1][2]), on(under, shoulder[n - 1][2]), on(under, nose[2] - .06)]]) panel(m.tyre, at, [...half, ...half.map(flip).reverse()], [0, 9, 0]);
  for (const [a, b] of [[tail, low[0]], [nose, low[low.length - 1]]]) panel(m.body, at, [a, b, flip(b), flip(a)], [0, a[1], 0]);
}
/** A car's body, its glass, wheels and lamps; `bare`: that many panels of its back are left open for a bed. */
function carOf(at: Frame, { shoulder: S, belt: B, sill, axles, wheel, glass: [g0, g1], roof: { back, front, wide, high, thick }, pillar }: Shape, bare = 0): Made {
  const m = made(), n = S.length - 1, core: Own = [0, 1, 0]; undercarriage(m, at, S, sill, axles, wheel);
  // (from its shoulder to its belt, where its lamps are the panels of its four corners and its grille lies between them; its tail, its bonnet, its boot)
  for (const k of RIGHT_LEFT) for (let i = 0; i < n; i++) { const q = [S[i], S[i + 1], B[i + 1], B[i]].map(p => mirror(p, k)); panel(i === 0 ? m.tail : i === n - 1 ? m.light : m.body, at, i % (n - 1) ? q : lapped(q), core); }
  for (const i of [0, n]) { const q = [S[i], B[i], flip(B[i]), flip(S[i])]; panel(i ? m.tyre : m.body, at, i ? lapped(q) : q, core); } for (let i = bare; i < n; i++) if (i < g0 || i >= g1) panel(m.body, at, [B[i], B[i + 1], flip(B[i + 1]), flip(B[i])], UNDER);
  // (glass all round between the belt and the roof, but for the pillar at its back and a slim one beside the windscreen; it goes on a little into the body, in its own plane)
  const on = (p: Own, q: Own, t: number): Own => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], [c, d] = [back, front].map((o): Own => [wide, high, o]), [a, b] = ([[B[g0], back], [B[g1], front]] as const).map(([[r, u, o], t]): Own => [r - .022, u - .1, o + (o - t) * .1 / (high - u)]), [p, q] = [on(a, b, pillar), on(c, d, pillar * .8)], [e, f] = [on(b, a, .14 / (b[2] - a[2])), on(d, c, .11 / (front - back))], mid: Own = [0, 1.6, 0]; panel(m.body, at, [B[g0], B[g1], flip(B[g1]), flip(B[g0])], UNDER);
  for (const k of RIGHT_LEFT) { for (const s of [[a, p, q, c], [e, b, d, f]]) panel(m.body, at, s.map(v => mirror(v, k)), mid); panel(m.glass, at, [p, e, f, q].map(v => mirror(v, k)), mid); } panel(m.glass, at, [a, c, flip(c), flip(a)], mid); panel(m.glass, at, [b, d, flip(d), flip(b)], mid);
  block(m.body, at, both([[wide + .05, back - .12], [wide + .05, front + .06]]), [high - .02, high + thick], { foot: true, upper: both([[wide - .12, back + .12], [wide - .12, front - .22]]) });
  return m;
}
const WHEELS = (m: Made): [string, string, Surface][] => [['glass', 'glass-dark', m.glass], ['wheels', 'rubber', m.tyre], ['hubs', 'coping', m.hub], ['lamps', 'glass-pale', m.light], ['rear lamps', 'hull-coral', m.tail]];
/** Its unseen body for whoever rides into it: a plain closed box. */
function felt(z: Zone, name: string, at: Frame, w: number, u: number, o: Span): void { z.put(`${name} body`, 'hull', box(surface(), at, [-w, w], [0, u], o, [0, 1, 2, 3, 4]), { visible: false }); }

export interface CarOptions { kind?: CarKind; paint?: string; solid?: boolean }
/** A parked car. Its place is the middle of it on the road; its nose points to where it faces. `kind`: 'hatch' (6.5 long, 2.9 wide, 2.4 high), 'saloon' (7.3,
 * 2.9, 2.3) or 'suv' (6.9, 3, 2.7). `paint`: 'hull' (white), 'hull-sand', 'hull-sea', 'hull-navy' or 'hull-coral'. `solid`: a rider runs into it (he does
 * not, unless it says so). */
export function car(z: Zone, name: string, place: Place, o: CarOptions = {}): void {
  const { kind = 'hatch', paint = 'hull', solid = false } = o, at = framed(place), shape = SHAPES[kind], m = carOf(at, shape); put(z, name, [['', paint, m.body], ...WHEELS(m)]);
  if (solid) felt(z, name, at, 1.45, shape.roof.high + shape.roof.thick, [shape.shoulder[0][2], shape.shoulder[shape.shoulder.length - 1][2]]);
}

/** A surfboard on its back: its middle, the way its nose points and how much it climbs there, 4.4 long. */
function board(s: Surface, at: Frame, [r, u, o]: Own, turn: number, climb: number, long = 4.4): void {
  const c = Math.cos(turn), n = Math.sin(turn), half: Plan = [[.2, -.5], [.4, -.36], [.45, -.05], [.34, .28], [.12, .46]], ring = both(half).map(([x, y]) => [x, y * long] as const), on = ([x, y]: readonly [number, number], h: number): Own => [r + x * c + y * n, u + y * climb + h, o - x * n + y * c], a = ring.map(p => on(p, 0)), b = ring.map(p => on(p, .13));
  a.forEach((p, i) => panel(s, at, [p, a[(i + 1) % a.length], b[(i + 1) % a.length], b[i]], [r, u, o])); panel(s, at, b, UNDER); panel(s, at, a, [r, u + 9, o]);
}
/** A pickup, 8.3 long (9.3 with what reaches out over its tail), 3 wide, 2.8 high, with two surfboards on its open bed (`boards`: their paints; none for an empty one). */
export function pickup(z: Zone, name: string, place: Place, o: { paint?: string; boards?: readonly string[]; solid?: boolean } = {}): void {
  const { paint = 'hull-sea', boards = ['white', 'canvas-coral'], solid = false } = o, at = framed(place), B: readonly Own[] = [[1.1, 1.7, -4.16], [1.4, 1.76, -3.86], [1.43, 1.76, -.8], [1.43, 1.72, 2.1], [1.34, 1.5, 3.5], [1, 1.3, 3.94]];
  const m = carOf(at, { shoulder: [[1.14, 1.3, -4.24], [1.46, 1.4, -3.94], [1.5, 1.4, -.8], [1.5, 1.38, 2.1], [1.44, 1.22, 3.6], [1.08, 1.02, 4.1]], belt: B, sill: .56, axles: [-2.6, 2.64], wheel: .6, glass: [2, 3], roof: { back: -.6, front: 1, wide: 1.14, high: 2.62, thick: .15 }, pillar: .06 }, 2);
  // (its bed: the rim round it, its sides and its floor)
  const w = 1.2, [q0, q1] = [-3.86, -.86], F = 1.25, y = 1.76; for (const k of RIGHT_LEFT) { panel(m.body, at, [B[1], B[2], [w, y, q1], [w, y, q0]].map(p => mirror(p as Own, k)), UNDER); panel(m.body, at, [[w * k, F, q0], [w * k, F, q1], [w * k, y, q1], [w * k, y, q0]], [9 * k, 1, 0]); }
  panel(m.body, at, [B[0], B[1], flip(B[1]), flip(B[0])], UNDER); for (const [q, b] of [[q0, -99], [q1, 99]]) panel(m.body, at, [[w, F, q], [w, y, q], [-w, y, q], [-w, F, q]], [0, 1, b]); panel(m.body, at, [B[2], [w, y, q1], [-w, y, q1], flip(B[2])], UNDER); panel(m.tyre, at, [[w, F, q0], [w, F, q1], [-w, F, q1], [-w, F, q0]], UNDER);
  put(z, name, [['', paint, m.body], ...WHEELS(m)]); boards.forEach((b, i) => { const s = surface(); board(s, at, [(i - (boards.length - 1) / 2) * 1.04, 1.61, -3], .03 - i * .06, -.145); z.put(`${name} board ${i + 1}`, b, s, SEEN); });
  if (solid) felt(z, name, at, 1.5, 2.77, [-4.24, 4.1]);
}
/** A van, 8.5 long, 3.1 wide, 3.6 high, with windows along its sides, or (`closed`) a plain one for goods. */
export function van(z: Zone, name: string, place: Place, o: { paint?: string; closed?: boolean; solid?: boolean } = {}): void {
  const { paint = 'hull', closed = false, solid = false } = o, at = framed(place), m = made(), S: readonly Own[] = [[1.28, 1.42, -4.24], [1.52, 1.46, -4], [1.56, 1.42, 2.8], [1.46, 1.24, 3.8], [1.06, 1.06, 4.24]], B: readonly Own[] = [[1.26, 1.9, -4.22], [1.49, 1.94, -3.98], [1.52, 1.9, 2.8], [1.38, 1.64, 3.64], [1, 1.46, 4.06]], core: Own = [0, 1.4, 0];
  undercarriage(m, at, S, .46, [-2.5, 2.72], .58); for (const k of RIGHT_LEFT) for (let i = 0; i < 4; i++) { const q = [S[i], S[i + 1], B[i + 1], B[i]].map(p => mirror(p, k)); panel(i === 3 ? m.light : i ? m.body : m.tail, at, i % 3 ? q : lapped(q), core); }
  for (const i of [0, 4]) { const q = [S[i], B[i], flip(B[i]), flip(S[i])]; panel(i ? m.tyre : m.body, at, i ? lapped(q) : q, core); } for (const i of [2, 3]) panel(m.body, at, [B[i], B[i + 1], flip(B[i + 1]), flip(B[i])], UNDER);
  const walls = block(m.body, at, both([[1.27, -4.23], [1.5, -3.98], [1.53, 2.86]]), [1.88, 3.3], { upper: both([[1.16, -4.12], [1.36, -3.88], [1.36, 1.72]]), top: false, sides: k => k === 2 ? m.glass : m.body }); block(m.body, at, both([[1.18, -4.14], [1.38, -3.9], [1.38, 1.76]]), [3.28, 3.58], { upper: both([[.9, -3.86], [1.08, -3.62], [1.08, 1.2]]) });
  for (const k of [1, 3]) for (const [a, b] of closed ? [[.76, .955]] : [[.05, .37], [.4, .72], [.76, .955]]) pane(m.glass, at, walls[k], k === 1 ? [a, b] : [1 - b, 1 - a], [.1, .82], core); if (!closed) pane(m.glass, at, walls[5], [.1, .9], [.1, .82], core);
  put(z, name, [['', paint, m.body], ...WHEELS(m)]); if (solid) felt(z, name, at, 1.56, 3.58, [-4.24, 4.2]);
}
/** A town bus, 19 long, 4.1 wide, 4.9 high (5.2 at the box on its roof): white over one colour, a band of dark glass, and on its driver's right two doors
 * down to its sill, one ahead of the front wheel and a double one in its middle. `solid`: a rider runs into it. */
export function bus(z: Zone, name: string, place: Place, o: { band?: string; solid?: boolean } = {}): void {
  const { band = 'hull-sea', solid = false } = o, at = framed(place), m = made(), white = surface(), S: readonly Own[] = [[1.66, 1.7, -9.5], [1.96, 1.7, -9.2], [2, 1.7, 8.7], [1.72, 1.7, 9.46]], T: readonly Own[] = S.map(([r, , q]) => [r, 2.05, q]), core: Own = [0, 2, 0];
  undercarriage(m, at, S, .55, [-5.3, 5.9], .8); for (const k of RIGHT_LEFT) for (let i = 0; i < 3; i++) panel(m.body, at, [S[i], S[i + 1], T[i + 1], T[i]].map(p => mirror(p, k)), core); for (const i of [0, 3]) panel(m.body, at, [S[i], T[i], flip(T[i]), flip(S[i])], core);
  const low = both(T.map(([r, , q]) => [r, q] as const)), high = both([[1.6, -9.46], [1.9, -9.14], [1.92, 8.6], [1.62, 9.2]]), walls = block(m.glass, at, low, [2.05, 4.1], { upper: high, top: false, sides: k => k === 0 || k > 5 ? white : m.glass }); block(white, at, high, [4.1, 4.5], { top: false }); block(white, at, high, [4.5, 4.86], { upper: both([[1.3, -9], [1.5, -8.8], [1.5, 8.2], [1.3, 8.7]]) }); box(white, at, [-1.1, 1.1], [4.86, 5.2], [-6.4, -2.6], [0, 1, 2, 3, 4]);
  // (slim posts in its band of windows; on its driver's right two doors between posts that go down to its sill, one of them ahead of the front wheel)
  const t = (q: number): number => (q + 9.2) / 17.9, sill = [flip(S[1]), flip(S[2]), flip(T[2]), flip(T[1])].map((p, i) => i < 2 ? [p[0], .62, p[2]] : p) as unknown as Wall, strip = (s: Surface, a: number, b: number, down = false): void => { pane(s, at, walls[5], [1 - t(b), 1 - t(a)], [0, 1], core, .08); if (down) pane(s, at, sill, [t(a), t(b)], [0, 1], core, .08); };
  for (const q of [-6.17, -3.22, -.27, 2.68, 5.63, 8.58]) pane(white, at, walls[1], [t(q - .08), t(q + .08)], [0, 1], core, .08); for (const q of [-6.5, -3.9, 4]) strip(white, q - .08, q + .08);
  for (const [a, b] of [[-1.34, -1.2], [-.08, 0], [1.12, 1.26], [6.89, 7.03], [8.54, 8.68]]) strip(white, a, b, true); for (const [a, b] of [[-1.2, -.08], [0, 1.12], [7.03, 8.54]]) strip(m.glass, a, b, true);
  pane(m.glass, at, walls[7], [.06, .94], [.3, .94], core); // (its rear window; then the edges of the front post and of the front door, which one sees from behind it)
  panel(white, at, [[2, 2.05, 8.5], [2.08, 2.05, 8.5], [2, 4.1, 8.4], [1.92, 4.1, 8.4]], [2, 3, 99]); panel(white, at, [[-2, .62, 6.89], [-2.08, .62, 6.89], [-2.08, 2.05, 6.89], [-2, 4.1, 6.81], [-1.92, 4.1, 6.81], [-2, 2.05, 6.89]], [-2, 2, 99]);
  for (const k of RIGHT_LEFT) { panel(m.light, at, [[1.6 * k, 1.2, 9.5], [1 * k, 1.2, 9.5], [1 * k, 1.5, 9.5], [1.6 * k, 1.5, 9.5]], core); panel(m.tail, at, [[1.54 * k, 1.1, -9.56], [1.2 * k, 1.1, -9.56], [1.2 * k, 1.75, -9.56], [1.54 * k, 1.75, -9.56]], core); }
  put(z, name, [['', band, m.body], ['roof', 'hull', white], ...WHEELS(m).filter(([, , s]) => s.indices.length)]); if (solid) felt(z, name, at, 2, 4.86, [-9.5, 9.5]);
}

/** A motor scooter on its stand, 2.8 long, 1.8 high at its handlebar, which is 1 wide. */
export function scooter(z: Zone, name: string, place: Place, o: { paint?: string } = {}): void {
  const { paint = 'hull-sea' } = o, at = framed(place), body = surface(), dark = surface(), light = surface(), R = .36;
  // (its body from the side: the rear with its seat, the low floor, the shield in front)
  const slab = (s: Surface, line: readonly (readonly [out: number, up: number])[], w: number, v = w): void => { const side = (k: number): Own[] => line.map(([q, u], i) => [k * (i < line.length / 2 ? w : v), u, q]), [a, b] = [side(1), side(-1)], c = middle([...a, ...b]); panel(s, at, a, c); panel(s, at, b, c); a.forEach((p, i) => panel(s, at, [p, a[(i + 1) % a.length], b[(i + 1) % a.length], b[i]], c)); };
  slab(body, [[-1.35, .72], [-.2, .42], [-.05, .98], [-1.4, 1.06]], .3); slab(body, [[-.25, .4], [.62, .4], [.62, .54], [-.25, .54]], .3); slab(body, [[.56, .42], [.74, .42], [.62, 1.5], [.46, 1.5]], .36, .3); slab(dark, [[-1.42, 1.06], [-.08, .98], [-.1, 1.14], [-1.4, 1.2]], .24);
  for (const x of [-.98, 1]) { const ring = (h: number): Own[] => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 4 * Math.PI; return [h, R + Math.sin(a) * R * 1.08, x + Math.cos(a) * R * 1.08]; }), [a, b] = [ring(.09), ring(-.09)]; panel(dark, at, a, [0, R, x]); panel(dark, at, b, [0, R, x]); a.forEach((p, i) => { if (i !== 5) panel(dark, at, [p, a[(i + 1) % 8], b[(i + 1) % 8], b[i]], [0, R, x]); }); }
  bar(dark, at, [0, .4, 1], [0, 1.7, .52], .07); bar(dark, at, [-.52, 1.74, .42], [.52, 1.74, .42], .05); for (const r of [-.52, .52]) panel(dark, at, [[r, 1.69, .37], [r, 1.79, .37], [r, 1.79, .47], [r, 1.69, .47]], [0, 1.74, .42]); slab(body, [[.42, 1.5], [.72, 1.5], [.66, 1.82], [.44, 1.82]], .16); panel(light, at, [[.11, 1.57, .725], [-.11, 1.57, .725], [-.1, 1.75, .69], [.1, 1.75, .69]], [0, 1.6, 0]);
  put(z, name, [['', paint, body], ['dark', 'rubber', dark], ['lamp', 'glass-pale', light]]);
}

export interface ParkedOptions { square?: boolean; full?: number; seed?: number; solid?: boolean }
/** The places for cars on one side of a line, their middles and where they face: the line is the kerb, and it lies on their drivers' right. They stand one
 * behind the other along it (8.6 each, 3.4 deep) or, `square`, side by side across it, most of them with their noses to it (4.3 each, 7.8 deep).
 * `full`: how many of the places are taken (every one; in `parked` .8), `seed`: which ones. */
export function parking(line: Curve, side: Side, o: ParkedOptions = {}): Stand[] {
  const { square = false, full = 1, seed = 1 } = o, rand = chance(seed * 104729), each = square ? 4.3 : 8.6, long = C.lengthOf(line), n = Math.max(1, Math.floor(long / each)), k = side === 'left' ? -1 : 1, out: Stand[] = [];
  for (let i = 0; i < n; i++) { const { at, way } = beside(line, (long - n * each) / 2 + each * (i + .5), (square ? 4.1 : 1.95) * k), turn = rand(), here = rand() < full; if (here) out.push([...at, square ? way + (turn < .8 ? -90 : 90) * k : way + (k > 0 ? 180 : 0)]); }
  return out;
}
/** Cars of all kinds and colours on these places, most of them white. Each kind's body is built once in each of its colours and the rest of it once, so
 * give it the places of all streets together. */
export function cars(z: Zone, name: string, places: readonly Stand[], o: { seed?: number; solid?: boolean } = {}): void {
  const { seed = 1, solid = false } = o, rand = chance(seed * 15485863), KINDS: readonly CarKind[] = ['hatch', 'suv', 'saloon'], lists = new Map<string, Stand[]>(), add = (key: string, p: Stand): void => { const l = lists.get(key); if (l) l.push(p); else lists.set(key, [p]); };
  const colours: Readonly<Record<CarKind, readonly string[]>> = { hatch: ['hull', 'hull-sea', 'hull', 'hull-coral', 'hull-sand'], suv: ['hull', 'hull-navy', 'hull-sand', 'hull'], saloon: ['hull', 'hull-navy', 'hull', 'hull-sand'] };
  for (const p of places) { const kind = KINDS[Math.min(2, Math.floor(rand() * 2.8))], paint = colours[kind][Math.floor(rand() * colours[kind].length)]; add(kind, p); add(`${kind} ${paint}`, p); }
  for (const [key, list] of lists) z.repeat(list, (q, p) => { const [kind, paint] = key.split(' ') as [CarKind, string | undefined], shape = SHAPES[kind], at = framed(p as unknown as Place), m = carOf(at, shape), n = `${name} ${kind}`; if (paint) q.put(n, paint, m.body, SEEN); else { put(q, n, WHEELS(m)); if (solid) felt(q, n, at, 1.45, shape.roof.high + shape.roof.thick, [shape.shoulder[0][2], shape.shoulder[shape.shoulder.length - 1][2]]); } });
}
/** A row of parked cars along the kerb `line`, on its `side`: true gaps, a few places empty (see `parking`). `solid`: a rider runs into them. (For several
 * streets: `cars` with the `parking` of each.) */
export function parked(z: Zone, name: string, line: Curve, side: Side, o: ParkedOptions = {}): void { cars(z, name, parking(line, side, { full: .8, ...o }), o); }

// ---- the quay front
/** A roof as thin as a leaf over a rectangle, its lower face at `u`: its edge is a hand's breadth high, and its underside runs in under it to where
 * it is thicker. */
function leaf(s: Surface, at: Frame, [r0, r1]: Span, [o0, o1]: Span, u: number, edge = .2, deep = .3, inset = 2): void {
  const full: Plan = [[r1, o0], [r1, o1], [r0, o1], [r0, o0]]; block(s, at, [[r1 - inset, o0 + inset], [r1 - inset, o1 - inset], [r0 + inset, o1 - inset], [r0 + inset, o0 + inset]], [u, u + deep], { upper: full, foot: true, top: false }); block(s, at, full, [u + deep, u + deep + edge]); lid(s, at, [r0, r1], [o0, o1], u + deep + edge);
}
/** The hidden lower face of a slab's top. (Shadows are thrown by faces that look away from the sun: without it a line of false sunlight lies on a wall that ends under the slab.) */
function lid(s: Surface, at: Frame, [r0, r1]: Span, [o0, o1]: Span, top: number): void { box(s, at, [r0 + .05, r1 - .05], [top - .04, top], [o0 + .05, o1 - .05], [5]); }
/** So many slim posts in a row from one place to another. */
function posts(s: Surface, at: Frame, from: Own, to: Own, n: number, high: number, w = .11): void { for (let i = 0; i <= n; i++) { const t = i / n, [r, u, o] = [0, 1, 2].map(k => from[k] + (to[k] - from[k]) * t); box(s, at, [r - w, r + w], [u, u + high], [o - w, o + w], [0, 1, 2, 3]); } }

/** A window or a door, a hand's breadth before a wall that looks straight out, or back where `wall` is behind the middle: its face, its head and its sides (`bare`: only its face). */
const flat = (s: Surface, at: Frame, r: Span, u: Span, wall: number, bare = false, proud = .12): Surface => box(s, at, r, u, wall > 0 ? [wall, wall + proud] : [wall - proud, wall], [wall > 0 ? 2 : 0, ...(bare ? [] : [1, 3, 4])]);

/** A restaurant on the quay, 31 wide, 23.5 deep, 6 high (its chimney 7.6): a glass pavilion with a timber kitchen, a thin white roof that reaches far out,
 * and before it a timber terrace with tables, five of them under parasols (`canvas`). Its place is the middle of it; its terrace is .36 high. `down`: how
 * far its base goes below its place. `piles`: it reaches out over the water, on round piles that go so far below its place. (There, and where its base
 * goes down more than a metre, a slim rail stands round its terrace, back to 5 metres behind its middle: it lies half over the quay.) */
export function restaurant(z: Zone, name: string, place: Place, o: { canvas?: string; down?: number; piles?: number } = {}): void {
  const { canvas = 'canvas', piles, down = piles ? .45 : .2 } = o, at = framed(place), base = surface(), floor = surface(), glass = surface(), white = surface(), wood = surface(), roof = surface(), F = .36, H = 5.2, B = F - .12;
  box(base, at, [-15.5, 15.5], [-down, B], [-11.75, 11.75], piles ? undefined : [0, 1, 2, 3, 4]); box(floor, at, [-15.3, 15.3], [B, F], [-1.4, 11.55], [0, 1, 2, 3, 4]);
  box(glass, at, [-12.6, 5.6], [B, H + .22], [-9.6, -1.4], [0, 2, 3]); for (let i = 0; i <= 5; i++) { const r = -12.52 + 18.04 * i / 5; box(white, at, [r - .08, r + .08], [B, H + .22], [-1.42, -1.24], [1, 2, 3]); box(white, at, [r - .08, r + .08], [B, H + .22], [-9.76, -9.58], [0, 1, 3]); } box(white, at, [-12.6, 5.6], [3.5, 3.64], [-1.42, -1.28], [2, 4, 5]); box(white, at, [-12.76, -12.58], [B, H + .22], [-5.58, -5.42], [0, 2, 3]);
  box(wood, at, [5.6, 13.4], [B, H + .22], [-10, -.4], [0, 1, 2, 3]); flat(white, at, [10.4, 12], [B, 3.7], -10); flat(glass, at, [6.8, 9.6], [2, 3.7], -10); box(white, at, [8.6, 10.2], [H, H + 2.4], [-7.4, -5.8], [0, 1, 2, 3, 4]); leaf(roof, at, [-15.2, 15.2], [-11.4, 4.6], H + .1); posts(white, at, [-14.4, F, 3.8], [14.4, F, 3.8], 5, H);
  put(z, name, [['base', 'stone-pale', base], ['terrace', 'deck', floor], ['glass', 'glass-dark', glass], ['', 'white', white], ['timber', 'timber', wood], ['roof', 'white', roof]]);
  // (its tables: three in the shade of the roof, five under parasols; two woven chairs at each)
  const on = (r: number, u: number, q: number): Stand => [...at([r, u, q]), place[3] ?? 180], sunny = [-12, -6, 0, 6, 12].map(r => on(r, F, 8.2));
  z.repeat([...sunny, ...[-9, -3, 3].map(r => on(r, F, 1.5))], (own, p) => { const to = framed(p as unknown as Place), table = surface(), chairs = surface();
    box(table, to, [-.7, .7], [1.1, 1.2], [-.7, .7]); box(table, to, [-.08, .08], [0, 1.15], [-.08, .08], [0, 1, 2, 3]);
    for (const k of RIGHT_LEFT) { box(chairs, to, k > 0 ? [.8, 1.5] : [-1.5, -.8], [0, .72], [-.45, .45], [0, k > 0 ? 3 : 1, 2, 4]); box(chairs, to, k > 0 ? [1.5, 1.66] : [-1.66, -1.5], [0, 1.46], [-.45, .45], [0, 1, 2, 3, 4]); }
    put(own, name, [['tables', 'white', table], ['chairs', 'driftwood', chairs]]); });
  z.repeat(sunny, (own, p) => { const to = framed(p as unknown as Place), pole = surface(), cloth = surface(), ring = (w: number, u: number): Own[] => [[w, u, -w], [w, u, w], [-w, u, w], [-w, u, -w], [w, u, -w]];
    bar(pole, to, [0, 1.2, 0], [0, 4, 0], .06); skin(to, [ring(2.15, 3.16), ring(2.15, 3.34), ring(0, 4.3)], cloth); panel(cloth, to, ring(2.13, 3.18).slice(0, 4), [0, 99, 0]); put(own, name, [['parasol poles', 'white', pole], ['parasols', canvas, cloth]]); });
  if (piles || down > 1) { // (over the water: a slim rail round the terrace, as far back as the quay)
    const rail = surface(), line: Own[] = [[15.1, F, -5], [15.1, F, 11.35], [-15.1, F, 11.35], [-15.1, F, -5]], stands: Stand[] = [on(-15.1, F, -5)]; for (let i = 0; i < 3; i++) { const [a, b] = [line[i], line[i + 1]], n = i === 1 ? 12 : 6; for (const u of [.9, 1.65]) bar(rail, at, [a[0], F + u, a[2]], [b[0], F + u, b[2]], .045, .045, 3); for (let t = 0; t < n; t++) stands.push(on(a[0] + (b[0] - a[0]) * t / n, F, a[2] + (b[2] - a[2]) * t / n)); }
    z.put(`${name} rail`, 'rail-white', rail, SEEN); z.repeat(stands, (own, p) => { const post = surface(); bar(post, framed(p as unknown as Place), [0, -.13, 0], [0, 1.65, 0], .045, .045, 3); own.put(`${name} rail posts`, 'rail-white', post, SEEN); });
  }
  if (piles) z.repeat([-14.4, -7.2, 0, 7.2, 14.4].flatMap(r => [10.6, 3.4].map(q => on(r, 0, q))), (own, p) => { const foot = surface(); bar(foot, framed(p as unknown as Place), [0, -piles, 0], [0, .05 - down, 0], .3, .3, 6); own.put(`${name} piles`, 'concrete-dark', foot, SEEN); });
}

/** The market hall, 43 long (7.2 for each of its `folds`), 17 deep, 9 high: a folded white roof on a slim post under each of its valleys, open on all sides,
 * timber counters in its shade and a plain white house for the fishmonger at its right end. */
export function marketHall(z: Zone, name: string, place: Place, o: { folds?: number; down?: number } = {}): void {
  const { folds = 6, down = .2 } = o, at = framed(place), base = surface(), white = surface(), wood = surface(), glass = surface(), one = surface(), two = surface(), W = 7.2, w = folds * W / 2, D = 8.5, low = 5.6, high = 8.6, T = .34;
  box(base, at, [-w + .2, w - .2], [-down, .2], [-D + 1, D - 1], [0, 1, 2, 3, 4]);
  // (each fold is two leaves, whose edges draw a line of peaks along both its long sides)
  for (let i = 0; i < folds; i++) for (const k of [0, 1]) {
    const [r0, r1] = [-w + W * (i + k / 2), -w + W * (i + (k + 1) / 2)], [u0, u1] = k ? [high, low] : [low, high], s = k ? two : one, q = (o: number, t: number): Own[] => [[r0, u0 + t, o], [r1, u1 + t, o]], m = (r0 + r1) / 2;
    panel(s, at, [...q(D, T), ...q(-D, T).reverse()], UNDER); panel(s, at, [...q(D, 0), ...q(-D, 0).reverse()], [m, 99, 0]); for (const e of [D, -D]) panel(s, at, [...q(e, 0), ...q(e, T).reverse()], [m, 7, 0]);
    if (i + k === 0 || i + k === folds) panel(s, at, k ? [[r1, u1, D], [r1, u1, -D], [r1, u1 + T, -D], [r1, u1 + T, D]] : [[r0, u0, D], [r0, u0, -D], [r0, u0 + T, -D], [r0, u0 + T, D]], [m, 7, 0]);
  }
  const [h0, h1] = [w - 10.6, w - 2], walls = block(white, at, [[h1, -4.6], [h1, 4.6], [h0, 4.6], [h0, -4.6]], [.2, 4.7]), core: Own = [(h0 + h1) / 2, 2, 0]; pane(glass, at, walls[1], [.08, .92], [.28, .82], core); pane(wood, at, walls[2], [.34, .66], [0, .76], core); pane(glass, at, walls[3], [.08, .6], [.36, .76], core); pane(wood, at, walls[3], [.7, .88], [0, .76], core);
  put(z, name, [['base', 'stone-pale', base], ['', 'white', white], ['glass', 'glass-dark', glass], ['roof', 'white', one], ['roof b', 'white', two], ['doors', 'timber', wood]]);
  // (its posts, those at the ends a little longer, and its counters)
  const on = (r: number, q: number): Stand => [...at([r, .2, q]), place[3] ?? 180], each = Array.from({ length: folds + 1 }, (_, i) => i);
  for (const end of [true, false]) z.repeat([-D + 2, D - 2].flatMap(q => each.filter(i => (i % folds === 0) === end).map(i => on(Math.max(.3 - w, Math.min(w - .3, W * i - w)), q))), (own, p) => own.put(`${name} ${end ? 'end posts' : 'posts'}`, 'white', box(surface(), framed(p as unknown as Place), [-.15, .15], [0, low + (end ? .18 : .1)], [-.15, .15], [0, 1, 2, 3]), SEEN));
  z.repeat([-2.9, 2.9].flatMap(q => each.slice(0, Math.max(0, folds - 2)).map(i => on(W * (i + .5) - w, q))), (own, p) => { const to = framed(p as unknown as Place); put(own, name, [['counters', 'timber', box(surface(), to, [-2.4, 2.4], [0, 1.35], [-.8, .8], [0, 1, 2, 3])], ['tops', 'white', box(surface(), to, [-2.6, 2.6], [1.3, 1.42], [-1, 1])]]); });
}

/** Boat sheds side by side (`count`, 1 to 5), each 10.4 wide, 18 deep (19.4 with its eaves) and 8.8 high: white gables, ribbed metal roofs, tall folding
 * doors of timber to where they face. `open`: which of them stand open, dark rooms that hold a `skiff` (0 is the left one as one looks at them; [] for
 * none). `wall`, `door`: their paints. `down`: how far their walls go below their place. */
export function boatShed(z: Zone, name: string, place: Place, o: { count?: number; open?: readonly number[]; wall?: string; door?: string; down?: number } = {}): void {
  const { count = 4, open = [1], wall = 'white', door = 'timber', down = .3 } = o, at = framed(place), W = 10.4, w = count * W / 2, D = 9, E = 5.2, R = 8.5, walls = surface(), roof = surface(), rim = surface(), leaves = [surface(), surface()] as const, dark = surface(), glass = surface();
  for (const k of RIGHT_LEFT) { const side: Wall = [[w * k, -down, -D], [w * k, -down, D], [w * k, E, D], [w * k, E, -D]]; panel(walls, at, side, [0, 1, 0]); for (const t of [.12, .4, .68]) pane(glass, at, side, [t, t + .2], [.62, .84], [0, 1, 0]); }
  for (let i = 0; i < count; i++) {
    const m = -w + W * (i + .5), h = W / 2, [a, b] = [3.6, E], inside = open.includes(i); for (const e of [D, -D]) panel(walls, at, inside && e > 0 ? [[m - h, E, e], [m + h, E, e], [m, R, e]] : [[m - h, -down, e], [m + h, -down, e], [m + h, E, e], [m, R, e], [m - h, E, e]], [m, 2, 0]);
    for (const k of RIGHT_LEFT) { const e = i === (k > 0 ? count - 1 : 0) ? .5 : 0, q = (o: number, t: number): Own[] => [[m, R + t, o], [m + (h + e) * k, E - e * .63 + t, o]]; panel(roof, at, [...q(D + .7, .26), ...q(-D - .7, .26).reverse()], UNDER); panel(rim, at, [...q(D + .7, 0), ...q(D + .7, .26).reverse()], [m, 3, 0]); panel(rim, at, [...q(-D - .7, 0), ...q(-D - .7, .26).reverse()], [m, 3, 0]); panel(rim, at, [...q(D + .7, 0), ...q(-D - .7, 0).reverse()], [m, 99, 0]); if (e) panel(rim, at, [q(D + .7, 0)[1], q(D + .7, .26)[1], q(-D - .7, .26)[1], q(-D - .7, 0)[1]], [m, 3, 0]); }
    // (its door: four leaves in a white frame; where it stands open they are folded to both sides of a dark room, 9 deep. Behind: a small door and a window)
    box(rim, at, [m - a - .3, m + a + .3], [b, b + .3], [D, D + .34], [1, 2, 3, 4, 5]); for (const k of RIGHT_LEFT) box(rim, at, k > 0 ? [m + a, m + a + .3] : [m - a - .3, m - a], [0, b], [D, D + .34], [1, 2, 3]);
    if (inside) { const room: Plan = [[m + a, 0], [m + a, D], [m - a, D], [m - a, 0]]; block(dark, at, room, [.05, b], { within: true, sides: k => k === 1 ? null : dark }); for (const [u, from] of [[.05, -99], [b, 99]]) panel(dark, at, room.map(([r, q]): Own => [r, u, q]), [m, from, D / 2]); for (const k of RIGHT_LEFT) panel(walls, at, [[m + a * k, -down, D], [m + h * k, -down, D], [m + h * k, b, D], [m + a * k, b, D]], [m, 2, 0]); for (const k of RIGHT_LEFT) for (const j of [0, 1]) { const r = a - .02 - .17 * j; box(leaves[j], at, k > 0 ? [m + r - .15, m + r] : [m - r, m - r + .15], [.06, b + .02], [D + .12, D + 1.92 - .06 * j], [1, 2, 3, 4]); } }
    else for (let j = 0; j < 4; j++) flat(leaves[j % 2], at, [m - a + a / 2 * j, m - a + a / 2 * (j + 1)], [.06, b], D, true, .2);
    flat(leaves[0], at, [m - 3.4, m - 1.9], [0, 3.4], -D); flat(glass, at, [m - .6, m + 3.2], [1.7, 3.4], -D);
  }
  put(z, name, [['', wall, walls], ['roof', 'roof', roof], ['edge', 'white', rim], ['door', door, leaves[0]], ['door b', door, leaves[1]], ['dark', 'dark', dark], ['glass', 'glass-dark', glass]]);
}

/** The harbour office, 16.4 wide, 11.6 deep, 11.3 high (its mast 19): a white house with wide windows behind a porch, and over its right end a glazed room
 * whose panes lean out, with a deck to walk round it. `down`: how far its base goes below its place. */
export function harbourOffice(z: Zone, name: string, place: Place, o: { down?: number } = {}): void {
  const { down = .3 } = o, at = framed(place), walls = surface(), glass = surface(), white = surface(), wood = surface(), steel = surface(), H = 5, U = 6.6, V = 10.9;
  const Q = 3.7; box(walls, at, [-7, 7], [-down, H + .15], [-4.5, Q], [0, 1, 2, 3]); box(walls, at, [.6, 6.6], [H, U + .05], [-3.2, 3.6], [0, 1, 2, 3]); leaf(white, at, [-7.7, 7.7], [-5.2, 6.4], H, .16, .22, 1.4);
  for (const r of [-4.67, 0]) flat(glass, at, [r - 1.7, r + 1.7], [1.5, 4.1], Q); flat(wood, at, [3.8, 5.5], [0, 3.7], Q); posts(white, at, [-7, 0, 5.7], [7, 0, 5.7], 3, H + .2);
  for (const k of RIGHT_LEFT) box(glass, at, k > 0 ? [7, 7.12] : [-7.12, -7], [1.5, 4.1], [-2.6, 2.4], [0, 2, k > 0 ? 1 : 3, 4]); for (const r of [-5.6, -1.4, 2.8]) flat(glass, at, [r, r + 2.8], [1.9, 3.9], -4.5);
  // (the room over it: its deck, a low wall, glass that leans out, a roof)
  box(white, at, [-1.3, 8.5], [U, U + .26], [-5.1, 5.5]); lid(white, at, [-1.3, 8.5], [-5.1, 5.5], U + .26); const low: Plan = [[7, -3.6], [7, 4], [.2, 4], [.2, -3.6]], out: Plan = [[7.7, -4.1], [7.7, 4.7], [-.5, 4.7], [-.5, -4.1]]; block(walls, at, low, [U + .26, U + 1.3], { top: false }); const room = block(glass, at, low, [U + 1.3, V + .1], { upper: out, top: false }); leaf(white, at, [-1.5, 8.7], [-5.1, 5.7], V, .18, .26, 1.2);
  for (const w of room) for (const t of [1 / 3, 2 / 3]) pane(white, at, w, [t - .015, t + .015], [0, 1], [3.6, 8, 0]);
  low.forEach(([r, b], i) => bar(white, at, [r, U + 1.3, b], [out[i][0], V + .1, out[i][1]], .087));
  const rail: Own[] = [[8.4, U + 1.8, -5], [8.4, U + 1.8, 5.4], [-1.2, U + 1.8, 5.4], [-1.2, U + 1.8, -5], [8.4, U + 1.8, -5]], stands: Stand[] = []; for (let i = 0; i < 4; i++) { const [a, b] = [rail[i], rail[i + 1]]; for (const d of [0, .75]) bar(steel, at, [a[0], a[1] - d, a[2]], [b[0], b[1] - d, b[2]], .045, .045, 3); for (const t of [0, .25, .5, .75]) stands.push([...at([a[0] + (b[0] - a[0]) * t, U + .2, a[2] + (b[2] - a[2]) * t]), place[3] ?? 180]); }
  bar(white, at, [3.6, V + .4, -2.4], [3.6, 19, -2.4], .11, .06); box(white, at, [2.2, 5], [16.55, 16.65], [-2.45, -2.35], [0, 1, 2, 3, 4, 5]); box(white, at, [2.7, 4.5], [14.2, 14.45], [-2.6, -2]);
  put(z, name, [['', 'white', walls], ['glass', 'glass-dark', glass], ['roof', 'white', white], ['door', 'timber', wood], ['rail', 'rail-white', steel]]);
  z.repeat(stands, (own, p) => { const post = surface(); bar(post, framed(p as unknown as Place), [0, 0, 0], [0, 1.6, 0], .045, .045, 3); own.put(`${name} rail posts`, 'rail-white', post, SEEN); });
}

const round = (n: number, r: number, u: number): Own[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i + .5) / n * 2 * Math.PI; return [Math.cos(a) * r, u, Math.sin(a) * r]; });
/** A round thing from the rings of its outline, foot first, with a lid on its last ring if it asks for one. */
function turned(s: Surface, at: Frame, n: number, line: readonly (readonly [radius: number, up: number])[], lid = false): Own[][] { const rings = line.map(([r, u]) => round(n, r, u)); skin(at, rings, s); if (lid) panel(s, at, rings[rings.length - 1].slice(0, n), UNDER); return rings; }
/** The lighthouse, 26 high from its foot: a plain white tower on a round base, a gallery round its glazed lantern, and the keeper's small house beside it (to its right as
 * one looks at its door, 13 by 8.5; none with `house: false`). `down`: how far its base goes into the rock. */
export function lighthouse(z: Zone, name: string, place: Place, o: { house?: boolean; down?: number } = {}): void {
  const { house = true, down = 1 } = o, at = framed(place), base = surface(), tower = surface(), top = surface(), glass = surface(), dark = surface(), wood = surface(), R = (u: number): number => 3.3 - 1.15 * ((u - 1) / 18) ** .8;
  turned(base, at, 12, [[4.9, -down], [4.7, 1]], true); for (const i of [1, 2]) box(base, at, [-1.4, 1.4], [-down, 1 - i / 3], [4.2, 4.6 + .55 * i], [1, 2, 3, 4]); turned(tower, at, 12, [[R(1), 1], [R(7), 7], [R(19), 19]]);
  turned(top, at, 8, [[2.1, 18.4], [3.6, 19.5], [3.6, 19.85]], true); turned(top, at, 8, [[1.98, 19.85], [1.98, 20.9]], true); turned(glass, at, 8, [[1.74, 20.9], [1.74, 23.4]]);
  turned(top, at, 8, [[1.7, 23.3], [2.3, 23.4], [2.26, 23.64], [1.2, 24.7], [.13, 25.2]]); bar(top, at, [0, 25.1, 0], [0, 26, 0], .1, .06);
  // (one side of the gallery's rail and one rib of the lantern, eight times round)
  z.repeat(Array.from({ length: 8 }, (_, i): Stand => [place[0], place[1], place[2], (place[3] ?? 180) + 45 * i]), (own, p) => { const to = framed(p as unknown as Place), rail = surface(), [a, b] = round(8, 3.42, 21.4); for (const d of [0, .75]) bar(rail, to, [a[0], 21.4 - d, a[2]], [b[0], 21.4 - d, b[2]], .05, .05, 3); bar(rail, to, [a[0], 19.8, a[2]], a, .05, .05, 3);
    const lamp = round(8, 1.74, 0), [o] = round(8, 1.87, 0); for (const e of [lamp[1], lamp[7]]) { const [r, q] = [0, 2].map(k => lamp[0][k] + (e[k] - lamp[0][k]) * .13); panel(rail, to, [[r, 20.9, q], [o[0], 20.9, o[2]], [o[0], 23.4, o[2]], [r, 23.4, q]], [0, 22, 0]); } own.put(`${name} rail`, 'rail-white', rail, SEEN); });
  // (its door, and three small windows over it)
  const face = (s: Surface, u: number, w: number, h: number): void => { const q = (v: number): number => R(v) * Math.cos(Math.PI / 12) + .16; panel(s, at, [[-w, u, q(u)], [w, u, q(u)], [w, u + h, q(u + h)], [-w, u + h, q(u + h)]], [0, u, 0]); for (const r of [-w, w]) panel(s, at, [[r, u, q(u)], [r, u + h, q(u + h)], [r, u + h, q(u + h) - .3], [r, u, q(u) - .3]], [0, u, 0]); panel(s, at, [[-w, u + h, q(u + h)], [w, u + h, q(u + h)], [w, u + h, q(u + h) - .3], [-w, u + h, q(u + h) - .3]], UNDER); }; face(wood, 1, .85, 3.3); for (const u of [6.4, 10.6, 14.8]) face(dark, u, .42, 1.5);
  const wall = surface(), tiles = surface(), edge = surface(); if (house) {
    const [r0, r1] = [5.6, 18.6], d = 4.25, m = -.6, E = 4.7, P = 7; box(base, at, [r0 - .5, r1 + .5], [-down, .3], [m - d - .5, m + d + .5], [0, 1, 2, 3, 4]); for (const r of [r0, r1]) panel(wall, at, [[r, .3, m - d], [r, .3, m + d], [r, E, m + d], [r, P, m], [r, E, m - d]], [12, 2, m]); box(wall, at, [r0, r1], [.3, E], [m - d, m + d], [0, 2]);
    for (const k of RIGHT_LEFT) { const q = (r: number, v: number): Own[] => [[r, P + v, m], [r, E - .36 + v, m + (d + .65) * k]]; panel(tiles, at, [...q(r0 - .5, .24), ...q(r1 + .5, .24).reverse()], UNDER); panel(edge, at, [...q(r0 - .5, 0), ...q(r1 + .5, 0).reverse()], [12, 99, m]); for (const r of [r0 - .5, r1 + .5]) panel(edge, at, [...q(r, 0), ...q(r, .24).reverse()], [12, 5, m]); panel(edge, at, [q(r0 - .5, 0)[1], q(r0 - .5, .24)[1], q(r1 + .5, .24)[1], q(r1 + .5, 0)[1]], [12, 5, m]); }
    box(wall, at, [15.4, 16.5], [E, P + 1.1], [m - 1.6, m - .5], [0, 1, 2, 3, 4]); flat(wood, at, [11.3, 12.8], [.3, 3.6], m + d); for (const r of [7.4, 9.3, 14.2, 16.1]) flat(dark, at, [r - .6, r + .6], [1.6, 3.5], m + d); for (const r of [8.2, 12, 15.8]) flat(dark, at, [r - .8, r + .8], [1.6, 3.5], m - d);
  }
  put(z, name, [['base', 'stone-pale', base], ['', 'white', tower], ['gallery', 'white', top], ['glass', 'glass-pale', glass], ['window', 'glass-dark', dark], ['door', 'timber', wood], ...(house ? [['house', 'white', wall], ['roof', 'roof-clay', tiles], ['edge', 'white', edge]] as const : [])]);
}
/** The light at the end of a mole: a white post 7 high on a round concrete foot 3 wide. `down`: how far the foot goes below its place. */
export function moleLight(z: Zone, name: string, place: Place, o: { down?: number } = {}): void {
  const { down = .3 } = o, at = framed(place), foot = surface(), post = surface(), light = surface(); turned(foot, at, 8, [[1.5, -down], [1.4, .9]], true); turned(post, at, 8, [[.55, .9], [.36, 5], [.95, 5.25], [.95, 5.4]], true); turned(light, at, 8, [[.34, 5.4], [.34, 6.3]]); turned(post, at, 8, [[.34, 6.25], [.58, 6.35], [0, 7]]);
  put(z, name, [['foot', 'concrete-dark', foot], ['', 'white', post]]); z.put(`${name} light`, 'lamp', light, { ...SEEN, shadow: false });
}
/** The fuel berth: a wide float, 18 by 6.6, with a white hut, two pumps and a thin roof over them, 5.9 high over the water. Its place is on the water; boats
 * lie along the side it faces. */
export function fuelDock(z: Zone, name: string, place: Place): void {
  const at = framed(place), boards = surface(), float = surface(), white = surface(), glass = surface(), pumps = surface(), soft = surface(), piles = surface(), F = .8;
  box(boards, at, [-9, 9], [F - .1, F], [-3.3, 3.3], [0, 1, 2, 3, 4]); box(float, at, [-8.94, 8.94], [-.3, F - .06], [-3.24, 3.24], [0, 1, 2, 3]); box(soft, at, [-8.6, 8.6], [F - .5, F + .12], [3.3, 3.5], [0, 1, 2, 3, 4]);
  leaf(white, at, [-6.6, 6.2], [-3.4, 3.1], F + 4.7, .18, .26, 1.4); posts(white, at, [-.6, F, -.9], [5, F, -.9], 1, 4.8, .15);
  // (the hut carries the roof's left end: a glass door and a window to the pumps, wide windows to the water and to the other side)
  const walls = block(white, at, [[-2.4, -2.7], [-2.4, .9], [-6, .9], [-6, -2.7]], [F, F + 4.85], { top: false }), core: Own = [-4.2, 2, -.9]; for (const [k, a, b, foot] of [[0, .08, .46, 0], [0, .54, .92, .3], [1, .1, .9, .3], [2, .12, .88, .3]]) pane(glass, at, walls[k], [a, b], [foot, .7], core);
  for (const r of [1.1, 3.4]) { box(pumps, at, [r - .5, r + .5], [F, F + 2.3], [-.3, .4], [0, 1, 2, 3, 4]); flat(glass, at, [r - .34, r + .34], [F + 1.4, F + 2], .4, true, .085); }
  for (const r of [-8.4, 8.4]) { const on: Frame = ([a, u, b]) => at([a + r, u, b - 3.8]); turned(piles, on, 6, [[.32, -.4], [.32, 3.6]], true); }
  put(z, name, [['', 'deck-grey', boards], ['float', 'concrete-dark', float], ['fender', 'rubber', soft], ['roof', 'white', white], ['glass', 'glass-dark', glass], ['pumps', 'hull-coral', pumps], ['piles', 'concrete-dark', piles]]);
}
