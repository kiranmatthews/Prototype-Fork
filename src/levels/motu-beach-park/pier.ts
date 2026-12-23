import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';
import { stripe } from '../../parkKit/shore';
import { ground, section, surface, type Surface } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { SEA, Y, pier as out, xz } from './lines';
import { rock } from './props/beach';
import { railing } from './props/street';
import { box, framed, type Place } from './props/town';
import type { Site } from './site';

// THE PIER: the town's old timber pier over the sea. A stem walks out from the beach to a quay, and at its head lies the FLOATING BOWL,
// which a boatyard built for the skaters: a bowl of pale timber in a white hull, her waist level with the planks, her stern and her bow
// rising, moored between four steel piles.
//
// It is an instrument with ONE STRING: a single coral line that begins on the beach steps as their handrail, runs up the
// seaward side as the coping of a timber swell, bends round the pier's elbow, crosses open water as a mooring rope, goes round her
// gunwale and comes down flush on the quay. Everything else hangs on that line or crosses it.

const D = Y.bank;
/** A place on the pier: metres out from its root, metres to landward, metres over (or under) its deck. */
type SR = readonly [s: number, r: number, h?: number];
const at = (s: number, r: number, h = 0): Point => out(s, r, D + h);
const line = (...q: readonly SR[]): Curve => C.curve(q.map(p => at(p[0], p[1], p[2])));
const flow = (q: readonly SR[], most = 2, closed = false): Curve => C.flow(q.map(p => { const [x, y, z] = at(p[0], p[1], p[2]); return [x, z, y] as const; }), { most, turn: 9, closed });
/** Its own bearings: out over the sea, and to landward. (A box turned by YAW stands square to it.) */
const OUT = 350, YAW = 10;

// ---- her lines, from the west end of her waist round by the bow (east), the seaward side and the stern
const DEEP = -3.6;
/** Points on a round of her lip: its middle, its radius, from and to (degrees: 0 out over the sea, 90 to landward), and its height at both ends. */
const round = (s: number, r: number, R: number, a: number, b: number, h: readonly number[]): SR[] => h.map((y, i) => { const w = (a + (b - a) * i / (h.length - 1)) * Math.PI / 180; return [s + Math.cos(w) * R, r + Math.sin(w) * R, y] as const; });
/** The lip of the bowl in her: a wide room astern, a narrower one in the bow, and a hip between them, opposite her waist. */
export const LIP = flow([[38.2, -4.8], [38.2, -1.6], [38.2, 1.6], [38.2, 4.8], ...round(44.8, 8.4, 6.6, 180, 0, [.3, .8, 1.25, 1.5, 1.45, 1.25, 1]), [51.4, 4.6, .88], [51.4, 2.4, .85], [52.2, .5, .85], [53.4, -.9, .87], ...round(47, -7.4, 8.8, 25, -180, [.95, 1.15, 1.4, 1.65, 1.85, 1.95, 1.8, 1.4, .8, .3])], 1.9, true);
/** Her gunwale's outer edge: a hull, pointed at the bow. */
export const GUNWALE = C.plot(flow([[47, -17.1, 1.95], [41.9, -15.8, 1.6], [38.4, -11.9, .8], [37.3, -6.4, .1], [37.3, -2], [37.3, 2], [37.3, 6.4, .1], [38.2, 11.4, .8], [40.6, 15.9, 1.6], [43.4, 19.2, 2.2], [46, 21.8, 2.7]], 2.4), flow([[46, 21.8, 2.7], [48.8, 18.4, 2.1], [51.4, 13.6, 1.45], [52.7, 8.4, 1.05], [53.4, 3.2, .88], [55, -1.2, .9], [56.8, -6.6, 1.15], [55.4, -12.2, 1.6], [51.8, -15.9, 1.88], [47, -17.1, 1.95]], 2.4));

