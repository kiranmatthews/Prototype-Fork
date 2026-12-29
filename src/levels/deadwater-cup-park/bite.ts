import { looseBoards } from '../../parkKit/boards';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { PutOptions, Zone } from '../../parkKit/plan';
import { ball, beam, cutout, disc, flipped, moved, ring, sagging, space } from '../../parkKit/shapes';
import { faced, ground, merge, section, surface, tube, turned, type Surface } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { SEA, STAGE, deckY, head } from './lines';
import { LAMP_BURNT } from './props/pier';
import { CONTROLS, KRAKEN_TUB } from './props/rides';
import { BEAMS, BOOMBOX, GULL, GULL_CROSS, SHOES, SOFA, bulbs, sheet } from './props/ruin';
import type { Site } from './site';
import { RAD, broken, dice, plus } from './works';

// THE BITE: where the fire broke the pier in two. Twenty-eight metres of water with black stumps in it, and what leads over: a wheel as tall as a church that comes down in front of the
// rider and is the bridge he needs, a rope bridge nobody should trust, rafts, and a fallen piece of deck. On its southern shore Mrs Squid has her yard.
//
// Everything here stands in the burnt part of the pier, so whatever the park built is black and silver by itself (lines.ts, BURNS). Colour is what came after the fire: ply, bed sheets, spray, a string of
// bulbs. The skaters who brought it are romantics: there is a peace sign on the wheel, and the kraken holds a daisy out to Mrs Squid.

type V = readonly [number, number, number];
type Put = (name: string, paint: string, s: Surface, o?: PutOptions) => void;
type Bar = readonly [from: V, to: V, wide: number, high?: number];
const SEEN = { solid: false } as const, FLAT = { solid: false, shadow: false } as const, FELT = { visible: false, shadow: false, rock: true } as const;
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const row = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i)), all = (parts: readonly Surface[]): Surface => parts.reduce((into, s) => merge(into, s), surface());
const beams = (list: readonly Bar[], ends = false): Surface => all(list.map(([a, b, w, h = w]) => beam(a, b, w, h, ends)));
/** A road of ply. Nothing of it stands upright but for the eye: a board on a slope feels every upright face that begins a hand over its wheels, and an edge that lies along the slope does so a little further up. So
 * its sides are only seen, and its ends are left open: they lie under the ground it comes out of and goes back into. */
function sheeted(z: Zone, name: string, line: Curve, wide: number, thick = .12): void {
  const w = wide / 2; z.loft(name, 'ply', line, [[w, 0], [-w, 0]], { closed: false, rock: true }); z.loft(name, 'ply-dark', line, [[-w, -thick], [w, -thick]], { closed: false, faces: 'down', rock: true });
  for (const e of [1, -1]) z.loft(`${name}, edges`, 'new', line, [[w * e, -thick], [w * e, 0]], { ...SEEN, closed: false, faces: e > 0 ? 'right' : 'left' });
}
/** A flat shape on the ground or on a wall: a place, and the two directions it is drawn along (it looks to the side from which they turn against the clock). `both`: seen from behind as well. */
function shape(at: V, right: V, up: V, outline: readonly (readonly [number, number])[], both = false): Surface {
  const s = surface(), n = unit(cross(right, up)), p = outline.map(([a, b]) => plus(plus(at, right, a), up, b)), middle = p.reduce((m, q) => plus(m, q, 1 / p.length), [0, 0, 0] as V);
  for (const way of both ? [1, -1] : [1]) { const first = s.positions.length / 3;
    for (const q of [middle, ...p]) { s.positions.push(...plus(q, n, way * (both ? .012 : 0))); s.normals.push(n[0] * way, n[1] * way, n[2] * way); s.uvs.push(0, 0);
      } p.forEach((_, i) => s.indices.push(first, first + 1 + i, first + 1 + (i + 1) % p.length)); }
  return faced(s);
}
/** A flat sheet between some places, laid out in metres; it looks the way `out` points. */
function panel(out: V, p: readonly V[]): Surface {
  const s = surface(), u = unit(minus(p[1], p[0])), m = unit(cross(u, minus(p[2], p[0]))), n: V = m[0] * out[0] + m[1] * out[1] + m[2] * out[2] < 0 ? [-m[0], -m[1], -m[2]] : m, v = cross(n, u),
    on = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  p.forEach((q, i) => { const d = minus(q, p[0]); s.positions.push(...q); s.normals.push(...n); s.uvs.push(on(d, u), on(d, v)); if (i > 1) s.indices.push(0, i - 1, i); }); return faced(s);
}

/** AN ARM OF THE KRAKEN THAT BURNT: one skin (where all is black nobody sees a paler belly), and its suckers, which are what one knows it by: they are enamelled plates, and all a fire can do to enamel is to let
 * the rust in. The skin itself is what one runs into. */
function arm(put: Put, name: string, line: Curve, o: { from: number; to: number; taper?: number; holds: V; every?: number; sides?: number }): void {
  const { from, to, taper = 1, holds, every = 1.7, sides = 9 } = o, p = line.points, at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(...minus(p[i], p[i - 1])));
  const total = at[at.length - 1], R = (t: number): number => C.lerp(from, to, t ** taper), cups = surface();
  put(name, 'kraken', tube(line, (_t, _q, i) => R(at[i] / total), sides), { rock: true });
  for (let s = from * .9; s < total - to * 2;) {
    let k = 1; while (k < at.length - 1 && at[k] < s) k++; const f = (s - at[k - 1]) / (at[k] - at[k - 1] || 1), q = plus(p[k - 1], minus(p[k], p[k - 1]), f), d = unit(minus(p[k], p[k - 1])), h = minus(holds, q),
      n = unit(plus(h, d, -(h[0] * d[0] + h[1] * d[1] + h[2] * d[2]))), side = cross(d, n), r = R(s / total);
    for (const e of [-1, 1]) { const m = unit(plus(n, side, e * .58)), big = r > .85; merge(cups, disc(plus(q, m, r * .93), m, r * .44, big ? .1 + r * .11 : .1, 6, big)); } // (the small ones are only faces: nobody sees more)
    s += Math.max(.6, r * every);
  }
  put(`${name}, suckers`, 'ninth-pale', cups, SEEN);
}
/** Where the plaster has come off an arm: its dark inside, the hoops it was built on, and laths of which each ends where it will. From a place on, so far along a direction. */
function bones(put: Put, name: string, at: V, way: V, r: number, long: number, hoops: number, seed: number): void {
  const d = unit(way), u = unit(cross(d, [0, 1, 0])), v = cross(u, d), rim = (s: number, a: number, k = 1): Point => plus(plus(plus(at, d, s), u, Math.cos(a) * r * k), v, Math.sin(a) * r * k);
  put(name, 'night', disc(plus(at, d, .02), d, r * .84, .03, 9, false), FLAT);
  for (let i = 0; i < hoops; i++) put(name, 'rust', tube({ closed: true, points: row(10, k => rim((i + .7) * long / (hoops + .4), k / 10 * 6.2832, 1 + .03 * i)) }, .1, 3), SEEN);
  put(name, 'lath', beams(row(9, (i): Bar => { const a = (i + dice(seed + i) * .5) / 9 * 6.2832;
    return [rim(-.5, a), rim(long * (.35 + .75 * dice(seed + i * 3)), a + (dice(seed + i * 5) - .5) * .2, 1 + .1 * dice(seed + i * 7)), .2, .09]; }), true), SEEN);
}

