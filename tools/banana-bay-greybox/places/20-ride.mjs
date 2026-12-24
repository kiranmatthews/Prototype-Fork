// drop-in · swoop · S S LONG at full speed, the long one through the hole in the headland · the wall over the sea · down to the beach. One breath, no stop, every fall leads on.
// The road follows a brook down the hill and leaps it three times: twice where it crosses under the boards, and at last where it falls into the sea.
import { COLOR, SEA, line, mix, smooth, rand, r3 } from '../coast.mjs';
import { C, W, bunting, piles, rocks, ring, wall, palms, cache, bendwall, sin, max, min, abs } from '../sea.mjs';
import { BUILD, wedge } from '../recipes/board.mjs';
const GOLD = '#dcb27c', GOLD2 = '#c4935f', TURF = '#a4bf6c', EARTH = '#a98a5a';
const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

/**
 * Ground between rows `S` (metres along) and columns `U` (metres across), coloured point by point: `tint(s, u, y)` lists [colour, how much of it] over `color`.
 * `at(s, u)` may move a point of it to another place [s, u]; `only(u)` says which strips between two columns are there at all.
 */
export function land(k, S, U, Y, { color = COLOR.sand, tint = () => [], at = (s, u) => [s, u], only = () => true, nm = 'ground', ...more } = {}) {
  const o = k.p((S[0] + S.at(-1)) / 2, 0, 0), n = U.length, v = [], ix = [], cs = [], own = new Map();
  const dot = (i, j) => { const id = i * n + j; if (!own.has(id)) { const y = Y(S[i], U[j]), [s, u] = at(S[i], U[j]), q = k.p(s, u, y); own.set(id, v.length / 3); v.push(r3(q[0] - o[0]), q[1], r3(q[2] - o[2])); cs.push(...tint(S[i], U[j], y).reduce((c, [h, t]) => c.map((x, e) => mix(x, rgb(h)[e], Math.min(1, max(0, t)))), rgb(color)).map(r3)); } return own.get(id); };
  for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < n; j++) if (only((U[j] + U[j + 1]) / 2)) { const a = dot(i, j), b = dot(i, j + 1), c = dot(i + 1, j), d = dot(i + 1, j + 1); ix.push(a, b, c, b, d, c); }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, tex: 'solid', color: '#ffffff', edgeGrinding: false, nm, ...more });
}
/** Rows from s0 to s1, about `step` apart. */
export const rows = (s0, s1, step = 3.4) => Array.from({ length: Math.ceil((s1 - s0) / step) + 1 }, (_, i, all = Math.ceil((s1 - s0) / step)) => mix(s0, s1, i / all));
/** The pale bottom that makes shallow water turquoise. Its rim sinks away under the sea floor, so it has no edge. */
export function shoal(k, s0, s1, l, r, { y = -2.4, nm = 'pale bottom' } = {}) {
  const S = rows(s0, s1, 5), U = Array.from({ length: 12 }, (_, i) => mix(l, r, i / 11)), rim = (s, u) => Math.min((s - s0) / 12, (s1 - s) / 12, (r - u) / 16, l < -30 ? (u - l) / 12 : 9) + .16 * sin(s * .5 + u * .4);
  return land(k, S, U, (s, u) => mix(-7.6, y + .2 * sin(s * .3 + u * .23), smooth(rim(s, u))), { color: C.pale, nm, tint: (s, u, h) => [[COLOR.deep, smooth((y - .6 - h) / 3)]] });
}
/**
 * The body under the boards of a deck that stands in the water, level with them: nobody gets in there, where he sees nothing and is caught between the ends,
 * and a swimmer's hands find an edge all along it. Where the boards rise, it follows in steps too low to feel.
 */
