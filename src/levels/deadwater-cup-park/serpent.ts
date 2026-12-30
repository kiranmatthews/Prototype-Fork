import { board, nailedBoards } from '../../parkKit/boards';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { letters, lettersWide } from '../../parkKit/letters';
import { ParkPlan, type PutOptions, type Stand, type Zone } from '../../parkKit/plan';
import { ball, beam, cutout, disc, moved, space, type Move } from '../../parkKit/shapes';
import { faced, merge, some, surface, tube, turned, type Rib, type Surface } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { DOOR, HOME, HOME_DOORS, POSTS, SEA, SERPENT, TRACK, WIRE, groundAt, head } from './lines';
import { FELT, FLAT, HOME as ORIGIN, SEEN, type Prop } from './props/props';
import { GONDOLA, SERPENT_CAR, SERPENT_HEAD, SERPENT_TAIL } from './props/rides';
import { GULL, GULL_CROSS, PILE_STUB, SHOES, SPLINTERS, WEEDS } from './props/ruin';
import type { Site } from './site';
import { RAD, bar, dice, plus, timber, trestle, underside } from './works';

// THE SEA SERPENT: the old wooden coaster, one long breath: up, down, out over the sea with the track falling away behind, through a boarded door, and home. It is the body of the beast whose head hangs over the start
// (serpents-head.ts): it leaves that head by one gill and comes back to it by the other. A green flank, a pale belly, a crest of spikes; its ribs stand over the first drop, where its skin has gone. The fire took the
// far end of it. And the Skyway: one grind over all of it, from the serpent's bad tooth to the ship.

type Stretch = readonly [from: number, to: number];
type Edge = 'left' | 'right';
type V = readonly [number, number, number];

const sub = (a: V, b: V): V => plus(a, b, -1), dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a: V, b: V, t: number): V => [C.lerp(a[0], b[0], t), C.lerp(a[1], b[1], t), C.lerp(a[2], b[2], t)];

/** A place on a line: so many metres along it, to the right of it and over it. */
interface Way { (s: number, x?: number, y?: number): Point; bearing(s: number): number; long: number }
const along = (line: Curve): Way => {
  const at = C.distances(line), long = at[at.length - 1], dir = (s: number): [number, number] => { const a = C.pointAt(line, s - .8, at), b = C.pointAt(line, s + .8, at), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; };
  return Object.assign((s: number, x = 0, y = 0): Point => { const p = C.pointAt(line, s, at), [dx, dz] = dir(s); return [p[0] - dz * x, p[1] + y, p[2] + dx * x]; }, { long, bearing: (s: number): number => { const [dx, dz] = dir(s); return Math.atan2(dx, -dz) / RAD; } });
};
const stand = (p: Point, bearing: number, size?: number): Stand => size === undefined ? [p[0], p[1], p[2], bearing] : [p[0], p[1], p[2], bearing, size];
/** The same zone, for things that are tipped over, or painted over: whatever is put down on it is turned and shifted first, and goes into other paints. */
const tipped = (z: Zone, move: Move, paints: Readonly<Record<string, string>> = {}): Zone => Object.assign(Object.create(z) as Zone, { put: (name: string, paint: string, s: Surface | Surface[] | null, o?: PutOptions): void => { if (s) for (const one of Array.isArray(s) ? s : [s]) z.put(name, paints[paint] ?? paint, moved(one, move), o); } });
/** A timber whose two ends nobody sees: they stand in something. */
const strut = (z: Zone, name: string, paint: string, from: Point, to: Point, wide: number, high = wide): void => z.put(name, paint, beam(from, to, wide, high, false), SEEN);
/** Words painted on a board: of the kit's letters nothing but the fronts. (`at`: the middle of their foot; they are read by who looks at the side that faces `faces`.) */
function written(z: Zone, name: string, text: string, at: Point, faces: number, high: number, paint: string, gap = .15): void {
  const a = faces * RAD, out = [Math.sin(a), -Math.cos(a)], flat = Object.assign(Object.create(z) as Zone, { put: (n: string, p: string, s: Surface): void => z.put(n, p, some(s, s.indices.filter((_, i) => { const k = s.indices[i - i % 3] * 3; return s.normals[k] * out[0] + s.normals[k + 2] * out[1] > .9; })), FLAT) });
  letters(flat, name, text, at, faces, { high, deep: .01, paint, gap, flush: true });
}

// ---- the road both tracks are ------------------------------------------------------------------------------------------------------------------
const HALF = TRACK / 2, GUARD = .7, RIM = .2, RAIL = .3, GRIND = HALF - RIM / 2 - .01, BULGE = .16, CLIMB = 4;
/** A line with no more corners than its bends need: none of it moves by more than `most` metres to a side, or by half of that up or down. It keeps one at each of `marks` (metres along it), and all it has in the
 * stretches of `keep`, where somebody lays his own edge to it. */
const lean = (line: Curve, marks: readonly number[], keep: readonly Stretch[] = [], most = .05): Curve => {
  const cut = [...new Set([0, ...marks, ...keep.flat(), C.lengthOf(line)])].sort((a, b) => a - b), tall = (c: Curve, by: number): Curve => C.lift(c, (_, p) => p[1] * by);
  return C.curve(cut.slice(1).flatMap((b, i) => { const part = C.part(line, cut[i], b), mid = (cut[i] + b) / 2; return (keep.some(([p, q]) => mid > p && mid < q) ? part : tall(C.thinned(tall(part, 2), most), .5)).points; }));
};
/** What a stretch of the road is made of: its boards, its guards inside, their tops (the outer one, which is ground from end to end, and the inner), the flanks, and what is under it. */
type Skin = readonly [deck: string, guard: string, outer: string, inner: string, flank: string, belly: string];
const BEAST: Skin = ['deck-pale-uv', 'timber-white', 'rail', 'timber-white', 'green-trim', 'plaster'], PLY: Skin = ['ply', 'new', 'rail', 'new-pale', 'new', 'ply-dark'];
interface Door { readonly side: Edge; readonly from: number; readonly to: number; readonly posts?: boolean }
interface Road {
  /** Where one leaves it to a side, or comes onto it: no guard boards there. (`posts`: a post stands close beside both of its ends: the guard begins behind it
   * and, further on, comes in a little, so that whoever grinds on it passes the post.) */ doors?: readonly Door[];
  /** Where its boards are not sound: nothing is laid there but its two beams and the rails on them. */ rotten?: Stretch;
  /** Which of its ends lies on the pier's head, whose deck leans to the shore: there it leans with it. */ lies: 'first' | 'last';
  /** How deep its belly hangs. */ deep: (s: number) => number;
  skin: (run: number) => Skin;
  /** Where others lay their own edge to it. */ keep?: readonly Stretch[];
}
/** THE ROAD: boards between two guard boards .7 high, whose tops are ground on, each as one line from door to door; the left one (the seaward one) has no door. Where the boards are rotten the line goes on along a
 * yellow rail: it stands on the beams, and is still there when the boards are not. */
