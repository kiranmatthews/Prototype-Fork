// Banana Meadow: he breathes out. Two ways side by side that change sides at the palm log: planks over the wet grass, or the trodden path beside them.
// planks: S S LONG · log · rest, checkpoint · right, left, right over two stones in the brook · LONG · down to the flume      path: crates · turtle · TNT · crates · through the brook · checkpoint · crates · turtle · TNT · crates · up the bank
import { COLOR, line, mix, rand, smooth } from '../coast.mjs';
import { W, skin, wall, mouth, fall, stone, sin, cos, max, min, abs, hypot, round, PI } from '../sea.mjs';
import { tube } from '../shapes.mjs';
import { CHALK, CHALK2 } from './07-gull.mjs';
const G = 16.3, TOP = 17.8, WET = 15.85, WIDE = 5; // the grass, the planks, the brook, and how wide the planks are
const FLAT = 17.6, STONES = [[85.9, 5.2], [91.1, 1]]; // the two stones in the brook: he goes right, left and right again

export default { id: 'meadow', name: 'Banana Meadow', spine: [[14, 0], [46, -64], [34, 28], [28, -24]], parts(k, a, b) {
  const m = v => a + v;
  // The brook comes out of the pool under the fall, passes below the log, widens where the planks are broken off and leaves through the rock on the right. Both long jumps go over water: there his hands catch the far edge.
  const brook = [[51, -18.6, 4.4], [53, -12, 2], [55, -4, 2.2], [57.5, 2, 2.2], [62, 6.8, 2], [69, 8, 2], [78, 6, 2.4], [84, 3.6, 4.4], [94, 2.6, 4.4], [100, 3.2, 3], [106, 6, 2.2], [113, 9.4, 2], [118, 13, 2.4]], path = way(a, b);
  const deep = (s, u) => { let q = 9; for (let i = 1; i < brook.length; i++) { const [x0, y0, r0] = brook[i - 1], [x1, y1, r1] = brook[i], dx = x1 - x0, dy = y1 - y0, t = max(0, min(1, ((s - a - x0) * dx + (u - y0) * dy) / (dx * dx + dy * dy))); q = min(q, hypot(s - a - x0 - dx * t, u - y0 - dy * t) / mix(r0, r1, t)); } return q; }, pond = (s, u) => hypot((s - m(36.7)) / 4, (u + 3.2) / 4.4);
  const Y = (s, u) => { const x = s - a; return mix(17.2, G, smooth((x - 5) / 9)) + smooth((x - 102) / 12) + .07 * smooth((x - 116.4) / 2) - 1.8 * smooth((-3.7 - x - .5 * sin(u * 1.7)) / .9) - .12 * smooth((-2.4 - x) / 1.4) + .45 * max(0, 1 - hypot((x - 3.1) / 2.4, (u + 6.1) / 2)) + max(0, -u - 12) * .2 * smooth((hypot((x - 51) / 10, (u + 21) / 9) - .7) / .5) + max(0, u - 9.5) * .2 + sin(s * .31 + u * .2) * .06 * (1 - smooth((x - 110) / 5)) + .8 * (1 - smooth((hypot((x - 67) / 10, (u - 1) / 5.5) - .45) / .55)) - 1.25 * (1 - smooth((deep(s, u) - .5) / 1.15)) - 1.7 * (1 - smooth((pond(s, u) - .7) / .6)); };
  const turf = { color: '#a4bf6c', step: 1.7, nm: 'meadow', tint: (s, u, y) => [['#c7cf86', .7 * smooth((y - 17.4) / 2)], ['#d9c08a', .8 * (1 - smooth((abs(u - path(s)) - 1.3) / 1.2)) * smooth((y - 15.9) / .3)], ['#cdb98a', smooth((WET + .3 - y) / .25)], ['#d9efe0', smooth((WET - .1 - y) / .4)], [CHALK2, smooth((-4.6 - (s - a)) / .6)]] };
  // (the keyhole and the meadow share one row of corners, so there is no crack between them)
  skin(k, m(-5), m(8), line([[m(-5), -6.4], [a, -7], [m(8), -17]]), line([[m(-5), 6.4], [a, 7], [m(8), 14.5]]), Y, { ...turf, cuts: 27 }); skin(k, m(8), b + 2.8, line([[m(8), -17], [m(18), -26], [m(28), -34], [m(62), -34], [m(68), -28], [b, -24]]), () => 14.5, Y, { ...turf, cuts: 27 });
  // a bank out of the brook up to the last planks: whoever waded there stood in a corner
  skin(k, m(100.8), m(107.3), () => 3.5, () => 8.2, (s, u) => TOP - .06 - max(0, m(106.2) - s) * .5 - 1.3 * smooth((abs(u - 5.8) - .7) / 1.4) - max(0, abs(u - 5.8) - 1.6) * 1.6, { ...turf, step: .8, cuts: 12 });
  k.ground(m(31), b + 2, -29, 11, () => WET, { color: '#7fd0cf', opacity: .72, cuts: 1, step: 8, sand: false, solid: false, castShadow: false, nm: 'brook' });
  // the white mouth he comes through, the rock it stands on, and the brown rock that holds the meadow
  for (const u of [-5.4, 5.4]) k.model('sunnycliff', m(-2.2), u, -3, [12.5, 19.9, 8], { turn: u > 0 ? 6 : -5, color: CHALK2, nm: 'threshold' });
  mouth(k, m(-3), 17, { left: 26, right: 24, h: 17, gap: 11, clear: 9.5, deep: 8, color: CHALK, color2: CHALK2, low: .3 }); k.model('custardgorgecliff', m(.5), 0, 27.4, [31, 7.5, 11], { color: CHALK, nm: 'headland over the way' }); k.palm(m(-1), -3, 34.4, { k: 1.1 });
  k.cliff(m(8), b + 2, { u: [[a, 16], [m(22), 17.5], [m(36), 21], [m(45), 30], [m(60), 31], [m(70), 25], [m(88), 22], [m(104), 16], [b, 12]], h: [[a, 18], [m(60), 22], [b, 16]], base: 15, green: 1 }); // (the rock on the right is low at the brook: there he sees the sea again)
  const right = { side: 1, u: [[a, 12], [m(40), 13], [b, 11]], base: 14.5 }; wall(k, m(14), m(73), { ...right, h: 9.5, green: 1 }); wall(k, m(107), b + 2, { ...right, h: 9.5, green: 1 }); wall(k, m(80), m(101), { ...right, u: 11.4, base: 15.8, h: 2, size: .5, green: 0, color: COLOR.rock2 });
  // where the ground ends for him: along the foot of the rock that he sees, and in front of the palms that stand close to it (between two unseen walls he would be squeezed through)
  const palms = [[13, -9.5, 1.7], [30, -13, 1.9], [21, 10.2, 1.5, 1], [46, 10.4, 1.6, 1], [82, 9.8, 1.6, 1], [84, -14, 1.9], [98, -15, 1.7, 1], [109, -8.6, 1.5]], held = side => palms.filter(q => q[3] && q[1] * side > 0).map(([s, u, q]) => { const e = rand('palm', m(s), u) * 2 * PI; return [s - .44 * q * sin(e), (u - .44 * q * cos(e)) * side, 1.04 * q - .3]; });
  edge(k, a, -1, [[-5.4, 5.7], [-4, 4.8], [-2.5, 4.7], [-1, 5.4], [0, 5.9], [3, 6.4], [5, 7.1], [6.7, 7.7], [9, 11.5], [12, 15.4], [14, 16.2], [18, 14.9], [22, 16.4], [24, 17.9], [26, 19.7], [30, 20.3], [32, 21.4], [38, 24.6], [41, 24.3], [43, 25.7], [46, 28], [48, 29], [52, 28.6], [59.4, 28.6], [60.4, 25.6], [62, 23], [65, 24.6], [70, 22.2], [74, 23], [79, 22.7], [82, 22.9], [84, 21.4], [88, 22.2], [91, 21.8], [96.6, 22.3], [98, 16.6], [105, 16.8], [107, 17], [108, 13.9], [116.6, 14.2], [118, 9.6], [119, 8.6], [121, 8.4], [122, 7.9], [123.5, 7.7], [126, 7.7]], held(-1));
  edge(k, a, 1, [[-4.4, 6.2], [-2.6, 5.2], [-1, 4.7], [0, 4.2], [1, 4.2], [3.5, 4.6], [4.5, 5.5], [5.5, 6.8], [6.4, 8.6], [9, 11.4], [12, 11.8], [58, 11.6], [82, 11.2], [92, 10.8], [112, 10.6], [116, 10.2], [118, 9.4], [120, 8.8], [122, 8], [123.5, 7.7], [126, 7.7]], held(1));

  // the planks: up from the path on the left, over the brook on the right
  const L = line([[m(5), 0], [m(14), -2.8], [m(48), -3]]), R = line([[m(71.5), 2], [m(80), 3], [m(90), 3.5], [m(102), 3.5], [m(108), 3], [b, 0]]);
  k.y(m(-2), 17.2); planks(k, m(5), m(14), L, [[m(5), 17.2], [m(14), TOP]]); planks(k, m(17), m(23), L, TOP); planks(k, m(26.2), m(34), L, TOP); k.pennants(m(34), TOP, { u: L(m(34)), w: WIDE }); planks(k, m(38.6), m(48.2), L, TOP);
  k.log(m(48), m(61.6), [[m(48), TOP], [m(61.6), 17.12]], { u: s => mix(-3, 2, (s - m(48)) / 13.6), d: 2 }).solidSides = true; k.y(m(61.6), 17.1); k.y(m(71), 17.1); k.checkpoint(m(66.5), -1.2, Y(m(66.5), -1.2), 'Banana Meadow');
  planks(k, m(71.5), m(81.6), R, [[m(71.5), 16.97], [m(80), TOP]]); for (const [s, u] of STONES) { const top = stone(k, m(s), u, FLAT, { w: 3.7, h: 2.7, foam: false, nm: 'stone in the brook' }); top.s[1] = .9; top.p[1] = FLAT - .45; k.y(m(s), FLAT); } planks(k, m(95.7), m(101.8), R, TOP); k.pennants(m(101.8), TOP, { u: R(m(101.8)), w: WIDE }); planks(k, m(107.1), m(116.6), R, [[m(107.1), TOP], [m(113.5), 17.44], [m(116.6), 17.4]], 6);
  // (a bank of grass before their near left corner and along their left side: who comes along there runs up, and is not stopped by the edge)
  const last = line([[m(107.1), TOP], [m(113.5), 17.44], [m(116.6), 17.4]]), rim = s => R(s) - 3, off = (s, u) => max(0, hypot(max(0, m(107.1) - s), max(0, rim(s) - u)) - .8); // (level for his own width, or the edge would still be a step)
  skin(k, m(103.8), m(116.6), s => rim(s) - 3.2, s => rim(s) + (s < m(107.2) ? 1.6 : .3), (s, u) => last(max(s, m(107.1))) - .04 - .6 * off(s, u) - (s < m(107.1) ? 2 * max(0, u - rim(s) - .1) : 0), { ...turf, step: .8, cuts: 12 });

  // on the path (all things stand a hand over the grass and drop onto it): crates, turtles under a stack of fruit (their shells throw him up to it), and TNT that takes its wood with it
  const on = (s, u) => max(Y(s, u), Y(s, u - 1), Y(s, u + 1), Y(s - .6, u), Y(s + .6, u)) + .08, box = (s, u, n, high) => k.crates(m(s), u, on(m(s), u), n, high), bomb = (s, u) => k.crates(m(s), u, on(m(s), u), 2, 2, (i, j) => i || j ? 'wood' : 'tnt'), turtle = (s, u) => { k.enemy('turtle', m(s), u, Y(m(s), u), { range: 2.2, speed: 1.3 }); for (let i = 0; i < 4; i++) k.fruit(m(s) + 1, u, Y(m(s), u) + 2.6 + i); };
  box(17, 6.4, 3, 1); turtle(27, 5.6); bomb(35, 8.8); box(44, 5.8, 1, 2); box(77, -5.6, 2, 1); turtle(86, -5.2); bomb(95, -9.4); box(102.5, -5, 2, 1);
  // behind the fall, under the rock it comes down from: three crates, and some fruit along the bank to say so
  k.model('sunnycliff', m(49.5), -31.8, 13.5, [28, 25, 8], { turn: 90, color: COLOR.rock2, nm: 'rock behind the fall' }); k.model('custardgorgecliff', m(52), -26.6, 27.3, [21, 11, 14], { turn: 90, nm: 'rock over the fall' }); k.palm(m(49), -26, 37.6, { k: 1.3 }); fall(k, m(52), -21.4, 15.8, 28.2, 7.5, { opacity: .8 });
  box(53, -25, 2, 1); box(55.2, -25.4, 1, 1); for (const [s, u] of [[49.5, -7], [48.6, -10.4], [48, -13.8], [49, -17]]) k.fruit(m(s), u, max(WET, Y(m(s), u)));
  // the bonus pad, under the great tree by the pool
  k.add({ t: 'bonusplatform', p: k.p(m(63.5), -11, Y(m(63.5), -11)), to: k.p(m(66), -6.5, Y(m(66), -6.5) + .1) });
  k.model('countryumbrellapine', m(70), -15.5, Y(m(70), -15.5) - .6, [24, 18, 23], { color: '#6b9e4d', turn: 40, nm: 'the great tree' }); trunk(k, m(70), -15.5, 16, 40, [-3.05, 1.15], 2.1);
  // palms and banana plants, big and few
  for (const [s, u, q, held] of palms) tree(k, m(s), u, Y(m(s), u), q, held);
  for (const [s, u, z] of [[9.5, 8.6, 1.5], [28.5, 10, 1.9], [38.5, 10.3, 1.7], [19, -8.4, 1.7], [38, -9.5, 1.9], [58, 10, 1.7], [72, -7.8, 1.7], [90, -8.6, 1.9], [90, 9.6, 1.6], [112, -6.8, 1.6]]) banana(k, m(s), u, Y(m(s), u), z);
  k.greens(m(8), b - 6, -20, -9, Y, { n: 10 }); k.greens(m(8), b - 6, 9.4, 12, Y, { n: 8 });
}, route(k, a, b) {
  const X = s => a + s;
  k.run(X(13.6), -2.8); k.hop(X(14), X(18.5), TOP, { u: -2.8 }); k.run(X(22.6), -2.8); k.hop(X(23), X(27.8), TOP, { u: -2.9, fruit: false }); k.run(X(33.6), -2.9); k.hop(X(34), X(40.4), TOP, { u: -3, double: false }); k.run(X(47.6), -3); k.do({ do: 'beam', s: X(48.4), u: -2.9, to: X(61.4), u1: 1.9 }); k.run(X(70), 1.6);
  k.run(X(81.2), 4); k.hop(X(81.6), X(85.9), FLAT, { u: 4, u1: 5 }); k.hop(X(87.1), X(91.1), FLAT, { u: 4.3, u1: 1, double: false }); k.hop(X(92.7), X(97.4), TOP, { u: 1.4, u1: 2.6 }); k.run(X(101.4), 3.3); k.hop(X(101.8), X(109), TOP, { u: 3.3, u1: 3, double: false }); k.run(b - 11, 1);
  k.trail(X(27.6), X(33), TOP, { u: -2.9 }); k.trail(X(42), X(47), TOP, { u: -3 }); k.trail(X(50.5), X(59.5), 17.5, { u: [[X(50.5), -2.1], [X(59.5), 1.2]], gap: 3 }); 
  // the same meadow down in the grass
  const P = way(a, b), on = s => ({ do: 'run', s: X(s), u: P(X(s)) }); k.side('through the grass', [X(12), P(X(12)), 17], [...[16, 22, 30, 38, 46, 54, 60, 66, 72, 78, 90, 98, 106, 113, 119].map(on)]);
  // off to the fall for its crates, and back past the bonus pad
  k.side('behind the fall', [X(47), -5, 16.6], [[48.6, -10], [48.4, -17], [51, -23.6], [53, -23.6], [56, -22.6], [60, -15], [64, -8], [72, -4.6]].map(([s, u]) => ({ do: 'run', s: X(s), u })));
} };

