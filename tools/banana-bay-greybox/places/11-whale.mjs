// The Boneyard. crab · out on the jetty · S S S S S up the vertebrae · urchin · S S · over the rib · M · DOUBLE through the broken ribs (red flags) · rest · S · the skull, between her teeth · crab · crates · log · up the dune
import { COLOR, SEA, mix, curve, smooth } from '../coast.mjs';
import { DEG, TAU, C, add, lerp3, frame, loft, tube, lump, leanpalm, mound } from '../shapes.mjs';
import { C as PAINT, W, palms } from '../sea.mjs';
import { sands, lines, skirts, blocks, corners } from './10-strand.mjs';

const { min, max, abs, sin, cos, exp, hypot } = Math, linear = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), DARK = '#7d6c58', HIGH = 5.8, TEETH = [[122.4, .8], [129, -.8], [135.6, .8]], LOG = 154.6;
/** A thick shell of bone between two grids of points, outside and inside: real holes where `gone(i, j)`, a rim round every edge, and dark within. */
function shell(k, out, inn, gone, { nm = 'bone', ...more } = {}) {
  const ni = out.length, nj = out[0].length, o = out[0][0], v = [], cs = [], ix = [], id = (i, j, side) => (i * nj + j) * 2 + side, here = (i, j) => i >= 0 && j >= 0 && i + 1 < ni && j + 1 < nj && !gone(i, j);
  const tone = [linear(C.bone), linear(DARK)], quad = (a, b, c, d) => ix.push(a, b, c, a, c, d);
  out.forEach((row, i) => row.forEach((p, j) => [p, inn[i][j]].forEach((q, side) => { v.push(...q.map((x, n) => Math.round((x - o[n]) * 1000) / 1000)); cs.push(...tone[side]); })));
  for (let i = 0; i + 1 < ni; i++) for (let j = 0; j + 1 < nj; j++) { if (!here(i, j)) continue;
    const a = [i, j], b = [i, j + 1], c = [i + 1, j + 1], d = [i + 1, j]; quad(...[a, b, c, d].map(q => id(...q, 0))); quad(...[d, c, b, a].map(q => id(...q, 1)));
    for (const [p, q, x, y] of [[b, a, i - 1, j], [c, b, i, j + 1], [d, c, i + 1, j], [a, d, i, j - 1]]) if (!here(x, y)) quad(id(...p, 0), id(...q, 0), id(...q, 1), id(...p, 1)); }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs.map(x => Math.round(x * 1000) / 1000), tex: 'solid', color: '#ffffff', doubleSided: true, solid: true, edgeGrinding: false, nm, ...more });
}

