import { looseBoards } from '../../parkKit/boards';
import * as C from '../../parkKit/curves';
import type { Along, Curve, Point } from '../../parkKit/curves';
import type { FillOptions } from '../../parkKit/fill';
import type { PutOptions, Zone } from '../../parkKit/plan';
import { beam, disc, flipped, space } from '../../parkKit/shapes';
import { ground, surface, merge, tube } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { FELT, SEEN, type Prop } from './props/props';
import type { Site } from './site';

// DEADWATER'S WORKS: what several districts are made of. The plaster arms of the kraken, the wooden coaster's track on its trestle, the broken edges of
// decks and what is seen of them from below.

export type XZ = readonly [number, number];
export type XYZ = readonly [number, number, number];
export const RAD = Math.PI / 180;
/** A steady throw of the dice, 0 to 1: the same number falls the same way for ever. */
export const dice = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** A row of throws: the same row for the same seed. */
export const rolls = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 >>> 0; s ^= s >>> 12; return (Math.imul(s, 0x297a2d39) >>> 0) / 4294967296; }; };
export const plus = (a: XYZ, b: XYZ, k = 1): [number, number, number] => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const minus = (a: XYZ, b: XYZ): [number, number, number] => plus(a, b, -1), dot = (a: XYZ, b: XYZ): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: XYZ, b: XYZ): [number, number, number] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: XYZ): [number, number, number] => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** A bar from place to place. */
export const bar = (z: Zone, name: string, paint: string, from: Point, to: Point, radius: number, sides = 5, options: PutOptions = SEEN): void => z.put(name, paint, tube(C.curve([from, to]), radius, sides), options);
/** A four-sided beam from place to place. */
export const timber = (z: Zone, name: string, paint: string, from: Point, to: Point, wide: number, high = wide, options: PutOptions = SEEN): void => z.put(name, paint, beam(from, to, wide, high), options);

