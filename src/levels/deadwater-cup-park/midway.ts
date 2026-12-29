import { board, looseBoards, scatter } from '../../parkKit/boards';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { letters, lettersWide } from '../../parkKit/letters';
import * as P from '../../parkKit/parts';
import type { PutOptions, Stand, Zone } from '../../parkKit/plan';
import { ball, beam, block, cutout, disc, moved, sagging, type Move } from '../../parkKit/shapes';
import { merge, section, some, surface, tube, turned, type Surface } from '../../parkKit/surfaces';
import { beach } from './lines';
import { CONE, KIOSK, LAMP_DEAD, RAILING, STALL, STALL_SHUT } from './props/pier';
import { FELT, FLAT, HOME, SEEN, type Prop } from './props/props';
import { GULL, SOFA, STUD_WALL, WEEDS, bulbs, sheet } from './props/ruin';
import type { Site } from './site';
import { RAD, dice, underside, type XYZ, type XZ } from './works';

// THE MIDWAY, "YOU ARE THE BALL": a crooked street of games, and behind it the Well.
//
// Everything that was ever thrown, rolled or struck here is played by the skaters with themselves. The ducks of the shooting gallery stand on its counter: one grinds through them. The strength tester has been
// hit so hard that it fell over: one grinds up it to the bell. Where the street sags one may guess one's weight. And at its head stands a house that falls for whoever comes to its door.
//
// HOME SWEET HOME is a house front and nothing else, sawn out of boards, with a heart for its attic window. It comes down flat into the street on whoever stands before it; whoever stands on the cross stands in
// its heart when it lies. (It is Buster Keaton's joke, and as old as the pier.) Somebody lives behind it all the same: sofa, lamp, bath, washing on the line, and no house. Its cellar is the Well: seven metres
// down the lane, a target of ply under the open sky, and the evening sun lays the heart of the attic window upon it. From there one rolls out under the pier.

type XY = readonly [number, number];
type Put = (name: string, paint: string, s: Surface | readonly Surface[], o?: PutOptions) => void;
const many = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i)), odd = (n: number): number => dice(n) * 2 - 1;
/** A thing is put together in a measure of its own: metres to the right, up, and out towards whoever looks at it. It leans its own way first, then it is stood where it belongs. */
const stood = (z: Zone, at: Move, lean?: Move): Put => (name, paint, s, o = SEEN) => {
  for (const one of Array.isArray(s) ? s as readonly Surface[] : [s as Surface]) z.put(name, paint, moved(lean ? moved(one, lean) : one, at), o); };
/** ... looking to a bearing (0 north, 90 east). */
const looks = (x: number, y: number, q: number, bearing: number): Move => ({ turn: [0, 180 - bearing, 0], at: [x, y, q] });
/** To the centimetre: what falls on somebody is measured by its corners, and two faces that meet must have the very same ones (a plan keeps level faces finer than others). */
const snapped = (s: Surface): Surface => ({ ...s, positions: s.positions.map(v => Math.round(v * 100) / 100) });
/** A flat piece of these corners, listed against the clock as one looks at it. */
const flat = (...corners: readonly XYZ[]): Surface => {
  const s = surface(), [a, b, c] = corners, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
  n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (const p of corners) {
    s.positions.push(...p); s.normals.push(n[0] / l, n[1] / l, n[2] / l); s.uvs.push(p[0], p[1]); } for (let i = 1; i + 1 < corners.length; i++) s.indices.push(0, i, i + 1); return s; };
const plate = (outline: readonly XY[], out = 0): Surface => flat(...outline.map(([x, y]): XYZ => [x, y, out]));
const box = (w: number, h: number, d: number, at: XYZ, turn: XYZ = [0, 0, 0]): Surface => moved(block([w, h, d], { closed: true }), { at, turn });

/** A line of letters as flat pieces that look out at the reader: its foot on y 0, its middle at x 0. `loose`: how crooked a hand wrote it (0: a sign painter's). */
function words(text: string, high: number, loose = 0, only?: (i: number) => boolean): Surface {
  const out = surface(); let x = -lettersWide(text) * high / 2, first = true;
  [...text].forEach((c, i) => {
    if (c === ' ') { x += .42 * high; return; } if (!first) x += .17 * high; first = false; let own = surface();
    letters({ put: (_: string, __: string, s: Surface) => { own = s; } } as unknown as Zone, '', c, [0, 0, 0], 180, { high, deep: 0, paint: '', from: 'left', flush: true });
    if (!only || only(i)) merge(out,
      moved(some(own, own.indices.filter((_, k) => own.normals[own.indices[k - k % 3] * 3 + 2] > .9)),
        { turn: [0, 0, odd(text.length * 7 + i * 3) * 6 * loose], size: [1, 1 + odd(i * 5 + 1) * .09 * loose, 1], at: [x, odd(i * 7 + 2) * .07 * high * loose, 0] })); x += lettersWide(c) * high;
  }); return out;
}
/** Laid on a floor so that who looks along `bearing` can read it. */
const down = (x: number, y: number, q: number, bearing: number): Move => ({ turn: [-90, -bearing, 0], at: [x, y, q] });
/** A front of boards laid one over the other: its triangles cut into courses, by turns of two names, so that the ink runs between them. */
function courses(s: Surface, high: number): [Surface, Surface] {
  const out: [Surface, Surface] = [surface(), surface()],
    cut = (p: XYZ[], y: number, over: boolean): XYZ[] => p.flatMap((a, i) => { const b = p[(i + 1) % p.length], ina = over ? a[1] >= y : a[1] <= y, inb = over ? b[1] >= y : b[1] <= y, t = (y - a[1]) / (b[1] - a[1]);
      return [...(ina ? [a] : []), ...(ina !== inb ? [[a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t] as XYZ] : [])]; });
  for (let t = 0; t < s.indices.length; t += 3) { const p = [0, 1, 2].map(k => s.positions.slice(s.indices[t + k] * 3, s.indices[t + k] * 3 + 3) as unknown as XYZ), ys = p.map(q => q[1]);
    for (let k = Math.floor(Math.min(...ys) / high + 1e-6); k * high < Math.max(...ys) - 1e-6; k++) {
      const piece = cut(cut(p, k * high, true), (k + 1) * high, false); if (piece.length > 2) merge(out[(k % 2 + 2) % 2], flat(...piece)); } }
  return out;
}

/** A THING TO GRIND ALONG: [x, height, z] of the middle of its top. Its ends come up out of the ground, in ply, and wherever its top climbs its sides are to lean, on either side from the height of its foot there: to
 * a board an upright side is a wall as high as the highest corner of its triangle, for whoever rides up on top of it as well. `sawn`: an end that was cut along this way on the plan, and not straight across. */
function bench(z: Zone, name: string, paint: { top: string; side: string }, line: Curve, half: number, foot: (p: Point, side: number) => number, leans: (p: Point, side: number) => boolean, ply: (p: Point) => boolean, sawn: { first?: XZ; last?: XZ } = {}, meets?: { side: number; from: (p: Point) => boolean; over: Point[] }): void {
  const p = line.points, n = p.length - 1, left = C.sideways(line, 'left'), edge = (i: number, e: number, low = false): Point => {
    const q = p[i], b = foot(q, e), way = i === 0 ? sawn.first : i === n ? sawn.last : undefined, k = way ? 1 / (way[0] * left[i][0] + way[1] * left[i][1]) : 1, [u, v] = way ? [way[0] * k, way[1] * k] : left[i],
      r = e * (half + (low && leans(q, e) ? .3 * (q[1] - b) : 0)); return [q[0] + u * r, low ? b : q[1], q[2] + v * r]; };
  for (let i = 0; i < n; i++) {
    const up = ply(p[i]) && ply(p[i + 1]), top = flat(edge(i, -1), edge(i + 1, -1), edge(i + 1, 1), edge(i, 1)); top.uvs = top.positions.flatMap((v, k) => k % 3 ? [] : [v, top.positions[k + 2]]);
    z.put(name, up ? 'ply' : paint.top, top); z.put(name, up ? 'new' : paint.side, [flat(edge(i, -1, true), edge(i + 1, -1, true), edge(i + 1, -1), edge(i, -1)), flat(edge(i + 1, 1, true), edge(i, 1, true), edge(i, 1), edge(i + 1, 1))]);
  }
  for (const [i, a, end] of [[0, 1, sawn.first], [n, -1, sawn.last]] as const) {
    const face = flat(edge(i, a, true), edge(i, -a, true), edge(i, -a), edge(i, a)); if (!end) { z.put(name, 'new', face); continue; }
    // (a sawn end is a kicker: what is felt of its face ends well under its lip, or it turns whoever flies off it to the side)
    const low = (q: Point): Point => [q[0], foot(p[i], 1) + .55, q[2]]; z.put(name, 'timber-pale', face, SEEN); z.put(`${name}, end`, 'timber-pale', flat(edge(i, a, true), edge(i, -a, true), low(edge(i, -a)), low(edge(i, a))), { visible: false, shadow: false });
  }
  // (`meets`: one of the two lines does not run out along the edge of its nose, but over the nose to where another rail begins)
  for (const e of [-1, 1]) z.rail(C.curve([...(meets?.side === e ? meets.over : []), ...p.flatMap((q, i): Point[] => meets?.side === e && meets.from(q) ? [] : [edge(i, e)])]), { bare: true, name: `${name}, ${e < 0 ? 'right' : 'left'} ${p[0][2].toFixed(0)}` });
}

