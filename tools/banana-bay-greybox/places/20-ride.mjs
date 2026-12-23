// drop-in · swoop · S S LONG at full speed, the long one through the hole in the headland · the wall over the sea · down to the beach. One breath, no stop, every fall leads on.
import { COLOR, SEA, curve, line, mix, smooth, rand, r3 } from '../coast.mjs';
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
/** Keeps a swimmer from getting in under the boards of a deck that stands in the water: down there he sees nothing and is caught between its ends. */
export function under(k, s0, s1, y, { w = 6.4, u = 0 } = {}) {
  if (s1 - s0 > 20) return k.fence(s0 + w / 2, s1 - w / 2, 1, { u, y: -4, h: y + 3.4, thick: w + .2, nm: 'under the boards' }); // (it follows a bend, and its ends are round)
  return k.add({ t: 'platform', p: k.p((s0 + s1) / 2, u, y / 2 - 1.8), s: [w, y + 2.4, s1 - s0 - 2.6].map(r3), yaw: k.yaw((s0 + s1) / 2), invisible: true, edgeGrinding: false, nm: 'under the boards' });
}

/** The three jumps of the ride, for the player who tries it out; `m` counts from the start of the ride. */
export const leaps = m => [{ do: 'leap', s: m(84), to: m(88.6), y: 9.1, board: true }, { do: 'leap', s: m(117), to: m(121.8), y: 6.2, board: true }, { do: 'leap', s: m(152), to: m(162), y: 1.9, how: 'none', board: true }];