function road(z: Zone, name: string, whole: Curve, { doors = [], rotten, lies, deep, skin, keep = [] }: Road): Curve {
  const long = C.lengthOf(whole), ends = (e: Edge): Stretch[] => [...doors.filter(d => d.side === e).map((d): Stretch => [d.from, d.to]), ...(rotten ? [rotten] : [])];
  const NOSE = [0, 1.4, CLIMB, 5.4, 8, 9], END = [0, 1.4, CLIMB, 9], POST = [0, .8, .9, 3.9, 5.2, 9];
  const marks = [...END.flatMap(k => [k, long - k]), lies === 'first' ? 9 : long - 9, ...(rotten ? [...END.flatMap(k => [rotten[0] - k, rotten[1] + k]), rotten[1] - 3, rotten[1] - 1.5] : []), ...doors.flatMap(d => [-.6, ...(d.posts ? POST : NOSE)].flatMap(k => [d.from - k, d.to + k]))].map(s => C.clamp(s, 0, long)), line = lean(whole, marks, keep);
  const at = C.distances(line), total = at[at.length - 1], right = C.sideways(line, 'right'), way = along(line);
  // (A guard's free end leans, and beside a door it is no board but a small ramp: it climbs out of the deck over four metres, .8 wide on top, with leaning sides, and only then draws in to the guard. What stops a board is an upright face, met at its
  // foremost corner: here that corner lies inside the ramp, under the wheels of whoever comes straight at it, and when he comes down off the ramp the guard is beside him and leads him along. Beside a post it just begins
  // behind the post.)
  const free = (s: number, e: Edge): number => Math.min(s, total - s, ...ends(e).map(([a, b]) => s < a ? a - s : s > b ? s - b : 0)), post = (s: number, e: Edge): number => Math.min(99, ...doors.filter(d => d.posts && d.side === e).map(d => s < d.from ? d.from - s : s > d.to ? s - d.to : 0));
  const guard = (s: number, e: Edge): number => { const p = post(s, e); return GUARD * (p < 9 ? p > .85 ? 1 : 0 : C.clamp(free(s, e) / CLIMB, 0, 1)); }, slack = (s: number, e: Edge): number => post(s, e) < 9 ? 0 : C.clamp((9 - free(s, e)) / 3.6, 0, 1) * C.clamp(free(s, e) / CLIMB, 0, 1);
  const turns = (d: Door, u: number): number => d.posts ? u < 3.9 ? C.lerp(.35, -.36, C.clamp((u - .9) / 3, 0, 1)) : -.36 * C.clamp((9 - u) / 3.8, 0, 1) : .3 * C.clamp((9 - u) / 3.6, 0, 1);
  const flare = (s: number, e: Edge): number => doors.reduce((v, d) => d.side !== e ? v : v + (s <= d.from ? turns(d, d.from - s) : s >= d.to ? turns(d, s - d.to) : turns(d, 0) * C.ramp(Math.min(s - d.from, d.to - s), .6, 0)), rotten ? .42 * C.ramp(Math.abs(s - rotten[1]), 4.5, 0) : 0);
  const tilt = (i: number): number => { const s = lies === 'first' ? at[i] : total - at[i], p = line.points[i]; return (head(p[0], p[2] + right[i][1]) - head(p[0], p[2])) * C.ramp(s, 9, 2.4); };
  // (where there is no guard its rim leans, inside and out, by more than 12 degrees: any steeper, on a slope, even two centimetres of it are a wall to whoever meets their lower end)
  const low = (h: number): number => 1 - C.clamp((h - .02) / .08, 0, 1);
  const runs: Stretch[] = rotten ? [[0, rotten[0]], [rotten[1], total]] : [[0, total]], near = (s: number): number => at.reduce((k, v, i) => Math.abs(v - s) < Math.abs(at[k] - s) ? i : k, 0);
  runs.forEach(([a, b], n) => { const from = near(a), [deck, side, outer, inner, flank, belly] = skin(n); z.loft(n ? `${name} ${n + 1}` : name, [inner, side, deck, side, outer, flank, belly, belly, flank], C.between(line, from, near(b)), (_t, _p, k) => {
    const s = at[from + k], q = tilt(from + k), d = Math.max(.42, deep(s));
    /** One side of it: its guard's height, how far out that stands, where its foot is inside, and outside. */
    const side = (e: Edge): readonly [number, number, number, number, number] => { const h = Math.max(.02, guard(s, e)), H = HALF + flare(s, e), k = h > .03 ? slack(s, e) : 0, by = doors.some(d => d.side === e && s > d.from - 9.1 && s < d.to + 9.1), on = by ? .3 * k : 0; return [h, H + on, Math.min(HALF - .1, H - RIM - on - (by ? 1.1 : .5) * h * k), Math.max(H, HALF) + BULGE * h / GUARD * C.clamp(d - .4, 0, 1) + .12 * low(h) + on + (by ? .5 * k : 0), H - RIM + .12 * low(h) - on]; };
    const [r, R, r0, r1, r2] = side('right'), [l, L, l0, l1, l2] = side('left');
    return ([[R, r], [r2, r], [r0, 0], [-l0, 0], [-l2, l], [-L, l], [-l1, -.38], [0, -d], [r1, -.38]] as const).map(([x, y]): Rib => [x, y + x * q]);
  }, { crease: 12, capPaint: flank }); });
  // (the wall within, low and in short pieces: on a slope each counts as high as its upper end)
  for (const { side: e, from, to } of doors.filter(d => !d.posts)) for (const [s0, w] of [[from, -1], [to, 1]] as const) for (const x of [HALF - RIM, HALF]) {
    const row = (up: number): Point[] => [4.6, 5.7, 6.9, 8.1, 9.3].map(u => { const s = C.clamp(s0 + w * u, 0, total); return way(s, (e === 'right' ? 1 : -1) * (x + flare(s, e)), up); }); if (w < 0 ? s0 > 9.5 : s0 < total - 9.5) z.put('Guards, felt', 'timber-white', net([row(0), row(.42)], 1, (c, r) => [c, r]), { ...FELT, rock: true });
  }
  for (const e of ['left', 'right'] as const) {
    const side = e === 'right' ? 1 : -1;
    let run: Point[] = [], n = 0; const end = (): void => { if (run.length > 1) z.rail(C.curve(run), { bare: true, name: `${name}, ${e} edge${n++ ? ` ${n}` : ''}` }); run = []; };
    // (one grinds on a guard from where its wedge is over: the end of such a line is a bar to whoever rolls up on the wedge beside it. Over the rotten part the line is the rail)
    line.points.forEach((p, i) => { const s = at[i], over = !!rotten && s > rotten[0] - 7.5 && s < rotten[1] + 7.5, h = Math.max(guard(s, e), over ? RAIL : 0), x = side * (GRIND + flare(s, e)); if (!over && (post(s, e) < 9 ? post(s, e) < 3.8 : free(s, e) < 8.9)) end(); else run.push([p[0] + right[i][0] * x, p[1] + h + x * tilt(i), p[2] + right[i][1] * x]); }); end();
    if (rotten) {
      const part = C.part(line, rotten[0] - 1.3, rotten[1] + 1.3), from = rotten[0] - 1.3, long = C.lengthOf(part), edge = C.offset(part, t => GRIND + flare(from + t * long, e), e), own = C.distances(edge); z.tube('Rails', 'rail', C.thinned(C.raise(edge, RAIL - .085), .06), .085, { sides: 4, solid: false });
      z.loft('Beams', 'timber-white', C.thinned(C.offset(C.part(line, rotten[0] - .1, rotten[1] + .1), GRIND - .2, e), .16), [[.16, -.58], [.16, -.16], [-.16, -.16], [-.16, -.58]], { solid: false });
      z.repeat(Array.from({ length: Math.floor((own[own.length - 1] - 2) / 3.8) }, (_, i): Stand => { const p = C.pointAt(edge, 2.4 + i * 3.8, own); return [p[0], p[1], p[2]]; }), w => w.put('Chairs', 'iron', tube(C.curve([[0, -.4, 0], [0, RAIL - .1, 0]]), .07, 3, false), SEEN), ORIGIN);
    }
  }
  return line;
}
/** The bents under these stretches of a track (works.ts lays them with a road of its own; that goes on a plan nobody keeps). They come in eight heights: each is made a little smaller, so that none of them hangs
 * down through the deck it stands on. There are none in the Slot, where people ride the sea wall, on the Exit, or in the way of whoever crosses the promenade. */
const reach = new Map<Prop, number>(), deepOf = (prop: Prop): number => { let d = reach.get(prop); if (d === undefined) { const own = new ParkPlan(); prop(own.zone('')); d = -Math.min(...own.components().flatMap(c => (c.vertices ?? []).filter((_, i) => i % 3 === 1).map(y => c.p[1] + y))); reach.set(prop, d); } return d; };
function legs(site: Site, line: Curve, stretches: readonly Stretch[], wide: number = TRACK): void {
  const fitted = { props: { stand: (prop: Prop, ...places: readonly Stand[]): void => site.props.stand(prop, ...places.map(([x, y, q, b = 180]): Stand => { const low = Math.min(...[-.6, .6].map(e => groundAt(x + Math.cos(b * RAD) * e * wide, q + Math.sin(b * RAD) * e * wide))); return [x, y, q, b, Math.round(C.clamp((y - low + .3) / deepOf(prop), .76, 1) * 1000) / 1000]; })) } } as unknown as Site;
  for (const [a, b] of stretches) trestle(fitted, new ParkPlan().zone('nowhere'), 'Legs', C.part(line, a, b), { wide, foot: groundAt });
}
/** Where people cross under it, it stands on one leg alone, the left one (-1) or the right, and leans on a crutch. */
function crutch(z: Zone, way: Way, s: number, e: 1 | -1 = -1): void {
  const top = way(s)[1], low = groundAt(way(s, 3.6 * e)[0], way(s, 3.6 * e)[2]), down = low - top, bars: [Point, Point, number][] = [[way(s, 2.7 * e, -.6), way(s, 3.5 * e, down), .44], [way(s, -2.6 * e, -.8), way(s, 3.2 * e, down * .9), .34], [way(s, 2.9 * e, down * .5), way(s, -.2 * e, down * .42), .26], [way(s, -2.9, -.7), way(s, 2.9, -.7), .36]];
  for (const [a, b, w] of bars) strut(z, 'Crutches', 'timber-white', a, b, w);
}
/** Sheets of new plywood nailed over the old boards, each from so many metres along the track to so many, and from one side to the other (metres to the right of its middle). */
const patches = (z: Zone, line: Curve, ...sheets: readonly (readonly [from: number, to: number, left: number, right: number])[]): void => sheets.forEach(([from, to, a, b], i) => z.loft('Patches', 'ply', C.part(line, from, to), [[b, .042 + .012 * (i % 2)], [a, .042 + .012 * (i % 2)]], { closed: false, solid: false }));