// ---- THE WHEEL -----------------------------------------------------------------------------------------------------------------------------------------------
//
// The second Space Wheel. Its twin fell years ago and lies on the pier's head. This one stands on the brink on its back legs alone, the front ones are burnt off at the foot, and all that holds it is an arm of
// the kraken, with no plaster left on its elbow. Somebody has seen what the twin did, and has nailed ply to it for the day it comes down as well. From the start one sees a wheel with a PEACE SIGN on it; once
// it lies one knows that it was a road map: a ring road, a road straight over the hub, and two that join it from the sides.
//
// It is drawn as it stands and as one looks at it from the shore: x to the right, y up from its foot, z towards the shore. LAID puts it down over the water: that is how the level keeps it.
// It has started to fall long ago: it leans out over the water by a third of a right angle, its legs through the boards, and hangs in the kraken's arm. (That is also what lets one SEE it fall. The camera looks down over his
// head: of a wheel that stands upright it shows him the feet, until the last half second; of one that leans it shows more than half all the way, for two seconds.)
const WHEEL = { at: [-38, .12, -41.5] as Point, hub: 23, out: 19, inn: 14, turn: 59, lies: -94.54, face: .15 } as const, LAID = { turn: [WHEEL.lies, 0, 0], at: WHEEL.at } as const;
/** A place on the wheel in the level, as it lies and as it stands. */
const posed = (deg: number) => (x: number, y: number, z = 0): Point => { const a = deg * RAD; return [WHEEL.at[0] + x, WHEEL.at[1] + y * Math.cos(a) - z * Math.sin(a), WHEEL.at[2] + y * Math.sin(a) + z * Math.cos(a)]; };
const lying = posed(WHEEL.lies), upright = posed(WHEEL.lies + WHEEL.turn);
/** So many degrees from its top (clockwise), so far from its hub, so far to the right of that spoke. */
const onWheel = (deg: number, r: number, aside = 0): [number, number] => { const s = Math.sin(deg * RAD), c = Math.cos(deg * RAD); return [s * r + c * aside, WHEEL.hub + c * r - s * aside]; };
const round = (from: number, to: number, r: number, step = 7): [number, number][] => { const n = Math.max(1, Math.round(Math.abs(to - from) / step)); return row(n + 1, i => onWheel(from + (to - from) * i / n, r)); };

/** The bars of the sign: the one at the top went on crooked (so it leads clear of the Serpent's end on the head and of the door behind that). Between 64 and 72 degrees a piece of the ring is missing: two metres
 * and a bit. At eighteen metres a second one is over it before one knows; slower, one hops. */
const BARS = [20, 135, 180, 225] as const, BAR = 4.4, BOSS = 3.3, GAP = [64, 72] as const;
/** The edge of the opening between two bars, from the one to the other round the ring and back past the hub. */
function opening(a: number, b: number): { ring: [number, number][]; back: [number, number][] } {
  const d = Math.asin(BAR / 2 / WHEEL.inn) / RAD, near = BAR / 2 / Math.sin((b - a) / 2 * RAD), e = Math.asin(BAR / 2 / BOSS) / RAD;
  return { ring: round(a + d, b - d, WHEEL.inn), back: near > BOSS ? [onWheel((a + b) / 2, near)] : round(b - e, a + e, BOSS, 16) };
}
function sign(): { front: Surface; edge: Surface; back: Surface } {
  const { out, inn } = WHEEL, east = opening(BARS[0], BARS[1]), torn = (deg: number, seed: number): [number, number][] => row(8,
    i => onWheel(deg + (dice(seed + (i >> 1)) - .5) * 2.4, C.lerp(inn, out, [0, .26, .26, .49, .49, .77, .77, 1][i])));
  const [g0, g1] = GAP, inner = (from: number, to: number): [number, number][] => round(from, to, inn).slice(1, -1), d = Math.asin(BAR / 2 / inn) / RAD;
  // (round the outside from the gap to the gap, in at its torn end, along the ring's inner edge to the first bar, past the hub, out along the second, and back to the gap)
  const outline = [...round(g1, 360 + g0, out, 6.5).slice(1, -1), ...torn(g0, 3).reverse(), ...inner(g0, BARS[0] + d), east.ring[0], ...[...east.back].reverse(), east.ring[east.ring.length - 1],
    ...inner(BARS[1] - d, g1), ...torn(g1, 9)];
  return cutout(outline, .3, [[BARS[1], BARS[2]], [BARS[2], BARS[3]], [BARS[3], BARS[0] + 360]].map(([a, b]) => { const o = opening(a, b); return [...o.ring, ...o.back]; }));
}