// ---- the bulwark: a swell of planks along the stem's seaward side, a hip, and the elbow that turns one round
export const BULWARK = flow([[2, -6.9, .65], [4, -7.2, 1], [6, -7.65, 1.6], [8.2, -7.9, 1.88], [11, -7.9, 1.9], [15, -7.9, 1.9], [18.6, -7.9, 1.75], [21, -7.9, 1.58], [22.2, -8.4, 1.5], [22.7, -9.6, 1.45], [22.7, -12, 1.45], ...round(30, -14.4, 7.2, -173, -40, [1.5, 1.62, 1.75, 1.85, 1.9, 1.88, 1.78, 1.6]), [37.2, -16.6, 1.3]], 2.2);

// ---- where the pier comes ashore: one bank, from the slip in the north round the stem's corner (a hip) to the steps
export const ROOT = flow([[18.5, 6], [15, 6], [11, 6], [7, 6], [4.6, 6], ...round(3, 3, 3, 90, 180, [0, 0, 0, 0, 0]), [0, 1.6], [0, -.4]], 2);
/** Its section: how high, and how round at its foot and its crown. */
const SLOPE = { steepest: 25, foot: 6, crown: 3 };

/** A sheet that looks down: what is seen of a deck from the beach and from the water. */
function under(outline: Curve, y: number): Surface {
  const s = ground(C.lift(outline, y), [], { spacing: 1e3 });
  for (let i = 0; i < s.normals.length; i++) s.normals[i] = -s.normals[i];
  for (let i = 0; i < s.indices.length; i += 3) [s.indices[i + 1], s.indices[i + 2]] = [s.indices[i + 2], s.indices[i + 1]];
  return s;
}
const from = (c: Curve, q: SR): number => C.reach(c, ...xz(at(q[0], q[1]))).s;
/** A deck whose boards run with the pier (elsewhere they go by the map): it is measured in metres to landward and metres out. */
function planked(outline: Curve, spacing: number): Surface {
  const s = ground(outline, [], { spacing }), [x0, , z0] = at(0, 0), a = OUT * Math.PI / 180;
  for (let i = 0; i < s.uvs.length / 2; i++) { const x = s.positions[i * 3] - x0, z = s.positions[i * 3 + 2] - z0; s.uvs[i * 2] = x * Math.cos(a) + z * Math.sin(a); s.uvs[i * 2 + 1] = x * Math.sin(a) - z * Math.cos(a); }
  return s;
}

export function pier({ plan, town }: Site): void {
  const z = plan.zone('Pier');
  bulwark(z); vessel(plan.zone('Floating bowl')); root(z); street(z); below(z); afloat(z);
  town.stand('lamp', ...LAMPS.map(([s, r]) => { const [x, y, q] = at(s, r); return [x, y, q, OUT - 90] as const; }));
}