// ---- what grows on the beast --------------------------------------------------------------------------------------------------------------------
/** ROTTEN BOARDS over the two beams, from `from` to `to` metres along the track: pale, crooked, some cracked off short, one here and there gone; each by itself, and seen from below too. What the wheels feel of them
 * is one unseen slab. */
function rottenBoards(w: Zone, way: Way, from: number, to: number, seed: number): void {
  const WIDTH = .84, n = Math.round((to - from) / .95), step = (to - from) / n, paints = ['loose', 'loose-pale', 'loose-dark'];
  for (let i = 0; i < n; i++) {
    const r = (k: number): number => dice(seed * 31 + i * 7.7 + k * 3.3); if (r(0) < .07) continue; const s = from + (i + .5) * step, skew = (r(1) - .5) * .5, l = HALF - .05 + (r(2) - .4) * .5, e = r(3) < .16 ? .35 + r(4) : HALF - .05 + (r(4) - .4) * .5, turn = r(5) < .5 ? 1 : -1, half = WIDTH * (.42 + .1 * r(6)), lift = (k: number): number => .02 + (r(k) - .3) * .07;
    const at = (x: number, d: number, up: number): Point => way(s + d + skew * x / 6, x * turn, up), top = [at(-l, -half, lift(7)), at(e, -half, lift(8)), at(e, half, lift(8)), at(-l, half, lift(7))], low = top.map(([x, y, q]): Point => [x, y - .14, q]), out = surface(), quad = (p: readonly Point[], look: V): void => { const f = out.positions.length / 3; for (const c of p) { out.positions.push(...c); out.normals.push(...look); out.uvs.push(0, 0); } out.indices.push(f, f + 1, f + 2, f, f + 2, f + 3); };
    const b = way.bearing(s) * RAD, d: V = [Math.sin(b), 0, -Math.cos(b)]; quad(top, [0, 1, 0]); quad(low, [0, -1, 0]); quad([top[0], top[1], low[1], low[0]], [-d[0], 0, -d[2]]); quad([top[2], top[3], low[3], low[2]], d); if (l + e < 5) quad([top[1], top[2], low[2], low[1]], [-d[2] * turn, 0, d[0] * turn]);
    w.put('Rotten boards', paints[Math.floor(r(9) * 3)], faced(out), SEEN);
  }
  w.loft('Rotten boards, felt', 'loose', C.curve(Array.from({ length: 4 }, (_, i) => way(C.lerp(from, to, i / 3)))), [[HALF - .05, -.3], [HALF - .05, 0], [-HALF + .05, 0], [-HALF + .05, -.3]], { closed: false, visible: false, shadow: false });
}
/** A bent that people ride through, 17 m tall: two posts that rake apart, and all that holds them together is high up. (Its feet stand deep in the sea: nobody sees how deep.) */
const GATE: Prop = z => { const s = surface(), leg = (e: number, y: number): Point => [e * (2.66 - y * .118), y, 0]; for (const e of [-1, 1]) for (const [a, b, w] of [[leg(e, 0), leg(e, -17), .44], [leg(e, -.4), leg(-e, -3.3), .22]] as const) merge(s, beam(a, b, w, w, false)); for (const y of [-.14, -3.4]) merge(s, beam(leg(-1.08, y), leg(1.08, y), .3, .34)); z.put('Gate bents', 'timber-white', s, SEEN); };
const GATES = [188.6, 195.8, 214.2, 222.2] as const;
/** One that stands on its left leg alone (they are drawn looking south: his left is the west), so that one rides by on its right. */
const LEANING: Prop = z => { const s = surface(); for (const [a, b, w] of [[[2.7, -.6, 0], [4.1, -19, 0], .44], [[-2.6, -.8, 0], [3.8, -17, 0], .34], [[3.3, -9, 0], [.2, -7.6, 0], .26], [[-2.95, -.66, 0], [2.95, -.66, 0], .36]] as const) merge(s, beam(a, b, w, w, false)); z.put('Gate bents', 'timber-white', s, SEEN); };
/** What still hangs of a bent that burnt through: its head, under y 0. */
const HANGING: Prop = z => { const s = surface(), post = (e: number, long: number): void => { merge(s, tube(C.curve([[e * 2.62, 0, 0], [e * (2.62 + long * .06), -long * .7, .05], [e * (2.5 + long * .1), -long, 0]]), t => t > .9 ? .03 : .27 - .1 * t, 4)); }; post(-1, 5.4); post(1, 3.7); merge(s, beam([-3, -.2, 0], [3, -.2, 0], .3, .36)); merge(s, beam([-2.95, -2.9, 0], [2.4, -2.6, 0], .26, .3)); merge(s, beam([2.6, -.5, 0], [-1.3, -2.7, 0], .2, .22, false)); z.put('Hanging bents', 'timber-white', s, SEEN); };
/** One spike of its crest, 1.3 high, thin across, leaning away from the head. */
const SPIKE: Prop = z => z.put('Crest', 'mustard', moved(turned(0, 0, [[.44, 0], [.33, .6], [.03, 1.35]], { sides: 4, from: 0 }), { size: [.62, 1, 1.25], turn: [24, 0, 0] }), SEEN);
/** ... all along its outer flank, large on its humps and small in its dips (but for one stretch, where somebody sits). */
const crest = (z: Zone, way: Way, from: number, to: number, size: (s: number) => number, [a, b]: Stretch = [0, 0], every = 3.7): void => z.repeat(Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every).filter((s, i) => dice(s * 3.1 + i) > .1 && (s < a || s > b)).map(s => stand(way(s, -HALF - .3, .24), way.bearing(s), Math.round(size(s) * (.86 + .28 * dice(s)) * 100) / 100)), SPIKE, ORIGIN);
/** A RIB CAGE, one hoop of it, 7 m high inside: it leans down the slope with the track. */
const OUTLINE = [[2.95, -.55], [3.5, .5], [4.1, 2.3], [4.12, 4.1], [3.4, 5.8], [1.9, 6.85], [0, 7.15]] as const, LEAN = 26, hoop = (x: number, y: number): Point => [x, y * Math.cos(LEAN * RAD), y * Math.sin(LEAN * RAD)];
const RIBS: Prop = z => z.put('Ribs', 'timber-white', tube(C.curve([...OUTLINE.map(([x, y]) => hoop(-x, y)), ...[...OUTLINE].reverse().slice(1).map(([x, y]) => hoop(x, y))]), t => .34 - .1 * Math.sin(t * Math.PI), 4), SEEN);
/** ... and what is left of a broken one, on its left (1) or its right. */
const half = (e: 1 | -1): Prop => z => z.put('Ribs', 'timber-white', tube(C.curve(OUTLINE.slice(0, 6).map(([x, y], i) => hoop(x * e, y - (i === 5 ? .3 : 0)))), t => .34 - .28 * t ** 3, 4), SEEN);

/** One of the skaters' bulbs. */
const BULB: Prop = z => z.put('Bulbs', 'bulb', ball(.18, { sides: 5, rings: 2 }), FLAT);

