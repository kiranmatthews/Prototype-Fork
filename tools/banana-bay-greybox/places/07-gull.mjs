// The Gull Road: boards pinned to a white cliff, seventeen metres over black rocks, and a rope that swings through a hole in the stone.
// S S LONG · crates · ledge, ledge, down · rope · crates · rope · checkpoint · loose, loose, loose · balcony · THROUGH THE NEEDLE'S EYE · round stone · the railed walk
import { COLOR, mix, rand } from '../coast.mjs';
import { W, surf, skin, reef, palms, ring, wall, stone, sin, cos, max, min, abs, PI } from '../sea.mjs';
import { frame, loft, lump, put, tube } from '../shapes.mjs';
/** The two whites of this cliff: the only white rock in the bay. */
export const CHALK = '#fbf6ea', CHALK2 = '#e9dfca';
const Y = 17, WIDE = 5.6; // how high the boards hang, and how wide they are

export default { id: 'gull', name: 'The Gull Road', spine: [[22, -40], [24, 0], [48, 66], [30, -28], [46, 0], [46, 62], [12, 0], [10, 0, 'The keyhole']], parts(k, a, b) {
  // the cliff top he comes from
  skin(k, a - 20, a + 7, () => -12, () => 12, (s, u) => 17.6 + max(0, abs(u) - 5) * .35 + sin(s * .6 + u) * .08, { color: COLOR.turf, cuts: 8, step: 3, nm: 'cliff top' }); palms(k, 17.4, [[a - 6, -6.4, 1.5, 20], [a - 1, 6.6, 1.3, 190]]); k.greens(a - 16, a + 5, -9, -5.6, 17.8, { n: 5 }); k.greens(a - 14, a + 4, 5.6, 9, 17.8, { n: 5 });
  // the white cliff, and an unseen wall before it
  wall(k, a + 6, b - 8, { u: [[a, 9], [a + 16, 6.6], [b - 30, 6.6], [b, 9]], h: 22.5, base: -6, color: CHALK, color2: CHALK2, green: .1 });
  wall(k, a + 8, b - 4, { u: [[a, 11], [a + 16, 7.8], [b - 30, 7.8], [b, 11]], h: [[a, 14], [a + 50, 24], [a + 130, 20], [a + 160, 26], [b, 19]], base: 15.2, color: CHALK, color2: CHALK2, green: .8 });
  k.fence(a + 6, b, -1, { u: 5.9, y: 10 });

  // S S LONG, and a rest
  pinned(k, a + 7, a + 15.4, [[a + 7, 17.6], [a + 15.4, Y]]); k.railing(a + 7, a + 15.4, [[a + 7, 17.6], [a + 15.4, Y]], 2.7);
  pinned(k, a + 18.4, a + 24.4, Y); pinned(k, a + 27.6, a + 35.4, Y); k.pennants(a + 35.4, Y, { w: WIDE }); pinned(k, a + 40.8, a + 51, Y); k.crates(a + 46.6, -1.7, Y, 2);
  // two ledges of the cliff itself, the second with a nest
  ledge(k, a + 56.4, -.8, Y + .4, { w: 5.2, d: 6 }); ledge(k, a + 64.4, -1.2, Y + 1.2, { w: 5.2, d: 6.4 }); nest(k, a + 64.6, -3.2, Y + 1.2); k.y(a + 54, Y + .4); k.y(a + 59, Y + .4); k.y(a + 62, Y + 1.2); k.y(a + 67, Y + 1.2);
  // rope, rest, rope, rest
  pinned(k, a + 69.8, a + 78.6, Y); spar(k, a + 81.6); pinned(k, a + 86, a + 96.5, Y); k.crates(a + 91.6, -1.7, Y, 1, 2); spar(k, a + 99.5, 1.4); pinned(k, a + 106, a + 117, Y); k.checkpoint(a + 110, -1.7, Y, 'The Gull Road');
  gull(k, a + 81.6, 1, Y + 7.89, 160); gull(k, a + 99.5, .9, Y + 7.89, 200); gull(k, a + 99.6, -2.6, Y + 7.87, 100);
  // three loose boards, the first of them patient
  for (const [q, u, shake] of [[120.8, .5, 2], [126, -.6, 1.3], [131.2, .5, 1.3]]) { k.plank(a + q, u, Y, { w: 3.6, d: 2.8, shake }); k.y(a + q, Y + .1); }
  // the balcony, and the eye
  ledge(k, a + 141.9, -1, Y, { w: 13, d: 7.6, h: 9 }); k.crates(a + 141, -3.2, Y, 2, 1); k.y(a + 136, Y); k.y(a + 148, Y);
  eye(k, a + 151.4, Y); k.swing(a + 151.4, 0, Y, { frame: 'none', over: 7.5, amp: .35 }); k.beams([[k.p(a + 151.4, 0, Y + 7.4), k.p(a + 151.4, 0, Y + 9), .09]], { color: COLOR.rope, nm: 'rope round the stone' }); k.y(a + 151.4, Y);
  pinned(k, a + 158.6, a + 168, Y); k.crates(a + 164.4, -1.7, Y, 1, 2); stone(k, a + 174, -.3, Y + .6, { w: 6.2, h: 21, rock: CHALK2, cap: CHALK, nm: 'round stone' }); k.y(a + 171.4, Y + .6); k.y(a + 176.6, Y + .6);
  // the railed walk round the last corner, with a bay over the sea
  const H = Y + .2; pinned(k, a + 180, b - 2.8, H); k.checkpoint(a + 184, -1.7, H, "The Needle's Eye"); k.railing(a + 180, b - 8, H, [[a + 197.4, 2.7], [a + 198.6, 6.8], [a + 205.4, 6.8], [a + 206.6, 2.7]]);
  k.walk(a + 198.4, a + 205.6, H, { u: 4.85, w: 4.1, posts: false, ends: [0, 0], nm: 'bay over the sea' }); k.struts(a + 198.6, a + 205.4, H, { u: 4.85, w: 4.1, reach: 1.4, drop: 5, every: 3.4 }); k.crates(a + 200, 5.2, H, 2, 1); k.crates(a + 203.6, 5.4, H, 1, 2); k.crates(a + 218, -1.7, H, 1, 1); k.crates(a + 221.4, -1.7, H, 1, 1); k.crates(a + 224.8, -1.7, H, 1, 1);

  // what is under him: dark water, black rocks, white foam at the foot of the cliff
  k.surf(a + 7, b + 4, -9, 44); reef(k, a + 4, b - 10, 3, 24, { n: 32, h: 3, w: 7 }); surf(k, a + 8, b - 10, -3.6, { wide: 3 });
  // what he looks at: a great white rock that the road turns away from, the stack beside the eye, and the needle beyond it
  put(k, 'desertvista82', frame(k, a + 46, 0, -6)([9, 0, 64]), [38, 46, 34], k.yaw(a + 46, 30), CHALK, 'gull rock'); ring(k, a + 46, 0, 33, 36, { wide: 2.4 }).p = frame(k, a + 46, 0, .07)([9, 0, 64]); k.seastack(a + 160, 30, 13, 14, { color: CHALK2, green: 1 }); needle(k, a + 168, 5, 60); ring(k, a + 160, 30, 13.6, 13.6, { wide: 1.6 });
}, route(k, a, b) {
  const X = s => a + s;
  k.run(X(15)); k.hop(X(15.4), X(19.9), Y); k.run(X(24)); k.hop(X(24.4), X(29.1), Y, { fruit: false }); k.run(X(35)); k.hop(X(35.4), X(42.4), Y, { double: false }); k.run(X(50.6)); k.hop(X(51), X(55.4), Y + .4, { u1: -.8 }); k.hop(X(59), X(63.4), Y + 1.2, { u: -.8, u1: -1 });
  k.hop(X(67), X(71.4), Y, { u: -1, u1: 0, fruit: false }); k.run(X(77)); k.ropes(X(78.6), [X(81.6)], X(87.6), Y); k.run(X(95)); k.ropes(X(96.5), [X(99.5)], X(107.6), Y); k.run(X(116));
  k.boards(X(117), [[X(120.8), .5, Y + .2, 2.8], [X(126), -.6, Y + .2, 2.8], [X(131.2), .5, Y + .2, 2.8]], X(136.8), Y, { u1: 0 }); k.run(X(147)); k.ropes(X(148.4), [X(151.4)], X(160.2), Y);
  k.run(X(167.4)); k.hop(X(168), X(172.8), Y + .6, { u1: -.3 }); k.hop(X(176.9), X(181.6), Y + .2, { u: -.3, u1: 0, fruit: false }); k.run(b); k.trail(a + 187, a + 196, Y + .2, { gap: 3 }); k.trail(a + 209, b - 8, Y + .2, { u: [[a + 209, 1], [a + 220, .6], [b - 8, 0]], gap: 4 });
  // out on the bay for its crates
  const to = (s, u) => ({ do: 'run', s: X(s), u }); k.side('the bay over the sea', [X(192), 0, Y + .3], [to(197.5, 1.6), to(200, 3.6), to(203, 4.1), to(206, 1.6), to(214, .4)]);
} };

