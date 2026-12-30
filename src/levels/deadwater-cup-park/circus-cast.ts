import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { letters } from '../../parkKit/letters';
import { bearing } from '../../parkKit/parts';
import type { PutOptions, Stand, Zone } from '../../parkKit/plan';
import type { WreckZone } from '../../parkKit/wreck';
import { ball, beam, block, cutout, disc, moved, ring as hoopRing, space, type Move } from '../../parkKit/shapes';
import { faced, lattice, merge, surface, tube, turned, type Surface } from '../../parkKit/surfaces';
import { FELT, SEEN, type Prop } from './props/props';
import { RAD, dice, type XYZ } from './works';

// THE CAST OF THE SEA CIRCUS (circus.ts gives them their places): the two dolphins that hold the Hoop, one still smiling and one down to its bones; the shark under it; the three judges;
// the house, which was always painted; and the great diver. A creature lies in one upright plane, and is drawn by the hoops along its back.

/** An upright plane: from its foot along a bearing. A place in it is so far along, so high, and so far out to the right of it. */
type Plane = (along: number, up: number, right?: number) => [number, number, number];
export const plane = (foot: XYZ, way: number, size = 1): Plane => { const [dx, dz] = bearing(way); return (a, y, r = 0) => [foot[0] + (dx * a - dz * r) * size, foot[1] + y * size, foot[2] + (dz * a + dx * r) * size]; };
/** A hoop of a body: where its middle is in its plane, half its width, how deep it is towards its back and towards its belly. */
type Hoop = readonly [along: number, up: number, wide: number, back: number, belly?: number];
/** The way its back looks at each hoop (in the plane), if it goes along from its tail. */
const backs = (hoops: readonly Hoop[]): [number, number][] => hoops.map((_, i) => { const a = hoops[Math.max(0, i - 1)], b = hoops[Math.min(hoops.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
/** The hoop between two others, and the way its back looks. */
const between = (a: Hoop, b: Hoop, t: number): Hoop => [0, 1, 2, 3, 4].map(k => C.lerp(a[k] ?? a[3], b[k] ?? b[3], t)) as unknown as Hoop,
  turnedTo = (a: readonly number[], b: readonly number[], t: number): [number, number] => [C.lerp(a[0], b[0], t), C.lerp(a[1], b[1], t)];
/** A place on a hoop: 0 degrees is its right side, 90 its back, 270 its belly. */
const onHoop = (at: Plane, [a, y, w, up, down = up]: Hoop, [ba, by]: readonly [number, number], deg: number, more = 1): [number, number, number] => { const c = Math.cos(deg * RAD) * w * more,
  s = Math.sin(deg * RAD), d = s * (s > 0 ? up : down) * more; return at(a + ba * d, y + by * d, c); };
/** Rows of corners as one skin, which looks away from the middle of each row (or `inside`, towards it). */
function skin(rows: readonly (readonly XYZ[])[], middles: readonly XYZ[], inside = false): Surface {
  const s = surface(); rows.forEach((row, i) => row.forEach(p => { const m = middles[i], v = [0, 1, 2].map(k => (p[k] - m[k]) * (inside ? -1 : 1)), l = Math.hypot(...v) || 1; s.positions.push(...p);
    s.normals.push(...v.map(n => n / l)); s.uvs.push(p[0], p[2]); })); lattice(s, rows.length, rows[0].length); return s;
}
/** What of a body lies between two angles round its hoops. `ragged`: how far its last row's corners stand out of line, along it. */
function coat(at: Plane, hoops: readonly Hoop[], sides: number, from = 0, to = 360, more = 1): Surface {
  const b = backs(hoops); return skin(hoops.map((h, i) => Array.from({ length: sides + 1 }, (_, k) => onHoop(at, h, b[i], from + (to - from) * k / sides, more))), hoops.map(h => at(h[0], h[1])));
}
/** A flat fan over a ring of corners, looking one way. */
const lid = (row: readonly XYZ[], way: XYZ): Surface => { const s = surface();
  for (const p of row) { s.positions.push(...p); s.normals.push(...way); s.uvs.push(p[0], p[2]); } const [a, b, c] = [row[0], row[1], row[2]],
  n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])],
  out = n[0] * way[0] + n[1] * way[1] + n[2] * way[2] > 0; for (let k = 1; k + 1 < row.length; k++) s.indices.push(0, ...(out ? [k, k + 1] : [k + 1, k])); return s; };
/** The back and the cut edge of something sawn out of a sheet whose front looks south and lies at z 0. (Its corners are shared round the edge: at a hand's breadth nobody sees that the light runs round them.) */
type Outline = readonly (readonly [number, number])[];
function sheetBack(outline: Outline, thick: number, holes: readonly Outline[] = []): Surface {
  const out = all(cutout(outline, thick, holes).back); for (const list of [outline, ...holes]) { const f = out.positions.length / 3, n = list.length, hole = list !== outline,
    way = Math.sign(list.reduce((v, [x, y], i) => { const [u, w] = list[(i + 1) % n]; return v + x * w - u * y; }, 0)) * (hole ? -1 : 1);
    list.forEach(([x, y], i) => { const [a, b] = [list[(i + n - 1) % n], list[(i + 1) % n]], nx = (b[1] - a[1]) * way, ny = -(b[0] - a[0]) * way, l = Math.hypot(nx, ny) || 1;
      for (const q of [0, -thick]) { out.positions.push(x, y, q); out.normals.push(nx / l, ny / l, 0); out.uvs.push(x, y); } });
    for (let i = 0; i < n; i++) { const [a, b, c, d] = [f + i * 2, f + i * 2 + 1, f + ((i + 1) % n) * 2, f + ((i + 1) % n) * 2 + 1]; out.indices.push(...(way > 0 ? [a, d, c, a, b, d] : [a, c, d, a, d, b])); } }
  return out;
}
/** A blade: an outline of corners, sharp all round, `thick` at its middle. */
function blade(outline: readonly XYZ[], thick: number): Surface {
  const n = outline.length, mid = [0, 1, 2].map(k => outline.reduce((v, p) => v + p[k], 0) / n), [a, b] = [outline[0], outline[Math.floor(n / 2)]], c = outline[Math.floor(n / 4)], u = b.map((v, k) => v - a[k]),
    v = c.map((w, k) => w - a[k]), q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q) || 1, s = surface();
  for (const side of [1, -1]) { const first = s.positions.length / 3; s.positions.push(...mid.map((m, k) => m + q[k] / l * thick / 2 * side)); s.normals.push(...q.map(m => m / l * side)); s.uvs.push(0, 0);
    for (const p of outline) { s.positions.push(...p); s.normals.push(...q.map(m => m / l * side)); s.uvs.push(p[0], p[1]); } for (let i = 0; i < n; i++) { const e = first + 1 + i, f = first + 1 + (i + 1) % n;
    s.indices.push(first, ...(side > 0 ? [e, f] : [f, e])); } }
  // (which way round the outline goes is not known: every face is turned to look out)
  for (let t = 0; t < s.indices.length; t += 3) { const [i, j, k] = s.indices.slice(t, t + 3), P = (m: number): number[] => s.positions.slice(m * 3, m * 3 + 3), [A, B, D] = [P(i), P(j), P(k)],
    x = B.map((w, m) => w - A[m]), y = D.map((w, m) => w - A[m]), m = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    if (m[0] * s.normals[i * 3] + m[1] * s.normals[i * 3 + 1] + m[2] * s.normals[i * 3 + 2] < 0) { s.indices[t + 1] = k; s.indices[t + 2] = j; } }
  return s;
}
/** A thorn: three corners and a tip. */
function spike(base: readonly XYZ[], tip: XYZ): Surface {
  const s = surface(), mid = [0, 1, 2].map(k => base.reduce((v, p) => v + p[k], 0) / base.length);
  base.forEach((a, i) => { const b = base[(i + 1) % base.length], u = b.map((v, k) => v - a[k]), v = tip.map((w, k) => w - a[k]),
    n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1,
    out = n.reduce((w, q, k) => w + q * ((a[k] + b[k]) / 2 - mid[k]), 0) < 0 ? -1 : 1, f = s.positions.length / 3;
    for (const p of [a, b, tip]) { s.positions.push(...p); s.normals.push(...n.map(q => q / l * out)); s.uvs.push(0, 0); } s.indices.push(f, ...(out > 0 ? [f + 1, f + 2] : [f + 2, f + 1])); });
  return s;
}
/** A tooth from its root to its tip, `r` thick at the root. */
const tooth = (a: XYZ, b: XYZ, r: number): Surface => {
  const d = b.map((v, k) => v - a[k]), side = Math.abs(d[1]) < .9 * Math.hypot(...d) ? [d[2], 0, -d[0]] : [0, d[2], -d[1]], l = Math.hypot(...side) || 1, u = side.map(v => v / l),
    w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], m = Math.hypot(...w) || 1;
  return spike([90, 210, 330].map(g => a.map((v, k) => v + r * (Math.cos(g * RAD) * u[k] + Math.sin(g * RAD) * w[k] / m)) as unknown as XYZ), b);
};
const bar = (points: readonly XYZ[], radius: Parameters<typeof tube>[1], sides = 4, caps = true): Surface => tube(C.curve(points as readonly Point[]), radius, sides, caps);
const all = (...list: readonly Surface[]): Surface => list.reduce((into, s) => merge(into, s), surface());
const put = (z: Zone, name: string, paint: string, s: Surface | readonly Surface[], options: PutOptions = SEEN): void => z.put(name, paint, Array.isArray(s) ? all(...s as Surface[]) : s as Surface, options);
/** The same for what is large: to the next ten centimetres. (The level keeps such numbers in fewer characters.) */
const putLarge: typeof put = (z, name, paint, s, options = SEEN) => { const one = Array.isArray(s) ? all(...s as Surface[]) : all(s as Surface); one.positions = one.positions.map(v => Math.round(v * 10) / 10);
  z.put(name, paint, one, options); };

