import * as C from '../../../parkKit/curves';
import type { Along, Curve, Point } from '../../../parkKit/curves';
import { letters, lettersWide } from '../../../parkKit/letters';
import type { PutOptions, Zone } from '../../../parkKit/plan';
import { faced, merge, surface, tube, type Surface } from '../../../parkKit/surfaces';
import { body, box, framed, type Place } from './town';

// MOTU BEACH: what the contest puts up for a week, and takes away again.
//
// White cloth on slim white steel, plywood, black loudspeakers, barriers. It all stands ON the town's paving, on feet, pads and weights
// that can be seen, and nothing of it is dug in. Each thing is a plain function that takes a zone, a name and a place.

/** A point in a thing's own frame: metres to the right as one looks at its face, up, and out of its face. */
type Own = readonly [right: number, up: number, out: number];
type Span = readonly [from: number, to: number];
type Frame = ReturnType<typeof framed>;
const RAD = Math.PI / 180, SEEN: PutOptions = { solid: false }, FELT: PutOptions = { visible: false };
/** A ceiling that is only seen. The game's shadows begin .12 below what throws them: what throws the shade lies a little above such a ceiling, or a bright line would run along the top of every wall. */
const LINING: PutOptions = { solid: false, shadow: false };
/** The contest's cloth and boards (a white without the grain of the town's walls: it is cloth, not plaster), its steel, its black boxes, and what holds it down. */
const CLOTH = 'hull', STEEL = 'rail-white', BLACK = 'dark', WEIGHT = 'concrete-mid';

/** A place in a thing's own frame, turned from it by so many degrees (to the left as one looks at its face). */
const there = (at: Frame, place: Place, own: Own, turn = 0): Place => [...at(own), (place[3] ?? 180) + turn] as unknown as Place;
/** What comes again within a thing: it is built once, at the first of its places. */
const again = (z: Zone, places: readonly Place[], make: (z: Zone, place: Place) => void): void => z.repeat(places, (q, p) => make(q, p as Place));
/** A bar through points of a thing's own frame. */
const bar = (s: Surface, at: Frame, line: readonly Own[], thick: Along = .05, sides = 4, ends = false): void => { merge(s, tube(C.curve(line.map(at)), thick, sides, ends)); };
/** A frame inside a thing's frame: at a point of it, turned about its upright (degrees, its face to the right), then its face tipped down. */
const inside = (at: Frame, [r, u, o]: Own, turn = 0, tip = 0): Frame => { const s = Math.sin(turn * RAD), c = Math.cos(turn * RAD), p = Math.sin(tip * RAD), q = Math.cos(tip * RAD); return ([x, y, w]: Own): Point => { const f = w * q + y * p; return at([r + x * c + f * s, u + y * q - w * p, o - x * s + f * c]); }; };
/** A flat face of three corners or more, that looks away from a point behind it. */
function facet(s: Surface, corners: readonly Point[], behind: Point): void {
  const n = [0, 1, 2].map(k => corners.reduce((a, p, i) => { const q = corners[(i + 1) % corners.length], j = (k + 1) % 3, l = (k + 2) % 3; return a + (p[j] - q[j]) * (p[l] + q[l]); }, 0)), long = Math.hypot(...n) || 1, first = s.positions.length / 3;
  const way = n.reduce((a, v, k) => a + v * (corners[0][k] - behind[k]), 0) >= 0 ? 1 : -1;
  for (const p of corners) { s.positions.push(...p); s.normals.push(...n.map(v => v / long * way)); s.uvs.push(p[0], p[2]); }
  for (let i = 1; i < corners.length - 1; i++) s.indices.push(first, first + (way > 0 ? i : i + 1), first + (way > 0 ? i + 1 : i));
}
/** A flat face let into another, both in one plane: a rim from corner to corner, and the field in it. Nothing lies before or behind anything here, so it stays still however far away one is. */
function inlaid(rim: Surface, field: Surface, outer: readonly Point[], inner: readonly Point[], behind: Point): void {
  outer.forEach((p, i) => { const j = (i + 1) % outer.length; facet(rim, [p, outer[j], inner[j], inner[i]], behind); }); facet(field, inner, behind);
}
/** The front of a box at `o`, with a rim `m` wide round what is let into it, and a back behind that: the parts of a copy that is turned stand up to a centimetre apart, and through the joint one would look out at the other side. */
function front(rim: Surface, field: Surface, at: Frame, [r0, r1]: Span, [u0, u1]: Span, o: number, m: number): void {
  const four = (k: number, q = o): Point[] => ([[r0 + k, u0 + k, q], [r1 - k, u0 + k, q], [r1 - k, u1 - k, q], [r0 + k, u1 - k, q]] as const).map(at), behind = at([(r0 + r1) / 2, (u0 + u1) / 2, o - 1]); inlaid(rim, field, four(0), four(m), behind); facet(rim, four(m / 3, o - .13), behind);
}
/** A shape turned about any axis, `outline` its [radius, metres along the axis] from its one end to its other. */
function spun(s: Surface, at: Frame, foot: Own, way: Own, outline: readonly (readonly [number, number])[], sides = 8): void {
  const a = at(foot), b = at([foot[0] + way[0], foot[1] + way[1], foot[2] + way[2]]), unit = (v: number[]): number[] => { const l = Math.hypot(...v) || 1; return v.map(w => w / l); }, cross = (p: number[], q: number[]): number[] => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const d = unit([0, 1, 2].map(k => b[k] - a[k])), u = unit(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), out = surface();
  const spoke = (i: number): number[] => { const q = (i + .5) / sides * 2 * Math.PI; return [0, 1, 2].map(k => u[k] * Math.cos(q) + v[k] * Math.sin(q)); }, place = (i: number, r: number, h: number): Point => { const w = spoke(i); return [0, 1, 2].map(k => a[k] + d[k] * h + w[k] * r) as unknown as Point; };
  for (let k = 0; k + 1 < outline.length; k++) {
    const [r0, h0] = outline[k], [r1, h1] = outline[k + 1], long = Math.hypot(r1 - r0, h1 - h0) || 1, across = (h1 - h0) / long, up = (r0 - r1) / long, ring = (r: number, h: number): Point[] => Array.from({ length: sides }, (_, i) => place(i, r, h));
    if (Math.abs(h1 - h0) < 1e-6 && (!r0 || !r1)) { facet(out, ring(r0 || r1, h0), [0, 1, 2].map(j => a[j] + d[j] * (h0 - Math.sign(up))) as unknown as Point); continue; }
    const first = out.positions.length / 3; for (const [r, h] of [[r0, h0], [r1, h1]]) ring(r, h).forEach((p, i) => { const w = spoke(i); out.positions.push(...p); out.normals.push(...[0, 1, 2].map(j => w[j] * across + d[j] * up)); out.uvs.push(0, 0); });
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, [p, q, t, w] = [first + i, first + j, first + sides + j, first + sides + i]; if (r0) out.indices.push(p, q, t); if (r1) out.indices.push(p, t, w); }
  }
  merge(s, faced(out));
}
/** Square trusses of one length from each of these places, either upright or level along the thing: four bars, and the lacing on the sides that are seen (two bays of it, again and again). */
function trusses(z: Zone, name: string, from: readonly Place[], long: number, stands: boolean, faces: readonly number[], wide = .6, every = 1.3): void {
  const n = Math.max(1, Math.round(long / every / 2)), step = long / n, h = wide / 2, corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const, on = (t: number, [p, q]: Span): Own => stands ? [p * h, t, q * h] : [t, q * h, p * h];
  again(z, from, (q, p) => { const bars = surface(); for (const c of corners) bar(bars, framed(p), [on(0, c), on(long, c)], .05); q.put(name, STEEL, bars, SEEN); });
  again(z, from.flatMap(p => Array.from({ length: n }, (_, i) => there(framed(p), p, on(i * step, [0, 0])))), (q, p) => { const lace = surface(); for (const f of faces) { const [a, b] = [corners[f], corners[(f + 1) % 4]]; bar(lace, framed(p), [on(0, a), on(step / 2, b)], .028, 3); bar(lace, framed(p), [on(step / 2, b), on(step, a)], .028, 3); } q.put(`${name} lacing`, STEEL, lace, SEEN); });
}
/** A slim white mast in a block of concrete that lies on the ground. */
function mast(z: Zone, name: string, at: Frame, high: number, o: { block?: number; wide?: number } = {}): void {
  const { block = 1.7, wide = .32 } = o, b = block / 2, w = wide / 2, foot = surface(), steel = surface(), half = high * .52;
  box(foot, at, [-b, b], [0, .6], [-b, b], [0, 1, 2, 3, 4]); box(steel, at, [-.45, .45], [.6, .7], [-.45, .45], [0, 1, 2, 3, 4]); box(steel, at, [-w, w], [.7, half], [-w, w], [0, 1, 2, 3, 4]); box(steel, at, [-w * .66, w * .66], [half, high], [-w * .66, w * .66], [0, 1, 2, 3, 4]);
  z.put(`${name} foot`, WEIGHT, foot); z.put(name, STEEL, steel);
}