// ---- the kraken's arms ----------------------------------------------------------------------------------------------
export interface TentacleOptions {
  /** Its radius at its root and at its tip, and how soon it gets thinner (1: evenly; less: soon). */
  thick: number; tip?: number; taper?: number;
  /** What it has hold of: its pale belly and its suckers look there. A place, or one for each place along it. */
  holds: XYZ | ((at: Point, t: number) => XYZ);
  /** How far apart its suckers sit (in its own radii, 1.15); false for none. */
  suckers?: number | false;
  skin?: string; belly?: string; ring?: string; sides?: number;
  /** One runs into it, or rides on it: an unseen body along it. */
  /** So many metres of it from its root stop a rider: an upright block round its foot. (A tube he gets into: under its belly, or in the air through its side.) */
  foot?: number;
  /** Its back is ground on where it lies no steeper than this (degrees). */
  ridge?: number;
}
/** AN ARM OF PLASTER along a line in space, thick at its root, pale on the side it holds with, two rows of suckers there. */
export function tentacle(z: Zone, name: string, along: Curve | readonly XYZ[], o: TentacleOptions): Curve {
  const { thick, tip = thick * .14, taper = 1.1, holds, suckers = 1.15, skin = 'kraken', belly = 'kraken-pale', ring = 'sucker-ring', sides = 10, foot = 0, ridge } = o, line = 'points' in along ? along : space(along, Math.max(.6, thick * .55)), p = line.points, at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(...minus(p[i], p[i - 1])));
  const total = at[at.length - 1], R = (t: number): number => C.lerp(thick, tip, t ** taper), way = (i: number): [number, number, number] => unit(minus(p[Math.min(p.length - 1, i + 1)], p[Math.max(0, i - 1)]));
  const inner = (q: Point, t: number, d: XYZ): [number, number, number] => { const h = minus(typeof holds === 'function' ? holds(q, t) : holds, q); return unit(plus(h, d, -dot(h, d))); };
  z.put(name, skin, tube(line, (_t, _q, i) => R(at[i] / total), sides), SEEN);
  // (its belly is a band laid over it that dives in under the skin at both edges: two rounds of nearly one size would lie in one plane here and there, and flicker)
  z.put(`${name}, belly`, belly, net(([[-49, .86], [-43, 1.02], [-27, 1.03], [0, 1.08], [27, 1.03], [43, 1.02], [49, .86]] as const).map(([a, k]) => p.map((q, i): Point => { const d = way(i), t = at[i] / total, n = inner(q, t, d), r = R(t) * k; return plus(plus(q, n, r * Math.cos(a * RAD)), cross(d, n), r * Math.sin(a * RAD)); })), 1, (c, r) => [c, at[r]]), SEEN);
  if (suckers !== false) {
    const cups = surface(), rims = surface();
    for (let s = R(0) * .9; s < total - R(1) * 2;) {
      let k = 1; while (k < at.length - 1 && at[k] < s) k++; const f = (s - at[k - 1]) / (at[k] - at[k - 1] || 1), q = plus(p[k - 1], minus(p[k], p[k - 1]), f), d = way(k), t = s / total, r = R(t), n = inner(q, t, d), across = cross(d, n);
      for (const e of [-1, 1]) { const m = unit(plus(n, across, e * .55)); merge(rims, disc(plus(q, m, r * 1.03), m, r * .43, .05, r > .9 ? 8 : 6, false)); merge(cups, disc(plus(q, m, r * 1.03), m, r * .24, .085, r > .9 ? 7 : 5, false)); }
      s += Math.max(.45, r * suckers);
    }
    z.put(`${name}, suckers`, belly, rims, SEEN); z.put(`${name}, suckers`, ring, cups, { ...SEEN, shadow: false });
  }
  if (foot) { const run = p.filter((_, i) => i < 2 || at[i - 1] < foot), side = (e: number): Point[] => run.map((q, i) => { const d = way(i), l = Math.hypot(d[0], d[2]) || 1, r = R(at[i] / total) * .84; return [q[0] - d[2] / l * r * e, q[1] + r, q[2] + d[0] / l * r * e]; });
    z.block(`${name}, felt`, { top: skin, side: skin }, { closed: true, points: [...side(1), ...side(-1).reverse()] }, p[0][1] - 1.6, FELT); }
  if (ridge !== undefined) { let run: Point[] = []; const end = (): void => { if (run.length > 2) z.rail(C.curve(run), { bare: true, name: `${name}, ridge ${run[0][0].toFixed(0)}` }); run = []; }; p.forEach((q, i) => { const d = way(i), t = at[i] / total; if (Math.abs(d[1]) < Math.sin(ridge * RAD) && R(t) > .25) run.push([q[0], q[1] + R(t) / Math.sqrt(Math.max(.2, 1 - d[1] * d[1])), q[2]]); else end(); }); end(); }
  return line;
}

// ---- the coaster's track --------------------------------------------------------------------------------------------
type Stretch = readonly [from: number, to: number];
const within = (s: number, list: readonly Stretch[]): boolean => list.some(([a, b]) => s >= a && s <= b);
/** THE BENTS a track stands on, as tall as they are needed and no two of a height alike: two posts that rake outwards, a bar and a brace in each storey, half a ledger towards each neighbour. Its top is at y 0,
 * its feet `tall` metres below; it looks along the track. Those of one height are one prop: a hundred of them cost the level less than two drawn out. */