// ---- THE DOLPHINS ----------------------------------------------------------------------------------------------------------------------------------
/** A dolphin twenty metres long that stands on its tail and leans over in one leap: from its tail to where its beak begins. */
const DOLPHIN: readonly Hoop[] = [[.2, 1.2, .34, .42], [-.35, 2.5, .5, .62], [-.85, 4.3, .92, 1.05], [-.8, 6.4, 1.4, 1.5], [.05, 8.5, 1.72, 1.8, 1.75], [1.7, 10.5, 1.88, 1.92, 1.9], [3.9, 12.2, 1.86, 1.86, 1.86],
  [6.4, 13.5, 1.7, 1.66, 1.66], [8.6, 14.3, 1.5, 1.46, 1.42], [10.2, 14.72, 1.42, 1.36, 1.24], [11.5, 14.8, 1.16, 1.1, .98], [12.15, 14.62, .72, .74, .74], [12.3, 14.5, .05, .05, .05]];
const UPPER: readonly Hoop[] = [[11.5, 14.4, .82, .4, .1], [12.8, 14.42, .62, .32, .1], [14, 14.52, .44, .26, .1], [14.7, 14.62, .2, .13, .07], [14.78, 14.63, .02, .02, .02]],
  LOWER: readonly Hoop[] = [[11.2, 13.92, .8, .1, .42], [12.6, 13.78, .58, .08, .32], [13.7, 13.86, .4, .08, .24], [14.35, 14, .18, .05, .11], [14.43, 14.02, .02, .02, .02]];