function wheel(site: Site, z: Zone): void {
  const { hub, out, inn, face } = WHEEL, on3 = ([x, y]: readonly [number, number], q: number): Point => [x, y, q], shoulder: V = [-18.4, 8.5, 2.5], elbow: V = [-54.8, 8.8, -41];
  // the box that sets it off begins in the kraken's head, where he turns into the arm that leads up to it, and goes as far as the brink; whoever goes straight on, down the long arm, passes beside it. (From there it is
  // 70 metres: at 23 metres a second, which is what is left of any speed by then, he needs it three seconds later. It takes most of that, and lies nearly half a second before he is there)
  z.wreck('The wheel', { does: 'topples', pivot: WHEEL.at, from: { turn: WHEEL.turn }, zone: [-23.2, -1.2, -9.1, 12.7, 8.6, 62, 26.1], hold: .1, seconds: 2.5, back: 40 }, w => {
    const on: Put = (name, paint, s, o) => w.put(name, paint, moved(s, LAID), o), { front, edge, back } = sign(), lift = { at: [0, 0, face] } as const;
    on('Wheel road', 'ply', moved(front, lift)); on('Wheel road', 'new', moved(edge, lift)); on('Wheel road', 'ply-dark', moved(back, lift));
    // a bank of ply along its outer edge on either side: at 24 metres a second the ring is tighter than a board turns, and beyond it is the sea. (It goes down into the road where one comes on and where one goes off)
    for (const [from, to] of [[84, 136], [230, 338]] as const) {
      const n = Math.round((to - from) / 5.4), rib = row(n + 1, i => { const deg = C.lerp(from, to, i / n), k = C.ramp(Math.min(deg - from, to - deg), 0, 12);
        return ([[17, -.02], [17.75, .09], [18.4, .34], [18.95, .8], [19.03, .8], [19.03, -.17]] as const).map(([r, h]) => on3(onWheel(deg, r), face + (h > -.1 ? C.lerp(-.05, h, k) : h))); });
      on('Wheel bank', 'ply', net(rib.map(r => r.slice(0, 4)), 1, (c, k) => [c * 1.7, k * .62])); on('Wheel bank', 'new', net(rib.map(r => r.slice(3)), 1, (c, k) => [c * 1.7, k]));
    }
    // its hub: a drum with a cap low enough to roll over
    on('Wheel hub', 'green-dark', moved(turned(0, 0, [[1.9, -3.4], [1.9, -.2], [BOSS + .25, -.2], [BOSS + .25, face + .03], [2.5, face + .2], [1.3, face + .42], [0, face + .5]], { sides: 16 }),
      { turn: [90, 0, 0], at: [0, hub, 0] }));
    // two rims, spokes from both ends of the hub, struts from rim to rim
    for (const [r, q, thick] of [[out - .45, -.5, .26], [out - .45, -3.2, .3], [inn + .3, -.45, .18]] as const) on('Wheel rims', 'wheel',
      moved(ring(r, thick, { sides: 40, round: 4 }), { turn: [90, 0, 0], at: [0, hub, q] }), SEEN);
    on('Wheel spokes', 'wheel', beams(row(16, i => i * 22.5 + 11).flatMap((deg, i): Bar[] => {
      const near = onWheel(deg, 1.7), far = onWheel(deg, out - .5), front: Bar = [on3(near, -.6), on3(far, -.5), .24];
      return i % 2 ? [front, [on3(near, -3.1), on3(far, -3.2), .24], [on3(far, -.5), on3(far, -3.2), .26]] : [front]; })), SEEN);
    // its back legs, which go down with it
    on('Wheel legs', 'timber-white', beams([[[-.7, hub, -3.7], [-9.4, -.1, -3.9], .8], [[.7, hub, -3.7], [9.4, -.1, -3.9], .8], [[-6.1, 9, -3.8], [6.1, 9, -3.8], .4, .5]], true));
    // what one grinds on: a rail on posts along the ring's inner edge, on either side. (One along the outside would throw whoever comes off it into the sea; from the inside he has the whole breadth of the road
    // before him. They begin on the road itself. In the east it goes on over the gap)
    const posts: Bar[] = []; for (const [name, from, to] of [['Wheel, east bend', 124, 58], ['Wheel, west bend', 236, 340]] as const) {
      const line = round(from, to, inn + .14, 6).map((q, i) => on3(q, face + [.06, .27][i] || face + .4)), way = Math.sign(to - from), n = Math.round(Math.abs(to - from) / 13);
      on('Wheel rails', 'rail', tube({ closed: false, points: line }, .095, 5), FLAT); w.rail(C.curve(line.map(q => lying(...q))), { bare: true, name });
      for (let i = 0; i <= n; i++) { const q = onWheel(C.lerp(from + way * 9, to - way, i / n), inn + .14); posts.push([on3(q, face - .1), on3(q, face + .4), .12]); }
    }
    on('Wheel rails', 'rail', beams(posts), FLAT);
    // who comes too slowly for the missing piece (below eighteen) needs a hop. So on the inner half of the road, out of the way of those who are fast, somebody has nailed down a wedge that gives him one
    const hop = row(5, i => { const t = i / 4, deg = C.lerp(82, GAP[1] + 1.3, t); return [14.75, 17.05].map(r => on3(onWheel(deg, r), face + (i ? .025 : -.01) + .4 * t ** 1.6)); }), lip = hop[4],
      under = (q: Point): Point => [q[0], q[1], face - .02], side = (k: number): Surface => net([hop.map(r => r[k]), hop.map(r => under(r[k]))], k ? 1 : -1, (c, r) => [c, r]);
    on('Wheel hop', 'new-pale', net(hop, -1, (c, k) => [c, k]), { rock: true }); on('Wheel hop, sides', 'new', all([net([lip, lip.map(under)], -1, (c, k) => [c, k]), side(0), side(1)]), SEEN);
    { const p = onWheel(77.6, 15.9), a = 77.6 * RAD, r: V = [Math.sin(a), Math.cos(a), 0], t: V = unit([-Math.cos(a), Math.sin(a), .18]);
      on('Wheel hop, arrow', 'spray-red', shape([p[0], p[1], face + .215], r, t, [[-.16, -.75], [.16, -.75], [.16, .05], [.5, .05], [0, .75], [-.5, .05], [-.16, .05]]), FLAT); }
    // (and a warning on the road before it)
    for (const deg of [94, 90, 86]) { const p = onWheel(deg, 16.5), a = deg * RAD, r: V = [Math.sin(a), Math.cos(a), 0], t: V = [-Math.cos(a), Math.sin(a), 0];
      on('Chevrons', 'spray-red', shape([p[0], p[1], face + .022], r, t, [[-1.7, -.35], [0, .35], [1.7, -.35], [1.7, .05], [0, .75], [-1.7, .05]]), FLAT); }
    // (and a line along the middle of the ring road, by hand: as long as it stands it looks like minutes on a clock)
    on('Road line', 'spray-white', all(row(26, i => i * 13.85 + 95).filter(deg => { const d = (deg % 360 + 360) % 360; return d < 58 || d > 91; }).map((deg, i) => {
      const long = 1.3 + .7 * dice(i + 3), p = onWheel(deg, 16.55 + (dice(i) - .5) * .24), a = (deg + (dice(i + 8) - .5) * 5) * RAD, r: V = [Math.sin(a), Math.cos(a), 0], t: V = [-Math.cos(a), Math.sin(a), 0];
      return shape([p[0], p[1], face + .02], r, t, [[-.11, -long / 2], [.12, -long / 2 + .08], [.09, long / 2], [-.13, long / 2 - .1]]); })), FLAT);
    // its tubs, those that are left. (They hang between the rims while it stands; where it lies they lie under it.) One of them hangs behind the gap, and has a passenger. He has been waiting since 1958
    for (const [i, deg] of [30, 60, 92, 121, 152, 212, 332].entries()) {
      const [x, y] = onWheel(deg, out - .6), q = -1.85; on('Wheel tubs', 'wheel-green', turned(x, q, [[0, -4.25], [.6, -4.2], [1.3, -3.7], [1.5, -2.9], [1.25, -2.9], [1.1, -3.5], [0, -3.6]], { y, sides: 8 }), SEEN);
      on('Wheel tubs', 'iron', beam([x, y, q], [x, y - 3.6, q], .13, .13, false), SEEN);
      if (i % 3 !== 1) on('Wheel tubs', 'wheel-red', turned(x, q, [[0, -1.3], [1.6, -1.5], [0, -.5]], { y, sides: 8 }), SEEN);
      if (deg === 60) { on('The passenger', 'sheet', moved(ball([.62, .95, .55], { sides: 7, rings: 4 }), { at: [x - .5, y - 2.5, q + .55] }), SEEN);
        for (const e of [-1, 1]) on('The passenger, eyes', 'ghost', disc([x - .5 + e * .22, y - 2.2, q + 1.06], [e * .2, .1, 1], .13, .04, 6), FLAT); }
    }
    // THE ARM that has hold of it: up along its left side, in front of the rim, in behind it, and round it once. Where it broke one sees what it is made of
    arm(on, 'Arm of the wheel', space([shoulder, [-20.2, 10, 2.5], [-21.8, 14, 3.4], [-22.4, 19.6, 4.7], [-20.8, 25.4, 6], [-16.2, 29.8, 6.7], [-11.4, 31.4, 5], [-8.8, 31.2, .8], [-9.6, 32.6, -2.4],
      [-13.2, 35.4, -3.4], [-18, 36.8, -2.6], [-21.4, 35, -.4], [-22.4, 31.6, 1.4], [-21.8, 28.8, 2.2]], 1.5), { from: 1.75, to: .42, taper: .9, holds: [-12, 27, 0] });
    bones(on, 'Arm of the wheel, bones', shoulder, [1.7, -1.4, .8], 1.6, 1.1, 1, 40);
  });
  // Two curved ramps of ply wait for it, one on the brink and one on the pier's head: they fit nothing there is, until it comes to lie in them. Then one rides on to it and off it without a jolt. (They reach a hand's
  // breadth in under it, two centimetres lower than its road; and where its rim comes to lie higher than a wheel climbs they stay low, and leave the rest a step)
  for (const [name, from, to, wide, floor] of [['Cradle, shore', 141, 219, 1.6, deckY], ['Cradle, head', 4.5, 37, 2.2, head]] as const) {
    const n = Math.round((to - from) / 6), rib = row(n + 1, i => { const deg = C.lerp(from, to, i / n), on = (r: number, high: number): Point => {
      const [x, , q] = lying(...onWheel(deg, r), face), low = floor(x, q), k = C.ramp(Math.min(deg - from, to - deg), 0, 5); // (its ends run out: whoever crosses it from the side while the wheel stands rolls over it)
      return [x, high < 0 ? low - .03 : high ? Math.min(lying(...onWheel(deg, r), face)[1] - .02, low + .02 + .25 * k) : low + .014, q]; };
      return [on(out - .4, -1), on(out - .4, 1), on(out, 1), on(out + wide, 0), on(out + wide, -1)]; });
    z.put(name, 'ply', net(rib.map(r => r.slice(1, 4)), 1, (c, k) => [c * 2, k * wide])); z.put(name, 'new', net(rib.map(r => r.slice(3)), 1, (c, k) => [c, k]));
    z.put(name, 'new', net(rib.map(r => r.slice(0, 2)), 1, (c, k) => [c, k]));
    for (const [r, way] of [[rib[0], 1], [rib[n], -1]] as const) z.put(name, 'new', net([[r[0], r[0], r[4]], [r[1], r[2], r[3]]], way, (c, k) => [c, k]));
  }
  // ... and what stays of it when the wheel goes: it comes up out of the pool where the wheel's own arm ends
  const still: Put = (name, paint, s, o) => z.put(name, paint, s, o);
  arm(still, 'Stump of the wheel arm', space([[-41.4, -3.4, -28.6], [-43.4, .8, -30.2], [-46.6, 5.1, -32.8], [-50.8, 7.9, -36.4], elbow], 1.4), { from: 2.6, to: 1.85, holds: [-40, 14, -44] });
  bones(still, 'Stump of the wheel arm, bones', elbow, minus(upright(...shoulder), elbow), 1.76, 3, 3, 7);
  // (it is not the first time that an arm has let go of a wheel: a piece of the twin's lies in the water)
  arm(still, 'Piece of an arm', space([[-66.5, -12.2, -57], [-64.6, -9.6, -60.4], [-61.6, -8.7, -64], [-59.8, -9.6, -68], [-60.8, -11.6, -71.4]], 1.6), { from: 1.75, to: 1.15, holds: [-56, -4, -60], sides: 8 });
  // the holes its back legs have made in the deck, and what is left of the boards there
  for (const e of [-1, 1]) {
    const x = WHEEL.at[0] + e * 8.7, q = WHEEL.at[2] - 1.9, y = deckY(x, q), torn = row(7, (i): [number, number] => { const a = i / 7 * 6.2832, r = .85 + .35 * dice(i + e * 5); return [Math.cos(a) * r, Math.sin(a) * r * 1.15]; });
    z.put('Leg holes', 'night', shape([x, y + .025, q], [1, 0, 0], [0, 0, -1], torn), FLAT);
    z.put('Leg holes', 'char-pale', beams(row(6, (i): Bar => { const a = (i + dice(i + e) * .6) / 6 * 6.2832, c = Math.cos(a), d = Math.sin(a);
      return [[x + c * 1.7, y + .02, q + d * 1.7], [x + c * .75, y + .3 + .75 * dice(i * 3 + e), q + d * .75], .34, .07]; }), true), SEEN);
  }
  // the feet of its front legs, burnt off a little over the deck
  for (const x of [-47.4, -28.6]) { z.turned('Front legs', 'timber', [x, -36.9], [[.62, 0], [.5, 1.1], [.34, 1.7], [.06, 2.2]], { sides: 5 });
    z.turned('Front legs', 'rust', [x, -36.9], [[1, 0], [.95, .16], [.5, .16]], { sides: 8 }); }
  site.props.stand(BEAMS, [-25.4, 0, -40.6, 70]); site.props.stand(GULL_CROSS, [-47.4, 2.1, -36.9, 120]);
  // the runway: ply from the arm's mouth to the cradle at the brink. It leads nowhere, until it does
  const way = C.spline([[-36.1, -37], [-36.7, -40], [-37.2, -42], [-37.6, -43.7]], { step: 1 }); sheeted(z, 'Runway', C.lift(way, (t, p) => deckY(p[0], p[2]) + (t < .01 ? -.03 : t > .99 ? .04 : .07)), 5.2);
  z.put('Runway, arrow', 'spray-red', shape([-37, .095, -40.6], [.98, 0, .2], [-.2, 0, -.98], [[-.3, -1.7], [.3, -1.7], [.3, .1], [.95, .1], [0, 1.6], [-.95, .1], [-.3, .1]]), FLAT);
  // somebody who knows has hung up a bed sheet for whoever does not (well to the right of the way up, so that it hides nothing of what it speaks of); and those who came to see it have brought a sofa
  z.put('Sheet poles', 'new', beams([[[-28.3, 0, -39], [-28, 5.9, -39.1], .16], [[-22.4, 0, -36.4], [-22.7, 5.6, -36.4], .16]]), SEEN);
  site.props.stand(sheet([-28, 5.7, -39.05], [-22.7, 5.4, -36.4], 2.2, 'WAIT FOR IT'), [0, 0, 0, 180]);
  site.props.stand(SOFA, [-23.2, 0, -33.4, 318]); site.props.stand(BOOMBOX, [-20.4, 0, -31.9, 300]);
}