const BENTS = [2.5, 4.5, 7, 10, 13.5, 17.5, 22, 27] as const, bents = new Map<string, Prop>();
function bent(wide: number, tall: number, wood: string, every: number): Prop {
  const key = `${wide}|${tall}|${wood}|${every}`, known = bents.get(key); if (known) return known;
  const prop: Prop = z => {
    const s = surface(), half = wide / 2 - .3, roll = (n: number): number => dice(tall * 7 + n) - .5, leg = (e: number, y: number): Point => [e * (half - y * .1) + roll(e + 3) * .05 * -y, y, roll(e + 7) * .06 * -y], floors = Math.max(1, Math.round(tall / 5.5));
    for (const e of [-1, 1]) merge(s, beam(leg(e, 0), leg(e, -tall), .42, .42, false));
    for (let f = 0; f < floors; f++) { const top = -tall * f / floors, low = -tall * (f + 1) / floors, way = f % 2 ? 1 : -1; merge(s, beam(leg(-1, top - .15), leg(1, top - .15 + roll(f + 11) * .2), .3, .34, false)); if (tall > 3) merge(s, beam(leg(way, top - .3), leg(-way, low + .2), .2, .22, false)); if (f) for (const e of [-1, 1]) { const [x, y, q] = leg(e, top); merge(s, beam([x, y, q - every / 2], [x, y + roll(f + e + 20) * .3, q + every / 2], .2, .24, false)); } }
    z.put('Bent', wood, s, SEEN);
  };
  bents.set(key, prop); return prop;
}
export interface TrestleOptions {
  /** How wide its deck is. */
  wide: number;
  /** The ground its legs stand on. (They may go on into it: nobody sees how deep.) */
  foot: (x: number, z: number) => number;
  deck?: string | ((s: number) => string); wood?: string;
  /** How far apart its bents stand (7.5 m). */
  every?: number;
  /** How high its guard boards stand (.7): they glance him back onto it in the bends, at any speed, and their tops are ground on. Where they are lower than .3 there are none, only the old rails (.13 high:
   * where one is to ride on or off it needs a door). For each side, or one that tells it for a place along it (metres) and a side. */
  guard?: number | ((s: number, side: 'left' | 'right') => number);
  rail?: string;
  /** Where one leaves it to a side, or comes onto it: no guard boards there and no rail. */
  doors?: readonly { side: 'left' | 'right'; from: number; to: number }[];
  /** Stretches of it, in metres along it: of rotten boards that give way under him `hold` seconds after he comes onto them (each stretch by itself; it comes back `back` seconds later); of nothing but its beams; without legs. */
  rotten?: readonly Stretch[]; hold?: number; back?: number; gone?: readonly Stretch[]; legless?: readonly Stretch[];
}
/** A road of boards along a line in space on a timber trestle, as the old coaster stands: deck, two rails, bents. */
export function trestle(site: Site, z: Zone, name: string, line: Curve, o: TrestleOptions): void {
  const { wide, foot, deck = 'ply', wood = 'timber-white', every = 7.5, guard = .7, rail = 'rail', doors = [], rotten = [], hold = .5, back = 20, gone = [], legless = [] } = o, at = C.distances(line), total = at[at.length - 1], half = wide / 2, side = C.sideways(line, 'right');
  const door = (s: number, e: 'left' | 'right'): boolean => doors.some(d => d.side === e && s > d.from - .01 && s < d.to + .01), RIM = .22;
  // (a guard's free end climbs out of the deck over three metres: a blunt one would stop a board)
  const free = (s: number, e: 'left' | 'right'): number => Math.min(s, total - s, ...[...rotten, ...gone, ...doors.filter(d => d.side === e).map((d): Stretch => [d.from, d.to])].map(([a, b]) => s < a ? a - s : s > b ? s - b : 0));
  const high = (s: number, e: 'left' | 'right'): number => { const h = typeof guard === 'number' ? guard : guard(s, e); return h < .3 ? 0 : h * C.clamp(free(s, e) / 3, 0, 1); };
  /** What he grinds along both edges: the tops of the guard boards, or the old rails where there are none. */
  const edges = (w: Zone, part: Curve, tag: string, from: number, bare: boolean): void => { const own = C.distances(part); for (const s of ['left', 'right'] as const) {
    const lift = own.map(v => { const h = bare ? 0 : high(from + v, s); return h < .3 ? 0 : h; }), old = own.map(v => bare || (typeof guard === 'number' ? guard : guard(from + v, s)) < .3), line = C.offset(part, half - RIM / 2 - .02, s); let run: Point[] = [], was = lift[0] > 0, n = 0;
    const end = (): void => { if (run.length > 1) w.rail(C.curve(run), was ? { bare: true, name: `${name}, ${s} guard${tag} ${++n}` } : { paint: rail, radius: .085, posts: false, name: `${name}, ${s} rail${tag} ${++n}` }); };
    line.points.forEach((q, i) => { if (lift[i] > 0 !== was || door(from + own[i], s)) { end(); run = []; was = lift[i] > 0; } if (!door(from + own[i], s) && (was || old[i])) run.push([q[0], q[1] + (was ? lift[i] : .13), q[2]]); }); end();
  } };
  // (Where there is no guard its sides lean outwards: on a slope a board feels an upright one as a wall as high as its highest corner, however far along that is.)
  // its deck in runs, cut exactly where a stretch begins or ends, and where its paint changes: sound boards, or rotten ones, laid one by one
  const cuts = [0, total, ...[...rotten, ...gone].flat(), ...doors.flatMap(d => [d.from, d.to])]; if (typeof deck === 'function') for (let s = 2; s < total; s += 2) if (deck(s - 2) !== deck(s)) cuts.push(s - 1);
  const marks = [...new Set(cuts.map(s => C.clamp(s, 0, total)))].sort((a, b) => a - b); let count = 0;
  for (let i = 1; i < marks.length; i++) {
    const a = marks[i - 1], b = marks[i], mid = (a + b) / 2; if (b - a < .3 || within(mid, gone)) continue; const part = C.part(line, a, b), tag = count++ ? ` ${count}` : '';
    if (within(mid, rotten)) z.wreck(`${name}, rotten${tag}`, { does: 'gives', hold, back }, w => { looseBoards(w, `${name}, rotten boards`, part, wide - .1, { beams: .45, seed: Math.round(a) + 1 }); edges(w, part, tag, a, true); });
    else { const paint = typeof deck === 'string' ? deck : deck(mid); const own = C.distances(part);
      z.loft(name, [wood, wood, wood, paint, wood, wood, wood, wood], part, (_t, _p, k) => { const [l, r] = (['left', 'right'] as const).map(e => Math.max(.02, high(a + own[k], e))), [L, R] = [l, r].map(h => .12 * C.clamp((.12 - h) / .1, 0, 1)); return [[half + R, -.4], [half, r], [half - RIM + R, r], [half - RIM, 0], [-half + RIM, 0], [-half + RIM - L, l], [-half, l], [-half - L, -.4]]; }, { crease: 12, capPaint: wood }); edges(z, part, tag, a, false); }
  }
  // the two beams that go on where its boards do not
  for (const [a, b] of gone) { const part = C.part(line, Math.max(0, a - .5), Math.min(total, b + .5)); for (const s of ['left', 'right'] as const) { const q = C.thinned(C.raise(C.offset(part, half - .6, s), -.3), .08).points; for (let i = 1; i < q.length; i++) timber(z, `${name}, beams`, wood, q[i - 1], q[i], .3, .4); } }
  const n = Math.max(1, Math.round(total / every));
  for (let i = 0; i <= n; i++) {
    const s = C.clamp(total * i / n, .5, total - .5); if (within(s, legless)) continue; let k = 1; while (k < at.length - 1 && at[k] < s) k++;
    const p = C.pointAt(line, s, at), d = side[k], top = p[1] - .42, low = Math.min(...[-1, 1].map(e => foot(p[0] + d[0] * e * half * 1.2, p[2] + d[1] * e * half * 1.2))), need = top - low; if (need < .8) continue;
    site.props.stand(bent(wide, BENTS.find(t => t >= need + .25) ?? BENTS[BENTS.length - 1], wood, every), [p[0], top, p[2], Math.atan2(d[1], d[0]) / RAD]);
  }
}

