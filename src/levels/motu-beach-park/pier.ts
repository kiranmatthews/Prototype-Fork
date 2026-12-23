import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { hang } from '../../parkKit/pictures';
import type { Zone } from '../../parkKit/plan';
import { stripe } from '../../parkKit/shore';
import { ground, section, surface, lattice, type Surface } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { SEA, Y, pier as out, xz } from './lines';
import { rock } from './props/beach';
import { bunting } from './props/event';
import type { Site } from './site';

// THE PIER: timber over the sea. A stem walks out from the beach to a quay, and across its end lies a ship: she hangs in the
// pier's head from a pair of sheerlegs, her waist level with the planks, her stern and her bow rising, and she is ridden inside.
//
// It is an instrument with ONE STRING: a single coral line that begins on the beach steps as their handrail, runs up the
// seaward side as the coping of a timber swell, bends round the pier's elbow, crosses open water as a mooring rope, goes round the
// ship's gunwale and comes down flush on the quay. Everything else hangs on that line or crosses it.

const D = Y.bank;
/** A place on the pier: metres out from its root, metres to landward, metres over (or under) its deck. */
type SR = readonly [s: number, r: number, h?: number];
const at = (s: number, r: number, h = 0): Point => out(s, r, D + h);
const line = (...q: readonly SR[]): Curve => C.curve(q.map(p => at(p[0], p[1], p[2])));
const flow = (q: readonly SR[], most = 2, closed = false): Curve => C.flow(q.map(p => { const [x, y, z] = at(p[0], p[1], p[2]); return [x, z, y] as const; }), { most, turn: 9, closed });
/** Its own bearings: out over the sea, and to landward. (A box turned by YAW stands square to it.) */
const OUT = 350, YAW = 10;

// ---- the ship's lines, from the west end of her waist round by the bow (east), the seaward side and the stern
const DEEP = -3.6;
/** Points on a round of the ship's lip: its middle, its radius, from and to (degrees: 0 out over the sea, 90 to landward), and its height at both ends. */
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

export function pier({ plan }: Site): void {
  const z = plan.zone('Pier');
  bulwark(z); ship(z.plan.zone('Ship')); root(z); street(z); below(z); afloat(z);
}

