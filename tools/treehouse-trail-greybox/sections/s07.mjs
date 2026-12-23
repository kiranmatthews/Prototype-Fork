// 07 Mill Pool: hold Jump all the way to the orange ramp, or get wet. The first gap only the board can make, over water that forgives.
import * as THREE from 'three';
import { cut, overlap, grow, rimDist, area, r2, r3, COL } from '../kit.mjs';
import { dress, treeline, tree, holdStrip, goalposts, Shape, TINT } from '../scenery.mjs'; import { skin, beams } from './s13.mjs';

const ROAD = 5, WATER = .9, LAND = 2, SHELF = 6.3; // heights: run-up, pool, landing, shelf
const FOOT = 43, LIP = 48, FAR = 68, W = 3.1; // the ramp's foot and lip, the landing's lip; half width of the ramp
/** Half width of the road: a funnel that closes onto the ramp; the landing; the shelf. The land's edge on the left also goes round the bay. */
const half = s => s < 4 ? 6 : s < FOOT ? 6 - (6 - W) * (s - 4) / (FOOT - 4) : s < LIP ? W : s < 70 ? 3.6 + 1.7 * (s - FAR) : s < 102 ? 7 : Math.max(6, 7 - (s - 102) / 14);
const BAY = [119, 119.2, 119.6, 120.4, 121.5, 123.5, 125.5, 126.6, 127.4, 127.8, 128], bay = s => 6 * Math.sqrt(Math.max(0, 1 - ((s - 123.5) / 4.5) ** 2)), edges = s => [half(s) + bay(s), half(s)];
/** The pool: an hourglass lying across the way, 20 m long at the ramp and 47 m at the banks. Right half, from the ramp round the clearing to the landing. */
const SHORE = [[LIP, W], [FOOT + .5, W], [39, 9.4], [34.5, 17], [40, 20], [48, 21.6], [58, 22.2], [68, 21.6], [76.5, 20], [82, 17], [75, 10], [70, 7], [FAR, 3.6]];
const POOL = [...SHORE, ...SHORE.map(([s, r]) => [s, -r]).reverse()];
/** The clearing round it: terraces that repeat the pool's outline. [from: metres from the water, height there, height at its outer edge]. */
const TERRACES = [[0, 1.9, 2.1], [2.8, 2.8, 3.1], [8.5, 3.8, 4.2], [17, 5, 5.7], [29, 6.7, 8.4]], TONES = ['#a3b590', '#9db08b', '#97a988', '#90a283', '#8a9c7e'], EARTH = '#8d7a60';
/** The banks of the bend open here like two arms: from s8 their upper step swings out and runs round the whole clearing as its last terrace. */
const ARM = [[8, 8.72], [11.5, 9.3], [15, 10.8], [18.5, 13.6], [22, 18], [25, 24], [27.5, 32], [29, 48], [8, 48]], ARMS = [ARM, ARM.map(([s, r]) => [s, -r]).reverse()];
/** Where terrace i begins: outlines, everything outside them is higher. */
const EDGES = [[POOL], [grow(POOL, 2.8)], overlap(grow(POOL, 8.5), [[-99, -99], [87, -99], [87, -14], [87.8, -11.6], [90.5, -9.9], [90.5, 9.9], [87.8, 11.6], [87, 14], [87, 99], [-99, 99]]).map(q => q.outline), [grow(POOL, 17)], cut(grow(POOL, 29), ARMS).map(q => q.outline), [grow(POOL, 90)]];
/** Height of terrace i at (s, r): it rises with the distance from the water; beside the bend the last one is as high as the bank it grows out of. */
const terrace = (i, s, r) => { const [a, h0, h1] = TERRACES[i], b = TERRACES[i + 1]?.[0] ?? 48, h = h0 + (h1 - h0) * Math.min(1, Math.max(0, (rimDist([s, r], POOL) - a) / (b - a))), w = Math.abs(r), t = i < 4 ? 0 : Math.max(0, 1 - (s - 8) / 20) ** 2; return h + ((ROAD + 1.7 + .5 * Math.min(1, Math.max(0, (w - 8.7) / 5)) + 1.9 * Math.min(1, Math.max(0, (w - 13.7) / 26))) - h) * t; };
const land = (s, r) => { let i = 0; const inside = q => { let c = false; q.forEach(([x, y], j) => { const [X, Y] = q[(j + 1) % q.length]; if ((y > r) !== (Y > r) && s < (X - x) * (r - y) / (Y - y) + x) c = !c; }); return c; }; while (i < 4 && !EDGES[i + 1].some(inside)) i++; return terrace(i, s, r); };

