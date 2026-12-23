// The Boatyard: an orange cove with a sandy slip, a red roof, and under it a half-built hull across the way. Her round belly is the first pipe.
// The beat:  LONG lands · ramp up, rest · the PIPE (tap in the air) · deck · S · wide deck (a turtle, one TNT) · S · S · LONG into the gorge
// Beside it: down through a gap in her side, along the bottom boards and up again: some crates, and the way on for whoever never finds the tap.
import { mix, smooth } from '../coast.mjs';
import { C as T, W, fall, sin, cos, PI, abs, sister, wall, palms, skin, corals, surf } from '../sea.mjs';
import { C, frame, pier, sheet, tube, gable } from '../shapes.mjs';
import { BAY, quay } from './04-village.mjs';

/** The boat on the slip, bow to the land: ribs, rails and stem, planked at the bow and along the bottom only. `F` lies amidships at the height of her rails, looking to the bow. */
function ship(k, F, { L = 46, B = 11.6, D = 3.4 } = {}) {
  const half = t => B / 2 * (t < 0 ? 1 - .42 * abs(t) ** 2.6 : Math.max(.02, 1 - t ** 2.3)), rise = t => D * .5 * (t > 0 ? 2.1 * t * t : 1.1 * t * t), keel = t => -D * (t > .55 ? 1 - .75 * ((t - .55) / .45) ** 2 : 1);
  const at = (t, q, more = 0) => { const a = q * PI / 2, b = half(t) + more; return F([Math.sign(q) * sin(abs(a)) ** .75 * b, mix(keel(t) - more, rise(t), abs(q) ** 2.2), t * L / 2]); };
  const hull = (t0, t1, q, n = 9) => sheet(k, Array.from({ length: n }, (_, i) => Array.from({ length: 13 }, (_, j) => at(mix(t0, t1, i / (n - 1)), mix(-q, q, j / 12)))), { color: C.timber, solid: true, nm: 'half-built boat' });
  hull(.62, 1, 1); hull(.27, .62, .72, 5); hull(-1, -.29, .5, 7);
  for (const q of [-1, 1]) for (const [t0, t1] of [[-1, -.27], [.4, 1]]) tube(k, Array.from({ length: 9 }, (_, i) => at(mix(t0, t1, i / 8), q, .08)), .22, { sides: 6, color: C.red, nm: 'rail of the boat' });
  for (const t of [-.93, -.8, -.67, -.54, -.41, .4, .5, .6, .8]) tube(k, Array.from({ length: 13 }, (_, j) => at(t, mix(-1, 1, j / 12), .14)).map((p, j) => j % 12 ? p : [p[0], p[1] + .7, p[2]]), .24, { sides: 5, color: C.timber2, nm: 'rib of the boat' });
  sheet(k, [0, 1].map(r => Array.from({ length: 13 }, (_, j) => { const p = at(-.27, mix(-1, 1, j / 12)); return r ? [p[0], F([0, 0, 0])[1] + .2, p[2]] : p; })), { color: C.timber2, solid: true, nm: 'bulkhead of the boat' });
}
/** Ribs in the belly of the pipe, so that he sees how it curves and that it is the boat. */
function belly(k, lip, y, us) {
  for (const u of us) { const P = [...Array.from({ length: 7 }, (_, i) => mix(.06, 1, i / 6) * PI / 2).map(a => [3 - 3 * cos(a), -3 * sin(a)]), ...Array.from({ length: 7 }, (_, i) => mix(1, .06, i / 6) * PI / 2).map(a => [7 + 3 * cos(a), -3 * sin(a)])]; sheet(k, P.map(([d, v], i) => [-.16, .16].map(q => k.p(lip + mix(d, 5, .012), u + q, y + v + .05))), { color: C.timber2, castShadow: false, nm: 'ribs in the belly' }); }
}

