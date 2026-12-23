import * as C from '../../../parkKit/curves';
import type { Curve, Point, Side } from '../../../parkKit/curves';
import { letters, lettersWide } from '../../../parkKit/letters';
import type { PutOptions, Zone } from '../../../parkKit/plan';
import { surface, type Surface } from '../../../parkKit/surfaces';

// MOTU BEACH: what a town puts in its streets, and what a contest puts up for a week.
//
// The town's is slim and quiet: steel posts, concrete, stone, timber. The contest's is white: a gantry, tents, flags of one colour,
// barriers. Each is a plain function that takes a zone, a name and a place, and leaves few corners behind.

/** A place: x, y, z, and the bearing its face looks to (0 north, 90 east, 180 south). */
export type Place = readonly [x: number, y: number, z: number, faces?: number];
/** A point in a thing's own frame: metres to the right as one looks at its face, up, and out of its face. */
type Own = readonly [right: number, up: number, out: number];
type Span = readonly [from: number, to: number];
const RAD = Math.PI / 180, SEEN: PutOptions = { solid: false };

/** Where a thing's own points are in the park. */
export const framed = ([x, y, q, faces = 180]: Place) => { const s = Math.sin(faces * RAD), c = -Math.cos(faces * RAD); return ([r, u, o]: Own): Point => [x + r * c + o * s, y + u, q - r * s + o * c]; };
type Frame = ReturnType<typeof framed>;