// ---- tents ------------------------------------------------------------------------------------------------------------------------------
export type TentSide = 'back' | 'right' | 'front' | 'left';
export interface TentOptions {
  /** How wide it is each way, and how high it is clear under its edge. */
  size?: number; clear?: number;
  /** The sides that are closed by a flat white panel (none). */
  closed?: readonly TentSide[];
  /** The blocks its posts stand in. */
  weights?: boolean;
  solid?: boolean;
}
/** Closed sides hang down to a little under the paving, which need not lie level to the centimetre. */
const HEM = -.1;
/** Where two closed sides meet, one laps so far over the other: the parts of a copy that is turned stand up to a centimetre apart, and what ended in one plane would show through. */
const LAP = .015;
/** What is closed beside a closed side: is the next one open at its one end, and at its other? */
const beside = (side: TentSide, closed: readonly TentSide[]): { along: boolean; way: number; ends: readonly boolean[] } => ({ along: side === 'back' || side === 'front', way: side === 'back' || side === 'left' ? -1 : 1, ends: (side === 'back' || side === 'front' ? ['left', 'right'] as const : ['back', 'front'] as const).map(next => !closed.includes(next)) });
/** What lets the shade of such a side begin at its foot. A shadow begins some .09 behind the face that throws it, and only faces turned from the sun throw one: close behind each of its two faces, in the thickness of the cloth where nobody sees it, lies one that looks the other way. */
function shading(s: Surface, at: Frame, r: Span, u: Span, o: Span): Surface {
  const along = r[1] - r[0] > o[1] - o[0], [a, b] = along ? r : o; (along ? o : r).forEach((w, k) => { const on = (l: number, h: number, q: number): Point => at(along ? [l, h, q] : [q, h, l]), q = w + (k ? -.005 : .005); facet(s, [on(a, u[0], q), on(b, u[0], q), on(b, u[1], q), on(a, u[1], q)], on(a, u[0], w + (k ? 9 : -9))); });
  return s;
}
/** A white tent on four slim posts under a roof drawn up to a point: 4.8 square (5.3 with its weights), 3.5 clear, 6.5 to its point. Closed sides hang outside its posts. Posts, weights and closed sides are solid. */
export function peakTent(z: Zone, name: string, place: Place, o: TentOptions = {}): void {
  const { size = 4.8, clear = 3.5, closed = [], weights = true, solid = true } = o, at = framed(place), h = size / 2, k = h - .06, edge = clear + .42, put: PutOptions = { solid };
  const ring = (w: number, u: number): Point[] => [[-w, -w], [w, -w], [w, w], [-w, w]].map(([r, d]) => at([r, u, d])), foot = ring(h + .15, clear), within = at([0, edge, 0]), above = at([0, edge + size, 0]);
  // (its roof, and the cloth one sees from under it, which throws the shade. Front and back go by one name, right and left by another: a line runs up each of its hips)
  const roof = [foot, ring(h + .15, edge), ring(h * .56, edge + size * .15), ring(h * .2, edge + size * .365), ring(0, edge + size * .54)], lining = [foot, ring(h * .5, clear + size * .22), ring(0, clear + size * .54)];
  for (const [what, rows, behind] of [['', roof, within], [' lining', lining, above]] as const) for (const [which, sides] of [['', [0, 2]], [' flanks', [1, 3]]] as const) {
    const s = surface(); for (const i of sides) rows.slice(1).forEach((up, n) => { const j = (i + 1) % 4; facet(s, n === rows.length - 2 ? [rows[n][i], rows[n][j], up[i]] : [rows[n][i], rows[n][j], up[j], up[i]], behind); }); z.put(name + what + which, CLOTH, s, SEEN);
  }
  again(z, [-k, k].flatMap(r => [-k, k].map(d => there(at, place, [r, 0, d]))), (q, p) => { const on = framed(p); q.put(`${name} posts`, STEEL, box(surface(), on, [-.06, .06], [0, clear + .2], [-.06, .06], [0, 1, 2, 3]), put); if (weights) q.put(`${name} weights`, WEIGHT, box(surface(), on, [-.29, .29], [0, .32], [-.29, .29], [0, 1, 2, 3, 4]), put); });
  for (const side of closed) { const { along, way, ends } = beside(side, closed), w: Span = way < 0 ? [-k - .18, -k - .09] : [k + .09, k + .18], far = (open: boolean): number => k + (open ? .18 : along ? .15 : LAP + .18), long: Span = [-far(ends[0]), far(ends[1])], [r, d] = along ? [long, w] : [w, long]; z.put(`${name} ${along ? 'side' : 'side flanks'}`, CLOTH, shading(box(surface(), at, r, [HEM, clear], d, along ? [0, 2, ...ends[0] ? [3] : [], ...ends[1] ? [1] : []] : [0, 1, 2, 3]), at, r, [HEM, clear], d), put); }
}

export interface MarqueeOptions { bays?: number; bay?: number; deep?: number; clear?: number; closed?: readonly TentSide[]; solid?: boolean }
/** A long white tent: `bays` of 4.8 under one gable 9.6 deep, 3.9 clear, 6.4 to its ridge. Its front is one of its long sides, its `right` and `left` are its two ends. Closed sides hang outside its posts. Posts and closed sides are solid; it is ridden through where it is open. */
export function marquee(z: Zone, name: string, place: Place, o: MarqueeOptions = {}): void {
  const { bays = 3, bay = 4.8, deep = 9.6, clear = 3.9, closed = [], solid = true } = o, at = framed(place), w = bays * bay / 2, d = deep / 2, eave = clear + .44, ridge = eave + deep * .21, e = d + .23, put: PutOptions = { solid };
  const frame = surface(), gable = surface(), end = surface(), ceiling = surface(), sheets = [surface(), surface()];
  // (its roof in two halves, two names: a line runs along its ridge)
  for (const [half, k] of [[name, 1], [`${name} other half`, -1]] as const) { const line: Span[] = [[e, clear], [e, eave], [0, ridge], [0, ridge - .05], [e - .05, eave - .03], [e - .05, clear]]; z.loft(half, CLOTH, C.curve([at([-w - .26, 0, 0]), at([w + .26, 0, 0])]), k > 0 ? line : line.map(([o, u]): Span => [-o, u]).reverse(), SEEN); }
  for (const k of [-1, 1]) facet(ceiling, ([[-w - .14, eave - .13, k * (e - .05)], [w + .14, eave - .13, k * (e - .05)], [w + .14, ridge - .18, 0], [-w - .14, ridge - .18, 0]] as const).map(at), at([0, ridge + 9, 0]));
  again(z, Array.from({ length: bays + 1 }, (_, i) => there(at, place, [-w + i * bay, 0, 0])), (q, p) => {
    const on = framed(p), posts = surface(), rafters = surface(), feet = surface();
    for (const k of [-1, 1]) {
      box(posts, on, [-.08, .08], [.08, eave + .015], [k * d - .08, k * d + .08], [0, 1, 2, 3]); box(feet, on, [-.3, .3], [0, .08], [k * d - .3, k * d + .3], [0, 1, 2, 3, 4]);
      body(rafters, ([[-.06, eave - .34, k * d], [.06, eave - .34, k * d], [.06, ridge - .4, 0], [-.06, ridge - .4, 0], [-.06, eave - .1, k * d], [.06, eave - .1, k * d], [.06, ridge - .16, 0], [-.06, ridge - .16, 0]] as const).map(on), [1, 3, 5]);
    }
    q.put(`${name} posts`, STEEL, posts, put); q.put(`${name} rafters`, STEEL, rafters, SEEN); q.put(`${name} feet`, STEEL, feet, SEEN);
  });
  // (its two ends: a gable over the open ones, one sheet from the ground to the ridge where they are closed)
  for (const [k, side] of [[-1, 'left'], [1, 'right']] as const) {
    const shut = closed.includes(side), thick = shut ? .11 : .14, open = beside(side, closed).ends, q = [-1, 1].map((s, i) => s * (shut ? d + (open[i] ? .2 : LAP + .2) : e - .05)), mid = at([k * (w + .16), eave, 0]), edge = (x: number, o: number): Own[] => [[x, eave - .02, o], [x, clear, o], ...shut ? [[x, HEM, o] as const] : []], sheet = (x: number): Point[] => [[x, ridge - .04, 0] as const, ...edge(x, q[0]), ...edge(x, q[1]).reverse()].map(at);
    for (const x of [w + .2, w + thick]) facet(shut ? end : gable, sheet(k * x), mid);
    // (their edges: under an open one, up both sides of a closed one)
    const [a, b] = [k * (w + thick), k * (w + .2)], strip = ([u0, o0]: Span, [u1, o1]: Span): void => facet(shut ? end : gable, ([[a, u0, o0], [b, u0, o0], [b, u1, o1], [a, u1, o1]] as const).map(at), mid);
    if (shut) for (const o of q) strip([HEM, o], [clear, o]); else strip([clear, q[0]], [clear, q[1]]);
    if (shut) shading(end, at, k > 0 ? [a, b] : [b, a], [HEM, clear], [q[0], q[1]]);
    if (shut) for (const r of [-d / 3, d / 3]) box(frame, at, [k * w - .06, k * w + .06], [.02, eave - .3 + (ridge - eave - .06) * 2 / 3], [r - .06, r + .06], [0, 1, 2, 3]);
  }
  // (its long sides: a sheet to each bay, two names by turns, so there is a line at every post)
  for (const side of closed) { const { along, way, ends } = beside(side, closed), q: Span = way < 0 ? [-d - .2, -d - .11] : [d + .11, d + .2], [a, b] = ends.map(open => open ? .08 : .17); if (!along) continue; for (let i = 0; i < bays; i++) { const [first, last] = [!i, i === bays - 1]; box(sheets[i % 2], at, [-w + i * bay - (first ? a : 0), -w + (i + 1) * bay + (last ? b : 0)], [HEM, clear], q, [0, 2, ...first && ends[0] ? [3] : [], ...last && ends[1] ? [1] : []]); } shading(sheets[0], at, [-w - a, w + b], [HEM, clear], q); }
  z.put(name, CLOTH, ceiling, LINING); z.put(`${name} frame`, STEEL, frame, SEEN); z.put(`${name} gable`, CLOTH, gable, SEEN); z.put(`${name} end`, CLOTH, end, put); z.put(`${name} side`, CLOTH, sheets[0], put); z.put(`${name} other side`, CLOTH, sheets[1], put);
}

// ---- what is built of tube and truss ----------------------------------------------------------------------------------------------------
/** A television camera on its tripod: 1.2 wide, 2 deep, 2.5 high, its lens at 2, looking the way it faces (tipped down by `tip` degrees). Only seen. */
export function tripodCamera(z: Zone, name: string, place: Place, o: { tip?: number } = {}): void {
  const at = framed(place), black = surface(), legs = surface(), head = inside(at, [0, 1.95, 0], 0, o.tip ?? 6);
  for (const a of [0, 120, 240]) bar(legs, at, [[Math.sin(a * RAD) * .62, 0, Math.cos(a * RAD) * .62], [Math.sin(a * RAD) * .1, 1.62, Math.cos(a * RAD) * .1]], .045, 3);
  box(legs, at, [-.13, .13], [1.55, 1.8], [-.13, .13], [0, 1, 2, 3]);
  box(black, head, [-.2, .2], [-.16, .3], [-.55, .35]); spun(black, head, [0, .06, .35], [0, 0, 1], [[.13, 0], [.2, .55], [0, .55]], 6); box(black, head, [-.13, .13], [.3, .52], [-.3, .2], [0, 1, 2, 3, 4]);
  bar(legs, head, [[.16, -.1, -.4], [.24, -.3, -1.05]], .03, 3);
  z.put(name, BLACK, black, SEEN); z.put(`${name} legs`, 'rubber', legs, SEEN);
}

