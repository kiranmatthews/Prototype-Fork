import * as THREE from 'three';
import type { CustomComponent } from '../level';
import { BEACH, GARDEN as A, HIGH, LINE, SHORE as S, STEP } from './shore-thing-course';
import { along, clamp, mix, near, planks, shape, sheet, smooth, within, type P } from './shore-thing-kit';

// SHORE THING, THE LAND. The blocks of the course are felt and not drawn; what is under his feet here lies two centimetres lower
// and runs on from there, out into the bay in front and up into the trees behind. One height for every place, three times over: `beach`
// for the way up the west beach, `land` for the north shore seen from the side, `garden` for the way down the east coast at the end.
//
// Nothing on the camera's side of the line comes higher than his feet, so all of that falls toward the bay, and a step up is worn
// back there: it must never stand between him and the camera while he is still at the foot of it.
export const LAND: CustomComponent[] = [];
const add = (...x: CustomComponent[]): void => { LAND.push(...x); };
export const SEA = -.62;
type Knots = readonly (readonly [number, number])[];
const wetSand = (y: number, k: P = [1, 1, 1]): P => { const wet = smooth(-.3, -2.3, y); return [k[0] * mix(1, .74, wet), k[1] * mix(1, .68, wet), k[2] * mix(1, .5, wet)]; };
const SAND = { materialStyle: 'unity-sand', beachSand: true } as const;

// ================================================================ up the beach ==
const wander = (z: number): number => 1.1 * Math.sin(z * .085) + .5 * Math.sin(z * .21 + 1);
/** Across the beach: up into the trees on the left, level where he walks, down under the water on the right. */
const SHELF: Knots = [[-60, 8], [-46, 6], [-30, 4.2], [-20, 2.8], [-14, 1.6], [-11.4, .8], [-9.8, .22], [-8.6, 0], [0, 0], [8, 0], [9.2, -.04], [10.6, -.32], [12.6, -.72], [16, -1.35], [21, -2.1], [28, -3], [38, -4.3], [60, -6]];
/** Along it: what the ledge and the three steps after it add. */
const rise = (z: number): number => z > -BEACH.ledge ? 0 : BEACH.ledgeY + STEP * BEACH.steps.filter(d => -z > d).length;
export const beach = (x: number, z: number): number => { const px = x > 9 ? x - wander(z) * smooth(9, 15, x) : x, up = rise(z); return along(SHELF, px) + up * (1 - smooth(9.6, 13 + up * 1.7, x)) - .02; };
const ACROSS = [...SHELF.map(k => k[0]), 11.6, 14, 18].sort((a, b) => a - b);
function strand(z0: number, z1: number, x0: number, x1: number, nm: string, step: number, more: Partial<CustomComponent> = {}): void {
  const X = ACROSS.filter(x => x >= x0 && x <= x1), rows = Math.max(1, Math.round((z0 - z1) / step));
  add(sheet(rows, X.length - 1, (i, j) => { const z = mix(z0, z1, i / rows); return [X[j], beach(X[j], z), z]; }, 5.4, 'sunny-sand', '#ffffff', nm, { ...SAND, tint: p => wetSand(p[1]), ...more }));
}
/** Everything he climbs up here, one upright face after the other: how far up the beach. */
export const FACES = [BEACH.ledge, ...BEACH.steps];
const EDGE = .004, NORTHEND = BEACH.court + 1, ends = [-56, ...FACES, NORTHEND];
// (what the water runs up on is ground to it, and only that)
for (let k = 1; k < ends.length; k++) { const z0 = k > 1 ? -ends[k - 1] - EDGE : 56, z1 = k < ends.length - 1 ? -ends[k] + EDGE : -NORTHEND, step = k > 1 ? 2.4 : 3.4;
  strand(z0, z1, -60, 8, 'Sand', step); strand(z0, z1, 8, 60, 'Sand into the water', Math.min(step, 2.4), { solid: true, grp: 1 }); }
for (const d of FACES) add(sheet(3, 40, (i, j) => { const x = mix(-60, 15, j / 40); return [x, mix(beach(x, -d + EDGE) - .3, beach(x, -d - EDGE) + .01, i / 3), -d]; }, 5, 'treehouse-stone', '#d8c19a', 'Face of a ledge'));

// ================================================================ along the shore ==
/** The rock he is thrown up beside begins a little behind the wall that he feels, or he would be half inside it: boards on top of it reach out as far as that. */
const CLIFF = S.sail[1] + .95;
/** The ground on the line, with its steps. Under a roof it is the floor. */
const TOP: Knots = [[-60, HIGH], [S.pond[0], HIGH], [S.pond[0], S.bedY], [S.pond[1], S.bedY], [S.pond[1], HIGH], [S.cave[0], HIGH], [S.cave[0], S.caveY], [S.ride[0], S.caveY], [S.ride[1], S.pierY], [S.pier, S.pierY], [S.pier, S.rideY], [S.step, S.rideY], [S.step, S.stepY],
  [CLIFF, S.stepY], [CLIFF, S.topY], [S.log[0], S.topY], [S.log[0], S.midY], [S.log2[0], S.midY], [S.log2[0], S.poolY], [S.lip, S.poolY], [S.lip, 1.6], [S.out, 1.6], [S.out, S.ridgeY], [S.down[0], S.ridgeY], [S.down[1], S.dipY], [S.kick, S.edgeY], [S.kick, S.lowY],
  [S.high, S.lowY], [S.high, S.highY], [S.climb[0], S.highY], [S.climb[1], A.y[0]], [1000, A.y[0]]];