/** Boards on brackets out of the cliff, with the line he runs on them. */
function pinned(k, p, q, h, o = {}) { W(k, p, q, h, { posts: false, w: WIDE, ...o }); k.struts(p, q, h, { w: WIDE }); }
/** A shelf of the white cliff (the kit's own is brown). */
function ledge(k, s, u, y, o) { const top = k.shelf(s, u, y, { cap: CHALK, h: 9, nm: 'white ledge', ...o }); k.components.at(-2).color = CHALK2; return top; }
/** The easy rope on a beam out of the cliff. Its stay goes up, so that it never crosses the picture. */
function spar(k, s, phase = 0) {
  k.swing(s, 0, Y, { frame: 'none', over: 7.5, amp: .35, phase }); k.y(s, Y); const top = Y + 7.65;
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
/** A fin of the white cliff that stands out into the sea with a hole worn through it. `y` is the height of the boards; the hole is 12 m wide and 14 m high. */
function eye(k, s, y, { rx = 6, ry = 7, mid = .5, n = 56, color = CHALK } = {}) {
  // its outline, [right, up] from the middle of the boards: from the foot in the sea up, round over the top and into the cliff
  const edge = [[17, -20], [13.6, -9], [12.2, 0], [11.4, 7], [8.6, 12.4], [3, 15.6], [-4, 17.4], [-14, 18], [-14, -20]], F = frame(k, s, 0, y);
  const reach = e => { const dx = cos(e), dy = sin(e); let best = 99; edge.forEach(([x0, y0], i) => { const [x1, y1] = edge[(i + 1) % edge.length], q = y0 - mid, ax = x1 - x0, ay = y1 - y0, det = dx * ay - dy * ax, t = (x0 * ay - q * ax) / det, v = (x0 * dy - q * dx) / det; if (t > 0 && v >= -.001 && v <= 1.001) best = Math.min(best, t); }); return best; };
  const list = Array.from({ length: n + 1 }, (_, j) => { const i = j % n, e = i / n * 2 * PI, low = max(0, -sin(e)), rib = .35 * sin(e * 5 + 1) + .22 * sin(e * 11 + 2), wob = 1 + .05 * sin(e * 3 + 1) + .03 * sin(e * 7), R = reach(e), A = [cos(e) * rx * wob, mid + sin(e) * ry * wob], B = [cos(e) * R, mid + sin(e) * R];
    const at = (t, z) => F([mix(A[0], B[0], t), mix(A[1], B[1], t), z * (1.5 + rib + low * 1.1)]); return [at(0, 0), at(.07, -.8), at(.25, -1.35), at(.6, -1.5), at(.9, -1.1), at(1, 0), at(.9, 1.1), at(.6, 1.5), at(.25, 1.35), at(.07, .8)]; });
  loft(k, list.map(r => [...r, r[0]]), { closed: false, caps: false, color, solid: true, nm: "the Needle's Eye" });
}
/** The needle: a white spire in the sea, `on` metres straight ahead of `s`, so that the eye frames it. */
function needle(k, s, u, on) {
  const F = frame(k, s, u, -6), n = 11, prof = [[8.4, 0], [7.2, 7], [6.6, 12], [5.2, 13.5], [4.9, 20], [4.1, 25], [2.6, 27], [2.2, 31], [1, 34], [.1, 35.4]];
  ring(k, s, u, 15.2, 15.2, { wide: 1.8 }).p = F([0, 6.07, on]);
  loft(k, prof.map(([r, h], j) => Array.from({ length: n }, (_, i) => { const e = i / n * 2 * PI, q = r * (1 + (rand('needle', i, j) - .5) * .24); return F([cos(e) * q, h, on + sin(e) * q]); })), { color: CHALK, flat: true, nm: 'the needle' });
}
