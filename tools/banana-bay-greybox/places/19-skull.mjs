// Skull Rock: he runs in through the mouth of a giant's skull and comes out on its crown.
// The beat: rest, the skull swings into view · S S LONG over the tide's channels · crab, crates, TNT · S S S up the dune · rest · S S LONG down its red tongue · lift · S S S up its backbone · ladder, out into the light · S S · crab, the pirates' heap.
// The other way: two fallen teeth · net · S S S up the pirates' stages · in through the lit eye, where the crystal is · S S on boards wedged in the bone · the same ladder.
import { COLOR, SEA, curve, mix, smooth, clamp, rand, r3 } from '../coast.mjs';
import { C, TAU, frame, tube, lump, sheet, put, leanpalm, bank, disc, loft } from '../shapes.mjs';
import { W, beam } from '../sea.mjs';

const SAND = '#f4efdf', CUT = '#dccfae', RED = '#d8604f', TOOTH = '#fbf6e8', BONE = '#d9ccb4', DARK = '#4d3d3b', TURF = '#a5bd72', BLACK = '#33323a', PALE = '#eafadf';
const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
/** A colour with others laid over it: [colour, how much of it]. */
const tinted = (base, over) => over.reduce((c, [h, t]) => { const q = rgb(h), f = clamp(t, 0, 1); return c.map((v, i) => v + (q[i] - v) * f); }, rgb(base));
/** Knots [[t, value], …] as one smooth line. */
const bow = v => t => {
  let i = 1; while (i < v.length - 1 && t > v[i][0]) i++;
  const [a, p] = v[i - 1], [b, q] = v[i], h = b - a, x = clamp((t - a) / h, 0, 1), slope = j => { const l = v[Math.max(0, j - 1)], r = v[Math.min(v.length - 1, j + 1)]; return (r[1] - l[1]) / (r[0] - l[0]) * h; }, A = slope(i - 1), B = slope(i);
  return p + x * A + x * x * (3 * (q - p) - 2 * A - B) + x ** 3 * (A + B - 2 * (q - p));
};