// ---- THE WATER -------------------------------------------------------------------------------------------------------------------------------------------------
/** The float, in the water beside the wheel: where it ends in the west, east, north and south, and how high it lies. */
const FLOAT = [-16.2, -9.6, -61.2, -55, SEA + .64] as const;
function water(site: Site, z: Zone): void {
  // the long arm's broken end, where the main line leaves the pier: a kicker as wide as the arm is there. (Built like every sheet here: whoever rides up it close to its side must not feel that side further up. What
  // stops whoever comes at it from beside it stands a pace inside, and lower than its top)
  const LEAP = { wide: 4.2, foot: -50.8, long: 5, high: 1.15, floor: -3 }, R = (LEAP.long ** 2 + LEAP.high ** 2) / 2 / LEAP.high,
    bent = (t: number, x = 0, less = 0): Point => { const q = t * LEAP.long; return [x, Math.max(LEAP.floor - .02, LEAP.floor + .02 + R - Math.sqrt(R * R - q * q) - less), LEAP.foot - q]; },
      arc = row(9, i => bent(i / 8));
  sheeted(z, 'Leap', C.curve([[0, LEAP.floor - .05, LEAP.foot + .5], ...arc]), LEAP.wide * 2, .1);
  for (const e of [-1, 1]) z.put('Leap, sides', 'new', all(row(8, i => panel([e, 0, 0],
    [bent(i / 8, e * LEAP.wide, .1), bent((i + 1) / 8, e * LEAP.wide, .1), [e * LEAP.wide, LEAP.floor - .1, LEAP.foot - (i + 1) / 8 * LEAP.long],
      [e * LEAP.wide, LEAP.floor - .1, LEAP.foot - i / 8 * LEAP.long]]))), SEEN);
  z.put('Leap, sides', 'new', panel([0, 0, -1], [bent(1, -LEAP.wide), bent(1, LEAP.wide), [LEAP.wide, LEAP.floor - .1, bent(1)[2]], [-LEAP.wide, LEAP.floor - .1, bent(1)[2]]]), SEEN);
  z.block('Leap, inside', { top: 'ply', side: 'ply' }, C.curve([...row(4, i => bent(.58 + i * .136, -LEAP.wide + .6, .3)), ...row(4, i => bent(.988 - i * .136, LEAP.wide - .6, .3))], true), LEAP.floor - .1, FELT);
  // the burst arm's: ply over the break and down on to the landing stage
  const drop = section(-2.93 - STAGE - .03, 6, 3.4, 35), chute = C.curve([[14.7, -3.05, -42.3], [14.7, -2.93, -42.9], [14.7, -2.93, -45],
    ...row(13, (i): Point => { const q = drop.at(drop.length * (1 - (i + 1) / 13)); return [14.7, STAGE + .03 + q.y, -45 - (drop.run - q.x)]; }), [14.7, STAGE - .04, -57.4]]);
  sheeted(z, 'Burst chute', chute, 7, .22);
  z.put('Chute legs', 'new', beams([-46.4, -49.4, -52.4].flatMap((q): Bar[] => {
    const y = C.reach(chute, 14.7, q).y - .3; return [[[11.7, y, q], [11.4, STAGE, q + .5], .3], [[17.7, y, q], [18, STAGE, q + .5], .3], [[11.5, y - .15, q], [17.9, y - .15, q], .24, .3],
      ...(y > -7.6 ? [[[11.7, y - .3, q], [18, STAGE + .1, q + .5], .2] as const] : [])]; })), SEEN);
  // THE SLAB: a piece of the head that has come down with one end on the landing stage: the way up. Its upper end sags; from it a sheet of ply as broad as that end leads over the crack, more than a metre wide, up
  // on to the head. (A board that climbs feels every upright edge that stands a hand higher than its wheels, be it under the slope it is on: so the torn end lies well under the sheet, and the sheet comes level a good
  // metre before the head's own edge)
  const sill = head(0, -76) + .08, pitch = (sill - STAGE) / 13.4, plane = (x: number, q: number): number => sill - pitch * (q + 74.8) - .006 * (14 - x) * C.ramp(q, -62, -72),
    top = (x: number, q: number): number => Math.max(STAGE + .02, Math.min(plane(x, q), plane(x, -72) - .1 * (-72 - q)));
  const torn = broken([10.7, -74.1], [18.2, -74.3], { wide: 1.4, deep: .35, seed: 4 }), low = broken([19.8, -59.6], [9.4, -59.4], { seed: 6, deep: .35, wide: 1.6 }),
    side = (a: Point, b: Point): Point[] => row(7, i => { const t = [.12, .2, .32, .46, .6, .74, .88][i]; return [C.lerp(a[0], b[0], t) + (dice(i * 3 + a[0]) - .5) * .5, 0, C.lerp(a[2], b[2], t)]; });
  const outline = C.lift({ closed: true, points: [...torn, ...side(torn[torn.length - 1], low[0]), ...low, ...[...side(torn[0], low[low.length - 1])].reverse()] }, (_, p) => top(p[0], p[2])),
    fill = { spacing: 2.6, relief: top }, lower = (p: Point): number => p[2] < -62.6 ? p[1] - .45 : Math.max(p[1] - .45, STAGE - .01);
  // (its flanks are only seen: whoever rides close to its edge would be stopped by them, a pace further up. What stops people who come at it from beside it stands a pace inside, and lower than its top. In the east,
  // where the stage goes on beside it, a sheet of ply leans against it: a hip for whoever comes in from under the bell)
  z.block('Slab, inside', { top: 'ply', side: 'ply' }, C.lift(C.plot([11.5, 0, -73], [17.4, 0, -73], [18.6, 0, -62.4], [10.6, 0, -62.4]), (_, p) => top(p[0], p[2]) - .34), STAGE - 1, FELT);
  const rim = outline.points, first = rim.findIndex(p => p[2] > -63.6), [hx, hy, hz] = rim[first], corner: V = [hx + 2.9, STAGE + .015, hz + .5];
  z.put('Hip', 'ply', panel([0, 1, 0], [[hx - .07, STAGE + .03, -61.5], corner, [hx, hy + .03, hz], [hx - .07, hy + .035, hz]]), { rock: true });
  z.put('Hip', 'new', panel([0, 0, -1], [corner, [hx, hy + .03, hz], [hx, STAGE, hz]]), SEEN);
  z.ground('The slab', 'deck', outline, [], { ...fill, rock: true }); z.face('The slab, sides', 'timber-dark', outline, (_, p) => lower(p), 'left', SEEN);
  z.put('The slab, underside', 'timber-dark', flipped(ground(outline, [], fill), .45), FLAT);
  const px = 14.2, plate = C.curve([[px, plane(px, -69.6) - .05, -69.6], [px, plane(px, -71) + .05, -71], [px, plane(px, -73.2) + .05, -73.2], [px, sill - .2, -74.4], [px, sill - .05, -75], [px, sill, -75.6],
    [px, head(0, -78.8) + .07, -78.8], [px, head(0, -80.4) + .06, -80.4], [px, head(0, -81) - .04, -81]]); sheeted(z, 'Bridge plate', plate, 7.3);
  // (in the east the foot of the arch stands in the way. So a beam lies along the slab's upper edge there, up to the arch: whoever comes up beside the sheet is turned on to it. It begins where nobody crosses the slab from
  // the side any more: on a slope a board feels even the low end of a beam as a wall)
  const kerb = C.curve([...row(5, (i): Point => { const q = -70.2 - i * 1.1; return [C.lerp(18.75, 18.1, i / 4), plane(18.4, q) - .03, q]; }), [18.08, sill, -75.8], [18.08, sill, -77.7]]);
  z.loft('Kerb', 'new', kerb, t => { const h = Math.max(.03, .5 * C.clamp(t / .3, 0, 1)); return [[.16, -.35], [.16, h], [-.16, h], [-.16, -.35]]; });
  // (an offcut over the narrow notch beside the gangway's sheet: a slot less than a metre wide holds whoever slips into it)
  for (const [x0, x1, q0, q1] of [[-18.3, -16.7, -77.5, -80.2]]) z.block('Offcuts', { top: 'new-pale', side: 'new' },
    C.lift(C.plot([x0, 0, q1], [x1, 0, q1], [x1, 0, q0], [x0, 0, q0]), (_, p) => head(0, p[2]) + .035), (_, p) => p[1] - .1, { rock: true });
  // (what it hung by: joists of the head's, bent down where they broke)
  z.put('Slab, joists', 'timber', beams(row(6, (i): Bar => { const x = 10.8 + i * 1.6;
    return [[x, head(0, -78) - .5, -79], [x + (dice(i) - .5) * .5, top(x, -74.6) - .5 - .5 * dice(i + 9), -74.2 + dice(i + 4) * 1.4], .3, .42]; }), true), SEEN);
  // two ways out of the water for whoever does not think of jumping: ply from under it up on to the stage, one to either side. (Level again well before the stage's edge)
  for (const [x, q, away] of [[7.3, -53.6, -1], [35.2, -55, 1]] as const) {
    sheeted(z, 'Slips', C.curve([[x - away * 3.8, STAGE - .04, q], [x - away * 3.2, STAGE + .05, q], [x + away * .1, STAGE + .02, q], [x + away * 7.8, SEA - 1.5, q + .4]]), 5.4);
    // (and nobody may swim in under them, or under the float: he would be wedged there)
    const low = (r: number): number => STAGE - .13 - (r - .1) * .367, [x0, x1] = [x + away * .3, x + away * 5.2];
    z.block('Slips, below', { top: 'ply', side: 'ply' }, C.curve(([[x0, .3, -2.4], [x1, 5.2, -2.3], [x1, 5.2, 2.7], [x0, .3, 2.6]] as const).map(([px, r, e]) => [px, low(r), q + e]), true), SEA - 2.6, FELT);
  }
  // THE FLOAT, the skaters' own landing: ply on drums at the foot of a long gangway down from the head, close beside the wheel
  const [w, e, n, so, y] = FLOAT, plan = C.plot([w, y, n], [e, y, n], [e, y, so], [w, y, so]); z.block('Float', { top: 'ply', side: 'new' }, plan, y - .4);
  z.put('Float, underside', 'ply-dark', flipped(ground(plan), .4), FLAT);
  z.block('Float, below', { top: 'ply', side: 'ply' }, C.lift(plan, y - .02), SEA - 2.6, FELT);
  z.put('Drums', 'tarp', all([w - .3, e + .3].flatMap(x => [n + 1.1, so - 1.1].map(q => tube(C.curve([[x, SEA + .02, q - .8], [x, SEA + .02, q + .8]]), .52, 8)))), SEEN);
  // (whoever comes on to it by raft has to turn right round to the north: a berm holds him)
  P.ramp(z, 'Berm', 'ply', C.lift(C.circle(-9.9, -61.3, 5.9, { from: 88, to: 182, step: 1.1 }), t => y + .03 + 1.3 * Math.sin(Math.PI * C.clamp(t, .001, .999)) ** .65),
    { down: 'right', to: y, foot: 2.2, steepest: 40, crown: .5, side: 'new', coping: false });
  z.face('Berm', 'new', C.lift(C.circle(-9.9, -61.3, 5.9, { from: 88, to: 182, step: 1.1 }), t => y + .03 + 1.3 * Math.sin(Math.PI * C.clamp(t, .001, .999)) ** .65), y - .02, 'left');
  const rise = section(head(0, -78) + .1 - y - .02, 5, 2.4, 23), foot = -77 + rise.run, mid = (q: number): number => C.lerp(-12.9, -14.4, (foot - q) / rise.run),
    up = C.curve([[-12.8, y - .05, foot + .8], ...row(11, (i): Point => { const q = rise.at(rise.length * i / 10); return [mid(foot - q.x), y + .02 + q.y, foot - q.x]; }), [-14.5, head(0, -78.4) + .1, -78.4],
      [-14.5, head(0, -79.6) + .07, -79.6], [-14.6, head(0, -80.4) + .06, -80.4], [-14.7, head(0, -81) - .04, -81]]);
  sheeted(z, 'Gangway', up, 5.2, .2);
  { const under = [n, -61.9, -62.6, -63.5, -64.5, -65.8], side = (e: number): Point[] => under.map(q => [mid(q) + e * 2.5, Math.max(C.reach(up, mid(q), q).y, y) - .16, q]);
    z.block('Gangway, below', { top: 'ply', side: 'ply' }, C.curve([...side(-1), ...side(1).reverse()], true), SEA - 2.6, FELT); }
  z.put('Gangway legs', 'new', beams([-66.4, -71.4].flatMap((q): Bar[] => {
    const x = mid(q), h = C.reach(up, x, q).y - .2, low = SEA - 1.5; return [[[x - 2.3, h, q], [x - 2.9, low, q], .28], [[x + 2.3, h, q], [x + 2.9, low, q], .28], [[x - 2.4, h - .1, q], [x + 2.4, h - .1, q], .24],
      [[x - 2.3, h - .4, q], [x + 2.8, SEA + .3, q], .18]]; })), SEEN);
  // a string of bulbs down along it: whoever swims at dusk sees where the way out is
  z.put('Bulb poles', 'new', beams([[[-17.6, head(0, -80) - .1, -80], [-17.7, head(0, -80) + 4.2, -80.1], .16], [[-16.6, y - .3, -60.8], [-16.9, y + 4.6, -60.9], .16]]), SEEN);
  site.props.stand(bulbs([-17.7, head(0, -80) + 4.1, -80.1], [-16.9, y + 4.5, -60.9], 1.2), [0, 0, 0, 180]);
}

