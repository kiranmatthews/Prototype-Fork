// The Flume: an old log flume, first in a cleft of the rock, then along the edge of the cliff, then through the hill and out onto the beach.
// over the pad, that puts him on his board, and the lip · right under the roots · left over the sea · THE BROKEN STRETCH, through the falling water · right through the dark · left, out into the sun
import { COLOR, line, mix, rand, smooth } from '../coast.mjs';
import { C, stream, skin, wall, mouth, veil, fall, lathe, sin, cos, max, min, abs, round, PI } from '../sea.mjs';
import { frame, lump, tube } from '../shapes.mjs';
const LIP = 17.4, RISE = 3, HALF = 3, FOOT = 1.9, KICK = 1, EDGE = .8; // the lip he drops in from, how deep the pipe is, half its flat bottom, the beach, how far the pipe lifts before the broken stretch, and how far its walls stand up straight behind it

export default { id: 'flume', name: 'The Flume', spine: [[12, 0], [26, -38], [42, 76], [13, 0], [45, -82], [24, 44], [16, 0]], parts(k, a, b) {
  const m = v => a + v, s0 = m(8), s1 = b - 4, E = m(85), F = m(95), floor = line([[s0, LIP - RISE], [s1, FOOT]]), at = s => [s, floor(s)], high = s => floor(s) + (s <= E ? KICK * max(0, (s - E + 5) / 5) : 0);
  // The lip: a wall of the pipe across his way. The pad before it puts him on his board as he runs, however he jumps about there, and he shoots over the lip. (Who goes round it gets his board at the lip and waits there for a press.)
  k.add({ t: 'speedpad', p: k.p(m(-1.6), 0, LIP + .01), s: [5.6, .1, 6.4], yaw: k.yaw(m(-1.6)), speed: 12, cycle: .5, boards: true, edgeGrinding: false, nm: 'board pad' });
  k.add({ t: 'vertramp', vkind: 'half', sideOn: true, p: k.p(m(7), 0, LIP - RISE), yaw: k.yaw(m(7), 90), len: 6, w: 1, rise: RISE, wallRise: [0, RISE], wallDeck: [0, 2], arc: 90, tex: 'solid', color: COLOR.pipe, nm: 'the lip' });
  k.add({ t: 'platform', p: k.p(m(5), 0, LIP - RISE - 1.1), s: [6, 2, 8], yaw: k.yaw(m(5)), tex: 'solid', color: COLOR.post, edgeGrinding: false, nm: 'footing' });
  // the pipe, ten metres of it missing, with the water that runs in it (no flat top on its rims: whoever carved up to one tumbled there. Behind the broken stretch a straight edge turns him back; before it that would hide the sea)
  k.halfpipe(s0, E, [at(s0), at(E - 5), [E, high(E)]], { lipRise: 0, deck: 0, step: (E - s0) / 15, nm: 'flume' }); k.halfpipe(F, s1, floor, { lipRise: EDGE, deck: 0, nm: 'flume' }); stream(k, F + .1, s1 - .2, floor);
  stream(k, m(15), E - .1, (s, u) => high(s) + bed(abs(u)) + .16, { l: [[m(15), -5.9], [m(18), -5.6], [m(22), -3.4], [m(26), -1.5]], r: [[m(15), -4.9], [m(17.5), -2.8], [m(21), .6], [m(26), 1.5]], cuts: 5 }); // (it comes from the fall on the left)
  // a bed of rock close under it and unseen walls beside it, so that nobody ever falls out of it
  k.ground(s0, s1, -7.6, 7.6, (s, u) => floor(s) + bed(abs(u)) + (s > F && abs(u) > 6 ? EDGE : 0), { sand: false, cuts: 24, step: 4, color: C.wet2, nm: 'bed' }); for (const side of [-1, 1]) k.fence(s0, b - 3, side, { u: 7.6, y: 0, h: 36 });
  k.y(a, LIP); k.y(m(3), LIP); k.y(m(6), LIP - RISE); for (let s = s0; s < s1; s += 20) k.y(...at(s)); k.y(...at(s1)); k.checkpoint(m(-6.6), -2.3, LIP, 'The Flume');

  // timber: the gate at the lip, planks along both rims, hoops in the pipe, frames over his head
  gate(k, m(5.4), LIP); hoops(k, [...knots(s0, E, 15, 2), ...knots(F, s1, round((s1 - F) / 4), 2)], high); k.beams([31, 47, 61, 75].flatMap(q => frameOver(k, m(q), floor(m(q)))), { nm: 'timber frames' });
  for (const side of [-1, 1]) for (const [p, q] of [[s0, E], [F, s1]]) skin(k, p, q, () => side < 0 ? -7.6 : 6.02, () => side < 0 ? -6.02 : 7.6, s => high(s) + RISE + .05 + (p === F ? EDGE : 0), { color: COLOR.board, cuts: 1, step: 4, solid: false, nm: 'planks along the rim' });
  // the cleft: rock on both sides, a fall that fills the flume, roots over his head
  wall(k, m(2), m(40), { side: -1, u: 8.2, h: 22, base: 9, back: true, green: .9 }); wall(k, m(2), m(32), { side: 1, u: 8.2, h: 16, base: 9, green: .9 }); fall(k, m(17), -5.7, floor(m(17)) + 1.5, 30, 4.2); lump(k, frame(k, m(17), -5.1, floor(m(17)) + 1.1), [0, 0, 0], [2.3, 1.1, 4.8], { n: 9, m: 5, rough: .2, color: C.foam, opacity: .85, castShadow: false, nm: 'foam' });
  for (const [q, p, h, r] of [[14, 22, 12.4, .8], [19, 17, 11, .5], [23, 28, 12, .65]]) tube(k, Array.from({ length: 8 }, (_, i) => { const t = i / 7; return k.p(m(mix(q, p, t)) + .5 * sin(t * 9 + q), mix(-10, 9.6, t), floor(m(q)) + h + 1.4 * sin(t * PI) - 3 * t); }), t => r * mix(1.3, .5, t), { sides: 7, color: COLOR.wood, nm: 'root' });
  // the edge of the cliff: the hill on the left, the open sea on the right
  wall(k, m(44), m(84), { side: -1, u: 8.4, h: 19, base: 5, back: true, green: .9 }); wall(k, m(36), m(80), { side: 1, u: 9.2, h: s => floor(s) + 3.6, base: -2, step: 9, green: 0 });
  // the broken stretch: the stream runs on over bare rock, white
  skin(k, E - .6, F + .3, () => -4.9, () => 4.9, (s, u) => floor(s) + bed(abs(u)) + .12 + .05 * sin(s * 2.1 + u * 1.3), { color: '#9fe0e2', opacity: .85, cuts: 9, step: 1.2, solid: false, castShadow: false, tint: (s, u) => [[C.foam, .5 + .5 * sin(s * 1.7 + u * 2.3)]], nm: 'white water' });
  stream(k, E - .1, E + 2.1, (s, u) => max(floor(s) - .35, high(min(s, E)) - .33 * max(0, s - E) ** 2) + bed(abs(u)) + .16, { step: .3, cuts: 5, nm: 'the water shoots over the edge' }); torn(k, E, 1, high); torn(k, F, -1, high);
  // the hill, dark inside, with a hole in its roof
  mouth(k, F + 1, floor(F), { left: 30, right: 26, h: 22, gap: 15, clear: 12.5, deep: 8, lintel: 9, low: .4, green: 0 }); const dark = { r: 9.4, color: '#5d4a3c' }; k.cave(F + 1, m(121), floor, dark); k.cave(m(126.5), m(142), floor, dark); lathe(k, m(123.8), -9.2, floor(m(123.8)) - 2, [[2.3, 0], [1.6, 25]], { n: 16, color: '#fff9e2', opacity: .16, lean: [1.5, 1], emissive: '#c8bd92', nm: 'sunlight' });
  // (where it strikes the pipe the wall is bright, and fades into the wood)
  skin(k, m(123.6), m(129.6), () => -5.72, () => -2.2, (s, u) => floor(s) + RISE - Math.sqrt((RISE - .2) ** 2 - max(0, -u - HALF) ** 2), { color: COLOR.pipe, tint: (s, u) => [['#ffeab4', .95 * smooth(1.25 - 1.25 * Math.hypot((s - m(126.6)) / 2.9, (-u - 4.8 + (u < -4.8 ? .2 : 0)) / 2.1))]], cuts: 12, step: .5, solid: false, castShadow: false, nm: 'sunlight on the pipe' });
  for (const side of [-1, 1]) k.model('sunnycliff', m(123.5), side * 13, floor(m(123)) - 5, [15, 24, 7], { turn: side * -90, color: '#7d6450', nm: 'wall of the light well' });
  for (const [u, w, o, d] of [[-5.4, 4, .6, .3], [-1.8, 3.6, .5, -.2], [2, 4, .55, .2], [5.6, 3.6, .62, 0]]) veil(k, F - .6 + d, u, floor(F) - .4, floor(F) + 21, w, { opacity: o, spread: 1.15, nm: 'curtain of water' });
  // out into the sun
  wall(k, m(139), b - 4, { side: -1, u: 8.6, h: 15, base: -2, back: true, green: .9 }); wall(k, m(143), b - 8, { side: 1, u: 9, h: [[m(143), 10], [m(154), 8.5]], base: [[m(143), -3.5], [m(154), -2]], green: .6 });
  // fruit from wall to wall, up one side and down the other
  for (let s = m(16); s < s1 - 14; s += 4.6) { if (s > E - 7 && s < F + 8) continue; const q = sin((s - m(16)) / 8.2) * 1.12, up = max(0, abs(q) - .62), u = Math.sign(q) * (HALF * min(1, abs(q) * 1.6) + RISE * sin(up)); k.fruit(s, u, floor(s) + RISE * (1 - cos(up)) + .9); }
  for (let i = 0; i < 4; i++) k.fruit(m(86.5 + i * 2.6), 0, floor(m(88)) + 2 + 1.1 * sin((i + .6) / 4 * PI));
}, route(k, a, b) {
  k.do({ do: 'slide', s: a + 1, to: b - 5, board: true, how: 'up' });
} };