/** A LIMB along places in space, pale on the side that looks at what it `holds`; with `cups`, a row of suckers there, so many of its radii apart. */
function limb(z: Zone, name: string, [skin, belly, cup]: readonly [string, string, string?], line: readonly V[], thick: (t: number) => number, holds: (p: V, t: number) => V, { cups = 0, sides: N = 8 }: { cups?: number; sides?: number } = {}): void {
  const n = line.length, parts = [surface(), surface()], suckers = surface(), frames = line.map((p, i) => { const t = i / (n - 1), d = unit(sub(line[Math.min(n - 1, i + 1)], line[Math.max(0, i - 1)])), h = sub(holds(p, t), p), m = unit(plus(h, d, -dot(h, d))); return { p, d, m, side: cross(d, m), r: thick(t) }; });
  for (const s of parts) for (const { p, m, side, r } of frames) for (let k = 0; k < N; k++) { const q = (k + .5) / N * 2 * Math.PI, out = plus([m[0] * Math.cos(q), m[1] * Math.cos(q), m[2] * Math.cos(q)], side, Math.sin(q)); s.positions.push(...plus(p, out, r)); s.normals.push(...out); s.uvs.push(0, 0); }
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + (k + 1) % N; parts[k === 0 || k >= N - 2 ? 1 : 0].indices.push(a, b, b + N, a, b + N, a + N); }
  let run = 0, next = cups; for (let i = 1; cups && i < n; i++) { const a = frames[i - 1], b = frames[i], l = Math.hypot(...sub(b.p, a.p)); for (; next < run + l; next += Math.max(.5, cups * C.lerp(a.r, b.r, .5))) { const f = (next - run) / l, r = C.lerp(a.r, b.r, f), m = unit(mix(a.m, b.m, f)); merge(suckers, disc(plus(mix(a.p, b.p, f), m, r * .96), m, r * .5, .05, 6, false)); } run += l; }
  z.put(name, skin, faced(parts[0]), SEEN); z.put(`${name}, belly`, belly, faced(parts[1]), SEEN); if (cups) z.put(`${name}, suckers`, cup ?? belly, suckers, FLAT);
}
/** A rag of skin between rows of places, seen from both sides: green outside, a boarding of laths within. */
const rag = (z: Zone, rows: readonly (readonly Point[])[], within: V): void => { const way = (out: 1 | -1, shift: number): Surface => net(rows.map(r => r.map((p): Point => plus(p, unit(sub(within, p)), shift))), out, (c, r) => [r * 2.3, c * 2.2]), s = way(1, 0), looks = [0, 1, 2].reduce((v, k) => v + s.normals[k] * (s.positions[k] - within[k]), 0) > 0 ? 1 : -1; z.put('Rags', 'green-trim', way(looks, 0), SEEN); z.put('Rags', 'deck-pale-uv', way(-looks as 1 | -1, .06), SEEN); };

// ---- who has been waiting -----------------------------------------------------------------------------------------------------------------------
/** A PASSENGER, sitting on y 0 and looking south: nothing but bones by now, and both arms still up. */
const PASSENGER: Prop = z => {
  const s = surface(), bone = (r: number, ...p: readonly Point[]): void => { merge(s, tube(C.curve(p), r, 3, false)); };
  merge(s, moved(turned(0, 0, [[.12, -.32], [.28, -.06], [.25, .2], [0, .34]], { sides: 6 }), { size: [1, 1, 1.08], at: [0, 1.28, .04] })); bone(.07, [0, 0, 0], [0, 1, 0]); for (const [y, w] of [[.5, .21], [.78, .25]] as const) merge(s, moved(turned(0, 0, [[1, -.06], [1, .06]], { sides: 4, from: 0 }), { size: [w, 1, .15], at: [0, y, .03] }));
  for (const e of [-1, 1]) { bone(.055, [e * .2, .84, 0], [e * .5, 1.3, .1], [e * .44, 1.9, .16]); merge(s, disc([e * .45, 2.02, .16], [0, -.2, 1], .15, .02, 5, false)); }
  z.put('Passengers', 'sheet', s, SEEN); for (const e of [-1, 1]) z.put('Passengers', 'spray-black', disc([e * .115, 1.36, .29], [e * .25, 0, 1], .085, .03, 5, false), FLAT); z.put('Passengers', 'spray-black', disc([0, 1.13, .22], [0, -.3, 1], .075, .03, 4, false), FLAT);
};
const SEATS: readonly V[] = [[-.42, 1.06, -.66], [.42, 1.06, -.66]];
/** (it was built for people of the rider's size) */
const BIG = 1.4;
/** (the skaters painted the train again before they pushed it out there) */
const AFRESH = { 'green-trim': 'loose-green', plaster: 'new-pale', mustard: 'rail', 'white-trim': 'sheet', red: 'spray-red', night: 'spray-black', dark: 'spray-black', glass: 'tarp' } as const;

// ---- THE SERPENT -------------------------------------------------------------------------------------------------------------------------------
/** Out and home again. At the crest their first and last metre go straight, so that the two edges meet all along; on the pier's head they run on into the deck: an upright end there, however low, is a wall to whoever
 * comes down it. */
const LOW = head(0, HOME.points[0][2]) - .13, last = SERPENT.points[SERPENT.points.length - 1], first = HOME.points[0];
const OUT: Curve = C.curve([SERPENT.points[0], [-8.1, SERPENT.points[0][1] - .01, SERPENT.points[0][2]], ...SERPENT.points.slice(1), [last[0] + 1.6, LOW, last[2]]]), IN: Curve = C.curve([[first[0] - 1.6, LOW, first[2]], ...HOME.points.slice(0, -1), [8.1, 24, 92], HOME.points[HOME.points.length - 1]]);
const s1 = (x: number, q: number): number => C.reach(OUT, x, q).s, s2 = (x: number, q: number): number => C.reach(IN, x, q).s;
const ROTTEN: Stretch = [168, 214], SPANS = 6;

