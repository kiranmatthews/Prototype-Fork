import * as C from '../../../parkKit/curves';
import type { Curve, Point } from '../../../parkKit/curves';
import { letters } from '../../../parkKit/letters';
import type { PutOptions, Zone } from '../../../parkKit/plan';
import { loft, surface, type Surface } from '../../../parkKit/surfaces';
import { body, framed, type Place } from './town';

// MOTU BEACH: the houses of the town.
//
// One family: a base of limestone, white walls, glass that lies far back, timber under the roofs and at the doors, and over all of it thin
// white slabs that reach far out. Most are seen from forty metres and more, where no shadow is thrown: so depth is built (what lies back is
// dark glass), and every slab has a low edge that slopes up to its top. That slope takes the sun on all four sides of a house, and draws a
// light line round it where its walls lie in shade. Nothing here is solid: nobody rides in the town.
//
// A house looks to where its place `faces`; its place is the middle of its foot. `down` is how far its base goes into a slope under it, and
// `mirror` builds it left for right.

type Own = readonly [right: number, up: number, out: number];
type Span = readonly [from: number, to: number];
type Frame = (p: Own) => Point;
/** An opening in a wall: from where to where along it, and up it; what fills it, if that is not glass. */
type Hole = readonly [r0: number, r1: number, u0: number, u1: number, paint?: string];
/** Corners of a section across a building, how far out and how high: out along its underside, up its front and back in over its top. */
type Section = readonly (readonly [out: number, up: number])[];
const SEEN: PutOptions = { solid: false };
/** Faces that meet do not just touch, they lap: through a joint of two edges with different corners single pixels shine, and the ink makes a dot of each. For the same
 * reason nothing ends exactly in the plane of another face: it ends inside what stands there. */
const LAP = .03;
/** The slope on top of a balcony's edge: how far back and how far up it goes. Any steeper, and it lies in shade wherever a house looks to the north or the east. */
const BROW = { back: .75, up: .5 } as const;
/** How far a villa's base may go down before the house is built for a slope. */
const SLOPE = 2.5;
const BACK = 0, RIGHT = 1, FRONT = 2, LEFT = 3, TOP = 4, UNDER = 5, WALLS = [BACK, RIGHT, FRONT, LEFT], BLOCK = [...WALLS, TOP], BAR = [RIGHT, FRONT, LEFT];
/** A building from its other sides: what is listed as [along, up, out] of its back, its right or its left wall (along runs to its right, or to its front), and
 * of its floor seen from above ([right, out, up]). */
const VIEW = { back: ([r, u, o]: Own): Own => [r, u, -o], right: ([r, u, o]: Own): Own => [o, u, r], left: ([r, u, o]: Own): Own => [-o, u, r], flat: ([r, u, o]: Own): Own => [r, o, u] } as const;
const series = (n: number, from: number, to: number): number[] => Array.from({ length: n }, (_, i) => n === 1 ? (from + to) / 2 : from + (to - from) * i / (n - 1));

/** A building while it is put up. Its parts are gathered by their word and their paint: what shares both is one shape to the ink. */
export class Works {
  private parts = new Map<string, readonly [name: string, paint: string, s: Surface]>();
  /** `bends`: where along it its line is bent: what runs over a bend is cut there. */
  constructor(private readonly name: string, readonly at: Frame, private readonly bends: readonly number[] = []) {}
  private on(word: string, paint: string): Surface { const key = `${word}|${paint}`; let part = this.parts.get(key); if (!part) this.parts.set(key, part = [word ? `${this.name} ${word}` : this.name, paint, surface()]); return part[2]; }
  view(side: keyof typeof VIEW): Works { const v = new Works(this.name, p => this.at(VIEW[side](p)), side === 'back' ? this.bends : []); v.parts = this.parts; return v; }
  put(z: Zone, options: PutOptions = SEEN): void { for (const [name, paint, s] of this.parts.values()) z.put(name, paint, s, options); }
  private along(r0: number, r1: number): number[] { return [r0, ...this.bends.filter(r => r > r0 + .01 && r < r1 - .01), r1]; }

