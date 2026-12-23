// The Strand. pop (no button) · ollie · rail or rolling boards · ollie · crates in a row · S S LONG · sand
import { CatmullRomCurve3, LineCurve3, Vector3 } from 'three';
import { COLOR, SEA, mix, curve, clamp, smooth } from '../coast.mjs';
import { C, W, stream, reef, rocks, palms, wall, pop } from '../sea.mjs';
import { wedge } from '../recipes/board.mjs';

const { min, max, abs, sin, exp, hypot, round } = Math, linear = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
/** Rises from 0 to 1 over the first `r` metres after `p` and falls again over the last `t` before `q`. */
export const between = (s, p, q, r = 4, t = r) => smooth((s - p) / r) * smooth((q - s) / t);
/**
 * One skin of beach and sea bottom on a grid of lines, `S` along the course and `U` across it (a list, or a list for each s): close together beside the
 * way, far apart where nobody walks. Its colour follows its height: dune, dry sand, wet sand, the pale floor of a lagoon, and blue where it is deep, so
 * that no patch of water ends in a straight line. A thread of foam runs where it meets the sea.
 */
export function sands(k, S, U, Y, { nm = 'beach', foam = true } = {}) {
  const at = typeof U === 'function' ? U : () => U, G = S.map(s => at(s).map(u => ({ s, u, p: k.p(s, u, Y(s, u)) }))), o = k.p((S[0] + S.at(-1)) / 2, 0, 0), v = [], ix = [], cs = [], n = G[0].length;
  const dye = [[linear('#f3e4b8'), y => .8 * smooth((y - 2.2) / 3)], [linear('#cdbb8a'), y => .75 * smooth((.35 - y) / .8)], [linear(C.pale), y => smooth((-.55 - y) / .9)], [linear(COLOR.deep), y => smooth((-3.4 - y) / 3)]], dry = linear(COLOR.sand);
  for (const row of G) for (const { p } of row) { v.push(p[0] - o[0], p[1], p[2] - o[2]); cs.push(...dye.reduce((c, [h, f]) => c.map((q, i) => mix(q, h[i], f(p[1]))), dry)); }
  for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const r = q => Math.round(q * 1000) / 1000; k.add({ t: 'mesh', p: o, vertices: v.map(r), indices: ix, colors: cs.map(r), tex: 'solid', color: '#ffffff', edgeGrinding: false, beachSand: true, nm });
  // (the foam leans to the side where the ground falls: worked out at each point of the line, so that its pieces meet)
  if (!foam) return; const fv = [], fi = [], cut = (a, b) => { const t = (SEA - a.p[1]) / (b.p[1] - a.p[1]), s = mix(a.s, b.s, t), u = mix(a.u, b.u, t), e = .4, P = [k.p(s, u, 0), k.p(s + e, u, 0), k.p(s, u + e, 0)], g = [Y(s - e, u) - Y(s + e, u), Y(s, u - e) - Y(s, u + e)], w = [0, 2].map(i => g[0] * (P[1][i] - P[0][i]) + g[1] * (P[2][i] - P[0][i])), l = hypot(...w) || 1; return { p: [mix(a.p[0], b.p[0], t), mix(a.p[2], b.p[2], t)], w: w.map(q => q / l) }; };
  for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < n; j++) for (const T of [[G[i][j], G[i][j + 1], G[i + 1][j]], [G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]]]) {
    const low = T.filter(q => q.p[1] < SEA), high = T.filter(q => q.p[1] >= SEA); if (!low.length || !high.length) continue;
    const [one, two] = low.length === 1 ? [low, high] : [high, low], m = fv.length / 3;
    for (const { p: q, w } of [cut(one[0], two[0]), cut(one[0], two[1])]) for (const e of [-.45, .75 + .4 * sin(q[0] * .9 + q[1] * .7)]) fv.push(r(q[0] + w[0] * e - o[0]), 0, r(q[1] + w[1] * e - o[2])); fi.push(m, m + 1, m + 2, m + 1, m + 3, m + 2);
  }
  if (fi.length) k.add({ t: 'mesh', p: [o[0], SEA + .07, o[2]], vertices: fv, indices: fi, color: C.foam, solid: false, tex: 'solid', castShadow: false, edgeGrinding: false, doubleSided: true, nm: 'surf' });
}
/**
 * Unseen solid sides under `decks` over water (what `walk` gives back), all in one part. Without them a swimmer who holds the middle of the way gets in under
 * the boards, where the faces at both ends keep him; with them his hands catch at the sides as well, and one tap of Jump lifts him out anywhere. The top must
 * lie within a hand of the boards all along (they are a curve through their points): under a wave of the deck he would hang there and not get up.
 */