/** The deck's own outline, the swell and the elbow on its seaward side, and the String. */
function bulwark(z: Zone): void {
  const { foot } = P.ramp(z, 'Bulwark', { paint: 'wave', bands: [[.4, 'band']] }, BULWARK, { down: 'right', to: D, foot: (_, p) => .1 + (p[1] - D) * 1.32, deck: .42, deckPaint: 'white', side: 'deck-pale', base: D - .55, coping: false });
  // its frames, seen from the beach and from the sea
  const long = C.lengthOf(BULWARK), back = C.offset(BULWARK, .55, 'left');
  for (let i = 0, n = 17; i <= n; i++) { const p = C.pointAt(BULWARK, .3 + (long - .6) * i / n), k = C.nearest(back, p[0], p[2]), q = back.points[k], a = back.points[Math.max(0, k - 1)], b = back.points[Math.min(back.points.length - 1, k + 1)]; z.box('Frame', { top: 'timber', side: 'timber' }, [q[0], q[2]], [.3, .3], p[1] - .12, D - 1.05, { yaw: Math.atan2(b[0] - a[0], b[2] - a[2]) * 180 / Math.PI, solid: false }); }
  // the deck: its edge is the swell's foot in the west and the ship's side in the north
  const hull = C.part(GUNWALE, from(GUNWALE, [40.6, -14.4]), from(GUNWALE, [40, 14])), tip = foot.points[foot.points.length - 1];
  const deck: Curve = C.plot(C.reverse(ROOT), at(23, 6), at(23, 14), at(38.4, 14), C.reverse(C.lift(hull, D)), at(39.6, -17.6), C.lift(C.offset(C.part(BULWARK, long - .1, 1e3), .42, 'left'), D), tip, C.reverse(foot), at(0, -6.2));
  z.put('Pier deck', 'pier-deck', planked(deck, 7));
  const belly: Curve = C.plot(C.reverse(ROOT), at(23, 6), at(23, 14), at(38.4, 14), C.reverse(C.lift(hull, D)), at(39.6, -17.6), C.reverse(C.offset(BULWARK, .42, 'left')), foot.points[0], at(0, -6.2));
  z.put('Pier under', 'timber', under(belly, D - .5));
  z.face('Pier edge', 'timber', line([18.5, 6], [23, 6], [23, 14], [38.4, 14]), D - .55, 'right'); z.face('Pier edge', 'timber', line([39.6, -17.6], [37.4, -17]), D - .55, 'right');
  // paler boards where everybody rides, and the wake that leads round the elbow and out over the plank
  z.put('Runner', 'pier-pale', planked(C.plot(at(.05, .2, .03), at(.05, 3.4, .03), at(37.2, 3.4, .03), at(37.2, .2, .03)), 1e3), { solid: false, shadow: false });
  for (const [w, i, j] of [[2.9, .06, .93], [3.6, 0, 1], [4.3, .12, .88]] as const) {
    const o = w - 3.6, way = flow([[20 - o, -3.4 - o], [25.4 - o, -8.8 - o * .4], ...round(30, -14.4, w, -165, 5, [0, 0, 0, 0, 0, 0]).map(q => [q[0], q[1]] as const), [33.4 + o, -7.4], [32 + o, 1], [29.6 + o * 1.1, 9.4 + o * .4]], 2.6), long = C.lengthOf(way);
    z.loft('Wake', 'white', C.raise(C.part(way, i * long, j * long), .055), t => { const v = .13 * Math.min(1, t * 5, (1 - t) * 5) + .01; return [[v, 0], [-v, 0]]; }, { closed: false, solid: false, shadow: false });
  }
  // THE STRING
  const lip = C.part(BULWARK, 0, from(BULWARK, [30.6, -21.6])), a = from(LIP, [38.2, 6.4]), b = from(LIP, [47, -16.2]), gunwale = C.reverse(C.part(LIP, a, b));
  const tail = flow([[-9.9, -6.2, .36 - D], [-8.9, -6.42, .47 - D], [-7.7, -6.58, .68 - D], [-6.3, -6.62, .85 - D]], 1.5), rail = C.curve([...tail.points, at(0, -6.62, .85), at(1.1, -6.72, .78)]), rope = flow([[31.2, -21.6, 1.88], [34.8, -21.3, 1.72], [38.8, -19.6, 1.62], [42.4, -17.4, 1.74], [45.4, -16.3, 1.9]], 2.2);
  z.coping(C.curve([...rail.points, ...lip.points, ...rope.points, ...gunwale.points]), 'right', { bare: true, name: 'The String' });
  for (const c of [C.curve([...rail.points, lip.points[0]]), lip, gunwale]) z.tube('The String', 'rail-coral', c, .1, { sides: 5, solid: false });
  z.tube('Mooring rope', 'cream', C.curve([lip.points[lip.points.length - 1], ...rope.points, gunwale.points[0]]), .13, { sides: 6, solid: false });
  for (const [s, r, h, tall] of [[-9.8, -6.22, .36 - D, .36], [-6.9, -6.62, .84 - D, .84], [-4.2, -6.62, .85 - 2.13, .85], [-1.1, -6.62, .85 - .56, .85]] as const) z.tube('The String', 'rail-coral', C.curve([at(s, r, h), at(s, r, h - tall)]), .07, { sides: 6, solid: false });
  z.coping(C.part(BULWARK, from(BULWARK, [32.4, -21.4]), long - .5), 'right', { paint: 'rail-coral', radius: .1 });
  z.tube('The String', 'rail-coral', C.part(LIP, from(LIP, [46.4, -16.2]), from(LIP, [41.2, -14.1])), .1, { sides: 6, solid: false }); // (to be seen, not ground: who flies off the elbow's end lands here)
  // over her side and in: the ramp that waits at the elbow's end
  P.ramp(z, 'Boarding ramp', 'deck-pale', C.part(GUNWALE, from(GUNWALE, [40.3, -14.3]), from(GUNWALE, [37.4, -7])), { down: 'right', to: D, steepest: 21, foot: 3.4, crown: 2.4, coping: false, side: 'navy' });
}

