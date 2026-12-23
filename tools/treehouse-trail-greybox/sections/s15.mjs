// 15 Fallen Giant: a fallen trunk across a gorge, split along its length by lightning. He hops from half to half over the crack while they climb.
import * as THREE from 'three';
import { rect, cut, overlap, grow, area, r2, r3, COL } from '../kit.mjs'; import { treeline, dress, Shape, Soft, TINT } from '../scenery.mjs'; import { ROUTE } from '../route.mjs';
const SHELF = 18.2, HEART = 18.5, CREST = 24.4, FLOOR = 10;

// ---- The shape of the trunk (s = f up to the bend at s 100) ----
/** Middle of the crack: [s, r]. One slant per half: it swings toward the half he runs on, so the far edge comes to meet him. */
const ZIG = [[0, .4], [10, .4], [16, 1.2], [33.7, -1.2], [55.7, 1.2], [77.7, -1.2], [97, 1.2], [120, 1.2]];
const along = (P, f) => { let i = 0; while (i + 2 < P.length && P[i + 1][0] < f) i++; const [a, b] = [P[i], P[i + 1]], t = Math.min(1, Math.max(0, (f - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; };
/** The five half trunks: k = side (-1 left, 1 right), from s f0 to f1, top h; half = distance from the crack's middle to this edge. */
const HALVES = {
  L1: { k: -1, f0: 10, f1: 31, h: 19.8, half: [[0, 1.3], [120, 1.3]] },
  R1: { k: 1, f0: 17, f1: 53, h: 20.6, half: [[0, 1.3], [31, 1.3], [38, 1.5], [120, 1.5]] },
  L2: { k: -1, f0: 36.5, f1: 75, h: 21.4, half: [[0, 1.5], [120, 1.5]] },
  R2: { k: 1, f0: 58.5, f1: 97, h: 22.2, half: [[0, 1.5], [76, 1.5], [81, 2.6], [120, 2.6]] },
  L3: { k: -1, f0: 80.5, f1: 109.4, h: 23, half: [[0, 1.8], [81, 1.8], [84.5, 2.6], [97, 2.6], [105, -1], [120, -1]], tip: [[103.8, 7.5], [120, 5.9]] }, // its outside draws in toward the end and stays clear of the hidden edge there
};
const edge = (q, f) => along(ZIG, f) + q.k * along(q.half, f);
/** Cross-section from the middle outward: [metres from the middle, drop]. Rounder and rounder, he can walk all of it; behind its edge the bark goes straight down (a face he could slither on would hold him over the black). */
const ROUND = [[0, 0], [5, 0], [6.2, .25], [7, .72], [7.5, 1.35]], WIDE = 7.5;
const drop = r => along(ROUND, Math.min(WIDE, Math.abs(r)));
/** A splintered end at s = f: points across the grain, sticking out (dir) and in by turns. */
const SPLINTERS = [-.3, .5, -.4, .8, -.2, .3, -.5, .2, -.3];
const splinters = (f, r0, r1, dir, turn = 0) => SPLINTERS.map((_, i) => [f + dir * SPLINTERS[(i + turn) % SPLINTERS.length], r0 + (r1 - r0) * i / (SPLINTERS.length - 1)]);
/** A half seen from above: along the crack, across the far end, back along the outside, across the near end. */
const outline = q => { const knots = [...ZIG, ...q.half].map(p => p[0]).filter(f => f > q.f0 + .9 && f < q.f1 - .9).sort((a, b) => a - b), out = q.k * WIDE, tip = q.tip ? q.k * along(q.tip, q.f1) : out; return [...knots.map(f => [f, edge(q, f)]), ...splinters(q.f1, edge(q, q.f1), tip, 1, q.k > 0 ? 2 : 0), ...(q.tip ? [[q.tip[0][0], out]] : []), ...splinters(q.f0, out, edge(q, q.f0), -1, q.k > 0 ? 4 : 1)]; };
/** The chip in the wide crack: a splinter eight metres long, pointed at both ends, turned with the crack. */
const CHIP = { f: 88.5, h: 22.6, w: 1.3, plan: [[-4.4, .5], [-3.4, 1.3], [3.2, 1.3], [4.6, -.3], [3.6, -1.3], [-3.2, -1.3]] };

// ---- Building it: a top in lengthwise bands that falls away round at the outside, and exactly upright walls ----
const lin = h => { const c = new THREE.Color(parseInt(h.slice(1), 16)); return [c.r, c.g, c.b].map(n => n < .1 ? r3(n) : r2(n)); }, BLACK = [.006, .006, .009];
const BARK = [[0, .9, 1], [.9, 1.7, 0], [1.7, 1.86, 3], [1.86, 2.8, 1], [2.8, 3.5, 2], [3.5, 3.64, 3], [3.64, 4.4, 0], [4.4, 5, 2]], TONE = ['#bd8f5d', '#b08150', '#a37546', '#86603c'];
const FLANK = [[5, 6.2, '#966c45'], [6.2, 7, '#7d583b'], [7, WIDE, '#644631']], SPLIT = '#f0d2a0', WOOD = ['#c08a52', '#d3a069'], DEEP = '#7a4f2e';
/** plan: outline [[s, r], ...]; h: top; inner: where the top is bark (the rest is pale split wood); warm(s, r): here the wall stands in the harmless heartwood, not in the black. */
function trunk(S, nm, plan, h, inner, warm = () => false) {
  const F = S.F, O = F.p(...plan[0], h), v = [], c = [], idx = [], seen = new Map(), V = (f, r, y, col) => { const [x, z] = F.at(f, r), q = [r2(x - O[0]), r2(y - O[1]), r2(z - O[2])], key = [...q, ...col].join(); if (!seen.has(key)) { seen.set(key, v.length / 3); v.push(...q); c.push(...col); } return seen.get(key); };
  const top = ({ outline: o, holes }, col) => { const flat = [...o, ...holes.flat()], id = flat.map(([f, r]) => V(f, r, h - drop(r), col)); for (const [a, b, e] of THREE.ShapeUtils.triangulateShape(o.map(q => new THREE.Vector2(...q)), holes.map(q => q.map(p => new THREE.Vector2(...p))))) { const [A, B, C] = [flat[a], flat[b], flat[e]], turn = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(turn) > 1e-5) idx.push(id[a], ...(turn > 0 ? [id[e], id[b]] : [id[b], id[e]])); } };
  const f0 = Math.min(...plan.map(q => q[0])) - 1, f1 = Math.max(...plan.map(q => q[0])) + 1;
  for (const k of [-1, 1]) { const strip = (a, b) => rect(f0, f1, Math.min(k * a, k * b), Math.max(k * a, k * b)), both = (a, b, col) => { for (const q of overlap(plan, strip(a, b))) for (const p of overlap(q.outline, inner)) top(p, lin(col)); };
    for (const [a, b, i] of BARK) both(a, b, TONE[i]);
    for (const [a, b, col] of FLANK) for (const q of overlap(plan, strip(a, b))) top(q, lin(col));
    for (const q of cut([plan], [inner, strip(5, 20), strip(-20, 0)])) top(q, lin(SPLIT)); }
  const deck = idx.length / 3, ring = [], P = area(plan) > 0 ? plan : plan.slice().reverse(); // the walls, split where the round begins to fall
  P.forEach((a, i) => { const b = P[(i + 1) % P.length], at = ROUND.flatMap(([q]) => [q, -q]).map(q => (q - a[1]) / (b[1] - a[1])).filter(t => t > .001 && t < .999).sort((x, y) => x - y); ring.push(a, ...at.map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])); });
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = Math.abs(m[1]), grain = lin(WOOD[Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) * .3 ? i % 2 : 0]), ha = h - drop(a[1]), hb = h - drop(b[1]), low = FLOOR - .5;
    const outside = Math.min(Math.abs(a[1]), Math.abs(b[1])) > WIDE - .01, steps = outside ? [[0, lin('#5d4330')], [3, lin('#33241a')], [7.5, BLACK]] : m[0] < 6.1 ? [[0, lin('#a08059')], [.3, lin('#a08059')], [.3, grain], [2.6, lin(DEEP)]] : q > 6.2 ? [[0, lin('#5d4330')], [2.6, BLACK]] : warm(...m) ? [[0, lin(SPLIT)], [.3, lin(SPLIT)], [.3, grain], [2.6, lin(DEEP)]] : [[0, lin(SPLIT)], [.3, lin(SPLIT)], [.3, grain], [2.1, BLACK]];
    for (let j = 0; j < steps.length; j++) { const [d0, c0] = steps[j], [d1, c1] = steps[j + 1] ?? [99, c0]; if (d1 === d0) continue; const y = (t, d) => Math.max(low, t - d), A = V(...a, y(ha, d0), c0), B = V(...b, y(hb, d0), c0), C = V(...b, y(hb, d1), c1), D = V(...a, y(ha, d1), c1); idx.push(A, C, D, A, B, C); } });
  return S.add({ t: 'mesh', p: O, vertices: v, indices: idx, colors: c, solidSides: true, grindTopTriangles: deck, flatShading: true, vert: false, tex: 'solid', nm: S.nm(nm) });
}
/** Where a half keeps its bark: everywhere but a band along the crack and the broken ends. */
const bark = (q, plan = outline(q)) => grow(plan.map(([f, r]) => [f, Math.abs(r) > WIDE - .65 ? r + Math.sign(r) * 3 : r]), -.75);