/** The deck's own outline, the swell and the elbow on its seaward side, and the String. */
function bulwark(z: Zone): void {
  const { foot } = P.ramp(z, 'Bulwark', { paint: 'ply', bands: [[.4, 'timber-pale']] }, BULWARK, { down: 'right', to: D, foot: (_, p) => .1 + (p[1] - D) * 1.32, deck: .42, deckPaint: 'white', side: 'deck-pale', base: D - .55, coping: false });
  // its frames, seen from the beach and from the sea
  const long = C.lengthOf(BULWARK), back = C.offset(BULWARK, .55, 'left');
  for (let i = 0, n = 14; i <= n; i++) { const p = C.pointAt(BULWARK, .3 + (long - .6) * i / n), k = C.nearest(back, p[0], p[2]), q = back.points[k], a = back.points[Math.max(0, k - 1)], b = back.points[Math.min(back.points.length - 1, k + 1)]; z.box('Frame', { top: 'timber', side: 'timber' }, [q[0], q[2]], [.3, .3], p[1] - .12, D - 1.05, { yaw: Math.atan2(b[0] - a[0], b[2] - a[2]) * 180 / Math.PI, solid: false }); }
  // the deck: its edge is the swell's foot in the west and the hull in the north
  const hull = C.part(GUNWALE, from(GUNWALE, [40.6, -14.4]), from(GUNWALE, [40, 14])), tip = foot.points[foot.points.length - 1];
  const deck: Curve = C.plot(C.reverse(ROOT), at(23, 6), at(23, 14), at(38.4, 14), C.reverse(C.lift(hull, D)), at(39.6, -17.6), C.lift(C.offset(C.part(BULWARK, long - .1, 1e3), .42, 'left'), D), tip, C.reverse(foot), at(0, -6.2));
  z.put('Pier deck', 'pier-deck', planked(deck, 7));
  const belly: Curve = C.plot(C.reverse(ROOT), at(23, 6), at(23, 14), at(38.4, 14), C.reverse(C.lift(hull, D)), at(39.6, -17.6), C.reverse(C.offset(BULWARK, .42, 'left')), foot.points[0], at(0, -6.2));
  z.put('Pier under', 'timber', under(belly, D - .5));
  z.face('Pier edge', 'timber', line([18.5, 6], [23, 6], [23, 14], [38.4, 14]), D - .55, 'right'); z.face('Pier edge', 'timber', line([40.6, -14.3], [39.6, -17.6], [37.4, -17]), D - .55, 'right');
  // paler boards where everybody rides
  z.put('Runner', 'pier-pale', planked(C.plot(at(.05, .2, .03), at(.05, 3.4, .03), at(37.2, 3.4, .03), at(37.2, .2, .03)), 1e3), { solid: false, shadow: false });
  // THE STRING
  const lip = C.part(BULWARK, 0, from(BULWARK, [30.6, -21.6])), a = from(LIP, [38.2, 6.4]), b = from(LIP, [47, -16.2]), gunwale = C.reverse(C.part(LIP, a, b));
  const tail = flow([[-9.9, -6.2, .36 - D], [-8.9, -6.42, .47 - D], [-7.7, -6.58, .68 - D], [-6.3, -6.62, .85 - D]], 1.5), rail = C.curve([...tail.points, at(0, -6.62, .85), at(1.1, -6.72, .78)]), rope = flow([[31.2, -21.6, 1.88], [34.8, -21.3, 1.72], [38.8, -19.6, 1.62], [42.4, -17.4, 1.74], [45.4, -16.3, 1.9]], 2.2);
  z.coping(C.curve([...rail.points, ...lip.points, ...rope.points, ...gunwale.points]), 'right', { bare: true, name: 'The String' });
  for (const c of [C.curve([...rail.points, lip.points[0]]), lip, gunwale]) z.tube('The String', 'rail-coral', c, .1, { sides: 5, solid: false });
  z.tube('Mooring rope', 'white', C.curve([lip.points[lip.points.length - 1], ...rope.points, gunwale.points[0]]), .13, { sides: 6, solid: false });
  for (const [s, r, h, tall] of [[-9.8, -6.22, .36 - D, .36], [-6.9, -6.62, .84 - D, .84], [-4.2, -6.62, .85 - 2.13, .85], [-1.1, -6.62, .85 - .56, .85]] as const) z.tube('The String', 'rail-coral', C.curve([at(s, r, h), at(s, r, h - tall)]), .07, { sides: 6, solid: false });
  z.coping(C.part(BULWARK, from(BULWARK, [32.4, -21.4]), long - .5), 'right', { paint: 'rail-coral', radius: .1 });
  z.tube('The String', 'rail-coral', C.part(LIP, from(LIP, [46.4, -16.2]), from(LIP, [41.2, -14.1])), .1, { sides: 6, solid: false }); // (to be seen, not ground: who flies off the elbow's end lands here)
  // over her side and in: the ramp that waits at the elbow's end
  P.ramp(z, 'Boarding ramp', 'deck-pale', C.part(GUNWALE, from(GUNWALE, [40.3, -14.3]), from(GUNWALE, [37.4, -7])), { down: 'right', to: D, steepest: 21, foot: 3.4, crown: 2.4, coping: false, side: 'timber' });
}

