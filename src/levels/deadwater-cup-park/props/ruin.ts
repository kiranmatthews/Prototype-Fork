import { curve, lerp, type Point } from '../../../parkKit/curves';
import { letters, lettersWide } from '../../../parkKit/letters';
import type { PutOptions, Stand, Zone } from '../../../parkKit/plan';
import { cutout, moved as move, type Move } from '../../../parkKit/shapes';
import { merge, some, surface, type Surface } from '../../../parkKit/surfaces';
import { FELT, FLAT, HOME, SEEN, type Prop } from './props';

// WHAT THE FIRE, THE SEA, THE WEATHER AND THE GULLS LEFT, AND WHAT THE SKATERS BROUGHT.
//
// The ruin is char gone silver on top, grey boards, rust, barnacles; nothing of it is straight. The skaters' things are in paints that are newer than the fire (bare new
// wood, bed-sheet white, tarpaulin blue, spray-can red), so they stay clean wherever they stand. Thin things are three-sided, and what nobody sees is left out: a level
// pays by the corner.

type V = readonly [number, number, number];
type Flat = readonly [number, number];
const RAD = Math.PI / 180;
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V): V => add(a, b, -1), dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  size = (a: V): number => Math.hypot(...a);
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V): V => { const l = size(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const count = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
/** The corners of a square, round it; and of four legs. */
const SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const, LEGS = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
/** A steady scatter from -1 to 1: the same number gives the same place for ever. */
const odd = (n: number): number => { const v = Math.sin(n * 91.7 + 12.3) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };

// ---- shapes: a corner is kept once wherever the light may run round it --------------------------------------------------

const all = (...list: readonly Surface[]): Surface => list.reduce(merge, surface());
const moved = (s: Surface, turn: V, at: V = [0, 0, 0], times: number | V = 1): Surface => move(s, { turn, at, size: times } satisfies Move);
const corner = (s: Surface, p: V): number => { s.positions.push(...p); s.normals.push(0, 1, 0); s.uvs.push(p[0] + p[2], p[1]); return s.positions.length / 3 - 1; },
  place = (s: Surface, i: number): V => [s.positions[i * 3], s.positions[i * 3 + 1], s.positions[i * 3 + 2]];
/** Which way a triangle of it looks, and how much of it there is. */
const looks = (s: Surface, t: number): V => { const [a, b, c] = [0, 1, 2].map(k => place(s, s.indices[t + k])); return cross(sub(b, a), sub(c, a)); };
/** The same, seen from its other side. */
const over = (s: Surface): Surface => ({ ...s, indices: s.indices.map((_, i) => s.indices[i % 3 ? i + 3 - 2 * (i % 3) : i]) });
const faces = (s: Surface, way: V | ((t: number) => V)): Surface => {
  let out = 0; for (let t = 0; t < s.indices.length; t += 3) out += dot(looks(s, t), typeof way === 'function' ? way(t) : way); return out < 0 ? over(s) : s;
};
function tile(s: Surface, a: number, b: number, c: number, d: number): void { // (four corners, halved the shorter way; what has no width is no triangle)
  const far = (i: number, j: number): number => size(sub(place(s, i), place(s, j)));
  const broad = ([i, j, k]: readonly number[]): boolean => i !== j && j !== k && k !== i && size(cross(sub(place(s, j), place(s, i)), sub(place(s, k), place(s, i)))) > 1e-5;
  s.indices.push(...(far(a, c) <= far(b, d) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]).filter(broad).flat());
}
const pointed = (r: readonly V[]): boolean => r.every(p => size(sub(p, r[0])) < 1e-6);

interface Skin {
  /** Each corner of its section is an edge along it (a squared beam); otherwise it is round. */ hard?: boolean; /** Cut stone: its ends share the corners of its sides. */ cut?: boolean;
  /** Which of its two ends are closed (both). */ ends?: 'both' | 'first' | 'last' | 'none'; /** Its last ring joins its first. */ loop?: boolean;
  /** One of its sides that nobody sees. */ without?: number; /** The way it looks, where it is a dish and has no inside. */ way?: V;
}
/** A skin over rings of corners, every ring listed the same way round. It faces out. A ring may be all in one place: a tip. */
function skin(rings: readonly (readonly V[])[], { hard, cut, ends = 'both', loop, without = -1, way }: Skin = {}): Surface {
  const s = surface(), n = rings[0].length, m = rings.length, round = hard ? [] : rings.map(r => { if (!pointed(r)) return r.map(p => corner(s, p)); const c = corner(s, r[0]); return r.map(() => c); });
  for (let k = 0; k < n; k++) {
    if (k === without) continue; const j = (k + 1) % n, side = hard ? rings.map(r => [corner(s, r[k]), corner(s, r[j])]) : round.map(r => [r[k], r[j]]);
    for (let i = 0; i < (loop ? m : m - 1); i++) { const a = side[i], b = side[(i + 1) % m]; tile(s, a[0], a[1], b[1], b[0]); }
  }
  if (!loop) for (const [end, i] of [['first', 0], ['last', m - 1]] as const) if ((ends === 'both' || ends === end) && !pointed(rings[i])) {
    const c = cut ? round[i] : rings[i].map(p => corner(s, p)); for (let k = 1; k + 1 < n; k++) if (i) s.indices.push(c[0], c[k], c[k + 1]); else s.indices.push(c[0], c[k + 1], c[k]);
  }
  const middle = rings.flat().reduce((q, p) => add(q, p, 1 / n / m), [0, 0, 0] as V); return faces(s, way ?? (t => sub(place(s, s.indices[t]), middle)));
}
type Ring = readonly [radius: number, y: number, x?: number, z?: number];
/** A round thing that stands upright, by its rings. `rough` tells how much further out, and how much higher, a corner of one lies. */
const lathe = (outline: readonly Ring[], sides: number, o: Skin & { turn?: number; rough?: (ring: number, side: number) => Flat } = {}): Surface => skin(outline.map(([r, y, x = 0, z = 0], j) => count(sides, k => {
  const a = ((k / sides) * 360 + (o.turn ?? 0)) * RAD, [more, up] = r ? o.rough?.(j, k) ?? [0, 0] : [0, 0]; return [x + Math.cos(a) * (r + more), y + up, z + Math.sin(a) * (r + more)] as V;
})), { ends: 'none', ...o });
/** A bar or a limb along a line, so thick at each of its points; its ends are open (they stand in something) unless it says. */
function pipe(line: readonly V[], r: number | readonly number[], sides = 6, o: Skin = {}): Surface {
  let up: V | null = null; const n = line.length;
  return skin(line.map((p, i) => {
    const way = unit(sub(line[o.loop ? (i + 1) % n : Math.min(n - 1, i + 1)], line[o.loop ? (i + n - 1) % n : Math.max(0, i - 1)])), seed: V = up ?? (Math.abs(way[1]) > .9 ? [1, 0, 0] : [0, 1, 0]);
    const u = up = unit(add(seed, way, -dot(seed, way))), v = cross(way, u), thick = typeof r === 'number' ? r : r[i];
    return count(sides, k => { const a = (k + .5) / sides * 360 * RAD; return add(add(p, u, Math.cos(a) * thick), v, Math.sin(a) * thick); });
  }), { ends: 'none', ...o });
}
const pole = (a: V, b: V, r: number, r2 = r, sides = 4): Surface => pipe([a, b], [r, r2], sides), spike = (a: V, b: V, r: number, sides = 4): Surface => pole(a, b, r, 0, sides);
interface Beam {
  /** Rolled about its own length by so many degrees. */ roll?: number; /** So many metres of its far end are burnt away to a point; `gnawed` leaves more of it. */ tip?: number; gnawed?: boolean;
  ends?: Skin['ends']; /** It lies on something: it has no underside. */ lies?: boolean;
}
/** A squared timber from `a` to `b`, so wide and so high. (Of one that stands on end, the width goes east and the height south.) */
function beam(a: V, b: V, w: number, h: number, { roll = 0, tip = 0, gnawed, ends = tip ? 'first' : 'both', lies }: Beam = {}): Surface {
  const long = sub(b, a), l = size(long), way = unit(long), side0 = unit(cross(way, Math.abs(way[1]) > .97 ? [0, 0, 1] : [0, 1, 0])), up0 = cross(side0, way), c = Math.cos(roll * RAD), s = Math.sin(roll * RAD),
    side = add(mix([0, 0, 0], side0, c), up0, s), up = add(mix([0, 0, 0], up0, c), side0, -s);
  const ring = (t: number, k: number, x = 0, y = 0): V[] => SQUARE.map(([i, j]) => add(add(add(a, way, t), side, (i * k + x) * w / 2), up, (j * k + y) * h / 2));
  return skin(tip ? [ring(0, 1), ring(l - tip, 1), ...(gnawed ? [ring(l - tip * .4, .6, .2, -.35)] : []), ring(l, 0, -.2, .35)] : [ring(0, 1), ring(l, 1)], { hard: true, ends, ...(lies ? { without: 0 } : {}) });
}
/** What of a timber looks up, and the rest of it: rain and sun have washed its top silver. */
const washed = (s: Surface): [top: Surface, rest: Surface] => {
  const pick = (up: boolean): Surface => some(s, s.indices.filter((_, i) => { const f = looks(s, i - i % 3); return f[1] > size(f) * .6 === up; })); return [pick(true), pick(false)];
};
/** A level ring of four corners, so wide and so deep, at a height (its middle at x 0, z `q`). */
const oblong = (w: number, d: number, y: number, q = 0): V[] => SQUARE.map(([a, b]) => [a * w / 2, y, b * d / 2 + q]);
/** A block on `at`, so wide, high and deep, open below. */
const box = ([w, h, d]: V, at: V, turn: V = [0, 0, 0]): Surface => moved(skin([oblong(w, d, 0), oblong(w, d, h)], { hard: true, ends: 'last' }), turn, at);
/** A sheet over rows of corners, seen from the side it looks to (`way`), or from both. */
function panel(rows: readonly (readonly V[])[], way: V, both = false): Surface {
  const s = surface(), n = rows[0].length, id = rows.map(r => { if (!pointed(r)) return r.map(p => corner(s, p)); const c = corner(s, r[0]); return r.map(() => c); });
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < n; k++) tile(s, id[i][k], id[i][k + 1], id[i + 1][k + 1], id[i + 1][k]);
  const front = faces(s, way); return both ? all(front, over(front)) : front;
}
/** A flat piece of four corners, listed round it. */
const quad = (a: V, b: V, c: V, d: V, way: V): Surface => panel([[a, b], [d, c]], way);
/** An outline as one sees it from the south: its front alone, for what lies on something; or a slab so thick to the north of it, its rim round. */
const patch = (outline: readonly Flat[], q = 0): Surface => move(cutout(outline, 1).front, { at: [0, 0, q] });
const slab = (outline: readonly Flat[], thick: number): Surface => all(patch(outline), moved(patch(outline.map(([x, y]) => [-x, y])), [0, 180, 0], [0, 0, -thick]),
  skin([0, -thick].map(q => outline.map(([x, y]) => [x, y, q] as V)), { ends: 'none' }));
const ngon = (r: number, n: number, turn = 0): Flat[] => count(n, k => { const a = ((k / n) * 360 + turn) * RAD; return [Math.cos(a) * r, Math.sin(a) * r] as const; });
/** A round lid that looks up. */
const lid = (r: number, n: number, y: number, turn = 0): Surface => {
  const s = surface(); for (const [x, q] of ngon(r, n, turn)) corner(s, [x, y, q]); for (let k = 1; k + 1 < n; k++) s.indices.push(0, k + 1, k); return s;
};

/** Something felt: a plain block whose foot stands on `at`. Several of one name are one body. */
function felt(z: Zone, name: string, [w, h, d]: V, at: V = [0, 0, 0], yaw = 0): void {
  const s = surface(); for (const p of [...oblong(w, d, 0), ...oblong(w, d, h)]) corner(s, p);
  s.indices.push(3, 2, 6, 3, 6, 7, 1, 0, 4, 1, 4, 5, 2, 1, 5, 2, 5, 6, 0, 3, 7, 0, 7, 4, 7, 6, 5, 7, 5, 4); z.put(`${name}, felt`, 'timber', moved(s, [0, yaw, 0], at), FELT);
}
const edge = (z: Zone, name: string, ...line: readonly Point[]): void => z.rail(curve(line), { bare: true, name: `${name} edge` });
/** Put down as it is seen, its corners told as shortly as they can be: to the decimetre, where that is not `off` by more than so many metres. Nothing here is so straight that it would show; what is small, or lies
 * close on something else, is told more closely, and the biggest timbers less so. */
const seen = (z: Zone, name: string, paint: string, ...list: readonly Surface[]): void => told(z, name, paint, .0249, list),
  small = (z: Zone, name: string, paint: string, ...list: readonly Surface[]): void => told(z, name, paint, .012, list),
  rough = (z: Zone, name: string, paint: string, ...list: readonly Surface[]): void => told(z, name, paint, .03, list);
function told(z: Zone, name: string, paint: string, off: number, list: readonly Surface[], how: PutOptions = SEEN): void {
  const s = all(...list); s.positions = s.positions.map(v => { const r = Math.round(v * 10) / 10; return Math.abs(v - r) <= off ? r : v; }); z.put(name, paint, s, how);
}
/** Where a place comes to lie when what it belongs to is turned and shifted. */
const turned = (p: V, turn: V, at: V = [0, 0, 0]): V => { const s = surface(); corner(s, p); return place(moved(s, turn, at), 0); };
/** The same thing again within a prop: it is kept once. */
const again = (z: Zone, places: readonly Stand[], make: Prop): void => z.repeat(places, make, HOME);

// ---- THE RUIN: piles ----------------------------------------------------------------------------------------------------