export default { id: 'ride', name: 'The Long Ride Home', spine: [[28, -50], [20, 0], [38, -52], [30, 10], [70, 0], [40, 62], [14, 0]], parts(k, a, b) {
  const m = v => a + v;
  // the road: each deck starts high over its terrace and comes down to meet the turf, so whoever falls off runs on beside it and is back on the boards at its end
  const D1 = [[m(9.4), 18], [m(12), 17.9], [m(27), 16.6]], D2 = [[m(44), 15.6], [m(49), 15.5], [m(79), 12.3], [m(84), 12.2]], D3 = [[m(88.6), 11.1], [m(112), 8.9], [m(117), 8.8]], D4 = [[m(121.8), 7.7], [m(137), 6], [m(152), 5.6]], D5 = [[m(162), 2], [b, 1.6]], deck = { w: 7.4 };
  W(k, m(9.4), m(27.05), D1, { ...deck, base: 12.6 }); BUILD.crossing(k, m(31), 16.6, { far: 2 }); W(k, m(43.95), m(84), D2, { ...deck, base: 11.4 }); W(k, m(88.6), m(117), D3, { ...deck, base: 8 }); W(k, m(121.8), m(152), D4, { ...deck, base: 4.8 });
  W(k, m(162), m(180), [D5[0], [m(180), line(D5)(m(180))]], { w: 10, base: -3 }); W(k, m(180), b, [[m(180), line(D5)(m(180))], D5[1]], { w: 7, base: -3 }); under(k, m(162), m(180), 1.7, { w: 10 }); under(k, m(180), b, 1.5, { w: 7 });
  for (const [s, y] of [[84, 12.2], [117, 8.8]]) wedge(k, m(s), y, { len: 2.6, rise: .26, w: 6.8, color: COLOR.pipe }); // (so low that nobody has to press anything, and whoever does flies)
  // a rail over each short gap, out of the boards and back down to them: the other way across
  const Q = [[[m(78), 12.3], [m(81.5), 13.2], [m(85), 13.1], [m(92), 11.6]], [[m(111), 8.9], [m(114.5), 9.8], [m(118), 9.7], [m(125), 8.1]]]; Q.forEach((q, i) => k.rail(q[0][0], q[3][0], q, { u: i ? 2.4 : -2.4 }));
  // three terraces, each ending in a step of rock under a brink: a hand behind it, or whoever rolls off is set down on the ledge instead of flying.
  // On the land side a bank of rock with the hill above it, on the sea side a rim of rock: that is where the course ends.
  const T = [[3, 83, 13.3, 11.8], [83, 116, 10.1, 8.4], [116, 151, 6.8, 5.2]], R = line([...D2, ...D3, ...D4]), U = [-44, -34, -26, -20, -16.4, -15.6, -14.8, -14.2, -11, -8, -5.8, -3.6, 0, 3.6, 5.8, 8, 10.4, 11, 11.7, 12.6, 13.4, 15, 17.5];
  const cove = s => 7.5 * smooth((s - m(116)) / 33), rock = u => u < -14.2 && u > -16.4 || u > 11, wave = (s, i) => sin(s * .43 + i * 2) + .6 * sin(s * 1.13 + i); // (the brook has washed a cove into the last one)
  const ground = (s, u) => {
    const i = max(0, T.findIndex(([, e]) => s <= m(e) + .001)), [s0, s1, y0, y1] = T[i], floor = mix(y0, y1, (s - m(s0)) / (s1 - s0)) + .1 * sin(s * .5 + u), high = 3.2 + .5 * wave(s, i), up = s > m(46) ? R(s) - .2 - floor : 0;
    if (u > 11) return u > 14 ? -3.4 : u > 13 ? floor * .4 - 1.6 : floor + (u > 12 ? .7 : 1.15) + .3 * wave(s * 1.3, i); if (u < -16) return floor + high + 7 * smooth((-u - 17) / 24); if (u < -14.5) return floor + high * (u < -15.2 ? .84 : .4);
    return floor + max(0, up) * smooth((2.9 - up) / 1.1) * (1 - smooth((abs(u) - 3.6) / 2.6));
  };
  T.forEach(([s0, s1], i) => {
    const jag = (s, u, q) => rock(u) ? (rand('jag', i, r3(s), u, q) - .5) * .9 : 0, at = (s, u) => [(i === 2 && u < -8 ? s - cove(s) * smooth((-u - 8) / 4) : s) + (s > m(s0) && s < m(s1) ? jag(s, u, 1) : 0), u + (abs(u) > 11.1 && u > -30 ? .5 * wave(s, i) : 0) + jag(s, u, 2) * .7], S = rows(m(s0), m(s1));
    land(k, S, U, ground, { at, only: u => !rock(u), color: TURF, nm: 'terrace', tint: (s, u) => [['#c7cf86', .6 * smooth((abs(u) - 6) / 4)], ['#86a660', .8 * smooth((-u - 17) / 8)], [EARTH, .8 * smooth((2.4 - abs(s - m(s1))) / 2.4)]] });
    land(k, S, U, ground, { at, only: rock, color: GOLD, nm: 'bank and rim of rock', flatShading: true, tint: (s, u) => [[GOLD2, rand('tone', i, s, u) * .8]] });
    const lip = u => ground(m(s1), u), low = u => i === 2 || u > 13 ? -3.4 : min(lip(u), ground(m(s1) + .8, u) - .3);
    land(k, [m(s1), m(s1) + .12, m(s1) + .8], U, (s, u) => s === m(s1) ? lip(u) : mix(lip(u), low(u), s === m(s1) + .12 ? .42 : 1), { at: (s, u) => { const q = at(m(s1), u); return [q[0] + s - m(s1), q[1]]; }, color: GOLD2, nm: 'step of rock', flatShading: true, solidSides: true });
  });
  // water: a turquoise pool under the long one, open to the sea behind the headland
  shoal(k, m(142), b + 4, -26, 58); k.swim(m(142), b + 2, [[m(142), -20], [m(157), -20], [m(158), -9.6], [m(164), -9.6], [m(170), -4.4], [b, -4.4]], [[m(151), 10], [m(164), 10], [m(168), 40]]);
  k.fence(m(2), m(151), -1, { u: [[m(100), 13.8], [m(143), 13.8], [m(144), 20]], y: 0 }); k.fence(m(2), m(153), 1, { u: 10.8, y: 0 }); k.fence(m(153), b + 2, 1, { u: [[m(153), 10.8], [m(156), 9.8], [m(164), 9.8], [m(168), 26]], y: -4 }); k.fence(m(151), b + 2, -1, { u: [[m(157), 20], [m(158), 9.6], [m(164), 9.6], [m(168), 5.4], [m(178.6), 5.4], [m(181.4), 4.1], [b, 4.1]], y: -4 });
  // the long one: a pad and a kicker over the cleft where the brook falls into the sea, and through the hole in the headland; behind the fall lies the gold
  BUILD.launch(k, m(152), 10, 5.6, { down: 3.6, w: 7.4, kick: null, run: 15 }); wedge(k, m(152), 5.6, { len: 3, rise: .6, w: 6.6, color: COLOR.pipe }); k.pennants(m(152), 5.6, { w: 7.4 });
  k.model('treehousecavearch', m(160.5), 0, -3, [42, 27, 10], { color: GOLD2, nm: 'hole in the headland' });
  rocks(k, 'coastv2buttress', [[m(163), 21, -4, 14, 19, 14, 20, GOLD], [m(150), -31, -3, 24, 27, 18, 80, GOLD], [m(167), -26, -3, 24, 31, 20, 70, GOLD2]]);
  land(k, rows(m(143), m(157), 3.5), [-23, -19, -16, -14, -12, -10], (s, u) => mix(-2.8, .5 + .1 * sin(s + u), smooth((-u - 11) / 4.4)), { color: COLOR.wetsand, nm: 'sand behind the fall', beachSand: true });
  cache(k, m(150), -20, .4, { w: 11, h: 9, y1: 17, wide: 8, out: 6, color: GOLD2 });
  // the last headland: rock on the inside, the orange wall on the outside, water under both
  bendwall(k, m(180), b - 4, 1, D5, { rails: false }); k.railing(m(168), b, D5, [[m(168), -4.9], [m(178.6), -4.9], [m(181.4), -3.5], [b, -3.5]], { high: 1.1 });
  rocks(k, 'coastv2buttress', [[m(185), -15, -3, 24, 22, 20, 80, GOLD], [m(200), -15.6, -3, 24, 27, 22, 70, GOLD2], [m(216), -15, -3, 22, 23, 20, 80, GOLD], [m(208), -30, -3, 34, 34, 26, 90, GOLD2]]);
  rocks(k, 'treehousemossrock', [[m(182), -7, -1.6, 7, 3.4, 5, 10, C.wet], [m(193), -6.6, -1.6, 8, 3.2, 5, 80, C.wet2], [m(208), -6.8, -1.6, 9, 3, 5, 95, C.wet], [m(222), -6.6, -1.6, 7, 3.3, 5, 60, C.wet2]]);
  // the hill: its cliff behind, a rock on the inside of the swoop that keeps the rest of the ride for later, the shack where the boards are kept
  wall(k, m(-2), m(138), { u: 36, h: 24, base: 6, step: 13, size: 1.2, green: .5, back: true, color: GOLD, color2: GOLD2 });
  rocks(k, 'coastv2buttress', [[m(67), 18, -4, 20, 25, 16, -70, GOLD], [m(79), 18, -4, 15, 19, 14, -100, GOLD2]]);
  palms(k, ground, [[m(33), -18.5, 2.1], [m(38), -21, 1.4], [m(56), -18, 2.4], [m(61), -20, 1.6], [m(93), -18, 2], [m(107), -19.5, 1.5], [m(111), -17.6, 2.3], [m(128), -18.5, 1.8], [m(51), 11.4, 1.7], [m(103), 11.6, 1.9], [m(107), 12, 1.3], [m(136), 11.6, 1.8]]);
  for (const [s, u, y, z] of [[160, -10, 22.2, 1.7], [161, 1, 22.6, 1.2], [160, 10, 21.2, 1.4], [66, 17, 20.6, 1.6], [70, 20, 20.4, 1.2]]) k.palm(m(s), u, y, { k: z });
  k.model('trialsv2porchhut', m(20), -18.5, 15.6, 1.35, { turn: 62, color: COLOR.hut, nm: 'board shack' });
  piles(k, [[m(27.6), -6.3, 23.6], [m(27.6), 6.3, 23.6]], { base: 12, t: .3 }); bunting(k, [m(27.6), -6.3, 23.4], [m(27.6), 6.3, 23.4], { sag: 1, n: 12 });
  // what he takes on the way
  for (const [s, u] of [[15, -2.6], [16.2, -2.6]]) k.crate(m(s), u, line(D1)(m(s))); for (const u of [-1.3, 0, 1.3]) k.crate(m(57), u, line(D2)(m(57))); for (const [s, u] of [[101, -8], [102.3, -8.6], [103.6, -8]]) k.crate(m(s), u, ground(m(s), u)); for (const s of [147.5, 149, 150.5, 152]) k.crate(m(s), -17.4, .5);
  for (const s of [231, 235]) for (const u of [-1.3, 0, 1.3]) k.crate(m(s), u, line(D5)(m(s)));
  for (const s of [50, 54, 60, 64, 68]) k.fruit(m(s), 0, line(D2)(m(s))); k.arc(m(84), m(96), 12.2, 10.4, { n: 4, up: 1.9 }); k.arc(m(117), m(130), 8.8, 6.7, { n: 4, up: 2 }); k.arc(m(152), m(165), 6.2, 2, { n: 5, up: 1.4 });
  for (const s of [82, 85, 88]) k.fruit(m(s), -2.4, line(Q[0])(m(s))); for (const s of [115, 118, 121]) k.fruit(m(s), 2.4, line(Q[1])(m(s)));
  for (let s = 192; s <= 216; s += 4) k.fruit(m(s), 5.4, line(D5)(m(s)) + 1); // (high on the wall)
  k.checkpoint(m(72), 0, line(D2)(m(72)), 'The drop'); k.checkpoint(m(188), 0, line(D5)(m(188)), 'Round the headland');
}, route(k, a, b) {
  const m = v => a + v, ride = (to, how = 'up', s) => k.do({ do: 'cruise', s: m(s ?? to - 4), to: m(to), how, board: true });
  k.hop(m(6), m(11), 18); k.do({ do: 'crossing', lip: m(31), out: m(40), board: true }); ride(76, 'up', 47); leaps(m).forEach(q => k.do(q)); k.do({ do: 'bendwall', s: m(186), to: m(228), side: 1, board: true });
  // the other ways: along the rails, and down to the gold behind the fall and out by the pool
  k.side('ride: the rails', [m(48), 0, 15.5], [{ do: 'grind', s: m(78), to: m(92), u: -2.4, board: true }, { do: 'grind', s: m(111), to: m(125), u: 2.4, board: true }, leaps(m)[2]]);
  k.side('ride: the gold behind the fall', [m(140), 0, 6], [{ do: 'run', s: m(143), u: -9.4 }, { do: 'swim', s: m(151), u: -12.4 }, { do: 'run', s: m(147.6), u: -17 }, { do: 'run', s: m(152), u: -17 }, { do: 'swim', s: m(155.5), u: -8.4 }, { do: 'out', s: m(162.6), u: 0, y: 2 }]);
} };