/** Unseen treads close under the skin of the pipe, and a wall behind them: whoever slips through the steep part on foot stands on one and walks up and out, instead of vanishing under the deck. */
function treads(k, lip, y, half = 5.9) {
  const H = [.3, .6, .9, 1.2, 1.5, 1.8, 2.1, 2.4, 2.65], front = h => 3 - Math.sqrt(9 - (2.92 - h) ** 2), o = k.p(lip, 0, y - 3), v = [], ix = [];
  for (const [edge, way] of [[lip, 1], [lip + 10, -1]]) {
    H.forEach((h, i) => { const q = v.length / 3; for (const x of [front(h), i + 1 < H.length ? front(H[i + 1]) - .3 : -.55]) for (const u of [-half, half]) v.push(...k.p(edge + way * x, u, y - 3 + h).map((c, d) => c - o[d])); ix.push(...(way > 0 ? [q, q + 2, q + 1, q + 1, q + 2, q + 3] : [q, q + 1, q + 2, q + 1, q + 3, q + 2])); });
    k.add({ t: 'platform', p: k.p(edge - way * 2.25, 0, y - 1.65), s: [2 * half, 3, 3.4], yaw: k.yaw(edge), invisible: true, edgeGrinding: false, nm: 'under the pipe deck (solid)' });
  }
  k.add({ t: 'mesh', p: o, vertices: v.map(c => Math.round(c * 1000) / 1000), indices: ix, invisible: true, doubleSided: true, castShadow: false, edgeGrinding: false, tex: 'solid', color: C.timber2, nm: 'treads under the skin of the pipe' });
}

