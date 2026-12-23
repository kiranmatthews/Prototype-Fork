// 11 Cascade Stair: a staircase of pools with white falls between them, a half-round shelf in every pool. One held jump per shelf, a slip costs one shelf.
// At the top the spring that feeds it all, and the first sight of the village across its clearing.
import * as THREE from 'three';
import { rect, ngon, area, r2, r3, COL, PAL } from '../kit.mjs'; import { dress, tree } from '../scenery.mjs';
const H0 = 17.1, TOP = 32.6, END = 67.2, W = 8.5; // foot, top, where the climb ends, half width of the pools
const STONE = ['#d9d3c3', '#8f887a', '#57524a'], CRAG = ['#b4bbbb', '#939b9d', '#565d60'], BED = ['#9ab9a8', '#7d918c', '#55655f'];
/** The shelves: f of the flat back, r, half width, depth front to back, height. The fourth is the rest. */
const T = [[13.1, -3, 5, 5.5, 18.6], [20.4, 3, 5, 5.5, 20.6], [27.7, -3, 5, 5.5, 22.6], [43.5, 0, 7, 12, 24.6], [50.8, 3, 5, 5.5, 26.6], [58.1, -3, 5, 5.5, 28.6], [65.4, 0, 5, 5.5, 30.6]];
const SIDE = [24.9, 6.2, 2.4, 22.8, 27.72]; // the side shelf in the third pool: f, r, radius of its round corner, height, wall behind it

