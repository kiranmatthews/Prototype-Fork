import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { PutOptions, Stand, Zone } from '../../parkKit/plan';
import { ball, beam, disc, flipped, moved, type Move } from '../../parkKit/shapes';
import { faced, ground, merge, section, surface, tube, turned, type Surface } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { HEAD, SEA, head } from './lines';
import { CHANDELIER } from './props/castle';
import { PIANO, WHEEL_TUB_WRECK } from './props/rides';
import { BOOMBOX, DECKS, DRUM, DRUM_RED, GULL, GULL_CROSS, GULL_FLYING, KELP, MEGAPHONE, NEST, PILE_CLUSTER, PILE_STUB, SHOES, SOFA, SPEAKERS, TABLE, TYRES, WEEDS, bulbs, sheet as bedSheet } from './props/ruin';
import type { Site } from './site';
import { RAD, broken, dice, plus } from './works';

// THE PIER'S HEAD, the end of the world: the ballroom that burnt and is still danced in, the wheel that fell years ago, the ninth arm, and what the arm leads to, the Flying Dutchman.
//
// Who drops in at the start and does nothing but hold X comes over the Bite into the hall just as the arm comes down in front of him: he rides up its back, over the pit and the sea, on to the ship,
// down her deck through the water and up her bow into the sky. Home he comes over her mast. Whoever crosses the hall instead goes through its floor if he is slow (he comes up again by the piece of it
// that hangs down, or the sea throws him up), and whoever wants to race goes once round: hall, Twin, behind the clam, over the arm if it lies there, round the Skyway's mast, hall. The Skyway's wire
// ends at the ship, and goes on.

type V = readonly [number, number, number];
type XY = readonly [number, number];
const SEEN = { solid: false } as const, FLAT = { solid: false, shadow: false } as const, FELT = { visible: false, shadow: false, rock: true } as const;
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const row = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i)), all = (parts: readonly Surface[]): Surface => parts.reduce((into, s) => merge(into, s), surface());
/** The height of the head's deck: it leans to the shore, like a stage. */
const h = (q: number): number => head(0, q);
/** What a list of [where, value] gives at a place. */
const told = (list: readonly XY[], at: number): number => { let k = 1; const way = Math.sign(list[1][0] - list[0][0]); while (k < list.length - 1 && (list[k][0] - at) * way < 0) k++;
  const [a, b] = [list[k - 1], list[k]]; return C.lerp(a[1], b[1], C.clamp((at - a[0]) / (b[0] - a[0]), 0, 1)); };
/** A road of ply. Nothing of it stands upright but for the eye: a board on a slope feels every upright face that begins a hand over its wheels. So its sides are only seen, and its ends are left open. */
function sheeted(z: Zone, name: string, line: Curve, wide: number, thick = .12, paint = 'ply'): void {
  const w = wide / 2; z.loft(name, paint, line, [[w, 0], [-w, 0]], { closed: false, rock: true }); z.loft(name, 'ply-dark', line, [[-w, -thick], [w, -thick]], { closed: false, faces: 'down', rock: true });
  for (const e of [1, -1]) z.loft(`${name}, edges`, 'new', line, [[w * e, -thick], [w * e, 0]], { ...SEEN, closed: false, faces: e > 0 ? 'right' : 'left' });
}
/** (laid out by its own metres: so ply keeps its sheets) */
const metres = (columns: readonly (readonly Point[])[]) => { const run = columns.map(c => { const l = [0]; for (let r = 1; r < c.length; r++) l.push(l[r - 1] + Math.hypot(...minus(c[r], c[r - 1]))); return l; }),
    mid = Math.floor(columns[0].length / 2), across = [0]; for (let c = 1; c < columns.length; c++) across.push(across[c - 1] + Math.hypot(...minus(columns[c][mid], columns[c - 1][mid])));
  return (c: number, r: number): [number, number] => [across[c], run[c][r]]; };
const sheet = (z: Zone, name: string, paint: string, columns: readonly (readonly Point[])[], out: 1 | -1, o: PutOptions = {}): void => z.put(name, paint, net(columns, out, metres(columns)), o);

/** The same for what stands: whichever way its corners are listed, it looks the way it is told (a direction, or away from a place behind it). */
const skin = (columns: readonly (readonly Point[])[], look: V, from?: V, uv = metres(columns)): Surface => { const s = net(columns, 1, uv); let sum = 0;
  for (let i = 0; i < s.normals.length; i += 3) { const w = from ? minus([s.positions[i], s.positions[i + 1], s.positions[i + 2]], from) : look;
    sum += s.normals[i] * w[0] + s.normals[i + 1] * w[1] + s.normals[i + 2] * w[2]; } return sum < 0 ? net(columns, -1, uv) : s; };
/** The edge of a deck, hung from its outline: one corner for each of the outline's and one under it (it is black; nobody sees how the light runs round it). */
const fringe = (line: Curve, deep: number, side: 'in' | 'out'): Surface => { const s = surface(), n = line.points.length, way = C.sideways(line, side);
  line.points.forEach((p, i) => { for (const y of [0, deep]) { s.positions.push(p[0], p[1] - y, p[2]); s.normals.push(way[i][0], 0, way[i][1]); s.uvs.push(i, y); } });
  for (let i = 0; i < n; i++) { const a = i * 2, b = (i + 1) % n * 2; s.indices.push(a, b, b + 1, a, b + 1, a + 1); } return faced(s); };
/** A round thing that lies or stands out of something: its rim and its face share their corners. */
function cup(at: V, way: V, r: number, thick: number, n: number): Surface { const s = surface(), w = unit(way), u = unit(cross(Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0], w)), v = cross(w, u);
  for (const [k, up] of [[1, 0], [.84, thick]] as const) for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, d = plus(plus([0, 0, 0], u, Math.cos(a)), v, Math.sin(a));
    s.positions.push(...plus(plus(at, d, r * k), w, up)); s.normals.push(...(k < 1 ? w : unit(plus(d, w, .5)))); s.uvs.push(0, 0); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; s.indices.push(i, j, n + j, i, n + j, n + i); if (i > 1) s.indices.push(n, n + i - 1, n + i); } return faced(s); }
/** Thin and small things, each corner of them kept once: a bar along places, so thick at each; a knob; a brick; a plate that is thickest in its middle. (A level pays by the corner.) */
function pipe(line: readonly V[], thick: number | ((t: number) => number), n = 4): Surface {
  const s = surface(), m = line.length; let up: V | null = null;
  line.forEach((p, i) => { const d = unit(minus(line[Math.min(m - 1, i + 1)], line[Math.max(0, i - 1)])), seed: V = up ?? (Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]),
        k = seed[0] * d[0] + seed[1] * d[1] + seed[2] * d[2], u = up = unit(plus(seed, d, -k)), v = cross(d, u), r = typeof thick === 'number' ? thick : thick(i / (m - 1));
      for (let j = 0; j < n; j++) { const a = (j + .5) / n * 2 * Math.PI, o = plus(plus([0, 0, 0], u, Math.cos(a)), v, Math.sin(a)); s.positions.push(...plus(p, o, r)); s.normals.push(...o); s.uvs.push(0, 0); } });
  for (let i = 0; i + 1 < m; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; s.indices.push(a, b, b + n, a, b + n, a + n); } return faced(s);
}
const lump = (rows: readonly (readonly [radius: number, y: number])[], n: number, size: V = [1, 1, 1]): Surface =>
  { const s = surface(), ids = rows.map(([r, y]) => row(r ? n : 1, i => { const a = i / n * 2 * Math.PI, q: V = [Math.cos(a) * r * size[0], y * size[1], Math.sin(a) * r * size[2]]; s.positions.push(...q);
      s.normals.push(...unit(plus(q, [0, .001, 0]))); s.uvs.push(0, 0); return s.positions.length / 3 - 1; }));
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < n; i++) { const a = ids[k], b = ids[k + 1], j = (i + 1) % n; if (a.length > 1 && b.length > 1) s.indices.push(a[i], a[j], b[j], a[i], b[j], b[i]);
    else if (a.length > 1) s.indices.push(a[i], a[j], b[0]); else s.indices.push(a[0], b[j], b[i]); } return faced(s); };
const knob = (r: number, n = 5): Surface => lump([[0, -r], [r, 0], [0, r]], n), plate = (r: number, high: number, n = 6): Surface => lump([[0, -high], [r, 0], [0, high]], n);
const brick = (a: V, b: V, w: number, t = w): Surface => pipe([a, b], Math.hypot(w, t) / 2.8, 4);
const ORIGIN: Stand = [0, 0, 0];

// ---- WHERE THINGS ARE ----------------------------------------------------------------------------------------------------------------
/** The road the ninth arm is when it lies: the ramp on the stage that leads up to it, and on over the pit and the sea to the ship. It runs along x = ROAD.x; its height by z. */
const ROAD = { x: 2.2, half: 2.8, foot: -78.6, lip: -91, end: -136.4 } as const;
const RISE: readonly XY[] = (() => { // (how steep it is by z, summed up from the lip)
  const slope: readonly XY[] = [[-78.6, .068], [-82.6, .206], [-91, .206], [-98, .15], [-104, .09], [-112, .03], [-118, 0], [-136.4, -.09]], out: [number, number][] = []; let y = h(ROAD.foot);
  for (let q: number = ROAD.foot; q >= ROAD.end - .01; q -= .4) { out.push([q, y]); y += .4 * told(slope, q - .2); } return out;
})();
const road = (q: number): number => told(RISE, q);
/** The orchestra pit: a round hole where the arm's tip always comes down, the way up out of it beside the arm's bed. */
const HOLE: Curve = C.lift(C.plot(...broken([-6.4, -90.9], [9.2, -90.9], { seed: 31, deep: .3, wide: 1.6 }), ...broken([9.4, -91.6], [9.4, -104.2], { seed: 32, deep: .16, wide: 2 }), [9.1, 0, -104.8], [5.5, 0, -104.8],
      ...broken([5.4, -104.2], [5.3, -98.6], { seed: 33, deep: .16, wide: 1.8 }), ...broken([5, -98.1], [-.8, -98.1], { seed: 34, deep: .3, wide: 1.4 }),
  ...broken([-1.1, -98.8], [-1.1, -103], { seed: 35, deep: .16, wide: 1.4 }), ...broken([-1.6, -103.4], [-6, -103.4], { seed: 36, deep: .3, wide: 1.4 }), [-7.6, 0, -101.6], [-8.3, 0, -99], [-8.4, 0, -96],
    [-7.9, 0, -93.2]), (_, p) => h(p[2]));
/** The checks of the dance floor, two metres wide, from the middle of the road outwards; and the three stretches of it that give way: [west, east, south, north]. One lies across the way from the wheel to
 * the way home, one in either aisle. (None on the two ways up from the Bite, x -17.3 to -11.9 and x 12.6 to 17.8 as far as z -90: who has only just got up here is not to go down again.) */
const CHECK = 2, X0 = -14.6, Q0 = -80, TRAPS = [[-10.6, -4.6, -82, -88], [-14.6, -10.6, -92, -98], [11.4, 15.4, -92, -98]] as const;
const box = (x0: number, z0: number, x1: number, z1: number, y: (q: number) => number = h): Curve => ({ closed: true, points: ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const).map(([x, q]): Point => [x, y(q), q]) });

// ---- THE DECK --------------------------------------------------------------------------------------------------------------------------
/** A flat shape on something: corners against the clock as one looks at it, the way it looks. */
const patch = (p: readonly V[], n: V = [0, 1, 0]): Surface => { const s = surface(); for (const q of p) { s.positions.push(...q); s.normals.push(...n); s.uvs.push(q[0], q[2]); }
  for (let i = 1; i + 1 < p.length; i++) s.indices.push(0, i, i + 1); return faced(s); };
/** A place on the deck, a little over it. */
const on = (x: number, q: number, up = .02): Point => [x, h(q) + up, q];
/** One of the checks, crooked by so many degrees; `cut` leaves one of its corners out. */
const check = (x: number, q: number, size = CHECK, turn = 0, up = .02, cut = -1): Surface => { const a = turn * RAD, c = Math.cos(a) * size / 2, s = Math.sin(a) * size / 2;
  return patch(([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).filter((_, i) => i !== cut).map(([i, k]) => on(x + i * c + k * s, q - i * s + k * c, up))); };
const inTrap = (x: number, q: number): boolean => TRAPS.some(([a, b, c, d]) => x > a && x < b && q < c && q > d);
function deck(z: Zone): void {
  const holes = [HOLE, ...TRAPS.map(([a, b, c, d]) => box(a, d, b, c))];
  z.ground('Head', 'deck', HEAD, holes, { spacing: 15, relief: head }); z.put('Head, under', 'timber-dark', flipped(ground(HEAD, holes, { spacing: 24, relief: head }), .26), { shadow: false }); // (it is felt, and close under the boards: or the camera stands inside the floor while he is in the bowl below)
  z.put('Head, edge', 'timber-dark', all([fringe(HEAD, 1, 'out'), fringe(HOLE, 1, 'in')]));
  z.put('Head, edge', 'timber-dark', all(holes.slice(1).map(c => fringe(c, 1, 'in'))), SEEN); // (whoever rides along a trap must not feel its rim)
  // THE DANCE FLOOR. Every second square burnt black; the others are of maple under so much varnish that they only went pale. Some have gone, some were never found again whole
  const { x, half, foot, lip } = ROAD, pale: Surface[] = [], bare: Surface[] = [];
  for (let i = 0; i < 15; i++) for (let k = 0; k < 13; k++) {
    const cx = X0 + (i + .5) * CHECK, q = Q0 - (k + .5) * CHECK, n = i * 17 + k * 5.3, edge = Math.max(Math.abs(cx - .4) - 11, k > 10 ? 1.4 : 0, k < 1 ? 1.6 : 0);
    if ((i + k) % 2 || inTrap(cx, q) || dice(n) < .05 + .16 * Math.max(0, edge)) continue;
    if ([-1, 1].some(a => [-1, 1].some(b => C.inside(HOLE, cx + a, q + b))) || C.reach(HOLE, cx, q).distance < .9 || Math.abs(cx - x) < half - .4 && q < foot - 1 && q > lip) continue;
    (dice(n + 3) < .16 ? bare : pale).push(check(cx, q, CHECK - .06, (dice(n + 1) - .5) * 1.6, .02, dice(n + 2) < .12 ? Math.floor(dice(n + 4) * 4) : -1));
  }
  z.put('Dance floor', 'loose-pale', all(pale), FLAT); z.put('Dance floor', 'loose', all(bare), FLAT);
  // three stretches of it hold nobody: its squares lie there loose, each by itself, over nothing
  TRAPS.forEach(([a, b, south, north], t) => z.wreck(`Dance floor ${t + 1}`, { does: 'gives', hold: .32, back: 6.5 }, w => {
    for (let i = 0; i < Math.round((b - a) / CHECK); i++) for (let k = 0; k < 3; k++) {
      const cx = a + (i + .5) * CHECK, q = south - (k + .5) * CHECK, n = t * 71 + i * 13 + k * 3.7, turn = (dice(n) - .5) * 9 * RAD, tip = (dice(n + 1) - .5) * .12, lie = (dice(n + 2) - .5) * .09,
        c = Math.cos(turn), s = Math.sin(turn), g = CHECK / 2 - .09, light = (Math.round((cx - X0) / CHECK - .5) + Math.round((Q0 - q) / CHECK - .5)) % 2 === 0;
      const top = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([i2, k2]): V => [cx + (i2 * c + k2 * s) * g, h(q + (-i2 * s + k2 * c) * g) + .03 + tip * i2 + lie * k2, q + (-i2 * s + k2 * c) * g]),
        low = top.map(([x1, y1, z1]): V => [x1, y1 - .16, z1]);
      w.put('Loose squares', light ? 'loose-pale' : 'spray-black', patch(top), SEEN); w.put('Loose squares', light ? 'loose-dark' : 'spray-black',
          all([patch([...low].reverse(), [0, -1, 0]), ...row(4, e => { const f = (e + 1) % 4, m = unit(cross(minus(low[f], low[e]), minus(top[e], low[e]))); return patch([low[e], low[f], top[f], top[e]], m); })]), SEEN);
    }
    w.put('Loose squares, felt', 'loose', patch(box(a - .06, north - .06, b + .06, south + .06).points), { visible: false, shadow: false });
  }));
  // the beams they lie on, burnt through
  { const beams: Surface[] = []; for (const [a, b, c, d] of TRAPS) for (const q of [(c + d) / 2]) for (const [u, v] of [[a, a + (b - a) * (.2 + .2 * dice(a + q))],
        [b, b - (b - a) * (.16 + .22 * dice(b * 3 + q))]] as const) beams.push(beam([u, h(q) - .55, q], [v, h(q) - .75, q + (dice(u + q) - .5) * .3], .3, .42)); z.put('Burnt joists', 'timber', all(beams), SEEN); }
  // the ramp to the ninth arm: a hip that whoever crosses the hall rolls over
  const qs = [foot, ...row(12, i => foot + (lip - foot) * (i + 1) / 12)], side = (e: number): Point[][] =>
    qs.map(q => { const y = road(q) + .02, up = y - h(q); return [[x + e * (half + .3 + up * 3.2), h(q) + .015, q], [x + e * half, y, q]]; });
  sheet(z, 'Ramp', 'ply', qs.map(q => [[x - half, road(q) + .02, q], [x + half, road(q) + .02, q]] as Point[]), -1, { rock: true });
  for (const e of [-1, 1]) sheet(z, 'Ramp', 'ply', side(e), e < 0 ? -1 : 1, { rock: true });
  { const c = side(-1)[12], d = side(1)[12], y = h(lip) - .02; z.put('Ramp, end', 'new', skin([[[c[0][0], y, lip], c[0]], [[c[1][0], y, lip], c[1]], [[d[1][0], y, lip], d[1]], [[d[0][0], y, lip], d[0]]], [0, 0, -1]),
        SEEN); }
  // THE ARM'S BED. Nobody has to be told what comes down here: its suckers have left their marks, two and two
  const prints = row(11, i => i).flatMap(i => [-1, 1].map((e): Stand => { const q = -99.6 - i * 2.1, n = i * 7 + e, p = on(x + e * (1.42 + (dice(n) - .5) * .3), q + (dice(n + 1) - .5) * .4, .025);
        return [p[0], p[1], p[2], 180, Math.round((1 - i * .008) * 100) / 100]; })), round = (n: number, r: number, up: number): Surface =>
    patch(row(n, j => { const v = -j / n * 2 * Math.PI; return [Math.cos(v) * r, up - Math.sin(v) * r * .068, Math.sin(v) * r] as V; }));
  z.repeat(prints, w => { w.put('Prints', 'loose-dark', round(12, .72, 0), FLAT); w.put('Prints, middles', 'spray-black', round(9, .42, .021), FLAT); }, ORIGIN);
}