// ---- What stands round it, drawn only ----
/** A mesh of points in [s, r, h] with a colour each. */
function mesh(S, nm, o0, build, o = {}) {
  const O = S.F.p(...o0), v = [], c = [], idx = [], V = (f, r, h, col) => { const p = S.F.p(f, r, h); v.push(...p.map((n, j) => r2(n - O[j]))); c.push(...(typeof col === 'string' ? lin(col) : col)); return v.length / 3 - 1; };
  build(V, (...q) => { for (let i = 1; i + 1 < q.length; i++) idx.push(q[0], q[i], q[i + 1]); }); return S.add({ t: 'mesh', p: O, vertices: v, indices: idx, colors: c, solid: false, vert: false, tex: 'solid', nm: S.nm(nm), ...o });
}
/** Crooked limbs in one mesh: each a list of [s, r, h, radius, colour] from its thick end on; the last ring is closed with pale wood. */
const limbs = (S, nm, list, sides = 7, end = '#dcb98a', o = {}) => mesh(S, nm, list[0][0].slice(0, 3), (V, face) => {
  for (const L of list) { const P = L.map(q => new THREE.Vector3(q[0], q[2], q[1])); let u = null, last = null; // s, h, r: a right-handed frame, as the world is
    const rings = P.map((p, i) => { const d = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(); u ??= Math.abs(d.y) > .8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); u = u.clone().addScaledVector(d, -u.dot(d)).normalize(); const w = d.clone().cross(u); return Array.from({ length: sides }, (_, k) => { const g = k / sides * Math.PI * 2; return p.clone().addScaledVector(u, Math.cos(g) * L[i][3]).addScaledVector(w, Math.sin(g) * L[i][3]); }); });
    rings.forEach((q, i) => { const id = q.map(p => V(p.x, p.z, p.y, L[i][4])); if (last) for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; face(last[k], last[j], id[j], id[k]); } last = id; }); if (end) face(...rings[rings.length - 1].map(p => V(p.x, p.z, p.y, end))); }
}, o);
/** A ragged slab of earth and roots standing across the path beside the trunk: its rim [[r, h], ...] clockwise as he sees it, the front bulging toward him at mid. */
const plate = (S, nm, f, thick, rim, mid) => mesh(S, nm, [f, ...mid], (V, face) => rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length], col = ['#a68e72', '#97805f', '#b29a7c'][i % 3], e = '#7a6650'; face(V(f - 1.3, ...mid, col), V(f, ...b, col), V(f, ...a, col)); face(V(f, ...a, e), V(f, ...b, e), V(f + thick, ...b, e), V(f + thick, ...a, e)); }), { flatShading: true });
/** A cliff and the land behind it, swept along a rim [[s, r, h], ...] from the near end round to the far end. Cliff rows: [out, up, colour] from the depth to the edge; land: [out, up, colour] behind it, left out where `bare` (a bank lies there already) and never farther out than wide(i); at s 8.6 it dips under the bank of the near end. */
const sweep = (S, nm, line, side, cliff, land, bare, wide = () => 99) => mesh(S, nm, line[0], (V, face) => {
  const strip = (rows, skip) => { let last = null; line.forEach((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / m * side, (b[0] - a[0]) / m * side], end = i === 0 || i === line.length - 1, most = n[0] < -.01 ? Math.max(0, (q[0] - 8.6) / -n[0]) : 99;
    if (skip(i)) { last = null; return; } const id = rows.map(([out, up, col]) => { const d = end && out < 0 ? 0 : Math.min(out, most, wide(i)), r = q[1] + n[1] * d; return V(q[0] + n[0] * d, r, d < Math.min(out, wide(i)) ? SHELF + along([[14, 2.2], [66, 4.1]], Math.abs(r)) - .2 : q[2] + up, col); });
    if (last) for (let j = 0; j + 1 < rows.length; j++) side > 0 ? face(last[j], last[j + 1], id[j + 1], id[j]) : face(last[j], id[j], id[j + 1], last[j + 1]); last = id; }); };
  strip(cliff, () => false); strip(land, bare); });