// ---- helpers, shared with section 12 ----
const rgb = h => { const c = new THREE.Color(parseInt(h.slice(1), 16)); return [c.r, c.g, c.b].map(r2); };
/** A slab of any outline [[f, r], ...] from height h down to `bottom`: light top, dark sides, closed below. Like S.floor, with a third of the data. */
export function slab(S, nm, outline, h, o = {}) {
  const { bottom = h - .7, pal = 'deck', ...rest } = o, [top, side, deep] = (Array.isArray(pal) ? pal : PAL[pal]).map(rgb), lip = Math.min(.32, (h - bottom) * .3); let w = S.w(outline); if (area(w) > 0) w.reverse();
  const n = w.length, cx = r3(w.reduce((s, q) => s + q[0], 0) / n), cz = r3(w.reduce((s, q) => s + q[1], 0) / n), v = [], col = [], idx = [];
  for (const [y, c] of [[0, top], [-lip, top.map(q => r2(q * .82))], [-lip, side], [bottom - h, deep]]) for (const [x, z] of w) { v.push(r2(x - cx), r2(y), r2(z - cz)); col.push(...c); }
  const tris = THREE.ShapeUtils.triangulateShape(w.map(q => new THREE.Vector2(...q)), []), up = ([a, b, c]) => (w[b][1] - w[a][1]) * (w[c][0] - w[a][0]) - (w[b][0] - w[a][0]) * (w[c][1] - w[a][1]) > 0 ? [a, b, c] : [a, c, b];
  for (const t of tris) idx.push(...up(t)); for (const k of [0, 2]) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n + i, b = k * n + j; idx.push(a, a + n, b + n, a, b + n, b); } for (const t of tris) idx.push(...up(t).reverse().map(q => q + 3 * n));
  return S.add({ t: 'mesh', p: [cx, r3(h), cz], vertices: v, indices: idx, colors: col, solidSides: true, grindTopTriangles: tris.length, flatShading: true, tex: 'solid', nm: S.nm(nm), ...rest });
}
/** Drawn volumes in one colour and one light mesh: bars (posts, beams, braces), rails, lofts (roofs, trunks), panes (windows, doors). Points are [f, r, h]; nothing here is solid. */
export class Mass {
  constructor() { this.v = []; this.i = []; }
  at(p) { this.o ??= p.map(Math.round); this.v.push(...p.map((n, j) => r2(n - this.o[j]))); return this.v.length / 3 - 1; }
  /** A bar from a to b, R thick at a, R1 at b, n-sided. */
  bar(S, a, b, R, n = 4, R1 = R, caps = false) { const A = new THREE.Vector3(...S.F.p(...a)), B = new THREE.Vector3(...S.F.p(...b)), d = B.clone().sub(A).normalize(), u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? new THREE.Vector3(S.F.sin, 0, -S.F.cos) : new THREE.Vector3(0, 1, 0)).normalize(), t = new THREE.Vector3().crossVectors(d, u), id = [];
    for (const [P, r] of [[A, R], [B, R1]]) for (let k = 0; k < n; k++) { const g = (k + .5) / n * Math.PI * 2; id.push(this.at(P.clone().addScaledVector(u, Math.cos(g) * r).addScaledVector(t, Math.sin(g) * r).toArray())); }
    for (let k = 0; k < n; k++) { const l = (k + 1) % n; this.i.push(id[k], id[n + l], id[l], id[k], id[n + k], id[n + l]); } if (caps) for (let k = 1; k + 1 < n; k++) this.i.push(id[n], id[n + k + 1], id[n + k], id[0], id[k], id[k + 1]); return this; }
  /** Posts and a top rail along [[f, r, h], ...]. */
  rail(S, pts, high = 1.05, gap = 2.7) { pts.forEach((a, i) => { const b = pts[i + 1]; if (!b) return this.bar(S, a, [a[0], a[1], a[2] + high], .1); const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap)), at = k => a.map((v, j) => v + (b[j] - v) * k / n); for (let k = 0; k < n; k++) this.bar(S, at(k), [at(k)[0], at(k)[1], at(k)[2] + high], .1); this.bar(S, [a[0], a[1], a[2] + high], [b[0], b[1], b[2] + high], .09); }); return this; }
  /** A skin over rings of equally many points, from the lowest to the highest; the last one is closed. */
  loft(S, rings) { const id = rings.map(q => q.map(p => this.at(S.F.p(...p)))), n = id[0].length, flip = area(S.w(rings[0])) > 0, at = i => this.v.slice(3 * i, 3 * i + 3).join(), tri = (a, b, c) => { if (new Set([a, b, c].map(at)).size === 3) this.i.push(...(flip ? [a, c, b] : [a, b, c])); };
    for (let k = 0; k + 1 < id.length; k++) for (let j = 0; j < n; j++) { const l = (j + 1) % n; tri(id[k][j], id[k][l], id[k + 1][l]); tri(id[k][j], id[k + 1][l], id[k + 1][j]); } const top = id[id.length - 1]; for (let j = 1; j + 1 < n; j++) tri(top[0], top[j], top[j + 1]); return this; }
  /** An upright pane from a to b ([f, r]) between two heights, seen from both sides. */
  pane(S, a, b, h0, h1) { const q = [[...a, h0], [...b, h0], [...b, h1], [...a, h1]].map(p => this.at(S.F.p(...p))); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3], q[0], q[2], q[1], q[0], q[3], q[2]); return this; }
  put(S, nm, color, o = {}) { return S.add({ t: 'mesh', p: this.o, vertices: this.v, indices: this.i, color, flatShading: true, solid: false, vert: false, tex: 'solid', nm: S.nm(nm), ...o }); }
}
/** An invisible wall through [[f, r], ...], from height h0 up. */
export const wall = (S, nm, pts, h0, rise = 24) => { const q = pts.map(p => S.F.p(...p, h0)); return S.add({ t: 'wallpath', p: q[0], pts: q.map(p => [r3(p[0] - q[0][0]), r3(p[2] - q[0][2])]), w: .3, rise, invisible: true, containment: true, edgeGrinding: false, nm: S.nm(nm) }); };
/** Falling water: a white sheet facing down the course at f, from r0 to r1, from height a down to b, with foam where it lands. */
const fall = (S, nm, f, r0, r1, a, b) => { S.add({ t: 'mesh', p: S.F.p(f, 0, b), vertices: [r0, a - b, 0, r1, a - b, 0, r1, 0, 0, r0, 0, 0].map(r2), indices: [0, 2, 1, 0, 3, 2], colors: [.93, .97, .98, .93, .97, .98, .55, .76, .86, .55, .76, .86], emissive: '#77868c', solid: false, vert: false, tex: 'solid', castShadow: false, nm: S.nm(nm) });
  S.sheet(nm + ' foam', [[f, r0], [f, r1], [f - .7, r1], [f - .95, r1 - (r1 - r0) * .3], [f - .6, (r0 + r1) / 2], [f - .95, r0 + (r1 - r0) * .25], [f - .65, r0]], b + .03, COL.foam, { castShadow: false }); };