// ---- UNDER THE STAGE -------------------------------------------------------------------------------------------------------------------
/** The cellar under the hall: whatever falls through the floor of a theatre comes down here. The skaters have laid it out with ply, as a bowl: banks on three sides, on the fourth one looks out over
 * the sea. */
const LOW = -7.6, PITS = { west: -10, east: 10.4, north: -101.6, south: -80.6 } as const;
function cellar(z: Zone): void {
  const { west: w, east: e, north: n, south: s } = PITS, rows = (high: number, k = 6) => { const bank = section(high, 4.6, 0, 42); return { bank, prof: row(k + 1, i => bank.at(bank.length * i / k)) }; },
    { bank, prof } = rows(3.6), low = section(1.1, 3, 0, 34), kerb = row(4, i => low.at(low.length * i / 3));
  z.ground('Cellar', 'ply-dark', C.lift(C.plot([w, 0, n], [e, 0, n], [e, 0, s], [w, 0, s]), LOW), [], { spacing: 9, rock: true });
  // (west and east under the two ends of the dance floor, north under the hall's far end; at the corners they meet along a line. In the south a low one: over it one looks out on the sea)
  const banks = (drop: number, out: number): readonly (readonly [columns: Point[][], look: V])[] =>
    [...[-1, 1].map(k => [prof.map(q => [[k < 0 ? w - q.x - out : e + q.x + out, LOW + q.y - drop, n - q.x], [k < 0 ? w - q.x - out : e + q.x + out, LOW + q.y - drop, s]] as Point[]), [-k, 1, 0]] as const),
      [prof.map(q => [[w - q.x, LOW + q.y - drop, n - q.x - out], [e + q.x, LOW + q.y - drop, n - q.x - out]] as Point[]), [0, 1, 1]],
      [kerb.map(q => [[w, LOW + q.y - drop, s + q.x + out], [e, LOW + q.y - drop, s + q.x + out]] as Point[]), [0, 1, -1]]];
  for (const [columns, look] of banks(0, 0)) z.put('Cellar', 'ply', skin(columns, look), { rock: true });
  z.put('Cellar, under', 'timber', all([flipped(patch([[w, LOW, s], [e, LOW, s], [e, LOW, n], [w, LOW, n]]), .3), ...banks(.2, .1).map(([columns, look]) => skin(columns, [-look[0], -look[1], -look[2]]))]), FLAT);
  z.put('Cellar, ends', 'new', all([...[-1, 1].map(k => skin(prof.map(o => [[(k < 0 ? w : e) + k * o.x, LOW + o.y - .22, s], [(k < 0 ? w : e) + k * o.x, LOW + o.y, s]] as Point[]), [0, 0, 1])),
        ...[-1, 1].map(k => skin(kerb.map(o => [[k < 0 ? w : e, LOW + o.y - .22, s + o.x], [k < 0 ? w : e, LOW + o.y, s + o.x]] as Point[]), [k, 0, 0]))]), SEEN);
  // (on top of them a fence of beams: nobody is to roll out into the sea under the floor)
  { const [west, east, north, south] = [w - prof[6].x, e + prof[6].x, n - prof[6].x, s + kerb[3].x], y = LOW + prof[6].y, ys = LOW + kerb[3].y,
      sides: readonly (readonly [a: V, b: V, look: V, rise: XY])[] = [[[west, y, s], [west, y, north], [1, 0, 0], [.15, .7]], [[east, y, s], [east, y, north], [-1, 0, 0], [.15, .7]],
        [[west, y, north], [east, y, north], [0, 0, 1], [.7, .7]], [[w, ys, south], [e, ys, south], [0, 0, -1], [.55, .55]]];
    const top = (p: V): V => [p[0], Math.min(p[1] + 1.5, h(p[2]) - .3), p[2]]; for (const [a, b, look] of sides) z.put('Cellar, fence, felt', 'timber', patch([a, b, top(b), top(a)], look), FELT);
    // (from outside there is nothing to hold on to either: whoever got his hands on such a lip hung there for good, under a fence)
    for (const [a, b, look] of sides.slice(0, 3)) { const o = (p: V, up: number): V => plus([p[0], p[1] + up, p[2]], look, -.3); z.put('Cellar, fence, felt', 'timber', patch([o(a, -.9), o(b, -.9), o(top(b), 0), o(top(a), 0)], [-look[0], 0, -look[2]]), FELT); }
    for (const [a, b] of [[w, west], [e, east]] as const) z.put('Cellar, fence, felt', 'timber', patch([[a, LOW, s], [b, y - .1, s], [b, y + .35, s], [a, ys + 1.5, s]], [0, 0, -1]), FELT);
    z.put('Cellar, fence', 'timber', all([...sides.map(([a, b, look, [i, k]]) => brick(plus(plus(a, look, -.15), [0, i, 0]), plus(plus(b, look, -.15), [0, k, 0]), .26, .2)),
          ...row(5, i => brick([C.lerp(w, e, i / 4), ys - .3, south + .2], [C.lerp(w, e, i / 4) + (dice(i) - .5) * .4, ys + .9 + dice(i), south + .2], .24))]), SEEN); }
  // the beams of the hall over it, and what holds it up
  z.put('Under the hall', 'timber', all([...[-81.4, -89.6].map(q => beam([-15.4, h(q) - .5, q], [15.4, h(q) - .5, q], .5, .6, false)),
        ...[-12, -3.4, 4.6, 13].map(x => beam([x, h(-80.4) - .95, -80.4], [x, h(-90.4) - .95, -90.4], .36, .5, false)),
        ...[[-15.6, -81], [-15.6, -101], [15.8, -81], [15.8, -100.6], [2.4, -103.4]].map(([x, q]) => beam([x, SEA - 1.4, q], [x, h(q) - .26, q], .7, .7, false))]), SEEN);
  // a piece of the floor hangs down into it: the way out
  const up = section(h(-104.8) + .05 - LOW, 6, 5, 21), foot = -104.9 + up.run, line = C.curve([[7.4, LOW - .04, foot + .6],
        ...row(12, (i): Point => { const q = up.at(up.length * i / 11); return [7.4, LOW + .02 + q.y, foot - q.x]; }), [7.4, h(-106) + .05, -106], [7.4, h(-106.8) - .03, -106.8]]);
  sheeted(z, 'Hanging floor', line, 3.3);
  // (its sides are banked as far as one could run one's head against it: so one gets on to it from anywhere)
  for (const k of [-1, 1]) { const edge = 7.4 + k * 1.64, ribs = row(5, i => up.at(up.length * i / 11)).map(q =>
        [[edge + k * C.clamp(q.y * 1.4, .4, k < 0 ? 9 : 1.3), LOW + .01, foot - q.x], [edge, LOW + .02 + q.y, foot - q.x]] as Point[]);
    z.put('Hanging floor, banks', 'ply', skin([...ribs, [[edge, LOW + .01, foot - 9], ribs[4][1]]], [k, 1, 0]), { rock: true }); }
  // (over the floor it says: dance till you drop)
  { let x = -9.7; const out: Surface[] = [], H = 1.9; for (const c of 'TOLD YA') { if (c === ' ') { x += .8; continue; } const x0 = x, tip = (dice(x * 3) - .5) * .14;
      out.push(letter(c, H, (u, v) => { const l = .95 + v + u * tip, q = bank.at(l), o = bank.at(l + .1), d = Math.hypot(o.x - q.x, o.y - q.y);
        return [x0 + u, LOW + q.y + .06 * (o.x - q.x) / d, n - q.x + .06 * (o.y - q.y) / d]; }, [0, .8, .6], .19)); x += NAME[c][0] * H + .36; } z.put('Told', 'spray-red', all(out), FLAT); }
  for (const [i, [x, q]] of ([[-7.4, -86.6], [-2.6, -83.4], [.4, -88.8], [6.2, -84.6], [8.6, -88.4], [-8.4, -91.4], [-3.4, -92.2]] as const).entries()) { const a = dice(i * 5) * 1.5, c = Math.cos(a) * .94,
      d = Math.sin(a) * .94; z.put('Lost squares', i % 3 === 1 ? 'spray-black' : 'loose-pale', patch(([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).slice(0,
        dice(i) < .3 ? 3 : 4).map(([u, v]): V => [x + u * c + v * d, LOW + .025, q - u * d + v * c])), FLAT); }
  z.wreck('Blowhole', { does: 'blows', up: 26, high: 9, aside: [-9, 1], beat: { every: 6, on: 1.4, late: 2 } },
      b => b.turned('Wet boards', 'kelp', [-5, -96.6], [[1.7, LOW + .03], [0, LOW + .03]], { sides: 10, solid: false }));
}

// ---- THE BALCONY -----------------------------------------------------------------------------------------------------------------------
//
// It ran round three sides of the hall, a storey up. The northern side is where the band sat, under the clam, and the skaters have hung a quarter from either half of it. The western gallery still stands; the
// eastern one has come down at its southern end: that is the way up.
const HIGH = 2.6, WALL = -109, BACK = -113.2, WEST = { x0: -20.6, x1: -16.2, from: -92 } as const, EAST = { x0: 17, x1: 20.8, foot: -91.2 } as const, BANDS = [[WEST.x0, -4.4], [10, EAST.x1]] as const;
function balcony(z: Zone): void {
  for (const [a, b] of [[WEST.x1, BANDS[0][1]], [BANDS[1][0], EAST.x0]] as const) { const lip = C.straight([a, HIGH, WALL], [b, HIGH, WALL], 3);
    P.ramp(z, 'Quarters', { paint: 'ply', bands: [[.3, 'new']] }, lip, { down: 'right', to: (_, p) => h(p[2] + 3.6) + .02, foot: 3.7, side: 'timber' }); }
  // (its front is left open: a board that rides up the quarter feels every upright face behind it)
  for (const [a, b] of BANDS) { const low = (x: number): number => a < 0 ? x < WEST.x1 - .01 ? HIGH - .5 : h(BACK) - .1 : x > EAST.x0 + .01 ? HIGH - .5 : h(BACK) - .1, mid = a < 0 ? WEST.x1 : EAST.x0;
    z.ground('Balcony', 'deck', C.lift(C.plot([a, 0, BACK], [b, 0, BACK], [b, 0, WALL], [a, 0, WALL]), HIGH), [], { spacing: 9 });
    for (const [x0, x1] of [[a, mid], [mid, b]] as const) z.put('Balcony, back', 'timber', patch([[x1, HIGH, BACK], [x0, HIGH, BACK], [x0, low((x0 + x1) / 2), BACK], [x1, low((x0 + x1) / 2), BACK]], [0, 0, -1]),
        { rock: true });
    for (const [x, way] of [[a, -1], [b, 1]] as const) { const y = low(x + (way < 0 ? .1 : -.1));
      z.put('Balcony, back', 'timber', patch([[x, HIGH, BACK], [x, HIGH, WALL], [x, Math.min(y, h(WALL) - .1), WALL], [x, y, BACK]].map((p, i) => i === 2 && y > HIGH - 1 ? [x, y, WALL] as V : p as unknown as V),
          [way, 0, 0]), { rock: true }); }
    z.put('Balcony, back', 'timber-dark', patch([[a, HIGH - .5, BACK], [mid, HIGH - .5, BACK], [mid, HIGH - .5, WALL], [a, HIGH - .5, WALL]].map(p => [a < 0 ? p[0] : p[0] === a ? mid : b, p[1], p[2]] as V),
          [0, -1, 0]), SEEN); }
  // the galleries
  P.strip(z, 'West gallery', 'deck', C.curve([[(WEST.x0 + WEST.x1) / 2, HIGH, WEST.from], [(WEST.x0 + WEST.x1) / 2, HIGH, WALL]]), WEST.x1 - WEST.x0, { thick: .4, side: 'timber' });
  const s = section(HIGH - h(EAST.foot) - .02, 7, 4, 25), ex = (EAST.x0 + EAST.x1) / 2; sheeted(z, 'East gallery',
      C.curve([[ex, h(EAST.foot + .6) - .03, EAST.foot + .6], ...row(12, (i): Point => { const q = s.at(s.length * i / 11); return [ex, h(EAST.foot) + .02 + q.y, EAST.foot - q.x]; }), [ex, HIGH + .02, -109.4]]),
      EAST.x1 - EAST.x0, .3);
  const posts: Surface[] = []; for (const q of [-93, -98.4, -103.6, -108.4]) for (const x of [WEST.x0 + .3, WEST.x1 - .3]) posts.push(beam([x, h(q) - .1, q], [x, HIGH - .3, q], .42, .42, false));
  for (const q of [-99.6, -104.6, -108.6]) for (const x of [EAST.x0 + .3, EAST.x1 - .3]) { const y = C.reach(C.curve([[ex, h(EAST.foot), EAST.foot], [ex, HIGH, EAST.foot - s.run]]), ex, q).y;
    posts.push(beam([x, h(q) - .1, q], [x + (dice(q) - .5) * .5, y - .3, q], .42, .42, false)); } z.put('Balcony posts', 'timber', all(posts), { rock: true });
  // what one grinds on: the banister of the western gallery, and the edge of the balcony's end
  const bar = C.curve([[WEST.x1 + .06, HIGH + .1, -91.9], [WEST.x1 + .06, HIGH + .62, -93.6], [WEST.x1 + .06, HIGH + .62, -103], [WEST.x1 + .06, HIGH + .1, -104.8]]);
  z.put('Banister', 'rail', all([tube(bar, .09, 5), ...row(4, i => { const q = -94 - i * 2.9; return brick([WEST.x1 + .06, HIGH - .1, q], [WEST.x1 + .06, HIGH + .6, q], .12); })]), FLAT);
  z.put('Banister, broken', 'timber', all([...row(5, i => { const q = -93.4 - i * 3.1; return brick([WEST.x0 + .1, HIGH - .1, q],
        [WEST.x0 + .1 + (dice(i) - .5) * .5, HIGH + 1.1 - .5 * dice(i + 4), q + (dice(i + 2) - .5) * .4], .22); }), beam([WEST.x0 + .1, HIGH + 1, -93.2], [WEST.x0 - .2, HIGH + .7, -100], .16, .2),
        beam([WEST.x0, HIGH + .9, -103], [WEST.x0 + .2, HIGH + .5, -107.4], .16, .2)]), SEEN); z.rail(bar, { bare: true, name: 'The banister' });
}
/** THE CIRCUIT. Out of the hall in the west, round the Twin, behind the clam, round the Skyway's mast on the brake, and in again in the east: what the skaters race on. Behind the clam a wall of ply
 * takes one round (its ends get lower and flatter: who runs into one rolls over it), and where the way crosses the arm's bed a hump throws one over whatever lies in it. */
function circuit(z: Zone): void {
  const bend = (name: string, { x, q, r }: { x: number; q: number; r: number }, from: number, to: number, high: number, [up, down]: XY, flat = .95): void => {
    const n = Math.round((to - from) / 360 * 2 * Math.PI * r / 1.25), line = C.curve(row(n + 1,
          (i): Point => { const a = C.lerp(from, to, i / n) * RAD, px = x + Math.cos(a) * r, pz = q + Math.sin(a) * r; return [px, h(pz) + .03 + high * C.ramp(i, -.4, up) * C.ramp(i, n + .4, n - down), pz]; })),
      tall = line.points.map((p, i) => p[1] - h(p[2]) > high * .98 ? i : -1).filter(i => i >= 0);
    quarter(z, name, line, 'right', p => h(p[2]), 8, flat, 2.2); // (with fewer rows whoever races round it falls at its end)
    for (const [a, b, o] of [[0, tall[0], SEEN], [tall[0], tall[tall.length - 1], { rock: true }], [tall[tall.length - 1], n, SEEN]] as const) z.face(`${name}, behind`, 'new', C.between(line, a, b),
        (_, p) => h(p[2]) - .4, 'left', o); z.coping(C.between(line, tall[0], tall[tall.length - 1]), 'right');
    z.put(`${name}, props`, 'new', all(tall.filter((_, i) => i % 3 === 1).map(i => { const p = line.points[i], u = unit([p[0] - x, 0, p[2] - q]), o = plus(p, u, 1.5);
          return beam([p[0] + u[0] * .1, p[1] - .3, p[2] + u[2] * .1], [o[0], h(o[2]) - .1, o[2]], .16, .16, false); })), SEEN);
  };
  bend('Round the back', ROUND, 251, 306, 2.6, [4, 5], 1.3);
  // (and round the Skyway's mast another, so that nobody has to brake there: it ends before the rotten walk's way in. Over it three boards say which way it goes)
  bend('Round the mast', COURT, 268, 410, 2.8, [5, 5]);
  for (const a of [313, 339, 365]) { const c = Math.cos(a * RAD), n = Math.sin(a * RAD), r = COURT.r + .3, m: V = [COURT.x + c * r, 0, COURT.q + n * r], y = h(m[2]) + 3.2, tip = (dice(a) - .5) * .16, at = (u: number, v: number, o = 0): V => [m[0] - n * u - c * o, y + v + u * tip, m[2] + c * u - n * o],
      face = [at(-1.15, 0), at(1.15, 0), at(1.15, 1.3), at(-1.15, 1.3)]; z.put('Which way', 'sheet', patch(face, [-c, 0, -n]), SEEN); z.put('Which way, backs', 'new', patch([...face].reverse(), [c, 0, n]), SEEN);
    z.put('Which way, red', 'spray-red', all([patch([at(-.5, .2, .03), at(.0, .2, .03), at(.62, .65, .03), at(.12, .65, .03)], [-c, 0, -n]), patch([at(.12, .65, .03), at(.62, .65, .03), at(.0, 1.1, .03), at(-.5, 1.1, .03)], [-c, 0, -n])]), FLAT);
    z.put('Which way, backs', 'new', brick(at(0, -1, -.12), at(0, 1.2, -.12), .16), SEEN); }
  { const r = COURT.r + .05, H = 1.7, a0 = 361 * RAD, out: Surface[] = []; let u0 = 0; for (const c of 'DIY') { const u1 = u0, turn = a0 - (u0 + .6) / r, tip = (dice(u0 + 3) - .5) * .14;
      out.push(letter(c, H, (u, v) => { const a = a0 - (u1 + u) / r; return [COURT.x + Math.cos(a) * r, h(COURT.q + Math.sin(a) * r) + .55 + v + u * tip, COURT.q + Math.sin(a) * r]; }, [Math.cos(turn), 0, Math.sin(turn)], .2)); u0 += NAME[c][0] * H + .4; }
    z.put('What they call it', 'spray-red', all(out), FLAT); }
  // THE HUMP: a kicker, open behind. (A hump with a back to it would not do: a board at speed keeps to that.) Who comes the other way has three metres beside it
  const { from, lip, z0, z1, high } = HUMP, n = 7, R = ((lip - from) ** 2 + high ** 2) / 2 / high, rise = (x: number): number => R - Math.sqrt(R * R - (x - from) ** 2), xs = row(n + 1, i => C.lerp(from, lip, i / n)),
    at = (x: number, q: number, up = 0): Point => [x, h(q) + .015 + rise(x) - up, q];
  z.put('Hump', 'ply', skin(xs.map(x => [at(x, z0), at(x, z1)]), [0, 1, 0]), { rock: true });
  for (const [q, way] of [[z0, 1], [z1, -1]] as const) z.put('Hump, sides', 'new', skin(xs.map(x => [at(x, q), [x, h(q) - .05, q] as Point]), [0, 0, way]), SEEN);
  z.put('Hump, sides', 'new', skin([z0, z1].map(q => [at(lip, q), [lip, h(q) - .05, q] as Point]), [1, 0, 0]), SEEN);
  z.block('Hump, inside', { top: 'ply', side: 'ply' }, C.curve([at(-5.6, z0 - .5, .35), at(lip - .2, z0 - .5, .4), at(lip - .2, z1 + .5, .4), at(-5.6, z1 + .5, .35)], true), (_, p) => h(p[2]) - .1, FELT);
}
const HUMP = { from: -9.4, lip: -3.5, z0: -114.9, z1: -118.7, high: 2.25 } as const;
/** The wall behind the clam: round this place, so far out. */
const ROUND = { x: 16.4, q: -102, r: 18.8 } as const, COURT = { x: 29.6, q: -104, r: 13.4 } as const;

// ---- THE HALL ------------------------------------------------------------------------------------------------------------------------------
//
// It was the finest dance hall on the coast. What burns has burnt: of its roof the ribs are left, like a whale's. What does not burn is still there: the arch over the stage, in cream and green, with
// its name on it (its crown is gone: something has come down through the middle of all of it, again and again), and at the far end half of the clam the band sat in.
const AXIS = .4, FRONT = -79.4;
/** A place on the arch: so many degrees round (0 is its eastern foot, 180 its western), so far from its middle (1 is its outer edge), so far in front of its face. */
const onArch = (deg: number, r: number, out = 0): Point => [AXIS + Math.cos(deg * RAD) * 24.4 * r, h(FRONT) - .1 + Math.sin(deg * RAD) * 25 * r, FRONT + out];
/** Letters as the pier had them, cut from boards: each by its strokes, in a cell one high. An L of them has lost its foot. */
const NAME: Readonly<Record<string, readonly [wide: number, ...(readonly XY[])[]]>> = {
  B: [.62, [[0, 0], [0, 1], [.36, 1], [.55, .88], [.55, .64], [.36, .53], [0, .53]], [[.36, .53], [.62, .38], [.62, .16], [.42, 0], [0, 0]]], A: [.72, [[0, 0], [.36, 1], [.72, 0]], [[.15, .34], [.57, .34]]],
    L: [.52, [[0, 1], [0, 0], [.52, 0]]], I: [.2, [[.1, 1], [.1, 0]]],
  R: [.62, [[0, 0], [0, 1], [.4, 1], [.6, .85], [.6, .62], [.4, .47], [0, .47]], [[.3, .47], [.62, 0]]],
    O: [.74, [[.37, 1], [.12, .9], [0, .66], [0, .34], [.12, .1], [.37, 0], [.62, .1], [.74, .34], [.74, .66], [.62, .9], [.37, 1]]], M: [.86, [[0, 0], [.06, 1], [.43, .3], [.8, 1], [.86, 0]]],
  D: [.62, [[0, 0], [0, 1], [.36, 1], [.62, .74], [.62, .26], [.36, 0], [0, 0]]], Y: [.68, [[0, 1], [.34, .5], [.68, 1]], [[.34, .5], [.34, 0]]],
  S: [.6, [[.58, .82], [.42, 1], [.18, 1], [.03, .84], [.04, .64], [.18, .54], [.44, .46], [.58, .34], [.57, .14], [.42, 0], [.16, 0], [0, .16]]], T: [.66, [[0, 1], [.66, 1]], [[.33, 1], [.33, 0]]],
    P: [.6, [[0, 0], [0, 1], [.4, 1], [.6, .85], [.6, .6], [.4, .45], [0, .45]]],
};
/** One of them, its strokes `W` broad, as flat bands that lie on something: `at` gives the place of [across, up] in it. */
function letter(c: string, high: number, at: (u: number, v: number) => V, n: V, W = .17): Surface {
  const [, ...strokes] = NAME[c], out: Surface[] = []; for (const line of strokes) for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], g = W / 2, e0 = i > 1 ? g * .42 : g * .9, e1 = i < line.length - 1 ? g * .42 : g * .9;
    out.push(patch([[a[0] - d[0] * e0 + d[1] * g, a[1] - d[1] * e0 - d[0] * g], [b[0] + d[0] * e1 + d[1] * g, b[1] + d[1] * e1 - d[0] * g], [b[0] + d[0] * e1 - d[1] * g, b[1] + d[1] * e1 + d[0] * g],
          [a[0] - d[0] * e0 - d[1] * g, a[1] - d[1] * e0 + d[0] * g]].map(([u, v]) => at(u * high, v * high)), n)); }
  return all(out);
}
function arch(z: Zone): void {
  // THE ARCH, in three steps: a cream moulding outside, a broad green band, a cream moulding inside, each ending where it broke
  for (const [foot, crown, seed] of [[180, 114, 3], [0, 68, 8]] as const) {
    const way = Math.sign(crown - foot), steps = [[1, .955, .5, 'ninth-pale', 0], [.955, .8, 0, 'timber', 3.4], [.8, .748, .26, 'ninth-pale', -2.6]] as const,
      angles = (more: number): number[] => row(12, i => foot + (crown + way * more - foot) * i / 11);
    steps.forEach(([r1, r0, out, paint, more], k) => {
      const list = angles(more), jag = (i: number, r: number): number => i === 11 ? (dice(seed + k * 5 + r * 40) - .5) * 4.4 : 0, at = (i: number, r: number, o: number): Point => onArch(list[i] + jag(i, r), r, o),
        rs = [r1, C.lerp(r1, r0, .5), r0], middle: V = [AXIS, h(FRONT), FRONT], strip = (r: number, o: number): Point[][] => list.map((_, i) => [at(i, r, out), at(i, r, o)]);
      z.put('Arch', paint, skin(list.map((_, i) => rs.map(r => at(i, r, out))), [0, 0, 1]), { rock: true });
      if (k !== 1) for (const [r, away] of [[r1, 1], [r0, -1]] as const) { const o = r === 1 || r < .75 ? -1.5 : 0, s = skin(strip(r, o), [0, 0, 1], middle);
        z.put('Arch', paint, away > 0 ? s : flipped(s), { rock: true }); }
      else for (const [r, away] of [[r1, 1], [r0, -1]] as const) { const q = skin([9, 10, 11].map(i => [at(i, r, out), at(i, r, -1.5)]), [0, 0, 1], middle); z.put('Arch', paint, away > 0 ? q : flipped(q), SEEN); }
      z.put('Arch ends', 'lath', skin([rs.map(r => at(11, r, out)), rs.map(r => at(11, r, -1.5))], [-way * Math.sin(crown * RAD), .3, 0]), SEEN); // (its broken end: bare laths, and the bars it was cast round)
    });
    const list = angles(0); z.put('Arch back', 'timber', skin(list.map((a, i) => [1, .748].map(r => onArch(i === 11 ? a + way * .4 : a, r, -1.5))), [0, 0, -1]), { rock: true });
    z.put('Arch back', 'timber', skin([.2, 2.4, 4.6].map(k => [.95, .805].map(r => onArch(crown + way * k, r, -1.5))), [0, 0, -1]), SEEN);
    const bars: Surface[] = []; for (let i = 0; i < 6; i += i % 3 ? 2 : 1) { const r = .78 + .2 * i / 5, a = crown + way * ((i > 0 && i < 5 ? 2.8 : 0) - 1), l = 3 + 6 * dice(seed * 7 + i), o = -.2 - .9 * dice(i + seed),
        bent = (.02 + .05 * dice(i * 3 + seed)) * (i % 2 ? 1 : -1); bars.push(pipe(row(4, k => onArch(a + way * l * k / 3, r * (1 - bent * (k / 3) ** 2), o)), t => .1 - .06 * t, 3)); }
    z.put('Arch bars', 'rust', all(bars), FLAT);
    // it stands on two steps
    const x0 = AXIS + Math.cos(foot * RAD) * 24.9, x1 = AXIS + Math.cos(foot * RAD) * 17.7, y = h(FRONT);
    for (const [w, up] of [[.5, .62], [0, 1.24]] as const) { const [a, b] = [Math.min(x0, x1) - w, Math.max(x0, x1) + w];
      z.block('Arch foot', { top: 'ninth-pale', side: up > 1 ? 'loose-green' : 'ninth-pale' }, C.lift(C.plot([a, 0, FRONT - 1.8 - w], [b, 0, FRONT - 1.8 - w], [b, 0, FRONT + .9 + w], [a, 0, FRONT + .9 + w]), y + up),
          y - 1.2, { rock: true }); }
  }
  // ITS NAME. It said BALLROOM; an L has dropped its foot, and the skaters like it better so
  const green: Surface[] = []; for (const [c, a] of [['B', 169.5], ['A', 153.5], ['I', 138.4], ['L', 124.4], ['R', 57.6], ['O', 42.4], ['O', 26.4], ['M', 10]] as const) { const lean = (a - 90) * RAD,
      p = onArch(a, .8775, .07), H = 3.05, w = NAME[c][0] * H, cs = Math.cos(lean), sn = Math.sin(lean);
    green.push(letter(c, H, (u, v) => { const [x, y] = [u - w / 2, v - H / 2]; return [p[0] + x * cs - y * sn, p[1] + x * sn + y * cs, p[2]]; }, [0, 0, 1])); } z.put('Its name', 'sheet', all(green), FLAT);
  { const p: Point = [-19.6, h(-83) + .04, -83.4]; z.put('The foot of an L', 'sheet', beam([p[0] - .5, p[1] + .06, p[2] + .4], [p[0] + .5, p[1] + .5, p[2] - .5], .52, .12), SEEN); }
  // bulbs round it, where they have not been thrown at; and what is left of the curtain
  const bulb = (of: Zone, paint: string): void => of.put('Arch bulbs', paint, disc([0, 0, 0], [0, 0, 1], .2, .2, 6), FLAT), spots: Stand[] = [], dead: Stand[] = [];
  for (const [foot, crown] of [[180, 114], [0, 68]] as const) for (let i = 1; i < 23; i++) { const a = foot + (crown - foot) * i / 24, p = onArch(a, .774, .27);
    (dice(i * 3 + foot) < .62 ? spots : dead).push([p[0], p[1], p[2]]); }
  z.repeat(spots, w => bulb(w, 'bulb'), [0, 0, 0]); z.repeat(dead, w => bulb(w, 'bulb-dead'), [0, 0, 0]);
  const rag = (x0: number, y0: number, x1: number, y1: number, q: number, longs: readonly number[]): void => { z.put('Curtain rods', 'iron', beam([x0, y0, q], [x1, y1, q], .14, .14), SEEN);
    longs.forEach((l, i) => { if (!l) return; const n = longs.length, a = C.lerp(x0, x1, (i + .02) / n), b = C.lerp(x0, x1, (i + .98) / n), y = C.lerp(y0, y1, (i + .5) / n), f = dice(i * 2.7 + l);
        z.quad('Curtain', 'cloth-green', [[a + .06, y - l * (.84 + .16 * f), q], [b - .06 - .2 * f, y - l, q], [b, C.lerp(y0, y1, (i + .98) / n), q], [a, C.lerp(y0, y1, (i + .02) / n), q]]); }); };
  rag(-18.2, 13.6, -9.6, 12.4, -81.2, [11.6, 12, 10.4, 11.2, 8.2, 9.4, 5.6]); rag(18.8, 12.8, 13.2, 11.4, -81.2, [11, 10.2, 7.4, 8.6]);
}
/** WHAT IS MISSING OF THE ARCH lies in the west, where the ninth arm threw it the first time it came down: its crown, with the shell in the middle, broken in two over the joists. One rolls over it. */
function crown(z: Zone): void {
  const mid: XY = [-36.2, -101.6], yaw = 14 * RAD, high = .62, at = (deg: number, r: number, up = 0): Point =>
    { const a = deg * RAD, u = Math.sin(a) * r * 24.4, v = Math.cos(a) * r * 24.4 - 21.3, x = mid[0] + v * Math.cos(yaw) - u * Math.sin(yaw), q = mid[1] + v * Math.sin(yaw) + u * Math.cos(yaw);
    return [x, h(q) + .02 + up, q]; };
  const lie = (deg: number): number => high * Math.max(0, 1 - Math.abs(deg) / 16), jag = (deg: number, r: number): number => Math.abs(deg) > 15 ? deg + (dice(r * 31 + deg) - .5) * 3.4 : deg, cols = [-17, -9, 0, 9, 17];
  for (const [paint, rows] of [['ninth-pale', [[1.034, 0], [1, 1], [.955, 1]]], ['timber', [[.955, 1], [.8, 1]]], ['ninth-pale', [[.8, 1], [.748, 1], [.714, 0]]]] as const) z.put('The crown', paint,
      skin(cols.map(c => rows.map(([r, k]) => at(jag(c, r), r, lie(jag(c, r)) * k))), [0, 1, 0]), { rock: true });
  // (the shell: six flutes, three on either half)
  const fan = (deg: number, long: number): Point => { const a = deg * RAD, r = .815 + Math.cos(a) * long / 24.4, d = Math.atan2(Math.sin(a) * long, 21.3) / RAD; return at(d, r, lie(d) + .03); };
  for (const i of row(6, k => k)) { const a = -78 + 26 * i; z.put('The shell', i % 2 ? 'loose-pale' : 'loose-green', patch([fan(a, .5), fan(a, 2.9), fan(a + 13, 3.3), fan(a + 26, 2.9), fan(a + 26, .5)]), FLAT); }
}
/** THE RIBS: arches of glued planks, black, gone silver on the weather side, each as much of it as is left. */
const RIBS: readonly (readonly [q: number, west: number, east: number])[] = [[-90.4, .66, .95], [-95.4, 1, .42], [-100.4, .9, 1], [-105.4, .97, .3], [-115, 0, .8]];
const onRib = (e: number, q: number, deg: number, out = 0): Point => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [AXIS + e * (21.7 * (1 - (1 - c) * .98) + out * c), h(q) - .3 + 23 * s + out * s, q];
  };