type Axis = readonly (readonly [y: number, r: number, x: number, z: number])[];
/** Where a pile's middle is at a height, and how thick it is there. */
const onAxis = (axis: Axis, y: number): { x: number; z: number; r: number } => {
  let k = 1; while (k < axis.length - 1 && axis[k][0] > y) k++; const a = axis[k - 1], b = axis[k], t = (y - a[0]) / (b[0] - a[0]); return { r: lerp(a[1], b[1], t), x: lerp(a[2], b[2], t), z: lerp(a[3], b[3], t) };
};
/** A place on a pile: at a height, so many degrees round from east by the south, and so far out from its skin. */
const onPile = (axis: Axis, y: number, round: number, out: number): V => { const { r, x, z } = onAxis(axis, y); return [x + Math.cos(round * RAD) * (r + out), y, z + Math.sin(round * RAD) * (r + out)]; };
const shaft = (axis: Axis, low: number, ends: Skin['ends'] = 'first'): Surface =>
  lathe([...axis.filter(([y]) => y > low).map(([y, r, x, q]) => [r, y, x, q] as const), ((a): Ring => [a.r, low, a.x, a.z])(onAxis(axis, low))], 6, { ends });
/** What the tides leave on a pile: a crust of barnacles from about `high` down to `low`, big single ones about its rim, and weed that hangs over it. */
function crust(z: Zone, name: string, axis: Axis, high: number, low: number, seed: number, weeds = 3): void {
  const ring = (y: number, more: number): Ring => { const { r, x, z: q } = onAxis(axis, y); return [r + more, y, x, q]; }, rim = (k: number): number => odd(seed + (k + 6) % 6 * 1.7) * .4;
  rough(z, name, 'barnacle', lathe([ring(high, .025), ring(high - .7, .2), ring(low, .14)], 6, { rough: (j, k) => [j ? odd(seed + k * 3.1 + j) * .1 : 0, j < 2 ? rim(k) * (1 - j * .4) : 0] }), ...count(7, i => {
    const up = i < 4, a = i * 137 + seed * 40, y = high + (up ? .3 + .34 * i : -.6 - .7 * (i - 4)), wide = (up ? .23 - .025 * i : .2) + .03 * odd(seed + i * 5), base = up ? -.03 : .1;
    return spike(onPile(axis, y, a, base), onPile(axis, y - .05, a, base + wide * .75), wide);
  }));
  rough(z, name, 'kelp', ...count(weeds, i => {
    const a = i * 360 / weeds + 40 + odd(seed + i) * 25, long = 1.3 + .4 * odd(seed + i * 9), top = high + rim(Math.round(a / 60)) + .1, rows = [[0, .04, 22, 0], [-.42, .27, 26, 5], [-1, .24, 0, -8]] as const;
    return panel(rows.map(([d, o, w, bend]) => [1, -1].map(k => onPile(axis, top + d * long, a + k * w + bend, o))), [Math.cos(a * RAD), 0, Math.sin(a * RAD)]);
  }));
}
const PILE_AXIS: Axis = [[0, .42, 0, 0], [-3.4, .43, .09, .03], [-6.8, .37, .17, 0], [-9, .46, .08, .03], [-11.2, .5, 0, 0]];
/** A pier pile whose top is at y 0, 11.2 m long, so that it goes down into the sea at y -10.4 (.85 m thick, a little bent, thin at the waist, barnacles below). It stops whoever runs into it. */
export const PILE: Prop = z => {
  rough(z, 'Pile', 'pile', shaft(PILE_AXIS, -8.5)); rough(z, 'Pile', 'rust', lathe([[.475, -1.02], [.485, -1.5]], 6)); crust(z, 'Pile', PILE_AXIS, -7.8, -11.2, 3); felt(z, 'Pile', [.7, 11.1, .7], [0, -11.2, 0]);
};
const BENT_AXIS: Axis = [[0, .42, 0, 0], [-2.4, .41, .62, .05], [-4.5, .44, 1.35, .05], [-5.1, .48, 1.46, .05], [-5.8, .43, 1.3, .05], [-8.4, .46, .55, 0], [-11.2, .52, -.1, 0]];
/** The same, 2.8 m wide, leaning out to the east (its foot under x 0, its top at x 0) and bent like a knee; somebody put it in splints. It stops whoever runs into it. */
export const PILE_BENT: Prop = z => {
  rough(z, 'Bent pile', 'pile', shaft(BENT_AXIS, -8.6)); crust(z, 'Bent pile', BENT_AXIS, -7.9, -11.2, 8);
  rough(z, 'Splint', 'timber-pale', beam([1, -3.35, .52], [1.28, -6.7, .54], .34, .12, { ends: 'first' }), beam([1.1, -3.5, -.44], [1.2, -6.6, -.46], .34, .12, { ends: 'first' }));
  again(z, [[1.2, -4.05, .05, 180], [1.24, -5.95, .05, 200]], one => rough(one, 'Lashing', 'loose', lathe([[.56, -.17], [.7, .02], [.55, .2]], 7))); felt(z, 'Bent pile', [.9, 4.6, .7], [.25, -11.2, 0]);
  felt(z, 'Bent pile', [1.4, 6.5, .7], [.9, -6.6, 0]);
};
/** What is left of a pile that burnt, about its axis: brown below, char above, hollow, its rim a crown of long splinters and gaps (`crown`: how high each of its corners still stands). Inside it is silver, in a
 * metal's paint: that stays cold and pale where the level's fire map turns every other paint to coal, and bare wood would catch the evening sun there like a flame. */
function stub(z: Zone, name: string, axis: Axis, crown: readonly number[], seed: number): void {
  const n = crown.length, ring = (y: (k: number) => number, out: number): V[] => crown.map((_, k) => onPile(axis, y(k), k * 360 / n, out)), rim = ring(k => crown[k], .02), low = onAxis(axis, 1);
  rough(z, name, 'pile', lathe([[onAxis(axis, 1.3).r, 1.3, onAxis(axis, 1.3).x, onAxis(axis, 1.3).z], [low.r, .2, onAxis(axis, .2).x, onAxis(axis, .2).z]], 6));
  rough(z, `${name}, burnt`, 'char', skin([rim, ring(() => 1.55, .1), ring(k => .95 + odd(seed + k) * .35, .06)], { ends: 'none' }));
  rough(z, `${name}, inside`, 'chrome', skin([rim, rim.map((): V => [low.x, 1.05, low.z])], { ends: 'none', way: [0, 1, 0] }));
}
const STUB_AXIS: Axis = [[3.5, .44, .62, .05], [1.6, .5, .22, 0], [.7, .4, .06, 0], [-3, .54, 0, 0]];
/** A burnt stump that stands 3.5 m out of the sea, hollow, with a crown of splinters, 2.3 m across with the beam that hangs on it: y 0 is the waterline, 3 m of it go down below that. It stops whoever swims into it. */
export const PILE_STUB: Prop = z => {
  stub(z, 'Stump', STUB_AXIS, [2.4, 1.5, 1.8, 1.55, 2.2, 2, 3.5, 2.9], 5); crust(z, 'Stump', STUB_AXIS, .55, -3, 5, 2);
  // (a beam was bolted to it)
  rough(z, 'Stump, beam', 'char-pale', beam([-.75, 1.05, .52], [1.5, 1.75, .56], .2, .4, { tip: .7, gnawed: true })); rough(z, 'Stump, bolt', 'rust', spike([.2, 1.36, .6], [.22, 1.36, .84], .15));
  felt(z, 'Stump', [.8, 5.4, .8], [.1, -3, 0]);
};
const LEANING: Axis = [[3.5, .4, .12, .2], [1.6, .46, .04, .5], [.7, .42, .02, .72], [-3, .52, 0, 1.44]];
/** Three of them leaning on each other with a rope slung round them, 3.6 m across, 3.7 m out of the sea (y 0 is the waterline, 3 m go down below it). They stop whoever swims into them. */
export const PILE_CLUSTER: Prop = z => {
  again(z, [[0, 0, 0, 180], [0, 0, 0, 58, .84], [0, 0, 0, 301, 1.06]], one => { stub(one, 'Stumps', LEANING, [3.5, 2.7, 1.9, 2.1, 1.5, 1.8, 1.6, 2.6], 2); crust(one, 'Stumps', LEANING, .4, -3, 2, 2); });
  again(z, [[0, 1.2, 0, 180, 1.08], [.03, 1.38, 0, 185, 1.04], [0, 1.55, .02, 176]], one => rough(one, 'Rope loop', 'loose',
    moved(lathe([[1, -.09], [1.1, 0], [1, .09]], 9, { loop: true, turn: 90, rough: (_, k) => [k % 3 ? -.03 : .14, 0] }), [3, 0, 4])));
  rough(z, 'Rope end', 'loose', pipe([[.95, 1.4, .1], [1.2, .8, .3], [1.1, -.3, .4]], .08, 3)); felt(z, 'Stumps', [1.7, 5, 1.7], [0, -3, 0]);
};
/** A cross of two beams between two piles that stand 6 m apart (at x -3 and 3), from y -.8 to y -8.3. Nothing of it is felt. */
export const BRACE: Prop = z => {
  rough(z, 'Brace', 'timber-dark', beam([-3.6, -.8, .5], [3.45, -7.9, .52], .18, .42)); rough(z, 'Brace behind', 'timber', beam([3.5, -1.1, -.5], [-3.7, -8.3, -.52], .18, .4));
  rough(z, 'Bolts', 'rust', ...([[-3, -1.42, 1], [3, -7.45, 1], [3, -1.6, -1], [-3, -7.6, -1]] as const).map(([x, y, s]) => spike([x, y, s * .58], [x, y, s * .8], .18)));
};

// ---- THE RUIN: timber, plaster, iron --------------------------------------------------------------------------------------

/** Charred timbers: black, silver on top. */
const charred = (z: Zone, name: string, ...list: readonly Surface[]): void => { const [top, rest] = washed(all(...list)); rough(z, name, 'ash', top); rough(z, name, 'char', rest); };
/** A burnt roof truss, 13.4 x .4 x 3.9 m (its purlins stick out to 1.4 m), upon a wall whose top is at y 0: whole to the west, burnt through to the east. Only its foot is felt. */
export const TRUSS: Prop = z => {
  rough(z, 'Truss', 'char-pale', beam([-6.4, .18, 0], [2, .15, 0], .36, .36, { tip: 1.3, gnawed: true }), beam([6.4, .18, 0], [3.6, .2, 0], .36, .36, { tip: 1 }));
  charred(z, 'Truss, rafters', beam([-6.65, .16, 0], [.5, 3.68, 0], .3, .42), beam([-.5, 3.66, 0], [2.1, 2.3, 0], .4, .36, { tip: 1, gnawed: true }), beam([6.6, .18, 0], [2.8, 2.2, 0], .3, .4, { tip: 1.2 }));
  rough(z, 'Truss, posts', 'timber-pale', beam([.05, .3, 0], [0, 3.3, 0], .3, .26, { ends: 'none' }), beam([-.1, .45, 0], [-3.05, 1.85, 0], .22, .28, { ends: 'none' }),
    beam([.15, .4, 0], [1.75, 1.5, 0], .22, .28, { tip: .7, ends: 'none' }));
  again(z, [.17, .47, .78].map((t, i) => [lerp(-6.81, .34, t), lerp(.48, 4, t), [0, .12, -.05][i], 180]), one => rough(one, 'Purlins', 'ash', beam([0, 0, .62], [0, 0, -.62], .3, .3, { roll: 26 })));
  rough(z, 'Truss, plates', 'rust', ...[0, 180].map(a => moved(patch([[-.62, -.36], [.62, -.36], [.5, -.02], [.12, .26], [-.12, .26], [-.5, -.02]], .26), [0, a, 0], [0, 3.24, 0]))); felt(z, 'Truss', [12.6, .36, .36]);
};
/** What is left of a wall, 5.7 x .6 x 4.6 m: its sill, six charred studs, a brace, a few of its green boards. It stops a board all along, but no higher than it still stands: over its burnt end one can fly.
 * It has no edge to grind. */