  /** A flat piece of four corners (of three, if its last two are one) that looks `way`. */
  quad(word: string, paint: string, corners: readonly [Own, Own, Own, Own], way: Own): void {
    const s = this.on(word, paint), q = corners.map(this.at), f = s.positions.length / 3, [a] = corners, w = this.at([a[0] + way[0] * .01, a[1] + way[1] * .01, a[2] + way[2] * .01]), u = [0, 1, 2].map(k => q[2][k] - q[0][k]), v = [0, 1, 2].map(k => q[3][k] - q[1][k]);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-6) return;
    const out = n.reduce((sum, m, k) => sum + m * (w[k] - q[0][k]), 0) >= 0; n = n.map(m => m / l * (out ? 1 : -1));
    const three = Math.hypot(q[3][0] - q[2][0], q[3][1] - q[2][1], q[3][2] - q[2][2]) < 1e-6, turn = out ? [f, f + 1, f + 2, f, f + 2, f + 3] : [f, f + 2, f + 1, f, f + 3, f + 2];
    for (const p of three ? q.slice(0, 3) : q) { s.positions.push(...p); s.normals.push(n[0], n[1], n[2]); s.uvs.push(p[0], p[2]); } s.indices.push(...(three ? turn.slice(0, 3) : turn));
  }
  /** A box, or some of its sides. */
  box(word: string, paint: string, [r0, r1]: Span, [u0, u1]: Span, [o0, o1]: Span, sides: readonly number[] = WALLS): void {
    const s = this.on(word, paint), cuts = this.along(r0, r1), n = cuts.length - 1;
    for (let i = 0; i < n; i++) { const a = cuts[i], b = cuts[i + 1]; body(s, ([[a, u0, o0], [b, u0, o0], [b, u0, o1], [a, u0, o1], [a, u1, o0], [b, u1, o0], [b, u1, o1], [a, u1, o1]] as const).map(this.at), sides.filter(k => (k !== LEFT || !i) && (k !== RIGHT || i === n - 1))); }
  }
  /** A flat piece that looks out of the wall behind it: a pane, a door, a shutter. */
  pane(word: string, paint: string, r: Span, u: Span, o: number): void { this.box(word, paint, r, u, [o - .1, o], [FRONT]); }
  /** A section carried from left to right: its own at every place, if it is a function (then in `n` pieces). `ends`: its two ends are closed. */
  strip(word: string, paint: string, [r0, r1]: Span, section: Section | ((r: number) => Section), o: { n?: number; ends?: boolean } = {}): void {
    const cuts = o.n ? series(o.n + 1, r0, r1) : this.along(r0, r1), n = cuts.length - 1, at = (i: number): [number, Section] => [cuts[i], typeof section === 'function' ? section(cuts[i]) : section];
    for (let i = 0; i < n; i++) { const [a, p] = at(i), [b, q] = at(i + 1); for (let k = 0; k + 1 < p.length; k++) this.quad(word, paint, [[a, p[k][1], p[k][0]], [b, q[k][1], q[k][0]], [b, q[k + 1][1], q[k + 1][0]], [a, p[k + 1][1], p[k + 1][0]]], [0, p[k][0] - p[k + 1][0], p[k + 1][1] - p[k][1]]); }
    if (o.ends) for (const [i, w] of [[0, -1], [n, 1]] as const) { const [r, p] = at(i), c = (k: number): Own => { const m = p[Math.min(k, p.length - 1)]; return [r, m[1], m[0]]; }; for (let k = 1; k + 1 < p.length; k += 2) this.quad(word, paint, [c(0), c(k), c(k + 1), c(k + 2)], [w, 0, 0]); }
  }
  /** The face of a wall with openings cut in it, listed from left to right; what fills them lies `deep` behind it. */
  face(word: string, paint: string, [r0, r1]: Span, [u0, u1]: Span, o: number, holes: readonly Hole[], deep = .7): void {
    const flat = (a: number, b: number, c: number, d: number, at = o, w = word, p = paint): void => { if (b - a > .01 && d - c > .01) this.quad(w, p, [[a - LAP, c - LAP, at], [b + LAP, c - LAP, at], [b + LAP, d + LAP, at], [a - LAP, d + LAP, at]], [0, 0, 1]); }; let from = r0;
    for (const [a, b, c, d, fill = 'glass-dark'] of holes) {
      flat(from, a, u0, u1); flat(a, b, u0, c); flat(a, b, d, u1); from = b; if (fill) flat(a, b, c, d, o - deep, fill === 'glass-dark' ? 'glass' : fill === 'water' ? fill : 'door', fill);
      const side = (p: readonly [number, number], q: readonly [number, number], way: Own): void => this.quad(word, paint, [[p[0], p[1], o], [q[0], q[1], o], [q[0], q[1], o - deep - LAP], [p[0], p[1], o - deep - LAP]], way);
      side([a, c], [a, d], [1, 0, 0]); side([b, c], [b, d], [-1, 0, 0]); side([a, d], [b, d], [0, -1, 0]); if (c > u0 + .01) side([a, c], [b, c], [0, 1, 0]);
    }
    flat(from, r1, u0, u1);
  }
  /** Slim white uprights in a row: posts, or (three sides of them) the bars before a wall of glass. */
  posts(at: readonly number[], u: Span, o: number, wide = .24, sides: readonly number[] = WALLS): void { for (const r of at) this.box('edge', 'white', [r - wide / 2, r + wide / 2], u, [o - wide / 2, o + wide / 2], sides); }
  /** A wall of dark glass from floor to roof, `n` bars before it. */
  glass(r: Span, u: Span, o: number, n = 0): void { this.pane('glass', 'glass-dark', [r[0] - LAP, r[1] + LAP], [u[0] - LAP, u[1] + LAP], o); if (n) this.posts(series(n, r[0] + (r[1] - r[0]) / (n + 1), r[1] - (r[1] - r[0]) / (n + 1)), u, o + .1, .16, BAR); }
  /** A thin roof: its edge is low and slopes up to its top on all four sides; its underside is timber. (One more face lies hidden in it and looks down: a shadow is drawn from the faces that look
   * away from the sun, and starts a hand's breadth behind them, so without it a line of sun would run along the wall just under the roof.) */
  roof([r0, r1]: Span, [o0, o1]: Span, top: number, o: { thick?: number; rim?: number; rise?: number; cover?: string } = {}): void {
    const { thick = .52, rim = .7, rise = .36, cover = 'roof-pale' } = o, cuts = this.along(r0, r1), n = cuts.length - 1, ring = (i: number, k: number, u: number): Point[] => { const a = cuts[i] + (i ? 0 : k), b = cuts[i + 1] - (i < n - 1 ? 0 : k); return ([[a, u, o0 + k], [b, u, o0 + k], [b, u, o1 - k], [a, u, o1 - k]] as const).map(this.at); };
    for (let i = 0; i < n; i++) {
      const low = ring(i, 0, top - thick), edge = ring(i, 0, top - rise), high = ring(i, rim, top), sides = WALLS.filter(k => (k !== LEFT || !i) && (k !== RIGHT || i === n - 1));
      body(this.on('edge', 'white'), [...low, ...edge], sides); body(this.on('edge', 'white'), [...edge, ...high], sides); body(this.on('roof', cover), [...edge, ...high], [TOP]); for (const face of [[...low, ...edge], [...ring(i, .05, top - rise), ...high]]) body(this.on('soffit', 'timber-pale'), face, [UNDER]);
    }
  }
  /** A balcony from the glass behind it to its edge (the same all along it, or in `n` pieces as a function says): a white band whose top slopes back, over a ceiling of timber. The edge of a flat roof is the same, only lower. */
  balcony(r: Span, [o0, o1]: readonly [number, number | ((r: number) => number)], floor: number, high = .85, n?: number): void {
    const edge = typeof o1 === 'number' ? (): number => o1 : o1; this.strip('soffit', 'timber-pale', r, x => [[o0 - .1, floor - .42], [edge(x), floor - .42]], { n });
    this.strip('edge', 'white', r, x => [[edge(x), floor - .42], [edge(x), floor + high], [edge(x) - BROW.back, floor + high + BROW.up], [o0 - .1, floor]], { n });
  }
  /** A rail along a terrace: panels of glass with a gap between them, under a white bar. */
  rail([r0, r1]: Span, foot: number, o: number, high = 1.6, n = Math.max(1, Math.round((r1 - r0) / 3.8))): void {
    const w = (r1 - r0) / n; for (let i = 0; i < n; i++) this.box('rail', 'glass-pale', [r0 + w * i + .07, r0 + w * (i + 1) - .07], [foot + .14, foot + high - .12], [o - .1, o], [BACK, FRONT]); this.box('edge', 'white', [r0, r1], [foot + high - .12, foot + high], [o - .15, o + .05], [BACK, FRONT, TOP, UNDER]);
  }
  /** What a house stands on: a base that goes down into the ground, and its terrace, a slab that stands a little out over it, with pools let into it. */
  base([r0, r1]: Span, [o0, o1]: Span, floor: number, down: number, pools: readonly Hole[] = [], sides: readonly number[] = WALLS): void {
    const k = (s: number): number => sides.includes(s) ? .35 : 0; this.box('base', 'stone', [r0 + k(LEFT), r1 - k(RIGHT)], [-down, floor - .4], [o0 + k(BACK), o1 - k(FRONT)], sides); this.box('terrace', 'trim', [r0, r1], [floor - .4, floor], [o0, o1], [...sides, UNDER]); this.view('flat').face('terrace', 'trim', [r0, r1], [o0, o1], floor, pools.map(([a, b, c, d]): Hole => [a, b, c, d, 'water']), .2);
  }
  /** What a villa stands on: a base under the `house` (across, and from back to front), and the `terrace` with its pool before it. On a slope (`down` over 2.5) no blank wall is shown to the valley:
   * the terrace flies out as a slab on posts (`posts`: where along it), the pool hangs in it, and the front of the base under it is a lower floor with windows (`rooms`: from where to where). */
  stand([r, o]: readonly [Span, Span], [s, q]: readonly [Span, Span], floor: number, down: number, pools: readonly Hole[], posts: readonly number[], rooms: readonly Span[]): void {
    if (down <= SLOPE) { this.base(r, o, floor, down); this.base(s, q, floor, down, pools, BAR); return; }
    // (all of it goes twice as deep as asked, so that nothing hangs in the air where the slope is steeper than it was taken for)
    const foot = -2 * down - 1; this.box('base', 'stone', [r[0] + .35, r[1] - .35], [foot, floor - .4], [o[0] + .35, o[1] - .35], [BACK, RIGHT, LEFT]); this.face('base', 'stone', [r[0] + .35, r[1] - .35], [foot, floor - .4], o[1] - .35, rooms.map(([a, b]): Hole => [a, b, floor - 3.6, floor - 1]));
    this.box('terrace', 'trim', r, [floor - .4, floor], o, [...WALLS, UNDER]); this.box('terrace', 'trim', s, [floor - .4, floor], q, BAR); this.box('soffit', 'timber-pale', s, [floor - .4, floor], q, [UNDER]);
    this.view('flat').face('terrace', 'trim', r, o, floor, []); this.view('flat').face('terrace', 'trim', s, q, floor, pools.map(([a, b, c, d]): Hole => [a, b, c, d, 'water']), .2);
    for (const m of posts) this.box('edge', 'white', [m - .28, m + .28], [foot - down / 2, floor - .35], [q[1] - 1.4, q[1] - .84]); for (const [a, b, c, d] of pools) this.box('terrace', 'trim', [a - .4, b + .4], [floor - 2.1, floor - .35], [c - .4, d + .3], [...WALLS, UNDER]);
  }
  /** A clipped hedge; three rows of solar panels on a roof. */
  hedge(r: Span, u: Span, o: Span): void { this.box('hedge', 'hedge', r, u, o, BLOCK); }
  solar(r: Span, o: number, roof: number): void { for (let i = 0; i < 3; i++) this.strip('panels', 'glass-dark', r, [[o - i * 2.1, roof - .05], [o - i * 2.1 - 1.5, roof + .7], [o - i * 2.1 - 1.5, roof - .05]], { ends: true }); }
}
export const stood = (name: string, place: Place, mirror = false): Works => { const at = framed(place); return new Works(name, mirror ? ([r, u, o]) => at([-r, u, o]) : at); };

// ---- villas -------------------------------------------------------------------------------------------------------

export type VillaKind = 'long' | 'crossed' | 'stepped' | 'tall' | 'court';
export interface VillaOptions {
  /** The paint of its walls; left for right; how far the ground falls away under it, from its place to its front (over 2.5 it is built for a slope: a lower floor under it, its terrace on posts); without its pool. */
  wall?: string; mirror?: boolean; down?: number; pool?: boolean;
}
/** A VILLA. Five that differ in shape: `long` and low, one roof over the house, its terrace and its carport; `crossed`, one box laid across another; `stepped`, a terrace
 * before each of its two floors, for a slope; `tall`, a high living room beside a low wing with a pergola on it; `court`, an L round a walled court, its garage to the street. */
