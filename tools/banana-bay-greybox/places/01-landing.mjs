// S S L · crates · crab · up the fallen palm · S up, S up, and the first great leap: down over the brook onto the beach · round the boat · crab · arch          (behind the white fall: gold and four crates)
import { COLOR, SEA, curve, line, smooth, clamp, mix, rand, r3 } from '../coast.mjs';
import { C, W, sin, cos, PI } from '../sea.mjs';
import { frame, boat, loft, lump } from '../shapes.mjs';

/** A colour as the engine wants it at a corner of a mesh, and two of them blended. */
export const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), over = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp(t, 0, 1)));
/** Metres along from `a` to `b`: a row every `fine` metres within `reach` of a place in `at`, else every `wide`. */
export const rows = (a, b, at, { fine = .8, wide = 3, reach = 4.2 } = {}) => { const S = [a]; for (let s = a; s < b - .01;) { const d = Math.min(...at.map(q => Math.abs(q - s) - reach), 99); s = Math.min(b, s + (d <= .01 ? fine : Math.min(wide, Math.max(fine, d)))); S.push(s); } return S; };
/** Ground with rows and columns of its own (columns are numbers or curves of s): fine where its shape is played, coarse elsewhere. `tint(s, u, y)` lays colours over `color`. */
export function land(k, S, U, Y, { color = COLOR.sand, tint = () => [], move = (s, u) => [s, u], nm = 'sand', ...more } = {}) {
  const cols = U.map(curve), n = cols.length, base = rgb(color), most = Math.max(2, Math.floor(1100 / n)); let last;
  for (let a = 0; a < S.length - 1; a += most) { // (in pieces: his feet look for the floor in every triangle of a piece)
    const R = S.slice(a, a + most + 1), o = k.p((R[0] + R.at(-1)) / 2, 0, 0), v = [], ix = [], cs = [];
    for (const s of R) for (const f of cols) { const [q, u] = move(s, f(s)), y = Y(q, u), p = k.p(q, u, y); v.push(r3(p[0] - o[0]), p[1], r3(p[2] - o[2])); cs.push(...tint(q, u, y).reduce((c, [h, t]) => over(c, rgb(h), t), base).map(r3)); }
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j + 1 < n; j++) { const q = i * n + j; ix.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
    last = k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, tex: 'solid', color: '#ffffff', edgeGrinding: false, nm, ...more });
  }
  return last;
}
/** The edge of the sea: a soft band of foam along `u` and a thin one farther out. */
export function tide(k, s0, s1, u, { wide = 1, y = SEA + .06, second = 2.4 } = {}) {
  const U = curve(u), n = Math.ceil((s1 - s0) / 1.5), o = k.p((s0 + s1) / 2, 0, y), v = [], ix = [], put = (s, q) => { const p = k.p(s, q, y); v.push(r3(p[0] - o[0]), 0, r3(p[2] - o[2])); };
  for (const [out, w] of [[0, wide], ...(second ? [[second, wide * .36]] : [])]) { const m = v.length / 3; for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n), a = U(s) + out + .3 * Math.sin(s * .37 + out) + .12 * Math.sin(s * .8), w1 = w * (.75 + .25 * Math.sin(s * .6 + 1) + .2 * Math.sin(s * .31)); put(s, a - w1 / 2); put(s, a + w1 / 2); } for (let i = 0; i < n; i++) { const q = m + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, color: C.foam, solid: false, tex: 'solid', castShadow: false, edgeGrinding: false, doubleSided: true, nm: 'surf' });
}
/** White water: it rolls over an edge at `y1`, falls to `y0` and bursts there. It faces `turn` (90: away from a cliff on the left). `strands`: only these parts of its width, [from, to] each, so that one sees between them. */
export function cascade(k, s, u, y0, y1, w, { turn = 90, out = 1.6, spread = 1.2, strands = [[0, 1]], burst = 5, nm = 'waterfall' } = {}) {
  const own = k.seed++, F = frame(k, s, u, 0, { turn }), o = k.p(s, u, y1), v = [], ix = [], cs = [], A = rgb('#ffffff'), B = rgb('#bfe3ee'), glow = { color: '#ffffff', emissive: '#6d8088', tex: 'solid', solid: false, castShadow: false, edgeGrinding: false };
  const list = [[-1.6, .35], [-.5, .3], [0, 0], ...[.06, .16, .32, .52, .76, 1].map(t => [out * Math.sqrt(t), (y0 - y1) * t])];
  strands.forEach(([from, to], e) => {
    const base = v.length / 3, x0 = (from - .5) * w, x1 = (to - .5) * w, m = Math.max(2, Math.round((x1 - x0) * 1.3)), deep = strands.length > 1 ? rand(own, e, 2) * .5 : 0;
    list.forEach(([f, h], j) => { const low = clamp(-h / (y1 - y0), 0, 1), mid = (x0 + x1) / 2 + .16 * Math.sin(e * 2 + low * 5); for (let i = 0; i <= m; i++) { const x = mid * mix(1, spread, low) + (i / m - .5) * (x1 - x0) * mix(.94, spread, low) * (1 + .1 * Math.sin(low * 9 + e)) + (rand(own, e, i, j) - .5) * .2, q = F([x, y1 + h, -f - (i % 2 ? .3 : 0) - deep]); v.push(...q.map((n, c) => r3(n - o[c]))); cs.push(...over(A, B, (i % 3 === 1 && m > 3 ? .7 : .05) + rand(own, e, i, j, 1) * .25).map(r3)); } });
    for (let j = 0; j + 1 < list.length; j++) for (let i = 0; i < m; i++) { const q = base + j * (m + 1) + i; ix.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); }
  });
  k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, ...glow, doubleSided: true, nm });
  for (let i = 0; i < burst; i++) { const x = (i / Math.max(1, burst - 1) - .5) * w * spread, z = 1.1 + rand(own, i, 7) * .9; lump(k, F, [x, y0 + .15, -out - .2 - rand(own, i, 8) * .7], [1.8 * z, 1.1 * z, 1.5 * z], { ...glow, rough: .1, n: 9, m: 5, seed: i, nm: 'spray' }); }
}
/** A short gap. One fruit hangs over it, three hang over a long one: so the fruit writes down the measure. */
export const short = (k, s, to, y, o = {}) => { k.hop(s, to, y, { ...o, fruit: false }); k.arc(s, to, o.from ?? y, y, { ...o, up: 1.6, n: 1 }); };
/**
 * Boards. Over sand and rock their unseen solid ends are a little narrower than the boards: else they push whoever steps off the side there under the sand. (Over
 * water they are as wide: there a swimmer's hands need them.) `low`: boards that he cannot stand up under: he is held at their side and jumps up from there,
 * instead of running about beneath them (a number: over dry ground as far as there; `wet`: but their first end stands in water).
 */