/** Land and other flat-faced things as ONE drawn mesh (no collision): plain colours, corners shared within a face. Placed in road coordinates [s, r] on straight ground. */
export class Land {
  constructor(S) { Object.assign(this, { S, O: S.F.p(0, 0, 0), v: [], c: [], i: [] }); }
  pt([s, r], h, tone) { const p = this.S.F.p(s, r, h), c = new THREE.Color(parseInt(tone.slice(1), 16)); p.forEach((v, i) => this.v.push(r2(v - this.O[i]))); this.c.push(r2(c.r), r2(c.g), r2(c.b)); return this.v.length / 3 - 1; }
  /** The top of a piece { outline, holes } at height h(s, r). */
  top({ outline, holes = [] }, h, tone) { const flat = [outline, ...holes].flat(), v2 = q => q.map(p => new THREE.Vector2(...p)), at = flat.map(p => this.pt(p, h(...p), tone)); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v2(outline), holes.map(v2))) this.i.push(...(area([flat[a], flat[b], flat[c]]) > 0 ? [at[a], at[c], at[b]] : [at[a], at[b], at[c]])); return this; }
  /** Sides of that piece down to `low`, wherever edge(middle of the side) is true; they face outward. */
  sides({ outline, holes = [] }, h, low, edge, tone = EARTH) { for (const [q, sign] of [[outline, -1], ...holes.map(q => [q, 1])]) { const ring = Math.sign(area(q)) === sign ? q : q.slice().reverse(); ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if (edge([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) this.wall([a, b], [low, low], [h(...a), h(...b)], tone); }); } return this; }
  /** An upright face through [[s, r], ...] from heights low to heights high; seen from the right-hand side of its direction as drawn on paper. */
  wall(pts, low, high, tone = EARTH) { const at = pts.map((p, i) => [this.pt(p, low[i], tone), this.pt(p, high[i], tone)]); for (let i = 0; i + 1 < at.length; i++) this.i.push(at[i][0], at[i + 1][0], at[i + 1][1], at[i][0], at[i + 1][1], at[i][1]); return this; }
  put(nm, o = {}) { return this.S.add({ t: 'mesh', p: this.O, vertices: this.v, indices: this.i, colors: this.c, solid: false, vert: false, tex: 'solid', flatShading: true, nm: this.S.nm(nm), ...o }); }
}
/** Shares equal corners of a finished Shape (a third of the size) and draws it with flat faces. */
export const weld = q => { const seen = new Map(), v = [], c = []; q.i = q.i.map(i => { const a = [q.v[3 * i], q.v[3 * i + 1], q.v[3 * i + 2], q.c[3 * i], q.c[3 * i + 1], q.c[3 * i + 2]].map(r2), key = a.join(); if (!seen.has(key)) { seen.set(key, v.length / 3); v.push(...a.slice(0, 3)); c.push(...a.slice(3)); } return seen.get(key); }); return Object.assign(q, { v, c }); };
/** Last step of a section: flat-faced solids share the corners that are equal within a face direction. The picture and the collision stay as they are, the file loses half its size. `plane`: sloping grounds that are one plane and need no smooth ride normals. */
export const slim = (S, plane = /^$/) => { for (const c of S.k.c) {
  if (!c.vertices || !c.colors || !c.nm?.startsWith(S.nm(''))) continue;
  if (plane.test(c.nm)) { delete c.normals; delete c.smoothCollision; c.flatShading = true; }
  if (c.normals || !(c.flatShading || c.t === 'mover')) continue;
  const V = i => c.vertices.slice(3 * i, 3 * i + 3), seen = new Map(), v = [], k = [], out = [];
  for (let i = 0; i < c.indices.length; i += 3) { const t = c.indices.slice(i, i + 3), [p, q, w] = t.map(V), a = q.map((n, j) => n - p[j]), b = w.map((n, j) => n - p[j]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], up = Math.round(n[1] / (Math.hypot(...n) || 1));
    for (const id of t) { const d = [...V(id), ...c.colors.slice(3 * id, 3 * id + 3)], key = d.join() + up; if (!seen.has(key)) { seen.set(key, v.length / 3); v.push(...d.slice(0, 3)); k.push(...d.slice(3)); } out.push(seen.get(key)); } }
  Object.assign(c, { vertices: v, colors: k, indices: out });
} };
/** The centre line at the given s, with the road's own heading at each, so that banks meet the neighbours' without a crack (let them run .1 m past the seam). h(s) = its height; its own s counts from the first. */
export const centre = (S, list, h) => list.map(s => { const F = S.sub(s).F; return { x: F.x, z: F.z, tx: F.sin, tz: -F.cos, h: h(s), s: s - list[0] }; });
/** An invisible wall through [[s, r], ...]. */
export const hidden = (S, nm, pts, low = -2, rise = 32) => { const w = pts.map(([s, r]) => S.F.p(...S.at(s, r), low)); return S.add({ t: 'wallpath', p: w[0], pts: w.map(q => [r3(q[0] - w[0][0]), r3(q[2] - w[0][2])]), w: .3, rise, invisible: true, containment: true, edgeGrinding: false, nm: S.nm(nm) }); };