/** THE FLOATING BOWL. */
function vessel(z: Zone): void {
  const floor = D + DEEP;
  P.bowl(z, 'The Hull', { paint: 'ply', bands: [[.5, 'timber-pale']] }, LIP, { to: floor, foot: 3.3, floor: 'deck-pale', coping: false, mouths: [{ at: xz(at(38.2, 0)), width: 8.6, ease: 3.4, steepest: 30, foot: 4, crown: 3 }] });
  const cap = C.offset(GUNWALE, .5, 'in');
  z.ground('Gunwale', 'white', GUNWALE, [cap], { spacing: 9 }); z.ground('Gunwale', 'deck-pale', cap, [LIP], { spacing: 9 });
  // her side: white down to the water and dark from there, and under her edge a strake of timber all round her
  const ring = [...GUNWALE.points, GUNWALE.points[0]], [mx, , mz] = at(46.8, 2), side = (p: Point, y: number): Point => { const k = .2 * ((p[1] - y) / (p[1] - SEA)) ** 1.7; return [C.lerp(p[0], mx, k), y, C.lerp(p[2], mz, k)]; };
  const skin = (paint: string, ...rows: ((p: Point) => number)[]): void => z.put('Hull', paint, net(ring.map(p => rows.map(y => side(p, y(p)))), -1, (c, r) => [c, r]), { solid: false });
  skin('white', p => p[1], p => C.lerp(p[1], SEA, .45), p => C.lerp(p[1], SEA, .75), () => SEA + .5); skin('navy', () => SEA + .5, () => SEA - .7);
  z.loft('Rubbing strake', 'timber', C.lift(GUNWALE, (_, p) => p[1] - .55), [[.05, .17], [-.2, .17], [-.2, -.17], [.05, -.17]], { solid: false });
  for (const [a, b] of [[[47, -17.1], [40.3, -14.3]], [[37.4, -7], [43.4, 19.2]]] as const) z.face('Hull side', 'white', C.part(GUNWALE, from(GUNWALE, a) + .1, from(GUNWALE, b)), D - .2, 'left', { visible: false });
  // the piles she lies between, two astern and two ahead, and her lines to them
  for (const [s, r, a, b, h] of [[41.4, -22, 44.8, -16.4, 1.85], [53.4, -22, 50.2, -16.4, 1.9], [40.6, 25.4, 44.6, 20.2, 2.45], [52.6, 25.4, 47.4, 20.1, 2.4]] as const) {
    z.turned('Mooring pile', 'rail-white', xz(at(s, r)), [[.3, 0], [.3, 14.6]], { y: SEA - 5, sides: 8 }); z.turned('Mooring pile head', 'dark', xz(at(s, r)), [[.28, 14.5], [.36, 14.5], [.36, 14.9], [0, 15.3]], { y: SEA - 5, sides: 8, solid: false });
    const far = [s, r, 1.6] as const, near = [a, b, h] as const; z.tube('Mooring line', 'white', C.curve([0, .25, .5, .75, 1].map(k => at(C.lerp(far[0], near[0], k), C.lerp(far[1], near[1], k), C.lerp(far[2], near[2], k) - 1.4 * Math.sin(k * Math.PI) * (1 - .3 * k)))), .06, { sides: 3, solid: false, shadow: false });
  }
  // over the water a railing; on her foredeck a mast of steel, its light, and a stay to each side
  railing(z, 'Bowl railing', C.resample(C.part(C.offset(GUNWALE, .14, 'in'), from(GUNWALE, [48.4, 18.9]), from(GUNWALE, [48.6, -16.9])), 2.4), { rails: 2 });
  const foot = at(46, 19, 2.2), top = at(46, 19, 20);
  z.tube('Mast', 'white', C.curve([foot, at(46, 19, 11), top]), t => .2 - .09 * t, { sides: 8, solid: false }); z.turned('Mast light', 'lamp', [top[0], top[2]], [[.2, 0], [.2, .5]], { y: top[1], sides: 6, solid: false }); z.turned('Mast light cap', 'white', [top[0], top[2]], [[.27, .5], [.27, .58], [0, .72]], { y: top[1], sides: 6, solid: false });
  z.quad('Mast flag', 'flag-white', [at(46, 19.1, 15.4), at(46.5, 22.3, 15.4), at(46.5, 22.3, 17.4), at(46, 19.1, 17.4)], { solid: false });
  for (const [s, r, h] of [[42.6, 18.1, 1.95], [49.5, 17, 1.85]] as const) z.tube('Stay', 'white', C.curve([at(46, 19, 18.4), at(s, r, h)]), .035, { sides: 3, solid: false, shadow: false });
}