export const boards = (k, s0, s1, y, { low = false, wet = false, ...o } = {}) => {
  const n = k.components.length, deck = W(k, s0, s1, y, o), Y = line(y), ends = k.components.slice(n).filter(c => c.nm === 'deck end (solid)'); ends.forEach((c, i) => { if ((o.base ?? 0) > -2 || (low > 1 && !i && !wet)) c.s[0] = r3(c.s[0] - 1.2); });
  const end = low === true ? s1 : low || s0, high = Array.isArray(y) ? Math.max(s0, ...y.filter(q => q[0] < end && q[1] === Math.max(...y.map(e => e[1]))).map(q => q[0])) : end;
  for (const [c, d] of [[s0, high], [high, end]]) if (d - c > 2) { // (a level piece, and the slope it ends in)
    const e = c + (c === s0 ? .8 : 0), f = d - (d === s1 ? .8 : 0), m = Math.max(1, Math.ceil((f - e) / 3)), o = k.p(e, -2.8, 0), way = [...Array.from({ length: m + 1 }, (_, i) => [mix(e, f, i / m), -2.8]), ...Array.from({ length: m + 1 }, (_, i) => [mix(f, e, i / m), 2.8]), [e, -2.8]];
    k.add({ t: 'coastwall', p: [o[0], -1.6, o[2]], w: .3, rise: r3(Math.min(Y(c), Y(d)) + 1.4), pts: way.map(([s, u]) => { const q = k.p(s, u, 0); return [r3(q[0] - o[0]), r3(q[2] - o[2])]; }), nm: 'under the boards' });
  }
  return deck;
};
/** What looks solid is solid: an unseen box inside a thing of `size` metres that stands at y. */
export const solid = (k, s, u, y, size, { turn = 0, nm = 'thing' } = {}) => k.add({ t: 'wall', p: k.p(s, u, y), s: size, yaw: k.yaw(s, turn), invisible: true, nm: `${nm} (solid)` });
/** What he stands on and runs into: a flat top with upright sides down to `low`, all round the outline `pts` ([x, z] about (s, u)). (An outlined `platform` is only a floor: he would walk and swim into it.) */
export function block(k, s, u, y, pts, { low = -1.9, color = '#e4cda2', nm = 'stone', ...more } = {}) {
  const n = pts.length, v = [0, y, 0], ix = [], put = (x, h, z) => v.push(r3(x), r3(h), r3(z)); for (const [x, z] of pts) put(x, y, z); for (const [x, z] of pts) put(x * .99, y - .01, z * .99); for (const [x, z] of pts) put(x * .99, low, z * .99);
  const area = pts.reduce((q, [x, z], i) => { const [x1, z1] = pts[(i + 1) % n]; return q + x * z1 - x1 * z; }, 0), tri = area < 0 ? (a, b, c) => ix.push(a, b, c) : (a, b, c) => ix.push(a, c, b);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(0, 1 + i, 1 + j); tri(1 + n + i, 1 + 2 * n + i, 1 + n + j); tri(1 + n + j, 1 + 2 * n + i, 1 + 2 * n + j); }
  const o = k.p(s, u, 0); return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color, flatShading: true, solidSides: true, edgeGrinding: false, nm, ...more });
}
/** Starfish on sand or rock, [s, u, y, size] each: one part. */
export function stars(k, list, color = '#ef7a3a') { for (const [s, u, y, z] of list) { const F = frame(k, s, u, y, { turn: s * 40 }), P = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 2 * PI, r = z * (i % 2 ? .34 : 1); return [cos(a) * r, i % 2 ? .1 * z : .03, sin(a) * r]; }); loft(k, [P.map(q => F([q[0], -.1, q[2]])), P.map(q => F(q)), P.map(() => F([0, .26 * z, 0]))], { caps: false, flat: true, color, nm: 'starfish' }); } }
/** A fallen palm: a ringed trunk whose flat back he runs along, from its foot in the sand up to where it lies on the boards. */
function fallen(k, a, b, d) {
  const A = k.p(...a), B = k.p(...b), L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.round(L / .62) * 2, v = [], ix = [], cs = [], m = 12, x = [(B[2] - A[2]) / L, 0, -(B[0] - A[0]) / L], bark = rgb(COLOR.trunk), groove = rgb('#6d5638'), back = q => q > .72 ? .72 + (q - .72) * .35 : q; // (its back is nearly flat)
  for (let i = 0; i <= n; i++) { const r = d / 2 * mix(1.12, .84, i / n), z = i % 2 ? .87 : 1, c = A.map((q, e) => mix(q, B[e], (i + (i % 2 ? .75 : 0)) / n)); for (let j = 0; j < m; j++) { const e = j / m * 2 * Math.PI, up = back(Math.sin(e)); v.push(r3(c[0] - A[0] - x[0] * Math.cos(e) * r * z), r3(c[1] - A[1] + (up - .72) * r * (up > .5 ? 1 : z)), r3(c[2] - A[2] - x[2] * Math.cos(e) * r * z)); cs.push(...(i % 2 ? groove : bark).map(r3)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * m + j, q = i * m + (j + 1) % m; ix.push(p, p + m, q, q, p + m, q + m); } for (let j = 1; j + 1 < m; j++) { ix.push(0, j, j + 1); const e = n * m; ix.push(e, e + j + 1, e + j); }
  return k.add({ t: 'mesh', p: A, vertices: v, indices: ix, colors: cs, tex: 'solid', color: '#ffffff', flatShading: true, doubleSided: true, edgeGrinding: false, nm: 'fallen palm' });
}

export default { id: 'landing', name: 'Landing Cove', spine: [[14, 0], [36, 35], [62, -75], [6, 0], [12, 0, 'The headland arch']], parts(k, a, b) {
  const drop = s => shore(s) + 18 + 4 * Math.sin(s * .11) + 2.2 * Math.sin(s * .29 + 1), foot = curve([[a - 34, 17], [a + 30, 13.5], [a + 70, 19], [a + 92, 17.5], [a + 110, 15], [b, 11]]), shore = curve([[a - 34, 16], [a + 34, 12], [a + 62, 14.5], [a + 95, 17], [a + 118, 14], [b, 10]]), G = a + 99;
  // sand, washed through by the tide under every gap: [where, half its width, how far up the beach it reaches, a flat far shore?]. The brook has one: there he comes down out of the great leap
  const tides = [[a + 18.5, 2.5, 9], [a + 27.5, 2.5, 7], [a + 38.8, 3.5, 11], [a + 82.1, 2.5, 8], [a + 90.3, 2.4, 7], [a + 101, 3.1, 30, true]];
  const wash = (s, u) => tides.reduce((q, [at, half, up, flat]) => { const x = (s - at - .16 * u - .5 * Math.sin(u * .35 + at)) / half; return Math.max(q, (1 - smooth(flat && x > 0 ? (x - .3) / 1.8 : (Math.abs(x) - .42) / .95)) * smooth((u + up) / 5)); }, 1 - smooth((Math.hypot(s - G - .8, (u + 9.6) * .9) - 3.6) / 3));
  const Y = (s, u) => { const E = shore(s), A = foot(s), t = clamp((u + 3) / (E + 3), 0, 1); let y = mix(.8, SEA, t ** 1.4) - Math.max(0, s - b + .6) * .26 + .95 * smooth((-u - 4) / (A - 5)) + Math.max(0, -u - A) * .16 - Math.max(0, u - E) * .15 - Math.max(0, u - drop(s)) * .5 + Math.sin(s * .13) * .06 + Math.sin(u * .35 + s * .07) * .06; y = mix(y, mix(y, 2.02, clamp((s - a - 69.6) / 4, 0, 1)), smooth((4.8 - Math.abs(u)) / 1.8) * smooth((s - a - 68.6) / 2) * (1 - smooth((s - a - 75.4) / 2.4))); return mix(y, Math.min(y, -.86), wash(s, u)); };
  land(k, rows(a - 30, b + 4, tides.map(q => q[0]).concat(a + 74, a + 106.6, b)), [s => -foot(s) - 9, s => -foot(s), -11.5, -9, -7, -5.2, -3.6, -2, -.4, 1.2, 2.8, 4.4, 6, 8, s => shore(s) - 2.2, s => shore(s) - .8, s => shore(s) + .4, s => shore(s) + 3, s => shore(s) + 9, s => drop(s) - 2, s => drop(s) + 3.5, s => drop(s) + 14], Y, { beachSand: true, tint: (s, u, y) => [['#cbb585', .8 * smooth((.22 - y) / .4)], [C.pale, smooth((SEA - .04 - y) / .3)], [COLOR.deep, smooth((-1.7 - y) / 4.2)]] });
  tide(k, a - 30, b - 8, s => shore(s) + .3);

  // the boards: short, short, long. Then they climb, and from the last of them he leaps down over the brook onto the beach
  const deck = { base: -1.4, low: true };
  boards(k, a - 12, a + 17, 2, { ...deck, ends: [0, 1] }); boards(k, a + 20, a + 26, 2, deck); boards(k, a + 29, a + 36.2, 2, deck); k.pennants(a + 35.9, 2, { w: 6.4 });
  boards(k, a + 41.4, a + 52, [[a + 41.4, 2], [a + 47.4, 2], [a + 52, .85]], deck); k.y(a + 54, .85); k.y(a + 65, .85);
  fallen(k, [a + 62.6, 1.5, .72], [a + 75.7, -1.6, 2.28], 2.5); k.model('baycrown', a + 79.2, -6.3, .2, [8.2, 4, 8], { turn: 70, color: COLOR.leaf, nm: 'palm crown' });
  boards(k, a + 74.4, a + 80.6, 2.1, deck); boards(k, a + 83.6, a + 88.8, 2.8, deck); boards(k, a + 91.8, a + 98.8, 3.5, deck); k.pennants(a + 98.5, 3.5, { w: 6.4 });
  k.y(a + 105, .3); k.y(a + 111, .75); k.y(a + 128, .72);

  // the cliff opens round the white fall; behind the lower water, under a shelf of rock, there is gold. On the side he comes from nothing stands: his lens is nine metres behind him
  k.cliff(a - 30, a + 87, { u: s => foot(s) + 7 * smooth((s - a - 70) / 12), h: [[a - 30, 22], [a + 50, 27], [a + 87, 29]] }); k.cliff(a + 111, b - 5, { u: foot, h: 27 });
  k.model('custardgorgecliff', G + 1, -34, -1, [36, 27, 23], { turn: 84, color: COLOR.rock2, nm: 'cliff' }); k.model('sunnycliff', G - 7, -27.4, -1, [13, 26, 9], { turn: 108, color: COLOR.rock, nm: 'cliff' }); k.model('sunnycliff', G + 9.4, -18.6, -4.4, [12, 27.4, 9], { turn: 62, color: COLOR.rock, nm: 'cliff' });
  k.model('custardgorgecliff', G + 1.6, -21.6, 8.6, [17, 3.8, 13.4], { turn: 90, color: COLOR.rock2, nm: 'shelf over the fall' }); k.model('crowntreasurehoard', G, -20.4, 1, [4.4, 3.2, 3.4], { turn: 90, color: C.yellow, nm: 'gold behind the water' });
  cascade(k, G, -22.4, 12, 24.4, 9, { burst: 6 }); cascade(k, G, -15, SEA, 11.9, 9.8, { strands: [[0, .24], [.29, .33], [.41, .45], [.55, .61], [.66, .69], [.76, 1]], out: 1.2, spread: 1.04, burst: 8 });

  // what he came with, and what lies off the beach
  k.model('crowncargolighter', a + 35, 20.5, -1.8, [9.4, 15.4, 23.5], { turn: 80, color: '#5a463b', nm: 'black-sailed ship' });
  boat(k, frame(k, a + 9.6, 7.2, 1.2, { turn: 146, roll: -8 }), { L: 5.8, B: 2.2, D: .95, color: '#f1e4c8', trim: C.red, seats: 2, nm: 'rowing boat' });
  // a boat drawn up in the middle of the beach, its bow towards him: he goes round it (and whoever runs into it slides along its side)
  { const s = a + 116.4, u = .6, turn = 172, L = 6.4, B = 2.7, half = t => B / 2 * (t < 0 ? 1 - .42 * Math.abs(t) ** 2.6 : Math.max(.03, 1 - t ** 2.3)), F = frame(k, s, u, 0, { turn }), o = k.p(s, u, 0), T = [-1, -.5, 0, .35, .6, .8, 1], side = q => T.map(t => { const p = F([q * (half(t) + .12), 0, t * L / 2]); return [p[0] - o[0], p[2] - o[2]]; });
    const H = frame(k, s, u, Y(s, u) + .95, { turn, roll: 5 }); boat(k, H, { L, B, D: 1.15, color: C.teal, trim: C.yellow, seats: 3, nm: 'stranded boat' }); k.beams([[H([0, -.5, L / 2 + .02]), H([0, .72, L / 2 + .06]), .13], [H([-.72, .22, -L / 2]), H([.72, .22, -L / 2]), .16]], { color: '#a9794a', nm: 'stranded boat thwart' }); // (its stem and stern)
    block(k, s, u, Y(s, u) + .72, [...side(-1), ...side(1).reverse()], { low: -.4, invisible: true, nm: 'stranded boat (solid)' }); }
  stars(k, [[111, 2.2, .5], [112, -2.8, .4], [116, 4.8, .55], [120.6, 3.4, .45], [124.6, 1.6, .5]].map(([s, u, z]) => [a + s, u, Y(a + s, u) + .05, z]));
  k.model('kookterrace', a + 61, 9.4, Y(a + 61, 9.4) - .1, 1, { turn: -40, color: C.red });
  for (const [s, u, z, turn] of [[8, -11, 1.7, 15], [10.5, 12, 1.45, 200], [24, -11.6, 1.4, 60], [44, 9.6, 1.25, 185], [57, -11, 1.6, 20], [72.6, 10.6, 1.5, 165], [81.6, -14.8, 1.3, 10], [111, -13.4, 1.7, 0], [110.6, 11.6, 1.4, 190], [119, -10, 1.35, 40]]) k.palm(a + s, u, Y(a + s, u) - .1, { k: z, turn, trunk: true });
  // the boulder on the beach: what lies behind the bend he sees only when he is round it (the palm grows right behind it: any farther off, and he sticks between the two)
  k.model('sunnycliff', a + 69, 9.7, -.6, [7, 6.4, 5.4], { turn: -14, color: COLOR.rock2, nm: 'boulder' }); solid(k, a + 69, 9.7, -.6, [6.2, 6, 4.4], { turn: -14, nm: 'boulder' });
  // and a second one where the brook runs out: from up on the first boards it stands before the arch, so the beach ends there; from the brook on he sees through
  k.model('sunnycliff', a + 107.6, 9.8, -3.4, [7.8, 10, 6.4], { turn: 22, color: COLOR.rock2, nm: 'boulder' }); solid(k, a + 107.6, 9.8, -1.6, [6.8, 7.6, 5], { turn: 22, nm: 'boulder' });
  k.greens(a - 6, a + 86, s => -foot(s) + 1.5, s => -foot(s) + 5, Y, { n: 13 });

  // he may walk into the sea as far as his chin; the rock and the ship hold him
  k.swim(a - 30, b - 2, s => shore(s) + 5, s => shore(s) + 9); k.fence(a - 13, b, 1, { u: s => Math.min(shore(s) + 6.5, mix(5.6, 26, smooth((b - 3 - s) / 15))) });
  k.fence(a - 13, b, -1, { u: [[a, 16], [a + 22, 13], [a + 40, 12.4], [a + 70, 18.4], [a + 90, 17.4], [a + 93.5, 18.5], [a + 96, 21], [a + 102, 21], [a + 104.5, 16.4], [a + 112, 14], [b - 10, 10.6], [b - 4, 6], [b, 5.6]] });
  { const p = k.p(a - 12.6, -18, 0), q = k.p(a - 12.6, 24, 0); k.add({ t: 'coastwall', p: [p[0], -2, p[2]], w: .6, rise: 30, pts: [[0, 0], [r3(q[0] - p[0]), r3(q[2] - p[2])]], nm: 'edge of the course' }); }

  k.start = k.p(a + 2, 0, 2.6); k.add({ t: 'clock', p: k.p(a + 9, 2, 2) }); k.checkpoint(a + 127.4, -2.2, Y(a + 127.4, -2.2), 'Landing Cove');

  // what he meets: crates where he runs on anyway, one crab on open sand, and one before the gold
  k.crate(a + 46.4, -2.2, 2); k.crate(a + 47.6, -2.2, 2); for (const [s, u] of [[60.6, 3.6], [61.8, 3.9]]) k.crate(a + s, u, Y(a + s, u)); k.crate(a + 61.2, 3.75, Y(a + 61.2, 3.75) + .97);
  k.enemy('grunt', a + 57.4, -.2, .86, { range: 2.3 }); k.enemy('grunt', a + 123.4, -.3, Y(a + 123.4, 0) + .03, { range: 2.4 }); k.enemy('grunt', G + 7.4, -9.4, Y(G + 7.4, -9.4) + .02, { range: 1.8 });
  k.crates(G + .4, -17.6, Y(G, -17.6), 2, 2); for (const [s, u] of [[115.6, -3.5], [116.8, -3.5]]) k.crate(a + s, u, Y(a + s, u));
  for (const [s, u] of [[12, 0], [14.4, 0]]) k.fruit(a + s, u, s < 40 ? 2 : .86); for (const [s, u, y] of [[66, .7, 1.2], [70, -.25, 1.7]]) k.fruit(a + s, u, y); for (const [s, u] of [[86, -5.4], [90, -8.6], [94.4, -12]]) k.fruit(a + s, u, Y(a + s, u));
  k.fruit(a + 116.8, .6, Y(a + 116.8, .6) + .5); // (one lies in the boat)
  k.side('behind the white fall', [a + 84.6, -1, 2.8], [{ do: 'run', s: a + 87.6, u: -5.6 }, { do: 'run', s: a + 95, u: -12.4 }, { do: 'run', s: G - .8, u: -16.6 }, { do: 'run', s: G + 6.4, u: -12.4 }, { do: 'run', s: a + 112, u: -5.4 }, { do: 'run', s: a + 126, u: -4.6 }, { do: 'run', s: a + 129, u: 0 }]);
  solid(k, a + 9.6, 7.2, .4, [2, 1.6, 5.2], { turn: 146, nm: 'rowing boat' }); solid(k, a + 61, 9.4, .2, [1.4, 1.2, 1.4], { nm: 'table' });
}, route(k, a, b) {
  k.run(a + 17); short(k, a + 17, a + 21.9, 2); k.run(a + 26); short(k, a + 26, a + 30.9, 2); k.run(a + 36.2); k.hop(a + 36.2, a + 42.2, 2); k.run(a + 60, 1); k.run(a + 64, 1.2); k.run(a + 75, -1.4); k.run(a + 80.6);
  short(k, a + 80.6, a + 85.5, 2.8, { from: 2.1 }); k.run(a + 88.8); short(k, a + 88.8, a + 93.7, 3.5, { from: 2.8 }); k.run(a + 98.8); k.hop(a + 98.8, a + 105.6, .1, { from: 3.5, double: false }); k.run(a + 111, -1); k.run(a + 114, -1.9); k.run(a + 119.6, -1.9); k.run(a + 130);
} };