/** The land on both sides of the pool, s 8..90: a kerb along the path (at its ends as wide and as steep as the banks it meets), terraces round the water, the forest far behind. */
const clearing = S => {
  const kerb = s => s < 22 ? 2.9 - 1.6 * (s - 8) / 14 : s > 80 ? 1.3 + 1.6 * (s - 80) / 10 : 1.3, C = S.line([[0, 0, ROAD], [45, 0, ROAD], [90, 0, LAND]], 5);
  for (const k of [-1, 1]) {
    const q = new Land(S), run = (a, b, out) => Array.from({ length: Math.round((b - a) / 5) + 1 }, (_, i) => { const s = a + (b - a) * i / Math.round((b - a) / 5); return [s, k * (half(s) + (out ? kerb(s) : 0))]; });
    const room = [[8, k * 48], ...run(8, FOOT, true), ...run(70, 90, true), [90, k * 48]], onKerb = ([s, r]) => (s < FOOT || s > 70) && Math.abs(Math.abs(r) - half(s) - kerb(s)) < .06;
    TERRACES.forEach((t, i) => { const h = (s, r) => terrace(i, s, r); for (const piece of cut(EDGES[i + 1].flatMap(o => overlap(o, room)).map(o => o.outline), EDGES[i])) { const outer = m => m[0] < 8.03 || Math.abs(m[1]) > 47.97, edge = m => EDGES[i].some(o => rimDist(m, o) < .03) || onKerb(m), low = i ? TERRACES[i - 1][1] - .4 : WATER - .5; q.top(piece, h, TONES[i]).sides(piece, h, low, m => !outer(m) && edge(m)).sides(piece, h, LAND - .4, outer, TONES[4]); } }); // the outer faces, which only the shore sees, are as green as the hill in front of them
    for (const [a, b, h] of [[8, FOOT, ROAD + .6], [70, 90, LAND + .6]]) { const top = (s, r) => h + .19 * (kerb(s) - 1.3) * Math.min(1, Math.max(0, (Math.abs(r) - half(s)) / kerb(s))); for (const piece of cut([...run(a, b), ...run(a, b, true).reverse()], [POOL])) q.top(piece, top, TONES[0]).sides(piece, top, LAND - .6, () => true); }
    const bank = [0, 2.8, 3, 8, 34].map(o => [90, k * (7 + o)]), up = [.6, .9, 1.7, 2.2, 4.1].map(h => LAND + h); if (k < 0) { bank.reverse(); up.reverse(); } q.wall(bank, up.map(() => LAND - 1), up); // where the banks of the brake hill begin
    q.put(k < 0 ? 'left shore' : 'right shore');
    treeline(S.k, S.nm('forest edge'), C, k, s => 38 + 9 * Math.sin(Math.PI * Math.min(1, s / 90)), { h: 19, base: -1, color: '#a9bbab', seed: 3 + k, taper: k > 0 ? [14, 0] : undefined });
  }
  for (const [s, r, H] of [[1, 39, 21], [6, 42, 19], [27, 31, 17], [44, 40, 20], [60, 39, 16], [77, 33, 19], [88, 25, 15], [24, -29, 16], [19, -47, 21], [28, -42.5, 23], [33, -48.5, 22], [40, -39, 19], [57, -40, 17], [89, -31, 20]]) tree(S.k, S.nm('tree'), ...S.F.at(s, r), land(s, r), { H, R: .85, clear: 7, masses: 2, sides: 6 });
  const rim = new Land(S); for (const piece of cut(POOL, [grow(POOL, -1.1)])) rim.top(piece, () => WATER + .03, COL.shallow); rim.put('pool rim', { castShadow: false });
};
/** The mill race: a trough that brings the water out of the forest, down along the brake hill and on trestles to the wheel. Drawn only, and low enough that he sees the water in it; it tells this hill from the ones behind the other leaps. */
const race = S => {
  const P = [[126, -36, 10], [121, -24, 9.4], [115.5, -15.6, 8.6], [109, -12.4, 7.2], [102, -11.6, 6], [94, -11.6, 5.4], [86, -11.8, 5.15], [80.5, -12.4, 5], [76.6, -13.1, 4.9]], side = P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; }), put = (q, i, w, y) => [q[0] + side[i][0] * w, q[1] + side[i][1] * w, q[2] + y];
  skin(S, 'mill race', P.map((q, i) => [[-1, -.2], [-1, .65], [-.78, .65], [-.78, .3], [.78, .3], [.78, .65], [1, .65], [1, -.2], [-1, -.2]].map(([w, y]) => put(q, i, w, y))), [TINT.timber, '#c79c67', TINT.timberDark, COL.creek, TINT.timberDark, '#c79c67', TINT.timber, TINT.timberDark]);
  beams(S, 'mill race trestles', [2, 3, 4, 5, 6, 7, 8].flatMap(i => { const q = P[i]; return [...[-1, 1].map(k => [put(q, i, k * 1.35, -5), put(q, i, k * .8, -.2), .32]), [put(q, i, -1.25, -.42), put(q, i, 1.25, -.42), .32]]; }));
};
/** The mill: a hut on posts beside the pool, and an 8 m wheel that dips into it and really turns: ten round buckets ride round a still drum. */
const mill = (S, s, r) => {
  const q = new Shape(), O = S.F.p(s, r, 0), hub = [2.6, 4.1], T = TINT;
  for (const x of [-3.6, 0, 3.6]) for (const z of [-3, 3]) q.cone([x, -.5, z], [x, 4.6, z], .36, .3, 7, T.timberDark, false);
  q.box([0, 4.75, .4], [9.2, .4, 8.4], T.timber).box([0, 6.75, -.6], [7.4, 3.6, 5.6], T.timber).box([-2.5, 6.9, 2.24], [1.5, 1.4, .14], '#ffd27a').box([0, 9.7, 2.32], [1.2, 1.2, .14], '#ffd27a');
  for (const x of [-4.4, 4.4]) q.box([x, 5.6, .4], [.2, 1.4, 8.2], T.timberDark); q.box([0, 6.1, 4.5], [9, .2, .2], T.timberDark);
  const X = 4.6, Z = 3.3, y0 = 8.2, y1 = 11.9; q.face([[X, y0, Z], [X, y0, -Z - .8], [0, y1, -Z - .8], [0, y1, Z]], '#b5764f').face([[-X, y0, -Z - .8], [-X, y0, Z], [0, y1, Z], [0, y1, -Z - .8]], '#b5764f').face([[-3.7, y0 + .3, 2.2], [3.7, y0 + .3, 2.2], [0, y1 - .5, 2.2]], T.timberDark).face([[X, y0, -Z], [X, y0, Z], [-X, y0, Z], [-X, y0, -Z]], T.dark);
  q.cone([hub[0], hub[1], 1], [hub[0], hub[1], 5.2], .42, .42, 8, T.timberDark, false).cone([hub[0], hub[1], 5.2], [hub[0], hub[1], 6.2], 3.35, 3.35, 20, T.timberDark).cone([hub[0], hub[1], 6.2], [hub[0], hub[1], 6.3], 2.8, 2.8, 20, T.timber).cone([hub[0], hub[1], 6.3], [hub[0], hub[1], 7.6], .6, .5, 8, T.timberDark);
  for (const x of [-1.7, 1.7]) q.cone([hub[0] + x, -.5, 7.4], [hub[0] + x * .1, hub[1] + .3, 7.3], .24, .2, 6, T.timberDark);
  weld(q).put(S.k, S.nm('Mill House'), O, { flatShading: true });
  const b = new Shape().cone([0, 0, -.7], [0, 0, .7], .64, .64, 6, T.timber);
  for (let i = 0; i < 10; i++) S.add({ t: 'mover', p: S.F.p(s - 5.7, r + hub[0], hub[1]), s: [1.2, 1.2, 1.4], axis: 'z', amp: 0, orbit: [3.7, 3.7], speed: .42, phase: r3(i / 10 * Math.PI * 2), vertices: b.v, indices: b.i, color: i % 5 ? T.timber : '#d6b17c', tex: 'solid', nm: S.nm(`mill wheel bucket ${i + 1}`) });
};