/** A SIGN about its own middle, read from the south: a board so wide and high, with words on it (and on its back). */
function sign(z: Zone, [wide, high]: readonly [number, number], text: string, size: number, o: { board?: string; edge?: string; paint?: string; back?: string } = {}): void {
  const { board: face = 'white', edge = 'green-trim', paint = 'navy' } = o; board(z, 'Signs', { top: face, side: edge }, [-wide / 2, 0, .08], [wide / 2, 0, .08], high, .16, { up: [0, 0, 1], closed: true });
  written(z, 'Words', text, [0, -size / 2, .1], 180, size, paint); if (o.back) { written(z, 'Words', o.back, [.25, -size * .4, -.1], 0, size * .8, 'sheet', .12); // (the kit's letters have no question mark)
    const u = -.25 - lettersWide(o.back, .12) * size * .4 - size * .2, hook = (r: number): Point[] => Array.from({ length: 7 }, (_, i) => { const a = (165 - i * 36) * RAD; return [u - Math.cos(a) * r, .14 + Math.sin(a) * r, 0]; }); const rows = [[...hook(.27), [u - .065, -.14, 0]], [...hook(.14), [u + .065, -.14, 0]]] as Point[][]; z.put('Words', 'sheet', moved(net(rows, 1, (c, r) => [c, r]), { at: [0, 0, -.11] }), FLAT); z.put('Words', 'sheet', moved(cutout([[-.07, -.36], [.07, -.36], [.07, -.22], [-.07, -.22]], .01).front, { turn: [0, 180, 0], at: [u, 0, -.11] }), FLAT); }
}
/** Where a sign stands on a track: across it at `s`, its middle so far to the right and so high, a little crooked, for whoever comes along. */
const across = (z: Zone, way: Way, s: number, x: number, y: number, tip = 0): Zone => { const b = way.bearing(s) * RAD; return tipped(tipped(z, { turn: [0, -way.bearing(s), 0], at: [way(s)[0] + Math.cos(b) * x, way(s)[1] + y, way(s)[2] + Math.sin(b) * x] }), { turn: [0, 0, tip] }); };
/** A gate of two posts and a bar over the way, for a sign to hang on. */
function gate(z: Zone, way: Way, s: number, y: number): void {
  for (const e of [-1, 1]) strut(z, 'Gates', 'timber-white', way(s, e * (HALF + .3), -.5), way(s, e * (HALF + .42), y + .32), .3);
  timber(z, 'Gates', 'timber-white', way(s, -HALF - .9, y + .28), way(s, HALF + .9, y + .34), .3, .34);
}
function serpentTrack(site: Site, z: Zone): void {
  // (at its foot its right side is open too: there whoever comes by the low road rolls in, and through the KEEP OUT like everybody else)
  const by = s1(-74.4, 53) - DOOR[0], line = road(z, 'Serpent', OUT, { doors: [{ side: 'right', from: DOOR[0] + by, to: DOOR[1] + by }, { side: 'right', from: s1(-41.4, -86.2), to: C.lengthOf(OUT) }], keep: [[DOOR[0] + by, DOOR[1] + by]], rotten: ROTTEN, lies: 'last', deep: s => s > ROTTEN[1] - 1 ? .42 : 1.25 * C.ramp(s, 0, 8), skin: n => n ? PLY : BEAST }), way = along(line);
  legs(site, OUT, [[33.6, 41.6], [68.4, 76.4], [91.2, 153.4]]); for (const s of [24, 50.4]) crutch(z, way, s);
  // (the fire ate the bents under the rotten part through: their heads hang from the track, their feet stand in the sea; between those that are left runs the low road)
  const eaten = [174.6, 181.4, 202, 208]; z.repeat(eaten.map(s => stand(way(s, 0, -.5), way.bearing(s))), HANGING, ORIGIN); for (const s of eaten) for (const e of [-1, 1]) { const p = way(s, e * (6 + dice(s + e) * 1.6)); site.props.stand(PILE_STUB, [p[0], SEA, p[2], dice(s * 3 + e) * 360, .8 + dice(s * 7 + e) * .6]); }
  z.repeat(GATES.map(s => stand(way(s, 0, -.42), way.bearing(s))), GATE, ORIGIN); z.repeat([160.6, 167.4, 230.4, 238.6].map(s => stand(way(s), way.bearing(s))), LEANING, ORIGIN); lowRoad(z, way);
  // the skaters' repairs
  patches(z, line, [.2, 5.4, -1.6, 1.7], [13, 18.2, -2.7, .4], [20.5, 26, -.4, 2.7], [33.6, 41, -2.2, 1.2], [47, 52.6, -.8, 2.7], [58, 63.4, -2.7, -.2], [68, 72.6, -1.4, 1.6], [79.4, 90, 0, 2.8], [101, 106.6, -2.7, .6], [113, 117.4, -.6, 2], [126, 133.6, -1.8, 1.8], [140, 144.4, -2.7, 0], [150, 156, -.8, 2.7], [161.4, 167.8, -2.2, 1.6]);
  crest(z, way, 48, 165, s => .8 + .5 * C.ramp(way(s)[1], 6, 10));
  // ITS RIBS over the first drop: its skin has gone but for a few rags, and he falls through it with the sun between them
  const at = [8.4, 12.8, 17.2, 21.6, 26, 30.4, 34.8, 39.2, 43.6], size = (i: number): number => 1.1 - .016 * i, HOOP = [...OUTLINE.map(([x, y]) => [-x, y] as const), ...[...OUTLINE].reverse().slice(1)];
  /** A place on the `i`th of them (or between two), `k` of the twelve steps round from its left foot, so far outside it. */
  const rib = (i: number, k: number, out = .3): Point => { const one = (n: number): V => { const [a, b] = [HOOP[Math.floor(k)], HOOP[Math.min(12, Math.floor(k) + 1)]], f = k % 1, x = C.lerp(a[0], b[0], f), y = C.lerp(a[1], b[1], f), l = Math.hypot(x, y - 3) || 1, [u, v, w] = hoop(x + x / l * out, y + (y - 3) / l * out).map(q => q * size(n)), p = way(at[n]), t = way.bearing(at[n]) * RAD; return [p[0] + Math.cos(t) * u + Math.sin(t) * w, p[1] + v, p[2] + Math.sin(t) * u - Math.cos(t) * w]; }; return i % 1 ? mix(one(Math.floor(i)), one(Math.ceil(i)), i % 1) : one(i); };
  const place = (i: number): Stand => stand(way(at[i]), way.bearing(at[i]), Math.round(size(i) * 1000) / 1000); z.repeat([0, 1, 2, 4, 5, 7].map(place), RIBS, ORIGIN); z.repeat([3, 8].map(place), half(-1), ORIGIN); z.repeat([6].map(place), half(1), ORIGIN);
  z.tube('Spine', 'timber-white', C.curve(at.slice(0, 8).map((_, i) => rib(i, 6, .2))), t => .36 - .14 * t, { sides: 4, solid: false });
  z.repeat([.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].map(i => { const p = rib(i, 6, .3), b = way.bearing(at[Math.round(i)]); return stand(p, b, Math.round((1.5 - i * .1) * 100) / 100); }), SPIKE, ORIGIN);
  for (const [i, a, f, b] of [[0, [.8, 2.6, 4.4, 6], 1, [1, 2.6, 4.3, 5.5]], [1, [1, 2.6, 4.3, 5.5], .75, [2.2, 3, 4.1, 4.8]], [0, [7.4, 8.8, 10.2, 11.4], .7, [8.4, 9.2, 10, 11]], [2, [4.4, 5.3, 6.2, 7.2], 1, [5.2, 5.7, 6.2, 6.6]], [4, [.8, 1.7, 2.7, 3.9], .8, [1, 1.6, 2.2, 2.8]], [5, [2.4, 3.2, 4, 4.8], .6, [2.8, 3.2, 3.8, 4.1]]] as const) rag(z, [a.map(k => rib(i, k)), a.map((k, n) => rib(i + f * (n % 3 ? .34 : .62), C.lerp(k, b[n], .5))), b.map((k, n) => rib(i + f * (n % 2 ? 1 : .8), k))], way(at[i] + 2.2, 0, 3));
  // (the skaters have screwed bulbs into them)
  z.repeat(at.slice(0, 8).flatMap((_, i) => (i === 3 ? [7, 8.4, 9.6] : i === 6 ? [2.6, 3.9, 5] : [2.6, 4.2, 5.4, 6.6, 7.8, 9.4]).filter(k => dice(i * 7 + k * 3) > .16).map(k => stand(rib(i, k, -.42), 0))), BULB, ORIGIN);
  // what the park had to say to its passengers, and what the skaters say
  gate(z, way, 6.4, 7); sign(across(z, way, 6, 0, 6.25, 1.6), [6.5, 1.4], 'SIT DOWN', .92); gate(z, way, 74.6, 7); sign(across(z, way, 74.2, 0, 6.2, -2.4), [6.5, 1.4], 'I MEAN IT', .92);
  for (const x of [-4.1, -7.9]) strut(z, 'Sheet of ply', 'new', way(161, x, -.9), way(161, x - .1, 3.3), .16); timber(z, 'Sheet of ply', 'new', way(161, -2.4, -.8), way(161, -8.4, -.6), .18, .24); sign(across(z, way, 160.8, -6, 2.1, 5), [5, 1.7], 'OH WELL', .84, { board: 'ply', edge: 'new', paint: 'spray-red' });
  // the rotten boards, span by span: each creaks for half a second under him and is gone behind him
  for (let i = 0, l = (ROTTEN[1] - ROTTEN[0]) / SPANS; i < SPANS; i++) z.wreck(`Rotten span ${i + 1}`, { does: 'gives', hold: .55, back: 18 }, w => rottenBoards(w, way, ROTTEN[0] + l * i, ROTTEN[0] + l * (i + 1), 5 + i));
  oldTrack(site, z);
  site.props.stand(GULL, stand(way(6.4, 2.1, 7.5), 130), stand(way(74.6, -2.6, 7.45), 80), stand(way(74.6, -1.5, 7.48), 200), stand(way(112, -HALF - .34, 1.5), 60)); site.props.stand(GULL_CROSS, stand(way(160.8, -7.6, 3.1), 190)); site.props.stand(SHOES, stand(way(74.4, -3.68, 7.1), way.bearing(74) + 90));
  site.props.stand(WEEDS, stand(way(52, 2.6), 40, .8), stand(way(97, -2.5), 200, .7), stand(way(121, 2.55), 310, .8));
  // KEEP OUT: the boards somebody nailed over the way into the ballroom
  const x = -34.4, y = (q: number): number => head(x, q) + .02; z.wreck('Keep out', { does: 'smashes', speed: 10, back: 25 }, w => { nailedBoards(w, 'Keep out boards', [x, y(-89.6), -89.6], [x, y(-82.8), -82.8], 4.6, { crossed: true, seed: 5, side: 'loose-dark' }); written(w, 'Keep out letters', 'KEEP OUT', [x - .5, y(-86.2) + 1.7, -86.2], 270, 1.15, 'spray-red', .13); });
  for (const [q, k] of [[-90.2, -1], [-82.2, 1]] as const) { strut(z, 'Portal', 'timber-white', [x + .3, y(q) - .3, q], [x + .3, y(q) + 5.4, q + k * .1], .5); strut(z, 'Portal', 'timber-white', [x + .4, y(q) + 3.4, q], [x + 2.9, y(q) - .1, q + k * .5], .3); } timber(z, 'Portal', 'timber-white', [x + .3, y(-86) + 5.5, -91.2], [x + .3, y(-86) + 5.2, -81.2], .5, .6);
}