/** The ship. */
function ship(z: Zone): void {
  const floor = D + DEEP;
  P.bowl(z, 'The Hull', { paint: 'mat', bands: [[.5, 'band']] }, LIP, { to: floor, foot: 3.3, floor: 'deck-pale', coping: false, mouths: [{ at: xz(at(38.2, 0)), width: 8.6, ease: 3.4, steepest: 30, foot: 4, crown: 3 }] });
  const cap = C.offset(GUNWALE, .5, 'in');
  z.ground('Gunwale', 'white', GUNWALE, [cap], { spacing: 9 }); z.ground('Gunwale', 'deck-pale', cap, [LIP], { spacing: 9 });
  // her outside, plank over plank: every plank keeps its line from the bow to the stern
  const ring = [...GUNWALE.points, GUNWALE.points[0]], low = floor - .75, [ox, , oz] = at(0, 0), RAD = Math.PI / 180, ANGLES = [0, 10, 12, 23, 37, 53, 71, 90];
  const place = (p: Point, angle: number): Point => {
    const dx = p[0] - ox, dz = p[2] - oz, a = -10 * RAD, r = dx * Math.cos(a) + dz * Math.sin(a), k = at(46.6, C.clamp(r * .8, -12.4, 17)), c = Math.max(0, Math.cos(angle * RAD)) ** .6, d = Math.sin(angle * RAD) ** .9;
    return [C.lerp(k[0], p[0], c), C.lerp(p[1], low, d), C.lerp(k[2], p[2], c)];
  };
  ANGLES.slice(1).forEach((to, j) => z.put(`Plank ${j + 1}`, ['white', 'timber', 'coral', 'navy', 'navy', 'navy', 'navy'][j], net(ring.map(p => [place(p, ANGLES[j]), place(p, to)]), -1, (c, r) => [c, r]), { solid: false }));
  for (const [a, b] of [[[47, -17.1], [40.3, -14.3]], [[37.4, -7], [43.4, 19.2]]] as const) z.face('Hull side', 'white', C.part(GUNWALE, from(GUNWALE, a) + .1, from(GUNWALE, b)), D - .2, 'left', { visible: false });
  // her ribs, painted on her inside, and the keelson they stand on
  const far = C.distances(LIP), inward = C.sideways(LIP, 'in'), ribs = surface(), W = .17;
  let last = -9;
  LIP.points.forEach((p, i) => {
    const s = far[i], r = C.reach(line([38.2, -7.6], [38.2, 7.6]), p[0], p[2]).distance; if (r < 1 || s - last < 3.4) return; last = s;
    const cut = section(p[1] - floor, 3.3, 0, 90), [ix, iz] = inward[i], first = ribs.positions.length / 3, ROWS = 7;
    for (const side of [-W, W]) for (let k = 0; k <= ROWS; k++) {
      const q = cut.at((cut.length - .55) * k / ROWS), away = cut.run - q.x + .05 * Math.sin(q.slope); // (a little off the planks)
      ribs.positions.push(p[0] + ix * away - iz * side, floor + q.y + .05 * Math.cos(q.slope), p[2] + iz * away + ix * side); ribs.normals.push(ix * Math.sin(q.slope), Math.cos(q.slope), iz * Math.sin(q.slope)); ribs.uvs.push(side, q.y);
    }
    lattice(ribs, 2, ROWS + 1, first);
  });
  z.put('Ribs', 'timber', ribs, { solid: false, shadow: false });
  stripe(z, 'Keelson', 'timber', C.lift(line([46.6, -12.4], [46.6, 12]), floor), .8, .03);
  // the stem post, and the ropes she hangs in
  const tip = GUNWALE.points[C.nearest(GUNWALE, ...xz(at(46, 21.8)))], [bx, bz] = P.bearing(80), stem = [90, 71, 53, 37, 23, 11, 0].map(a => place(tip, a)).map((q, i): Point => [q[0] + bx * (i ? .12 : -.6), q[1] - (i ? 0 : .1), q[2] + bz * (i ? .12 : -.6)]);
  z.tube('Stem post', 'timber', C.curve([...stem, [tip[0] + bx * .3, tip[1] + .75, tip[2] + bz * .3], [tip[0] + bx * .62, tip[1] + 1.5, tip[2] + bz * .62]]), t => .2 + .1 * t, { sides: 7, solid: false });
  z.turned('Stem head', 'yellow', [tip[0] + bx * .72, tip[2] + bz * .72], [[0, 1.35], [.42, 1.6], [.42, 1.95], [0, 2.25]], { y: tip[1], sides: 7, solid: false });
  const spar = (k: number): Point => at(C.lerp(46.3, 45.6, k), C.lerp(17.8, 29.4, k), C.lerp(2.35, 6.2, k)), mast = at(47.6, 0, 17.4), stay = (k: number): Point => { const a = spar(.97); return [C.lerp(mast[0], a[0], k), C.lerp(mast[1], a[1], k), C.lerp(mast[2], a[2], k)]; };
  z.tube('Bowsprit', 'timber', C.curve([spar(0), spar(1)]), t => .26 - .12 * t, { sides: 7, solid: false }); z.tube('Stay', 'cream', C.curve([mast, spar(.97)]), .07, { sides: 4, solid: false }); z.tube('Stay', 'cream', C.curve([at(46.1, 21.6, .4), spar(.97)]), .06, { sides: 4, solid: false });
  sail(z, 'Jib', 'awning-navy', [.36, .58, .79, .985].map((k, j) => { const a = stay(k), c = at(46.4, 20.6, 4.6), e = stay(.36), w = [0, .36, .69, 1][j], q: Point = [C.lerp(e[0], c[0], w), C.lerp(e[1], c[1], w), C.lerp(e[2], c[2], w)]; return [0, 1 / 3, 2 / 3, 1].map((t): Point => [C.lerp(a[0], q[0], t), C.lerp(a[1], q[1], t), C.lerp(a[2], q[2], t) + Math.sin(t * Math.PI) * .7 * w]); }), .9);
  z.tube('Stern post', 'timber', line([47, -17.1, .4], [47, -17.35, 2.4], [47, -17.9, 5]), t => .3 - .1 * t, { sides: 7, solid: false });
  z.turned('Stern head', 'yellow', xz(at(47, -17.93)), [[0, 4.8], [.36, 5], [.36, 5.3], [0, 5.55]], { y: D, sides: 7, solid: false });
  const blade = [[2.5, -17, -17.75], [1.4, -16.95, -17.8], [-.76, -16.7, -18], [-2.04, -16.3, -18.25], [-3.2, -15.7, -18.35], [-4, -14.8, -18.15]].map(([h, a, b]) => [a, a, b, b].map((r, i): Point => at(47 + (i % 3 ? .13 : -.13), r, h)));
  z.put('Rudder', 'timber', net(blade.map(q => [...q, q[0]]), 1, (c, r) => [c, r]), { solid: false }); z.put('Rudder', 'timber', net([[blade[0][0], blade[0][1]], [blade[0][3], blade[0][2]]], 1, (c, r) => [c, r]), { solid: false });
  sheerlegs(z);
}