// ---- THE DUCKS ----------------------------------------------------------------------------------------------------------------------
/** A fat tin duck, 1.2 m high, as they went by in the shooting gallery; it looks south. Its pieces hang together by nothing: whoever rides through it takes it apart. */
const duck: Prop = z => {
  const put = stood(z, {});
  put('Duck, foot', 'timber', block([.5, .1, .62]));
  put('Duck', 'mustard', [moved(ball([.36, .31, .5], { sides: 8, rings: 5 }), { at: [0, .42, -.04] }), moved(ball([.17, .13, .3], { sides: 5, rings: 3 }), { turn: [-42, 0, 0], at: [0, .62, -.48] })]);
  put('Duck, head', 'mustard', moved(ball(.25, { sides: 8, rings: 5 }), { at: [0, .87, .24] }));
  put('Duck, bill', 'door-orange', moved(block([.24, .1, .34], { taper: [.8, .5] }), { turn: [8, 0, 0], at: [0, .78, .56] }));
  for (const e of [-1, 1]) { put('Duck, eye', 'night', disc([e * .2, .95, .36], [e, .25, .5], .06, .03, 5, false)); put('Duck, ring', 'white-trim', disc([e * .32, .44, -.02], [e, .05, 0], .22, .07, 9));
    put('Duck, bull', 'door-red', disc([e * .385, .444, -.02], [e, .05, 0], .1, .03, 7, false)); }
};

// ---- THE STREET ---------------------------------------------------------------------------------------------------------------------
/** The counter of the shooting gallery, northwards, as straight as seventy years by the sea have left it. When the witch falls across the street her back points at it, and so does whoever comes down her: there the
 * skaters have sawn it through, along the way he comes, and its ends have sprung up. Whoever grinds the ducks hops the gap. (Its southern nose begins where the gangway's railing comes down: one line leads into the other, both
 * ways) */
const FROM_HER: XZ = [-.718, .696], climb = (from: XYZ, to: XYZ): Point[] => many(6, i => { const t = i / 5; return [C.lerp(from[0], to[0], t), C.lerp(from[1], to[1], C.smooth(t)), C.lerp(from[2], to[2], t)]; }),
  COUNTER = [C.curve([...climb([38.36, .05, 61.4], [38.36, .84, 58.5]), [38.35, .88, 57.4], [38.34, .93, 56.2], [38.28, .93, 55.9], [38.08, 1.08, 54.9], [37.95, 1.32, 54.2]]), C.curve([[37.5, 1.28, 48.4], [37.4, 1.04, 47.7], [37.26, .88, 46.7], [37.22, .87, 46.4], [36.97, .84, 43.5], ...climb([36.68, .05, 40.1], [36.95, .84, 43.2]).reverse()])] as const;
/** ... and the measure its awning is built in: metres off the counter's middle, up, and along it from its northern end. */
const GALLERY = { back: -1.5, bend: -.55, front: .42, south: 5, north: .2 } as const, ALONG: Move = { turn: [0, 5.6, 0], at: [36.92, 0, 43] };
function street(site: Site, z: Zone): void {
  // its stripes: painted boards, sea-green and white once, that run a little out of true; they stop where the bridge begins, and what is left of them goes on beyond it
  const west = (q: number): number => 38.5 + (q - 62.4) * .02 - 2.1 * C.ramp(q, 46, 36), east = (q: number): number => 50.2 + (q - 62.4) * .05 - 4.6 * C.ramp(q, 50, 36),
    stripe = (k: number, n: number, from: number, to: number, paint: string): void => { const at = (t: number, q: number): Point => [C.lerp(west(q), east(q), t), .02, q], steps = many(6, i => C.lerp(from, to, i / 5));
    z.ground('Stripes', paint, C.plot(...steps.map(q => at((k + .04) / n, q)), ...[...steps].reverse().map(q => at((k + .96) / n, q + (q === to ? .5 * odd(k) : 0)))), [], { ...FLAT, spacing: 40 }); };
  for (let k = 0; k < 7; k++) stripe(k, 7, 62.3 + .3 * odd(k), 36.8 + 1.4 * odd(k + 3), k % 2 ? 'deck-cream' : 'deck-green');
  for (const [k, from, to] of [[0, 9.8, 1.2], [2, 10.4, 5.2], [3, 9.9, 7.2], [5, 9.4, 6.8], [6, 10.2, 3.4]] as const) z.ground('Stripes', k % 2 ? 'deck-cream' : 'deck-green',
    C.plot([33.4 + k * 1.72, .02, from], [35 + k * 1.72, .02, from - .3], [34.8 + k * 1.7, .02, to], [33.2 + k * 1.7, .02, to + .5]), [], FLAT);
  // THE DUCK SHOOT: two counters to grind along, and whoever does takes the ducks with him
  const ply = ([, , q]: Point): boolean => q > 58.5 || q < 43.3 || q > 46.6 && q < 56; // (its noses, and the kickers on its sawn ends)
  bench(z, 'Long counter', { top: 'white-trim', side: 'green-trim' }, COUNTER[0], .6, () => 0, ply, ply, { last: FROM_HER }, { side: 1, from: q => q[2] > 58.8, over: [[38.35, .2, 61.3], [38.3, .34, 60.8], [38.14, .56, 60.1], [37.92, .76, 59.3]] }); bench(z, 'Long counter', { top: 'white-trim', side: 'green-trim' }, COUNTER[1], .6, () => 0, ply, ply, { first: FROM_HER });
  const on = (q: number): Point => { const p = COUNTER[q > 51 ? 0 : 1].points; let k = 1; while (k < p.length - 1 && p[k][2] > q) k++; const t = (q - p[k - 1][2]) / (p[k][2] - p[k - 1][2]); return [0, 1, 2].map(i => C.lerp(p[k - 1][i], p[k][i], t)) as unknown as Point; };
  z.repeat([57.75, 56.75, 45.8, 44.3].map((q): Stand => { const p = on(q); return [p[0] + .62, .4, p[2], q > 51 ? 100 : 96]; }), b => {
      const put = stood(b, {}); put('Target', 'white-trim', disc([0, 0, 0], [0, 0, 1], .33, .05, 12)); put('Target, ring', 'door-red', disc([0, 0, .05], [0, 0, 1], .21, .02, 10, false));
      put('Target, eye', 'white-trim', disc([0, 0, .07], [0, 0, 1], .09, .02, 8, false)); }, HOME);
  // (six of them on it; the seventh has got away, and stands in the street)
  z.repeat([...[58.1, 57, 55.9, 46.3, 45.15, 44].map((q, i): Stand => { const p = on(q); return [p[0] + odd(i) * .06, p[1], p[2], 90 + odd(i + 4) * 16]; }), [41.3, .02, 43.4, 168]], d => d.wreck('Duck', { does: 'smashes', speed: 3, back: 20 }, duck), HOME);
  z.repeat([[36.3, 5.98, 45.6, 118, 2.7]], duck, HOME); // (the gallery's sign)
  gallery(z); bullsEye(z); writing(z); bulbs([52.9, 8.9, 61.6], [37.3, 6, 56.6], 1.3)(z);
  site.props.stand(LAMP_DEAD, [36.2, 0, 61.9, 150]); site.props.stand(WEEDS, [36.8, 0, 58.4, 40], [35.6, 0, 42.4, 100, .8]);
}
/** THE BULL'S EYE behind the gap: what everybody in this gallery shoots at, and whoever comes down the witch is the shot. It is made of ten slices with daylight between them; behind it is the kraken's arm. */
function bullsEye(z: Zone): void {
  z.wreck('Bull\'s eye', { does: 'smashes', speed: 7, back: 20 }, w => {
    const put = stood(w, looks(36, 0, 53, 72), { turn: [0, 0, 4] }), n = 10, rings = [0, .34, .74, 1.12, 1.5], high = 1.66;
    for (let i = 0; i < n; i++) { const a = (i / n * 360 + 12) * RAD, b = a + Math.PI * 2 / n, m = (a + b) / 2, at = (r: number, q: number): XY => [Math.cos(q) * r + Math.cos(m) * .03, high + Math.sin(q) * r + Math.sin(m) * .03], k = 1 + .05 * odd(i), out = .06 + .03 * (i % 2);
      for (let r = 1; r < rings.length; r++) { const [r0, r1] = [rings[r - 1], rings[r] * (r === 4 ? k : 1)]; put('Bull\'s eye', r % 2 ? 'door-red' : 'white-trim', plate(r0 ? [at(r0, a), at(r1, a), at(r1, b), at(r0, b)] : [at(0, a), at(r1, a), at(r1, b)], out)); }
      put('Bull\'s eye', 'loose-pale', flat(...[at(0, a), at(rings[4] * k, b), at(rings[4] * k, a)].map(([x, y]): XYZ => [x, y, out]))); }
    for (const e of [-1, 1]) put('Bull\'s eye, legs', 'loose', beam([e * .7, 0, -.1], [e * .5, 2.9, -.06], .26, .1)); put('Bull\'s eye, legs', 'loose-pale', beam([-1.2, .8, -.16], [1.2, .95, -.16], .3, .08));
    put('Bull\'s eye, felt', 'loose', moved(block([2.8, 3.1, .12]), { at: [0, 0, 0] }), FELT);
  });
}
/** What the skaters have written on the boards. */
function writing(z: Zone): void {
  const white = (name: string, x: number, y: number, q: number, bearing: number, ...all: readonly Surface[]): void => { for (const one of all) z.put(name, 'spray-white', moved(one, down(x, y, q, bearing)), FLAT); },
    stroke = (a: XY, b: XY, w: number, over = 0): Surface => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[1] - a[1]) / l * w / 2, v = (b[0] - a[0]) / l * w / 2;
    return plate([[a[0] + u, a[1] - v], [b[0] + u * .7, b[1] - v * .7], [b[0] - u, b[1] + v], [a[0] - u * .8, a[1] + v * .8]], over); };
  for (const c of [stroke([-1.15, -1.1], [1.05, 1.2], .42), stroke([-1.1, 1.05], [1.2, -1.15], .4, .02)]) z.put('Cross', 'spray-red', moved(c, down(CROSS[0], .05, CROSS[1], 8)), FLAT);
  // (written as on a road, drawn out along it, and on black, because the stripes are as pale as the paint: whoever comes down the street has a second to read it)
  for (let i = 0; i < 3; i++) z.put('Trust me', 'spray-black', moved(plate([[-4.1 - .5 * dice(i + 2), i * .98 - .06], [4.1 + .5 * dice(i + 7), i * .98 - .1], [4 + .6 * dice(i + 11), i * .98 + .96], [-4 - .6 * dice(i + 17), i * .98 + 1]]), down(CROSS[0] - .5, .04, CROSS[1] + 6.5, 2)), FLAT);
  white('Trust me', CROSS[0] - .5, .06, CROSS[1] + 6.2, 2, moved(words('TRUST ME', 1.14, .8), { size: [1, 2.05, 1] })); for (const c of [stroke([.5, 0], [.5, 1.5], .34), stroke([.5, 1.8], [1.16, .96], .32, .02), stroke([.54, 1.78], [-.16, 1.02], .32, .02)]) z.put('Cross', 'spray-red', moved(c, down(CROSS[0] - .5, .05, CROSS[1] + 3.3, 2)), FLAT);
  for (const [text, x, q] of [['NO', 50.3, 39.7], ['PARKING', 49.3, 40.9]] as const) z.put('No parking', 'spray-red', moved(words(text, .98, .7), down(x, .05, q, 45)), FLAT); // (the witch comes down here)
}
/** What is left of its awning: over the northern counter it still hangs, stripes that lean out over it, high enough for whoever grinds there; of the rest there is one post with a rag on it. */
function gallery(z: Zone): void {
  const { back, bend, front, south, north } = GALLERY, put = stood(z, ALONG), n = 7, wide = (south - north) / n, gone = [4], a = wide / 2 + .005,
    place = (x: number, y: number, q: number): Stand => { const p = moved({ positions: [x, y, q], normals: [0, 1, 0], uvs: [0, 0], indices: [] }, ALONG).positions; return [p[0], p[1], p[2], 180 - 5.6]; };
  const both = (...p: readonly XYZ[]): Surface => merge(flat(...p), flat(...[...p].reverse())),
    stripe = [both([back, 6.3, a], [bend, 6.05, a], [bend, 6.05, -a], [back, 6.3, -a]), both([bend, 6.05, a], [front, 5.5, a], [front, 5.5, -a], [bend, 6.05, -a]),
    both([front, 5.5, a], [front, 5.3, a], [front, 5.06, a * .6], [front, 4.96, 0], [front, 5.06, -a * .6], [front, 5.3, -a], [front, 5.5, -a])];
  for (const k of [0, 1]) z.repeat(many(n, i => i).filter(i => i % 2 === k && !gone.includes(i)).map(i => place(0, 0, north + (i + .5) * wide)),
    s => s.put(`Gallery awning ${k}`, k ? 'white-trim' : 'green-trim', stripe, SEEN), HOME);
  for (const [q, lean] of [[.4, -.06], [4.7, .1]] as const) put('Gallery posts', 'white-trim', [beam([-1.05 + lean * .3, 0, q], [-1.1 - lean, 6.2, q + lean], .22, .22), beam([-1.1, 5.1, q], [front - .1, 5.52, q], .12, .16)]);
  for (const [x, y] of [[back + .1, 6.16], [front - .06, 5.42]] as const) put('Gallery beams', 'timber-green', beam([x, y, north - .2], [x, y, south + .1], .14, .16));
  z.put('Gallery posts', 'white-trim', [beam([37.3, 0, 56.6], [36.9, 6.3, 56.9], .22, .22), beam([37, 5.3, 56.8], [38.1, 5.75, 56.7], .12, .16, false)], SEEN);
  z.put('Gallery awning 0', 'green-trim', both([37.05, 5.42, 57], [37.7, 5.68, 57], [37.6, 4.5, 57.05], [37.35, 3.7, 57.1], [37.1, 4.4, 57.05]), SEEN);
}

