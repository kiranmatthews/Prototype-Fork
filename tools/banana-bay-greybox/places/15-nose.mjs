// S S S S · a rope · two ropes out of the nostrils · S · rest · loose loose loose · S · L over to the red cliff
// The cliff is a giant's face. He runs along it twenty-four metres over the open sea, straight at the great nose, and swings past on what hangs out of it.
import { COLOR } from '../coast.mjs';
import { C, W, surf, reef, rocks, wall, sin, cos, PI, abs } from '../sea.mjs';
import { frame, loft, lump } from '../shapes.mjs';
const RED = { color: '#cf8a63', color2: '#aa6a4c' }, FACE = '#d8956c', DARK = '#4a2a24';

/** A deck that hangs like a swing: a yard under its middle, and a rope at either end of the yard, up to the rock. */
function hang(k, s0, s1, y, { w = 5, up = 20 } = {}) {
  W(k, s0, s1, y, { w, posts: false, nm: 'hanging deck' }); const m = (s0 + s1) / 2, q = w / 2 + .35;
  k.beams([[k.p(m, -q - .3, y - .62), k.p(m, q + .3, y - .62), .26], ...[-q, q].map(u => [k.p(m, u, y - .7), k.p(m, u * 1.5, y + up), .1])], { color: COLOR.rope, nm: 'hanging ropes' }); k.y(s0 + .4, y); k.y(s1 - .4, y);
}
/** The giant's face, looking out to sea at `s`: head, lips, and a nose that stands out over his way with its underside at `y` and a nostril at four metres before and behind `s`. */
function face(k, s, y) {
  const F = frame(k, s, 0, y), seen = { color: FACE, castShadow: true }, part = (c, size, more) => lump(k, F, c, size, { rough: .015, n: 16, m: 10, ...seen, ...more });
  part([-19, -9, 1], [23, 62, 25], { pow: .9, rough: .02, color: RED.color, nm: 'the giant\'s head' });
  const slices = [[0, 4.4, 5.6], [1.4, 6.4, 6], [3.4, 6.8, 5.2], [6, 5.4, 4], [9, 3, 3.5], [12, -1, 3.3], [15.5, -5.6, 3.6], [19, -10, 4.4]]; // [how high, how far out, half as wide]
  loft(k, slices.map(([v, out, w]) => Array.from({ length: 16 }, (_, i) => { const e = i / 16 * 2 * PI, x = cos(e), z = sin(e); return F([-13 + (out + 13) * (x > 0 ? x ** .8 : -.1), v, w * Math.sign(z) * abs(z) ** .75]); })), { ...seen, nm: 'the giant\'s nose' });
  for (const q of [-1, 1]) { part([-1.4, 2.4, q * 4.8], [9.4, 6, 6.6], { nm: 'the giant\'s nose' }); part([.3, .3, q * 4 - 1.5], [4.6, 2.7, 5.4], { color: DARK, castShadow: false, nm: 'nostril' }); }
  part([-7.4, -10.4, 0], [8.6, 3.6, 15], { color: '#b8604c', nm: 'upper lip' }); part([-7.4, -14, .4], [9, 4, 12.5], { color: '#b8604c', nm: 'lower lip' }); part([-9.6, -23, 0], [13, 11, 13], { nm: 'the giant\'s chin' });
}