export const STUD_WALL: Prop = z => {
  again(z, [[-2.4, .2, 0, 180], [-.58, .2, 0, 183]], one => rough(one, 'Studs', 'char', beam([0, 0, 0], [-.02, 4.12, 0], .24, .28, { ends: 'none' })));
  rough(z, 'Studs, burnt', 'char', beam([1.3, .2, 0], [1.22, 2.1, 0], .24, .28, { tip: .9 }), beam([2.45, .2, 0], [2.62, 3.2, 0], .24, .28, { tip: 1, gnawed: true }));
  rough(z, 'Studs, silver', 'ash', beam([-1.5, .2, 0], [-1.46, 4.3, 0], .24, .26, { ends: 'none' }), beam([.4, .2, 0], [.5, 3.8, 0], .24, .26, { tip: 1 }));
  rough(z, 'Sill', 'char-pale', beam([-2.75, .12, 0], [2.8, .12, 0], .36, .24, { lies: true }), beam([-2.75, 4.43, 0], [1.1, 4.2, 0], .36, .24, { tip: .9, gnawed: true }),
    beam([-.6, 3, 0], [.45, 3.02, 0], .3, .2, { ends: 'none' }));
  rough(z, 'Wall brace', 'char-pale', beam([-2.55, .35, -.21], [.62, 3.5, -.21], .12, .28)); const clad = slab([[0, 0], [2.4, 0], [2.95, .2], [2.45, .3], [2.66, .56], [0, .56]], .07);
  again(z, [[-2.8, .28, .25, 180], [-2.83, .8, .29, 180, .74], [-2.75, 1.19, .24, 180, .52], [2.83, .3, .19, 0, .55]], one => seen(one, 'Cladding', 'timber-green', moved(clad, [-3, 0, 0])));
  seen(z, 'Cladding, loose', 'timber-green', moved(clad, [-4, 0, -17], [-2.55, 3.6, .24], .65)); felt(z, 'Stud wall', [3.4, 4.3, .4], [-1.05, 0, 0]); felt(z, 'Stud wall', [2.1, 1.8, .4], [1.7, 0, 0]);
};
/** A heap of charred beams that lean on each other, iron straps still about them, 4.8 x 3.9 x 2.1 m. It stops a board. */
export const BEAMS: Prop = z => {
  // (one beam that lies and one that leans, each of them there again and again, turned round)
  again(z, [[0, 0, .3, 172], [-.3, 0, -.8, 24, .94]], one => charred(one, 'Beams, lower', beam([-2.4, .24, .6], [2.4, .24, .5], .48, .48, { tip: 1.2, gnawed: true, lies: true })));
  const a: V = [-2.1, .16, .16], b: V = [1.75, 2, .12];
  again(z, [[0, 0, 0, 196], [.1, 0, .1, 318, .9], [0, .1, 0, 75, .82]], one => {
    charred(one, 'Beams', beam(a, b, .44, .44, { tip: 1.3, gnawed: true })); rough(one, 'Beams, strap', 'rust', beam(mix(a, b, .27), mix(a, b, .35), .52, .52));
  });
  felt(z, 'Beams', [3, .9, 2.2]);
};
/** A board so long and so wide, .13 m thick, along x from the origin, its broad face up: its far end is broken off in splinters. (`lies`: nobody looks at it from below.) */
const broken = (long: number, wide: number, lies = false): Surface => {
  const w = wide / 2, outline: Flat[] = [[0, -w], [long - .5, -w], [long - .1, -w * .5], [long - .45, 0], [long, w * .55], [long - .35, w], [0, w]], flat = moved(slab(outline, .13), [-90, 0, 0]);
  return lies ? some(flat, flat.indices.filter((_, i) => looks(flat, i - i % 3)[1] > -.001)) : flat;
};
/** A heap of old broken boards that lean on each other, 4 x 3.3 x 1.6 m. It stops a board. */
export const BOARDS: Prop = z => {
  again(z, [[0, .13, .5, 170], [.2, .26, -.5, 12, .92], [-.4, .39, 0, 105, .8]], one => rough(one, 'Boards, lower', 'loose-dark', moved(broken(3.6, .6, true), [0, 0, 0], [-1.8, 0, 0])));
  const leans = (tilt: number, long: number, wide: number, foot: V): Surface => moved(broken(long, wide), [0, 0, tilt], foot);
  again(z, [[0, 0, 0, 200], [0, 0, 0, 322, .9], [.1, 0, 0, 80, .8]], one => rough(one, 'Boards', 'loose', leans(24, 3.7, .56, [-2.05, .12, .2])));
  again(z, [[0, 0, 0, 250], [0, 0, .1, 20, .9]], one => rough(one, 'Boards, green', 'loose-green', leans(31, 2.7, .5, [-1.6, .12, -.3]))); felt(z, 'Boards', [2.6, .6, 2.2]);
};
/** A heap of broken plaster and lath with a starfish off some canopy in it, 3.6 x 3.4 x 1.5 m. It stops a board. */
export const PLASTER: Prop = z => {
  rough(z, 'Rubble', 'concrete-dark', lathe([[1.7, 0], [1.05, .42], [0, .64]], 8, { rough: (j, k) => [odd(k * 3 + j) * .24, j ? odd(k + j * 7) * .08 : 0] }));
  const five = [[-.5, -.3], [.35, -.38], [.6, .1], [.1, .42], [-.45, .3]] as const,
    chunk = (times: number, turn: V, at: V, back = false): Surface => moved(all(patch(five), skin([0, -.15].map(q => five.map(([x, y]) => [x, y, q] as V)), { hard: true, ends: 'none' }),
    ...(back ? [moved(patch(five.map(([x, y]) => [-x, y] as const)), [0, 180, 0], [0, 0, -.15])] : [])), turn, at, times);
  rough(z, 'Plaster', 'plaster', chunk(1.35, [-62, 14, 8], [-1, .52, .85], true), chunk(1.1, [-72, -40, 0], [1.25, .4, .7], true));
  rough(z, 'Plaster, painted', 'plaster-green', chunk(1.3, [-24, -30, 40], [-.85, .85, -.3], true), chunk(.85, [-70, 50, 0], [.55, .28, 1.4]));
  rough(z, 'Starfish', 'rose', moved(skin([[-.02, 0], [-.02, 1], [.13, 1], [.36, 0]].map(([h, k]) => count(10,
    i => { const a = (i * 36 + 54) * RAD, r = .98 * k * (i === 1 ? .58 : i % 2 ? 1 : .42); return [Math.cos(a) * r, Math.sin(a) * r, h - (i % 2 ? 0 : .06)] as V; })), { ends: 'none' }), [-34, 12, 14], [.35, .8, .5]));
  rough(z, 'Lath', 'lath', ...([[[-.2, .3, .2], [-1.5, 1.35, -.6]], [[.2, .3, -.3], [1.35, 1.3, -.9]], [[-.5, .3, -.5], [-.1, 1.5, -1]]] as const).map(([a, b]) => pole(a, b, .065, .05, 3)));
  felt(z, 'Plaster', [2.4, .6, 2]);
};
/** A heap of bent iron, 3.6 x 2.5 x 2.3 m, with a wheel and a chair in it. It stops a board. */
export const IRON: Prop = z => {
  rough(z, 'Iron', 'rust-dark', pipe([[-1.8, .1, .9], [-.6, .16, .5], [.3, .7, .2], [1.5, .3, .3]], .12, 4, { ends: 'both' }),
    pipe([[1.7, .1, 1.1], [.9, .15, .1], [-.2, .35, -.7], [-1.3, 1.25, -.8]], .12, 4, { ends: 'both' }));
  rough(z, 'Iron, red', 'rust', pipe([[-1.6, .09, -.9], [0, .12, -.7], [.5, .5, -.5], [.35, 1.6, -.7]], .1, 4, { ends: 'both' }), beam([-1.7, .13, .1], [1.6, .24, -.9], .28, .22, { lies: true }),
    beam([.1, .12, 1.35], [1.7, .5, .3], .22, .2));
  // (the wheel leans; the chair came to rest on top, as if for somebody)
  const round = (r: number, a: number, y = 0): V => [Math.cos(a * RAD) * r, y, Math.sin(a * RAD) * r];
  const rim = skin(count(10, k => ([[.74, .08], [.93, 0], [.74, -.08]] as const).map(([r, y]) => round(r, k * 36, y))), { loop: true });
  rough(z, 'Wheel', 'wheel-red', moved(all(rim, ...[10, 70, 130].map(a => pole(round(-.74, a), round(.74, a), .055, .055, 3)), lathe([[.17, -.12], [.15, .12]], 6, { ends: 'last' })), [66, -24, 0], [-.6, .8, .3]));
  const legs = LEGS.map(([a, b]) => pole([a * .26, -.05, b * .26], [a * .36, -.8, b * .36], .055, .045, 3));
  const back = pipe([[-.36, -.02, -.24], [-.43, .6, -.38], [-.2, .9, -.44], [.2, .9, -.44], [.43, .6, -.38], [.36, -.02, -.24]], .055, 3);
  rough(z, 'Iron chair', 'wheel-green', moved(all(lathe([[.4, -.1], [.42, 0]], 6, { ends: 'both' }), ...legs, back), [10, 24, -13], [1, 1.24, .1]));
  felt(z, 'Iron', [2.6, .8, 1.8]);
};
/** The broken end of a deck: boards that stick out .4 to 2 m to the south from z 0 over nothing, 4 m along, their tops at y 0. Only seen. */
const splinters = (name: string, [one, two, tips, under]: readonly [string, string, string, string]): Prop => z => {
  const boards = [[-1.98, -1.36, .7, 1.2, .95, 0], [-1.3, -1, .62, .4, .5, 0], [-.93, -.3, 1.95, 1.4, 1.55, 5], [-.24, .06, .6, .95, .75, 0], [.12, .74, 1.05, 1.5, 1.1, -2], [.8, 1.42, .5, .36, .6, 0],
    [1.49, 1.98, 1.35, 1.2, 1.75, 6]] as const;
  boards.forEach(([x0, x1, left, middle, right, sag], i) => {
    // (its end is broken to a point, or to two; what shows of the break is as long as the shorter side allows)
    const xm = lerp(x0, x1, .45 + odd(i) * .15), from = Math.max(.1, Math.min(left, middle, right) - .34), skew = odd(i * 3) * .12, at = (x: number, q: number): V => [x, -q * Math.tan(sag * RAD), q];
    const rim = [at(x0, -.03), at(x0, left), at(xm, middle), at(x1, right), at(x1, -.03)], low = rim.map(p => add(p, [0, -.16, 0])), a = at(x0, from + skew), b = at(x1, from - skew);
    rough(z, name, i === 2 || i === 5 ? two : one, quad(at(x0, 0), at(x1, 0), b, a, [0, 1, 0])); rough(z, name, tips, panel([[a, mix(a, b, .5), b], [rim[1], rim[2], rim[3]]], [0, 1, 0]));
    rough(z, name, under, panel([rim, low], [0, 0, 1]), panel([[low[0], low[0], low[4]], [low[1], low[2], low[3]]], [0, -1, 0]));
  });
};
/** ... burnt, 4 x 2 m: charred ends. Nothing of it is felt. */
export const SPLINTERS: Prop = splinters('Splinters', ['char-pale', 'ash', 'char', 'char']);
/** ... and only broken, 4 x 2 m: pale wood where they snapped. Nothing of it is felt. */
export const SPLINTERS_PALE: Prop = splinters('Pale splinters', ['timber', 'timber-pale', 'loose-pale', 'timber-dark']);

// ---- THE RUIN: what grows, what was washed up, and the gulls ----------------------------------------------------------------

/** A thick tuft of dry grass with two blue thistles in it, 1.6 x 1.4 x 1.5 m, to stand in a crack; it came up since the fire. One rides through it. */
export const WEEDS: Prop = z => {
  // (a blade: which way it leans, how far, how high, how broad; the long ones hang over)
  const blade = (a: number, out: number, high: number, wide: number, over = 0): Surface => {
    const c = Math.cos(a * RAD), s = Math.sin(a * RAD), at = (t: number, y: number): V => [c * (.07 + out * t), y, s * (.07 + out * t)];
    return over ? pipe([at(0, -.05), at(.5, high), at(1, high - over)], [wide * .8, wide, 0], 3) : spike(at(0, -.05), at(1, high), wide, 3);
  };
  seen(z, 'Grass', 'new', blade(20, .75, .8, .1, .2), blade(95, .6, .75, .1, .25), blade(160, .8, .7, .1, .3), blade(60, .25, 1.05, .1), blade(195, .25, 1.2, .1));
  seen(z, 'Grass behind', 'loose-dark', blade(250, .7, .8, .1, .2), blade(320, .7, .75, .1, .3), blade(285, .3, 1.1, .1), blade(350, .4, .9, .1));
  // (its flower: a star of five points, blue from whichever side one sees it)
  const star = (r: number, k: number, y: number): V[] => count(10, i => { const a = i * 36 * RAD, w = k * (i % 2 ? r : r * .42); return [Math.cos(a) * w, y * r + (k && i % 2 ? .06 : 0), Math.sin(a) * w]; });
  const bloom = (at: V, turn: V, r: number): Surface => moved(skin([star(r, 0, -.24), star(r, 1, 0), star(r, 0, .6)], { ends: 'none' }), turn, at);
  seen(z, 'Thistle', 'loose-green', spike([-.05, -.05, .05], [-.28, 1.3, .16], .06, 3), spike([.05, -.05, -.05], [.3, 1.12, -.1], .055, 3));
  seen(z, 'Thistle', 'tarp', bloom([-.28, 1.27, .17], [38, -14, 0], .27), bloom([.3, 1.08, -.1], [10, 40, -30], .21));
};
/** Rags of kelp over an edge at y 0 that runs east and west at z 0: .35 m of them lie on top, up to 1.9 m hang down to the south, 1.6 m wide. Only seen. */
export const KELP: Prop = z => {
  // (south, up, how wide it is there, how far aside; every other rag swells where its neighbours are thin)
  const line = [[-.34, .035, .4, 0], [.03, .05, .9, 0], [.07, -.24, .55, .4], [.06, -.5, 1.2, .9], [.08, -.75, .6, .2], [.05, -1, 0, -.6]] as const, other = [.4, .9, 1.15, .5, .95, 0];
  const rag = (x: number, w: number, long: number, sway: number, out: number, swells = line.map(l => l[2]) as readonly number[]): Surface =>
    panel(line.map(([q, y, , s], i) => [-1, 1].map((e): V => [x + s * sway + e * w * swells[i] / 2, y < -.1 ? y * long : y, q + (i ? out : 0)])), [0, .3, 1], true);
  small(z, 'Kelp', 'kelp', rag(-.45, .42, 1.9, .16, 0), rag(.5, .34, 1.2, -.2, .03, other)); small(z, 'Kelp, pale', 'weed', rag(.06, .36, 1.5, -.14, .06, other), rag(.74, .22, .8, .1, 0));
};
/** Three sea rocks, 3.8 x 3.1 x 1.9 m, the big one with a wig of weed. They stop whoever comes against them. */
export const ROCKS: Prop = z => {
  const rock = (x: number, q: number, w: number, d: number, h: number, seed: number): Surface =>
    moved(lathe([[1, -.3], [.96, .36 * h], [.66, .86 * h], [.34, h]], 6, { ends: 'last', cut: true, turn: seed * 31, rough: (j, k) => [odd(seed + k * 2.3 + j * 5) * .17, j ? odd(seed * 3 + k + j) * .1 * h : 0] }),
    [0, 0, 0], [x, 0, q], [w, 1, d]);
  seen(z, 'Rock', 'rock', rock(-.65, -.2, 1.25, 1.05, 1.65, 1), rock(-.75, 1.25, .6, .5, .5, 9)); seen(z, 'Rock, low', 'rock-dark', rock(1.05, .35, .95, .85, .95, 4));
  seen(z, 'Rock', 'kelp', lathe([[1.12, 1.3, -.66, -.2], [.82, 1.72, -.68, -.2], [0, 1.94, -.66, -.2]], 7, { rough: (j, k) => [odd(k * 3 + j) * .1, j ? 0 : k % 2 ? -.42 : .1] }));
  felt(z, 'Rock', [2, 1.4, 1.6], [-.65, 0, -.2]); felt(z, 'Rock', [1.5, .8, 1.3], [1.05, 0, .35]);
};
const TRUNK: readonly V[] = [[-2.45, .5, .1], [-1.8, .42, .05], [-.8, .46, -.05], [.3, .38, 0], [1.4, .3, .06], [2.75, .5, -.1]], GIRTH = [.45, .4, .33, .29, .22, .07];
/** A bleached trunk that the sea brought, 5.8 m long and .95 m high at its root, its two arms flung out (2.4 m deep, 2 m high): its back is ground on from end to end. It stops a board. */
export const DRIFTWOOD: Prop = z => {
  seen(z, 'Driftwood', 'bone-dark', pipe(TRUNK, GIRTH, 6, { ends: 'first' }), pipe([[-.7, .5, -.2], [-.85, .95, -.75], [-.5, 1.55, -.95], [-.75, 2.05, -1.15]], [.18, .14, .11, 0], 4),
    spike([-.52, 1.5, -.95], [.08, 1.9, -.8], .09), pipe([[1, .3, .05], [1.35, .45, .6], [1.95, .22, .9], [2.25, .02, 1.25]], [.15, .12, .09, 0], 4),
    ...([[0, 1, .3], [.55, .5, .75], [.15, -.2, .8], [-.5, .75, -.5], [-.2, -.05, -.85]] as const).map(([out, y, q]) => spike([-2.35, .5 + y * .2, .1 + q * .25],
    [-2.75 - Math.abs(out) * .5, Math.max(.02, .5 + y * .75), .1 + q * .95], .17)));
  seen(z, 'Knot', 'dark', moved(lid(.17, 6, 0), [75, 0, 0], [-1.3, .52, .375], [1.3, 1, .8])); edge(z, 'Driftwood', ...TRUNK.map(([x, y, q], i): Point => [x, y + GIRTH[i] * .97, q]));
  felt(z, 'Driftwood', [4.8, .5, .4], [-.1, 0, 0]);
};