/** The middle of the trodden path. */
const way = (a, b) => line([[-6, 0], [4, 0], [14, 5], [27, 5.6], [36, 4.4], [45, 5.6], [58, 3], [66, -1], [76, -5], [102, -5], [112, -4.8], [118, -2.4], [b - a, -.6]].map(([s, u]) => [a + s, u]));
/** An unseen wall through [metres from a, metres off the line], and round the front of `round`: [metres from a, metres off, radius]. */
function edge(k, a, side, list, round = []) {
  const far = line(list), u = s => round.reduce((w, [c, v, r]) => abs(s - c) < r ? min(w, v - Math.sqrt(r * r - (s - c) ** 2)) : w, far(s)), r3 = v => Math.round(v * 1000) / 1000;
  const at = [...list.flatMap(([s], i) => { const [q] = list[i - 1] ?? [s - 1], n = Math.ceil((s - q) / 4); return Array.from({ length: n }, (_, j) => mix(q, s, (j + 1) / n)); }), ...round.flatMap(([c, , r]) => Array.from({ length: 9 }, (_, i) => c - r * cos(i / 8 * PI)))].sort((p, q) => p - q), P = at.map(s => k.p(a + s, side * u(s), 0));
  k.add({ t: 'coastwall', p: [P[0][0], 14, P[0][2]], w: .6, rise: 30, nm: 'edge of the course', pts: P.map(q => [r3(q[0] - P[0][0]), r3(q[2] - P[0][2])]) });
}
/** A palm that stops him where its trunk is: as thick as it is at his chest, and beside the middle of the model, because it leans. */
function tree(k, s, u, y, q, held) { const turn = rand('palm', s, u) * 360; k.palm(s, u, y - .2, { k: q, turn }); if (!held) trunk(k, s, u, y, turn, [-.44 * q, 0], 1.04 * q); } // (`held`: the edge of the course runs round it)
/** An unseen ring where a trunk is, [x, z] from the middle of its model: he slides round it. (A box that stands askew is cut into steps, and he hangs on them.) */
function trunk(k, s, u, y, turn, [x, z], r) {
  const a = k.yaw(s, turn) * PI / 180, p = k.p(s, u, y - .5), r3 = v => round(v * 1000) / 1000, pts = Array.from({ length: 9 }, (_, i) => { const e = i / 4 * PI, X = x + cos(e) * (r - .3), Z = z + sin(e) * (r - .3); return [r3(X * cos(a) + Z * sin(a)), r3(Z * cos(a) - X * sin(a))]; });
  k.add({ t: 'coastwall', p, w: .6, rise: 8, nm: 'trunk (solid)', pts });
}
/** Planks on a crib of logs: the crib is solid down into the grass, so nobody gets under them, and whoever stands before one jumps and climbs it. (A bent wall and no turned boxes: along its side he slides.) */
function planks(k, p, q, u, h, w = WIDE) {
  W(k, p, q, h, { u, w, posts: false }); const H = line(h), n = max(1, round((q - p) / 3)), P = Array.from({ length: n + 1 }, (_, i) => { const s = mix(p + .15, q - .15, i / n); return k.p(s, u(s), H(s) - .2); }), y0 = min(...P.map(v => v[1])), r = v => round(v * 1000) / 1000;
  k.add({ t: 'wallpath', p: [P[0][0], 14.9, P[0][2]], w: w - .3, rise: r(y0 - 14.9), pts: P.map(v => [r(v[0] - P[0][0]), r(v[2] - P[0][2]), 0, r(v[1] - y0)]), tex: 'solid', color: COLOR.post, edgeGrinding: false, nm: 'log crib' });
}
/** A banana plant with a bunch as long as he is, on the side of the way. */
function banana(k, s, u, y, z) {
  k.model('mapbanana', s, u, y - .3, z, { turn: s * 47 % 360, color: s % 2 < 1 ? '#8cc152' : '#7ab648', nm: 'banana plant' });
  const x = u - Math.sign(u) * z * .34, h = y + z * 2.55; k.beams([[k.p(s, u - Math.sign(u) * z * .05, y + z * 2.95), k.p(s, x, h + .1), .07], [k.p(s, x, h + .15), k.p(s, x, h - .9), .09]], { color: '#6f9a45', nm: 'banana stalk' });
  for (let i = 0; i < 7; i++) { const e = i / 7 * 2 * PI, low = i % 2 * .45; tube(k, [[.08, 0], [.36, -.28], [.45, -.68], [.34, -1.05]].map(([r, d]) => k.p(s + cos(e) * r, x + sin(e) * r, h + d - low)), t => .19 * sin(PI * (.12 + .8 * t)), { sides: 5, color: '#f3c332', nm: 'bananas' }); }
}