/** THE RAFTS: ply on drums. The low way over: from the landing stage under the jump to the float. */
const RAFTS: readonly (readonly [x: number, z: number, wide: number, deep: number, yaw: number])[] = [[3.05, -59.5, 5.7, 5, -5], [-4.7, -58.5, 5.7, 5, 7]];
function rafts(z: Zone): void {
  RAFTS.forEach(([x, q, w, d, yaw], i) => z.wreck(`Raft ${i + 1}`, { does: 'floats', heave: .16, tilt: 1.2, every: 5 + i * .7, late: i * 1.3 }, r => {
    r.box('Raft', { top: 'ply', side: 'new' }, [x, q], [w, d], SEA + .62, SEA + .34, { yaw });
    const c = Math.cos(yaw * RAD), s = Math.sin(yaw * RAD), at = (a: number, b: number): Point => [x + a * c + b * s, SEA + .02, q - a * s + b * c];
    r.box('Raft, below', { top: 'ply', side: 'ply' }, [x, q], [w - .1, d - .1], SEA + .6, SEA - 2.4, { yaw, ...FELT });
    r.put('Raft drums', i ? 'spray-red' : 'tarp', all([-1, 1].map(k => tube(C.curve([at(k * (w / 2 - .55), -d / 2 - .15), at(k * (w / 2 - .55), d / 2 + .15)]), .5, 7))), SEEN);
  }));
}

