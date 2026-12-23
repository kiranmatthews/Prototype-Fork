// springboard · 25 m down through three rings of fruit · swim · S S S S (float, float, stone, stone) · rest on the beach
import { COLOR, SEA, curve, line, mix, rand, smooth, r3 } from '../coast.mjs';
import { C, W, ring, skin, stone, lathe, corals, bunting, rocks, wall, mouth, sin, cos, PI, abs, hypot, max } from '../sea.mjs';
import { slab, sheet, tube, leanpalm } from '../shapes.mjs';
import { skirts } from './10-strand.mjs';
const RED = { color: '#cf8a63', color2: '#aa6a4c' };

/** Bent poles, all in one part: [places [s, u, y], thick at the first, thick at the last] of each. */
export function poles(k, list, { color = '#6f5d60', nm = 'roots', ...more } = {}) {
  const v = [], ix = []; let o;
  for (const [path, r0, r1] of list) tube({ add: c => { o ??= c.p; const m = v.length / 3; for (let i = 0; i < c.vertices.length; i++) v.push(r3(c.vertices[i] + c.p[i % 3] - o[i % 3])); ix.push(...c.indices.map(i => i + m)); } }, path.map(q => k.p(...q)), t => mix(r0, r1, t), { sides: 7 });
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color, flatShading: true, doubleSided: true, solid: false, castShadow: false, edgeGrinding: false, nm, ...more });
}

/** While he flies the camera looks down on him, `down` degrees, from `far` metres: from `s0` on, let go again before `s1`. The stick stays as it is. */
function lookDown(k, s0, s1, y, { down = 57, far = 13, ease = 7, w = 80, h = 90 } = {}) {
  const s = (s0 + s1) / 2, t = down * PI / 180, eye = k.p(s - cos(t) * far, 0, y + 1.3 + sin(t) * far), at = k.p(s, 0, y + 1.3);
  k.add({ t: 'camnode', cameraView: true, cameraPresentationOnly: true, p: k.p(s, 0, y), s: [w, h, s1 - s0], yaw: k.yaw(s), radius: ease, cameraPosition: eye, cameraTarget: at, cameraFollowDistance: far, cameraKeepDistance: true, nm: 'The dive seen from above' });
}

/** Two bananas with boards across them, sliding from side to side. The belly under them hangs deep in the water: that is where a swimmer gets hold of it. */
function bananas(k, s, u, y, { w = 3.2, d = 4.2, amp = 1.6, speed = .6, phase = 0 } = {}) {
  const v = [], ix = [], col = [], rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  const box = (x0, x1, y0, y1, z0, z1, c) => { const m = v.length / 3; for (const Y of [y0, y1]) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { v.push(x, Y, z); col.push(...c); } ix.push(...[4, 6, 5, 4, 7, 6, 0, 1, 2, 0, 2, 3, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 3, 6, 7, 3, 7, 0, 0, 7, 4].map(i => i + m)); };
  for (let i = 0; i < 6; i++) box(-w / 2, w / 2, .02, .25, -d / 2 + i * d / 6 + .03, -d / 2 + (i + 1) * d / 6 - .03, rgb(i % 2 ? '#fbf3df' : '#efe0bd'));
  box(-w / 2 - .9, w / 2 + .9, SEA - 1 - y, .02, -d / 2 + .1, d / 2 - .1, rgb('#d9a93c'));
  for (const q of [-1, 1]) { // the bananas: fat in the middle, their tips out of the water before and behind
    const m = v.length / 3, n = 10, sides = 7; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, r = .62 * (1 - .84 * abs(t) ** 3), z = t * 3.3, up = -.32 + 1.25 * t * t; for (let j = 0; j < sides; j++) { const e = j / sides * 2 * PI; v.push(q * (w / 2 + .42 + .12 * (1 - t * t)) + cos(e) * r, up + sin(e) * r, z); col.push(...rgb(abs(t) > .93 ? '#7a5a2c' : C.yellow)); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const e = m + i * sides + j, f = m + i * sides + (j + 1) % sides; ix.push(e, f, e + sides, f, f + sides, e + sides); }
    for (const e of [m, m + n * sides]) for (let j = 1; j + 1 < sides; j++) ix.push(...(e === m ? [e, e + j + 1, e + j] : [e, e + j, e + j + 1]));
  }
  const east = abs(sin(k.yaw(s) * PI / 180)) > .7; // (a mover goes along a world axis)
  k.add({ t: 'mover', p: k.p(s, u, y), s: [w, .5, d], yaw: k.yaw(s), axis: east ? 'z' : 'x', amp, speed, phase, tex: 'solid', color: '#ffffff', vertices: v.map(r3), indices: ix, colors: col.map(r3), grindTopTriangles: 0, nm: 'banana float' });
}