// ---- decks: their undersides, their broken edges ---------------------------------------------------------------------
/** What is seen of a deck from under it: its boards' backs, `lower` metres under its top. */
export const underside = (z: Zone, name: string, paint: string, outer: Curve, holes: readonly Curve[] = [], lower = 1, options: FillOptions = {}): void => z.put(name, paint, flipped(ground(outer, holes, { spacing: 12, ...options }), lower), { ...SEEN, shadow: false });
/** The end of a deck where it broke: a line from one place to another whose boards, each `wide` across, end where they will, up to `deep` metres short of it or past it. */
export function broken(from: XZ, to: XZ, o: { wide?: number; deep?: number; seed?: number; y?: number | ((x: number, z: number) => number) } = {}): Point[] {
  const { wide = 1.8, deep = 1.4, seed = 3, y = 0 } = o, d = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.max(1, Math.round(d / wide)), u = [(to[0] - from[0]) / d, (to[1] - from[1]) / d], out: Point[] = [], h = (x: number, q: number): number => typeof y === 'number' ? y : y(x, q);
  for (let i = 0; i < n; i++) { const r = (dice(seed * 31 + i * 7.7) - .5) * 2 * deep; for (const k of [i + .03, i + .97]) { const x = from[0] + u[0] * d * k / n - u[1] * r, q = from[1] + u[1] * d * k / n + u[0] * r; out.push([x, h(x, q), q]); } }
  return out;
}
export type { Along };