interface Bird {
  /** The middle of its head; which way it looks: degrees round to the east from south, and up. */ head: V; turn: number; up: number; /** How far its bill is open, in degrees. */ gape?: number;
}
function face(z: Zone, name: string, { head, turn, up, gape = 0 }: Bird): void {
  const set = (s: Surface): Surface => moved(s, [-up, turn, 0], head), eye = [[-.04, .03], [.045, -.005], [.035, -.035], [0, -.05], [-.035, -.03]] as const;
  const bill = (way: number, open: number): Surface => moved(skin([[.05, .055, .07], [.045, .05, .19], [0, 0, .27]].map(([w, h, q], i) =>
    ([[-1, 0], [1, 0], [.6, 1], [-.6, 1]] as const).map(([a, b]) => [a * w, way * b * h - (i === 2 && way > 0 ? .035 : 0), q] as V)), { ends: 'none' }), [-open, 0, 0]);
  small(z, `${name}, bill`, 'rail', set(bill(1, gape * .4)), set(bill(-1, -gape * .8)));
  if (gape) small(z, `${name}, throat`, 'door-red', set(panel([[[0, -.005, .06], [0, -.005, .06]], [[0, .05, .17], [0, -.09, .13]]], [1, 0, 0], true)));
  small(z, `${name}, black`, 'night', ...[1, -1].map(s => set(moved(patch(eye.map(([x, y]) => [x * s, y] as const)), [-8, s * 48, 0], [s * .088, .035, .078]))));
}
/** A gull on its legs: its body from the tail to the neck, its wings (folded, or half open with their elbows up), black at the tips; then its head. */
function gull(z: Zone, name: string, neck: readonly (readonly [V, number])[], bird: Bird, open = false): void {
  const line: readonly (readonly [V, number])[] = [[[0, .37, -.4], .05], [[0, .35, -.26], .17], [[0, .32, -.04], .27], ...neck];
  small(z, name, 'sheet', pipe(line.map(p => p[0]), line.map(p => p[1]), 6), panel([[[-.05, .4, -.34], [.05, .4, -.34]], [[-.12, .36, -.6], [.12, .36, -.6]]], [0, 1, 0], true));
  // (the edge of a wing that is folded over its back; and one held up: from the shoulder over the elbow to the hand)
  const rim = [[0, .62, .02], [.18, .47, .15], [.26, .33, .07], [.27, .2, -.14], [.17, .25, -.37], [.05, .35, -.58], [0, .52, -.32], [0, .63, -.12]] as const;
  const arch = [[[.1, .56, .13], [.08, .5, -.34]], [[.4, .86, .06], [.34, .66, -.42]], [[.62, .6, .12], [.6, .26, -.4]]] as const, side = (s: number, list: readonly V[]): V[] => list.map(([x, y, q]) => [x * s, y, q]);
  small(z, `${name}, wings`, 'shutter', ...[1, -1].map(s => open ? panel(arch.map(r => side(s, r)), [0, 1, 0], true) : skin([side(s, rim), rim.map(() => [.36 * s, .45, -.1] as V)], { ends: 'none' })));
  small(z, `${name}, black`, 'night',
    ...[1, -1].map(s => open ? panel([side(s, arch[2]), side(s, [[.68, .02, -.3], [.68, .02, -.3]])], [s, 0, 0], true) : spike([.07 * s, .4, -.38], [-.03 * s, .37, -.72], .06, 3)));
  small(z, `${name}, bill`, 'rail', ...[1, -1].flatMap(s => [pole([.1 * s, .13, 0], [.11 * s, .03, .02], .024, .022, 3),
    skin([([[.11, -.05], [.02, .13], [.21, .12]] as const).map(([x, q]) => [x * s, 0, q] as V), [0, 1, 2].map(() => [.11 * s, .06, 0] as V)], { ends: 'none' })]));
  face(z, name, bird);
}
/** A fat gull that has seen better piers, .75 x 1.15 x .75 m. It has no body: one rides through it. */
export const GULL: Prop = z => gull(z, 'Gull', [[[0, .38, .13], .21], [[0, .53, .16], .13], [[0, .65, .165], .13], [[0, .75, .155], 0]], { head: [0, .645, .165], turn: 0, up: -4 });
/** Another that will not have it: its neck out to its left, its bill open, its wings half up; 1.4 x 1 x .85 m. It has no body. */
export const GULL_CROSS: Prop = z => gull(z, 'Cross gull', [[[0, .35, .15], .21], [[.07, .47, .25], .125], [[.18, .61, .28], .105], [[.25, .72, .28], .13], [[.25, .82, .26], 0]],
  { head: [.26, .72, .28], turn: 74, up: 8, gape: 52 }, true);
/** One on the wing, about y 0, 2.8 m from tip to tip and 1.4 m long. It has no body. */
export const GULL_FLYING: Prop = z => {
  const name = 'Flying gull', span = [[[.1, .08, .2], [.1, .06, -.16]], [[.66, .34, .26], [.64, .3, -.1]], [[1.08, .24, .08], [.98, .22, -.15]], [[1.42, .1, -.3], [1.42, .1, -.3]]] as const;
  const wing = (s: number, up: number, from: number, to: number): Surface => panel(span.slice(from, to + 1).map(r => r.map(([x, y, q]): V => [x * s, y, q])), [0, up, 0]);
  small(z, name, 'sheet', pipe([[0, .02, -.5], [0, .01, -.28], [0, 0, 0], [0, .05, .25], [0, .09, .38], [0, .1, .5]], [.04, .13, .2, .14, .12, 0], 6),
    panel([[[-.06, .03, -.42], [.06, .03, -.42]], [[-.17, .05, -.72], [.17, .05, -.72]]], [0, 1, 0], true));
  small(z, `${name}, wings`, 'shutter', wing(1, 1, 0, 2), wing(-1, 1, 0, 2)); small(z, `${name}, wings below`, 'sheet', wing(1, -1, 0, 2), wing(-1, -1, 0, 2));
  small(z, `${name}, black`, 'night', ...[1, -1].flatMap(s => [wing(s, 1, 2, 3), wing(s, -1, 2, 3)])); face(z, name, { head: [0, .1, .37], turn: 0, up: -6 });
};
/** A gull's nest of straw, sticks and one of somebody's socks, 2.3 x 2.4 x .6 m, two eggs in it. One rides over it. */
export const NEST: Prop = z => {
  seen(z, 'Nest', 'loose-dark', lathe([[.82, 0], [.74, .36], [.5, .42], [.4, .16]], 7, { rough: (j, k) => [odd(k + j * 3) * .05, j ? odd(k * 3 + j) * .05 : 0] })); seen(z, 'Nest', 'dark', lid(.44, 7, .17));
  // (what sticks out of it goes round, one like the other)
  const stick = (r: number, y: number, a: number, long: number, up: number): Surface => {
    const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return spike([c * r, y, s * r], [c * (r + .25) - s * long, y + up, s * (r + .25) + c * long], .07, 3);
  };
  again(z, count(5, i => [0, 0, 0, i * 72] as const), one => {
    seen(one, 'Sticks', 'timber-dark', stick(.6, .3, 10, .75, .3), stick(.78, .1, 40, .65, -.02)); seen(one, 'Straw', 'loose', stick(.52, .42, 0, .6, .12), stick(.7, .24, 30, .7, .1), stick(.74, .14, 60, .6, .2));
  });
  again(z, [[-.17, .14, -.02, 180], [.17, .14, -.1, 60, .92]], one => seen(one, 'Egg', 'sheet', moved(lathe([[.12, 0], [.18, .14], [.12, .32], [0, .42]], 6), [0, 0, 10])));
  // (the sock hangs over the rim: its bands by turns)
  const sock: readonly (readonly [V, number])[] = [[[.02, .36, .26], .1], [[.16, .5, .5], .12], [[.26, .44, .74], .12], [[.34, .2, .9], .13], [[.44, .12, 1.04], .13], [[.76, .09, 1.14], .06]];
  const band = (i: number, k: number, ends: Skin['ends']): Surface => { const part = sock.slice(i, i + k); return pipe(part.map(p => p[0]), part.map(p => p[1]), 5, { ends }); };
  seen(z, 'Sock', 'spray-red', band(0, 2, 'first'), band(2, 2, 'none'), band(4, 2, 'last')); seen(z, 'Sock', 'sheet', band(1, 2, 'none'), band(3, 2, 'none'));
};
/** A crab that means it, its claws up, 1.5 x 1 x 1.05 m. It has no body: one rides through it. */
export const CRAB: Prop = z => {
  seen(z, 'Crab', 'spray-red', moved(lathe([[.24, .14], [.42, .27], [.31, .42], [0, .5]], 8, { ends: 'first', turn: 22, rough: (j, k) => [j === 1 && k % 2 ? .04 : 0, 0] }), [0, 0, 0], [0, 0, 0], [1, 1, .74]),
    ...[1, -1].flatMap(s => [-.17, 0, .15].map((q, i) => pipe([[.3 * s, .26, q], [(.58 + .04 * i) * s, .44 - .03 * i, q * 1.8 - .03], [(.74 - .02 * i) * s, 0, q * 2.6 - .02]], [.05, .045, 0], 3))));
  // (its left claw is the big one: an arm, a hand that ends in a point, and the finger against it)
  seen(z, 'Claws', 'spray-red', ...([[1, 1, .56], [-1, .74, .5]] as const).flatMap(([s, k, y]) => {
    const at = (x: number, up: number): V => [s * (.5 + x * k), y + up * k, .4], arm = pipe([[.27 * s, .28, .2], [.5 * s, .36, .36], at(0, 0)], [.06, .06, .05], 4);
    return [arm, pipe([at(0, -.04), at(-.02, .1), at(-.08, .27), at(.06, .5)], [.05, .16, .15, 0], 5), pipe([at(.09, .1), at(.2, .24), at(.15, .43)], [.08, .08, 0], 4)];
  }));
  again(z, [[.14, .6, .2, 180], [-.14, .6, .2, 180]], one => seen(one, 'Crab eyes', 'sheet', lathe([[0, -.1], [.1, -.03], [.085, .06], [0, .11]], 6)));
  seen(z, 'Crab', 'rail', ...[1, -1].map(s => pole([.11 * s, .38, .16], [.14 * s, .54, .2], .035, .03, 3)));
  seen(z, 'Crab, black', 'night', ...[1, -1].map(s => patch([[-.05 * s, .035], [.05 * s, -.005], [.04 * s, -.055], [-.03 * s, -.055]].map(([x, y]) => [.135 * s + x, .61 + y] as const), .305)),
    patch([[-.09, .215], [0, .24], [.09, .215], [0, .275]], .322));
};
/** Three crab pots in a heap, their red and white float on top, 1.7 x 2.9 x 1.75 m. They stop a board. */
export const CRAB_POTS: Prop = z => {
  const arch = ([[.46, 0], [.45, .32], [.27, .62], [-.27, .62], [-.45, .32], [-.46, 0]] as const), at = (x: number, k = 1): V[] => arch.map(([q, y]) => [x, y * k, q * k]);
  again(z, [[0, 0, .52, 180], [.1, 0, -.52, 184], [-.05, .6, .04, 197]], one => {
    seen(one, 'Pot', 'net', skin([at(-.6, .9), at(.6, .9)]));
    seen(one, 'Pot, slats', 'loose-dark', ...count(5, i => {
      const [, y0, q0] = mix(at(0)[i], at(0)[i + 1], .28), [, y1, q1] = mix(at(0)[i], at(0)[i + 1], .72); return quad([-.62, y0, q0], [.62, y0, q0], [.62, y1, q1], [-.62, y1, q1], [0, y0 + y1 - .5, q0 + q1]);
    }));
    seen(one, 'Pot, hoops', 'timber', ...[1, -1].flatMap(s => [panel([at(.68 * s, 1.04), at(.68 * s, .82)], [s, 0, 0]), panel([at(.68 * s, 1.04), at(.52 * s, 1.04)], [0, 1, 0]),
      quad([s * .63, .08, -.42], [s * .63, .2, -.42], [s * .63, .56, .34], [s * .63, .44, .4], [s, 0, 0])]));
  });
  const set = (s: Surface): Surface => moved(s, [8, 24, 78], [.05, 1.5, .1], 1.25); seen(z, 'Float', 'spray-red', set(lathe([[0, -.34], [.19, -.18], [.21, .02]], 6)));
  seen(z, 'Float', 'sheet', set(lathe([[.21, .02], [.16, .22], [.05, .38], [0, .4]], 6)));
  seen(z, 'Pot rope', 'loose', pipe([[-.4, 1.4, .3], [-.5, 1.12, .52], [-.35, .55, 1.04], [-.1, .05, 1.3], [.55, .04, 1.5], [.1, .04, 1.75], [-.6, .04, 1.4]], .055, 3)); felt(z, 'Pots', [1.4, 1.1, 1.7]);
};
/** A fishing net hung out on two crooked poles, 4.4 x 1.1 x 3 m, one of its corners slipped down, corks along its top and a rubber boot in it. One rides through it. */
export const NET: Prop = z => {
  const top = (u: number): number => 2.7 - .85 * u - 1.7 * u * (1 - u), low = (u: number): number => .75 - .7 * u - 1.1 * u * (1 - u),
    at = (u: number, v: number): V => [lerp(-2, 2, u), Math.max(.03, lerp(top(u), low(u), v)), Math.sin(Math.PI * u) * (.15 + .75 * v)];
  seen(z, 'Net poles', 'timber-pale', pipe([[-1.9, 0, 0], [-2.05, 3, -.1]], [.11, .08], 5, { ends: 'last' }), pipe([[1.85, 0, 0], [2.2, 2.25, .1]], [.11, .08], 5, { ends: 'last' }));
  const strand = (from: number, way: number): Surface => {
    const [v0, v1] = way > 0 ? [Math.max(0, -from * 2), Math.min(1, (1 - from) * 2)] : [Math.max(0, (from - 1) * 2), Math.min(1, from * 2)];
    return pole(at(from + way * v0 / 2, v0), at(from + way * v1 / 2, v1), .03, .03, 3);
  };
  small(z, 'Net', 'net', ...count(8, i => strand(-.4 + i * .185, 1)), ...count(8, i => strand(.105 + i * .185, -1))); seen(z, 'Net ropes', 'loose', ...[0, 1].map(v => pipe(count(5, i => at(i / 4, v)), .05, 3)));
  again(z, count(5, i => [...at((i + .5) / 5, 0), 180] as const), one => seen(one, 'Corks', 'mustard', moved(lathe([[0, -.15], [.13, -.03], [.13, .05], [0, .15]], 5), [0, 0, 90])));
  const leg = [[.13, .56, 0], [.12, .2, 0], [.14, .1, .06], [.12, 0, .07]] as const, boot = (b: Surface): Surface => moved(b, [0, 60, -18], [.35, .5, .62]);
  seen(z, 'Boot', 'spray-red', boot(skin(leg.map(([r, y, q], i) => ngon(1, 5, 90).map(([x, k]) => [x * r, y, q + k * r * (i > 1 ? 2 : 1)] as V)), { ends: 'last' }))); seen(z, 'Boot', 'night', boot(lid(.13, 5, .57, 90)));
};
/** A channel buoy that broke its chain, 2 x 2 x 3.6 m, leaning, a bell in its cage. It stops whoever runs into it. */
export const BUOY: Prop = z => {
  const set = (...list: readonly Surface[]): Surface => moved(all(...list), [7, 0, -13], [.1, .16, 0]);
  seen(z, 'Channel buoy', 'red', set(lathe([[.98, .32], [.98, .74], [.6, 1.05], [0, 1.08]], 8, { turn: 22.5 }), lathe([[.44, 2.7], [.34, 2.84], [0, 3.14]], 6), lathe([[.17, 3.05], [.17, 3.4], [0, 3.56]], 6)));
  seen(z, 'Channel buoy, below', 'rust-dark', set(lathe([[.55, -.32], [1, .05], [1, .36]], 8, { turn: 22.5 })));
  seen(z, 'Bell cage', 'white-trim', set(...LEGS.map(([a, b]) => pole([a * .42, 1, b * .42], [a * .24, 2.76, b * .24], .065, .055)),
    pipe([[.33, 1.85, .33], [-.33, 1.85, .33], [-.33, 1.85, -.33], [.33, 1.85, -.33]], .045, 3, { loop: true })));
  seen(z, 'Bell', 'brass', set(lathe([[.32, 1.7], [.2, 2.12], [.09, 2.3], [0, 2.32]], 7)));
  // (its clapper, its inside, and the number on the float)
  seen(z, 'Bell', 'dark', set(lathe([[0, 1.48], [.1, 1.6], [0, 1.74]], 5), over(lid(.31, 7, 1.72)), patch([[-.26, .76], [.27, .76], [.27, .63], [.03, .32], [-.14, .32], [.09, .61], [-.26, .61]], .95)));
  felt(z, 'Buoy', [1.6, 1.1, 1.6], [.17, 0, .06]);
};