/** THE LOW ROAD. Everybody goes through the rotten boards once, so the skaters have laid a road under them: ply on oil drums, from the beach out between the beast's legs to where the boards hang, then up between its
 * legs to the pier's head, along the brink there and in beside the foot of the big one. Whoever drops in lands on it and rolls on into the ballroom; whoever lies in the water gets on to it wherever he likes: from both its
 * edges a slope nobody sees goes down under the sea. */
const FLOAT = SEA + .6;
function lowRoad(z: Zone, track: Way): void {
  const over = (s: number, x: number): C.Knot => { const p = track(s, x); return [p[0], p[2]]; }, plan = C.spline([[-84.6, 2], [-84.6, -4], [-84.9, -13], [-86.2, -22.4], over(169, 1.3), over(177, -.6), over(185, -.8), over(193, -.6), over(201, -.3), over(209, 0), over(217, 0), over(225, 0), [-58.6, -81.9], [-54, -81.2], [-49.8, -80.7], [-45.6, -80.8]], { step: .5 });
  const run = C.distances(plan), to = (x: number, q: number): number => C.reach(plan, x, q).s, edge = to(-61.1, -81.1), CLIMBS = 34, foot = edge - CLIMBS, SOFT = 6.5, top = head(0, -81.1) + .03, k = (top - FLOAT) / (CLIMBS - SOFT);
  /** How high it lies: out of the sand, level on its drums, up in one even slope with a soft foot and a soft crest, and on along the deck. */
  const high = (s: number): number => { const p = C.pointAt(plan, s, run), u = s - foot; return s > edge ? head(p[0], p[2]) + .03 : u > 0 ? FLOAT + (u < SOFT ? k * u * u / (2 * SOFT) : u < CLIMBS - SOFT ? k * (u - SOFT / 2) : top - FLOAT - k * (CLIMBS - u) ** 2 / (2 * SOFT)) : C.lerp(FLOAT + .2, FLOAT, C.clamp(s / 7.5, 0, 1)); };
  const wide = (s: number): number => C.lerp(C.lerp(2.1, 3.3, C.ramp(s, to(-85.6, -19), to(-88.4, -32))), C.lerp(2.6, 1.9, C.ramp(s, edge + 1, edge + 7)), C.ramp(s, foot, foot + 12)), at = (s: number, x = 0, y = 0): Point => { const p = C.pointAt(plan, s, run), a = C.pointAt(plan, s - .6, run), b = C.pointAt(plan, s + .6, run), l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [p[0] - (b[2] - a[2]) / l * x, high(s) + y, p[2] + (b[0] - a[0]) / l * x]; };
  const line = (...s: readonly number[]): Curve => C.curve(s.map(v => at(v))), long = run[run.length - 1], WATER = [7.5, 14, 20.5, 26, 31.5, 37, 43, 49, 55].filter(s => s < foot - 3), RISE = [0, 2.2, 4.4, 6.5, 10.6, 14.7, 18.8, 23, 27.5, 29.7, 31.9].map(v => foot + v), DECK = [edge, edge + 1.6, edge + 5, edge + 8.6, edge + 12.4, long];
  // (where it bends on to the head it is wider on the inside: whoever comes down it at speed cuts that corner)
  const more = (s: number): number => 1.8 * C.ramp(Math.abs(s - edge - .5), 10, 2);
  // (on the head it leans with the deck, which goes down to the shore)
  const lean = (s: number): number => { const [a, b] = [at(s, -1), at(s, 1)]; return (head(b[0], b[2]) - head(a[0], a[2])) / 2 * C.ramp(s, edge - 7, edge); }, all = [0, 3.8, ...WATER, ...RISE, ...DECK];
  const sheet = (name: string, paint: string | readonly string[], s: readonly number[], ribs: (v: number, w: number) => readonly Rib[], o: PutOptions & { faces?: 'down' } = {}): void => z.loft(name, paint, line(...s), (_t, _p, i) => ribs(s[i], wide(s[i])).map(([x, y]): Rib => [x, y + x * lean(s[i])]), { closed: false, crease: 12, ...o });
  sheet('Low road', 'ply', all, (v, w) => [[w + more(v), 0], [-w, 0]], { rock: true }); sheet('Low road, sides', ['new', 'ply-dark', 'new'], all, (v, w) => [[-w, 0], [-w, -.2], [w + more(v), -.2], [w + more(v), 0]], { ...SEEN, faces: 'down' });
  // what the wheels, and the swimmers, feel of its edges
  for (const e of [-1, 1]) sheet('Low road, shore', 'ply', [7.5, 20.5, 31.5, 43, 55, foot + 6.5].filter((s, i, a) => i === a.length - 1 || s < foot - 2), (v, w) => { const d = high(v) - FLOAT; return [[e * w, 0], [e * (w + 3 + d), -2.3 - d]]; }, { ...FELT, rock: true });
  { const s = foot + 6.5, w = wide(s), d = high(s) - FLOAT; z.put('Low road, shore', 'ply', net([[at(s, -w), at(s, w)], [at(s, -w - 3 - d, -2.3 - d), at(s, w + 3 + d, -2.3 - d)]], 1, (c, r) => [c, r]), { ...FELT, rock: true }); }
  // its drums, and what carries it further up
  z.repeat(WATER.flatMap((s, i) => i ? [-1, 1].map(e => { const p = at(s + (e > 0 ? 1.6 : -1.2), e * (wide(s) - .1), -.62); return stand(p, track.bearing(170) + dice(s + e) * 16, .92 + .2 * dice(s * 3 + e)); }) : []), DRUMS, ORIGIN);
  for (const s of GATES.slice(2, 4)) { const m = C.reach(plan, ...([track(s)[0], track(s)[2]] as const)).s, y = high(m) - .4 - track(s)[1], w = 2.66 - (y + .42) * .118; timber(z, 'Low road, beams', 'timber-white', track(s, -w - .5, y), track(s, w + .5, y), .34, .4); }
  for (const v of [9.4, 15.4]) for (const e of [-1, 1]) strut(z, 'Low road, beams', 'timber-white', at(foot + v, e * 2.1, -.2), at(foot + v + .3 * e, e * 2.7, SEA - 1 - high(foot + v)), .34);
  // (OH WELL, says the sign before the rotten boards)
  for (const v of [9, 15, 21]) { const p = at(foot + v, 0, .05), q = at(foot + v + 1), b = Math.atan2(q[0] - p[0], p[2] - q[2]) / RAD, up = Math.atan2(q[1] + .05 - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])) / RAD; written(tipped(tipped(tipped(z, { turn: [0, -b, 0], at: p }), { turn: [up - 90, 0, 0] }), { turn: [0, 0, (dice(v) - .5) * 12] }), 'Words', 'WELL', [0, -.8, 0], 180, 1.5, 'spray-red', .16); }
}
/** One of the drums it floats on, lying across under its edge. */
const DRUMS: Prop = z => { z.put('Drums', 'spray-red', tube(C.curve([[-.75, 0, 0], [.75, 0, 0]]), .52, 7), SEEN); };

/** THE OLD TRACK did not turn in to the pier's head: it bore away over the sea and climbed a last hill, the highest of them. The fire left the near half of that hill, and on its top the last train of the last evening
 * has hung ever since, with everybody's arms in the air. Whoever comes up the hump before it shakes it loose (long before he is there: so it goes before his eyes), and at last they get their drop. */
const OLD = ((): Curve => { const s = 186, p = C.pointAt(OUT, s), a = C.pointAt(OUT, s - 1), h0 = Math.atan2(p[0] - a[0], -(p[2] - a[2])), R = 36, y = [[0, p[1]], [6, 3.7], [11, 5.3], [16.5, 8.4], [21.5, 10.5], [26, 11.1], [36, 11]] as const;
  const high = (l: number): number => { let k = 1; while (k < y.length - 1 && y[k][0] < l) k++; return C.lerp(y[k - 1][1], y[k][1], (l - y[k - 1][0]) / (y[k][0] - y[k - 1][0])); };
  return C.spline(Array.from({ length: 25 }, (_, i): [number, number, number] => { const l = i * 1.5, h = h0 - l / R; return [p[0] + R * (Math.cos(h) - Math.cos(h0)), p[2] - R * (Math.sin(h0) - Math.sin(h)), (high(Math.max(0, l - 1.5)) + high(l) * 2 + high(Math.min(36, l + 1.5))) / 4]; }), { step: 2 }); })();
