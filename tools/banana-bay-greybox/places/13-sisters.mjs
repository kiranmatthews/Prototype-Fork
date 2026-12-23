// S S L · a long rope bridge · up up up up (or the net to the gull's nest) · rest and a crab · L L over the broken bridge · rest · loose loose loose, from side to side · rest and a crab before the cave
// Three stacks in the open sea, and each wants something else under his feet: boards round the green one, bare rock up the white one, loose boards through the red one.
import { COLOR, SEA, line } from '../coast.mjs';
import { C, W, ring, surf, reef, rocks, fall, wall, sister, mainland, lathe, sin, cos, PI } from '../sea.mjs';
import { frame, lump } from '../shapes.mjs';
import { BUILD } from '../recipes/climb.mjs';
const GREEN = { color: '#a3a866', color2: '#848f58' }, WHITE = { color: '#ffffff', color2: '#f0ebe0' }, RED = { color: '#c9603f', color2: '#a54a30' };

/** The unseen solid body of a round rock that stands in the sea: the outline of its top `cap`, from the bottom up to `y`. (An outlined platform is only a floor: he would swim into it.) */
function body(k, cap, y, low = SEA - 1.6) {
  const n = cap.pts.length, v = cap.pts.flatMap(([x, z]) => [[x, 0, z], [x, y - low, z]]).flat().map((q, i) => Math.round((i % 3 === 1 ? q : q * .98) * 1000) / 1000), ix = [];
  for (let i = 0; i < n; i++) { const p = i * 2, q = (i + 1) % n * 2; ix.push(p, q, p + 1, q, q + 1, p + 1); if (i > 1) ix.push(1, p - 1, p + 1, 0, p, p - 2); }
  k.add({ t: 'mesh', p: [cap.p[0], low, cap.p[2]], vertices: v, indices: ix, tex: 'solid', color: COLOR.rock, invisible: true, solidSides: true, edgeGrinding: false, nm: 'rock (solid)' });
}
/** A stand of a Sister's own rock from `s0` to `s1`: a flat top of sand, her stone below it, and a front edge his hands find. With `column` it stands in the sea and is solid all the way down. */
function stand(k, s0, s1, u, y, { d = 5, h = 6.5, color, column = false, lane = true } = {}) {
  const s = (s0 + s1) / 2, w = s1 - s0, top = column ? k.stack(s, u, y, { w: d, d: w, h: y + 4 }) : k.shelf(s, u, y, { w, d, h }); k.components.at(-2).color = color; // (the kit's rock is always brown)
  if (column) body(k, top, y - .03); else k.face(s0 + .12, 1, y, { u, w: d - .9, foot: y - 1.4, seen: false });
  if (lane) { k.y(s0 + .5, y); k.y(s1 - .5, y); }
}
/** Half of a broken rope bridge, from the rock at `s0` to its torn end at `s1`; two posts and their stays hold it up. */
function half(k, s0, s1, y0, y1, tall) {
  const at = (t, q, up = 0) => k.p(s0 + (s1 - s0) * t, q * 1.75, y0 + (y1 - y0) * t + up), sides = [-1, 1], [lo, hi] = s0 < s1 ? [[s0, y0], [s1, y1]] : [[s1, y1], [s0, y0]];
  W(k, lo[0], hi[0], [lo, hi], { posts: false, w: 3.6, color: COLOR.board2, nm: 'broken bridge' });
  k.beams(sides.flatMap(q => [[at(.02, q * 1.12, -1.6), at(.02, q * 1.12, tall), .2], ...[.24, .47, .7].map(t => [at(t, q, -.3), at(t, q, 1.1), .08])]), { nm: 'bridge posts' });
  k.beams(sides.flatMap(q => [[at(.02, q * 1.12, tall - .3), at(.95, q, .1), .045], [at(.02, q * 1.12, 1.1), at(.7, q, 1.05), .045], [at(.99, q * .8, -.2), at(1.04, q * .9, -2.6), .045]]), { color: COLOR.rope, nm: 'bridge ropes' });
  k.beams([[at(1.03, -.8, -1.4), at(1.03, .9, -1.7), .16], [at(1.05, -.6, -2.6), at(1.04, .9, -2.3), .16]], { color: COLOR.board2, nm: 'hanging boards' });
}
/** A gull's nest as big as a boat, with three eggs in it. */
function nest(k, s, u, y) {
  lathe(k, s, u, y, [[1.5, 0], [1.9, .5], [1.7, .8], [1.2, .45], [.02, .3]], { n: 12, wob: .22, color: '#9a7b4f', castShadow: true, nm: 'nest' }); const F = frame(k, s, u, y);
  for (const [i, [x, z]] of [[-.5, -.1], [.5, -.35], [.1, .6]].entries()) lump(k, F, [x, .85, z], [.85, 1.15, .85], { color: C.white, rough: .01, n: 10, m: 7, seed: i, nm: 'gull egg' });
}
/** Rough sea between two lines of world points (as many in the one as in the other): who falls in is lost. (`k.surf` follows the course, and here the course bends back over the water beside it.) */
function rough(k, near, far) {
  const n = near.length, o = near[0], ix = []; for (let i = 0; i + 1 < n; i++) ix.push(i, i + 1, i + n, i + 1, i + n + 1, i + n);
  k.add({ t: 'mesh', p: [o[0], SEA, o[2]], vertices: [...near, ...far].flatMap(q => [q[0] - o[0], 0, q[2] - o[2]]), indices: ix, solid: false, materialStyle: 'water', lethal: true, invisible: true, castShadow: false, edgeGrinding: false, nm: 'rough sea' });
}

