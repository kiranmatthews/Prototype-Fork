// The Gull Road: boards pinned to a white cliff, seventeen metres over black rocks, and a rope that swings through a hole in the stone.
// S S LONG · crates · ledge, ledge · up the ladder, checkpoint · rope over the lower boards · crates · rope over a net · checkpoint · loose, loose · balcony · THROUGH THE NEEDLE'S EYE · round stone · checkpoint · round the nose, bay, LONG
// What a miss costs: under the first rope lie boards, under the second hangs a net that throws him up again, on every rock his hands find the edge; the third rope and the two long jumps are for real.
import { COLOR, curve, line, mix, rand, r3 } from '../coast.mjs';
import { W, surf, skin, reef, palms, ring, wall, stone, sin, cos, max, min, abs, PI } from '../sea.mjs';
import { frame, loft, lump, put, tube } from '../shapes.mjs';
import { patches } from './04-village.mjs';
/** The two whites of this cliff: the only white rock in the bay. */
export const CHALK = '#fbf6ea', CHALK2 = '#e9dfca';
const Y = 17, HIGH = 22.2, WIDE = 5.6; // how high the boards hang, how high the perch over the ladder, and how wide they are

export default { id: 'gull', name: 'The Gull Road', spine: [[22, -40], [24, 0], [48, 66], [30, -28], [46, 0], [46, 62], [12, 0], [10, 0, 'The keyhole']], parts(k, a, b) {
  // the cliff top he comes from
  skin(k, a - 20, a + 7, () => -12, () => 12, (s, u) => 17.6 + max(0, abs(u) - 5) * .35 + sin(s * .6 + u) * .08, { color: COLOR.turf, cuts: 8, step: 3, nm: 'cliff top' }); palms(k, 17.4, [[a - 6, -6.4, 1.5, 20], [a - 1, 6.6, 1.3, 190]]); k.greens(a - 16, a + 5, -9, -5.6, 17.8, { n: 5 }); k.greens(a - 14, a + 4, 5.6, 9, 17.8, { n: 5 });
  // the white cliff: its foot stands right at the boards, so that there is no slot to fall into, and an unseen wall runs along it
  wall(k, a + 6, b - 8, { u: [[a, 9], [a + 18, 3.6], [a + 54, 3.4], [a + 60, 4.4], [a + 67, 4.4], [a + 73, 3.4], [a + 130, 3.4], [a + 136, 5.2], [a + 147, 5.2], [a + 153, 3.4], [b - 30, 3.4], [b, 5]], h: [[a, 27], [a + 58, 27], [a + 68, 34], [a + 78, 34], [a + 88, 27]], base: -3.6, size: .8, color: CHALK, color2: CHALK2, green: .1 });
  wall(k, a + 8, b - 4, { u: [[a, 11], [a + 16, 7.8], [b - 30, 7.8], [b, 11]], h: [[a, 14], [a + 50, 24], [a + 130, 20], [a + 160, 26], [b, 19]], base: 15.2, color: CHALK, color2: CHALK2, green: .8 });
  k.fence(a + 6, b, -1, { u: [[a + 50, 3.1], [a + 54, 4.1], [a + 58, 4.1], [a + 61, 4.7], [a + 67, 4.7], [a + 69.5, 3.1], [a + 130, 3.1], [a + 134, 5], [a + 146, 5], [a + 150, 3.1], [a + 184.5, 3.1], [NOSE(a), .5], [a + 198.35, 3.1]], y: 10 });

  // S S LONG, and a rest
  pinned(k, a + 7, a + 15.4, [[a + 7, 17.6], [a + 15.4, Y]]); rail(k, a + 7, a + 15.4, [[a + 7, 17.6], [a + 15.4, Y]]);
  pinned(k, a + 18.4, a + 24.4, Y); pinned(k, a + 27.6, a + 35.4, Y); k.pennants(a + 35.4, Y, { w: WIDE }); pinned(k, a + 40.8, a + 51, Y); k.crates(a + 46.6, -1.7, Y, 2);
  // two ledges of the cliff itself, the second with a nest
  ledge(k, a + 56.4, -.8, Y + .4, { w: 5.2, d: 6 }); ledge(k, a + 65.1, -.9, Y + 1.2, { w: 6.6, d: 7 }); nest(k, a + 64, -3.2, Y + 1.2); k.y(a + 54, Y + .4); k.y(a + 59, Y + .4); k.y(a + 62, Y + 1.2); k.y(a + 67.6, Y + 1.2);
  // up a step of the cliff to a perch, and from it the first rope carries him far down; rest, rope, rest
  const up = a + 68; pinned(k, up, a + 76, HIGH, { ends: [0, 1] }); k.face(up, 1, HIGH, { w: WIDE, deep: 2.4, foot: Y + .6, seen: false, nm: 'white step' }); k.model('sunnycliff', up + 1.5, 0, Y + .7, [6.6, HIGH - Y - .95, 3.2], { color: CHALK2, nm: 'white step' }); k.ladder(up, -.5, HIGH, 4); k.checkpoint(a + 72, -1.9, HIGH, 'Over the nest');
  spar(k, a + 79, HIGH); pinned(k, a + 78, a + 96.5, Y); k.crates(a + 87, -1.7, Y, 1, 2); spar(k, a + 99.5); catcher(k, a + 97.6, a + 106, Y - 5.6); pinned(k, a + 106, a + 117, Y, { ends: [0, 1] }); k.face(a + 106, 1, Y, { w: WIDE, foot: Y - 7 }); k.checkpoint(a + 110, -1.9, Y, 'The Gull Road');
  gull(k, a + 79, -2.3, HIGH + 7.87, 150); gull(k, a + 99.5, .9, Y + 7.89, 200); gull(k, a + 99.6, -2.6, Y + 7.87, 100);
  // two loose boards, the first of them patient: long enough for a tap and for a full jump off the very brink
  for (const [q, shake] of [[121.8, 2], [128.4, 1.3]]) { bearers(k.plank(a + q, -.4, Y, { w: 4.8, d: 3.8, shake }), 4.8); k.y(a + q, Y + .1); }
  // the balcony, and the eye
  ledge(k, a + 140.75, -1, Y, { w: 15.3, d: 7.6, h: 9 }); k.crates(a + 141, -3.2, Y, 2, 1); k.y(a + 134, Y); k.y(a + 148, Y);
  eye(k, a + 151.4, Y); k.swing(a + 151.4, 0, Y, { frame: 'none', over: 7.5, amp: .35 }); k.beams([-3.6, 3.6].map(u => [k.p(a + 151.4, 0, Y + 7.5), k.p(a + 151.4, u, Y + 10.4), .07]), { color: COLOR.rope, nm: 'rope round the stone' }); k.y(a + 151.4, Y);
  pinned(k, a + 158.6, a + 168, Y); k.crates(a + 164.4, -1.7, Y, 1, 2); stone(k, a + 174, -.3, Y + .6, { w: 6.2, h: 21, rock: CHALK2, cap: CHALK, nm: 'round stone' }); firm(k, a + 174, -.3, Y + .6, 5.9, 4.6); k.y(a + 171.4, Y + .6); k.y(a + 176.6, Y + .6);
  // the railed walk round the last corner: the boards swing out round a nose of the cliff (what lies behind it he sees only there), then a bay over the sea, and broken off once: the long one, over the black rocks
  const H = Y + .2, off = a + 207.5, on = a + 212.8, bend = out => [[a + 184.5, out], [NOSE(a), out + 2.4], [a + 198.35, out]]; pinned(k, a + 180, off, H, { u: bend(0) });
  k.model('sunnycliff', NOSE(a), -3.5, -3.6, [9, 27, 6.6], { turn: 90, color: CHALK, nm: 'nose of the cliff' }); pinned(k, on, b - 2.8, H); k.pennants(off, H, { w: WIDE }); k.checkpoint(a + 184, -1.9, H, "The Needle's Eye");
  rail(k, a + 180, off, H, [...bend(2.7), [a + 198.45, 6.8], [a + 205.55, 6.8], [a + 205.65, 2.7]]); rail(k, on, b - 3.5, H);
  // (whoever slides along the far rail of the bay into its corner was squeezed out between two thin walls: a thick one behind it)
  k.add({ t: 'wall', p: k.p(a + 205.95, 4.9, H), s: [4.7, 1.05, .7], yaw: k.yaw(a + 205.95), invisible: true, nm: 'rope rail (solid)' });
  k.walk(a + 198.4, a + 205.6, H, { u: 4.85, w: 4.1, posts: false, ends: [0, 0], nm: 'bay over the sea' }); k.struts(a + 198.6, a + 205.4, H, { u: 4.85, w: 4.1, reach: 1.4, drop: 5, every: 3.4 }); k.crates(a + 200, 5.2, H, 2, 1); k.crates(a + 203.6, 5.4, H, 1, 2); k.crates(a + 218, -1.7, H, 1, 1); k.crates(a + 221.4, -1.7, H, 1, 1); k.crates(a + 224.8, -1.7, H, 1, 1);

  // what is under him: dark water, black rocks, white foam at the foot of the cliff
  k.surf(a + 7, b + 4, -9, 44); reef(k, a + 4, b - 10, 3, 24, { n: 29, h: 3.1, w: 7.3 }); surf(k, a + 8, b - 10, -3.6, { wide: 3 });
  // what he looks at: a great white rock that the road turns away from, the stack beside the eye, and the needle beyond it
  put(k, 'desertvista82', frame(k, a + 46, 0, -6)([9, 0, 64]), [38, 46, 34], k.yaw(a + 46, 30), CHALK, 'gull rock'); ring(k, a + 46, 0, 33, 36, { wide: 2.4 }).p = frame(k, a + 46, 0, .07)([9, 0, 64]); k.seastack(a + 160, 30, 13, 14, { color: CHALK2, green: 1 }); needle(k, a + 168, 5, 60); ring(k, a + 160, 30, 13.6, 13.6, { wide: 1.6 });
}, route(k, a, b) {
  const X = s => a + s;
  k.run(X(15)); k.hop(X(15.4), X(19.9), Y); k.run(X(24)); k.hop(X(24.4), X(29.1), Y, { fruit: false }); k.run(X(35)); k.hop(X(35.4), X(42.4), Y, { double: false }); k.run(X(50.6)); k.hop(X(51), X(55.4), Y + .4, { u1: -.8 }); k.hop(X(59), X(63.4), Y + 1.2, { u: -.8, u1: -1 });
  k.climb(X(68), -.5, HIGH, { fruit: 1 }); k.run(X(74.6)); k.ropes(X(76), [X(79)], X(87.5), Y); k.run(X(95)); k.ropes(X(96.5), [X(99.5)], X(107.6), Y); k.run(X(116));
  k.boards(X(117), [[X(121.8), 0, Y + .2, 3.8], [X(128.4), 0, Y + .2, 3.8]], X(134.6), Y, { u1: 0 }); k.run(X(147)); k.ropes(X(148.4), [X(151.4)], X(160.2), Y);
  k.run(X(167.4)); k.hop(X(168), X(172.8), Y + .6, { u1: -.3 }); k.hop(X(176.9), X(181.6), Y + .2, { u: -.3, u1: 0, fruit: false }); k.run(X(187), .8); k.run(NOSE(a), 2.5); k.run(X(196.4), .7); k.run(X(207)); k.hop(X(207.5), X(214.4), Y + .2, { double: false }); k.run(b); k.trail(a + 187.5, a + 195.5, Y + .2, { u: [[a + 187.5, .9], [NOSE(a), 2.4], [a + 195.5, 1]], gap: 4 }); k.trail(a + 217, b - 8, Y + .2, { u: [[a + 217, .8], [b - 8, 0]], gap: 4.4 });
  // out on the bay for its crates
  const to = (s, u) => ({ do: 'run', s: X(s), u }); k.side('the bay over the sea', [X(195.4), 1.2, Y + .3], [to(197.5, 1.6), to(200, 3.6), to(203, 4.1), to(206, 1.2)]);
} };