/** A rowing boat 5 m long by its stations from the stern to the bow: how far along, half its width, its depth from the edge of its sides to its keel, how much that edge rises there. */
const HULL: readonly (readonly [x: number, half: number, deep: number, rise: number])[] = [[-2.35, .64, .8, .1], [-1.2, .94, .94, .02], [.2, 1, .98, 0], [1.5, .72, 1.02, .12], [2.3, .3, .86, .3], [2.75, 0, .5, .5]];
/** A corner of its section: how far out from the keel, how far down from the edge of its side. */
const SECTION = [[1, 0], [.86, .56], [0, 1]] as const;
/** Its planks between two stations, keel up (`up` 1: the edge of its sides at y 0) or keel down (-1): its sides, its bottom, the band along its edge. At the station `torn` they are broken off. */
function hull(from: number, to: number, up: number, torn = -1): [sides: Surface, bottom: Surface, band: Surface] {
  const stations = count(to - from + 1, i => from + i), at = (i: number, k: number, s: number): V => {
    const [x, b, d, g] = HULL[i], [w, h] = SECTION[k]; return [x + (i === torn ? [.35, -.3, .1][k] * (from ? -1 : 1) + s * .12 : 0), up * (d * h - g), s * b * w];
  };
  const rows = (...line: readonly Flat[]): V[][] => stations.map(i => line.map(([k, s]) => at(i, k, s)));
  const band = (s: number): Surface => panel(rows([0, s]).map(([[x, y, q]]) => [[x, y, q + s * .04], [x, y + up * .15, q + s * .03]] as V[]), [0, 0, s]);
  return [all(panel(rows([0, 1], [1, 1]), [0, 0, 1]), panel(rows([0, -1], [1, -1]), [0, 0, -1])), panel(rows([1, 1], [2, 1], [1, -1]), [0, up, 0]), all(band(1), band(-1))];
}
/** Its stern board. */
const transom = (up: number): Surface => {
  const [x, b, d, g] = HULL[0], row = (half: number, deep: number): V[] => [1, -1].map(s => [x, up * (deep - g), s * half]); return panel([row(.04, d), row(b * SECTION[1][0], d * SECTION[1][1]), row(b, 0)], [-1, 0, 0]);
};
/** A rowing boat laid keel up on two trestles, 5.1 x 2.1 x 1.8 m, a hole in its bottom and a board over half of it: its keel is ground on. It stops a board. */
export const ROWBOAT: Prop = z => {
  const lift = (s: Surface): Surface => move(s, { at: [0, .68, 0] }), [sides, bottom, band] = hull(0, 5, 1).map(lift), keel = HULL.map(([x, , d, g]): V => [x, .66 + d - g, 0]);
  seen(z, 'Rowboat', 'white-trim', sides); seen(z, 'Rowboat, bottom', 'sky', bottom); seen(z, 'Rowboat', 'timber', band, lift(transom(1)));
  seen(z, 'Rowboat, inside', 'dark', panel([[-2.3, .6], [.2, .97], [2.6, 0]].map(([x, b]) => [1, -1].map(s => [x, .72, s * b] as V)), [0, -1, 0]));
  seen(z, 'Keel', 'timber-pale', skin(keel.map(([x, y]) => [[x, y - .03, .1], [x, y + .13, 0], [x, y - .03, -.1]] as V[]), { ends: 'none', without: 2 }));
  const on = (s: Surface): Surface => moved(s, [-52, 0, 0], [-.45, 1.45, .46]); // (on the slope of its bottom that looks south)
  seen(z, 'Rowboat, hole', 'night', on(patch([[-.1, -.34], [.4, -.4], [.62, -.02], [.35, .16], [.1, .06], [-.2, .22]], .035)));
  seen(z, 'Rowboat, patch', 'loose-pale', on(moved(patch([[-.55, -.15], [.42, -.13], [.45, .15], [-.52, .17]]), [0, 0, 14], [-.2, .02, .07])));
  again(z, [[-1.45, 0, 0, 180], [1.35, 0, 0, 176]], one => seen(one, 'Boat trestle', 'timber', beam([0, .6, -1], [0, .6, 1], .18, .16),
    ...LEGS.map(([a, b]) => pole([a * .34, 0, b * .85], [a * .04, .58, b * .72], .08, .07, 3))));
  edge(z, 'Keel', ...keel.slice(0, 4).map(([x, y]): Point => [x, y + .13, 0])); felt(z, 'Rowboat', [4, 1.4, 1], [-.2, 0, 0]);
};
/** One that broke in two on the sand, 6 x 2.2 x 2.4 m: its stern lies there as it came, its bow stands on end out of the ground (it goes .6 m into it). Both stop a board. */
export const ROWBOAT_WRECK: Prop = z => {
  const rib = (x: number, b: number, d: number): Surface =>
    panel(([...SECTION, [-.86, .56], [-1, 0]] as readonly Flat[]).map(([w, h]) => [-.09, .09].map((p): V => [x + p, .08 - (d - .06) * h, (b - .04) * w])), [0, 1, 0]);
  const seat = (x: number, y: number, half: number): Surface => beam([x, y, half], [x, y, -half], .35, .07, { ends: 'none' });
  const half = (from: number, to: number, turn: V, at: V, wood: readonly Surface[], bench: Surface): void => {
    const set = (...list: readonly Surface[]): Surface => moved(all(...list), turn, at), [sides, bottom, band] = hull(from, to, -1, 2);
    seen(z, 'Wreck', 'white-trim', set(sides)); seen(z, 'Wreck, bottom', 'red', set(bottom)); seen(z, 'Wreck, inside', 'loose-dark', set(over(sides), over(bottom)));
    seen(z, 'Wreck', 'timber', set(band, ...wood)); seen(z, 'Wreck, seats', 'loose', set(bench));
  };
  half(0, 2, [14, 8, -6], [-.9, .72, .1], [rib(-.35, .98, .96), transom(-1), over(transom(-1))], seat(-1.2, -.2, .86)); half(2, 5, [-24, 10, 46], [.7, .1, 0], [rib(1, .85, 1)], seat(1.75, -.14, .54));
  felt(z, 'Wreck', [4.1, .7, 1.4], [-1.25, 0, .2]); felt(z, 'Wreck', [1.7, 1.6, 1.3], [1.65, 0, -.1]);
};

// ---- THE SKATERS: what they rolled in -----------------------------------------------------------------------------------------