// ---- THE HOUSE THAT FALLS FOR YOU --------------------------------------------------------------------------------------------------------
/** Where the house front has its hinge (the middle of its doorstep), and the bearing it looks to: a little out of the street's line, towards the start, the evening sun and whoever comes down the Exit. */
const HOUSE = { at: [52.9, 53.2] as XZ, looks: 250, thick: .18, half: 5.8, heart: 7.9, scale: .18 } as const, YAW = 180 - HOUSE.looks;
const HU: XZ = [Math.cos(YAW * RAD), -Math.sin(YAW * RAD)], HN: XZ = [Math.sin(YAW * RAD), Math.cos(YAW * RAD)];
/** A place on the ground: so far to the right of its door as one looks at it, so far out in the street. */
const before = (right: number, out: number): XZ => [HOUSE.at[0] + HU[0] * right + HN[0] * out, HOUSE.at[1] + HU[1] * right + HN[1] * out];
/** The cross is painted where the heart is widest all round: whoever stands within a metre of its middle is spared. */
const CROSS = before(0, HOUSE.heart - .5),
  heart = (size: number, n = 28): XY[] => many(n, i => {
    const t = -(i + .5) / n * Math.PI * 2, s = HOUSE.scale * size;
    return [16 * Math.sin(t) ** 3 * s, HOUSE.heart + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 1.4) * s - 1.4 * HOUSE.scale] as const; });
/** The house from the street, door and chimney and all: no line of it is quite upright. */
const DOOR = { half: 1.55, high: 3.6 } as const, WALLS: readonly XY[] = [[-5.8, 0], [-DOOR.half, 0], [-DOOR.half, DOOR.high], [DOOR.half, DOOR.high], [DOOR.half, 0], [5.8, 0], [5.72, 8.5], [6.4, 7.98], [6.62, 8.42],
  [4.02, 10.5], [4.14, 13.1], [2.94, 13.2], [2.84, 11.44], [-.4, 14.02], [-6.72, 9.5], [-6.5, 9.06], [-5.88, 9.44]];
/** HOW IT FALLS. It leans over the street already. Whoever comes down the Exit sets it off from the landing up there, or on the first flight already: so he sees it come down before he is there, and rides over it. (Set off in the
 * street it fell behind him.) Whoever comes from the bridge has it over his head: at a push he is through; on foot or slower the cross is for him. */
