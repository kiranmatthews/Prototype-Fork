// The Broken Galleon. the net · a look · down · down · past the swinging weight, which guards the crates on the right · the rope over the hold · rest, a crab · ! · the mast · a rock · the mast, over the crow's nest · her sail
// She lies in three pieces. He climbs her stern, tumbles down through her decks, swings over the open hold, and leaves through the hole in her bow.
import { COLOR, mix, smooth } from '../coast.mjs';
import { TAU, lerp3, frame, loft, sheet, tube } from '../shapes.mjs';
import { C, W, ring, surf, stone, reef, drape, bunting, spar, skin } from '../sea.mjs';
import { sands, lines, skirts, blocks, corners } from './10-strand.mjs';

const { min, max, abs, sin, cos, round } = Math, DARK = '#5a4334', IRON = '#3f4246';
/** Iron bands about a mast from p to q, `d` thick at p and `e` at q, one every `gap` metres. */
function bands(k, p, q, d, e, gap = 3) { const L = Math.hypot(...q.map((v, i) => v - p[i])), at = t => lerp3(p, q, t); for (let l = gap * .6; l < L - .6; l += gap) tube(k, [at(l / L), at((l + .34) / L)], mix(d, e, l / L) / 2 + .05, { sides: 8, color: IRON, nm: 'iron band' }); }

