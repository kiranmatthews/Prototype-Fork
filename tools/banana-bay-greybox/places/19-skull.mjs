// Skull Rock: he runs in through the mouth of a giant's skull and comes out on its crown.
// The beat: rest, the skull swings into view · S S LONG over the tide's channels · crab, crates, TNT · S S S up the dune · rest · S S LONG down its red tongue · lift or net · the sail in its throat throws him up · net, out into the light · S S · crab, the pirates' heap.
// The other way: two fallen teeth · net · S S S up the pirates' stages · in through the lit eye, where the crystal is · S S on boards wedged in the bone · the same net.
import { COLOR, SEA, curve, line, mix, smooth, clamp, rand, r3 } from '../coast.mjs';
import { C, TAU, frame, tube, lump, sheet, put, leanpalm, bank, loft } from '../shapes.mjs';
import { W, pond, reef } from '../sea.mjs';

const SAND = '#f4efdf', CUT = '#dccfae', RED = '#d8604f', TOOTH = '#fbf6e8', BONE = '#d9ccb4', DARK = '#4d3d3b', TURF = '#a5bd72', BLACK = '#33323a', PALE = '#eafadf';
/** The height of the sand he runs over: [metres from the start of the place, height]. */
const WAY = [[0, 1.6], [1.6, 1.9], [10.6, 6.5], [12.4, 7.2], [13.2, 7.2], [15.2, 6.6], [16.4, 6.5], [20, 5.7], [24.6, 4.2], [26.4, 4.1], [30, 3.4], [35.8, 1.25], [38.3, 1.1], [43.6, 1.1], [46, 1.6], [60, 1.6], [66.4, .8]]; // (every step ends level, in a rim: whoever comes down it on his board takes off level too)
const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
/** A colour with others laid over it: [colour, how much of it]. */
const tinted = (base, over) => over.reduce((c, [h, t]) => { const q = rgb(h), f = clamp(t, 0, 1); return c.map((v, i) => v + (q[i] - v) * f); }, rgb(base));
/** Knots [[t, value], …] as one smooth line. */
const bow = v => t => {
  let i = 1; while (i < v.length - 1 && t > v[i][0]) i++;
  const [a, p] = v[i - 1], [b, q] = v[i], h = b - a, x = clamp((t - a) / h, 0, 1), slope = j => { const l = v[Math.max(0, j - 1)], r = v[Math.min(v.length - 1, j + 1)]; return (r[1] - l[1]) / (r[0] - l[0]) * h; }, A = slope(i - 1), B = slope(i);
  return p + x * A + x * x * (3 * (q - p) - 2 * A - B) + x ** 3 * (A + B - 2 * (q - p));
};

/** Ground that breaks off in a face at both ends: its top, `y(s, u)` high, from line `l` to line `r`, and an upright face `deep` metres down all round, which stops him and gives his hands a lip where he sees it. The brinks are straight where he runs and ragged beside it (`brink(u, 0 or 1)`: metres they stand further on there). One part. */
function terrace(k, s0, s1, l, r, y, { color = SAND, side = CUT, foot = side, deep = 3, tint = () => [], rag = .9, step = 2.6, cuts = 18, sand = true, ends = side, brink = () => 0, nm = 'white sand' } = {}) {
  const own = k.seed++, L = curve(l), R = curve(r), n = Math.max(2, Math.ceil((s1 - s0) / step)), o = k.p((s0 + s1) / 2, 0, 0), v = [], ix = [], cs = [];
  const wave = (u, q) => (Math.sin(u * .5 + own + q * 2) * .7 + Math.sin(u * 1.3 + own * 1.7 + q) * .3) * rag * smooth((Math.abs(u) - 5) / 4);
  const dot = (s, u, h, c) => { const p = k.p(s, u, h); v.push(r3(p[0] - o[0]), p[1], r3(p[2] - o[2])); cs.push(...c.map(r3)); return v.length / 3 - 1; };
  const at = (i, j) => { const e = mix(s0, s1, i / n), u = mix(L(e), R(e), j / cuts), s = mix(s0 + wave(u, 0) + brink(u, 0), s1 + wave(u, 1) + brink(u, 1), i / n); return [s, u, y(s, u)]; };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= cuts; j++) { const [s, u, h] = at(i, j); dot(s, u, h, tinted(color, tint(s, u, h))); }
  for (let i = 0; i < n; i++) for (let j = 0; j < cuts; j++) { const a = i * (cuts + 1) + j, b = a + cuts + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const rim = []; for (let j = 0; j <= cuts; j++) rim.push([0, j, 1]); for (let i = 1; i <= n; i++) rim.push([i, cuts, 0]); for (let j = cuts - 1; j >= 0; j--) rim.push([n, j, 1]); for (let i = n - 1; i > 0; i--) rim.push([i, 0, 0]);
  const first = v.length / 3; for (const [d, c] of [[0, side], [.8, side], [deep, foot]]) for (const [i, j, front] of rim) { const [s, u, h] = at(i, j); dot(s, u, h - d, tinted(front && d ? ends : c, [])); }
  for (let g = 0; g < 2; g++) for (let i = 0; i < rim.length; i++) { const a = first + g * rim.length + i, b = first + g * rim.length + (i + 1) % rim.length; ix.push(a, a + rim.length, b, b, a + rim.length, b + rim.length); }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, tex: 'solid', color: '#ffffff', doubleSided: true, solidSides: true, edgeGrinding: false, ...(sand ? { beachSand: true } : {}), nm });
}
/** A ragged line of foam on the water through places [s, u]. */
function foam(k, pts, wide = .9) {
  const own = k.seed++, P = pts.map(([s, u]) => k.p(s, u, SEA + .07)), v = [], ix = []; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz) || 1, w = wide * (.35 + rand(own, i) * .8); for (const q of [-.25, 1]) v.push(r3(p[0] - P[0][0] - dz / n * w * q), 0, r3(p[2] - P[0][2] + dx / n * w * q)); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); });
  return k.add({ t: 'mesh', p: P[0], vertices: v, indices: ix, tex: 'solid', color: C.foam, doubleSided: true, solid: false, castShadow: false, edgeGrinding: false, nm: 'foam' });
}
/** The pale bottom that makes the water turquoise where he may swim. Its rim sinks away into the deep, so it has no edge. */
function shallows(k, s0, s1, l, r) {
  const L = curve(l), R = curve(r), n = Math.ceil((s1 - s0) / 6), o = k.p((s0 + s1) / 2, 0, 0), v = [], ix = [], cs = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= 12; j++) { const s = mix(s0, s1, i / n), u = mix(L(s), R(s), j / 12), rim = smooth(Math.min((s - s0) / 12, (s1 - s) / 12, (R(s) - u) / 15, (u - L(s)) / 15) + .14 * Math.sin(s * .45 + u * .4)), q = k.p(s, u, mix(-7.6, -2.3 + .2 * Math.sin(s * .3 + u * .23), rim)); v.push(r3(q[0] - o[0]), q[1], r3(q[2] - o[2])); cs.push(...tinted(COLOR.deep, [[PALE, rim * rim]]).map(r3)); if (i && j) { const c = i * 13 + j; ix.push(c - 14, c - 13, c - 1, c - 13, c, c - 1); } }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, tex: 'solid', color: '#ffffff', edgeGrinding: false, nm: 'pale bottom' });
}
/** Boards of driftwood laid across the sand from s0 to s1 for whoever climbs it: only to be seen, a finger over the sand `y(s, u)`. One part. */
function treads(k, s0, s1, y, { gap = .92, w = 4.2 } = {}) {
  const own = k.seed++, o = k.p((s0 + s1) / 2, 0, 0), v = [], ix = [], cs = [], dot = (s, u, h, c) => { const p = k.p(s, u, h); v.push(r3(p[0] - o[0]), r3(p[1]), r3(p[2] - o[2])); cs.push(...c); return v.length / 3 - 1; };
  for (let i = 0, s = s0; s < s1; s += gap, i++) {
    const q = (...a) => rand(own, i, ...a) - .5, wide = w / 2 * (1 + q(1) * .24), mid = q(2) * .5, lean = q(3) * .26, d = .26 + q(4) * .08, top = tinted(COLOR.board, [['#8f6a45', .5 + q(5)]]).map(r3), side = tinted('#6d5038', []).map(r3);
    const P = [[-d, -1], [-d, 1], [d, 1], [d, -1]].map(([a, x]) => [s + a + x * lean, mid + x * wide]), T = P.map(([a, u]) => dot(a, u, y(a, u) + .07, top)), A = P.map(([a, u]) => dot(a, u, y(a, u) + .07, side)), B = P.map(([a, u]) => dot(a, u, y(a, u) - .3, side)); ix.push(T[0], T[1], T[2], T[0], T[2], T[3]);
    for (let j = 0; j < 4; j++) { const e = (j + 1) % 4; ix.push(A[j], B[j], A[e], A[e], B[j], B[e]); }
  }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, tex: 'solid', color: '#ffffff', flatShading: true, doubleSided: true, solid: false, castShadow: false, edgeGrinding: false, nm: 'driftwood treads' });
}
/** The pirates' warning: a crooked stake with a cross-piece, a skull and a black rag. */
function stake(k, s, u, y, h, lean) {
  const A = k.p(s, u, y - .6), B = k.p(s + lean * .6, u + lean, y + h), F = frame(k, s + lean * .6, u + lean, y + h); k.beams([[A, B, .17], [F([-.95, -.75, 0]), F([.95, -.5, 0]), .11]], { nm: 'stake' }); lump(k, F, [0, .4, 0], [.86, .96, .9], { color: TOOTH, n: 10, m: 7, rough: 0, nm: 'skull on a stake' }); for (const q of [-1, 1]) lump(k, F, [q * .19, .43, -.38], [.27, .3, .2], { color: BLACK, n: 6, m: 4, rough: 0, nm: 'eye of a skull' });
  sheet(k, Array.from({ length: 4 }, (_, i) => Array.from({ length: 4 }, (_, j) => F([(j / 3 - .5) * 1.8, -.68 - i * .8 * (1 - .22 * (j % 2)), Math.sin(i + j) * .16]))), { color: BLACK, nm: 'black rag' });
}
/** A tooth with a flat crown at `y`, `w` across and `d` along, its root `deep` metres down. */
const tooth = (k, s, u, y, w, d, deep = 4) => { const F = frame(k, s, u, y), ring = (q, h) => Array.from({ length: 12 }, (_, i) => { const e = (i + .5) / 12 * TAU, sq = v => Math.sign(v) * Math.abs(v) ** .5; return F([sq(Math.cos(e)) * w / 2 * q, h, sq(Math.sin(e)) * d / 2 * q]); }); loft(k, [ring(.6, -deep), ring(.94, -deep * .4), ring(1.04, -.7), ring(1.02, -.24), ring(.9, 0)], { color: TOOTH, nm: 'tooth' }); };