export default { id: 'nose', name: 'The Nose', spine: [[20, 0], [86, 88], [34, 0]], parts(k, a, b) {
  const y = 24.2, top = 24.8;
  wall(k, a + 1, b - 5, { u: [[a, 11], [a + 8, 14], [a + 58, 16], [a + 74, 10], [a + 84, 7.6], [b - 24, 7.6], [b, 11]], h: [[a, 44], [a + 40, 50], [a + 90, 50], [b, 42]], base: -6, green: .1, ...RED }); k.fence(a + 2, b - 9, -1, { u: [[a + 2, 9], [a + 44, 9], [a + 56, 7], [b, 7.2]], y: 14, h: 34 });
  face(k, a + 63, y + 7.4); rocks(k, 'custardgorgecliff', [[a + 12, -8, 42, 26, 12, 18, -90, RED.color2], [a + 33, -8, 42, 26, 12, 18, -90, RED.color], [a + 78, -8, 42, 26, 12, 18, -90, RED.color2]]); // (what the decks hang from)

  // four decks, all alike; a rope; two ropes; one deck more
  for (const s of [7, 16, 25, 34]) hang(k, a + s, a + s + 6, y); k.swing(a + 43, 0, y, { frame: 'none' }); k.beams([[k.p(a + 43, -1.6, y + 7.7), k.p(a + 43, 1.6, y + 7.7), .24], ...[-1.4, 1.4].map(u => [k.p(a + 43, u, y + 7.7), k.p(a + 43, u * 1.8, y + 20), .1])], { color: COLOR.rope, nm: 'hanging yard' }); hang(k, a + 49, a + 56, y); k.swing(a + 59, 0, y, { frame: 'none' }); k.swing(a + 67, 0, y, { frame: 'none', phase: PI }); hang(k, a + 73, a + 79, y);
  // rest, with his back to the rock
  W(k, a + 82, a + 92, y, { posts: false, w: 7 }); k.struts(a + 82, a + 92, y, { w: 7 }); k.railing(a + 83, a + 91.4, y, 3.4); k.checkpoint(a + 87, -2.2, y, 'The Nose'); k.crates(a + 89, 1.6, y, 2, 2); k.y(a + 82.5, y); k.y(a + 91.5, y);
  k.model('coastspire', a + 88, -9.4, y - 7, [15, 7.6, 9], { turn: 90, color: RED.color2, nm: 'ledge' });
  // three boards laid on two ropes, then the last bar
  for (const [i, s] of [95.7, 100.8, 105.9].entries()) { k.plank(a + s, i % 2 ? .7 : -.5, y + .3 + i * .1, { w: 3.6, d: 2.8 }); k.y(a + s, y + .4 + i * .1); }
  k.beams([-1.1, 1.1].flatMap(u => Array.from({ length: 6 }, (_, i) => { const at = j => k.p(a + 91.8 + j * 3, u, y + .1 + j * .08 - .35 * sin(j / 6 * PI)); return [at(i), at(i + 1), .07]; })), { color: COLOR.rope, nm: 'ropes under the boards' });
  for (const [s0, s1] of [[109.7, 115.3], [118.3, 125.3]]) { W(k, a + s0, a + s1, top, { posts: false, w: 5.6 }); k.struts(a + s0, a + s1, top, { w: 5.6 }); k.y(a + s0 + .4, top); k.y(a + s1 - .4, top); }
  k.pennants(a + 125, top, { w: 5.4 }); W(k, a + 130.9, b - 1, [[a + 130.9, 24.3], [a + 136, top], [b - 1, top]], { posts: false, w: 5.6, ends: [1, 0] }); k.y(a + 131.4, 24.5); k.y(a + 136, top);

  // nothing under him but the sea
  k.surf(a - 1, b - 8, -24, 60); reef(k, a + 4, b - 20, 3, 26, { n: 16, h: 3.6, w: 8 }); surf(k, a + 4, b - 22, 2, { wide: 4.4 }); rocks(k, 'bayrock', [[a + 30, 24, -3, 24, 13, 18, 30, C.wet], [a + 78, 26, -3, 22, 12, 16, 120, C.wet2]]);
  k.model('crowncrashexteriorship', a + 70, 150, -4.5, [21, 29, 60], { turn: 130, color: COLOR.hull, nm: 'ship at sea' });
}, route(k, a, b) {
  const y = 24.2, top = 24.8; k.run(a + 3.4); k.hop(a + 4, a + 8.6, y);
  for (const s of [13, 22, 31]) { k.run(a + s - .4); k.hop(a + s, a + s + 4.6, y); }
  k.run(a + 39); k.ropes(a + 40, [a + 43], a + 51, y); k.run(a + 54); k.ropes(a + 56, [a + 59, a + 67], a + 75, y); k.run(a + 78.6); k.hop(a + 79, a + 83.6, y); k.run(a + 91);
  k.boards(a + 92, [[a + 95.7, -.5, y + .5, 2.8], [a + 100.8, .7, y + .6, 2.8], [a + 105.9, -.5, y + .7, 2.8]], a + 111.2, top); k.run(a + 114.9); k.hop(a + 115.3, a + 119.9, top); k.run(a + 124.8); k.hop(a + 125.3, a + 132.4, 24.5); k.run(b + 3);
} };