function ribs(z: Zone): void {
  for (const [q, ...own] of RIBS) for (const [k, e] of [[0, -1], [1, 1]] as const) { if (!own[k]) continue;
    const n = 6, top = 65 * own[k], seed = q + k * 9, ring = (i: number, sharp = 0): Point[] =>
      { const t = i / n * own[k], a = top * i / n, d = C.lerp(.78, .26, t) * (1 - sharp), w = C.lerp(.46, .2, t) * (1 - sharp), lean = own[k] < .7 ? t * 1.2 * (dice(seed) - .5) : 0;
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const p = onRib(e, q, a, u * d); return [p[0], p[1], p[2] + v * w + lean]; }); };
    const rings = [...row(n + 1, i => ring(i)), ring(n + .5 + dice(seed) * .5, .55), ring(n + .9 + dice(seed + 1) * .7, .96)];
    { const o = surface(); for (const r of rings) for (const p of r) { const c = [0, 1, 2].map(k => (r[0][k] + r[1][k] + r[2][k] + r[3][k]) / 4) as unknown as V; o.positions.push(...p);
        o.normals.push(...unit(minus(p, c))); o.uvs.push(0, 0); } for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4;
        o.indices.push(a, b, b + 4, a, b + 4, a + 4); } z.put('Ribs', 'timber', faced(o), { rock: true }); }
  }
  z.repeat(RIBS.flatMap(([q, w]) => (w ? [-1, 1] : [1]).map((e): Stand => { const p = onRib(e, q, 0); return [p[0], p[1], q]; })), w => w.put('Rib shoes', 'iron', beam([0, 0, 0], [0, 1.5, 0], 1.3, 2.1), SEEN), ORIGIN);
  // battens that still hold from rib to rib, and one that no longer does
  const bars: Surface[] = []; for (const [e, a, i, j, sag] of [[-1, 15, 0, 3, 0], [-1, 31, 1, 3, 0], [-1, 47, 1, 2, 0], [1, 15, 0, 2, 0], [1, 33, 0, 0, 2.6], [1, 40, 2, 2, -2.2], [-1, 23, 3, 3, -3.4]] as const) {
    const [p, q] = [onRib(e, RIBS[i][0] + 1.2, a, .5), onRib(e, RIBS[j][0] - 1.2 - (i === j ? 2 : 0), a, .5)]; bars.push(beam(p, [q[0] + e * Math.abs(sag) * .2, q[1] - Math.abs(sag), q[2]], .3, .36)); }
  z.put('Battens', 'timber', all(bars), SEEN);
}
/** A place on the clam: `e` the side of it, so many degrees up from its hinge's level, so far out (1 is its rim). */
const CLAM = { x: ROAD.x, y: HIGH - .3, q: BACK - .1 } as const;
const onClam = (e: number, deg: number, r: number, back = 0): Point => { const f = Math.abs(Math.sin((deg - 6) * RAD * 180 / 19));
  return [CLAM.x + e * 18.6 * r * Math.cos(deg * RAD), CLAM.y + 17.6 * r * Math.sin(deg * RAD), CLAM.q + 2.7 * r * r - (.85 * f + .1) * r - back]; };