/** An invisible edge through [[f, r], ...] from height h up. */
const edgeOf = (S, nm, pts, h) => { const o = S.F.p(...pts[0], h); return S.add({ t: 'wallpath', p: o, pts: pts.map(q => { const [x, z] = S.F.at(...q); return [r3(x - o[0]), r3(z - o[2])]; }), w: .3, rise: 34, invisible: true, containment: true, edgeGrinding: false, nm: S.nm(nm) }); };
/** Where the forest ground breaks off at both ends of the trunk: metres from the middle, height over the path (the steps of the banks). */
const STEPS = [[6, .6], [8.8, .9], [9, 1.7], [14, 2.2]], FOOT = 9.7, HEAD = 108.2;
/** At the far end the road already bends while the trunk runs straight on: so the left bank begins this much farther out, as wide as the trunk, and closes in to the road's edge within eight metres. */
/** Half the width of the root collar: as wide as the path at its foot, as wide as the trunk where the trunk begins. */
const collar = s => 6.1 + (WIDE - 6.1) * Math.min(1, Math.max(0, (s - 6) / 3.4));
const MOUTH = 2.2, mouth = s => MOUTH * Math.max(0, 1 - s / 8.4);
/** The gorge's rim [s, r, h], left and right of the trunk, between the banks of both ends. */
const RIM = [[[14, -20, 20.5], [24, -32, 20.8], [38, -42, 21.7], [54, -47, 22.8], [72, -46, 24], [88, -38, 25.1], [100, -26, 26]], [[13, 20, 20.5], [22, 32, 20.8], [36, 43, 21.7], [53, 48, 22.8], [71, 46, 24], [87, 37, 25.1], [97, 26, 26]]];
/** The edge of the forest behind it, from where the section before leaves off. */
const WOODS = [[[-2, -44, 21], [10, -46, 21.4], [22, -51, 21.8], [36, -59, 22.6], [54, -64, 23.8], [74, -62, 25], [92, -53, 26.2], [107, -40, 27.4], [121.6, -37.2, 28.4]], [[-2, 39, 21], [9, 43, 21.4], [20, 50, 21.8], [35, 60, 22.6], [53, 65, 23.8], [73, 62, 25], [90, 52, 26.2], [102, 40, 27.4]]];
const CROWNS = [[21, -19, 6, 6], [31, -28, 7.5, 7], [43, -20, 6.5, 6], [55, -29, 7.5, 7], [67, -20, 6.5, 6], [79, -28, 7.5, 7], [92, -19, 6, 6], [21, 20, 6, 6], [31, 29, 7.5, 7], [43, 20, 6.5, 6], [55, 30, 7.5, 7], [67, 21, 6.5, 6], [79, 28, 7.5, 7], [92, 18, 6, 6]]; // [s, r, radius, height above the black]
/** The Nest House: a round hut low round the foot of a tree, in a basket of branches; its door and lit windows look back at the trunk. */
function nest(S, f, r, ground) {
  const [x, z] = S.F.at(f, r), [X, Z] = S.F.at(106, -1), s = new Shape(), D = .9, n = 9, ring = (R, y, k) => { const g = (k + .5) / n * Math.PI * 2; return [Math.sin(g) * R, y, Math.cos(g) * R]; }, wall = (k, w, y0, y1, col) => { const g = k / n * Math.PI * 2, R = 3.1 * Math.cos(Math.PI / n) + .04, q = (a, y) => [Math.sin(g) * R + Math.cos(g) * a, y, Math.cos(g) * R - Math.sin(g) * a]; s.face([q(-w, y0), q(w, y0), q(w, y1), q(-w, y1)], col); };
  s.cone([0, -1.5, 0], [0, D, 0], 2.4, 1.5, 8, TINT.trunkDark, false).cone([0, D + 5, 0], [0, 19, 0], 1.15, .6, 8, TINT.trunk, false);
  for (const [r0, y0, r1, y1, col] of [[3, D - .9, 4.7, D + .1, TINT.timberDark], [4.7, D + .1, 5, D + 1, '#9c7a55'], [3.1, D, 3.1, D + 2.7, TINT.timber], [4.2, D + 2.3, 1.1, D + 5.3, TINT.roof]]) for (let k = 0; k < n; k++) s.face([ring(r0, y0, k), ring(r0, y0, k + 1), ring(r1, y1, k + 1), ring(r1, y1, k)], col);
  s.face(Array.from({ length: n }, (_, k) => ring(4.9, D + .3, k)), TINT.timber); wall(0, .7, D + .2, D + 2.3, TINT.dark); for (const k of [-1, 1, 2]) wall(k, .65, D + .9, D + 2, '#ffd27a');
  const yaw = Math.atan2(X - x, Z - z) * 180 / Math.PI, l = new Soft(); for (let i = 0; i < 4; i++) { const g = i * 1.6 + .4; l.blob([Math.sin(g) * 3, 14.5 + i * 1.5, Math.cos(g) * 3], 4.6 - i * .5, .62, i); } l.put(S.k, S.nm('Nest House leaves'), [x, ground, z], TINT.leaf); return s.put(S.k, S.nm('Nest House'), [x, ground, z], { yaw });
}
function scenery(S) {
  const B = ['#7d583b', '#8b725b', '#9c8b78'], rad = a => a * Math.PI / 180, polar = (a, d) => [d * Math.sin(rad(a)), 12.5 + d * Math.cos(rad(a))]; // the trunk's heart lies 7.3 m under its top
  // the root plate, torn out of the ground: as tall as a house on the right, a low rest on the left; roots reach out of it on all sides
  plate(S, 'root plate', 6.4, 2.4, [[6.9, 14], ...[[23, 17.4], [30, 15.6], [37, 15.2], [44, 13.2], [51, 14.2], [58, 12.4], [66, 13.4], [76, 12]].map(q => polar(...q))], [8.6, 19]);
  plate(S, 'root rest', 6.4, 2, [...[[-76, 11.6], [-66, 13], [-58, 11.8], [-51, 13.6], [-44, 11.9], [-37, 12.4]].map(q => polar(...q)), [-6.9, 14]], [-8, 17.4]);
  limbs(S, 'roots', [[33, 13, 20, .85, -4], [39, 12.2, 18, .75, 7], [45, 11.6, 16.6, .85, -5], [51, 11, 17.4, .7, 8], [56, 10.4, 16.2, .9, -5], [63, 10, 18.4, .8, 6], [-42, 10.6, 15.8, .75, 5], [-52, 10.2, 17, .85, -7], [-61, 10, 15.4, .7, 6]].map(([a, d0, d1, R, bend]) => [[7, ...polar(a, d0), R, '#8f7a65'], [4.7, ...polar(a + bend * .15, d0 + (d1 - d0) * .55), R * .68, '#9a8570'], [4.4, ...polar(a + bend, d1), R * .16, '#b3a08a']]), 5, null);
  // stubs of broken boughs low on the flanks, clear of the rim he can grind, and the fork the trunk ends in: two great boughs, one on either side of the way up
  limbs(S, 'bough stubs', [[[26, -6.4, 16, 1.15, B[0]], [28.2, -9.3, 17.7, .95, B[1]], [30, -12, 21.6, .85, B[1]]], [[43, 6.4, 16.8, 1.2, B[0]], [45.2, 9.5, 18.6, 1.05, B[1]], [46.6, 12.6, 23, .9, B[1]]], [[65, -6.4, 17.6, 1.05, B[0]], [67.3, -9.4, 19.2, .9, B[1]], [70, -12.6, 21.8, .8, B[1]]], [[88, 6.4, 18.4, 1.1, B[0]], [89.8, 9.5, 20.2, .95, B[1]], [91.4, 12.2, 25, .85, B[1]]]], 6, undefined, { solid: true, edgeGrinding: false });
  limbs(S, 'fork', [[[105.4, -5.4, 17, 2.1, B[0]], [107.8, -9.8, 21.6, 2.2, B[0]], [109.8, -12.1, 26, 2.2, B[0]], [112, -12.9, 30.4, 1.9, B[1]], [115.4, -12, 36, 1.4, B[2]], [118, -9.4, 42, .8, B[2]]], [[112.4, -12.8, 31, 1.2, B[1]], [118, -17, 34.7, .8, B[2]], [125, -19.4, 37.6, .4, B[2]]], [[113.4, 11.4, 21, 2.6, B[0]], [112, 12.8, 25.6, 2.3, B[0]], [113.8, 14.8, 31, 1.8, B[1]], [117, 14.6, 37.4, 1.3, B[2]], [121, 12, 43, .7, B[2]]], [[114.4, 14.8, 32, 1.1, B[1]], [118, 20, 36, .8, B[2]], [122, 25.6, 38, .4, B[2]]]], 8, undefined, { solid: true, edgeGrinding: false });
  edgeOf(S, 'fork edge', [[103.9, -9.6], [104.3, -8], S.at(HEAD, -6.1 - MOUTH)], 14); // nobody climbs the left one
  // the gorge: rims with their forest, crowns far below in the dark, invisible edges where the rims come near the trunk
  RIM.forEach((knots, i) => { const side = i ? 1 : -1, sn = i ? 'right' : 'left', L = S.line(knots, 10.5), P = L.map(q => [(q.x - S.F.x) * S.F.sin - (q.z - S.F.z) * S.F.cos, (q.x - S.F.x) * S.F.cos + (q.z - S.F.z) * S.F.sin, q.h]), n = STEPS.length;
    const near = STEPS.map(([r, up]) => [FOOT, side * (r + 1.45), SHELF + up]), more = i ? 0 : MOUTH, far = STEPS.map(([r, up]) => [...S.at(HEAD, side * (r + more)), CREST + up]).reverse(), all = [...near, ...P, ...far];
    sweep(S, sn + ' rim', all, side, [[-1.8, -19, '#0b0a0b'], [-1.2, -8, '#141012'], [-.3, -.9, '#6f6350'], [0, 0, '#8d7a60']], [[0, 0, '#a3b590'], [7, .5, '#97a988'], [34, 2.4, '#8a9c7e']], k => k < n - 1 || k > all.length - n, k => i && k > all.length - n - 3 ? 9 : 99); // on the right the road of the next section runs past close behind the far end
    treeline(S.k, S.nm(sn + ' forest edge'), S.line(WOODS[i], 12), side, 0, { h: 19, base: -4, color: '#a9bbab', seed: i + 2 });
    S.sheet(sn + ' forest floor', [[-18, side * 39], [0, side * 24], [FOOT - .3, side * 14.5], ...RIM[i].slice(0, 3).map(([f, r]) => [f - .6, r + side]), [44, side * 95], [-18, side * 95]], 19.6, '#8a9c7e');
    edgeOf(S, sn + ' rim edge', [[FOOT, side * 7.6], [FOOT + .1, side * 15], ...P.slice(0, 2)], 14); edgeOf(S, sn + ' rim edge', [S.at(HEAD, side * (6.1 + more)), S.at(HEAD, side * (14 + more)), ...P.slice(-2).reverse()], 14); });
  mesh(S, 'crowns below', [56, 0, FLOOR], (V, face) => CROWNS.forEach(([f, r, R, h], i) => { const n = 6, ring = (q, y, c, t) => Array.from({ length: n }, (_, k) => { const g = -(k + t) / n * Math.PI * 2 + i, w = q * R * (1 + .13 * Math.sin(k * 2.4 + i)); return V(f + Math.cos(g) * w, r + Math.sin(g) * w, FLOOR + y * h, c); }), top = V(f, r, FLOOR + h, '#72856f'), a = ring(.58, .8, '#647763', 0), b = ring(1, .05, '#1b231d', .5); for (let k = 0; k < n; k++) { const j = (k + 1) % n; face(top, a[k], a[j]); face(a[k], b[k], a[j]); face(b[k], b[j], a[j]); } }), { castShadow: false });
  // both ends of the trunk lie on forest ground (the near one begins 10 cm inside the section before and 1 cm lower, so that no line shows)
  dress(S, S.line([[-.1, 0, SHELF - .01], [.1, 0, SHELF], [6, 0, SHELF], [FOOT, 0, SHELF]], 1.5), { half: s => [collar(s) - .1, collar(s) - .1], id: ' 1', far: false, trees: false, wide: 60 }); // beside the root collar they draw back with it: the bark runs in under them
  dress(S, S.line(S.path([[HEAD - .03, 0, CREST], [HEAD + .1, 0, CREST], [HEAD + .8, 0, CREST], [135.2, 0, CREST], [136, 0, CREST]], 4), 4), { half: s => [6 + mouth(s), 6], id: ' 2', trees: { every: 12, out: [10, 18] }, keep: [[0, 30, 'left']] });
  mesh(S, 'bank seam', [0, 0, SHELF], (V, face) => { for (const k of [-1, 1]) { const q = [[14, 2.2], [40, 4.1], [40, 2.9], [14, 2]].map(([r, up]) => V(-.05, k * r, SHELF + up, '#8a9c7e')); face(...q); face(...q.reverse()); } }, { castShadow: false }); // the banks of the section before end higher there: this closes the slit under them
  nest(S, ...S.at(125.5, -13.6), CREST + 2);
}