/** A sail: rows of points from its head down, seen from both sides, its stripes running down it. */
function sail(z: Zone, name: string, paint: string, rows: readonly (readonly Point[])[], cell: number): void {
  const n = rows[0].length, columns = Array.from({ length: n }, (_, c) => rows.map(row => row[c])), wide = rows.map(row => Math.hypot(row[n - 1][0] - row[0][0], row[n - 1][1] - row[0][1], row[n - 1][2] - row[0][2]));
  for (const side of [1, -1] as const) z.put(name, paint, net(columns, side, (c, r) => [(c / (n - 1) - .5) * Math.max(wide[r], .1) + cell / 2, r * 3]), { solid: false, shadow: side > 0 });
}

/** Two legs lashed together over her, a sail between them, and on top of them the pier's light. */
function sheerlegs(z: Zone): void {
  const top = at(47.6, 0, 17.4), foot = (r: number): Point => at(58.8, r, 1.1), way = (k: number, r: number): Point => { const f = foot(r); return [C.lerp(f[0], top[0], k), C.lerp(f[1], top[1], k), C.lerp(f[2], top[2], k)]; };
  for (const r of [-10.5, 10.5]) z.tube('Sheerlegs', 'timber', C.curve([foot(r), way(1.09, r)]), t => .56 - .2 * t, { sides: 8, solid: false }); // (they lean over her lip: whoever airs there would land on them)
  z.tube('Yard', 'timber', C.curve([way(.4, -13), way(.4, 13)]), .27, { sides: 6, solid: false });
  // the sail: a triangle that the wind has filled, its foot on the yard
  sail(z, 'Sail', 'awning-coral', [.93, .74, .56, .415].map((k, j) => [-1, -.6, -.2, .2, .6, 1].map((q): Point => { const p = way(k, q * 9.4), full = (1 - q * q) * [0, .8, .95, .25][j]; return [p[0] + .17 * full, p[1] - .2 * full, p[2] + full]; })), 0);
  const sign = way(.29, 0);
  z.box('Pier sign', { top: 'timber', side: 'timber' }, [sign[0], sign[2]], [8.3, .22], sign[1] + 2.1, sign[1], { yaw: YAW, solid: false }); hang(z, 'Pier sign face', 'sign-pier', [sign[0], sign[1] + .06, sign[2]], OUT + 180, { wide: 8, tall: 2, lift: .13 });
  // the light
  const [lx, ly, lz] = way(1.05, 0);
  z.turned('Light seat', 'timber', [lx, lz], [[.3, -.5], [1.15, .1], [1.15, .35], [0, .35]], { y: ly, sides: 6, solid: false }); z.turned('The Light', 'lamp', [lx, lz], [[.72, .35], [.85, 1.2], [.72, 2.2]], { y: ly, sides: 6, solid: false }); z.turned('Light roof', 'coral', [lx, lz], [[.6, 2.05], [1.5, 2], [.14, 3.3], [0, 4.1]], { y: ly, sides: 6, solid: false });
  for (const q of [[47, -17.95, 5.3], [66, -7, SEA - D + .8], [66, 7, SEA - D + .8]] as const) z.tube('Stay', 'cream', C.curve([way(1, 0), at(q[0], q[1], q[2])]), .07, { sides: 4, solid: false });
  for (const [k, q] of [[1, [19.8, 6.5, 5.2]], [1, [20.4, -10.6, 5.2]]] as const) bunting(z, 'Pennants', way(k, 0), at(q[0], q[1], q[2]), { sag: 2.6, count: 24 });
  bunting(z, 'Pennants', at(1.6, -8.6, 7.6), at(3.4, 4.7, 7.6), { sag: .9, count: 12 });
}