export const top = (x: number): number => { for (let i = 1; i < TOP.length; i++) if (x < TOP[i][0]) { const [a, va] = TOP[i - 1], [b, vb] = TOP[i]; return mix(va, vb, clamp((x - a) / (b - a || 1))); } return A.y[0]; };
/** The hill behind him, ten metres in. */
const HILL: Knots = [[-60, 9], [44, 8.4], [101, 8.2], [123, 9], [127, 13], [157, 13.4], [166, 6], [175, 1.5], [303, 1.4], [311, 8], [320, 13], [416, 13], [428, 11], [494, 10.4], [506, 8], [569, 7], [610, 6.6], [650, 5], [668, 3], [700, 2.4], [776, 2.6], [796, 7], [812, 9.4], [848, 13], [1000, 13]];
/** How it falls toward the camera, metres down for metres out. */
const FALL: Readonly<Record<string, Knots>> = {
  court: [[3, 0], [26, 0]], garden: [[3, 0], [4.2, .3], [8, 1.9], [12, 3.7], [18, 6.6], [26, 10]], cliff: [[3, 0], [3.4, .5], [4.4, 5], [6.4, 10], [10, 13], [26, 15]],
  beach: [[3, 0], [6, .2], [8.6, .62], [12, 1.2], [18, 2.2], [26, 3.6]], cave: [[3, 0], [4.6, .3], [7.5, 1.5], [10.5, 2.75], [18, 4.2], [26, 5.6]], foot: [[3, 0], [8, .5], [14, 1.6], [26, 4]], bight: [[3, 0], [5.5, .3], [8.5, 1.5], [14, 3], [26, 6]], sand: [[3, 0], [8, .12], [14, .05], [20, -.25], [30, -1], [46, -2]],
};
const FRONT: readonly (readonly [number, string])[] = [[-60, 'court'], [11, 'court'], [30, 'garden'], [117, 'garden'], [123, 'cliff'], [128, 'cave'], [159, 'cave'], [169, 'beach'], [310, 'beach'], [315, 'cliff'], [414, 'cliff'], [422, 'garden'], [552, 'garden'], [557, 'foot'], [595, 'foot'], [616, 'garden'], [650, 'garden'], [664, 'beach'], [792, 'beach'], [801, 'garden'], [1000, 'garden']];
function fall(x: number, d: number): number {
  for (let i = 1; i < FRONT.length; i++) if (x < FRONT[i][0]) { const [a, ka] = FRONT[i - 1], [b, kb] = FRONT[i]; return mix(along(FALL[ka], d), along(FALL[kb], d), smooth(a, b, x)); }
  return along(FALL.garden, d);
}
// (down the east coast: `u` is how far beside the middle of the way, to the right, and `g` how far down it from the line)
/** The middle of it. */
const TERRACES: Knots = [[-100, A.y[0]], ...A.ramps.flatMap((g, i): [number, number][] => [[g, A.y[i]], [g, A.y[i + 1]]]), [A.steps, A.y[3]], [A.steps + A.stepsRun, A.y[4]], [A.last, A.y[4]], [A.last, A.y[5]], [2000, A.y[5]]];
/** Beside the way the edges of the terraces are banks that have slipped long ago. */
const eased = (g: number): number => { let v = 0; for (let k = -4; k <= 4; k++) v += along(TERRACES, g + k * 2.4) / 9; return v; };
/** What the bank comes down to, how the ground climbs into the trees, and how the last beach runs out into the other sea. */
const EAST: Knots = [[14, 1.2], [18, .55], [21, -.05], [24, -.75], [29, -1.9], [36, -3.2], [46, -5], [70, -8]], WEST: Knots = [[5.4, 0], [6.6, .22], [9, .7], [13, 1.5], [20, 3.1], [32, 6], [46, 8]], NORTH: Knots = [[0, .1], [7, -.06], [14, -.42], [22, -1], [36, -2.1], [60, -4.2], [100, -8]];
export function garden(u: number, g: number): number {
  // (where the way comes in from the shore it is level as far as the slanting fence, and the hill begins behind that)
  const hill = smooth(1.2, 11, g - 1.65 - clamp((u + 20) / 15) * 15), rough = u > 0 ? 1 : Math.max(hill, smooth(3.4, 8, -g));
  const w = Math.abs(u), mid = along(TERRACES, g), y = mix(mid, eased(g), smooth(5.7, 9.6, w)), wild = (.3 * Math.sin(u * .27 + 1) * Math.sin(g * .19) + .13 * Math.sin(g * .53 + u * .4)) * smooth(6.4, 12, w) * rough;
  let h = (u > 0 ? mix(y, along(EAST, u), smooth(7, 21, u)) : y + hill * along(WEST, w) * (1 - .93 * smooth(A.last - 24, A.last + 16, g))) + wild * (u > 16 ? .4 : 1);
  if (g > A.gate) h = Math.min(h, along(NORTH, g - A.gate) + wild * .3); if (g < -3) h -= along(FALL.garden, -g) * clamp((h + 3) / 15);
  return h - .03;
}
const ripple = (x: number, d: number): number => .22 * Math.sin(x * .31) * Math.sin(d * .27 + 1) + .12 * Math.sin(x * .83 + d * .4);
/** `d` metres from the line toward the camera (or, below nothing, away from it). */
export function land(x: number, d: number): number {
  if (x < 14 && d > 4) return mix(shore(x, d), beach(x, LINE + d), smooth(6, 16, d) * (1 - smooth(9, 14, x))) - .16 * Math.max(0, d - 16); // (tucked under the edge of the sand)
  if (x > SEAM - 18) return mix(shore(x, d), garden(x - A.x, -d) + top(x) - A.y[0], smooth(SEAM - 18, SEAM, x));
  return shore(x, d);
}
/** The same line for what lies in front of it: before the old terrace the garden is down at the foot of a wall. */
const TERRACE = [S.lip - 13.4, S.out + 8.4] as const, FOOT = 1.7;
/** The sand lies a hand lower beside the planks. */
const boards = (x: number): number => .09 * within(x, S.planks[0] + 1, S.planks[1] - 4, 2);
/** Where the shore seen from the side ends and the way down the east coast begins. */
export const SEAM = 846;
const below = (x: number): number => x > TERRACE[0] && x < TERRACE[1] ? FOOT : top(x);
/** A face that he comes up against is cut back toward the eye, or it would stand in front of him while he goes up it. */
const CUT_BACK = [S.step, CLIFF], cutBack = (x: number, d: number): number | null => { for (const k of CUT_BACK) if (x >= k && x < k + (d - 1.7) * .62) return top(k - .1); return null; };
function shore(x: number, d: number): number {
  const cut = cutBack(x, d); if (cut !== null) return cut - fall(x, d) - .03;
  if (d >= 0) return (d > 3.01 ? near(below, x, (d - 3) * .7, Math.min) : top(x)) - fall(x, d) + ripple(x, d) * smooth(3.4, 7, d) - .03 - boards(x);
  const b = -d, wild = ripple(x, b) * smooth(3.4, 7, b);
  const hill = mix(near(top, x, Math.max(0, b - 3) * .5, Math.max), along(HILL, x), smooth(3.2, 9.5, b)) + 3.6 * smooth(12, 42, b) + wild;
  // The pool under the fall reaches back into the hill.
  const pond = within(x, S.pond[0] + .4, S.pond[1] - .4, 2.6) * (1 - smooth(12, 15, b));
  return mix(hill, S.bedY - .2, pond) - .03;
}
const OUT = [44, 34, 26, 20, 15, 11, 8, 6, 4.8, 4, 3.4, 3, 1.6, 0, -1.6, -3, -3.6, -5, -7.5, -11, -14, -18, -24, -36, -60];
/** One stretch of it in one cloth. The steps are where the course has them, and upright: one that ends at a step ends on its own
 *  level, or the solid sand would run up the face like a ramp. */