/** How high the slipway lies at a place (or null beside it), two centimetres less: the baths' wall ends in it. */
export function slipway(x: number, q: number): number | null {
  const { distance, s } = C.reach(ROOT, x, q), cut = section(D, SLOPE.foot, SLOPE.crown, SLOPE.steepest), run = cut.run - distance;
  if (run < 0 || s < 1e-3 || s > C.lengthOf(ROOT) - 1e-3) return null;
  let a = 0, b = cut.length; for (let k = 0; k < 20; k++) { const half = (a + b) / 2; if (cut.at(half).x > run) b = half; else a = half; }
  return cut.at(a).y - .02;
}

/** From the west plaza up to the deck, from the deck down to the basin, and out over the wave. */
function root(z: Zone): void {
  const steps = P.stairs(z, 'Pier steps', { at: xz(at(0, -3.8)), top: D, way: 170, width: 4.8, steps: 16, paint: { tread: 'deck-pale', riser: 'timber', side: 'timber' } });
  P.hubba(z, 'Pier hubba', { top: 'trim', side: 'timber' }, steps, -2.9, { over: .5, width: 1 });
  P.ledge(z, 'Pier cheek', { top: 'white', side: 'timber' }, C.curve([steps.at(-.1, 2.75, .2), steps.at(0, 2.75, .2), steps.at(steps.run, 2.75, .2), steps.at(steps.run + 1.4, 2.75, .2)]), { width: .7, base: -.6, edges: 'none' });
  P.ramp(z, 'Slipway', 'deck-pale', ROOT, { down: 'left', to: t => C.lerp(.015, .06, C.clamp(t * 4 - 2, 0, 1)), ...SLOPE, coping: false, side: 'timber', base: t => t < .5 ? -4.6 : 0 });
  const cut = section(D, SLOPE.foot, SLOPE.crown, SLOPE.steepest);
  z.face('Root wall', 'stone', C.lift(ROOT, D - .5), -1.2, 'right');
  // the keelway: two skids, flush in the slip, that draw one up at the swell
  for (const s of [10.4, 14.6]) stripe(z, 'Skid', 'timber', line(...Array.from({ length: 13 }, (_, k): SR => { const q = cut.at(cut.length * (.02 + .96 * k / 12)); return [s, 6 + cut.run - q.x, q.y - D]; })), .55, .05);
  plank(z);
}

/** THE PLANK: one walks it. A springing board out over the breakwater's shoulder, two struts under it. */
function plank(z: Zone): void {
  const [fx, fz] = xz(at(28.1, 12.9)), [wx, wz] = P.bearing(106), LONG = 5.8, HIGH = .9, WIDE = 4.4, THICK = .17, R = (LONG * LONG + HIGH * HIGH) / (2 * HIGH), rise = (x: number): number => R - Math.sqrt(R * R - x * x);
  const spot = (x: number, o: number, y: number): Point => [fx + wx * x - wz * o, D + y, fz + wz * x + wx * o], ribs: [number, number][] = [];
  for (let k = 0; k <= 8; k++) ribs.push([LONG * k / 8, Math.max(.03, rise(LONG * k / 8))]);
  for (const x of [LONG, 4.4, 3.2]) ribs.push([x, rise(x) - THICK]);
  ribs.push([2.3, -.04], [0, -.04]);
  z.loft('The Plank', [...Array.from({ length: 8 }, () => 'deck-pale'), 'white', ...Array.from({ length: 5 }, () => 'timber')], C.curve([spot(0, WIDE / 2, 0), spot(0, -WIDE / 2, 0)]), ribs, { crease: 20, capPaint: 'timber' });
  z.tube('Plank beam', 'timber', C.curve([spot(3.7, 2.3, .03), spot(3.7, -2.3, .03)]), .16, { sides: 4, solid: false });
  for (const [foot, o] of [[at(24.4, 12.6, -2.5), -1.7], [at(31, 12.6, -2.5), 1.7]] as const) z.tube('Strut', 'timber', C.curve([foot, spot(3.7, o, -.05)]), .14, { sides: 4, solid: false });
}