/** Where the bar of the trapeze lies in its beak. */
export const BEAK = [13.7, 14.2] as const;
const plinth = (z: Zone, name: string, [x, y, q]: XYZ): void => {
  z.turned(name, 'plaster', [x, q], [[2.05, -.6], [1.95, .4], [1.55, .85], [1.1, 1], [0, 1.05]], { y, sides: 10, ...SEEN }); z.turned(name, 'basin-tile', [x, q], [[2.1, 0], [2.05, .32]], { y, sides: 10, ...SEEN });
  z.turned(`${name}, felt`, 'plaster', [x, q], [[2, -.3], [1.7, 1], [1.2, 5.5], [0, 5.5]], { y, sides: 8, ...FELT, rock: true });
};
/** One wing of its tail: laid flat on the plinth. */
const fluke = (at: Plane, s: number): Surface => blade([[0, 1.02, 0], [.7, .98, s * .9], [.55, .95, s * 2], [-.5, .93, s * 2.5], [-.45, 1, s * 1.2], [-.5, 1.04, s * .2]].map(([a, y, r]) => at(a, y, r)), .3);
/** THE ONE THAT STILL SMILES. */
export function dolphin(z: Zone, foot: XYZ, way: number, size = 1): void {
  const at = plane(foot, way, size), name = 'Smiling dolphin'; plinth(z, name, foot);
  putLarge(z, name, 'plaster-green', [coat(at, DOLPHIN, 7, -28, 208), fluke(at, 1), fluke(at, -1)]); putLarge(z, name, 'plaster', coat(at, DOLPHIN, 4, 208, 332));
  put(z, `${name}, beak`, 'plaster-green', coat(at, UPPER, 6)); put(z, `${name}, beak below`, 'plaster', coat(at, LOWER, 6));
  // its smile goes on up the cheek, and it has an eye for whoever comes flying
  for (const s of [1, -1]) {
    const cheek = [[12.1, 14.16, .82], [11.5, 14.02, 1.08], [10.8, 14.02, 1.33], [10.25, 14.26, 1.45], [10, 14.62, 1.47]].map(([a, y, r]) => at(a, y, r * s)),
      aside = at(.28, .22, s).map((v, k) => v - at(0, 0)[k]) as unknown as XYZ; put(z, `${name}, smile`, 'night', bar(cheek, .085, 3, false));
    put(z, `${name}, eye`, 'white-trim', disc(at(10.95, 15.05, 1.2 * s), aside, .4, .06, 9, false)); put(z, `${name}, pupil`, 'night', disc(at(11.05, 15.02, 1.24 * s), aside, .23, .07, 7, false));
    put(z, `${name}, brow`, 'plaster-green', bar([[11.42, 15.3, 1.02], [11.05, 15.52, 1.1], [10.55, 15.42, 1.2]].map(([a, y, r]) => at(a, y, r * s)), .13, 4));
    // a flipper, laid back
    const [ha, hy] = DOLPHIN[7]; put(z, name, 'plaster-green', blade([[ha + .5, hy - .7, 1.35], [ha - .4, hy - 1.5, 2.3], [ha - 2, hy - 2.9, 3.1], [ha - 1.9, hy - 1.9, 2.3],
      [ha - 1.1, hy - .9, 1.5]].map(([a, y, r]) => at(a, y, r * s)), .34));
  }
  // the fin on its back; its tip is off, and the iron shows
  const b = backs(DOLPHIN), on = (i: number, out: number): [number, number] => [DOLPHIN[i][0] + b[i][0] * (DOLPHIN[i][3] + out), DOLPHIN[i][1] + b[i][1] * (DOLPHIN[i][3] + out)],
    [f0, f1, f2] = [on(7, -.25), on(5, -.25), on(5, 1.75)];
  put(z, name, 'plaster-green', blade([at(...f0), at((f0[0] + f2[0]) / 2 + .1, (f0[1] + f2[1]) / 2 + .45), at(f2[0] + .35, f2[1] + .1), at(f2[0] - .25, f2[1] - .1),
    at((f1[0] + f2[0]) / 2 + .25, (f1[1] + f2[1]) / 2), at(...f1)], .5)); put(z, `${name}, iron`, 'rust', bar([at(f2[0], f2[1] - .1), at(f2[0] - .4, f2[1] + .45)], .05, 3));
  // a hole in its side, down to the laths
  const [i, deg] = [4, 12], hole = [[0, -26], [.45, -34], [1, -22], [1.25, 4], [.9, 24], [.35, 18],
    [-.1, 2]].map(([t, d]) => onHoop(at, between(DOLPHIN[i], DOLPHIN[i + 1], Math.max(0, t)), turnedTo(b[i], b[i + 1], Math.max(0, t)), deg + d, 1.02));
  put(z, `${name}, hole`, 'lath', lid(hole, at(0, 0, 1).map((v, k) => v - at(0, 0)[k]) as unknown as XYZ));
}
/** THE OTHER ONE, the fire's side: what was in it all along. Its jaw still goes. */
export function bones(z: Zone, foot: XYZ, way: number, size = 1): void {
  const at = plane(foot, way, size), name = 'Bone dolphin', b = backs(DOLPHIN), STUB = 3; plinth(z, name, foot);
  // as far as the fire did not come its plaster is whole; there it ends in a torn edge
  const kept = DOLPHIN.slice(0, STUB + 1), torn = (k: number): number => .15 + .75 * dice(k * 3.1 + 2), last = kept[STUB], next = DOLPHIN[STUB + 1],
    rim = (deg: number, k: number): XYZ => { const t = torn(k); return onHoop(at, between(last, next, t), turnedTo(b[STUB], b[STUB + 1], t), deg); };
  for (const [paint, from, to, n] of [['plaster-green', -28, 208, 7], ['plaster', 208, 332, 4]] as const) {
    const rows = kept.map((h, i) => Array.from({ length: n + 1 }, (_, k) => onHoop(at, h, b[i], from + (to - from) * k / n))),
    edge = Array.from({ length: n + 1 }, (_, k) => rim(from + (to - from) * k / n, (from === 208 ? 7 + k : k) % 11));
    putLarge(z, name, paint, skin([...rows, edge], [...kept.map(h => at(h[0], h[1])), at(last[0], last[1])]));
    putLarge(z, `${name}, torn`, 'lath', skin([rows[rows.length - 1], edge], [at(last[0], last[1]), at(last[0], last[1])], true)); }
  putLarge(z, name, 'plaster-green', [fluke(at, 1), fluke(at, -1)]);
  put(z, `${name}, laths`, 'lath', lid(Array.from({ length: 10 }, (_, k) => onHoop(at, last, b[STUB], k * 36, .97)), at(b[STUB][1], -b[STUB][0]).map((v, k) => v - at(0, 0)[k]) as unknown as XYZ));
  // its backbone, knuckle by knuckle, each with its spur
  const spine = space(DOLPHIN.slice(STUB).map((h, i) => { const q = b[STUB + i], up = h[3] * .5; return [h[0] + q[0] * up, h[1] + q[1] * up, 0] as const; }), .98).points, knuckles: Surface[] = [];
  { const beads = spine.flatMap(([a, y], i) => i < spine.length - 1 ? [[a, y, .27], [(a + spine[i + 1][0]) / 2, (y + spine[i + 1][1]) / 2, .47 - .012 * i]] : [[a, y, .27]]);
    knuckles.push(tube(C.curve(beads.map(([a, y]) => at(a, y))), (_t, _p, i) => beads[i][2] * size, 4)); } // (one string of beads)
  spine.slice(0, -3).forEach(([a, y], i) => { // (a thorn on every one of them)
    const [a2, y2] = spine[i + 1], l = Math.hypot(a2 - a, y2 - y), u = [(a2 - a) / l, (y2 - y) / l], m = [(a + a2) / 2, (y + y2) / 2],
      on = (t: number, out: number, x = 0): XYZ => at(m[0] + u[0] * t * l - u[1] * out, m[1] + u[1] * t * l + u[0] * out, x), tip = on(-.12, 1.2 + .55 * Math.sin(i / spine.length * Math.PI));
    knuckles.push(spike([on(.3, .2), on(-.24, .2, .15), on(-.24, .2, -.15)], tip));
  });
  putLarge(z, name, 'bone', knuckles);
  // its ribs
  const ribs: Surface[] = []; for (const t of [4.15, 4.6, 5.05, 5.5, 5.95, 6.4, 6.85, 7.3]) { const i = Math.floor(t), h = between(DOLPHIN[i], DOLPHIN[i + 1], t - i), q = turnedTo(b[i], b[i + 1], t - i),
    long = t > 7 ? -25 : t < 4.3 ? -30 : -62; for (const s of [1,
    -1]) if (!(s === 1 && t === 5.95)) ribs.push(bar([84, 38, -12, long].filter((d, k, l) => k < 3 || d < l[2]).map(d => { const p = onHoop(at, h, q, s > 0 ? d : 180 - d, d > 60 ? .62 : .96); return p; }),
    u => (.17 - .15 * u ** 3) * size, 3, false)); }
  putLarge(z, name, 'bone', ribs);
  // its skull: a dome, a hollow for an eye with something in it, a beak full of pegs
  const skull: readonly Hoop[] = [[8.35, 14.4, .05, .05, .05], [8.5, 14.45, .5, .5, .6], [9, 14.6, 1.02, .85, .7], [9.9, 14.8, 1.22, .98, .72], [10.8, 14.78, 1.04, .8, .6], [11.5, 14.66, .62, .44, .3],
    [12.8, 14.66, .4, .24, .16], [14.1, 14.68, .3, .2, .12], [15.1, 14.74, .14, .1, .08], [15.18, 14.75, .02, .02, .02]];
  putLarge(z, `${name}, skull`, 'bone', coat(at, skull, 9)); for (const s of [1, -1]) {
    put(z, `${name}, socket`, 'night', disc(at(10.35, 14.72, s * 1.1), at(.35, .12, s).map((v, k) => v - at(0, 0)[k]) as unknown as XYZ, .42, .06, 8, false));
    put(z, `${name}, spark`, 'ghost', disc(at(10.42, 14.7, s * 1.17), at(.35, .12, s).map((v, k) => v - at(0, 0)[k]) as unknown as XYZ, .13, .03, 6, false), { ...SEEN, shadow: false }); }
  const pegs = (y: number, down: number, from: number, to: number,
    n: number): Surface => all(...[1, -1].flatMap(s => Array.from({ length: n },
    (_, k) => { const a = C.lerp(from, to, k / (n - 1)), w = C.lerp(.46, .2, k / (n - 1)) * s; return tooth(at(a, y, w), at(a + .03, y + down, w * .96), .085); })));
  put(z, `${name}, teeth`, 'white-trim', pegs(14.56, -.32, 12, 14.6, 5));
  const jaw: readonly Hoop[] = [[10.6, 14.05, .72, .12, .3], [11.8, 13.98, .5, .1, .2], [13.4, 13.98, .32, .08, .16], [14.8, 14.06, .14, .05, .1], [14.88, 14.07, .02, .02, .02]], hinge = at(10.6, 14.2);
  z.wreck('Bone dolphin, jaw', { does: 'swings', angle: 5, every: 1.7, axis: at(0, 0, 1).map((v, k) => v - at(0, 0)[k]) as unknown as XYZ, pivot: hinge },
    w => { put(w, 'Jaw', 'bone', coat(at, jaw.map(([a, y, ...r]): Hoop => [a, y - (a - 10.6) * .12, ...r] as unknown as Hoop), 6)); put(w, 'Jaw, teeth', 'white-trim', pegs(13.72, .3, 12.3, 14.3, 4)); });
}