const five = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]] as const;
/** A body of eight corners: its foot against the clock as it is seen from above, then its top over that. */
export function body(s: Surface, p: readonly Point[], sides: readonly number[] = [0, 1, 2, 3, 4, 5]): Surface {
  const mid = [0, 1, 2].map(k => p.reduce((a, q) => a + q[k], 0) / 8);
  for (const k of sides) {
    const q = five[k].map(i => p[i]), u = [0, 1, 2].map(i => q[2][i] - q[0][i]), v = [0, 1, 2].map(i => q[3][i] - q[1][i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, f = s.positions.length / 3;
    const outward = n.reduce((a, w, i) => a + w * (q[0][i] + q[2][i] - 2 * mid[i]), 0) >= 0; n = n.map(w => w / l * (outward ? 1 : -1));
    for (const c of q) { s.positions.push(...c); s.normals.push(n[0], n[1], n[2]); s.uvs.push(c[0], c[2]); }
    s.indices.push(...(outward ? [f, f + 1, f + 2, f, f + 2, f + 3] : [f, f + 2, f + 1, f, f + 3, f + 2]));
  }
  return s;
}
/** A box in a thing's own frame. */
export const box = (s: Surface, at: Frame, [r0, r1]: Span, [u0, u1]: Span, [o0, o1]: Span, sides?: readonly number[]): Surface => body(s, [[r0, u0, o0], [r1, u0, o0], [r1, u0, o1], [r0, u0, o1], [r0, u1, o0], [r1, u1, o0], [r1, u1, o1], [r0, u1, o1]].map(p => at(p as unknown as Own)), sides);

/** THE START GANTRY: two slim white frames and a beam with the contest's name on both its faces. One rides through it, `wide` between
 * its legs and `clear` under its beam. */
export function gantry(z: Zone, name: string, place: Place, o: { wide?: number; clear?: number; text?: string; under?: string; back?: string } = {}): void {
  const { wide = 12, clear = 4.4, text = 'MOTU BEACH', under = 'INVITATIONAL', back = text } = o, at = framed(place), r = wide / 2, legs = surface(), beam = surface(), foot = surface();
  for (const k of [-1, 1]) {
    // (each side a pair of posts with a rung between them)
    for (const d of [-.62, .62]) box(legs, at, [k * r + (k > 0 ? 0 : -.24), k * r + (k > 0 ? .24 : 0)], [0, clear + .1], [d - .14, d + .14], [0, 1, 2, 3]);
    for (const u of [1.5, 3.1]) box(legs, at, [k * r + (k > 0 ? .04 : -.2), k * r + (k > 0 ? .2 : -.04)], [u, u + .16], [-.5, .5]);
    box(foot, at, [k * r + (k > 0 ? -.15 : -.65), k * r + (k > 0 ? .65 : .15)], [0, .3], [-1.05, 1.05], [0, 1, 2, 3, 4]);
  }
  box(beam, at, [-r - .24, r + .24], [clear, clear + 2.2], [-.62, .62]);
  z.put(`${name} legs`, 'white', legs); z.put(`${name} foot`, 'concrete-dark', foot); z.put(`${name} beam`, 'white', beam);
  for (const [faces, main] of [[place[3] ?? 180, text], [(place[3] ?? 180) + 180, back]] as const) {
    const on = framed([place[0], place[1], place[2], faces]), high = Math.min(1.02, (wide - 1) / lettersWide(main)), low = .42;
    letters(z, `${name} letters`, main, on([0, clear + 2.2 - .34 - high, .62]), faces, { high, deep: .07, paint: 'navy', shadow: false, flush: true });
    if (under) letters(z, `${name} letters`, under, on([0, clear + .3, .62]), faces, { high: low, deep: .05, gap: .34, paint: 'coral', shadow: false, flush: true });
  }
}

/** A street lamp: a slim steel post with its light on a short arm. */
export function lamp(z: Zone, name: string, place: Place, o: { height?: number; arm?: number } = {}): void {
  const { height = 5.2, arm = 1.1 } = o, at = framed(place), post = surface(), light = surface();
  box(post, at, [-.07, .07], [0, height], [-.07, .07], [0, 1, 2, 3, 4]); box(post, at, [-.06, .06], [height - .12, height], [.07, arm]); box(light, at, [-.1, .1], [height - .17, height - .12], [.35, arm - .06]);
  z.put(name, 'dark', post); z.put(`${name} light`, 'lamp', light, { ...SEEN, shadow: false });
}

/** A flag: a white pole, and a long cloth of one colour that hangs from an arm at its head. */
export function flag(z: Zone, name: string, place: Place, cloth = 'flag-white', o: { height?: number; wide?: number; tall?: number } = {}): void {
  const { height = 8.4, wide = 1.3, tall = 4.2 } = o, at = framed(place), pole = surface();
  box(pole, at, [-.06, .06], [0, height], [-.06, .06], [0, 1, 2, 3, 4]); box(pole, at, [.06, wide + .2], [height - .16, height - .08], [-.03, .03]);
  z.put(name, 'white', pole); z.quad(`${name} cloth`, cloth, [at([.14, height - .16 - tall, 0]), at([.14 + wide, height - .16 - tall, 0]), at([.14 + wide, height - .16, 0]), at([.14, height - .16, 0])]);
}

/** A white tent on four posts, its roof drawn up to a point. */
export function tent(z: Zone, name: string, place: Place, o: { size?: number; height?: number; paint?: string } = {}): void {
  const { size = 4.4, height = 2.7, paint = 'white' } = o, at = framed(place), h = size / 2, posts = surface(), roof = surface();
  for (const [r, d] of [[-h, -h], [h, -h], [h, h], [-h, h]]) box(posts, at, [r - .06, r + .06], [0, height], [d - .06, d + .06], [0, 1, 2, 3]);
  const ring = (k: number, u: number): Point[] => [[-k, -k], [k, -k], [k, k], [-k, k]].map(([r, d]) => at([r, u, d])), rows = [ring(h + .12, height - .34), ring(h + .12, height), ring(h * .5, height + size * .16), ring(h * .16, height + size * .36), ring(.03, height + size * .52)];
  for (let i = 0; i < rows.length - 1; i++) body(roof, [...rows[i], ...rows[i + 1]], i ? [0, 1, 2, 3] : [0, 1, 2, 3, 5]);
  z.put(`${name} posts`, 'white', posts); z.put(name, paint, roof);
}

/** A crowd barrier along a line: a steel frame with bars, on flat feet. */
export function barrier(z: Zone, name: string, line: Curve, o: { height?: number; grind?: boolean } = {}): void {
  const { height = 1.05, grind = true } = o, long = C.lengthOf(line), n = Math.max(1, Math.round(long / 2.4)), s = surface();
  z.tube(name, 'rail-white', C.raise(line, height), .045, { sides: 5, solid: false }); z.tube(name, 'rail-white', C.raise(line, .22), .03, { sides: 4, solid: false });
  for (let i = 0; i <= n; i++) {
    const p = C.pointAt(line, long * i / n), q = C.pointAt(line, Math.min(long, long * i / n + .2)), b = C.pointAt(line, Math.max(0, long * i / n - .2)), faces = Math.atan2(q[0] - b[0], b[2] - q[2]) / RAD + 90, at = framed([...p, faces]);
    box(s, at, [-.035, .035], [0, height], [-.035, .035], [0, 1, 2, 3]); box(s, at, [-.05, .05], [0, .06], [-.35, .35], [0, 1, 2, 3, 4]);
    if (i < n) for (let k = 1; k < 5; k++) { const m = C.pointAt(line, long * (i + k / 5) / n), on = framed([...m, faces]); box(s, on, [-.018, .018], [.22, height], [-.018, .018], [0, 1, 2, 3]); }
  }
  z.put(name, 'rail-white', s, SEEN); z.face(name, 'white', C.raise(line, height - .02), (_t, p) => p[1] - height + .02, 'left', { visible: false }); z.face(name, 'white', C.raise(line, height - .02), (_t, p) => p[1] - height + .02, 'right', { visible: false });
  if (grind) z.rail(C.raise(line, height), { bare: true });
}

/** A clipped hedge along a line, beginning at the line's own height. */
export function hedge(z: Zone, name: string, line: Curve, o: { wide?: number; height?: number; paint?: string } = {}): void {
  const { wide = .9, height = .8, paint = 'leaf' } = o, w = wide / 2;
  z.loft(name, paint, line, [[w, 0], [w, height - .1], [w - .12, height], [-w + .12, height], [-w, height - .1], [-w, 0]], { crease: 25 });
}

/** The town's clock: a dark post with a plain face on both sides. */
export function clock(z: Zone, name: string, place: Place, o: { height?: number; hour?: number } = {}): void {
  const { height = 4.4, hour = 10.17 } = o, at = framed(place), post = surface(), hands = surface();
  box(post, at, [-.09, .09], [0, height - .55], [-.09, .09], [0, 1, 2, 3]); z.put(name, 'dark', post);
  const dial = (paint: string, r: number, o0: number, o1: number): void => { const s = surface(), n = 16, ring = (d: number): Point[] => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return at([Math.sin(a) * r, height + Math.cos(a) * r, d]); }); for (const [d, k] of [[o1, 1], [o0, -1]] as const) { const f = s.positions.length / 3, v = at([0, 0, k]), w = at([0, 0, 0]); for (const p of ring(d)) { s.positions.push(...p); s.normals.push(v[0] - w[0], 0, v[2] - w[2]); s.uvs.push(0, 0); } for (let i = 1; i < n - 1; i++) s.indices.push(...(k > 0 ? [f, f + i + 1, f + i] : [f, f + i, f + i + 1])); }
    const A = ring(o1), B = ring(o0), f = s.positions.length / 3; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, v = at([Math.sin(a), Math.cos(a), 0]), w = at([0, 0, 0]); for (const p of [A[i], B[i]]) { s.positions.push(...p); s.normals.push(v[0] - w[0], v[1] - w[1], v[2] - w[2]); s.uvs.push(0, 0); } } for (let i = 0; i < n; i++) { const a = f + i * 2, b = f + (i + 1) % n * 2; s.indices.push(a, b, b + 1, a, b + 1, a + 1); } z.put(name, paint, s, SEEN); };
  dial('dark', .62, -.13, .13); dial('white', .52, -.15, .15);
  for (const k of [1, -1]) for (const [turn, long, wide] of [[hour / 12, .3, .035], [hour % 1, .44, .025]] as const) { const a = turn * 2 * Math.PI, [s, c] = [Math.sin(a) * k, Math.cos(a)], p = (u: number, v: number, d: number): Point => at([s * u * 1 + c * v, height + c * u - s * v, d * k]); body(hands, [p(-.06, -wide, .15), p(-.06, wide, .15), p(-.06, wide, .175), p(-.06, -wide, .175), p(long, -wide, .15), p(long, wide, .15), p(long, wide, .175), p(long, -wide, .175)]); }
  z.put(`${name} hands`, 'dark', hands, { ...SEEN, shadow: false });
}