/** THE ROTTEN WALK: a rope bridge from Mrs Squid's yard to the pier's head. Everybody knows what rope bridges do: its four spans fall behind whoever crosses it, and with whoever stops on it. Beside its
 * entrance they hung up the one thing one has to know about it. On its other side hangs a yellow mooring rope that comes up off the deck at one end and goes down to it at the other: that one holds. */
function rottenWalk(site: Site, z: Zone): void {
  // its middle line: `s` metres north of the deck's edge, so far aside to the east, on the map. (It ends well to the west of where the way home begins on the head)
  const D = unit([-8.4, 0, -29.1]), on = (s: number, aside = 0): [number, number] => [43.6 + D[0] * s - D[2] * aside, -49.3 + D[2] * s + D[0] * aside],
    at3 = (s: number, y: (x: number, q: number) => number, up: number, aside = 0): Point => { const [x, q] = on(s, aside); return [x, y(43.6, q) + up, q]; };
  // (at either end it comes level a good metre before the torn edge it goes over; in the south on a sill of ply that reaches out over the sea: whoever comes home climbs, and an edge before him would be a wall)
  const a = at3(1.8, deckY, .13), b = at3(30, head, .05), line = C.resample({ closed: false, points: [...sagging(a, b, 1.4, 24).points, at3(31.4, head, .05)] }, 1), long = C.lengthOf(line);
  // (the first span holds a little longer: whoever comes home has it before him last of all, uphill)
  for (let i = 0; i < 4; i++) z.wreck(`Rotten walk ${i + 1}`, { does: 'gives', hold: i ? .5 : .7, back: 25 },
    w => looseBoards(w, 'Boards', C.part(line, long * i / 4, long * (i + 1) / 4), 3.6, { beams: false, seed: 11 + i, crooked: 1.3, missing: .05, gap: .1 }));
  sheeted(z, 'Sill', C.curve([at3(-3.9, deckY, -.04), at3(-3.3, deckY, .06), ...row(6, k => at3(-2.2 + k * .82, deckY, .11 + k * .01)), at3(2.1, deckY, .16)]), 4.6);
  // (its ropes go apart towards the posts they are tied to: these stand well clear of whoever comes on to it at speed)
  const GATE: readonly Point[] = [[40.9, 0, -48.9], [47.4, 0, -46.4]], FAR = [-1, 1].map(e => at3(31.4, head, 0, e * 2.9)), sides = [-1, 1], hang = row(9, i => C.pointAt(line, long * (i + 1) / 10)),
    over = (p: Point, e: number, up: number): Point => [p[0] - D[2] * e * 2, p[1] + up, p[2] + D[0] * e * 2];
  z.put('Ropes', 'timber', all(sides.flatMap((e, k) => { const [g, f] = [GATE[k], FAR[k]], y0 = deckY(43.6, g[2]);
    return [...[.05, 1.35].map(up => tube(C.curve([[g[0], y0 + up + .1, g[2]], ...hang.map(p => over(p, e, up - .07)), [f[0], f[1] + up, f[2]]]), .06, 3)),
      ...hang.map(p => beam(over(p, e, -.02), over(p, e, 1.28), .06, .06, false))]; })), FLAT);
  z.put('Rope posts', 'timber', beams(FAR.map(([x, y, q]): Bar => [[x, y - .3, q], [x + .05, y + 1.95, q], .42]), true));
  z.put('Gate posts', 'new', beams(GATE.map(([x, , q], i): Bar => [[x, deckY(43.6, q) - .3, q], [x + (i ? .1 : -.15), i ? 4.3 : 2.4, q], .32]), true));
  z.put('Gate posts', 'new', beam([52.6, -.3, -44.4], [52.5, 4.1, -44.4], .26, .26, true)); site.props.stand(sheet([47.6, 4.1, -46.3], [52.4, 3.9, -44.45], 1.7, "DON'T STOP"), [0, 0, 0, 180]);
  site.props.stand(GULL, [FAR[0][0] + .05, FAR[0][1] + 1.95, FAR[0][2], 150]);
  const near = at3(.5, deckY, 1.25, -5), far = at3(30.2, head, 1.2, -4.8),
    rope = C.curve([at3(-3.6, deckY, .1, -5), at3(-1.4, deckY, .6, -5), ...sagging(near, far, 1, 12).points, at3(32.8, head, .55, -4.8), at3(35.2, head, .1, -4.8)]);
  z.tube('Mooring rope', 'rail', rope, .09, { sides: 5, ...FLAT }); z.rail(rope, { bare: true, name: 'The mooring rope' });
  z.put('Trestles', 'new', beams([near, far].flatMap(([x, y, q]) => sides.map((e): Bar => [[x + e * .1, y - .1, q], [x + e * .75, y - 1.35, q], .16]))), SEEN);
}

