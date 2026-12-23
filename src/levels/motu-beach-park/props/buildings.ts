import type { Curve, Point } from '../../../parkKit/curves';
import { curve } from '../../../parkKit/curves';
import { letters } from '../../../parkKit/letters';
import type { Zone } from '../../../parkKit/plan';
import { surface } from '../../../parkKit/surfaces';
import { stood } from './houses';
import { railing } from './street';
import { box, framed, type Place } from './town';

// MOTU BEACH: the town's buildings by the baths, and the stands. All of one family: a base of concrete, white posts, glass, timber where
// a hand touches it, and over everything a thin white roof that reaches far out.

export interface StandOptions {
  /** How many rows, how high and how deep each is; the height of its front ledge, and how wide the walk on it is. */
  rows?: number; rise?: number; run?: number; wall?: number; walk?: number;
  /** How far below its front line it goes into the ground; how many aisles; whether it has a roof. */
  down?: number; aisles?: number; roof?: boolean;
}
/** A stand: rows of concrete with timber seats, aisles, end walls whose tops run down with the rows (half a metre wide, outside its ends),
 * and a roof on two rows of posts. Its place is the middle of its front line; it looks the way it `faces`. */
export function stand(z: Zone, name: string, place: Place, long: number, o: StandOptions = {}): void {
  const { rows = 7, rise = .75, run = 1.25, wall = 1.05, walk = 1.6, down = .06, aisles = 1, roof = true } = o, at = framed(place), h = long / 2, depth = walk + rows * run, top = wall + rows * rise, back = depth + .25;
  const line: Curve = curve([at([h, 0, 0]), at([-h, 0, 0])]), ribs: [number, number][] = [[0, -down], [0, wall], [walk, wall]];
  for (let r = 0; r < rows; r++) ribs.push([walk + r * run, wall + (r + 1) * rise], [walk + (r + 1) * run, wall + (r + 1) * rise]);
  z.loft(name, 'stone-pale', line, [...ribs, [depth, top + 1.3], [back, top + 1.3], [back, -down]], { crease: 1, capPaint: 'stone-pale' });
  const ends = surface(), caps = surface(), seats = surface(), steps = surface(), wide = 1.4, y = (d: number): number => wall + .3 + (top + 1 - wall) * d / depth;
  for (const k of [-1, 1]) {
    const [a, b] = k < 0 ? [-h - .5, -h] : [h, h + .5], quad = (s: ReturnType<typeof surface>, r0: number, r1: number, low: (d: number) => number, high: (d: number) => number, front: number, rear: number): void => wedge(s, at, [r0, r1], [-front, -rear], [low(front), low(rear)], [high(front), high(rear)]);
    quad(ends, a, b, () => -down, d => y(d) - .1, 0, back); quad(caps, a - .03, b + .03, d => y(d) - .12, y, -.03, back);
  }
  const middles = Array.from({ length: aisles }, (_, i) => -h + long * (i + 1) / (aisles + 1)), edges = [-h, ...middles.flatMap(m => [m - wide / 2, m + wide / 2]), h];
  for (let r = 0; r < rows; r++) {
    const d = walk + r * run, u = wall + (r + 1) * rise;
    for (let k = 0; k < edges.length; k += 2) box(seats, at, [edges[k] + .15, edges[k + 1] - .15], [u, u + .1], [-d - .5, -d + .06], [0, 1, 2, 3, 4]);
    for (const m of middles) for (const [d0, d1, high] of [[-.9, -.45, rise / 3], [-.45, 0, rise * 2 / 3]] as const) box(steps, at, [m - wide / 2, m + wide / 2], [u - rise - .02, u - rise + high], [-d - d1, -d - d0], [1, 2, 3, 4]);
  }
  z.put(`${name} end`, 'stone-pale', ends); z.put(`${name} end cap`, 'trim', caps); z.put(`${name} seat`, 'deck-pale', seats); z.put(`${name} aisle`, 'trim', steps);
  if (roof) canopy(z, `${name} roof`, at, [-h + .2, h - .2], [-back - .1, -depth + 6.4], [top + 2.9, top + 4], [[-depth - .12, top + 1.25], [-walk - 3.5 * run + .1, wall + 4 * rise]]);
}
/** A roof as thin as a leaf: from side to side, from its back to its front, its heights there, and the rows of posts it stands on (how far
 * out, and their foot). */