// ---- THE SHARK: it swims in the floor of the tank, right under the Hoop ------------------------------------------------------------------------------
/** It looks along `way` and up; `foot` is where it comes up through the floor. */
export function shark(z: Zone, foot: XYZ, way: number): void {
  const at = plane(foot, way, 1.25), name = 'Shark', upper: readonly Hoop[] = [[-.95, -.4, 1.3, .8, .3], [-.75, .5, 1.24, .78, .34], [-.3, 1.3, 1.06, .7, .3], [.4, 1.95, .74, .52, .2], [1.05, 2.22, .24, .22, .1],
    [1.2, 2.2, .02, .02, .02]], lower: readonly Hoop[] = [[1.1, -.4, 1.12, .3, .6], [1.45, .3, 1.02, .28, .52], [1.95, .86, .7, .2, .4], [2.35, 1.12, .2, .08, .14], [2.45, 1.12, .02, .02, .02]];
  put(z, name, 'navy', coat(at, upper, 6, -8, 188)); put(z, name, 'plaster', coat(at, lower, 5, 172, 368)); put(z, `${name}, mouth`, 'door-red', [coat(at, upper, 3, 188, 352), coat(at, lower, 3, 8, 172)]);
  put(z, `${name}, throat`, 'night', lid([at(-.7, .1, 1.1), at(-.7, .1, -1.1), at(1.3, .1, -1), at(1.3, .1, 1)], [0, 1, 0]));
  const teeth: Surface[] = []; for (const [hoops, down] of [[upper, 1], [lower, -1]] as const) { const b = backs(hoops);
    for (const s of [1, -1]) for (let k = 0; k < 5; k++) { const t = .9 + k * .55, i = Math.min(hoops.length - 2, Math.floor(t)), f = t - i, h = between(hoops[i], hoops[i + 1], f), q = turnedTo(b[i], b[i + 1], f),
    [a, y, w] = h, long = .5 - .04 * k; teeth.push(tooth(at(a - q[0] * down * .02, y - q[1] * down * .02, w * .93 * s), at(a - q[0] * down * long, y - q[1] * down * long, w * .84 * s), .17)); } }
  put(z, `${name}, teeth`, 'white-trim', teeth);
  for (const s of [1, -1]) { const look = at(.25, .15, s).map((v, k) => v - at(0, 0)[k]) as unknown as XYZ; put(z, `${name}, eye`, 'white-trim', disc(at(-.52, 1.32, s * 1.12), look, .24, .05, 7, false));
    put(z, `${name}, pupil`, 'night', disc(at(-.44, 1.34, s * 1.15), look, .11, .07, 6, false)); put(z, name, 'navy', bar([at(-.95, 1.62, s * .95), at(-.18, 1.5, s * 1.16)], .1, 4)); }
  // the fin on its back: from behind one would take it for a boulder
  put(z, name, 'navy', blade([[-.72, 1.05], [-1.2, 1.95], [-1.95, 2.45], [-1.75, 1.6], [-1.7, .5], [-.95, .1]].map(([a, y]) => at(a, y)), .42));
  // the corners of its mouth
  for (const s of [1, -1]) { const cheek = ([[.42, .2, 1.16], [-.74, .66, 1.23], [-.97, -.4, 1.3], [1.14, -.4, 1.12], [1.5, .46, 1]] as const).map(([a, y, r]) => at(a, y, r * s)),
    out = at(0, 0, s).map((v, k) => v - at(0, 0)[k]) as unknown as XYZ;
    put(z, name, 'navy', lid(cheek, out)); put(z, `${name}, mouth`, 'door-red', lid(cheek, out.map(v => -v) as unknown as XYZ)); }
}