/** THE BELL that took people down to the sea bed, on its sheerlegs: it swings across the way in from the road below, green light in its eyes, and somebody has sprayed it a set of teeth. */
function bell(site: Site, z: Zone): void {
  // (it stays east of the chute that comes down off the kraken's arm, x 18 and less. Its rim comes by at the height of his chest: of those who come straight on from the road it meets every fourth)
  const top: Point = [26.5, 12, -54.4], y = -7.3;
  z.wreck('The bell', { does: 'swings', pivot: top, axis: [0, 0, 1], angle: 17, every: 5.6, knocks: true }, w => {
    w.turned('Bell', 'rust', [top[0], top[2]], [[1.7, .02], [2.05, 0], [2.15, .5], [1.95, .62], [1.95, 2.5], [1.5, 3.4], [.5, 3.95], [0, 4]], { y, sides: 12 });
    w.turned('Bell', 'night', [top[0], top[2]], [[0, .5], [1.7, .02]], { y, sides: 12 });
    w.put('Bell, chain', 'iron', beam([top[0], y + 3.9, top[2]], top, .18, .18, false), SEEN);
    for (const south of [1, -1]) {
      for (const e of [-1, 1]) { const m = unit([e * .42, .1, south]), at: V = [top[0] + m[0] * 1.95, y + 1.95, top[2] + m[2] * 1.95]; w.put('Bell, portholes', 'sheet', disc(at, m, .56, .1, 9), FLAT);
        w.put('Bell, lights', 'ghost', disc(plus(at, m, .1), m, .36, .05, 8, false), FLAT); }
      w.put('Bell, teeth', 'spray-white', shape([top[0], y + 1.02, top[2] + south * 1.98], [south, 0, 0], [0, 1, 0],
        [[-.8, .28], [-.64, -.16], [-.44, .1], [-.24, -.22], [0, .08], [.24, -.22], [.44, .1], [.64, -.16], [.8, .28], [.44, .36], [0, .4], [-.44, .36]]), FLAT);
    }
  });
  // two spars that lean out over the water, their stay made fast to a winch in the yard
  const feet = [[25.4, -49.3], [31.6, -47.8]] as const, winch: V = [33.6, .5, -44.4];
  z.put('Sheerlegs', 'timber', beams([...feet.map(([x, q], i): Bar => [[x, deckY(x, q) - .3, q], [top[0] + (i ? .5 : -.3), top[1] + .7, top[2] + .2], .62]), [[24.9, 3.6, -50.95], [30.9, 3.9, -49.6], .34, .4]], true));
  z.put('Sheerlegs, block', 'rust', moved(turned(0, 0, [[0, -.2], [.62, -.2], [.5, 0], [.62, .2], [0, .2]], { sides: 10 }), { turn: [90, 0, 0], at: [top[0], top[1] + .1, top[2]] }), SEEN);
  z.tube('Stay', 'timber', sagging([top[0], top[1] + .6, top[2] + .3], winch, .8, 7), .07, { sides: 3, ...FLAT });
  z.put('Winch', 'iron', moved(turned(0, 0, [[0, -.8], [.7, -.8], [.42, -.6], [.42, .6], [.7, .8], [0, .8]], { sides: 9 }), { turn: [0, 0, 90], at: winch }));
  z.put('Winch', 'timber', beams([[[32.6, -.05, -44.4], [32.6, .9, -44.4], .22, .5], [[34.6, -.05, -44.4], [34.6, .9, -44.4], .22, .5]], true));
  site.props.stand(SHOES, [30.75, 4.55, -48.3, 40]);
}

// ---- MRS SQUID ----------------------------------------------------------------------------------------------------------------------------------------------
//
// The octopus ride. She stands on her toes, slim, with a large head, and still turns. Five of her eight arms are left; they lie on the deck about her as a star, each a ramp of ply, and one rides up any of
// them, under her chin past her waist, and off wherever she points. The skaters are fond of her: she has been given a new coat of the pier's own green from head to toe, the only one in all the burnt end, and a
// little make-up; and one of her stumps wears a ring. All of her turns but her head: that turns after whoever is in the yard, as far as a neck goes. (Her chin is high and her waist narrow so that the camera sees
// him while he goes round behind her: it follows him from five metres up.)
const SQUID = [47, -32.4] as const, LIMBS = [[0, 10.4], [45, 10], [135, 10.5], [180, 9.8], [270, 10.3]] as const, SKIRT = 4.5, HIGH = 1.5, COAT = 'squid', NECK = 6.7;
/** Her outline from her hem up into her head, and that of her head up to her crown: [radius, height]. */
const WAIST: readonly (readonly [number, number])[] = [[2.2, HIGH], [1.3, 1.95], [.86, 3], [.72, 4.6], [.8, 6.2], [1, 7.4]],
  FIGURE: readonly (readonly [number, number])[] = [[.7, 6.4], [1.1, NECK], [2.2, 7.3], [3.1, 8.2], [3.5, 9.6], [3.2, 11.2], [2.2, 12.5], [.9, 13.2], [0, 13.3]];