function clam(z: Zone): void {
  const STEP = 20.5, low = (deg: number, e: number): number => Math.max(.1, (e < 0 ? 6.5 : 7.7) / (18.6 * Math.max(.06, Math.cos(deg * RAD))));
  for (const [e, flutes] of [[-1, [1, 1, 1]], [1, [.98, .72]]] as const) flutes.forEach((most, i) => {
    const cols = 6, whole = most > .97, tops = row(cols + 1, c => most * (whole ? 1 + .045 * Math.sin(c / cols * Math.PI) : 1 - .16 * dice(i * 9 + c + e) + (c % 2 ? .07 : 0))),
      at = (c: number, t: number, back = 0): Point => { const a = STEP * (i + c / cols), lo = Math.min(low(a, e), tops[c] - .02); return onClam(e, a, C.lerp(lo, tops[c], t), back); };
    z.put(`Clam ${i % 2}`, i % 2 ? 'loose-green' : 'loose-pale', skin(row(cols + 1, c => row(5, k => at(c, k / 4))), [0, 0, 1]), { rock: true });
    z.put('Clam back', 'lath', skin(row(cols + 1, c => [0, 1].map(t => at(c, t, .42))), [0, 0, -1]), SEEN);
    z.put('Clam rim', whole ? 'sheet' : 'lath', skin(row(cols + 1, c => [at(c, 1), at(c, 1, .42)]), [0, 1, 0]), SEEN);
    z.put('Clam rim', 'lath', all([skin(row(cols + 1, c => [at(c, 0), at(c, 0, .42)]), [-e, -.4, 0]), ...(i === flutes.length - 1 ? [skin([0, .5, 1].map(t => [at(cols, t), at(cols, t, .42)]), [-e, 1, 0])] : [])]), SEEN);
    // (holes in it: its laths, and the dark)
    for (const [t, c, w] of whole ? [[.34 + .3 * dice(i + 5), 2, 2.1], [.8 - .2 * dice(i), 4, 1.5]] as const : [[.5, 3, 1.4]] as const) { const p = at(c, t), q = at(c, t + .1), r = at(c + 1, t),
        u = unit(minus(q, p)), v = unit(minus(r, p)), n0 = unit(cross(u, v)), n: V = n0[2] < 0 ? [-n0[0], -n0[1], -n0[2]] : n0, m = plus(p, n, .16),
        rag2 = row(9, k => { const a = k / 9 * 6.2832, l = w * (.62 + .5 * dice(k * 3 + i + c)); return plus(plus(m, u, Math.cos(a) * l * .8), v, Math.sin(a) * l * .55); });
      z.put('Holes', 'spray-black', patch(rag2, n), FLAT); z.put('Laths', 'loose-dark', all(row(3,
          k => { const o = plus(plus(m, n, .03), u, (k - 1) * w * .4), l = w * (k === 1 ? .52 : .4), g = .09;
          return patch([plus(plus(o, v, -l * (.6 + .5 * dice(k + i))), u, -g), plus(plus(o, v, l), u, -g + .05), plus(plus(o, v, l), u, g + .05), plus(plus(o, v, -l * (.6 + .5 * dice(k + i))), u, g)], n); })), FLAT); }
  });
  // its bones, where the plaster has come off
  const bones: Surface[] = []; for (const [e, i, r] of [[1, 1, 1], [1, 2, 1.02]] as const) { const a = STEP * i * .98, lo = low(a, e); if (lo > r - .1) continue;
    bones.push(tube(C.curve(row(4, k => onClam(e, a, C.lerp(lo, r, k / 3), .3))), t => .34 - .2 * t, 3)); }
  for (const r of [.62, .86]) bones.push(tube(C.curve(row(6, k => onClam(1, 22 + 36 * k / 5, r - .05 * dice(k), .3))), .12, 3)); z.put('Clam bones', 'timber', all(bones), SEEN);
  // its other side was only ever black: the skaters have given it a face, for whoever comes home from the ship
  { const at = (x: number, y: number): V => { const dx = (CLAM.x - x) / 18.6, dy = (y - CLAM.y) / 17.6; return onClam(-1, Math.atan2(dy, dx) / RAD, Math.hypot(dx, dy), .62); },
      stroke = (a: XY, b: XY, w = .24): Surface => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: XY = [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w];
      return patch([at(a[0] + n[0], a[1] + n[1]), at(b[0] + n[0], b[1] + n[1]), at(b[0] - n[0], b[1] - n[1]), at(a[0] - n[0], a[1] - n[1])], [0, 0, -1]); };
    const [cx, cy] = [-8.5, 9], grin = row(8, (i): XY => { const a = (200 + 20 * i) * RAD; return [cx + Math.cos(a) * 4, cy - .2 + Math.sin(a) * 3.4]; }), eyes = [[-2, 1.9, 1.1], [2.1, 1.5, .95]] as const;
    z.put('The clam has a face', 'spray-white', all([...grin.slice(1).map((b, i) => stroke(grin[i], b)),
          ...[1, 2, 3, 4, 5, 6].map(i => stroke([grin[i][0], grin[i][1] - .5], [grin[i][0] + (dice(i) - .5) * .4, grin[i][1] + .75], .17)),
          ...eyes.flatMap(([x, y, r]) => [stroke([cx + x - r, cy + y - r], [cx + x + r, cy + y + r]), stroke([cx + x - r, cy + y + r], [cx + x + r, cy + y - r])])]), FLAT); }
}

// ---- THE NINTH ARM -------------------------------------------------------------------------------------------------------------------------
//
// The kraken has eight. From the shore one counts nine, and the ninth moves: it stands out of the sea behind the hall, trembles, and comes down through the middle of it, every fifteen seconds since
// 1958. From the ship one sees what it is: steel plates over a boom, a hinge as big as a house, two rams, a road of planks on its back that the skaters have nailed there.
//
// It is drawn as it lies: from its root on the ship southwards to the pit, where its tip has made itself a bed.
interface Ring { at: V; wide: number; high: number }
/** The ways at each ring of a limb: along it, to its side, and out of its back. */
const frames = (list: readonly Ring[]): { d: V; s: V; u: V }[] => list.map((_, i) => { const d = unit(minus(list[Math.min(list.length - 1, i + 1)].at, list[Math.max(0, i - 1)].at)), s = unit(cross(d, [0, 1, 0]));
    return { d, s, u: cross(s, d) }; });
const about = ({ at, wide, high }: Ring, { s, u }: { s: V; u: V }, t: number, more = 1): Point => plus(plus(at, s, Math.cos(t) * wide * more), u, Math.sin(t) * high * more) as Point;
const STEM = [-139.2, -136.4, -132.6, -128.6, -124.8, -121, -117.2, -113.4, -109.6, -105.8, -102, -98.2] as const;
const ARM: readonly Ring[] = (() => {
  const { x, end } = ROAD, HALF: readonly XY[] = [[-136.4, 1.9], [-130, 1.5], [-126, 1.15], [-122, .86], [-118, 1], [-112, 1.15], [-104, 1.18], [-98, 1.03]],
    WIDE: readonly XY[] = [[-136.4, 4.2], [-130, 3.8], [-122, 3.4], [-112, 3.16], [-104, 3.04], [-98, 2.95]];
  const stem = STEM.map((q): Ring => { const k = Math.max(q, end), d = told(HALF, k), butt = q < end; return { at: [x, road(k) - .14 - d, q], wide: told(WIDE, k) * (butt ? .72 : 1), high: d * (butt ? .6 : 1) }; });
  return [...stem, ...([[1.6, -2.35, -95.5, 2.66, 1.5], [-.3, -2.75, -94, 2.4, 1.62], [-2.9, -2.6, -93.7, 2.12, 1.62], [-5.1, -2.5, -95.1, 1.82, 1.5], [-6.1, -2.4, -97.6, 1.55, 1.35], [-5.4, -2.3, -100.1, 1.3, 1.15],
        [-3.6, -2.3, -101.1, 1.05, .95], [-2, -2.4, -99.9, .85, .8], [-2, -2.5, -98.2, .65, .6], [-3.2, -2.6, -97.4, .46, .44], [-4.2, -2.7, -98.3, .2, .2]] as const).map(([a, b, c, w, k]): Ring =>
        ({ at: [a, b, c], wide: w, high: k }))];
})();
function ninth(z: Zone): void {
  const { x, half, lip, end } = ROAD, way = frames(ARM), N = 12, S = STEM.length, top = (q: number, a: number, up = 0): Point => [x + a, road(q) + .04 + up, q];
  // WHAT IS FELT OF IT: a box under the road down to the deck, and its tip. Ahead of it comes its wind: two unseen sheets (nothing of them stands upright: one is not to be shut in), a quarter of a second before it, that come down aslant, the western one towards the west
  // and the other to the east: so whoever stands in its bed is swept out to the side, instead of lying in it until it is lifted. (What moves must have something that is drawn: a chip of steel, inside)
  const slam = { every: 15, on: 9, late: 7.2 } as const, AHEAD = .28, chip = (w: Zone, q: number): void => w.put('Arm, chip', 'track', patch([[x, road(q) - 1, q], [x + .05, road(q) - 1, q], [x, road(q) - 1, q - .05]]), FLAT);
  for (const e of [-1, 1]) z.wreck(`The ninth arm, its wind ${e < 0 ? 'west' : 'east'}`, { does: 'slams', pivot: [x, road(end), end], from: { turn: -86, move: [-9 * e, 0, 0] }, beat: { every: slam.every, on: slam.on + AHEAD, late: slam.late - AHEAD }, warn: 1.2, fall: 1.3, lift: 3 }, w => {
    chip(w, -112); w.put('Wind, felt', 'ninth', patch([[x, h(-104.6) + 2, -104.6], [x + e * 3.2, h(-104.6) + 2, -104.6], [x + e * 3.2, h(-122) + 2, -122.2], [x, h(-122) + 2, -122.2]], [0, -1, 0]), { visible: false, shadow: false });
  });
  z.wreck('The ninth arm, its weight', { does: 'slams', pivot: [x, road(end), end], from: { turn: -86 }, beat: slam, warn: 1.2, fall: 1.3, lift: 3 }, w => {
    const felt = (g: Ring, i: number): Point[] => { const { s, u } = way[i], c = (a: number, b: number): Point => plus(plus(g.at, s, a * g.wide), u, b * g.high) as Point, low = i < S ? -1.3 : -.96; return [c(-.97, .82), c(-.97, low), c(.97, low), c(.97, .82)]; };
    w.put('Arm, felt', 'ninth', faced(net(ARM.slice(1).map((g, i) => [...felt(g, i + 1), felt(g, i + 1)[0]]), 1, (c, r) => [c, r])), { visible: false, shadow: false });
    chip(w, -133);
  });
  // IT SAYS WHEN. A signal of the railway's stands by the ramp: its board is up and its lamp green while there is time to ride up; it drops, with a clank one feels, two and a half seconds before the arm is lifted
  signal(z, slam);
  z.wreck('The ninth arm', { does: 'slams', pivot: [x, road(end), end], from: { turn: -86 }, beat: slam, warn: 1.2, fall: 1.3, lift: 3 }, w => {
    // its hide: plates that lie over one another like a lobster's, each with a line of its own; round its tip they are too many to count
    ARM.slice(0, S - 1).forEach((_, i) => { const lap = i ? 1.045 : 1; w.put(`Hide ${i % 2}`, 'ninth',
          faced(net([row(N + 1, k => about(ARM[i], way[i], k / N * 2 * Math.PI, lap)), row(N + 1, k => about(ARM[i + 1], way[i + 1], k / N * 2 * Math.PI, .985))], 1, (c, r) => [c * 3, r])), SEEN); });
    w.put(`Hide ${(S - 1) % 2}`, 'ninth', faced(net(ARM.slice(S - 1).map((g, i) => row(N - 1, k => about(g, way[S - 1 + i], k / (N - 2) * 2 * Math.PI, i ? 1 : 1.045))), 1, (c, r) => [c * 3, r])), SEEN);
    // its suckers, two and two, on the side it shows the shore: enamelled plates with a hole in the middle. They get smaller round the curl
    const cups: Surface[] = [], holes: Surface[] = [], at = [0]; for (let i = 1; i < ARM.length; i++) at.push(at[i - 1] + Math.hypot(...minus(ARM[i].at, ARM[i - 1].at)));
    for (let s = 5.2; s < at[at.length - 1] - .6;) {
      let k = 1; while (k < at.length - 1 && at[k] < s) k++; const f = (s - at[k - 1]) / (at[k] - at[k - 1]), mix = (a: V, b: V): V => [C.lerp(a[0], b[0], f), C.lerp(a[1], b[1], f), C.lerp(a[2], b[2], f)],
        r: Ring = { at: mix(ARM[k - 1].at, ARM[k].at), wide: C.lerp(ARM[k - 1].wide, ARM[k].wide, f), high: C.lerp(ARM[k - 1].high, ARM[k].high, f) },
        own = { s: unit(mix(way[k - 1].s, way[k].s)), u: unit(mix(way[k - 1].u, way[k].u)) };
      const big = r.wide * .4, n = r.wide > 1 ? 6 : 5; for (const e of [-1, 1]) { const t = -Math.PI / 2 + e * .52,
          m = unit(plus(plus([0, 0, 0], own.s, Math.cos(t) / r.wide), own.u, Math.sin(t) / r.high)), p = about(r, own, t, .97); cups.push(cup(p, m, big, .1 + big * .12, n));
        holes.push(disc(plus(p, m, .1 + big * .12), m, big * .44, .03, Math.min(6, n - 1), false)); }
      s += Math.max(.66, r.wide * .88);
    }
    w.put('Suckers', 'ninth-pale', all(cups), SEEN); w.put('Sucker holes', 'spray-black', all(holes), FLAT);
    // THE MACHINE ON ITS BACK. A road of planks between two kerbs of steel, yellow bars along them to grind on
    const qs = row(20, i => C.lerp(lip + .3, end + .1, i / 19)), bars: Surface[] = [];
    w.put('Arm road', 'ply', net(qs.map(q => [top(q, -half), top(q, half)]), -1, (c, r) => [c * 2.4, r * 5.6]));
    for (const e of [-1, 1]) {
      const kerb = (a: number, up: number): Point[] => qs.map(q => top(q, e * a, up)); w.put('Kerbs', 'ninth',
          net(qs.map((_, i) => [kerb(half - .32, .02)[i], kerb(half - .26, .15)[i], kerb(half + .1, .15)[i], kerb(half + .16, -.55)[i]]), e < 0 ? 1 : -1, (c, r) => [c, r]), SEEN);
      const line = C.curve(kerb(half - .08, .34)); bars.push(pipe(C.thinned(line, .02).points, .11, 3)); for (let i = 1; i < 19; i += 3) bars.push(brick(kerb(half - .08, .1)[i], kerb(half - .08, .34)[i], .12));
      w.rail(line, { bare: true, name: `Ninth arm, ${e < 0 ? 'west' : 'east'} rail` });
    }
    w.put('Arm rails', 'rail', all(bars), FLAT);
    // ribs of steel under the road where it stands out over the curl; and what moves it: two rams, and the cables that hold it back
    w.put('Boom', 'track', all([...[-1.9, 1.9].map(a => beam(top(lip + .5, a, -.32), top(-99.4, a, -.34), .3, .44)),
          ...[-91.7, -94, -96.4].map(q => beam(top(q, -half + .1, -.26), top(q, half - .1, -.26), .22, .3))]), SEEN);
    for (const e of [-1, 1]) {
      const a = e * (half + .72), foot: Point = [x + a, road(-135) - .9, -135.2], knee: Point = [x + a, road(-125) - .1, -125], head2: Point = [x + a * .96, road(-117) + .02, -117];
      w.put('Rams', 'tarp', all([tube(C.curve([foot, knee]), .52, 7), tube(C.curve([plus(knee, unit(minus(foot, knee)), .5), plus(knee, unit(minus(knee, foot)), .1)]), .62, 7)]), SEEN);
      w.put('Rams', 'chrome', tube(C.curve([knee, head2]), .26, 7), SEEN); w.put('Rams', 'ninth', beam(plus(head2, [0, -.5, .3]), plus(head2, [0, .28, -.1]), .8, .9), SEEN);
      w.put('Cables', 'iron', tube(C.curve([top(-134.4, e * (half + .12), .3), top(-128, e * (half + .34), .5), top(-120, e * (half + .3), .32), top(-111, e * (half + .24), .26), top(-103, e * (half + .2), .2)]),
            .07, 4), FLAT);
    }
    // the barrel it turns on: as much of one as is under the road while the arm lies; when it stands, that is what it stands on
    { const R = 3.2, y = road(end) - .14, arc = row(8, (i): XY => { const a = Math.PI * (1 + i / 7); return [end + Math.cos(a) * R, y + Math.sin(a) * R]; });
      w.put('Barrel', 'track', all([skin(arc.map(([q, up]) => [[x - 4.4, up, q], [x + 4.4, up, q]] as Point[]), [0, -1, 0]), ...[-1, 1].map(e => patch(arc.map(([q, up]): V => [x + e * 4.4, up, q]), [e, 0, 0])),
          patch([[x - 4.4, y, end + R], [x + 4.4, y, end + R], [x + 4.4, y, end - R], [x - 4.4, y, end - R]])]), SEEN); }
  });
  // THE HINGE: two cheeks of rusty steel on legs in the sea, and the pins it turns on. (They stay under the road: everybody turns right as soon as he is off the arm, and that way goes over one of them)
  for (const e of [-1, 1]) {
    const a = x + e * 5.1, y = road(end); z.put('Hinge', 'ninth', all([beam([a, y - 4.6, end + .2], [a, y - .24, end + .2], 1.1, 3.4), beam([a, y - 4.4, end - 1.6], [a + e * .9, SEA - 1.6, end - 2.2], .9, .9),
          beam([a, y - 4.4, end + 1.6], [a + e * .9, SEA - 1.6, end + 2.2], .9, .9)]), { rock: true });
    z.put('Hinge pins', 'rust-dark', all([disc([a + e * .55, y - 1.8, end], [e, 0, 0], 1.4, .3, 9), disc([a - e * .55, y - 1.8, end], [-e, 0, 0], 1.4, .24, 9)]), SEEN);
    z.put('Hinge pins', 'brass', disc([a + e * .84, y - 1.8, end], [e, 0, 0], .6, .2, 8), SEEN);
  }
  z.put('Hinge', 'ninth', beam([x - 5, road(end) - 3.95, end + .2], [x + 5, road(end) - 3.95, end + .2], 4.4, 1.1), SEEN);
}

