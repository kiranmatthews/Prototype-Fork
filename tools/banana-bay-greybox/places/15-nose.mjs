// S · S out to sea · S back to the rock · S · a rope · two ropes out of the nostrils and down to his mouth · up his cheek · rest · loose loose loose, from side to side · L L over to the red cliff
// The cliff is a giant's face. He runs along it twenty-four metres over the open sea, straight at the great nose, swings past on what hangs out of it, lands beside the mouth and climbs up the cheek.
import { COLOR, line } from '../coast.mjs';
import { C, W, surf, reef, rocks, wall, sin, cos, PI, abs } from '../sea.mjs';
import { frame, loft, lump, tube } from '../shapes.mjs';
import { BUILD } from '../recipes/climb.mjs';
import { flags } from './13-sisters.mjs';
import { one } from './14-chimney.mjs';
const RED = { color: '#cf8a63', color2: '#aa6a4c' }, FACE = '#d8956c', DARK = '#4a2a24', LIP = '#b8604c';
const Y = 24.2, TOP = 24.8, MOUTH = 19.6, PALM = 16.4, TONGUE = 16.8; // how high the decks hang, the last bar, the deck beside his mouth, and what catches whoever misses a rope: his open hand, his tongue
/** The four swinging decks: [from where, how far to the right, how much higher]. Each one overlaps the one before it by a metre. */
const DECKS = [[7, -2.1, 0], [16, 2.1, .5], [25, -2.1, -.6], [34, 0, 0]];
/** The three loose boards: [middle, how far to the right, how high, how long it shakes]. Two metres eighty of air, three metres eighty of board. (The first one waits longest: whoever only got his hands on it has time to climb up.) */
const LOOSE = [[96.7, -1.3, Y + .3, 1.5], [103.3, 1.3, Y + .4, 1.1], [109.9, -1.3, Y + .5, .9]];

/** A deck that hangs like a swing: a yard under its middle, and a rope at either end of the yard, up to the rock. */
function hang(k, s0, s1, y, { u = 0, w = 5, up = 20, ends = [1, 1] } = {}) {
  W(k, s0, s1, y, { u, w, posts: false, ends, nm: 'hanging deck' }); const m = (s0 + s1) / 2, q = w / 2 + .35;
  k.beams([[k.p(m, u - q - .3, y - .62), k.p(m, u + q + .3, y - .62), .26], ...[-q, q].map(e => [k.p(m, u + e, y - .7), k.p(m, u + e * 2.3, y + up), .08])], { color: COLOR.rope, nm: 'hanging ropes' });
}
/** The giant's face, looking out to sea at `s`: head, lips, a sleepy eye under a heavy brow, and a nose that stands out over his way with its underside at `y` and a nostril at two metres and a half before and behind `s`. */
function face(k, s, y) {
  const F = frame(k, s, 0, y), seen = { color: FACE, castShadow: true }, part = (c, size, more) => lump(k, F, c, size, { rough: .015, n: 16, m: 10, ...seen, ...more });
  part([-19, -9, 1], [23, 62, 25], { pow: .9, rough: .02, color: RED.color, nm: 'the giant\'s head' });
  const N = 1.9, slices = [[0, 4.4, 5.2], [1.4, 6.4, 5.6], [3.4, 6.8, 5], [6, 5.4, 4], [9, 3, 3.5], [12, -1, 3.3], [15.5, -5.6, 3.6], [19, -10, 4.4]].map(q => [q[0] + N, q[1], q[2]]); // [how high, how far out, half as wide] (N: so high that the lens stays below it when he flies off the second rope)
  loft(k, slices.map(([v, out, w]) => Array.from({ length: 16 }, (_, i) => { const e = i / 16 * 2 * PI, x = cos(e), z = sin(e); return F([-13 + (out + 13) * (x > 0 ? x ** .8 : -.1), v, w * Math.sign(z) * abs(z) ** .75]); })), { ...seen, nm: 'the giant\'s nose' });
  for (const q of [-1, 1]) { part([-1.4, 2.4 + N, q * 3.9], [9.4, 6, 6.2], { nm: 'the giant\'s nose' }); part([.3, .3 + N, q * 2.7 - 1.2], [4.6, 2.7, 4.6], { color: DARK, castShadow: false, nm: 'nostril' }); }
  part([-7.4, -10.4, 2], [8.6, 3.6, 17], { color: LIP, nm: 'upper lip' }); part([-7.4, -14, 2.4], [9, 4, 14.5], { color: LIP, nm: 'lower lip' }); part([-9.6, -23, 0], [13, 11, 13], { nm: 'the giant\'s chin' });
  // the eye on the side he comes from: half shut, and it looks at him
  part([-10.6, 2.4, -10.4], [7, 5.4, 6.4], { color: C.white, castShadow: false, nm: 'the giant\'s eye' }); part([-9.7, 1.5, -13.1], [2.6, 2.8, 2], { color: '#1f3a3d', castShadow: false, nm: 'the giant\'s eye' });
  part([-10.4, 4.1, -10.4], [8.4, 4.2, 8], { nm: 'eyelid' }); part([-9.6, 7.4, -9.6], [10.5, 3.2, 12], { color: RED.color2, rough: .05, nm: 'heavy brow' });
}