/** The town's lamps, 17 metres apart, along the side that looks at the baths: on the quay they stand outside its edge, where nobody grinds. */
const LAMPS = [[4, 5.3], [21, 6.9], [38, 14.9]] as const;

/** What is skated on the quay, and what stands along the edges. */
function street(z: Zone): void {
  boat(z);
  P.pad(z, 'Bench', { top: 'deck-pale', side: 'timber' }, xz(at(34.8, 11.7)), [1.2, 4.4], D + .62, D, { yaw: YAW });
  // (its two ends come down to the deck: a blunt end beside a run-up is a wall)
  const kerb = (...q: readonly SR[]): void => {
    const ends = [q[0], q[q.length - 1]].map((e, i) => { const n = i ? q[q.length - 2] : q[1], far = Math.hypot(n[0] - e[0], n[1] - e[1]), k = -.8 / far; return [C.lerp(e[0], n[0], k), C.lerp(e[1], n[1], k)] as const; });
    const way = (list: readonly SR[], y: (i: number) => number): Curve => C.path(list.map(([a, b, turn = 0], i) => { const [x, , w] = at(a, b); return [x, w, turn, y(i)] as [number, number, number, number]; }), { step: .7, straight: 4 });
    P.ledge(z, 'Stringpiece', { top: 'white', side: 'timber' }, way([ends[0], ...q, ends[1]], i => D + (i === 0 || i === q.length + 1 ? .015 : .34)), { width: .4, base: D - .02, edges: 'none' }); z.rail(way(q, () => D + .34), { bare: true });
  };
  kerb([19.6, 5.8], [23.2, 5.8, 1.2], [23.2, 13.8, .9], [24.3, 13.8]); kerb([31.6, 13.8], [37.4, 13.8]); kerb([38.1, -17.15], [38.7, -17.24]);
  for (const [s, r] of LAMPS.slice(1)) { z.box('Lamp bracket', { top: 'pier-deck', side: 'timber' }, xz(at(s, r - .2)), [1.4, 1.2], D, D - .3, { yaw: YAW }); z.box('Lamp beam', { top: 'timber', side: 'timber' }, xz(at(s, r - 1.7)), [4.4, .36], D - .3, D - .7, { yaw: YAW, solid: false }); }
  for (const [s, r] of [[22.8, 7.6], [22.8, 13.4], [31.2, 14.2]] as const) { z.turned('Mooring post', 'timber', xz(at(s, r)), [[.3, 0], [.27, D - SEA + 3.6]], { y: SEA - 3, sides: 6, solid: false }); z.turned('Mooring post head', 'dark', xz(at(s, r)), [[.27, .6], [.35, .62], [.35, .8], [0, .98]], { y: D, sides: 6, solid: false }); }
}

/** A boat laid keel up on the quay: her sides are banks, and her keel is ground from the elbow toward the plank. */
function boat(z: Zone): void {
  const a = at(30.2, -13.8), b = at(29, -4.8), T = [0, .07, .17, .3, .45, .6, .75, .88, 1], WIDE = [.1, .75, 1.3, 1.68, 1.86, 1.9, 1.84, 1.7, 1.5], TALL = [.3, .42, .58, .74, .84, .9, .9, .86, .8];
  const axis: Curve = { closed: false, points: T.map(t => [C.lerp(a[0], b[0], t), D, C.lerp(a[2], b[2], t)] as const) }, side = (w: number, h: number): [number, number][] => [[w, -.03], [w * .84, h * .12], [w * .65, h * .41], [w * .45, h * .72], [w * .3, h * .875], [w * .15, h * .967], [w * .05, h]]; // (its bottom is round: over a sharp ridge with a line on it a board trips)
  z.loft('Upturned boat', ['white', 'timber', 'white', 'white', 'white', 'white', 'timber', 'white', 'white', 'white', 'white', 'timber', 'white'], axis, (_, __, i) => { const r = side(WIDE[i], TALL[i]); return [...r, ...[...r].reverse().map(([x, y]): [number, number] => [-x, y])]; }, { crease: 60, capPaint: 'white' });
  const keel: Curve = { closed: false, points: axis.points.map((p, i) => [p[0], D + TALL[i] + .02, p[2]] as const) };
  z.tube('Keel', 'timber', keel, .1, { sides: 5, solid: false }); z.rail(keel, { bare: true, name: 'Keel' });
}