/** The television tower: scaffold tube round two timber decks at 4 and at 8, white cloth round its foot, a ladder behind, cameras at its front edge and a sunshade over those who stand behind them. 5 x 5 (5.5 with its shade and its ladder), 11.4 high. Its foot (one closed box) and its decks are solid. */
export function mediaTower(z: Zone, name: string, place: Place, o: { cameras?: 0 | 1 | 2; shade?: boolean } = {}): void {
  const { cameras = 2, shade = true } = o, at = framed(place), W = 2.4, A = 4, B = 8, steel = surface(), cloth = surface(), felt = surface(), roof = surface(), under = (d: number): number => B + 3.24 + d * .12;
  for (const r of [-W, 0, W]) for (const d of [-W, 0, W]) if (r || d) bar(steel, at, [[r, .08, d], [r, shade && d <= 0 ? under(d) : B + 1.75, d]], .065);
  again(z, [A + .85, A + 1.7, B - .22, B + .85, B + 1.7].map(u => there(at, place, [0, u, 0])), (q, p) => { const on = framed(p), rails = surface(); for (const k of [-W, W]) { bar(rails, on, [[-W, 0, k], [W, 0, k]], .045, 3); bar(rails, on, [[k, 0, -W], [k, 0, W]], .045, 3); } q.put(`${name} rails`, STEEL, rails, SEEN); });
  again(z, [-W, 0, W].flatMap(r => [-W, 0, W].filter(d => r || d).map(d => there(at, place, [r, 0, d]))), (q, p) => { q.put(`${name} feet`, STEEL, box(surface(), framed(p), [-.22, .22], [0, .08], [-.22, .22], [0, 1, 2, 3, 4]), SEEN); });
  for (const k of [-1, 1]) { bar(steel, at, [[-W * k, A + .1, W * k], [0, B - .2, W * k]], .04, 3); bar(steel, at, [[W * k, A + .1, W * k], [W * k, B - .2, 0]], .04, 3); }
  for (const [u, which] of [[A, 'deck'], [B, 'upper deck']] as const) z.put(`${name} ${which}`, 'deck-pale', box(surface(), at, [-W - .12, W + .12], [u - .16, u], [-W - .12, W + .12]));
  box(cloth, at, [-W + .2, W - .2], [.1, A - .16], [-W + .2, W - .2], [0, 1, 2, 3]); box(felt, at, [-W - .08, W + .08], [0, A - .1], [-W - .08, W + .08], [0, 1, 2, 3]);
  for (const r of [-.42, .42]) bar(steel, at, [[r, 0, -W - .34], [r, B + 1.3, -W - .34]], .045);
  again(z, Array.from({ length: 14 }, (_, i) => there(at, place, [0, .5 + i * .56, -W - .34])), (q, p) => { const rung = surface(); bar(rung, framed(p), [[-.42, 0, 0], [.42, 0, 0]], .03, 3); q.put(`${name} rungs`, STEEL, rung, SEEN); });
  if (shade) { const [d0, d1, w] = [-W - .5, .7, W + .35], foot = ([[-w, d0], [w, d0], [w, d1], [-w, d1]] as const).map(([r, d]): Own => [r, under(d), d]); body(roof, [...foot, ...foot.map(([r, u, d]): Own => [r, u + .1, d])].map(at)); }
  z.put(name, STEEL, steel, SEEN); z.put(`${name} cloth`, CLOTH, cloth, SEEN); z.put(`${name} foot`, CLOTH, felt, FELT); z.put(`${name} shade`, CLOTH, roof, SEEN);
  again(z, [-1.2, 1.2].slice(0, cameras).map(r => there(at, place, [r, B, 1.3], r < 0 ? 14 : -14)), (q, p) => tripodCamera(q, `${name} camera`, p, { tip: 14 }));
}

/** Letters as they stand on a screen: their fronts alone, `far` before its face (closer than that they would flicker from far), each stroke held to it by a thin fin behind. */
function written(z: Zone, name: string, text: string, at: Point, faces: number, high: number, far = .2): void {
  const made = surface(), s = surface(), [e, n] = [Math.sin(faces * RAD), -Math.cos(faces * RAD)]; let end: Point = [0, 0, 0];
  letters({ put: (_name: string, _paint: string, all: Surface) => { merge(made, all); } } as unknown as Zone, name, text, at, faces, { high, deep: far, paint: CLOTH, flush: true });
  for (let k = 0; k < made.indices.length; k += 6) {
    const [a, b, c, d] = [0, 1, 2, 3].map(i => made.positions.slice((made.indices[k] + i) * 3, (made.indices[k] + i) * 3 + 3) as unknown as Point), i = made.indices[k] * 3; if (made.normals[i] * e + made.normals[i + 2] * n < .9) continue;
    const mid = [0, 1, 2].map(j => (a[j] + b[j] + c[j] + d[j]) / 4), back = (u: number): Point => [mid[0] - e * far, mid[1] + u, mid[2] - n * far]; facet(s, [a, b, c, d], back(0));
    if (Math.hypot(a[0] - end[0], a[1] - end[1], a[2] - end[2]) > .001) facet(s, [[mid[0], mid[1], mid[2]], back(-.04), back(.04)], [mid[0] + n, mid[1], mid[2] - e]);
    end = b;
  }
  z.put(name, CLOTH, s, LINING);
}
/** The big screen: a dark face of 11 x 6.2, white cloth behind it, between two white trusses, 3.2 clear under it, 13.2 wide and 10.4 high with them, on feet that reach 1.8 before and 2.5 behind it. `lines`: up to three lines of plain white letters (some 500 characters a letter: a word or two). Trusses and weights are solid. */
export function screen(z: Zone, name: string, place: Place, o: { wide?: number; tall?: number; clear?: number; lines?: readonly string[] } = {}): void {
  const { wide = 11, tall = 6.2, clear = 3.2, lines = [] } = o, at = framed(place), w = wide / 2, top = clear + tall, tower = w + .5, face = surface(), back = surface(), steel = surface();
  box(face, at, [-w, w], [clear, top], [0, .3], [1, 2, 3, 4, 5]); box(back, at, [-w, w], [clear, top], [-.16, 0], [0, 1, 3, 4, 5]);
  again(z, [-tower, tower].map(r => there(at, place, [r, 0, 0])), (q, p) => {
    const on = framed(p), bars = surface(), feet = surface(), blocks = surface(), felt = surface(); bar(bars, on, [[0, 5.6, -.4], [0, 1.1, -2]], .055);
    box(feet, on, [-.42, .42], [0, .12], [-1.3, 1.8], [1, 2, 3, 4]); box(blocks, on, [-.62, .62], [0, 1.15], [-2.5, -1.3], [0, 1, 2, 3, 4]); box(felt, on, [-.34, .34], [0, top], [-.44, .24], [0, 1, 2, 3, 4]); box(felt, on, [-.62, .62], [0, 1.15], [-1.32, -.42], [1, 2, 3, 4]);
    q.put(`${name} braces`, STEEL, bars, SEEN); q.put(`${name} feet`, WEIGHT, feet, SEEN); q.put(`${name} weights`, WEIGHT, blocks); q.put(`${name} towers`, STEEL, felt, FELT);
  });
  trusses(z, `${name} towers`, [-tower, tower].map(r => there(at, place, [r, .12, -.1])), top + .83, true, [0, 1, 3]); trusses(z, `${name} truss`, [there(at, place, [-tower - .3, top + .6, -.1])], 2 * tower + .6, false, [1, 2]);
  for (const u of [clear + .5, clear + tall / 2, top - .5]) box(steel, at, [-tower, tower], [u - .06, u + .06], [-.3, -.15], [0, 4, 5]);
  z.put(name, BLACK, face, SEEN); z.put(`${name} back`, CLOTH, back, SEEN); z.put(`${name} bars`, STEEL, steel, SEEN);
  const sizes = [[1.7], [1.05, 1.7], [.95, 1.7, .95]][Math.min(3, lines.length) - 1] ?? [], gap = .5; let u = clear + tall / 2 + (sizes.reduce((a, b) => a + b, 0) + gap * (sizes.length - 1)) / 2;
  sizes.forEach((high, i) => { const fit = Math.min(high, (wide - 1.4) / lettersWide(lines[i])); u -= high; written(z, `${name} letters`, lines[i], at([0, u + (high - fit) / 2, .3]), place[3] ?? 180, fit); u -= gap; });
}

/** Four floodlights on a slim mast 14 high, tipped down to what they face; its block of concrete (1.7 square) and the mast are solid. */
export function lightMast(z: Zone, name: string, place: Place, o: { height?: number; tip?: number; lit?: boolean } = {}): void {
  const { height = 14, tip = 38, lit = false } = o, at = framed(place), steel = surface(); mast(z, name, at, height - .3);
  box(steel, at, [-2.3, 2.3], [height - .5, height - .32], [.12, .3]);
  again(z, [-1.8, -.6, .6, 1.8].map(r => there(at, place, [r, height - .1, .42])), (q, p) => { const on = inside(framed(p), [0, 0, 0], 0, tip), lamps = surface(), glass = surface(); box(lamps, on, [-.5, .5], [-.36, .36], [-.16, .14], [0, 1, 3, 4, 5]); front(lamps, glass, on, [-.5, .5], [-.36, .36], .14, .08); q.put(`${name} lamps`, BLACK, lamps, SEEN); q.put(`${name} glass`, lit ? 'lamp' : 'glass-pale', glass, SEEN); });
  z.put(name, STEEL, steel, SEEN);
}