const pool = (S, nm, out, w, under) => { S.k.prism(S.nm(nm + ' bed'), S.w(out.map(([f, r]) => [f, Math.abs(r) > W - .3 && Math.abs(r) < W + .3 ? Math.sign(r) * (W + .7) : r])), [], w - .45, under, BED, { edgeGrinding: false }); S.sheet(nm + ' water', out, w, COL.creek, { castShadow: false }); };
/** Drawn only: for ground and rock behind a hidden edge. (A solid top there is a ledge: his hands reach through the edge, and then he stands behind it and cannot get back.) */
export const DRAWN = { solid: false, vert: false, solidSides: undefined, grindTopTriangles: undefined, edgeGrinding: false }; // (the importer refuses a mesh that is not solid and names solidSides at all)
/** Scenery rock with a flat top for water to run over. */
const crag = (S, nm, out, h, bottom) => slab(S, nm, out, h, { bottom, pal: CRAG, ...DRAWN });
/** A peaked rock, drawn only: always behind a hidden edge, and too steep to look like a step. lean = [f, r] the peak is moved by. */
const peak = (S, nm, out, h, bottom, lean = [0, 0]) => { const n = out.length, c = [0, 1].map(j => out.reduce((s, q) => s + q[j], 0) / n), ring = (k, y, m = 0) => out.map((q, i) => [c[0] + (q[0] - c[0]) * k + lean[0] * m, c[1] + (q[1] - c[1]) * k + lean[1] * m, y + (k < 1 ? (i % 3 - 1) * .35 : 0)]); return new Mass().loft(S, [ring(1, bottom), ring(1, h - 2.6), ring(.42, h, 1)]).put(S, nm, CRAG[1]); };