/** The arm's signal: a post by the foot of the ramp, a red board across it, two lamps, and a black plate on the board's short end that hides the one or the other. (`slam` is the arm's own beat.) */
function signal(z: Zone, slam: { every: number; on: number; late: number }): void {
  const [px, pz] = [-3.1, -79.6], y0 = h(pz), py = y0 + 5.7, EARLY = 2.6, UP = 52, at = (r: number, deg: number, out: number): V => [px + Math.cos(deg * RAD) * r, py + Math.sin(deg * RAD) * r, pz + out];
  z.put('Signal post', 'ninth-pale', all([beam([px, y0 - .3, pz], [px - .1, py + 1.1, pz], .3), beam([px - .1, py + 1.1, pz], [px - .1, py + 1.5, pz], .46)]), SEEN);
  // (red shows while the board lies level, green while it stands up: the plate is opposite the board, and turns with it)
  const [red, green] = [at(1.05, 180 + UP, .16), at(1.05, 180, .16)]; z.put('Signal lamps', 'spray-black', all([red, green].map(p => disc(plus(p, [0, 0, -.06]), [0, 0, 1], .5, .12, 8))), SEEN);
  z.put('Signal, red', 'bulb-red', disc(plus(red, [0, 0, .08]), [0, 0, 1], .36, .02, 8, false), FLAT); z.put('Signal, green', 'bulb-green', disc(plus(green, [0, 0, .08]), [0, 0, 1], .36, .02, 8, false), FLAT);
  z.wreck('Signal', { does: 'slams', pivot: [px, py, pz], from: { turn: UP, axis: [0, 0, 1] }, beat: { every: slam.every, on: slam.every - slam.on + EARLY, late: slam.late + slam.on - EARLY }, warn: .5, fall: .3, lift: .5 }, w => {
    const board = (u0: number, u1: number, notch: number, o: number, back = false): Surface => { const p: V[] = [[px + u0, py - .42, pz + o], [px + u1, py - .42, pz + o], [px + u1 - notch, py, pz + o], [px + u1, py + .42, pz + o], [px + u0, py + .42, pz + o]]; return patch(back ? p.reverse() : p, [0, 0, back ? -1 : 1]); };
    w.put('Signal board', 'spray-red', all([board(.1, 3.9, .4, .3), board(.1, 3.9, .4, .24, true)]), SEEN); w.put('Signal board, stripe', 'sheet', patch([[px + 2.7, py - .42, pz + .33], [px + 3.15, py - .42, pz + .33], [px + 3.15, py + .42, pz + .33], [px + 2.7, py + .42, pz + .33]], [0, 0, 1]), FLAT);
    const g = at(1.05, 180, .34); w.put('Signal plate', 'spray-black', all([disc(g, [0, 0, 1], .52, .04, 8), brick(at(.2, 0, .34), at(.9, 180, .34), .2, .06)]), SEEN);
  });
}

// ---- THE FLYING DUTCHMAN -------------------------------------------------------------------------------------------------------------------
//
// She is on no plan of the park. The morning after the fire she lay there, broken in two over the reef, her lamps burning green. So she is not burnt: slate and cream, and nothing on her is straight.
// Her stern half slopes down into the sea, her bow stands up out of it, and between the two the water goes through her: whoever comes aboard by the ninth arm drops eleven metres down her deck, is
// through the sea before he knows, and shoots up her bow into the sky, and back.
const SHIP = { north: -150.4, south: -138.4, mid: -144.4, top: .45, wash: SEA - .32, brink: 12, west: -9.4, poop: 6.2, keel: SEA - 1.2 } as const;
const DROP = section(SHIP.top - SHIP.wash, 17, 6, 36), FLOOR = SHIP.brink + DROP.run, LIFT = FLOOR + 4, WAVE = 9.2, LIP = LIFT + WAVE, FORE = SHIP.wash + WAVE;
/** How high her decks lie (what one rides on), her rail runs, and how broad she is there (half, at the rail): by x. */
const deckAt = (x: number): number => x < SHIP.brink ? SHIP.top : x < FLOOR ? SHIP.wash + DROP.at(((): number => { let lo = 0, hi = DROP.length;
      for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (DROP.at(m).x < FLOOR - x) lo = m; else hi = m; } return lo; })()).y : x < LIFT ? SHIP.wash : x < LIP ? SHIP.wash + WAVE -
  Math.sqrt(Math.max(0, WAVE ** 2 - (x - LIFT) ** 2)) : FORE;
const RAIL: readonly XY[] = [[-21.5, 3.7], [-9.4, 1.95], [2, 1.66], [12, 1.5], [15, .5], [18, -.9], [24, -4.1], [30, -7], [33.6, -8.5]], BOWS: readonly XY[] = [[39.4, -5], [43.4, -2.9], [LIP, -.1], [54, 2], [60.6, 4.4]];
const BEAM: readonly XY[] = [[-21.5, 4.9], [-17, 6], [-12, 6.35], [46, 6.35], [50, 5.8], [54, 4.3], [57.4, 2.4], [60.6, .1]];
/** How high her lee rail runs: a little higher than the other at the brink of the drop. */
const LEEWARD: readonly XY[] = [[-21.5, 3.7], [-9.4, 1.95], [2, 1.66], [5.4, 1.62], [8.2, 2.1], [12, 2.5], [15, 2.15], [18, .25], [21, -1.95], [24, -4.1], [30, -7], [33.6, -8.5]];
/** The lips of her two walls, from the west to the east: [x, height over her deck, z]. */
const lipAt = (list: readonly (readonly [x: number, high: number, q: number])[]): Curve => C.curve(list.map(([x, up, q]): Point => [x, deckAt(x) + up, q]));
const WEATHER: Curve = lipAt([...row(12, (i): [number, number, number] => { const R = 20.6, a = C.lerp(38, 90, i / 11) * RAD; return [-9.36 + R * (Math.cos(38 * RAD) - Math.cos(a)), 3, -142.4 - R * (Math.sin(a) - Math.sin(38 * RAD))]; }),
    /* (both are highest where the deck falls away under them: who only leant on them there went over the top) */
    [9.2, 3, -150.31], [12, 3.1, -150.31], [14, 3.4, -150.31], [16, 4, -150.31], [18.4, 4.4, -150.31], [21, 4.3, -150.31], [24, 4, -150.28], [26.6, 3.7, -150.1], [29, 3.5, -149.8], [31.4, 3.3, -149.45], [33.5, 3.1, -149.1]]),
  LEE: Curve = lipAt([[5.1, .05, -136.5], [6.4, .75, -137.02], [7.8, 1.6, -137.62], [9.2, 2.3, -138.12], [10.6, 2.8, -138.4], [12.2, 3.1, -138.46], [14, 3.4, -138.46], [16, 4, -138.46], [18.4, 4.4, -138.46], [21, 4.2, -138.46], [24, 3.8, -138.5], [26.6, 3.4, -138.6], [29, 3.1, -138.9], [31.4, 3, -139.2], [33.8, 3, -139.3], [36.3, 2.9, -139.3], [38.8, 2.9, -139.3], [41, 2.6, -139.2], [43, 2, -139.1], [45, 1, -139], [46.4, .1, -138.9]]);