export default S => {
  // Run-up: dead straight and empty, closing like a funnel; at its tip the ramp takes the whole road
  S.floor('Run-up', [[0, -6], [4, -6], [FOOT, -W], [LIP, -W], [LIP, W], [FOOT, W], [4, 6], [0, 6]], { h: ROAD, pal: 'path' });
  holdStrip(S, 14, half(14), ROAD); S.kicker('Ramp', FOOT, 0, { len: LIP - FOOT, rise: 1.25, w: 2 * W, base: ROAD });
  dress(S, S.line([[0, 0, ROAD], [8, 0, ROAD]], 4), { id: ' 1', half: edges, guard: false, trees: false, far: false });
  // The pool: splash water from bank to bank, a pale rim drawing the hourglass, the clearing round it, the mill on the left
  S.splash('Pool', grow(POOL, .3), WATER, { back: [8, 0, ROAD] }); clearing(S); mill(S, 81, -20); race(S);
  for (const k of [-1, 1]) hidden(S, k < 0 ? 'left edge' : 'right edge', [[0, 6], [4, 6], [FOOT, W], ...SHORE.slice(2, 8), ...(k < 0 ? [[70, 11.5], [76.5, 11.5]] : SHORE.slice(8, 11)), ...SHORE.slice(k < 0 ? 10 : 11, 12), ...[90, 102, 105, 108, 111, 114, 117, 118.5, ...BAY, 130, 132].map(s => [s, edges(s)[k < 0 ? 0 : 1]])].map(([s, r]) => [s, k * r])); // one unbroken wall a side, exactly on the edge of what he can stand on: a joint would stop whoever leans on it
  // Landing, brake hill, shelf: one road that stands up again behind the water
  S.floor('Landing', [[FAR, -3.6], [70, -7], [90, -7], [90, 7], [70, 7], [FAR, 3.6]], { h: LAND, pal: 'path' }); goalposts(S, FAR, 7, LAND - .5, { out: 1.2 });
  const climb = s => LAND + (SHELF - LAND) * (t => t * t * (3 - 2 * t) * .35 + t * .65)(Math.min(1, Math.max(0, (s - 98) / 21)));
  S.road('Brake hill', centre(S, [90, 97, 98.5, 100, 102, 105, 108, 111, 114, 116.5, 118, 119, 120.5, 122.5, 124.5, 127.3, 132], climb), { half: s => [half(90 + s), half(90 + s)] });
  dress(S, centre(S, [90, 97, 98.5, 100, 102, 105, 108, 111, 114, 117, 118.5, ...BAY, 130, 132.1], climb), { id: ' 2', half: s => edges(90 + s), guard: false, trees: false });
  // End of the ride: a wall of crates, a checkpoint, and the lift to the bonus room in a mossy bay on the left
  S.crates([-1, 0, 1].flatMap(i => [0, 1].map(j => S.at(124, i * 1.2, SHELF + j * 1.152)))); S.checkpoint(...S.at(127.4, 0, SHELF));
  S.floor('Mossy bay', [...[119, 120.5, 122.5, 124.5, 127.3, 128].map(s => S.at(s, -6)), ...BAY.slice(1, -1).map(s => S.at(s, -6 - bay(s))).reverse()], { h: SHELF, pal: 'moss' });
  S.bonus(...S.at(123.5, -9, SHELF), S.at(126, -4, SHELF)); S.file((r, s) => S.at(s, r, SHELF), -7.75, 126.3, 2);
  // Fruit: a dotted line to the ramp, then the flight itself
  S.fruit([18, 23, 28, 33, 38].map(s => [s, 0, ROAD])); S.fruit([[45.5, 0, ROAD + .6], [51, 0, 8.1], [54.5, 0, 9.5], [58, 0, 10.1], [61.5, 0, 10], [65, 0, 9.2], [68.3, 0, 7.5]], 'flight'); S.fruit([78, 83, 88, 93, 98, 103, 108, 113].map(s => S.at(s, 2.75 * Math.sin((s - 76) / 40 * 2 * Math.PI), climb(s))), 'slow S');
  S.lane([...S.path([[0, 0, ROAD], [LIP, 0, ROAD], [FAR, 0, LAND], [98, 0, LAND]], 14), ...S.path([[105, 0, 3.2], [119, 0, SHELF], [132, 0, SHELF]], 6)]);
  slim(S);
};