export function under(k, s0, s1, y, { w = 6.4, u = 0 } = {}) {
  const Y = line(y), at = [s0 + .1, ...(Array.isArray(y) ? y.map(q => q[0]) : []).filter(s => s > s0 + .5 && s < s1 - .5), s1 - .1];
  for (let i = 0; i + 1 < at.length; i++) { const n = Math.max(1, Math.ceil(abs(Y(at[i + 1]) - Y(at[i])) / .2 - .01)); for (let j = 0; j < n; j++) { const a = mix(at[i], at[i + 1], j / n), b = mix(at[i], at[i + 1], (j + 1) / n), top = min(Y(a), Y(b)) - .04; k.add({ t: 'platform', p: k.p((a + b) / 2, u, top / 2 - 1.6), s: [w + .06, top + 3.2, b - a].map(r3), yaw: k.yaw((a + b) / 2), invisible: true, edgeGrinding: false, nm: 'under the boards' }); } }
}

/**
 * A bank of earth that carries the boards of a deck `D` from s0 to s1: nobody gets in under them, where he sees nothing and bumps his head. Upright all round, its sides a hand inside the boards' edges (flush with them, whoever steps off is thrown along them; further in, he is caught between it and the posts).
 */
function bank(k, s0, s1, D, { w = 7.3, foot = 2.6, color = EARTH, nm = 'bank under the boards' } = {}) {
  const Y = line(D), h = w / 2, o = k.p((s0 + s1) / 2, 0, 0), S = rows(s0, s1, 1.8).map(s => [s, h]);
  const ringed = [...S.map(([s, q]) => [s, -q]), ...S.map(([s, q]) => [s, q]).reverse()], v = [], ix = [], cs = [], dot = (s, u, y, c) => { const q = k.p(s, u, y); v.push(r3(q[0] - o[0]), r3(y), r3(q[2] - o[2])); cs.push(...rgb(c).map(r3)); return v.length / 3 - 1; };
  ringed.forEach(([s, u], i) => { const [p, q] = ringed[(i + 1) % ringed.length], a = dot(s, u, Y(s) - .1, color), b = dot(p, q, Y(p) - .1, color), c = dot(s, u, Y(s) - foot - 2, GOLD2), d = dot(p, q, Y(p) - foot - 2, GOLD2); ix.push(a, b, c, b, d, c); });
  for (let i = 0; i + 1 < S.length; i++) { const [a, b, c, d] = [[S[i][0], -S[i][1]], [S[i][0], S[i][1]], [S[i + 1][0], -S[i + 1][1]], [S[i + 1][0], S[i + 1][1]]].map(([s, u]) => dot(s, u, Y(s) - .1, color)); ix.push(a, b, c, b, d, c); }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, tex: 'solid', color: '#ffffff', edgeGrinding: false, solidSides: true, flatShading: true, nm });
}

/** A box in which the lens stands high over him and looks steeply down: for the yard, whose walls are higher than the lens behind him would be. [s0, s1] along, [u0, u1] across, up to the height `y1`. */
export function lookDown(k, s0, s1, u0, u1, y1, { down = 63, far = 13, ease = 3, y = 2.8, nm = 'The yard seen from above' } = {}) {
  const s = (s0 + s1) / 2, u = (u0 + u1) / 2, t = down * Math.PI / 180; k.add({ t: 'camnode', cameraView: true, cameraPresentationOnly: true, p: k.p(s, u, (y1 - 20) / 2), s: [u1 - u0, y1 + 20, s1 - s0].map(r3), yaw: k.yaw(s), radius: ease, cameraPosition: k.p(s - Math.cos(t) * far, u, y + sin(t) * far), cameraTarget: k.p(s, u, y), cameraFollowDistance: far, cameraKeepDistance: true, nm });
}