/** A wall of ply to ride, upright at its lip, of few rows (a level pays by the corner). */
function quarter(z: Zone, name: string, lip: Curve, down: 'left' | 'right', floor: (p: Point) => number, rows = 7, flat = .96, least = 1.5): void {
  const way = C.sideways(lip, down), cols = lip.points.map((p, i) => { const y = floor(p), high = Math.max(.02, p[1] - y), s = section(high, Math.max(least, high * flat), 0, 90), top = Math.max(s.length * .5, s.length - .3);
      return row(rows + 1, (k): Point => { const q = s.at(k === rows ? s.length : top * k / (rows - 1)), out = s.run - q.x; return k === rows ? p : [p[0] + way[i][0] * out, y + q.y + .01, p[2] + way[i][1] * out]; }); });
  z.put(name, 'ply', skin(cols.map(c => c.slice(0, rows)), [0, 1, 0]), { vert: true }); z.put(name, 'new', skin(cols.map(c => c.slice(rows - 1)), [0, 0, down === 'right' ? 1 : -1]), { vert: true });
}
function dutchman(z: Zone): void {
  const { north, south, mid, top, wash, brink, west, poop, keel } = SHIP;
  // HER SIDES, strake by strake: the bulwark, a cream band with her gun ports in it, slate below, and what has grown on her along the water. A place on them: how far along, on which side, how far down (0 the
  // rail, 1 the bulwark's foot, 2 the band's, 3 where she goes under, 4 the keel)
  const side = (x: number, e: number, k: number, line: readonly XY[]): Point => {
    const fore = C.ramp(x, 45, 60.6), r = told(line, x), y = [r, Math.min(r - 1.2, x < brink ? top - .14 : 99), r - 3.2, Math.min(SEA + 1.1, r - 3.2), keel][k], bulge = [0, .16, .46, .5, .1][k],
      down = C.clamp((r - y) / (r - keel), 0, 1);
    return [x - fore * down * 5.4, Math.max(keel, Math.min(r - .02 * k, y)), mid + e * (told(BEAM, x) * (1 - .5 * fore * down) + bulge * (1 - fore))];
  };
  const PAINT = ['hull', 'ninth-pale', 'hull', 'barnacle'] as const, torn = (x: number, seed: number, k: number): number => x + (dice(seed + k * 3.1) - .5) * 1.7;
  const strakes = (xs: readonly number[], line: readonly XY[], e: number, ends: { first?: number; last?: number }, without: (x: number) => boolean = () => false): void => {
    for (let k = 0; k < 4; k++) { let run: number[] = []; const end = (): void => { if (run.length > 1) {
          const cols = run.map(x => [0, 1].map(j => { const at = x === xs[0] && ends.first ? torn(x, ends.first, k) : x === xs[xs.length - 1] && ends.last ? torn(x, ends.last, k) : x; return side(at, e, k + j, line);
          })); z.put(`Hull ${k % 2}`, PAINT[k], net(cols, e < 0 ? 1 : -1, (c, r) => [run[c], r * 2]), { rock: true }); } run = []; };
      for (const [i, x] of xs.entries()) { run.push(x); if (!k && i + 1 < xs.length && without((x + xs[i + 1]) / 2)) end(); } end(); }
  };
  // (in the south two gaps in her bulwark: the ninth arm comes in by one, the mast that fell across leaves by the other)
  const gaps = [[-8.8, 9]] as const, open = (x: number): boolean => gaps.some(([a, b]) => x > a && x < b), AFT = [-21.5, -18, -14, -9.4, -8.8, -3, 1, 5.4, 9, 12, 15, 18, 21, 24, 27, 30, 33.6],
    BOW = [39.4, 42, 45, LIP, 50.5, 53, 55.4, 57.6, 59.4, 60.6];
  for (const e of [-1, 1]) { strakes(AFT, e > 0 ? LEEWARD : RAIL, e, { last: 11 + e }, e > 0 ? open : undefined); strakes(BOW, BOWS, e, { first: 23 + e }); }
  // the bulwark inside, and its cap
  const inner = (e: number): number => mid + e * 6, inside = (xs: readonly number[], line: readonly XY[], e: number, half: (x: number) => number = () => 6, o: PutOptions = { rock: true }): void =>
    z.put('Bulwark', 'hull', net(xs.map(x => [[x, deckAt(x) - .3, mid + e * half(x)], [x, told(line, x), mid + e * half(x)]] as Point[]), e < 0 ? 1 : -1, (c, r) => [xs[c], r]), o);
  const capped = (xs: readonly number[], line: readonly XY[], e: number, paint: string, half: (x: number) => number = () => 6): Curve =>
    { const a = xs.map((x): Point => [x, told(line, x) + .02, mid + e * half(x)]), b = xs.map((x): Point => [x, told(line, x) + .02, mid + e * (told(BEAM, x) + .12)]);
    z.put('Caps', paint, net(xs.map((_, i) => [plus(a[i], [0, -.14, -e * .06]) as Point, plus(a[i], [0, .06, -e * .06]) as Point, plus(b[i], [0, .06, 0]) as Point, plus(b[i], [0, -.14, 0]) as Point]), e < 0 ? 1 : -1,
        (c, r) => [xs[c], r]), SEEN); return C.curve(xs.map((x, i): Point => [x, a[i][1] + .06, (a[i][2] + b[i][2]) / 2])); };
  const NORTH = AFT.filter(x => x > -9.5), EAST = AFT.filter(x => x > 8.9), forward = [39.4, 41, 43, 44.8, 46.2, 47.3, LIP], prow = [LIP, 51, 54, 57, 59.6],
    inward = (x: number): number => x < LIP + .1 ? 6 : Math.max(.1, told(BEAM, x) - .3);
  /** A place on her side, a hand's breadth within it, at some height: by the station it hangs from (her stem falls away forward). */
  const within = (x: number, e: number, y: number): Point => { let k = 1; while (k < 4 && side(x, e, k, BOWS)[1] > y) k++;
    const a = side(x, e, k - 1, BOWS), b = side(x, e, k, BOWS), t = C.clamp((a[1] - y) / (a[1] - b[1] || 1), 0, 1), w = Math.max(.04, Math.abs(C.lerp(a[2], b[2], t) - mid) - .3);
    return [C.lerp(a[0], b[0], t), y, mid + e * w]; };
  inside(NORTH.filter(x => x < 5), RAIL, -1); for (const e of [-1, 1]) inside([27, 30, 33.6], RAIL, e, undefined, SEEN); capped(NORTH, RAIL, -1, 'spray-black', x => x > 5 && x < 28 ? 5.92 : 6);
  for (const e of [-1, 1]) { inside(forward, BOWS, e); z.put('Bulwark', 'hull', skin(prow.map(x => [within(x, e, FORE - .3), [x, told(BOWS, x), mid + e * inward(x)] as Point]), [-.4, 0, -e]), { rock: true });
    capped([...forward, ...prow.slice(1)], BOWS, e, 'spray-black', x => x < LIP + .1 ? 6 : inward(x)); }
  capped(EAST, LEEWARD, 1, 'rail', x => x < 11 ? 6.36 : x < 28 ? 5.95 : 6); // (where the lee wall comes round to it, it is a mere edge)
  // (the ends of her two halves are closed with what broken planks there are; along the open side a plank covers the frames)
  for (const [x, line, way, seed] of [[33.6, RAIL, 1, 11], [39.4, BOWS, -1, 23]] as const) for (const e of [-1, 1]) {
    const o = [0, 1, 2, 3, 4].map(k => { const p = side(torn(x, seed + e, Math.min(3, k)), e, k, line); return p; }), i = o.map((p): Point => [x, Math.max(p[1], way > 0 ? wash - .2 : -99), inner(e)]);
    z.put('Hull ends', 'timber', skin([o, i], [way, 0, 0]), SEEN); }
  z.put('Caps', 'spray-black', skin([-8.8, -3, 1, 5.4, 9].map(x => [[x, top + .01, south - .06], [x, top + .01, side(x, 1, 1, RAIL)[2] + .06], [x, top - .34, side(x, 1, 1, RAIL)[2] + .06]] as Point[]), [0, 1, 1]), SEEN);
  // her gun ports: every one open, black lids up, and behind each a light that nobody lit
  const ports: Surface[] = [], lids: Stand[] = []; for (const [xs, line] of [[[-16.4, -12, -7.2, -2.6, 2, 6.6, 11, 15.2, 19.4, 23.4], RAIL], [[42.6, 46.2, 50], BOWS]] as const) for (const x of xs) for (const e of [-1,
        1]) {
    const own = e > 0 && line === RAIL ? LEEWARD : line, a = side(x - .62, e, 1, own), b = side(x + .62, e, 1, own), c = side(x + .62, e, 2, own), d = side(x - .62, e, 2, own),
      at = (u: number, v: number, out: number): V => { const p = [0, 1, 2].map(i => C.lerp(C.lerp(a[i], b[i], u), C.lerp(d[i], c[i], u), v)) as [number, number, number]; return [p[0], p[1], p[2] + e * out]; };
    ports.push(patch([at(0, .24, .05), at(1, .24, .05), at(1, .78, .05), at(0, .78, .05)], [0, 0, e])); { const q = at(.5, .12, .08); lids.push([q[0], q[1], q[2], e > 0 ? 180 : 0]); }
  } z.put('Gun ports', 'ghost', all(ports), FLAT); z.repeat(lids, w => w.put('Port lids', 'spray-black', beam([0, 0, 0], [0, .34, .8], 1.4, .1), SEEN), ORIGIN);
  // whoever let go of the wire comes up here, before her bow: on her side it says where one gets out (the plank stands in the gap where she broke)
  { let u = 53.2; const y = SEA + 1.75, out: Surface[] = [], on2 = (x: number, up: number): V => { const a = side(x, -1, 2, BOWS), b = side(x, -1, 3, BOWS), t = C.clamp((a[1] - y - up) / (a[1] - b[1] || 1), 0, 1); return [x, y + up, C.lerp(a[2], b[2], t) - .07]; }, H = 1.9;
    for (const c of 'STAIRS') { const u0 = u, tip = (dice(u) - .5) * .12; out.push(letter(c, H, (p, q) => on2(u0 - p, q + p * tip), [0, 0, -1], .2)); u -= NAME[c][0] * H + .36; }
    out.push(patch([on2(u, .7), on2(u - 1.3, .7), on2(u - 1.3, 1.1), on2(u, 1.1)], [0, 0, -1]), patch([on2(u - 1.2, .2), on2(u - 2.2, .9), on2(u - 1.2, 1.6)], [0, 0, -1])); z.put('Stairs', 'spray-white', all(out), FLAT); }
  // where she broke her ribs stand out
  { const ribs: Surface[] = []; for (const [x, line, way] of [[33.4, RAIL, 1], [39.6, BOWS, -1]] as const) for (const e of [-1, 1]) for (const [i, long] of [1.1, 2.3].entries()) { const q = x + way * long,
        up = told(line, x) + (way < 0 ? .5 : .9) - i * .6; ribs.push(tube(C.curve([[q, keel, mid + e * 5.4], [q + way * .1, C.lerp(keel, up, .45), mid + e * 6.5], [q + way * .4, up, mid + e * (6.3 - i * .3)]]),
        t => .3 - .16 * t, 4)); } z.put('Her ribs', 'timber', all(ribs), SEEN); }
  // HER DECKS. A road of new ply from where the arm lets one off, round to the right and down; the rest is as it was
  z.ground('Quarterdeck', 'deck', C.lift(C.plot([west, 0, north], [brink, 0, north], [brink, 0, south], [west, 0, south]), top), [], { spacing: 9 });
  z.face('Quarterdeck, edge', 'hull', C.curve([[west, top, south], [brink, top, south]]), top - 1.4, 'right', { rock: true });
  sheeted(z, 'Gangway', C.curve([[ROAD.x, road(ROAD.end) + .02, ROAD.end], [ROAD.x, top + .05, south - .4], [ROAD.x, top - .03, south - 1]]), 5.6);
  // (its corner to the right, laid out over the hinge: whoever turns before he is on her deck is on ply all the same. The lee wall begins at its rim, and brings him round)
  { const lies = (q: number): number => told([[south - 1, top - .03], [south - .4, top + .05], [ROAD.end, road(ROAD.end) + .02]], q), rim: readonly XY[] = [[ROAD.end, 5.1], [-137, 6.6], [-137.6, 8], [-138.1, 9.4], [south - .4, 10.4], [south - 1, 10.4]],
      laid = (down: number): Point[][] => rim.map(([q, x]) => [[4.94, lies(q) - down, q], [x, lies(q) - down, q]]);
    sheet(z, 'Gangway, corner', 'ply', laid(0), -1, { rock: true }); sheet(z, 'Gangway, corner', 'ply-dark', laid(.14), 1, SEEN); z.face('Gangway, corner, edge', 'new', C.curve(rim.map(([q, x]): Point => [x, lies(q), q])), (_, p) => p[1] - .14, 'right', SEEN); }
  { const bend = C.curve(row(9, (i): Point => { const a = (180 + i * 11.25) * RAD; return [10.4 + Math.cos(a) * 8.2, top + .022, -138.6 + Math.sin(a) * 6]; }));
    z.loft('Way of ply', 'ply', C.curve([[ROAD.x, top + .022, -139.2], ...bend.points.slice(1), [brink, top + .022, -144.6]]), [[2.6, 0], [-2.6, 0]], { closed: false, ...FLAT }); }
  // HER WALLS. Whoever comes over the arm at speed has twelve metres and holds on, or steers this way or that: so her weather side is one wall of ply, from the cabin's corner round to the drop and
  // down along it, and one as high at the drop stands on her lee side. A hull is half a pipe anyway: nobody leaves her but by her bow, or by the mast
  // (no coping on them: whoever came down on one where it goes down with the drop, or flew off its end, fell)
  for (const [name, line, side2] of [['Weather wall', WEATHER, 'right'], ['Lee wall', LEE, 'left']] as const) { quarter(z, name, line, side2, p => deckAt(p[0]));
    z.face(`${name}, back`, 'new', line, (_, p) => Math.min(p[1] - .05, deckAt(p[0])), side2 === 'left' ? 'right' : 'left', SEEN); }
  // THE NET. The skaters have tied her two halves together with a rope, from her lee rail to her bow, and hung an old fishing net from it: whoever leans on the lee wall where the deck falls away under it
  // would go over the top there. (It is felt as one sheet, a hand's breadth outside the wall's lip, and drawn as a few cords)
  { const ends: readonly XY[] = [[11.6, 4.1], [17, 3.6], [24, 1.9], [31, -.9], [39.6, -4.2]], xs = [11.6, 14, 17, 20.5, 24, 27.5, 31, 35, 39.6], of = (n: 1 | 2): XY[] => LEE.points.map(p => [p[0], p[n]]), high = of(1), aside = of(2), at = (x: number, k: number, out = .3): V => [x, C.lerp(told(high, x) - .5, told(ends, x), k), told(aside, x) + out];
    z.put('Net, felt', 'timber', skin(xs.map(x => [at(x, 0), at(x, 1)] as Point[]), [0, 0, -1]), FELT);
    const cord = (line: readonly V[], r: number): Surface => pipe(line, r, 3), across = (t: number): number => C.lerp(11.8, 39.4, t); z.put('Net', 'net', all([...[.36, .62].map(k => cord(xs.map(x => at(x, k)), .035)),
          ...row(8, i => cord([at(across(i / 8), .1), at(across(Math.min(1, (i + 1.5) / 8)), 1)], .03)), ...row(8, i => cord([at(across((i + 1) / 8), .1), at(across(Math.max(0, (i - .5) / 8)), 1)], .03))]), FLAT);
    z.put('Net rope', 'loose', cord(xs.map(x => at(x, 1)), .08), SEEN); z.put('Net posts', 'timber', all([12, 24].map(x => { const p = at(x, 1), q = at(x, 0, .42); return beam([q[0], q[1] - 1, q[2]], [p[0], p[1] + .4, p[2] + .14], .24, .24); })), SEEN); }
  // (whoever comes through the wash a little to the weather side of her bow is brought in by a wing of ply)
  { const wing = [[38.7, 7.9], [40.6, 6.5], [42.2, 6.05]].map(([x, u]) => [0, 1].map(k => [x, k ? told(BOWS, Math.max(39.4, x)) - .1 : wash - .4, mid - u - k * .3] as Point)); sheet(z, 'Wing', 'ply', wing, 1, { rock: true });
    sheet(z, 'Wing, back', 'new', wing.map(c => c.map(p => [p[0], p[1], p[2] - .06] as Point)), -1, SEEN); }
  const n = 15, prof = row(n + 1, i => { const q = DROP.at(DROP.length * (1 - i / n)); return [FLOOR - q.x, wash + q.y] as XY; });
  sheet(z, 'The drop', 'ply', [...prof, [LIFT, wash] as XY].map(([x, y]) => [[x, y, north], [x, y, south]] as Point[]), -1, { rock: true });
  const lip = C.straight([LIP, FORE, north], [LIP, FORE, south], 3); z.wall('The bow', { paint: 'ply', bands: [[.5, 'new']] }, lip, { down: 'right', to: wash, foot: WAVE }); z.coping(lip, 'right');
  z.ground('Forecastle', 'deck', C.lift(C.plot([LIP, 0, north], ...prow.slice(1).map(x => within(x, -1, FORE)), ...[...prow.slice(1)].reverse().map(x => within(x, 1, FORE)), [LIP, 0, south]), FORE), [], { spacing: 9 });
  // THE CABIN, and on its roof the wheel. The front of it looks down over the drop, like a grandstand
  const wall = (x: number, half: number, y0: number, y1: number, out: 1 | -1): Surface => patch([[x, y0, mid + half * out], [x, y0, mid - half * out], [x, y1, mid - half * out], [x, y1, mid + half * out]], [out, 0, 0]);
  z.put('Cabin', 'hull', wall(west, 6.35, top - .3, poop + 1, 1), { rock: true }); { const o = [-1, 1].map(e => [0, 1, 2, 3, 4].map((k): V => side(-21.5, e, k, RAIL)));
    z.put('Cabin', 'hull', patch([[-21.5, poop + 2.21, mid - 4.4], ...o[0], ...[...o[1]].reverse(), [-21.5, poop + 2.21, mid + 4.4]], [-1, 0, 0]), { rock: true }); }
  for (const e of [-1, 1]) z.put('Cabin', 'hull', net([-21.5, -17, -12, west].map(x => [[x, told(RAIL, x) - .1, mid + e * (told(BEAM, x) + .02)],
        [x, poop + 1 + (west - x) * .1, mid + e * (told(BEAM, x) - .5)]] as Point[]), e < 0 ? -1 : 1, (c, r) => [c * 4, r * 4]), { rock: true });
  // (its walls go up round the poop, and are seen from there too)
  z.put('Cabin', 'hull', all([wall(west - .14, 5.86, poop - .1, poop + 1, -1), patch([[-21.36, poop - .1, mid - 4.4], [-21.36, poop - .1, mid + 4.4], [-21.36, poop + 2.2, mid + 4.4],
        [-21.36, poop + 2.2, mid - 4.4]], [1, 0, 0]), ...[-1, 1].map(e => skin([-21.5, -17, -12, west].map(x =>
        [[x, poop - .1, mid + e * (told(BEAM, x) - .62)], [x, poop + 1 + (west - x) * .1, mid + e * (told(BEAM, x) - .62)]] as Point[]), [0, 0, -e]))]), SEEN);
  z.ground('Poop', 'deck', C.lift(C.plot([-21.5, 0, mid - 4.4], [-17, 0, mid - 5.6], [west, 0, mid - 5.9], [west, 0, mid + 5.9], [-17, 0, mid + 5.6], [-21.5, 0, mid + 4.4]), poop), [], { spacing: 9 });
  { // its door and windows, round at the top, in black frames, green behind; and the great windows of her stern, for whoever looks from the west
    const pane = (w: number, high: number) => (o: Zone): void => { const line: XY[] = [[w, 0], ...row(5, i => { const a = i / 4 * Math.PI; return [Math.cos(a) * w, high - w + Math.sin(a) * w] as XY; }), [-w, 0]];
      o.put('Cabin lights', 'ghost', patch(line.map(([x, y]) => [x, y, .03]), [0, 0, 1]), FLAT);
      o.put('Cabin frames', 'spray-black', all([tube({ closed: true, points: line.map(([x, y]): Point => [x, y, .06]) }, .17, 3), beam([0, .1, .07], [0, high - .1, .07], .12, .1, false),
          beam([-w, high * .5, .07], [w, high * .5, .07], .12, .1, false)]), SEEN); };
    z.repeat([[west, 2, mid - 3.9, 90], [west, 2, mid + 3.9, 90]], pane(1.05, 2.9), ORIGIN); z.repeat([[west, .5, mid, 90]], pane(1.2, 3.8), ORIGIN);
    z.repeat([...[-3, -1, 1, 3].map((c): Stand => [-21.5, 4.4, mid + c, 270]), [-21.5, .9, mid - 1.7, 270, .84], [-21.5, .9, mid + 1.7, 270, .84]], pane(.78, 3), ORIGIN);
    z.put('Caps', 'spray-black', all([beam([west + .05, poop + 1.02, mid - 6.2], [west + .05, poop + 1.02, mid + 6.2], .34, .22), beam([-21.6, poop + 2.3, mid - 5], [-21.6, poop + 2.3, mid + 5], .34, .26),
          ...[-1, 1].map(e => beam([west, poop + 1.02, mid + e * 5.86], [-21.6, poop + 2.26, mid + e * 4.4], .3, .2))]), SEEN);
    for (const e of [-1, 1]) { z.put('Stern lanterns', 'spray-black', all([tube(C.curve([[-21.8, poop + 2.2, mid + e * 3.8], [-22.4, poop + 3.2, mid + e * 3.9]]), .1, 4),
          disc([-22.4, poop + 4.5, mid + e * 3.9], [0, 1, 0], .5, .3, 6)]), SEEN); z.turned('Stern lights', 'ghost', [-22.4, mid + e * 3.9], [[.2, 0], [.42, .3], [.42, 1], [.3, 1.24]],
          { y: poop + 3.25, sides: 6, ...FLAT }); }
  }
  rigging(z);
}
/** HER MASTS. The mizzen stands on the cabin, the foremast on her bow; the one between them came down across the water and lies with its top on the pier: it is the way back. */
/** Where the mast lies: from her side to the pier. */
const MAST = { ship: [-6.7, -138.4], pier: [-22.4, -118.4] } as const;
function rigging(z: Zone): void {
  const { mid, top, poop, wash } = SHIP, spar = (name: string, a: V, b: V, r0: number, r1: number, bow = 0): void =>
    z.put(name, 'timber', tube(C.curve([a as Point, plus(plus([0, 0, 0], a, .5), plus([0, bow, 0], b, .5)) as Point, b as Point]), t => C.lerp(r0, r1, t), name === 'Yards' ? 5 : 7), SEEN);
  /** A sail that is left in rags: strips between two places on its yard, each as long as it still is. */
  const rags = (a: V, b: V, longs: readonly number[], paint = 'cloth-sheet', lean: V = [0, 0, 0]): void =>
    longs.forEach((l, i) => { if (!l) return; const n = longs.length, at = (t: number): V => [C.lerp(a[0], b[0], t), C.lerp(a[1], b[1], t), C.lerp(a[2], b[2], t)], p = at((i + .03) / n), q = at((i + .97) / n),
        f = dice(i * 3.3 + l), low = (s: V, k: number): Point => [s[0] + lean[0] * l, s[1] - l * k, s[2] + lean[2] * l];
      z.quad('Rags', paint, [low([C.lerp(p[0], q[0], .12 + .2 * f), p[1], C.lerp(p[2], q[2], .12 + .2 * f)], .86 + .14 * f), low([C.lerp(q[0], p[0], .1 + .16 * f), q[1], C.lerp(q[2], p[2], .1 + .16 * f)], 1 - .2 * f),
        q as Point, p as Point]); });
  // the mizzen, with what is left of its gaff sail
  const foot: V = [-15.4, poop - .2, mid], tip: V = [-16.8, poop + 17, mid + .6]; spar('Masts', foot, tip, .5, .2); spar('Yards', [-16, poop + 3, mid + .1], [-25.6, poop + 3.8, mid + 1.4], .24, .14);
  spar('Yards', [-16.4, poop + 11.4, mid + .3], [-23.6, poop + 15.6, mid + 1.6], .2, .1);
  rags([-16.9, poop + 11.3, mid + .4], [-23.2, poop + 15, mid + 1.5], [7.6, 6.2, 8.6, 9.8, 7.4, 9]);
  // the foremast. The Skyway's wire is made fast to the end of its lower yard
  const step: V = [52.2, FORE - .2, -144.6], head2: V = [53.6, FORE + 21, -145.4], yard = (y: number, a: number): V => { const t = (y - step[1]) / (head2[1] - step[1]), u = unit([43.4 - 52.8, 0, -140 + 144.9]);
    return [C.lerp(step[0], head2[0], t) + u[0] * a, y, C.lerp(step[2], head2[2], t) + u[2] * a]; };
  spar('Masts', step, head2, .56, .2); const w0: V = [43.1, 8.46, -139.85]; spar('Yards', w0, yard(8.9, -8.4), .22, .2, .25); spar('Yards', yard(14.6, 7), yard(15.6, -6.6), .2, .14, .2);
  rags(yard(14.6, 6.6), yard(15.5, -6.2), [4.4, 5.6, 5.2, 5.8, 4.9, 2.4, 5.4]); rags(yard(8.7, -1.2), yard(8.8, -8.2), [4.6, 6.2, 5.8, 4.2]);
  z.put('Knot', 'rail', tube({ closed: true, points: row(7, i => { const a = i / 7 * 6.2832; return [43.4 + Math.cos(a) * .1, 8.52 + Math.cos(a) * .3, -139.98 + Math.sin(a) * .3] as Point; }) }, .1, 4), FLAT);
  // her bowsprit; one can grind out on it, if one must
  const sprit = C.curve([[54.6, FORE + .6, mid], [60.2, FORE + 3.5, mid], [67, FORE + 6.3, mid - .2], [74, FORE + 9.4, mid - .5]]); z.put('Bowsprit', 'timber', tube(sprit, t => .46 - .24 * t, 7), { rock: true });
  spar('Stays', [73.4, FORE + 9.2, mid - .5], yard(16, 0), .05, .05, -1); rags([72.6, FORE + 9.6, mid - .5], [61, FORE + 14.4, mid - .6], [1, 2.4, 3.9, 5.2, 0, 7.4, 8.4]);
  // shrouds, from her sides to her masts
  const shroud = (feet: readonly V[], top2: V): void => { const lines = feet.map(f => pipe([f, top2], .05, 3)),
      rungs = row(4, i => { const t = .1 + i * .2, a = [0, 1, 2].map(k => C.lerp(feet[0][k], top2[k], t)) as unknown as V, b = [0, 1, 2].map(k => C.lerp(feet[feet.length - 1][k], top2[k], t)) as unknown as V;
        return pipe([a, b], .035, 3); }); z.put('Shrouds', 'iron', all([...lines, ...rungs]), FLAT); };
  const at2 = (a: V, b: V, t: number): V => [C.lerp(a[0], b[0], t), C.lerp(a[1], b[1], t), C.lerp(a[2], b[2], t)];
  for (const e of [-1, 1]) { shroud([-17.6, -15.6, -13.6].map((x): V => [x, poop + 1.5, mid + e * 5.4]), at2(foot, tip, .66));
    shroud([50.6, 52.4, 54.2].map((x): V => [x, told(BOWS, x) + .1, mid + e * (told(BEAM, x) - .1)]), at2(step, head2, .7)); }
  // THE MAST ROAD
  const [ax, aq] = MAST.ship, [bx, bq] = MAST.pier, way = (t: number, y: number): Point => [C.lerp(ax, bx, t), y, C.lerp(aq, bq, t)],
    trunk = (t: number): V => [C.lerp(ax, bx, t), C.lerp(top - .8, h(bq) - .64, t / .9), C.lerp(aq, bq, t)];
  z.put('Masts', 'timber', tube(C.curve([-.3, 0, .35, .7, .9].map(t => trunk(t) as Point)), t => .6 - .2 * t, 8), SEEN); spar('Yards', plus(trunk(.42), [6.4, .5, 3.4]), plus(trunk(.42), [-7.4, -1.2, -3.6]), .22, .16);
  spar('Yards', plus(trunk(.8), [4.6, .3, 2.2]), plus(trunk(.8), [-4.8, -.6, -2.4]), .18, .12);
  sheeted(z, 'Mast road', C.curve([way(-.13, top - .04), way(-.07, top + .05), way(.02, top + .1), way(.8, h(bq) + .34), way(.94, h(bq) + .12), way(1.03, h(bq + .5) - .03)]), 3.7);
  // ... AND THE PLANKS, up out of the water, one on either side of her: nobody goes this way of his own will
  // (the sea leaves itself out under whatever comes up out of it: so a plank's foot is a part of its own)
  for (const [name, x, out, q0] of [['The plank', 36.8, -137.2, -135.4], ['The other plank', -34, -143.4, -138.6]] as const) { const q1 = -116, y = (q: number): number => C.lerp(wash + .02, h(q1) + .07, (q - q0) / (q1 - q0));
    // (its foot lies two metres down: whoever swims at it from the sea's side comes up on it)
    sheeted(z, `${name}, foot`, C.curve([[x, SEA - 2.3, out], [x, y(q0 + 4.6), q0 + 4.6]]), 3.6); sheeted(z, name, C.curve([[x, y(q0 + 4.6), q0 + 4.6], [x, h(q1) + .07, q1], [x, h(-114.6) - .03, -114.6]]), 3.6); }
  // THE HAWSER. The wire ends at the yard. But whoever holds on flies six metres and is caught again by a yellow pipe, which the skaters have bent by hand and set up on poles in the sea: it takes him
  // round her bow, along her weather side, over her deck behind the Turn, and throws him off on to the mast. So it is one ride from the top of the hill to the ship, and home
  { const round = (x: number, q: number, r: number, from: number, to: number, n: number): Point[] => row(n + 1, i => { const a = C.lerp(from, to, i / n) * RAD; return [x + Math.cos(a) * r, 0, q + Math.sin(a) * r]; }),
      flat = C.curve([[44.9, 0, -144.9], ...round(41.33, -150.94, 5.2, 17.3, -95.5, 11), [24, 0, -154.5], ...round(7.58, -146.89, 6, -95.5, -141.9, 4), [-5.28, 0, -140.21]]), at = C.distances(flat),
      long = at[at.length - 1];
    const line = C.curve(flat.points.map((p, i): Point => [p[0], 4.7 + 3.6 * (1 - at[i] / long) ** 1.2, p[2]])), pts = line.points, last = pts[pts.length - 1]; z.put('Hawser', 'rail', pipe(pts, .11, 3), FLAT);
    z.rail(line, { bare: true, name: 'The hawser' });
    const pole = (p: Point, x = p[0], q = p[2]): Surface => pipe([[x, SEA - 1.5, q], [p[0], p[1] - .08, p[2]]], .15, 4), mid2 = at2(pts[12], pts[13], .5) as unknown as Point;
    z.put('Hawser, poles', 'track', all([pole(pts[1], 47.4, -151.4), pole(pts[5]), pole(pts[10], 41.6, -156.6), pole(mid2, 32.4, -155.8), pole(pts[13]),
          pole(at2(pts[13], pts[14], .55) as unknown as Point, 14.4, -154.2), pole(pts[16], 4.8, -152.6), pipe([[last[0] + .5, last[1] - .05, last[2] - .6], [SHIP.west, 5.3, mid + 1.6]], .12),
          pipe([[last[0] + .3, last[1], last[2] - .4], at2(foot, tip, .62)], .04, 3)]), FLAT); }
  // THE BRAKE. That is for whoever does not hold on
  const flag: readonly Point[] = [[43.8, 11.4, -160], [55.2, 10.9, -160], [54.6, 1.4, -160], [44.4, .8, -160]];
  for (const k of [1, -1]) z.put('The brake', 'sheet', patch((k > 0 ? [...flag].reverse() : flag).map((p): V => [p[0], p[1], p[2] + k * .03]), [0, 0, k]), SEEN);
  z.put('Yards', 'timber', beam([43, 11.5, -160.04], [56.1, 11, -160.04], .3, .3), SEEN);
  z.put('Yards', 'timber', all([beam([42.9, SEA - 1.5, -161], [43.7, 11.6, -160.2], .4, .4), beam([56.3, SEA - 1.5, -160.8], [55.4, 11.2, -160.2], .4, .4)]), SEEN);
  z.block('The brake, felt', { top: 'sheet', side: 'sheet' }, C.lift(C.plot([44, 0, -160.5], [55.2, 0, -160.5], [55.2, 0, -160.1], [44, 0, -160.1]), 11), -2, FELT);
}