/** An oil drum about the origin: two hoops, a ragged foot of rust, a dent. */
function drum(z: Zone, name: string, paint: string, dent: number, set: (s: Surface) => Surface = s => s): void {
  const n = 8, hoop = (y: number, dented: boolean): Surface => lathe([[.52, y], [.52, y + .1]], n, { rough: (_, k) => [dented && k === dent ? -.12 : 0, 0] });
  seen(z, name, paint, set(all(lathe([[.48, .02], [.48, .98], [.48, 1.4]], n, { rough: (j, k) => [j === 1 && k === dent ? -.13 : 0, 0] }), lid(.48, n, 1.4))));
  seen(z, name, 'rust', set(all(hoop(.44, false), hoop(.9, true), lathe([[.5, 0], [.5, .16]], n, { rough: (j, k) => [0, j ? odd(dent + k * 3) * .12 : 0] }), lid(.4, n, 1.425))));
}
/** An oil drum in faded blue, 1 m across and 1.4 m high. It stops a board. */
export const DRUM: Prop = z => { drum(z, 'Drum', 'tarp', 1); felt(z, 'Drum', [.86, 1.4, .86]); };
/** Another, red, with a white band, as large. It stops a board. */
export const DRUM_RED: Prop = z => { drum(z, 'Red drum', 'spray-red', 3); seen(z, 'Red drum', 'sheet', lathe([[.5, .58], [.5, .86]], 8)); felt(z, 'Red drum', [.86, 1.4, .86]); };
/** One on its side, 1.4 x 1.4 x 1 m, lying east and west between two wedges, empty, its mouth to the east: ground on along its top. It stops a board. */
export const DRUM_LYING: Prop = z => {
  const n = 8, lay = (...list: readonly Surface[]): Surface => moved(all(...list), [0, 22.5, 90], [.7, .5, 0]), hoop = (y: number): Surface => lathe([[.54, y], [.54, y + .1]], n);
  seen(z, 'Lying drum', 'loose-green', lay(lathe([[.5, 0], [.5, 1.4]], n), lid(.5, n, 1.4)));
  seen(z, 'Lying drum', 'rust', lay(hoop(.42), hoop(.88), lathe([[.53, 0], [.53, .1]], n), skin([.53, .42].map(r => ngon(r, n).map(([x, q]) => [x, 0, q] as V)), { ends: 'none', way: [0, -1, 0] })));
  seen(z, 'Lying drum, mouth', 'night', lay(over(lid(.49, n, .03))));
  seen(z, 'Wedges', 'new', ...([[1, .05], [-1, -.1]] as const).map(([s, x]) => skin([-.17, .17].map(d => [[x + d, 0, s * .16], [x + d, 0, s * .7], [x + d, .3, s * .7]] as V[]), { hard: true, without: 0 })));
  edge(z, 'Lying drum', [-.7, 1.02, 0], [.7, 1.02, 0]); felt(z, 'Lying drum', [1.4, 1, .5]);
};
/** Four tyres, 1.8 x 2 x 1.4 m: three on a heap, grass in the top one (to 1.6 m), and one with a white wall that leans on them. They stop a board. */
export const TYRES: Prop = z => {
  const n = 10, tyre = lathe([[.38, 0], [.7, .06], [.7, .3], [.38, .36]], n, { rough: (j, k) => [j % 3 && k % 2 ? -.07 : 0, 0] }), leans = (s: Surface): Surface => moved(s, [66, 24, 0], [.33, .63, .69]);
  again(z, [[0, 0, 0, 180], [.08, .35, -.05, 150], [-.07, .7, .04, 80, .96]], one => seen(one, 'Tyre', 'dark', tyre)); seen(z, 'Tyre that leans', 'dark', leans(tyre));
  seen(z, 'Tyres, holes', 'night', move(lid(.4, 7, 1), { at: [-.07, 0, .04] }), leans(all(lid(.42, 7, .33), over(lid(.42, 7, .03)))));
  seen(z, 'Tyre, white wall', 'sheet', leans(skin([.58, .44].map(r => ngon(r, n).map(([x, q]) => [x, .335 + (.7 - r) * .19, q] as V)), { ends: 'none', way: [0, 1, 0] })));
  seen(z, 'Tyre, weeds', 'new', ...([[20, .3, 1.5], [150, .25, 1.6], [265, .3, 1.45]] as const).map(([a, r, y]) => spike([-.07, .98, .04], [-.07 + Math.cos(a * RAD) * r, y, .04 + Math.sin(a * RAD) * r], .08, 3)));
  felt(z, 'Tyres', [1.1, 1.06, 1.1]); felt(z, 'Tyres', [1, 1, .5], [.37, 0, .74], 24);
};
/** Three pallets, crooked, 2.2 x 2.2 x .71 m: ground on along all four edges. */
export const PALLETS: Prop = z => {
  again(z, [[0, 0, 0, 180], [.04, .24, -.03, 175], [-.03, .48, .02, 183]], one => {
    const face4 = (w: number, h: number, d: number, x: number, y: number, q: number): Surface =>
      skin([-1, 1].map(s => [[x + s * w / 2, y, q - d / 2], [x + s * w / 2, y + h, q - d / 2], [x + s * w / 2, y + h, q + d / 2], [x + s * w / 2, y, q + d / 2]] as V[]), { hard: true, without: 3 });
    seen(one, 'Pallet', 'loose', ...[-.78, -.26, .26, .78].map(q => face4(2, .05, .42, 0, .18, q)));
    seen(one, 'Pallet, under', 'loose-dark', ...[-.9, 0, .9].map(x => box([.18, .14, 1.94], [x, .05, 0])), ...[-.82, .82].map(q => face4(1.96, .05, .3, 0, 0, q)));
  });
  for (const [name, a, b] of [['south', [-1, 1], [1, 1]], ['north', [-1, -1], [1, -1]], ['east', [1, -1], [1, 1]], ['west', [-1, -1], [-1, 1]]] as const) edge(z, `Pallets, ${name}`, [a[0], .71, a[1]], [b[0], .71, b[1]]);
  felt(z, 'Pallets', [2, .71, 2]);
};
/** A slat round the four sides of a crate so wide and so deep, from a height on so high. */
const slats = (w: number, d: number, y: number, high: number): Surface => all(...[1, -1].flatMap(s => {
  const x = w / 2 * s, q = d / 2 * s, a = w / 2, b = d / 2 - .03, top = y + high;
  return [quad([-a, y, q], [a, y, q], [a, top, q], [-a, top, q], [0, 0, s]), quad([x, y, -b], [x, y, b], [x, top, b], [x, top, -b], [s, 0, 0])];
}));
/** Three fish crates, crooked, 1.7 x 1.2 x 1.45 m (2.3 m with the bones that stick out of the top one), a fish sprayed on each. They stop a board. */
export const CRATES: Prop = z => {
  again(z, [[0, 0, 0, 180], [.06, .48, -.04, 170], [-.08, .96, .03, 192]], one => {
    seen(one, 'Crate', 'loose-dark', box([1.3, .44, .8], [0, .02, 0])); seen(one, 'Crate, inside', 'dark', lid(.5, 4, .485, 45));
    seen(one, 'Crate, slats', 'loose', slats(1.36, .86, .05, .18), slats(1.36, .86, .27, .18));
    seen(one, 'Fish', 'tarp', patch([[-.36, .25], [-.16, .37], [.08, .35], [.2, .27], [.38, .38], [.33, .25], [.38, .12], [.2, .23], [.08, .15], [-.16, .13]], .455));
  });
  // (what is left of one of them: a backbone, its ribs, a tail)
  const both = (list: readonly Flat[]): Surface => all(patch(list), over(patch(list)));
  seen(z, 'Bones', 'sheet', moved(all(both([[-.03, -.2], [.03, -.2], [.03, .5], [.2, .74], [0, .66], [-.2, .74], [-.03, .5]]),
    ...[0, .17, .34].map((y, i) => both([[-.24 + .04 * i, y - .08], [0, y + .05], [.24 - .04 * i, y - .08], [0, y + .11]]))), [0, 28, -24], [.12, 1.55, 0]));
  felt(z, 'Crates', [1.3, 1.4, .85]);
};
/** A trestle with a crooked board across it, sprayed in stripes: 3.1 x 1.1 x 1.45 m, to close a way with. It stops a board. */
export const BARRIER: Prop = z => {
  seen(z, 'Barrier', 'new', ...[-1.1, 1.05].flatMap(x => [...[1, -1].map(s => pole([x + s * .06, 0, s * .48], [x, 1.32 + x * .05, s * .03], .085, .07, 3)), pole([x, .45, -.3], [x, .45, .3], .055, .055, 3)]));
  const tilt = (s: Surface): Surface => moved(s, [0, 0, 7], [0, 1.02, .2]), stripes = all(...[-1.5, -.8, -.1, .6].map(x => quad([x, -.22, .06], [x + .34, -.22, .06], [x + .6, .22, .06], [x + .26, .22, .06], [0, 0, 1])));
  seen(z, 'Barrier, board', 'new-pale', tilt(beam([-1.55, 0, 0], [1.55, 0, 0], .08, .44))); seen(z, 'Barrier, stripes', 'spray-red', tilt(stripes), tilt(moved(stripes, [0, 180, 0]))); felt(z, 'Barrier', [2.8, 1.25, .5]);
};
/** An old sofa with a burst cushion, 3.5 x 1.5 x 1.5 m; it looks south. The edge of its seat is ground on, .78 m up. It stops a board. */
export const SOFA: Prop = z => {
  const arm = slab([[-.02, .1], [.52, .1], [.56, .82], [.42, 1.04], [.1, 1.05], [-.06, .84]], 1.3);
  const pillow = (x: number, w: number, tilt: number): Surface => moved(skin([oblong(w * .98, .98, .5, .12), oblong(w, 1.06, .72, .12), oblong(w * .82, .82, .82, .12)], { ends: 'last' }), [0, 0, tilt], [x, 0, .03]);
  again(z, [[0, 0, 0, 180], [0, 0, 0, 0]], one => seen(one, 'Sofa, arms', 'ninth', moved(arm, [0, 0, 0], [-1.7, 0, .65])));
  seen(z, 'Sofa', 'ninth', quad([-1.2, .14, .6], [1.2, .14, .6], [1.2, .56, .6], [-1.2, .56, .6], [0, 0, 1]));
  seen(z, 'Sofa, back', 'ninth', moved(slab([[-1.28, .16], [1.28, .16], [1.24, 1.42], [.7, 1.54], [.12, 1.4], [-.5, 1.55], [-1.22, 1.46]], .36), [-9, 0, 0], [0, -.02, -.22]));
  seen(z, 'Sofa, seat', 'ninth-pale', pillow(-.6, 1.14, 0)); seen(z, 'Sofa, seat', 'ninth', pillow(.6, 1.12, -2));
  seen(z, 'Stuffing', 'sheet', moved(lathe([[.3, 0], [.36, .08], [0, .2]], 8, { rough: (j, k) => [k % 2 ? .1 : -.06, j === 1 && k % 2 ? .08 : 0] }), [0, 0, 0], [.62, .77, .2]));
  seen(z, 'Spring', 'chrome', pipe(count(6, i => [.66 + Math.cos(i * 2) * .12, .84 + i * .1, .2 + Math.sin(i * 2) * .12] as V), .04, 3));
  seen(z, 'Sofa, feet', 'timber-dark', ...([[-1.5, .5], [-1.5, -.5], [1.5, -.5]] as const).map(([x, q]) => pole([x, 0, q], [x, .16, q], .09, .11, 3)));
  seen(z, 'Brick', 'rust', box([.42, .12, .24], [1.42, 0, .5], [0, 12, 0])); edge(z, 'Sofa', [-1.2, .78, .66], [1.2, .78, .66]); felt(z, 'Sofa', [3.4, .78, 1.32]); felt(z, 'Sofa', [3.2, .72, .4], [0, .78, -.45]);
};
/** A giant portable radio on a crate, 1.9 x .95 x 2.05 m (2.7 m with its aerial). It stops a board. */
export const BOOMBOX: Prop = z => {
  seen(z, 'Radio crate', 'loose-dark', box([1.4, .84, .8], [0, 0, 0]));
  seen(z, 'Radio crate, slats', 'loose', slats(1.48, .86, .05, .32), slats(1.48, .86, .47, .32));
  const set = (s: Surface): Surface => moved(s, [-4, 8, 2], [.02, .86, 0]), on = (name: string, paint: string, ...list: readonly Surface[]): void => small(z, name, paint, ...list.map(set)),
    rect = (x: number, y: number, w: number, h: number, q: number): Surface => quad([x - w / 2, y - h / 2, q], [x + w / 2, y - h / 2, q], [x + w / 2, y + h / 2, q], [x - w / 2, y + h / 2, q], [0, 0, 1]),
    round = (x: number, r: number, n: number, q: number): Surface => patch(ngon(r, n, 20).map(([a, b]) => [a + x, b + .39] as const), q);
  on('Radio', 'spray-red', skin([oblong(1.75, .44, 0), oblong(1.7, .4, .95)], { hard: true }));
  on('Radio, front', 'chrome', rect(0, .83, 1.6, .14, .235), ...[-.55, .55].flatMap(x => [round(x, .31, 9, .25), round(x, .1, 5, .29)]));
  on('Radio, dark', 'night', ...[-.55, .55].map(x => round(x, .25, 9, .27)), rect(0, .32, .4, .34, .25), rect(-.2, .83, .9, .07, .255));
  on('Radio, tape', 'sheet', rect(0, .32, .28, .12, .27), rect(.05, .83, .04, .1, .275), ...[-.17, 0, .17].map(x => spike([x, .93, .08], [x, 1.02, .08], .09)));
  on('Radio, handle', 'chrome', pipe([[-.72, .9, 0], [-.66, 1.2, 0], [.66, 1.2, 0], [.72, .9, 0]], .055, 4), pole([.76, .9, -.16], [1.08, 1.8, -.2], .03, .03, 3)); felt(z, 'Radio', [1.5, 1.8, .8]);
};
/** A shopping trolley on its side, 2.3 x 2.6 x 1.45 m. It stops a board. */
export const TROLLEY: Prop = z => {
  const LIES: V = [0, 0, -82], LIFT: V = [-.95, .58, 0], YAW: V = [0, 62, 0], down = (...list: readonly Surface[]): Surface => moved(moved(all(...list), LIES, LIFT), YAW),
    low = (s: number, t: number): V => [s * lerp(.46, .36, t), lerp(.9, 1, t), lerp(-.6, .8, t)], high = (s: number, t: number): V => [s * lerp(.58, .46, t), lerp(1.62, 1.5, t), lerp(-.85, .98, t)],
    wire = (a: V, b: V): Surface => pole(a, b, .03, .03, 3);
  const round = (k: number): V[] => ([[1, 0], [1, 1], [-1, 1], [-1, 0]] as const).map(([s, t]) => mix(low(s, t), high(s, t), k)); // (a hoop of its basket, so far up)
  small(z, 'Trolley', 'chrome', down(pipe(round(1), .055, 4, { loop: true }), pipe(round(0), .035, 3, { loop: true }), pipe(round(.52), .028, 3, { loop: true }),
    ...[1, -1].flatMap(s => [0, .33, .67, 1].map(t => wire(low(s, t), high(s, t)))), wire(mix(low(1, 1), low(-1, 1), .5), mix(high(1, 1), high(-1, 1), .5)), ...[-.15, .15].map(x => wire([x, .9, -.6], [x, 1, .8]))));
  seen(z, 'Trolley, frame', 'iron', down(...[1, -1].map(s => pipe([[s * .56, 1.78, -1.08], [s * .5, .92, -.66], [s * .5, .32, -.6], [s * .4, .3, .85]], .05, 3)), wire([-.5, .32, -.5], [.5, .32, -.5]),
    wire([-.4, .3, .8], [.4, .3, .8])));
  seen(z, 'Trolley, handle', 'spray-red', down(pole([-.62, 1.78, -1.08], [.62, 1.78, -1.08], .07)));
  again(z, ([[1, -.6], [-1, -.6], [1, .8], [-1, .8]] as const).map(([s, q]) => [...turned(turned([s * (q > 0 ? .4 : .5), .15, q], LIES, LIFT), YAW), 180] as const),
    one => seen(one, 'Trolley, wheels', 'dark', moved(moved(lathe([[0, -.09], [.15, -.05], [.15, .05], [0, .09]], 6), [0, 0, 8]), YAW)));
  felt(z, 'Trolley', [1.5, .9, 1.1], [.1, 0, -.1], 62);
};

// ---- THE SKATERS: what they built for the contest -----------------------------------------------------------------------------