// ---- THE JUDGES ------------------------------------------------------------------------------------------------------------------------------------
/** Letters painted on something: the faces of the kit's letters alone. `place` says where a place lies that is u metres to the right of their middle and v over their foot, `way` where they look. */
export function lettered(z: Zone, name: string, paint: string, text: string, high: number, place: (u: number, v: number) => Point, way: Point): void {
  let s = surface(); letters({ put: (_: string, __: string, made: Surface) => { s = made; } } as unknown as Zone, name, text, [0, 0, 0], 180, { high, deep: .01, paint, flush: true, gap: .14 });
  // (a stroke comes in pieces of four corners, one after the other: two that go on in nearly the same way are drawn as one)
  type Flat = [number, number]; const out = surface(), pieces: Flat[][] = [], meet = (a: Flat, b: Flat): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < .01 * high,
    along = ([a, b]: Flat[]): Flat => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }; let once = false;
  for (let k = 0; k < s.indices.length; k += 6) { if (s.normals[s.indices[k] * 3 + 2] < .9) continue;
    const q = [0, 1, 2, 5].map((j): Flat => { const i = s.indices[k + j] * 3; return [s.positions[i], s.positions[i + 1]]; }), last = pieces[pieces.length - 1];
    once = !!last && !once && meet(last[1], q[0]) && meet(last[2], q[3]) && along(last)[0] * along(q)[0] + along(last)[1] * along(q)[1] > .7; if (once) { last[1] = q[1]; last[2] = q[2]; } else pieces.push(q); }
  for (const q of pieces) { const f = out.positions.length / 3;
    for (const [u, v] of q) { const p = place(u, v); out.positions.push(...p); out.normals.push(...way); out.uvs.push(0, 0); } out.indices.push(f, f + 1, f + 2, f, f + 2, f + 3); }
  z.put(name, paint, faced(out), { ...SEEN, shadow: false });
}
/** A board on a stick in the hand of a judge who sits at `seat` (it begins so much `up` from his hand): `boo` stands on it till somebody flies through its `zone`; then he turns it round, and there is his mark. */
export function mark(z: Zone, of: string, [x, y, q, faces = 180]: Stand, hand: XYZ, up: number, boo: string, what: string, zone: WreckZone): void {
  const a = (180 - faces) * RAD, at = (u: number, v: number, w: number): Point => [x + (hand[0] + u) * Math.cos(a) + (hand[2] + w) * Math.sin(a), y + hand[1] + v,
    q - (hand[0] + u) * Math.sin(a) + (hand[2] + w) * Math.cos(a)];
  z.wreck(of, { does: 'topples', pivot: at(0, 0, 0), from: { turn: 180, axis: [0, 1, 0], move: [0, .34, 0] }, zone, hold: .04, seconds: .3, back: 25 }, w => {
    put(w, `${of}, board`, 'ply-dark', moved(block([1.5, 1.15, .06], { closed: true }), { turn: [0, 180 - faces, 0], at: at(0, up, 0) }));
    put(w, `${of}, stick`, 'new-pale', bar([at(0, up - 1.15, 0), at(0, up + .1, 0)], .05, 4));
    lettered(w, `${of}, mark`, 'spray-black', what, .82, (u, v) => at(u, v + up + .17, .05), [Math.sin(a), 0, Math.cos(a)]);
    lettered(w, `${of}, boo`, 'spray-red', boo, .86, (u, v) => at(-u, v + up + .15, -.05), [-Math.sin(a), 0, -Math.cos(a)]); });
}
/** Each sits on y 0 and looks south: two metres of him over it, his legs down in front. */
export const MISS_DEADWATER: Prop = z => { // the beauty queen of 1958: she has waited for her crown to be taken back
  const n = 'Miss Deadwater', limb = (...p: XYZ[]): Surface => bar(p, .07, 4);
  put(z, n, 'spray-red', turned(0, 0, [[.5, -.1], [.52, .22], [.3, .62], [.36, 1.05], [.2, 1.3], [0, 1.32]], { sides: 8 }));
  put(z, n, 'spray-red', moved(block([.92, .3, 1], { taper: [.8, 1] }), { at: [0, -.08, .42] }));
  put(z, `${n}, sash`, 'spray-white', bar([[-.36, 1.24, .1], [-.1, .95, .36], [.2, .55, .36], [.42, .2, .28]], .1, 3));
  put(z, `${n}, bones`, 'sheet', [limb([0, 1.25, 0], [0, 1.55, 0]), limb([-.34, 1.18, 0], [-.72, .9, .2], [-.6, .5, .62]), limb([.34, 1.18, 0], [.8, 1.3, .15], [.98, 1.85, .3]),
    ...[-.24, .24].map(x => limb([x, .05, .9], [x * 1.1, -.85, 1], [x * 1.1, -.92, 1.05]))]);
  z.wreck(`${n}, head`, { does: 'watches', pivot: [0, 1.5, 0], looks: [0, 0, 1], turn: [76, 40] }, w => { // (it turns after whoever rides; that is what a jury is for)
    put(w, `${n}, skull`, 'sheet', [moved(ball([.36, .4, .38], { sides: 9, rings: 5 }), { at: [0, 1.92, 0] }), moved(block([.4, .26, .36], { taper: [1.15, 1] }), { at: [0, 1.5, .08] })]);
    put(w, `${n}, face`, 'spray-black', [...[-.15, .15].map(x => disc([x, 1.9, .34], [x, 0, 1], .12, .04, 7, false)), disc([0, 1.74, .37], [0, 0, 1], .05, .03, 3, false),
      moved(block([.26, .035, .02]), { at: [0, 1.62, .27] })]);
    put(w, `${n}, gaze`, 'ghost', [-.15, .15].map(x => disc([x * 1.02, 1.9, .36], [x, 0, 1], .05, .04, 5, false)), { ...SEEN, shadow: false });
    put(w, `${n}, hair`, 'rail', moved(ball([.46, .46, .46], { sides: 8, rings: 4, from: -.75 }), { turn: [-28, 0, 0], at: [0, 1.98, -.12] }));
    const crown = surface(); for (let k = 0; k < 6; k++) { const a = k * 60 + 30, p = (d: number, r: number, y: number): XYZ => [Math.cos(d * RAD) * r, y, Math.sin(d * RAD) * r - .08];
      for (const e of [1, -1]) merge(crown, lid([p(a - 30, .27, 2.36), p(a + 30, .27, 2.36), p(a, .36, 2.72)], [e * Math.cos(a * RAD), e * .2, e * Math.sin(a * RAD)])); } put(w, `${n}, crown`, 'spray-white', crown); });
  put(z, `${n}, shoes`, 'spray-black', [-.26, .26].map(x => moved(block([.2, .16, .42], { taper: [.8, .6] }), { turn: [24, 0, 0], at: [x, -1.06, 1.14] })));
};
export const THE_DIVER: Prop = z => { // nobody has looked whether there is anybody in it
  const n = 'Old diver', sleeve = (...p: XYZ[]): Surface => bar(p, .19, 6);
  put(z, n, 'new', [turned(0, 0, [[.52, -.12], [.62, .3], [.6, .8], [.42, 1.15], [0, 1.2]], { sides: 9 }), sleeve([-.46, .98, 0], [-.86, .6, .3], [-.5, .28, .78]),
    sleeve([.46, .98, 0], [.88, .72, .4], [.74, 1.12, .78]), ...[-.3, .3].map(x => sleeve([x, .1, .2], [x * 1.1, .12, .95], [x * 1.2, -.95, 1]))]);
  put(z, `${n}, boots`, 'spray-black', [-.36, .36].map(x => moved(block([.42, .3, .66], { taper: [.8, .7] }), { at: [x, -1.24, 1.08] })));
  put(z, `${n}, helmet`, 'rail', turned(0, 0, [[.66, 1.1], [.6, 1.24], [.44, 1.3]], { sides: 10 }));
  z.wreck(`${n}, head`, { does: 'watches', pivot: [0, 1.3, 0], looks: [0, 0, 1], turn: [80, 26] }, w => { // (now one knows: there is)
    put(w, `${n}, helmet`, 'rail', [moved(ball([.56, .58, .56], { sides: 10, rings: 6 }), { at: [0, 1.8, 0] }), moved(hoopRing(.3, .07, { sides: 10, round: 4 }), { turn: [90, 0, 0], at: [0, 1.82, .52] }),
      ...[-1, 1].map(s => moved(hoopRing(.17, .05, { sides: 7, round: 3 }), { turn: [0, 0, 90], at: [s * .54, 1.84, .05] })), bar([[-.2, 2.3, -.2], [-.3, 2.6, -.4], [-.1, 2.7, -.8]], .06, 4)]);
    put(w, `${n}, glass`, 'spray-black', [disc([0, 1.82, .5], [0, 0, 1], .28, .05, 8, false), ...[-1, 1].map(s => disc([s * .53, 1.84, .05], [s, 0, 0], .15, .04, 6, false))]);
    put(w, `${n}, gaze`, 'ghost', [-.1, .1].map(x => disc([x, 1.84, .54], [0, 0, 1], .055, .03, 5, false)), { ...SEEN, shadow: false }); });
  put(z, `${n}, belt`, 'tarp', moved(block([1.12, .16, 1.04]), { at: [0, .1, 0] }));
};
export const SEA_LION: Prop = z => { // the last artist of the house, in plaster. The ball never fell
  const n = 'Sea lion', at = plane([0, 0, 0], 180), hoops: readonly Hoop[] = [[-.75, .1, .16, .12], [-.45, .16, .42, .24], [0, .34, .6, .42], [.12, .8, .56, .48], [.02, 1.3, .42, .38], [.04, 1.7, .32, .3],
    [.22, 1.98, .3, .28], [.5, 2.12, .2, .18], [.66, 2.2, .1, .1]];
  put(z, n, 'tarp', [coat(at, hoops, 9), ...[1, -1].flatMap(s => [blade([[.1, .72, .5], [.5, .3, .95], [.75, -.12, 1.25], [.4, .02, 1.05], [.05, .3, .6]].map(([a, y, r]) => at(a, y, r * s)), .16),
    blade([[-.65, .12, .08], [-1.05, .1, .5], [-1.2, .08, .2], [-.8, .1, 0]].map(([a, y, r]) => at(a, y, r * s)), .1)])]);
  put(z, `${n}, bib`, 'sheet', coat(at, hoops.slice(2, 6).map(([a, y, w, u, d = u]): Hoop => [a, y, w * .8, u, d * 1.05]), 4, 215, 325));
  for (const s of [1, -1]) { put(z, `${n}, eye`, 'spray-black', disc(at(.34, 2.12, s * .25), at(.5, .3, s), .065, .03, 6, false));
    put(z, `${n}, whiskers`, 'sheet', [.1, -.08].map(y => bar([at(.56, 2.1, s * .12), at(.62, 2.1 + y, s * .52)], .014, 3, false))); }
  for (const k of [0, 1, 2, 3, 4, 5]) put(z, `${n}, ball ${k % 2}`, k % 2 ? 'spray-red' : 'spray-white',
    moved(turned(0, 0, [[0, -.52], [.32, -.41], [.5, -.14], [.5, .14], [.32, .41], [0, .52]], { sides: 2, from: k * 60, to: k * 60 + 60 }), { turn: [20, 0, 14], at: at(.72, 2.8) }));
  put(z, `${n}, collar`, 'rail', moved(hoopRing(.38, .07, { sides: 9, round: 4 }), { turn: [-8, 0, 0], at: at(.02, 1.5) }));
  put(z, `${n}, tape`, 'new-pale', bar([[-1.12, .4, .5], [-.7, .15, .7]], .05, 4));
};