function oldTrack(site: Site, z: Zone): void {
  const way = along(OLD), high = (x: number, q: number): number => C.reach(OLD, x, q).y, W = 2, flank = C.offset(C.part(OUT, 194.6, 202), HALF + .85, 'left').points.map(([x, , q]): Point => [x, high(x, q), q]);
  const end = [way(35, W), way(36, 1.3), way(34.4, .6), way(35.8, 0), way(34.6, -.8), way(36, -1.3), way(34.8, -W)], left = Array.from({ length: 12 }, (_, i) => way(33 - i * 1.95, -W)), out = C.plot(C.curve(flank), ...[18, 21, 24, 27, 30, 33].map(l => way(l, W)), ...end, ...left).points.map(([x, , q]): Point => [x, high(x, q), q]), rim: Curve = { closed: true, points: out };
  z.ground('Old track', 'deck-grey-uv', rim, [], { spacing: 3.4, relief: high }); z.face('Old track', 'timber-dark', rim, (_, p) => p[1] - .45, 'out'); underside(z, 'Old track', 'timber-dark', rim, [], .45, { relief: high, spacing: 3.4 });
  for (const e of [-1, 1]) z.tube('Old rails', 'track', C.curve([...[e > 0 ? 15.4 : 12.4, 17, 19.5, 22, 25, 30].map(l => way(l, e * .84, .12)), way(35.4, e * .86, .06), way(37.4, e * 1, -.5 + e * .2), way(38.8, e * 1.3, -2)]), .09, { sides: 4, solid: false });
  legs(site, OLD, [[17.4, way.long]], 2 * W); site.props.stand(SPLINTERS, stand(way(34.4, 0, -.03), way.bearing(34)));
  // the train: its last car stays on the hill; the two before it go over the brink
  const b = way.bearing(31), a = b * RAD, f: V = [Math.sin(a), 0, -Math.cos(a)], brink = way(34.6), tail = tipped(z, { size: BIG, turn: [-4, 180 - way.bearing(25.6), 0], at: way(25.6, 0, .02) }, AFRESH); SERPENT_TAIL(tail); for (const at of SEATS) PASSENGER(tipped(tail, { at }));
  const aside = (b - 36) * RAD, to: Point = [brink[0] + Math.sin(aside) * 13.4, SEA - .7, brink[2] - Math.cos(aside) * 13.4], PITCH = 13; // (it goes head over heels, and to the left, where nothing hides it from him; and comes to lie in the sea, its head out of the water at last)
  z.wreck('The last train', { does: 'topples', pivot: to, from: { turn: 360 - PITCH - 4, axis: [Math.cos(a), 0, Math.sin(a)], move: [brink[0] + f[0] * .3 - to[0], brink[1] + .02 - to[1], brink[2] + f[2] * .3 - to[2]] }, zone: [...along(OUT)(142, 0, 2), 12, 9, 7], hold: .5, seconds: 1.3, back: 40 }, w => {
    const seat = (back: number): Move => { const q = PITCH * RAD; return { size: BIG, turn: [-PITCH, 180 - b, 0], at: [to[0] - f[0] * back * Math.cos(q), to[1] - Math.sin(q) * back, to[2] - f[2] * back * Math.cos(q)] }; };
    for (const [make, back] of [[SERPENT_HEAD, -1.9 * BIG], [SERPENT_CAR, 2.25 * BIG]] as const) { const t = tipped(w, seat(back), AFRESH); make(t); for (const at of SEATS) PASSENGER(tipped(t, { at })); }
  });
}
/** Where the red door's ramp runs into the way home, and where the walk on the castle's walls does (castle.ts lays both to its edge). At both ends of the second stands a leg of the castle's tower. (At the southern end
 * of the first the ramp's own guard begins a little sooner than the door ends: ours does so too, and covers its nose.) */
const door = ([from, to]: readonly [readonly [number, number], readonly [number, number]]) => ({ side: 'right', from: s2(...from), to: s2(...to) } as const), RAMP: Door = { ...door(HOME_DOORS.ramp), to: door(HOME_DOORS.ramp).to - 1.6 }, WALLS: Door = { ...door(HOME_DOORS.walls), posts: true };
function homeTrack(site: Site, z: Zone): void {
  const line = road(z, 'Way home', IN, { doors: [RAMP, WALLS, { side: 'right', from: C.lengthOf(IN) - 9, to: C.lengthOf(IN) }], keep: [[WALLS.from, WALLS.to]], lies: 'first', deep: s => s > 100 && s < 126 ? .42 : 1.2 * C.ramp(s, 4, 14) * C.lerp(1, .5, C.ramp(s, 130, 256)), skin: () => BEAST }), way = along(line); legs(site, IN, [[13, 180.6], [205.8, 212.6]]); crutch(z, way, 257, 1);
  // (over the Exit it leans on the corner of the Exit's own landing)
  for (const [a, b, w] of [[way(232, 2.7, -.6), [35, 0, 81.8], .44], [way(232, -2.6, -.6), [36.7, 13.8, 91], .4], [way(232, 2.8, -9), way(232, -3.4, -4.4), .26], [way(232, -2.9, -.7), way(232, 2.9, -.7), .36]] as [Point, Point, number][]) strut(z, 'Crutches', 'timber-white', a, b, w);
  patches(z, line, [.2, 4, -2.6, 2.2], [17, 23, -2.7, .4], [31, 36.4, -.6, 2.7], [49, 55.6, -2.2, 1], [88, 94.6, -.8, 2.4], [109, 114, -2.6, .4], [129, 134.6, -2.7, -.2], [146, 153, -1, 2.7], [166, 170, -2.4, .4], [181, 188, -1.8, 2], [203, 207.6, -2.7, 0], [219, 226, -.6, 2.7], [240, 246, -2, 1.6], [254, 260.8, -1.7, 1.7]);
  crest(z, way, 18, 236, s => C.lerp(1.15, .5, C.ramp(s, 120, 236)), [161, 166]);
  site.props.stand(GULL, stand(way(63, -HALF + .1, GUARD), 200), stand(way(65, -HALF + .1, GUARD), 330)); site.props.stand(WEEDS, stand(way(136, -2.5), 20, .7), stand(way(172, 2.55), 130, .8), stand(way(214, -2.5), 250, .7));
  // (for the first five seconds there is only the sea. Three boards, a second apart, ask what is asked on every way home)
  for (const [m, text, tip] of [[32, 'ARE WE', 3], [52, 'THERE', -4], [72, 'YET', 5]] as const) { const wide = lettersWide(text, .15) * 1.14 + .7, x = -3.6 - wide / 2; sign(across(z, way, m, x, 2.35, tip), [wide, 1.75], text, 1.14, { board: 'loose-pale', edge: 'loose-dark', paint: 'spray-black' });
    for (const e of [-1, 1]) strut(z, 'Sign legs', 'new', way(m + .24, x + e * wide * .3, -.8), way(m + .24, x + e * wide * .31, 3), .16); timber(z, 'Sign legs', 'new', way(m + .24, -2.4, -.7), way(m + .24, x - wide * .4, -.55), .18, .24); }
  // one of the passengers got off long ago and is still on his way home. He sits at the outside of the bend, where whoever comes out of the castle's tower rides straight at him for two seconds, and holds his sign up over his head
  { const s = 163.5, p = way(s, -4.9, .56), turn = 20 - way.bearing(s), side = tipped(z, { size: 1.55, turn: [0, turn, 0], at: p }); PASSENGER(side); side.put('Cap', 'spray-red', moved(turned(0, 0, [[.31, 0], [.24, .1], [.2, .24], [0, .26]], { sides: 7 }), { turn: [-8, 0, 10], at: [-.03, 1.5, .02] }), SEEN);
    sign(tipped(z, { turn: [0, turn, 4], at: plus(p, [0, 1, 0], 4.05) }), [4.9, 1.75], 'HOME', 1.24, { board: 'loose-pale', edge: 'loose-dark', paint: 'spray-black' }); site.props.stand(GULL_CROSS, stand(plus(p, [0, 1, 0], 4.94), way.bearing(s) + 150));
    for (const k of [-.8, .8]) timber(z, 'Bench', 'new', way(s + k, -2.6, .36), way(s + k, -6, .46), .2); z.put('Bench', 'ply', moved(beam([-1.5, 0, 0], [1.5, 0, 0], 1.2, .1), { turn: [0, turn, 0], at: way(s, -4.9, .52) }), SEEN); }
  // ITS TAIL leaves the road before its own head, goes over it, and holds up the last word
  const tail = space(([[231.6, -3, -1.1], [235.6, -4.4, .2], [239.8, -5.5, 3.3], [243.4, -4.7, 6.9], [246.2, -1.9, 9], [247.4, 1.5, 9], [247.8, 4.2, 7.6], [247.4, 5.4, 5.6]] as const).map(([s, x, y]) => way(s, x, y)), 1.75).points, inside = way(245, 0, 3.4), thick = (t: number): number => C.lerp(1.12, .24, t ** .85), end = tail[tail.length - 1];
  limb(z, 'Tail', ['green-trim', 'plaster'], tail, thick, () => inside);
  for (let i = 3; i < tail.length - 2; i++) { const out = unit(sub(tail[i], inside)), r = thick(i / (tail.length - 1)); z.put('Tail crest', 'mustard', tube(C.curve([plus(tail[i], out, r * .8), plus(tail[i], out, r * 1.1 + 1 - i * .035)]), t => (.38 - i * .015) * (1.02 - t), 4, false), SEEN); }
  { const d = unit(sub(end, tail[tail.length - 2])), b = way.bearing(247.4) * RAD, f: V = [Math.sin(b), 0, -Math.cos(b)], e = cross(d, f), on = (u: number, v: number, k = 0): Point => plus(plus(plus(end, d, u), e, v), f, k), root = on(-.5, 0), tips = [on(.5, 2.5), on(2.2, 1.7), on(2.9, 0), on(2.2, -1.7), on(.5, -2.5)];
    for (let i = 0; i < 4; i++) { const [p, q] = [tips[i], tips[i + 1]], dip = mix(mix(p, q, .5), root, .3) as Point; for (const k of [1, -1] as const) z.put(`Fluke ${i % 2}`, i % 2 ? 'red' : 'mustard', net([[p, dip, q], [root, root, root]].map(row => row.map((c): Point => plus(c, f, -k * .05))), k, (c, r) => [c, r]), SEEN); } for (const p of tips) z.put('Fluke ribs', 'mustard', beam(root, p, .16, .16, false), SEEN); }
  z.repeat(Array.from({ length: tail.length - 4 }, (_, i) => { const p = tail[i + 3], r = thick((i + 3) / (tail.length - 1)); return stand(plus(p, unit(sub(inside, p)), r + .06), 0); }), BULB, ORIGIN);
  sign(across(z, way, 246.4, -.3, 6.15, 2.2), [7.6, 1.9], 'THE END', 1.24, { paint: 'spray-black', back: 'OR IS IT' }); for (const x of [-2.6, 2.1]) bar(z, 'Sign ropes', 'rust', way(246.4, x, 7), way(246.7, x * .8, 8.4), .05, 3);
}