/** Black teeth of rock, each in its own ring of foam: [s, u, how wide]. Where they stand a fall is the end. */
function teeth(k, list) { rocks(k, 'bayrock', list.map(([s, u, w], i) => [s, u, -1.2, w, w * .3 + 1.6, w * .8, 50 * i + 20, i % 2 ? C.wet2 : C.wet])); for (const [s, u, w] of list) ring(k, s, u, w * 1.1, w * .9, { wide: 1.1 }); }
/** The red pennants of a jump that wants a second press, each on a larger white one: before red rock a red pennant alone is not seen. */
export function flags(k, s, y, w) { k.pennants(s, y, { w, color: C.red }); const h = k.at(s + .08).h * PI / 180, o = k.p(s + .08, -w / 2 + .25, y + 3.4), v = [], ix = []; for (const q of [-1, 1]) { const p = k.p(s + .08, q * (w / 2 - .25), y + 3.4), n = v.length / 3; for (const [out, up] of [[-.12, .28], [-.12, -1.23], [2, -.52]]) v.push(p[0] - o[0] + cos(h) * q * out, up, p[2] - o[2] - sin(h) * q * out); ix.push(n, n + 1, n + 2); } k.add({ t: 'mesh', p: o, vertices: v.map(e => Math.round(e * 1000) / 1000), indices: ix, tex: 'solid', color: C.white, doubleSided: true, flatShading: true, solid: false, castShadow: false, edgeGrinding: false, nm: 'pennant' }); }
/** The loose boards in the cleft: [middle, how far to the right, how high]. */
const LOOSE = [[123.7, -1.2, 11.12], [130.3, 1.2, 11.3], [136.9, -1.2, 11.48]];