function stretch(x0: number, x1: number, tex: string, color: string, tile: number, nm: string, more: Parameters<typeof sheet>[7] = {}, rows: readonly number[] = OUT): void {
  const X = new Set<number>([x0, TOP.some(([k]) => k === x1) ? x1 - .004 : x1]); for (let x = x0; x < x1; x += 2.4) X.add(x); for (const [k] of TOP) if (k > x0 && k < x1) { X.add(k - .004); X.add(k + .004); } for (const k of CUT_BACK) if (k >= x0 && k < x1) for (const by of [.9, 1.8, 3]) X.add(k + by);
  const list = [...X].sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > .006 || TOP.some(([k]) => Math.abs(k - x) < .005));
  add(sheet(rows.length - 1, list.length - 1, (i, j) => [list[j], land(list[j], rows[i]), LINE + rows[i]], tile, tex, color, nm, more));
}
/** Lightest along the way, deeper down the bank and back under the trees: the eye stays where he is. */
const shade = ([x, , z]: P): P => { const d = z - LINE, k = d > 0 ? 1 - .42 * smooth(3.4, 12, d) : 1 - .34 * smooth(5, 15, -d); return x < 14 ? [1, 1, 1] : [k * .98, k, k * .94]; };
const MOSS = '#ecf3cf', GREEN = { tint: shade }, shoreSand = { ...SAND, tint: (p: P): P => wetSand(p[1]) };
stretch(-60, 14, 'coast-moss', MOSS, 8, 'Under the first trees', GREEN, [18, 16, 13, 9.6, ...OUT.filter(d => d <= 8)]); stretch(14, S.cave[0], 'coast-moss', MOSS, 8, 'Garden', GREEN);
stretch(...S.cave, 'sunny-sand', '#ffffff', 5.4, 'Floor of the cave', { ...shoreSand, solid: true, grp: 1 }, OUT.filter(d => d >= -3)); add(sheet(1, 8, (i, j) => [mix(S.cave[0] - 2, S.cave[1] + 1, j / 8), S.caveY - .03, LINE - 3 - i * 3.4], 5.4, 'sunny-sand', '#d9c9a8', 'Floor at the back of the cave', SAND)); stretch(S.cave[0] - 1, S.cave[1] + 4, 'coast-moss', MOSS, 8, 'Hill over the cave', GREEN, OUT.filter(d => d <= -7));
stretch(S.cave[1], S.step, 'sunny-sand', '#ffffff', 5.4, 'Little beach', { ...shoreSand, solid: true, grp: 1 }); stretch(S.step, 428, 'coast-moss', MOSS, 8, 'Cliff top', GREEN); stretch(428, S.lip, 'coast-moss', '#dde8bf', 8, 'Jungle floor', GREEN);
stretch(S.lip, 664, 'coast-moss', MOSS, 8, 'Garden behind the pools', GREEN); stretch(664, S.high - 6, 'coast-moss', MOSS, 8, 'Garden by the water', GREEN, OUT.filter(d => d <= 3)); stretch(664, S.high - 6, 'sunny-sand', '#ffffff', 5.4, 'Sand by the water', { ...shoreSand, solid: true, grp: 1 }, OUT.filter(d => d >= 3)); stretch(S.high - 6, SEAM, 'coast-moss', MOSS, 8, 'Up through the trees', GREEN);

