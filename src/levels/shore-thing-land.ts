import * as THREE from 'three';
import type { CustomComponent } from '../level';
import { BEACH, HIGH, LINE, SHORE as S, STEP } from './shore-thing-course';
import { along, clamp, mix, near, planks, shape, sheet, smooth, within, type P } from './shore-thing-kit';

// SHORE THING, THE LAND. The blocks of the course are felt and not drawn; what is under his feet here lies two centimetres lower
// and runs on from there, out into the bay in front and up into the trees behind. One height for every place, twice over: `beach`
// for the way up the west beach, `land` for the north shore seen from the side.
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
const EDGE = .004, ends = [-56, ...FACES, 184];
// (what the water runs up on is ground to it, and only that)
for (let k = 1; k < ends.length; k++) { const z0 = k > 1 ? -ends[k - 1] - EDGE : 56, z1 = k < ends.length - 1 ? -ends[k] + EDGE : -184, step = k > 1 ? 2.4 : 3.4;
  strand(z0, z1, -60, 8, 'Sand', step); strand(z0, z1, 8, 60, 'Sand into the water', Math.min(step, 2.4), { solid: true, grp: 1 }); }
for (const d of FACES) add(sheet(3, 40, (i, j) => { const x = mix(-60, 15, j / 40); return [x, mix(beach(x, -d + EDGE) - .3, beach(x, -d - EDGE) + .01, i / 3), -d]; }, 5, 'treehouse-stone', '#d8c19a', 'Face of a ledge'));

// ================================================================ along the shore ==
/** The ground on the line, with its steps. Under a roof it is the floor. */
const TOP: Knots = [[-60, HIGH], [S.pond[0], HIGH], [S.pond[0], S.bedY], [S.pond[1], S.bedY], [S.pond[1], HIGH], [S.cave[0], HIGH], [S.cave[0], S.caveY], [S.ride[0], S.caveY], [S.ride[1], S.pierY], [S.pier, S.pierY], [S.pier, S.rideY], [S.step, S.rideY], [S.step, S.stepY],
  [S.sail[1], S.stepY], [S.sail[1], S.topY], [S.log[0], S.topY], [S.log[0], S.midY], [S.log2[0], S.midY], [S.log2[0], S.poolY], [S.lip, S.poolY], [S.lip, 1.6], [S.out, 1.6], [S.out, S.ridgeY], [S.down[0], S.ridgeY], [S.down[1], S.dipY], [S.kick, S.edgeY], [S.kick, S.lowY], [S.shelf, S.lowY], [S.shelf, S.coveY], [700, S.coveY]];