export default S => {
  // the shelf, the root collar (his step up ends the ride) and the first half in one piece
  S.floor('Shelf', rect(0, 6, -6, 6), { h: SHELF, bottom: FLOOR - .5, pal: 'path', edgeGrinding: false });
  const { L1, L3 } = HALVES, first = cut([[[6, -6.1], [9.4, -WIDE], [10.4, -WIDE], [10.4, WIDE], [9.4, WIDE], [6, 6.1]], outline(L1)])[0].outline, inHeart = (f, r) => f < 32 && r > -4;
  trunk(S, 'collar and half L1', first, L1.h, bark(L1, first.map(([f, r]) => f < 6.1 ? [3, Math.sign(r) * WIDE] : [f, r])), inHeart);
  for (const nm of ['R1', 'L2', 'R2', 'L3']) { const q = trunk(S, 'half ' + nm, outline(HALVES[nm]), HALVES[nm].h, bark(HALVES[nm]), nm === 'R1' ? inHeart : undefined); if (nm === 'L3') q.edgeGrinding = false; } // the last one ends at the ramp
  // the first crack is only a groove: brown heartwood 1.3 m down, he hops out anywhere, and at its end it comes up by itself. Its outer side is a rest of bark
  const wood = { bottom: FLOOR - .5, pal: ['#8a5a36', '#6a452a', '#1a120d'], edgeGrinding: false }; // all its edges end in the trunk
  S.floor('Heartwood', [[9, -4], [24, -4], [24, 5], [18, 6.6], [9, 6.6]], { h: HEART, ...wood });
  S.floor('Heartwood rise', [[24, -4], [31.2, -4], [30.4, -2.2], [32, -1], [30.6, .4], [31.4, 3], [24, 5]], { h: f => HEART + (f - 24) * .15, ...wood, smoothCollision: undefined, flatShading: true });
  trunk(S, 'bark rest', [[9.9, 6.1], [12.2, 6.4], [13.6, 6], [15.4, 6.5], [18, 6.2], [18, WIDE], [9.9, WIDE]], 19.7, rect(0, 1, 0, 1), () => true).edgeGrinding = false;
  { // the chip in the last, wide crack
    const a = Math.atan2(2.4, 19.3), at = along(ZIG, CHIP.f), q = S.floor('Chip', CHIP.plan.map(([x, y]) => [CHIP.f + x * Math.cos(a) - y * Math.sin(a), at + x * Math.sin(a) + y * Math.cos(a)]), { h: CHIP.h, depth: .5, pal: [COL.crumble, '#8a5a33', '#5d3b22'], under: true });
    const { p, vertices, indices, colors, nm, grp } = q; for (const key of Object.keys(q)) delete q[key];
    Object.assign(q, { t: 'crumble', p, s: [2.6, .5, 9], shake: .7, vertices: vertices.map((y, i) => i % 3 === 1 ? r3(y + .25) : y), indices, colors, tex: 'solid', nm, ...(grp ? { grp } : {}) });
  }
  // up to the crest, and the porch the next ride leaves from
  const foot = [-8.08, -7.77, -6.97, -5.76, 6.1].map(r => S.at(HEAD, r)); // its foot is sunk into the round of the bark: no step
  S.floor('Ramp', [...foot, S.at(112.4, 6.1), S.at(112.4, -7.2)], { h: (f, r) => { const q = foot.find(q => Math.hypot(q[0] - f, q[1] - r) < .02); return q ? L3.h - .03 - (r < 0 ? drop(r) : 0) : CREST; }, bottom: FLOOR - .5, pal: 'path', void: 6, smoothCollision: undefined, flatShading: true, edgeGrinding: false });
  S.floor('Crest', S.on([[112.4, -7.2], [117.2, -6], [126, -6], [126, 6], [112.4, 6]], 3.5), { h: CREST, bottom: FLOOR - .5, pal: 'path' });
  S.floor('Porch', S.on([[126, -6], [136, -6], [136, 6], [126, 6]], 3.5), { h: CREST, depth: 1, pal: 'deck' });
  S.pit('Gorge', [[8, 0], [FOOT - .3, -14], ...RIM[0].map(([f, r]) => [f, r * 1.07]), S.at(HEAD + .3, -14), S.at(HEAD + .3, 14), ...RIM[1].map(([f, r]) => [f, r * 1.07]).reverse(), [FOOT - .3, 14]], { rim: 20, depth: 20 - FLOOR });
  scenery(S);
  S.checkpoint(4, 0, SHELF); S.checkpoint(...S.at(122, 0, CREST));
  S.enemy('grunt', 62, -3.9, 21.4, { range: 1.5, speed: 1.6 });
  // crates pay the bold line straight on over the broken ends (two at each near end), three wait at the top; fruit draws the way across
  S.crates([[39.2, -4.9, 21.4], [40.6, -4.9, 21.4], [61.6, 4.9, 22.2], [63, 4.9, 22.2], [83.4, -4.9, 23], [84.8, -4.9, 23], ...[[117, -3.8, 0], [118.5, -3.8, 0], [117.75, -3.8, 1.152]].map(([a, r, up]) => S.at(a, r, CREST + up))]);
  S.fruitLine([13, -3.2, 19.8], [21, -3.7, 19.8], 4); S.fruitArc([24, -2.3, 19.8], [28.6, 2.1, 20.6], 2, 5); S.fruitLine([32.5, 3.4, 20.6], [42, 3.5, 20.6], 4); S.fruitArc([45, 2.7, 20.6], [49.6, -1.7, 21.4], 2, 5); S.fruitLine([52.5, -3.4, 21.4], [57, -3.6, 21.4], 3);
  S.fruitArc([67.4, -2.4, 21.4], [72, 2, 22.2], 2, 5); S.fruitLine([75, 3.4, 22.2], [82, 4.4, 22.2], 4); S.fruitArc([84.6, 2.9, 22.2], [87.4, .2, 22.6], 1.6, 3); S.fruitArc([88.4, -.6, 22.6], [91.6, -3.4, 23], 1.6, 3); S.fruitLine([95, -3.6, 23], [105.5, -2.2, 23], 5);
  S.lane(S.path([[0, 0, SHELF], [20, 0, 20], [45, 0, 21], [70, 0, 22], [95, 0, 23], [108, 0, 23.4], [115, 0, CREST], [122, 0, CREST], [129, 0, CREST], [136, 0, CREST]], 40));
};
export const start = [1, 0, SHELF];

