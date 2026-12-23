// Everything the whole shore shares: travel zone, shoreline camera, the hidden walls of the play line, sea, beach, dune, trees, the houses along the way, and the glade that opens the first picture onto the Home Tree. S.len = length of the shore up to the bend; world x = f, z = r.
import { bank, tree, treeline, shore, boulder, TINT } from '../scenery.mjs';
import { treehouse, hut, hangingBridge, boat, brook, grove, land, dune } from '../shorekit.mjs';
import { STREAMS } from './s03.mjs'; import { LIP, FAR } from './s05.mjs';
const TREE = [12, -130], S3 = 146, S5 = 342; // where the Home Tree stands; where sections 3 and 5 begin
const RIVER = [[S5 + 57, -20, 11], [S5 + 64, -36, 10], [S5 + 80, -52, 10], [S5 + 106, -64, 10]], BROOKS = STREAMS.map(([a, b], i) => [S3 + a, S3 + b, [[S3 + (a + b) / 2 + [2, -3, 4][i], -15, 2.6], [S3 + (a + b) / 2 + [-2, 3, -1][i], -30, 1.8], [S3 + (a + b) / 2 + [3, 7, 6][i], -46, 1.2]]]);
const HUTS = [[36, -20, 9], [137, -9, 12], [203, -20, 8], [229, -23, 8], [331, -19, 9]]; // f, r, room kept free of trees on either side
const wet = (f, o) => BROOKS.some(([a, b, k]) => k.some(([x, r], i) => Math.abs(f - x) < 4.5 && Math.abs(o - r) < 10)) || RIVER.some(([x, r]) => Math.abs(f - x) < 13 && Math.abs(o - r) < 13) || f > S5 + LIP - 4 && f < S5 + FAR + 8 && o > -26;
const glade = (f, o) => f > -8 && f < 26; // the sight line from the first 20 m of beach to the Home Tree: nothing grows here
export default S => {
  const X = S.len, L = S.line([[-70, 0, 0], [X / 2, 0, 0], [X, 0, 0]], 5), k = S.k; S.side(-16, X, { past: 18, reach: 40, pitch: 11.5, dist: 19.2 }); shore(k, -300, X + 150);
  bank(k, S.nm('dune'), L, -1, [[5, -6], [5, .55], [7.4, .95], [11, 1.1], [24, 1.5], [60, 2.2]], ['#cbb282', '#c9c49a', '#aab890', '#97a988', '#8a9c7e'], { step: 3 });
  bank(k, S.nm('dune in the west'), S.line([[-300, 0, 0], [-70, 0, 0]], 46), -1, [[5, -6], [5, .55], [11, 1.1], [60, 2.2]], ['#cbb282', '#c2c394', '#93a585'], { step: 40 }); // seen from the Home Tree at the end
  land(k, S.nm('low ground'), -300, 760, -860, -8, 130, () => -4.6, '#8d9e80'); // under everything inland, so that no sky shows between two sections
  // Nets under the drawn beach and the drawn land: should anything ever carry him past a hidden edge, he comes back instead of falling through sand that looks solid
  for (const [near, far] of [[1.95, 60], [-60, -6]]) S.splash('Net under the shore', [[-16, near], [X - 1, near], [X - 1, far], [-16, far]], -1.6, { invisible: true });
  S.sheet('land behind the bend', [[X - 2, -70], [X + 23, -70], [X + 23, -26], [X - 2, -26]], 1.35, '#92a483');
  // the glade: a hill rising to the foot of the Home Tree between two dark masses of forest
  const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  land(k, S.nm('home hill'), -70, 110, -128, -56, 9, (x, z) => 2.1 + 5.6 * ease((-z - 58) / 54) * (.55 + .45 * Math.exp(-Math.pow((x - TREE[0]) / 34, 2))), '#93a585');
  grove(k, S.nm('west forest'), [[-15, -68, 7.5, 2.4], [-28, -66, 9, 2.4], [-42, -70, 9, 2.4], [-57, -68, 9, 2.4], [-20, -82, 8, 4], [-35, -84, 9, 4], [-50, -84, 9, 4], [-17, -96, 7.5, 5.5], [-31, -99, 9, 5.5], [-46, -99, 9, 5.5], [-20, -111, 8, 7], [-36, -114, 9, 7]]);
  grove(k, S.nm('east forest'), [[38, -67, 8, 2.4], [51, -70, 9, 2.4], [65, -67, 9, 2.4], [79, -70, 9.5, 2.4], [94, -68, 9, 2.4], [108, -71, 9, 2.4], [35, -81, 7, 4], [47, -85, 8.5, 4], [62, -83, 9.5, 4], [77, -85, 9.5, 4], [92, -84, 9.5, 4], [38, -95, 6.5, 5.5]]);
  treeline(k, S.nm('forest edge'), L.filter(q => q.s < 35), -1, 62, { h: 9, amp: 3, base: 1.5, color: '#b9c9bd', taper: [0, 18] }); treeline(k, S.nm('forest edge'), L.filter(q => q.s > 150 && q.s < 70 + S5 + 70), -1, 62, { h: 9, amp: 3, base: 1.5, color: '#b9c9bd', seed: 4, taper: [28, 28] });
  treeline(k, S.nm('hill forest'), L.filter(q => q.s > 160 && q.s < 392), -1, 79, { h: 16.5, amp: 3.2, base: 2, color: '#bfcec5', seed: 6, taper: [30, 36] }); // stands in front of the ends of section 16's chasms
  treeline(k, S.nm('far ridge'), S.line([[-190, 0, 0], [70, 0, 0]], 9), -1, 190, { h: 21, amp: 7, base: 0, color: '#c3d0cd', seed: 2 });
  // streams and the river that Mill Pool feeds
  for (const [a, b, q] of BROOKS) brook(S, 'brook', a, b, q); brook(S, 'river', S5 + LIP, S5 + FAR, RIVER);
  grove(k, S.nm('river forest'), [[X + 3, -74, 8, 2.4], [X - 10, -78, 9, 2.4], [X - 24, -72, 8.5, 2.4], [X - 38, -66, 8, 2.2], [X + 8, -55, 6.5, 2], [X - 9, -50.5, 5, 1.5], [X - 2.5, -49.5, 5.6, 1.5], [X + 3.5, -50, 4.8, 1.6]]); // the last three close the view onto the end of the land behind them
  land(k, S.nm('river land'), X - 74, X + 2, -140, -59, 12, (x, z) => 2.15 + 3 * ease((-z - 60) / 70), '#8a9c7e');
  // trees: single ones near the path, thinning toward the glade and the streams
  let n = 0; for (let f = -52; f < X - 6; f += 7.1) { n++; const o = -15 - (n * 7.3 % 27); if (glade(f, o) || wet(f, o) || HUTS.some(([a, b, w]) => Math.abs(f - a) < w && o > b - 7)) continue; tree(k, S.nm('tree'), f, o, dune(o) - .2, { H: 9.5 + n * 5 % 6, R: .5 + (n % 3) * .1, clear: 4.6, W: 4, sides: 6 }); }
  // a house every ninety metres or so
  treehouse(k, S.nm('beach house'), 36, -20, 1.3, { deck: 4.8, yaw: 8, w: 6.4, d: 4.8, h: 2.9, T: 14, R: 1.5 });
  hut(k, S.nm('boat shed'), 137, 2.2, -9.4, { w: 12, d: 7, h: 4.4, deck: 1.1, open: true, porch: 1, post: 1.4, high: .27 }); boat(k, S.nm('boat'), 127.4, 1.1, -8.2, { L: 5, yaw: -24, tilt: -24 });
  treehouse(k, S.nm('twin house'), 203, -20, 1.3, { deck: 5.6, yaw: -6, w: 5.2, d: 4.4, h: 2.7, T: 15, R: 1.3 }); treehouse(k, S.nm('twin house'), 229, -23, 1.4, { deck: 7, yaw: 4, w: 5.8, d: 4.6, h: 2.8, T: 16.5, R: 1.4 }); hangingBridge(k, S.nm('hanging bridge'), [207.2, 6.9, -19], [224.8, 8.3, -21.6], { sag: 1.2 });
  boulder(S, 'lookout rock', 331, -18, 1, 7, { squash: .42 }); treehouse(k, S.nm('lookout'), 331, -19, 2.6, { deck: 6, yaw: -8, w: 6, d: 4.8, h: 2.9, T: 16, R: 1.5 });
  boat(k, S.nm('landing boat'), -4.4, 1.5, -3.3, { L: 5.4, yaw: 10, tilt: -30 });
  for (const [f, r, R] of [[-3, 5.6, 1.1], [12, 6.6, .8], [39, 5.9, .9], [41.6, 6.8, .6], [66, 6.2, 1], [98, 5.8, .8], [118, 6.6, 1.2], [160, 6.4, .8], [198, 6, 1], [246, 6.6, .9], [282, 5.6, 1.2], [285, 6.7, .7], [316, 6.1, 1], [360, 6.4, .9], [421, 6.2, 1.1], [436, 6.8, .7]]) boulder(S, 'surf rock', f, r, -1.75, R, { squash: .8 });
  for (const [f, r, h, R] of [[446.3, 2.5, -.35, .95], [447.7, 2.9, -.5, .62], [444.9, 3.1, -.6, .45]]) boulder(S, 'rocks where the bend begins', f, r, h, R, { squash: .8 }); // the beach's straight edge and the bend's sloping one meet behind them
};