/** From the west plaza up to the deck, from the deck down to the basin, and out over the wave. */
function root(z: Zone): void {
  const steps = P.stairs(z, 'Pier steps', { at: xz(at(0, -3.8)), top: D, way: 170, width: 4.8, steps: 16, paint: { tread: 'deck-pale', riser: 'timber', side: 'timber' } });
  P.hubba(z, 'Pier hubba', { top: 'coral', side: 'timber' }, steps, -2.9, { over: .5, width: 1 });
  P.ledge(z, 'Pier cheek', { top: 'white', side: 'timber' }, C.curve([steps.at(-.1, 2.75, .2), steps.at(0, 2.75, .2), steps.at(steps.run, 2.75, .2), steps.at(steps.run + 1.4, 2.75, .2)]), { width: .7, base: -.6, edges: 'none' });
  P.ramp(z, 'Slipway', 'deck-pale', ROOT, { down: 'left', to: t => C.lerp(.015, .06, C.clamp(t * 4 - 2, 0, 1)), ...SLOPE, coping: false, side: 'timber', base: t => t < .5 ? -4.6 : 0 });
  const cut = section(D, SLOPE.foot, SLOPE.crown, SLOPE.steepest);
  z.face('Root wall', 'stone', C.lift(ROOT, D - .5), -1.2, 'right');
  // the wash of the sea on it: three lines round the hip, and that is how it is ridden
  const rise = Math.tan(SLOPE.steepest * Math.PI / 180);
  for (const [k, i, j] of [[.3, .16, .8], [.43, .1, .9], [.56, .22, .84]] as const) {
    const q = cut.at(cut.length * k), way = C.lift(C.offset(ROOT, cut.run - q.x, 'left'), q.y + .1), long = C.lengthOf(way);
    z.loft('Wash', 'white', C.part(way, i * long, j * long), t => { const v = .14 * Math.min(1, t * 4, (1 - t) * 4) + .01; return [[v, v * rise], [-v, -v * rise]]; }, { closed: false, solid: false, shadow: false });
  }
  // the keelway: two skids, flush in the slip, that draw one up at the swell
  for (const s of [10.4, 14.6]) stripe(z, 'Skid', 'timber', line(...Array.from({ length: 13 }, (_, k): SR => { const q = cut.at(cut.length * (.02 + .96 * k / 12)); return [s, 6 + cut.run - q.x, q.y - D]; })), .55, .05);
  plank(z);
}