// ---- sound --------------------------------------------------------------------------------------------------------------------------------
/** One loudspeaker: a black box with its grille let into its front. */
function speaker(boxes: Surface, grilles: Surface, at: Frame, r: Span, u: Span, [o0, o1]: Span): void { box(boxes, at, r, u, [o0, o1], [0, 1, 3, 4, 5]); front(boxes, grilles, at, r, u, o1, .06); }
/** Loudspeakers stacked on the ground: two wide ones, and two tall ones side by side on them. 1.9 wide, 1.5 deep, 3.6 high. One solid box. */
export function speakerStack(z: Zone, name: string, place: Place): void {
  const at = framed(place), boxes = surface(), grilles = surface(), felt = surface();
  speaker(boxes, grilles, at, [-.95, .95], [.1, 1.08], [-.75, .7]); speaker(boxes, grilles, at, [-.95, .95], [1.11, 2.09], [-.75, .7]); for (const r of [-.95, .02]) speaker(boxes, grilles, at, [r, r + .93], [2.12, 3.6], [-.5, .6]);
  // (its foot, and what each stands on the one below it with)
  box(boxes, at, [-.82, .82], [0, 1.2], [-.62, .57], [0, 1, 2, 3]); box(boxes, at, [-.82, .82], [2.09, 3.47], [-.37, .47], [0, 1, 2, 3]); box(felt, at, [-.95, .95], [0, 3.6], [-.75, .74], [0, 1, 2, 3, 4]); z.put(name, BLACK, boxes, SEEN); z.put(`${name} grilles`, 'rubber', grilles, SEEN); z.put(`${name} body`, BLACK, felt, FELT);
}
/** Loudspeakers hung in a line from a slim mast, 9.6 high: `boxes` of them, bowed so that the lowest looks down. The mast and its block are solid. */
export function speakerMast(z: Zone, name: string, place: Place, o: { boxes?: number; height?: number } = {}): void {
  const { boxes: n = 6, height = 9.6 } = o, at = framed(place), steel = surface(), black = [surface(), surface()], grilles = surface(); mast(z, name, at, height, { block: 1.9, wide: .36 });
  box(steel, at, [-.09, .09], [height - .3, height - .08], [-.9, 1.5]); bar(steel, at, [[0, height - 1.6, .1], [0, height - .3, 1.2]], .06); box(steel, at, [-.6, .6], [height - .5, height - .36], [.75, 1.5]);
  // (each hangs from the lower front edge of the one above it: their fronts make one bowed line, their backs run into each other. Every other one goes by another name, so there is a line between them)
  let u = height - .56, f = 1.54; for (let i = 0; i < n; i++) { const tip = i * i * .9, on = inside(at, [0, u, f], 0, tip); speaker(black[i % 2], grilles, on, [-.8, .8], [-.44, 0], [-.92, 0]); u -= .46 * Math.cos(tip * RAD); f -= .46 * Math.sin(tip * RAD); }
  z.put(name, STEEL, steel, SEEN); z.put(`${name} boxes`, BLACK, black[0], SEEN); z.put(`${name} other boxes`, BLACK, black[1], SEEN); z.put(`${name} grilles`, 'rubber', grilles, SEEN);
}

// ---- fences -------------------------------------------------------------------------------------------------------------------------------
/** A line taken apart where it turns by more than 20 degrees at once. */
function runs(line: Curve): Curve[] {
  const p = line.points, n = p.length, bends = p.map((q, i) => { if (!line.closed && (!i || i === n - 1)) return false; const a = p[(i + n - 1) % n], b = p[(i + 1) % n], t = Math.atan2(b[2] - q[2], b[0] - q[0]) - Math.atan2(q[2] - a[2], q[0] - a[0]); return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) > 20 * RAD; });
  const start = line.closed ? Math.max(0, bends.indexOf(true)) : 0, order = Array.from({ length: n + (line.closed ? 1 : 0) }, (_, i) => (start + i) % n), out: Point[][] = [[]];
  order.forEach((i, k) => { out[out.length - 1].push(p[i]); if (bends[i] && k && k < order.length - 1) out.push([p[i]]); });
  return out.map(points => C.curve(points));
}
/** Straight panels set end to end along a line, each about `every` metres long. Those of one length and one slope are built once and stand again and again, so a straight line costs little, level or climbing; where the slope changes from panel to panel, each slope is built. */
function panels(z: Zone, line: Curve, every: number, make: (z: Zone, at: Frame, long: number) => void): void {
  const kinds: { long: number; rise: number; flat: number; places: Place[] }[] = [];
  for (const run of runs(line)) {
    const total = C.lengthOf(run), n = Math.max(1, Math.round(total / every)), long = total / n, at = C.distances(run);
    for (let i = 0; i < n; i++) {
      const a = C.pointAt(run, i * long, at), b = C.pointAt(run, (i + 1) * long, at), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], rise = Math.abs(d[1]) > .02 ? d[1] : 0;
      const kind = kinds.find(k => Math.abs(k.long - long) < .1 && Math.abs(k.rise - rise) < .03) ?? (kinds.push({ long, rise, flat: rise ? Math.hypot(d[0], d[2]) : long, places: [] }), kinds[kinds.length - 1]);
      kind.places.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(-d[2], -d[0]) / RAD]);
    }
  }
  for (const { long, rise, flat, places } of kinds) again(z, places, (q, place) => { const on = framed(place); make(q, ([r, u, o]: Own): Point => on([r * flat / long, u + r * rise / long, o]), long); });
}
/** What a fence is to a board: one plain unseen face on each side, from the ground to its top, and one at each open end. */
function felt(z: Zone, name: string, line: Curve, high: number): void {
  const sides = (['left', 'right'] as const).map(side => { const foot = C.offset(line, .05, side); z.face(`${name} body`, CLOTH, C.raise(foot, high), (_t, p) => p[1] - high, side, FELT); return foot.points; }), ends = surface(), p = line.points;
  if (!line.closed) for (const [k, next] of [[0, 1], [p.length - 1, p.length - 2]]) { const [a, b] = sides.map(q => q[k ? q.length - 1 : 0]), up = ([x, y, w]: Point): Point => [x, y + high, w]; facet(ends, [a, b, up(b), up(a)], p[next]); }
  z.put(`${name} body`, CLOTH, ends, FELT);
}

/** Crowd barriers along a line: panels of round-topped steel tube 3.7 long and 1.75 high, with bars, on flat feet .5 to each side. Solid as one plain face on each side; no line to grind. */
export function crowdFence(z: Zone, name: string, line: Curve, o: { height?: number; solid?: boolean } = {}): void {
  const { height = 1.75, solid = true } = o;
  panels(z, line, 3.7, (q, at, long) => {
    const s = surface(), w = long / 2 - .06, R = .34, t = height - .045, bend = (k: number): Own[] => [0, 45, 90].map(a => [k * (w - R + R * Math.cos(a * RAD)), t - R + R * Math.sin(a * RAD), 0] as const), n = Math.max(2, Math.round(2 * w / .4));
    bar(s, at, [[-w, .05, 0], ...bend(-1), ...bend(1).reverse(), [w, .05, 0]], .045); bar(s, at, [[-w, .28, 0], [w, .28, 0]], .035);
    for (let i = 1; i < n; i++) { const r = -w + 2 * w * i / n; bar(s, at, [[r, .28, 0], [r, t, 0]], .022, 3); } for (const k of [-w, w]) box(s, at, [k - .045, k + .045], [0, .06], [-.5, .5], [0, 1, 2, 3, 4]);
    q.put(name, STEEL, s, SEEN);
  });
  if (solid) felt(z, name, line, height);
}
/** The contest's fence along a line: white mesh in steel frames 5.6 long and 3.2 high, in blocks .55 to each side. Solid as one plain face on each side. */
export function eventFence(z: Zone, name: string, line: Curve, o: { height?: number; solid?: boolean; cloth?: string } = {}): void {
  const { height = 3.2, solid = true, cloth = CLOTH } = o;
  panels(z, line, 5.6, (q, at, long) => {
    const s = surface(), mesh = surface(), feet = surface(), w = long / 2 - .05;
    bar(s, at, [[-w, .1, 0], [-w, height - .04, 0], [w, height - .04, 0], [w, .1, 0]], .05); bar(s, at, [[-w, .24, 0], [w, .24, 0]], .04); box(mesh, at, [-w + .05, w - .05], [.3, height - .2], [-.02, .02], [0, 2, 4, 5]); for (const k of [-w - .05, w - .25]) box(feet, at, [k, k + .3], [0, .22], [-.55, .55], [0, 1, 2, 3, 4]);
    q.put(name, STEEL, s, SEEN); q.put(`${name} mesh`, cloth, mesh, SEEN); q.put(`${name} feet`, WEIGHT, feet, SEEN);
  });
  if (solid) felt(z, name, line, height);
}

// ---- the entrance, flags ------------------------------------------------------------------------------------------------------------------
/** The visitors' entrance: a slim white frame over two lanes with turnstiles, and the ticket tent on its right (`tent: 'left'`, or none). 11.3 wide, 5.3 deep, 6.5 high (the frame 5.8 wide, 5.3 high, two lanes of 1.5); its place is the middle of the frame. The frame, the housings of the turnstiles and the counter are solid, the arms in the lanes are not. */
export function gate(z: Zone, name: string, place: Place, o: { tent?: 'right' | 'left' | false } = {}): void {
  const { tent = 'right' } = o, at = framed(place), white = surface(), feet = surface(), W = 2.5, clear = 4.4, T = .18;
  for (const k of [-1, 1]) { box(white, at, [k * W - T, k * W + T], [.12, clear], [-T, T], [0, 1, 2, 3]); box(feet, at, [k * W - .4, k * W + .4], [0, .12], [-1.05, 1.05], [0, 1, 2, 3, 4]); } box(white, at, [-W - T, W + T], [clear, clear + .9], [-T, T]);
  again(z, [-1.85, 0, 1.85].map(r => there(at, place, [r, 0, 0])), (q, p) => { q.put(`${name} turnstile`, STEEL, box(surface(), framed(p), [-.17, .17], [0, 1.5], [-.95, .95], [0, 1, 2, 3])); q.put(`${name} turnstile top`, BLACK, box(surface(), framed(p), [-.2, .2], [1.5, 1.58], [-.98, .98])); });
  again(z, [-.17, 1.68].map(r => there(at, place, [r, 0, 0])), (q, p) => { const on = framed(p), arms = surface(), hub = surface(); box(hub, on, [-.12, 0], [1.18, 1.42], [-.12, .12], [0, 2, 3, 4, 5]); for (const [x, y, w] of [[-1, 0, 0], [-.25, -.75, .61], [-.25, -.75, -.61]]) bar(arms, on, [[-.1, 1.32, 0], [-.1 + 1.12 * x, 1.32 + 1.12 * y, 1.12 * w]], .045, 4, true); q.put(`${name} turnstile hub`, BLACK, hub, SEEN); q.put(`${name} arms`, 'coping', arms, SEEN); });
  z.put(`${name} frame`, STEEL, white); z.put(`${name} feet`, WEIGHT, feet, SEEN);
  // (the slot between a post and the housing beside it is closed unseen)
  const slots = surface(); for (const k of [-2.17, 2.17]) box(slots, at, [k - .17, k + .17], [0, 1.58], [-.95, .95], [0, 1, 2, 3, 4]); z.put(`${name} body`, STEEL, slots, FELT);
  if (!tent) return;
  const desk = surface(), top = surface(), q = tent === 'left' ? -5.8 : 5.8; peakTent(z, `${name} tent`, there(at, place, [q, 0, 0]), { closed: ['back', tent] });
  box(desk, at, [q - 2, q + 2], [0, 1.7], [1.2, 1.9], [0, 1, 2, 3]); box(top, at, [q - 2.1, q + 2.1], [1.7, 1.78], [1.1, 2.1]); z.put(`${name} counter`, CLOTH, desk); z.put(`${name} counter top`, 'ply', top);
}