export default { id: 'sisters', name: 'The Three Sisters', spine: [[35, 64], [20, 0], [33, -60], [20, 0], [33, 60], [18, 0]], parts(k, a, b) {
  // the land goes on behind the bay: a wall of cliffs a hundred metres off, a great fall in the middle of it; and out at sea an arch
  const o = k.at(a), t = o.h * PI / 180, far = (s, u) => [o.x - sin(t) * s + cos(t) * u, o.z - cos(t) * s - sin(t) * u];
  mainland(k, [far(-134, -33), far(-88, -78), far(-26, -103), far(71, -125)], { h: [[0, 26], [90, 40], [160, 34], [220, 40]] }); fall(k, a + 139, -86, -.4, 34, 10, { turn: 38 }); fall(k, a + 143, -94, 8, 36, 5, { turn: 38 });
  const put = (dkind, [x, z], y, s, yaw, color, nm) => k.add({ t: 'decor', dkind, p: [x, y, z], s, yaw: o.h + yaw, scenerySolid: false, solid: false, color, nm });
  put('treehousecavearch', far(112, -12), -9, [58, 44, 18], 20, C.wet, 'sea arch'); put('crowncrashheadland', far(330, -30), -10, [230, 64, 110], 10, C.blue, 'the far cape');

  // the green one. He comes up from the sail onto her porch. All round its foot lies a low rock: whoever misses the porch or drops into the first gap stands on it (one tap out of the water, one more up, or the rope ladder)
  sister(k, a + 19, -15.6, { r: 12, h: 34, trees: 5, ...GREEN }); k.fence(a + 4, a + 32, -1, { u: [[a + 4, 10], [a + 7.6, 6], [a + 9.2, 3]], h: 40 });
  stand(k, a + 2.5, a + 9.5, -3, 6.6, { d: 11.2, color: GREEN.color2, column: true }); k.checkpoint(a + 7.4, -2.5, 6.6, 'The Three Sisters'); k.crates(a + 7.2, -5, 6.6, 2);
  stand(k, a + 2.5, a + 15.6, .5, 2.7, { d: 11, color: GREEN.color2, column: true, lane: false }); rocks(k, 'sunnycliff', [[a + 14.9, .3, -2, 6.8, 8.4, 4.8, 0, GREEN.color2]]); k.face(a + 12.3, 1, 6.9, { w: 6, foot: SEA - 1.6, deep: 4, seen: false }); k.ladder(a + 12.3, 1.5, 6.9, 4, { rope: true });
  const boards = (p, q, y, side, more) => { W(k, p, q, y, { posts: false, w: 5.4, ...more }); k.struts(p, q, y, { w: 5.4, side }); };
  boards(a + 12.3, a + 18, 6.9, -1); boards(a + 21, a + 28.6, 7.2, -1); k.pennants(a + 28.3, 7.2, { w: 5.2 });
  W(k, a + 34, a + 38.2, 7.4, { posts: false, w: 5.4 }); k.model('crowngrottofloor', a + 36.1, 0, -4, [6.6, 11, 5.2], { turn: 40, color: C.wet, nm: 'rock under the deck' }); k.face(a + 34, 1, 7.4, { w: 5.4, foot: SEA - 1.6, deep: 4.2, seen: false }); teeth(k, [[a + 33.6, 4.8, 4.4], [a + 38, 6.6, 3.2], [a + 35.4, -5, 3.8]]);
  k.ropebridge(a + 38, a + 54, 7.4, 8, { sag: 1.3 }); k.y(a + 46, 6.6);

  // the white one: up her ledges, or up the net and along her balcony, past the gull's nest
  sister(k, a + 70, -19.6, { r: 12, h: 40, trees: 1, ...WHITE }); boards(a + 54, a + 61, 8, -1, { ends: [0, 1] }); k.walk(a + 57.4, a + 61, 8, { u: -5.1, w: 4.8, posts: false }); k.checkpoint(a + 56, -2, 8, 'At the white Sister');
  for (const [s, w, h] of [[64.6, 10.6, 15.6], [71.6, 10.4, 15.4], [78, 10.4, 15.2]]) k.model('sunnycliff', a + s, -8.8, -2, [w, h, 9.8], { turn: s === 64.6 ? 70 : 90, color: s === 71.6 ? WHITE.color2 : WHITE.color, nm: 'her balcony' });
  BUILD.bluff(k, a + 61, 8, 14, { u: -6.1, left: 2.4, right: 1.9, deep: 5, invisible: true }); k.net(a + 61, -5.8, 14, 6, 2.8); k.fence(a + 61.4, a + 84, -1, { u: 4, h: 15.8 }); k.fence(a + 50, a + 84, -1, { u: [[a + 50, 11], [a + 58, 8.4]], h: 38 });
  stand(k, a + 61, a + 68.6, -6.1, 14, { d: 4.4, h: 3, lane: false, ...WHITE }); stand(k, a + 71.6, a + 80.6, -6.1, 14, { d: 4.4, h: 3, lane: false, ...WHITE }); nest(k, a + 77.4, -6.4, 14); k.crates(a + 66, -6.6, 14, 2); k.crates(a + 74, -6.9, 14, 2, 2); for (let i = 0; i < 4; i++) k.fruit(a + 59.8, -5.8, 8 + i * 1.5);
  stand(k, a + 63.6, a + 67.8, 0, 9.1, WHITE); stand(k, a + 70.4, a + 74.6, 0, 10.3, WHITE); stand(k, a + 77.2, a + 81.4, 0, 11.5, WHITE);
  stand(k, a + 84, a + 93.6, -.5, 12.6, { d: 7, h: 9, ...WHITE }); k.enemy('grunt', a + 90.2, -.3, 12.6, { range: 1.7 }); k.crates(a + 91.6, -2.6, 12.6, 2, 2); teeth(k, [[a + 63, 6.4, 4], [a + 81, 7.4, 4.6]]); k.seastack(a + 80, 19, 25, 8.4, { color: C.wet, green: 1 }); ring(k, a + 80, 19, 9.6, 9.4, { wide: 1.6 }); // (the stack out in the sea also keeps him from seeing the whole way at once from the bridge)

  // over to the red one by a bridge that broke
  half(k, a + 93.4, a + 101.4, 12.6, 11.3, 4.6); flags(k, a + 101.1, 11.3, 3.9); half(k, a + 113.4, a + 107.7, 11, 10.7, 2.3);

  // through the red one: two halves of one rock, a boulder stuck between them, the sea boiling below
  sister(k, a + 126, -15.6, { r: 10.5, h: 44, trees: 2, ...RED }); sister(k, a + 119.6, 18, { r: 11, h: 38, trees: 2, ...RED }); wall(k, a + 129, a + 139, { side: 1, u: 5.8, h: 40, base: -6, step: 9, green: 0, ...RED });
  for (const [side, u] of [[-1, 4.2], [1, 5.6]]) k.fence(a + 112, a + 140, side, { u, y: -2, h: 44 }); rocks(k, 'custardboulder', [[a + 124, .6, 20, 15, 11, 9, 0, RED.color2]]); surf(k, a + 111, a + 139, -3.2, { wide: 1.5 }); surf(k, a + 111, a + 139, 4.6, { wide: -1.5 }); reef(k, a + 118, a + 138, -1.6, 2.6, { n: 4, h: 1.4, w: 3 });
  boards(a + 113.2, a + 119, 11, -1); k.checkpoint(a + 115.8, -1.8, 11, 'Through the red Sister');
  for (const [s, u, y] of LOOSE) { k.plank(a + s, u, y, { w: 3.6, d: 3.8 }); k.y(a + s, y + .15); }
  const mid = line([[a + 118.8, 0], ...LOOSE.map(([s, u]) => [a + s, u]), [a + 141.8, 0]]); k.beams([-1.1, 1.1].flatMap(u => Array.from({ length: 8 }, (_, i) => { const at = j => { const s = a + 118.8 + j * 23 / 8; return k.p(s, mid(s) + u, 10.7 + j * .11 - .25 * sin(j / 8 * PI)); }; return [at(i), at(i + 1), .07]; })), { color: COLOR.rope, nm: 'ropes under the boards' });
  W(k, a + 141.6, a + 151.6, [[a + 141.6, 11.9], [a + 146, 11.9], [a + 151.6, 11.6]], { posts: false, w: 5.4 }); k.beams([142.6, 150.4].flatMap(s => [-1, 1].map(q => [k.p(a + s, q * 2.3, 11.2), k.p(a + s, q * 3.1, -1.4), .26])).concat([142.6, 150.4].map(s => [k.p(a + s, -2.9, 6), k.p(a + s, 2.9, 6), .16])), { nm: 'long legs' }); teeth(k, [[a + 142.4, -.4, 7.6], [a + 150.4, .4, 7.2]]); k.crates(a + 145.6, 1.8, 11.9, 1, 2); k.enemy('grunt', a + 148, -.4, 11.8, { range: 1.5 });

  // the reef keeps the lagoon from the open sea: beyond it the water is dark and no place to swim
  reef(k, a + 13.4, a + 16.8, 8, 30, { n: 8, h: 2.8, w: 5.6 }); ring(k, a + 14.6, 17, 27, 7, { wide: 3 }); surf(k, a - 1, a + 14, 26, { wide: 3 });
  const g = k.p(a + 19, -15.6, 0), foot = Array.from({ length: 10 }, (_, i) => { const e = (k.at(a + 19).h - i * 22) * PI / 180; return [cos(e) * 12.6, -sin(e) * 12.6]; }); k.add({ t: 'coastwall', p: [g[0], -2, g[2]], w: .6, rise: 40, nm: 'edge of the course', pts: foot });
  const shore = [[-50, 14.3], [-30, 14.3], [-10, 14.3], [2, 14.3], [4.8, 12.8], [5.8, 11.4], [9, 12.2], [14, 13.4], [26, 14.3], [70, 14.3]], bar = shore.slice(0, -1).map(([u, s]) => k.p(a + s, u, -2)); k.add({ t: 'coastwall', p: bar[0], w: .6, rise: 8.2, nm: 'edge of the course', pts: bar.map(q => [q[0] - bar[0][0], q[2] - bar[0][2]]) }); k.fence(a, a + 14.3, 1, { u: 26, h: 8 });
  rough(k, shore.map(([u, s]) => k.p(a + s + .4, u, 0)), shore.map((_, i) => k.p(b + 8, -60 + i * 14.4, 0)));
}, route(k, a, b) {
  k.run(a + 9, -.6); k.hop(a + 9.5, a + 13.7, 6.9, { u: -.6, u1: 0 }); k.run(a + 18); k.hop(a + 18, a + 22.4, 7.2); k.run(a + 28); k.hop(a + 28.6, a + 35, 7.4);
  k.run(a + 54); k.run(a + 60.6); k.hop(a + 61, a + 65.2, 9.1); k.hop(a + 67.8, a + 72, 10.3); k.hop(a + 74.6, a + 78.8, 11.5); k.hop(a + 81.4, a + 85.6, 12.6);
  k.run(a + 100.8); k.hop(a + 101.4, a + 109.3, 10.8, { double: true }); k.run(a + 118);
  k.boards(a + 119, LOOSE.map(([s, u, y]) => [a + s, u, y + .2, 3.8]), a + 143, 11.9); k.run(a + 151.2); k.hop(a + 151.6, a + 156.6, 11.6);
  const face = (s, u) => { const q = k.p(s, u, 0); return [q[0], q[2], k.at(s).h]; };
  k.side('The gull\'s nest', [a + 55.4, 0, 8], [{ do: 'recipe', nm: 'the net', s: a + 61, frame: face(a + 61, 0), steps: [{ do: 'up', u: -5.8, y: 14 }] }, { do: 'run', s: a + 68, u: -5.4 }, { do: 'hop', s: a + 68.6, to: a + 73, y: 14, u: -5.4, u1: -5 }, { do: 'run', s: a + 80, u: -4.8 }, { do: 'hop', s: a + 80.6, to: a + 86.4, y: 12.6, u: -4.8, u1: -1 }]);
  k.side('Up again by the rope ladder', [a + 8, 8, .3], [{ do: 'out', s: a + 10.6, u: 2.6, y: 2.7 }, { do: 'up', s: a + 12.3, u: 1.5, y: 6.9 }, { do: 'run', s: a + 17, u: 0 }]);
  k.side('Up again from under the sail', [a - 8, -3, .3], [{ do: 'out', s: a + 3, u: .6, y: 2.7 }, { do: 'recipe', nm: 'the porch', s: a + 3, frame: face(a + 3, 0), steps: [{ do: 'mount', u: .6, y: 6.6 }] }, { do: 'run', s: a + 8, u: -1 }]);
} };