/** THE PLANK: one walks it. A springing board out over the great wave's shoulder, its end coral, two struts under it. */
function plank(z: Zone): void {
  const [fx, fz] = xz(at(28.1, 12.9)), [wx, wz] = P.bearing(106), LONG = 5.8, HIGH = .9, WIDE = 4.4, THICK = .17, R = (LONG * LONG + HIGH * HIGH) / (2 * HIGH), rise = (x: number): number => R - Math.sqrt(R * R - x * x);
  const spot = (x: number, o: number, y: number): Point => [fx + wx * x - wz * o, D + y, fz + wz * x + wx * o], ribs: [number, number][] = [];
  for (let k = 0; k <= 8; k++) ribs.push([LONG * k / 8, Math.max(.012, rise(LONG * k / 8))]);
  for (const x of [LONG, 4.4, 3.2]) ribs.push([x, rise(x) - THICK]);
  ribs.push([2.3, -.04], [0, -.04]);
  z.loft('The Plank', [...Array.from({ length: 8 }, (_, k) => k > 6 ? 'coral' : 'deck-pale'), 'white', ...Array.from({ length: 5 }, () => 'timber')], C.curve([spot(0, WIDE / 2, 0), spot(0, -WIDE / 2, 0)]), ribs, { crease: 20, capPaint: 'timber' });
  z.tube('Plank beam', 'timber', C.curve([spot(3.7, 2.3, .03), spot(3.7, -2.3, .03)]), .16, { sides: 4, solid: false });
  for (const [foot, o] of [[at(24.4, 12.6, -2.5), -1.7], [at(31, 12.6, -2.5), 1.7]] as const) z.tube('Strut', 'timber', C.curve([foot, spot(3.7, o, -.05)]), .14, { sides: 4, solid: false });
}