/** Things along a line, so far apart, each told where it stands and which way the line's `side` looks. */
export function row(line: Curve, every: number, side: Side, make: (place: Place, i: number) => void, inset = 0): void {
  const long = C.lengthOf(line), n = Math.max(1, Math.round((long - 2 * inset) / every));
  for (let i = 0; i <= n; i++) { const m = inset + (long - 2 * inset) * i / n, p = C.pointAt(line, m), a = C.pointAt(line, Math.max(0, m - .3)), b = C.pointAt(line, Math.min(long, m + .3)); make([p[0], p[1], p[2], Math.atan2(b[0] - a[0], a[2] - b[2]) / RAD + (side === 'left' ? -90 : 90)], i); }
}

/** A house on the hill, in the island's plain modern way: white boxes, a long window under a flat roof that reaches out over a terrace.
 * `down`: how far its base goes into the slope. */
export function house(z: Zone, place: Place, o: { wide: number; deep: number; storeys?: 1 | 2; wall?: string; roof?: string; down?: number; seed?: number }): void {
  const { wide, deep, storeys = 1, wall = 'plaster', roof = 'roof-pale', down = 1, seed = 0 } = o, at = framed(place), w = wide / 2, d = deep / 2, H = 3, side = seed % 2 ? 1 : -1, walls = surface(), base = surface(), glass = surface(), roofs = surface();
  box(base, at, [-w - .6, w + .6], [-down, .02], [-d - .3, d + 2.6], [0, 1, 2, 3, 4]); // its terrace
  box(walls, at, [-w, w], [0, H + .06], [-d, d], [0, 1, 2, 3]); box(roofs, at, [-w - .5, w + .5], [H, H + .3], [-d - .4, d + 1.3]);
  box(glass, at, [-w + .8, w - .8], [.15, H - .35], [d - .2, d + .04], [2]);
  if (storeys === 2) { const a = side > 0 ? [-w + .2, w * .45] as const : [-w * .45, w - .2] as const; box(walls, at, a, [H + .24, 2 * H + .26], [-d + .3, d - 1], [0, 1, 2, 3]); box(glass, at, [a[0] + .6, a[1] - .6], [H + .8, 2 * H - .15], [d - 1.2, d - .96], [2]); box(roofs, at, [a[0] - .5, a[1] + .5], [2 * H + .2, 2 * H + .5], [-d - .1, d - .2]); }
  z.put('House', wall, walls, SEEN); z.put('House terrace', 'stone-pale', base, SEEN); z.put('House window', 'glass', glass, { ...SEEN, shadow: false }); z.put('House roof', roof, roofs, SEEN);
}