/** The upright face of a step at x, `d0` (near him) to `d1` metres from the line. */
function riser(x: number, y0: number, y1: number, d0: number, d1: number, tex = 'treehouse-stone', color = '#d8c19a'): void {
  const right = top(x + .1) < top(x - .1); // (which way it looks)
  add(sheet(3, 8, (i, j) => { const d = mix(d0, d1, (right ? j : 8 - j) / 8); return [x + (right ? .012 : -.012), mix(y0 - .1, y1 - .025, i / 3), LINE + d]; }, 5, tex, color, 'Face of a step'));
}
for (const [x, y0, y1] of [[S.log[0], S.midY, S.topY], [S.log2[0], S.poolY, S.midY], [S.cave[0], S.caveY, HIGH], [S.kick, S.lowY, S.edgeY]] as const) riser(x, y0, y1, 3.3, -3.4);
riser(S.pier, S.rideY, S.pierY, 1.75, -1.75, 'treehouse-timber', '#cfa066');
/** A trodden way along `points` (x, d), `half` wide to either side and never quite straight at its edges. */
function way(points: readonly (readonly [number, number])[], half: number, tex: string, color: string, tile: number, nm: string, more: Parameters<typeof sheet>[7] = {}, wide: readonly number[] = []): void {
  const n = points.length - 1, edge = (i: number, s: number): number => (wide[i] ?? half) * (1 + .08 * Math.sin(i * .53 + s * 2) + .08 * Math.sin(i * .23 + s * 5));
  add(sheet(n, 4, (i, j) => { const [x, d] = points[i], [ax, ad] = points[Math.max(0, i - 1)], [bx, bd] = points[Math.min(n, i + 1)], l = Math.hypot(bx - ax, bd - ad) || 1, s = (j - 2) / 2, w = s * edge(i, Math.sign(s));
    // (across, to the left of the way it goes: rows along, columns across, face up)
    const qx = x - (bd - ad) / l * w, qd = d + (bx - ax) / l * w; return [qx, (qx < 13 ? Math.max(HIGH, beach(qx, Math.max(LINE + qd, -NORTHEND))) + .02 : land(qx, qd)) + .03 - .012 * Math.abs(s), LINE + qd]; }, tile, tex, color, nm, more));
}
/** Along the line from a to b; at a step it stops, and goes on on the other level. */
const straight = (a: number, b: number): [number, number][] => { const n = Math.max(2, Math.ceil((b - a) / 1.6)); return Array.from({ length: n + 1 }, (_, i) => [mix(a, b, i / n), 0]); };
const PATH = { ...SAND, flat: true } as const, round: [number, number][] = [19.4, 18.8, 18.2, 17.6, 17, 16.4, 15.8, 15.2, 14.6].map((d): [number, number] => [0, d]).concat(Array.from({ length: 25 }, (_, i): [number, number] => { const a = i / 24 * Math.PI / 2; return [14 - 14 * Math.cos(a), 14 - 14 * Math.sin(a)]; }));
// (the green creeps out over the sand)
add(sheet(3, 120, (i, j) => { const x = mix(-60, 22, j / 120), z = LINE + 16 + (i / 3) * (-.6) + (1 - i / 3) * (1.5 + .9 * Math.sin(x * .61) + .5 * Math.sin(x * 1.47 + 1)); return [x, beach(x, Math.max(z, -NORTHEND)) + .012, z]; }, 8, 'coast-moss', MOSS, 'Edge of the green', { flat: true }));
way(round, 2.1, 'sunny-sand', '#fff6e4', 5.4, 'Sandy way', PATH, [9, 7.4, 6, 4.9, 4.1, 3.5, 3, 2.7, 2.5, 2.35, 2.25, 2.2]);
for (const [a, b] of [[14, S.pond[0]], [S.pond[1], S.cave[0]], [S.step, S.sail[0] - .3]] as const) way(straight(a + .01, b - .01), 1.75, 'sunny-sand', '#fff6e4', 5.4, 'Sandy way', PATH);
// What he rides on is never sand: that is where a board stops. Planks along the little beach (its last ones have gone under), old paving through the hotel's garden.
for (const [a, b] of [[S.planks[0], S.pier], [S.pier + .01, S.planks[1]]] as const) add(planks(a, b, x => top(clamp((x - a) / (b - a)) * (b - a - .02) + a), LINE, 1.75, 'treehouse-timber', '#f0cf9c', 'Plank walk', x => .16 * smooth(S.planks[1] - 4.5, S.planks[1], x) + .1 * (1 - smooth(S.planks[0], S.planks[0] + 2, x))));
for (const [a, b] of [[CLIFF, S.log[0]], [S.log[0], S.log2[0]], [S.log2[0], TERRACE[0] + .1], [TERRACE[1] - .1, S.kick], [S.kick, S.high]] as const) way(straight(a + .01, b - .01), 1.75, 'bay-paving', '#fff0d8', 4.6, 'Old paving', { flat: true });
for (const [a, b] of [[S.high + .3, S.climb[0]], [S.climb[0], S.climb[1]], [S.climb[1], S.climb[1] + 5]] as const) way(straight(a, b), 1.75, 'sunny-sand', '#fff6e4', 5.4, 'Sandy way', PATH);
/** Moss that has grown over it: nobody is fast on that. */
const moss = (a: number, b: number, half: number, nm = 'Moss over the paving'): void => { const n = Math.max(6, Math.round((b - a) / 2)); add(sheet(4, n, (i, j) => { const x = mix(a, b, j / n), s = 1 - i / 2, end = Math.min(j, n - j) < 1 ? .72 : 1; return [x + (end < 1 ? .5 * Math.sin(i * 2.1) : 0), top(clamp((x - a) / (b - a)) * (b - a - .02) + a + .01) + .016 - .024 * Math.abs(s), LINE + half * s * end * (1 + .13 * Math.sin(j * 1.9 + s))]; }, 8, 'coast-moss', MOSS, nm, { flat: true })); };
moss(S.moss[0] + .2, S.lip - .5, 2.5, 'Moss on the terrace'); for (const [a, b] of [S.slow, S.slow2, S.slow3]) moss(a, b - .4, 2.1);
add(sheet(4, 24, (i, j) => { const x = mix(...S.drift, j / 24), s = 1 - i / 2; return [x, S.rideY + .02 - .05 * Math.abs(s) - .03 * (Math.min(j, 24 - j) < 2 ? 1 : 0), LINE + 2.3 * s * (1 + .12 * Math.sin(j * 1.7 + s))]; }, 5.4, 'sunny-sand', '#ffffff', 'Sand blown over the planks', PATH));