export function villa(z: Zone, name: string, place: Place, kind: VillaKind = 'long', o: VillaOptions = {}): void {
  const { wall = 'plaster', mirror = false, down = 1, pool = true } = o, b = stood(name, place, mirror), F = .5, back = b.view('back'), right = b.view('right'), left = b.view('left'), steep = down > SLOPE, water = (h: Hole): Hole[] => pool ? [h] : [];
  if (kind === 'long') {
    const T = F + 4.6, H = T - .52; b.stand([[-16, 16], [-9, 3.4]], [[-6.8, 7.6], [3.4, 9]], F, down, water([-5.2, 6, 5, 8.1]), [-6.2, .4, 7], [[-14.2, -8.4], [-5.6, 6.4], [9.2, 14.2]]);
    // (bedrooms, white; the living room, all glass, far back under the roof; the kitchen, of stone; and the roof runs on over the cars)
    b.face('', wall, [-15, -6.4], [F, H], 1.4, [[-13.8, -7.6, F + .9, F + 3.4]], .8); b.box('', wall, [-15, -6.4], [F, H], [-8, 1.4], [RIGHT, LEFT]); b.box('door', 'timber', [-13.8, -11.9], [F + .9, F + 3.4], [.7, 1], [FRONT, RIGHT]);
    b.glass([-6.4, 4.6], [F, H], -1.2, 3); b.box('stone', 'stone', [4.6, 9], [F, H], [-8.2, .8]); back.face('', wall, [-15, 4.6], [F, H], 8, [[-13.4, -10.8, F + 1, F + 3.2], [-9.5, -6.9, F + 1, F + 3.2], [-.6, 2.4, F, F + 3.5, 'timber']]);
    b.roof([-16.2, 16.2], [-9, 4.4], T); b.posts([-6.2, -.8, 4.6], [F, H], 3.8); b.posts([15.2], [F, H], 2.6); b.posts([15.2], [F, H], -8.2);
    b.glass([-5, 3.4], [T, T + 1], -1.9); right.glass([-6.4, -1.9], [T, T + 1], 3.4); left.glass([-6.4, -1.9], [T, T + 1], 5); back.glass([-5, 3.4], [T, T + 1], 6.4); b.roof([-6.2, 4.6], [-7.6, -.6], T + 1.45); b.solar([7, 14], -1, T);
    b.box('garden', wall, [-15.8, -15.4], [steep ? F - .1 : -down, F + 2.3], [1.4, steep ? 3.2 : 9], BLOCK); // (its garden wall; on a slope it stands on the terrace and ends with it)
    if (steep) for (const r of [[-15.4, -7.1], [7.9, 15.8]] as const) b.rail(r, F, 3.2, 1.6, 2);
    right.rail([3.7, 8.8], F, 7.5); left.rail([3.7, 8.8], F, 6.7); b.hedge([-15.8, -2.4], [F, F + 1.9], [-8.9, -8.2]);
  } else if (kind === 'crossed') {
    const A = F + 4.6, T = A + 4.7; b.stand([[-15, 15], [-9, 4.4]], [[-14.4, 10], [4.4, 9.2]], F, down, water([-13, -4.8, 5.3, 8.3]), [-13.6, -2.6, 7.8], [[-12.4, -4.6], [-1.6, 6.8]]); if (steep) b.rail([-4.2, 9.8], F, 9, 1.6, 3);
    b.face('', wall, [-14, -8], [F, A - .5], 2.4, [[-12.8, -9.2, F, F + 3.4]], .8); b.box('', wall, [-14, -8], [F, A - .5], [-7.4, 2.4], [LEFT, RIGHT]); b.glass([-8, 7], [F, A - .5], .6, 4); b.box('stone', 'stone', [7, 13.4], [F, A - .5], [-7.6, 3.2]);
    back.face('', wall, [-14, 7], [F, A - .5], 7.4, [[-12.4, -8.6, F + 1, F + 3.2], [.6, 3, F, F + 3.5, 'timber']]); b.roof([-15, 14.4], [-8.4, 4], A, { cover: 'trim' }); b.rail([-14.4, -3.4], A, 3.4); left.rail([-7.8, 3.3], A, 14.3); back.rail([-14.4, -3.4], A, 7.9);
    // (the upper box: a frame open to the view, its floor far out over the terrace)
    b.face('', wall, [-3.4, 8.6], [A - .4, T - .5], 8.4, [[-2.9, 8.1, A + .1, T - 1]], 2.6); b.box('door', 'timber', [5.4, 8.1], [A + .1, T - 1], [6, 6.6], [FRONT, LEFT]); left.face('', wall, [-8, 8.4], [A - .4, T - .5], 3.4, [[-3.4, 2.6, A + .15, A + 3.6]]); right.face('', wall, [-8, 8.4], [A - .4, T - .5], 8.6, [[-6.4, 3.6, A + 1.2, A + 3]]); back.face('', wall, [-3.4, 8.6], [A - .4, T - .5], 8, [[-1.4, 6.6, A + 1, A + 3.2]]);
    b.box('soffit', 'timber-pale', [-3.35, 8.55], [A - .3, A], [3.4, 8.35], [UNDER]); b.rail([-2.9, 8.1], A + .1, 8.2, 1.5); b.posts([-2.6, 7.8], [F, A - .4], 7.8); b.roof([-4.2, 9.4], [-9.6, 9.3], T); b.solar([-2.4, 7.6], 2, T);
  } else if (kind === 'stepped') {
    const A = F + 4.6, T = A + 4.7; b.stand([[-15, 15], [-9, 4.8]], [[-12.6, 7], [4.8, 9.4]], F, down, water([-10.6, 2, 5.9, 8.5]), [-11.8, -2.8, 6.2], [[-11.4, -4], [-1.6, 5.8]]); if (steep) { b.rail([7.2, 14.8], F, 4.6, 1.6, 2); b.rail([2.6, 6.8], F, 9.2, 1.6, 1); }
    b.box('', wall, [-13.4, -12.9], [F, A - .5], [-8, 3.8], BAR); b.glass([-12.9, 2.4], [F, A - .5], .8, 4); b.face('', wall, [2.4, 9.4], [F, A - .5], 2.8, [[3.8, 8, F + 1, F + 3.4]], .8); b.box('', wall, [2.4, 9.4], [F, A - .5], [.6, 2.8], [LEFT]);
    b.box('stone', 'stone', [9.4, 14], [F, T + 1.2], [-8.3, 3.4], BLOCK); b.roof([-14.4, 9.4], [-9, 4.8], A, { cover: 'trim' }); b.box('edge', 'white', [-13.8, 9.5], [A - .45, A + .75], [3.1, 4.3], BLOCK); b.hedge([-13.5, 9.7], [A + .7, A + 1.4], [3.4, 4.05]); left.rail([-8.4, 3], A, 13.8);
    // (above, far back: a room of glass between a white one and the stone)
    b.face('', wall, [-9, -4.4], [A, T - .5], -1.2, [[-8, -5.4, A + .9, A + 3.3]]); b.box('', wall, [-9, -4.4], [A, T - .5], [-8, -1.2], [LEFT, RIGHT]); b.glass([-4.4, 9.4], [A, T - .5], -2.8, 4); b.box('door', 'timber', [6.9, 9.4], [A, T - .5], [-2.8, -2.2], [FRONT, LEFT]);
    back.face('', wall, [-13.4, 9.4], [F, A - .2], 8, [[-11.6, -8, F + 1, F + 3.2], [3.4, 6, F, F + 3.5, 'timber']]); back.face('', wall, [-9, 9.4], [A, T - .5], 8, [[-7.6, -4.8, A + 1, A + 3.2], [1.6, 6, A + 1, A + 3.2]]);
    b.roof([-10.4, 9.4], [-9, 2.2], T); b.posts([-9.8, -3.7, 2.4], [A, T - .5], 1.5); right.box('glass', 'glass-dark', [-3.6, -2.4], [F + 1.4, T], [13.9, 14.16], [...BAR, TOP]); left.rail([5, 9.2], F, 12.5, 1.6, 1);
  } else if (kind === 'tall') {
    const A = F + 4.6, T = F + 9.4; b.stand([[-14.4, 14.4], [-8.6, 5.4]], [[-1.6, 14.4], [5.4, 9]], F, down, water([.4, 10.6, 5.9, 8]), [-1, 6.4, 13.8], [[-12.4, -3.2], [.6, 10.4]]);
    for (const r of [-13.4, -2]) b.box('', wall, [r, r + .5], [F, T - .5], [-7.6, 4.6], BAR); b.glass([-12.9, -2], [F, T - .5], 2.6, 3); b.box('edge', 'white', [-12.9, -2], [A - .4, A], [2.6, 2.9], [FRONT, TOP, UNDER]); back.face('', wall, [-13.4, -1.5], [F, T - .5], 7.6, [[-8.4, -6.6, F + 1, T - 1.6]]); b.roof([-14.4, -.6], [-8.6, 6.4], T);
    b.face('', wall, [-1.5, 7.4], [F, A - .5], 1.8, [[-.4, 1.2, F, F + 3.5, 'timber'], [2.6, 6.4, F, F + 3.5]], .8); b.box('stone', 'stone', [7.4, 13.2], [F, A - .5], [-6.8, 2.6]); back.face('', wall, [-1.5, 7.4], [F, A - .5], 6.6, [[1, 5.6, F + 1, F + 3.2]]);
    b.roof([-1.5, 14], [-7.4, 3.6], A, { cover: 'trim' }); b.rail([-1.5, 13.4], A, 3); right.rail([-6.8, 3], A, 13.5); back.rail([-1.5, 13.4], A, 6.9);
    for (const o1 of [-4.6, 1.4]) { b.posts([1.4, 9.4], [A, A + 3.5], o1); b.box('edge', 'white', [-1.5, 10.2], [A + 3.5, A + 3.8], [o1 - .12, o1 + .12], [BACK, RIGHT, FRONT, TOP, UNDER]); } for (const r of series(6, -.4, 9.4)) b.box('soffit', 'timber-pale', [r - .1, r + .1], [A + 3.72, A + 4.05], [-5.4, 2.2], [RIGHT, LEFT, TOP, UNDER]);
    b.rail([-14.2, -2], F, 5.2); right.rail([5.6, 8.8], F, 14.3, 1.6, 1); b.hedge([-1.2, 14.2], [F, F + 1.9], [-8.4, -7.6]);
  } else {
    const A = F + 4.7, T = F + 9.3; b.base([-15, 15], [-9.4, 9.4], F, steep ? 2 * down + 1 : down, water([-11.6, .4, 3, 6.2])); if (steep) for (const v of [b, back]) for (const r of [[-12.6, -6], [-3.4, 3.2], [7.4, 13]] as const) v.box('glass', 'glass-dark', r, [F - 3.6, F - 1], [8.9, 9.21], [FRONT, RIGHT, LEFT, TOP, UNDER]);
    b.box('', wall, [-14, -13.5], [F, A - .5], [-8.4, -.6], BAR); b.glass([-13.5, 6.6], [F, A - .5], -2.8, 5); b.roof([-15, 7.7], [-9.4, 1.2], A); b.posts(series(4, -13.8, 3.6), [F, A - .5], .6); b.solar([-11, .6], -2.6, A);
    back.face('', wall, [-14, 13.9], [F, A - .5], 8.4, [[-11, -7.6, F + 1, F + 3.2], [-1, 1.4, F, F + 3.5, 'timber'], [8, 12.6, F + 1, F + 3.2]]); back.face('', wall, [6.6, 14], [A - .5, T - .5], 8.4, [[8, 12.6, A + 1, A + 3]]);
    // (the wing to the street: a garage of stone, a white frame over it)
    b.face('stone', 'stone', [6.75, 13.85], [F, A], 8.4, [[7.6, 13, F, F + 3.6, steep ? undefined : 'timber']], .6); b.face('', wall, [6.6, 14], [A, T - .5], 8.6, [[7.1, 13.5, A + .2, T - 1]], 1.8); b.box('', wall, [6.6, 14], [A - .15, A], [-8.4, 8.6], [...BAR, UNDER]); b.rail([7.1, 13.5], A + .2, 8.4, 1.5);
    left.face('', wall, [-8.4, 8.6], [A, T - .5], -6.6, [[-.6, 6, A + 1, A + 3.2]]); left.face('stone', 'stone', [-3, 8.4], [F, A], -6.75, [[.8, 6.4, F, F + 3.5]]); right.face('', wall, [-8.4, 8.6], [A, T - .5], 14, [[-5.4, 5, A + 1, A + 3]]); right.face('stone', 'stone', [-8.4, 8.4], [F, A], 13.85, []); b.roof([5.6, 15], [-9.4, 9.7], T);
    b.box('garden', wall, [-14.6, steep ? 6.7 : 3.6], [F, F + 2.4], [8.6, 9], BLOCK); left.box('garden', wall, [-.6, 8.6], [F, F + 2.4], [14.2, 14.6], [BACK, FRONT, LEFT, TOP]); if (steep) b.rail([6.9, 14.8], F, 9.2, 1.6, 2); else b.box('door', 'timber', [3.7, 6.5], [F + .15, F + 2.2], [8.7, 8.9], [BACK, FRONT, TOP]); b.hedge([-14.2, 3.4], [F, F + 1.7], [7.5, 8.5]);
  }
  b.put(z);
}