/** A stepping stone with a body. (The kit's is only solid on top: a swimmer went straight through the rest of it. Here he gets hold of it on every side.) */
export function block(k, s, u, y, { w = 4.4, ...more } = {}) {
  stone(k, s, u, y, { w, ...more }); lathe(k, s, u, 0, [[w / 2 - .04, -3.2], [w / 2 - .04, y - .05]], { solid: true, solidSides: true, doubleSided: true, invisible: true, castShadow: false, edgeGrinding: false, nm: 'stone (solid)' });
}

/** White water that comes over the rim of a cliff: it runs `back` metres across the top, bends over the edge at `u` and falls into the lagoon. */
function overfall(k, s, u, y0, y1, w, { back = 7 } = {}) {
  const side = Math.sign(u), path = [[back, .5], [.6, .35], [-.5, -.3], [-1.3, -2.4], [-1.9, -7], [-2.3, (y0 - y1) * .55], [-2.8, y0 - y1]], m = 7, own = k.seed++;
  sheet(k, path.map(([out, h], j) => Array.from({ length: m + 1 }, (_, i) => k.p(s + (i / m - .5) * w * (.72 + .09 * j) + (j > 2 ? (rand(own, i) - .5) * .5 : 0), u + side * (out - (rand(own, i, 1) - .5) * .7), y1 + h))), { color: '#e9f8fb', emissive: '#7f9da6', opacity: .93, flat: true, castShadow: false, nm: 'waterfall' });
}