/** One of its molars, lying in the lagoon: a flat white crown `w` by `d` at `y` that he runs over, and in it a box, which stops him at the sides too (a platform with an outline of its own only has a top). */
function molar(k, s, u, y, w, d) {
  const n = 20, cap = q => Array.from({ length: n }, (_, i) => { const e = -(i + .5) / n * TAU, sq = v => Math.sign(v) * Math.abs(v) ** .42; return [sq(Math.cos(e)) * w / 2 * q, sq(Math.sin(e)) * d / 2 * q]; }), F = frame(k, s, u, y), ring = (q, h) => cap(q).map(([x, f]) => F([x, h, f]));
  loft(k, [ring(.74, -y - 4), ring(.98, -y * .5 - 1), ring(1.12, -1), ring(1.11, -.34), ring(1.06, -.08), ring(1, 0)], { color: '#ffffff', colors: ['#b98f5e', '#cfa974', '#f1e3c0', TOOTH, TOOTH, TOOTH].flatMap(c => Array.from({ length: n }, () => tinted(c, []).map(r3)).flat()).concat(tinted('#b98f5e', []).map(r3), tinted(TOOTH, []).map(r3)), nm: 'tooth' });
  k.add({ t: 'platform', p: k.p(s, u, y / 2 - 1.52), s: [w * .97, y + 3, d * .97].map(r3), yaw: k.yaw(s), invisible: true, edgeGrinding: false, nm: 'tooth (solid)' }); k.y(s - d / 2 + .2, y); k.y(s + d / 2 - .2, y);
}
/**
 * The skull itself, hollow, in a frame that stands on the sea in the middle of the head: a grid of rows (heights) by columns (round the head) with holes for
 * the eyes, the nose, the mouth and the broken back. The outer skin is bone, the inner one is dark, and the bone between them is what glows in the lit eye.
 */