// ---- houses of flats ----------------------------------------------------------------------------------------------

export type FlatsKind = 'slab' | 'bow' | 'stepped' | 'tower' | 'small';
export interface FlatsOptions {
  /** Its full floors with the ground floor (what stands back on its roof is not counted): 3 to 8, `small` 2 to 4. */
  storeys?: number;
  wall?: string; mirror?: boolean; down?: number;
  /** Its ground floor: a glazed hall, shops under awnings (of that canvas; not the tower), or open between posts (`small` has its own: doors and a garage). */
  ground?: 'hall' | 'shops' | 'open'; awning?: string;
  /** The paint of the shutters (`small`). */
  shutter?: string;
}
const GROUND = 5.4, STOREY = 4.5, LOBBY = .3;
/** A flat set back on a flat roof, under a thin roof of its own. */
function penthouse(b: Works, [r0, r1]: Span, [o0, o1]: Span, roof: number, wall: string): void {
  b.box('', wall, [r0, r1], [roof, roof + 3.5], [o0, o1], [BACK, RIGHT, LEFT]); b.face('', wall, [r0, r1], [roof, roof + 3.5], o1, [[r0 + .4, r1 - .4, roof, roof + 3.2]], .7); b.posts(series(Math.max(2, Math.round((r1 - r0) / 4)) + 1, r0 + .4, r1 - .4).slice(1, -1), [roof, roof + 3.2], o1 - .5, .18, BAR); b.roof([r0 - 1.4, r1 + 1.4], [o0 - .8, o1 + 2.2], roof + 4);
}
/** The ground floor under a front: `at` are its posts, `edge` the front of what stands over it, `inner` where the glass of the floors above is, `door` the middle of its entrance, a portal of timber. */
function groundFloor(b: Works, kind: NonNullable<FlatsOptions['ground']>, [r0, r1]: Span, at: readonly number[], edge: number, inner: number, awning: string, door?: number): void {
  const top = GROUND - .42, line = inner - .6; b.posts(at, [LOBBY, top + .1], edge - .6, .5); b.box('soffit', 'timber-pale', [r0, r1], [top + .14, top + .2], [kind === 'open' ? -7.9 : line - .1, inner + .3], [UNDER]);
  if (kind === 'open') { b.box('stone', 'stone', [r0 + (r1 - r0) * .3, r0 + (r1 - r0) * .66], [LOBBY, top + .2], [line - 9, line - 1.6]); return; }
  b.glass([r0, r1], [LOBBY, top + .2], line); if (door !== undefined) { b.box('door', 'timber', [door - 2.1, door + 2.1], [LOBBY, 4.1], [line - .1, line + 1], [...BAR, TOP]); b.pane('glass', 'glass-dark', [door - 1.5, door + 1.5], [LOBBY, 3.6], line + 1.16); }
  if (kind === 'shops') for (let i = 0; i + 1 < at.length; i++) if (door === undefined || door < at[i] || door > at[i + 1]) b.strip('awning', awning, [at[i] + .45, at[i + 1] - .45], [[edge - .3, 4.1], [edge + 2.2, 3.3], [edge + 2.2, 3.7], [edge - .3, 4.8], [edge - .3, 4.1]], { ends: true });
}
/** Curtains drawn at some of the windows: a pale one here and there on every floor, behind the balconies. */
function curtains(b: Works, windows: readonly number[], floors: readonly number[], o: number, wide = 1.7): void { floors.forEach((u, i) => windows.forEach((r, k) => { if ((i * 5 + k * 3 + (i >> 1)) % 7 < 3) b.pane('curtain', 'canvas', [r - wide / 2, r + wide / 2], [u, u + STOREY - .5], o + .16); })); }
/** A plain back up to the roof at `top`: windows on every floor and at its foot, a thin ledge over each row, and a low parapet; ledges and parapet take the light. */
function rear(b: Works, wall: string, r: Span, o: number, floors: readonly number[], top: number, windows: readonly number[], wide = 5): void {
  const back = b.view('back'); back.pane('', wall, r, [LOBBY, top + .4], o); back.strip('edge', 'white', r, [[o, top + .4], [o - .6, top + .75], [o - .6, top - .1]]);
  for (const u of floors) { for (const m of windows) back.pane('pane', 'glass', [m - wide / 2, m + wide / 2], [u + 1.1, u + 3.3], o + .16); back.strip('edge', 'white', r, [[o - .1, u + 3.5], [o + .9, u + 3.5], [o + .9, u + 3.66], [o - .1, u + 4.05]], { ends: true }); }
  windows.forEach((m, i) => { if (i === 1) back.pane('door', 'timber', [m - 1.5, m + 1.5], [LOBBY, 3.9], o + .16); else back.pane('pane', 'glass', [m - 1.6, m + 1.6], [1.6, 3.7], o + .16); });
}
/** A HOUSE OF FLATS. Five that differ in shape: `slab`, long balconies on both sides of a stair tower; `bow`, white balconies in one long curve; `stepped`, a frame of deep
 * loggias that steps down to one side, a terrace on every step; `tower`, square, a white pier in the middle of each side and white balconies round its four corners; `small`, three floors with loggias and shutters. */