function canopy(z: Zone, name: string, at: ReturnType<typeof framed>, [r0, r1]: readonly [number, number], [o0, o1]: readonly [number, number], [u0, u1]: readonly [number, number], posts: readonly (readonly [number, number])[]): void {
  const s = surface(), p = surface(), u = (o: number): number => u0 + (u1 - u0) * (o - o0) / (o1 - o0), n = Math.max(1, Math.round((r1 - r0) / 5.2));
  wedge(s, at, [r0, r1], [o0, o1], [u0 - .3, u1 - .06], [u0, u1 + .06]);
  for (const [o, foot] of posts) for (let i = 0; i <= n; i++) { const r = r0 + .5 + (r1 - r0 - 1) * i / n; box(p, at, [r - .07, r + .07], [foot, u(o) - .12], [o - .07, o + .07], [0, 1, 2, 3]); }
  z.put(name, 'white', s); z.put(`${name} post`, 'white', p);
}
/** A body between two sides whose foot and top are given at its back and at its front. */
function wedge(s: ReturnType<typeof surface>, at: ReturnType<typeof framed>, [r0, r1]: readonly [number, number], [o0, o1]: readonly [number, number], [l0, l1]: readonly [number, number], [h0, h1]: readonly [number, number]): void {
  const quad = (a: Point, b: Point, c: Point, d: Point, mid: Point): void => { const u = [0, 1, 2].map(i => c[i] - a[i]), v = [0, 1, 2].map(i => d[i] - b[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, out = n.reduce((w, m, i) => w + m * ((a[i] + c[i]) / 2 - mid[i]), 0) >= 0, f = s.positions.length / 3; for (const p of [a, b, c, d]) { s.positions.push(...p); s.normals.push(...n.map(m => m / l * (out ? 1 : -1))); s.uvs.push(p[0], p[2]); } s.indices.push(...(out ? [f, f + 1, f + 2, f, f + 2, f + 3] : [f, f + 2, f + 1, f, f + 3, f + 2])); };
  const c = [[r0, l0, o0], [r1, l0, o0], [r1, l1, o1], [r0, l1, o1], [r0, h0, o0], [r1, h0, o0], [r1, h1, o1], [r0, h1, o1]].map(p => at(p as unknown as [number, number, number])), mid = [0, 1, 2].map(i => c.reduce((a, p) => a + p[i], 0) / 8) as unknown as Point;
  for (const [i, j, k, l] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) quad(c[i], c[j], c[k], c[l], mid);
}

/** THE JUDGES' PAVILION: a glazed room on a plinth whose edge is ground on, and on its roof, in the shade of a second one, the long table the
 * judges sit at. 10 x 8 m; its stair comes down behind it. */
export function pavilion(z: Zone, name: string, place: Place): void {
  const at = framed(place), b = stood(name, place), stone = surface(), F = .52, D = 5, U = D + 4.1, W = 4.95, H = 3.95, back = b.view('back'), right = b.view('right'), left = b.view('left');
  box(stone, at, [-W, W], [-.15, F], [-H, H], [0, 1, 2, 3, 4]); z.put(`${name} plinth`, 'stone-pale', stone);
  z.rail(curve([at([-2.6, F, -H]), at([-W, F, -H]), at([-W, F, H]), at([W, F, H]), at([W, F, -H]), at([-.2, F, -H])]), { bare: true });
  // (the room: glass on three sides between white bars, timber at its back with the door in it, a post at each corner)
  b.glass([-3.4, 3.4], [F, D - .5], 2.4, 4); for (const v of [right, left]) v.glass([-2.3, 2.4], [F, D - .5], 3.4, 2);
  back.box('timber', 'timber-pale', [-3.5, 3.5], [F, D - .5], [2.2, 2.6], [1, 2, 3]); back.pane('door', 'glass-dark', [-2.9, -1.3], [F, F + 3.4], 2.72); b.posts([-3.4, 3.4], [F, D - .5], 2.4, .22);
  for (const o of [-3.3, 3.3]) b.posts([-4.3, 4.3], [F, D - .5], o);
  // (up there: a floor, a rail of glass, the table with its white front and what stands on it, four chairs, and the roof on slim posts)
  b.strip('edge', 'white', [-5.2, 5.2], [[-4.2, D - .5], [4.2, D - .5], [4.2, D - .16], [3.7, D], [-3.7, D], [-4.2, D - .16], [-4.2, D - .5]], { ends: true }); b.box('floor', 'terrace', [-5.1, 5.1], [D - .02, D + .02], [-3.7, 3.7], [4]);
  railing(z, `${name} railing`, curve(([[-.4, -3.95], [4.95, -3.95], [4.95, 3.95], [-4.95, 3.95], [-4.95, -3.95], [-2.6, -3.95]] as const).map(([r, o]) => at([r, D, o]))));
  // (whoever climbs up here must not hang between two things that stand closer than he is wide: the table stands at the railing and is one
  // solid block, its chairs are only seen, and the roof's posts stand in the railing's corners)
  const seen = stood(name, place), felt = surface(); box(felt, at, [-3.5, 3.5], [D, D + 1.22], [2.68, 3.94], [0, 1, 2, 3, 4]); z.put(`${name} table body`, 'white', felt, { visible: false, shadow: false });
  seen.box('table', 'white', [-3.3, 3.3], [D + .1, D + 1.12], [3.7, 3.8], [0, 1, 2, 3]); seen.box('table', 'timber-pale', [-3.5, 3.5], [D + 1.12, D + 1.22], [2.7, 3.9], [0, 1, 2, 3, 4, 5]);
  for (const r of [-2.5, -.85, .85, 2.5]) { seen.box('chairs', 'canvas', [r - .36, r + .36], [D + .66, D + .76], [1.5, 2.2], [0, 1, 2, 3, 4, 5]); seen.box('chairs', 'canvas', [r - .36, r + .36], [D + .76, D + 1.5], [1.42, 1.52], [0, 1, 2, 3, 4]); seen.box('chair legs', 'dark', [r - .06, r + .06], [D, D + .66], [1.75, 1.87]); seen.box('screens', 'dark', [r - .42, r + .42], [D + 1.2, D + 1.8], [3.48, 3.56], [0, 1, 2, 3, 4]); } seen.put(z, { solid: false });
  for (const o of [-3.84, 3.84]) b.posts([-4.84, 4.84], [D - .1, U - .27], o, .18); b.roof([-5.7, 5.7], [-4.4, 5.2], U + .14, { thick: .44, rise: .3 });
  // (the stair: treads between two strings)
  const n = 14, foot = H + 4.6; for (let i = 1; i < n; i++) { const u = D * i / n, o = -foot + (foot - H - .2) * i / n; b.box('stair', 'timber-pale', [-2.4, -.6], [u - .1, u], [o - .3, o + .06], [0, 1, 2, 3, 4, 5]); }
  for (const r of [-2.5, -.6]) { const s = surface(); wedge(s, at, [r, r + .1], [-foot - .2, -H - .2], [-.05, D - .5], [.24, D - .04]); z.put(`${name} strings`, 'white', s); }
  b.put(z, {});
}

/** THE SCORE TOWER: a shaft of concrete with the town's clock at its head, and the board on the side that looks to the water. `wide`: how
 * wide it is. Its place faces the way the board does. */
export function scoreTower(z: Zone, name: string, place: Place, o: { wide?: number; high?: number; lines?: readonly string[] } = {}): void {
  const { wide = 2.7, high = 9.6, lines = ['FINALS', 'SAT', '10:00'] } = o, at = framed(place), w = wide / 2, shaft = surface(), board = surface(), faces = place[3] ?? 180;
  box(shaft, at, [-w - .2, w + .2], [0, .4], [-w - .2, w + .2], [0, 1, 2, 3, 4]); box(shaft, at, [-w, w], [.4, high], [-w, w], [0, 1, 2, 3, 4]);
  box(board, at, [-2.7, 2.7], [2.5, 6], [w, w + .3]); z.put(name, 'concrete', shaft); z.put(`${name} board`, 'dark', board);
  lines.forEach((text, i) => letters(z, `${name} letters`, text, at([0, [5.1, 3.9, 2.8][i], w + .3]), faces, { high: [.62, .9, .75][i], deep: .04, paint: 'white', shadow: false, flush: true }));
  // (the clock looks two ways: along the stands and to the town)
  for (const turn of [90, -90]) {
    const on = framed([...at([0, 0, 0]), faces + turn] as unknown as Place), dial = surface(), hands = surface(), n = 20, r = 1.05, u = high - 1.5, o = w + .03;
    dial.positions.push(...on([0, u, o])); for (let i = 0; i < n; i++) dial.positions.push(...on([Math.sin(i / n * 2 * Math.PI) * r, u + Math.cos(i / n * 2 * Math.PI) * r, o])); const f = on([0, 0, 1]), g = on([0, 0, 0]);
    for (let i = 0; i <= n; i++) { dial.normals.push(f[0] - g[0], 0, f[2] - g[2]); dial.uvs.push(0, 0); } for (let i = 0; i < n; i++) dial.indices.push(0, (i + 1) % n + 1, i + 1); orient(dial);
    for (const [angle, far, t] of [[305, .52, .07], [60, .82, .05]] as const) { const a = angle * Math.PI / 180, [s, c] = [Math.sin(a), Math.cos(a)], p = (l: number, k: number): Point => on([s * l + c * k, u + c * l - s * k, o + .03]), m = hands.positions.length / 3; for (const q of [p(-.12, -t), p(far, -t), p(far, t), p(-.12, t)]) { hands.positions.push(...q); hands.normals.push(f[0] - g[0], 0, f[2] - g[2]); hands.uvs.push(0, 0); } hands.indices.push(m, m + 1, m + 2, m, m + 2, m + 3); } orient(hands);
    z.put(`${name} clock`, 'white', dial, { solid: false, shadow: false }); z.put(`${name} hands`, 'dark', hands, { solid: false, shadow: false });
  }
}
/** Turn every triangle to the side its first normal looks to. */
function orient(s: ReturnType<typeof surface>): void {
  for (let i = 0; i < s.indices.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => s.indices[i + k] * 3), p = s.positions, u = [0, 1, 2].map(k => p[b + k] - p[a + k]), v = [0, 1, 2].map(k => p[c + k] - p[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * s.normals[a] + n[1] * s.normals[a + 1] + n[2] * s.normals[a + 2] < 0) [s.indices[i + 1], s.indices[i + 2]] = [s.indices[i + 2], s.indices[i + 1]]; }
}

/** THE PODIUM: three white steps, `wide` metres each and 3.3 m deep, with their numbers. */
export function podium(z: Zone, name: string, place: Place, wide = 2.55, on = 0): void {
  const at = framed(place), w = wide / 2, s = surface(), faces = place[3] ?? 180;
  ([[0, 1.2, '1'], [-wide - .02, .85, '2'], [wide + .02, .55, '3']] as const).forEach(([r, h, n]) => { const third = n === '3' ? on : 0; box(s, at, [r - w, r + w + third], [third ? -.5 : -.1, h], [-1.66, 1.66], [0, 1, 2, 3, 4]); letters(z, `${name} number`, n, at([r, h * .2, 1.66]), faces, { high: h * .6, deep: .04, paint: 'navy', shadow: false, flush: true }); });
  z.put(name, 'white', s);
}

/** THE SURF CLUB: a bar open to the porch under a far-reaching roof, the boats' store behind it, and over the store a glazed room that looks
 * out to sea. 13 x 8.2 m; its floor lies .2 over its place. */
export function surfClub(z: Zone, name: string, place: Place): void {
  const at = framed(place), b = stood(name, place), F = .2, R = 5.2, U = R + .5, back = b.view('back'), right = b.view('right'), left = b.view('left');
  b.box('floor', 'deck', [-6.5, 6.5], [F - .1, F], [-3.9, 4.3], [4]); b.box('base', 'concrete-dark', [-6.5, 6.5], [-.1, F - .02], [-3.9, 4.3]);
  // (every wall laps 3 cm over its ends: here people stand close, so each ends that much before its corner)
  // (the store: white, three doors of timber to the street and long windows high in its sides; the bar's two cheeks, and a door in the left one)
  back.face('', 'white', [-5.67, 5.67], [F, R - .4], 3.42, [[-5, -2.5, F, F + 3.6, 'timber'], [-1.25, 1.25, F, F + 3.6, 'timber'], [2.5, 5, F, F + 3.6, 'timber']], .3);
  for (const v of [right, left]) v.face('', 'white', [-3.39, 1.57], [F, R - .4], 5.7, [[-2.6, .8, F + 2.4, F + 3.7]], .3);
  b.face('', 'white', [-5.67, -2.33], [F, R - .4], 1.6, [[-4.9, -3.2, F, F + 3.4, 'timber']], .3); b.face('', 'white', [4.53, 5.67], [F, R - .4], 1.6, []); b.box('', 'white', [-2.5, -2.3], [F, R - .4], [-.6, 1.6], [1]); b.box('', 'white', [4.5, 4.7], [F, R - .4], [-.6, 1.6], [3]);
  // (the bar: its back of timber with two shelves, and the counter)
  b.box('timber', 'timber', [-2.3, 4.5], [F, R - .4], [-.7, -.6], [2]); for (const u of [2.1, 3.1]) b.box('shelf', 'white', [-1.9, 4.1], [u, u + .09], [-.6, -.1], [1, 2, 3, 4, 5]);
  b.box('timber', 'timber', [-2.3, 4.5], [F, F + 1.62], [1.3, 1.55], [0, 2]); b.box('counter', 'white', [-2.5, 4.7], [F + 1.62, F + 1.76], [1, 2.05], [0, 1, 2, 3, 4, 5]);
  // (its roof on slim posts, and the room on it: glass between white bars on three sides)
  b.roof([-7.5, 7.5], [-4.4, 5.9], R + .1); b.posts([-6.1, -2.6, 2.1, 6.1], [F, R - .4], 3.75, .2);
  b.glass([-1.2, 5.3], [U - .5, U + 3.2], .6, 4); right.glass([-3.17, .57], [U - .5, U + 3.2], 5.3, 2); left.glass([-3.17, .57], [U - .5, U + 3.2], 1.2, 2); back.face('', 'white', [-1.17, 5.27], [U - .5, U + 3.2], 3.2, [[-.2, 4.4, U + 1.3, U + 2.4]], .25);
  for (const r of [-1.2, 5.3]) b.posts([r], [U - .5, U + 3.2], .6, .2); b.roof([-2.4, 6.4], [-4.3, 2.1], U + 3.7);
  b.put(z, {});
  letters(z, `${name} letters`, name, at([-6.7, R + .1, 4.95]), place[3] ?? 180, { high: 1, deep: .16, paint: 'coral', from: 'left' });
}
