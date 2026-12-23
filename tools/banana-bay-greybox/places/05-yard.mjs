// The Boatyard: an orange cove with a sandy slip, a red roof, and under it a half-built hull across the way. Her round belly is the first pipe.
// The beat:  LONG lands · ramp up, rest · the PIPE (tap in the air) · deck · S · wide deck (a turtle, one TNT) · S · S · LONG into the gorge
// Beside it: down through a gap in her side, along the bottom boards and up again: some crates, and the way on for whoever never finds the tap.
import { COLOR, line, mix, rand, smooth } from '../coast.mjs';
import { C as T, sin, cos, PI, abs, sister, wall, palms, skin, corals } from '../sea.mjs';
import { C, frame, pier, sheet, tube, gable } from '../shapes.mjs';
import { BAY, patches, quay, closed } from './04-village.mjs';

/** The boat on the slip, bow to the land: ribs, rails and stem, planked at the bow and along the bottom only. `F` lies amidships at the height of her rails, looking to the bow. */
function ship(k, F, { L = 46, B = 11.6, D = 3.4 } = {}) {
  const half = t => B / 2 * (t < 0 ? 1 - .42 * abs(t) ** 2.6 : Math.max(.02, 1 - t ** 2.3)), rise = t => D * .5 * (t > 0 ? 2.1 * t * t : 1.1 * t * t), keel = t => -D * (t > .55 ? 1 - .75 * ((t - .55) / .45) ** 2 : 1);
  const at = (t, q, more = 0) => { const a = q * PI / 2, b = half(t) + more; return F([Math.sign(q) * sin(abs(a)) ** .75 * b, mix(keel(t) - more, rise(t), abs(q) ** 2.2), t * L / 2]); };
  const hull = (t0, t1, q, n = 9) => sheet(k, Array.from({ length: n }, (_, i) => Array.from({ length: 13 }, (_, j) => at(mix(t0, t1, i / (n - 1)), mix(-q, q, j / 12)))), { color: C.timber, solid: true, nm: 'half-built boat' });
  hull(.6, 1, 1); hull(.39, .62, .72, 4); hull(.27, .4, .3, 3); hull(-1, -.29, .5, 7); // (her side is open where the gangway goes in)
  for (const q of [-1, 1]) for (const [t0, t1] of [[-1, -.27], [.4, 1]]) tube(k, Array.from({ length: 9 }, (_, i) => at(mix(t0, t1, i / 8), q, .08)), .22, { sides: 6, color: C.red, nm: 'rail of the boat' });
  for (const t of [-.93, -.8, -.67, -.54, -.41, .4, .5, .6, .8]) tube(k, Array.from({ length: 13 }, (_, j) => at(t, mix(-1, 1, j / 12), .14)).map((p, j) => j % 12 ? p : [p[0], p[1] + .7, p[2]]), .24, { sides: 5, color: C.timber2, nm: 'rib of the boat' });
  sheet(k, [0, 1].map(r => Array.from({ length: 13 }, (_, j) => { const p = at(-.27, mix(-1, 1, j / 12)); return r ? [p[0], F([0, 0, 0])[1] + .2, p[2]] : p; })), { color: C.timber2, solid: true, nm: 'bulkhead of the boat' });
}
/** Boards so thin that they get no side walls: those push whoever steps down beside them along the whole deck. Their legs, though, end 1 cm over them and stop him: an unseen sheet has to lie on top. */
const thin = { s: [1, .03, 1] };
/** A gangway of planks from one height to the next, [[s, y], ...], all in one piece. An unseen sheet close under them bears him: it has no sides, so nobody is pushed along it or hangs on its edge. */
function gangway(k, pts, u, w) {
  const Y = line(pts), s0 = pts[0][0], s1 = pts.at(-1)[0], n = Math.round((s1 - s0) / .56), own = k.seed++, wood = [.53, .26, .09], list = [], quad = (a, b, c, d, tone) => list.push([[[a, b], [c, d]], () => tone]);
  for (let i = 0; i < n; i++) {
    const R = q => rand(own, i, q) - .5, [a, b] = [i, i + 1].map(q => mix(s0, s1, q / n)), tone = wood.map(v => v * (.9 + .5 * R(0))), low = tone.map(v => v * .6), at = (s, e, d) => k.p(s + e * R(1) * .05, u + e * (w / 2 + R(e) * .24), Y(s) - .01 - d), [A, B, C, D] = [[a + .02, -1], [a + .02, 1], [b - .02, -1], [b - .02, 1]].map(([s, e]) => [0, .12].map(d => at(s, e, d)));
    quad(A[0], B[0], C[0], D[0], tone); quad(A[1], B[1], A[0], B[0], low); quad(C[0], D[0], C[1], D[1], low); quad(A[1], A[0], C[1], C[0], low); quad(B[0], B[1], D[0], D[1], low);
  }
  for (const q of [-1, 1]) for (let i = 2; i < pts.length - 1; i++) { const [a, b] = [pts[i - 1], pts[i]], P = (e, d) => [a, b].map(([s, y]) => k.p(s, u + q * (w / 2 - .3) + e, y - .13 - d)); quad(...P(-.1, 0), ...P(-.1, .26), low3); quad(...P(.1, .26), ...P(.1, 0), low3); quad(...P(-.1, .26), ...P(.1, .26), low3); }
  patches(k, list, { nm: 'gangway' }); sheet(k, pts.map(([s, y]) => [-1, 1].map(q => k.p(s, u + q * w / 2, y))), { solid: true, invisible: true, doubleSided: false, castShadow: false, tex: 'plank', color: COLOR.board, nm: 'gangway (it bears him)' });
}
const low3 = [.2, .1, .035];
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
  const m = v => a + v, y = 3, low = 2.5, lip = m(21.5), mid = lip + 5;
  // the bay goes on; on the land side it runs up onto a slip of sand, where her bow lies
  skin(k, a, b, [[a, -26], [m(37), -20], [b, -20]], [[a, 48], [m(30), 48], [m(48), 34], [b, 20]], (s, u) => BAY.y(s)(u), { cuts: 12, step: 5, color: T.pale, nm: 'lagoon floor', tint: (s, u) => BAY.tint(s, u) });
  const slope = (s, u, foot) => mix(3.4, -2.5, smooth((u + 46) / (foot + 46))) + sin(s * .23 + u * .1) * .14; for (const [s0, s1, foot] of [[m(2), m(38), -15], [m(56), b + 3, -19]]) skin(k, s0, s1, s => -60, s => foot, (s, u) => slope(s, u, foot), { cuts: 10, step: 5, beachSand: true, nm: 'slip' });
  corals(k, m(4), b - 4, -12, 20, -2.2, 3);
  // up the slip to the pipe; the boards end where the pipe's own decks begin
  quay(k, m(1.2), m(17.5), [[m(1.2), low], [m(7.4), y], [m(17.5), y]], { w: 8, ends: [1, 0], solid: true }); k.checkpoint(m(14.6), -3, y, 'The Boatyard');
  k.crosspipe(lip, y, { color: C.timber, nm: 'belly of the boat' }); belly(k, lip, y, [-4.8, -2.4, 0, 2.4, 4.8]); treads(k, lip, y);
  ship(k, frame(k, mid, 0, y + .2, { turn: 90 })); gable(k, m(7.6), m(45.1), y, { half: 10.5, eave: 7.6, ridge: 13, color: '#b8563f' }); // (its posts stand before, behind and beyond the boat, none in her)
  for (const [s0, s1, A, B] of [[m(8.6), m(17.4), -.2, -.05], [m(35.6), m(43), .05, .2]]) for (const q of [-1, 1]) { pier(k, (s0 + s1) / 2, q * 4, q * 14, y, { w: s1 - s0, base: -2.8, ...thin, nm: 'working floor' }); k.add({ t: 'platform', p: k.p((s0 + s1 + A + B) / 2, q * 9.1, .36), s: [10.3, 4.56, s1 - s0 + B - A], yaw: k.yaw((s0 + s1) / 2), invisible: true, edgeGrinding: false, nm: 'working floor (solid down to the bottom)' }); } // (a little larger than the trestle, so that no swimmer hangs on its legs; not towards the gangway, where it would stand in his way)
  for (const [s0, s1] of [[m(8.6), m(17.4)], [m(35.6), m(43)]]) { const F = frame(k, (s0 + s1) / 2, 0, y + .03), h = (s1 - s0) / 2; sheet(k, [[-h - .8, 4.2], [-h - .001, 4.2], [-h, 14], [h, 14], [h + .001, 4.2], [h + .8, 4.2]].map(([e, w]) => [-w, -4.1, 4.1, w].map(u => F([u, 0, e]))), { solid: true, invisible: true, doubleSided: false, castShadow: false, tex: 'plank', color: COLOR.board, nm: 'working floors (they bear him, over the ends of their legs)' }); } // (on the way it begins a step before the corner legs)
  // the way through her on foot: down between the ribs, along the bottom boards, up again
  pier(k, mid, -13.6, -6, .02, { w: 4.2, posts: false, ...thin, nm: 'bottom boards' }); { const [A, B] = [[mid - 4.45, -9.4], [mid - 3.3, -14.2]].map(q => k.p(...q, 0)), dx = B[0] - A[0], dz = B[2] - A[2]; k.add({ t: 'platform', p: [(A[0] + B[0]) / 2, .1, (A[2] + B[2]) / 2], s: [.7, 4, Math.hypot(dx, dz)], yaw: Math.atan2(-dx, -dz) * 180 / PI, invisible: true, edgeGrinding: false, nm: 'rim of the boat (a swimmer climbs in over it)' }); } gangway(k, [[m(16), y + .05], [m(17.9), y + .05], [mid - 1.9, .04], [mid + 1.3, .04], [m(34.9), y + .05], [m(37), y + .05]], -7.5, 2.8); // (its two ends lie on the floors, so that he walks over their edges and legs; at the bottom there is room to turn off to the crates)
  for (const [v0, v1, top] of [[m(28.5), m(30.4), .1], [m(30.4), m(32.6), .86], [m(32.6), m(35.7), 1.75]]) k.add({ t: 'platform', p: k.p((v0 + v1) / 2, -7.475, top / 2 - 1), s: [2.95, top + 2, v1 - v0], yaw: k.yaw((v0 + v1) / 2), invisible: true, edgeGrinding: false, nm: 'under the gangway (solid)' }); for (const [v0, v1] of [[21.4, 24.1], [29.3, 32.1]]) closed(k, [[m(v0), 5.95], [m(v1), 5.95], [m(v1), 6.3], [m(v0), 6.3]], 1, 'beside the pipe (closed)'); // (it is closed below: a swimmer under it would find no hold, there are planks over his head)
  k.crates(mid + 1, -11, .02, 2); k.crate(mid - .4, -12, .02); k.crates(m(12), 7, y, 2);
  // out into the cove and round to the left
  quay(k, m(35.5), m(45.4), y, { w: 8, ends: [0, 1], solid: true }); quay(k, m(48.6), m(60.6), low, { w: 10.5 }); k.enemy('turtle', m(54.8), -1.4, low, { range: 1.9 }); k.crates(m(57), 3.6, low, 2); k.crate(m(58.2), -2, low, 'tnt'); // (well away from the edges: pulling himself up beside it would set it off)
  quay(k, m(63.6), m(69.2), low, { w: 6 }); quay(k, m(72.2), m(80.2), low, { w: 6 }); k.pennants(m(80.2), low, { w: 6 });
  k.swim(a, b - 2, [[a, -30], [m(36), -26], [m(46), -16], [b, -16]], [[a, 32], [m(40), 30], [b, 15]]); k.fence(a, b + 1, -1, { u: [[a, 16], [m(3), 17], [m(8), 27], [m(36), 27], [m(41), 19], [m(46), 15.4], [m(50), 14.8], [m(54), 12.8], [m(70), 12.2], [b, 12]] }); k.fence(a, b + 1, 1, { u: [[a, 12], [m(4), 13], [m(10), 28], [m(43), 28], [m(60), 17.4], [b, 11]] });
  for (const [s, u] of [[13, -11], [40, 10.4], [39, -11]]) k.model('crowncargostack', m(s), u, y, 1, { turn: u * 9, color: C.timber2, solid: true, nm: 'timber and barrels' });
  sister(k, m(61), -22.8, { r: 10, h: 21, color: C.orange, color2: C.orange2, trees: 2, foam: false, nm: 'orange rock' }); wall(k, m(44), b, { side: 1, u: [[m(44), 30], [m(60), 19], [b, 13]], h: [[m(44), 20], [b, 28]], base: -3, color: C.orange, color2: C.orange2, back: true, nm: 'orange cliff' });
  palms(k, 1, [[m(8), -31, 1.5], [m(31), -30, 1.6]]);
}, route(k, a, b) {
  const m = v => a + v, low = 2.5; k.side('Through the boat on foot', [m(12), -5, 3], [{ do: 'run', s: m(16.6), u: -7.5 }, { do: 'run', s: m(26.4), u: -7.5 }, { do: 'run', s: m(36.4), u: -7.5 }, { do: 'run', s: m(42), u: 0 }]);
  k.run(m(16)); k.do({ do: 'crossing', lip: m(21.5), out: m(31.5), board: true }); for (const [d, h] of [[-.2, 1.2], [1, 2], [2.4, 1.9], [3.8, 1]]) k.fruit(m(31.5 + d), 0, 3 + h - .9);
  k.run(m(44.8)); k.hop(m(45.4), m(50.2), low, { from: 3 }); k.trail(m(52.8), m(57.2), low, { u: [[m(52.8), 2.1], [m(53.8), 2.6], [m(57.2), 1.3]], gap: 2.2 }); k.run(m(53.6), 2.6); k.run(m(60), 0); k.hop(m(60.6), m(65), low); k.hop(m(69.2), m(73.6), low); k.hop(m(80.2), b + 3.4, low);
} };