export default { id: 'dive', name: 'The High Dive', spine: [[18, 0], [34, 0], [12, 0], [10, 0, 'The red gate']], parts(k, a, b) {
  const y = 24.8, half = curve([[a + 4, 24], [a + 20, 26], [a + 46, 25], [a + 62, 17], [b, 11]]), hole = a + 25, R = 7.4, cove = a + 39;
  const shore = curve([[a + 4, 24.4], [a + 20, 25.6], [a + 46, 24.6], [a + 62, 16], [b - 4, 9], [b + 3, 6.8]]), left = s => shore(s) + 6 * smooth(1.7 - abs(s - cove) / 4);

  // the cliff he comes over, and the board he goes off
  rocks(k, 'custardgorgecliff', [[a - 2, 0, -5, 44, 29, 17, 0, RED.color2], [a - 6, -21, -5, 30, 44, 20, 20, RED.color], [a + 9, 25, -5, 25, 34, 17, 6, RED.color]]); sheet(k, [-5, 21.6].map(h => [-21, 21].map(u => k.p(a - 1, u, h))), { color: '#6b3f2d', flat: true, doubleSided: true, solid: false, castShadow: false, edgeGrinding: false, nm: 'rock behind the cracks' });
  slab(k, a - 9, a + 6.6, -8, 11, 24.2, { color: RED.color, side: RED.color2, deep: 3, rag: 1, note: false, nm: 'cliff top' });
  k.net(a - 9, 0, 24.1, 6.4, 5.2); // (under the red flags: whoever jumps too short hangs in the net and climbs up)
  W(k, a - 1, a + 9, y, { posts: false, w: 5 });
  k.bounce(a + 12.3, 0, y - 1, { w: 2.6, d: 6, up: 8, color: C.yellow, nm: 'springboard' });
  k.beams([-1, 1].flatMap(q => [[k.p(a + 5, q * .9, y - 1.55), k.p(a + 14.4, q * .9, y - 1.36), .16], [k.p(a + 6, q * .9, y - 4.4), k.p(a + 11, q * .9, y - 1.6), .16]]), { nm: 'springboard brackets' });
  k.beams([-1, 1].map(q => [k.p(a + 8.6, q * 2.7, y - .8), k.p(a + 8.6, q * 2.9, y + 4.6), .19]), { nm: 'flag poles' }); bunting(k, [a + 8.6, -2.9, y + 4.4], [a + 8.6, 2.9, y + 4.4], { n: 7, sag: .7 });
  lookDown(k, a + 5, a + 41, y - 6);

  // a red crater, a blue hole in the middle of its lagoon, sand all round and a beach before the gate
  // (on the right the sea has broken in: between the two halves of the wall stand only low rocks, and he sees the open sea over them)
  for (const side of [-1, 1]) { const o = { side, u: half, h: side < 0 ? [[a + 8, 40], [a + 30, 33], [b, 36]] : [[a + 8, 38], [a + 34, 33], [b, 36]], base: -5, green: .8, ...RED }; if (side > 0) { wall(k, a + 10, a + 31, o); wall(k, a + 71, b + 3, o); } else { wall(k, a + 10, cove - 12, o); wall(k, cove + 12, b + 3, o); } }
  const deep = (s, u) => 1 - smooth((hypot(s - hole, u) - R + 1.4) / 2.4), edge = (s, u) => u < 0 ? left(s) : shore(s), dry = (s, u) => u < 0 ? mix(3.6, 6.4, smooth((s - cove) / 7)) : 3.6, beach = curve([[a + 52, -3.3], [a + 65, .5], [a + 69, 2.5], [b - .8, 4.75], [b + 1.8, 4.74], [b + 4, 4.4]]); // (it climbs beside the boards: whoever comes by the sand gets to the lip as well)
  skin(k, a - 2, b + 4, s => -left(s) - 4 - 14 * smooth((s - cove - 9) / 6), s => shore(s) + 4, (s, u) => max(mix(-3.3, .85, smooth((abs(u) - edge(s, u) + dry(s, u) + 3.6) / 5.4)), beach(s) + .06 * sin(s * .8 + u) * (s < b - 4 ? 1 : 0)) - 3.4 * max(deep(s, u), smooth((a + 15 - s) / 9) * smooth((21 - abs(u)) / 5)) + .1 * sin(s + u) * (s < a + 60), {
    color: '#dcfbe6', cuts: 30, step: 2.2, nm: 'lagoon floor', emissive: '#2f6f6a', tint: (s, u, h) => [['#0f4f86', smooth((-3.6 - h) / 2.6)], [COLOR.sand, smooth((h - SEA + .5) / .6)]] });
  // the unseen edge, one wall on each side: along the cliff top, out along the foot of the cliff, round the lagoon to the gate; and one across under the cliff (nobody swims in under it: there is nothing behind)
  const edgeWall = (list, y, h) => { const P = list.map(([s, u]) => k.p(s, u, 0)), o = P[0]; k.add({ t: 'coastwall', p: [o[0], y, o[2]], w: .6, rise: h, nm: 'edge of the course', pts: P.map(q => [r3(q[0] - o[0]), r3(q[2] - o[2])]) }); };
  for (const [side, top, out] of [[-1, 7, left], [1, 10, shore]]) edgeWall([[a - 9, top], [a - 1, top], [a + 6.9, top], ...Array.from({ length: 20 }, (_, i) => { const s = mix(a + 6.9, b + 9, i / 19); return [s, out(s) - .4]; })].map(([s, u]) => [s, side * u]), -4, 45);
  edgeWall([[a + 5.4, -7.4], [a + 5.4, 0], [a + 5.4, 10.4]], -7.5, 28.5);
  k.swim(a - 2, b - 6, s => -left(s), shore);
  ring(k, hole, 0, 2 * R, 2 * R, { wide: .7 }); ring(k, hole, 0, 5, 5, { wide: .5 });
  corals(k, a + 32, a + 54, -14, 20, -3.1, 7);

  // the way through the water
  bananas(k, a + 36.6, -1.6, .35); bananas(k, a + 43.7, 1.6, .35);
  block(k, a + 50.8, -.6, .9); block(k, a + 57.6, .8, 1.5);
  const rise = [[a + 62.6, 2], [a + 64.4, 2], [b - .8, 4.77], [b + 4.9, 4.77]], up = line(rise); skirts(k, [W(k, a + 62.6, b + 4.9, rise, { base: -3, w: 7 })]); k.checkpoint(a + 66, -2.4, up(a + 66), 'The Blue Hole'); k.crates(a + 71, 1.6, up(a + 71), 2); k.crate(a + 72.4, 1.6, up(a + 72.4)); // (more than a metre from the edge: nearer to it they threw him off the boards)
  for (const [s, v] of [[a + 14, y - .5], [a + 19, y], [a + 23, 12], [a + 26, .4], [a + 36, .4], [a + 44, .4], [a + 51, .9], [a + 57.6, 1.5], [a + 64.6, 2], [b, up(b)]]) k.y(s, v);

  // the second way: the island on the left, gold behind the white water, and the beach under the cliff
  k.islet(a + 34, -15, 1, 12, 11, { palm: 0 }); leanpalm(k, a + 30.6, -17.6, .6, { du: -2, ds: -5, h: 11, r: .75, crown: 1.9, nuts: true }); k.crates(a + 33.4, -13.6, .84, 2, 2); k.crate(a + 36, -14.6, .82);
  k.model('treehousecavearch', cove, -left(cove) - .5, -.6, [17, 11, 7], { turn: 90, color: RED.color2, nm: 'niche' }); k.model('sunnycliff', cove, -left(cove) - 7, -5, [24, 38, 9], { turn: 90, color: '#7d4c38', nm: 'cliff' });
  k.model('sunnycliff', cove, -left(cove) - 1, 8.6, [23, 24, 10], { turn: 84, color: RED.color, nm: 'cliff' }); k.model('custardgorgecliff', cove + 6, -left(cove) - 17, -5, [76, 37, 22], { turn: 84, color: RED.color2, nm: 'cliff' });
  k.model('crowntreasurehoard', cove, -left(cove) + 2.2, .7, [4.6, 3.3, 3.6], { turn: 90, color: C.yellow, nm: 'gold behind the water' }); overfall(k, cove, -left(cove) + 4.4, -.4, 32, 9); ring(k, cove, -left(cove) + 7.4, 4, 11, { wide: 1.5 });
  k.enemy('grunt', a + 53, -left(a + 53) + 3.2, .85, { range: 1.6 });
  // the island on the right only holds the picture
  k.islet(a + 47, 17, .5, 9, 8, { palm: 1.3 });
  // the red gate, with bare roots over it
  mouth(k, b + 2, 3.2, { left: 40, right: 34, h: 36, gap: 15, clear: 11.5, lintel: 22, green: 0, ...RED });
  rocks(k, 'sunnycliff', [[b + 24, 12, 17, 62, 18.6, 9, 0, RED.color2]]); // (behind the rim: no daylight between the stones over the gate, none of them seems to float)
  poles(k, [[-8.4, -7.2, 18.6, 3, 1, .34], [-5, -4.4, 19.4, 10, .6, .12], [-1.4, -2.2, 20, 13.2, .44, .1], [1.8, 1, 20, 12.6, .5, .1], [4.6, 5.4, 19.6, 9.2, .64, .12], [9, 7.6, 18.8, 2.8, 1.1, .36]].map(([u0, u1, y0, y1, r, r1], n) => [Array.from({ length: 12 }, (_, i) => { const q = i / 11, d = smooth(q * 3.4); return [b + 2.4 - 6.4 * d - .5 * sin(q * 5 + n), mix(u0, u1, q) + (.55 - .3 * q) * sin(q * 7 + n * 2), mix(y0, y1, max(0, q - .16) / .84) + 1.1 * sin(PI * smooth(q * 3))]; }), r, r1]), { nm: 'bare roots' });
}, route(k, a, b) {
  for (const [q, h] of [[12, 28], [13.6, 30.4], [17, 34.4], [17.4, 36.4]]) k.fruit(a + q, 0, h - .9); // (the upper two are for whoever holds Jump on the board)
  for (const [q, h] of [[20.3, 22], [21.9, 14], [23.5, 6]]) for (let i = 0; i < 6; i++) { const t = i / 6 * 2 * PI; k.fruit(a + q + cos(t) * 1.4, sin(t) * 1.4, h - .9); }
  k.do({ do: 'dive', s: a + 8.5 }); k.do({ do: 'out', s: a + 36.6, u: -1.6, y: .35 });
  k.do({ do: 'raft', nm: 'banana float', from: 'banana float', s: a + 36.6, u0: -1.6, to: a + 43.7, u: 1.6 });
  k.do({ do: 'off', from: 'banana float', s: a + 43.7, u: 1.6, to: a + 50.8, u1: -.6, y: .9 });
  k.hop(a + 52.8, a + 57.4, 1.5, { u: -.6, u1: .8 }); k.hop(a + 59.6, a + 64.2, 2, { u: .8, u1: 0 }); k.run(a + 75);
  // to the left: crates, gold, a crab, and back at the gate
  for (const [s, u] of [[27, -5], [29, -8], [31, -10.6]]) k.fruit(a + s, u, SEA - .5); for (const [s, u] of [[39, -28], [40.4, -26.6], [44, -25], [47, -21.6], [50, -20.6], [56, -17.4], [59, -14.6], [62, -12], [65, -9.6], [68, -7.6]]) k.fruit(a + s, u, .9);
  k.side('gold behind the water', [a + 26, -3, SEA], [[31.4, -10.6], [33.2, -13.2], [35.6, -14.8], [39, -21], [39, -26.4], [44, -24.6], [48.4, -21.4], [52, -19.4], [56, -17.2], [60, -13.6], [65, -9.4], [70, -6], [74.6, -4.8]].map(([s, u]) => ({ do: 'swim', s: a + s, u })).concat({ do: 'run', s: a + 79, u: 0 }));
} };