export function apartments(z: Zone, name: string, place: Place, kind: FlatsKind = 'slab', o: FlatsOptions = {}): void {
  const { wall = 'plaster', mirror = false, down = .4, ground = 'hall', awning = 'canvas', shutter = 'shutter' } = o, b = stood(name, place, mirror), F = LOBBY, storeys = o.storeys ?? { slab: 5, bow: 6, stepped: 7, tower: 7, small: 3 }[kind], level = (s: number): number => s ? GROUND + (s - 1) * STOREY : F, top = level(storeys), floors = Array.from({ length: storeys - 1 }, (_, i) => level(i + 1));
  if (kind === 'slab') {
    const W = 20, E = 8.6, L = 5.6, B = 8.6, S: Span = [5.4, 10.6], fins = [-W + .4 + 8.53, -W + .4 + 17.07]; b.box('base', 'stone', [-W - .8, W + .8], [-down, F], [-B - .6, E + 1.4], BLOCK);
    const sides = [[-W + .2, S[0] + .2], [S[1] - .2, W - .2]] as const; for (const s of sides) { b.glass(s, [GROUND, top - .15], L); for (const u of floors) b.balcony(s, [L, E], u); b.balcony(s, [L, E], top, .3); }
    curtains(b, [-18.4, -12.2, -9.8, -3.6, -1.2, 4.2, 12, 18.2], floors, L); for (const r of fins) b.box('', wall, [r - .15, r + .15], [GROUND - .2, top - .15], [L - .1, E - .3], BAR); for (const k of [-1, 1]) b.box('', wall, k < 0 ? [-W - .1, -W + .4] : [W - .4, W + .1], [F, top + .9], [-B - .2, E + .25], BLOCK);
    for (const v of [b.view('right'), b.view('left')]) v.pane('glass', 'glass-dark', [-.7, .7], [GROUND + 1, top - 1], W + .26);
    // (its stair: a white tower with one long window, higher than the roof)
    b.face('', wall, S, [F, top + 4], E + .4, [[S[0] + 1.8, S[1] - 1.8, F, top + 2.6]]); b.box('', wall, S, [F, top + 4], [-2, E + .4], [BACK, RIGHT, LEFT]); b.roof([S[0] - .4, S[1] + .4], [-2.4, E + .8], top + 4.4, { thick: .5 }); b.roof([S[0] - .6, S[1] + .6], [E - 1.2, E + 4.6], GROUND - .9);
    rear(b, wall, [-W, W], B, floors, top, series(5, -15.6, 15.6)); b.box('roof', 'roof-pale', [-W + .2, W - .2], [top - .5, top], [.2 - B, E - .5], [TOP]); penthouse(b, [-W + 3, S[0] - 1.6], [-B + 2.4, L - 1.6], top, wall); b.solar([12.4, 18.6], 2, top);
    groundFloor(b, ground, sides[0], [-W + 1.6, ...fins, S[0] - .7], E, L, awning); groundFloor(b, ground, sides[1], [S[1] + .7, W - 1.6], E, L, awning);
  } else if (kind === 'bow') {
    const W = 18, L = 4.2, B = 8, edge = (r: number): number => L + .8 + 4.6 * (1 - (r / W) ** 2), all: Span = [-W - .2, W + .2], fins = series(6, ...all).slice(1, -1); // (its curve is made of five straight bays, from one dividing wall to the next)
    b.box('base', 'stone', [-W - .8, W + .8], [-down, F], [-B - .6, L + 6.8], BLOCK); b.glass(all, [GROUND, top - .15], L); for (const u of floors) b.balcony(all, [L, edge], u, .85, 5); b.balcony(all, [L, edge], top, .3, 5); curtains(b, [-16.4, -9.2, -5, -2, 5.2, 9.2, 16.4], floors, L);
    for (const k of [-1, 1]) b.box('', wall, k < 0 ? [-W - .5, -W] : [W, W + .5], [F, top + .9], [-B - .2, L + 1.3], BLOCK); for (const r of fins) b.box('', wall, [r - .15, r + .15], [GROUND - .2, top - .15], [L - .1, edge(r) - .3], BAR); for (const v of [b.view('right'), b.view('left')]) for (const u of floors) v.pane('pane', 'glass', [-4.6, -1], [u + 1.1, u + 3.3], W + .66);
    rear(b, wall, all, B, floors, top, series(5, -14, 14), 4.4); b.box('roof', 'roof-pale', all, [top - .5, top], [.2 - B, L + .4], [TOP]); penthouse(b, [-9, 9], [-B + 2, L - 1], top, wall); b.box('', wall, [11, 14.6], [top, top + 3], [-5.4, -.6], BLOCK); groundFloor(b, ground, all, [-14.4, ...fins, 14.4], L + 1.9, L, awning, 0);
  } else if (kind === 'stepped') {
    // (`wide`: how many bays each storey has, from the ground up; it loses one, then two, then two)
    const D = 7.2, E = 8.4, L = 5.8, B = 8.4, bays = 6, W = D * bays / 2, wide = Array.from({ length: storeys }, (_, s) => Math.max(1, bays - [0, 1, 3, 4][Math.max(0, s - (storeys - 4))])), line = (k: number): number => -W + k * D, over = (k: number): number => level(wide.filter(n => n > k).length);
    b.box('base', 'stone', [-W - .8, W + .8], [-down, F], [-B - .6, E + 1.4], BLOCK);
    for (let s = 1; s < storeys; s++) { const r: Span = [line(0), line(wide[s])], u = level(s); b.strip('soffit', 'timber-pale', r, [[L - .1, u - .5], [E, u - .5]]); b.strip('edge', 'white', r, [[E, u - .5], [E, u - .1], [E - .5, u + .24], [L - .1, u + .24]]); b.rail([r[0] + .3, r[1] - .3], u + .2, E - .55, 1.5, 1); }
    for (let k = 0; k < bays; k++) { b.glass([line(k), line(k + 1)], [GROUND, over(k) + .1], L); b.view('back').pane('', wall, [line(k) - LAP, line(k + 1) + LAP], [F, over(k) + .1], B); for (let s = 1; level(s) < over(k); s++) b.view('back').pane('pane', 'glass', [line(k) + 1.6, line(k + 1) - 1.6], [level(s) + 1.1, level(s) + 3.3], B + .16); if (k) b.box('', wall, [line(k) - .25, line(k) + .25], [GROUND - .2, over(k) + .1], [L - .1, E - .15], BAR); }
    series(bays, line(.5), line(bays - .5)).forEach((m, k) => { if (k === 3) b.view('back').pane('door', 'timber', [m - 1.5, m + 1.5], [F, 3.9], B + .16); else b.view('back').pane('pane', 'glass', [m - 1.6, m + 1.6], [1.6, 3.7], B + .16); });
    curtains(b, [line(0) + 1.4, line(1) - 1.4, line(1) + 1.4, line(2) - 1.4], floors, L); curtains(b, [line(3) - 1.4, line(4) + 1.4, line(5) - 1.4, line(5) + 1.4], floors.slice(0, storeys - 4), L);
    // (its end walls, one for each step, and a terrace with a hedge on each)
    b.box('', wall, [line(0) - .1, line(0) + .5], [F, top + .1], [-B - .2, E + .15]); const ends = [...new Set(wide)]; for (const v of [b.view('left')]) for (const u of floors) v.pane('pane', 'glass', [-1, 1], [u + 1.1, u + 3.3], W + .26);
    ends.forEach((n, i) => { const s0 = wide.indexOf(n), s1 = wide.lastIndexOf(n) + 1, u = level(s1), a = i + 1 < ends.length ? line(ends[i + 1]) : line(0) - .7; b.box('', wall, [line(n) - .5, line(n) + .1], [s0 ? level(s0) : F, u + .1], [-B - .2, E + .15]); b.roof([a, line(n) + .8], [-B - .5, E + .5], u + .5, { cover: 'trim' }); b.box('edge', 'white', [a + (i + 1 < ends.length ? 0 : .7), line(n)], [u + .2, u + 1.2], [E - .9, E - .05], BLOCK); b.hedge([a + (i + 1 < ends.length ? .2 : .9), line(n) - .2], [u + 1.15, u + 1.8], [E - .75, E - .2]); if (i + 1 < ends.length) b.view('right').rail([-B, E - 1.2], u + .5, line(n) + .1, 1.6, 2); });
    b.box('', wall, [line(0) + 1.4, line(0) + 6], [top + .5, top + 3.8], [-5, .6], BLOCK); groundFloor(b, ground, [line(0) + .5, line(bays) - .5], series(bays + 1, line(0) + .8, line(bays) - .8), E, L, awning, line(2.5));
  } else if (kind === 'tower') {
    // (a square room of glass on every floor; in the middle of each side a white pier, from the ground to over the roof; round each corner, from pier to pier, a balcony)
    const P = 10.2, K = 7.6, A = 3.6, sides = [b, b.view('back'), b.view('right'), b.view('left')] as const, open = ground === 'open', foot = open ? GROUND - .2 : F, square = (word: string, paint: string, e: number, u: number, way: number): void => b.quad(word, paint, [[-e, u, -e], [e, u, -e], [e, u, e], [-e, u, e]], [0, way, 0]);
    b.box('base', 'stone', [-P - 1.2, P + 1.2], [-down, F], [-P - 1.2, P + 1.2], BLOCK); b.box('glass', 'glass-dark', [-K, K], [foot, top], [-K, K]); square('roof', 'roof-pale', K, top, 1);
    for (const u of [...floors, top]) {
      const h = u + (u === top ? .3 : .85), t = h + BROW.up; square('soffit', 'timber-pale', P, u - .42, -1);
      for (const v of sides) for (const k of [-1, 1]) { const a = k * A, e = k * P, i = k * (P - BROW.back), m = P - BROW.back, g = k * (K - .1); v.quad('edge', 'white', [[a, u - .42, P], [e, u - .42, P], [e, h, P], [a, h, P]], [0, 0, 1]); v.quad('edge', 'white', [[a, h, P], [e, h, P], [i, t, m], [a, t, m]], [0, 1, 1]); v.quad('edge', 'white', [[a, t, m], [i, t, m], [g, u, K - .1], [a, u, K - .1]], [0, 1, -1]); }
    }
    sides.forEach((v, i) => { v.box('', wall, [-A - .1, A + .1], [foot, top + 1.4], [K - .2, P + .3], BLOCK); if (i < 2) for (const u of floors) v.pane('pane', 'glass', [-2.2, 2.2], [u + 1.1, u + 3.4], P + .46); else v.pane('glass', 'glass-dark', [-.7, .7], [GROUND + 1, top - .8], P + .46); });
    for (const v of [b, b.view('back')]) { curtains(v, [-6.6, 5], floors, K, 1.8); v.posts([.9 - P, P - .9], [F, GROUND - .42], P - .9, .5); }
    // (its foot: glass round the piers, or open, with a core of stone and a blade under each pier; over the roof a room of glass under a thin roof)
    if (open) { b.box('stone', 'stone', [-4.4, 4.4], [F, foot], [-4.4, 4.4]); b.pane('door', 'timber', [-1.5, 1.5], [F, 4], 4.56); for (const v of sides) v.box('', wall, [-.25, .25], [F, foot], [K, P]); }
    else { b.pane('door', 'timber', [-1.7, 1.7], [F, 4.1], P + .46); b.roof([-3.2, 3.2], [P - .6, P + 3.4], 5, { thick: .44 }); }
    b.box('glass', 'glass-dark', [-5.6, 5.6], [top, top + 3.8], [-5.6, 5.6]); b.roof([-8.4, 8.4], [-8.4, 8.4], top + 4.2); b.box('', wall, [-2.6, 2.6], [top, top + 6.4], [-2.6, 2.6], BLOCK);
  } else {
    const W = 9, E = 6.4, B = 6.4, back = b.view('back'); b.box('base', 'stone', [-W - .8, W + .8], [-down, F], [-B - .6, E + 1.4], BLOCK); b.box('', wall, [-W, W], [F, top], [-B, E], [RIGHT, LEFT]);
    const window = (v: Works, r: number, u: number, o1: number, high = 2.6): void => { v.pane('shutters', shutter, [r - 1.55, r + 1.55], [u, u + high], o1 + .15); v.pane('glass', 'glass-dark', [r - .75, r + .75], [u, u + high], o1 + .3); };
    // (loggias in the middle, one over another, each with its white front; a window with shutters on either side)
    b.face('', wall, [-W, W], [F, GROUND - .42], E, [[-8, -3.8, F, F + 3.7, 'timber'], [-.9, .9, F, F + 3.6, 'timber']], .9); window(b, 6.2, F + 1, E);
    for (const u of floors) { b.face('', wall, [-W, W], [u - .42, u + STOREY - .42], E, [[-3.4, 3.4, u, u + 3.6]], 2.2); b.strip('edge', 'white', [-3.7, 3.7], [[E - .1, u - .42], [E + .9, u - .42], [E + .9, u + .85], [E + .3, u + 1.25], [E - .1, u]], { ends: true }); for (const r of [-6.2, 6.2]) window(b, r, u + .8, E); }
    back.pane('', wall, [-W, W], [F, top], B); for (const u of [F, ...floors]) for (const r of [-6, 0, 6]) if (u > F || r) window(back, r, u + .9, B, 2.4); back.pane('door', 'timber', [-.8, .8], [F, F + 3.5], B + .16); for (const v of [b.view('right'), b.view('left')]) for (const u of floors) v.pane('pane', 'glass', [-2, 0], [u + 1, u + 3.2], W + .16);
    b.roof([-W - 1.3, W + 1.3], [-B - 1.2, E + 1.8], top + .1); b.solar([-6, 3], 3, top + .1); b.box('', wall, [5, 7.4], [top + .1, top + 1.7], [-4, -1.6], BLOCK);
  }
  b.put(z);
}

// ---- the hotel ----------------------------------------------------------------------------------------------------

/** THE HOTEL on the bay: a long white slab of eight storeys, gently bent, over a glass hall two storeys high, with a room of glass on its roof. 104 m along its line, its roof 36 m high, the roof of that room 41 m. `bend`: the radius
 * of its line; above nothing its ends come forward, below it they lie back, 0 is straight. `sign`: plain letters on its roof. */
