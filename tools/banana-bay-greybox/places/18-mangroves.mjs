// off the board · S S S LONG: stump, stump, board, the old tree's island · rest · up into the crowns · rope bridge · down through a sail onto white sand
import { COLOR, SEA, curve, mix, rand, smooth, clamp, r3 } from '../coast.mjs';
import { C, W, skin, rocks, sin, cos, PI, abs, max, min } from '../sea.mjs';
import { sheet, tube } from '../shapes.mjs';
import { skirts } from './10-strand.mjs';
import { block } from './16-dive.mjs';
const JADE = { color: '#5d8f80', color2: '#4a776b' }, BARK = '#6f5d60', BOARD = '#e2b06c', rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

/** The deep of the wood: soft green masses, all in one part, [s, u, y, across, high] of each. They shut the sides behind the trees. */
function deep(k, list, { low = '#1f4a3c', high = '#5c9a58' } = {}) {
  const own = k.seed++, n = 18, rows = 10, o = k.p(list[0][0], list[0][1], 0), v = [], ix = [], col = [], A = rgb(low), B = rgb(high);
  list.forEach(([s, u, y, w, h], q) => {
    const c = k.p(s, u, y), turn = rand(own, q) * 6, m = v.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) { const f = -PI / 2 + PI * mix(.07, .93, j / rows), e = (i + j % 2 * .5) / n * 2 * PI + turn, z = .93 + rand(own, q, i, j) * .14, t = clamp(.42 + .45 * sin(f) + (rand(own, q, i, j, 1) - .5) * .5, 0, 1); v.push(r3(c[0] - o[0] + cos(f) * cos(e) * w / 2 * z), r3(c[1] + sin(f) * h / 2 * z), r3(c[2] - o[2] + cos(f) * sin(e) * w / 2 * z)); col.push(...A.map((x, g) => r3(mix(x, B[g], t)))); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = m + j * n + i, b = m + j * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
    for (let i = 1; i + 1 < n; i++) ix.push(m, m + i, m + i + 1, m + rows * n, m + rows * n + i + 1, m + rows * n + i);
  });
  return k.add({ t: 'mesh', p: o.map(r3), vertices: v, indices: ix, colors: col, tex: 'solid', color: '#ffffff', flatShading: true, solid: false, castShadow: false, edgeGrinding: false, nm: 'deep wood' });
}
/** Bent poles, all in one part: [places [s, u, y], thick at the first, thick at the last] of each. */
function poles(k, list, { color = BARK, nm = 'roots', ...more } = {}) {
  const v = [], ix = []; let o;
  for (const [path, r0, r1] of list) tube({ add: c => { o ??= c.p; const m = v.length / 3; for (let i = 0; i < c.vertices.length; i++) v.push(r3(c.vertices[i] + c.p[i % 3] - o[i % 3])); ix.push(...c.indices.map(i => i + m)); } }, path.map(q => k.p(...q)), t => mix(r0, r1, t), { sides: 7 });
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color, flatShading: true, doubleSided: true, solid: false, castShadow: false, edgeGrinding: false, nm, ...more });
}
/** The legs a tree stands on: roots that leave its foot at height `h` and come down `r` metres out, in the directions `turn` (degrees from the right hand). */
const legs = (s, u, h, r, turns, thick) => turns.map((t, i) => { const e = t * PI / 180, wry = (i % 2 ? .1 : -.1) * r; return [Array.from({ length: 9 }, (_, j) => { const q = j / 8, out = r * (.1 + .97 * sin(q * PI / 2) ** .8), side = wry * sin(q * PI); return [s + sin(e) * out + cos(e) * side, u + cos(e) * out - sin(e) * side, mix(h, -2.7, q ** 2.6) + .07 * h * sin(min(1, q * 2.2) * PI)]; }), thick, thick * .5]; });
const LIGHT = ['#92d169', '#7cc05c', '#a5d873'], DARK = ['#63a75f', '#539553', '#74b268'], leaf = (k, kind, s, u, y, size, turn, color) => k.model(kind, s, u, y, size, { turn, color, castShadow: false, nm: 'leaves' });
/** Mangroves on their stilts, [s, u, height of the foot, size]. The wood of six of them is one part (the game takes no more than 4096 triangles in one), each in its own `bark` so that the builder does not join them again. */
function thicket(k, trees, bark) {
  const own = k.seed++, q = (i, j) => rand(own, i, j);
  bark.forEach((color, n) => poles(k, trees.slice(n * 6, n * 6 + 6).flatMap(([s, u, h, z], i) => legs(s, u, h, 3 * z, [0, 72, 144, 216, 288].map(t => t + q(i + n * 6, 1) * 70), .36 * z)), { color, nm: 'mangrove roots' }));
  trees.forEach(([s, u, h, z], i) => i % 2 ? leaf(k, 'countryumbrellapine', s, u, h - 1.2 * z, [13.4 * z, 9.6 * z, 12.6 * z], q(i, 2) * 360, LIGHT[i % 3]) : leaf(k, 'trialsv3thicket', s, u, h - 1.4 * z, [13 * z, 8.6 * z, 12 * z], q(i, 2) * 360, LIGHT[i % 3]));
}
/** An old mangrove that stands over the way on six legs: he runs in between them. `right`: directions and reach of the legs on the right; `strings`: thin roots that hang straight down, [metres on, metres right]; `crown`: its leaves, [metres on, metres right, turn]. */
function giant(k, s, u, h, r, { right = [[-42, 0, 42], r], strings = [[-3.4, -5.6], [2.6, -6.2], [-2.2, 5.8], [3.6, 6]], crown = [[-1.5, -8.4, 80], [1, 8.8, 260], [5.5, -2.6, 10]] } = {}) {
  poles(k, [...legs(s, u, h, r, [138, 180, 222], .78), ...legs(s, u, h, right[1], right[0], .78)], { solid: true, solidSides: true, nm: 'legs of the old tree' });
  poles(k, [[[[s, u, h - .5], [s, u, h + 2], [s + .6, u + .5, h + 9]], 2.6, 1.5], ...strings.map(([d, x]) => [[[s + d, u + x, h + .4], [s + d * 1.05, u + x * 1.04, h * .45], [s + d, u + x * 1.06, -2.5]], .13, .1])], { nm: 'old tree' });
  for (const [d, x, t] of crown) leaf(k, 'custardclifffoliage', s + d, u + x, h - 1.4 + abs(x) * -.12, [11, 8.4, 11], t, LIGHT[(t / 10 | 0) % 3]);
}