function skull(k, F) {
  const wide = bow([[-3, 11.8], [4, 12.4], [9, 13.2], [13, 14.4], [17, 14.2], [21, 15.3], [25, 16], [28, 15.4], [30.5, 13.2], [32.4, 9.8], [33.5, 6], [34, .3]]), front = bow([[-3, 9.4], [8, 9.8], [10.4, 12.8], [14, 13], [18, 12.4], [23, 13.4], [27, 13.1], [29.8, 11.2], [31.8, 8.4], [33.2, 5], [34, .3]]), back = bow([[-3, 12], [17, 12.4], [23, 13.8], [27, 13.4], [30, 11.2], [32, 7.8], [33.4, 4.2], [34, .3]]);
  const g = (d, w) => Math.exp(-((d / w) ** 2)), lump = (x, y) => { const a = Math.abs(x); return 1.6 * g(y - 23.2 - (a - 7) * .14, 1.7) * smooth((a - .6) / 2.4) * smooth((13.4 - a) / 3) + 1.8 * g(a - 11, 2.7) * g(y - 13, 2) + g(x, 7) * g(y - 11.2, 2.4) + .9 * g(x, 1.7) * g(y - 19.8, 3); }; // brow, cheekbones, gum, bridge of the nose
  const face = (x, y) => -front(y) * Math.max(0, 1 - (Math.abs(x) / wide(y)) ** 2.5) ** .4 - lump(x, y);
  const rows = [-3, 1, 4.5, 7.6, 10.4, 11.7, 13, 14.3, 15.6, 16.9, 18.2, 19.5, 20.8, 22.1, 23.4, 24.8, 26.4, 28, 29.6, 31, 32.2, 33.2, 33.8, 34], N = 44, head = y => Array.from({ length: N }, (_, i) => { if (i <= 30) { const x = wide(y) * Math.sin((-90 + i * 6) * Math.PI / 180); return [x, y, face(x, y)]; } const e = (90 + (i - 30) * 180 / 14) * Math.PI / 180; return [wide(y) * Math.sin(e), y, -back(y) * Math.cos(e)]; });
  const eye = q => ({ q, x: q * 7.4, y: 18.5, a: 4.8, b: 4.6 }), oval = o => ({ has: (x, y, f) => f < 0 && ((x - o.x) / o.a) ** 2 + ((y - o.y) / o.b) ** 2 < 1, edge: (x, y) => { const r = Math.hypot((x - o.x) / o.a, (y - o.y) / o.b); return [o.x + (x - o.x) / r, o.y + (y - o.y) / r]; }, in: (x, y) => [o.x * .95 + (x - o.x) * .86, o.y - .2 + (y - o.y) * .86], ...o });
  const out = (x, y) => ((Math.abs(x) / 7) ** 2.6 + (Math.abs(y - 18.6) / 10) ** 2.6) ** (1 / 2.6), holes = [oval(eye(-1)), oval(eye(1)), oval({ x: 0, y: 14, a: 1.9, b: 2.3 }),
    { has: (x, y, f) => f < 0 && Math.abs(x) < 8.6 && y < 10.4, edge: (x, y) => y > 10.3 && Math.abs(x) < 7.8 ? [x, y] : [Math.sign(x) * 8.6, y] }, // the mouth
    { back: true, has: (x, y, f) => f > 2 && (y < 18.6 ? Math.abs(x) < 6 : out(x, y) < 1), edge: (x, y, i, j) => { if (y < 18.7) return [x, y]; const r = out(x, y) * (1 + (rand('broken', i, j) - .5) * .12); return [x / r, 18.6 + (y - 18.6) / r]; } }]; // the broken back: the way out, wide enough for the lens that follows him through it
  const P = rows.map(head), Q = P.map(r => r.map(([x, y, f]) => [x * (.9 - .12 * smooth((Math.abs(x) - 8) / 3) * smooth((13 - y) / 5)), 17 + (y - 17) * .9, f * .9])), inner = (x, y) => face(x / .9, 17 + (y - 17) / .9) * .9;
  const gone = (j, i) => { const c = [0, 1, 2].map(n => (P0[j][i][n] + P0[j][(i + 1) % N][n] + P0[j + 1][i][n] + P0[j + 1][(i + 1) % N][n]) / 4); return holes.findIndex(h => h.has(...c)); }, P0 = P.map(r => r.map(p => [...p])), cell = Array.from({ length: rows.length - 1 }, (_, j) => Array.from({ length: N }, (_, i) => gone(j, i)));
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < N; i++) { // the corners of a hole move onto its edge
    const near = [[j, i], [j - 1, i], [j, (i + N - 1) % N], [j - 1, (i + N - 1) % N]].filter(([a]) => a >= 0 && a < cell.length).map(([a, b]) => cell[a][b]), h = holes[near.find(q => q >= 0) ?? -1]; if (!h || near.every(q => q >= 0)) continue;
    const [x, y, f] = P[j][i], [ex, ey] = h.edge(x, y, i, j), [nx, ny] = h.in ? h.in(ex, ey) : [ex * .9, 17 + (ey - 17) * .9]; P[j][i] = [ex, ey, h.back ? f : face(ex, ey)]; Q[j][i] = [nx, ny, h.back ? f * .9 : inner(nx, ny)];
  }
  const skins = {}, skin = nm => skins[nm] ??= { v: [], ix: [], cs: [] }, o = F([0, 0, 0]).map(r3), put = (s, p, c) => { s.v.push(...F(p).map((w, n) => r3(w - o[n]))); s.cs.push(...c.map(r3)); return s.v.length / 3 - 1; };
  const ring = (x, y, q) => Math.hypot((x - q * 7.4) / 4.8, (y - 18.5) / 4.6), bone = ([x, y, f]) => tinted(C.chalk, f < 0 ? [['#8f7f74', .8 * smooth((1.42 - Math.min(ring(x, y, -1), ring(x, y, 1))) / .42)], ['#8f7f74', .7 * smooth((1.8 - Math.hypot(x / 1.9, (y - 14) / 2.3)) / .8)], ['#cdbfa8', .7 * smooth((9 - y) / 9)]] : [['#cdbfa8', .5 * smooth((20 - y) / 8)]]);
  const dark = ([x, y, f]) => tinted(DARK, [['#d98a3c', .8 * smooth((13 - Math.hypot(x + 9, y - 19, f + 8)) / 11) * smooth((-3 - x) / 3)], ['#b7a792', .6 * smooth((f - 3) / 8) * smooth((y - 16) / 8)]]); // (warm by the lit eye, pale by the broken back)
  for (const [nm, G, tone] of [['skull', P, bone], ['inside of the skull', Q, dark]]) { const s = skin(nm), at = G.map(r => r.map(p => put(s, p, tone(p)))); for (let j = 0; j < cell.length; j++) for (let i = 0; i < N; i++) if (cell[j][i] < 0 || cell[j][i] === 2 && G === Q) { const a = at[j][i], b = at[j][(i + 1) % N], c = at[j + 1][i], d = at[j + 1][(i + 1) % N]; s.ix.push(a, b, c, b, d, c); } }
  const wall = (h, a, b) => { const lit = h === 0, s = skin(lit ? 'lit eye' : h === 3 || h === 4 ? 'skull' : 'inside of the skull'), c = lit ? [1, 1, 1] : h === 3 || h === 4 ? tinted(C.chalk2, []) : tinted('#6b5a52', []), q = [P[a[0]][a[1]], P[b[0]][b[1]], Q[b[0]][b[1]], Q[a[0]][a[1]]].map(p => put(s, p, c)); s.ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  for (let j = 0; j < cell.length; j++) for (let i = 0; i < N; i++) { const h = cell[j][i], r = (i + 1) % N, l = (i + N - 1) % N; if (h < 0) continue; if (cell[j][r] < 0) wall(h, [j, r], [j + 1, r]); if (cell[j][l] < 0) wall(h, [j, i], [j + 1, i]); if (j + 1 < cell.length && cell[j + 1][i] < 0) wall(h, [j + 1, i], [j + 1, r]); if (j > 0 && cell[j - 1][i] < 0) wall(h, [j, i], [j, r]); }
  for (const [nm, s] of Object.entries(skins)) k.add({ t: 'mesh', p: o, vertices: s.v, indices: s.ix, ...(nm === 'lit eye' ? { color: C.lamp, emissive: '#ffb648', castShadow: false } : { colors: s.cs, color: '#ffffff' }), tex: 'solid', doubleSided: true, solid: false, edgeGrinding: false, nm });
  // light stands in the lit eye like a film: behind the crystal, and he runs through it
  const o1 = holes[0], n = 28, film = [o1.in(o1.x, o1.y), ...Array.from({ length: n }, (_, i) => o1.in(o1.x + Math.cos(i / n * TAU) * o1.a, o1.y + Math.sin(i / n * TAU) * o1.b))].flatMap(([x, y]) => F([x, y, inner(x, y)]).map((w, i) => r3(w - o[i])));
  k.add({ t: 'mesh', p: o, vertices: film, indices: Array.from({ length: n }, (_, i) => [0, 1 + i, 1 + (i + 1) % n]).flat(), color: C.lamp, emissive: '#ffa52e', opacity: .45, tex: 'solid', doubleSided: true, solid: false, castShadow: false, edgeGrinding: false, nm: 'light in the eye' });
  return face;
}
/** The seams of a skull, where its bones have grown together: fine dark zigzags along lines of places [s, u], a finger over the bone. One part. */
function seams(k, y, lines) {
  const own = k.seed++, v = [], ix = []; let o, n = 0;
  for (const line of lines) for (let e = 0; e + 1 < line.length; e++) {
    const [a, b] = [line[e], line[e + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), N = Math.max(2, Math.round(L / .34)), x = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], at = i => { const t = i / N, q = i % N ? (i % 2 ? 1 : -1) * (.12 + rand(own, n, i) * .2) : 0; return [mix(a[0], b[0], t) + x[0] * q, mix(a[1], b[1], t) + x[1] * q]; }; n++;
    for (let i = 0; i < N; i++) { const p = at(i), q = at(i + 1), l = Math.hypot(q[0] - p[0], q[1] - p[1]), w = [(q[1] - p[1]) / l * .055, -(q[0] - p[0]) / l * .055], j = v.length / 3; for (const [c, f] of [[p, 1], [p, -1], [q, 1], [q, -1]]) { const z = k.p(c[0] + w[0] * f, c[1] + w[1] * f, y(c[0], c[1]) + .035); o ??= z; v.push(r3(z[0] - o[0]), r3(z[1] - o[1]), r3(z[2] - o[2])); } ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: '#7d6c58', doubleSided: true, solid: false, castShadow: false, edgeGrinding: false, nm: 'seams of the skull' });
}
/** What stops him where the eye sees something solid: upright walls [a, b, from, to] between places [x, …, z] in the world and two heights. One unseen part. */
function stops(k, list) { const o = [r3(list[0][0][0]), 0, r3(list[0][0].at(-1))], v = [], ix = []; for (const [a, b, y0, y1] of list) { const n = v.length / 3; for (const [q, y] of [[a, y0], [b, y0], [b, y1], [a, y1]]) v.push(r3(q[0] - o[0]), r3(y), r3(q.at(-1) - o[2])); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); } return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: C.chalk, doubleSided: true, invisible: true, solidSides: true, edgeGrinding: false, nm: 'bone and posts (solid)' }); }
/** A step of the climb inside the head: a block of rock from `f0` back to the neck, its faces upright, its floor paler than they are so that he finds it in the dark. */
function step(k, F, f0, y0, y1, w, face, floor, f1) {
  const X = f => w * Math.sqrt(1 - (f / 12.6) ** 2), half = f1 ? [f0, f1].map(f => [X(f), f]) : [...[0, 1, 2].map(i => mix(f0, 9.5, i / 2)).map(f => [X(f), f]), [X(9.5), 12.7]], out = [...half, ...half.map(([x, f]) => [-x, f]).reverse()], o = F([0, 0, 0]).map(r3), v = [], ix = [], cs = [], dot = (p, c) => { v.push(...F(p).map((q, i) => r3(q - o[i]))); cs.push(...tinted(c, []).map(r3)); return v.length / 3 - 1; };
  out.forEach(([x, f], i) => { const [p, g] = out[(i + 1) % out.length], a = [dot([x, y0, f], face), dot([p, y0, g], face), dot([x, y1, f], face), dot([p, y1, g], face)]; ix.push(a[0], a[1], a[2], a[1], a[3], a[2]); });
  const c = dot([0, y1, (f0 + (f1 ?? 12.7)) / 2], floor), r = out.map(([x, f]) => dot([x, y1, f], floor)); r.forEach((q, i) => ix.push(c, q, r[(i + 1) % r.length]));
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, color: '#ffffff', tex: 'solid', doubleSided: true, solidSides: true, edgeGrinding: false, nm: 'rock in the throat' });
}
/** A pirates' stage: a few boards from `s0` to `s1`, and under them a box, so that his hands find every edge (a net does not let him off onto a moving part). */
function stage(k, s0, s1, u, y, w) {
  const s = (s0 + s1) / 2, d = s1 - s0, yaw = k.yaw(s), e = yaw * Math.PI / 180, { vertices: v, indices, colors } = k.planked(w, d), turned = v.map((q, i) => i % 3 === 1 ? q : r3(i % 3 ? Math.cos(e) * q - Math.sin(e) * v[i - 2] : Math.cos(e) * q + Math.sin(e) * v[i + 2]));
  k.add({ t: 'mesh', p: k.p(s, u, y - .25), vertices: turned, indices, colors, tex: 'solid', color: COLOR.board, flatShading: true, solid: false, edgeGrinding: false, nm: 'pirates\' stage' }); k.add({ t: 'platform', p: k.p(s, u, y - .28), s: [w, .52, d].map(r3), yaw, invisible: true, edgeGrinding: false, nm: 'stage (solid)' });
}
let lifts;
/** The pirates' sail, stretched right across a hollow from [s0, s1] at height `y` and `w` wide: red and white like every cloth here that throws him. */
function sail(k, s0, s1, y, w, up) {
  const s = (s0 + s1) / 2, d = s1 - s0, n = Math.round(w / 2.2), v = [], ix = [], o = k.p(s, 0, y + .23); k.bounce(s, 0, y, { w, d, up, color: C.red, nm: 'sail across the throat' });
  for (let i = 0; i < n; i++) { const e = v.length / 3; for (const q of [s0, s1]) for (const x of [.25, .75]) { const p = k.p(q, ((i + x) / n - .5) * w, y + .23); v.push(r3(p[0] - o[0]), 0, r3(p[2] - o[2])); } ix.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); }
  k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: C.white, doubleSided: true, solid: false, castShadow: false, edgeGrinding: false, nm: 'stripes' });
}