export function hotel(z: Zone, name: string, place: Place, o: { bend?: number; sign?: string; wall?: string; down?: number } = {}): void {
  const { bend = 170, sign = '', wall = 'plaster', down = .4 } = o, flat = framed(place), R = -(bend || 1e5), W = 52, bays = 12, bends = series(8, -W, W), all: Span = [-W + .2, W - .2];
  // (its line: seven flat pieces along an arc; all that stands on one of them lies exactly along it)
  const line: Frame = ([r, u, w]) => { const i = Math.max(0, Math.min(6, Math.floor((r + W) / (2 * W) * 7))), [a, c] = [bends[i], bends[i + 1]], t = (r - a) / (c - a), on = (k: (x: number) => number): number => (R + w) * (k(a / R) * (1 - t) + k(c / R) * t); return flat([on(Math.sin), u, on(Math.cos) - R]); };
  const b = new Works(name, line, bends.slice(1, -1)), front = new Works(name, flat), F = LOBBY, G = 10, H = 4.4, floors = Array.from({ length: 6 }, (_, i) => G + i * H), top = G + 6 * H, E = 9, L = 6, B = 9;
  b.box('base', 'stone', [-W - 1, W + 1], [-down, F], [-B - 1, E + 3], BLOCK); b.glass(all, [G, top - .15], L); b.glass(all, [F, G - .2], L - 1); b.box('soffit', 'timber-pale', all, [G - .28, G - .2], [L - 1.1, L + .3], [UNDER]); for (const u of floors) b.balcony(all, [L, E], u); b.balcony(all, [L, E], top, .4);
  const lines = series(bays + 1, -W, W).slice(1, -1); for (const r of lines) b.box('', wall, [r - .16, r + .16], [G - .2, top - .15], [L - .1, E - .3], BAR); b.posts(lines, [F, G - .3], E - .8, .6, BAR); b.box('edge', 'white', all, [5.2, 5.55], [L - 1, L - .75], [FRONT]); for (const k of [-1, 1]) b.box('', wall, k < 0 ? [-W, -W + .5] : [W - .5, W], [F, top + 1.2], [-B - .2, E + .3], BLOCK); curtains(b, series(bays, -W + 2.2, W - 6.6).filter((_, i) => i % 4 !== 1), floors, L, 2.4);
  const back = b.view('back'); back.pane('', wall, all, [F, top + .4], B); back.strip('edge', 'white', all, [[B, top + .4], [B - .6, top + .8], [B - .6, top - .1]]); for (const u of [4.2, ...floors]) back.pane('pane', 'glass', [-W + 2, W - 2], [u + 1.2, u + 3], B + .16); for (const m of [-26, 26]) { back.box('', wall, [m - 3, m + 3], [F, top + 2.6], [B - 3, B + 2.4], BLOCK); back.pane('glass', 'glass-dark', [m - .8, m + .8], [G, top + .6], B + 2.56); back.pane('door', 'timber', [m - 1.6, m + 1.6], [F, 4.2], B + 2.56); } b.view('right').pane('glass', 'glass-dark', [-1, 1], [G, top - 1], W + .16); b.view('left').pane('glass', 'glass-dark', [-1, 1], [G, top - 1], W + .16);
  // (its roof: the glass room under a long thin roof, a lift house; before its door a wide roof on two walls of stone)
  b.box('roof', 'roof-pale', all, [top - .5, top], [.2 - B, E - .5], [TOP]); back.pane('', wall, [-30, 14], [top, top + 3.9], 5); for (const m of [-30, 13.6]) b.box('', wall, [m, m + .4], [top, top + 3.9], [-5, 3]); b.glass([-29.8, 13.8], [top, top + 3.9], 2.4); b.posts(series(9, -25.6, 9.6), [top, top + 3.8], 2.5, .2, BAR); b.roof([-33, 17], [-6.4, 7.4], top + 4.4); b.box('', wall, [22, 31], [top, top + 4.6], [-5, 1.6], BLOCK);
  front.roof([-18, 18], [E - 2, E + 14], 7.4, { thick: .8, rim: .9 }); for (const k of [-13.4, 13.4]) front.box('stone', 'stone', [k - .5, k + .5], [-down, 6.6], [E + 3, E + 11.5]); front.box('door', 'timber', [-6.4, 6.4], [F, 5], [L - 1, L - .2], [...BAR, TOP]); front.box('glass', 'glass-dark', [-5.2, 5.2], [F, 4.2], [L - .1, L], [FRONT]);
  if (sign) letters(z, `${name} letters`, sign, line([26.5, top + 4.6, -1.6]), (place[3] ?? 180) - 26.5 / R / Math.PI * 180, { high: 4.4, deep: .5, paint: 'canvas-navy', shadow: false }); b.put(z); front.put(z);
}

// ---- the old town by the harbour ----------------------------------------------------------------------------------

/** The houses of a row in turn: how wide, how many floors, how much higher or lower than the floors ask, the paints of its walls and its shutters, how many windows
 * across, and the paint of the awning over its shop, if it has one. */
const OLD: readonly (readonly [wide: number, floors: number, more: number, wall: string, shutter: string, across: number, awning?: string])[] = [
  [9, 3, 0, 'plaster', 'shutter', 2, 'canvas'], [8, 2, .7, 'plaster-sand', 'white', 2], [10.4, 3, .5, 'white', 'shutter', 3], [8, 3, -.5, 'plaster-rose', 'white', 2, 'canvas'], [9, 2, .2, 'plaster', 'plaster-sea', 2],
  [10.4, 3, .1, 'plaster-sea', 'white', 3, 'canvas-navy'], [8, 2, 1, 'white', 'shutter-navy', 2], [9, 3, -.3, 'plaster-sand', 'shutter', 2], [8, 3, .3, 'plaster-sage', 'white', 2, 'canvas'],
];
/** A ROW OF OLD HOUSES by the harbour: narrow, of two and three floors, in quiet colours, with shutters and tiled roofs, a shop under some of them. `first` (0 to 8): which of nine the row
 * begins with, so that no two rows need be the same. Its place is the middle of the row. (Its kerb is a little higher and deeper the later it begins: where two rows, or houses put up one by one, stand
 * side by side, their kerbs lie over each other, and no two of them may lie in one plane.) */