// ================================================================ the still pool ==
export const WATER = S.bedY + .62;
add(sheet(8, 10, (i, j) => { const x = mix(S.pond[0], S.pond[1], j / 10), d = mix(3.7, -13, i / 8); return [x, S.bedY - .02 - .5 * smooth(-3, -7, d), LINE + d]; }, 5, 'treehouse-stone', '#a8c0a8', 'Bed of the pool'));
for (const x of S.pond) riser(x, S.bedY - .4, HIGH, 3.4, -3.2, 'treehouse-stone', '#b9b592');
add(sheet(3, 12, (i, j) => { const x = mix(S.pond[0] - 1.2, S.pond[1] + 1.2, j / 12); return [x, mix(1.2, WATER - .34, i / 3), LINE + 3.72 + .9 * (1 - i / 3)]; }, 5, 'treehouse-stone', '#a9a283', 'Wall of the pool'));

// ================================================================ the two pools ==
/** Their floor at x, as the course has it: a wall, the flat, a wall, twice over. */
export function basin(x: number): number {
  const floor = S.poolY - S.wall, [lip, w0, w1, y0, y1] = x < S.ridge ? [S.lip, S.wall, S.wall2, S.poolY, S.ridgeY] : [S.ridge, S.wall2, S.wall2, S.ridgeY, S.ridgeY], far = x < S.ridge ? S.ridge : S.out;
  if (x < lip + w0) return y0 - Math.sqrt(Math.max(0, w0 * w0 - (lip + w0 - x) ** 2)); if (x > far - w1) return y1 - Math.sqrt(Math.max(0, w1 * w1 - (x - far + w1) ** 2));
  return floor;
}
const SECTION: [number, number][] = []; // the line of it, close together where it is round
for (const [a, b, r0, r1, y0, y1] of [[S.lip, S.ridge, S.wall, S.wall2, S.poolY, S.ridgeY], [S.ridge, S.out, S.wall2, S.wall2, S.ridgeY, S.ridgeY]] as const) {
  for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI / 2; SECTION.push([a + r0 - r0 * Math.cos(t), y0 - r0 * Math.sin(t)]); }
  for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI / 2; SECTION.push([b - r1 + r1 * Math.sin(t), y1 - r1 * Math.cos(t)]); }
}
const POOL = '#a9e4dc', RIM = '#f7efdc', nS = SECTION.length - 1;
add(sheet(4, nS, (i, j) => [SECTION[j][0], SECTION[j][1] - .012, LINE + 3 - i * 1.5], 3.2, 'bay-paving', POOL, 'Inside of the pools'));
/** The cut toward the camera: a band of rim that follows the floor, and the old wall under it down to the garden. */
const down = (k: number): [number, number] => { const [x, y] = SECTION[k], first = x < S.ridge - .001 || k <= 25, lip = first ? S.lip : S.ridge, far = first ? S.ridge : S.out, r0 = first ? S.wall : S.wall2;
  const cx = x < lip + r0 ? lip + r0 : x > far - S.wall2 ? far - S.wall2 : x, cy = x < lip + r0 ? (first ? S.poolY : S.ridgeY) : x > far - S.wall2 ? S.ridgeY : y + 1, l = Math.hypot(x - cx, y - cy) || 1; return [(x - cx) / l, (y - cy) / l]; };