/** A cloth that throws him `up` metres: red with white stripes, like the awnings of the village. */
function awning(k, s, y, { w, d, up, nm = 'awning' }) {
  k.bounce(s, 0, y, { w, d, up, color: C.red, nm }); const c = k.p(s, 0, y + .23), h = k.at(s).h * PI / 180, at = (e, u) => [c[0] - sin(h) * e + cos(h) * u, c[1], c[2] - cos(h) * e - sin(h) * u];
  for (const q of [-.3, 0, .3]) sheet(k, [-d / 2, d / 2].map(e => [-1, 1].map(o => at(e, (q + o * .075) * w))), { color: C.white, castShadow: false, nm: 'stripes' });
}

export default { id: 'mangroves', name: 'The Mangroves', spine: [[26, 34], [34, -62], [26, 40], [38, -22]], parts(k, a, b) {
  const m = v => a + v;
  // moss: the bank he comes out on, the old tree's island, the low way through the roots; and the beach under the white sand
  // (Under the crowns the mud is shallow right across, so that whoever falls from up there wades and runs on.)
  // (No shore is steeper than one in two: a swimmer gets in under steeper ground, and a runner who steps off boards above it is glued to it. The first boards lie flush in the moss: whoever flies out of the tunnel on his board trips over anything that stands out.)
  const bank = curve([[-2, 2.15], [6, 2], [12, 1.88], [20, 1.88]]), wide = curve([[-2, 10], [8, 7.4], [16, 5], [21, 3.6]]), lowU = curve([[60, 3], [68, 5.8], [78, 6.8], [88, 6.2], [98, 5.4], [107, 4.6]]), lowY = curve([[60, 1.7], [69, .5], [82, .35], [95, .5], [103, 1.3], [107, 1.5]]);
  const white = (s, u) => 1.65 + .07 * sin(m(s) * .13 + u * .2) + 1.65 * smooth((-u - 7) / 9) - 4.55 * smooth((u - 8) / 14); // (the sand of Skull Rock, a finger's breadth higher: it covers the seam)
  const height = (s, u) => { const q = abs(u); return max(-2.5 + .16 * sin(s * .7 + u * .9), bank(s) - max(0, q - wide(s)) * .5 - max(0, s - 17.8) * .5, 1.7 - max(0, q - 5) * .5 - max(0, 54.5 - s) * .5 - max(0, s - 64.6) * .5, s > 60 ? lowY(s) - max(0, u - lowU(s) - 1.9) * .55 - max(0, lowU(s) - 1.9 - u) * mix(.55, .17, smooth((s - 73) / 8)) : -9, .7 - Math.hypot(s - 17, u + 9.6) * .35 + .4, mix(-3, white(s, u), smooth((s - 94) / 11.5))) + (s < 100 ? .05 * sin(s * 1.3 + u) : 0); };
  skin(k, a - 1.55, m(107.3), -30, 30, (s, u) => height(s - a, u), { color: '#c9e6bb', cuts: 34, step: 1.9, nm: 'moss and mud', beachSand: true, tint: (s, u, h) => [['#2f6e60', smooth((abs(u) - 5) / 9)], ['#8a7a58', smooth((h - SEA + .7) / .5)], ['#b7c573', smooth((h - SEA - .35) / .5)], ['#f4efdf', smooth((s - m(94)) / 6) * smooth((h + .6) / .6)]] });
  k.swim(a - 1, m(106), -26, 26);
  // (he does not get in among the roots at the sides; at the end these fences meet those of Skull Rock)
  for (const [side, u] of [[-1, [[4, 11], [10, 13], [20, 13], [25, 9.6], [66, 9.6], [78, 6.8], [88, 6.8], [96, 8], [101, 8], [107.4, 7.3]]], [1, [[4, 10], [20, 9.6], [96, 9.6], [107.4, 7.3]]]]) k.fence(m(4), m(107.4), side, { u: u.map(([s, v]) => [m(s), v]), y: -3, h: 44 });
  rocks(k, 'sunnycliff', [[a + 1, -17, -4, 17, 30, 10, 12, JADE.color2], [a + 2, 17.5, -4, 17, 27, 10, -14, JADE.color2], [a + 5, -31, -4, 17, 27, 10, 26, JADE.color], [a + 6, 32, -4, 17, 24, 10, -30, JADE.color]]); rocks(k, 'custardgorgecliff', [[a - 9, 0, 17, 44, 16, 17, 0, JADE.color]]);

  // the way: light boards and stumps, one after the other
  const low = [], board = (s0, s1, y, more) => { const deck = W(k, m(s0), m(s1), y, { color: BOARD, w: 5, ...more }); if (y < 3) low.push(deck); }, stump = (s, u, y) => { block(k, m(s), u, y, { w: 3.8, h: y + 2.6, rock: '#8d7358', cap: '#f2dcaa', nm: 'stump' }); k.y(m(s), y); };
  board(14.6, 21.4, 1.95, { ends: [0, 1] }); k.checkpoint(m(8.5), -2.4, bank(8.5), 'The Mangroves'); stump(26.3, -.8, 1.2); stump(33.1, .8, 1.5); board(38, 45.2, 2.2, { u: [[m(38), .8], [m(45.2), -.4]] }); k.pennants(m(44.9), 2.2, { w: 5.2, u: -.4 });
  board(50.4, 56.4, 1.95, { w: 6, ends: [1, 0] }); board(63.6, 68, 1.95, { ends: [0, 1] });
  awning(k, m(72.6), .4, { w: 6.6, d: 6.8, up: 10.4 }); k.beams([-1, 1].flatMap(p => [-1, 1].map(q => [k.p(m(72.6 + p * 3.4), q * 3.4, -2.6), k.p(m(72.6 + p * 3.4), q * 3.5, 1.3), .15])), { color: BARK, nm: 'awning posts' }); board(79.2, 86.6, 7.6, { w: 6, posts: false }); k.ropebridge(m(87), m(96), 7.6, 7.6, { sag: .9, color: BOARD }); k.y(m(91.5), 6.7); board(96.4, 101.4, 7.6, { w: 6, posts: false });
  skirts(k, low); // (nobody swims in under the boards)
  // (the sail hangs high enough to show over the brink of the deck before it)
  awning(k, m(107.4), 4.6, { w: 6, d: 6, up: 3.4, nm: 'sail' }); k.y(m(107.4), 4.8); k.y(m(115), 1.6);
  poles(k, [-1, 1].flatMap(e => [[[[m(104.6), e * 2.9, 4.6], [m(106), e * 3.2, 9], [m(109), e * 3.6, 15]], .07, .07], [[[m(110.2), e * 2.9, 4.6], [m(111), e * 3.2, 9], [m(112), e * 3.6, 15]], .07, .07]]), { color: '#d8c49a', nm: 'ropes of the sail' });

  // the trees: two old ones he runs through, thickets on both sides, green behind them, and leaves about the bridge
  giant(k, m(13), 0, 10.6, 7.6, { right: [[-44, -12, 22], 7.6] }); giant(k, m(59), 0, 10.8, 8, { right: [[-52, -10], 9.8], strings: [[-3.4, -5.6], [2.6, -6.2], [-4.6, 6.6], [.6, 9]], crown: [[-1.5, -8.4, 80], [1, 9, 260], [-6, 2.4, 10]] }); giant(k, m(114), 1, 14, 11.5);
  // (under the last one hangs a curtain of leaves: behind it lies the white sand)
  for (const [s, u, y, w, t] of [[113, -8.6, 7.6, 13, 20], [115, 0, 9.4, 13, 190], [113, 9.4, 7.6, 13, 100], [118, -5, 14.4, 15, 60], [118, 7, 14.4, 15, 240], [114.6, 1.6, 18.6, 13, 80]]) leaf(k, 'custardclifffoliage', m(s), u, y, [w, w * .72, w * .9], t, LIGHT[t % 3]);
  for (const [s, u, t] of [[82.4, -5.2, 40], [98.8, -6.6, 200]]) { k.model('treehousehost', m(s), u, -3.3, [13, 15.4, 9], { turn: 10, color: BARK, castShadow: false, nm: 'tree under the deck' }); k.add({ t: 'wall', p: k.p(m(s), u, -3), s: [2.6, 9.6, 2.6], yaw: k.yaw(m(s)), invisible: true, nm: 'trunk (solid)' }); leaf(k, 'custardclifffoliage', m(s - 1), u - 3.6, 10, [11, 8, 11], t, LIGHT[t % 3]); }
  const at = l => l.map(([s, ...q]) => [m(s), ...q]);
  thicket(k, at([[3, -15, 3.6, 1], [8, 14.4, 3.8, 1], [12, -14.4, 3.4, .95], [18, 13.4, 3.6, 1], [22, -13, 3.4, .95], [28, 12.4, 3.2, .92], [31, -12.4, 3.4, .95], [37, 12.8, 3.6, 1], [39, -13, 3.8, 1], [46, 13.4, 3.6, .95], [47, -13, 3.6, 1]]), ['#6f5d60', '#6a5a59']);
  thicket(k, at([[55, -14, 3.8, 1], [55, 14.4, 3.8, 1], [65, -12.6, 3.4, .92], [66, 16.8, 4, 1.05], [73, -11, 3.2, .95], [79, 16.2, 4.4, 1], [87, -9.6, 3.6, 1], [90, 15.8, 4.4, .95], [104, -14, 4, 1], [100, 15.8, 4.2, 1]]), ['#74625f', '#6b5b63']);
  for (const [s, u, z, t] of [[9, -26, 1, 10], [25, -25, 1.1, 80], [41, -26, 1, 200], [57, -26, 1.1, 300], [73, -23, 1, 45], [89, -24, 1.1, 120], [107, -21, 1.1, 260], [14, 27, 1.05, 90], [30, 25, 1, 10], [46, 27, 1.1, 150], [62, 27, 1, 240], [78, 26, 1.1, 330], [94, 25, 1, 60], [110, 25, 1.05, 170]]) leaf(k, 'custardwillow', m(s), u, -2.4, [23 * z, 21 * z, 22 * z], t, DARK[t / 10 % 3 | 0]);
  for (const side of [-1, 1]) deep(k, Array.from({ length: 9 }, (_, i) => [m(i * 14 + 2), side * (36 + rand('dp', i, side) * 4), 7 + rand('dh', i, side) * 3, 22, 24]));
}, route(k, a, b) {
  const m = v => a + v;
  const sand = 1.6, low = [[66, 4.6], [69, 5.8], [73, 6.3], [78, 6.8], [84, 6.6], [88, 6.2], [93, 5.6], [98, 5.4], [104, 5.4], [110, 5]];
  k.do({ do: 'recipe', nm: 'off the board', s: m(1), to: m(3), u1: 0, y: 2.1, steps: [{ do: 'walkto', back: -6, u: 0 }] }); k.run(m(21)); k.hop(m(21.4), m(26.2), 1.2, { u1: -.8 }); k.hop(m(28.1), m(33), 1.5, { u: -.8, u1: .8 }); k.hop(m(34.9), m(39.4), 2.2, { u: .8, u1: .7 }); k.hop(m(45.2), m(52), 1.95, { u: -.4, u1: 0 });
  k.run(m(67.6)); k.springs(m(68), [[m(73), 0]], m(83), 7.6, { jump: true }); k.run(m(101)); k.springs(m(101.4), [[m(107.4), 0]], m(117), sand, { jump: false }); k.run(m(127));
  // the low way: between the roots, crates in the dark of them, and up the beach
  k.side('through the roots', [m(62), 1.5, 1.7], low.map(([s, u]) => ({ do: 'run', s: m(s), u })).concat({ do: 'run', s: m(120), u: 0 }));
  for (const [s, u] of low.filter((_, i) => i % 2 === 0)) k.fruit(m(s), u, .6);
  k.crates(m(12), 3.4, 1.88, 2); k.crate(m(13), 3.4, 1.88); k.crates(m(17.6), -9.8, 1.05, 2); k.fruit(m(16), -6.6, 1);
  k.crate(m(61.4), -2.6, 1.74, 'multihit'); k.crates(m(62.8), -3.6, 1.74, 2); k.crates(m(84), 2, 7.6, 1, 2); k.crates(m(80.4), 8.4, .4, 2); k.crates(m(91), 7.4, .45, 2, 2);
  k.enemy('hopper', m(60), 1.4, 1.74, { range: 2.4 }); k.enemy('spiker', m(88.8), 7.8, .42, { range: 0 });
} };
