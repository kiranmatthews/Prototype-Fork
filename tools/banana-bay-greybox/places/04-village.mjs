// Crab Town: a street on stilts in a turquoise bay. He runs through it above and below: quays, market, three roofs, the crab's street, a net, floats.
// The beat:  S S S S over three loose boards · market (a crab) · S · square · awning UP · roof S roof S roof · DOWN to the crab's street, rest · net UP · loft (a crab) · float float float · a barge that swings across the way · S to the right · LONG
// Beside it: from the market a second awning, off to the left, over two stalls onto the same roofs; and under the roofs the back street, which climbs back by itself.
import { COLOR, SEA, SIZE, curve, line, mix, smooth, rand, r3 } from '../coast.mjs';
import { C, W, surf, skin, corals, reef, piles, stall, drape, rocks, palms, stilthut, lamps, fall, sister, sin, abs, PI } from '../sea.mjs';
import { frame, lump, tube, sheet } from '../shapes.mjs';

const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
/** Several little skins in one piece, each [rows of points, its colour or (row, column) => colour]: cloths, logs, strands of water. */
export function patches(k, list, more) {
  const o = list[0][0][0][0], v = [], ix = [], cs = [];
  for (const [rows, paint] of list) { const q0 = v.length / 3, n = rows[0].length; rows.forEach((row, i) => row.forEach((p, j) => { v.push(...p.map((x, d) => r3(x - o[d]))); cs.push(...(typeof paint === 'function' ? paint(i, j) : rgb(paint)).map(r3)); })); for (let i = 1; i < rows.length; i++) for (let j = 1; j < n; j++) { const d = q0 + i * n + j, c = d - 1, b = d - n, a = b - 1; ix.push(a, c, b, b, c, d); } }
  return k.add({ t: 'mesh', p: o.map(r3), vertices: v, indices: ix, colors: cs, color: '#ffffff', solid: false, tex: 'solid', edgeGrinding: false, doubleSided: true, ...more });
}
/** The sign of the town: a red crab as big as a house, astride the way. He comes down off the roofs and runs out between its legs. */
function crab(k, s, u = 0) {
  const z0 = .68, F = frame(k, s, u, 0), G = v => F(v.map(q => q * z0)), lumps = (c, size, o) => lump(k, F, c.map(q => q * z0), size.map(q => q * z0), o), red = { color: '#d8492f', nm: 'the crab' }; lumps([0, 17.4, 0], [14, 5.4, 9], { rough: .03, n: 20, m: 10, ...red }); lumps([0, 16.2, -.4], [11, 3, 7], { rough: .02, color: '#f0b483', nm: 'the crab' });
  for (const q of [-1, 1]) {
    for (const [z, o] of [[-2.6, -1.2], [.4, .6], [3, 2.6]]) tube(k, [G([q * 5, 16.6, z * .8]), G([q * 8.8, 20 - abs(z) * .3, z + o * .4]), G([q * 10.4, 13, z + o * .8]), G([q * 9.2, 5, z + o]), G([q * 8.8, -2.4, z + o])], t => mix(.7, .3, t), { sides: 8, ...red });
    tube(k, [G([q * 5.4, 17, -3]), G([q * 8.4, 17.8, -5.4]), G([q * 9, 20.4, -6.6])], () => .62, { sides: 8, ...red }); lumps([q * 8.6, 22.4, -6.9], [4.2, 4.8, 3], { rough: .03, seed: q + 3, ...red });
    tube(k, [G([q * 9.8, 23.8, -7]), G([q * 10, 26, -7]), G([q * 8.6, 27.6, -7])], t => mix(.8, .2, t), { sides: 8, ...red }); tube(k, [G([q * 7.2, 23.8, -7]), G([q * 6.4, 25.6, -7]), G([q * 7, 27, -7])], t => mix(.66, .17, t), { sides: 8, ...red });
    tube(k, [G([q * 2, 19, -2.6]), G([q * 2.2, 21.4, -3.2])], () => .25, { sides: 7, ...red }); lumps([q * 2.2, 22.2, -3.3], [2.1, 2.3, 2], { color: '#fbf6e8', rough: 0, nm: 'crab eye' }); lumps([q * 2.2, 22.2, -4.3], [1, 1.2, .6], { color: '#2b2a2e', rough: 0, n: 8, m: 5, nm: 'crab eye' });
  }
}
/** A smooth wall round an outline of [s, u], from the bottom up to `top`: a swimmer slides along it, and nothing can push him in under the boards. (Solid boxes that stand askew are cut into steps; those passed him on, right through a deck.) */
export function closed(k, outline, top, nm = 'under the boards (closed)') {
  const q = [...outline, outline[0]].map(([s, u]) => k.p(s, u, SEA - 2)), o = q[0];
  k.add({ t: 'coastwall', p: o.map(r3), w: .1, rise: r3(top - o[1]), pts: q.map(v => [v[0] - o[0], v[2] - o[2]].map(r3)), nm });
}
/** A deck in shallow water. Under its boards it is closed down to the bottom: nobody swims in below it, and one tap lifts him out anywhere along its sides. (`solid`: only for a deck that lies square to the world.) Its legs are only to look at: solid ones stop a swimmer who slides along. */
export function quay(k, s0, s1, y, { u = 0, w = 6.4, ends = [1, 1], aside = false, solid = false, ...more } = {}) {
  const Y = line(y), U = curve(u), cut = (n, d) => Array.from({ length: n + 1 }, (_, i) => mix(s0 + d, s1 - d, i / n)), at = (s, q, h) => k.p(s, U(s) + q * (w / 2 - .26), h), legs = cut(Math.max(1, Math.round((s1 - s0) / 4.4)), .3);
  const boards = { u, w, base: -2.8, ends: [0, 0], supports: false, scaffold: false, ...more }; if (aside) k.walk(s0, s1, y, boards); else W(k, s0, s1, y, boards); // (`aside`: not the way itself)
  const planks = s => [.3, .92, 1.54, 2.16, 2.78].filter(h => Y(s) - h > SEA - .35);
  k.beams([...[-1, 1].flatMap(q => legs.flatMap((s, i) => [[at(s, q, -2.9), at(s, q, Y(s) - .1), .26], ...(i ? planks(s).map(h => [at(legs[i - 1], q * 1.04, Y(legs[i - 1]) - h), at(s, q * 1.04, Y(s) - h), .17]) : [])])),
    ...[[s0, -.02], [s1, .02]].flatMap(([s, d], e) => ends[e] ? planks(s).map(h => [-1, 1].map(q => k.p(s + d, U(s) + q * (w / 2 - .12), Y(s) - h)).concat(.17)) : [])], { nm: 'legs and planks' });
  if (solid) { const m = cut(Math.ceil((s1 - s0) / 5), 0); for (let i = 1; i < m.length; i++) { const [a, b] = [m[i - 1], m[i]], top = Math.min(Y(a), Y(b)) - .02, c = (a + b) / 2; k.add({ t: 'platform', p: k.p(c, U(c), (top + SEA - 1.5) / 2), s: [w - .06, top - SEA + 1.5, b - a].map(r3), yaw: k.yaw(c), invisible: true, edgeGrinding: false, nm: 'deck (solid down to the bottom)' }); } return; }
  const S = cut(Math.ceil((s1 - s0) / (typeof u === 'number' ? 3 : 1.5)), .34), side = q => S.map(s => [s, U(s) + q * (w / 2 - .1)]);
  closed(k, [...side(-1), ...side(1).reverse()], Math.min(...S.map(Y)) - .07); // (set back under both ends, or his hands do not reach the boards; a hand lower than the boards, so that side boards arrive without a step)
}
/** The head of a pile in the corner where side boards meet a deck askew: whoever hangs on the boards goes hand over hand as far as this, not in under the deck. */
const pileHead = (k, s, u, y) => k.add({ t: 'platform', p: k.p(s, u, (y - 2.9) / 2), s: [.44, r3(y + 3.08), .44], yaw: k.yaw(s), color: COLOR.post, edgeGrinding: false, nm: 'pile head' });
/** Foam close about the hull of an anchored boat. */
function lap(k, s, u, turn, w = 4.9, d = 15) {
  const F = frame(k, s, u, SEA + .08, { turn }), n = 26, own = k.seed++, at = (i, r) => { const e = i / n * 2 * Math.PI; return F([Math.cos(e) * w / 2 * r, 0, Math.sin(e) * d / 2 * r - 1.2]); };
  sheet(k, Array.from({ length: n + 1 }, (_, i) => [at(i % n, .8), at(i % n, 1.04 + .16 * rand(own, i % n))]), { color: C.foam, castShadow: false, nm: 'foam' });
}
/** A house on the street: its porch meets the boards at `edge` and is firm underfoot; behind the porch it is all house. */
function home(k, s, edge, y, kind, size, color, turn = 0) {
  const side = Math.sign(edge), [w, h, d] = SIZE[kind].map(v => v * size), u = edge + side * d * .5, face = side * -90 + turn, F = frame(k, s, u, y, { turn: face }), porch = d * .2, box = (f, long, wide, top) => ({ p: F([0, (top - 4) / 2, f]).map(r3), s: [wide, top + 4, long].map(r3), yaw: k.yaw(s, face), invisible: true });
  k.model(kind, s, u, y - .9 * size, size, { turn: face, color, nm: 'hut' }); k.beams([-.36, 0, .36].flatMap(x => [-.36, .36].map(f => [F([x * w, -5.8, f * d]), F([x * w, .5 - .9 * size, f * d]), .22])), { nm: 'hut posts' });
  k.add({ t: 'platform', ...box(-d / 2 + porch / 2 - .4, porch + .8, w * .92, -.03), edgeGrinding: false, nm: 'porch (solid)' }); k.add({ t: 'wall', p: F([0, 0, porch / 2 - .25]).map(r3), s: [w * .84, h * .62, d - porch + .5].map(r3), yaw: k.yaw(s, face), invisible: true, nm: 'house (solid)' }); // (the porch reaches in under the boards: no gap where the house stands askew; the wall stands a little way in on it: nobody hangs on its back edge, inside the house)
  const [e, f0, f1] = [w * .455, -d / 2 + porch * .55, d / 2], round = [[-e, f0], [-e, f1], [e, f1], [e, f0]].map(([x, f]) => F([x, 0, f])), o = round[0]; k.add({ t: 'coastwall', p: [o[0], y - 4.4, o[2]].map(r3), w: .3, rise: 7.4, pts: round.map(q => [q[0] - o[0], q[2] - o[2]].map(r3)), nm: 'under the house (closed)' }); // (or a swimmer hangs on the back of the porch; he slides along this)
}
/** A stall roof on the main way, `y` high: its cloth hangs `front` metres down before it (0: none, and no beams either: a swimmer's camera would hang behind them) and on one `side`. A long cloth is firm: whoever flies too low slides down it. */
function roof(k, s, u, y, cloth, side, front, w = 5.6) {
  const P = [-1, 1].flatMap(a => [-1, 1].map(b => [s + a * (w / 2 - .3), u + b * (w / 2 - .3)])); k.beams(P.map(([v, q]) => [k.p(v, q, -2.6), k.p(v, q, y - .1), .17]), { nm: 'stall posts' }); k.walk(s - w / 2, s + w / 2, y, { u, w, posts: false, ends: front ? [1, 1] : [0, 0], nm: 'stall roof' }); if (!front) for (const q of [-1, 1]) k.face(s + q * w / 2, -q, y, { u, w, seen: false, nm: 'stall roof' });
  if (front) drape(k, s - w / 2 - .15, u, y - .35, w + .5, front, cloth); if (front > 2) k.face(s - w / 2, 1, y, { u, w, deep: .4, foot: y - front - 1, seen: false, nm: 'stall cloth' }); if (side) drape(k, s, u + side * (w / 2 + .2), y - .35, w + .4, 1.7, cloth, 90);
}
/** Ribbons lying just over a floor, each [[s, u, y], …] and half its width: stripes, ropes. */
const ribbons = (k, list, o) => list.forEach(([pts, half]) => sheet(k, pts.map(([s, u, y], i) => { const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]], n = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-1, 1].map(q => k.p(s - q * (b[1] - a[1]) / n * half, u + q * (b[0] - a[0]) / n * half, y)); }), { castShadow: false, ...o }));
/** An awning that throws him, `up` metres: red and white, whatever is red and white here throws him. */
function awning(k, s, u, y, { w = 5.4, d = 3.6, up = 6.2 } = {}) {
  k.bounce(s, u, y, { w, d, up, color: C.red }); ribbons(k, [-.3, 0, .3].map(q => [[[s - d / 2, u + q * w, y + .23], [s + d / 2, u + q * w, y + .23]], w * .075]), { color: C.white, nm: 'stripes' });
  k.beams([-1, 1].flatMap(p => [-1, 1].map(q => [k.p(s + p * d / 2, u + q * (w / 2 + .1), -3), k.p(s + p * d / 2, u + q * (w / 2 + .1), y + .5), .13])), { nm: 'awning posts' });
}
/** A fishing net, `w` across and `d` along, slung between four poles over the water; it throws him `up` metres (with Jump held, `held` times as fast). The pad under the ropes has the colour of the water, so that he looks through it. */
export function net(k, s, u, y, { w = 6.4, d = w, up = 5.6, foot = -3, tall = 1.7, held } = {}) {
  const at = (p, q) => [s + p * d / 2, u + q * w / 2, y + .5 - .42 * (1 - p * p) * (1 - q * q)], T = [-1, -.8, -.5, 0, .5, .8, 1], ropes = (long, way) => { const n = Math.max(3, Math.round(long / .8)); return Array.from({ length: n }, (_, i) => mix(-1, 1, (i + .5) / n)).map(p => [T.map(q => way(p, q)), .06]); };
  k.bounce(s, u, y, { w, d, up, s: [w - .3, .1, d - .3], amp: held, color: '#6fa9b2', nm: 'fishing net' }); ribbons(k, [...ropes(d, at), ...ropes(w, (p, q) => at(q, p))], { color: C.white, nm: 'net ropes' });
  const corner = [[-1, -1], [-1, 1], [1, 1], [1, -1]], rim = corner.map(([p, q]) => k.p(s + p * d / 2, u + q * w / 2, y + .5)); k.beams(rim.map((p, i) => [p, rim[(i + 1) % 4], .13]), { color: C.red, nm: 'net rim' });
  k.beams(corner.map(([p, q]) => [k.p(s + p * (d / 2 + .1), u + q * (w / 2 + .1), foot), k.p(s + p * (d / 2 + .5), u + q * (w / 2 + .5), y + tall), .2]), { nm: 'net poles' });
}
/** A flat barge that is drawn to and fro across his way, `amp` metres to each side: boards on a red-edged hull. Within the hull lies a plain box: a swimmer finds a hold all round, and nobody gets under it. (The game draws that box although it is said to be invisible: the painted hull goes all round it.) */
function barge(k, s, u, y, { w = 5.8, d = 5.8, amp = 2.2, speed = .6, phase = 0 } = {}) {
  const { vertices: v, indices: ix, colors, ...rest } = k.planked(w, d, { logs: 0 }), wood = rgb(COLOR.board), cs = colors.map((q, i) => r3(q * wood[i % 3])), ring = (x, z, h) => [[-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z]];
  for (const [A, B, paint] of [[ring(w / 2 + .1, d / 2 + .1, .06), ring(w / 2 + .1, d / 2 + .1, -.42), C.red], [ring(w / 2 + .03, d / 2 + .03, -.42), ring(w / 2 + .03, d / 2 + .03, SEA - 1.8 - y), COLOR.hull]]) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, m = v.length / 3; for (const p of [A[i], A[j], B[i], B[j]]) { v.push(...p.map(r3)); cs.push(...rgb(paint).map(r3)); } ix.push(m, m + 2, m + 1, m + 1, m + 2, m + 3); }
  const c = k.raft(s, u, y, { w, d, way: 'over', amp, speed, phase, color: '#ffffff', nm: 'barge', vertices: v, indices: ix, colors: cs, ...rest }); k.add({ t: 'mover', p: k.p(s, u, (y - .05 + SEA - 1) / 2), s: [w - .1, r3(y - .05 - SEA + 1), d - .1], yaw: c.yaw, axis: c.axis, amp, speed, phase, invisible: true, nm: 'barge hull' });
}
/** A washing line between two places ([s, u, y] each), `n` cloths on it. */
function washing(k, a, b, n = 4) {
  const A = k.p(...a), B = k.p(...b), at = (t, down = 0, out = 0) => A.map((v, i) => mix(v, B[i], t) + (i === 1 ? -2 * t * (1 - t) - down : out)), cloths = [C.white, C.teal, C.yellow, C.coral2, C.white, C.blue], m = 8;
  patches(k, [[Array.from({ length: m + 1 }, (_, i) => [at(i / m, -.03), at(i / m, .05)]), COLOR.rope], ...Array.from({ length: n }, (_, i) => { const t = (i + .5) / n, half = .36 / n, long = 1.1 + (i * 7 % 3) * .45; return [[0, .5, 1].map(q => [-1, 0, 1].map(e => at(t + e * half, q * long, e ? 0 : .18 * q))), cloths[i % 6]]; })], { nm: 'washing line' });
}
/** Little flags on a line across the way, all in one piece. */
function flags(k, a, b, { sag = 1, n = 11, size = 1 } = {}) {
  const A = k.p(...a), B = k.p(...b), at = (t, down = 0) => A.map((v, i) => mix(v, B[i], t) - (i === 1 ? sag * 4 * t * (1 - t) + down : 0)), cloths = [C.red, C.teal, C.white, C.yellow], m = 10;
  patches(k, [[Array.from({ length: m + 1 }, (_, i) => [at(i / m, -.03), at(i / m, .04)]), COLOR.rope], ...Array.from({ length: n }, (_, i) => { const t = (i + .5) / n, half = .4 / n; return [[[at(t - half), at(t + half)], [at(t - half * .08, .95 * size), at(t + half * .08, .95 * size)]], cloths[i % 4]]; })], { castShadow: false, nm: 'flags' });
}
/** The catch of the day, as long as a boat, by the tail on its gallows. */
function bigFish(k, s, u, y) {
  const F = frame(k, s, u, y, { turn: 24 }), blue = { color: '#4f86a8', nm: 'the big fish' }, fin = pts => sheet(k, [pts.slice(0, 2).map(F), pts.slice(2).map(F)], blue);
  lump(k, F, [0, 3.7, 0], [1.7, 5, 2], { rough: 0, n: 16, m: 12, ...blue }); lump(k, F, [0, 3.4, -.46], [1.3, 4.3, 1.5], { rough: 0, n: 16, m: 12, color: '#e8eef0', nm: 'the big fish' });
  fin([[-.1, 5.7, 0], [.1, 5.7, 0], [-1.7, 7.5, 0], [1.7, 7.5, 0]]); fin([[-.7, 4.4, 0], [-.7, 3.2, 0], [-1.9, 4.6, .3], [-1.5, 3.4, .3]]); fin([[.7, 4.4, 0], [.7, 3.2, 0], [1.9, 4.6, .3], [1.5, 3.4, .3]]);
  for (const q of [-1, 1]) { lump(k, F, [q * .52, 2.1, -.72], [.5, .5, .36], { color: C.white, rough: 0, n: 9, m: 6, nm: 'fish eye' }); lump(k, F, [q * .55, 2.1, -.9], [.24, .26, .14], { color: '#2b2a2e', rough: 0, n: 7, m: 5, nm: 'fish eye' }); }
  k.beams([[F([2.7, -5, .3]), F([2.7, 9, .3]), .24], [F([3.1, 8.6, .3]), F([-.6, 8.6, 0]), .2], [F([2.7, 6.2, .3]), F([.8, 8.5, 0]), .14], [F([0, 8.6, 0]), F([0, 6.4, 0]), .07]], { nm: 'gallows' });
}
/** Something he runs round: a market tent, or barrels. It is a box to bump into. */
const goods = (k, s, u, y, kind, size, turn, color, round = 0) => { const z = SIZE[kind].map(v => v * size), r = (z[0] + z[2]) * .29; k.model(kind, s, u, y, size, { turn, color, nm: 'market goods' }); k.add({ t: 'wall', p: k.p(s, u, y), s: round ? [r, z[1] * .8, r] : [z[0] * .8, z[1] * .8, z[2] * .74], yaw: k.yaw(s, round || turn), invisible: true, nm: 'market goods (solid)' }); };