/** Ground that breaks off in a face at both ends: its top, `y(s, u)` high, from line `l` to line `r`, and an upright face `deep` metres down all round, which stops him and gives his hands a lip where he sees it. The brinks are straight where he runs and ragged beside it. One part. */
function terrace(k, s0, s1, l, r, y, { color = SAND, side = CUT, foot = side, deep = 3, tint = () => [], rag = .9, step = 2.6, cuts = 18, sand = true, ends = side, nm = 'white sand' } = {}) {
  const own = k.seed++, L = curve(l), R = curve(r), n = Math.max(2, Math.ceil((s1 - s0) / step)), o = k.p((s0 + s1) / 2, 0, 0), v = [], ix = [], cs = [];
  const wave = (u, q) => (Math.sin(u * .5 + own + q * 2) * .7 + Math.sin(u * 1.3 + own * 1.7 + q) * .3) * rag * smooth((Math.abs(u) - 5) / 4);
  const dot = (s, u, h, c) => { const p = k.p(s, u, h); v.push(r3(p[0] - o[0]), p[1], r3(p[2] - o[2])); cs.push(...c.map(r3)); return v.length / 3 - 1; };
  const at = (i, j) => { const e = mix(s0, s1, i / n), u = mix(L(e), R(e), j / cuts), s = mix(s0 + wave(u, 0), s1 + wave(u, 1), i / n); return [s, u, y(s, u)]; };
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
/** The pirates' warning: a crooked stake with a cross-piece, a skull and a black rag. */
function stake(k, s, u, y, h, lean) {
  const A = k.p(s, u, y - .6), B = k.p(s + lean * .6, u + lean, y + h), F = frame(k, s + lean * .6, u + lean, y + h); k.beams([[A, B, .17], [F([-.95, -.75, 0]), F([.95, -.5, 0]), .11]], { nm: 'stake' }); lump(k, F, [0, .4, 0], [.86, .96, .9], { color: TOOTH, n: 10, m: 7, rough: 0, nm: 'skull on a stake' }); for (const q of [-1, 1]) lump(k, F, [q * .19, .43, -.38], [.27, .3, .2], { color: BLACK, n: 6, m: 4, rough: 0, nm: 'eye of a skull' });
  sheet(k, Array.from({ length: 4 }, (_, i) => Array.from({ length: 4 }, (_, j) => F([(j / 3 - .5) * 1.8, -.68 - i * .8 * (1 - .22 * (j % 2)), Math.sin(i + j) * .16]))), { color: BLACK, nm: 'black rag' });
}
/** A tooth with a flat crown at `y`, `w` across and `d` along, its root `deep` metres down. */
const tooth = (k, s, u, y, w, d, deep = 4) => { const F = frame(k, s, u, y), ring = (q, h) => Array.from({ length: 12 }, (_, i) => { const e = (i + .5) / 12 * TAU, sq = v => Math.sign(v) * Math.abs(v) ** .5; return F([sq(Math.cos(e)) * w / 2 * q, h, sq(Math.sin(e)) * d / 2 * q]); }); loft(k, [ring(.6, -deep), ring(.94, -deep * .4), ring(1.04, -.7), ring(1.02, -.24), ring(.9, 0)], { color: TOOTH, nm: 'tooth' }); };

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
/** What stops him where the eye sees something solid: upright walls [a, b, from, to] between places [x, …, z] in the world and two heights. One unseen part. */
function stops(k, list) { const o = [r3(list[0][0][0]), 0, r3(list[0][0].at(-1))], v = [], ix = []; for (const [a, b, y0, y1] of list) { const n = v.length / 3; for (const [q, y] of [[a, y0], [b, y0], [b, y1], [a, y1]]) v.push(r3(q[0] - o[0]), r3(y), r3(q.at(-1) - o[2])); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); } return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: C.chalk, doubleSided: true, invisible: true, solidSides: true, edgeGrinding: false, nm: 'bone and posts (solid)' }); }
/** A step of the climb inside the head: a block of rock from `f0` back to the neck, its faces upright, its floor paler than they are so that he finds it in the dark. */
function step(k, F, f0, y0, y1, w, face, floor) {
  const X = f => w * Math.sqrt(1 - (f / 12.6) ** 2), half = [...[0, 1, 2].map(i => mix(f0, 9.5, i / 2)).map(f => [X(f), f]), [X(9.5), 12.7]], out = [...half, ...half.map(([x, f]) => [-x, f]).reverse()], o = F([0, 0, 0]).map(r3), v = [], ix = [], cs = [], dot = (p, c) => { v.push(...F(p).map((q, i) => r3(q - o[i]))); cs.push(...tinted(c, []).map(r3)); return v.length / 3 - 1; };
  out.forEach(([x, f], i) => { const [p, g] = out[(i + 1) % out.length], a = [dot([x, y0, f], face), dot([p, y0, g], face), dot([x, y1, f], face), dot([p, y1, g], face)]; ix.push(a[0], a[1], a[2], a[1], a[3], a[2]); });
  const c = dot([0, y1, (f0 + 12.7) / 2], floor), r = out.map(([x, f]) => dot([x, y1, f], floor)); r.forEach((q, i) => ix.push(c, q, r[(i + 1) % r.length]));
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, color: '#ffffff', tex: 'solid', doubleSided: true, solidSides: true, edgeGrinding: false, nm: 'rock in the throat' });
}
/** A pirates' stage: a few boards from `s0` to `s1`, and under them a box, so that his hands find every edge (a net does not let him off onto a moving part). */
function stage(k, s0, s1, u, y, w) {
  const s = (s0 + s1) / 2, d = s1 - s0, yaw = k.yaw(s), e = yaw * Math.PI / 180, { vertices: v, indices, colors } = k.planked(w, d), turned = v.map((q, i) => i % 3 === 1 ? q : r3(i % 3 ? Math.cos(e) * q - Math.sin(e) * v[i - 2] : Math.cos(e) * q + Math.sin(e) * v[i + 2]));
  k.add({ t: 'mesh', p: k.p(s, u, y - .25), vertices: turned, indices, colors, tex: 'solid', color: COLOR.board, flatShading: true, solid: false, edgeGrinding: false, nm: 'pirates\' stage' }); k.add({ t: 'platform', p: k.p(s, u, y - .28), s: [w, .52, d].map(r3), yaw, invisible: true, edgeGrinding: false, nm: 'stage (solid)' });
}
let lifts;
/** A vertebra he hops on: what he sees is bone with two blunt wings, what holds him is a box. */
function vertebra(k, s0, s1, u, y, w) {
  const F = frame(k, (s0 + s1) / 2, u, y), d = s1 - s0, ring = (q, h, e = 0) => Array.from({ length: 14 }, (_, i) => { const t = (i + .5) / 14 * TAU, sq = v => Math.sign(v) * Math.abs(v) ** .55; return F([sq(Math.cos(t)) * w / 2 * q, h + e * Math.abs(Math.cos(t)) ** 3, sq(Math.sin(t)) * d / 2 * (q > 1 ? 1 : q)]); });
  loft(k, [ring(.5, -1.5), ring(.72, -1), ring(1.02, -.62, -.1), ring(1.04, -.2), ring(.96, 0)], { color: BONE, nm: 'vertebra' }); k.add({ t: 'platform', p: k.p((s0 + s1) / 2, u, y - .47), s: [w, .9, d].map(r3), yaw: k.yaw((s0 + s1) / 2), invisible: true, edgeGrinding: false, nm: 'vertebra (solid)' });
}