// ---- THE TWIN -------------------------------------------------------------------------------------------------------------------------------
//
// There were two Space Wheels. This one came down long before the fire and lies where it fell, half through the deck, its back to the evening sun: it says what the other will do. It was the first one
// the skaters put boards on: a ring road that climbs out of the deck, leans over the sea, and comes down again.
const TWIN = { at: [-43.4, -2.75, -102] as V, tilt: 28, up: 300, inn: 9.8, out: 14.6 } as const;
/** A place on it: so many degrees from its highest spoke (to the north of it more than nothing), so far from its hub, so far over its face. */
const onTwin = (() => { const { at, tilt, up } = TWIN, b = up * RAD, c = Math.cos(tilt * RAD), s = Math.sin(tilt * RAD), U: V = [Math.sin(b) * c, s, -Math.cos(b) * c], W: V = [Math.cos(b), 0, Math.sin(b)],
      N = cross(U, W); return (deg: number, r: number, lift = 0): Point => plus(plus(plus(at, U, r * Math.cos(deg * RAD)), W, r * Math.sin(deg * RAD)), N, N[1] < 0 ? -lift : lift) as Point; })();
function twin(z: Zone): void {
  const { inn, out } = TWIN, /* (in the north, where one comes in at speed and cuts the bend, it is broader inwards: he went through the wheel there, and under its road into the sea) */ within = (deg: number): number => inn - 4 * C.ramp(deg, 0, 36), SOFT = 1.3, ends = [-100, 84] as const, n = 23, FENCE = 3;
  // THE RING ROAD. It comes up out of the deck without an edge: where the two meet the one runs over into the other. Outside it stands a fence of boards, as on a bob run: it takes one round at any
  // speed, unless one hops there
  const lie = (deg: number, r: number): Point => { const p = onTwin(deg, r, .1), low = h(p[2]) + .02, t = p[1] - low; return [p[0], t > SOFT ? p[1] : t < -SOFT ? low : low + (t + SOFT) ** 2 / (4 * SOFT), p[2]]; },
    angle = (i: number): number => C.lerp(ends[0], ends[1], i / n);
  z.put('Twin road', 'ply', skin(row(n + 1, i => [lie(angle(i), within(angle(i))), lie(angle(i), (inn + out) / 2), lie(angle(i), out)]), [0, 1, 0]), { rock: true });
  z.put('Twin, behind', 'ply-dark', skin(row(13, i => { const a = -84 + 13.4 * i; return [onTwin(a, within(a), -.02), onTwin(a, out + .1, -.02)]; }), [0, -1, 0]), SEEN);
  // (it begins where the guard of the serpent's track ends)
  const posts = row(19, i => -90 + 9.2 * i),
    // (in the north it is there at once: who comes in there at speed leans on it. And it is as high all the way round: whoever holds on went over the top in the south-west, and hung by his hands outside)
    tall = (i: number): number => FENCE * C.clamp(Math.min((i + .4) / 2.4, (posts.length - 1 - i + .3) / 1.7), .02, 1);
  z.put('Twin fence', 'new', flipped(skin(posts.map((a, i) => { const p = lie(a, out); return [p, [p[0], p[1] + tall(i), p[2]]] as Point[]; }), [0, 0, 0], TWIN.at)), { rock: true });
  z.put('Twin fence, back', 'new', skin(posts.map((a, i) => { const p = lie(a, out + .12); return [[p[0], p[1] - .3, p[2]], [p[0], p[1] + tall(i), p[2]]] as Point[]; }), [0, 0, 0], TWIN.at), SEEN);
  const top = C.curve(posts.map((a, i) => { const p = lie(a, out + .06); return [p[0], p[1] + tall(i) + .04, p[2]] as Point; }).slice(2, -2)); z.put('Twin rail', 'rail', pipe(top.points, .1), FLAT);
  z.rail(top, { bare: true, name: 'The Twin, fence' });
  // the wheel itself: two rims and what holds them apart, spokes from both ends of its hub
  const rim = (r: number, lift: number, from: number, to: number, k: number): Surface => pipe(row(k, i => onTwin(C.lerp(from, to, i / (k - 1)), r, lift)), .26, 3);
  z.put('Twin rims', 'wheel', all([rim(out + .35, -.3, -84, 90, 17), rim(out + .35, -2.7, -78, 74, 15), rim(inn - .25, -.3, -82, 84, 11)]), SEEN);
  z.put('Twin spokes', 'wheel', all(row(9, i => -80 + 20 * i).flatMap((a, i) => [beam(onTwin(a, 1.7, -.4), onTwin(a, out + .3, -.4), .22, .22, false),
        ...(i % 2 ? [beam(onTwin(a, 1.7, -2.4), onTwin(a, out + .3, -2.7), .22, .22, false), beam(onTwin(a, out + .3, -.3), onTwin(a, out + .3, -2.7), .24, .24, false)] : [])])), SEEN);
  z.put('Twin hub', 'track', cup(onTwin(0, 0, -.6), minus(onTwin(0, 0, 1), onTwin(0, 0, 0)), 2.2, 1.3, 12)); z.put('Twin hub', 'brass', cup(onTwin(0, 0, .7), minus(onTwin(0, 0, 1), onTwin(0, 0, 0)), .9, .3, 8), SEEN);
  // what it lies on in the west: its own legs, and a pile that took it badly
  z.put('Twin legs', 'timber', all([[-26, 13.6], [2, 14.4], [30, 13.8]].map(([a, r]) => { const p = onTwin(a, r, -2.8); return beam(p, [p[0] - 1.4, SEA - 1.5, p[2] + (a > 0 ? -1.5 : 1.8)], .7, .7, false); })), SEEN);
}