/** The way of a brook, drawn through [[s, u, half its width, how fine], …]. */
function flow(way) {
  const P = [], q = i => way[min(way.length - 1, max(0, i))];
  for (let i = 0; i + 1 < way.length; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(j => q(i + j)), n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / (b[3] ?? 1.5)); for (let j = 0; j < n; j++) { const t = j / n; P.push([0, 1, 2].map(e => b[e] + .5 * t * (c[e] - a[e] + t * (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e] + t * (3 * (b[e] - c[e]) + d[e] - a[e]))))); } }
  return [...P, q(way.length)];
}
/** Running water along the way `P`: it lies on the land `on`, and falls where that falls. */
function brook(k, on, P, s0, s1) {
  const T = on.flatMap(c => Array.from({ length: c.indices.length / 3 }, (_, i) => [0, 1, 2].map(j => { const q = c.indices[i * 3 + j] * 3; return [c.p[0] + c.vertices[q], c.vertices[q + 1], c.p[2] + c.vertices[q + 2]]; })));
  const high = (x, z) => T.reduce((y, [a, b, c]) => { const [bx, bz, cx, cz, px, pz] = [b[0] - a[0], b[2] - a[2], c[0] - a[0], c[2] - a[2], x - a[0], z - a[2]], d = bx * cz - bz * cx, s = (px * cz - pz * cx) / d, t = (bx * pz - bz * px) / d; return s >= 0 && t >= 0 && s + t <= 1 ? max(y, a[1] + s * (b[1] - a[1]) + t * (c[1] - a[1])) : y; }, SEA);
  const n = P.length - 1, no = s => Math.round((s - s0) / (s1 - s0) * n), at = (s, j) => { const i = no(s), [p, q, w] = P[i], [a, b] = P[max(0, i - 1)], [c, d] = P[min(n, i + 1)], L = Math.hypot(c - a, d - b); return [p - (d - b) / L * w * j, q + (c - a) / L * w * j]; };
  const Y = (s, j) => { const [x, , z] = k.p(...at(s, j), 0); return max(...[[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]].map(([e, f]) => high(x + e, z + f))) + .07; }, S = P.map((_, i) => mix(s0, s1, i / n)), mid = S.map(s => Y(s, 0));
  return land(k, S, [-1, -.5, 0, .5, 1], Y, { at, color: '#8fdde2', nm: 'brook', solid: false, castShadow: false, doubleSided: true, opacity: .86, tint: (s, j) => { const i = no(s), a = max(0, i - 1), b = min(n, i + 1), steep = (mid[a] - mid[b]) / Math.hypot(P[b][0] - P[a][0], P[b][1] - P[a][1]); return [[C.foam, max(.85 * smooth((abs(j) - .6) / .4), .5 * smooth((sin(i * .9 + j * 2) - .5) / .3), .9 * smooth((steep - .5) / .6))]]; } });
}

/** The three jumps of the ride, for the player who tries it out; `m` counts from the start of the ride. */
const leaps = (m, z) => [{ do: 'leap', s: m(84), to: m(88.6), y: 9.1, board: true }, { do: 'leap', s: m(117), to: m(121.8), y: 6.2, board: true }, { do: 'leap', s: z(152), to: z(172.5), y: 1.9, how: 'none', board: true }];