/** Everything `build` adds becomes one part. (Solid things are not joined by themselves.) */
function joined(k, build) {
  const n = k.components.length; build(); const all = k.components.splice(n), o = all[0].p, v = [], ix = [];
  for (const c of all) { const m = v.length / 3; c.vertices.forEach((q, i) => v.push(Math.round((q + c.p[i % 3] - o[i % 3]) * 1000) / 1000)); c.indices.forEach(i => ix.push(i + m)); } return k.add({ ...all[0], vertices: v, indices: ix });
}
/** A vertebra as big as a cart, standing on its end: a dished top with a rim to land on, a waist, and two wings. Gives back what of it is solid. */
function vertebra(k, s, u, y, r) {
  const G = frame(k, s, u, y), light = linear(C.bone), dark = linear('#a99878'), rings = [[.02, -.05, .7], [.5, -.05, .7], [.64, -.01, .2], [.72, .02, 0], [.95, .02, 0], [1.05, -.16, 0], [.98, -.6, .15], [.8, -1.4, .5], [.86, -2.4, .7], [1.1, -3.4, .8]], n = 16;
  loft(k, rings.map(([t, h]) => Array.from({ length: n }, (_, i) => { const e = i / n * TAU; return G([cos(e) * r * 1.12 * t, h, sin(e) * r * t]); })), { caps: false, color: '#ffffff', colors: rings.flatMap(([, , t]) => Array.from({ length: n }, () => lerp3(light, dark, t).map(q => Math.round(q * 1000) / 1000)).flat()), nm: 'vertebra' });
  for (const q of [-1, 1]) tube(k, [G([q * r * .8, -.8, 0]), G([q * r * 1.6, -.6, -.1]), G([q * r * 2.2, -.3, -.3]), G([q * r * 2.75, .1, -.6])], t => r * mix(.42, .13, t ** 1.3), { sides: 7, color: C.bone, nm: 'vertebra wing' });
  return [[corners(k, s, u, y, [r * 2.24, r * 2], { n: 12 }), 4.4], ...[-1, 1].map(q => bar(G([q * r * .8, -.45, 0]), G([q * r * 2.5, -.02, -.45]), r * .36, r * .2))];
}
/** The solid inside of a long round thing: from p to q along its top, so wide to either side of each. */
const bar = (p, q, g, h, deep = 1.1) => { const x = q[0] - p[0], z = q[2] - p[2], l = hypot(x, z); return [[[p, -g], [p, g], [q, h], [q, -h]].map(([c, w]) => [c[0] - z / l * w, c[1], c[2] + x / l * w]), deep]; };
/**
 * The unseen solid legs of the ribs `[s, width]`, all in one part: a foot, sloping up to a shaft. No flat place anywhere on them, because a ledge that runs on
 * through the edge of the course is a door: he hangs on it by his hands and passes hand over hand.
 */
function legs(k, a, ribs) {
  const o = k.p(a + ribs[0][0], 0, 0), v = [], ix = []; for (const [s, w] of ribs) for (const q of [-1, 1]) { const G = frame(k, a + s, 0, 0), n = v.length / 3, inn = w < 16 ? 2.7 : w * .24;
    for (const [y, p, r, d] of [[-2.6, inn, w * .49, 1.9], [.6, inn, w * .49, 1.9], [2.6, w * .3, w * .43, 1.2], [11.6, w * .3, w * .4, 1.1]]) for (const [x, f] of [[p, -d], [r, -d], [r, d], [p, d]]) v.push(...G([q * x, y, f]).map((e, i) => Math.round((e - o[i]) * 1000) / 1000));
    const quad = (...c) => { const [e, f, g, h] = (q < 0 ? c.reverse() : c).map(i => n + i); ix.push(e, f, g, e, g, h); }; for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) quad(r * 4 + i, r * 4 + (i + 1) % 4, r * 4 + 4 + (i + 1) % 4, r * 4 + 4 + i); quad(12, 13, 14, 15); }
  k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: C.bone, invisible: true, solidSides: true, edgeGrinding: false, nm: 'ribs (solid)' });
}

/** The model of the rib has two holes where one saw right through the bone: the rim of each, in parts of its size. A lid closes it. */
const CHIPS = [[[.288, .545, -.06], [.289, .547, -.059], [.299, .587, -.136], [.319, .551, -.157], [.332, .505, -.12], [.32, .53, -.058], [.313, .549, -.06], [.322, .536, -.123], [.311, .517, -.064], [.303, .518, -.006], [.31, .539, -.004], [.313, .507, .002], [.322, .53, .09], [.305, .553, .113], [.28, .548, 0], [.272, .592, .011], [.275, .594, -.062]],
  [[-.373, .667, -.057], [-.386, .638, -.052], [-.406, .645, -.063], [-.425, .627, -.003], [-.407, .644, .058], [-.423, .622, -.003], [-.418, .614, .056], [-.39, .639, .115], [-.387, .639, .052], [-.376, .669, .053], [-.386, .676, 0], [-.389, .641, -.001]]];