// ---- Playing it ----
const HOME = ROUTE.find(q => q.id === 's15').frame, cos = d => Math.cos(d * Math.PI / 180), sin = d => Math.sin(d * Math.PI / 180);
/** Across the crack: run along half `from`, leave its edge at s = f heading `turn` degrees off the path, land on half `to`. o.top: what he should land on when it is not `to` itself. */
const cross = (B, from, to, f, o = {}) => {
  const { how = 'tap', turn = 45, far = 5.2, run = 3, top = HALVES[to].h, ...rest } = o, a = HALVES[from], k = HALVES[to].k, G = HOME.next(f, edge(a, f), k * turn);
  B.to(f - run * cos(turn) - .4, edge(a, f) - k * run * sin(turn)); B.in(G, `s15 ${from}>${to}`); B[how](0, far, 0, top, { via: () => 0, ...rest }); B.in(HOME, 's15'); return B;
};
/** Over the wide crack by the chip: two hops without a stop. */
const chip = (B, f = 86, o = {}) => { cross(B, 'R2', 'L3', f, { top: CHIP.h, turn: 40, far: 4, ...o }); const f1 = B.f, r1 = B.r, tf = f1 + (o.on ?? 3); B.tap(f1, tf, edge(HALVES.L3, tf) - 1.5, HALVES.L3.h, { stand: true }); B.on = [f1, r1]; return B; };
export const run = B => {
  if (B.ctx.p.freeSkate) B.stepOff();
  B.through(4.9, 0).tap(6, 8.6, -1, 19.8, { early: .8 }); B.to(14, -3.4).to(21, -3.8); cross(B, 'L1', 'R1', 25);
  B.to(36, 3.4); cross(B, 'R1', 'L2', 46); B.through(65, -3.6); cross(B, 'L2', 'R2', 69); B.to(80, 4.6); chip(B); B.to(104, -2.6).to(114, 1.6);
  B.along(B.path([[114, 0], [132.8, 0]]).map(q => [q[0], q[1], CREST]));
};
/** One crossing on its own, with a run-up of `back` metres along the half. */
const only = (from, to, f, o = {}) => B => { const a = HALVES[from], at = Math.max(from === 'L1' ? 7 : a.f0 + 1.2, f - 8); B.place(at, a.k * 4, a.h); cross(B, from, to, f, o); return B.where(); };
/** A leap over a broken end on one side. */
const bold = (from, to, r, o = {}) => B => { const a = HALVES[from], b = HALVES[to]; B.place(a.f1 - 12, r, a.h); B.double(a.f1, b.f0 + 2.2, r, b.h, o); return B.where(); };
export const plays = {
  'main line': B => { B.place(...start); run(B); return B.where(); },
  'crossing 1 early': only('L1', 'R1', 18), 'crossing 1 late': only('L1', 'R1', 29.6), 'crossing 1 square': only('L1', 'R1', 24, { turn: 90 }),
  'crossing 2 early': only('R1', 'L2', 35), 'crossing 2 late': only('R1', 'L2', 51.4), 'crossing 2 square': only('R1', 'L2', 44, { turn: 90 }), 'crossing 2 held': only('R1', 'L2', 44, { how: 'full' }),
  'crossing 3 early': only('L2', 'R2', 57), 'crossing 3 late': only('L2', 'R2', 73.4), 'crossing 3 square': only('L2', 'R2', 72.6, { turn: 90 }), 'crossing 3 held': only('L2', 'R2', 72.6, { how: 'full' }),
  'crossing 4 early': B => { B.place(74, 4.4, 22.2); chip(B, 82.4); return B.where(); }, 'crossing 4 late': B => { B.place(80, 4.4, 22.2); chip(B, 89.4); return B.where(); },
  'crossing 4 without the chip': only('R2', 'L3', 87, { how: 'double', turn: 60, far: 7.4 }),
  'bold: L1 to L2': bold('L1', 'L2', -4.2), 'bold: L2 to L3': bold('L2', 'L3', -4.6), 'bold: R1 to R2': bold('R1', 'R2', 4.4),
  'bold: collar to R1': B => { B.place(1, 3, SHELF); B.tap(6, 7.6, 3.6, 19.8, { early: .8 }); B.double(9.8, 18.8, 4.2, 20.6); return B.where(); },
  '! rests on the chip': B => { B.place(80, 4.4, 22.2); cross(B, 'R2', 'L3', 86, { top: CHIP.h, turn: 40, far: 4 }); B.wait(120); },
  'out of the heartwood from anywhere': B => { let n = 0; for (const f of [11.5, 14, 17.5, 20, 22.5, 25, 27.5, 30]) for (const u of [.2, .5, .8]) for (const [q, hold] of [['L1', 2], ['R1', 26]]) {
    if (q === 'R1' && f < 18.5) continue; const l = edge(HALVES.L1, f), r = f < 18 ? 5.6 : edge(HALVES.R1, f), h0 = f < 24 ? HEART : HEART + (f - 24) * .15; B.place(f, l + (r - l) * u, h0); if (Math.abs(B.h - h0) > .3) B.fail('not in the groove');
    const goal = HALVES[q].k * 3.4; B.wait(4); for (let i = 0; i < 200 && !(B.ctx.p.grounded && B.h > HALVES[q].h - .3); i++) { const p = B.ctx.p, t = i % 60; B.step({ ...B.dir(0, goal - B.r), jumpHeld: p.state === 'hang' ? i % 12 < 3 : t < hold + 2 && t > 1 }); } if (B.h < HALVES[q].h - .3) B.fail(`stays in the groove, wants to ${q}`); n++; } return `${n} ways out`; },
};