export default { id: 'ride', name: 'The Long Ride Home', spine: [[28, -50], [18, 0], [40, -68], [30, 10], [24, 0], [26, 34], [65, 0], [38, 54], [14, 0]], parts(k, a, b) {
  const m = v => a + v, z = v => a + 28.5 + v; // (`z`: from the last corner on)
  // the road: each deck starts high over its terrace and comes down to meet the turf, so whoever falls off runs on beside it and is back on the boards at its end
  const D1 = [[m(9.4), 18], [m(12), 17.9], [m(27), 16.6]], D2 = [[m(44), 15.6], [m(49), 15.5], [m(79), 12.3], [m(84), 12.2]], D3 = [[m(88.6), 11.1], [m(112), 8.9], [m(117), 8.8]], D4 = [[m(121.8), 7.7], [m(137), 6.6], [z(139), 5.7], [z(152), 5.6]], D5 = [[z(172.5), 2], [b, 1.6]], deck = { w: 7.4 };
  W(k, m(9.4), m(27.05), D1, { ...deck, base: 12.6 }); BUILD.crossing(k, m(31), 16.6, { far: 2 }); W(k, m(43.95), m(84), D2, { ...deck, base: 11.4 }); W(k, m(88.6), m(117), D3, { ...deck, base: 8 }); W(k, m(121.8), z(152), D4, { ...deck, base: 4.8 });
  const n5 = Math.ceil((b - z(172.5)) / 3.2), left = line([[z(190), 7.5], [z(200), 5], [z(207), 3.5]]), right = line([[z(186), 7.5], [z(197), 5]]), wide = s => left(s) + right(s); W(k, z(172.5), b, D5, { u: s => (right(s) - left(s)) / 2, w: 15, widths: Array.from({ length: n5 + 1 }, (_, i) => r3(wide(mix(z(172.5), b, i / n5)))), ends: [1, 0], base: -3 }); under(k, z(172.5), z(189), line(D5)(z(189)), { w: 15 }); // (wide where the long one comes down; its right side runs in under the wall)
  bank(k, m(9.6), m(26.9), D1, { foot: 3.4 });
  k.net(m(9.35), 0, 18, 4.7, 6.8); for (const u of [-5, 5]) k.net(m(27), u, 16.6, 3.9, 2.8); k.pennants(m(40), 15.6, { w: 6 }); // (whoever misses the first deck, or falls off it, runs on and is up again)
  for (const [s, y] of [[84, 12.2], [117, 8.8]]) wedge(k, m(s), y, { len: 2.6, rise: .26, w: 6.8, color: COLOR.pipe }); // (so low that nobody has to press anything, and whoever does flies)
  // a rail over each short gap, out of the turf and back down to it, with crates between the two: the way for whoever leaves the boards. They stand well clear of them, for whoever rides into the end of a rail falls
  const Q = [[[m(78.5), 12], [m(81.5), 13], [m(85), 12.9], [m(92), 11]], [[m(111.5), 8.8], [m(114.5), 9.7], [m(118), 9.6], [m(125), 7.7]]]; Q.forEach((q, i) => k.rail(q[0][0], q[3][0], q, { u: i ? 6.4 : -6.4 })); // (the first on the left, the second on the right: whoever wants both crosses the boards in between)
  // three terraces, each ending in a step of rock under a brink: a hand behind it, or whoever rolls off is set down on the ledge instead of flying.
  // On the land side a bank of rock with the hill above it, on the sea side a rim of rock: that is where the course ends.
  const T = [[3, 83.9, 13.3, 11.8], [83.9, 116.9, 9.4, 8.1], [116.9, 179.5, 6, 5.1]], R = line([...D2, ...D3, ...D4]), U = [-44, -34, -26, -20, -16.4, -15.6, -14.8, -14.2, -11, -8.4, -6.6, -4.6, -3.9, -3.45, 0, 3.45, 3.9, 4.6, 6.6, 8.4, 10.4, 11, 11.7, 12.6, 13.4, 15, 17.5];
  const cove = s => 7.5 * smooth((s - z(116)) / 33), rock = u => u < -14.2 && u > -16.4 || u > 11, wave = (s, i) => sin(s * .43 + i * 2) + .6 * sin(s * 1.13 + i); // (the brook has washed a cove into the last one)
  const P = flow([[61, -34, .8], [57, -27, 1], [54, -20.5, 1.1], [52.7, -16.8, 1.2, .3], [52.6, -13.6, 1.2], [54.4, -11.4, 1.1], [59, -10.2, 1.1], [67, -9.6, 1.1], [75, -10.2, 1.1], [82.4, -9.7, 1.1, .7], [83.8, -9.6, 1.1, .25], [84.8, -9.5, 1.1, .5], [86.4, -7.4, 1.2], [86.5, 6, 1.2, .7], [87.7, 8.4, 1.1, .8], [90.4, 9.6, 1.1], [97, 9, 1.1], [106, 9.6, 1.1], [115.4, 9.2, 1.1, .7], [116.8, 9.2, 1.1, .25], [117.8, 9.1, 1.1, .5], [119.4, 7, 1.2], [119.5, -6, 1.2, .7], [120.8, -8.6, 1.1, .8], [123.4, -9.9, 1.1], [130, -10.2, 1.1], [136, -11, 1.1], [142, -12.6, 1.1]].map(([s, ...q]) => [m(s), ...q])), P2 = flow([[127, -12.4, 1], [133, -10.6, 1.1], [139, -11.6, 1.1], [143.2, -12.2, 1.1, .25], [145, -12.2, 1.4, .5], [146, -12.2, 1.4]].map(([s, ...q]) => [z(s), ...q])), wet = (s, u) => smooth((2.9 - min(...[...P, ...P2].map(([p, q]) => Math.hypot(p - s, q - u)))) / 1.6), on = [];
  const ground = (s, u, i = max(0, T.findIndex(([, e]) => s <= m(e) + .001))) => {
    const [s0, s1, y0, y1] = T[i], floor = mix(y0, y1, (s - m(s0)) / (s1 - s0)) + .1 * sin(s * .5 + u), high = 3.2 + .5 * wave(s, i), from = m([44.2, 88.6, 121.8][i]), up = (R(s) + (abs(u) < 3.6 ? -.07 : .03) - floor) * (s > from + .3), broad = (1.4 + 1.7 * max(0, min(2, up))) * (i ? 1 : mix(.3, 1, smooth((s - m(44)) / 14)));
    if (u > 11) return u > 14 ? -3.4 : u > 13 ? floor * .4 - 1.6 : floor + (u > 12 ? .7 : 1.15) + .3 * wave(s * 1.3, i); if (u < -16) return floor + high + 7 * smooth((-u - 17) / 24); if (u < -14.5) return floor + high * (u < -15.2 ? .84 : .4);
    return floor + max(0, up) * (1 - smooth((abs(u) - 4.6) / broad)); // (level with the boards for a metre beside them, even a little higher: at an edge that stands up, whoever steers back trips or is held off. At the two leaps the brook has cut a ditch across the whole width, and the boards go on upon a dam with an upright front; left and right of it whoever fell in runs on on the level)
  };
  T.forEach(([s0, s1], i) => {
    const jag = (s, u, q) => rock(u) ? (rand('jag', i, r3(s), u, q) - .5) * .9 : 0, at = (s, u) => [(i === 2 && u < -8 ? s - cove(s) * smooth((-u - 8) / 4) : s) + (s > m(s0) && s < m(s1) ? jag(s, u, 1) : 0), u + (abs(u) > 11.1 && u > -30 ? .5 * wave(s, i) : 0) + jag(s, u, 2) * .7], S = [...rows(m(s0), m(s1)), ...[44.48, 44.52, 47, 50.6, 85.2, 87.2, 88.88, 88.92, 118.2, 120.4, 122.08, 122.12, 137].map(m).filter(s => s > m(s0) && s < m(s1))].sort((p, q) => p - q);
    on.push(land(k, S, U, (s, u) => ground(s, u, i), { at, only: u => !rock(u), color: TURF, nm: 'terrace', tint: (s, u) => [['#c7cf86', .6 * smooth((abs(u) - 6) / 4)], ['#86a660', .8 * smooth((-u - 17) / 8)], [EARTH, .8 * smooth((2.4 - abs(s - m(s1))) / 2.4)], [COLOR.sand, .75 * wet(s, u)]] }));
    on.push(land(k, S, U, (s, u) => ground(s, u, i), { at, only: rock, color: GOLD, nm: 'bank and rim of rock', flatShading: true, tint: (s, u) => [[GOLD2, rand('tone', i, s, u) * .8]] }));
    { const f = m([44.48, 88.88, 122.08][i]), V = U.filter(u => abs(u) < (i ? 9.6 : 7) && abs(u) !== 3.45); on.push(land(k, [f - .06, f - .05, f + .06], V, (s, u) => s < f - .055 ? ground(f - .4, u) - .4 : max(ground(f + .1, u), ground(f - .4, u) - .2) + (s < f ? .02 : .01), { color: GOLD2, nm: 'front of the dam', flatShading: true, solidSides: true, tint: (s, u, y) => [[EARTH, .7], [TURF, s > f ? .8 : 0]] })); }
    const lip = u => ground(m(s1), u), low = u => i === 2 || u > 13 ? -3.4 : min(lip(u), ground(m(s1) + .8, u) - .3);
    on.push(land(k, [m(s1), m(s1) + .12, m(s1) + .13], U, (s, u) => s > m(s1) + .125 ? low(u) : lip(u) - (s - m(s1)), { at: (s, u) => { const q = at(m(s1), u); return [q[0] + min(.12, s - m(s1)), q[1]]; }, color: GOLD2, nm: 'step of rock', flatShading: true, solidSides: true })); // (dead upright: then it holds whoever turns back at its foot, and nobody rides down its face)
  });
  brook(k, on, P, m(50), m(142)); brook(k, on, P2, z(127), z(146)); ring(k, z(145.2), -12.2, 4, 3); // (in between it runs through the rock)
  // water: a turquoise pool under the long one, open to the sea behind the headland
  shoal(k, z(142), b + 4, -26, 58); k.swim(z(142), b + 2, [[z(142), -20], [z(157), -20], [z(158), -9.6], [z(172), -9.6], [z(178), -4.4], [b - 12, -4.4], [b - 5, -19]], [[z(151), 10], [z(172), 10], [z(178), 40]]);
  k.fence(m(2), z(151), -1, { u: [[m(121), 13.8], [m(138), 6.3], [m(157), 6.3], [m(163), 13.8], [z(143), 13.8], [z(144), 20]], y: 0 }); k.fence(m(2), z(197), 1, { u: [[m(56), 10.2], [m(61), 8.8], [m(80), 8.8], [m(85), 10.2], [z(147), 10.2], [z(155), 7.4], [z(170), 7.4], [z(173), 7.9], [z(186), 7.9], [z(197), 5.4]], y: -4 }); k.fence(z(197), b - 1, 1, { u: 8.3, y: -4 }); k.fence(z(151), b - 1, -1, { u: [[z(157), 20], [z(158), 9.6], [z(171), 9.6], [z(173), 7.9], [z(190), 7.9], [z(200), 5.35], [z(207), 3.85], [b - 10, 3.85], [b - 5, 17]], y: -4 });
  // the long one: a pad and a kicker over the cleft where the brook falls into the sea, and through the hole in the headland; behind the fall lies the gold
  k.add({ t: 'speedpad', p: k.p(z(143), 0, line(D4)(z(143)) + .04), s: [6.4, .1, 5], yaw: k.yaw(z(143)), speed: 33, cycle: 1.6, nm: 'speed pad' }); wedge(k, z(152), 5.6, { len: 6, rise: 2, w: 7.2, color: COLOR.pipe }); k.pennants(z(152), 6.6, { w: 7.4 });
  k.model('treehousecavearch', z(163), 0, -3, [42, 27, 10], { color: GOLD2, nm: 'hole in the headland' });
  rocks(k, 'coastv2buttress', [[z(165.5), 21, -4, 14, 19, 14, 20, GOLD], [z(150), -34, -3, 24, 27, 18, 80, GOLD], [z(170), -26, -3, 24, 31, 20, 70, GOLD2]]);
  land(k, rows(z(143), z(157), 3.5), [-23, -19, -16, -14, -12, -10], (s, u) => mix(-2.8, .5 + .1 * sin(s + u), smooth((-u - 11) / 4.4)), { color: COLOR.wetsand, nm: 'sand behind the fall', beachSand: true });
  cache(k, z(150), -20, .4, { w: 11, h: 9, y1: 17, wide: 8, out: 6, color: GOLD2 });
  lookDown(k, z(140.5), z(158.5), -23, -9.6, 4.2, { y: 1.4, ease: 2.6, nm: 'The gold seen from above' });
  // the corner before it: a rock on the inside, which keeps pad, leap and arch for later, and ropes that lead whoever is carried wide back onto the pad
  rocks(k, 'coastv2buttress', [[m(144), -15, -1, 22, 27, 17, 80, GOLD], [m(155), -14.8, -1, 17, 21, 16, 60, GOLD2], [m(133), -14.6, 1, 15, 13, 9, 95, GOLD2]]);
  k.railing(m(157), z(151.7), D4, [[m(168), 3.55]].concat([[m(157), 7.4]]).sort((p, q) => p[0] - q[0]), { high: 1.1 }); k.railing(m(164), z(151.7), D4, [[m(164), -6], [m(169), -3.55]], { high: 1.1 });
  // the last headland: rock on the inside, the orange wall on the outside, water under both
  bendwall(k, z(197), b - 4, 1, D5, { rails: false }); k.railing(z(172.9), b, D5, [[z(190), -7.35], [z(200), -4.85], [z(207), -3.35]], { high: 1.1 }); k.railing(z(172.9), z(197), D5, [[z(186), 7.35], [z(197), 4.9]], { high: 1.1 });
  rocks(k, 'coastv2buttress', [[z(190), -21, -3, 22, 22, 20, 80, GOLD], [z(214), -15.6, -3, 24, 27, 22, 70, GOLD2], [z(231), -15, -3, 22, 23, 20, 80, GOLD], [z(222), -30, -3, 34, 34, 26, 90, GOLD2]]);
  rocks(k, 'treehousemossrock', [[z(189), -10.5, -1.6, 7, 3.4, 5, 10, C.wet], [z(209), -6.6, -1.6, 8, 3.2, 5, 80, C.wet2], [z(224), -6.8, -1.6, 9, 3, 5, 95, C.wet]]);
  rocks(k, 'treehousemossrock', [[z(196.2), 7.9, -2.6, 5.8, 8.6, 5, 0, C.wet2]]); // (the wall grows out of a rock)
  // the hill: its cliff behind, a rock on the inside of the swoop that keeps the rest of the ride for later, the shack where the boards are kept
  wall(k, m(-2), m(138), { u: 36, h: 24, base: 6, step: 13, size: 1.2, green: .5, back: true, color: GOLD, color2: GOLD2 });
  rocks(k, 'coastv2buttress', [[m(69), 17.2, -4, 20, 25, 16, -70, GOLD], [m(78), 17, -4, 15, 19, 14, -100, GOLD2]]);
  palms(k, ground, [[m(33), -18.5, 2.1], [m(38), -21, 1.4], [m(56), -18, 2.4], [m(61), -20, 1.6], [m(93), -18, 2], [m(111), -17.6, 2.3], [m(51), 11.4, 1.7], [m(103), 11.6, 1.9], [m(107), 12, 1.3], [m(136), 11.6, 1.8]]);
  for (const [s, u, y, big] of [[192, -10.4, 21, 1.6], [192.2, 10, 20.8, 1.4], [69.5, 15.4, 19.3, 1.6], [73, 18.4, 18.8, 1.2]]) k.palm(m(s), u, y, { k: big });
  k.model('trialsv2porchhut', m(20), -18.5, 15.6, 1.35, { turn: 62, color: COLOR.hut, nm: 'board shack' });
  { const no = u => Math.round(u / 4), foot = u => [m(10 + 1.2 * no(u)), -19.4 + 1.2 * no(u)], broad = (s, u) => (u - no(u) * 4) * .42 * sin(Math.PI * mix(.06, .97, s - m(12))) ** .6; // five boards stuck in the turf before it, all in one skin
    land(k, [0, .06, .2, .5, .8, .94, 1].map(t => m(12) + t), [0, 1, 2, 3, 4].flatMap(i => [i * 4 - 1, i * 4 + 1]), (s, u) => ground(...foot(u)) - .4 + 4.2 * (s - m(12)), { at: (s, u) => [foot(u)[0] + .4 * (s - m(12)) + broad(s, u), foot(u)[1] + broad(s, u)], only: u => abs(u - no(u) * 4) < .5, tint: (s, u) => [[[C.red, C.yellow, C.teal, C.white, C.red][no(u)], 1]], solid: false, doubleSided: true, castShadow: true, nm: 'boards to borrow' }); }
  piles(k, [[m(27.6), -6.3, 24.9], [m(27.6), 6.3, 24.9]], { base: 12, t: .3 }); bunting(k, [m(27.6), -6.3, 24.7], [m(27.6), 6.3, 24.7], { sag: 1, n: 12 }); // (so high that the camera goes under it)
  // what he takes on the way
  for (const [s, u] of [[15, -2.6], [16.2, -2.6]]) k.crate(m(s), u, line(D1)(m(s))); for (const u of [-1.3, 0, 1.3]) k.crate(m(57), u, line(D2)(m(57))); for (const [s, u] of [[101, -8], [102.3, -8.6], [103.6, -8]]) k.crate(m(s), u, ground(m(s), u)); for (const s of [147.5, 149, 150.5, 152]) k.crate(z(s), -17.4, .5);
  for (const u of [-1.3, 0, 1.3]) { k.crate(z(120), u, line(D4)(z(120))); k.crate(z(247), u, line(D5)(z(247))); }
  for (const s of [50, 54, 60, 64, 68]) k.fruit(m(s), 0, line(D2)(m(s))); k.arc(m(83), m(93), 12.4, 10.7, { n: 3, up: 1.7 }); k.arc(m(116), m(126.5), 9, 7.3, { n: 3, up: 1.7 }); for (const [d, y] of [[3.9, 9.3], [8.1, 9.6], [12.3, 9.3], [16.5, 8.1], [23.5, 4.2]]) k.fruit(z(152 + d), 0, y);
  for (const s of [82, 85, 88]) k.fruit(m(s), -6.4, line(Q[0])(m(s))); for (const s of [115, 118, 121]) k.fruit(m(s), 6.4, line(Q[1])(m(s)));
  for (let s = 208; s <= 232; s += 4) k.fruit(z(s), 5.4, line(D5)(z(s)) + 1); // (high on the wall)
  k.checkpoint(m(72), -2.2, line(D2)(m(72)), 'The drop'); k.checkpoint(z(202), -2.2, line(D5)(z(202)), 'Round the headland');
}, route(k, a, b) {
  const m = v => a + v, z = v => a + 28.5 + v, ride = (to, how = 'up', s) => k.do({ do: 'cruise', s: m(s ?? to - 4), to: m(to), how, board: true });
  k.hop(m(6), m(11), 18); k.do({ do: 'crossing', lip: m(31), out: m(40), board: true }); ride(76, 'up', 47); leaps(m, z).forEach(q => k.do(q)); k.do({ do: 'bendwall', s: z(202), to: z(244), side: 1, board: true });
  // the other ways: along the rails, and down to the gold behind the fall and out by the pool
  k.side('ride: the rails', [m(48), 0, 15.5], [{ do: 'grind', s: m(78.5), to: m(92), u: -7.3, board: true }, { do: 'grind', s: m(111.5), to: m(125), u: 7.3, board: true }, { do: 'ride', s: z(182), line: [[m(126), 6.4], [m(138), -1], [z(182), 0]], board: true }]);
  k.side('ride: the gold behind the fall', [m(156), 0, 6], [{ do: 'run', s: z(134), u: -7 }, { do: 'run', s: z(143), u: -9.4 }, { do: 'swim', s: z(151), u: -12.4 }, { do: 'run', s: z(147.6), u: -17 }, { do: 'run', s: z(152), u: -17 }, { do: 'swim', s: z(155.5), u: -8.4 }, { do: 'out', s: z(173.1), u: 0, y: 2 }]);
} };