// ---- THE HOUSE: it was never full, so they painted one ----------------------------------------------------------------------------------------------
/** One of them: where he sits, how tall his head stands, what he wears, and what he has on his head or in his hand. */
interface Guest { x: number; y: number; coat: string; hat?: 'bowler' | 'sailor' | 'bow' | 'hair' | 'fez'; hatPaint?: string; arms?: 'up' | 'wave'; pale?: string; mouth?: 'grin' | 'oh' }
/** Three or four people sawn out of one board and propped up from behind: `at` 0 is its middle, it stands on y 0 and looks south. */
export const guests = (name: string, list: readonly Guest[]): Prop => z => {
  const cut = (outline: readonly (readonly [number, number])[], paint: string, off: number): void => { const { front, back } = cutout(outline, 0); put(z, name, paint, moved(front, { at: [0, 0, off] }));
    put(z, `${name}, wood`, 'timber-pale', moved(back, { at: [0, 0, off] })); }; // (paper-thin: at the breadth of a board nobody sees that it has no edge, and there are forty of them)
  const face = (outline: readonly (readonly [number, number])[], paint: string, off: number): void => put(z, `${name} ${paint}`, paint, moved(cutout(outline, .02).front, { at: [0, 0, off] }),
    { ...SEEN, shadow: false }), round = (x: number, y: number, a: number, b = a, n = 8, from = 0): [number, number][] => Array.from({ length: n },
    (_, i) => { const d = (i / n * 360 + from) * RAD; return [x + Math.cos(d) * a, y + Math.sin(d) * b]; });
  list.forEach(({ x, y, coat: wears, hat, hatPaint = 'dark', arms, pale = 'plaster', mouth = 'grin' }, i) => {
    const off = (i % 2) * .16, s = x < 0 ? 1 : -1, w = .66;
    cut(arms === 'up' ? [[x - w, 0], [x + w, 0], [x + w, y - .95], [x + w + .28, y - .1], [x + w + .22, y + .5], [x + w - .1, y + .5], [x + w - .12, y - .2], [x + .3, y - .55], [x - .3, y - .55],
      [x - w + .12, y - .2], [x - w + .1, y + .5], [x - w - .22, y + .5], [x - w - .28, y - .1], [x - w, y - .95]] : arms === 'wave' ? [[x - w, 0], [x + w, 0], [x + w, y - .85], [x + .42, y - .56],
      [x - .3, y - .55], [x - w + .1, y - .25], [x - w - .1, y + .55], [x - w - .42, y + .5], [x - w - .26, y - .4], [x - w, y - .95]].map(([a, b]) => [x + (a - x) * s, b] as const) : [[x - w, 0], [x + w, 0],
      [x + w, y - .8], [x + .4, y - .55], [x - .4, y - .55], [x - w, y - .8]], wears, off);
    cut(round(x, y, .42, .5, 9, 90), pale, off + .1); const f = off + .13;
    for (const e of [-1, 1]) { face(round(x + e * .16, y + .08, .1, .13, 6), 'white-trim', f); face(round(x + e * .14, y + .06, .055, .07, 5), 'night', f + .02); }
    face(mouth === 'oh' ? round(x, y - .24, .1, .13, 6) : [[x - .26, y - .14], [x - .14, y - .3], [x, y - .34], [x + .14, y - .3], [x + .26, y - .14], [x, y - .19]], mouth === 'oh' ? 'night' : 'door-red', f);
    if (hat) face(({ bowler: [[x - .56, y + .26], [x + .56, y + .26], [x + .5, y + .36], [x + .34, y + .38], [x + .3, y + .74], [x, y + .84], [x - .3, y + .74], [x - .34, y + .38], [x - .5, y + .36]],
      sailor: [[x - .4, y + .3], [x + .4, y + .3], [x + .52, y + .62], [x - .52, y + .62]], fez: [[x - .3, y + .3], [x + .3, y + .3], [x + .22, y + .82], [x - .22, y + .82]],
      hair: [[x - .42, y - .3], [x - .56, y - .3], [x - .56, y + .3], [x - .3, y + .66], [x + .3, y + .66], [x + .56, y + .3], [x + .56, y - .3], [x + .42, y - .3], [x + .36, y + .3], [x, y + .4],
        [x - .36, y + .3]], bow: [[x - .4, y + .34], [x - .1, y + .5], [x + .1, y + .5], [x + .4, y + .34], [x + .44, y + .84], [x + .1, y + .62], [x - .1, y + .62], [x - .44, y + .84]] } as const)[hat], hatPaint,
        f + .02);
  });
  const [a, b] = [Math.min(...list.map(g => g.x)), Math.max(...list.map(g => g.x))]; put(z, `${name}, felt`, 'timber', moved(block([b - a + 1.3, 1.7, .3]), { at: [(a + b) / 2, 0, -.05] }), FELT);
  put(z, `${name}, prop`, 'timber', [beam([a + .3, 1.2, -.1], [a + .3, 0, -.75], .1), beam([b - .3, 1.2, -.1], [b - .3, 0, -.75], .1)]);
};