function squid(site: Site, z: Zone): void {
  const [x0, z0] = SQUID, at = (deg: number, r: number, y: number, aside = 0): Point => { const s = Math.sin(deg * RAD), c = Math.cos(deg * RAD); return [x0 + s * r + c * aside, y, z0 - c * r + s * aside]; };
  z.wreck('Mrs Squid', { does: 'turns', speed: -14, pivot: [x0, 0, z0] }, w => {
    // the star: a round platform with a bank about it, and the five arms, each with a slope down either side: there is no upright edge on it anywhere
    w.turned('Star', 'ply', [x0, z0], [[SKIRT, HIGH], [1.2, HIGH]], { sides: 24 }); w.turned('Star', COAT, [x0, z0], [[SKIRT + 2.2, .012], [SKIRT, HIGH]], { sides: 24 });
    const cups: Surface[] = [];
    for (const [deg, r1] of LIMBS) {
      const cols = row(6, i => { const t = i / 5, r = C.lerp(SKIRT - .15, r1, t), h = .012 + (HIGH - .012) * (1 - t) ** 1.2, half = C.lerp(1.75, 1.05, t), bend = 1.1 * t * t, f = half + h * 1.5;
        return [at(deg, r, .012, bend - f), at(deg, r, h, bend - half), at(deg, r, h, bend + half), at(deg, r, .012, bend + f)]; });
      w.put('Star', 'ply', net(cols.map(c => [c[1], c[2]]), -1, (c, k) => [k * 3, c * 1.2])); for (const [a, b] of [[0, 1], [2, 3]]) w.put('Star', COAT, net(cols.map(c => [c[a], c[b]]), -1, (c, k) => [c, k]));
      // (her suckers, along both sides of each)
      for (const i of [1, 2, 3]) for (const [low, high] of [[0, 1], [3, 2]]) { const a = cols[i][low], b = cols[i][high], m = unit(cross(minus(b, a), minus(cols[i + 1][low], cols[i - 1][low])));
        cups.push(disc(plus(a, minus(b, a), .48), m[1] < 0 ? [-m[0], -m[1], -m[2]] : m, .5 - i * .08, .035, 7, false)); }
    }
    w.put('Suckers', 'sheet', all(cups), FLAT);
    // she herself; five arms run down her waist into the star, three are burnt off under her chin
    w.turned('Squid', COAT, [x0, z0], WAIST, { sides: 10 });
    for (const [deg] of LIMBS) w.put('Squid, arms', COAT, tube(space([at(deg, 1.9, 7.4), at(deg, 1.1, 6.3), at(deg, .84, 4.6), at(deg, 1.1, 2.8), at(deg, 2.2, 1.72), at(deg, 3.6, HIGH + .02)], 1.2),
      t => .42 - .16 * t, 5), SEEN);
    for (const [deg, long] of [[90, 4.4], [315, 4], [200, 5.3]]) w.put('Squid, stumps', 'iron', tube(C.curve([at(deg, 2.1, 7.6), at(deg, long - .9, 6.8), at(deg, long, 6.75)]), t => .46 - .2 * t, 6), SEEN);
    // the ring: brass, and for a stone a bulb that still lights
    const m = unit(minus(at(200, 4.4, 6.8), at(200, 2.1, 7.6))), mid = at(200, 3.9, 7), u = unit(cross(m, [0, 1, 0])), v = cross(u, m);
    w.put('The ring', 'rail', tube({ closed: true, points: row(12, k => { const a = k / 12 * 6.2832; return plus(plus(mid, u, Math.cos(a) * .6), v, Math.sin(a) * .6); }) }, .12, 5), FLAT);
    w.put('The ring, stone', 'bulb', moved(ball(.3, { sides: 6, rings: 3 }), { at: plus(mid, v, .84) }), FLAT);
  });
  // her head, by itself: it looks to where people come from (the pool's arm and the street) and after whoever comes
  const FACE = 222;
  z.wreck('Mrs Squid, her head', { does: 'watches', pivot: [x0, NECK, z0], looks: [Math.sin(FACE * RAD), 0, -Math.cos(FACE * RAD)], turn: [72, 10] }, w => {
    w.turned('Head', COAT, [x0, z0], FIGURE, { sides: 16 });
    // her face. `on` gives a place on her head so many degrees round from its middle, at a height, `off` her skin; the way her skin looks there; and right and up, for whoever looks at her
    const on = (by: number, y: number, off: number): { at: Point; out: V; right: V; up: V } => {
      const k = FIGURE.findIndex(p => p[1] > y), [r0, y0] = FIGURE[k - 1], [r1, y1] = FIGURE[k], r = C.lerp(r0, r1, (y - y0) / (y1 - y0)) * .985, a = (FACE + by) * RAD,
        out = unit([Math.sin(a) * (y1 - y0), r0 - r1, -Math.cos(a) * (y1 - y0)]), right: V = [-Math.cos(a), 0, -Math.sin(a)];
      return { at: plus(at(FACE + by, r, y), out, off), out, right, up: cross(out, right) };
    };
    for (const e of [-1, 1]) {
      const eye = on(e * 23, 10.25, .02), lid = on(e * 23, 10.25, .26), arc = row(8, (i): [number, number] => { const a = (-6 + 192 * i / 7) * RAD; return [Math.cos(a) * 1.06, Math.sin(a) * 1.18]; }),
        d = (deg: number, r: number): [number, number] => [Math.cos(deg * RAD) * r, Math.sin(deg * RAD) * r * 1.12];
      w.put('Eyes', 'sheet', disc(eye.at, eye.out, 1, .12, 12), FLAT); w.put('Pupils', 'spray-black', disc(plus(plus(plus(eye.at, eye.out, .13), eye.right, e * .16), eye.up, -.2), eye.out, .42, .04, 8, false), FLAT);
      w.put('Eye shadow', 'tarp', shape(lid.at, lid.right, lid.up, arc), FLAT);
      w.put('Lashes', 'sheet', all([25, 55, 85].map(a => { const b = e > 0 ? 180 - a : a; return shape(plus(lid.at, lid.out, -.06), lid.right, lid.up, [d(b - 5, 1.04), d(b + 5, 1.04), d(b + e * 9, 1.62)]); })), FLAT);
      const cheek = on(e * 47, 8.85, .04); w.put('Rouge', 'rail-red', disc(cheek.at, cheek.out, .42, .03, 8, false), FLAT);
    }
    // (a small smile, and a dab of colour in its middle)
    const mouth = on(0, 8.7, .1), curve = (w: number, y: number, deep: number): [number, number][] => row(7, i => { const x = i / 3 - 1; return [x * w, y + deep * x * x]; });
    w.put('Smile', 'spray-black', shape(mouth.at, mouth.right, mouth.up, [...curve(.82, -.2, .3), ...curve(.82, -.08, .24).reverse()]), FLAT);
    w.put('Lips', 'rail-red', shape(plus(mouth.at, mouth.out, .03), mouth.right, mouth.up, [[-.27, -.12], [-.13, .02], [0, -.05], [.13, .02], [.27, -.12], [.12, -.3], [-.12, -.3]]), FLAT);
    // (a bow of bed sheet)
    const bow = on(-62, 12.1, .3); for (const e of [-1, 1]) w.put('Bow', 'sheet', shape(bow.at, bow.right, [0, 1, 0], [[0, .1], [e * .8, .85], [e * 1.35, .5], [e * 1.3, -.3], [e * .7, -.5], [0, -.1]], true), SEEN);
    w.put('Bow', 'spray-red', moved(ball(.34, { sides: 6, rings: 3 }), { at: bow.at }), SEEN);
  });
  // the arm that comes up out of the pool beside her holds a daisy out to her. Some petals are gone already: she loves me, she loves me not. From its bow hangs the bed sheet that says how it went
  const still: Put = (name, paint, s, o) => z.put(name, paint, s, o); arm(still, 'Suitor',
    space([[28.6, -3.4, -22.6], [27.4, 2.4, -24.6], [27.6, 8, -27.8], [30.6, 11.8, -30.8], [35, 12.6, -32], [38, 11.2, -31.6], [39, 9.4, -30.6], [38.3, 8.2, -29.8], [37.4, 8.6, -29.8], [37.6, 9.6, -30.2]], 1.3),
      { from: 1.95, to: .3, taper: .85, holds: [34, 4, -27] });
  site.props.stand(sheet([29.7, 10.3, -30.2], [35.9, 10.9, -32.2], 2.5, 'SHE SAID YES'), [0, 0, 0, 180]);
  const flower: V = [40.6, 11, -31.4], look = unit(minus([x0 - 2, 10, z0 + 5], flower)), aside = unit(cross([0, 1, 0], look)), above = cross(look, aside);
  z.tube('Daisy, stem', COAT, space([[37.3, 6.4, -29.4], [38.4, 8.4, -30], [39.8, 10, -30.8], flower], 1.1), .1, { sides: 4, ...FLAT });
  const petal: readonly (readonly [number, number])[] = [[-.12, .34], [-.3, .85], [-.2, 1.3], [0, 1.42], [.2, 1.3], [.3, .85], [.12, .34]];
  z.put('Daisy', 'sheet', all(row(11, i => i).filter(i => i !== 3 && i !== 4 && i !== 8).map(i => {
    const a = i / 11 * 6.2832, up = unit(plus(plus([0, 0, 0], aside, Math.sin(a)), above, Math.cos(a))); return shape(plus(flower, look, .03 * (i % 2)), cross(up, look), up, petal, true); })), SEEN);
  for (const e of [1, -1]) z.put('Daisy, heart', 'rail', disc(plus(flower, look, e * .05), plus([0, 0, 0], look, e), .44, .12, 9), FLAT);
  z.put('Petals', 'sheet', all(([[36.4, -29.2, 20], [40.7, -21.2, 140], [42.6, -19.4, 250]] as const).map(([x, q, a]) => {
    const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return shape([x, .025, q], [c, 0, s], [s, 0, -c], petal); })), FLAT);
  // the yard: the desk she was run from, tubs that came off her
  site.props.stand(CONTROLS, [49.2, 0, -18.4, 350]); site.props.stand(KRAKEN_TUB, [56, -.05, -43.4, 320], [31, 0, -36.4, 95]); site.props.stand(LAMP_BURNT, [26.4, 0, -30.4, 200], [-13.6, -.4, -46.6, 40]);
}

export function bite(site: Site): void {
  wheel(site, site.plan.zone('Wheel'));
  const z = site.plan.zone('Bite'); water(site, z); rafts(z); rottenWalk(site, z); bell(site, z);
  squid(site, site.plan.zone('Mrs Squid'));
}