export default { id: 'yard', name: 'The Boatyard', spine: [[37, 0], [26, 45], [21, 0]], parts(k, a, b) {
  const m = v => a + v, y = 3, lip = m(21.5), mid = lip + 5;
  // the bay goes on; on the land side it runs up onto a slip of sand, where her bow lies
  skin(k, a, b, [[a, -26], [m(37), -20], [b, -20]], [[a, 48], [m(30), 48], [m(48), 34], [b, 20]], (s, u) => BAY.y(s)(u), { cuts: 12, step: 5, color: T.pale, nm: 'lagoon floor', tint: (s, u) => BAY.tint(s, u) });
  const slope = (s, u, foot) => mix(3.4, -2.5, smooth((u + 46) / (foot + 46))) + sin(s * .23 + u * .1) * .14; for (const [s0, s1, foot] of [[m(2), m(38), -15], [m(56), b + 3, -19]]) skin(k, s0, s1, s => -60, s => foot, (s, u) => slope(s, u, foot), { cuts: 10, step: 5, beachSand: true, nm: 'slip' });
  corals(k, m(4), b - 4, -12, 20, -2.2, 5);
  // up the slip to the pipe; the boards end where the pipe's own decks begin
  quay(k, m(1.2), m(17.5), [[m(1.2), 2.6], [m(4.4), 2.6], [m(8), y], [m(17.5), y]], { w: 8, ends: [1, 0] }); k.checkpoint(m(14.6), -3, y, 'The Boatyard');
  k.crosspipe(lip, y, { color: C.timber, nm: 'belly of the boat' }); belly(k, lip, y, [-4.8, -2.4, 0, 2.4, 4.8]); treads(k, lip, y);
  ship(k, frame(k, mid, 0, y + .2, { turn: 90 })); gable(k, m(8), m(40), y, { half: 10.5, eave: 7.6, ridge: 13, color: '#b8563f', bays: 4 });
  for (const [s0, s1] of [[m(8.6), m(17.4)], [m(35.6), m(43)]]) for (const q of [-1, 1]) { pier(k, (s0 + s1) / 2, q * 4, q * 14, y, { w: s1 - s0, base: -2.8, nm: 'working floor' }); k.add({ t: 'platform', p: k.p((s0 + s1) / 2, q * 9, .53), s: [9.9, 4.9, s1 - s0 - .1], yaw: k.yaw(mid), invisible: true, edgeGrinding: false, nm: 'working floor (solid down to the bottom)' }); }
  // the way through her on foot: down between the ribs, along the bottom boards, up again
  pier(k, mid, -13.6, -6, .02, { w: 6.2, posts: false, nm: 'bottom boards' }); for (const [s0, s1, Y] of [[m(17.2), mid - 1.9, [[m(17.2), y - .04], [mid - 1.9, .04]]], [mid + 1.3, m(34.4), [[mid + 1.3, .04], [m(34.4), y - .04]]], [m(34.4), m(35.8), y - .04]]) k.walk(s0, s1, Y, { u: -7.5, w: 2.8, posts: false, ends: [0, 0], s: [1, .03, 1], nm: 'gangway' }); // (between them there is room to turn off to the crates; the last bit is level, or he runs against the edge of the floor above)
  k.crates(mid + 1, -11, .02, 2); k.crate(mid - .4, -12, .02); k.crates(m(12), 7, y, 2);
  // out into the cove and round to the left
  quay(k, m(35.5), m(45.4), y, { w: 8, ends: [0, 1] }); quay(k, m(48.6), m(60.6), 2.6, { w: 10.5 }); k.crate(m(55.6), -4, 2.6, 'tnt'); k.crates(m(57), 3.4, 2.6, 2); k.enemy('turtle', m(55.6), -.6, 2.6, { range: 1.8 });
  quay(k, m(63.6), m(69.2), 2.6, { w: 6 }); quay(k, m(72.2), m(80.2), 2.6, { w: 6 }); k.pennants(m(80.2), 2.6, { w: 6 });
  k.swim(a, b - 2, [[a, -30], [m(36), -26], [m(46), -16], [b, -16]], [[a, 32], [m(40), 30], [b, 15]]); k.fence(a, b + 1, -1, { u: [[a, 16], [m(3), 17], [m(8), 27], [m(36), 27], [m(45), 12.6], [m(70), 12.2], [b, 12]] }); k.fence(a, b + 1, 1, { u: [[a, 12], [m(4), 13], [m(10), 28], [m(43), 28], [m(60), 17.4], [b, 11]] });
  for (const [s, u] of [[13, -11], [40, 10.4], [39, -11]]) k.model('crowncargostack', m(s), u, y, 1, { turn: u * 9, color: C.timber2, solid: true, nm: 'timber and barrels' });
  sister(k, m(58), -23, { r: 10, h: 21, color: C.orange, color2: C.orange2, trees: 2, foam: false, nm: 'orange rock' }); wall(k, m(44), b, { side: 1, u: [[m(44), 30], [m(60), 19], [b, 13]], h: [[m(44), 20], [b, 28]], base: -3, color: C.orange, color2: C.orange2, back: true, nm: 'orange cliff' });
  palms(k, 1, [[m(8), -31, 1.5], [m(31), -30, 1.6]]);
}, route(k, a, b) {
  const m = v => a + v; k.side('Through the boat on foot', [m(12), -5, 3], [{ do: 'run', s: m(16.6), u: -7.5 }, { do: 'run', s: m(26.4), u: -7.5 }, { do: 'run', s: m(36.4), u: -7.5 }, { do: 'run', s: m(42), u: 0 }]);
  k.run(m(16)); k.do({ do: 'crossing', lip: m(21.5), out: m(31.5), board: true }); for (const [d, h] of [[-.2, 1.2], [1, 2], [2.4, 1.9], [3.8, 1]]) k.fruit(m(31.5 + d), 0, 3 + h - .9);
  k.run(m(44.8)); k.hop(m(45.4), m(50.2), 2.6, { from: 3 }); k.run(m(55), 2.6); k.run(m(60), 0); k.hop(m(60.6), m(65), 2.6); k.hop(m(69.2), m(73.6), 2.6); k.hop(m(80.2), b + 3.4, 2.6);
} };