// ---- WHO IS STILL HERE ----------------------------------------------------------------------------------------------------------------------
//
// The band has not stopped playing, and one couple is still dancing. Nobody has told them.
interface Body { hip: V; neck: V; look: V; face?: V; hands: readonly [V, V]; elbows: readonly [V, V]; knees: readonly [V, V]; feet: readonly [V, V] }
/** SOMEBODY OF BONES, two and a half metres tall, told by his joints (his right side first), looking `look`: his bones, and what is black on him: his eyes, and his tie. */
function somebody({ hip, neck, look, face = look, hands, elbows, knees, feet }: Body): { bones: Surface; dark: Surface } {
  const up = unit(minus(neck, hip)), way = unit(look), side = unit(cross(up, way)), at = (o: V, a: number, b: number, c: number): V => plus(plus(plus(o, side, a), up, b), way, c), see = unit(face),
    beside = unit(cross(up, see)), of = (a: number, b: number, c: number): V => plus(plus(plus(skull, beside, a), up, b), see, c), skull = at(neck, 0, .4, .05), tilt = Math.atan2(way[0], way[2]) / RAD,
    turn: V = [-Math.asin(see[1]) / RAD, Math.atan2(see[0], see[2]) / RAD, 0], bone = (a: V, b: V, r: number): Surface => pipe([a, b], r, 3), out: Surface[] = [];
  out.push(moved(lump([[0, -.3], [.17, -.24], [.29, -.02], [.24, .22], [0, .34]], 7), { turn, at: skull }), moved(lump([[.15, -.12], [.17, .06]], 5, [1, 1, .8]), { turn, at: of(0, -.3, .1) }),
      bone(hip, at(neck, 0, .1, 0), .065));
  for (const [t, w] of [[.42, .25], [.64, .32], [.87, .28]] as const) out.push(moved(plate(w, .08), { size: [1, 1, .72], turn: [0, tilt, 0], at: [0, 1, 2].map(k => C.lerp(hip[k], neck[k], t)) as unknown as V }));
  out.push(brick(at(hip, -.22, 0, 0), at(hip, .22, 0, 0), .22, .2));
  for (const i of [0, 1] as const) { const e = i ? -1 : 1, shoulder = at(neck, e * .3, -.06, 0), socket = at(hip, e * .17, -.04, 0);
    out.push(pipe([at(neck, 0, -.04, 0), shoulder, elbows[i], hands[i]], .06, 3), moved(knob(.11), { at: hands[i] }), pipe([socket, knees[i], feet[i]], .07, 3),
        brick(plus(feet[i], way, -.08), plus(feet[i], way, .3), .18, .12)); }
  const dark = [-1, 1].map(e => disc(of(e * .12, .03, .26), plus(see, beside, e * .3), .09, .02, 6, false));
  dark.push(...[-1, 1].map(e => patch([at(neck, 0, .0, .17), at(neck, e * .2, .08, .17), at(neck, e * .2, -.08, .17)], way)));
  return { bones: all(out), dark: all(dark) };
}
/** Something made about the origin, looking south, put down at a place: all its parts moved alike. */
const placed = (z: Zone, move: Move) => (name: string, paint: string, s: Surface, o: PutOptions = SEEN): void => z.put(name, paint, moved(s, move), o);
const legs = (w = .22, y = 1.16): Pick<Body, 'knees' | 'feet'> => ({ knees: [[w, y * .52, .08], [-w, y * .52, .08]], feet: [[w * 1.1, .05, 0], [-w * 1.1, .05, 0]] });
function cast(site: Site, z: Zone): void {
  // THE BAND, at the inner end of the western balcony, under what is left of their clam: bass, horn and drum
  const bass = placed(z, { turn: [0, -8, 0], at: [-5.5, HIGH, -112] }), b1 = somebody({ hip: [.42, 1.2, -.1], neck: [.3, 2.04, .06], look: [-.35, -.1, 1], elbows: [[.86, 1.74, .22], [-.24, 2.2, .3]],
        hands: [[.36, 1.3, .52], [-.24, 2.62, .42]], ...legs(.2) }); bass('Band', 'sheet', b1.bones); bass('Band, black', 'spray-black', b1.dark, FLAT);
  bass('Bass', 'loose-dark', all([moved(ball([.56, .5, .2], { sides: 8, rings: 4 }), { turn: [-6, 0, 4], at: [-.14, .62, .42] }),
        moved(ball([.42, .42, .18], { sides: 8, rings: 4 }), { turn: [-6, 0, 4], at: [-.17, 1.32, .36] })]));
  bass('Bass', 'spray-black', all([beam([-.18, 1.4, .52], [-.27, 3.02, .36], .12, .08), ...[-.07, 0, .07].map(x => beam([-.12 + x, .6, .64], [-.26 + x, 3, .42], .02, .02, false))]), FLAT);
  bass('Bass', 'spray-red', moved(ball(.12, { sides: 5, rings: 2 }), { at: [-.3, 3.1, .34] }));
  const horn = placed(z, { turn: [0, -24, 0], at: [-8.4, HIGH, -111.6] }), b2 = somebody({ hip: [0, 1.18, 0], neck: [0, 2, -.24], look: [0, .75, 1], elbows: [[.52, 1.8, .22], [-.52, 1.86, .24]],
        hands: [[.12, 2.36, .56], [-.1, 2.5, .74]], ...legs(.3) }); horn('Band', 'sheet', b2.bones); horn('Band, black', 'spray-black', b2.dark, FLAT);
  horn('Horn', 'brass', all([tube(C.curve([[0, 2.36, .22], [0, 2.86, 1], [0, 3.02, 1.24]]), t => .05 + .05 * t, 5),
        moved(turned(0, 0, [[.1, 0], [.2, .3], [.46, .52]], { sides: 9 }), { turn: [56, 0, 0], at: [0, 2.98, 1.16] }),
        flipped(moved(turned(0, 0, [[.1, 0], [.2, .3], [.45, .51]], { sides: 9 }), { turn: [56, 0, 0], at: [0, 2.98, 1.16] })), beam([0, 2.5, .5], [0, 2.32, .62], .06, .2)]));
  const drum = placed(z, { turn: [0, 6, 0], at: [-6.9, HIGH, -112.5] }), b3 = somebody({ hip: [0, .86, -.2], neck: [0, 1.66, -.06], look: [.2, 0, 1], elbows: [[.6, 1.36, .16], [-.6, 1.62, .1]],
        hands: [[.56, 1.24, .64], [-.52, 2.16, .5]], knees: [[.5, .86, .34], [-.5, .86, .34]], feet: [[.56, .05, .4], [-.56, .05, .4]] }); drum('Band', 'sheet', b3.bones);
  drum('Band, black', 'spray-black', b3.dark, FLAT);
  drum('Drums', 'spray-red', all([moved(turned(0, 0, [[.52, -.26], [.52, .26]], { sides: 11 }), { turn: [90, 0, 0], at: [0, .54, .9] }), turned(.72, .56, [[.26, .74], [.26, 1.04]], { sides: 9 })]));
  drum('Drums', 'sheet', all([disc([0, .54, 1.16], [0, 0, 1], .52, .01, 11, false), disc([.72, 1.04, .56], [0, 1, 0], .26, .01, 9, false)]), FLAT);
  drum('Drums', 'brass', all([disc([-.86, 1.72, .5], [.2, 1, .1], .42, .03, 10), flipped(disc([-.86, 1.71, .5], [.2, 1, .1], .42, .0, 10, false))]));
  drum('Drums', 'iron', all([beam([-.86, 0, .5], [-.86, 1.72, .5], .05, .05, false), beam([.72, 0, .56], [.72, .76, .56], .06, .06, false), beam([-.52, 2.16, .5], [-.7, 1.84, .56], .04, .04),
        beam([.56, 1.24, .64], [.7, 1.06, .56], .04, .04)]), FLAT);
  z.block('Band, felt', { top: 'timber', side: 'timber' }, C.lift(C.plot([-9, 0, -112.9], [-4.8, 0, -112.9], [-4.8, 0, -111.2], [-9, 0, -111.2]), HIGH + 1.9), HIGH - .1, FELT);
  // (their pianist went through the floor with his organ, and has not noticed. Whoever comes down after him he looks at over his shoulder)
  { const down = placed(z, { at: [3, LOW, -98.5] }), b4 = somebody({ hip: [0, .7, 0], neck: [0, 1.5, -.14], look: [0, -.1, -1], face: [.5, .5, 1], elbows: [[-.62, 1.02, -.2], [.62, 1.02, -.2]],
        hands: [[-.5, 1.16, -.92], [.36, 1.16, -.92]], knees: [[-.28, .74, -.6], [.28, .74, -.6]], feet: [[-.26, .05, -.66], [.26, .05, -.66]] });
    down('Band', 'sheet', b4.bones); down('Band, black', 'spray-black', b4.dark, FLAT); down('Drums', 'spray-red', lump([[.24, 0], [.34, .54], [0, .6]], 7)); site.props.stand(PIANO, [3, LOW, -100.5, 180, .95]); }
  // THE LAST WALTZ, on the other side: he in a hat, she in what was once her best
  z.wreck('The last waltz', { does: 'turns', speed: 38, pivot: [12.2, HIGH, -111.5] }, w => {
    const on2 = placed(w, { at: [12.2, HIGH, -111.5] }), he = somebody({ hip: [0, 1.22, -.36], neck: [0, 2.06, -.3], look: [.1, 0, 1], elbows: [[.62, 1.74, -.1], [-.7, 1.84, -.1]],
          hands: [[.24, 1.44, .34], [-1.1, 2, .06]], knees: [[.24, .66, -.3], [-.2, .7, -.08]], feet: [[.3, .05, -.52], [-.16, .05, -.24]] }),
      she = somebody({ hip: [0, 1.14, .36], neck: [.02, 1.92, .42], look: [-.3, .15, -1], elbows: [[-.7, 1.76, .24], [.56, 1.66, .1]], hands: [[-1.08, 1.98, .1], [.3, 1.94, -.26]],
          knees: [[-.2, .62, .4], [.2, .62, .3]], feet: [[-.24, .05, .34], [.26, .05, .56]] });
    for (const b of [he, she]) { on2('Couple', 'sheet', b.bones); on2('Couple, black', 'spray-black', b.dark, FLAT); }
    on2('Couple, black', 'spray-black', all([turned(0, -.3, [[.46, 2.72], [.44, 2.76], [.26, 2.76], [.28, 3.2], [0, 3.22]], { sides: 9 }), turned(0, -.3, [[0, 2.72], [.46, 2.72]], { sides: 9 })]));
    on2('Her best', 'loose-green', all([turned(.02, .4, [[.94, .34], [.62, .7], [.24, 1.3], [.27, 1.66]], { sides: 10 }), flipped(turned(.02, .4, [[.93, .34], [.6, .7], [.22, 1.28]], { sides: 10 }))]));
    on2('Her best', 'spray-red', moved(ball(.13, { sides: 5, rings: 3 }), { at: [.24, 2.56, .4] }));
    on2('Waltz, felt', 'timber', turned(0, 0, [[.9, 0], [.9, 2.4], [0, 2.4]], { sides: 8 }), { visible: false, shadow: false });
  });
  // THE CAPTAIN at her wheel. He has not given up either
  const cap = placed(z, { turn: [0, 90, 0], at: [-12, SHIP.poop + .5, SHIP.mid] }), who = somebody({ hip: [0, 1.24, 0], neck: [0, 2.08, .08], look: [0, -.05, 1], elbows: [[.66, 1.72, .22], [-.68, 1.9, .24]],
        hands: [[.6, 1.5, .82], [-.56, 2, .82]], ...legs(.34) }); cap('Captain', 'sheet', who.bones);
  cap('Captain, black', 'spray-black', all([who.dark, moved(turned(0, 0, [[.36, 0], [.5, .1], [.3, .16], [.26, .42], [0, .46]], { sides: 3, from: 30, to: 390 }), { at: [0, 2.66, .1] }),
        turned(0, .02, [[.34, 1.0], [.3, 1.3], [.36, 1.9], [.2, 2.02]], { sides: 7 })]));
  cap('Her wheel', 'rail', all([tube({ closed: true, points: row(11, i => { const a = i / 11 * 6.2832; return [Math.cos(a) * .62, 1.6 + Math.sin(a) * .62, .9] as Point; }) }, .06, 4),
        ...row(4, i => { const a = i / 4 * Math.PI; return beam([Math.cos(a) * .86, 1.6 + Math.sin(a) * .86, .9], [-Math.cos(a) * .86, 1.6 - Math.sin(a) * .86, .9], .07, .07); })]), FLAT);
  cap('Her wheel', 'timber', beam([0, 0, 1.06], [0, 1.7, 1.06], .5, .22)); z.box('His box', { top: 'loose', side: 'loose-dark' }, [-11.7, SHIP.mid], [2, 1.8], SHIP.poop + .5, SHIP.poop - .02, SEEN);
  z.box('Captain, felt', { top: 'timber', side: 'timber' }, [-11.6, SHIP.mid], [1.8, 1.5], SHIP.poop + 2.8, SHIP.poop - .1, FELT);
  // THE MIRROR BALL hangs by one chain from the highest rib that is left, and still turns; what light there is it throws about like coins
  const hook = onRib(-1, -95.4, 57), mb: V = [hook[0], 7.6, -95.4]; z.wreck('Mirror ball', { does: 'turns', speed: 22, pivot: mb }, w => {
    const R = 1.55, S = 11, N = 7, tiles: Record<string, Surface[]> = { chrome: [], sheet: [], navy: [], 'ninth-pale': [] },
      at = (i: number, j: number): V => { const a = -Math.PI / 2 + Math.PI * j / N, b = i / S * 2 * Math.PI, c = Math.cos(a); return [mb[0] + Math.cos(b) * c * R, mb[1] + Math.sin(a) * R, mb[2] + Math.sin(b) * c * R]; };
    for (let j = 0; j < N; j++) for (let i = 0; i < S; i++) { const n = dice(i * 7.1 + j * 13.7), m = at(i + .5, j + .5);
      tiles[(i + j) % 2 ? n < .8 ? 'chrome' : 'navy' : n < .75 ? 'sheet' : 'ninth-pale'].push(patch(j === 0 ? [at(i, 0), at(i, 1), at(i + 1, 1)] : j === N - 1 ? [at(i, j), at(i, N), at(i + 1, j)] : [at(i, j),
          at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], minus(m, mb))); }
    for (const [paint, list] of Object.entries(tiles)) w.put('Mirrors', paint, all(list), SEEN);
    w.put('Glints', 'bulb', all(row(6, i => { const a = i * 2.4, r = R + .5 + dice(i) * 1.5, m: V = [mb[0] + Math.cos(a) * r, mb[1] + (dice(i + 4) - .5) * 3.2, mb[2] + Math.sin(a) * r], g = .2 + .3 * dice(i + 9),
          u: V = [-Math.sin(a), 0, Math.cos(a)], star = row(8, k => { const v = k / 8 * 6.2832, l = k % 2 ? g * .22 : g; return plus(plus(m, u, Math.cos(v) * l), [0, 1, 0], Math.sin(v) * l); }),
          o: V = [Math.cos(a), 0, Math.sin(a)]; return all([patch(star, o), patch([...star].reverse(), [-o[0], 0, -o[2]])]); })), FLAT);
    w.put('Chain', 'iron', beam([mb[0], mb[1] + R, mb[2]], [hook[0], hook[1], hook[2]], .09, .09, false), FLAT);
  });
}
/** LIGHTS, WORDS, GULLS, and what the skaters have rolled in. */
function dressing(site: Site, z: Zone): void {
  const { props } = site, rib = (e: number, i: number, a: number): Point => onRib(e, RIBS[i][0], a, -.4);
  for (const [a, b, sag] of [[onArch(127, .748, -.6), onArch(53, .748, -.6), 3.4], [onArch(161, .748, -1.2), rib(-1, 0, 27), .9], [rib(-1, 0, 27), rib(-1, 3, 27), 1.9], [onArch(17, .748, -1.2), rib(1, 0, 27), .9],
        [rib(1, 0, 27), rib(1, 2, 27), 1.5], [rib(1, 2, 27), [32, 6.4, -97.2], 1.4]] as const) props.stand(bulbs(a, b, sag), [0, 0, 0, 180]);
  // what they have written: over the floor that falls; before the arm's bed; and at the end of the wire
  props.stand(bedSheet([21.5, 3.3, -89.9], [18.4, 3.5, -80.9], 2.4, 'DANCE TIL YOU DROP'), [0, 0, 0, 180]);
  // (and on the back of the first, for whoever comes in by the eastern door: good advice)
  { const a: V = [18.4, 0, -80.9], d: V = [.326, 0, -.945], n: V = [.945, 0, .326], out: Surface[] = [], H = 1.2; let u0 = .8; for (const c of 'STAY DRY') { if (c === ' ') { u0 += .5; continue; } const u1 = u0, tip = (dice(u0 * 2) - .5) * .12;
      out.push(letter(c, H, (u, v) => { const p = plus(plus(a, d, u1 + u), n, .22); return [p[0], 1.32 + v + u * tip, p[2]]; }, n, .19)); u0 += NAME[c][0] * H + .3; } z.put('Good advice', 'spray-black', all(out), FLAT); }
  z.put('Sheet poles', 'new', all([beam([-12.6, h(-113.6) - .1, -113.7], [-12.5, 5.3, -113.7], .18), beam([-12.6, h(-120.2) - .1, -120.3], [-12.4, 5.1, -120.3], .18)]), { rock: true });
  props.stand(bedSheet([-12.45, 5, -120.2], [-12.5, 5.2, -113.8], 2.1, 'MIND THE ARM'), [0, 0, 0, 180]);
  props.stand(bedSheet([-18.4, 5.1, -137.75], [-10.2, 5.4, -137.7], 2.2, 'WE SAIL AT DAWN'), [0, 0, 0, 180]);
  { let x = 44.9; const out: Surface[] = []; for (const c of 'STOP') { const x0 = x, tip = (dice(x) - .5) * .12; out.push(letter(c, 3, (u, v) => [x0 + u, 4.9 + v + u * tip, -159.93], [0, 0, 1], .2));
      x += NAME[c][0] * 3 + .5; } z.put('Stop', 'spray-red', all(out), FLAT); }
  // an arrow on the ramp for whoever still asks
  { const { x } = ROAD, on2 = (a: number, q: number): V => [x + a, road(q) + .042, q]; z.put('Arrow', 'spray-red',
        all([patch([on2(-.32, -83.4), on2(.3, -83.6), on2(.26, -87.2), on2(-.28, -87.2)]), patch([on2(-1.15, -86.9), on2(1.1, -87.1), on2(.04, -89.4)])]), FLAT); }
  // THE CIRCUIT'S LINE, by hand, once round
  { const line = C.spline(([[24, -86.4], [15, -84.9], [6.4, -84.6]] as [number, number][]), { step: .7 }), way = (pts: [number, number][]): Curve => C.spline(pts, { step: .7 }), dash: Surface[] = [];
    for (const c of [line, way([[-16, -85.4], [-24, -87.2], [-31, -90.6], [-40, -90.9]]), way([[-34.6, -113.6], [-28, -115.4], [-20, -116.6], [-11, -117]]),
        way([[7, -116.8], [14, -117.4], [21, -118], [28, -116.4], [34, -112], [38.4, -106], [39, -100.4], [35.6, -93.8], [26, -88]])]) { const at = C.distances(c), long = at[at.length - 1];
      for (let s = .6, i = 0; s < long - 1.6; s += 3.4 + dice(i) * .4, i++) { const l = 1.4 + .5 * dice(s), a = C.pointAt(c, s, at), b = C.pointAt(c, s + l, at), d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
        n = [(b[2] - a[2]) / d * .1, -(b[0] - a[0]) / d * .1], o = (dice(s * 3) - .5) * .22; dash.push(patch([on(a[0] + n[0] + o, a[2] + n[1], .022), on(b[0] + n[0], b[2] + n[1] + o, .022),
        on(b[0] - n[0], b[2] - n[1] + o, .022), on(a[0] - n[0] + o, a[2] - n[1], .022)])); } } z.put('Race line', 'spray-white', all(dash), FLAT); }
  // THE FINISH, round the Skyway's mast, where the hairpin goes round them: the prizes, and those who watch
  const at = (x: number, q: number, b: number, size = 1): Stand => [x, h(q), q, b, size]; props.stand(SOFA, at(27.4, -102.2, 70)); props.stand(TABLE, at(25.6, -98.8, 120)); props.stand(BOOMBOX, at(29.4, -100.4, 100));
  props.stand(SPEAKERS, at(24.4, -104.8, 60)); props.stand(MEGAPHONE, at(28, -105.4, 300)); props.stand(DECKS, at(29.4, -103.8, 20)); props.stand(DRUM, at(24, -97.6, 40)); props.stand(DRUM_RED, at(22.9, -97, 0));
  // the chandelier hangs from the rib across from the mirror ball
  { const p = onRib(1, -100.4, 57, -.5); props.stand(CHANDELIER, [p[0], p[1] + .3, p[2], 40]); }
  // in the west, inside the Twin, only gulls
  props.stand(WHEEL_TUB_WRECK, at(-42.6, -107.4, 70), [-59.4, h(-98), -98.6, 200]); props.stand(NEST, [TWIN.at[0], h(TWIN.at[2]) + .75, TWIN.at[2], 30, .8]);
  props.stand(TYRES, at(-31.2, -119.4 + 1.6, 30), at(47.4, -92.4, 200)); props.stand(WEEDS, at(-46.6, -97.4, 10), at(-40.6, -96.6, 90, .8), at(-57, -88.4, 200), at(-31.4, -107.6, 40, .9), at(24.6, -110.4, 150),
      at(45.6, -104, 60), at(20.8, -116.6, 10, .7), at(-23.6, -103, 250, .8), at(10.9, -79, 80, .7), at(44.2, -80.4, 0, .9));
  const perch = (p: Point, b: number, up = 0): Stand => [p[0], p[1] + up, p[2], b]; props.stand(GULL, perch(onRib(-1, -105.4, 63, .4), 110), perch(onRib(1, -90.4, 61, .45), 230), perch(onArch(112, .985, .1), 200, .1),
      [SHIP.west + .1, SHIP.poop + 1.14, SHIP.mid - 4, 60], [73.6, FORE + 9.5, SHIP.mid - .5, 90], perch(onTwin(-8, 14.7, .1), 60, 1.96));
  props.stand(GULL_CROSS, perch(onRib(1, -100.4, 64, .4), 160), perch(onTwin(14, 14.7, .1), 200, 1.96), [-9.2, 8.4, SHIP.mid + 12, 0]);
  props.stand(GULL_FLYING, [-14, 26, -112, 40], [-4, 31, -120, 70, 1.1], [20, 27, -132, 200], [38, 22, -150, 120, 1.1], [-40, 19, -126, 300], [9, 24, -92, 160, .9], [-26, 23, -76, 250]);
  props.stand(SHOES, [-13, 12.9, -80.9, 30], [44.6, 8.5, -140.6, 120]);
  // kelp over the edges, and what else stands in the sea
  const hang = (x: number, q: number, b: number): Stand => [x, h(q) + .02, q, b]; props.stand(KELP, hang(-5.4, -66.6, 180), hang(3.6, -66.4, 180), hang(-40, -80, 180), hang(22.6, -78, 180), hang(12, -121.6, 0),
      hang(-14.6, -121.8, 0), hang(33, -117.2, 340), hang(50.6, -98, 90), hang(-57.4, -98.4, 265));
  props.stand(PILE_STUB, [16.4, SEA, -128.6, 40], [27.6, SEA, -131.4, 200, 1.1], [-16.4, SEA, -129.4, 300], [49.4, SEA, -129, 90, .9], [-33, SEA, -127, 10]);
  props.stand(PILE_CLUSTER, [23.4, SEA, -126.6, 60], [-26.8, SEA, -133.4, 130]);
}

export function pierhead(site: Site): void {
  deck(site.plan.zone('Head'));
  cellar(site.plan.zone('Under the stage'));
  balcony(site.plan.zone('Balcony'));
  circuit(site.plan.zone('Circuit'));
  const hall = site.plan.zone('Ballroom'); arch(hall); crown(hall); ribs(hall); clam(hall);
  ninth(site.plan.zone('Ninth arm'));
  dutchman(site.plan.zone('Dutchman'));
  twin(site.plan.zone('Twin'));
  cast(site, site.plan.zone('Who is still here'));
  dressing(site, site.plan.zone('Head, dressing'));
}