// ---- THE SKYWAY --------------------------------------------------------------------------------------------------------------------------------
/** A MAST of the Skyway: a slender white post with two green bands, that reaches in under the wire from the east: nothing of it stands over the wire. Gives its axis. */
function mast(z: Zone, i: number, out: number): (t: number) => V {
  const [x, y, q] = POSTS[i], foot: V = [x + out, groundAt(x + out, q), q], top: V = [x + 1.5, y - 1.7, q], at = (t: number): V => [C.lerp(foot[0], top[0], t) + Math.sin(t * Math.PI) * .25, C.lerp(foot[1], top[1], t), q], r = (t: number): number => C.lerp(.52, .27, t);
  z.put('Masts', 'white', tube(C.curve([at(-.02), at(.3), at(.65), at(1), [x + 1.2, y - .8, q], [x + .6, y - .34, q], [x - .06, y - .2, q]]), (_t, _p, k) => k < 4 ? r([0, .3, .65, 1][k]) : .2, 7), { solid: true, rock: true });
  for (const t of [.34, .68]) { const a = at(t); z.turned('Mast bands', 'green-trim', [a[0], a[2]], [[r(t) + .07, -.3], [r(t) + .05, .3]], { y: a[1], sides: 8, solid: false }); } z.turned('Mast bands', 'green-trim', [foot[0], q], [[1.15, -.1], [.8, .35], [.6, 1.1]], { y: foot[1], sides: 8, solid: false });
  z.put('Mast saddle', 'iron', moved(beam([0, 0, -.7], [0, 0, .7], .3, .18), { at: [x, y - .17, q] }), SEEN); return at;
}
function skyway(site: Site, z: Zone): void {
  // (as round as it needs to be: where one jumps on to it, and where it ends; in between nobody comes near it)
  const all = C.lengthOf(WIRE); for (const [a, b, sides] of [[0, 28, 6], [28, all - 14, 3], [all - 14, all, 5]] as const) z.tube('Wire', 'rail', C.thinned(C.part(WIRE, a, b), .05), .1, { sides, solid: false }); z.rail(WIRE, { bare: true, name: 'The Wire' });
  // it is tied to the serpent's bad tooth
  const [x, y, q] = POSTS[0], tooth: V = [x + 1.3, 22.3, q - .3]; z.put('Bad tooth', 'white-trim', moved(turned(0, 0, [[.86, -.4], [.94, .7], [.78, 2], [.42, 3.3], [.12, 3.75], [0, 3.8]], { sides: 7 }), { turn: [0, 0, 7], at: tooth }), { solid: true, rock: true });
  for (const [r, up] of [[.84, 0], [.76, .21]] as const) z.tube('Knot', 'rail', C.circle(tooth[0] - .24, tooth[2], r, { y: y + up, pieces: 10 }), .11, { sides: 4, solid: false }); bar(z, 'Knot', 'rail', [tooth[0] - 1.02, y + .05, tooth[2] + .3], [x, y, q], .1, 4);
  z.put('Arrow', 'spray-red', moved(cutout([[-.22, -1.5], [.22, -1.5], [.22, .3], [.75, .3], [0, 1.4], [-.75, .3], [-.22, .3]], .01).front, { turn: [-90, 13, 0], at: [9.6, 24.06, 91.4] }), FLAT);
  const axis = mast(z, 1, 2.8); mast(z, 2, 2.2);
  // its bubbles. A small arm of the kraken has gone up the first mast after one of them, and got it
  site.props.stand(SHOES, stand(along(WIRE)(31, 0, -.05), 98));
  const way = along(WIRE), BUBBLES = [18, 42, 66, 95, 122, 158]; site.props.stand(GONDOLA, ...BUBBLES.map(s => stand(way(s), way.bearing(s))));
  // (the last of them hangs by one wheel, and most of it has gone)
  const broken = tipped(z, { turn: [16, 180 - way.bearing(172), 24], at: way(172, 0, -.15) }); GONDOLA(Object.assign(Object.create(broken) as Zone, { put: (name: string, paint: string, s: Surface, o?: PutOptions): void => { if (!/glass|glints|bench/.test(name)) broken.put(name, paint, s, o); } }));
  const own = way(95, 0, -3.5), climb = Array.from({ length: 15 }, (_, i): V => { const t = i / 14, a = (140 + t * 689) * RAD, h = .1 + .44 * t, c = axis(h), r = C.lerp(1.42, .82, t); return [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r]; });
  const coil = Array.from({ length: 11 }, (_, i): V => { const t = i / 10, a = (-80 - t * 440) * RAD, r = 1.5 + C.lerp(.42, .2, t); return [own[0] + Math.cos(a) * r, own[1] - .9 + 1.9 * t, own[2] + Math.sin(a) * r]; });
  limb(z, 'Small arm', ['kraken', 'kraken-pale', 'sucker-ring'], [[16.2, -1, -9.6], [16.8, .7, -10.6], ...climb, mix(climb[14], coil[0], .5), ...coil], t => C.lerp(.95, .15, t ** .8), (p, t) => t < .62 ? axis(C.clamp(p[1] / 21, 0, 1)) : own, { cups: 2.4, sides: 7 });
}

export function serpent(site: Site): void {
  serpentTrack(site, site.plan.zone('Serpent'));
  homeTrack(site, site.plan.zone('Way home'));
  skyway(site, site.plan.zone('Skyway'));
}