/** Letters by hand, on a cloth: the fronts of the kit's letters alone (they lie on it), in half as many strokes, each letter a little crooked, `high` metres tall, in the plane z 0, the middle of their line's foot at
 * the origin. */
function written(text: string, high: number, seed = 1): Surface {
  const out = surface(); let x = -lettersWide(text) * high / 2;
  [...text.toUpperCase()].forEach((c, i) => {
    if (i && c !== ' ' && text[i - 1] !== ' ') x += .17 * high; if (c === ' ') { x += .42 * high; return; }
    let own = surface(); letters({ put: (_: string, __: string, s: Surface) => { own = s; } } as unknown as Zone, '', c, [0, 0, 0], 180, { high, deep: 0, paint: '', from: 'left', flush: true });
    // (every stroke comes in pieces of four corners, one after the other: two that go on in nearly the same way are drawn as one)
    const pieces: V[][] = [], along = (p: readonly V[]): V => unit(sub(p[1], p[0])), meet = (a: V, b: V): boolean => size(sub(a, b)) < .01 * high; let once = false;
    for (let k = 0; k < own.indices.length; k += 6) if (own.normals[own.indices[k] * 3 + 2] > .9) {
      const q = [0, 1, 2, 5].map(j => place(own, own.indices[k + j])), last = pieces[pieces.length - 1]; once = !!last && !once && meet(last[1], q[0]) && meet(last[2], q[3]) && dot(along(last), along(q)) > .75;
      if (once) { last[1] = q[1]; last[2] = q[2]; } else pieces.push(q);
    }
    merge(out, moved(all(...pieces.map(([p, q, r, t]) => quad(p, q, r, t, [0, 0, 1]))), [0, 0, odd(seed + i * 3) * 4], [x, odd(seed + i * 7) * .05 * high, 0], [1, 1 + odd(seed + i) * .07, 1]));
    x += lettersWide(c) * high;
  });
  return out;
}
/** A bed sheet hung up by its two upper corners, as a reader sees it from the left one to the right one, `drop` metres long. Without words it moves in the wind. With words, sprayed on by hand, it hangs stiff with
 * salt (the wind would draw the cloth through its letters, or away from under them): it is seen from both sides and read from one. Only seen. */
export const sheet = (from: Point, to: Point, drop: number, text = '', paint = 'spray-black'): ((z: Zone) => void) => z => {
  if (!text) { const low = (p: Point): Point => [p[0], p[1] - drop, p[2]]; z.quad('Sheet', 'cloth-sheet', [low(from), low(to), to, from]); return; }
  const wide = Math.hypot(to[0] - from[0], to[2] - from[2]), rise = to[1] - from[1], n = Math.max(4, Math.round(wide)), high = Math.min(drop * .56, wide * .86 / lettersWide(text)), sag = .09 + .02 * wide,
    set = (s: Surface): Surface => moved(s, [0, -Math.atan2(to[2] - from[2], to[0] - from[0]) / RAD, 0], from);
  const rows = [0, 1].map(v => count(n + 1, i => { const u = i / n; return [wide * u + v * odd(i + 3) * .06, rise * u - sag * 4 * u * (1 - u) - drop * v * (1 + odd(i * 3) * .05), i % 2 ? -.1 : 0] as V; }));
  seen(z, 'Lettered sheet', 'sheet', set(panel(rows, [0, 0, 1], true)));
  told(z, 'Lettering', paint, .012, [set(moved(written(text, high, text.length), [0, 0, Math.atan2(rise, wide) / RAD + 1.5], [wide / 2, rise / 2 - sag / 2 - drop * .5 - high / 2, .05]))], FLAT);
};
/** A string of bulbs from one place to another, `sag` metres lower in its middle than straight across (a twelfth of its length): one about every 1.6 m, every sixth of them dead. */
export const bulbs = (from: Point, to: Point, sag = size(sub(to, from)) / 12): ((z: Zone) => void) => z => {
  const n = Math.max(1, Math.round(size(sub(to, from)) / 1.6)), m = Math.max(2, Math.ceil(n / 2)), at = (t: number): V => add(mix(from, to, t), [0, -sag * 4 * t * (1 - t), 0]),
    bulb = lathe([[0, -.27], [.11, -.13], [0, 0]], 4), places = count(n, i => [...at((i + .5) / n), 180] as const), dead = (_: Stand, i: number): boolean => i % 6 === 4;
  z.put('Wire', 'night', pipe(count(m + 1, i => at(i / m)), .025, 3), FLAT); again(z, places.filter((p, i) => !dead(p, i)), one => one.put('Bulb', 'bulb', bulb, FLAT));
  again(z, places.filter(dead), one => one.put('Dead bulb', 'bulb-dead', bulb, FLAT));
};

/** A lifeguard's high chair, white, 2.3 x 2.6 m on the ground: its seat is 2.95 m up, its back 4.6 m, the ribs of a parasol stand over it (to 6.4 m), and a bed sheet hangs over its back with a number sprayed on it.
 * The judges sit in these. It stops a board. */
export const guardChair = (number: string): Prop => z => {
  const front = (s: number, y: number): V => [s * lerp(1.05, .66, y / 3.6), y, lerp(1.2, .5, y / 3.6)], back = (s: number, y: number): V => [s * lerp(1.05, .62, y / 4.6), y, lerp(-1.2, -.62, y / 4.6)],
    thin = (a: V, b: V): Surface => pole(a, b, .07, .07, 3), top: V = [.42, 6.35, -.35],
    rib = (k: number, t: number, down = 0): V => { const a = (k * 60 + 20) * RAD; return [top[0] + Math.cos(a) * 1.65 * t, top[1] + .03 - .75 * t - down, top[2] + Math.sin(a) * 1.65 * t]; };
  seen(z, 'Guard chair', 'sheet', ...[1, -1].flatMap(s => [pole(front(s, 0), front(s, 3.62), .1, .08), pole(back(s, 0), back(s, 4.62), .1, .08), thin(front(s, 1.2), back(s, 1.2)), thin(front(s, 2.6), back(s, .5)),
    pole(add(front(s, 3.62), [0, .03, .2]), add(back(s, 3.6), [0, .03, 0]), .1)]), ...[.65, 1.2, 2.35].map(y => thin(front(-1, y), front(1, y))), thin(back(-1, 1.2), back(1, 1.2)));
  seen(z, 'Guard chair, boards', 'new-pale', skin([oblong(1.5, 1.25, 2.86, .02), oblong(1.5, 1.25, 2.96, .02)], { hard: true }), box([1.7, .08, .42], [0, 1.74, 1.05], [0, 0, -2]),
    quad([-.66, 3.3, -.66], [.66, 3.3, -.66], [.66, 3.66, -.62], [-.66, 3.66, -.62], [0, 0, 1]));
  // (the sheet lies over the top of its back; the number hangs behind, for whoever comes from the shore)
  const cloth = ([[.52, 3.8, -.5], [.6, 4.6, -.5], [.6, 4.62, -.72], [.74, 2.75, -1.02]] as const).map(([w, y, q], i) =>
    count(4, k => [(k - 1.5) * w * .84, y + (i % 3 ? 0 : odd(k * 3 + i) * .1), q - (i === 3 && k % 2 ? .06 : 0)] as V));
  seen(z, 'Guard chair, sheet', 'sheet', panel(cloth.slice(0, 3), [0, .4, 1]), panel(cloth.slice(2), [0, 0, -1], true));
  z.put('Guard chair, number', 'spray-red', moved(written(number, .95), [-8, 180, 4], [0, 3.05, -1.05]), FLAT); seen(z, 'Parasol', 'timber-pale', pole([.8, 2.9, -.75], top, .06, .05, 3));
  again(z, count(6, i => [...top, i * 60] as const), one => seen(one, 'Ribs', 'timber-pale', pole([0, 0, 0], [1.55, -.75, .56], .04, .035, 3)));
  seen(z, 'Parasol, rags', 'spray-red', ...([[1, .95], [4, .8]] as const).map(([i, t]) => panel([[top, top], [rib(i, t), rib(i + 1, t * .8)], [rib(i, t, .45), mix(rib(i, t), rib(i + 1, t * .8), .4)]], [0, 1, 0], true)));
  felt(z, 'Guard chair', [1.9, 1.7, 2.2]); felt(z, 'Guard chair', [1.5, 1.2, 1.2], [0, 1.7, 0]);
};
/** The first of them, with a 7: 3.1 x 3.3 x 6.4 m with the ribs of its parasol. It stops a board. */
export const GUARD_CHAIR: Prop = guardChair('7');
/** A stack of loudspeakers that no two people brought together, 2.3 x 1.9 x 4.7 m, a tarp over it and a gramophone's horn on top. It stops a board. */
export const SPEAKERS: Prop = z => {
  seen(z, 'Bass bin', 'dark', box([2.1, 1.3, 1.1], [0, 0, 0])); seen(z, 'Cabinet', 'spray-red', box([1.15, 1.25, .9], [-.4, 1.31, .02], [0, 9, 0]));
  seen(z, 'Small box', 'new', box([.75, 1, .65], [.66, 1.31, .1], [0, -14, 0])); seen(z, 'Amplifier', 'dark', box([1.55, .82, .7], [.02, 2.55, 0], [0, -6, 0]));
  // (one cone, wherever there is one: x, y and how far out on the front of a box that is turned so far)
  const on = (x: number, y: number, out: number, at: V, turn: number, times: number): Stand => {
    const a = turn * RAD; return [at[0] + x * Math.cos(a) + out * Math.sin(a), at[1] + y, at[2] - x * Math.sin(a) + out * Math.cos(a), 180 - turn, times];
  };
  again(z, [on(-.52, .65, .55, [0, 0, 0], 0, 1), on(.52, .65, .55, [0, 0, 0], 0, 1), on(0, .5, .45, [-.4, 1.31, .02], 9, .87), on(.3, 1.05, .45, [-.4, 1.31, .02], 9, .3), on(0, .45, .325, [.66, 1.31, .1], -14, .6),
    on(-.38, .4, .35, [.02, 2.58, 0], -6, .65), on(.38, .4, .35, [.02, 2.58, 0], -6, .65)],
    one => { seen(one, 'Cones', 'chrome', patch(ngon(.46, 9), .03), patch(ngon(.14, 5), .08)); seen(one, 'Cones', 'night', patch(ngon(.37, 9), .055)); });
  const rim = [[-.92, .42], [-.3, .47], [.35, .47], [.95, .4], [.95, -.4], [0, -.45], [-.92, -.42]] as const;
  seen(z, 'Tarp', 'tarp', skin([rim.map(([x, q], i) => [x * 1.08, 3.42 - [.75, .3, .62, .95, .5, .8, .35][i], q * 1.25] as V), rim.map(([x, q]) => [x * 1.02, 3.47, q * 1.04] as V), rim.map(() => [.1, 3.52, 0] as V)],
    { ends: 'none' }));
  const horn = (...rings: readonly Ring[]): Surface => moved(lathe(rings, 8), [82, 14, 0], [0, 3.95, -.1]);
  seen(z, 'Horn', 'sheet', horn([.12, -.3], [.18, .3], [.66, .72])); seen(z, 'Horn', 'spray-red', over(horn([.19, .36], [.66, .74])));
  seen(z, 'Horn', 'night', moved(lid(.27, 8, .42), [82, 14, 0], [0, 3.95, -.1]), pole([0, 3.38, -.05], [0, 3.9, -.05], .12));
  seen(z, 'Cable', 'night', pipe([[.98, .3, .4], [1.2, .04, .7], [.7, .04, 1.1], [-.9, .04, 1.25]], .04, 3)); felt(z, 'Speakers', [2.1, 3.3, 1.1]);
};
/** A trestle table with the prizes on it, 3.2 x 1.2 x 1.2 m (2.6 m with the first of them): three cups that have been dropped before. It stops a board. */
export const TABLE: Prop = z => {
  seen(z, 'Prize table', 'new-pale', box([3.2, .1, 1.2], [0, 1.1, 0], [0, 0, -1])); seen(z, 'Plinth', 'spray-red', box([.7, .2, .7], [0, 1.18, 0], [0, 8, -1]));
  again(z, [[-1.1, 0, 0, 180], [1.15, 0, 0, 174]], one => seen(one, 'Table trestle', 'new',
    ...LEGS.map(([a, b]) => pole([a * .34, 0, b * .5], [a * .06, 1.08, b * .42], .085, .07, 3)),
    ...[1, -1].map(s => pole([s * .22, .4, -.48], [s * .22, .4, .48], .055, .055, 3))));
  ([['brass', [0, 1.38, 0], [0, 15, 3], 1.35, 1], ['chrome', [-.98, 1.2, .05], [0, -20, -6], 1.05, 3], ['track', [.95, 1.17, .08], [0, 40, 5], .9, 0]] as const).forEach(([paint, at, turn, times, dent], i) => {
    const set = (s: Surface): Surface => moved(s, turn, at, times), ear = (s: number): Surface => pipe([[s * .22, .78, 0], [s * .47, .84, 0], [s * .46, .6, 0], [s * .19, .5, 0]], .04, 3);
    seen(z, `Cup ${i + 1}`, paint, set(lathe([[.21, 0], [.06, .16], [.07, .32], [.22, .5], [.28, .87]], 6, { rough: (j, k) => [j > 3 && k === dent ? -.12 : 0, 0] })), ...(i < 2 ? [set(ear(1)), set(ear(-1))] : []));
    seen(z, 'Cups', 'night', set(lid(.235, 6, .82)));
  });
  felt(z, 'Prize table', [3.2, 1.2, 1.2]);
};
/** A traffic cone for a megaphone on a pole that stands in a bucket of concrete, 1.6 x 1.3 x 3.8 m; it calls to the east-south-east. The pole stops a board. */
export const MEGAPHONE: Prop = z => {
  seen(z, 'Bucket', 'tarp', lathe([[.34, 0], [.42, .52]], 7)); seen(z, 'Bucket', 'concrete', lid(.41, 7, .5)); seen(z, 'Megaphone, pole', 'new', pole([0, .4, 0], [.06, 3.05, 0], .085, .075));
  const set = (...list: readonly Surface[]): Surface => moved(all(...list), [80, 58, 0], [-.44, 3.1, -.31]), band = (a: Ring, b: Ring): Surface => lathe([a, b], 8);
  // (its foot is square, as a traffic cone's is, and one looks a long way into it)
  const eight = (r: number, y: number, out = 1): V[] => ngon(r, 8).map(([a, b], k) => k % 2 ? [a * out, y, b * out] : [a, y, b]), into = (a: V[], b: V[]): Surface => skin([a, b], { ends: 'none', way: [0, 1, 0] });
  const foot = all(skin([oblong(.9, .9, 1.43), oblong(.9, .9, 1.5)], { hard: true, ends: 'first' }), into(eight(.45, 1.5, Math.SQRT2), eight(.37, 1.5)));
  small(z, 'Megaphone', 'spray-red', set(band([.09, 0], [.19, .52]), band([.28, .96], [.37, 1.43]), foot)); seen(z, 'Megaphone', 'sheet', set(band([.19, .52], [.28, .96])));
  seen(z, 'Megaphone, mouth', 'sheet', set(into(eight(.37, 1.5), eight(.16, .7)))); seen(z, 'Megaphone, mouth', 'night', set(lid(.21, 6, .75))); felt(z, 'Megaphone', [.5, 3, .5]);
};
/** Four long boards stuck upright in a row, 5.2 x .7 x 4.85 m, one of them bitten. They stop a skateboard. */
export const SURFBOARDS: Prop = z => {
  const one = (name: string, paint: string, stripe: string, times: number, turn: V, at: V, bitten = false): void => {
    // (each: how high, how far to the left and to the right)
    const whole = [[0, .22, .22], [.8, .42, .42], [2.3, .53, .53], [3.8, .43, .43], [4.65, .19, .19], [5, 0, 0]], set = (s: Surface): Surface => moved(s, turn, at, times);
    const bite = [[0, .22, .22], [.8, .42, .42], [2, .52, .52], [2.25, .52, .22], [2.8, .52, .05], [3.3, .49, .2], [3.5, .47, .47], [4.6, .2, .2], [5, 0, 0]];
    const skinOf = (q: number, way: number): Surface => panel((bitten ? bite : whole).map(([y, l, r]) => [[-l, y, 0], [l ? Math.min(0, r - .1) : 0, y, l ? q : 0], [r, y, 0]] as V[]), [0, 0, way]);
    seen(z, name, paint, set(skinOf(.05, 1)), set(skinOf(-.07, -1)));
    seen(z, name, stripe, set(panel([[0, .03], [.9, .1], [3.8, .1], [4.8, .02]].map(([y, w]) => [[-w - (bitten ? .2 : 0), y, .075], [w - (bitten ? .2 : 0), y, .075]] as V[]), [0, 0, 1])));
  };
  one('Longboard', 'rail-red', 'sheet', 1, [-6, 4, 5], [-1.75, -.1, .1]); one('Longboard, bitten', 'tarp', 'sheet', .94, [-5, -3, -4], [-.62, -.1, -.05], true);
  one('Longboard, white', 'sheet', 'spray-red', .98, [-6, 3, 2], [.7, -.1, .1]); one('Longboard, green', 'loose-green', 'sheet', .88, [-5, -4, -7], [1.85, -.1, 0]); felt(z, 'Longboards', [4.2, 3, .5], [0, 0, -.1]);
};
/** A ladder 6 m long that leans to the north (its foot at z 0, its head at y 5.9, z -1.65), 1 m wide, a rung broken. Nothing of it is felt. */
export const LADDER: Prop = z => {
  const at = (s: number, y: number): V => [s * .43, y, -y * .276];
  seen(z, 'Ladder', 'new-pale', ...[1, -1].map(s => beam(at(s, 0), at(s, 5.9), .1, .17, { ends: 'last' })), pole(at(-1, 3.25), add(at(-1, 3.1), [.36, 0, 0]), .06, .03, 3));
  again(z, [.5, 1.07, 1.6, 2.18, 2.72, 3.85, 4.4, 4.96, 5.5].map((y, i) => [0, y, -y * .276, 180 + odd(i) * 1.5]), one => seen(one, 'Rungs', 'new', pole([-.43, 0, 0], [.43, 0, 0], .06, .06, 3)));
};
/** A bay of scaffold out of ride parts and new timber, 4.8 x 3 x 7 m: two decks of ply, 4.3 and 6.1 m up; 4 m clear under it between posts 4 m apart, to ride through to the north or the south. The upper one holds
 * a rider, who grinds its north edge; its posts stop a board. */