const CUT = LINE + 3.02, band = (k: number, t: number): [number, number] => { const [nx, ny] = down(k), [x, y] = SECTION[k]; return [x + nx * t, y + ny * t]; };
add(sheet(1, nS, (i, j) => { const [x, y] = band(j, i ? 0 : .34); return [x, y, CUT + .02]; }, 3.2, 'bay-paving', RIM, 'Rim of the pools', { doubleSided: true }));
const [WALL0, WALL1] = TERRACE, foot = FOOT - .5;
const outline = new THREE.Shape(); outline.moveTo(WALL0, foot); outline.lineTo(WALL0, S.poolY - .02); outline.lineTo(S.lip - .34, S.poolY - .02);
for (let k = 0; k <= nS; k++) { const [x, y] = band(k, .3); if (Math.abs(x - S.ridge) > .3 || y < S.ridgeY - 1.2) outline.lineTo(x, Math.min(y, x < S.ridge ? S.poolY : S.ridgeY)); }
outline.lineTo(S.out + .34, S.ridgeY - .02); outline.lineTo(WALL1, S.ridgeY - .02); outline.lineTo(WALL1, foot); outline.closePath();
const front = new THREE.ShapeGeometry(outline), uv = front.getAttribute('uv'), pos = front.getAttribute('position'); for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 3.4, pos.getY(i) / 3.4);
add(shape(front, [0, 0, CUT], 'custard-sandstone', '#f1e2c4', { nm: 'Old wall under the pools', doubleSided: true }));
// the wall at the back of them, and the terrace round about
add(sheet(3, nS, (i, j) => [SECTION[j][0], mix(SECTION[j][1], (SECTION[j][0] < S.ridge ? S.poolY : S.ridgeY) - .02, i / 3), LINE - 3], 3.2, 'bay-paving', '#8fd6d0', 'Back of the pools'));
for (const [a, b, y] of [[S.lip, S.ridge, S.poolY], [S.ridge, S.out, S.ridgeY]] as const) add(sheet(1, 10, (i, j) => [mix(a + .02, b - .02, j / 10), y - (i ? .06 : .4), LINE - 2.985], 1.6, 'solid', '#3f9db4', 'Row of blue tiles'));
// (a lip of paving over the wall)
for (const [a, b, y] of [[WALL0, S.lip - .3, S.poolY], [S.out + .3, WALL1, S.ridgeY]] as const) add(shape(new THREE.BoxGeometry(b - a, .2, .34), [(a + b) / 2, y - .1, CUT + .05], 'bay-paving', RIM, { nm: 'Edge of the terrace' }));
const flags = (x0: number, x1: number, y: number, d0: number, d1: number, nm: string): void => { const n = Math.ceil((x1 - x0) / 4); add(sheet(4, n, (i, j) => [mix(x0, x1, j / n), y, LINE + mix(d0, d1, i / 4)], 4.6, 'bay-paving', '#fff3dd', nm)); };
flags(WALL0, S.lip, S.poolY - .012, 3.02, -9.4, 'Terrace'); flags(S.lip, S.ridge, S.poolY - .012, -3, -9.4, 'Terrace behind the pools'); flags(S.ridge, S.out, S.ridgeY + .2, -3, -9.4, 'Terrace behind the other pool'); flags(S.out, WALL1, S.ridgeY - .012, 3.02, -9.4, 'Terrace, far side');

// ================================================================ down the east coast ==
// Into the screen again: terrace after terrace of the old hotel's garden, the jungle on its left, and on its right a bank down to the
// open sea. `u` is how far beside the middle of the way (to the right), `g` how far down it from the line.
const U = [-46, -36, -28, -22, -20, -16.5, -13.5, -10.8, -9.2, -7.6, -6.2, -5.2, -2.6, 0, 2.6, 5.2, 6.2, 7.6, 9.4, 11.4, 13.4, 15.6, 18, 20, 22, 24.4, 28, 34, 44], JUMPS = TERRACES.map(k => k[0]);
/** One stretch of it in one cloth. */
function bank(g0: number, g1: number, u0: number, u1: number, tex: string, color: string, tile: number, nm: string, more: Parameters<typeof sheet>[7] = {}, step = 3.4): void {
  const G = new Set<number>([g0, g1]); for (let g = g0; g < g1; g += step) G.add(g); for (const k of JUMPS) if (k > g0 && k < g1) { G.add(k - .004); G.add(k + .004); }
  const rows = [...G].sort((a, b) => a - b).filter((g, i, all) => !i || g - all[i - 1] > .3 || JUMPS.some(k => Math.abs(k - g) < .005)), cols = U.filter(u => u >= u0 && u <= u1);
  add(sheet(rows.length - 1, cols.length - 1, (i, j) => [A.x + cols[j], garden(cols[j], rows[i]), LINE - rows[i]], tile, tex, color, nm, more));
}
const dim = ([x]: P): P => { const u = x - A.x, k = 1 - .34 * (u < 0 ? smooth(6, 16, -u) : .7 * smooth(8, 17, u)); return [k * .98, k, k * .94]; }, SLOPE = { tint: dim };
bank(-34, 62, -20, 18, 'coast-moss', MOSS, 8, 'Top of the garden', SLOPE); bank(-34, 62, 18, 44, 'sunny-sand', '#ffffff', 5.4, 'Foot of the bank', { ...shoreSand, solid: true, grp: 1 });
for (const [a, b] of [[62, A.ramps[0]], [A.ramps[0], A.ramps[1]], [A.ramps[1], A.ramps[2]], [A.ramps[2], A.pools[0] - 1.4], [A.pools[2] + .6, A.last]] as const) { const last = a > A.pools[2];
  bank(a + (a > 62 ? .004 : 0), b - .004, -46, 18, 'coast-moss', MOSS, 8, 'Terrace of the garden', SLOPE); bank(a, last ? A.last : b, 18, 44, 'sunny-sand', '#ffffff', 5.4, 'Foot of the bank', { ...shoreSand, solid: true, grp: 1 }); }