/** The last guest of the carousel, a boy of nine or so who got on in 1958 and wants to go again: he sits on `seat` and looks south, his arms in the air. */
export function lastGuest(z: Zone, seat: XYZ): void {
  const n = 'Last guest', lift = (s: Surface): Surface => moved(s, { at: seat }), limb = (...p: XYZ[]): Surface => bar(p, .055, 3, false);
  put(z, n, 'white', lift(moved(block([.52, .56, .34], { taper: [.86, .9] }), { at: [0, .08, 0] })));
  put(z, `${n}, collar`, 'navy', [lift(moved(block([.6, .1, .44], { taper: .8 }), { at: [0, .56, 0] })), lift(moved(block([.58, .24, .5]), { at: [0, -.12, .06] }))]);
  put(z, `${n}, bones`, 'bone', [lift(moved(ball([.27, .29, .28], { sides: 8, rings: 5 }), { at: [0, .98, .02] })), lift(moved(block([.3, .17, .26], { taper: [1.15, 1] }), { at: [0, .67, .07] })),
    ...[-1, 1].flatMap(s => [lift(limb([s * .24, .56, 0], [s * .5, .82, .06], [s * .44, 1.24, .1])), lift(limb([s * .24, -.04, .16], [s * .52, -.1, .5], [s * .56, -.62, .44]))])]);
  put(z, `${n}, face`, 'night', [...[-.11, .11].map(x => lift(disc([x, 1, .26], [x * .6, 0, 1], .085, .03, 6, false))), lift(moved(block([.2, .05, .02]), { at: [0, .73, .2] }))]);
  put(z, `${n}, cap`, 'white', lift(turned(0, 0, [[.24, 1.19], [.33, 1.33], [0, 1.36]], { sides: 8 })));
  put(z, `${n}, shoes`, 'red', [-1, 1].map(s => lift(moved(block([.13, .12, .3]), { at: [s * .56, -.76, .5] }))));
}