const FALL = { stands: 84, zone: [32.75, 10.5, 73, 37.5, 23, 52] as [number, number, number, number, number, number], hold: .3, seconds: 1.4 } as const;
function house(z: Zone): void {
  const { thick, at } = HOUSE, lying: Move = { turn: [90, YAW, 0], at: [at[0], .02, at[1]] };
  z.wreck('The house', { does: 'topples', pivot: [at[0], .02 + thick, at[1]], from: { turn: -FALL.stands, axis: [HU[0], 0, HU[1]], move: [0, -thick, 0] }, zone: FALL.zone, hold: FALL.hold, seconds: FALL.seconds,
      back: 45 }, w => {
    const put = stood(w, lying), wall = cutout(WALLS, thick, [heart(1)]), trim = (outline: readonly XY[], paint: string, deep = .1, name = 'trim', holes: readonly (readonly XY[])[] = [], at?: Move): void => {
      const c = cutout(outline, deep, holes); put(`House, ${name}`, paint, [c.front, c.edge].map(s => moved(at ? moved(s, at) : s, { at: [0, 0, deep] }))); };
    // (what is felt of it; what is seen of its back and its edges is the same)
    w.put('House', 'timber', snapped(moved(wall.front, lying)), FELT); w.put('House', 'timber-pale', snapped(moved(wall.back, lying))); w.put('House', 'timber', snapped(moved(wall.edge, lying)));
    courses(wall.front, .72).forEach((s, k) => put(`House, boards ${k}`, 'white', moved(s, { at: [0, 0, .02] })));
    // the heart, the sign, the gable
    trim(heart(1.17), 'red', .2, 'heart', [heart(.985)]); trim([[-5.6, 3.74], [5.62, 3.88], [5.58, 5.02], [-5.64, 4.9]], 'green-dark', .16, 'sign');
    put('House, HOME SWEET HOME', 'white-trim', moved(words('HOME SWEET HOME', .82), { turn: [0, 0, .7], at: [0, 3.97, .185] }));
    trim([[-6.72, 9.5], [-6.5, 9.06], [-.42, 13.36], [2.84, 10.78], [2.84, 11.44], [-.4, 14.02]], 'green-trim', .16, 'gable'); trim([[4.02, 10.5], [4.02, 9.86], [6.4, 7.98], [6.62, 8.42]], 'green-trim', .16, 'gable');
    trim([[2.86, 11.4], [3.98, 10.56], [4.14, 13.1], [2.94, 13.2]], 'rust', .06, 'chimney'); trim([[2.72, 12.86], [4.32, 12.74], [4.36, 13.24], [2.76, 13.36]], 'timber', .16, 'chimney pot');
    // its door stands open, flat against the wall; its window is painted on, but its shutters and its flower box are real
    trim([[-DOOR.half - .24, 0], [-DOOR.half, 0], [-DOOR.half, DOOR.high], [DOOR.half, DOOR.high], [DOOR.half, 0], [DOOR.half + .24, 0], [DOOR.half + .2, DOOR.high + .22], [-DOOR.half - .2, DOOR.high + .22]],
      'white-trim', .14, 'frame');
    trim([[-4.3, .1], [-1.86, .04], [-1.9, 3.4], [-4.26, 3.46]], 'navy', .1, 'door');
    for (const [y0, y1] of [[.35, 1.4], [1.62, 2.1]] as const) put('House, door panel', 'sky', plate([[-4.04, y0], [-2.14, y0 - .04], [-2.16, y1 - .04], [-4.04, y1]], .12));
    put('House, porthole', 'white-trim', disc([-3.08, 2.76, .1], [0, 0, 1], .42, .06, 12)); put('House, porthole glass', 'glass-dark', disc([-3.08, 2.76, .16], [0, 0, 1], .28, .02, 10, false));
    put('House, knob', 'brass', moved(ball(.11, { sides: 6, rings: 4 }), { at: [-4.04, 1.5, .18] }));
    const aside = (q: Surface): Surface => moved(q, { at: [.22, 0, 0] }), putw: Put = (name, paint, q, o) => put(name, paint, (Array.isArray(q) ? q as readonly Surface[] : [q as Surface]).map(aside), o);
    putw('House, window', 'glass-dark', plate([[2.55, 1.2], [4.45, 1.2], [4.45, 2.95], [2.55, 2.95]], .04));
    for (const e of [-1, 1]) putw('House, curtain', 'rose', plate(e < 0 ? [[2.55, 1.2], [2.8, 1.2], [3.44, 2.95], [2.55, 2.95]] : [[4.45, 2.95], [3.56, 2.95], [4.2, 1.2], [4.45, 1.2]], .06));
    putw('House, window frame', 'white-trim', [box(2.16, .14, .1, [3.5, 1.1, .08]), box(2.16, .14, .1, [3.5, 2.92, .08]), box(.13, 1.8, .1, [2.5, 1.14, .08]), box(.13, 1.8, .1, [4.5, 1.14, .08]),
        box(.1, 1.8, .08, [3.5, 1.14, .08]), box(2, .09, .08, [3.5, 2.05, .08])]);
    const shutter = many(6, i => plate([[.05, .12 + i * .3], [.67, .12 + i * .3], [.67, .34 + i * .3], [.05, .34 + i * .3]], .1));
    for (const at of [{ at: [1.72, 1.12, 0] }, { turn: [0, 0, -13], at: [4.66, .98, .06] }] as const) {
      putw('House, shutter', 'green-trim', moved(box(.74, 1.98, .08, [.36, 0, .06]), at)); putw('House, slats', 'green-dark', shutter.map(q => moved(q, at))); }
    putw('House, flower box', 'green-trim', box(2.2, .42, .5, [3.5, .62, .3], [0, 0, -1.5])); putw('House, earth', 'timber-dark', flat([2.5, 1.1, .52], [4.5, 1.07, .52], [4.5, 1.07, .1], [2.5, 1.1, .1]));
    for (const [x, lean, high] of [[2.75, -14, .62], [3.3, 9, .8], [3.72, -4, .55], [4.25, 22, .7]] as const) {
      putw('House, stalks', 'weed-pale', moved(beam([0, 0, 0], [0, high, 0], .05, .05, false), { turn: [12, 0, -lean], at: [x, 1, .32] }));
      putw('House, dead flowers', 'loose-dark', moved(disc([0, high, 0], [0, .3, 1], .17, .05, 6), { turn: [12, 0, -lean], at: [x, 1, .32] })); }
    for (const [n, x0, y0, x1, y1] of [[7, -6.36, 9.2, -.7, 13.06], [3, .3, 12.86, 2.7, 10.92], [2, 4.2, 9.72, 6.2, 8.14]] as const) for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, k = (y1 - y0) / (x1 - x0), w = Math.abs(x1 - x0) / n / 2;
      put(`House, lace ${i % 2}`, 'white-trim',
        plate([...many(6, (j): XY => { const u = 1 - j / 2.5, x = C.lerp(x0, x1, t) - u * -w; return [x, C.lerp(y0, y1, t) + (x - C.lerp(x0, x1, t)) * k - .1 - .3 * Math.sqrt(Math.max(0, 1 - u * u))]; })].reverse(),
          .1)); }
    // its back is what one rides on: the battens of a stage flat, and what somebody wrote there the last time it lay
    const behind = (s: Surface): Surface => moved(s, { turn: [0, 180, 0], at: [0, 0, -thick] });
    put('House, battens', 'timber', [[-5.5, .1, -5.5, 8.3, .3], [-3.3, .1, -3.3, 5.6, .26], [3.35, .1, 3.35, 9.2, .26], [5.5, .1, 5.5, 9.2, .3], [-3.1, 4.05, 5.3, 4.05, .26], [-3.1, .24, -1.5, .24, .26],
        [1.5, .24, 5.3, .24, .26], [3.5, 4.2, 5.4, 8.1, .2]].map(([x0, y0, x1, y1, w]) => {
          const l = Math.hypot(x1 - x0, y1 - y0), a = (y1 - y0) / l * w / 2, b = (x1 - x0) / l * w / 2; return behind(plate([[x0 + a, y0 - b], [x1 + a, y1 - b], [x1 - a, y1 + b], [x0 - a, y0 + b]], .05)); }));
    put('House, MISSED YOU', 'spray-red', moved(words('MISSED YOU', 1.2, .8), { turn: [180, 0, -90], at: [-3.6, 4.86, -thick - .03] }));
  });
  // what held it: two braces of a stage flat, to which it has not been nailed for years; between them somebody hangs up the washing
  const put = stood(z, looks(at[0], 0, at[1], HOUSE.looks)); for (const [u, far, back] of [[-5.05, -4.8, -3.5], [5.3, 7.3, -1.7]] as const) {
    put('Braces', 'timber', [beam([u, 0, -.4], [u + .1, 9.7, -.5], .3, .26), beam([u + .1, 8.9, -.6], [far, .1, back], .24, .22), beam([u, .12, -.3], [far + (far - u) * .06, .12, back * 1.08], .26, .22),
        beam([u + .05, 4, -.5], [C.lerp(u, far, .55), 3.9, back * .57], .18, .2)]); put('Braces', 'timber', moved(block([.5, 3, .5]), { at: [u, 0, -.45] }), FELT); }
}