for (const [a, b] of [[-46, -5.2], [5.2, 18]] as const) bank(A.pools[0] - 1.4, A.pools[2] + .6, a, b, 'coast-moss', MOSS, 8, 'Beside the pools', SLOPE); bank(A.pools[0] - 1.4, A.pools[2] + .6, 18, 44, 'sunny-sand', '#ffffff', 5.4, 'Foot of the bank', { ...shoreSand, solid: true, grp: 1 });
bank(A.last + .004, A.gate + 84, -46, 44, 'sunny-sand', '#ffffff', 5.4, 'The other beach', { ...shoreSand, solid: true, grp: 1 }, 2.8);
// (the green creeps out over the sand here, too)
add(sheet(2, 60, (i, j) => { const u = mix(-46, 13, j / 60), g = A.last - .5 + (i / 2) * (3.4 + 1.6 * Math.sin(u * .5) + .8 * Math.sin(u * 1.3 + 1)) * smooth(4.6, 7, Math.abs(u)); return [A.x + u, garden(u, Math.max(g, A.last + .01)) + .014, LINE - g]; }, 8, 'coast-moss', MOSS, 'Edge of the green', { flat: true }));

/** Old paving down the middle of it, from g0 to g1; on the steep parts it is something else. */
const HALF = 4.7;
function paved(g0: number, g1: number, tex = 'bay-paving', color = '#fff0d8', tile = 4.6, half = HALF, lift = .03, nm = 'Old paving'): void {
  const n = Math.max(2, Math.ceil((g1 - g0) / 2)); add(sheet(n, 6, (i, j) => { const g = mix(g0, g1, i / n), s = (j - 3) / 3, w = half * (1 + (tex === 'bay-paving' ? .03 : .11) * Math.sin(g * .9 + s * 3)); return [A.x + s * w, along(TERRACES, clamp((g - g0) / (g1 - g0)) * (g1 - g0 - .02) + g0 + .01) - .03 + lift - .014 * Math.abs(s), LINE - g]; }, tile, tex, color, nm, { flat: true }));
}
const corner: [number, number][] = Array.from({ length: 13 }, (_, i): [number, number] => { const a = i / 12 * Math.PI / 2; return [A.x - 13 + 13 * Math.sin(a), -(13 - 13 * Math.cos(a))]; });
way([[S.climb[1] + 1, 0], ...corner, [A.x, -15], [A.x, -17], [A.x, -A.start]], 1.75, 'sunny-sand', '#fff6e4', 5.4, 'Sandy way', PATH, [1.75, 1.75, 1.75, 1.75, 1.8, 1.9, 2, 2.1, 2.3, 2.5, 2.7, 3, 3.3, 3.7, 4.1, 4.4, 4.6]);
for (const [a, b] of [[A.start, A.ramps[0]], [A.ramps[0], A.ramps[1]], [A.ramps[1], A.ramps[2]], [A.ramps[2], A.steps], [A.steps + A.stepsRun, A.pools[0]], [A.pools[2], A.last], [A.last, A.sand[0] - 1]] as const) paved(a + .01, b - .01);
// (the moss lies over all of it, from edge to edge, and frays where it begins and where it ends)
for (const [a, b] of A.slow) { const n = Math.ceil((b - a) / 2.5), y = along(TERRACES, (a + b) / 2); add(sheet(n, 24, (i, j) => { const s = (j - 12) / 12, fray = i === 0 ? .55 * Math.sin(j * .8 + a) + .2 * Math.sin(j * 2.3) : i === n ? .55 * Math.sin(j * .7 + b) + .2 * Math.sin(j * 2.1) : 0;
  return [A.x + s * 5.3, y - .03 + .05 - .03 * (Math.abs(s) > .9 ? 1 : 0) - (i % n ? 0 : .012), LINE - mix(a, b, i / n) - fray]; }, 8, 'coast-moss', '#dfeab8', 'Moss over the paving', { flat: true })); }