/** What is skated on the quay, and what stands along the edges. */
function street(z: Zone): void {
  boat(z);
  P.pad(z, 'Bench', { top: 'deck-pale', side: 'navy' }, xz(at(34.8, 11.7)), [1.2, 4.4], D + .62, D, { yaw: YAW });
  // (its two ends come down to the deck: a blunt end beside a run-up is a wall)
  const kerb = (...q: readonly SR[]): void => {
    const ends = [q[0], q[q.length - 1]].map((e, i) => { const n = i ? q[q.length - 2] : q[1], far = Math.hypot(n[0] - e[0], n[1] - e[1]), k = -.8 / far; return [C.lerp(e[0], n[0], k), C.lerp(e[1], n[1], k)] as const; });
    const way = (list: readonly SR[], y: (i: number) => number): Curve => C.path(list.map(([a, b, turn = 0], i) => { const [x, , w] = at(a, b); return [x, w, turn, y(i)] as [number, number, number, number]; }), { step: .7, straight: 4 });
    P.ledge(z, 'Stringpiece', { top: 'white', side: 'timber' }, way([ends[0], ...q, ends[1]], i => D + (i === 0 || i === q.length + 1 ? .015 : .34)), { width: .4, base: D - .02, edges: 'none' }); z.rail(way(q, () => D + .34), { bare: true });
  };
  kerb([19.6, 5.8], [23.2, 5.8, 1.2], [23.2, 13.8, .9], [24.3, 13.8]); kerb([31.6, 13.8], [37.4, 13.8]); kerb([38.1, -17.15], [39.1, -17.3]);
  for (const [s, r, h] of [[3.4, 4.7, 7.8], [1.6, -8.6, 7.8], [19.8, 6.7, 5.4], [20.4, -10.6, 5.4], [37.9, 14.6, 5.4]] as const) lamp(z, s, r, h);
  for (const [s, r] of [[22.8, 7.6], [22.8, 13.4], [31.2, 14.2], [37.4, 14.2]] as const) z.turned('Bollard', 'navy', xz(at(s, r)), [[.26, -.5], [.22, .6], [.36, .72], [0, .92]], { y: D, sides: 6, solid: false });
}