export default { id: 'skull', name: 'Skull Rock', spine: [[62, 72], [114, 0], [30, -40]], land: [36, 17], parts(k, a, b) {
  const m = v => a + v, hard = [], post = (s, u, y0, y1, r = .26) => { const at = i => k.p(m(s) + Math.sin(i / 6 * TAU) * r, u + Math.cos(i / 6 * TAU) * r, 0); for (let i = 0; i < 6; i++) hard.push([at(i), at(i + 1), y0, y1]); }, box = (s0, s1, u0, u1, y0, y1, more) => k.add({ t: 'platform', p: k.p(m((s0 + s1) / 2), (u0 + u1) / 2, (y0 + y1) / 2), s: [u1 - u0, y1 - y0, s1 - s0].map(r3), yaw: k.yaw(m((s0 + s1) / 2)), tex: 'solid', edgeGrinding: false, ...more });
  // ---- the white sand: up a dune, and from its brow, the whole skull before him, down to the beach over two pools and the tide
  const wet = (s, u, y) => [[CUT, .8 * smooth((.5 - y) / .7)], [PALE, smooth((-.45 - y) / .5)]], way = line(WAY.map(([d, y]) => [m(d), y])), sand = (s, u) => way(s) + Math.sin(s * .13 + u * .2) * .07 * smooth((Math.abs(u) - 3) / 3) + smooth((-u - 7) / 9) * 1.6 - smooth((u - 11.5) / 10) * (way(s) + 3);
  const shut = [0, -1.9, 1.9]; // (beside the way the brinks of a pool come together: it has a shore all round)
  for (const [s0, s1, e0, e1] of [[-18, 16.4, 0, 2], [20, 26.4, 1, 2], [30, 38.3, 1, 0], [43.6, 67, 0, 0]]) terrace(k, m(s0), m(s1), -22, 22, sand, { tint: wet, deep: 5, step: 1.7, cuts: 22, rag: .4, brink: (u, q) => shut[q ? e1 : e0] * smooth((Math.abs(u) - 7.4) / 3.4) });
  for (const [s0, s1, y] of [[16.4, 20, 5.4], [26.4, 30, 3.1]]) pond(k, m(s0 - .3), m(s1 + .3), -11.6, 11.6, y, { deep: 2 });
  for (const s of [38.3, 43.6, 67]) foam(k, [-13, -9, -5, -1, 3, 7, 11, 13.5].map(u => [m(s) + (s === 43.6 ? -.15 : .15), u])); foam(k, Array.from({ length: 12 }, (_, i) => [m(mix(44, 66.6, i / 11)), 15.4 + Math.sin(i * 1.7) * .4]));
  treads(k, m(2.2), m(13), sand); k.pennants(m(38), 1.1, { w: 8 }); shallows(k, m(-16), m(170), -36, 44);
  // teeth in the sea instead of a horizon, stakes that lead him round the bend, a few palms on the dune
  { const G = frame(k, m(2), 0, -4); [[-20, 66, 30, 17], [0, 76, 36, 20], [18, 62, 25, 15], [34, 80, 33, 21], [53, 66, 24, 18]].forEach(([x, f, h, w], i) => put(k, i % 2 ? 'desertvista82' : 'coastspire', G([x, 0, f]), [w, h, w * .9], i * 70, i % 2 ? C.chalk2 : C.chalk, 'white tooth')); } for (const [s, u, w, h, kind, turn, color] of [[131, 28.5, 18, 26, 'desertvista82', 100, C.chalk], [114, 48, 17, 27, 'coastspire', 40, C.chalk2]]) k.model(kind, m(s), u, -4, [w, h, w * .95], { turn, color, nm: 'white tooth' }); // (the last two close the view to the bank he has yet to ride along)
  for (const [s, u, y, h, q] of [[3.4, 7.4, 2.1, 5, -.6], [15, 8.5, 6.6, 5.4, .7], [34.4, 8.5, 1.9, 5, .8], [65.8, 6.8, 1.1, 5, .7], [110.2, 6.2, 7.6, 4.8, .6]]) { stake(k, m(s), u, y, h, q); post(s, u, y - 1, y + h); }
  k.model('desertvista78', m(156), -64, -5, [50, 36, 40], { turn: 40, color: COLOR.rock, nm: 'headland' }); // (closes the land side of the head)
  leanpalm(k, m(3), -11.4, 3.6, { ds: 2, du: 3, h: 8.6, crown: 1.2 }); leanpalm(k, m(47), 12, 1.2, { ds: 2, du: 4, h: 8.4, crown: 1.2 }); leanpalm(k, m(63), 11.4, .8, { ds: 3, du: 3.6, h: 8, crown: 1.15 });
  for (const [s, u, w, h, d] of [[24, 17.6, 6, 4, 6], [49, 18, 8, 5.6, 7], [150, 20.6, 13, 10, 9], [149, -21, 14, 12, 10]]) { k.boulder(m(s), u, -.8, [w, h, d], { color: s > 99 ? C.chalk2 : C.chalk, solid: false }); if (s < 99) post(s, u, -4, h - 1.6, w * .34); } post(47, 12, 0, 9, .6); post(63, 11.4, 0, 9, .6);
  // ---- its lost teeth: they lie in the lagoon before it, one to the right, one to the left, each higher. Whoever falls in swims on and walks out where the foot of the dune runs down into the water
  for (const [s, u, y] of [[72.8, 1.5, 2.3], [81, -2.5, 3.9], [89.2, 2.5, 5.5]]) molar(k, m(s), u, y, 4, 4.8); // (between the second and the third the middle is free: whoever never steers falls once and comes straight out)
  const crest = (s, u) => 7.7 - .7 * (1 - smooth((s - m(94.9)) / 5)) + smooth((-u - 6) / 9) * 1.6 - .66 * (Math.max(0, u - 6) - 1.4 * (1 - Math.exp(-Math.max(0, u - 6) / 1.4))); // (no steeper than he can walk, down into the sea)
  terrace(k, m(94.9), m(113), -22, 24, crest, { tint: (s, u, y) => [...wet(s, u, y), ['#fbf8ee', .8 * smooth((3 - Math.abs(s - m(96))) / 2) * smooth((y - 6.4) / .5)]], deep: 10.4, ends: '#cdb98d', nm: 'crest of the dune' });
  const foot = line([[m(82), -2.6], [m(86.4), -.4], [m(94.9), .95]]); terrace(k, m(82), m(94.9), -22, 13, (s, u) => foot(s) + smooth((-u - 7) / 9) * 1.6 - 1.1 * Math.max(0, u - 5.4), { color: '#cfbd94', side: '#c4b187', tint: (s, u, y) => [[PALE, smooth((-.45 - y) / .5)]], deep: 7, rag: 0, step: 1.6, cuts: 14, nm: 'foot of the dune' }); // (out of the water one in two, for swimmers; then nearly flat: on anything steeper whoever comes on his board rolls back into the sea)
  k.net(m(94.9), -.4, 7, 6.2, 5.4); // (for whoever fell in: he runs into it and climbs, on foot or on his board)
  bank(k, m(-16), m(112), -1, { u0: s => 11 - smooth((s - m(62)) / 12) * 2, u1: 34, h: [[m(-16), 4.4], [m(1), 6], [m(13), 10.5], [m(24), 9.6], [m(40), 7], [m(66), 7.4], [m(84), 9], [m(100), 10.8]], y: [[m(58), 1.7], [m(70), -1.6], [m(92), -1.6], [m(100), 1.7]], color: SAND, rough: .16 });
  const deck = (s0, s1, y, more) => W(k, m(s0), m(s1), y, { w: 5.6, base: -2.6, ...more });
  // ---- the red planks are its tongue
  const red = { color: RED, w: 6, ends: [1, 0] }; deck(116, 122.4, [[m(116), 5.9], [m(122.4), 4.7]], red); deck(126, 132.5, 2.8, red); k.pennants(m(132.2), 2.8, { w: 6.2, color: C.red }); deck(138.65, 152, 2.6, { ...red, w: 6.6 }); // (red flags: press again in the air. A single full jump still hangs on the far edge)
  // ---- the far shore on the left: a low cliff, so that the land does not run out into the water like a ramp
  terrace(k, m(98), m(204), -52, s => -34.4 - Math.sin(s * .52) * .8 - Math.sin(s * .19 + 1) * 1.7, (s, u) => mix(-1.8, 5.4 + Math.sin(s * .11) * .9 + (-34 - u) * .2, smooth((s - m(99)) / 20)), { color: TURF, side: COLOR.rock, foot: COLOR.rock2, deep: 9, rag: .4, step: 2.2, cuts: 4, sand: false, nm: 'far shore' });
  // ---- the skull
  const F = frame(k, m(152), 0, 0), face = skull(k, F);
  for (const q of [-1, 1]) { tube(k, [[12.8, 8.6, -5], [12.6, 3, -6], [11.7, -.9, -8.8], [9.2, -2.9, -13.6], [4.7, -3.3, -17.6], [-.2, -3.4, -19.2]].map(([x, y, f]) => F([q * x, y, f])), t => 2.9 - .9 * t, { sides: 10, color: C.chalk, nm: 'jaw' }); for (let i = 0; i < (q < 0 ? 2 : 4); i++) lump(k, F, [q * (1.2 + i * 2.3), 10.5 + i * .1, -14.1 + i * i * .3], [2.2, 3, 1.9], { color: TOOTH, pow: .55, n: 10, m: 7, rough: .02, nm: 'tooth' }); } // (two are missing on the left, where the pirates' stage is: they lie in the water, and he hops on them)
  for (const q of [-1, 1]) lump(k, F, [q * 10.8, 5.3, 12.4], [7.2, 26, 6.8], { color: C.chalk, pow: .5, n: 12, m: 8, rough: .03, nm: 'nape' }); // (closes the head against the crown, for whoever looks from the side)
  // ---- the throat: two lifts on one rope and a net between them; behind the first rim the pirates have stretched a sail right across the hollow, it throws whoever runs on (on foot or on his board) up to the second; and there a net hangs down out of the daylight
  step(k, F, 3.4, -4, 6.4, 11.8, '#54443f', '#c9baa0', 5); step(k, F, 5, -4, 4.4, 11.4, '#54443f', '#54443f'); sail(k, m(157.05), m(159.95), 5.4, 18.2, 10.6); step(k, F, 8, 4.3, 13.4, 13.2, '#75625a', '#d9ccb4'); for (const q of [-1, 1]) loft(k, [13.2, 18.4].map(y => [[5.7, 10.2], [10, 10.2], [10, 13], [5.7, 13]].map(([x, f]) => F([x * q, y, f]))), { color: '#a5947f', flat: true, nm: 'neck' }); // (only seen: the top of a solid block would be a lip for his hands, and a way behind the fence)
  box(151.9, 155.5, -2.1, 2.1, -4, 2.58, { color: '#8a7768', nm: 'rock in the pool' }); k.net(m(155.4), 0, 6.4, 4.7, 4); k.net(m(164.8), 0, 18.6, 4.9, 5);
  lifts = [-1, 1].map(q => k.raft(m(153.7), q * 3.68, 4.25, { way: 'up', w: 3, d: 3, amp: 1.9, speed: 1.6, phase: q > 0 ? 0 : Math.PI, nm: 'lift' }).p);
  for (const [y0, f, n] of [[6, 8.05, 8], [13.75, 12.55, 6]]) for (let i = 0; i < n; i++) for (const [dy, w, h, d] of [[0, .92, .86, .56], [.12, 1.84, .32, .4]]) lump(k, F, [0, y0 + i * .9 + dy, f], [w, h, d], { color: '#c9bca4', pow: .7, n: 8, m: 4, rough: .02, nm: 'backbone' }); // (in the wall, behind the sail and the net)
  k.beams([-5.3, -2.14, 2.14, 5.3].flatMap(u => [[F([u, .2, 3.2]), F([u, 7, 3.2]), .06], [F([u, 5.8, 3.6]), F([u, 7.5, 3.6]), .16]]), { nm: 'lift ropes' });
  // ---- the way to the eye: two fallen teeth, a net, the pirates' stages, and on through the eye on boards wedged in the bone
  for (const [s, u, y, w] of [[129.6, -6.3, 2.2, 2.8], [133.4, -9.9, 2.4, 2.8]]) { tooth(k, m(s), u, y, w, w, 5); box(s - w * .42, s + w * .42, u - w * .42, u + w * .42, -3, y - .02, { invisible: true, nm: 'tooth (solid)' }); }
  for (const [s, u, y] of [[136.2, 7.6, 1.5], [138, 10.2, 2]]) { tooth(k, m(s), u, y, 2.2, 2.1, 4); box(s - .9, s + .9, u - .95, u + .95, -3, y - .02, { invisible: true, nm: 'tooth (solid)' }); }
  k.net(m(137.5), -11.2, 8, 7.2, 3.4); stage(k, m(137.5), m(140.4), -11.35, 8, 3.5); stage(k, m(136.5), m(139.3), -6.8, 10.3, 3); stage(k, m(136.1), m(138.9), -11.7, 12.6, 3); stage(k, m(137.4), m(144), -7.2, 14.9, 4.2);
  k.add({ t: 'crystal', p: k.p(m(139.9), -7.2, 14.9) }); stage(k, m(146.8), m(150.2), -6.8, 14.5, 3); stage(k, m(153), m(156.4), -5.4, 14, 3);
  k.beams([[147.4, -13.5, -5.6, 14.2], [149.6, -13.6, -5.6, 14.2], [153.6, -13.6, -4.2, 13.7], [155.8, -13.3, -4.2, 13.7]].map(([s, u0, u1, y]) => [k.p(m(s), u0, y + .5), k.p(m(s), u1, y - .1), .22]), { nm: 'beams in the bone' });
  k.beams([[-12.4, 8, 137.7, 145], [-10, 8, 137.7, 144], [-7.8, 10.3, 136.7, 140.6], [-5.8, 10.3, 136.7, 140.6], [-12.7, 12.6, 136.3, 142], [-10.7, 12.6, 136.3, 141.6]].map(([u, y, s0, s1]) => [k.p(m(s0), u, y - .62), k.p(m(s1), u, y - .62), .2]), { nm: 'beams in the bone' });
  // ---- the crown: he stands on the giant's head. Bare bone with its seams and two dents, narrow, open sea on both sides and in the two cracks: the last thing that can cost him a life. Behind the second, longer one there is grass
  const bare = s => 1 - smooth((s - m(192.2)) / 2.4), DENT = [[170.8, 3.5, 1.3], [182.2, -3.3, 1.5]], dent = (s, u) => Math.max(...DENT.map(([d, x, r]) => 1 - smooth(Math.hypot(s - m(d), u - x) / r)));
  const crown = (s, u) => 18.6 - bare(s) * (.016 * u * u + .34 * dent(s, u)) + (1 - bare(s)) * Math.sin(s * .3 + u * .4) * .06 * smooth((Math.abs(u) - 3) / 3) - smooth((Math.abs(u) - 9.4) / 3.6) * 2.6 - (s > m(188) ? .8 * clamp((m(198) - s) / 7.5, 0, 1) : 0); // (beyond the last crack the bone begins .8 m lower: who jumps late still lands on it, above all on his board, on which he has no hands to hang by)
  const path = (s, u, y) => [['#efe4c4', .95 * smooth((4.6 + Math.sin(s * .5) * .7 - Math.abs(u)) / 1.4)], [CUT, smooth((18.3 - y) / .8)], [C.chalk, bare(s)], ['#b3a58c', bare(s) * (.75 * dent(s, u) + .35 * smooth((Math.abs(u) - 4.4) / 2))]];
  const edge = (q, ...at) => at.map(([s, w]) => [m(s), w * q]), rim = q => edge(q, [164.5, 9], [167.4, 6.6], [170.6, 5.8], [174.6, 6.2], [185, 6.4], [190.5, 7.4], [197, 13]);
  for (const [s0, s1] of [[164.5, 174.6], [177.8, 185.9], [190.5, 212]]) terrace(k, m(s0), m(s1), rim(-1), rim(1), crown, { color: TURF, side: C.chalk, foot: C.chalk2, ends: s0 < 170 ? '#b9a98f' : '#66523f', tint: path, deep: 22, rag: .6, step: s0 < 190 ? 1 : 2.4, sand: false, nm: 'crown of the head' });
  seams(k, (s, u) => crown(s, u), [[[165.6, .2], [174.2, -.3]], [[169.6, -5.6], [168.2, .1], [169.8, 5.6]], [[178.2, .3], [184.6, 0]], [[180.4, -6], [181.6, .2], [180.2, 6]]].map(l => l.map(([s, u]) => [m(s), u])));
  k.pennants(m(185.6), 18.45, { w: 8 }); k.surf(m(166), m(194), -30, 30); reef(k, m(174), m(188), 13, 22, { n: 1, h: 5, w: 7, color: BLACK }); reef(k, m(172), m(192), -26, -14, { n: 2, h: 5, w: 6, color: BLACK });
  for (const q of [-1, 1]) { tube(k, [0, .25, .5, .75, 1].map(t => F([mix(-24.6, 24.6, t) * q, mix(-3, 31, t), 18.6 + q * .9])), t => 1.15 + 1.1 * (2 * t - 1) ** 2, { sides: 8, color: C.chalk, nm: 'crossed bone' }); for (const [x, y] of [[24.2, 33], [26.6, 29.8]]) lump(k, F, [x * q, y, 18.6 + q * .9], [5.2, 5, 4.6], { color: C.chalk, n: 10, m: 7, nm: 'crossed bone' }); }
  post(203.6, -6.2, 18, 21, 1.5); post(206.6, -7.9, 18, 24, .25);
  k.model('crowntreasurehoard', m(203.6), -6.2, 18.5, [5.2, 3.6, 3.8], { turn: 160, color: '#e3ab3c', nm: 'the pirates\' heap' });
  { const T = frame(k, m(206.6), -7.9, 18); k.beams([[T([0, 0, 0]), T([-.5, 11, 0]), .2]], { nm: 'flag pole' }); sheet(k, Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => T([-.5 + i * (i > 3 ? 1.04 + .2 * (j % 2) : 1), 10.7 - j * .72 - i * .14, Math.sin(i * 1.3 + j * .5) * .4]))), { color: BLACK, nm: 'black flag' }); }
  for (const [s, u, ds, du, h] of [[196.4, 10.4, 1, 2.6, 7.6], [197.6, -9.8, 1, 2.6, 8], [207.6, 9.2, 2, -2.4, 7.4]]) leanpalm(k, m(s), u, 18.2, { ds, du, h, crown: 1.1 });
  // ---- what there is to break, to dodge and to pick up
  for (const [s, u, y, kind] of [[58.4, -6, 1.7], [58.4, -5.04, 1.7], [58.4, -5.52, 2.66], [58.4, -3, 1.7, 'tnt'], [107.6, 4.4, 7.7], [107.6, 5.36, 7.7], [108.56, 4.88, 7.7], [156.2, -6, 6.4], [156.2, -6.96, 6.4], [161.6, 4.6, 13.4], [199.6, -4.4, 18.6], [199.6, -5.36, 18.6], [199.6, -4.88, 19.56], [205.6, -3.4, 18.6], [206.6, -3.4, 18.6], [202, -3.5, 18.6, 'tnt']]) k.crate(m(s), u, y, kind);
  k.enemy('grunt', m(51.4), 0, 1.6, { range: 3, speed: 1.6 }); k.enemy('grunt', m(198.8), 0, 18.6, { range: 3, speed: 1.8 });
  for (const [s, u, y] of [[129.6, -6.3, 2.2], [133.4, -9.9, 2.4], [136.4, -11.2, 3.6], [137.9, -6.8, 10.3], [137.5, -11.7, 12.6], [142.8, -7.2, 14.9], [148.5, -6.8, 14.5], [154.7, -5.4, 14]]) k.fruit(m(s), u, y);
  // ---- water, edges, places to begin again
  k.swim(m(-16), m(111.6), -13, 27); k.swim(m(111.6), m(155.4), -20, 27); k.fence(m(-17), m(142), 1, { u: s => 7.6 + 1.2 * smooth((s - m(2)) / 9) + 8.6 * smooth((s - m(39)) / 9) + 5 * smooth((s - m(70)) / 20) - 7.8 * smooth((s - m(113)) / 11), y: -4 }); k.fence(m(-17), m(113), -1, { u: s => 7.6 + 2.6 * smooth((s - m(2)) / 9), y: -4 }); k.fence(m(113), m(142), -1, { u: s => 19.6 - 5 * smooth((s - m(131)) / 8), y: -4 }); for (const q of [-1, 1]) k.fence(m(160.4), b + 8, q, { u: s => 4.6 + .6 * smooth((s - m(166)) / 3) + 3.6 * smooth((s - m(192)) / 4), y: 17 }); // (no wider than the neck, and than the hole in the bone)
  const cheek = [-13.9, -12.4, -9.8, -7.2, -4.6, -2.4, 2.4, 7.4, 12.4, 13.9].map(x => [x, Math.min(face(x * .97, 12), face(x * .97, 14))]); // (across the face over the mouth, and higher up beside the eye he goes in by)
  const bone = [...cheek.slice(1).map((q, i) => [cheek[i], q, 9.4, i === 2 || i === 3 ? 13.8 : 27]), [[-9.4, -13.6], [-9.4, -11.4], 14, 24], [[-5, -13.6], [-5, -11.4], 14, 24]];
  [[-4.2, -13.5], [-4.2, -14.8], [-1.2, -15.1], [1.2, -15.1], [4.6, -14.8], [4.6, -13.4]].forEach((z, i, at) => { if (i) bone.push([at[i - 1], z, 9.1, 11.9]); }); // round the front teeth (nowhere so narrow that he could wedge)
  for (const q of [-1, 1]) { // (each line runs on without a hole, so that nobody comes to be between the bone and the dark; and a wall is flush with a lip he can hang from or 1.2 m away: nearer, and letting go would push him through it)
    const run = (y0, y1, ...at) => at.slice(1).forEach((z, i) => bone.push([[at[i][0] * q, at[i][1]], [z[0] * q, z[1]], y0, y1]));
    run(-4, 1.8, [14.8, -14.5], [8.6, -14.5], [8.7, -8.4]); run(-4, 27, [14.8, -11.6], [9.6, -11.6]); run(-4, 14, [9.6, -11.6], [8.7, -8.4], [9.6, -6.4]); // from the fence round the jaw into the mouth
    run(13.9, 27, [9.6, -11.6], [9.6, -6.4]); run(-4, 27, [9.6, -6.4], [9.4, 3.4]); run(4.2, 27, [9.4, 3.2], [7.8, 8.2]); run(13.3, 27, [7.6, 7.2], [7.6, 8.7], [5.7, 10.2], [5.7, 12.9]); // the throat, its first ledge and its second
  }
  stops(k, [...bone.map(([p, q, y0, y1]) => [F([p[0], 0, p[1]]), F([q[0], 0, q[1]]), y0, y1]), ...hard]);
  k.checkpoint(m(-1.6), -2.2, 1.6, 'The white sand'); k.checkpoint(m(105), -2.2, 7.7, 'The tongue'); k.checkpoint(m(169), 2.2, 18.5, 'The crown'); // (this one on the right of the way)
}, route(k, a, b) {
  const m = v => a + v; for (const [s, y] of [[-6, 1.7], ...WAY, [95.1, 7], [100, 7.7], [113, 7.7], [152.2, 2.6], [155.6, 6.4], [156.8, 6.4], [160.2, 13.4], [164.3, 13.4], [164.8, 18.6], [185.9, 18.6], [190.5, 17.8], [198, 18.6]]) k.y(m(s), y);
  for (const [s, to, y, u = 0, u1 = 0, more = {}] of [[16.4, 20.9, 5.3], [26.4, 30.9, 2.95, 0, 0, { fruit: false }], [38.3, 44.8, 1.2, 0, 0, { double: false }], [67, 71.5, 2.3, .4, 1.5], [75.2, 79.7, 3.9, .3, -1.8], [83.4, 88, 5.5, -1.3, 1.6], [91.6, 96, 7.1, 1.8, .9, { fruit: false }], [113, 117.4, 5.7], [122.4, 127, 2.8, 0, 0, { fruit: false }], [132.5, 140.2, 2.6, 0, 0, { double: true }]]) { k.run(m(s - .4), u); k.hop(m(s), m(to), y, { u, u1, ...more }); }
  const lift = q => ({ do: 'recipe', nm: 'the lift', s: m(152), to: m(156.2), u1: q * 2.8, y: 6.4, steps: [{ do: 'hoist', u: q * 3.5, ahead: 1.7, lift: lifts[q > 0 ? 1 : 0], to: 4.1, u1: q * 2.8, y: 6.4 }] }), thrown = { do: 'springs', s: m(157), pads: [[m(158.5), 0]], to: m(162), u1: 0, y: 13.4, jump: false };
  k.run(m(149), 2); k.do(lift(1)); k.do(thrown); k.climb(m(164.5), 0, 18.6); for (const [s, to, more] of [[174.6, 178.9, { fruit: false }], [185.9, 192, { double: false }]]) { k.run(m(s - .4)); k.hop(m(s), m(to), s > 180 ? 18.1 : 18.6, more); } k.run(b + 4.6);
  const side = (s, u, u1, y) => ({ do: 'sidehop', s, back: 0, u, u1, y }), on = [{ do: 'walkto', s: 0, u: -1.6 }, side(.1, -3, -6.3, 2.2), { do: 'boards', s: 1.4, u: -6.3, spots: [], to: 4.2, u1: -9.9, y: 2.4 }], up = [{ do: 'grab', s: 8.1, u: -11.2 }, { do: 'up', s: 8.1, u: -11.2, y: 8 }, side(8.9, -9.6, -6.9, 10.3), side(8.3, -8.3, -11.5, 12.6), side(9, -10.4, -7.6, 14.9)], out = [{ do: 'walkto', s: 13, u: -7.2 }, { do: 'boards', s: 14.6, u: -7.2, spots: [[19, -6.8, 14.5, 3.4], [25.2, -5.4, 14, 3.4]], to: 31.8, u1: -3.6, y: 13.4 }], way = (nm, steps, to, u1, y) => ({ do: 'recipe', nm, s: m(129.4), to: m(to), u1, y, steps });
  k.side('Slipped off the stages', [m(137), -8.4, -.4], [{ do: 'out', s: m(133.4), u: -9.9, y: 2.4 }, way('Slipped off the stages', [...up, ...out], 161.2, -3.6, 13.4)]);
  k.side('Slipped off the boards in the dome', [m(151.6), -6.4, -.4], [{ do: 'out', s: m(154), u: 0, y: 2.58 }, { do: 'up', s: m(155.4), u: 0, y: 6.4 }, thrown, { do: 'up', s: m(164.5), u: 0, y: 18.6 }]);
  k.side('The net between the lifts', [m(146), 0, 2.6], [{ do: 'recipe', nm: 'The net between the lifts', s: m(155.4), to: m(156.4), u1: 0, y: 6.4, steps: [{ do: 'grab', u: 0 }, { do: 'up', u: 0, y: 6.4 }] }]);
  k.side('Through the lit eye', [m(127), -1, 2.8], [way('Through the lit eye', [...on, ...up, ...out], 161.2, -3.6, 13.4), { do: 'up', s: m(164.5), u: 0, y: 18.6 }]);
} };