export const start = [1, 0, ROAD];
export const board = true;
export const run = (B, ctx) => { if (!ctx.p.freeSkate) B.mount({ keep: true }); B.launch(LIP, 0, { top: LAND, floor: WATER + .3 }); B.to(100, 0); B.along(B.path([[100, 0], [128, 0]]).map(q => [q[0], q[1], 0]), { floor: LAND - 1 }); };
/** Rides on at walking-on speed (12 m/s, no charge) to s, then holds Jump from there and lets go `early` metres before the lip. */
const cruise = (B, from, early) => { B.place(...start); B.mount(); B.to(from, 0); B.launch(LIP, 0, { top: LAND, floor: WATER + .3, early }); return `lip ${B.lipSpeed.toFixed(1)} m/s, landed s${B.landed.toFixed(1)}`; };
/** Goes on in direction (df, dr) until he is in the pool, then tells where it puts him back: it must be the run-up, no life lost. */
const splash = (B, ctx, df, dr) => { const n = ctx.p.totalDeaths; let low = 99, i = 0; while (i++ < 400 && !(low < WATER + 1 && B.h > ROAD - .2)) { B.step(low < WATER + 1 ? {} : B.dir(df, dr)); low = Math.min(low, B.h); if (B.h < WATER - .3) B.fail('under the water'); } B.wait(40); if (i >= 400) B.fail('no way back'); if (ctx.p.totalDeaths > n) B.fail('cost a life'); if (B.h < ROAD - .2 || Math.abs(B.f - 8) > 2) B.fail('not put back before the hold strip'); return `back at s${B.f.toFixed(1)} r${B.r.toFixed(1)}`; };
export const plays = {
  'main line': (B, ctx) => { B.place(...start); run(B, ctx); return `lip ${B.lipSpeed.toFixed(1)} m/s, landed s${B.landed.toFixed(1)}, apex ${B.apex.toFixed(1)}`; },
  'from cruise, Jump held from the strip': B => cruise(B, 14, .6),
  'from cruise, Jump held late, from s25': B => cruise(B, 25, .6),
  'standing start on the strip': B => { B.place(14, 0, ROAD); B.mount({ keep: true }); B.launch(LIP, 0, { top: LAND, floor: WATER + .3 }); return `lip ${B.lipSpeed.toFixed(1)} m/s, landed s${B.landed.toFixed(1)}`; },
  'released 3 m early': B => cruise(B, 14, 3), 'released at the lip': B => cruise(B, 14, .15), 'released 3 m late': B => cruise(B, 14, -3),
  'at the ramp\'s left edge': B => { B.place(...start); B.mount({ keep: true }); B.launch(LIP, -2.7, { top: LAND, floor: WATER + .3, tr: -2.7 }); }, 'at the ramp\'s right edge': B => { B.place(...start); B.mount({ keep: true }); B.launch(LIP, 2.7, { top: LAND, floor: WATER + .3, tr: 2.7 }); },
  '!on foot, double jump and glide': B => { B.place(20, 0, ROAD); B.double(LIP, FAR + 1, 0, LAND, { glide: true, floor: WATER + .15 }); },
  '!rolling off without Jump': B => { B.place(...start); B.mount(); B.to(LIP + 1, 0); for (let i = 0; i < 120 && !B.ctx.p.grounded; i++) { B.step(B.dir(1, 0)); if (B.h < WATER + .2) B.fail('in the pool'); } },
  'a miss on the board puts him back': (B, ctx) => { B.place(...start); B.mount(); B.to(LIP - 1, 0); return splash(B, ctx, 1, 0); },
  'after a miss the next try works at once': (B, ctx) => { B.place(...start); B.mount(); B.to(LIP - 1, 0); const t = splash(B, ctx, 1, 0); if (!ctx.p.freeSkate) B.mount({ keep: true }); B.launch(LIP, 0, { top: LAND, floor: WATER + .3 }); return `${t}, then landed s${B.landed.toFixed(1)}`; },
  'a miss on foot puts him back': (B, ctx) => { B.place(20, 0, ROAD); B.to(LIP - 1, 0); return splash(B, ctx, 1, 0); },
  'off the ramp\'s side puts him back': (B, ctx) => { B.place(38, 0, ROAD); B.to(46, 0); return splash(B, ctx, 0, -1); },
  'into the bay: the pair of crates, then onto the lift': (B, ctx) => { const { p, l } = ctx, whole = () => l.crates.filter(c => c.alive && !c.pending).length, n = whole(); B.place(...B.at(118, 0), SHELF); B.to(...B.at(126.2, -5.4), { stop: true }); B.spin(); B.wait(30); B.to(...B.at(126.2, -6.6), { stop: true }); B.spin(); B.wait(30); const [f, r] = B.at(123.5, -9), broken = n - whole(); let on = false; B.to(...B.at(124, -5.4), { stop: true });
    for (let i = 0; i < 90 && !on; i++) { B.step({ ...B.dir(f - B.f, r - B.r, Math.min(1, Math.hypot(f - B.f, r - B.r))), jumpHeld: i < 8 }); on = l.consumeBonusLanding(p.pos, { enabled: true, grounded: p.grounded, jump: !i || i === 8, rising: p.vVel > .2 }); } if (!on) B.fail('the lift did not take him'); if (broken !== 2) B.fail(`${broken} crates broken, not 2`); return `2 crates broken, the lift takes him at h${B.h.toFixed(2)}`; },
};