// ---- LETTERS a man high and more, sawn out of a sheet: their outlines, one metre high -------------------------------------------------------------------
const LETTERS: Readonly<Record<string, readonly [wide: number, outline: Outline, hole?: Outline]>> = {
  D: [.74, [[0, 0], [.4, 0], [.62, .12], [.74, .36], [.74, .64], [.62, .88], [.4, 1], [0, 1]], [[.2, .18], [.2, .82], [.36, .82], [.5, .7], [.54, .5], [.5, .3], [.36, .18]]],
  E: [.6, [[0, 0], [.6, 0], [.6, .17], [.2, .17], [.2, .42], [.52, .42], [.52, .58], [.2, .58], [.2, .83], [.6, .83], [.6, 1], [0, 1]]],
  A: [.8, [[0, 0], [.2, 0], [.27, .22], [.53, .22], [.6, 0], [.8, 0], [.5, 1], [.3, 1]], [[.32, .39], [.48, .39], [.4, .72]]],
  C: [.74, [[.74, .28], [.56, .34], [.45, .19], [.3, .19], [.2, .32], [.2, .68], [.3, .81], [.45, .81], [.56, .66], [.74, .72], [.6, .95], [.42, 1], [.26, 1], [.06, .85], [0, .66], [0, .34], [.06, .15], [.26, 0],
    [.42, 0], [.6, .05]]],
  I: [.2, [[0, 0], [.2, 0], [.2, 1], [0, 1]]],
  R: [.7, [[0, 0], [.2, 0], [.2, .36], [.3, .36], [.48, 0], [.7, 0], [.5, .4], [.64, .52], [.68, .7], [.62, .88], [.46, 1], [0, 1]], [[.2, .53], [.2, .83], [.4, .83], [.48, .74], [.48, .62], [.4, .53]]],
  U: [.74, [[0, 1], [0, .3], [.1, .08], [.28, 0], [.46, 0], [.64, .08], [.74, .3], [.74, 1], [.54, 1], [.54, .34], [.46, .2], [.28, .2], [.2, .34], [.2, 1]]],
  S: [.68, [[.02, .24], [.14, .06], [.32, 0], [.5, .02], [.64, .14], [.68, .3], [.6, .46], [.42, .56], [.24, .64], [.22, .74], [.32, .83], [.44, .82], [.5, .72], [.66, .78], [.54, .95], [.34, 1], [.14, .94],
    [.04, .78], [.06, .62], [.2, .5], [.4, .42], [.48, .32], [.44, .2], [.32, .17], [.22, .2], [.18, .3]]],
};
export const letterWide = (c: string): number => LETTERS[c]?.[0] ?? .45;
/** One of them, `high` metres high, its middle at x 0 and its foot on y 0: its face looks south; `thick` behind it lies its back. */
export const sawn = (c: string, high: number, thick: number): { face: Surface;
  rest: Surface } => { const [w, outline, hole] = LETTERS[c], big = (o: Outline): [number, number][] => o.map(([x, y]) => [(x - w / 2) * high, y * high]), holes = hole ? [big(hole)] : [];
  return { face: cutout(big(outline), thick, holes).front, rest: sheetBack(big(outline), thick, holes) }; };

// ---- THE GREAT DIVER: from the top of the ladder into a barrel --------------------------------------------------------------------------------------------
export function greatDiver(z: Zone, foot: XYZ, high: number, barrel: XYZ, stays: readonly XYZ[]): void {
  const [x, y, q] = foot, n = 'Diving tower', w = .55; put(z, n, 'timber-white',
    [-1, 1].map(s => bar([[x + s * w, y - .3, q], [x + s * w * .9 + .1, y + high * .5, q + .12], [x + s * w * .8, y + high + 1.5, q]], .1, 4)));
  put(z, n, 'timber-white', Array.from({ length: Math.floor(high / 1.15) },
    (_, k) => { const h = .7 + k * 1.15, t = h / high, c = x + .1 * Math.sin(t * Math.PI);
    return bar([[c - w * (1 - .2 * t), y + h + (dice(k + 5) - .5) * .12, q + .1 * Math.sin(t * Math.PI)], [c + w * (1 - .2 * t), y + h + (dice(k + 9) - .5) * .12, q + .1 * Math.sin(t * Math.PI)]], .05, 3, false);
    }));
  put(z, `${n}, board`, 'deck-red', moved(block([1.3, .14, 3], { closed: true }), { turn: [-3, 0, 1], at: [x, y + high, q - .9] }));
  put(z, `${n}, stays`, 'iron', stays.map(p => bar([[x, y + high * .8, q], p], .03, 3, false)));
  put(z, `${n}, flag`, 'red', [1, -1].map(s => lid([[x + w * .8, y + high + 1.5, q], [x + w * .8, y + high + .8, q], [x + w * .8 + 1.5, y + high + 1.05, q + .25]], [0, 0, s])));
  const [bx, by, bq] = barrel, b = 'Diver in his barrel'; z.turned(b, 'timber-green', [bx, bq], [[.72, 0], [.92, .5], [.94, 1.05], [.78, 1.6]], { y: by, sides: 10, ...SEEN });
  z.turned(`${b}, hoops`, 'rust', [bx, bq], [[.92, .28], [.94, .42]], { y: by, sides: 10, ...SEEN }); z.turned(`${b}, hoops`, 'rust', [bx, bq], [[.97, 1.1], [.93, 1.25]], { y: by, sides: 10, ...SEEN });
  z.turned(`${b}, water`, 'dark', [bx, bq], [[.79, 1.52], [0, 1.52]], { y: by, sides: 10, ...SEEN });
  // what is to be seen of him
  for (const [s, bend] of [[-1, .25], [1, .7]] as const) { const hip: XYZ = [bx + s * .2, by + 1.5, bq], knee: XYZ = [bx + s * .34, by + 2.45, bq + .1 - bend * .3],
    heel: XYZ = [bx + s * .3, by + 3.35, bq + bend * .45]; put(z, `${b}, bones`, 'bone',
    [bar([hip, knee], .07, 4, false), bar([knee, heel], .07, 4, false), moved(ball(.13, { sides: 5, rings: 3 }), { at: knee })]);
    put(z, `${b}, shoes`, 'door-red', moved(block([.24, .7, .2], { taper: [1, .5], closed: true }), { turn: [bend * 30 + 40, 0, s * 8], at: heel })); }
  z.turned(`${b}, felt`, 'timber', [bx, bq], [[.95, 0], [.9, 2.4], [0, 2.4]], { y: by, sides: 8, ...FELT, rock: true });
}
export type { Curve, Move };