/** A boat laid keel up on the quay: her sides are banks, and her keel is ground from the elbow toward the plank. */
function boat(z: Zone): void {
  const a = at(30.2, -13.8), b = at(29, -4.8), T = [0, .07, .17, .3, .45, .6, .75, .88, 1], WIDE = [.1, .75, 1.3, 1.68, 1.86, 1.9, 1.84, 1.7, 1.5], TALL = [.3, .42, .58, .74, .84, .9, .9, .86, .8];
  const axis: Curve = { closed: false, points: T.map(t => [C.lerp(a[0], b[0], t), D, C.lerp(a[2], b[2], t)] as const) }, side = (w: number, h: number): [number, number][] => [[w, -.03], [w * .84, h * .12], [w * .65, h * .41], [w * .45, h * .72], [w * .3, h * .875], [w * .15, h * .967], [w * .05, h]]; // (its bottom is round: over a sharp ridge with a line on it a board trips)
  z.loft('Upturned boat', ['white', 'coral', 'navy', 'navy', 'navy', 'navy', 'timber', 'navy', 'navy', 'navy', 'navy', 'coral', 'white'], axis, (_, __, i) => { const r = side(WIDE[i], TALL[i]); return [...r, ...[...r].reverse().map(([x, y]): [number, number] => [-x, y])]; }, { crease: 60, capPaint: 'coral' });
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
  pile(1.6, -8.6, 0); pile(20.4, -10.6, 0);
  for (const r of [-14, -10, 10, 14]) pile(58.8, r, 1.2);
  // the stone landing at the foot of the slip, where the beach ends and the great wave begins
  z.block('Landing', { top: 'trim', side: 'stone' }, C.plot([-79.6, .1, -83.6], [-75.2, .1, -80.3], [-75.9, .1, -82.8], [-76.2, .1, -85.6], [-78.6, .1, -86.4], [-80, .1, -85.2]), SEA - 3);
  for (const [x, y, q, size, seed] of [[-79, -3.3, -87.3, 3, 3], [-80.2, -5, -89.4, 2.7, 5], [-81.6, -6, -91.6, 2.9, 8]] as const) rock(z, 'Shore rock', [x, y, q, seed * 40], { size, seed, rock: true });
}
/** A lamp post: a leaning bamboo mast, an arm, and a lantern. */
function lamp(z: Zone, s: number, r: number, h = 5.4): void {
  const p = at(s, r);
  z.turned('Lamp post', 'timber', xz(p), [[.17, -1.1], [.15, .9], [.1, h]], { y: D, sides: 6, solid: false });
  z.turned('Lamp', 'lamp', xz(p), [[.12, h - .1], [.34, h + .15], [.34, h + .74]], { y: D, sides: 6, solid: false }); z.turned('Lamp roof', 'navy', xz(p), [[.3, h + .7], [.52, h + .72], [.06, h + 1.2], [0, h + 1.5]], { y: D, sides: 6, solid: false });
}
/** What floats and hangs about a pier: two boats, a buoy, a ladder down to the water, floats and life rings along the edges. */
function afloat(z: Zone): void {
  for (const [s, r, drop, paint] of [[19.6, 6.32, .5, 'coral'], [20.3, 6.3, .95, 'white'], [22.72, 9.4, .55, 'yellow'], [22.7, 10.2, 1, 'coral'], [22.72, 11.6, .6, 'white'], [32.1, 14.32, .55, 'white'], [32.8, 14.3, 1, 'coral'], [35.2, 14.32, .6, 'yellow'], [36.1, 14.3, 1.05, 'white'], [36.8, 14.32, .55, 'coral']] as const) {
    z.turned('Float', paint, xz(at(s, r)), [[0, -.34], [.25, -.2], [.32, 0], [.22, .22], [.05, .34]], { y: D - drop, sides: 7, solid: false, shadow: false });
    z.tube('Float line', 'cream', line([s, r, -drop + .3], [s, r, -.02]), .035, { sides: 3, solid: false, shadow: false });
  }
  for (const [s, r] of [[3.4, 4.7], [1.6, -8.6]] as const) for (const [i, paint] of ['coral', 'white', 'coral', 'white'].entries()) z.tube('Life ring', paint, C.curve([0, 1, 2, 3].map(k => { const w = (i * 3 + k) * Math.PI / 6; return at(s - .24, r + Math.cos(w) * .38, 1.5 + Math.sin(w) * .38); })), .1, { sides: 5, solid: false, shadow: false });
  for (const [s, r, way, paint] of [[10, -15.4, 338, 'coral'], [33, 18.6, 12, 'yellow']] as const) {
    const [dx, dz] = P.bearing(way), [ox, , oz] = at(s, r), p = (a: number, q: number, y: number): Point => [ox + dx * a - dz * q, SEA + y, oz + dz * a + dx * q];
    const ribs = [[-2.1, .62, .5], [-1, .84, .42], [.4, .84, .45], [1.5, .56, .6], [2.4, .03, .86]].map(([a, w, h]) => [p(a, -w, h), p(a, -w * .8, h - .34), p(a, -w * .4, -.15), p(a, w * .4, -.15), p(a, w * .8, h - .34), p(a, w, h)]);
    z.put('Boat', paint, net(ribs, 1, (c, k) => [c, k]), { solid: false }); z.put('Boat', 'white', net(ribs, -1, (c, k) => [c, k]), { solid: false, shadow: false });
    z.put('Boat', paint, net([ribs[0].map(q => q), ribs[0].map(() => p(-2.1, 0, .3))], 1, (c, k) => [c, k]), { solid: false });
    for (const a of [-1.1, .4]) z.box('Thwart', { top: 'deck-pale', side: 'timber' }, [p(a, 0, 0)[0], p(a, 0, 0)[2]], [1.4, .34], SEA + .3, SEA + .22, { yaw: 180 - way, solid: false });
  }
  const b = xz(at(60, -27)); z.turned('Buoy', 'coral', b, [[.9, -.6], [1.15, 0], [1.05, .5], [.5, 1.1]], { y: SEA, sides: 8, solid: false }); z.turned('Buoy band', 'white', b, [[.5, 1.1], [.4, 2.3]], { y: SEA, sides: 8, solid: false }); z.turned('Buoy top', 'coral', b, [[.42, 2.3], [.3, 3.1], [0, 3.1]], { y: SEA, sides: 8, solid: false }); z.turned('Buoy light', 'lamp', b, [[.16, 3.1], [.16, 3.5], [0, 3.7]], { y: SEA, sides: 6, solid: false });
  for (const r of [-.3, .3]) z.tube('Ladder', 'rail-white', line([33.5 + r, 14.12, .9], [33.5 + r, 14.12, SEA - D - .6]), .05, { sides: 4, solid: false });
  for (let i = 0; i < 9; i++) z.tube('Ladder', 'rail-white', line([33.2, 14.12, -.3 - i * .85], [33.8, 14.12, -.3 - i * .85]), .04, { sides: 3, solid: false });
}