export function terraceHouses(z: Zone, name: string, place: Place, n = 6, o: { first?: number; mirror?: boolean; down?: number } = {}): void {
  const { first = 0, mirror = false, down = .5 } = o, b = stood(name, place, mirror), back = b.view('back'), D = 7, own = first * .015, K = .2 + own, list = Array.from({ length: n }, (_, i) => OLD[(first + i) % OLD.length]), eaves = list.map(([, floors, more]) => 5 + (floors - 1) * 4.3 + more), RISE = 3; let at = -list.reduce((w, h) => w + h[0], 0) / 2;
  b.box('base', 'stone', [at - .7, .7 - at], [-down, K], [-D - .7 - own, D + 1.6 + own], BLOCK);
  list.forEach(([wide, floors, , wall, shutter, across, awning], i) => {
    const r0 = at, r1 = at += wide, e = eaves[i], word = `house ${i % 2 + 1}`, tiles = `roof ${i % 2 + 1}`; b.box(word, wall, [r0, r1], [K, e], [-D, D], [FRONT, BACK]);
    for (const [r, next, w] of [[r0, eaves[i - 1], -1], [r1, eaves[i + 1], 1]] as const) if (next === undefined || next < e) { // (a gable, where it stands higher than its neighbour)
      const u = next === undefined ? K : next - .4, t = e + .3, v = r + w * .25; b.quad(word, wall, [[r, u, D + LAP], [r, u, -D - LAP], [r, t, -D - LAP], [r, t, D + LAP]], [w, 0, 0]); b.quad(word, wall, [[r, t, D + LAP], [r, t, -D - LAP], [r, t + RISE, 0], [r, t + RISE, 0]], [w, 0, 0]);
      for (const k of [-1, 1]) { b.quad('edge', 'white', [[v, e - .3, k * (D + .7)], [v, e + .1, k * (D + .7)], [v, e + RISE + .4, 0], [v, e + RISE, 0]], [w, 0, 0]); b.quad('edge', 'white', [[v, e - .3, k * (D - .1)], [v, e - .3, k * (D + .7)], [v, e + .05, k * (D - .1)], [v, e + .05, k * (D - .1)]], [w, 0, 0]); } // (the board along its verge, the end of its eaves)
      if (next === undefined) for (const [m, h, u0, u1] of [[-2.6 * w, .7, 5.7, 7.9], [0, .6, e + .5, e + 1.9]]) (w < 0 ? b.view('left') : b.view('right')).pane('pane', 'glass', [m - h, m + h], [u0, u1], Math.abs(r) + .16); // (one on the second floor, one under the ridge: whatever stands beside it hides them whole or not at all)
    } else if (next > e) for (const k of [-1, 1]) b.quad('edge', 'white', [[r + w * .25, e - .3, k * (D - .1)], [r + w * .25, e - .3, k * (D + .7)], [r + w * .25, e + .1, k * (D + .7)], [r + w * .25, e + .44, k * (D - .1)]], [w, 0, 0]); // (the end of its eaves before a higher neighbour's front)
    if (i + 1 < n) for (const v of [b, back]) v.pane(word, wall, [r1 - .4, r1 + .4], [K, Math.min(e, eaves[i + 1]) - .1], D - .15); // (behind the joint with the next house)
    // (its roof: two slopes of tiles a little wider than the house, a white board along the eaves)
    b.strip(tiles, 'roof-clay', [r0 - .25, r1 + .25], [[D + .7, e + .1], [0, e + RISE + .4], [-D - .7, e + .1]]); b.strip('edge', 'white', [r0 - .25, r1 + .25], [[D - .1, e - .3], [D + .7, e - .3], [D + .7, e + .1]]); b.strip('edge', 'white', [r0 - .25, r1 + .25], [[-D - .7, e + .1], [-D - .7, e - .3], [.1 - D, e - .3]]);
    const step = wide / across, window = (v: Works, r: number, u: number, high: number, shut = false): void => { v.pane('shutters', shutter, [r - 1.4, r + 1.4], [u, u + high], D + .16); if (!shut) v.pane('glass', 'glass-dark', [r - .68, r + .68], [u, u + high], D + .32); };
    for (let f = 1; f < floors; f++) for (let k = 0; k < across; k++) { const r = r0 + step * (k + .5), u = 5.6 + (f - 1) * 4.3; window(b, r, u, f === 1 ? 2.7 : 2.3, (i * 5 + f * 3 + k) % 7 === 0); if (k < 2) back.pane('pane', 'glass', [r - .7, r + .7], [u, u + 2.2], D + .16); }
    back.pane('door', 'timber', [r0 + 1.2, r0 + 2.6], [K, 3.4], D + .16);
    if (awning) { b.pane('glass', 'glass-dark', [r0 + .7, r1 - .7], [K, 3.8], D + .16); b.posts([r0 + wide * .36], [K, 3.8], D + .2, .2, BAR); b.strip('awning', awning, [r0 + .4, r1 - .4], [[D - .1, 3.8], [D + 2.6, 3.1], [D + 2.6, 3.5], [D - .1, 4.6]], { ends: true }); }
    else { b.pane('door', shutter.startsWith('shutter') ? shutter : 'timber', [r0 + 1, r0 + 2.6], [K, 3.6], D + .16); for (let k = 1; k < across; k++) window(b, r0 + step * (k + .5) + .2, 1, 2.6); }
    if (i % 3 === 0) b.box(word, wall, [r1 - 2, r1 - .8], [e + 1, e + RISE + 1.5], [-2.6, -1.5], BLOCK);
  });
  b.put(z);
}
/** A ROW OF SHOPS of one storey: `n` of them, each 8 m wide, glass between white piers, a deep awning over each and one white edge over all. Its place is the middle of the row. */
export function shopRow(z: Zone, name: string, place: Place, n = 5, o: { awning?: string; wall?: string; down?: number } = {}): void {
  const { awning = 'canvas', wall = 'plaster', down = .4 } = o, b = stood(name, place), W = n * 4, F = .25, E = 5.6, T = 5.3, lines = series(n + 1, -W, W);
  b.box('base', 'stone', [-W - .8, W + .8], [-down, F], [-6.6, E + 1.4], BLOCK); b.glass([-W, W], [F, 4.4], E - 1.4); for (const k of [-1, 1]) b.box('', wall, k < 0 ? [-W - .5, -W - .1] : [W + .1, W + .5], [F, T + .15], [-6, E - .15], [RIGHT, FRONT, LEFT, TOP]); b.box('', wall, [-W - .5, W + .5], [T - .2, T + .15], [-6, -5.6], [FRONT, BACK, TOP]); for (const r of lines) b.box('', wall, [r - .35, r + .35], [F, 4.4], [E - 1.4, E - .1], BAR); b.posts(lines.slice(1).map(r => r - 2.8), [F, 4.4], E - 1.3, .18, BAR);
  b.strip('edge', 'white', [-W - .7, W + .7], [[E - 1.4, 4.4], [E + .3, 4.4], [E + .3, T], [E - .4, T + .35], [E - .4, T - .2]], { ends: true }); b.box('roof', 'roof-pale', [-W - .3, W + .3], [T - .4, T], [-5.8, E - .3], [TOP]); for (const r of lines.slice(0, -1)) b.strip('awning', awning, [r + .5, r + 7.5], [[E + .2, 3.9], [E + 3, 3.05], [E + 3, 3.45], [E + .2, 4.5], [E + .2, 3.9]], { ends: true });
  b.view('back').face('', wall, [-W - .5, W + .5], [F, T], 6, lines.slice(0, -1).map((r): Hole => [r + 3, r + 4.6, F, F + 3.5, 'timber']), .3); for (const r of lines.slice(0, -1)) b.box('', wall, [r + 1.4, r + 3.4], [T - .2, T + 1], [-3, -1.4], BLOCK); b.put(z);
}

// ---- the town's own houses ----------------------------------------------------------------------------------------