export const top = (x: number): number => { for (let i = 1; i < TOP.length; i++) if (x < TOP[i][0]) { const [a, va] = TOP[i - 1], [b, vb] = TOP[i]; return mix(va, vb, clamp((x - a) / (b - a || 1))); } return S.coveY; };
/** The hill behind him, ten metres in. */
const HILL: Knots = [[-60, 9], [44, 8.4], [101, 8.2], [123, 9], [127, 13], [157, 13.4], [166, 6], [175, 1.5], [225, 1.4], [233, 8], [242, 13], [330, 13], [342, 11], [392, 10.4], [404, 8], [443, 7], [472, 6.6], [512, 5], [532, 4], [560, 6.4], [570, 8], [575, 5], [578.6, .3], [604, .3], [700, .4]];
/** How it falls toward the camera, metres down for metres out. */
const FALL: Readonly<Record<string, Knots>> = {
  court: [[3, 0], [26, 0]], garden: [[3, 0], [4.2, .3], [8, 1.9], [12, 3.7], [18, 6.6], [26, 10]], cliff: [[3, 0], [3.4, .5], [4.4, 5], [6.4, 10], [10, 13], [26, 15]],
  beach: [[3, 0], [6, .2], [8.6, .62], [12, 1.2], [18, 2.2], [26, 3.6]], cave: [[3, 0], [4.6, .3], [7.5, 1.5], [10.5, 2.75], [18, 4.2], [26, 5.6]], foot: [[3, 0], [8, .5], [14, 1.6], [26, 4]], bight: [[3, 0], [5.5, .3], [8.5, 1.5], [14, 3], [26, 6]], sand: [[3, 0], [8, .12], [14, .05], [20, -.25], [30, -1], [46, -2]],
};
const FRONT: readonly (readonly [number, string])[] = [[-60, 'court'], [11, 'court'], [30, 'garden'], [117, 'garden'], [123, 'cliff'], [128, 'cave'], [159, 'cave'], [169, 'beach'], [232, 'beach'], [237, 'cliff'], [328, 'cliff'], [336, 'garden'], [426, 'garden'], [431, 'foot'], [469, 'foot'], [478, 'garden'], [560, 'garden'], [565, 'cliff'], [581.9, 'cliff'], [582.1, 'bight'], [595, 'sand'], [700, 'sand']];
function fall(x: number, d: number): number {
  for (let i = 1; i < FRONT.length; i++) if (x < FRONT[i][0]) { const [a, ka] = FRONT[i - 1], [b, kb] = FRONT[i]; return mix(along(FALL[ka], d), along(FALL[kb], d), smooth(a, b, x)); }
  return along(FALL.sand, d);
}
/** Behind the last beach: down again, into the other sea. */
const NORTH: Knots = [[3, 0], [7, -.12], [11, -.62], [18, -1.4], [34, -2.3], [60, -4.2], [70, -7]];
const ripple = (x: number, d: number): number => .22 * Math.sin(x * .31) * Math.sin(d * .27 + 1) + .12 * Math.sin(x * .83 + d * .4);
/** `d` metres from the line toward the camera (or, below nothing, away from it). */
export function land(x: number, d: number): number {
  if (x < 14 && d > 4) return mix(shore(x, d), beach(x, LINE + d), smooth(6, 16, d) * (1 - smooth(9, 14, x))) - .16 * Math.max(0, d - 16); // (tucked under the edge of the sand)
  return shore(x, d);
}
/** The same line for what lies in front of it: before the old terrace the garden is down at the foot of a wall. */
const TERRACE = [S.lip - 13.4, S.out + 8.4] as const, FOOT = 1.7;
/** The sand lies a hand lower beside the planks. */
const boards = (x: number): number => .09 * within(x, S.planks[0] + 1, S.planks[1] - 4, 2);
const below = (x: number): number => x > TERRACE[0] && x < TERRACE[1] ? FOOT : top(x);
function shore(x: number, d: number): number {
  if (d >= 0) return (d > 3.01 ? near(below, x, (d - 3) * .7, Math.min) : top(x)) - fall(x, d) + ripple(x, d) * smooth(3.4, 7, d) - .03 - boards(x);
  const b = -d, wild = ripple(x, b) * smooth(3.4, 7, b);
  const hill = mix(near(top, x, Math.max(0, b - 3) * .5, Math.max), along(HILL, x), smooth(3.2, 9.5, b)) + 3.6 * smooth(12, 42, b) + wild;
  // The pool under the fall reaches back into the hill.
  const pond = within(x, S.pond[0] + .4, S.pond[1] - .4, 2.6) * (1 - smooth(12, 15, b));
  return mix(mix(hill, S.bedY - .2, pond), S.coveY + along(NORTH, b) + wild * .3, smooth(S.shelf + 13, S.shelf + 20, x)) - .03;
}
const OUT = [44, 34, 26, 20, 15, 11, 8, 6, 4.8, 4, 3.4, 3, 1.6, 0, -1.6, -3, -3.6, -5, -7.5, -11, -14, -18, -24, -36, -60];
/** One stretch of it in one cloth. The steps are where the course has them, and upright. */
function stretch(x0: number, x1: number, tex: string, color: string, tile: number, nm: string, more: Parameters<typeof sheet>[7] = {}, rows: readonly number[] = OUT): void {
  const X = new Set<number>([x0, x1]); for (let x = x0; x < x1; x += 2.4) X.add(x); for (const [k] of TOP) if (k > x0 && k < x1) { X.add(k - .004); X.add(k + .004); }
  const list = [...X].sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > .006 || TOP.some(([k]) => Math.abs(k - x) < .005));
  add(sheet(rows.length - 1, list.length - 1, (i, j) => [list[j], land(list[j], rows[i]), LINE + rows[i]], tile, tex, color, nm, more));
}
/** Lightest along the way, deeper down the bank and back under the trees: the eye stays where he is. */
const shade = ([x, , z]: P): P => { const d = z - LINE, k = d > 0 ? 1 - .42 * smooth(3.4, 12, d) : 1 - .34 * smooth(5, 15, -d); return x < 14 ? [1, 1, 1] : [k * .98, k, k * .94]; };
const MOSS = '#ecf3cf', GREEN = { tint: shade }, shoreSand = { ...SAND, tint: (p: P): P => wetSand(p[1]) };
stretch(-60, 14, 'coast-moss', MOSS, 8, 'Under the first trees', GREEN, [18, 16, 13, 9.6, ...OUT.filter(d => d <= 8)]); stretch(14, S.cave[0], 'coast-moss', MOSS, 8, 'Garden', GREEN);
stretch(...S.cave, 'sunny-sand', '#ffffff', 5.4, 'Floor of the cave', { ...shoreSand, solid: true, grp: 1 }, OUT.filter(d => d >= -3)); add(sheet(1, 8, (i, j) => [mix(S.cave[0] - 2, S.cave[1] + 1, j / 8), S.caveY - .03, LINE - 3 - i * 3.4], 5.4, 'sunny-sand', '#d9c9a8', 'Floor at the back of the cave', SAND)); stretch(S.cave[0] - 1, S.cave[1] + 4, 'coast-moss', MOSS, 8, 'Hill over the cave', GREEN, OUT.filter(d => d <= -7));
stretch(S.cave[1], S.step, 'sunny-sand', '#ffffff', 5.4, 'Little beach', { ...shoreSand, solid: true, grp: 1 }); stretch(S.step, 342, 'coast-moss', MOSS, 8, 'Cliff top', GREEN); stretch(342, S.lip, 'coast-moss', '#dde8bf', 8, 'Jungle floor', GREEN);
stretch(S.lip, 564, 'coast-moss', MOSS, 8, 'Garden behind the pools', GREEN); stretch(564, S.shelf - .02, 'sunny-sand', '#ffffff', 5.4, 'Sand before the last rock', { ...SAND }, OUT.filter(d => d >= -6 && d < 5)); stretch(564, S.shelf, 'coast-moss', MOSS, 8, 'Hill before the last rock', GREEN, OUT.filter(d => d <= -5)); stretch(S.shelf + .2, 690, 'sunny-sand', '#ffffff', 5.4, 'The other beach', { ...shoreSand, solid: true, grp: 1 });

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
    const qx = x - (bd - ad) / l * w, qd = d + (bx - ax) / l * w; return [qx, (qx < 13 ? Math.max(HIGH, beach(qx, Math.max(LINE + qd, -184))) + .02 : land(qx, qd)) + .03 - .012 * Math.abs(s), LINE + qd]; }, tile, tex, color, nm, more));
}
/** Along the line from a to b; at a step it stops, and goes on on the other level. */
const straight = (a: number, b: number): [number, number][] => { const n = Math.max(2, Math.ceil((b - a) / 1.6)); return Array.from({ length: n + 1 }, (_, i) => [mix(a, b, i / n), 0]); };
const PATH = { ...SAND, flat: true } as const, round: [number, number][] = [19.4, 18.8, 18.2, 17.6, 17, 16.4, 15.8, 15.2, 14.6].map((d): [number, number] => [0, d]).concat(Array.from({ length: 25 }, (_, i): [number, number] => { const a = i / 24 * Math.PI / 2; return [14 - 14 * Math.cos(a), 14 - 14 * Math.sin(a)]; }));
// (the green creeps out over the sand)
add(sheet(3, 120, (i, j) => { const x = mix(-60, 22, j / 120), z = LINE + 16 + (i / 3) * (-.6) + (1 - i / 3) * (1.5 + .9 * Math.sin(x * .61) + .5 * Math.sin(x * 1.47 + 1)); return [x, beach(x, Math.max(z, -184)) + .012, z]; }, 8, 'coast-moss', MOSS, 'Edge of the green', { flat: true }));
way(round, 2.1, 'sunny-sand', '#fff6e4', 5.4, 'Sandy way', PATH, [9, 7.4, 6, 4.9, 4.1, 3.5, 3, 2.7, 2.5, 2.35, 2.25, 2.2]);
for (const [a, b] of [[14, S.pond[0]], [S.pond[1], S.cave[0]], [S.step, S.sail[0] - .3]] as const) way(straight(a + .01, b - .01), 1.75, 'sunny-sand', '#fff6e4', 5.4, 'Sandy way', PATH);
// What he rides on is never sand: that is where a board stops. Planks along the little beach (its last ones have gone under), old paving through the hotel's garden.
for (const [a, b] of [[S.planks[0], S.pier], [S.pier + .01, S.planks[1]]] as const) add(planks(a, b, x => top(clamp((x - a) / (b - a)) * (b - a - .02) + a), LINE, 1.75, 'treehouse-timber', '#f0cf9c', 'Plank walk', x => .16 * smooth(S.planks[1] - 4.5, S.planks[1], x) + .1 * (1 - smooth(S.planks[0], S.planks[0] + 2, x))));
for (const [a, b] of [[S.sail[1], S.log[0]], [S.log[0], S.log2[0]], [S.log2[0], TERRACE[0] + .1], [TERRACE[1] - .1, S.kick], [S.kick, S.sand2[0] + 1.6]] as const) way(straight(a + .01, b - .01), 1.75, 'bay-paving', '#fff0d8', 4.6, 'Old paving', { flat: true });
add(sheet(4, 12, (i, j) => { const x = mix(S.moss[0] + .2, S.lip - .5, j / 12), s = 1 - i / 2; return [x, S.poolY + .016 - .024 * Math.abs(s), LINE + 2.5 * s * (1 + .13 * Math.sin(j * 1.9 + s))]; }, 8, 'coast-moss', MOSS, 'Moss on the terrace', { flat: true }));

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