/** Piles, caps and crosses. */
function below(z: Zone): void {
  const base = SEA - 3, pile = (s: number, r: number, top = -.5): void => z.turned('Pile', 'timber', xz(at(s, r)), [[.36, 0], [.3, D + top - base]], { y: base, sides: 6 });
  const beam = (s: number, a: number, b: number): void => { z.box('Pile cap', { top: 'timber', side: 'timber' }, xz(at(s, (a + b) / 2)), [b - a, .5], D - .5, D - 1.05, { yaw: YAW, solid: false }); };
  const brace = (s: number, a: number, b: number): void => { for (const [p, q] of [[a, b], [b, a]]) z.tube('Brace', 'timber', line([s, p, -1.1], [s, q, SEA - D + .7]), .11, { sides: 4, solid: false }); };
  for (const s of [2.4, 10, 17.6]) { pile(s, -5.6); pile(s, 4.8); beam(s, -8.4, 6); if (s > 3) brace(s, -5.6, 4.8); }
  for (const s of [24.4, 31, 37]) { for (const r of [s > 36 ? -15.6 : -19, -11.4, -3.8, 4, 12.6]) pile(s, r); beam(s, s > 36 ? -17 : -21, 14); brace(s, s > 36 ? -15.6 : -19, -11.4); brace(s, 4, 12.6); }
  // the stone landing at the foot of the slip, where the beach ends and the breakwater begins
  z.block('Landing', { top: 'trim', side: 'stone' }, C.plot([-79.4, .1, -81.8], [-75.2, .1, -80.3], [-75.9, .1, -82.8], [-76.2, .1, -85.6], [-78.6, .1, -86.4], [-80, .1, -85.2]), SEA - 3);
  for (const [x, y, q, size, seed] of [[-79, -3.3, -87.3, 3, 3], [-80.2, -5, -89.4, 2.7, 5], [-81.6, -6, -91.6, 2.9, 8]] as const) rock(z, 'Shore rock', [x, y, q, seed * 40], { size, seed, rock: true });
}
/** What hangs and floats about a pier: a life ring on two of the lamps, rods in their stands, a ladder down to the water, rowing boats, and the buoys round the bathing water. */
function afloat(z: Zone): void {
  for (const [s, r] of [LAMPS[0], LAMPS[2]]) for (const [i, paint] of ['coral', 'white', 'coral', 'white'].entries()) z.tube('Life ring', paint, C.curve([0, 1, 2, 3].map(k => { const w = (i * 3 + k) * Math.PI / 6; return at(s - .28, r + Math.cos(w) * .5, 1.9 + Math.sin(w) * .5); })), .13, { sides: 5, solid: false, shadow: false });
  z.repeat([[10, -15.4, 338], [33, 18.6, 12], [48.1, 61.3, 205]].map(([s, r, way]) => { const [x, , q] = at(s, r); return [x, SEA, q, way] as const; }), (b, p) => rowingBoat(b, 'Rowing boat', p as Place));
  // (one more has just been drawn up on the west beach, her stern still at the water)
  const ashore: Place = [-111.5, -3.68, 13, 84], sand = framed(ashore); rowingBoat(z, 'Rowing boat', ashore, .33);
  z.block('Rowing boat body', { top: 'white', side: 'white' }, C.curve(([[-.8, -2.2], [.8, -2.2], [.8, 1.4], [0, 2.7], [-.8, 1.4]] as const).map(([r, o]) => sand([r, .5 + .33 * o, o])), true), SEA, { visible: false });
  for (const s of [32.3, 36.3]) {
    for (const d of [-.5, .5]) z.tube('Rod stand', 'rail-white', line([s + d, 14.1, -.3], [s + d, 14.1, 1.15]), .05, { sides: 4, solid: false }); z.tube('Rod stand', 'rail-white', line([s - .55, 14.1, 1.1], [s + .55, 14.1, 1.1]), .05, { sides: 4, solid: false });
    for (const d of [-.36, 0, .36]) z.tube('Rod', 'dark', line([s + d, 13.95, .42], [s + d * 1.5, 16.2, 3.6], [s + d * 1.9, 18.1, 5.5]), t => .032 - .02 * t, { sides: 3, solid: false, shadow: false });
  }
  z.repeat(Array.from({ length: 7 }, (_, i) => [-137, SEA, 28 - 12 * i] as const), (b, p) => b.turned('Buoy', 'canvas-coral', [p[0], p[2]], [[.5, -.2], [.6, .3], [.02, .9]], { y: p[1], sides: 6, solid: false }));
  for (const r of [-.3, .3]) z.tube('Ladder', 'rail-white', line([33.5 + r, 14.12, .9], [33.5 + r, 14.12, SEA - D - .6]), .05, { sides: 4, solid: false });
  for (let i = 0; i < 9; i++) z.tube('Ladder', 'rail-white', line([33.2, 14.12, -.3 - i * .85], [33.8, 14.12, -.3 - i * .85]), .04, { sides: 3, solid: false });
}