/** His open hand under the first rope: whoever misses it lands in it, and climbs back to the deck by the net. It comes out of the cliff, the fingers towards the sea. */
function hand(k, s, y) {
  const F = frame(k, s, 0, y), bent = (list, r0, r1, m) => tube(m, list.map(F), t => r0 + (r1 - r0) * t ** 1.5, { sides: 9 });
  one(k, m => {
    lump(m, F, [-1.4, -1.7, .4], [13.4, 3.4, 11], { pow: .42, rough: .012, n: 20, m: 10 });
    for (const [z, l] of [[-3.8, .8], [-1.1, 1.1], [1.7, 1.12], [4.4, .9]]) bent([[3.6, -1.5, z], [5.4 + l, -1.55, z], [7.2 + 1.6 * l, -1, z * 1.03], [8.4 + 2.2 * l, .5 * l, z * 1.05], [8.6 + 2.3 * l, 1.7 * l, z * 1.05]], 1.35, .95, m);
    bent([[-3, -1.6, -3.6], [-1.4, -1.2, -5.8], [.8, -.5, -7.2], [2.6, .7, -7.6]], 1.7, 1.05, m); bent([[-5, -1.9, .6], [-9, -2.6, .8], [-14, -4.2, 1.4], [-20, -7, 2]], 3, 4.4, m);
  }, { color: FACE, castShadow: true, doubleSided: true, solid: true, nm: 'the giant\'s hand' });
}
/** His tongue, stuck out over the lower lip under the two ropes. It is as good as a sail: it throws whoever falls on it up to the deck beside the mouth. */
function tongue(k, s, y) {
  const rows = [[-7.5, 5.2, 3.6], [-4.8, 5.2, 4], [-3.2, 4.4, 4.4], [-2.2, 2.5, 4.6], [-1.2, .8, 4.7], [1, .05, 4.7], [3.4, 0, 4.5], [5.4, .5, 3.7], [6.6, 1.5, 2.2]], F = frame(k, s, 0, y);
  loft(k, rows.map(([u, h, w], j) => { const thick = [1, 1.1, 1.2, 1.3, 1.3, 1.3, 1.2, 1, .6][j]; return Array.from({ length: 14 }, (_, i) => { const e = i / 14 * 2 * PI, z = cos(e), v = sin(e); return F([u + (v < 0 ? .35 : 0), h + (v > 0 ? .16 * v - .34 * (1 - abs(z)) : thick * v), w * Math.sign(z) * abs(z) ** .6]); }); }), { color: '#c9455a', castShadow: true, nm: 'the giant\'s tongue' });
  k.bounce(s, 1.8, y - .16, { w: 6, d: 8.2, up: 6.6, color: '#c9455a', nm: 'tongue (springs)' });
}

