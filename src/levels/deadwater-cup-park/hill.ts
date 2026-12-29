import { nailedBoards } from '../../parkKit/boards';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Stand, Zone } from '../../parkKit/plan';
import { ball, beam, cutout, disc, moved } from '../../parkKit/shapes';
import { stripe } from '../../parkKit/shore';
import { faced, merge, section, surface, tube, type Rib, type Surface } from '../../parkKit/surfaces';
import { BIGWHEEL, CREST, HILL, LIFT, SOUTH, TOWN, WALL, groundAt } from './lines';
import { BENCH, LAMP, LAMP_DEAD, RAILING_BROKEN, RAILING_PLAIN, RAILING_POST, TELESCOPE, TICKET_BOOTH } from './props/pier';
import { CONTROLS } from './props/rides';
import { BOOMBOX, DRUM, DRUM_RED, GULL, GULL_CROSS, MEGAPHONE, SCAFFOLD, SHOES, SOFA, SPEAKERS, TABLE, TYRES, WEEDS, bulbs, sheet } from './props/ruin';
import { FLAT, SEEN } from './props/props';
import { serpentsHead } from './serpents-head';
import type { Site } from './site';
import { RAD, dice, trestle, type XZ } from './works';

// THE HILL. Where everybody starts, and where everybody comes back to: the crest and the first hill, the ways up (the lift hill, and the one ride that still turns), the way down for whoever does not dare
// (the Exit), and the promenade under all of it, where the skaters have their camp. South of the Slot nothing ever burnt: here it is only old.

/** The crest: half as wide, and where it ends in the south, a hand's breadth before the wheel's tubs. */
const HALF = 7.5, BRINK = HILL.brink, [HX, HY, HZ] = BIGWHEEL.hub, [TW, TD] = BIGWHEEL.tub, STEP = .12, BOARD = HZ - TD / 2 - STEP;
/** The Exit's flights: between these two lines on the map, so many steps of this rise and run; their landings; and where the last of them ends in a roll-in. */
const FLIGHT = { north: 95.3, south: 101.2, steps: 22, rise: .25, run: .5 } as const, DROP = FLIGHT.steps * FLIGHT.rise, OUT = (FLIGHT.steps - 1) * FLIGHT.run;
const X1 = HALF + OUT, X2 = X1 + 8, X3 = X2 + OUT, X4 = 53.4, Y1 = CREST - DROP, Y2 = Y1 - DROP;
/** The street begins here: the gangway over the Slot, and the roll-in that runs out on to it: narrower by so much that whoever comes off a railing of the gangway passes beside it. */
const STREET = { x: 44.4, wide: 12.5, roll: 10 } as const, ROLL = section(Y2, 8, 4, 40), FOOT = 71, LIP2 = FOOT + ROLL.run;

// ---- small tools ------------------------------------------------------------------------------------------------------------------
type Bar = readonly [from: Point, to: Point, wide?: number, high?: number];
/** Beams from place to place, as one body. */
const beams = (z: Zone, name: string, paint: string, list: readonly Bar[], ends = false): void => {
  const s = surface(); for (const [a, b, wide = .36, high = wide] of list) merge(s, beam(a, b, wide, high, ends)); z.put(name, paint, s, SEEN);
};
const slab = (z: Zone, name: string, paint: string, side: string, x0: number, z0: number, x1: number, z1: number, y0: number, y1 = y0, thick = .5): void =>
  P.strip(z, name, paint, C.curve([[x0, y0, (z0 + z1) / 2], [x1, y1, (z0 + z1) / 2]]), z1 - z0, { thick, side });
/** A guard of boards along a line of its tops, so high over what it stands on; one grinds along it. */
const guard = (z: Zone, name: string, paint: string, tops: readonly Point[], high = .9): void => {
  const line = C.curve(tops); z.loft(name, paint, line, [[.13, -high - .3], [.13, 0], [-.13, 0], [-.13, -high - .3]]); z.rail(line, { bare: true, name: `${name}, top` });
};
/** A rail to grind, drawn with five sides; on posts so far apart, if it stands on any, as tall as `down`. */
function rail(z: Zone, name: string, line: Curve, radius: number, every = 0, down = 0): void {
  z.rail(line, { bare: true, name }); const s = tube(C.thinned(line, .012), radius, 5), at = C.distances(line), long = at[at.length - 1];
  const n = every ? Math.round((long - .5) / every) : -1;
  for (let i = 0; i <= n; i++) { const p = C.pointAt(line, .25 + (long - .5) * i / n, at); merge(s, tube(C.curve([p, [p[0], p[1] - down, p[2]]]), radius * .8, 4, false)); }
  z.put(name, 'rail', s, SEEN);
}
/** A flat piece inside corners that go round against the clock as one looks at it. */
const patch = (corners: readonly Point[]): Surface => {
  const s = surface(), [a, b, c] = corners, u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
  for (const p of corners) { s.positions.push(...p); s.normals.push(n[0] / l, n[1] / l, n[2] / l); s.uvs.push(p[0], p[2]); }
  for (let i = 1; i + 1 < corners.length; i++) s.indices.push(0, i, i + 1); return s;
};

/** Block letters as somebody paints them with a wide brush: how wide, and each stroke by its corners, in a cell one high. */
const GLYPHS: Readonly<Record<string, readonly [number, ...(readonly XZ[])[]]>> = (() => {
  const P0: XZ[] = [[0, 0], [0, 1], [.38, 1], [.56, .86], [.56, .6], [.38, .46], [0, .46]];
  return {
    A: [.68, [[0, 0], [.34, 1], [.68, 0]], [[.14, .34], [.54, .34]]], B: [.58, [[0, 0], [0, 1], [.38, 1], [.52, .87], [.52, .66], [.38, .53], [0, .53]], [[.38, .53], [.58, .38], [.58, .16], [.42, 0], [0, 0]]],
    C: [.6, [[.6, .8], [.44, 1], [.17, 1], [0, .78], [0, .22], [.17, 0], [.44, 0], [.6, .2]]], D: [.6, [[0, 0], [0, 1], [.36, 1], [.6, .76], [.6, .24], [.36, 0], [0, 0]]],
    E: [.52, [[.52, 1], [0, 1], [0, 0], [.52, 0]], [[0, .52], [.4, .52]]], F: [.5, [[.5, 1], [0, 1], [0, 0]], [[0, .52], [.38, .52]]],
    G: [.62, [[.6, .82], [.44, 1], [.17, 1], [0, .78], [0, .22], [.17, 0], [.46, 0], [.62, .18], [.62, .46], [.36, .46]]], H: [.6, [[0, 0], [0, 1]], [[.6, 0], [.6, 1]], [[0, .5], [.6, .5]]],
    I: [0, [[0, 0], [0, 1]]], K: [.6, [[0, 0], [0, 1]], [[.56, 1], [.02, .4]], [[.2, .58], [.6, 0]]], L: [.5, [[0, 1], [0, 0], [.5, 0]]], M: [.8, [[0, 0], [.06, 1], [.4, .34], [.74, 1], [.8, 0]]],
    N: [.6, [[0, 0], [0, 1], [.6, 0], [.6, 1]]], O: [.68, [[.34, 1], [.13, .92], [0, .7], [0, .3], [.2, 0], [.48, 0], [.68, .3], [.68, .7], [.5, .96], [.34, 1]]], P: [.56, P0],
    R: [.6, P0, [[.28, .46], [.6, 0]]], S: [.56, [[.55, .84], [.4, 1], [.16, 1], [.02, .84], [.03, .64], [.17, .54], [.42, .46], [.56, .33], [.55, .15], [.4, 0], [.14, 0], [0, .15]]],
    T: [.62, [[0, 1], [.62, 1]], [[.31, 1], [.31, 0]]], U: [.6, [[0, 1], [0, .22], [.18, 0], [.42, 0], [.6, .22], [.6, 1]]], V: [.64, [[0, 1], [.32, 0], [.64, 1]]],
    W: [.86, [[0, 1], [.2, 0], [.43, .7], [.66, 0], [.86, 1]]], Y: [.6, [[0, 1], [.3, .48], [.6, 1]], [[.3, .48], [.3, 0]]],
    '?': [.54, [[0, .8], [.16, 1], [.4, 1], [.54, .82], [.5, .6], [.27, .44], [.27, .3]], [[.27, .03], [.27, .09]]], 1: [.3, [[0, .78], [.26, 1], [.26, 0]]],
    2: [.58, [[0, .8], [.16, 1], [.42, 1], [.58, .82], [.56, .6], [0, 0], [.58, 0]]],
    3: [.56, [[0, .86], [.18, 1], [.4, 1], [.54, .84], [.5, .62], [.26, .53], [.52, .42], [.56, .2], [.4, 0], [.14, 0], [0, .16]]], 4: [.6, [[.46, 0], [.46, 1], [0, .3], [.6, .3]]],
    5: [.56, [[.52, 1], [.06, 1], [.02, .56], [.36, .6], [.56, .42], [.54, .16], [.36, 0], [.12, 0], [0, .14]]],
    6: [.56, [[.48, 1], [.16, .78], [0, .4], [.06, .1], [.24, 0], [.44, .06], [.56, .26], [.46, .48], [.2, .5], [.03, .34]]], 7: [.56, [[0, 1], [.56, 1], [.18, 0]]],
    8: [.56, [[.28, .54], [.06, .7], [.08, .92], [.28, 1], [.48, .92], [.5, .7], [.28, .54], [.02, .34], [.06, .08], [.28, 0], [.5, .08], [.54, .34], [.28, .54]]],
  };
})();
/** WRITTEN BY HAND on something flat, every letter a little crooked (`bend`: on something that curves its strokes get corners this far apart). `at` gives the place so far along the line from its middle and so far
 * up it (metres); it is read from the side on which up lies to the left of along. */