/** Something with a side view, all the way across: `points` are metres down the way, and up. */
function across(points: readonly (readonly [number, number])[], half: number, tex: string, color: string, nm: string, tile = 3.4): void {
  const s = new THREE.Shape(); points.forEach(([g, y], i) => i ? s.lineTo(g, y) : s.moveTo(g, y)); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 2 * half, bevelEnabled: false }).rotateY(Math.PI / 2), uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
  add(shape(g, [A.x - half, 0, LINE], tex, color, { nm }));
}
export const RAMPS: readonly (readonly [end: number, y: number])[] = [...A.ramps.map((g, i) => [g, A.y[i]] as const), [A.last, A.y[4]]];
for (const [end, y] of RAMPS) {
  across([[end - A.ramp, y - .02], [end - .02, y + A.up - .03], [end - .02, y - 3], [end - A.ramp, y - 3]], 5.3, 'custard-sandstone', '#f6e6c8', 'Ramp');
  // planks up it, and a bright edge where it ends: that is where he lets go
  add(sheet(8, 2, (i, j) => [A.x + (j - 1) * 4.9, y - .012 + A.up * i / 8, LINE - end + A.ramp - A.ramp * i / 8], 2.6, 'treehouse-timber', '#ffd9a0', 'Boards of the ramp'));
  add(shape(new THREE.BoxGeometry(10.7, .16, .42), [A.x, y + A.up - .075, LINE - end + .2], 'solid', '#ee8c75', { nm: 'Edge of the ramp' })); for (const s of [-1, 1]) across2(end, y, s);
}
/** The kerb up either side of a ramp. */
function across2(end: number, y: number, s: number): void {
  const p = new THREE.Shape(); p.moveTo(end - A.ramp - .3, y - .3); p.lineTo(end - A.ramp - .3, y + .12); p.lineTo(end, y + A.up + .26); p.lineTo(end, y - .3); p.closePath();
  add(shape(new THREE.ExtrudeGeometry(p, { depth: .34, bevelEnabled: false }).rotateY(Math.PI / 2), [A.x + s * 5.16 - .17, 0, LINE], 'solid', '#fff3dd', { nm: 'Kerb of the ramp' }));
}
// steps, and three handrails that go on a little way past the last one
{ const n = 13, run = A.stepsRun / n, drop = (A.y[3] - A.y[4]) / n, line: [number, number][] = [[A.steps - .6, A.y[3] - .025]]; for (let k = 0; k < n; k++) { const y = A.y[3] - .025 - drop * (k + .4); line.push([A.steps + run * k, k ? y + drop : A.y[3] - .025], [A.steps + run * k, y]); } line.push([A.steps + A.stepsRun, A.y[4] + drop * .5], [A.steps + A.stepsRun, A.y[4] - .5], [A.steps - .6, A.y[4] - .5]); across(line, 5.4, 'bay-paving', '#ffe6bf', 'Old steps'); }
export const RAIL = (g: number): number => mix(A.y[3] - .4, A.y[4] + .9, clamp((g - A.rails[0]) / (A.rails[1] - A.rails[0])));
for (const u of A.railX) { const [a, b] = A.rails, tube = (points: P[], w: number, nm: string): void => { add(shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(q => new THREE.Vector3(...q)), false, 'catmullrom', .1), 26, w, 8), [0, 0, 0], 'solid', '#2f9fae', { nm })); };
  tube([[A.x + u, RAIL(a) - .62, LINE - a - .1], [A.x + u, RAIL(a) - .07, LINE - a - .12], [A.x + u, RAIL((a + b) / 2) - .07, LINE - (a + b) / 2], [A.x + u, RAIL(b) - .07, LINE - b + .1], [A.x + u, A.y[4] - .1, LINE - b]], .07, 'Handrail');
  for (let g = a + 3.4; g < b - 1; g += 3.4) add(shape(new THREE.CylinderGeometry(.05, .05, 1, 8).translate(0, -.5, 0).scale(1, RAIL(g) - .1 - along(TERRACES, g) + .1, 1), [A.x + u, RAIL(g) - .1, LINE - g], 'solid', '#2f9fae', { nm: 'Post of a handrail' })); }
// two pools across the way, met head-on
{ const [p0, p1, p2] = A.pools, y = A.y[4], w = A.wall, line: [number, number][] = [];
  for (const [a, b] of [[p0, p1], [p1, p2]] as const) { for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI / 2; line.push([a + w - w * Math.cos(t), y - w * Math.sin(t)]); } for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI / 2; line.push([b - w + w * Math.sin(t), y - w * Math.cos(t)]); } }
  const n = line.length - 1, side = 5.45; add(sheet(n, 6, (i, j) => [A.x + (j - 3) / 3 * side, line[i][1] - .012, LINE - line[i][0]], 3.2, 'bay-paving', POOL, 'Inside of the pools'));
  for (const s of [-1, 1]) { add(sheet(2, n, (i, j) => { const k = s < 0 ? j : n - j; return [A.x + s * side, mix(line[k][1] - .02, y + .02, i / 2), LINE - line[k][0]]; }, 3.2, 'bay-paving', '#8fd6d0', 'Side of the pools'), sheet(1, 8, (i, j) => { const g = mix(p0, p2, (s < 0 ? j : 8 - j) / 8); return [A.x + s * (side - .02), y - (i ? .06 : .4), LINE - g]; }, 1.6, 'solid', '#3f9db4', 'Row of blue tiles'));
    add(shape(new THREE.BoxGeometry(.5, .14, p2 - p0 + .5), [A.x + s * (side + .22), y + .03, LINE - (p0 + p2) / 2], 'bay-paving', RIM, { nm: 'Rim of the pools' })); }
  for (const g of [p0, p1, p2]) add(shape(new THREE.CylinderGeometry(.13, .13, 2 * side, 12).rotateZ(Math.PI / 2), [A.x, y - .1, LINE - g], 'bay-paving', RIM, { nm: 'Coping' }));
}