export default { id: 'nose', name: 'The Nose', spine: [[20, 0], [86, 88], [34, 0]], parts(k, a, b) {
  const y = Y, top = TOP;
  wall(k, a + 1, b - 5, { u: [[a, 11], [a + 8, 14], [a + 58, 16], [a + 74, 10], [a + 84, 7.6], [b - 24, 7.6], [b, 11]], h: [[a, 44], [a + 40, 50], [a + 90, 50], [b, 42]], base: -6, green: .1, ...RED }); k.fence(a + 2, b - 9, -1, { u: [[a + 2, 9], [a + 44, 9], [a + 56, 7], [b, 7.2]], y: 14, h: 34 });
  face(k, a + 61.6, y + 9.4); rocks(k, 'custardgorgecliff', [[a + 12, -8, 42, 26, 12, 18, -90, RED.color2], [a + 33, -8, 42, 26, 12, 18, -90, RED.color], [a + 78, -8, 42, 26, 12, 18, -90, RED.color2]]); // (what the decks hang from)

  // four decks, from side to side; a rope; a rest; two ropes out of the nostrils, and down
  for (const [s, u, up] of DECKS) hang(k, a + s, a + s + 6, y + up, { u, w: 5.2 }); k.swing(a + 43, 0, y, { frame: 'none' }); k.beams([[k.p(a + 43, -1.6, y + 7.7), k.p(a + 43, 1.6, y + 7.7), .24], ...[-1.4, 1.4].map(u => [k.p(a + 43, u, y + 7.7), k.p(a + 43, u * 1.8, y + 20), .1])], { color: COLOR.rope, nm: 'hanging yard' });
  hang(k, a + 49, a + 56, y); k.checkpoint(a + 51.5, -1.9, y, 'Under the giant\'s nose'); k.swing(a + 59, 0, y, { frame: 'none' }); k.swing(a + 64.2, 0, y, { frame: 'none', phase: -PI / 2 }); k.beams([59, 64.2].map(s => [k.p(a + s, 0, y + 7.4), k.p(a + s, 0, y + 12.4), .09]), { color: COLOR.rope, nm: 'rope out of the nostril' });
  hang(k, a + 66.4, a + 81.96, MOUTH, { w: 5.2, up: 25, ends: [1, 0] });
  // a miss costs him nothing but the way back up: the giant holds out his hand, and further on he sticks out his tongue
  hand(k, a + 45.4, PALM); k.net(a + 49, 0, y, y - PALM - .1, 4.6); k.face(a + 49, 1, y, { w: 5.2, foot: PALM - .6, deep: 2.4, seen: false }); k.beams([-2.45, 2.45].map(u => [k.p(a + 48.85, u, PALM - .5), k.p(a + 48.85, u, y - .1), .17]), { nm: 'posts in his palm' });
  tongue(k, a + 62.1, TONGUE); k.face(a + 66.4, 1, MOUTH, { w: 5.2, foot: TONGUE - .4, deep: .5, seen: false }); // (it reaches up to the deck: nobody slips through between the two)
  // his cheek, a net over it, and on top of it a rest with his back to the rock
  lump(k, frame(k, a + 87.1, 0, 18.4), [-4.6, 0, 0], [17, 10.6, 10.2], { pow: .3, rough: .03, n: 20, m: 12, color: FACE, castShadow: true, nm: 'the giant\'s cheek' }); k.face(a + 82, 1, y, { w: 7, foot: MOUTH - 1.2, deep: 4, seen: false }); BUILD.bluff(k, a + 82.4, MOUTH + 4, y - .3, { u: 0, left: 11, right: 3.4, deep: 9.4, invisible: true, edgeGrinding: false }); k.net(a + 82, 0, y, 4.5, 4);
  W(k, a + 82, a + 92, y, { posts: false, w: 7, ends: [0, 1] }); k.checkpoint(a + 87, -2.2, y, 'The Nose'); k.crates(a + 85.4, 1.3, y, 1, 2); k.crates(a + 90.2, -2, y, 2, 1);
  // three boards laid on two ropes, then the last bar
  for (const [s, u, h, shake] of LOOSE) { k.plank(a + s, u, h, { w: 4.8, d: 3.8, shake }); k.y(a + s, h + .1); }
  const mid = line([[a + 91.8, 0], ...LOOSE.map(([s, u]) => [a + s, u]), [a + 114.8, 0]]); k.beams([-1.3, 1.3].flatMap(u => Array.from({ length: 8 }, (_, i) => { const at = j => { const s = a + 91.8 + j * 23 / 8; return k.p(s, mid(s) + u, y + .1 + j * .06 - .35 * sin(j / 8 * PI)); }; return [at(i), at(i + 1), .07]; })), { color: COLOR.rope, nm: 'ropes under the boards' });
  W(k, a + 114.6, a + 124.8, top, { posts: false, w: 5.6 }); k.struts(a + 114.6, a + 124.8, top, { w: 5.6 });
  flags(k, a + 124.5, top, 5.4); W(k, a + 131.9, b - 1, [[a + 131.9, 24.3], [a + 136, top], [b - 1, top]], { posts: false, w: 5.6, ends: [1, 0] });
  BUILD.bluff(k, a + 131.02, 8, 24.16, { u: 0, left: 8, right: 8, deep: 6, invisible: true }); // (the rock under the landing is as solid as it looks: who falls short slides down its front)

  // nothing under him but the sea
  k.surf(a - 1, b - 8, -24, 60); reef(k, a + 4, b - 11, 3, 26, { n: 9, h: 3.6, w: 10 }); surf(k, a + 4, b - 9, 2, { wide: 4.4 }); rocks(k, 'bayrock', [[a + 30, 24, -3, 24, 13, 18, 30, C.wet], [a + 78, 26, -3, 22, 12, 16, 120, C.wet2]]);
  k.model('crowncrashexteriorship', a + 70, 150, -4.5, [21, 29, 60], { turn: 130, color: COLOR.hull, nm: 'ship at sea' });
}, route(k, a, b) {
  const y = Y, top = TOP; k.run(a + 3.4); let from = [4, 0];
  for (const [s, u, up] of DECKS) { const u1 = u * .65; k.hop(a + from[0], a + s + 1.6, y + up, { u: from[1], u1 }); k.run(a + s + 5.6, u * .25); from = [s + 6, u * .25]; }
  k.run(a + 39); k.ropes(a + 40, [a + 43], a + 51, y); k.run(a + 54); k.ropes(a + 56, [a + 59, a + 64.2], a + 72.2, MOUTH); k.run(a + 80.4); k.climb(a + 82, 0, y); k.run(a + 91);
  k.boards(a + 92, LOOSE.map(([s, u, h]) => [a + s, u, h + .2, 3.8]), a + 116.2, top); k.run(a + 124.3); k.hop(a + 124.8, a + 132.5, 24.5, { double: true }); k.run(b + 3);
} };