/** The bottom of the bay the town and the yard stand in: pale sand under shallow water, and where it fades into the blue the deep begins. */
export const BAY = { out: s => 40 + 5 * sin(s * .11), y: s => (u, r = BAY.out(s)) => mix(-2.2, -6.7, smooth((u - r + 8) / 14)) + sin(s * .17 + u * .11) * .18, tint: (s, u, r = BAY.out(s)) => [[COLOR.deep, smooth((u - r + 12) / 14)]] };

/** The boards before the town gate, [where, across]: they lie on two ropes, shake under him and drop. The first loose ones of the level, over water where a fall costs nothing. */
const LOOSE = [[18.7, -.5], [25.3, .6], [31.9, 0]];

export default { id: 'village', name: 'Crab Town on its stilts', spine: [[26, 0], [26, -45], [16, 0], [28, 50], [14, 0], [34, -62], [18, 0], [22, 27], [4, 0]], parts(k, a, b) {
  const y = 2.5, P = ['#e2b57e', '#dd9a80', '#8dbfb0', '#ecd08c', '#c9a57c']; // a painted town
  skin(k, a - 2, b, s => -48, s => BAY.out(s) + 8, (s, u) => BAY.y(s)(u), { cuts: 12, step: 6, color: C.pale, nm: 'lagoon floor', tint: (s, u) => [...BAY.tint(s, u), [COLOR.deep, smooth((a + 12 - s) / 12) * smooth((abs(u) - 13) / 6)]] });
  k.swim(a, b, -40, 40); // (how far he gets: to the foot of the cliff on the one side, to ships, rock and reef on the other)
  k.fence(a, b, -1, { u: [[a, 22], [a + 14, 25], [a + 40, 36], [a + 84, 31], [a + 130, 36], [b - 24, 24], [b - 10, 17], [b, 16]] }); k.fence(a, b, 1, { u: [[a, 36], [a + 46, 36], [a + 52, 15.5], [a + 68, 15.5], [a + 74, 22], [a + 80, 22], [a + 85, 17], [a + 99, 17], [a + 105, 24], [a + 110, 36], [a + 160, 36], [a + 164, 12], [b, 12]] });
  skin(k, a + 4, b - 6, s => -48, s => -17 + 2 * sin(s * .09), (s, u) => mix(2.4, -2.3, smooth((u + 40) / 22)) + sin(s * .2) * .15, { cuts: 9, step: 5, nm: 'shore', beachSand: true }); surf(k, a + 6, b - 8, s => -26.6 + 1.2 * sin(s * .09), { wide: 1.4 });
  k.cliff(a - 6, b - 4, { u: [[a, 26], [a + 40, 40], [a + 84, 34], [a + 130, 40], [b - 20, 26], [b, 20]], h: [[a, 24], [a + 80, 20], [b, 30]], green: .9 }); fall(k, a + 66, -38, -.2, 18, 8);
  palms(k, 1, [[a + 14, -30, 1.5], [a + 76, -28, 1.7], [a + 104, -28, 1.5], [a + 142, -30, 1.6], [a + 160, -25, 1.5]]);
  reef(k, a + 10, b - 24, 42, 52, { n: 9, h: 2.2, w: 7 }); surf(k, a + 6, b - 18, s => 41 + 5 * sin(s * .11), { wide: 2.4, y: SEA + .2 }); corals(k, a + 6, b - 10, -14, 26, -2.2, 8);

  // over three loose boards in through the gate (the first is patient), then the market: houses left and right, their porches level with the street
  for (const [i, [s, u]] of LOOSE.entries()) { k.plank(a + s, u, y - .05, { w: 4.8, d: 3.8, shake: [2, 1.6, 1.3][i] }); k.y(a + s, y + .1); }
  { const s0 = a + 13.8, s1 = a + 36.8, mid = line([[s0, 0], ...LOOSE.map(([s, u]) => [a + s, u]), [s1, 0]]), at = (j, q) => { const s = mix(s0, s1, j / 8); return k.p(s, mid(s) + q, y - .22 - .3 * sin(j / 8 * PI)); };
    k.beams([-1.5, 1.5].flatMap(q => Array.from({ length: 8 }, (_, j) => [at(j, q), at(j + 1, q), .07])), { color: COLOR.rope, nm: 'ropes under the boards' }); }
  k.model('crowncrashoakarch', a + 34, 0, -1.4, [17.6, 14, 4.4], { color: '#b48a62', nm: 'town gate' }); flags(k, [a + 33.6, -5.6, y + 7.4], [a + 33.6, 5.6, y + 7.4]);
  quay(k, a + 36.6, a + 48.6, y, { w: 8.4 }); home(k, a + 43, -4.3, y, 'treehousecrabshack', 1.25, P[0], -10); home(k, a + 40.8, 4.3, y, 'trialsv2porchhut', 1.35, P[1], 8);
  goods(k, a + 40.8, -3.5, y, 'crowncargostack', .66, 90, COLOR.board2, 45); goods(k, a + 46.6, 3.5, y, 'grovecamp', .8, -66, C.teal); k.crates(a + 42.4, 3.2, y, 2); k.enemy('grunt', a + 44.2, -1.8, y, { range: 1.6 }); // (each crab keeps to one half of its deck, the fruit leads past it on the other)
  quay(k, a + 51.8, a + 62.7, y, { w: 8.4 }); home(k, a + 57, 4.3, y, 'treehouseporchhut', 1.5, P[3], 6); bigFish(k, a + 61.4, 4.7, y); k.crates(a + 57.6, 2.6, y, 2); k.crate(a + 59, -2.7, y, 'multihit');
  stilthut(k, a + 14, -10.6, y, { turn: 66, size: 1.15, color: P[4] }); stilthut(k, a + 25, 11, y, { kind: 'treehouseporchhut', turn: -72, size: 1.35, color: P[2] }); stilthut(k, a + 56, -16, y, { kind: 'trialsv2crabshack', turn: 64, size: 1.4, color: P[2] });
  // the second awning, off to the left: two stall roofs with something on them, and over onto the roofs of the main way
  awning(k, a + 50.2, -5.7, y - 1.1, { w: 4, d: 2.8, up: 6.4 }); stall(k, a + 56.2, -6, y, { w: 4, d: 6.4, up: 3.8, cloth: C.yellow, base: -3 }); stall(k, a + 65, -5.4, y, { w: 4, d: 5.4, up: 3.7, cloth: C.teal, base: -3 });
  k.crates(a + 57.4, -6.4, y + 3.8, 2); k.crate(a + 58.36, -6, y + 3.8); k.crate(a + 66.2, -6.4, y + 3.7, 'bouncy');
  washing(k, [a + 62.5, -12.4, y + 5.2], [a + 74.5, -12, y + 4.6], 5); washing(k, [a + 63, 10.6, y + 4.8], [a + 73.6, 11.6, y + 4.8], 4);
  // the main awning and three roofs; beside them the back street, for whoever slips
  awning(k, a + 67.45, 0, y - 1.1, { w: 6, d: 7.3, up: 7 }); for (const [q, u, up, cloth, side, front] of [[74.2, .6, 3.6, C.yellow, 0, 3.2], [83.2, -1.4, 3.6, C.teal, -1, 1.5], [92.2, 1.2, 2.3, C.red, 1, 0]]) roof(k, a + q, u, y + up, cloth, side, front); k.y(a + 71.4, 6.1); k.y(a + 86, 6.1); k.y(a + 89.4, 4.8); k.y(a + 95, 4.8);
  const back = line([[a + 78.6, 1.5], [a + 97.3, 2.46]]); quay(k, a + 78.6, a + 97.3, back, { u: [[a + 78.6, -7], [a + 88, -6.6], [a + 97.3, -2.4]], w: 3.4, ends: [1, 0], aside: true, nm: 'back street' }); quay(k, a + 75.9, a + 78.5, .1, { u: -7, w: 3.4, ends: [1, 0], aside: true, nm: 'back street' }); quay(k, a + 82.4, a + 86, .1, { u: -1.4, w: 3.6, aside: true, nm: 'landing stage' }); pileHead(k, a + 96.9, -.44, y); for (const s of [a + 82, a + 83]) k.crate(s, -7.94, r3(back(s))); k.crate(a + 85, -6.8, r3(back(a + 85)), 'bouncy'); // (before it lies a low stage: one tap, and a swimmer is up; another lies under the second roof. It climbs gently all the way: from 9 % on the edges of the boards stop whoever runs along them)
  stilthut(k, a + 78, 13.4, y, { kind: 'trialsv2crabshack', turn: -64, size: 1.4, color: P[0] }); stilthut(k, a + 81, -15.4, y, { kind: 'trialsv2porchhut', turn: 76, size: 1.45, color: P[3] });
  // the crab's street
  crab(k, a + 103); quay(k, a + 97.2, a + 110.6, y, { w: 8.4 }); k.checkpoint(a + 102, -2.9, y, 'The high street'); lamps(k, [[a + 98, 3.7], [a + 110, -3.7]], y); flags(k, [a + 105, -6.1, y + 5.8], [a + 105, 6.1, y + 5.8], { n: 13, size: 1.1 }); k.crates(a + 106.4, 2.7, y, 2); k.crate(a + 107.2, -2.8, y, 'multihit');
  stilthut(k, a + 97, 15.5, y, { kind: 'treehouseporchhut', turn: -60, size: 1.45, color: P[1] }); stilthut(k, a + 100, -15, y, { turn: 80, size: 1.35, color: P[1] }); stilthut(k, a + 114.6, 13, y, { kind: 'trialsv2porchhut', turn: -80, size: 1.4, color: P[4] }); stilthut(k, a + 116, -13.6, y, { kind: 'treehouseporchhut', turn: 72, size: 1.4, color: P[2] });
  // the headman's rock: it hides the far half of the town and what is behind it
  sister(k, a + 92, 29, { r: 11, h: 25, trees: 2 }); k.hut(a + 90, 27, 18.4, { kind: 'treehousecrabshack', k: 1.1, turn: -60 });
  // the net, the net maker's loft, then floats that dip on the swell; the low boards on the left bring a swimmer back up
  net(k, a + 117.3, .4, 1.5); k.y(a + 117, y); quay(k, a + 123.6, a + 137, y, { w: 8 }); home(k, a + 131, -4.1, y, 'treehousecrabshack', 1.3, P[3], -6); home(k, a + 128.6, 4.1, y, 'trialsv2crabshack', 1.15, P[0], 6);
  k.enemy('grunt', a + 132, 1.6, y, { range: 1.6 }); k.crates(a + 134, 3, y, 2); goods(k, a + 129.6, -3.4, y, 'crowncargostack', .66, 100, COLOR.board2, 45);
  for (const [i, q] of [141.8, 148, 154.2].entries()) k.raft(a + q, [-.8, 1.2, -.4][i], 1.4, { w: 3.8, d: 3.8, way: 'up', amp: .4, speed: 1.5, phase: i * 2, nm: 'float' }); k.y(a + 141, 1.6); k.y(a + 155, 1.6);
  quay(k, a + 145, a + 159.4, [[a + 145, .8], [a + 147.4, .8], [a + 157.8, 2.49], [a + 159.4, 2.49]], { u: [[a + 145, -5.6], [a + 151, -5.2], [a + 158.9, -1.4]], w: 2.8, ends: [1, 0], aside: true, nm: 'low boards' }); pileHead(k, a + 158.5, .26, y);
  // the bar to the yard: a deck, a barge that is drawn to and fro across the way, a deck on the right, LONG
  quay(k, a + 158.8, a + 164.4, y, { w: 5.8 }); barge(k, a + 170.6, 0, 1.8, { w: 5.8, d: 6.6 }); k.y(a + 167.6, 1.8); k.y(a + 173.6, 1.8); quay(k, a + 176.1, a + 184, y, { u: 2, w: 5.8 }); k.pennants(a + 184, y, { u: 2, w: 5.8 });
  stilthut(k, a + 148, -14, y, { kind: 'trialsv2crabshack', turn: 60, size: 1.4, color: P[1] }); stilthut(k, a + 168, -13.4, y, { kind: 'treehouseporchhut', turn: 74, size: 1.4, color: P[2] });
  k.model('crowncargolighter', a + 60, 21, -1.9, [7.6, 12.4, 19], { turn: 24, color: COLOR.hull }); k.model('crowncargolighter', a + 174, 17, -1.9, [7.6, 12.4, 19], { turn: 160, color: C.dusk2 }); lap(k, a + 60, 21, 24); lap(k, a + 174, 17, 160);
  piles(k, [[a + 28, 5.4, 3.4, .3], [a + 70, 7.8, 3], [a + 122.6, 6, 3.6, .3], [a + 139, 6, 4.2, -.3], [a + 165.8, 4.6, 3.4, .3], [a + 174.6, -4.6, 3.6]]); rocks(k, 'bayrock', [[a + 128, 60, -4, 30, 24, 24, 50, COLOR.rock2], [a + 142, 74, -4, 24, 15, 20, 120, COLOR.rock]]);
}, route(k, a, b) {
  const y = 2.5; // (a tap from the water, however short, reaches boards at 2.5)
  k.side('Over the stalls', [a + 45.9, -3, y], [{ do: 'springs', s: a + 48.6, pads: [[a + 50.2, -5.4]], to: a + 55, y: 6.3, u: -3.4, u1: -6 }, { do: 'run', s: a + 58.6, u: -5.8 }, { do: 'hop', s: a + 59.4, to: a + 64, y: 6.2, u: -5.8, u1: -5.4 }, { do: 'run', s: a + 67, u: -4.6 }, { do: 'hop', s: a + 67.7, to: a + 73, y: 6.1, u: -4.2, u1: 0 }]);
  k.side('The back street', [a + 79.6, -7, 1.6], [{ do: 'run', s: a + 88, u: -6.6 }, { do: 'run', s: a + 100, u: -1 }]);
  k.side('The low boards beside the floats', [a + 141, -4.6, -.36], [{ do: 'out', s: a + 146.4, u: -5.6, y: .8 }, { do: 'run', s: a + 150, u: -5.2 }, { do: 'run', s: a + 162, u: 0 }]);
  k.boards(a + 14, LOOSE.map(([s, u]) => [a + s, u, y + .15, 3.8]), a + 38.2, y); k.trail(a + 41.8, a + 46.2, y, { u: [[a + 41.8, 1], [a + 43, 1.4], [a + 46.2, 1.1]], gap: 2.2 }); k.run(a + 42.8, 1.4); k.run(a + 45.2, 1.4); k.run(a + 48, 0); k.hop(a + 48.6, a + 53.2, y); k.run(a + 62.1);
  k.springs(a + 62.7, [[a + 66.4, 0]], a + 74, 6.1, { u1: .6 }); k.hop(a + 77, a + 82.2, 6.1, { u: .6, u1: -1.4 }); k.hop(a + 86, a + 91.2, 4.8, { u: -1.4, u1: 1.2, from: 6.1 }); k.hop(a + 95, a + 99.4, y, { u: 1.2, u1: 0, from: 4.8 });
  k.run(a + 110); k.springs(a + 110.6, [[a + 117.3, .4]], a + 126, y); k.trail(a + 130.6, a + 135, y, { u: [[a + 130.6, -1.4], [a + 131.4, -1.6], [a + 133.4, -1.6], [a + 135, -1.1]], gap: 2.2 }); k.run(a + 129, -.9); k.run(a + 131, -1.6); k.run(a + 133.4, -1.6); k.run(a + 136.4, -.6);
  k.do({ do: 'raft', s: a + 137, to: a + 141.8, u: -.8, nm: 'float' }); k.do({ do: 'raft', s: a + 143.7, to: a + 148, u: 1.2, nm: 'float', from: 'float' }); k.do({ do: 'raft', s: a + 149.9, to: a + 154.2, u: -.4, nm: 'float', from: 'float' }); k.do({ do: 'off', s: a + 156.1, to: a + 160.4, y, from: 'float' });
  k.do({ do: 'raft', s: a + 164.4, to: a + 170.6, u: 0, nm: 'barge' }); k.fruit(a + 165.9, 0, y + 1); k.do({ do: 'off', s: a + 173.8, to: a + 178.4, u1: 1.8, y, from: 'barge' }); k.fruit(a + 174.6, 1, y + 1); k.run(a + 182, 2); k.hop(a + 184, b + 3, 2.6, { from: y, u: 2, u1: .8 });
} };