// ---- WHO LIVES THERE --------------------------------------------------------------------------------------------------------------------
/** HOME, without the house: what one sees when it has fallen. Two balconies that somebody has put on to the deck behind it, over the Well: the parlour on one side of the way down, the bathroom on the other. */
const PARLOUR = { west: 55, east: 60.4, north: 44.6, south: 50 } as const, BATHROOM = { west: 55, east: 61.2, north: 58.02, south: 63 } as const;
function living(site: Site, z: Zone): void {
  const { props } = site, balcony = (...corners: readonly XZ[]): void => { const edge = C.plot(...corners.map(([x, q]): Point => [x, 0, q])); z.block('Balcony', { top: 'deck-pale', side: 'timber-white' }, edge, -.42);
    underside(z, 'Balcony', 'timber-dark', edge, [], .42); }, { west, east, north, south } = PARLOUR, b = BATHROOM;
  balcony([west, north], [east, north], [east, south], [west, south]); balcony([b.west, b.north], [b.east, b.north], [b.east, b.south], [b.west, b.south]);
  // (the parlour hangs over the road below: nothing of it may stand there. It is held from the pier's own beam)
  for (const q of [45.2, 47.3, 49.4]) z.put('Balcony struts', 'timber', [beam([55.05, -.62, q], [60.2, -.62, q], .22, .36), beam([55.1, -4.2, q], [59.4, -.78, q], .22, .26, false)], SEEN);
  z.repeat([[60.6, 0, 58.7], [60.7, 0, 62.4, 90], [57.4, 0, 62.5, 40]], p => p.put('Balcony posts', 'pile', beam([0, -.4, 0], [.12, -7.4, .1], .4, .4, false), SEEN), HOME);
  z.put('Balcony posts', 'pile', [beam([60.7, -.6, 62.2], [60.7, -5.4, 58.9], .22, .24, false), beam([60.4, -.6, 62.5], [57.6, -5.2, 62.5], .22, .24, false)], SEEN);
  // the parlour: a sofa before a television, which shows the dead whatever the dead look at; a carpet; a lamp that is lit
  props.stand(SOFA, [54.2, 0, 47, 84]); props.stand(RAILING, [60.15, 0, 47.3, 90]); props.stand(GULL, [59.2, 2.02, 47.5, 246]);
  for (const [k, paint, w, d] of [[0, 'mustard', 3.9, 3.3], [1, 'plum', 3.5, 2.9], [2, 'rose', 2.2, 1.6]] as const) z.put('Carpet', paint,
    moved(plate([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]), down(56.9, .02 + k * .02, 47.2, 5)), FLAT);
  const lamp = stood(z, { at: [57.4, 0, 45.3] }, { turn: [0, 0, -5] }); lamp('Standing lamp', 'iron', [turned(0, 0, [[.36, 0], [.34, .1], [.06, .16]], { sides: 8 }), beam([0, .1, 0], [0, 2.9, 0], .07, .07, false)]);
  lamp('Lamp shade', 'lamp', [turned(0, 0, [[.54, 2.45], [.26, 3.2]], { sides: 9 }), turned(0, 0, [[0, 2.5], [.52, 2.46]], { sides: 9 }), turned(0, 0, [[.26, 3.2], [0, 3.21]], { sides: 9 })]);
  z.put('Lamp, felt', 'iron', moved(block([.5, 3, .5]), { at: [57.4, 0, 45.3] }), FELT);
  const tv = stood(z, looks(59.2, 0, 47.5, 264), { turn: [0, 0, 3] }); tv('Television, crate', 'timber-pale', box(1.5, .84, .9, [0, 0, 0])); tv('Television', 'plum', box(1.8, 1.16, .84, [0, .86, 0]));
  tv('Television, screen', 'ghost', plate([[-.72, 1.08], [-.64, 1], [.3, 1], [.38, 1.08], [.38, 1.82], [.3, 1.9], [-.64, 1.9], [-.72, 1.82]], .44));
  // (and the dead look back: its eyes go with whoever rides by)
  const oval = (x: number, y: number, a: number, b: number): Surface => plate(many(9, i => [x + a * Math.cos(i * 40 * RAD), y + b * Math.sin(i * 40 * RAD)]), .46); tv('Television, mouth', 'night', oval(-.17, 1.19, .1, .07), FLAT);
  z.wreck('Television, eyes', { does: 'watches', pivot: [58.72, 1.52, 47.38], looks: [-.9945, 0, .1045], slide: [.16, .09] }, w =>
    stood(w, looks(59.2, 0, 47.5, 264), { turn: [0, 0, 3] })('Television, eyes', 'night', [-1, 1].map(e => oval(-.17 + e * .25, 1.52, .11, .17)), FLAT));
  tv('Television, knobs', 'brass', [disc([.62, 1.66, .42], [0, 0, 1], .1, .06, 7), disc([.62, 1.36, .42], [0, 0, 1], .1, .06, 7)]);
  tv('Television, aerial', 'iron', [beam([.3, 2, 0], [-.3, 2.95, -.1], .04, .04, false), beam([.3, 2, 0], [1.1, 2.75, .1], .04, .04, false)]); tv('Television, felt', 'timber', block([1.8, 2, .9]), FELT);
  // the bathroom: a tub, a watering can for a shower, and in the water the one duck that got away
  const bath = stood(z, looks(58.5, 0, 60.9, 196)), wide = (q: Surface): Surface => moved(q, { size: [1.42, 1, .82] });
  bath('Bath', 'white-trim', [turned(0, 0, [[.62, .22], [.86, .5], [.98, 1.1], [1.06, 1.16], [.96, 1.14], [.9, .9]], { sides: 14 })].map(wide));
  bath('Bath, water', 'basin', wide(disc([0, .95, 0], [0, 1, 0], .92, .02, 14, false)));
  bath('Bath, feet', 'brass', [-1, 1].flatMap(a => [-1, 1].map(b => moved(ball(.14, { sides: 6, rings: 4 }), { at: [a * .72, .13, b * .42] }))));
  bath('Shower', 'iron', tube(C.curve([[1.62, 0, .1], [1.6, 3.3, .1], [1.2, 3.5, .05], [.62, 3.42, 0]]), .055, 5));
  bath('Shower, can', 'tarp',
    [moved(turned(0, 0, [[0, 0], [.24, 0], [.27, .42], [0, .46]], { sides: 8 }), { turn: [0, 0, 62], at: [.55, 3.2, 0] }),
      moved(turned(0, 0, [[0, 0], [.05, 0], [.17, .3], [0, .32]], { sides: 7 }), { turn: [0, 0, 150], at: [.32, 3.05, 0] })]); bath('Bath, felt', 'timber', block([2.8, 1.16, 1.6]), FELT);
  z.repeat([[58.2, .84, 60.8, 236, .85]], duck, HOME); props.stand(RAILING, [58.4, 0, 62.8], [61, 0, 60.6, 90]);
  washing(z); bulbs([60.3, 1.9, 49.4], [61, 1.9, 58.8], .9)(z);
}
/** The line between the two braces: long johns, a sock, a sheet. Seen through the heart while the house stands; over the way down when it lies. */
function washing(z: Zone): void {
  const put = stood(z, looks(HOUSE.at[0], 0, HOUSE.at[1], HOUSE.looks), { at: [0, 0, -.95] }), a: XYZ = [-4.9, 7.05, .3], b: XYZ = [5.4, 7.35, .3], line = sagging(a, b, .62, 7), at = (x: number): number => {
    const t = (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t - .62 * 4 * t * (1 - t); }, cloth = (name: string, paint: string, x: number, outline: readonly XY[]): void => {
    const y = at(x); for (const e of [1, -1]) put(name, paint, moved(e > 0 ? plate(outline) : plate([...outline].reverse().map(([u, v]): XY => [u, v])), { turn: [e > 0 ? 3 : 3, 0, odd(x) * 3], at: [x, y, e * .012] }));
    };
  put('Washing line', 'night', tube(C.curve(line.points.map(([x, y]): Point => [x, y, 0])), .03, 4, false), FLAT);
  // (each piece hangs from the line: x from its middle, y from the line down)
  cloth('Long johns', 'cloth-cream', -3.4, [[-.62, .04], [-.95, -.9], [-.68, -.98], [-.5, -.5], [-.52, -2.35], [-.12, -2.35], [0, -1.35], [.14, -2.3], [.54, -2.36], [.5, -.5], [.72, -.95], [.98, -.84], [.62, .04]]);
  cloth('Sock', 'red', 2.35, [[-.17, .04], [-.17, -.7], [-.5, -.92], [-.44, -1.14], [.02, -1.06], [.16, -.8], [.16, .04]]); cloth('Handkerchief', 'cloth-plum', -2.05, [[-.4, .04], [-.42, -.7], [.36, -.74], [.4, .04]]);
  const [p, q] = [3.1, 4.7].map(x => [x, at(x), 0] as const), low = (v: XYZ): XYZ => [v[0], v[1] - 1.5, v[2] + .1],
    all = moved(moved(flat(low(p), low(q), q, p), { at: [0, 0, -.95] }), looks(HOUSE.at[0], 0, HOUSE.at[1], HOUSE.looks)).positions;
  z.quad('Sheet on the line', 'cloth-sheet', [0, 1, 2, 3].map(k => all.slice(k * 3, k * 3 + 3) as unknown as Point) as unknown as [Point, Point, Point, Point], { shadow: false });
}

// ---- THE PENNY ARCADE ---------------------------------------------------------------------------------------------------------------------
/** The other front: a tower of 1936 with its name down its middle, as thin as the house and as crooked. Its shutter has been down since the war. */
function arcade(z: Zone): void {
  const put = stood(z, looks(53.6, 0, 61.4, 232), { turn: [0, 0, -3.2] }),
    face = cutout([[-1.95, 0], [1.95, 0], [1.95, 6], [1.45, 6.5], [1.45, 9.4], [.95, 9.9], [.95, 13], [.5, 13.6], [-.5, 13.6], [-.95, 13], [-.95, 9.9], [-1.45, 9.4], [-1.45, 6.5], [-1.95, 6]], .34);
  put('Arcade', 'plaster-green', face.front); put('Arcade', 'white-trim', face.edge); put('Arcade', 'timber', face.back); put('Arcade, felt', 'timber', moved(block([3.9, 7, .4]), { at: [0, 0, -.18] }), FELT);
  put('Arcade, fins', 'white-trim', [-1.7, 1.7, -1.2, 1.2].map((x, i) => box(.16, i < 2 ? 2.2 : 5, .26, [x, 3.6, .13]))); put('Arcade, name', 'navy', box(1.3, 8.4, .2, [0, 4.1, .1]));
  put('Arcade, ARCADE', 'white-trim', [...'ARCADE'].map((c, i) => moved(words(c, .98), { turn: [0, 0, i === 3 ? 9 : 0], at: [i === 3 ? .1 : 0, 11.1 - i * 1.32, .22] })));
  z.repeat([-1, 1].flatMap(e => many(7, i => [e, i] as const)).map(([e, i]): Stand => {
        const lean = -3.2 * RAD, x = e * .56, y = 4.6 + i * 1.24, u = x * Math.cos(lean) - y * Math.sin(lean), v = x * Math.sin(lean) + y * Math.cos(lean), a = 232 * RAD;
        return [53.6 - Math.cos(a) * u + Math.sin(a) * .24, v, 61.4 - Math.sin(a) * u - Math.cos(a) * .24, 232]; }), b => b.put('Arcade bulbs', 'bulb-dead', moved(ball(.09, { sides: 5, rings: 3 }), {}), FLAT), HOME);
  put('Arcade, shutter', 'steel', plate([[-1.4, .1], [1.4, .1], [1.4, 2.8], [-1.4, 2.8]], .03)); put('Arcade, canopy', 'white-trim', box(3.9, .24, 1.2, [0, 3.1, .6], [0, 0, 2]));
  put('Arcade, card', 'sheet', moved(plate([[-.95, -.55], [.95, -.5], [.93, .58], [-.93, .54]]), { turn: [0, 0, -7], at: [.1, 1.75, .07] }));
  put('Arcade, BACK IN 5 MIN', 'spray-black', [moved(words('BACK IN', .34, .6), { turn: [0, 0, -7], at: [.13, 1.8, .1] }), moved(words('5 MIN', .34, .6), { turn: [0, 0, -7], at: [.05, 1.34, .1] })]);
  put('Arcade, brace', 'timber', [beam([.9, 7.4, -.4], [1.5, 0, -3.1], .22, .22), beam([-.9, 5.2, -.4], [-1.1, 0, -2.6], .2, .2)]);
}

/** How high a slope of the kit lies `x` metres from its top edge, counted from there: `deep` in all, with this foot, this crown and this steepness. */
const slope = (deep: number, foot: number, crown: number, steepest: number): ((x: number) => number) => {
  const s = section(deep, foot, crown, steepest);
  return x => {
    if (x <= 0) return 0; if (x >= s.run) return -deep; let a = 0, b = s.length;
    for (let n = 0; n < 22; n++) { const m = (a + b) / 2; if (s.run - s.at(m).x > x) a = m; else b = m; }
    return s.at(b).y - deep;
  };
};
/** A flight of steps for the eye. What the wheels feel is the line of its edges, up as well as down, and at its foot it runs out into the floor. `beside`: the slope that borders on it (1: on the left of whoever comes
 * up, -1: on his right): into that it passes without an edge. */
function flight(z: Zone, name: string, o: P.StairOptions & { rise: number; run: number }, beside: (x: number) => number, hand: 1 | -1): P.Stairs {
  const { at, top, way, width, steps, rise, run } = o, wx = Math.sin(way * RAD), wz = -Math.cos(way * RAD), deep = rise * steps, long = run * steps, pitch = Math.atan(rise / run);
  const seen = Object.create(z, { loft: { value: (...[of, paints, line, ribs, more]: Parameters<Zone['loft']>) => z.loft(of, paints, line, ribs, { ...more, ...SEEN }) } }) as Zone, s = P.stairs(seen, name, o);
  // (its section: straight down over the edges, then a bend; its line: across it from its right to its left, closest together where it borders on the slope)
  const bend = 4.5, on = bend * Math.tan(pitch / 2), begin = long - on * Math.cos(pitch), n = Math.ceil(long * 1.2);
  const high = (x: number): number => x < begin ? -x * rise / run : x >= long + on ? -deep : bend - deep - Math.sqrt(bend * bend - (long + on - x) ** 2);
  const out = [-.06, ...many(n, i => .45 + (begin - .75) * i / (n - 1)), ...many(7, i => C.lerp(begin, long + on + .8, i / 6))];
  const across = [0, .2, .4, .6, .8, width].map(d => hand * (d / width - .5)); if (hand > 0) across.reverse();
  z.loft(`${name}, felt`, 'timber', C.curve(across.map((u): Point => [at[0] - wz * width * u, top, at[1] + wx * width * u])), (_t, _p, i) => {
    const mix = C.smooth(width * (hand * across[i] + .5) / .8); return out.map(x => [x, C.lerp(beside(x), high(x), mix)] as const);
  }, { ...FELT, closed: false });
  return s;
}

// ---- THE STAIR BRIDGE -------------------------------------------------------------------------------------------------------------------
/** Over the castle's arm, where it runs across the street. A bank and a flight of steps at either end, and along its open side one ledge that goes up, over and down again. (Two metres high, and not less: the copings
 * of the pool run on under it, and whoever wants to grind up here would be pulled down to them through its boards.) */
const BRIDGE = { west: 33, east: 43.4, steps: 38.9, north: 15.8, south: 30.2, high: 2 } as const;
function bridge(site: Site, z: Zone): void {
  const { west, east, steps, north, south, high } = BRIDGE, paint = { tread: 'deck-pale', riser: 'white', side: 'white' }, low = high - .34, mid = (north + south) / 2,
    top = C.plot([west, high, north], [east, high, north], [east, high, south], [west, high, south]);
  z.block('Stair bridge', { top: 'deck-pale', side: 'white' }, top, low); z.put('Stair bridge, under', 'timber-dark', flat([west, low, north], [east, low, north], [east, low, south], [west, low, south]), SEEN);
  for (const [a, b] of [[north, north + .5], [south - .5, south]] as const) z.block('Stair bridge, foot', { top: 'white', side: 'white' }, C.plot([west, low, a], [east, low, a], [east, low, b], [west, low, b]), 0);
  for (const [q, way] of [[south, 180], [north, 0]] as const) {
    const land = way > 0, e = land ? 1 : -1, bank = { steepest: 28, foot: 3.6, crown: 2.2 }, beside = slope(high, bank.foot, bank.crown, bank.steepest),
      edge = many(12, (i): Point => [steps, high + beside(i * .55), q + e * i * .55]);
    P.ramp(z, 'Bridge bank', 'ply', land ? C.curve([[steps, high, q], [west, high, q]]) : C.curve([[west, high, q], [steps, high, q]]),
      { down: 'left', to: 0, ...bank, side: 'new', coping: false, open: [land ? 'first' : 'last'] });
    z.face('Bridge bank', 'new', C.curve(edge), 0, land ? 'left' : 'right', SEEN);
    const s = flight(z, 'Bridge stairs', { at: [(steps + east) / 2, q], top: high, way, width: east - steps, steps: 10, rise: .2, run: .42, paint }, beside, land ? -1 : 1);
    P.handrail(z, s, land ? 1.5 : -1.5, { paint: 'rail' });
  }
  // the ledge: twenty-eight metres with a hump, grown out of the boards at either end and ground from either end; and a low one on the other side, which only keeps one on the bridge
  const x = east + .42, end = (q: number, way: number, aside: number): Point[] => many(7, (i): Point => [x - aside * i / 6, C.lerp(.5, .05, i / 6), q + way * .45 * i]),
    hump = C.curve([...end(south + 4.1, 1, 0).reverse(), [x, high + .46, south + .02], [x, high + .46, south - .02], [x, high + .5, mid], [x, high + .46, north + .02],
      [x, high + .46, north - .02], ...end(north - 4.1, -1, .9)]); // (its northern end turns away from the castle's fence, out into the street)
  // (from its noses up it leans on the steps on one side and stands on the deck with the other: whoever comes straight at it from the Exit rides up it, and flies)
  const off = (p: Point): number => Math.max(p[2] - south, north - p[2]);
  bench(z, 'Bridge hump', { top: 'white-trim', side: 'green-trim' }, hump, .42, (p, side) => side > 0 ? C.clamp(high - .1 - off(p) * .2 / .42, 0, high - .1) : off(p) < 0 ? low : 0, (p, side) => side > 0 || off(p) > 0, p => off(p) > 4);
  // (and where it leaves the ground it is closed towards the arm)
  for (const [q, a, b] of [[south - .01, x + 1.16, east], [north + .01, east, x + 1.16]] as const) z.put('Bridge hump', 'green-trim', flat([a, 0, q], [b, 0, q], [b === east ? east : x + .42, low, q], [a === east ? east : x + .42, low, q]));
  P.ledge(z, 'Bridge kerb', { top: 'white-trim', side: 'green-trim' },
    C.curve([[west + .26, high + .02, south - .05], [west + .26, high + .4, south - 1.8], [west + .26, high + .4, north + 1.8], [west + .26, high + .02, north + .05]]), { width: .4, base: high - .02 });
  // an arch of boards under either side of it; its lamp
  const span = (south - north) / 2,
    arch = cutout([[-span, low], [-span, .02], ...many(13, (i): XY => { const t = i / 6 - 1; return [t * (span - .5), .02 + 1.44 * Math.sqrt(Math.max(0, 1 - t * t * .985))]; }), [span, .02], [span, low]], .12);
  for (const [at, bearing] of [[east + .86, 90], [west - .02, 270]] as const) { const put = stood(z, looks(at, 0, mid, bearing)); put('Bridge arch', 'white', [arch.front, arch.edge, arch.back]); }
  site.props.stand(LAMP_DEAD, [32, 0, 13.4, 20]);
}

// ---- BEYOND THE BRIDGE: where the midway burnt --------------------------------------------------------------------------------------------------
/** THE STRENGTH TESTER has been hit too hard and lies along the street: twelve metres to grind, from WEAK to HERO, and at the end of it the bell. [x, height, z] of its back. */
const STRIKER = C.curve([[33.9, .58, 11.4], [34.12, .6, 9.2], [33.86, .56, 6.6], [33.5, .54, 4], [33.56, .5, 1.6], [33.3, .5, -.6]]);
function beyond(site: Site, z: Zone): void {
  const { props } = site, at = C.distances(STRIKER), total = at[at.length - 1], n = 6, paints = ['red', 'white-trim', 'green-trim', 'white-trim', 'mustard', 'red'];
  for (let i = 0; i < n; i++) { const line = C.part(STRIKER, total * i / n, total * (i + 1) / n), w = (t: number): number => C.lerp(.52, .4, (i + t) / n);
    z.loft('Striker', paints[i], line, (t, p) => [[w(t), .02 - p[1]], [w(t), 0], [-w(t), 0], [-w(t), .02 - p[1]]], { capPaint: 'timber-pale' });
    z.loft('Striker, groove', 'night', line, [[.09, .02], [-.09, .02]], { ...FLAT, closed: false }); }
  for (const side of ['left', 'right'] as const) z.rail(C.offset(STRIKER, (t: number) => C.lerp(.5, .38, t), side), { bare: true, name: `Striker, ${side} edge` });
  P.kicker(z, 'Striker ramp', { ride: 'ply', side: 'new' }, { foot: [33.72, 13.45], way: 5, length: 2.06, height: .56, width: 1.2, floor: 0 });
  // its foot stayed where it stood, with the pad that was struck; the mallet lies where it was dropped
  const foot = stood(z, { at: [32.1, 0, 11.8] }, { turn: [0, 0, 2] }); foot('Striker, foot', 'green-trim', turned(0, 0, [[1.1, 0], [1.1, .3], [.94, .4], [0, .4]], { sides: 10 }));
  foot('Striker, stump', 'timber-pale',
    many(5, i => { const a = i * 1.3; return moved(block([.3, .5 + .5 * dice(i + 3), .26], { taper: [.3, .5] }), { turn: [odd(i) * 9, i * 50, odd(i + 2) * 9], at: [Math.cos(a) * .3, .38, Math.sin(a) * .26] }); }));
  foot('Striker, pad', 'mustard', turned(.1, .74, [[.3, .36], [.26, .6], [0, .66]], { sides: 7 })); foot('Striker, felt', 'timber', block([1.7, .8, 1.7]), FELT);
  z.put('Mallet', 'timber-pale', beam([30.4, .3, 12.6], [31.6, .12, 14.9], .12, .12), SEEN);
  z.put('Mallet', 'timber', moved(turned(0, 0, [[.3, -.5], [.34, -.44], [.34, .44], [.3, .5]], { sides: 8 }), { turn: [90, 28, 0], at: [30.4, .34, 12.6] }), SEEN);
  z.put('Mallet', 'timber-pale', [-1, 1].map(e => moved(disc([0, 0, 0], [0, 0, e], .3, .01, 8, false), { turn: [0, 28, 0], at: [30.4 + e * .5 * Math.sin(28 * RAD), .34, 12.6 + e * .5 * Math.cos(28 * RAD)] })), SEEN);
  // THE BELL on its star: who gets so far takes it with him
  z.wreck('Bell', { does: 'smashes', speed: 4, back: 25 }, w => {
    const put = stood(w, looks(33.25, 0, -1.4, 172), { turn: [0, 0, 11] }),
      star = cutout(many(14, (i): XY => { const a = (90 + i * 180 / 7) * RAD, r = i % 2 ? .8 : 1.34; return [Math.cos(a) * r, 1.22 + Math.sin(a) * r]; }), .12); put('Bell, star', 'red', star.front);
    put('Bell, star', 'timber-pale', [star.edge, star.back]);
    put('Bell', 'brass', moved(turned(0, 0, [[.62, 0], [.56, .16], [.42, .5], [.24, .78], [0, .86]], { sides: 10 }), { at: [0, .82, .34] }));
    put('Bell, clapper', 'iron', moved(ball(.13, { sides: 6, rings: 4 }), { at: [0, .74, .34] }));
  });
  for (const [text, q, x] of [['WEAK', 9.7, 36.4], ['SO-SO', 7, 36.2], ['STRONG', 4.3, 36.2], ['HERO!', 1.6, 35.9]] as const) {
    z.put('Strength', 'spray-white', moved(words(text.replace('!', ''), .8, .8), down(x + .2, .06, q, 2)), FLAT);
    z.put('Strength', 'spray-white', moved(plate([[-2.1, -.3], [2.3, -.34], [2.3, -.22], [-2.1, -.16]]), down(x, .06, q, 2)), FLAT); }
  // where the banana train went through, somebody has nailed a ramp: over it, not into it
  // (its sides slope as well: whoever comes close by it is not stopped)
  z.loft('Hop', ['new', ...Array(7).fill('ply'), 'new'], C.curve([[38.4, 0, 10.1], [39.3, 0, 10.1], [41.7, 0, 10.1], [42.6, 0, 10.1]]),
    (t: number) => ([[0, .01], [-.7, .12], [-1.3, .3], [-1.9, .52], [-2.2, .53], [-2.9, .35], [-3.6, .14], [-4.2, .04], [-4.2, -.02], [0, -.02]] as const).map(([x, y]): XY => [x, y > 0 && (t < .01 || t > .99) ? .012 : y]), { capPaint: 'new', crease: 12 });
  props.stand(STALL, [29.3, 0, 7.8, 96]); props.stand(STALL_SHUT, [30.7, 0, 1.3, 78]); props.stand(KIOSK, [29.6, 0, 14.2, 60]); props.stand(CONE, [27.4, 0, 12, 140]); props.stand(STUD_WALL, [32.8, 0, -4.2, 64]);
  props.stand(GULL, [45.16, 4.76, -1.8, 200], [29.6, 3.62, 9.4, 60], [30, 3.62, .3, 130, 1.1], [43.8, 2.5, 20.6, 250]);
  props.stand(WEEDS, [44.8, 0, 6.4, 60, .8], [31, 0, -.8, 10], [46.4, 0, -4.4, 90, .9]);
  sag(z);
}
/** THE STREET THAT SAGS: eight metres of loose boards over the landing stage. With X, or with a hop at its edge, he is over them before they go; whoever only pushes finds out what he weighs. */
function sag(z: Zone): void {
  const dip = (q: number): number => -.34 * (1 - ((q + 7.25) / 4.25) ** 2),
    line = (x: number, a: number): Curve => C.curve(many(9, (i): Point => { const q = -3.02 - 8.46 * i / 8; return [x + a * (i / 8 - .5), dip(q), q]; }));
  z.wreck('Loose street', { does: 'gives', hold: .5, back: 15 }, w => {
    looseBoards(w, 'Loose street', line(39.4, 0), 9.92, { missing: 1, beams: false }); // (what one feels is one floor from side to side; what one sees are two rows of boards, each crooked in its own way)
    for (const [x, wide, seed] of [[36.92, 5, 4], [41.9, 4.9, 9]] as const) for (let i = 0; i < 12; i++) {
      const n = seed * 97 + i * 7.3, q = -3.38 - i * .702, r = (k: number): number => scatter(n + k), tilt = (dip(q - .35) - dip(q + .35)) / -.7, skew = (r(1) - .5) * .3, half = wide / 2 - .06 - r(2) * .12,
        up = (k: number): number => dip(q) + .03 + (r(k) - .45) * .07;
      board(w, 'Loose boards', { top: ['loose', 'loose-pale', 'loose-dark'][Math.floor(r(3) * 3)], side: 'timber' }, [x - half + (r(4) - .5) * .16, up(5), q + skew], [x + half + (r(6) - .5) * .16, up(7), q - skew],
        .56 + .08 * r(8), .13, { closed: true, up: [0, 1, tilt] });
    }
    for (const x of [35.2, 38.6, 40.4, 43.7]) for (const [q0, q1] of [[-3.2, -7.2], [-7.3, -11.3]] as const) board(w, 'Loose beams', { top: 'timber-dark' }, [x, dip(q0) - .15, q0], [x + odd(x) * .2, dip(q1) - .15, q1],
      .22, .26, { closed: true });
  });
  // over the way on to them hangs a sheet, and beside it a dial that has made up its mind
  for (const [x, lean] of [[31.3, -.3], [45.2, .34]] as const) {
    z.put('Weight posts', 'timber-green', beam([x, 0, -1.9], [x + lean, 6.7, -1.95], .3, .3), SEEN); z.put('Weight posts', 'timber', moved(block([.4, 4, .4]), { at: [x, 0, -1.9] }), FELT); }
  sheet([31.2, 6.6, -1.7], [45.3, 6.4, -1.7], 1.9, 'GUESS YOUR WEIGHT')(z); z.put('No refunds', 'spray-black', moved(words('NO REFUNDS', 1, 1), looks(38.2, 4.86, -1.83, 0)), FLAT); // (for those who come from the sea)
  const dial = stood(z, looks(45.16, 3.7, -1.72, 180), { turn: [0, 0, -4] }); dial('Dial', 'green-trim', moved(turned(0, 0, [[1.08, -.14], [1.08, .08], [.94, .12]], { sides: 18 }), { turn: [90, 0, 0] }));
  dial('Dial, face', 'white-trim', disc([0, 0, .06], [0, 0, 1], .98, .02, 18, false)); dial('Dial, back', 'timber', disc([0, 0, -.12], [0, 0, -1], 1.06, .01, 14, false));
  dial('Dial, marks', 'night',
    many(9, i => { const a = (210 - i * 30) * RAD, c = Math.cos(a), v = Math.sin(a), t = [-v, c];
        return flat([c * .72 - t[0] * .03, v * .72 - t[1] * .03, .1], [c * .88 - t[0] * .03, v * .88 - t[1] * .03, .1], [c * .88 + t[0] * .03, v * .88 + t[1] * .03, .1],
        [c * .72 + t[0] * .03, v * .72 + t[1] * .03, .1]); }).map(q => q.normals[2] > 0 ? q : { ...q, normals: q.normals.map(v => -v), indices: [0, 2, 1, 0, 3, 2] }));
  dial('Dial, needle', 'door-red', moved(plate([[-.06, -.16], [.06, -.16], [.015, .74], [-.015, .74]], .12), { turn: [0, 0, -122] })); dial('Dial, needle', 'door-red', disc([0, 0, .12], [0, 0, 1], .1, .03, 8));
}

// ---- THE WELL -----------------------------------------------------------------------------------------------------------------------------
/** The cellar of the house that is not there: seven metres down, under the open sky. Its floor is ply laid on the beach: level in the north, where the castle's ways out and the road below meet it, and up with the sand
 * to the foot of the lane. */
const cellar = (q: number): number => Math.max(-7.45, beach(0, q) + .07), LANE = { edge: 55, north: 50, south: 56.2, stairs: 58 } as const;
/** Where the road below comes in that floor lies over the road's first metres, a sheet's thickness higher: left at one height the two would run in and out of each other. */
const floorAt = (x: number, q: number): number => Math.max(cellar(q), -7.365 - .085 * Math.max(C.ramp(x, 66.5, 69.5), C.ramp(q, 43.6, 40)));
/** THE TARGET. A quarter of five metres right across the end of the lane: it sends the ball straight back, and the heart of the attic window lies upon it. In the north it goes round a corner, for those whom the
 * castle spits out. It stands between the old coaster's legs and the road. */
const TARGET: Curve = C.spline([[73.54, 58.9, -2.6], [73.66, 55, -2.6], [73.84, 50, -2.6], [74, 46, -2.6], [74.16, 43.4, -2.6], [74.7, 41.3, -2.6], [76.1, 39.7, -2.6], [78.1, 39.1, -2.6], [80.3, 38.9, -2.6]],
  { step: 1.4 });
function well(z: Zone): void {
  const { edge, stairs, north, south } = LANE, lip = C.straight([edge, 0, south], [edge, 0, north], 2.2),
    lane = P.ramp(z, 'Lane', 'ply', lip, { down: 'right', to: (_, p) => cellar(p[2]), steepest: 44, foot: 5, crown: 3, side: 'new', coping: false, open: ['first', 'last'] });
  z.face('Lane', 'new', C.curve([[edge + .02, -.04, stairs], [edge + .02, -.04, north]]), -9, 'left');
  // (its open side is let down to the floor like a hip, so that nobody who comes back a little beside it meets an edge; under the parlour it stands upright, for there goes the road)
  const side = slope(-cellar(north), 5, 3, 44), edgeAt = (x: number): Point => [edge + x, side(x), north], run = lane.foot.points[lane.foot.points.length - 1][0] - edge,
    flank = many(8, i => edgeAt(C.lerp(5.4, run - .12, i / 7)));
  // (its foot is the floor's own edge as far as the floor goes; further in it dives under the road)
  const skirt = z.wall('Lane flank', 'ply', C.curve(flank), { down: 'left', to: (_, p) => C.lerp(floorAt(p[0], 48.8), -7.5, C.ramp(p[0], 62.6, 61.4)), foot: 1.4, steepest: t => C.lerp(86, 36, C.smooth(t * 2.2)), vert: false, rock: true });
  const brink = C.curve([[edge, 0, north], ...many(7, i => edgeAt(.8 + i * .75)), ...flank.slice(0, 2)]); z.face('Lane', 'new', brink, -9, 'left', SEEN);
  z.face('Lane, felt', 'new', C.raise(brink, -.7), -9, 'left', FELT); // (a brink that is felt right up to the wheels would catch whoever climbs along it)
  // the cellar stairs beside it, and their banister: twelve metres down
  const beside = slope(-cellar(south), 5, 3, 44), s = flight(z, 'Cellar stairs', { at: [edge, (stairs + south) / 2], top: 0, way: 90, width: stairs - south, steps: 23, rise: .3, run: .4, base: -9,
    paint: { tread: 'timber-pale', riser: 'timber-white', side: 'timber-white' } }, beside, 1), q = stairs - .55, end = s.foot[0];
  z.face('Cellar stairs, felt', 'timber', C.curve(many(8, (i): Point => { const x = i * 1.25, h = Math.max(.2, -x * .75 - s.y); return [edge + x, s.y + h - Math.min(.7, h * .45), stairs]; })), -9, 'right', FELT);
  z.face('Lane', 'new', C.curve(many(9, (i): Point => [edge + i * .62, beside(i * .62), south])), (_, p) => p[1] - 1.4, 'right', SEEN);
  z.rail(C.curve([[edge - .25, .92, q], [edge, .92, q], [end, s.y + .92, q], [end + .9, s.y + .78, q], [end + 2, s.y + .46, q], [end + 3.4, s.y + .05, q]]), { height: t => t > .8 ? 0 : .9, posts: 2.6, radius: .07, name: 'Banister' }); // (its foot runs down into the floor: whoever comes up the steps along it rides up on it, and not against its end)
  z.put('Newel', 'white-trim', moved(turned(0, 0, [[.17, 0], [.17, .7], [.1, .78], [.13, .98]], { sides: 8 }), { at: [edge - .3, 0, q] }), SEEN);
  z.put('Newel', 'brass', moved(ball(.2, { sides: 8, rings: 6 }), { at: [edge - .3, 1.12, q] }), SEEN);
  for (let i = 0; i < 5; i++) z.put('Lane arrows', 'navy', moved(plate([[-.16, 0], [0, .1], [.16, 0], [0, .82]]), down(edge - 1.1 - .28 * Math.abs(i - 2), .03, 51.1 + i * 1.12, 90)), FLAT);
  const wall = P.ramp(z, 'Target', { paint: 'ply', bands: [[.34, 'new-pale']] }, TARGET,
    { down: 'left', to: (_, p) => cellar(p[2]), foot: (_, p) => (p[1] - cellar(p[2])) * .88, deck: 1.9, deckPaint: 'ply', side: 'new', base: -9, coping: false });
  z.coping(TARGET, 'left', { name: 'Target coping' });
  // the floor, a bank down to the sand on its open side, its edge in the north
  const west = 65.6, far = 32.6, low = cellar(far), corner = wall.foot.points[wall.foot.points.length - 1];
  z.ground('Well floor', 'ply', C.plot([end, cellar(stairs), stairs], [end, cellar(south), south], lane.foot, flank[7], ...[...skirt.points].reverse().filter(p => p[0] > 62.6), [63.1, floorAt(63.1, 47.5), 47.5], [west, floorAt(west, 46.9), 46.9],
      [west, floorAt(west, 43.6), 43.6], [west, low, far], [corner[0], low, far], wall.foot), [], { spacing: 5, relief: floorAt });
  P.ramp(z, 'Well bank', 'ply', C.straight([west, low, far + .06], [west, floorAt(west, 43.6), 43.6], 3), { down: 'left', to: (_, p) => beach(p[0], p[2]) + .03, steepest: 20, foot: 2, crown: 1, side: 'new', coping: false });
  z.face('Well floor', 'new', C.curve([[west, low, far], [corner[0], low, far], corner]), -8.7, 'left');
  // its back, for who comes along the beach: ply on studs
  const ways = C.sideways(wall.back, 'right');
  z.repeat(wall.back.points.flatMap((p, i): Stand[] => i % 3 !== 1 ? [] : [[p[0] + ways[i][0] * .1, 0, p[2] + ways[i][1] * .1, Math.atan2(ways[i][0], -ways[i][1]) / RAD]]),
    u => u.put('Target studs', 'new-pale', beam([0, -9, 0], [0, -2.95, 0], .2, .16, false), SEEN), HOME);
  const [b0, b1] = [4, 7].map(i => wall.back.points[i]), facing = Math.atan2(b0[2] - b1[2], b0[0] - b1[0]) / RAD;
  for (const [text, y] of [['WRONG', -5.1], ['SIDE', -6.3]] as const) z.put('Wrong side', 'spray-red', moved(words(text, .74, .9), looks((b0[0] + b1[0]) / 2 + .08, y, (b0[2] + b1[2]) / 2, facing)), FLAT);
  score(z);
}
/** The board that hung over a ball game in the arcade: the skaters have set it up behind their quarter, and mended its name. Who rolls down the lane is the ball. */
function score(z: Zone): void {
  const at: XYZ = [76.5, -2.6, 50.2], put = stood(z, looks(...at, 268), { turn: [-6, 0, 1.4] }), board = cutout([[-3.8, .5], [3.8, .5], [3.8, 5.2], [3.4, 6.1], [-3.4, 6.1], [-3.8, 5.2]], .16);
  put('Score board', 'green-dark', board.front); put('Score board', 'mustard', board.edge); put('Score board', 'timber', board.back);
  // (its rings all but touch at the top, as they do on such a board: so there is room under each for a number that can be read from the top of the lane, twenty metres off)
  for (const [i, r] of [2.68, 2.18, 1.68, 1.18, .66].entries()) { const y = 3.24 + i * .46 - (i === 4 ? .06 : 0), high = i === 4 ? .7 : .72; put('Score rings', 'white', disc([0, y, .02 + i * .1], [0, 0, 1], r, .06, 18));
    put('Score fields', i % 2 ? 'navy' : 'door-red', disc([0, y, .085 + i * .1], [0, 0, 1], r - .11, .01, 18, false));
    put('Score numbers', 'door-white', moved(words(String((i + 1) * 10), high), { at: [0, i === 4 ? y - .35 : y - r + .2, .11 + i * .1] })); }
  for (const e of [-1, 1]) { put('Score corners', 'white', disc([e * 3.1, 5.42, .01], [0, 0, 1], .52, .06, 10)); put('Score corners', 'night', disc([e * 3.1, 5.42, .08], [0, 0, 1], .38, .01, 9, false));
    put('Score numbers', 'door-white', moved(words('100', .5), { at: [e * 3.06, 4.24, .03] })); }
  // ROLL THE BALL, it said
  const name = cutout([[-4.4, 6.3], [4.4, 6.3], [4.6, 6.9], [4.4, 7.6], [-4.4, 7.6], [-4.6, 6.9]], .2); put('Score name', 'navy', name.front); put('Score name', 'timber-pale', [name.edge, name.back]);
  put('Score, ROLL THE BALL', 'door-white', moved(words('ROLL THE BALL', .8), { at: [0, 6.55, .03] }));
  const patch: Move = { turn: [0, 0, -5], at: [2.75, 6.24, .12] }; put('Score patch', 'ply', moved(box(3.7, 1.1, .08, [0, 0, 0]), patch));
  put('Score, BONES', 'spray-red', moved(words('BONES', .82, 1), { turn: [0, 0, -5], at: [2.78, 6.38, .19] }));
  put('Score posts', 'new', [-3, 3].flatMap(x => [beam([x, -.1, -.3], [x, 7.3, -.3], .26, .26), beam([x, 4.6, -.42], [x, 0, -.95], .18, .2)]));
  put('Score, felt', 'timber', moved(block([8, 6.5, .5]), { at: [0, 0, -.2] }), FELT);
}

export function midway(site: Site): void {
  const { plan } = site, z = plan.zone('Midway'), fronts = plan.zone('Fronts');
  street(site, z); bridge(site, z); beyond(site, z); house(fronts); arcade(fronts); living(site, fronts); well(plan.zone('Well'));
}