/** Her torn sail, tied by its corners to four posts: red and white, it hangs down in the middle, and it throws whoever comes down in it `up` metres. */
function sail(k, s, u, y, { w, d, up }) {
  k.bounce(s, u, y, { w, d, up, color: C.red, nm: 'her sail' }); const n = 9, on = [], tone = [C.red, C.white].map(h => [1, 3, 5].map(i => round((parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2 * 1000) / 1000)), P = (x, z, h) => k.p(s + z * d / 2, u + x * w / 2, y + h);
  const cloth = z => Array.from({ length: n }, (_, i) => [i, i + 1].map(e => { const x = mix(-1.05, 1.05, e / n), over = abs(z) > 1.1; return P(x, over ? Math.sign(z) * 1.07 : z * 1.05, .24 + (z < 0 ? .5 : 1.5) * abs(x) ** 3 * abs(over ? 1 : z) ** 3 - (over ? .62 + .1 * (e % 2) : 0)); })).flat(); // (every stripe has its own two edges, so that the colours stay apart; at both ends the cloth hangs over; its front corners hang low, level with the boards beside it, because there he runs onto it)
  const rows = [-2, -1, -.8, -.5, 0, .5, .8, 1, 2]; for (const _ of rows) for (let i = 0; i < n; i++) on.push(...tone[i % 2], ...tone[i % 2]); sheet(k, rows.map(cloth), { color: '#ffffff', colors: on, nm: 'her sail' });
  k.beams([-1, 1].flatMap(a => [-1, 1].flatMap(b => { const top = k.p(s + a * (d / 2 + .9), u + b * (w / 2 + .9), y + 2.7); return [[k.p(s + a * (d / 2 + .5), u + b * (w / 2 + .5), -3), top, .2], [P(b * 1.05, a * 1.05, a < 0 ? .74 : 1.74), top.map((q, i) => q - (i === 1 ? .35 : 0)), .07]]; })), { nm: 'posts of the sail' });
}

export default { id: 'galleon', name: 'The Broken Galleon', spine: [[64, 0], [30, -16], [36, 0]], parts(k, a, b) {
  const m = v => a + v, H = frame(k, m(64), 0, 0), hull = (s, u, y) => H([u, y, s - 64]); // (her own axis: straight on where the way bends off to the right)
  sands(k, lines([m(18), b + 14, 6]), [-50, -42, -34, -26, -18, -10, -2, 6, 13, 19, 25, 32, 40, 52], (s, u) => -3.2 - 4.6 * smooth((u - 12) / 24) + .16 * sin(s * .17 + u * .11), { nm: 'bottom of the bay', foam: false }); k.swim(m(14), b + 14, [[m(14), -16], [b - 20, -16], [b, -44]], [[m(14), 20], [b, 26]]);
  reef(k, m(18), b - 4, 19, 34, { n: 10, h: 4.4, w: 8 }); reef(k, m(20), b, -36, -20, { n: 6, h: 2.4, w: 6 }); surf(k, b - 8, b, 26, { wide: 3 });
  k.model('crownroyalhull', m(64), 0, -4.6, [27, 17, 101], { color: COLOR.hull, nm: 'the galleon' }); ring(k, m(36), 0, 24, 40, { wide: 2 }); ring(k, m(90), 0, 20, 46, { wide: 2 });
  /** What of her is solid is unseen: floors with bulwarks along her own axis, `rows` of [s, y at each of `U`], none where a height is missing. */
  const deck = (U, rows, nm) => { const v = [], ix = [], o = hull(rows[0][0], 0, 0), n = U.length; for (const [s, Y] of rows) U.forEach((u, i) => v.push(...hull(s, u, (Y[i] ?? 0) + .03).map((q, j) => round((q - o[j]) * 1000) / 1000)));
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) if ([rows[j][1][i], rows[j][1][i + 1], rows[j + 1][1][i], rows[j + 1][1][i + 1]].every(q => q !== null)) { const p = j * n + i; ix.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); }
    k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: COLOR.hull, invisible: true, solidSides: true, edgeGrinding: false, nm }); };

  // up her stern by the net to the taffrail; the whole broken ship lies before him
  const solids = [[corners(k, m(17), 0, 10.75, [7.2, 6.4]), 14]]; k.net(m(13.8), 0, 10.8, 5.3, 7);
  W(k, m(13.7), m(23.4), 10.8, { base: 7.8, w: 7, ends: [0, 1] }); k.y(m(8), 5.2); k.y(m(13.2), 5.7); k.y(m(14.4), 10.8);
  // down over the poop and the waist, each piece at its own slant
  W(k, m(20), m(35), [[m(20), 8], [m(35), 7.42]], { posts: false, w: 7, ends: [0, 1] }); W(k, m(35.2), m(55.2), 4.3, { u: -.3, w: 13.6, posts: false, ends: [1, 0] }); k.face(m(55.2), -1, 4.3, { u: -.3, w: 13.6, seen: false }); // (no timber under this one: whoever swims in the hold has it before the lens)
  k.add({ t: 'platform', p: k.p(m(34.7), -.3, 2.1), s: [13.6, 9.6, .5], yaw: k.yaw(m(34.7)), tex: 'solid', color: COLOR.hull, edgeGrinding: false, nm: 'bulkhead' });
  for (const q of [-1, 1]) { k.railing(m(13.9), m(23.2), 10.8, q * 3.4, { solid: false }); k.railing(m(24), m(34.8), s => 7.84 - (s - m(24)) * .039, q * 3.4, { solid: false }); }
  // the edge of the course: across her stern beside the net, then along her sides, so that nobody goes overboard or swims through her planks, and from her bow on where the reef begins
  // (one line for each side, which crosses the fences of its neighbours at a flat angle: where two such walls meet in a corner he slips through between them)
  for (const line of [[[-8, 15], [6, 12.4], [13.6, 12.4], [13.6, 3.9], [35.3, 3.7], [35.3, 6.5], [55.4, 6.5], [55.4, 10.5], [62.2, 10.5], [62.2, 7.7], [72, 7.4], [80, 6.5], [85, 5.8], [86.4, 5.8], [88, 7.2], [91, 6.7], [95, 5.4], [97, 4.6], [98.6, 14.6], [111, 14.8], [124, 15], [130, 25.6], [143.7, 25.6], [143, 18], [145, 8]], [[-8, -15], [6, -12.4], [13.6, -12.4], [13.6, -3.9], [35.3, -3.7], [35.3, -7.1], [55.4, -7.1], [55.4, -10.5], [62.2, -10.5], [62.2, -7.7], [72, -8], [80, -9], [86, -9.2], [92, -8.6], [98, -7.4], [101, -6.6], [103.4, -4.4], [113.2, -3.8], [118, -4.4], [121, -13], [125.6, -19.5], [126.1, -14], [128.3, -9.1], [131.6, -6.3], [135, -6.2]]]) {
    const P = line.map(([s, u]) => k.p(m(s), u, -6)), pts = P.map(q => [round((q[0] - P[0][0]) * 1000) / 1000, round((q[2] - P[0][2]) * 1000) / 1000]); k.add({ t: 'coastwall', p: P[0], w: .6, rise: 38, nm: 'edge of the course', pts });
    k.add({ t: 'wallpath', p: P[0], w: .2, rise: 38, invisible: true, nm: 'edge of the course for hands', pts }); } // (a second one, thin, inside the first: it also stops him where he would pull himself up through a corner of it, off the bulkhead)
  k.crates(m(30), 1.7, 7.6, 2, 1); k.crate(m(31.1), 2.2, 7.6); k.checkpoint(m(39), -4.8, 4.3, 'The Broken Galleon'); // (the crates stand on the right of the poop: he comes down in the middle or on the left, where the weight does not reach)
  // a weight swings on a chain over the right half of the deck, before the crates, and has worn a groove in the boards that shows how far it comes. (Over the whole deck it took one in three who came down from the poop: they land right before it.) It hangs ten metres before the brink: whoever waits there for the rope has the chain behind the lens (the game hangs it in a grey frame: ship's timbers hide that)
  k.add({ t: 'pendulum', p: k.p(m(45), 4.2, 14), len: 8.6, amp: .2, speed: 1.15, phase: 0, yaw: k.yaw(m(45)), nm: 'swinging weight' }); k.crates(m(49.4), 4.6, 4.3, 2); k.crate(m(50.4), 3.6, 4.3); k.crate(m(50.4), 5.6, 4.3);
  skin(k, m(44.2), m(45.8), s => 4.1 - 2.5 * Math.sqrt(max(0, 1 - ((s - m(45)) / .85) ** 2)), s => 4.1 + 2.3 * Math.sqrt(max(0, 1 - ((s - m(45)) / .85) ** 2)), () => 4.36, { color: '#6d4a30', cuts: 1, step: .2, solid: false, castShadow: false, nm: 'groove of the weight' });
  k.beams([...[-5.6, 14].map(u => [k.p(m(45), u, 3.2), k.p(m(45), u, 15.1), .46]), [k.p(m(45), -7.2, 14.3), k.p(m(45), 15.2, 14.3), .42]], { color: COLOR.trunk, nm: 'timbers over the deck' }); solids.push([[[0, -.5], [.4, 0], [0, .5], [-.4, 0]].map(([x, f]) => k.p(m(45) + f, x - 5.6, 9)), 5]);
  // the rope over the open hold, hung on her fallen mainmast; hatches float below, and under the fore deck lies what she carried
  spar(k, [m(44), -15.2, 14.6], [m(72.4), 15.2, 10.6], 1.1, { solid: false, color: COLOR.trunk, nm: 'fallen mainmast' }); k.swing(m(58.2), 0, 4.3, { frame: 'none', over: 7.6, amp: .35 });
  for (const [q, u] of [[57, -3], [59, 2.7], [60.9, -3]]) { const bob = { axis: 'y', amp: .25, speed: 1.4, phase: q };
    k.raft(m(q), u, .5, { w: 3, d: 2.6, way: 'up', ...bob, nm: 'floating hatch' }); k.add({ t: 'mover', p: k.p(m(q), u, -.45), s: [2.9, 1.8, 2.5], yaw: k.yaw(m(q)), ...bob, invisible: true, nm: 'floating hatch hull' }); } // (a thin one holds fast whoever comes up under it)
  const floor = k.walk(m(62.4), m(69), 1.6, { w: 15, base: -3.4 }); k.add({ t: 'platform', p: k.p(m(69.3), 0, -.4), s: [21, 9.6, .5], yaw: k.yaw(m(69.3)), tex: 'solid', color: DARK, edgeGrinding: false, nm: 'bulkhead' }); solids.push([corners(k, m(53.4), 0, 3.7, [21, .5]), 9]);
  k.model('crowntreasurehoard', m(67.4), 4.2, 1.6, [3.4, 2.4, 2.6], { turn: -60, color: C.yellow, nm: 'treasure' }); k.crates(m(65.8), 2.7, 1.6, 1, 2); k.net(m(64.2), -1.6, 4.62, 3.1, 6);
  k.add({ t: 'platform', p: k.p(m(66.9), -2.95, -.38), s: [9.1, 9.6, 4.4], yaw: k.yaw(m(66.9)), tex: 'solid', color: COLOR.hull, edgeGrinding: false, nm: 'store room' }); // (close behind the net: whoever runs on under the deck comes to it, and not to a dark end)
  // her fore deck: boards, then the ship's own planks
  W(k, m(64.2), m(74), 4.62, { posts: false, w: 8, ends: [0, 0] }); const across = [-10.5, -9, -7.5, -6, -4.5, -1.1, -.7, -.55, .65, .8, 2.2, 4.5, 6, 7.5, 9, 10.5], flat = [4.8, 3.2, 1.5, .55, 0], steep = [4.8, 3.6, 2.6, 1.25, .3], nose = [0, 0, .5, 1.5, 3, 7.4];
  // (where, how high, and how much higher the beam along her middle: towards the bow her sides come in, and at the end is a step up to her forecastle. To the left of the beam
  // it is a slope, the fourth number, because the edge of the course passes there: along a step he would go through it hand over hand)
  deck(across, [[65.7, 4.4, 0], [76, 4.43, 0], [80, 4.6, 0], [84, 4.7, 0], [88, 4.83, 0], [91.4, 4.92, 0], [92, 5.02, .7], [94, 5.45, .85], [96, 6.08, .85], [97.6, 6.42, .95], [99.4, 6.85, 1.2, 7.5], [99.6, 8.1, .5, 7.62], [100.4, 8.1, .5], [102.6, 8.1, .5], [104, 8.1, .5, null]].map(([s, y, beam, left = y]) => [s, across.map((u, i) => {
    const q = min(i, 15 - i), side = q < 5 ? mix(flat[q], steep[q], smooth((s - 82) / 6)) : 0; return i > 10 && s > 84 ? null : i > 5 ? y + side + (q > 6 ? beam : 0) : left === null ? nose[i] : left + side; })]), 'fore deck (solid)');
  k.enemy('grunt', m(75.6), .4, 4.6, { range: 2.6 }); k.crate(m(80.4), 2.4, 4.7, 'nitrobang'); k.crates(m(79.4), -3.4, 4.65, 2, 2); k.crate(m(82.7), 5.2, 4.7, 'nitro'); k.crate(m(67.6), 7, 1.6, 'nitro');
  k.crates(m(94), -7.3, 6.1, 1, 2); tube(k, [hull(103, 0, 7.2), hull(119, 0, 14.4)], t => mix(.5, .32, t), { sides: 8, color: COLOR.trunk, nm: 'bowsprit' }); // (it carries the loose piece of her prow)
  // the fallen foremast: out through the hole in her side, over a rock, and out over the water
  spar(k, [m(83.6), 0, 3.94], [m(99.3), 0, 5.65], 1.7, { nm: 'fallen foremast' }); stone(k, m(101.4), .3, 6.6, { w: 7, d: 5.6, h: 10.4, rock: C.wet2, nm: 'the rock that broke her' }); solids.push([corners(k, m(101.4), .3, 6.56, [6.8, 5.2], { n: 12 }), 9.8], [corners(k, m(99.3), .8, 6.5, [5.4, .8]), 9.8]); k.net(m(98.9), .8, 6.6, 9.2, 5.4);
  // (behind the rock a low reef under the mast, up to the edge of the course on the left: whoever swam there would have the lens inside her bow. Then the mast is broken: a hop, out onto the crow's nest)
  stone(k, m(108.6), -1, 4.1, { w: 7.6, d: 9, h: 7.6, rock: C.wet2, nm: 'reef under her mast' }); solids.push([corners(k, m(108.6), -1, 4.05, [7.3, 8.6], { n: 12 }), 7.2]);
  spar(k, [m(103.6), 0, 5.78], [m(113.4), 0, 5.03], 1.6, { d1: 1.5, nm: 'fallen foremast' }); spar(k, [m(115.9), 0, 4.84], [m(122.2), 0, 4.36], 1.5, { d1: 1.4, nm: 'fallen foremast' });
  // (its bands, and the crow's nest: half a barrel under the mast, its cut side up, flush with it)
  bands(k, k.p(m(83.6), 0, 3.94), k.p(m(98.4), 0, 5.56), 1.7, 1.7); bands(k, k.p(m(103.6), 0, 5.78), k.p(m(113.4), 0, 5.03), 1.6, 1.5);
  W(k, m(115.5), m(118.2), 5.55, { w: 3.6, posts: false, base: 4.4, nm: "crow's nest" }); { const G = frame(k, m(116.85), 0, 5.4); loft(k, [[1.45, -1.3], [1.7, -.5], [1.7, .5], [1.45, 1.3]].map(([r, f]) => Array.from({ length: 9 }, (_, i) => G([cos(i / 16 * TAU) * r, -sin(i / 16 * TAU) * r, f]))), { flat: true, color: COLOR.hull, nm: "crow's nest" }); }
  blocks(k, solids, 'stern, bulkhead, rock (solid)');
  k.y(m(83), 4.7); k.y(m(100), 6.5); k.y(m(103), 6.6); k.y(m(121.8), 5);
  // a piece of her deck to climb out on, and her sail, stretched between four poles: it throws him up to the First Sister
  skirts(k, [floor, k.walk(m(115.4), m(123.4), 2.6, { u: 4.1, w: 5, base: -3.4 })], { foot: -3.3 }); sail(k, b - 2, .4, 1.9, { w: 7.6, d: 7.2, up: 6.4 }); k.y(b - 2, 2.6); k.y(b, 2.6);
  // the green hill across the bay, which he looks at from her stern: palms, two rocks, and somebody's hut on its top
  const hill = [[72, -64, 8.7, 1.5, 3], [77, -71, 11.7, 1.7, -3], [68, -57.5, 5, 1.35, 4], [100.5, -67, 9.4, 1.55, -3.4], [107, -72, 8.5, 1.4, 3]];
  for (const [s, u, y, z, lean] of hill) { const G = frame(k, m(s), u, y); tube(k, [G([0, -.8, 0]), G([lean * .2, 3 * z, 0]), G([lean, 7 * z, 0])], t => mix(.5, .26, t) * z, { sides: 6, color: COLOR.trunk, nm: 'palm trunk on the hill' }); }
  for (const [s, u, y, z, lean] of hill) k.model('baycrown', m(s), u + lean, y + 6.6 * z, z, { turn: s * 40, color: COLOR.leaf, nm: 'palm crown' }); k.model('treehousecrabshack', m(89), -69, 11.2, 1.6, { turn: 60, color: '#c9a45f', nm: 'hut on the hill' });
  for (const [s, u, y, z, turn] of [[83, -56, 2.6, [8, 5.4, 6.4], 30], [104, -58, 2.6, [9.4, 6.4, 7], 100]]) k.model('treehousemossrock', m(s), u, y, z, { turn, color: C.wet2, nm: 'rock on the hill' });
  // the mizzen with its torn sail over the stern
  spar(k, [m(29), -7.4, 6], [m(25), -9.4, 34], 1.2, { d1: .7, solid: false }); spar(k, [m(26), -20.4, 29.6], [m(26.4), 5.6, 27.2], .7, { d1: .5, solid: false }); drape(k, m(25.4), -8.8, 28, 21, 8.6, C.white, -5); bunting(k, [m(25), -9.4, 33.4], [m(60), 11, 13], { n: 16, sag: 3 });
}, route(k, a, b) {
  k.fruit(a + 23.7, 0, 11.3); k.fruit(a + 35.3, -2.3, 7.9); for (const [s, u] of [[42, -2.6], [46, -2.8], [50, -1.4]]) k.fruit(a + s, u, 4.6); // (at the brinks: over the middle of so deep a jump they would hang right before the lens)
  k.run(a + 10, 0); k.climb(a + 13.8, 0, 10.8); k.run(a + 23); k.hop(a + 23.4, a + 27.2, 7.7, { u1: -1, fruit: false }); k.run(a + 30, -1.6); k.run(a + 34.6, -2.2); k.hop(a + 35, a + 39.4, 4.3, { u: -2.2, u1: -2.4, fruit: false }); k.run(a + 46, -2.8); k.run(a + 51, -.7); k.ropes(a + 55.2, [a + 58.2], a + 66, 4.62);
  k.run(a + 82); k.do({ do: 'beam', s: a + 84.4, to: a + 99.4 }); k.fruit(a + 91.5, 0, 5.9); k.run(a + 102.6); k.do({ do: 'beam', s: a + 104, to: a + 111.6 }); k.fruit(a + 108.5, 0, 6.2); k.hop(a + 113.2, a + 116.7, 5.55); k.do({ do: 'beam', s: a + 117.4, to: a + 118.6 }); k.springs(a + 121.8, [[a + 128, .4]], a + 135.6, 6.6, { u1: -.6, jump: true });
  k.side('down over the hatches into the hold', [a + 50, -1, 4.3], [{ do: 'run', s: a + 54.6, u: -3 }, { do: 'hop', s: a + 55.2, u: -3, to: a + 61, u1: -3, y: .6 }, { do: 'hop', s: a + 61.6, u: -3, to: a + 62.8, u1: -2.8, y: 1.6 }, { do: 'climb', s: a + 64.2, u: -2.4, y: 4.62 }]);
  k.trail(a + 87, a + 94.4, s => 4.9 + max(0, s - a - 91) * .26, { u: -6.1, gap: 3.7 }); k.arc(a + 95, a + 97.4, 6.1, 6.4, { u: -5.8, u1: -3.4, n: 2 });
  k.side('over her bow', [a + 82, -3, 4.7], [{ do: 'run', s: a + 88, u: -6.1 }, { do: 'run', s: a + 94.4, u: -6.1 }, { do: 'hop', s: a + 94.8, u: -5.8, to: a + 97, u1: -3.4, y: 6.4 }, { do: 'hop', s: a + 97.5, u: -3.1, to: a + 101.4, u1: -.4, y: 6.6 }]);
} };