/** The rock under the pipe, a hand's breadth outside it all the way up. */
const bed = q => q < HALF ? -.15 : q < 6 ? RISE - Math.sqrt((RISE + .15) ** 2 - (q - HALF) ** 2) : RISE - .08;
/** The sluice gate: two cribs of logs (solid), four tall posts, and the board that is drawn up between them. */
function gate(k, s, y) {
  const P = (d, u, h) => k.p(s + d, u, y + h), logs = [], posts = [];
  for (const side of [-1, 1]) {
    k.add({ t: 'platform', p: P(0, side * 5.4, -2.2), s: [4.7, 10.4, 5.5], yaw: k.yaw(s), tex: 'solid', color: COLOR.post, edgeGrinding: false, nm: 'crib of logs' });
    for (let i = 0; i < 5; i++) logs.push([P(-2.95, side * 2.9, i * .62 + .34), P(-2.95, side * 8, i * .62 + .34), .26], [P(-3.1, side * 3.1, i * .62 + .02), P(2.6, side * 3.1, i * .62 + .02), .2]);
    for (const u of [3.35, 7.6]) posts.push([P(-2.6, side * u, -1), P(-2.6, side * u, 11), .3]);
  }
  posts.push([P(-2.6, -8.6, 10.4), P(-2.6, 8.6, 10.4), .34], [P(-2.6, -8.2, 8), P(-2.6, 8.2, 8), .22]);
  k.beams(logs, { color: COLOR.wood, nm: 'crib of logs' }); k.beams(posts, { nm: 'posts of the gate' }); k.beams([-1.5, 0, 1.5].map(u => [P(-2.45, u, 7.9), P(-2.45, u, 11.6), .74]), { color: COLOR.board, nm: 'the gate, drawn up' });
}
/** Dark hoops on the inside of the pipe, where its pieces meet: they show how it bends, and they fly past. */
function hoops(k, list, y, { w = .42, n = 16, color = '#b9703f' } = {}) {
  const v = [], ix = [], o = k.p(list[0], 0, y(list[0]));
  for (const s of list) { const m = v.length / 3; for (let i = 0; i <= n; i++) { const e = mix(-1, 1, i / n), t = max(0, abs(e) - .4) / .6 * PI / 2, u = Math.sign(e) * (min(1, abs(e) / .4) * HALF + sin(t) * (RISE - .04)), h = RISE * (1 - cos(t)) + .05; for (const d of [-w / 2, w / 2]) v.push(...k.p(s + d, u, y(s + d) + h).map((c, j) => Math.round((c - o[j]) * 1000) / 1000)); } for (let i = 0; i < n; i++) { const c = m + i * 2; ix.push(c, c + 2, c + 1, c + 1, c + 2, c + 3); } }
  k.add({ t: 'mesh', p: o, vertices: v, indices: ix, color, tex: 'solid', solid: false, castShadow: false, doubleSided: true, edgeGrinding: false, nm: 'hoops of the flume' });
}
/** Where the pipe is broken off: its staves stick out in splinters, some long, some short, pale where they are torn, and worn away where the stream shoots over them. */
function torn(k, s, way, y) {
  const o = k.p(s, 0, y(s)), v = [], ix = [], cs = [], n = 27, tone = [COLOR.pipe, '#f0c795'].map(h => [1, 3, 5].map(i => Math.round((parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2 * 1000) / 1000));
  const at = (e, d, up, fresh = 0) => { const t = max(0, abs(e) - .4) / .6 * PI / 2; v.push(...k.p(s + way * d, Math.sign(e) * (min(1, abs(e) / .4) * HALF + sin(t) * RISE), y(s) + RISE * (1 - cos(t)) + up).map((c, j) => Math.round((c - o[j]) * 1000) / 1000)); cs.push(...tone[fresh]); };
  for (let i = 0; i < n; i++) {
    const q = z => rand('torn', way, i, z), e0 = mix(-1, 1, (i + .06) / n), e1 = mix(-1, 1, (i + .94) / n), long = way > 0 && abs(e0 + e1) < .5 ? .15 + .4 * q(2) : q(1) < .2 ? .3 : .7 + 1.9 * q(2) ** 1.4 + .7 * abs(e0), m = v.length / 3, sag = -.25 * q(4) * long;
    at(e0, -.1, .02); at(e1, -.1, .02); at(e0, long * (.35 + .4 * q(3)), sag * .4); at(e1, long * (.35 + .4 * q(5)), sag * .4); at(mix(e0, e1, .15 + .7 * q(6)), long, sag, 1);
    ix.push(m, m + 1, m + 2, m + 1, m + 3, m + 2, m + 2, m + 3, m + 4);
  }
  k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, color: '#ffffff', tex: 'solid', solid: false, doubleSided: true, edgeGrinding: false, nm: 'torn staves' });
}
const knots = (p, q, n, every) => Array.from({ length: n - 1 }, (_, i) => mix(p, q, (i + 1) / n)).filter((_, i) => i % every === 0);
/** A timber frame that stands over the flume, its legs behind the unseen walls. */
function frameOver(k, s, y, { u = 8.1, h = 10.5 } = {}) { const P = (x, z) => k.p(s, x, y + z); return [[P(-u, -1.5), P(-u + .5, h), .24], [P(u, -1.5), P(u - .5, h), .24], [P(-u - 1, h), P(u + 1, h), .28], [P(-u + .3, h - 3.2), P(-u + 3.6, h), .16], [P(u - .3, h - 3.2), P(u - 3.6, h), .16]]; }