export default { id: 'skull', name: 'Skull Rock', spine: [[62, 72], [114, 0], [30, -40]], land: [36, 17], parts(k, a, b) {
  const m = v => a + v, hard = [], post = (s, u, y0, y1, r = .26) => { const at = i => k.p(m(s) + Math.sin(i / 6 * TAU) * r, u + Math.cos(i / 6 * TAU) * r, 0); for (let i = 0; i < 6; i++) hard.push([at(i), at(i + 1), y0, y1]); }, box = (s0, s1, u0, u1, y0, y1, more) => k.add({ t: 'platform', p: k.p(m((s0 + s1) / 2), (u0 + u1) / 2, (y0 + y1) / 2), s: [u1 - u0, y1 - y0, s1 - s0].map(r3), yaw: k.yaw(m((s0 + s1) / 2)), tex: 'solid', edgeGrinding: false, ...more });
  // ---- the white sand, cut by three channels of the tide
  const wet = (s, u, y) => [[CUT, .8 * smooth((.5 - y) / .7)], [PALE, smooth((-.45 - y) / .5)]], shore = (s, u) => 1.6 + Math.sin(s * .13 + u * .2) * .07 + smooth((-u - 7) / 9) * 1.6 - smooth((u - 8) / 14) * 4.6;
  for (const [s0, s1] of [[-18, 17], [20, 26.4], [29.6, 37.4], [42.8, 66]]) { terrace(k, m(s0), m(s1), -22, 22, shore, { tint: wet }); foam(k, [...(s0 > 0 ? [-9, -5, -1, 3, 7, 11, 13.5].map(u => [m(s0) - .15, u]) : []), ...Array.from({ length: Math.ceil((s1 - s0) / 2.4) }, (_, i) => [m(mix(s0 + .6, s1 - .6, i / Math.ceil((s1 - s0) / 2.4 - 1))), 14.6 + Math.sin(i * 1.7) * .4]), ...[13.5, 11, 7, 3, -1, -5, -9].map(u => [m(s1) + .15, u])]); }
  k.pennants(m(37.1), 1.6, { w: 8 }); shallows(k, m(-16), m(170), -36, 44);
  // teeth in the sea instead of a horizon, stakes that lead him round the bend, a few palms on the dune
  { const G = frame(k, m(2), 0, -4); [[-20, 66, 30, 17], [0, 76, 36, 20], [18, 62, 25, 15], [34, 80, 33, 21], [53, 66, 24, 18]].forEach(([x, f, h, w], i) => put(k, i % 2 ? 'desertvista82' : 'coastspire', G([x, 0, f]), [w, h, w * .9], i * 70, i % 2 ? C.chalk2 : C.chalk, 'white tooth')); }
  for (const [s, u, y, h, q] of [[13.4, -6.8, 1.7, 5, .5], [24, 7.4, 1.5, 5.4, -.7], [34.6, -7.4, 1.8, 4.8, .8], [46, 7.8, 1.4, 5.6, .5], [63, -6.6, 1.8, 5.2, -.6], [110.4, 6.2, 7.6, 4.8, .6]]) { stake(k, m(s), u, y, h, q); post(s, u, y - 1, y + h); }
  k.model('desertvista78', m(156), -64, -5, [50, 36, 40], { turn: 40, color: COLOR.rock, nm: 'headland' }); // (closes the land side of the head)
  leanpalm(k, m(9), -11.4, 3.4, { ds: 2, du: 3, h: 8.6, crown: 1.2 }); leanpalm(k, m(33), 11.6, .8, { ds: 2, du: 4, h: 8.4, crown: 1.2 }); leanpalm(k, m(63), 11.4, .8, { ds: 3, du: 3.6, h: 8, crown: 1.15 });
  for (const [s, u, w, h, d] of [[24, 17.6, 6, 4, 6], [49, 18, 8, 5.6, 7], [150, 20.6, 13, 10, 9], [149, -21, 14, 12, 10]]) { k.boulder(m(s), u, -.8, [w, h, d], { color: s > 99 ? C.chalk2 : C.chalk, solid: false }); if (s < 99) post(s, u, -4, h - 1.6, w * .34); } post(33, 11.6, 0, 9, .6); post(63, 11.4, 0, 9, .6);
  // ---- the dune: loose sand that climbs under the planks and breaks off at its crest
  const climbs = s => { const t = s - a; return t < 72.5 ? mix(-2.6, 1.2, smooth((t - 66) / 6.5)) : mix(1.2, 4.9, (t - 72.5) / 26.5); };
  terrace(k, m(66.4), m(100), -22, 24, (s, u) => { const y = climbs(s); return y + Math.sin(s * .4 + u * .3) * .08 + smooth((-u - 6) / 9) * 2 - smooth((u - 6) / 15) * (y + 3.2); }, { tint: wet, deep: 1.5, nm: 'dune' });
  const crest = u => 7.7 + smooth((-u - 6) / 9) * 1.6 - .66 * (Math.max(0, u - 6) - 1.4 * (1 - Math.exp(-Math.max(0, u - 6) / 1.4))); // (no steeper than he can walk, down into the sea)
  terrace(k, m(98.6), m(113), -22, 24, (s, u) => crest(u), { tint: (s, u, y) => [...wet(s, u, y), ['#fbf8ee', .8 * smooth((3 - Math.abs(s - m(99.4))) / 2) * smooth((y - 7) / .5)]], deep: 10.4, nm: 'crest of the dune' });
  bank(k, m(-16), m(112), -1, { u0: s => 11 - smooth((s - m(62)) / 12) * 2, u1: 34, h: s => 4.4 + smooth((s - m(8)) / 40) * 3.4 + smooth((s - m(84)) / 20) * 3, y: 1.7, color: SAND, rough: .16 });
  const deck = (s0, s1, y, more) => W(k, m(s0), m(s1), y, { w: 5.6, base: -2.6, ...more }); deck(69.2, 75.8, 3); deck(79, 85.6, 4.6, { base: 1.4 }); deck(88.8, 95.4, 6.2, { base: 2.6 });
  // ---- the red planks are its tongue
  const red = { color: RED, w: 6, ends: [1, 0] }; deck(116, 122.4, [[m(116), 5.9], [m(122.4), 4.7]], red); deck(125.4, 132.5, 2.8, red); k.pennants(m(132.2), 2.8, { w: 6.2 }); deck(137.9, 152, 2.6, { ...red, w: 6.6 });
  // ---- the far shore on the left: a low cliff, so that the land does not run out into the water like a ramp
  terrace(k, m(98), m(204), -52, s => -34.4 - Math.sin(s * .52) * .8 - Math.sin(s * .19 + 1) * 1.7, (s, u) => mix(-1.8, 5.4 + Math.sin(s * .11) * .9 + (-34 - u) * .2, smooth((s - m(99)) / 20)), { color: TURF, side: COLOR.rock, foot: COLOR.rock2, deep: 9, rag: .4, step: 2.2, cuts: 4, sand: false, nm: 'far shore' });
  // ---- the skull
  const F = frame(k, m(152), 0, 0), face = skull(k, F);
  for (const q of [-1, 1]) { tube(k, [[12.8, 8.6, -5], [12.6, 3, -6], [11.7, -.9, -8.8], [9.2, -2.9, -13.6], [4.7, -3.3, -17.6], [-.2, -3.4, -19.2]].map(([x, y, f]) => F([q * x, y, f])), t => 2.9 - .9 * t, { sides: 10, color: C.chalk, nm: 'jaw' }); for (let i = 0; i < (q < 0 ? 2 : 4); i++) lump(k, F, [q * (1.2 + i * 2.3), 10.5 + i * .1, -14.1 + i * i * .3], [2.2, 3, 1.9], { color: TOOTH, pow: .55, n: 10, m: 7, rough: .02, nm: 'tooth' }); } // (two are missing on the left, where the pirates' stage is: they lie in the water, and he hops on them)
  for (const q of [-1, 1]) lump(k, F, [q * 10.8, 5.3, 12.4], [7.2, 26, 6.8], { color: C.chalk, pow: .5, n: 12, m: 8, rough: .03, nm: 'nape' }); // (closes the head against the crown, for whoever looks from the side)
  // ---- the throat: two lifts on one rope, a net between them, two wings of the backbone, a ladder into the daylight
  step(k, F, 3.4, -4, 8, 11.8, '#54443f', '#c9baa0'); step(k, F, 8, 7.9, 13.4, 13.2, '#75625a', '#d9ccb4'); for (const q of [-1, 1]) loft(k, [13.2, 18.4].map(y => [[5.7, 10.2], [10, 10.2], [10, 13], [5.7, 13]].map(([x, f]) => F([x * q, y, f]))), { color: '#a5947f', flat: true, nm: 'neck' }); // (only seen: the top of a solid block would be a lip for his hands, and a way behind the fence)
  box(152.4, 155.5, -1.4, 1.4, -4, 1.4, { color: '#8a7768', nm: 'rock in the pool' }); k.net(m(155.4), 0, 8, 6.3, 2.8); k.ladder(m(164.86), -2.1, 18.6, 5.2); // (the ladder .36 m further back than it would hang, its solid back flush with the wall: else he catches on its side when he comes along the wall)
  lifts = [-1, 1].map(q => k.raft(m(153.7), q * 3, 5.05, { way: 'up', w: 3, d: 3, amp: 2.7, speed: 1.5, phase: q > 0 ? 0 : Math.PI, nm: 'lift' }).p);
  vertebra(k, m(157.6), m(160), 2.1, 9.8, 3.2); vertebra(k, m(157.6), m(160), -2.1, 11.6, 3.2);
  for (const [y0, f] of [[8.35, 8.05], [13.75, 12.55]]) for (let i = 0; i < 6; i++) for (const [dy, w, h, d] of [[0, .92, .86, .56], [.12, 1.84, .32, .4]]) lump(k, F, [0, y0 + i * .9 + dy, f], [w, h, d], { color: '#c9bca4', pow: .7, n: 8, m: 4, rough: .02, nm: 'backbone' }); // (in the wall: the two steps are its wings, so that they do not hang in the air)
  beam(k, m(150.4), -1.1, 2.7, 18.5, 2.1, 2.5, [.54, -.69]); disc(k, k.p(m(150.4), -1.1, 0), 2.1, 2.1, { y: 2.68, color: '#fff3cf', opacity: .34, wob: 0, nm: 'patch of sun' });
  k.beams([-4.62, -1.5, 1.5, 4.62].flatMap(u => [[F([u, .2, 3.2]), F([u, 8.6, 3.2]), .06], [F([u, 7.4, 3.6]), F([u, 9.1, 3.6]), .16]]), { nm: 'lift ropes' });
  // ---- the way to the eye: two fallen teeth, a net, the pirates' stages, and on through the eye on boards wedged in the bone
  for (const [s, u, y, w] of [[129.6, -6.3, 2.2, 2.8], [133.4, -9.9, 2.4, 2.8]]) { tooth(k, m(s), u, y, w, w, 5); box(s - w * .42, s + w * .42, u - w * .42, u + w * .42, -3, y - .02, { invisible: true, nm: 'tooth (solid)' }); }
  for (const [s, u, y] of [[136.2, 7.6, 1.5], [138, 10.2, 2]]) { tooth(k, m(s), u, y, 2.2, 2.1, 4); box(s - .9, s + .9, u - .95, u + .95, -3, y - .02, { invisible: true, nm: 'tooth (solid)' }); }
  k.net(m(137.5), -11.2, 8, 7.2, 3.4); stage(k, m(137.5), m(140.4), -11.35, 8, 3.5); stage(k, m(136.5), m(139.3), -6.8, 10.3, 3); stage(k, m(136.1), m(138.9), -11.7, 12.6, 3); stage(k, m(137.4), m(144), -7.2, 14.9, 4.2);
  k.add({ t: 'crystal', p: k.p(m(139.9), -7.2, 14.9) }); stage(k, m(146.8), m(150.2), -6.8, 14.5, 3); stage(k, m(153), m(156.4), -5.4, 14, 3);
  k.beams([[147.4, -13.5, -5.6, 14.2], [149.6, -13.6, -5.6, 14.2], [153.6, -13.6, -4.2, 13.7], [155.8, -13.3, -4.2, 13.7]].map(([s, u0, u1, y]) => [k.p(m(s), u0, y + .5), k.p(m(s), u1, y - .1), .22]), { nm: 'beams in the bone' });
  k.beams([[-12.4, 8, 137.7, 145], [-10, 8, 137.7, 144], [-7.8, 10.3, 136.7, 140.6], [-5.8, 10.3, 136.7, 140.6], [-12.7, 12.6, 136.3, 142], [-10.7, 12.6, 136.3, 141.6]].map(([u, y, s0, s1]) => [k.p(m(s0), u, y - .62), k.p(m(s1), u, y - .62), .2]), { nm: 'beams in the bone' });
  // ---- the crown: first a narrow neck between the crossed bones, so that the ground ends where the lens (still inside the head) could not follow him
  const crown = (s, u) => 18.6 + Math.sin(s * .3 + u * .4) * .06 * smooth((Math.abs(u) - 3) / 3) - smooth((Math.abs(u) - 9.4) / 3.6) * 2.6, path = (s, u, y) => [['#efe4c4', .95 * smooth((4.6 + Math.sin(s * .5) * .7 - Math.abs(u)) / 1.4)], [CUT, smooth((18.3 - y) / .8)]];
  const edge = (q, ...at) => at.map(([s, w]) => [m(s), w * q]), rim = q => edge(q, [164.5, 9], [167.4, 6.6], [170.6, 5.8], [173.4, 6.6], [176, 6.4], [179, 6.6], [185.5, 13]);
  for (const [s0, s1] of [[164.5, 176], [179, 185.5], [188.5, 212]]) { const near = s0 < 170; terrace(k, m(s0), m(s1), rim(-1), rim(1), crown, { color: TURF, side: C.chalk, foot: C.chalk2, ends: near ? '#b9a98f' : '#66523f', tint: path, deep: 22, rag: .6, step: near ? 1.5 : 2.6, sand: false, nm: 'crown of the head' }); }
  terrace(k, m(175.2), m(189.4), ...[-1, 1].map(q => edge(q, [175.2, 6.2], [180, 6.6], [184.6, 12.6])), () => 16.3, { color: '#a08a70', side: C.chalk2, deep: 19.7, rag: .7, sand: false, nm: 'floor of the cracks' });
  for (const q of [-1, 1]) { tube(k, [0, .25, .5, .75, 1].map(t => F([mix(-24.6, 24.6, t) * q, mix(-3, 31, t), 18.6 + q * .9])), t => 1.15 + 1.1 * (2 * t - 1) ** 2, { sides: 8, color: C.chalk, nm: 'crossed bone' }); for (const [x, y] of [[24.2, 33], [26.6, 29.8]]) lump(k, F, [x * q, y, 18.6 + q * .9], [5.2, 5, 4.6], { color: C.chalk, n: 10, m: 7, nm: 'crossed bone' }); }
  post(203.6, -6.2, 18, 21, 1.5); post(206.6, -7.9, 18, 24, .25);
  k.model('crowntreasurehoard', m(203.6), -6.2, 18.5, [5.2, 3.6, 3.8], { turn: 160, color: '#e3ab3c', nm: 'the pirates\' heap' });
  { const T = frame(k, m(206.6), -7.9, 18); k.beams([[T([0, 0, 0]), T([-.5, 11, 0]), .2]], { nm: 'flag pole' }); sheet(k, Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => T([-.5 + i * (i > 3 ? 1.04 + .2 * (j % 2) : 1), 10.7 - j * .72 - i * .14, Math.sin(i * 1.3 + j * .5) * .4]))), { color: BLACK, nm: 'black flag' }); }
  for (const [s, u, ds, du, h] of [[184.4, -10.2, 1, -2.4, 7], [184, 10.2, 2, 2.6, 7.6], [194.6, -9.8, 1, 2.6, 8], [207.6, 9.2, 2, -2.4, 7.4]]) leanpalm(k, m(s), u, 18.2, { ds, du, h, crown: 1.1 });
  // ---- what there is to break, to dodge and to pick up
  for (const [s, u, y, kind] of [[58.4, -5.2, 1.7], [58.4, -4.24, 1.7], [58.4, -4.72, 2.66], [58.4, -2, 1.7, 'tnt'], [107.6, 4.4, 7.7], [107.6, 5.36, 7.7], [108.56, 4.88, 7.7], [157, -6, 8], [157, -6.96, 8], [161.6, 4.6, 13.4], [199.6, -4.4, 18.6], [199.6, -5.36, 18.6], [199.6, -4.88, 19.56], [205.6, -2.6, 18.6], [206.6, -2.6, 18.6], [201.8, -2.4, 18.6, 'tnt']]) k.crate(m(s), u, y, kind);
  k.enemy('grunt', m(51.4), 0, 1.6, { range: 3, speed: 1.6 }); k.enemy('grunt', m(194.6), 0, 18.6, { range: 3, speed: 1.8 });
  for (const [s, u, y] of [[129.6, -6.3, 2.2], [133.4, -9.9, 2.4], [136.4, -11.2, 3.2], [136.4, -11.2, 5], [138.9, -11.2, 8], [137.9, -6.8, 10.3], [137.5, -11.7, 12.6], [142.8, -7.2, 14.9], [148.5, -6.8, 14.5], [154.7, -5.4, 14]]) k.fruit(m(s), u, y);
  // ---- water, edges, places to begin again
  k.swim(m(-16), m(70.6), -11, 27); k.swim(m(70.6), m(111.6), 4, 27); k.swim(m(111.6), m(155.4), -20, 27); k.fence(m(-17), m(142), 1, { u: s => 7.6 + 9.8 * smooth((s - m(2)) / 9) + 5 * smooth((s - m(70)) / 20) - 7.8 * smooth((s - m(127)) / 12), y: -4 }); k.fence(m(-17), m(113), -1, { u: s => 7.6 + 2.6 * smooth((s - m(2)) / 9), y: -4 }); k.fence(m(113), m(142), -1, { u: s => 19.6 - 5 * smooth((s - m(131)) / 8), y: -4 }); for (const q of [-1, 1]) k.fence(m(160.4), b + 8, q, { u: s => 4.6 + .6 * smooth((s - m(166)) / 3) + 3.6 * smooth((s - m(179.6)) / 3.6), y: 17 }); // (no wider than the neck, and than the hole in the bone)
  const cheek = [-13.9, -12.4, -9.8, -7.2, -4.6, -2.4, 2.4, 7.4, 12.4, 13.9].map(x => [x, Math.min(face(x * .97, 12), face(x * .97, 14))]); // (across the face over the mouth, and higher up beside the eye he goes in by)
  const bone = [...cheek.slice(1).map((q, i) => [cheek[i], q, 9.4, i === 2 || i === 3 ? 13.8 : 27]), [[-9.4, -13.6], [-9.4, -11.4], 14, 24], [[-5, -13.6], [-5, -11.4], 14, 24]];
  [[-4.2, -13.5], [-4.2, -14.8], [-1.2, -15.1], [1.2, -15.1], [4.6, -14.8], [4.6, -13.4]].forEach((z, i, at) => { if (i) bone.push([at[i - 1], z, 9.1, 11.9]); }); // round the front teeth (nowhere so narrow that he could wedge)
  for (const q of [-1, 1]) { // (each line runs on without a hole, so that nobody comes to be between the bone and the dark; and a wall is flush with a lip he can hang from or 1.2 m away: nearer, and letting go would push him through it)
    const run = (y0, y1, ...at) => at.slice(1).forEach((z, i) => bone.push([[at[i][0] * q, at[i][1]], [z[0] * q, z[1]], y0, y1]));
    run(-4, 27, [14.8, -11.6], [9.6, -11.6]); run(-4, 14, [9.6, -11.6], [8.7, -8.4], [9.6, -6.4]); // from the fence round the jaw into the mouth
    run(13.9, 27, [9.6, -11.6], [9.6, -6.4]); run(-4, 27, [9.6, -6.4], [9.4, 3.4]); run(7.9, 27, [9.4, 3.2], [7.8, 8.2]); run(13.3, 27, [7.6, 7.2], [7.6, 8.7], [5.7, 10.2], [5.7, 12.9]); // the throat, its first ledge and its second
  }
  stops(k, [...bone.map(([p, q, y0, y1]) => [F([p[0], 0, p[1]]), F([q[0], 0, q[1]]), y0, y1]), ...hard]);
  k.checkpoint(m(8), 0, 1.6, 'The white sand'); k.checkpoint(m(105), 0, 7.7, 'The tongue'); k.checkpoint(m(169), 0, 18.6, 'The crown');
}, route(k, a, b) {
  const m = v => a + v; for (const [s, y] of [[-6, 1.7], [66, 1.6], [98.8, 7.7], [113, 7.7], [152.2, 2.6], [155.6, 8], [159.8, 8], [160.2, 13.4], [164.3, 13.4], [164.8, 18.6]]) k.y(m(s), y);
  for (const [s, to, y, fruit = false] of [[17, 21.4, 1.6, true], [26.4, 31, 1.6], [37.4, 44.4, 1.6, true], [66, 70.6, 3], [75.8, 80.4, 4.6, true], [85.6, 90.2, 6.2], [95.4, 100, 7.7], [113, 117.4, 5.7, true], [122.4, 126.8, 2.8], [132.5, 139.4, 2.6, true]]) { k.run(m(s - .4)); k.hop(m(s), m(to), y, { fruit }); }
  const lift = q => ({ do: 'recipe', nm: 'the lift', s: m(152), to: m(156.6), u1: q * 2.6, y: 8, steps: [{ do: 'hoist', u: q * 3, ahead: 1.7, lift: lifts[q > 0 ? 1 : 0], to: 4.6, u1: q * 2.6, y: 8 }] }), bones = { do: 'recipe', nm: 'the vertebrae', s: m(160), to: m(161), u1: -2, y: 13.4, steps: [{ do: 'mount', back: 2.4, u: 2.1, y: 9.8 }, { do: 'sidehop', back: 1.2, u: .5, u1: -1.7, y: 11.6 }, { do: 'mount', u: -2.1, y: 13.4 }] };
  k.run(m(149), 2); k.do(lift(1)); k.do(bones); k.climb(m(164.5), -2.1, 18.6); for (const s of [176, 185.5]) { k.run(m(s - .4)); k.hop(m(s), m(s + 4.4), 18.6, { fruit: s > 180 }); } k.run(b + 4.6);
  const side = (s, u, u1, y) => ({ do: 'sidehop', s, back: 0, u, u1, y }), on = [{ do: 'walkto', s: 0, u: -1.6 }, side(.1, -3, -6.3, 2.2), { do: 'boards', s: 1.4, u: -6.3, spots: [], to: 4.2, u1: -9.9, y: 2.4 }], up = [{ do: 'grab', s: 8.1, u: -11.2 }, { do: 'up', s: 8.1, u: -11.2, y: 8 }, side(8.9, -9.6, -6.9, 10.3), side(8.3, -8.3, -11.5, 12.6), side(9, -10.4, -7.6, 14.9)], out = [{ do: 'walkto', s: 13, u: -7.2 }, { do: 'boards', s: 14.6, u: -7.2, spots: [[19, -6.8, 14.5, 3.4], [25.2, -5.4, 14, 3.4]], to: 31.8, u1: -3.6, y: 13.4 }], way = (nm, steps, to, u1, y) => ({ do: 'recipe', nm, s: m(129.4), to: m(to), u1, y, steps });
  k.side('Slipped off the stages', [m(137), -8.4, -.4], [{ do: 'out', s: m(133.4), u: -9.9, y: 2.4 }, way('Slipped off the stages', [...up, ...out], 161.2, -3.6, 13.4)]);
  k.side('Slipped off the boards in the dome', [m(151.6), -6.4, -.4], [{ do: 'out', s: m(154.5), u: 0, y: 1.4 }, { do: 'up', s: m(155.4), u: 0, y: 8 }, bones, { do: 'up', s: m(164.5), u: -2.1, y: 18.6 }]);
  k.side('The net between the lifts', [m(146), 0, 2.6], [{ do: 'recipe', nm: 'The net between the lifts', s: m(155.4), to: m(156.4), u1: 0, y: 8, steps: [{ do: 'grab', u: 0 }, { do: 'up', u: 0, y: 8 }] }]);
  k.side('Through the lit eye', [m(127), -1, 2.8], [way('Through the lit eye', [...on, ...up, ...out], 161.2, -3.6, 13.4), { do: 'up', s: m(164.5), u: -2.1, y: 18.6 }]);
} };