/** THE TOWN HALL: one storey of concrete, upright blades before its glass, carried on slim posts round a court; at its corner the square clock tower, 34 m high. */
export function townHall(z: Zone, name: string, place: Place, o: { mirror?: boolean; down?: number; hour?: number } = {}): void {
  const { mirror = false, down = .5, hour = 10.17 } = o, b = stood(name, place, mirror), F = 1.1, U = F + 5.4, T = U + 6.4, r: Span = [-18, 26], q: Span = [-15, 14], court: Hole = [-5, 14, -6.5, 5], paint = 'concrete', back = b.view('back'), right = b.view('right'), left = b.view('left');
  b.base([-28, 28.4], [-17.4, 16.6], F, down); for (let i = 1; i < 4; i++) b.box('terrace', 'trim', [-4, 13], [-down, F - .28 * i], [15.8 + i * .8, 16.6 + i * .8], [...BAR, TOP]);
  // (below: halls of glass, far back, on both sides of the way into the court; round them the posts)
  b.box('glass', 'glass-dark', [-14.5, 0], [F, U + .2], [5.15, 10]); b.box('glass', 'glass-dark', [9, 22.5], [F, U + .2], [5.15, 10]); b.box('glass', 'glass-dark', [-14.5, 22.5], [F, U + .2], [-11.5, -6.65]); b.box('door', 'timber', [-12, -10.2], [F, F + 3.6], [10, 10.2], [FRONT]);
  for (const w of [q[1] - .7, q[0] + .7]) b.posts(series(7, r[0] + .7, r[1] - .7), [F, U + .2], w, .4); for (const w of series(3, q[0] + 7.4, q[1] - 7.4)) b.posts([r[0] + .7, r[1] - .7], [F, U + .2], w, .4);
  // (above: a sill, a head, and blades between them; the court's walls are plainer)
  const storey = (v: Works, s: Span, e: number): void => { const n = Math.round((s[1] - s[0]) / 3.6); v.strip('', paint, s, [[e, U], [e, U + 1.3], [e - 1, U + 1.4]]); v.pane('glass', 'glass-dark', [s[0] + 1, s[1] - 1], [U + 1.3, T - .9], e - 1); v.strip('', paint, s, [[e - 1, T - 1], [e, T - 1], [e, T - .4]]); series(n + 1, s[0] + .2, s[1] - .2).forEach((m, i) => v.box('', paint, [m - .15, m + .15], [U + 1.3, T - .9], [e - 1, e - .3], i % n ? BAR : WALLS)); };
  storey(b, r, q[1]); storey(back, r, -q[0]); storey(right, q, r[1]); storey(left, q, -r[0]);
  const yard = (v: Works, s: Span, e: number): void => { v.pane('', paint, s, [U, U + 1.3], e); v.pane('glass', 'glass-dark', s, [U + 1.3, T - .4], e); }; yard(b, [court[0], court[1]], court[2]); yard(back, [court[0], court[1]], -court[3]); yard(right, [court[2], court[3]], court[0]); yard(left, [court[2], court[3]], -court[1]);
  ringRoof(b, [r[0] - 2, r[1] + 2], [q[0] - 2, q[1] + 2], T, [court[0] + 1.2, court[1] - 1.2, court[2] + 1.2, court[3] - 1.2]); underside(b, r, q, U, court);
  // (the tower: a shaft with one long window on each side, its dials, and an open top)
  const X = -22.4, Y = 9.6, H = 34, half = 3.2; b.box('tower', paint, [X - half, X + half], [F, 30.6], [Y - half, Y + half], BLOCK); for (const i of [-1, 1]) for (const k of [-1, 1]) b.box('tower', paint, [X + i * 2.7 - .5, X + i * 2.7 + .5], [30.6, H - .8], [Y + k * 2.7 - .5, Y + k * 2.7 + .5]); b.roof([X - 4, X + 4], [Y - 4, Y + 4], H, { thick: .8 });
  for (const [v, m, e, turned] of [[b, X, Y + half, 1], [back, X, half - Y, -1], [right, Y, X + half, -1], [left, Y, half - X, 1]] as const) { v.pane('glass', 'glass-dark', [m - .5, m + .5], [F + 6, 21.6], e + .16); dial(v, m, 26.4, e, 2.3, hour, turned * (mirror ? -1 : 1)); }
  b.put(z);
}
/** A flat roof with an opening over a court. */
function ringRoof(b: Works, [r0, r1]: Span, [o0, o1]: Span, top: number, court: Hole): void {
  const ring = (k: number, u: number): Own[] => [[r0 + k, u, o0 + k], [r1 - k, u, o0 + k], [r1 - k, u, o1 - k], [r0 + k, u, o1 - k]], rows = [ring(0, top - .52), ring(0, top - .36), ring(.7, top)], ways: readonly Own[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
  for (const i of [0, 1]) for (let k = 0; k < 4; k++) b.quad('edge', 'white', [rows[i][k], rows[i][(k + 1) % 4], rows[i + 1][(k + 1) % 4], rows[i + 1][k]], ways[k]); b.view('flat').face('roof', 'roof-pale', [r0 + .7, r1 - .7], [o0 + .7, o1 - .7], top, [[court[0], court[1], court[2], court[3], '']], .52); underside(b, [r0, r1], [o0, o1], top - .52, court);
}
/** A ceiling of timber round a court, a little higher than the edges round it. */
function underside(b: Works, [r0, r1]: Span, [o0, o1]: Span, u: number, [a, c, d, e]: Hole): void { for (const [p, q, s, t] of [[r0, r1, o0, d], [r0, r1, e, o1], [r0, a, d - .2, e + .2], [c, r1, d - .2, e + .2]]) b.box('soffit', 'timber-pale', [p + .05, q - .05], [u + .1, u + .2], [s + .05, t - .05], [UNDER]); }
/** A plain round dial of the town's clock, and its hands. (`way`: -1 on a side that is seen in a glass.) */
function dial(v: Works, r: number, u: number, o: number, size: number, hour: number, way: number): void {
  const n = 16, at = (i: number, k: number, d: number): Own => { const a = i / n * 2 * Math.PI; return [r + Math.sin(a) * size * k, u + Math.cos(a) * size * k, o + d]; }; for (const [paint, k, d] of [['dark', 1.1, .14], ['white', 1, .28]] as const) for (let i = 1; i < n - 1; i += 2) v.quad('dial', paint, [at(0, k, d), at(i, k, d), at(i + 1, k, d), at(Math.min(i + 2, n - 1), k, d)], [0, 0, 1]);
  for (const [turn, long, wide] of [[hour / 12, .52, .09], [hour % 1, .8, .06]] as const) { const a = turn * 2 * Math.PI, [x, y] = [Math.sin(a), Math.cos(a)], p = (l: number, k: number): Own => [r + (x * l + y * k) * size * way, u + (y * l - x * k) * size, o + .42]; v.quad('hands', 'dark', [p(-.12, -wide), p(long, -wide), p(long, wide), p(-.12, wide)], [0, 0, 1]); }
}

/** A LIBRARY or a school: one long civic house of glass behind white posts. `roof`: folds like a sheet of paper (`folded`), or teeth of north light (`saw`). `bays`: how many, each 6 m. */
export function library(z: Zone, name: string, place: Place, o: { roof?: 'folded' | 'saw'; bays?: number; wall?: string; mirror?: boolean; down?: number } = {}): void {
  const { roof = 'folded', bays = 9, wall = 'plaster', mirror = false, down = .5 } = o, b = stood(name, place, mirror), W = bays * 3, F = .8, T = F + 6.4, lines = series(bays + 1, -W, W), back = b.view('back'); b.base([-W - 2, W + 2], [-10, 12], F, down); b.box('terrace', 'trim', [-W * .4, W * .4], [-down, F - .4], [12, 13.2], [...BAR, TOP]);
  if (roof === 'folded') {
    const ridge = T + 2.5; for (const r of lines.slice(0, -1)) for (const k of [0, 1]) {
      const [a, c] = [r + k * 3, r + k * 3 + 3], [p, q] = k ? [ridge, T] : [T, ridge], up: Own = [k ? .8 : -.8, 1, 0]; b.quad(`roof ${k + 1}`, 'white', [[a, p, 11], [c, q, 11], [c, q, -9.6], [a, p, -9.6]], up); b.quad('soffit', 'timber-pale', [[a, p - .42, 11], [c, q - .42, 11], [c, q - .42, -9.6], [a, p - .42, -9.6]], [-up[0], -1, 0]);
      for (const [e, w] of [[11, 1], [-9.6, -1]] as const) b.quad('edge', 'white', [[a, p - .42, e], [c, q - .42, e], [c, q, e], [a, p, e]], [0, 0, w]); b.quad('glass', 'glass-dark', [[a, F, 6.4], [c, F, 6.4], [c, q - .42, 6.4], [a, p - .42, 6.4]], [0, 0, 1]); b.quad('', wall, [[a, F, -8], [c, F, -8], [c, q - .42, -8], [a, p - .42, -8]], [0, 0, -1]);
    }
    b.posts(lines, [F, T - .3], 10, .36); b.posts(series(bays, -W + 3, W - 3), [F, ridge - .42], 6.5, .2, BAR); for (const k of [-1, 1]) b.box('', wall, k < 0 ? [-W - .15, -W + .4] : [W - .4, W + .15], [F, T - .3], [-8.2, 7.6], BLOCK); b.box('edge', 'white', [-W, W], [T - .42, T], [-9.6, 11], [RIGHT, LEFT]);
  } else {
    const ridge = T + 3; b.box('', wall, [-W, W], [F, T], [-8, 7], [RIGHT, LEFT]); b.face('', wall, [-W, W], [F, T], 7, lines.slice(0, -1).map((r): Hole => [r + .4, r + 5.6, F, T - 1.4]), 1); back.pane('', wall, [-W, W], [F, T + LAP], 8); b.roof([-W - .8, W + .8], [6.4, 11], T - .5); b.posts(lines, [F, T - 1], 10.3, .32);
    for (const r of lines.slice(0, -1)) { const a = r - .2, c = r + 6.3, p = T, q = ridge + .3; b.quad('roof', 'roof-pale', [[a, p, 7.8], [c, q, 7.8], [c, q, -8.8], [a, p, -8.8]], [-.5, 1, 0]); b.quad('soffit', 'timber-pale', [[a, p - .4, 7.8], [c, q - .4, 7.8], [c, q - .4, -8.8], [a, p - .4, -8.8]], [.5, -1, 0]); b.quad('glass', 'glass-dark', [[r + 6, T, 7], [r + 6, T, -8], [r + 6, ridge - .2, -8], [r + 6, ridge - .2, 7]], [1, 0, 0]); for (const [x, u, w] of [[c, q, 1], [a, p, -1]] as const) b.quad('edge', 'white', [[x, u - .4, 7.8], [x, u - .4, -8.8], [x, u, -8.8], [x, u, 7.8]], [w, 0, 0]);
      for (const [e, w, g] of [[7.8, 1, 7], [-8.8, -1, -8]] as const) { b.quad('edge', 'white', [[a, p - .4, e], [c, q - .4, e], [c, q, e], [a, p, e]], [0, 0, w]); b.quad('', wall, [[r, T, g], [r + 6, T, g], [r + 6, ridge - .2, g], [r + 6, ridge - .2, g]], [0, 0, w]); } }
  }
  // (its entrance, a portal of timber in the middle of a bay)
  const door = bays % 2 ? 0 : -3, line = roof === 'folded' ? 6.4 : 7; b.box('door', 'timber', [door - 2.5, door + 2.5], [F, F + 4.3], [line - 1, line + 1], [...BAR, TOP]); b.pane('glass', 'glass-dark', [door - 1.9, door + 1.9], [F, F + 3.7], line + 1.16);
  for (const r of lines.slice(0, -1)) back.pane('pane', 'glass', [r + 1, r + 5], [F + 1.4, F + 4.6], 8.16); b.put(z);
}

// ---- small parts ---------------------------------------------------------------------------------------------------

/** A CARPORT for one car on four posts, 8 x 10 m; or (`shut`) a garage for two with timber doors, 12 x 11 m. It opens to where it faces. */
export function carport(z: Zone, name: string, place: Place, o: { shut?: boolean; wall?: string } = {}): void {
  const { shut = false, wall = 'plaster' } = o, b = stood(name, place);
  if (shut) { b.face('', wall, [-5.6, 5.6], [0, 4], 4.6, [[-4.9, -.4, 0, 3.3, 'timber'], [.4, 4.9, 0, 3.3, 'timber']], .4); b.box('', wall, [-5.6, 5.6], [0, 4], [-4.6, 4.6], [BACK, RIGHT, LEFT]); b.roof([-6.2, 6.2], [-5.2, 5.8], 4.5); }
  else { for (const e of [-3.9, 3.9]) b.posts([-3.3, 3.3], [0, 3.8], e); b.box('door', 'timber', [-3.3, 3.3], [.3, 3], [-4.2, -4.05], BLOCK); b.roof([-4.2, 4.2], [-5, 5], 4.3); }
  b.put(z);
}
/** A POOL let into its own terrace, a timber deck along its back and two loungers on it: 14 x 5.6 m of water unless told otherwise. */
export function pool(z: Zone, name: string, place: Place, o: { long?: number; wide?: number; down?: number } = {}): void {
  const { long = 14, wide = 5.6, down = .4 } = o, b = stood(name, place), W = long / 2, D = wide / 2, F = .45, s = -D - 3; b.base([-W - 1.6, W + 1.6], [-D - 5, D + 1.6], F, down, [[-W, W, -D, D]]); b.box('deck', 'deck-pale', [-W - 1.2, W + 1.2], [F, F + .14], [-D - 4.7, -D - .7], BLOCK);
  for (const r of [-2.2, .9]) b.strip('lounger', 'white', [r, r + 1.2], [[s - .9, F + .1], [s + 1.9, F + .1], [s + 1.9, F + .6], [s, F + .6], [s - 1.1, F + 1.4], [s - .9, F + .1]], { ends: true }); b.put(z);
}
/** A GARDEN WALL along a line at its foot: white, under a cap that slopes to both sides. It follows the line up and down, and goes `down` into the ground. */
export function gardenWall(z: Zone, name: string, line: Curve, o: { height?: number; wide?: number; down?: number; wall?: string } = {}): void {
  const { height = 2.6, wide = .4, down = .6, wall = 'plaster' } = o, w = wide / 2, l = C.thinned(line, .04), made = loft(l, [[w, -down], [w, height - .2], [-w, height - .2], [-w, -down]], { crease: 1 }), cap = loft(l, [[w + .12, height - .2], [w + .12, height - .1], [0, height + .08], [-w - .12, height - .1], [-w - .12, height - .2]], { crease: 1 });
  z.put(name, wall, [made.sides[0], made.sides[2], ...(made.caps ? [made.caps] : [])], SEEN); z.put(`${name} cap`, 'white', [...cap.sides, ...(cap.caps ? [cap.caps] : [])], SEEN);
}
/** A RETAINING WALL under its top edge: it looks to `side` of the line and goes `down` that far (or as far as the function says), under a pale cap. */
export function retainingWall(z: Zone, name: string, line: Curve, side: 'left' | 'right', o: { down?: C.Along; wall?: string } = {}): void {
  const { down = 3, wall = 'stone' } = o, l = C.thinned(line, .04), s = side === 'right' ? 1 : -1, cap = loft(l, [[s * .16, -.34], [s * .16, -.1], [-s * .5, .12], [-s * .5, -.34]], { crease: 1 });
  z.face(name, wall, l, (t, p, i) => p[1] - C.along(down, t, p, i), side, SEEN); z.put(`${name} cap`, 'trim', [...cap.sides, ...(cap.caps ? [cap.caps] : [])], SEEN);
}