const lid = (k, P) => { const o = P[0], c = [0, 1, 2].map(e => P.reduce((t, q) => t + q[e], 0) / P.length); k.add({ t: 'mesh', p: o, vertices: [c, ...P].flatMap(q => q.map((v, e) => Math.round((v - o[e]) * 1000) / 1000)), indices: P.flatMap((_, j) => [0, 1 + j, 1 + (j + 1) % P.length]) }); };

export default { id: 'whale', name: 'The Boneyard', spine: [[14, 0], [98, 88], [44, -58]], parts(k, a, b) {
  const m = v => a + v, L = b - a, solids = [], box = (s, u, y, [w, h, d], turn) => solids.push([corners(k, s, u, y, [w, d], { turn }), h]); // (`solids`: what stops him, unseen, inside the round bones and timbers)
  // The sand: a beach across the way, a ring of sand round a tide pool, dunes on the land side, and at the end a high dune against the wreck: up it he runs half of what he had to climb.
  const shore = (d, high, low, r = 5) => d > 0 ? high * (1 - exp(-d / 3.5)) : -low * (1 - exp(d / r));
  const ground = (s, u) => {
    const q = s - a, out = q + 14.4 - u * u / (u > 0 ? 60 : 90), front = min(shore(out * 1.25, 2.25, 2.3), max(0, out) * .22), // (gently out of the water, where he comes down after the long jump)
       side = shore(23 + 2.5 * sin(q * .07) - u, 2.25, 3.4), dune = smooth((-u - 15) / 20) * (5.5 + 1.8 * sin(q * .09)) * smooth((q - 4) / 18);
    let y = SEA + (front < 0 && side < 0 ? front + side : min(front, side)) + (front > 0 ? dune : 0) + smooth((-u - 38) / 16) * 5 * (1 - smooth((q + 6) / 14)) - (q < -10 ? max(0, u - 16) * .33 * smooth((-10 - q) / 12) : 0);
    y -= (y + 2.2) * smooth((q - 9 - u * u / 34) / 9) * smooth((113 - q) / 9) * smooth((15 - abs(u)) / 9); y += 3.85 * smooth((q - L + 1) / 11.5) * smooth((17 - abs(u)) / 9) + .5 * smooth((2.2 - abs(q - LOG)) / 1.9) * smooth((u + 10.5) / 2) * smooth((6.5 - u) / 2.5); y -= 3.6 * smooth((u - 26) / 14); return mix(y, min(y, -3.3 - 4.6 * smooth((u - 12) / 24)), smooth((q - L - 14) / 7) * smooth((u + 40) / 10)); // (on the sea side and at its end it goes down into the deep: no straight edge shows)
  };
  const slack = curve([[m(10), 1], [m(30), .72], [m(96), .72], [m(118), 1]]), across = s => [-58, -48, -40, -33, -27, -22, -18].map(u => -15 + (u + 15) * slack(s)).concat([-15, -12.5, -10.5, -8.5, -6.5, -4, 0, 4, 6.5, 8.5, 10.5, 12.5, 15, 18, 21, 24, 27.5, 32, 40]);
  sands(k, lines([m(-26), m(-6), 2.2], [m(-6), m(104), 3.2]), across, ground, { nm: 'the bones\' beach' }); sands(k, [...lines([m(104), m(118), 2.4], [m(118), m(150.6), 3.4]), ...[-2.2, -1.2, -.3, .3, 1.2, 2.2].map(d => m(LOG + d)), ...lines([m(158.6), b + 22, 3.4])], across, ground, { nm: 'the bones\' beach' });
  k.swim(m(-26), m(13), -40, 28); k.swim(m(13), m(113), -14, 14);
  for (const [side, u, v, w, x] of [[1, 13.5, 12.8, 9.4, 6.4], [-1, 22, 15, 8.6, 7.4]]) k.fence(m(-26), b + 13, side, { u: [[m(-26), u], [m(-10), v], [m(14), 12.8], [m(40), 11.5], [m(46), w], [m(106), w], [m(110), x + .4], [m(114.5), x], [m(121), 8.2], [m(130), 8.8], [m(137), 10.3], [m(151), 10.4], [m(157), 12.4], [b, 13]] }); // (between the ribs' feet, not behind them: there he would be wedged; and before the skull's neck and at the foot of its walls and of the jaws, or he gets up on them)
  // the bones lie at the foot of a red rock: they stand out against it, and nobody sees their far end too soon
  for (const [s, u, w, h, d, turn, color] of [[14, -52, 34, 24, 24, 20, COLOR.rock], [44, -54, 40, 31, 26, 80, COLOR.rock2], [80, -54, 38, 27, 26, 110, COLOR.rock]]) k.model('custardgorgecliff', m(s), u, -2, [w, h, d], { turn, color, nm: 'red rock' });
  palms(k, 21, [[m(18), -50, 1.5]]); palms(k, 28, [[m(42), -52, 1.6], [m(50), -50, 1.3]]); palms(k, 24, [[m(80), -52, 1.5]]);
  mound(k, k.p(m(134), -44, 0), 40, 30, 14, { color: C.dune, y: 1, nm: 'high dune' });
  // the tail: her fluke stands up out of the sand as when a whale dives, the first he sees of her from the boards; then small bones, and the vertebrae, each one bigger and higher than the last
  const T = frame(k, m(-1), 9.4, 1.2, { turn: -16 }); tube(k, [T([.3, -1.4, 1.6]), T([.1, .6, .7]), T([0, 2.4, .2]), T([0, 4, 0])], x => mix(1.15, .5, x), { sides: 9, color: C.bone, nm: 'fluke' });
  for (const q of [-1, 1]) loft(k, Array.from({ length: 7 }, (_, i) => { const t = i / 6, w = mix(1.15, .1, t ** 1.5); return Array.from({ length: 8 }, (_, j) => { const e = j / 8 * TAU; return T([q * mix(.1, 4.9, t), 3.9 + 2.5 * t - 1.1 * t * t + cos(e) * w, sin(e) * mix(.42, .1, t) - .5 * t * t]); }); }), { color: C.bone, nm: 'fluke' }); box(m(-1), 9.4, 4.4, [1.7, 5, 1.5], -16);
  solids.push(...[0, 1, 2, 3].map(i => { const G = frame(k, m(11.4 - i * 2.7), -5.6 - i * 1.3, 1.7), z = 1 - i * .14; lump(k, G, [0, .2, 0], [1.7 * z, 1.3 * z, 1.5 * z], { color: C.bone, n: 10, m: 6, seed: i, nm: 'tail bone' }); return bar(G([-1.3 * z, 1.3 * z, 0]), G([1.3 * z, 1.3 * z, 0]), z, z); }));
  solids.push(...[[19.4, -.2, 2.05, 1.8], [25.2, 1.2, 2.2, 1.9], [31.2, -.8, 2.35, 2], [37.6, .6, 2.5, 2.2]].flatMap(([s, u, y, r]) => vertebra(k, m(s), u, y, r)));
  // the ribs, the backbone over them (broken where the light falls in), and boards from rib to rib (the ribs are so high that the lens passes under them even on the hanging planks)
  const R = [[47, 19.6, 19.4], [53, 20.8, 20.2], [59, 21.6, 20.8], [65, 22, 21], [71, 22.4, 21.2], [77, 22.4, 21], [83.5, 22, 20.6], [98, 21, 19.4], [104, 20, 18.4], [110, 18.8, 17.4]], top = curve(R.map(([s, , h]) => [s, h - 1.5]));
  R.forEach(([s, w, h], i) => k.model('moonboneribarch', m(s), 0, -1.2, [w, h, 5], { color: C.bone, turn: i % 2 ? 0 : 180, nm: 'rib' }));
  joined(k, () => {
    for (let s = 44; s < 114; s += 3) if (s < 86 || s > 95) { const G = frame(k, m(s), 0, top(s)); lump(k, G, [0, 0, 0], [2.3, 2.1, 2.5], { color: C.bone, n: 9, m: 5, seed: s, doubleSided: true, nm: 'backbone' }); lump(k, G, [0, 1.7, -.2], [.5, 2.4, 1.5], { color: C.bone, n: 7, m: 4, seed: s, nm: 'backbone' }); }
    R.forEach(([s, w, h], i) => { const G = frame(k, m(s), 0, -1.2, { turn: i % 2 ? 0 : 180 }); CHIPS.forEach(rim => lid(k, rim.map(([x, y, z]) => G([x * w, y * h, z * -5])))); });
  });
  legs(k, a, R);
  for (const [s, u, h, e] of [[89.4, -10, 6.4, .5], [91.8, 10.6, 5, -.6], [92.6, -10.2, 3.4, .3]]) { const G = frame(k, m(s), u, -1.4), q = u < 0 ? -1 : 1; tube(k, [[0, 0], [.5, .3], [.72, .42], [.8, .3], [1, -.1]].map(([x, o]) => G([q * o * 3, x * h, x * e])), x => [1.2, 1.05, .95, .55, .06][Math.round(x * 4)], { color: C.bone, nm: 'broken rib' }); }
  // (a jetty before the vertebrae: the sand slopes away into the pool, and whoever ran down it stood under the first of them. On the boards he sees where to jump)
  const decks = [[7.2, 14.9, [[m(7.2), 1.86], [m(14.9), 2]], 5.6, [0, 1]], [42.9, 52, 2.6, 5.6], [55, 63.4, 2.6, 5.6], [66.2, 76.6, 2.7, 7], [80.3, 88, 2.8, 5.6]].map(([p, q, y, w, ends = [1, 1]]) => W(k, m(p), m(q), y, { w, ends })); k.pennants(m(87.9), 2.8, { w: 5.6, color: PAINT.red }); // (red pennants: press again. The first such gap of the course, over water that gives him back)
  { const G = frame(k, m(71.4), 0, 2.7); tube(k, [G([-5.4, .3, -.8]), G([-2, .5, .1]), G([2, .45, .2]), G([5.6, .2, -.6])], t => .5 + .1 * cos(t * TAU), { color: C.bone, nm: 'fallen rib' }); const line = [[-5.6, -.9], [-2, .1], [2, .1], [5.7, -.8]].map(([u, f]) => G([u, .94, f])); for (let i = 0; i < 3; i++) solids.push(bar(line[i], line[i + 1], .5, .5, 1.3)); } // (hollow towards him, as it is drawn: a rider who does not jump slides to its middle, not off the boards)
  // the high road: planks hung from rib to rib on the land side, for whoever climbs the rope ladder
  const high = [[50.6, 55.4, -3.5], [58.2, 63.8, -4.1], [66.8, 75.6, -4.3]]; for (const [p, q, u] of high) k.walk(m(p), m(q), HIGH, { u, w: 2.8, posts: false, ends: [1, 0], color: COLOR.board2, nm: 'hanging planks' }); k.ladder(m(50.6), -2.7, HIGH, 3.3, { rope: true });
  k.beams(high.flatMap(([p, q, u]) => [p + .4, q - .4].flatMap(s => [-1, 1].map(e => [k.p(m(s), u + e * 1.35, HIGH - .2), k.p(m(s), u + .7 + e * 1.1, top(s) - 1 - (e < 0 ? .7 : 0)), .045]))), { color: COLOR.rope, nm: 'plank ropes' }); k.crates(m(61.6), -4.5, HIGH, 1, 1); k.crates(m(72.6), -4.7, HIGH, 1, 2); k.crate(m(73.8), -4.7, HIGH);
  decks.push(W(k, m(94.3), m(103), 2.7, { w: 6.4 }), W(k, m(106.2), m(117), [[m(106.2), 2.6], [m(117), 1.96]], { w: 5.6, ends: [1, 0] })); skirts(k, decks);
  // The head. He runs in at the neck, under the crown of the skull and the long beak, and out between the jawbones that rise to a gate.
  const H = frame(k, m(122), 0, 1.6, { turn: -14 }), wide = curve([[-8, 10.3], [-4, 11.8], [0, 12.4], [4, 12.4], [8, 12]]), tall = curve([[-8, 12], [-4, 13.6], [0, 14.6], [4, 14.2], [8, 13.2]]), ni = 30, nj = 12, eye = [62 * DEG, 1.2];
  const grid = [], rim = (e, f) => hypot((abs(e) - eye[0]) * 11.4 / 2.1, (f - eye[1]) / 2.3); for (let i = 0; i <= ni; i++) { grid.push([]); for (let j = 0; j <= nj; j++) grid[i].push([mix(-104, 104, i / ni) * DEG, mix(-8, 8, j / nj)]); }
  const hole = (i, j) => rim((grid0(i) + grid0(i + 1)) / 2, mix(-8, 8, (j + .5) / nj)) < 1, grid0 = i => mix(-104, 104, i / ni) * DEG;
  grid.forEach((row, i) => row.forEach((q, j) => { const near = [[i - 1, j - 1], [i - 1, j], [i, j - 1], [i, j]].filter(([x, y]) => x >= 0 && y >= 0 && x < ni && y < nj).map(([x, y]) => hole(x, y)); if (near.includes(true) && near.includes(false)) { const d = rim(...q), sd = Math.sign(q[0]); q[0] = sd * (eye[0] + (abs(q[0]) - eye[0]) / d); q[1] = eye[1] + (q[1] - eye[1]) / d; } }));
  const skin = deep => grid.map(row => row.map(([e, f]) => { const brow = .9 * exp(-(((rim(e, f) - 1.25) / .4) ** 2)) * (deep ? .2 : 1), t = deep * (1.5 + .5 * smooth((4 - abs(f)) / 3)); return H([sin(e) * (wide(f) + brow - t) + smooth((-2 - f) / 6), cos(e) * (tall(f) + brow - t), f]); })); shell(k, skin(0), skin(1), hole, { nm: 'whale skull' });
  loft(k, [[5.5, 7, 12.2, 2.8], [10, 6, 12, 2.7], [15, 4.7, 11.5, 2.3], [20, 3.4, 10.8, 1.9], [24.5, 2, 10.2, 1.4], [26.4, .8, 9.9, .8]].map(([f, w, h, t]) => Array.from({ length: 12 }, (_, i) => { const e = i / 12 * TAU; return H([cos(e) * w, h + sin(e) * t * .5 * (sin(e) > 0 ? 1.5 : .8), f]); })), { color: C.bone, nm: 'whale beak' });
  const tooth = (p, to, h, r) => tube(k, [p, lerp3(p, to, .55), to], x => mix(r, .08, x), { sides: 7, color: '#fffaf0', nm: 'tooth' });
  const jaws = [], J = (q, x, y, f) => H([q * x + (q > 0 ? 3.6 * smooth((f - 2) / 14) : 0), y, f]); for (const q of [-1, 1]) { // (the way bends to the right: there the jaw lies further out)
    jaws.push(() => tube(k, [J(q, 12, 2.6, -2.6), J(q, 13.2, 1.4, 4), J(q, 13.6, .7, 10), J(q, 13, 1, 15), J(q, 12.3, 4.6, 18.6), J(q, 11.4, 9.8, 20), J(q, 8, 15, 20.6), J(q, 1.2, 18.4, 20.4)], t => mix(1.75, .6, t ** 1.2), { sides: 11, color: C.bone, solid: true, nm: 'jawbone' }));
    for (let i = 0; i < 8; i++) { const t = i / 7, p = J(q, mix(13.3, 13, t ** 1.6), mix(2.3, 1.9, t), mix(3.6, 15.6, t)), h = 2.5 - .9 * t; tooth(p, add(p, [0, h, 0]), h, .62); }
    for (let i = 0; i < 6; i++) { const t = i / 5, f = mix(8.6, 22.5, t), p = H([q * mix(5.4, 2.6, t), mix(10.9, 9.9, t), f]); tooth(p, add(p, [0, -2.7 + 1.4 * t, 0]), 0, mix(.72, .36, t)); } }
  joined(k, () => jaws.forEach(f => f())); // (the light falls in through her left eye)
  loft(k, [[-9.6, 7.9, 1.2, 1.9], [-1.2, .32, 1.6, 2.6]].map(([x, y, f, w]) => Array.from({ length: 10 }, (_, i) => { const e = i / 10 * TAU; return H([x + sin(e) * w * .4 * (y > 1 ? 0 : 2), y + (y > 1 ? sin(e) * w : 0), f + cos(e) * w]); })), { caps: false, color: '#fff3cf', opacity: .2, solid: false, castShadow: false, nm: 'shaft of light' });
  // On the sand under the skull three of her teeth stand in his way: left, right, left. (Round and pointed: whoever runs into one slides past it.)
  for (const [s, u] of TEETH) { const G = frame(k, m(s), u, ground(m(s), u)); tube(k, [G([0, -.5, 0]), G([0, .5, 0]), G([.05, 1.5, .1]), G([.1, 2.5, .3])], x => [1.02, .98, .66, .06][Math.round(x * 3)], { sides: 9, color: '#fffaf0', nm: 'tooth in the sand' }); solids.push([[[0, -1.3], [1, 0], [0, 1.3], [-1, 0]].map(([x, f]) => G([x, 2.6, f])), 3.4]); }
  // after the jaws: the wreck's own ribs stand in the sand like the whale's, what she lost lies about, a crab, crates, a log to hop
  // (they stand outside the beach and are bent outwards: nothing in the way of the lens)
  k.beams([[138, -12.2, 9.4], [143.4, -12.3, 7.6], [148.6, -12.1, 5.4], [153.4, -12.4, 3.4], [153, 16.6, 6.2], [157.4, 16.2, 5], [161.6, 15.8, 3.4]].flatMap(([s, u, h]) => { const q = Math.sign(u), G = frame(k, m(s), u, 0), P = [[0, -1.5], [q * 1.3, h * .4], [q * 1.5, h * .75], [q * .7, h + 1.2]].map(([x, y]) => G([x, y, 0])); return [0, 1, 2].map(i => [P[i], P[i + 1], .5 - i * .06]); }), { color: COLOR.hull, nm: 'timbers of the wreck' });
  k.model('crownhullpanel', m(147), -17, .4, [15, 8.4, 2.6], { turn: 62, color: COLOR.hull, nm: 'piece of her side' }); k.model('crowncargostack', m(166.6), -7, ground(m(166.6), -7) - .2, [5.4, 3.5, 4.4], { turn: 20, color: COLOR.trunk, nm: 'cargo' }); box(m(166.6), -7, ground(m(166.6), -7) + 2.7, [4.4, 2.8, 3.2], 20);
  const log = (u, f, h) => k.p(m(LOG) + f + u * .06, u, ground(m(LOG), u) + h - .5); // (sunk in the sand that has blown against it: one hops it, or runs or rolls up the drift and over)
  tube(k, [[-7.8, .36], [-4, .2], [0, .16], [4.6, .12]].map(([u, h]) => log(u, 0, h)), t => mix(.6, .48, t), { color: '#b9a88c', nm: 'driftwood' }); tube(k, [log(-5.4, 0, .5), log(-6.2, .5, 1.6), log(-7.4, 1.4, 2.4)], t => mix(.26, .09, t), { color: '#b9a88c', sides: 6, nm: 'driftwood' });
  blocks(k, solids, 'bones and timbers (solid)');
  for (const [s, u, h, du] of [[30, -16, 8, 5], [72, -15.5, 10, 6], [137, -16, 9, 4.6], [149, 14.5, 9.5, -4.2]]) leanpalm(k, m(s), u, 1.9, { ds: 1, du, h, crown: 1.25 });
  k.boulder(m(40), 16, -1, [8, 5, 7], { color: C.cream2 }); k.boulder(m(97), 18, -1, [7, 4.6, 7], { color: C.cream2 }); k.boulder(m(126), 18, -.6, [9, 6, 8], { color: C.cream });
  k.seastack(m(95), 88, 24, 20, { color: C.cream2 }); k.greens(m(4), m(150), -24, -15, ground, { n: 9 }); k.greens(m(-13), m(6), -14, -8.5, ground, { n: 4 });
  k.enemy('spiker', m(49), 0, 2.6, { range: 1.4 }); k.enemy('grunt', m(3), 0, ground(m(3), 0), { range: 3 }); k.crates(m(-6), -3.2, ground(m(-6), -3.2), 2, 1); k.crate(m(-4.6), -3.7, ground(m(-4.6), -3.7));
  k.crates(m(74.4), 2.3, 2.7, 1, 2); k.crates(m(98.4), .2, 2.7, 3, 1); k.checkpoint(m(101), -2.2, 2.7, 'the ribs'); k.crate(m(120), 6.8, ground(m(120), 6.8));
  k.enemy('grunt', m(142.5), 0, ground(m(142.5), 0), { range: 3 }); k.crates(m(149), -.4, ground(m(149), 0), 3, 1); k.crate(m(150), -.4, ground(m(150), 0)); 
  k.y(m(-12), .7); k.y(m(-5), 1.8); k.y(m(12), 1.9); k.y(m(38), 2.5); k.y(m(50), 2.6); k.y(m(103), 2.7); k.y(m(118), 1.9); k.y(m(154), 1.9); k.y(m(160), 3.6);
}, route(k, a) {
  k.run(a - 5); k.run(a + 14.4); k.hop(a + 14.8, a + 19.4, 2.05, { u1: -.2, fruit: 2 }); k.hop(a + 21, a + 25.2, 2.2, { u: -.2, u1: 1.2, fruit: 2 }); k.hop(a + 26.9, a + 31.2, 2.35, { u: 1.2, u1: -.8, fruit: 2 }); k.hop(a + 33, a + 37.6, 2.5, { u: -.8, u1: .6, fruit: 2 }); k.hop(a + 39.6, a + 44.2, 2.6, { u: .6, u1: 0, fruit: 2 });
  k.run(a + 51.6); k.hop(a + 52, a + 56.2, 2.6, { fruit: 2 }); k.run(a + 63); k.hop(a + 63.4, a + 67.4, 2.7, { fruit: 2 }); k.hop(a + 70.2, a + 73.8, 2.7, { fruit: 1 }); k.run(a + 76.2); k.hop(a + 76.6, a + 81.4, 2.8); k.run(a + 87.6); k.hop(a + 88, a + 95.8, 2.7, { double: true });
  k.run(a + 102.6); k.hop(a + 103, a + 107.4, 2.55, { fruit: 0 }); for (const [s, u] of TEETH) { k.fruit(a + s, -Math.sign(u) * 1.5, 1.9); k.run(a + s, -Math.sign(u) * 1.5); } k.run(a + 146, 0);
  k.side('the high road through the ribs', [a + 46, -1, 2.6], [{ do: 'up', s: a + 50.6, u: -2.7, y: HIGH }, { do: 'run', s: a + 54.8, u: -3.5 }, { do: 'hop', s: a + 55.4, u: -3.5, to: a + 59.4, u1: -4, y: HIGH }, { do: 'run', s: a + 63.2, u: -4 }, { do: 'hop', s: a + 63.8, u: -4, to: a + 68, u1: -4.2, y: HIGH }, { do: 'run', s: a + 75.2, u: -4 }, { do: 'hop', s: a + 75.6, u: -3.8, to: a + 81.8, u1: -1, y: 2.8 }]);
} };