/** Where the cliff puts its nose out across the railed walk. */
const NOSE = a => a + 191.5;
/** Boards on brackets out of the cliff, with the line he runs on them. */
function pinned(k, p, q, h, o = {}) { W(k, p, q, h, { posts: false, w: WIDE, ...o }); k.struts(p, q, h, { w: WIDE, u: o.u }); }
/** The rock under a flat top is as firm as it looks, `w` along and `d` across: whoever jumps late finds the edge with his hands and climbs up, instead of flying on inside the rock. (The game gives sides only to a plain box.) */
function firm(k, s, u, y, w, d, deep = 3.6) { k.add({ t: 'platform', p: k.p(s, u, y - .02 - deep / 2), s: [r3(d), deep, r3(w)], yaw: k.yaw(s), invisible: true, edgeGrinding: false, nm: 'white rock (solid)' }); }
/** The two poles a loose board lies on: they stick in the cliff, and go down with it. (They belong to its own body, `w` across.) */
function bearers(c, w) {
  for (const z of [-1.15, 1.15]) { const m = c.vertices.length / 3; for (const [y, d] of [[-.17, .11], [-.4, .11]]) for (const [x, e] of [[-w / 2 - 3, -1], [w / 2 - .5, -1], [w / 2 - .5, 1], [-w / 2 - 3, 1]]) { c.vertices.push(r3(x), y, r3(z + e * d)); c.colors.push(.55, .55, .55); } c.indices.push(...[0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 3, 6, 2, 3, 7, 6, 0, 1, 5, 0, 5, 4, 0, 7, 3, 0, 4, 7, 1, 2, 6, 1, 6, 5].map(i => i + m)); }
}
/** A fishing net on long struts out of the cliff, from `s0` to `s1`: whoever misses the rope over it is thrown up again, to the rope or to the boards behind it. */
function catcher(k, s0, s1, y, { w = 6.2, up = 8.2 } = {}) {
  const s = (s0 + s1) / 2, d = s1 - s0, T = [-1, -.75, -.4, 0, .4, .75, 1], at = (p, q, e = 0, f = 0) => k.p(s + p * d / 2 + e, q * w / 2 + f, y + .5 - .42 * (1 - p * p) * (1 - q * q)), cut = (long, n = Math.round(long / .8)) => Array.from({ length: n }, (_, i) => mix(-1, 1, (i + .5) / n)), rim = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(q => at(...q));
  k.bounce(s, 0, y, { w, d, up, s: [w - .2, .1, d - .1], amp: 1, color: '#6fa9b2', nm: 'fishing net' });
  patches(k, [...cut(w).map(q => T.map(p => [-.06, .06].map(f => at(p, q, 0, f)))), ...cut(d).map(p => T.map(q => [-.06, .06].map(e => at(p, q, e))))].map(rows => [rows, '#f6f1e4']), { castShadow: false, nm: 'net ropes' });
  k.beams(rim.map((p, i) => [p, rim[(i + 1) % 4], .15]), { color: '#d8492f', nm: 'net rim' });
  k.beams([-1, 0, 1].flatMap(p => { const v = s + p * (d / 2 - .3); return [[k.p(v, w / 2 + .1, y + .35), k.p(v, -w / 2 - 2.6, y + .35), .16], [k.p(v, w / 2 - .6, y + .25), k.p(v, -w / 2 - 2.2, y - 3.8), .14]]; }), { nm: 'net struts' });
}
/** A rope rail from a brink on. Its unseen wall begins a step later and comes in from the side: so whoever hangs at the brink climbs up, and nobody runs into the end of it. */
function rail(k, s0, s1, y, at = []) {
  k.railing(s0, s1, y, at.length ? at : 2.7, { solid: false });
  const U = curve([[s0 + 1, 3.7], [s0 + 2.2, 2.7], ...at]), H = line(y), stops = [s0 + 1, s0 + 2.2, ...at.map(q => q[0]).filter(s => s > s0 + 2.5 && s < s1 - .3), s1], P = stops.flatMap((b, i) => { const a = stops[i - 1], m = i ? Math.ceil((b - a) / 1.6) : 1; return Array.from({ length: m }, (_, j) => i ? mix(a, b, (j + 1) / m) : b); }).map(s => k.p(s, U(s), H(s)));
  k.add({ t: 'wallpath', p: P[0], w: .22, rise: 1.05, invisible: true, pts: P.map(v => [r3(v[0] - P[0][0]), r3(v[2] - P[0][2]), 0, r3(v[1] - P[0][1])]), nm: 'rope rail (solid)' }); // (all of it in one piece)
}
/** A shelf of the white cliff (the kit's own is brown). */
function ledge(k, s, u, y, o) { const top = k.shelf(s, u, y, { cap: CHALK, h: 9, nm: 'white ledge', ...o }); k.components.at(-2).color = CHALK2; firm(k, s, u, y, o.w * .98, o.d * .9); return top; }
/** The easy rope on a beam out of the cliff, over boards `y` high. Its stay goes up, so that it never crosses the picture. */
function spar(k, s, y = Y) {
  k.swing(s, 0, y, { frame: 'none', over: 7.5, amp: .35 }); k.y(s, (y + Y) / 2); const top = y + 7.65;
  k.beams([[k.p(s, 1.4, top), k.p(s, -9, top - .2), .24], [k.p(s, .6, top + .1), k.p(s, -8.4, top + 5), .1]], { nm: 'rope beam' });
}
/** A gull, half as tall as he is, that sits and looks at him: out of his reach, on the beams of the ropes. */
function gull(k, s, u, y, turn) {
  const F = frame(k, s, u, y, { turn }), at = list => list.map(([v, f, x = 0]) => F([x, v, f]));
  tube(k, at([[.3, -.72], [.38, -.35], [.46, 0], [.62, .26], [.84, .36], [.98, .42], [1, .56]]), t => .02 + .27 * sin(PI * min(1, t * 1.25 + .02)) ** .7 * (t > .5 ? .62 : 1), { sides: 8, color: '#f7f5ee', nm: 'gull' });
  for (const x of [-1, 1]) tube(k, at([[.62, .2, x * .2], [.56, -.2, x * .27], [.42, -.6, x * .2], [.34, -.95, x * .08]]), t => .17 * sin(PI * (.12 + .8 * t)), { sides: 6, color: '#9fb0b8', nm: "gull's wing" });
  k.beams([[F([0, .96, .5]), F([0, .88, .86]), .055], [F([.1, 0, .02]), F([.1, .3, .02]), .035], [F([-.1, 0, .02]), F([-.1, .3, .02]), .035]], { color: '#e9a23b', nm: "gull's beak and legs" });
}
/** A gull's nest as big as a bed: driftwood and three eggs. */
function nest(k, s, u, y, r = 1.35) {
  const F = frame(k, s, u, y), at = (e, q, h) => F([cos(e) * r * q, h, sin(e) * r * q]);
  k.beams(Array.from({ length: 22 }, (_, i) => { const e = i / 22 * 2 * PI, q = j => rand('nest', s, i, j); return [at(e, .8 + q(1) * .3, .1 + q(2) * .35), at(e + .7 + q(3) * .6, .8 + q(4) * .35, .12 + q(5) * .45), .07]; }), { color: '#9a7f5e', nm: "gull's nest" });
  for (let i = 0; i < 3; i++) lump(k, F, [cos(i * 2.1) * .42, .42, sin(i * 2.1) * .42], [.56, .78, .56], { color: '#f6efdc', n: 9, m: 6, rough: 0, nm: 'egg' });
  k.add({ t: 'platform', p: k.p(s, u, y + .22), s: [r * 1.7, .44, r * 1.7], yaw: k.yaw(s), invisible: true, edgeGrinding: false, nm: "gull's nest (solid)" });
}
/** A fin of the white cliff that stands out into the sea with a hole worn through it. `y` is the height of the boards; the hole is 12 m wide and 18 m high: he goes up in it as he climbs the rope, and the lens comes through after him. */
function eye(k, s, y, { rx = 6, ry = 7, top = 11.2, mid = .5, n = 56, color = CHALK } = {}) {
  // its outline, [right, up] from the middle of the boards: from the foot in the sea up, round over the top and into the cliff
  const edge = [[17, -20], [13.6, -9], [12.2, 0], [11.6, 8], [9.2, 14], [3.4, 17.8], [-4, 19.4], [-14, 20], [-14, -20]], F = frame(k, s, 0, y);
  const reach = e => { const dx = cos(e), dy = sin(e); let best = 99; edge.forEach(([x0, y0], i) => { const [x1, y1] = edge[(i + 1) % edge.length], q = y0 - mid, ax = x1 - x0, ay = y1 - y0, det = dx * ay - dy * ax, t = (x0 * ay - q * ax) / det, v = (x0 * dy - q * dx) / det; if (t > 0 && v >= -.001 && v <= 1.001) best = Math.min(best, t); }); return best; };
  const list = Array.from({ length: n + 1 }, (_, j) => { const i = j % n, e = i / n * 2 * PI, low = max(0, -sin(e)), rib = .35 * sin(e * 5 + 1) + .22 * sin(e * 11 + 2), wob = 1 + .05 * sin(e * 3 + 1) + .03 * sin(e * 7), R = reach(e), A = [cos(e) * rx * wob, mid + sin(e) * (sin(e) > 0 ? top : ry) * wob], B = [cos(e) * R, mid + sin(e) * R];
    const at = (t, z) => F([mix(A[0], B[0], t), mix(A[1], B[1], t), z * (1.5 + rib + low * 1.1)]); return [at(0, 0), at(.07, -.8), at(.25, -1.35), at(.6, -1.5), at(.9, -1.1), at(1, 0), at(.9, 1.1), at(.6, 1.5), at(.25, 1.35), at(.07, .8)]; });
  loft(k, list.map(r => [...r, r[0]]), { closed: false, caps: false, color, nm: "the Needle's Eye" });
  // (firm on both sides and over his head, but not below: a sill down there would catch who misses the rope, out of sight and with no way up, and pull the lens down with him)
  loft(k, Array.from({ length: n / 2 + 7 }, (_, j) => list[(j + n - 3) % n]).map(r => [...r, r[0]]), { closed: false, caps: false, invisible: true, solid: true, castShadow: false, nm: "the Needle's Eye (solid)" });
}
/** The needle: a white spire in the sea, `on` metres straight ahead of `s`, so that the eye frames it. */
function needle(k, s, u, on) {
  const F = frame(k, s, u, -6), n = 11, prof = [[8.4, 0], [7.2, 7], [6.6, 12], [5.2, 13.5], [4.9, 20], [4.1, 25], [2.6, 27], [2.2, 31], [1, 34], [.1, 35.4]];
  ring(k, s, u, 15.2, 15.2, { wide: 1.8 }).p = F([0, 6.07, on]);
  loft(k, prof.map(([r, h], j) => Array.from({ length: n }, (_, i) => { const e = i / n * 2 * PI, q = r * (1 + (rand('needle', i, j) - .5) * .24); return F([cos(e) * q, h, on + sin(e) * q]); })), { color: CHALK, flat: true, nm: 'the needle' });
}