export const SCAFFOLD: Prop = z => {
  // (a half of it stands again on the other side, turned round)
  again(z, [[0, 0, 0, 180], [0, 0, 0, 0]], one => {
    seen(one, 'Scaffold', 'new', beam([-2, 0, -1.15], [-2.03, 6.9, -1.15], .22, .22, { ends: 'last' }), beam([-2.3, 4.04, 1.27], [2.3, 4.08, 1.27], .1, .26), beam([-2.3, 5.86, 1.27], [2.3, 5.8, 1.27], .1, .24));
    seen(one, 'Scaffold, braces', 'new-pale', beam([2.16, .4, 1.3], [2.16, 3.8, -1.3], .08, .2), beam([2.27, .4, -1.3], [2.27, 3.8, 1.3], .08, .2));
  });
  const ply = (y: number, way: number): Surface => {
    const s = panel([-2.35, 2.35].map(x => [-1.42, 1.42].map(q => [x, y, q] as V)), [0, way, 0]); s.uvs = count(4, i => [s.positions[i * 3], s.positions[i * 3 + 2]]).flat(); return s; // (its sheets are laid by the metre)
  };
  again(z, [[0, 0, 0, 180], [.04, 1.8, -.03, 181]], one => one.put('Ply', 'ply', all(ply(4.3, 1), ply(4.18, -1), skin([oblong(4.7, 2.84, 4.18), oblong(4.7, 2.84, 4.3)], { ends: 'none' })), SEEN));
  // (a pole off the carousel, a spoke of the big wheel, and the nose of a coaster's car for a parapet)
  seen(z, 'Scaffold, pole', 'brass', pole([2, 0, -1.15], [2, 6.7, -1.15], .12, .12, 6), lathe([[0, 6.6, 2, -1.15], [.2, 6.8, 2, -1.15], [0, 7, 2, -1.15]], 6));
  seen(z, 'Scaffold, spoke', 'wheel-green', ...[-.17, .17].map(d => pole([-2 + d, 0, 1.13], [-2 + d, 6.9, 1.13], .065, .065, 3)), pipe(count(7, i => [-2 + (i % 2 ? .16 : -.16), .3 + i * 1.05, 1.13] as V), .045, 3));
  const nose = [[-.75, 0], [.75, 0], [.82, .55], [.5, .98], [-.5, .98], [-.82, .55]] as const; seen(z, 'Car nose', 'spray-red', moved(slab(nose, .1), [0, 0, 3], [.95, 5.98, 1.5]));
  seen(z, 'Car nose', 'sheet', patch(ngon(.37, 9).map(([x, y]) => [x + .93, y + 6.48] as const), 1.53)); z.put('Car nose', 'spray-black', moved(written('3', .5), [0, 0, 0], [.93, 6.23, 1.56]), FLAT);
  edge(z, 'Scaffold', [-2.35, 6.1, -1.42], [2.35, 6.1, -1.42]); for (const y of [4.1, 5.9]) felt(z, 'Scaffold', [4.7, .2, 2.84], [0, y, 0]);
  for (const [x, q] of [[-2, -1.15], [2, -1.15], [-2, 1.15], [2, 1.15]] as const) felt(z, 'Scaffold', [.3, 4.1, .3], [x, 0, q]);
};
/** Three skateboards stacked like a camp fire, wheels out, and the two halves of a fourth at their foot, 2.7 x 2.7 x 1.55 m. It stops a board. */
export const DECKS: Prop = z => {
  // (a board on its back, x along it, as it leans on the two others with its foot at the west)
  const TILT: V = [0, 0, 63], FOOT: V = [-.45, .83, 0], WAYS = [104, 226, 342] as const, across = (x: number, y: number, half: number, skew = 0): V[] => [[x + skew, y, -half], [x - skew, y, half]];
  const board = [across(-.88, -.17, .1), across(-.62, -.02, .25), across(.62, -.02, .25), across(.88, -.17, .1)];
  (['spray-red', 'tarp', 'loose-green'] as const).forEach((paint, i) => again(z, [[0, 0, 0, WAYS[i]]], one => seen(one, `Deck ${i + 1}`, paint, moved(panel(board, [0, 1, 0]), TILT, FOOT))));
  again(z, WAYS.map(a => [0, 0, 0, a] as const), one => seen(one, 'Decks, grip', 'night', moved(panel(board, [0, -1, 0]), TILT, FOOT)));
  again(z, WAYS.flatMap(a => [-.45, .45].map((t): Stand => { const [x, y, q] = turned(turned([t, 0, 0], TILT), [0, 180 - a, 0]); return [x, y, q, a]; })), one => {
    const set = (s: Surface): Surface => moved(s, TILT, FOOT);
    small(one, 'Wheels', 'new-pale', ...[.25, -.25].map(q => set(moved(lathe([[0, -.09], [.13, -.07], [.13, .07], [0, .09]], 6), [90, 0, 0], [0, .2, q]))));
    small(one, 'Trucks', 'chrome', set(skin([oblong(.24, .2, -.02), oblong(.1, .4, .2)], { hard: true, ends: 'last' })));
  });
  // (the fourth lies there in its two halves, colour up, pale where it snapped)
  const teeth = [[-.02, -.25], [.12, -.1], [-.08, .06], [.08, .25]] as const, snapped = teeth.map(([x, q]) => [x, .03, q] as V);
  again(z, [[1, .04, 1.05, 128], [-1.05, .04, .95, 30]], one => {
    const lies = (...list: readonly Surface[]): Surface => moved(all(...list), [0, 0, -9]);
    seen(one, 'Half a deck', 'ninth', lies(panel([across(-.88, -.17, .1), across(-.62, 0, .25)], [0, 1, 0]), panel([teeth.map(([, q]) => [-.62, 0, q] as V), snapped], [0, 1, 0])));
    seen(one, 'Half a deck', 'new-pale', lies(panel([snapped, teeth.map(([x, q], i) => [x + [.1, .2, .08, .16][i], .02, q * .96] as V)], [0, 1, 0])));
  });
  felt(z, 'Decks', [1, 1.2, 1]);
};
/** A pair of shoes that hang by their laces from y 0, thrown up there for good: 1.1 x .7 m, 1.8 m down. Only seen. */
export const SHOES: Prop = z => {
  seen(z, 'Laces', 'sheet', pole([.02, .03, 0], [.18, -1.02, .02], .035, .035, 3), pole([-.02, .03, 0], [-.14, -.78, .02], .035, .035, 3),
    pipe([[.05, -.03, .02], [.2, .1, .06], [.21, -.09, .06], [0, .01, .03], [-.21, -.1, .04], [-.2, .08, .05], [-.04, -.03, .02]], .032, 3));
  again(z, [[.2, -1.5, 0, 150], [-.16, -1.26, .02, 262]], one => {
    const set = (...list: readonly Surface[]): Surface => moved(all(...list), [38, 0, 0]),
      ring = (q: number, w: number, h: number): V[] => ([[-1, 0], [1, 0], [.95, .6], [.5, 1], [-.5, 1], [-.95, .6]] as const).map(([a, b]) => [a * w, .05 + b * h, q]),
      sole = [[0, -.37], [.15, -.3], [.18, .3], [.11, .46], [-.11, .46], [-.18, .3], [-.15, -.3]] as const;
    seen(one, 'Shoe', 'spray-red', set(skin([ring(-.33, .12, .52), ring(-.15, .16, .56), ring(-.02, .155, .42), ring(.14, .16, .24), ring(.27, .16, .19)], { ends: 'first' })));
    seen(one, 'Shoe', 'sheet', set(skin([ring(.25, .168, .2), ring(.38, .15, .16), ring(.47, .08, .07)], { ends: 'last' }), skin([-.04, .07].map(y => sole.map(([x, q]) => [x, y, q] as V)), { ends: 'first' })));
    seen(one, 'Shoe, inside', 'night', set(quad([-.075, .605, -.16], [.075, .605, -.16], [.06, .575, -.3], [-.06, .575, -.3], [0, 1, 0])));
  });
};
/** A straw broom that stands on its head in a bucket, 1.25 x .9 x 3.4 m: somebody sweeps here. It has no body. */
export const BROOM: Prop = z => {
  const n = 8, set = (...list: readonly Surface[]): Surface => moved(all(...list), [-5, 14, -9], [-.1, .1, .08]);
  seen(z, 'Mop bucket', 'tarp', lathe([[.3, 0], [.46, .66]], n)); seen(z, 'Mop bucket', 'night', lid(.445, n, .64));
  seen(z, 'Mop bucket', 'chrome', pipe([[-.46, .62, .02], [-.4, .3, .4], [.4, .3, .4], [.46, .62, .02]], .035, 3)); seen(z, 'Broom', 'new', set(pole([0, .3, 0], [0, 1.95, 0], .07)));
  // (its straw spreads, and no two ends of it are as long)
  seen(z, 'Broom, straw', 'loose', set(skin([oblong(.36, .2, 1.86), oblong(.66, .34, 2.3), oblong(.8, .28, 2.8)], { ends: 'last' }), ...count(7, i => {
    const u = i / 3 - 1, q = (i % 2 ? 1 : -1) * .05; return spike([u * .33, 2.65, q], [u * .5 + odd(i) * .05, 3.2 + odd(i * 7) * .12, q * 2], .13, 3);
  })));
  seen(z, 'Broom, binding', 'spray-red', set(skin([oblong(.22, .22, 1.7), oblong(.52, .28, 1.98)], { ends: 'none' }), skin([oblong(.78, .42, 2.3), oblong(.84, .42, 2.44)], { ends: 'last' })));
};