/** A rowing boat 5 metres long, two planks to sit on: its place is the water, or .15 over the sand. (`climb`: how much her bow rises on a metre, drawn up on a beach.) */
function rowingBoat(z: Zone, name: string, place: Place, climb = 0): void {
  const on = framed(place), at = ([r, u, o]: readonly [number, number, number]): Point => on([r, u + climb * o, o]), RIBS = [[-2.2, .66, .52], [-1.1, .86, .44], [.3, .88, .46], [1.5, .62, .58], [2.2, .3, .7], [2.7, .04, .84]] as const, flat = (c: number, k: number): [number, number] => [c, k];
  const outside = RIBS.map(([a, w, h]) => ([[-w, h], [-w * .93, h * .4], [-w * .5, -.14], [0, -.18], [w * .5, -.14], [w * .93, h * .4], [w, h]] as const).map(([r, u]) => at([r, u, a])));
  const inside = RIBS.map(([a, w, h]) => { const v = Math.max(.01, w - .09); return ([[-v, h], [-v * .9, h * .42], [-v * .5, .06], [0, .04], [v * .5, .06], [v * .9, h * .42], [v, h]] as const).map(([r, u]) => at([r, u, Math.max(-2.1, Math.min(a, 2.55))])); });
  // (its upper strake is painted: all white it is a pale wedge from afar)
  const strakes = (from: number, to: number) => net(outside.map(rib => rib.slice(from, to + 1)), -1, flat);
  z.put(name, 'hull', strakes(1, 5), { solid: false }); z.put(`${name} strake`, 'hull-navy', [strakes(0, 1), strakes(5, 6), net([outside[0], outside[0].map(() => at([0, .52, -2.2]))], 1, flat)], { solid: false });
  z.put(`${name} inside`, 'deck-pale', [net(inside, 1, flat), net([inside[0], inside[0].map(() => at([0, .52, -2.1]))], -1, flat)], { solid: false, shadow: false });
  z.put(`${name} rim`, 'timber', [0, 6].map(k => net(outside.map((o, i) => k ? [inside[i][k], o[k]] : [o[k], inside[i][k]]), 1, flat)), { solid: false, shadow: false });
  const wood = surface(); for (const a of [-1.2, .3]) box(wood, at, [-.74, .74], [.24, .32], [a - .17, a + .17]); box(wood, at, [-.67, .67], [.5, .55], [-2.23, -2.08]); z.put(`${name} seat`, 'timber', wood, { solid: false });
}