const shelf = ([b, r, w, d]) => { const p = [[b, r - w]], n = 12; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([b - (d - .8) * Math.sin(a) - .8, r - w * Math.cos(a)]); } p.push([b, r + w]); return p; };
export default S => {
  // the climb: eight pools, seven shelves
  S.floor('Foot', [[0, -6], [3, -6], [6, -8.6], [6, 8.6], [3, 6], [0, 6]], { h: H0, pal: 'path' }); // widens with the banks to the width of the pools
  let h = H0, f = 6; for (let i = 0; i <= T.length; i++) { const t = T[i], b = t ? t[0] : END, w = h - 1; // pool i: from the last back wall to this shelf's back wall
    pool(S, 'Pool ' + (i + 1), rect(f - .02, b, -W, W), w, w - 3.4); S.sheet('Pool lip', rect(f - .02, f + .3, -W, W), w + .02, COL.foam, { castShadow: false }); if (i) fall(S, 'Fall ' + i, f - .06, -W, W, w, i > 1 ? w - 2 : w - 1.5);
    if (t) { slab(S, 'Shelf ' + (i + 1), shelf(t), t[4], { bottom: w - 3, pal: STONE }); h = t[4]; f = t[0]; } }
  { const [f0, r0, R, top, back] = SIDE, q = []; for (let i = 0; i <= 5; i++) { const a = i * Math.PI / 10; q.push([f0 - R * Math.sin(a), r0 - R * Math.cos(a)]); } // grown onto the bank and the wall behind: no pocket where the camera would lose him
    slab(S, 'Side shelf', [[back, r0 - R], ...q, [f0 - R, W + .02], [back, W + .02]], top, { bottom: 16.6, pal: STONE }); }
  // rock shoulders: every fall hangs between two of them
  T.forEach(([b, , , , top], i) => { for (const q of [-1, 1]) { const u = ((i * 7 + (q > 0 ? 3 : 0)) % 5) / 4; if (q > 0 && i === 6) continue; peak(S, 'Shoulder', [[b - 1.4 - u * .8, 8.42], [b - 2.2, 10.6 + u], [b - .3, 13 + u], [b + 2, 12.4 - u * .5], [b + 2.6 + u * .6, 10.2], [b + 1.4, 8.42]].map(([f, r]) => [f, q * r]), top + 3.4 + u * 1.6, top - 7, [.2, q * 1]); } });
  // the top: grass, and a rock terrace on the left where the ground falls away
  S.floor('Top', rect(END, 84, -6, 6), { h: TOP, pal: 'grass', bottom: 11 }); const edge = [[67.2, -6], [67.6, -8.6], [70.5, -10.4], [75.5, -10.6], [80, -8.7], [84, -6]]; slab(S, 'Terrace', edge, TOP, { bottom: 11, pal: 'rock' });
  // the spring: two tall falls into a pool beside the path, and over its edge into the first of the pools below
  pool(S, 'Spring', rect(END, 76, 6, 14), 32.2, 26); fall(S, 'Spring overflow', END - .06, 6, 8.5, 32.2, 29.6); fall(S, 'Lower spring fall', 75.94, 7.2, 13.2, 35.5, 32.2); fall(S, 'Upper spring fall', 79.94, 8.4, 12.4, 38.9, 35.5);
  crag(S, 'Spring ledge', rect(76, 80, 7, 14.4), 35.3, 26); S.sheet('Ledge water', rect(75.96, 80, 7.2, 13.2), 35.5, COL.creek, { castShadow: false }); crag(S, 'Spring crown', rect(80, 84.6, 7.8, 14), 38.7, 26); S.sheet('Crown water', rect(79.96, 84.6, 8.4, 12.4), 38.9, COL.creek, { castShadow: false });
  for (const [nm, out, top] of [['low left', [[75.7, 6.15], [75.2, 8], [80.2, 8], [80.4, 6.15]], 35.9], ['low left end', [[80.3, 6.15], [80.2, 7.8], [84.9, 7.9], [86, 7], [84.6, 6.15]], 34.8], ['high left', [[79.6, 7.5], [79.3, 8.6], [84.6, 8.6], [85.4, 7.7], [83, 7.2]], 39.7], ['right', [[67.2, 14], [67.2, 18], [80, 18.5], [80, 12.9], [75.4, 13.2], [75.4, 14]], 36.9], ['high right', [[79.3, 12.4], [79.3, 18], [87, 18], [88, 13], [86, 12]], 41], ['back', [[84.4, 8], [84.4, 12.8], [87.4, 12.8], [87.6, 9], [86, 7.4]], 39.2]]) crag(S, 'Spring rock ' + nm, out, top, 11);
  peak(S, 'Spring peak', [[62.9, 8.42], [62.4, 11.5], [64, 14], [67.4, 13], [67.4, 8.42]], 35.6, 24, [0, .6]);
  // banks, trees, hidden edges
  const L = S.line([[0, 0, H0], [6, 0, H0], [13, 0, 18.6], [20, 0, 20.6], [28, 0, 22.6], [36, 0, 24.6], [43, 0, 24.6], [51, 0, 26.6], [58, 0, 28.6], [65, 0, 30.6]]);
  dress(S, L, { half: s => s < 5 ? [6, 6] : [W, W], trees: { every: 18, H: [15, 20] } });
  slab(S, 'Hill', [[63, 13], [63, 46], [87, 47], [90, 18], [88, 13]], 35.6, { bottom: 11, pal: ['#97a988', '#776a55', '#3b342b'], ...DRAWN }); slab(S, 'Hill end', [[63.6, -9.4], [65.4, -13], [64.6, -20], [66, -30], [65, -44], [67, -62], [61, -62], [61, -9.4]], 33.4, { bottom: 11, pal: ['#97a988', '#776a55', '#3b342b'], ...DRAWN });
  for (const [a, b, H] of [[72, 25, 17], [80, 31, 20], [86, 23, 16]]) tree(S.k, S.nm('tree'), ...S.F.at(a, b), 35.6, { H, R: .8, clear: 7, masses: 2 });
  wall(S, 'terrace edge', [[64.6, -8.65], [67.5, -8.65], [70.5, -10.45], [75.5, -10.65], [80, -8.75], [84, -6.1]], 26, 32); wall(S, 'spring edge', [[64.6, 8.6], [67.3, 8.6], [67.3, 12.9], [75.8, 12.9], [75.8, 6.1], [84.5, 6.1], [86.2, 7.1], [85, 8.2]], 26, 32);
  new Mass().rail(S, [[68.6, -9], [70.7, -10.2], [75.4, -10.4], [79.9, -8.5], [83.8, -6.2]].map(q => [...q, TOP]), 1.05).put(S, 'terrace rail', '#8d6540');
  // rewards
  S.crates([[40, 4, 24.6], [40, 5.16, 24.6, 'multihit'], [40, 4, 25.752], [40, 5.16, 25.752], [25.2, 5.5, SIDE[3]], [25.2, 6.66, SIDE[3]], [73.4, 9.4, 31.75], [73.4, 10.56, 31.75]]);
  const arc = (f0, r0, h0, f1, r1, h1) => S.fruitArc([f0, r0, h0], [f1, r1, h1], 2.6, 3); arc(5.4, -1.2, H0, 10.2, -2.6, 18.6); arc(12.6, -.8, 18.6, 17.4, 2, 20.6); arc(19.9, .8, 20.6, 24.8, -2, 22.6); arc(27.2, -.9, 22.6, 32.8, 0, 24.6); arc(43, .3, 24.6, 47.6, 2.2, 26.6); arc(50.3, .9, 26.6, 55, -2, 28.6); arc(57.6, -.9, 28.6, 62.3, 0, 30.6); arc(64.9, 0, 30.6, 69.2, 0, TOP);
  S.checkpoint(75, -1.4, TOP);
  // the camera follows the stair, then swings left over the clearing
  S.lane([[0, 0, H0], [13, 0, 18.6], [28, 0, 22.6], [43, 0, 24.6], [58, 0, 28.6], [70, 0, TOP], [84, 0, TOP]]);
  S.view('the village across the clearing', [78, 0, TOP], [26, 26, 36], { dist: 15, pitch: 13, turn: -32, target: 4, feather: 7 });
};
export const start = [1, 0, H0];
export const run = B => { if (B.ctx.p.freeSkate) B.stepOff(); B.to(4, -1).full(6, 10, -3, 18.6).to(12, -.6).full(13.1, 17.4, 2.2, 20.6).to(19.4, .8).full(20.4, 24.8, -2.2, 22.6).to(26.8, -1).full(27.7, 33, 0, 24.6).to(42, 0).full(43.5, 47.6, 2.4, 26.6).to(49.8, 1).full(50.8, 55, -2.2, 28.6).to(57, -1).full(58.1, 62.4, 0, 30.6).to(64.4, 0).full(65.4, 69.6, 0, TOP).to(81.6, 0); };
export const plays = {
  'main line': B => { B.place(...start); run(B); return B.where(); },
  'straight up the middle': B => { B.place(...start); B.to(4, 0); for (const [i, t] of T.entries()) { const lip = i ? T[i - 1][0] : 6, prev = i ? T[i - 1][4] : H0; B.full(lip, t[0] - 2, 0, t[4], { floor: prev - 1.9 }); if (i < T.length - 1) B.to(T[i][0] - 1, 0); } return B.where(); },
  'out of every pool': B => { const r = []; for (let i = 0; i <= T.length; i++) { const f0 = i ? T[i - 1][0] : 6, w = (i ? T[i - 1][4] : H0) - 1.45, top = T[i]?.[4] ?? TOP, tr = T[i]?.[1] ?? 0; B.place(f0 + .7, tr, w); B.wait(20); B.leap(0, f0 + 4.4, tr, { stand: true, hold: 26, top, floor: w - 1 }); r.push(B.grabs ?? 0); } return `grabs ${r.join(' ')}`; },
  'into the spring and out again': B => { B.place(70, 3, TOP); B.to(72, 8.4, { stop: true }); if (B.h > 32) B.fail('not in the pool'); B.to(71, 3, { stop: true, floor: 31.5 }); if (Math.abs(B.h - TOP) > .1) B.fail('stays in the pool'); return B.where(); },
  'side shelf and back to the line': B => { B.place(17, 3, 20.6); B.to(19.4, 4.6).full(20.4, 23.6, SIDE[1], SIDE[3]); B.leap(0, 24.6, .6, { stand: true, hold: 4, top: 22.6, floor: 20.4 }); return B.where(); },
};
