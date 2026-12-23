// The Broken Galleon. the net · a look · down · down · the swinging anchor · the rope over the hold · rest · ! · the mast · a rock · the mast · her sail
// She lies in three pieces. He climbs her stern, tumbles down through her decks, swings over the open hold, and leaves through the hole in her bow.
import { COLOR, SEA, mix, smooth } from '../coast.mjs';
import { TAU, add, lerp3, frame, loft, drum, tube } from '../shapes.mjs';
import { C, W, ring, surf, stone, reef, drape, bunting, netpad, spar } from '../sea.mjs';
import { sands, lines, skirts } from './10-strand.mjs';

const { sin, cos, round } = Math, DARK = '#5a4334', IRON = '#3f4246';
/** Iron bands about a mast from p to q, `d` thick at p and `e` at q, one every `gap` metres. */
function bands(k, p, q, d, e, gap = 3) { const L = Math.hypot(...q.map((v, i) => v - p[i])), at = t => lerp3(p, q, t); for (let l = gap * .6; l < L - .6; l += gap) tube(k, [at(l / L), at((l + .34) / L)], mix(d, e, l / L) / 2 + .05, { sides: 8, color: IRON, nm: 'iron band' }); }

export default { id: 'galleon', name: 'The Broken Galleon', spine: [[64, 0], [30, -16], [36, 0]], parts(k, a, b) {
  const m = v => a + v, H = frame(k, m(64), 0, 0), hull = (s, u, y) => H([u, y, s - 64]); // (her own axis: straight on where the way bends off to the right)
  sands(k, lines([m(18), b + 14, 6]), [-50, -42, -34, -26, -18, -10, -2, 6, 13, 19, 25, 32, 40, 52], (s, u) => -3.2 - 4.6 * smooth((u - 12) / 24) + .16 * sin(s * .17 + u * .11), { nm: 'bottom of the bay', foam: false }); k.swim(m(14), b + 14, [[m(14), -16], [b - 20, -16], [b, -44]], [[m(14), 20], [b, 26]]);
  reef(k, m(18), b - 4, 19, 34, { n: 11, h: 4.4, w: 8 }); reef(k, m(20), b, -36, -20, { n: 6, h: 2.4, w: 6 }); surf(k, b - 8, b, 26, { wide: 3 });
  k.model('crownroyalhull', m(64), 0, -4.6, [27, 17, 101], { color: COLOR.hull, nm: 'the galleon' }); ring(k, m(36), 0, 24, 40, { wide: 2 }); ring(k, m(90), 0, 20, 46, { wide: 2 });
  /** What of her is solid is unseen: floors with bulwarks along her own axis, `rows` of [s, y at each of `U`], none where a height is missing. */
  const deck = (U, rows, nm) => { const v = [], ix = [], o = hull(rows[0][0], 0, 0), n = U.length; for (const [s, Y] of rows) U.forEach((u, i) => v.push(...hull(s, u, (Y[i] ?? 0) + .03).map((q, j) => round((q - o[j]) * 1000) / 1000)));
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) if ([rows[j][1][i], rows[j][1][i + 1], rows[j + 1][1][i], rows[j + 1][1][i + 1]].every(q => q !== null)) { const p = j * n + i; ix.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); }
    k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: COLOR.hull, invisible: true, solidSides: true, edgeGrinding: false, nm }); };

  // up her stern by the net to the taffrail; the whole broken ship lies before him
  k.add({ t: 'platform', p: k.p(m(15.3), 0, 5.4), s: [27, 10.7, 3], yaw: k.yaw(m(15.3)), invisible: true, edgeGrinding: false, nm: 'stern (solid)' }); k.net(m(13.8), -2.2, 10.8, 7.7, 5.4);
  W(k, m(13.7), m(23.4), 10.8, { base: 7.8, w: 7, ends: [0, 1] }); k.y(m(13.2), 3.2); k.y(m(14.4), 10.8);
  // down over the poop and the waist, each piece at its own slant
  W(k, m(20), m(36), [[m(20), 8], [m(36), 7.4]], { posts: false, w: 7, ends: [0, 1] }); W(k, m(39), m(55.2), 4.3, { u: -.3, w: 13.6, base: -3.4 });
  for (const q of [-1, 1]) { k.railing(m(13.9), m(23.2), 10.8, q * 3.4, { solid: false }); k.railing(m(24), m(35.8), s => 7.8 - (s - m(24)) * .033, q * 3.4, { solid: false }); k.fence(m(14), m(36), q, { u: 3.7, y: 7, h: 24 }); k.fence(m(37), m(55), q, { u: q > 0 ? 6.5 : 7.1, y: 3, h: 20 }); k.fence(m(55), m(68), q, { u: 10.5, y: -6, h: 26 }); }
  k.crates(m(30), 2, 7.6, 2, 1); k.crate(m(31.2), -2.2, 7.6); k.checkpoint(m(41.4), -3.6, 4.3, 'The Broken Galleon');
  // the anchor swings on her yard across the whole deck
  k.add({ t: 'pendulum', p: k.p(m(47.6), 0, 10.4), len: 5, amp: .9, speed: 1.2, phase: 0, yaw: k.yaw(m(47.6)), nm: 'swinging anchor' }); k.crates(m(51.4), 4.4, 4.3, 2, (i, j) => 'wood'); k.crate(m(51.2), -5.6, 4.3, 'nitro'); k.crate(m(52.4), 3.4, 4.3);
  // the rope over the open hold, hung on her fallen mainmast; hatches float below, and under the fore deck lies what she carried
  spar(k, [m(44), -15.2, 14.6], [m(72.4), 15.2, 10.6], 1.1, { solid: false, color: COLOR.trunk, nm: 'fallen mainmast' }); k.swing(m(58.2), 0, 4.3, { frame: 'none', over: 7.6, amp: .35 });
  for (const [q, u] of [[57, -2.8], [59.4, -1], [61.4, -3]]) k.raft(m(q), u, .5, { w: 3, d: 2.6, way: 'up', amp: .25, speed: 1.4, phase: q, nm: 'floating hatch' });
  k.walk(m(62.4), m(69), 1.6, { w: 13, base: -3.4 }); k.add({ t: 'platform', p: k.p(m(69.3), 0, -.4), s: [21, 9.6, .5], yaw: k.yaw(m(69.3)), tex: 'solid', color: DARK, edgeGrinding: false, nm: 'bulkhead' }); k.add({ t: 'platform', p: k.p(m(53.4), 0, -.8), s: [21, 9, .5], yaw: k.yaw(m(53.4)), invisible: true, edgeGrinding: false, nm: 'bulkhead (solid)' });
  k.model('crowntreasurehoard', m(67.6), 3.6, 1.6, [3.4, 2.4, 2.6], { turn: -60, color: C.yellow, nm: 'treasure' }); k.crates(m(67.4), .4, 1.6, 2, 1); k.ladder(m(64.2), -2.8, 4.62, 3.1);
  // her fore deck: boards, then the ship's own planks
  W(k, m(64.2), m(74), 4.62, { posts: false, w: 8, ends: [0, 0] }); deck([-10.5, -9, -7.5, -6, -4.5, 0, 2.2, 4.5, 6, 7.5, 9, 10.5], [[65.7, 4.4], [70, 4.42], [76, 4.45], [80, 4.6], [85.4, 4.75], [87.6, 4.85], [90, 4.95], [92, 5.3], [94, 5.6], [96, 6], [98, 6.6], [100, 7.3], [102, 7.8], [104, 8.1]].map(([s, y]) => [s, [4.8, 3, 1.4, .5, 0, 0, 0, 0, .7, 1.8, 3, 4.8].map((q, i) => i > 6 && s > 86 ? null : y + q)]), 'fore deck (solid)');
  k.enemy('grunt', m(75.6), .4, 4.6, { range: 2.6 }); k.crate(m(80.4), 2.4, 4.7, 'nitrobang'); k.crates(m(79.4), -3.4, 4.65, 2, 2); k.crate(m(91), -4.6, 5.2, 'nitro'); k.crate(m(67.8), -5.4, 1.6, 'nitro');
  // the fallen foremast: out through the hole in her side, over a rock, and out over the water
  spar(k, [m(83.6), 0, 3.94], [m(101), 0, 5.84], 1.7, { nm: 'fallen foremast' }); stone(k, m(101.4), .3, 6.6, { w: 7, d: 5.6, h: 10.4, rock: C.wet2, nm: 'the rock that broke her' }); drum(k, m(101.4), .3, 6.56, [3.3, 2.6], { deep: 9.6, n: 11, invisible: true, note: false, nm: 'the rock (solid)' }); k.net(m(98.8), 2.2, 6.6, 8.1, 2.4); spar(k, [m(103), 0, 5.86], [m(122.2), 0, 4.36], 1.6, { d1: 1.4, nm: 'fallen foremast' });
  // (its bands, and the crow's nest, a barrel lying on its side in his way: he hops over it)
  bands(k, k.p(m(83.6), 0, 3.94), k.p(m(101), 0, 5.84), 1.7, 1.7); bands(k, k.p(m(103), 0, 5.86), k.p(m(122.2), 0, 4.36), 1.6, 1.4);
  { const G = frame(k, m(111), 0, 5.4), ring = (r, f) => Array.from({ length: 14 }, (_, i) => G([cos(i / 14 * TAU) * r, sin(i / 14 * TAU) * r, f])); loft(k, [ring(1.35, -.75), ring(1.6, -.75), ring(1.75, 0), ring(1.6, .75), ring(.7, .75), ring(.7, .5), ring(1.4, .5), ring(1.35, -.75)], { caps: false, flat: true, color: COLOR.hull, nm: "crow's nest" }); }
  k.add({ t: 'platform', p: k.p(m(111), 0, 6.45), s: [1.9, 1.3, 1.3], yaw: k.yaw(m(111)), invisible: true, edgeGrinding: false, nm: "crow's nest (solid)" });
  k.y(m(83), 4.7); k.y(m(100), 6.5); k.y(m(103), 6.6); k.y(m(121.8), 5);
  // a piece of her deck to climb out on, and her sail, stretched between four poles: it throws him up to the First Sister
  skirts(k, [k.walk(m(115.4), m(123.4), 2.6, { u: 4.1, w: 5, base: -3.4 })], { foot: -3.3 }); netpad(k, b - 2, .4, 1.9, { w: 7.6, d: 7.2, up: 6.4 }); k.y(b - 2, 2.6); k.y(b, 2.6);
  // the mizzen with its torn sail over the stern
  spar(k, [m(29), -7.4, 6], [m(25), -9.4, 34], 1.2, { d1: .7, solid: false }); spar(k, [m(26), -20.4, 29.6], [m(26.4), 5.6, 27.2], .7, { d1: .5, solid: false }); drape(k, m(25.4), -8.8, 28, 21, 8.6, C.white, -5); bunting(k, [m(25), -9.4, 33.4], [m(60), 11, 13], { n: 16, sag: 3 });
}, route(k, a, b) {
  k.run(a + 10, -1.4); k.climb(a + 13.8, -2.2, 10.8); k.run(a + 23); k.hop(a + 23.4, a + 27.2, 7.7); k.run(a + 35.6); k.hop(a + 36, a + 40.4, 4.3); k.do({ do: 'pendulum', s: a + 47.6 }); k.ropes(a + 55.2, [a + 58.2], a + 66, 4.62);
  k.run(a + 82); k.do({ do: 'beam', s: a + 84.4, to: a + 99.4 }); k.trail(a + 85, a + 98, s => 5.1 + (s - a - 84) * .11, { gap: 3.2 }); k.run(a + 102.6); k.do({ do: 'beam', s: a + 104, to: a + 107.4 }); k.hop(a + 109.6, a + 113.6, 5.7, { fruit: 3 }); k.do({ do: 'beam', s: a + 114, to: a + 118.6 }); k.springs(a + 121.8, [[a + 128, .4]], a + 135.6, 6.6, { u1: -.6, jump: true });
  k.side('down over the hatches into the hold', [a + 50, -1, 4.3], [{ do: 'hop', s: a + 55.2, u: -1, to: a + 59.4, u1: -1, y: .6 }, { do: 'hop', s: a + 60.6, u: -1, to: a + 63.4, u1: -1.6, y: 1.6 }, { do: 'up', s: a + 64.2, u: -2.8, y: 4.62 }]);
  k.side('over her bow', [a + 82, -3, 4.7], [{ do: 'run', s: a + 90, u: -6.6 }, { do: 'run', s: a + 98, u: -6 }, { do: 'hop', s: a + 100.4, u: -3.4, to: a + 102, u1: .4, y: 6.6 }]);
} };