/** A tall plain flag on a white pole with a weight at its foot: cloth 1.6 x 6 to the right of the pole, 9.2 high; its place is the pole. Stand it in rows, all of one colour. The pole and its weight are solid. */
export function bannerFlag(z: Zone, name: string, place: Place, cloth = 'flag-white', o: { height?: number; wide?: number; tall?: number; foot?: boolean } = {}): void {
  const { height = 9.2, wide = 1.6, tall = 6, foot = true } = o, at = framed(place), pole = surface(), block = surface(), top = height - .22;
  bar(pole, at, [[0, 0, 0], [0, height, 0]], .075, 6, true); box(pole, at, [.05, wide + .2], [top, top + .07], [-.035, .035], [0, 1, 2, 4, 5]); if (foot) box(block, at, [-.42, .42], [0, .3], [-.42, .42], [0, 1, 2, 3, 4]);
  z.put(name, STEEL, pole); z.put(`${name} foot`, WEIGHT, block); z.quad(`${name} cloth`, cloth, [at([.12, top - tall, 0]), at([.12 + wide, top - tall, 0]), at([.12 + wide, top, 0]), at([.12, top, 0])]);
}
/** A flag stretched on a bowed pole: 1.5 wide to the right of the pole, 7 high, stiff, in a flag's colour. Its foot and the straight part of its pole are solid. */
export function featherFlag(z: Zone, name: string, place: Place, cloth = 'flag-white'): void {
  const at = framed(place), pole = surface(), block = surface(), sail = surface(), felt = surface(), bow: Own[] = [[0, 0, 0], [0, 4.2, 0], [.07, 5.2, 0], [.25, 6.05, 0], [.6, 6.7, 0], [1.05, 7, 0], [1.42, 6.95, 0]];
  bar(pole, at, bow, .055); box(block, at, [-.42, .42], [0, .16], [-.42, .42], [0, 1, 2, 3, 4]); box(felt, at, [-.06, .06], [0, 3.5], [-.06, .06], [0, 1, 2, 3, 4]);
  // (its cloth begins beside the pole: in it, the two would flicker)
  const hem = bow.slice(1).map(([r, u], i): Span => { const a = bow[i], b = bow[Math.min(i + 2, bow.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [r + .045 * (b[1] - a[1]) / l, u - .045 * (b[0] - a[0]) / l]; });
  for (const k of [-1, 1]) facet(sail, ([[.045, 1.1], ...hem, [1.5, 6.4], [1.3, 1.6]] as const).map(([r, u]) => at([r, u, k * .02])), at([.6, 4, -k]));
  z.put(name, STEEL, pole, SEEN); z.put(`${name} foot`, WEIGHT, block); z.put(`${name} cloth`, cloth, sail, SEEN); z.put(`${name} body`, STEEL, felt, FELT);
}

// ---- where one sits and stands ------------------------------------------------------------------------------------------------------------
/** A small aluminium stand: 5 rows, 9 wide, 5.5 deep, its last seat at 2.4, a rail behind and at its sides to 4.1. Solid as five plain steps; it can be walked up. */
export function bleacher(z: Zone, name: string, place: Place, o: { rows?: number; wide?: number } = {}): void {
  const { rows = 5, wide = 9 } = o, run = 1.05, rise = .42, deep = rows * run + .2, at = inside(framed(place), [0, 0, deep / 2]), w = wide / 2, seats = surface(), risers = surface(), steel = surface(), seat = (k: number): number => .72 + k * rise, n = Math.max(1, Math.round((wide - .3) / 2.9)), top = seat(rows - 1) + 1.7;
  box(seats, at, [-w, w], [.62, .72], [-.52, 0]); box(risers, at, [-w + .02, w - .02], [.06, .66], [-.24, -.2], [0, 1, 2, 3]);
  again(z, Array.from({ length: rows - 1 }, (_, i) => there(at, place, [0, (i + 1) * rise, -(i + 1) * run])), (q, p) => {
    const on = framed(p), plank = surface(), riser = surface(); box(plank, on, [-w, w], [.62, .72], [-.52, 0]); box(plank, on, [-w, w], [-.06, 0], [-.2, .5], [1, 2, 3, 4, 5]); box(riser, on, [-w + .02, w - .02], [-.03, .66], [-.24, -.2], [0, 1, 2, 3]); q.put(name, 'hull', plank, SEEN); q.put(`${name} risers`, WEIGHT, riser, SEEN);
  });
  again(z, Array.from({ length: n + 1 }, (_, i) => there(at, place, [-w + .15 + (wide - .3) * i / n, 0, 0])), (q, p) => { const on = framed(p), tubes = surface(); bar(tubes, on, [[0, .06, -.24], [0, .06, -deep]], .06); bar(tubes, on, [[0, .08, -.72], [0, rise / run * deep - .21, -deep]], .06); bar(tubes, on, [[0, 0, -deep], [0, top, -deep]], .055); q.put(`${name} frame`, STEEL, tubes, SEEN); });
  for (const u of [top, top - .55, top - 1.1]) bar(steel, at, [[-w + .15, u, -deep], [w - .15, u, -deep]], .045);
  for (const k of [-1, 1]) { const r = k * (w - .15); bar(steel, at, [[r, .06, -.42], [r, seat(0) + 1.2, -.42], [r, top, -deep]], .045); bar(steel, at, [[r, seat(0) + .45, -.42], [r, top - .75, -deep]], .035, 3); }
  z.put(name, 'hull', seats, SEEN); z.put(`${name} risers`, WEIGHT, risers, SEEN); z.put(`${name} rail`, STEEL, steel, SEEN);
  z.loft(`${name} body`, CLOTH, C.curve([at([-w, 0, 0]), at([w, 0, 0])]), [[0, 0], ...Array.from({ length: rows }, (_, k) => [[-k * run, seat(k)], [-(k + 1) * run, seat(k)]] as const).flat(), [-rows * run, 0]], FELT);
}

/** The stage of the prize-giving: a plywood floor .9 high on white cloth, 10.4 x 7.2, two steps at its left end, and behind it a plain white wall in a slim frame, 6 high, held by braces that reach 2.7 behind it. Its place is the middle of its floor. All of it is solid but the braces. Gives the place on its floor where the podium stands. */
export function platformStage(z: Zone, name: string, place: Place, o: { wide?: number; deep?: number; height?: number; wall?: number } = {}): Place {
  const { wide = 10.4, deep = 7.2, height = .9, wall = 5 } = o, at = framed(place), w = wide / 2, d = deep / 2, top = height + wall, floor = surface(), skirt = surface(), back = surface(), frame = surface();
  box(floor, at, [-w, w], [height - .1, height], [-d, d]); box(skirt, at, [-w + .06, w - .06], [0, height - .1], [-d + .06, d - .06], [0, 1, 2, 3]);
  for (const k of [1, 2]) box(floor, at, [-w - .56 * k, -w - .56 * (k - 1)], [0, height * (3 - k) / 3], [-1.1, 1.1], [0, 2, 3, 4]);
  box(back, at, [-w, w], [0, top], [-d - .3, -d - .14], [0, 2]); for (const k of [-1, 1]) box(frame, at, [k * w - (k > 0 ? 0 : .14), k * w + (k > 0 ? .14 : 0)], [0, top], [-d - .42, -d - .02], [0, 1, 2, 3]); box(frame, at, [-w - .14, w + .14], [top, top + .14], [-d - .42, -d - .02]);
  again(z, [0, 1, 2, 3].map(i => there(at, place, [-w + .8 + (wide - 1.6) * i / 3, 0, -d])), (q, p) => { const on = framed(p), steel = surface(), block = surface(); bar(steel, on, [[0, top - 1.3, -.34], [0, .3, -2.3]], .06); bar(steel, on, [[0, .3, -.34], [0, .3, -2.3]], .06); box(block, on, [-.35, .35], [0, .5], [-2.65, -1.85], [0, 1, 2, 3, 4]); q.put(`${name} braces`, STEEL, steel, SEEN); q.put(`${name} weights`, WEIGHT, block); });
  z.put(`${name} floor`, 'ply', floor); z.put(`${name} skirt`, CLOTH, skirt); z.put(`${name} wall`, CLOTH, back); z.put(`${name} frame`, STEEL, frame);
  return there(at, place, [0, height, -.6]);
}

/** The judges' desk: a long table with a white front, screens and chairs, under a tent closed behind. 5.3 square, 6.5 high. The desk and the tent are solid. */
export function scoreDesk(z: Zone, name: string, place: Place, o: { screens?: number; tent?: boolean } = {}): void {
  const { screens = 3, tent = true } = o, at = framed(place), desk = surface(), top = surface(), felt = surface();
  if (tent) peakTent(z, `${name} tent`, place, { closed: ['back'] });
  box(desk, at, [-1.95, 1.95], [0, 1.2], [.5, .56], [0, 1, 2, 3]); for (const k of [-1, 1]) box(desk, at, [k * 1.92 - .03, k * 1.92 + .03], [0, 1.2], [-.6, .5], [0, 1, 3]); box(top, at, [-2.1, 2.1], [1.2, 1.28], [-.66, .66]);
  again(z, Array.from({ length: screens }, (_, i) => there(at, place, [(i - (screens - 1) / 2) * 3.7 / screens, 0, 0])), (q, p) => { const own = framed(p), on = inside(own, [0, 1.28, .22], 0, -8), black = surface(), seat = surface(); box(black, on, [-.5, .5], [.16, .82], [-.03, .05]); box(black, on, [-.05, .05], [0, .3], [.05, .1], [0, 1, 2, 3]); box(black, own, [-.22, .22], [1.27, 1.31], [.08, .42], [0, 1, 2, 3, 4]); chair(seat, inside(own, [0, 0, -1.15])); q.put(`${name} screens`, BLACK, black, SEEN); q.put(`${name} chairs`, STEEL, seat, SEEN); });
  box(felt, at, [-2.1, 2.1], [0, 1.28], [-.66, .66], [0, 1, 2, 3, 4]); z.put(`${name} body`, CLOTH, felt, FELT); z.put(`${name} front`, CLOTH, desk, SEEN); z.put(`${name} top`, 'ply', top, SEEN);
}
/** (a plain chair, looking out) */
function chair(s: Surface, at: Frame): void { box(s, at, [-.36, .36], [.66, .73], [-.36, .36]); box(s, at, [-.36, .36], [.73, 1.45], [-.42, -.36]); for (const r of [-.33, .33]) for (const d of [-.33, .33]) bar(s, at, [[r, 0, d], [r, .66, d]], .035, 3); }

// ---- the athletes' tent -------------------------------------------------------------------------------------------------------------------
/** Skateboards standing in a plywood rack, their undersides to the front: `boards` of them .5 apart, plain, in quiet colours. 3.2 wide with six, .7 deep, 1.5 high. The rack is solid. */
export function boardStand(z: Zone, name: string, place: Place, o: { boards?: number; colours?: readonly string[] } = {}): void {
  const { boards = 6, colours = ['timber-pale', 'navy', 'timber-pale', 'teal'] } = o, at = framed(place), w = boards * .25 + .1, rack = surface(), felt = surface();
  box(rack, at, [-w, w], [0, .16], [-.36, .36], [0, 1, 2, 3, 4]); box(rack, at, [-w, w], [.72, .92], [-.36, -.28]); for (const k of [-1, 1]) box(rack, at, [k * w - (k > 0 ? .06 : 0), k * w + (k > 0 ? 0 : .06)], [.16, .92], [-.28, .2], [0, 1, 2, 3, 4]);
  const stands = Array.from({ length: boards }, (_, i) => there(at, place, [(i - (boards - 1) / 2) * .5, .16, .12])), half = [[.07, 0], [.14, .06], [.17, .18], [.17, 1.14], [.14, 1.26], [.07, 1.32]] as const, flat = [...half, ...half.map(([r, u]) => [-r, u] as const).reverse()], leant = (p: Place): Frame => inside(framed(p), [0, 0, 0], 0, -14);
  for (const colour of new Set(colours)) again(z, stands.filter((_, i) => colours[i % colours.length] === colour), (q, p) => { const on = leant(p), deck = surface(), mid = on([0, .6, 0]); for (const k of [-.02, .02]) facet(deck, flat.map(([r, u]) => on([r, u, k])), mid); flat.forEach(([r, u], j) => { const [a, b] = flat[(j + 1) % flat.length]; facet(deck, [on([r, u, -.02]), on([a, b, -.02]), on([a, b, .02]), on([r, u, .02])], mid); }); q.put(`${name} deck`, colour, deck, SEEN); });
  again(z, stands, (q, p) => { const on = leant(p), trucks = surface(); for (const u of [.32, 1]) { box(trucks, on, [-.12, .12], [u - .025, u + .025], [.02, .1], [2, 4]); for (const k of [-1, 1]) box(trucks, on, [k * .14 - .035, k * .14 + .035], [u - .05, u + .05], [.02, .15], [1, 2, 3, 4]); } q.put(`${name} trucks`, 'hull', trucks, SEEN); });
  box(felt, at, [-w, w], [0, 1.4], [-.36, .36], [0, 1, 2, 3, 4]); z.put(name, 'ply', rack, SEEN); z.put(`${name} body`, 'ply', felt, FELT);
}
/** A bench of plywood, 3.2 long, its seat at .72. Solid. No line to grind. */
export function bench(z: Zone, name: string, place: Place, long = 3.2): void {
  const at = framed(place), s = surface(), felt = surface(), w = long / 2; box(s, at, [-w, w], [.64, .72], [-.28, .28]); for (const k of [-1, 1]) box(s, at, [k * (w - .4) - .05, k * (w - .4) + .05], [0, .64], [-.24, .24], [0, 1, 2, 3]); box(s, at, [-w + .4, w - .4], [.3, .5], [-.04, .04], [0, 2, 4, 5]); box(felt, at, [-w, w], [0, .72], [-.28, .28], [0, 1, 2, 3, 4]); z.put(name, 'ply', s, SEEN); z.put(`${name} body`, 'ply', felt, FELT);
}
/** A cool box, 1.25 x .75, .82 high, white with a lid in one colour. Solid. */
export function coolBox(z: Zone, name: string, place: Place, lid = 'canvas-teal'): void {
  const at = framed(place), s = surface(), l = surface(); box(s, at, [-.6, .6], [0, .64], [-.35, .35], [0, 1, 2, 3]); box(l, at, [-.63, .63], [.64, .82], [-.38, .38]); z.put(name, 'hull', s); z.put(`${name} lid`, lid, l);
}
/** A folding table, 3 x 1.2, 1.2 high, with water bottles and a barrel to drink from. The table is solid. */
export function tableWithBottles(z: Zone, name: string, place: Place): void {
  const at = framed(place), s = surface(), legs = surface(), lid = surface(), felt = surface(); box(s, at, [-1.5, 1.5], [1.13, 1.2], [-.6, .6]); for (const k of [-1, 1]) for (const d of [-.5, .5]) bar(legs, at, [[k * 1.35, 0, d], [k * 1.35, 1.15, d]], .04);
  again(z, [0, 1, 2, 3, 4, 5].map(i => there(at, place, [-1.15 + (i % 3) * .34, 1.2, i < 3 ? -.17 : .17])), (q, p) => { const on = framed(p), bottle = surface(), cap = surface(); spun(bottle, on, [0, 0, 0], [0, 1, 0], [[.085, 0], [.085, .29], [.036, .37], [.036, .42]], 6); box(cap, on, [-.042, .042], [.42, .48], [-.042, .042], [0, 1, 2, 3, 4]); q.put(`${name} bottles`, 'glass-pale', bottle, SEEN); q.put(`${name} caps`, 'hull', cap, SEEN); });
  spun(s, at, [.85, 1.2, 0], [0, 1, 0], [[.27, 0], [.27, .56]], 8); spun(lid, at, [.85, 1.2, 0], [0, 1, 0], [[.3, .56], [.3, .66], [0, .72]], 8);
  box(felt, at, [-1.5, 1.5], [0, 1.2], [-.6, .6], [0, 1, 2, 3, 4]); z.put(name, 'hull', s, SEEN); z.put(`${name} legs`, STEEL, legs, SEEN); z.put(`${name} lid`, 'canvas-teal', lid, SEEN); z.put(`${name} body`, CLOTH, felt, FELT);
}
/** The athletes' tent, furnished: a marquee closed behind and at its left end, a rack of boards in each of its two right bays, a table with drinks and a cool box in its left one, and a bench before each. Four bays: 19.2 x 9.6 (`bays`: 4 or more, what stands in it keeps to its two ends). Solid as its parts are; it is ridden into from the front. */
export function athletesTent(z: Zone, name: string, place: Place, o: { bays?: number; colours?: readonly string[] } = {}): void {
  const { bays = 4, colours } = o, at = framed(place), w = bays * 2.4, spots = [w - 2.4, w - 7.2, -w + 3.2]; marquee(z, name, place, { bays, closed: ['back', 'left'] });
  again(z, spots.slice(0, 2).map(r => there(at, place, [r, 0, -4.51])), (q, p) => boardStand(q, `${name} boards`, p, colours ? { colours } : {})); again(z, spots.map(r => there(at, place, [r, 0, -.8])), (q, p) => bench(q, `${name} bench`, p));
  // (all of it stands right against the cloth, and what is left open beside the cool box is filled unseen: nobody slips in behind)
  coolBox(z, `${name} cool box`, there(at, place, [-w + 1.05, 0, -4.49])); tableWithBottles(z, `${name} table`, there(at, place, [-w + 3.2, 0, -4.27])); z.put(`${name} body`, CLOTH, box(surface(), at, [-w - .13, -w + 1.72], [0, .8], [-4.93, -4.12], [1, 2, 3, 4]), FELT);
}
/** A flat rubber cover over cables along a line: pieces 1.5 long and .9 wide laid end to end, .05 high, rolled over and not solid. */
export function cableRamp(z: Zone, name: string, line: Curve): void {
  panels(z, line, 1.5, (q, at, long) => {
    const s = surface(), w = long / 2 - .012, e = w + .1; body(s, ([[-w, 0, -.45], [w, 0, -.45], [w, 0, .45], [-w, 0, .45], [-w, .05, -.27], [w, .05, -.27], [w, .05, .27], [-w, .05, .27]] as const).map(at), [0, 1, 2, 3, 4]);
    // (its tongue under the next piece: no ground shows in the joint)
    const tongue: Own[][] = [[[w, .03, -.26], [w, .03, .26], [e, 0, .26], [e, 0, -.26]], [[w, 0, -.43], [w, .03, -.26], [e, 0, -.26]], [[w, 0, .43], [w, .03, .26], [e, 0, .26]]]; for (const t of tongue) facet(s, t.map(at), at([w, -1, 0]));
    q.put(name, 'rubber', s, LINING);
  });
}

// ---- what it came in ----------------------------------------------------------------------------------------------------------------------
const mirrored = ([r, u, o]: Own): Own => [-r, u, o];
/** A body of flat faces between rings of points. Each ring is given by its right half, from its back round to its front; its left half is the same, mirrored. `into` says where the face goes that stands
 * on each edge of each ring (the edges of the right half in turn, then its front, then its back); null: it is made elsewhere. */
function shell(at: Frame, rings: readonly (readonly Own[])[], into: (ring: number, edge: number) => Surface | null): void {
  rings.slice(1).forEach((b, k) => {
    const a = rings[k], n = a.length, all = [...a, ...b], core = at([0, all.reduce((v, p) => v + p[1], 0) / all.length, all.reduce((v, p) => v + p[2], 0) / all.length]);
    for (let e = 0; e <= n; e++) {
      const s = into(k, e), i = e < n ? e : 0; if (!s) continue;
      if (e < n - 1) for (const side of [(p: Own): Own => p, mirrored]) facet(s, [a[i], a[i + 1], b[i + 1], b[i]].map(p => at(side(p))), core); else facet(s, [a[i], b[i], mirrored(b[i]), mirrored(a[i])].map(at), core);
    }
  });
}
/** A vehicle's side is laid out flat: its doors, its panes and the body round them lie side by side in one plane and share their corners, none on another, so nothing flickers from far. `out` is how far
 * out it stands at each height; a corner is [metres along, up]. */
interface Side { at: Frame; out: (u: number) => number; sides: readonly number[] }
const laid = ({ at, out }: Side, k: number, q: readonly Span[]): Point[] => q.map(([l, u]) => at([k * out(u), u, l]));
/** A piece of it, with a pane let into it (whose second edge, the one beside the windscreen, is turned in: no light comes through the joint there). */
function flank(s: Surface, side: Side, corners: readonly Span[], glass?: Surface, pane: readonly Span[] = []): void {
  for (const k of side.sides) {
    const behind = side.at([0, corners[0][1], corners[0][0]]), face = laid(side, k, corners); if (!glass) { facet(s, face, behind); continue; }
    const [, p, q] = pane, turned = ([l, u]: Span, d: number): Point => side.at([k * (side.out(u) - d), u, l]); inlaid(s, glass, face, laid(side, k, pane), behind); facet(s, [turned(p, 0), turned(q, 0), turned(q, .1), turned(p, .1)], side.at([0, p[1], p[0] + 9]));
  }
}
/** Its foot round a wheel, whose middle is at [along, up]: from `back` to the edge `nose` (from the ground up), cut out in a round arch, with a dark band between the cut and the wheel. `over`: where else a corner is on its top edge. */
function arch(s: Surface, dark: Surface, side: Side, [c, h]: Span, r: number, back: number, nose: readonly Span[], over: readonly number[] = []): void {
  const foot = nose[0][1], tip = nose[nose.length - 1], top = tip[1], round = (q: number): Span[] => { const from = Math.asin((foot - h) / q); return Array.from({ length: 7 }, (_, i): Span => { const a = Math.PI - from - (Math.PI - 2 * from) * i / 6; return [c + q * Math.cos(a), h + q * Math.sin(a)]; }); }, cut = round(r), wheel = round(r * .7);
  for (const q of [[[back, top], [back, foot], ...cut.slice(0, 4)], [cut[5], cut[6], ...nose], [tip, cut[3], cut[4], cut[5]], [cut[3], [back, top], ...over.map((l): Span => [l, top]), tip]] as Span[][]) flank(s, side, q);
  for (let i = 0; i < 6; i++) flank(dark, side, [cut[i], cut[i + 1], wheel[i + 1], wheel[i]]);
}
/** Its wheels: how far out their outer sides stand, where they are along it, and how deep they are. */
function wheels(z: Zone, name: string, at: Frame, place: Place, out: number, along: readonly number[], radius: number, deep = .45): void {
  again(z, along.flatMap(l => [there(at, place, [out, 0, l]), there(at, place, [-out, 0, l], 180)]), (q, p) => { const on = framed(p), tyre = surface(), hub = surface(), rim = radius * .56; spun(tyre, on, [-deep, radius, 0], [1, 0, 0], [[0, 0], [radius, 0], [radius, deep], [rim, deep]], 10); spun(hub, on, [-deep, radius, 0], [1, 0, 0], [[rim, deep], [0, deep]], 10); q.put(`${name} tyres`, 'rubber', tyre, SEEN); q.put(`${name} hubs`, 'coping', hub, SEEN); });
}
/** What every vehicle is made of, and its parts put down under its name. */
const parts = () => ({ body: surface(), doors: surface(), slider: surface(), glass: surface(), dark: surface(), lights: surface(), tail: surface(), felt: surface() });
function onWheels(z: Zone, name: string, paint: string, m: ReturnType<typeof parts>): void {
  for (const [word, wears, s] of [['', paint, m.body], [' doors', paint, m.doors], [' other door', paint, m.slider], [' glass', 'glass-dark', m.glass], [' grille', 'rubber', m.dark], [' lights', 'glass-pale', m.lights], [' tail lights', 'hull-coral', m.tail]] as const) z.put(name + word, wears, s, SEEN);
  z.put(`${name} body`, paint, m.felt, FELT);
}

/** The television van: 8.5 x 3.2, 3.7 high, white and closed, a dish on its roof and its mast up to 11 (`air: false`: a plain van). Its nose looks the way it faces. Solid as two boxes. */
export function tvVan(z: Zone, name: string, place: Place, o: { air?: boolean; paint?: string } = {}): void {
  const { air = true, paint = 'hull' } = o, at = framed(place), m = parts(), steel = surface(), dish = surface(), core: Own = [0, 1.6, -.4];
  const sill: Own[] = [[1.28, .48, -4.22], [1.56, .48, -4], [1.56, .48, 3.46], [1.46, .5, 3.86], [1.08, .52, 4.25]], low: Own[] = [[1.28, 1.36, -4.24], [1.56, 1.38, -4], [1.56, 1.38, 3.4], [1.46, 1.16, 3.84], [1.08, 1.06, 4.23]], belt: Own[] = [[1.27, 1.9, -4.23], [1.56, 1.9, -4], [1.56, 1.9, 2.9], [1.38, 1.66, 3.66], [1.02, 1.5, 4.04]];
  const waist = belt.slice(0, 3), head: Own[] = [[1.18, 3.38, -4.14], [1.4, 3.38, -3.9], [1.4, 3.38, 1.76]], roof: Own[] = [[.94, 3.7, -3.9], [1.12, 3.7, -3.66], [1.12, 3.7, 1.2]];
  shell(at, [sill, low, belt], (k, e) => e === 1 ? null : k && e === 4 ? m.dark : k && e === 3 ? m.lights : k && !e ? m.tail : m.body); shell(at, [waist, head], (_k, e) => e === 2 ? m.glass : e ? null : m.body); shell(at, [head, roof], (_k, e) => e === 1 ? null : m.body);
  facet(m.body, [...roof, ...roof.map(mirrored).reverse()].map(at), at(core)); facet(m.dark, [...sill, ...sill.map(mirrored).reverse()].map(([r, , q]) => at([r, .5, q])), at(core)); for (const i of [2, 3]) facet(m.body, [belt[i], belt[i + 1], mirrored(belt[i + 1]), mirrored(belt[i])].map(at), at([0, 0, 2]));
  // (a dark skin .12 within it, for the same reason as behind a loudspeaker's front: whoever looks into a joint sees that, not the other side)
  const sash: Own[] = [[1.23, 1.8, -4.11], [1.44, 1.8, -3.94], [1.44, 1.8, 2.83], [1.27, 1.55, 3.56], [.94, 1.41, 3.93]]; shell(at, [[[1.24, .56, -4.1], [1.44, .56, -3.94], [1.44, .56, 3.39], [1.35, .56, 3.78], [1.04, .56, 4.1]], sash], () => m.dark); for (const i of [2, 3]) facet(m.dark, [sash[i], sash[i + 1], mirrored(sash[i + 1]), mirrored(sash[i])].map(at), at([0, 0, 2]));
  shell(at, [sash.slice(0, 3), [[1.12, 3.29, -4.02], [1.28, 3.29, -3.85], [1.28, 3.29, 1.67]], [[.83, 3.57, -3.84], [1.06, 3.57, -3.53], [1.06, 3.57, 1.17]]], () => m.dark);
  // (its sides, the right one with a sliding door)
  for (const [k, back] of [[1, -1.14], [-1, .84]] as const) {
    const side: Side = { at, out: u => 1.56 - Math.max(0, u - 1.9) * .16 / 1.48, sides: [k] }, slope: Side = { at, out: u => 1.4 - (u - 3.38) * .28 / .32, sides: [k] }, D = .84, F = 1.89;
    arch(m.body, m.dark, side, [-2.55, .6], .74, -4, [[back, .48], [back, 1.38]]); arch(m.body, m.dark, side, [2.62, .6], .74, F, [[3.46, .48], [3.4, 1.38]]);
    for (const q of [[[-4, 1.38], [back, 1.38], [back, 1.9], [-4, 1.9]], [[-4, 1.9], [back, 1.9], [back, 3.38], [-3.9, 3.38]], [[F, 1.38], [3.4, 1.38], [2.9, 1.9]]] as Span[][]) flank(m.body, side, q);
    if (k > 0) for (const [u0, u1] of [[.48, 1.38], [1.38, 1.9], [1.9, 3.38]] as const) flank(m.slider, side, [[back, u0], [D, u0], [D, u1], [back, u1]]);
    flank(m.doors, side, [[D, .48], [F, .48], [F, 1.38], [D, 1.38]]); flank(m.doors, side, [[D, 1.38], [F, 1.38], [2.9, 1.9], [D, 1.9]]); flank(m.doors, side, [[D, 1.9], [2.9, 1.9], [1.76, 3.38], [D, 3.38]], m.glass, [[.98, 2.06], [2.6, 2.06], [1.72, 3.2], [.98, 3.2]]);
    flank(m.body, slope, [[-3.66, 3.7], [-3.9, 3.38], ...k > 0 ? [[back, 3.38] as Span] : [], [D, 3.38], [1.76, 3.38], [1.2, 3.7]]);
  }
  // (its back, with two panes)
  const rear = ([r, u]: Span): Point => at([r, u, -4.23 + (u - 1.9) * .09 / 1.48]), [p, q] = [[[-1.05, 2.1], [-.09, 2.1], [-.09, 3.12], [-1, 3.12]], [[.09, 2.1], [1.05, 2.1], [1, 3.12], [.09, 3.12]]] as Span[][], corner = [[-1.27, 1.9], [1.27, 1.9], [1.18, 3.38], [-1.18, 3.38]] as Span[];
  for (const f of [[corner[0], corner[1], q[1], q[0], p[1], p[0]], [corner[3], p[3], p[2], q[3], q[2], corner[2]], [corner[3], corner[0], p[0], p[3]], [corner[1], corner[2], q[2], q[1]], [p[1], q[0], q[3], p[2]]]) facet(m.body, f.map(rear), at(core)); for (const f of [p, q]) facet(m.glass, f.map(rear), at(core));
  for (const k of [-1, 1]) box(m.dark, at, k > 0 ? [1.5, 1.92] : [-1.92, -1.5], [2.02, 2.5], [2.3, 2.48], k > 0 ? [0, 1, 2, 4, 5] : [0, 2, 3, 4, 5]); wheels(z, name, at, place, 1.61, [2.62, -2.55], .6);
  box(m.felt, at, [-1.55, 1.55], [0, 3.6], [-4.2, 2.3], [0, 1, 2, 3, 4]); box(m.felt, at, [-1.55, 1.55], [0, 1.9], [2.3, 4.2], [1, 2, 3, 4]);
  if (air) {
    box(steel, at, [-1, 1], [3.7, 3.82], [-3.7, -.3], [0, 1, 2, 3, 4]); box(steel, at, [-.18, .18], [3.82, 4.6], [-2.7, -2.34], [0, 1, 2, 3]); spun(dish, at, [0, 4.86, -2.6], [0, .72, -.69], [[0, -.3], [.62, -.2], [1.12, .06], [.62, -.12], [0, -.22]], 12); bar(steel, at, [[0, 4.1, -3.3], [0, 5.3, -3.86]], .035, 3); box(steel, at, [-.1, .1], [5.24, 5.44], [-3.96, -3.76]);
    box(steel, at, [-.92, -.42], [3.82, 4.4], [-.95, -.45], [0, 1, 2, 3, 4]); for (const [u0, u1, r] of [[4.4, 6.7, .1], [6.7, 8.9, .075], [8.9, 11, .05]] as const) bar(steel, at, [[-.67, u0, -.7], [-.67, u1, -.7]], r, 6, true); box(steel, at, [-.92, -.42], [10.5, 10.85], [-.85, -.55]);
  }
  onWheels(z, name, paint, m); z.put(`${name} mast`, STEEL, steel, SEEN); z.put(`${name} dish`, 'hull', dish, SEEN);
}

/** The lorry the ramps came in: 12.8 x 4, its white box 5.6 high and boarded inside, open behind with its ramp down (5 more behind it, 3 wide, 18 degrees; `ramp: false`: shut behind, as it stands on the road). Its nose looks the way it faces, its place is its middle without the ramp. Solid; its ramp is ridden up into the box. */
export function truck(z: Zone, name: string, place: Place, o: { ramp?: boolean; paint?: string } = {}): void {
  const { ramp = true, paint = 'hull' } = o, at = framed(place), m = parts(), white = surface(), room = surface(), floor = surface(), load = surface(), cases = surface(), plate = surface(), wedge = surface(), core: Own = [0, 2.4, 4.6];
  const ring = (u: number, r: number, l: number, c: number, q: number): Own[] => [[r, u, 3.3], [r, u, l], [c, u, q]], sill = ring(.72, 1.86, 5.9, 1.5, 6.4), belt = ring(2.36, 1.86, 5.86, 1.46, 6.36), head = ring(3.78, 1.76, 5.66, 1.34, 6.06), roof = ring(4.14, 1.5, 5.2, 1.16, 5.5);
  shell(at, [sill, ring(1.14, 1.86, 5.9, 1.5, 6.42), ring(1.56, 1.86, 5.9, 1.48, 6.4), ring(1.9, 1.86, 5.9, 1.47, 6.38), belt, head, roof], (k, e) => !e || e === 3 ? null : k === 4 && e === 2 ? m.glass : k === 1 ? e === 2 ? m.dark : m.lights : m.body);
  facet(m.body, [...roof, ...roof.map(mirrored).reverse()].map(at), at(core)); facet(m.dark, [...sill, ...sill.map(mirrored).reverse()].map(at), at(core)); const spine: Own[] = [roof[0], head[0], belt[0], [1.86, 1.9, 3.3], sill[0]]; facet(m.body, [...spine, ...spine.map(mirrored).reverse()].map(at), at(core));
  const side: Side = { at, out: u => 1.86 - Math.max(0, u - 2.36) * .1 / 1.42, sides: [1, -1] }, slope: Side = { at, out: u => 1.76 - (u - 3.78) * .26 / .36, sides: [1, -1] }, D = 3.8;
  // (a dark skin .12 within it, as in the van)
  shell(at, ([[.78, 1.74, 5.86, 1.44, 6.27], [2.36, 1.74, 5.81, 1.4, 6.23], [3.7, 1.64, 5.59, 1.28, 5.94], [4.02, 1.43, 5.27, 1.23, 5.45]] as const).map(([u, r, l, c, q]): Own[] => [[r, u, 3.42], [r, u, l], [c, u, q]]), (_k, e) => e === 3 ? null : m.dark);
  arch(m.body, m.dark, side, [4.62, .8], .96, 3.3, [[5.9, .72], [5.9, 1.14], [5.9, 1.56], [5.9, 1.9]], [D]); for (const [u0, u1] of [[1.9, 2.36], [2.36, 3.78]] as const) flank(m.body, side, [[3.3, u0], [D, u0], [D, u1], [3.3, u1]]); flank(m.body, slope, [[3.3, 4.14], [3.3, 3.78], [D, 3.78], [5.66, 3.78], [5.2, 4.14]]);
  flank(m.doors, side, [[D, 1.9], [5.9, 1.9], [5.86, 2.36], [D, 2.36]]); flank(m.doors, side, [[D, 2.36], [5.86, 2.36], [5.66, 3.78], [D, 3.78]], m.glass, [[3.98, 2.52], [5.68, 2.52], [5.52, 3.6], [3.98, 3.6]]);
  wheels(z, name, at, place, 1.94, [4.62, -3.9], .8, .7);
  for (const k of [1, -1]) {
    const w = (a: number, b: number): Span => k > 0 ? [a, b] : [-b, -a], shown = k > 0 ? [0, 1, 2] : [0, 2, 3]; box(m.dark, at, w(1.75, 1.85), [.7, 1.3], [-2.8, 3.3]); box(m.dark, at, w(1.94, 2.26), [2.6, 3.4], [5.5, 5.68]); box(m.dark, at, w(1.76, 1.94), [3.2, 3.3], [5.55, 5.63], [0, 2, 4, 5]);
    box(m.tail, at, w(1.5, 1.96), [1.04, 1.36], [-6.4, -6.2], shown);
  }
  box(m.dark, at, [-.6, .6], [.9, 1.5], [-6.3, 3.3], [0, 1, 3, 5]); box(m.dark, at, [-1.5, 1.5], [1.04, 1.36], [-6.4, -6.2], [0, 2]); box(m.dark, at, [-1.96, 1.96], [1.04, 1.36], [-6.4, -6.2], [4, 5]);
  const L0 = -6.4, L1 = 3, [w, v] = [2, 1.84], [lo, hi, f, c] = [1.5, 5.6, 1.62, 5.26], quad = (s: Surface, q: readonly Own[], behind: Own): void => facet(s, q.map(at), at(behind)); box(white, at, [-w, w], [lo, hi], [L0, L1], [1, 2, 3, 4, 5]);
  if (!ramp) {
    // (two doors, let into the frame of its back)
    const y = hi - .12, back = (s: Surface, q: readonly Span[]): void => quad(s, q.map(([r, u]): Own => [r, u, L0]), [0, 3, 0]);
    for (const k of [-1, 1]) { back(k > 0 ? m.doors : m.slider, [[0, f], [k * v, f], [k * v, y], [0, y]]); back(white, [[k * w, lo], [k * w, hi], [k * v, y], [k * v, f]]); } back(white, [[-w, lo], [w, lo], [v, f], [0, f], [-v, f]]); back(white, [[-w, hi], [w, hi], [v, y], [0, y], [-v, y]]); quad(m.dark, [[-v, lo + .02, L0 + .13], [v, lo + .02, L0 + .13], [v, y, L0 + .13], [-v, y, L0 + .13]], [0, 3, 0]);
  }
  else {
    // (the frame of its mouth, the room in it, and in the thickness of its walls what keeps the sun out)
    const square = (r: number, a: number, b: number): Span[] => [[-r, a], [r, a], [r, b], [-r, b]], out = square(w, lo, hi), hole = square(v, f, c), hide = square(w - .02, lo + .02, hi - .02);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, side = (q: readonly Span[], l: number): Own[] => [[...q[i], L0], [...q[j], L0], [...q[j], l], [...q[i], l]], far: Own = [(out[i][0] + out[j][0]) * 9, 3.5 + (out[i][1] + out[j][1] - 7.1) * 9, 0];
      quad(white, [[...out[i], L0], [...out[j], L0], [...hole[j], L0], [...hole[i], L0]], [0, 3, 0]); quad(i ? room : floor, side(hole, L1 - .16), far); if (i) quad(white, side(hide, L1 - .02), far);
    }
    quad(room, hole.map(([r, u]): Own => [r, u, L1 - .16]), [0, 3, L1 + 1]); quad(white, hide.map(([r, u]): Own => [r, u, L1 - .02]), [0, 3, L1 + 1]); box(load, at, [-1.7, .5], [f, f + 2.4], [1.6, 2.7], [0, 1, 3, 4]); box(cases, at, [.65, 1.75], [f, f + 1.5], [1.2, 2.7], [0, 1, 3, 4]);
    const l0 = L0 + .01, l1 = L0 - 5, slab = (s: Surface, r0: number, r1: number, [a0, a1, b0, b1]: readonly number[]): void => { body(s, ([[r0, a0, l1], [r1, a0, l1], [r1, b0, l0], [r0, b0, l0], [r0, a1, l1], [r1, a1, l1], [r1, b1, l0], [r0, b1, l0]] as const).map(at)); };
    slab(plate, -1.5, 1.5, [.02, .05, f - .1, f]); for (const k of [-1.5, 1.5]) slab(plate, k - .06, k + .06, [.02, .2, f - .12, f + .14]);
    const e = 1.56, far: Own = [0, .4, l0 - 1]; quad(wedge, [[-e, 0, l1], [e, 0, l1], [e, f, l0], [-e, f, l0]], far); quad(wedge, [[-e, 0, l1], [e, 0, l1], [e, 0, l0], [-e, 0, l0]], far); quad(wedge, [[-e, 0, l0], [e, 0, l0], [e, f, l0], [-e, f, l0]], far);
    // (its sides in short pieces, a little lower than the ramp: a board takes a face to be as high as its highest corner, and one long face would throw it off near the ramp's edge)
    for (const r of [-e, e]) quad(wedge, [[r, 0, l0], ...Array.from({ length: 19 }, (_, i): Own => [r, Math.max(0, f * (i + 1) / 19 - .12), l1 + (l0 - l1) * (i + 1) / 19])], far);
  }
  box(m.felt, at, [-1.86, 1.86], [0, 4.1], [L1, 6.3], [0, 1, 2, 3, 4]); box(m.felt, at, [-w, w], [0, lo], [L0, L1], [0, 1, 2, 3]);
  onWheels(z, name, paint, m); z.put(`${name} box`, paint, white); z.put(`${name} room`, 'ply', room, { shadow: false }); z.put(`${name} floor`, 'ply', floor); z.put(`${name} load`, 'ply', load); z.put(`${name} cases`, BLACK, cases); z.put(`${name} ramp`, 'concrete-mid', plate, SEEN); z.put(`${name} ramp body`, WEIGHT, wedge, FELT);
}