function written(z: Zone, name: string, paint: string, text: string, high: number, at: (u: number, v: number) => Point, { stroke: W = .17, gap = .24, seed = text.length, bend = 0 } = {}): void {
  const wide = [...text].reduce((w, c, i) => w + (c === ' ' ? .56 : GLYPHS[c][0] + W + (i && text[i - 1] !== ' ' ? gap : 0)), 0), s = surface(); let x = -wide / 2;
  [...text].forEach((c, i) => {
    if (c === ' ') { x += .56; return; } if (i && text[i - 1] !== ' ') x += gap;
    const [w, ...strokes] = GLYPHS[c], roll = (k: number): number => dice(seed * 17 + i * 5 + k) - .5, turn = roll(1) * .14, big = 1 + roll(2) * .12, up = roll(3) * .1, from = x; x += w + W;
    const place = ([a, b]: XZ): XZ => { const u = (a - w / 2) * big, v = (b - .5) * (1 - W) * big; return [(from + (w + W) / 2 + u - v * turn) * high, (.5 + up + v + u * turn) * high]; };
    for (const line of strokes) {
      const whole = line.map(place), p = bend ? whole.flatMap((q, k): XZ[] => {
        const b = whole[k + 1]; if (!b) return [q]; const m = Math.max(1, Math.round(Math.hypot(b[0] - q[0], b[1] - q[1]) / bend));
        return Array.from({ length: m }, (_, j) => [C.lerp(q[0], b[0], j / m), C.lerp(q[1], b[1], j / m)]);
      }) : whole;
      const n = p.length, loop = Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 1e-6, first = s.positions.length / 3;
      const way = (k: number): XZ => { const [a, b] = [p[k], p[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      p.forEach((q, k) => {
        const a = k ? way(k - 1) : loop ? way(n - 2) : way(0), b = k < n - 1 ? way(k) : loop ? way(0) : a, m: XZ = [-(a[1] + b[1]), a[0] + b[0]], l = Math.hypot(...m) || 1;
        const half = W * high / 2 / Math.max(.5, (m[0] * -b[1] + m[1] * b[0]) / l), end = loop ? 0 : (k === 0 ? -1 : k === n - 1 ? 1 : 0) * W * high * .45;
        for (const e of [-1, 1]) { s.positions.push(...at(q[0] + m[0] / l * half * e + a[0] * end, q[1] + m[1] / l * half * e + a[1] * end)); s.normals.push(0, 0, 0); s.uvs.push(0, 0); }
      });
      for (let k = 0; k + 1 < n; k++) { const r = first + k * 2; s.indices.push(r, r + 2, r + 3, r, r + 3, r + 1); }
    }
  });
  // (at a sharp corner a stroke may fold over itself: all of it looks at the reader)
  const [o, u, v] = [at(0, 0), at(1, 0), at(0, 1)].map(p => [...p]), a = u.map((q, i) => q - o[i]), b = v.map((q, i) => q - o[i]);
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n);
  s.normals = s.normals.map((_, i) => n[i % 3] / l); z.put(name, paint, faced(s), FLAT);
}

// ---- the way down ------------------------------------------------------------------------------------------------------------------
/** A slope of ply along a line, so wide, with the old rails along its edges. It gets thin towards its foot, and has no end there: an upright one, however low, is a wall to whoever goes on down past it. */
function slope(z: Zone, name: string, line: Curve, wide: number): void {
  const at = C.distances(line), end = at[at.length - 1], half = wide / 2;
  z.loft(name, ['new', 'ply', 'new', 'timber'], line, (_t, _p, i): Rib[] => { const d = Math.min(.45, .02 + (end - at[i]) * .2); return [[half, -d], [half, 0], [-half, 0], [-half, -d]]; }, { crease: 12, caps: false });
  for (const side of ['left', 'right'] as const) rail(z, `${name}, ${side} rail`, C.raise(C.offset(line, half - .14, side), .13), .085);
}
/** A BENT of the crest and the first hill, so wide at its top and so tall, at each of these places (the middle of its top): two raking posts and a plumb one, a bar and braces in each storey but the lowest. That is open: one
 * rides through under all of it. */
function bent(z: Zone, half: number, tall: number, places: readonly Stand[]): void {
  z.repeat(places, (w, [x, y, q]) => {
    const at = (e: number, down: number): Point => [x + e * (half + down * .095), y - down, q], n = Math.max(1, Math.round((tall - 6.4) / 5.8)), step = (tall - 6.4) / n;
    const list: Bar[] = [-1, 0, 1].map(e => [at(e, 0), at(e, tall + .4), .5]);
    for (let k = 0; k <= n; k++) list.push([at(-1, k * step + .22), at(1, k * step + .22), .34, .44]);
    for (let k = 0; k < n; k++) for (const e of [-1, 1]) list.push([at(e * (k % 2), k * step + .5), at(e * ((k + 1) % 2), (k + 1) * step), .24, .28]);
    for (const e of [-1, 1]) list.push([at(e, tall - 4.2), at(e * .66, tall - 6.2), .24, .28], [at(0, tall - 4.2), at(e * .34, tall - 6.2), .24, .28]);
    beams(w, 'Bents', 'timber-green', list);
  });
}
function firstHill(z: Zone): void {
  slope(z, 'First hill', C.thinned(HILL.line, .012), 13); slab(z, 'Crest', 'ply', 'new', -HALF, BRINK, HALF, BOARD - .3, CREST);
  const foot = HILL.line.points[24][2], under = (q: number): number => (q - foot) * Math.tan(40 * RAD) - .5;
  bent(z, 6.4, 23.5, [[0, CREST - .5, BRINK - .35, 180], ...[95.2, 101, 106.6].map((q): Stand => [0, CREST - .5, q, 180])]);
  bent(z, 6.2, 18.9, [[0, under(81.6), 81.6, 180]]); bent(z, 6.2, 13, [[0, under(74), 74, 180], [0, under(66.6), 66.6, 180]]);
  // (from bent to bent, along both flanks)
  const flank = (e: number, down: number, q: number): Point => [e * (6.4 + down * .095), CREST - .5 - down, q], step = 17.1 / 3;
  beams(z, 'Crest, bars', 'timber-green', [-1, 1].flatMap(e => [1, 2, 3].flatMap((k): Bar[] => [
    [flank(e, k * step + .22, BRINK - .35), flank(e, k * step + .22, 106.6), .3, .4], [flank(e, (k - 1) * step + .6, k % 2 ? BRINK : 106.4), flank(e, k * step, k % 2 ? 106.4 : BRINK), .22, .28],
  ])));
  // what one reads when it is too late: painted on the ply, just beyond the brink
  const q0 = 79.4, y0 = (q0 - foot) * Math.tan(40 * RAD) + .02, c = Math.cos(40 * RAD), s = Math.sin(40 * RAD);
  written(z, 'Too late', 'spray-red', 'TOO LATE', 1.6, (u, v) => [u, y0 - (v - .8) * 2.2 * s + .025 * c, q0 - (v - .8) * 2.2 * c - .025 * s]);
}
/** What the start is worn by: the tracks of everybody who has dropped in here, all of them to one place. */
function tracks(z: Zone): void {
  const s = surface(), all = [[-6.2, 99.6, -.7, 1.4, .055], [-4.6, 101.4, -.2, 1.1, .045], [-1.9, 103.4, -1, -.7, .06], [4.9, 100.6, .9, -1.2, .055], [6.6, 97.8, .5, -1.7, .045], [5.9, 104.6, 1.5, -.4, .04]] as const;
  for (const [x0, q0, x1, bow, wide] of all) {
    const p = Array.from({ length: 9 }, (_, i): Point => { const t = i / 8; return [C.lerp(x0, x1, t ** .8) + Math.sin(t * Math.PI) * bow, CREST + .022, C.lerp(q0, BRINK + .06, t)]; });
    const w = (k: number): number => wide * Math.min(1, .25 + k * .3);
    for (let i = 0; i < 8; i++) { const [a, b] = [p[i], p[i + 1]]; merge(s, patch([[a[0] - w(i), a[1], a[2]], [a[0] + w(i), a[1], a[2]], [b[0] + w(i + 1), b[1], b[2]], [b[0] - w(i + 1), b[1], b[2]]])); }
  }
  z.put('Tracks', 'new', faced(s), FLAT);
}
/** One flight of the Exit, going east from its top edge: steps above, and under them a slope of boards. */
function flight(z: Zone, name: string, x: number, y: number): void {
  const { steps, rise, run, north, south } = FLIGHT, ribs: Rib[] = [[0, 0], [.015, 0]], paints = ['deck-pale'];
  for (let k = 0; k < steps; k++) { ribs.push([k * run + .015, -(k + 1) * rise]); paints.push('timber-white'); if (k < steps - 1) { ribs.push([(k + 1) * run + .015, -(k + 1) * rise]); paints.push('deck-pale'); } }
  ribs.push([(steps - 1) * run + .015, -steps * rise - .5], [0, -.95]);
  z.loft(name, [...paints, 'timber-white', 'timber-white', 'timber-white'], C.curve([[x, y, south], [x, y, north]]), ribs, { crease: 10, capPaint: 'timber-white' });
}
function exit(z: Zone): void {
  const { north, south } = FLIGHT;
  flight(z, 'Exit, first flight', HALF, CREST); slab(z, 'Exit, first landing', 'ply', 'new', X1, north, X2, south, Y1);
  flight(z, 'Exit, second flight', X2, Y1); slab(z, 'Exit, last landing', 'ply', 'new', X3, LIP2, X4, south + .9, Y2);
  guard(z, 'Exit guard', 'timber-white', [[HALF + .1, CREST + .9, north - .13], [X1, Y1 + .9, north - .13], [X2, Y1 + .9, north - .13], [X3, Y2 + .9, north - .13]]);
  guard(z, 'Exit guard south', 'timber-white', [[X2 - 1.4, Y1 + .9, south + .13], [X2, Y1 + .9, south + .13], [X3, Y2 + .9, south + .13]]);
  guard(z, 'Landing guard', 'new', [[X3, Y2 + .9, south + .77], [X4 - .2, Y2 + .9, south + .77]]);
  guard(z, 'Landing guard west', 'new', [[X3 + .13, Y2 + .9, north - .3], [X3 + .13, Y2 + .9, LIP2 + .13], [STREET.x - STREET.roll / 2, Y2 + .9, LIP2 + .13]]);
  // (the outer corner is cut off by a guard that turns whoever comes round too wide)
  guard(z, 'Landing guard east', 'new', [[STREET.x + STREET.roll / 2 + .1, Y2 + .9, LIP2 + .1], [X4 - 1.6, Y2 + .9, LIP2 + 1.2], [X4 - .2, Y2 + .9, LIP2 + 3.2]]);
  // THE BANNISTER: what was the handrail of the Exit is one grind of ninety metres now, down both flights, round the bend and out on to the street
  const mid = (north + south) / 2, R = 7, turn = X3 + 3, down = (q: number, step = .05): number => { let k = 0; for (let l = 0; l < ROLL.length; l += step) if (ROLL.at(l).x <= q - FOOT) k = ROLL.at(l).y; return k; };
  const bend = C.circle(turn, mid - R, R, { y: Y2 + .85, from: 90, to: 0, step: 1.2 }).points, last = [90.4, 88.6, 86, 82, 78, 75.4, 73.4].map((q): Point => [turn + R, down(q) + .85, q]);
  rail(z, 'The Bannister', C.curve([[HALF - 1.4, CREST + .85, mid], [HALF, CREST + .85, mid], [X1, Y1 + .85, mid], [X2, Y1 + .85, mid], [X3, Y2 + .85, mid], ...bend, ...last, [turn + R, .62, 70.6]]), .075, 3.6, .85);
  slope(z, 'Exit roll-in', C.curve(Array.from({ length: 15 }, (_, i): Point => { const q = ROLL.at(ROLL.length * (1 - i / 14)); return [STREET.x, q.y + .02, FOOT + q.x]; })), STREET.roll);
  // (to whoever comes back from the pier the roll-in is a wall with writing on it)
  const face = (u: number, v: number): Point => { const { x, y, slope } = ROLL.at(4.6 + v); return [42.95 - u, y + .02 + .03 * Math.cos(slope), FOOT + x - .03 * Math.sin(slope)]; };
  written(z, 'Way up', 'spray-red', 'WAY UP', 1.16, (u, v) => face(u, 1.5 + v * 1.25));
  const arrow = [[[-2.2, .56], [1.5, .5], [1.5, .76], [-2.2, .84]], [[2.4, .64], [1.1, 1.36], [.92, 1.1], [1.7, .64]], [[2.4, .64], [1.7, .64], [.96, .16], [1.14, -.08]]] as const;
  z.put('Way up', 'spray-red', arrow.map(corners => patch(corners.map(([u, v]) => face(u, v)))), FLAT);
  // THE SIGN at the end of the Exit. To whoever does not make the bend it is no wall
  z.wreck('Come again', { does: 'smashes', speed: 9 }, w => {
    const a = LIP2 + 3.4, b = south + .9; nailedBoards(w, 'Boards', [X4, Y2, a], [X4, Y2, b], 4.6, { paints: ['white', 'cream', 'white', 'plaster'], wide: .86, gap: .06, crooked: .5, seed: 4 });
    for (const [text, y] of [['COME', 2.62], ['AGAIN', .72]] as const) written(w, text, 'red', text, 1.35, (u, v) => [X4 - .24, Y2 + y + v, (a + b) / 2 + u]);
  });
  beams(z, 'Sign posts', 'timber-white', [[[X4 + .2, Y2 - .9, LIP2 + 3.2], [X4 + .25, Y2 + 5.1, LIP2 + 3.2], .26], [[X4 + .2, Y2 - .9, south + .98], [X4 + .3, Y2 + 4.9, south + .98], .26]], true);
  // what carries it: plumb posts, all of one length (they go on into the ground), and bars from one to the next
  const N = north + .25, S = south - .32, B = BOARD - .7, T = south + .4, L = LIP2 + .3, M = down(83.6, .1) - .5;
  const posts: readonly (readonly [number, number, number])[] = [
    [12.7, 20.4, N], [12.7, CREST - .6, B], [25.5, Y1 - .5, N], [25.5, CREST - .6, B], [36.2, Y2 - .5, N], [36.2, Y2 - .5, T], [44.6, Y2 - .5, T], [53, Y2 - .5, T],
    [53, Y2 - .5, N], [39.8, Y2 - .5, L], [49, Y2 - .5, L], [39.8, M, 83.6], [49, M, 83.6],
  ];
  z.repeat(posts.map(([x, y, q]): Stand => [x, y, q, 180]), (w, [x, y, q]) => beams(w, 'Exit posts', 'timber-green', [[[x, y, q], [x, y - 24.4, q], .46]]));
  beams(z, 'Exit bars', 'timber-green', [
    // (either side of the way to the wheel they stand wide apart, under a deep beam: there one turns in)
    [[12.7, 20.1, N], [12.7, 20.1, S]], [[12.7, 12.6, N], [12.7, 12.6, B], .4, .7], [[12.7, 12.8, S], [12.7, CREST - .6, S], .4], [[25.5, Y1 - .7, N], [25.5, Y1 - .7, S]],
    [[25.5, 12.6, N], [25.5, 12.6, B], .4, .7], [[25.5, 12.8, S], [25.5, CREST - .6, S], .4], [[12.7, 8.6, N], [12.7, 12.4, N + 3.6], .26], [[12.7, 8.6, B], [12.7, 12.4, B - 3.6], .26],
    [[25.5, 8.6, N], [25.5, 12.4, N + 3.6], .26], [[25.5, 8.6, B], [25.5, 12.4, B - 3.6], .26], [[12.7, CREST - .85, B], [25.5, CREST - .85, B], .4, .6], [[36.2, Y2 - .75, T], [53, Y2 - .75, T], .34, .5],
    [[39.8, Y2 - .7, L], [49, Y2 - .7, L], .34, .5], [[39.8, M - .2, 83.6], [49, M - .2, 83.6]], [[36.2, 6.4, N], [36.2, 6.4, T]], [[53, 6.4, N], [53, 6.4, T]], [[39.8, 6.4, L], [49, 6.4, L], .3],
    [[12.7, 19.8, N], [12.7, 13.2, S], .22], [[12.7, 13.2, S], [12.7, CREST - 1, B], .22], [[25.5, 13.2, N], [25.5, Y1 - .9, S], .22], [[25.5, CREST - 1, S], [25.5, 13.2, B], .22],
    [[25.5, 12.6, S], [36.2, 6.4, T], .24], [[25.5, 12.6, N], [36.2, 6.4, N], .24], [[36.2, 6.4, T], [44.6, Y2 - .8, T], .24], [[44.6, Y2 - .8, T], [53, 6.4, T], .24], [[36.2, Y2 - .9, N], [36.2, 6.6, T], .22],
    [[53, 6.6, N], [53, Y2 - .9, T], .22], [[39.8, 6.6, 83.6], [39.8, Y2 - .9, L], .22], [[49, 6.6, 83.6], [49, Y2 - .9, L], .22],
  ]);
}

// ---- the ways up -------------------------------------------------------------------------------------------------------------------
/** THE LIFT HILL, on the back of the sea serpent, whose head is the crest: it comes up out of the promenade beside the track, hump after hump, sawn out of boards. */
function liftHill(site: Site, z: Zone): void {
  const [a, b] = [LIFT.points[0], LIFT.points[LIFT.points.length - 1]], at = (t: number): Point => [C.lerp(a[0], b[0], t), C.lerp(a[1], b[1], t), a[2]], rise = Math.atan2(b[1] - a[1], b[0] - a[0]);
  trestle(site, z, 'Lift hill', C.curve([0, .036, .2, .4, .6, .8, .964, 1].map(at)), { wide: 5.4, foot: groundAt, deck: 'deck-pale-uv', legless: [[0, 99]] });
  // (its bents are braced from the top down, and open below: under the higher half of it one rides from the sea side of the promenade to the road)
  const S = 5.4, leg = (x: number, y: number, q: number, e: number, down: number, over = 0): Point => [x + over, y - down, q + e * (2.4 + down * .09)];
  const storeys = ([, y]: Stand): number => Math.max(0, Math.floor((y - 3.6) / S)), high = (x: number): number => C.lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
  const places = [-79, -71.2, -63.4, -55.6, -47.8, -40, -32.2, -24.4, -16.6].map((x): Stand => [x, high(x) - .42, a[2], 180]);
  z.repeat(places, (w, [x, y, q]) => beams(w, 'Lift posts', 'timber-white', [-1, 1].map((e): Bar => [leg(x, y, q, e, 0), leg(x, y, q, e, 23), .42])));
  for (const n of [0, 1, 2, 3]) z.repeat(places.filter(p => storeys(p) === n), (w, [x, y, q]) => {
    const list: Bar[] = n ? [] : [[leg(x, y, q, -1, .3), leg(x, y, q, 1, 3.2), .2, .24], [leg(x, y, q, 1, .3), leg(x, y, q, -1, 3.2), .2, .24]];
    for (let k = 0; k < n; k++) {
      const e = k % 2 ? 1 : -1, low = (k + 1) * S; list.push([leg(x, y, q, e, k * S + .3), leg(x, y, q, -e, low), .2, .24], [leg(x, y, q, -1, low), leg(x, y, q, 1, low), .28, .34]);
      for (const f of [-1, 1]) list.push([leg(x, y, q, f, low, -3.9), leg(x, y, q, f, low, 3.9), .2, .26]);
    }
    beams(w, `Lift braces ${n}`, 'timber-white', list);
  });
  // it has not lifted anybody since. (Whoever has a run at the boards comes through, and so does whoever comes down)
  const gx = -85.4, gy = high(gx); z.wreck('Out of order', { does: 'smashes', speed: 5 }, w => {
    nailedBoards(w, 'Out of order', [gx, gy, a[2] - 2.6], [gx, gy, a[2] + 2.6], 3, { paints: ['loose-pale', 'loose', 'loose-dark'], wide: .74, gap: .1, crooked: .8, seed: 9 });
    for (const [text, y] of [['OUT OF', 1.55], ['ORDER', .32]] as const) written(w, text, 'spray-red', text, .98, (u, v) => [gx - .24, gy + y + v, a[2] + u]);
  });
  beams(z, 'Barricade posts', 'new', [-2.62, 2.62].map((e): Bar => [[gx + .3, gy - .2, a[2] + e], [gx + .36, gy + 3.4, a[2] + e * 1.02], .24]), true);
  /** A place on its side: so far up the slope, and so far off it. */
  const on = (s: number, off: number): XZ => [a[0] + Math.cos(rise) * s - Math.sin(rise) * off, a[1] + Math.sin(rise) * s + Math.cos(rise) * off], Q = a[2] + 2.92;
  const arc = (s: number, off: number, rx: number, ry: number, from: number, to: number, n: number): XZ[] =>
    Array.from({ length: n + 1 }, (_, i) => { const q = (from + (to - from) * i / n) * RAD; return on(s + Math.cos(q) * rx, off + Math.sin(q) * ry); });
  const flat = (w: Zone, name: string, paint: string, outline: readonly XZ[], thick = .16, out = 0): void => {
    const c = cutout(outline, thick); for (const s of [c.front, c.edge, c.back]) w.put(name, paint, moved(s, { at: [0, 0, Q + thick + out] }), SEEN);
  };
  const hump = (w: Zone, s: number, k: number): void => {
    flat(w, 'Serpent', 'green-trim', [...arc(s, -.7, 5 * k, 5.6 * k, 0, 180, 12), ...arc(s, -.7, 2.7 * k, 3.1 * k, 180, 0, 8)]);
    flat(w, 'Serpent, belly', 'plaster', [...arc(s, -.7, 3.5 * k, 3.95 * k, 4, 176, 8), ...arc(s, -.7, 2.68 * k, 3.08 * k, 176, 4, 8)], .2, -.02);
    const out = (q: number, rx: number, ry: number): XZ => on(s + Math.cos(q * RAD) * rx * k, -.7 + Math.sin(q * RAD) * ry * k);
    for (const q of [128, 98, 68, 38]) flat(w, 'Serpent, spikes', 'mustard', [out(q + 9, 4.86, 5.45), out(q + 6, 6.5, 7.2), out(q - 9, 4.86, 5.45)], .1, .03);
  };
  const place = (s: number, k: number): Stand => { const p = on(s, 0); return [p[0], p[1], Q, 180, k]; };
  z.repeat([place(30, 1), place(15.5, .74), place(45.5, 1.12), place(62, 1.2)], w => hump(w, 30, 1));
}
/** A place on a round about the wheel's hub: 0 degrees is east, 90 up. */
const onWheel = (deg: number, r: number, q: number): Point => [HX + Math.cos(deg * RAD) * r, HY + Math.sin(deg * RAD) * r, q];
/** ONE OF ITS TUBS, open to the north, hung at this place. */
function tub(w: Zone, i: number, x: number, y: number): void {
  // (the sixth was missing: this one the skaters made)
  const made = i === 5, coat = made ? 'ply' : (['wheel-green', 'red', 'mustard', 'navy'] as const)[i % 4], trim = made ? 'new' : 'white-trim', awning = made ? 'tarp' : coat;
  const low = y - BIGWHEEL.hang, N = HZ - TD / 2, S = HZ + TD / 2, eave = low + 3.5, tip = low + 4.9;
  w.box('Floor', { top: made ? 'ply' : 'deck-pale', side: trim }, [x, HZ], [TW, TD], low, low - .1);
  w.put('Floor', trim, patch([[x - TW / 2, low - .1, N], [x + TW / 2, low - .1, N], [x + TW / 2, low - .1, S], [x - TW / 2, low - .1, S]]));
  w.box('Back', { top: trim, side: coat }, [x, S - .07], [TW, .14], low + 1.25, low - .1);
  for (const e of [-1, 1]) w.box('Side', { top: trim, side: coat }, [x + e * (TW / 2 - .07), HZ - .07], [.14, TD - .14], low + 1.05, low - .1);
  const posts = [-1, 1].flatMap(e => [-1, 1].map(f => tube(C.curve([[x + e * (TW / 2 - .08), low + 1, HZ + f * (TD / 2 - .11)], [x + e * 1.6, eave + .12, HZ + f * 1.68]]), .055, 3, false)));
  w.put('Posts', 'iron', [...posts, tube(C.curve([[x, y, N - .02], [x, y, S + .02]]), .09, 4, false)], SEEN);
  // its canopy: a tent of eight strips with a scallop to each; one sees up into it
  const rim = (k: number): Point => { const q = (k + .5) * 45 * RAD; return [x + Math.cos(q) * 2.62, eave, HZ + Math.sin(q) * 2.75]; };
  for (const k of [0, 1]) {
    const over = surface(), under = surface();
    for (let j = k; j < 8; j += 2) {
      const a = rim(j), b = rim(j + 1), hem = (p: Point): Point => [C.lerp(p[0], (a[0] + b[0]) / 2, .22), eave - .4, C.lerp(p[2], (a[2] + b[2]) / 2, .22)];
      for (const f of [[[x, tip, HZ], b, a], [a, b, hem(b), hem(a)]] as Point[][]) { merge(over, patch(f)); merge(under, patch([...f].reverse().map(([u, v, q]): Point => [u, v - .05, q]))); }
    }
    w.put(`Canopy ${k}`, k ? trim : awning, over, SEEN); w.put(`Canopy ${k}, inside`, k ? trim : awning, under, SEEN);
  }
  w.put('Lamp', 'bulb', moved(ball([.25, .32, .25], { sides: 5, rings: 2 }), { at: [x, y - .4, HZ] }), FLAT);
  written(w, 'Number', made ? 'spray-black' : 'white-trim', `${i + 1}`, .72, (u, v) => [x - u, low + .28 + v, S - .165]);
}
/** THE WHEEL THAT STILL TURNS. Eight tubs, a sun with its tongue out for a hub, and a van on a heap of tyres that drives all of it. */
function wheel(site: Site, z: Zone): void {
  const { r, hang, tubs, every } = BIGWHEEL, y = HY - r, low = y - hang, N = HZ - TD / 2, S = HZ + TD / 2, NORTH = N - .05, REAR = S + .05;
  // (each is drawn where it is when the level begins: the first at the bottom, the others behind it)
  for (let i = 0; i < tubs; i++) { const [px, py] = onWheel(-90 - i * 360 / tubs, r, HZ); z.wreck(`Tub ${i + 1}`, { does: 'circles', pivot: [px, py, HZ], hub: [HX, HY, HZ], every }, w => tub(w, i, px, py)); }
  // ---- what turns with them: two hoops, the northern one so thin that it passes between the tubs and whoever stands before them; spokes; the sun
  z.wreck('Wheel', { does: 'turns', speed: 360 / every, axis: [0, 0, 1], pivot: [HX, HY, HZ] }, w => {
    const ring = (n: number, round: number): Curve => ({ closed: true, points: Array.from({ length: n }, (_, i): Point => [Math.cos(i * 2 * Math.PI / n) * round, Math.sin(i * 2 * Math.PI / n) * round, 0]) });
    const hoop = (round: number, bar: number, flat: number, q: number, n: number): Surface => moved(tube(ring(n, round), bar, 4), { size: [1, 1, flat], at: [HX, HY, q] });
    w.put('Hoops', 'wheel', [hoop(r, .2, .19, NORTH, 26), hoop(r, .24, .42, REAR + .05, 26), hoop(5.2, .15, .4, REAR + .03, 16)], SEEN);
    beams(w, 'Spokes', 'wheel', Array.from({ length: 8 }, (_, i): Bar => [onWheel(22.5 + i * 45, .9, NORTH), onWheel(22.5 + i * 45, r - .1, NORTH), .15, .055]));
    beams(w, 'Spokes behind', 'wheel-green', Array.from({ length: 8 }, (_, i): Bar => [onWheel(i * 45, .9, REAR + .02), onWheel(i * 45, r - .1, REAR + .02), .26, .12]));
    w.put('Drum', 'wheel-red', tube(C.curve([[HX, HY, N - .12], [HX, HY, S + .16]]), 1.15, 10), SEEN);
    const lit = surface(), dead = surface(); for (let i = 0; i < 16; i++) merge(i % 7 === 3 ? dead : lit, moved(ball(.25, { sides: 5, rings: 3 }), { at: onWheel(i * 22.5 + 11.25, r + .32, NORTH) }));
    w.put('Bulbs', 'bulb', lit, FLAT); w.put('Dead bulbs', 'bulb-dead', dead, FLAT);
    // THE SUN: it has been going round since 1958 and is sick of it. (It looks north: `a` runs to its own left.)
    const F = N - 1.42, star = (n: number, r0: number, r1: number): XZ[] => Array.from({ length: n }, (_, i) => { const q = i * 360 / n * RAD, o = i % 2 ? r0 : r1; return [Math.cos(q) * o, Math.sin(q) * o]; });
    const face = (name: string, paint: string, outline: readonly XZ[], thick: number, q: number): void => {
      const c = cutout(outline, thick); for (const s of [c.front, c.edge, c.back]) w.put(name, paint, moved(s, { turn: [0, 180, 0], at: [HX, HY, q] }), SEEN);
    };
    face('Sun, rays', 'red', star(24, 2.35, 3.15), .12, F + .12); face('Sun', 'mustard', star(16, 2.2, 2.2), .16, F);
    const dot = (paint: string, a: number, b: number, size: number, out: number): void => w.put(`Sun ${paint}`, paint, disc([HX - a, HY + b, F - out], [0, 0, -1], size, .01, 9, false), FLAT);
    for (const e of [-1, 1]) {
      for (const [i, size] of [.66, .46, .3, .13].entries()) dot(i % 2 ? 'night' : 'white-trim', e * .82, .55, size, .02 + i * .03);
      dot('rose', e * 1.42, -.42, .34, .02);
    }
    const mouth = [[-1, -.72], [-.62, -.5], [-.24, -.82], [.16, -.56], [.56, -.86], [.98, -.6]] as const, lip = ([a, b]: XZ, thick: number): Point => [HX - a, HY + b + thick, F - .05];
    for (let i = 0; i < 5; i++) { const [a, b] = [mouth[i], mouth[i + 1]]; w.put('Sun, mouth', 'night', patch([lip(b, .09), lip(a, .09), lip(a, -.09), lip(b, -.09)]), FLAT); }
    w.put('Sun, tongue', 'rose', patch(([[.12, -.62], [.16, -1.34], [.42, -1.66], [.74, -1.5], [.84, -1.2], [.72, -.7]] as const).map(([a, b]): Point => [HX - a, HY + b, F - .02])), FLAT);
  });
  // ---- what stands: its two trestles, the axle, the step up, the fence
  const foot = 7.6, in2 = (h: number): number => foot * (1 - h / HY), F2 = N - .85, B2 = S + .95, legs = (q: number): Bar[] => [-1, 1].map((e): Bar => [[HX + e * foot, -.1, q], [HX + e * .2, HY + .3, q], .55, .5]);
  const across = (e: number, y0: number, y1: number, q: number, wide = .24, high = wide): Bar => [[HX - e * in2(y0), y0, q], [HX + e * in2(y1), y1, q], wide, high];
  beams(z, 'Wheel trestles', 'mustard', [...legs(F2), ...legs(B2), across(1, 7.2, 7.2, F2, .3, .4), across(1, 7.2, 7.2, B2, .3, .4), across(1, 1.4, 7.2, B2), across(-1, 1.4, 7.2, B2)], true);
  z.put('Axle', 'iron', tube(C.curve([[HX, HY, F2 - .5], [HX, HY, B2 + .5]]), .36, 8), SEEN);
  for (const e of [-1, 1]) for (const q of [F2, B2]) z.box('Wheel feet', { top: 'concrete', side: 'concrete-dark' }, [HX + e * foot, q], [1.5, 1.3], .5, -.1);
  const top = low + .1, wide = 5, near = BOARD - 5, foot0: Point = [HX - wide - 1.6, .01, BOARD], foot1: Point = [HX + wide + 1.6, .01, BOARD], edge0: Point = [HX - wide, top, BOARD], edge1: Point = [HX + wide, top, BOARD];
  z.box('Wheel stage', { top: 'concrete', side: 'concrete-dark' }, [HX, HZ + .1], [23, TD + .44], .16, -.2);
  z.ground('Boarding ramp', 'ply', C.plot(foot0, [foot0[0], .01, near], [foot1[0], .01, near], foot1, edge1, edge0), [], { spacing: 1e3 }); z.face('Boarding ramp', 'new', C.curve([foot0, edge0, edge1, foot1]), 0, 'right');
  written(z, 'Mind the gap', 'spray-red', 'MIND THE GAP', .86, (u, v) => { const q = BOARD - .6 - (.86 - v) * 1.3; return [HX - u, C.lerp(top, .01, (BOARD - q) / 5) + .022, q]; });
  // (from the tub at its highest one rolls on to the crest)
  slab(z, 'Gangway', 'ply', 'new', HALF, FLIGHT.south, 12.4, BOARD, CREST, CREST - .05); guard(z, 'Gangway guard west', 'new', [[HALF, CREST + .8, BOARD - .14], [12.8, CREST + .75, BOARD - .14]]);
  slab(z, 'Gangway, end', 'ply', 'new', 12.4, FLIGHT.south, HX + 5.5, BOARD, CREST - .05, CREST - .1);
  guard(z, 'Gangway guard', 'new', [[HX + 5.37, CREST + .8, FLIGHT.south + .2], [HX + 5.37, CREST + .8, BOARD - .1]]);
  site.props.stand(RAILING_PLAIN, ...[7, 11, 15, 19, 23, 27, 31].map((x): Stand => [x, 0, 113.8, 180]), ...[6.9, 10.4, 27.8, 31.2].map((x): Stand => [x, 0, N - .3, 0]),
    ...[-5.4, -1.4, 2.6, 5.5].map((x): Stand => [x, CREST, BOARD - .45, 0]));
  // the bars that kept the queue in line are what one comes to it by
  rail(z, 'Queue rail', C.curve([[-3.4, .7, 96.7], [9.6, .7, 96.7]]), .07, 3.2, .7); rail(z, 'Queue rail, second', C.curve([[.8, .7, 99.9], [11.6, .7, 99.9]]), .07, 3.4, .7);
  // the old board that hangs in its trestle says one thing, and the skaters another
  const plate: Point[] = [[HX - 3.5, 8.05, F2 - .4], [HX + 3.5, 7.75, F2 - .4], [HX + 3.6, 9.75, F2 - .4], [HX - 3.4, 9.95, F2 - .4]];
  z.put('Closed', 'wheel-red', patch([...plate].reverse()), SEEN); z.put('Closed, back', 'timber', patch(plate.map(([a, b, q]): Point => [a, b, q + .06])), SEEN);
  written(z, 'Closed, letters', 'white-trim', 'CLOSED', 1.3, (u, v) => [HX - u * 1.02 - .1, 8.2 + v + u * .035, F2 - .43]);
  const nailed: Point[] = [[HX - .1, 9.3, F2 - .5], [HX + 3.3, 9.62, F2 - .5], [HX + 3.15, 11.05, F2 - .5], [HX - .2, 10.7, F2 - .5]];
  z.put('Not', 'ply-dark', patch([...nailed].reverse()), SEEN); z.put('Not, back', 'new', patch(nailed.map(([a, b, q]): Point => [a, b, q + .05])), SEEN);
  written(z, 'Not, letters', 'spray-black', 'NOT', 1.05, (u, v) => [HX - u + 1.55, 9.66 + v - u * .1, F2 - .53], { stroke: .21 });
}
/** THE VAN on its tyres: its back wheel turns the big one, by a rope that goes once round it. */
function engine(site: Site, z: Zone): void {
  const [wx, wy, q] = [36, 1.34, HZ + TD / 2 + .42], b = .62, d = [wx - HX, wy - HY], long = Math.hypot(...d), way = Math.atan2(d[1], d[0]) / RAD, open = Math.acos((11.7 - b) / long) / RAD;
  const on = (cx: number, cy: number, r: number, a: number): Point => [cx + Math.cos(a * RAD) * r, cy + Math.sin(a * RAD) * r, q];
  z.put('Rope', 'timber-pale', [-1, 1].map(e => tube(C.curve([on(HX, HY, 11.7, way + e * open), on(wx, wy, b, way + e * open)]), .06, 4, false)), SEEN);
  z.wreck('Driving wheel', { does: 'turns', speed: 360 / BIGWHEEL.every * 11.7 / b, axis: [0, 0, 1], pivot: [wx, wy, q] }, w => {
    w.put('Tyre', 'night', tube(C.curve([[wx, wy, q - .16], [wx, wy, q + .3]]), .72, 9), SEEN); w.put('Hub', 'white-trim', disc([wx, wy, q - .17], [0, 0, -1], .36, .02, 5, false), FLAT);
  });
  const at = (x: number, y: number): XZ => [wx - 1.5 + x, y + .82];
  const body = (name: string, paint: string, outline: readonly XZ[]): void => { const c = cutout(outline, 2.5); for (const s of [c.front, c.edge, c.back]) z.put(name, paint, moved(s, { at: [0, 0, q + 2.8] }), SEEN); };
  body('Van', 'tarp', [at(0, .1), at(.75, .1), at(.95, .75), at(2.05, .75), at(2.25, .1), at(4.2, .1), at(4.4, .7), at(5.4, .7), at(5.6, .1), at(6.2, .1), at(6.3, 1.2), at(0, 1.2)]);
  body('Van, top', 'white', [at(0, 1.2), at(6.3, 1.2), at(6, 1.55), at(5.35, 2.5), at(4.95, 2.7), at(.3, 2.7), at(0, 2.4)]);
  for (const side of [0, 1]) for (const [x0, x1, x2] of [[.35, 1.7, 1.7], [1.95, 3.3, 3.3], [3.55, 5.6, 5.05]]) {
    const p = [at(x0, 1.5), at(x1, 1.5), at(x2, 2.4), at(x0, 2.4)].map(([x, y]): Point => [x, y, q + (side ? 2.82 : .28)]); z.put('Van, windows', 'glass-dark', patch(side ? p : p.reverse()), FLAT);
  }
  // (its face looks east, down the road: a pane, two lamps, a bumper)
  const [w0, w1] = [q + .52, q + 2.58], [a0, a1] = at(5.97, 1.66), [b0, b1] = at(5.47, 2.4); z.put('Van, windows', 'glass-dark', faced(patch([[a0, a1, w1], [a0, a1, w0], [b0, b1, w0], [b0, b1, w1]])), FLAT);
  z.put('Van, lamps', 'white-trim', [q + .8, q + 2.3].map(d => disc([at(6.28, 0)[0], at(0, .82)[1], d], [1, 0, 0], .27, .05, 8, false)), FLAT);
  z.box('Van, bumper', { top: 'white-trim', side: 'white-trim' }, [at(6.36, 0)[0], q + 1.55], [.2, 2.7], at(0, .42)[1], at(0, .16)[1], { solid: false });
  z.box('Van, felt', { top: 'tarp', side: 'tarp' }, [wx + 1.6, q + 1.55], [6.2, 2.5], 3.4, 0, { visible: false, shadow: false });
  site.props.stand(TYRES, [wx + 3.5, -.45, q + .9, 184], [wx + 3.4, -.5, q + 2.3, 90]); site.props.stand(DRUM, [wx - 1.9, 0, q + 1.9, 20]); site.props.stand(CONTROLS, [11.6, 0, 103.4, 70]);
}

// ---- the promenade, and the Slot between town and pier -----------------------------------------------------------------------------------------------
/** THE WAVE in its paving: a band of sea-green that runs the whole length of the promenade, in and out between the legs of the coaster. Whoever follows it gets through. */
const WAVE: Curve = C.spline([
  [-108, 88], [-94, 86], [-80, 84], [-64, 86.4], [-50, 89.6], [-39.6, 88.8], [-34, 84.6], [-29, 80], [-20, 78], [0, 77.8], [13, 78.4],
  [24, 78.6], [30.6, 82], [34, 88], [38.6, 94.6], [46, 97.4], [56, 98.4], [68, 101], [80, 107], [94, 109.4], [108, 101],
], { step: 3 });
function promenade(site: Site, z: Zone): void {
  const E = TOWN.side, at = C.distances(WAVE);
  // (its face towards the beach is the sea wall, which below.ts stands under this very line; only the slipway's cut is walled here)
  z.ground('Promenade', 'promenade', C.plot([-E, 0, WALL], [82, 0, WALL], [82, 0, 104], [93, 0, 104], [93, 0, WALL], [E, 0, WALL], [E, 0, TOWN.front], [-E, 0, TOWN.front]), [], { spacing: 1e3 });
  for (const [x, side] of [[82, 'right'], [93, 'left']] as const) z.face('Promenade', 'seawall', C.curve([[x, 0, 104], [x, 0, WALL]]), -8, side);
  for (const [name, paint, shift, wide] of [['Wave', 'basin', 0, 2.2], ['Wave, edge', 'concrete-pale', 1.7, .5], ['Wave, edge', 'concrete-pale', -1.7, .5]] as const)
    stripe(z, name, paint, C.offset(WAVE, (_t, _p, i) => shift + Math.sin(at[i] / 12 * Math.PI * 2) * .5, 'right'), wide, .02);
  for (const [x, down, q0, q1] of [[-113.6, 'left', 82, 106], [113.6, 'right', 88, 110]] as const)
    P.ramp(z, x < 0 ? 'West quarter' : 'East quarter', 'ply', C.straight([x, 3.4, q0], [x, 3.4, q1], 6), { down, to: 0, foot: 3.1, deck: 1.6, deckPaint: 'ply', side: 'new' });
  { const arc = section(3.4, 3.1, 0, 90), mid = (l: number): Point => { const { x, y, slope } = arc.at(l); return [arc.run - x + .03 * Math.sin(slope), y + .03 * Math.cos(slope), 0]; };
    written(z, 'Other end', 'spray-black', 'OTHER END', 1.75, (u, v) => { const [x, y] = mid(1.55 + v); return [-113.6 + x, y, 94 - u]; }, { bend: .5 });
    written(z, 'Dead end', 'spray-black', 'DEAD END', 1.75, (u, v) => { const [x, y] = mid(1.55 + v); return [113.6 - x, y, 99 + u]; }, { bend: .5 }); }
  // THE TARGET, and THE BACKSTOP: whoever comes through the sign at the end of the Exit comes down before it, and it sends him back the way he came, under the Exit and to the wheel
  for (const [r, paint, y] of [[5.2, 'spray-white', .04], [3.9, 'spray-red', .06], [2.5, 'spray-white', .08], [1.2, 'spray-red', .095]] as const)
    z.ground(`Target ${r}`, paint, C.circle(69, 98.2, r, { y, pieces: r > 3 ? 20 : 12 }), [], { spacing: 1e3, solid: false, shadow: false });
  P.ramp(z, 'Backstop', 'ply', C.curve([[81.7, 4.8, 105], [81.7, 4.8, 97.5], [81.7, 4.8, 90]]), { down: 'left', to: 0, foot: 4.4, deck: .28, deckPaint: 'new', side: 'new' });
  written(z, 'You again', 'spray-black', 'YOU AGAIN?', 1.75, (u, v) => [82, 1.3 + v + u * .02, 97.5 - u]);
  // the bandstand's floor, all that is left of it: low, round, as wide as anybody can roll on two wheels. And the long seat along the road
  const [bx, bz] = [-82, 78.6]; z.block('Bandstand', { top: 'deck-cream', side: 'concrete-pale' }, C.circle(bx, bz, 5.4, { y: .25, pieces: 20 }), 0);
  z.rail(C.circle(bx, bz, 5.38, { y: .25, pieces: 20 }), { bare: true, name: 'Bandstand edge' });
  const star = Array.from({ length: 16 }, (_, i): Point => { const q = i * 22.5 * RAD, r = i % 2 ? 1.7 : i % 4 ? 3.4 : 4.7; return [bx + Math.cos(q) * r, .27, bz + Math.sin(q) * r]; });
  z.ground('Bandstand star', 'basin-deep', { closed: true, points: star }, [], { spacing: 1e3, solid: false, shadow: false });
  // (its band has not missed an evening since)
  const band = [-64, -40, 12, 38, 62].map((a, i): Stand => [bx + Math.sin(a * RAD) * 4.4, .27, bz - Math.cos(a * RAD) * 4.4, a + 180 + (i % 3 - 1) * 9, 1.25 + .2 * (i % 2)]);
  site.props.stand(GULL, ...band, [bx + .3, .27, bz + .2, 356, 1.75]); site.props.stand(GULL_CROSS, [bx - 1.1, .27, bz - 4.3, 150, 1.4]);
  P.ledge(z, 'Long seat', { top: 'concrete-pale', side: 'concrete' }, C.curve([[-88, .5, 112.4], [-24, .5, 112.4]]), { width: 1.1, base: 0 });
  site.props.stand(LAMP, ...[-100, -76, -52, -28, 60, 84, 106].map((x): Stand => [x, 0, 114.2, 0])); site.props.stand(LAMP_DEAD, [-4, 0, 114.2, 0]);
  site.props.stand(TICKET_BOOTH, [68.6, 0, 84.4, 150]);
  // where nobody drops in, the old railing still stands along the wall, with one thing or another to look out from. And weeds in the cracks
  const along = (from: number, n: number, skip: readonly number[] = []): Stand[] => Array.from({ length: n }, (_, i): Stand => [from + 2 + i * 4, 0, WALL + .4, 180]).filter((_, i) => !skip.includes(i));
  site.props.stand(RAILING_PLAIN, ...along(-118, 3), ...along(94.4, 5, [2]));
  site.props.stand(RAILING_BROKEN, [104.4, 0, WALL + .4, 180]); site.props.stand(RAILING_POST, [94.4, 0, WALL + .4, 180], [-106, 0, WALL + .4, 180]);
  site.props.stand(BENCH, [-110, 0, 75.6, 0], [108.6, 0, 75.4, 8], [99.6, 0, 76, 352]); site.props.stand(TELESCOPE, [-104.6, 0, 73.2, 12], [104, 0, 73.4, 340]);
  const weeds = [[-96.4, 111.2], [-61, 110.6], [-34.6, 104.8], [-12.4, 106], [-116.2, 79], [58.4, 112], [76, 113.6], [79.8, 78], [96.4, 86], [101.6, 113.2], [115.8, 84], [-70.6, 101.8], [9.4, 87.4], [-9.4, 80]];
  site.props.stand(WEEDS, ...weeds.map(([x, q], i): Stand => [x, 0, q, i * 77 % 360, .9 + .35 * (i % 3)]));
}
/** A pole with a pennant on it, or what the wind has left of one. */
const flag = (z: Zone, name: string, cloth: string, [x, y, q]: Point, tall: number, long = 1.9): void => {
  z.put('Flagpoles', 'timber-pale', tube(C.curve([[x, y - .3, q], [x + .05, y + tall, q]]), t => .075 - .035 * t, 5), SEEN);
  z.quad(name, cloth, [[x + .08, y + tall - 1.15, q], [x + long, y + tall - .82, q - .12], [x + long, y + tall - .52, q - .12], [x + .08, y + tall - .1, q]]);
};
/** Arrows from a spray can, each at its place and pointing to its bearing: this way back up. */
function arrows(z: Zone): void {
  const s = surface(); for (const [x, q, way] of [[46.6, 74, 214], [37.4, 86.6, 232], [29.6, 95.4, 222], [22.6, 101.2, 214], [-47, 80, 140], [-14, 91.6, 118], [2, 97.2, 98], [75.6, 104.4, 262]] as const) {
    const [ax, az] = P.bearing(way), at = (u: number, v: number): Point => [x + ax * v - az * u, .024, q + az * v + ax * u];
    for (const p of [[at(-.16, -1.5), at(.16, -1.5), at(.13, .5), at(-.19, .5)], [at(-.95, .1), at(-.62, -.1), at(.12, 1.25), at(-.1, 1.5)], [at(.62, -.16), at(.92, .06), at(.06, 1.5), at(-.12, 1.2)]]) merge(s, patch(p));
  }
  z.put('Arrows', 'spray-red', faced(s), FLAT);
}
function camp(site: Site, z: Zone): void {
  site.props.stand(SCAFFOLD, [-64, 0, 86.4, 100]); sheet([-66.2, 6.5, 84.2], [-66.2, 6.5, 88.8], 1.7, 'SIGN  HERE')(z);
  site.props.stand(TABLE, [-58, 0, 92.4, 20]); site.props.stand(SPEAKERS, [-70.4, 0, 92.6, 330], [-52.6, 0, 93.4, 10]);
  site.props.stand(MEGAPHONE, [-60.8, 0, 80.6, 250]); site.props.stand(SOFA, [-47.4, 0, 93.8, 350]); site.props.stand(TYRES, [-44.6, 0, 92.6, 30]);
  site.props.stand(BOOMBOX, [31.4, 0, 102.6, 340]); site.props.stand(DRUM_RED, [33.4, 0, 103.8, 0]);
  const pennants = [
    ['cloth-red', [-7.3, CREST, 106.9], 6.4], ['cloth-mustard', [6.9, CREST, 106.8], 5.2], ['cloth-green', [HX + 5.4, CREST - .1, 101.5], 5.8], ['cloth-red', [X2 + .1, Y1, 101.5], 5],
    ['cloth-mustard', [X4 - .1, Y2, LIP2 + 3], 6.4],
  ] as const;
  pennants.forEach(([cloth, at, tall], i) => flag(z, `Pennant ${i + 1}`, cloth, at, tall));
  // the starter's corner, on the crest: a sofa with the whole park before it
  site.props.stand(SOFA, [-4.6, CREST, 105.2, 8]); site.props.stand(SPEAKERS, [-1.2, CREST, 105.6, 350]); site.props.stand(SHOES, [25.5, 12.8, 98.4, 90]);
  for (const [a, b] of [[[12.7, 12, 95.6], [25.5, 12, 95.6]], [[25.5, 12, 95.6], [36.2, 7.4, 96]], [[36.2, 7.4, 96], [53, 7.4, 96]]] as const) bulbs(a, b, 1.2)(z);
}
function slot(site: Site, z: Zone): void {
  slab(z, 'Street gangway', 'deck-pale-uv', 'timber-white', STREET.x - STREET.wide / 2, SOUTH - .5, STREET.x + STREET.wide / 2, WALL + .5, .03, .03, .6);
  slab(z, 'West gangway', 'deck-pale-uv', 'timber-white', -51.6, SOUTH - .5, -42.6, WALL + .5, .03, .03, .6);
  // THE HOARDING: boards nailed up where no gangway leads over. It says what it is. (They reach up to .6 m past their ends: whoever grinds a gangway's railing must not touch them)
  const Q = SOUTH - .16, some = (...list: readonly number[]): Stand[] => list.map(x => [x, 0, Q, 180]);
  for (const [name, paint, seed, places] of [['Hoarding', 'loose-green', 7, some(-76.5, -62.7, -38, -24.5, -10.8, 26.2)], ['Hoarding too', 'loose', 13, some(-69.4, -56.1, -31.2, 10.8, 33.6)]] as const)
    z.repeat(places, (w, [x]) => w.wreck(name, { does: 'smashes', speed: 6 },
      v => nailedBoards(v, name, [x - 3.3, 0, Q], [x + 3.3, 0, Q], 3, { paints: ['loose', 'loose-pale', paint, 'loose-dark'], wide: .62, gap: .13, seed })));
  z.repeat([-79.9, -73, -66, -59.4, -52.7, -41.4, -34.6, -27.8, -21.3, -14.3, -7.3, 7.3, 14.8, 22, 29.9, 37.1].map((x, i): Stand => [x, 0, Q - .3, 180 + (i % 3 - 1) * 5]),
    (w, [x, y, q]) => beams(w, 'Hoarding posts', 'timber-pale', [[[x, y - .3, q], [x + .06, 3.35, q - .05], .26, .22], [[x, 2.3, q - .1], [x, .05, q - 1.5], .16, .18]], true));
  z.wreck('No really', { does: 'smashes', speed: 6 }, v => {
    nailedBoards(v, 'No really', [-21.1, 0, Q], [-14.5, 0, Q], 3, { paints: ['loose', 'loose-pale'], wide: .66, gap: .1, crooked: .7, seed: 21 });
    written(v, 'No really, letters', 'spray-red', 'NO REALLY', .95, (u, w) => [-17.8 + u, 1.2 + w - u * .02, Q + .24]);
  });
  // the gangways' railings, one line along the top of each. (The street's end well before the town: along the wall's coping one grinds past them, over
  // the gangway and on to the coping behind it. The west ones end well before the pier, where the pool's coping is near)
  for (const [x, q, name] of [[STREET.x - STREET.wide / 2 + .2, SOUTH + .3, 'Street'], [STREET.x + STREET.wide / 2 - .2, SOUTH + .3, 'Street, east'], [-51.4, SOUTH + 2.8, 'West'], [-42.8, SOUTH + 2.8, 'West, east']] as const) {
    site.props.stand(RAILING_PLAIN, [x, .03, q, 90], [x, .03, q + 3.9, 90]); z.rail(C.curve([[x, 1.8, q - 2], [x, 1.8, q + 5.9]]), { bare: true, name: `${name} railing` });
  }
  z.wreck('Keep out', { does: 'smashes', speed: 6 }, v => {
    nailedBoards(v, 'Keep out', [15.1, 0, Q], [21.7, 0, Q], 3, { paints: ['loose-pale', 'loose'], wide: .7, gap: .06, crooked: .6, seed: 3 });
    written(v, 'Keep out, letters', 'spray-red', 'KEEP OUT', 1.2, (u, w) => [18.4 + u, 1 + w, Q + .24]);
  });
}

export function hill(site: Site): void {
  promenade(site, site.plan.zone('Promenade'));
  const z = site.plan.zone('Hill'); firstHill(z); tracks(z); exit(z); liftHill(site, z); serpentsHead(site.plan.zone('Serpent head'));
  const w = site.plan.zone('Big wheel'); wheel(site, w); engine(site, w); slot(site, site.plan.zone('Slot')); camp(site, site.plan.zone('Camp')); arrows(z);
}