export function skirts(k, decks, { foot = -2.7, nm = 'deck sides (solid)' } = {}) {
  const o = decks[0].p, v = [], ix = []; for (const { p, pts, w } of decks) {
    const P = pts.map(q => new Vector3(q[0] + p[0], (q[3] ?? 0) + p[1], q[1] + p[2])), c = P.length > 2 ? new CatmullRomCurve3(P, false, 'centripetal', .5) : new LineCurve3(...P), n = max(1, round(c.getLength() / 1.6)), m = v.length / 3, quad = (...q) => { const [a, b, d, e] = q.map(i => m + i); ix.push(a, b, d, a, d, e); };
    for (let i = 0; i <= n; i++) { const q = c.getPointAt(i / n), t = c.getTangentAt(i / n), l = hypot(t.x, t.z), x = -t.z / l * (w / 2 - .05), z = t.x / l * (w / 2 - .05); for (const [e, h] of [[-1, q.y - .04], [1, q.y - .04], [1, foot], [-1, foot]]) v.push(...[q.x + e * x - o[0], h - o[1], q.z + e * z - o[2]].map(r => round(r * 1000) / 1000)); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) quad(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j); quad(0, 1, 2, 3); quad(n * 4, n * 4 + 3, n * 4 + 2, n * 4 + 1); }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: COLOR.post, invisible: true, solidSides: true, doubleSided: true, edgeGrinding: false, nm });
}
/** Lines for such a grid: from p to q in steps of about d. */
export const lines = (...spans) => spans.flatMap(([p, q, d], i) => { const n = max(1, round((q - p) / d)); return Array.from({ length: n + (i === spans.length - 1 ? 1 : 0) }, (_, j) => p + (q - p) * j / n); });

/** The rail over the lagoon: where it is how high. */
const rail = a => [[a + 41, 2.9], [a + 48, 2.95], [a + 54, 3.1], [a + 60, 3.5], [a + 66, 3.4], [a + 70.4, 2.9]];

export default { id: 'strand', name: 'The Strand', spine: [[52, 0], [40, -60], [42, 0]], parts(k, a, b) {
  // The beach. `edge` is how far out the sand reaches: an arm of the lagoon runs in under the rail, then a spit of sand, then a channel before the bones.
  const edge = curve([[a - 10, 17], [a + 26, 17], [a + 34, 13], [a + 45, -10], [a + 68, -10], [a + 78, 14], [a + 84, 14], [a + 94, -16], [a + 103, -36], [b, -40]]), slack = curve([[a + 30, 1], [a + 50, .46], [a + 94, .46], [a + 112, .9]]);
  const ground = (s, u) => {
    const d = (u - edge(s)) / hypot(1, (edge(s + 1) - edge(s - 1)) / 2), out = max(0, u - 16) * .3 / slack(s), dune = smooth((-u - 13) / 14) * (4 + 2 * sin(s * .12));
    let y = SEA + (d < 0 ? 1.95 * (1 - exp(d / 9)) : -2.3 * (1 - exp(-d / 6))) + mix(dune, smooth((-u - 38) / 16) * 5, smooth((s - a - 90) / 12)) - out;
    y = mix(y, curve([[a - 4, 1.8], [a + 5, 1.78], [a + 21, 1.92], [a + 40, 1.9]])(s), smooth((a + 43 - s) / 11) * smooth((16 - abs(u)) / 6)); // (hard wet sand, level with the boards, from the flume to the pipe: whoever shoots out of it at any angle rides on)
    y = mix(y, 1.93, between(s, a + 62, a + 101, 14, 13.5) * smooth((14.5 - abs(u)) / 8.5)); // (gently: where the ground under a brink is steeper than 31° the game sets him down on it at once, up to 5 m lower, and into a bank of 45° he can jump from below and fall through it)
    return y - 1.8 * between(s, a + 21.2, a + 33.9, 1.7) * smooth((8.4 - abs(u)) / 3.2);
  };
  sands(k, lines([a - 10, a + 20, 3], [a + 20, a + 45, 1.6], [a + 45, a + 96, 3], [a + 96, a + 110, 3.5]), s => [-62, -50, -42, -36, -30, -25, -21, -17.5, -14.5, -12, -10, -8.4, -7.2, -5.6, -3, 0, 3, 5.6, 7.2, 8.4, 10, 12, 14.5].concat([18, 23, 29, 36, 46].map(u => 14.5 + (u - 14.5) * slack(s))), ground);
  k.swim(a + 30, a + 108, -40, 28); k.fence(a - 3, a + 108, 1, { u: [[a - 3, 8], [a + 4, 14], [a + 34, 17], [a + 51, 10.4], [a + 58, 9.4], [a + 70, 9.6], [a + 80, 12], [a + 100, 16]] }); k.fence(a - 3, a + 108, -1, { u: [[a - 3, 8], [a + 4, 13], [a + 92, 14.5], [a + 102, 22]] });
  wall(k, a - 4, b + 26, { u: [[a, 14], [a + 22, 40], [a + 90, 56], [b, 64]], h: [[a, 20], [a + 30, 24], [b, 26]], back: true, green: .5 });
  stream(k, a - 3.8, a + 5, (s, u) => ground(s, u), { l: s => -2.6 - (s - a + 3.8) * .5, r: s => 3 + (s - a + 3.8) * 1.05, cuts: 14, step: .8, color: '#a9e3e2' }); // the flume's water runs out over the sand
  // the ride: boards, the pipe that throws him by itself, boards, and then a rail or a rolling deck through the bend
  k.y(a - 3.6, 1.86); W(k, a + 5, a + 21.9, [[a + 5, 1.84], [a + 21.9, 2]], { w: 8, base: -.6, ends: [0, 1] }); pop(k, a + 23.4, 2, { len: 10 }); const decks = [W(k, a + 33.1, a + 46, 2, { w: 8, base: -1 })]; wedge(k, a + 46, 2.02, { w: 6.4, rise: .7, color: COLOR.pipe });
  decks.push(W(k, a + 50.4, a + 67, [[a + 50.4, 1.8], [a + 53, 1.8], [a + 56.4, 2.8], [a + 59.6, 2.1], [a + 62.4, 2.7], [a + 65, 2.2], [a + 67, 2.2]], { u: -1, w: 6.4, base: -2.6 })); wedge(k, a + 67, 2.2, { w: 6, rise: .7, color: COLOR.pipe });
  const R = rail(a), bar = curve(R); k.rail(R[0][0], R.at(-1)[0], R, { u: 3.5, color: COLOR.pipe }); k.beams([41.5, 48.2, 53.8, 59.4, 65, 69.8].map(q => [k.p(a + q, 3.5, -2.8), k.p(a + q, 3.5, bar(a + q) - .08), .13]), { nm: 'rail post' });
  // the spit: boards over the sand, a row of crates to ride through
  decks.push(W(k, a + 71.4, a + 94, 2, { w: 8.4, base: -.4 })); for (const [q, u] of [[78, -.3], [80, .3], [82, -.3], [84, .3]]) k.crate(a + q, u, 2); k.checkpoint(a + 88.5, -2.4, 2, 'The Strand');
  // over the channel to the bones
  decks.push(W(k, a + 96.8, a + 104.4, 2.1, { w: 5.6, base: -2.6 }), W(k, a + 107.2, a + 115, 2.3, { w: 5.6, base: -2.6 })); k.pennants(a + 114.9, 2.3, { w: 5.6 }); skirts(k, decks);
  // big things: the rock he rides round, a ship at anchor behind it, huts and palms on the land side
  rocks(k, 'bayrock', [[a + 65, 19, -2.6, 27, 15, 18, 60, COLOR.rock2], [a + 79, 24, -3, 20, 12, 15, 150, COLOR.rock], [a + 58, 40, -3, 30, 26, 24, 100, COLOR.rock2], [a + 25, 34, -3, 29, 22, 22, 40, COLOR.rock2]]); palms(k, 12, [[a + 62, 18, 1.4, 200], [a + 68, 20, 1.1, 100]]); palms(k, 21, [[a + 58, 40, 1.5, 160]]); palms(k, 17.6, [[a + 25, 34, 1.4, 200]]);
  k.model('crowncargolighter', a + 41, 15.6, -.7, [7.4, 12.4, 18.6], { turn: 100, color: COLOR.hull });
  palms(k, ground, [[a + 7, -12, 1.6, 10], [a + 15, 12.6, 1.3, 190], [a + 27, -13, 1.4, 20], [a + 44, -15, 1.7, 0], [a + 55, -16, 1.5, 20], [a + 72, -13, 1.6, 20], [a + 84, -15, 1.8, 10], [a + 88, 11.5, 1.4, 190]]);
  k.hut(a + 60, -21, ground(a + 60, -21) - .3, { kind: 'trialsv2crabshack', k: 1.5, turn: 30 }); k.hut(a + 78, -23, ground(a + 78, -23) - .3, { kind: 'treehousecrabshack', k: 1.35, turn: 40 });
  k.model('kookterrace', a + 20, -11, ground(a + 20, -11), 1, { turn: 30, color: C.yellow }); k.model('kookterrace', a + 12, 9.8, ground(a + 12, 9.8), 1, { turn: -50, color: C.teal }); k.model('kookterrace', a + 83, 8.4, ground(a + 83, 8.4), 1, { turn: -40, color: C.red }); k.greens(a, a + 92, -28, -15, ground, { n: 20 });
  reef(k, a + 98, b + 2, 12, 26, { n: 6, h: 2.6 });
  // crabs on the sand beside the way, each with something behind it
  k.enemy('grunt', a + 28.5, -10, ground(a + 28.5, -10), { range: 2 }); k.crates(a + 32.6, -10.2, ground(a + 32.6, -10.2), 2, 1); k.crate(a + 34, -10.4, ground(a + 34, -10.4));
  k.enemy('grunt', a + 84, -8.6, ground(a + 84, -8.6), { range: 2.4 }); k.crates(a + 88.4, -8.8, ground(a + 88.4, -8.8), 2, 2);
}, route(k, a) {
  k.do({ do: 'cruise', s: a + 2, to: a + 21, how: 'up', board: true }); k.do({ do: 'pop', lip: a + 23.4, out: a + 31.6, board: true }); k.arc(a + 46, a + 50.4, 2.1, 1.8, { u1: -.5 }); k.do({ do: 'leap', s: a + 46, to: a + 50.4, y: 1.8, how: 'tap', board: true });
  k.do({ do: 'cruise', s: a + 51, to: a + 63, how: 'up', board: true }); k.arc(a + 67, a + 71.4, 2.4, 2); k.do({ do: 'leap', s: a + 67, to: a + 71.4, y: 2, how: 'tap', board: true }); k.trail(a + 47, a + 68, s => curve(rail(a))(s) - .2, { u: 3.5, gap: 3 });
  k.run(a + 84); k.hop(a + 94, a + 98, 2.1); k.run(a + 104); k.hop(a + 104.4, a + 108.4, 2.3); k.run(a + 114.6); k.hop(a + 115, a + 122.4, .6, { double: true });
  k.side('the rail over the lagoon', [a + 34.5, 1, 2], [{ do: 'grind', s: a + 41, to: a + 70.4, u: 3.5, board: true }, { do: 'run', s: a + 84 }]);
} };
