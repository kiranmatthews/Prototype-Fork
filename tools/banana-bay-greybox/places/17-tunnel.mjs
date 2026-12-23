// on the board: bend, trunk on the right · boiling pot, the sea on the right · bend, trunk on the left · boiling pot, the sea · bend, trunk on the right · out by the green door
import { COLOR, SEA, line, mix, rand, smooth, r3 } from '../coast.mjs';
import { C, rocks, stream, fall, lathe, sin, cos, PI, abs, ceil, max, min, hypot } from '../sea.mjs';
import { sheet } from '../shapes.mjs';
const RED = { color: '#cf8a63', color2: '#aa6a4c' }, OPEN = ['#bcd08c', '#8fb077'], rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

/** The rock of the cave in one skin from lip to lip: roofed, but open to the sky round every pot, where the walls stand back for the falls. `tone(s)` = its two colours there. */
function vault(k, s0, s1, floor, pots, tone, { before = 8, after = 8, open = 0 } = {}) {
  // half a cross-section from the gully's lip up, [metres out, metres above the floor]: in the cave, under the open sky, beside a pot, and the rock round the two gates
  const CAVE = [[5.92, 2.9], [5.9, 4.5], [5.9, 6.35], [7.7, 7.2], [9, 9.2], [8.2, 12], [5, 14.2], [0, 15.2]], SKY = [[5.92, 2.9], [5.9, 4.5], [5.9, 6.35], [8.4, 6.9], [11.6, 7.4], [12.8, 12], [13.4, 18], [15, 26]];
  const BACK = [[12.4, -5], [12.2, 1], [12, 5], [12.2, 7], [12.5, 9], [12.9, 13], [13.4, 18], [15, 26]], GATE = [[13, -4], [13.4, 1], [14, 5], [15, 8], [16, 12], [15, 18], [10, 23], [0, 24]];
  const own = k.seed++, o = k.p((s0 + s1) / 2, 0, 0), v = [], ix = [], col = [], marks = [s0, ...pots.flatMap(([p, q]) => [p - before, p - before + .1, p, p + .1, q - .1, q, q + after - .1, q + after]), s1], rows = [s0 - .1];
  for (let i = 0; i + 1 < marks.length; i++) { const n = max(1, ceil((marks[i + 1] - marks[i]) / 2.7)); for (let j = 0; j < n; j++) rows.push(mix(marks[i], marks[i + 1], j / n)); } rows.push(s1, s1 + .1);
  const shape = s => { if (s < s0 || s > s1) return GATE; for (const [p, q] of pots) { if (s > p + .05 && s < q - .05) return BACK; if (s > p - before + .05 && s < q + after - .05) return SKY; } return CAVE; };
  for (const side of [-1, 1]) {
    const I = rows.map((s, i) => { const P = shape(s), near = min(...pots.map(([p, q]) => min(abs(s - p + before), abs(s - q - after)))), low = P === CAVE ? 1 - .2 * smooth(1 - near / 12) : 1, [A, B] = (P === SKY || P === BACK ? OPEN : tone(s)).map(rgb); return P.map(([u, h], j) => {
      const q = z => rand(own, side, i, j, z) - .5, wild = P === BACK || P === GATE ? (j ? .8 : 0) : j > 2 ? 1.3 : 0, x = u + q(1) * wild - (wild ? 0 : .1 * (q(1) + .5)) - (P === CAVE && j === 2 ? .45 * (1 + sin(s / 2.3 + side * 1.4 + 1.7 * sin(s / 7.1))) : 0), y = floor(s) + (j > 2 ? h * low : h) + q(2) * wild * .8, w = k.p(s + (j > 2 && (P === CAVE || P === SKY) ? q(3) * 1.4 : 0), side * (j === 7 && (P === CAVE || P === GATE) ? 0 : x), y);
      v.push(r3(w[0] - o[0]), r3(w[1]), r3(w[2] - o[2])); const dark = P === CAVE ? .4 * smooth((h - 5) / 9) : 0; col.push(...A.map((c, z) => r3(mix(mix(c, B[z], q(4) + .5), c * .25, dark + (j === 0 ? .25 : 0))))); return v.length / 3 - 1; }); });
    // (`open`: on this side there is no rock from pot to cave: light, and the sea)
    const gone = i => side === open && pots.some(([p, q]) => rows[i] > p - before + .05 && rows[i + 1] < q + after - .05);
    // (where it begins again, the wall is as thick as rock: a broken face from the gully out to the water)
    if (side === open) for (const [, q] of pots) {
      const i = rows.findIndex(s => s > q + after - .15), [A, B] = tone(q + after + 1).map(rgb), T = I[i].slice(2, 6).map(p => [v[p * 3], v[p * 3 + 1], v[p * 3 + 2]]), rnd = (r, c, z) => rand(own, 77, i, r * 5 + c, z) - .5;
      const G = [[-4.5, [6.1, 8.8, 11.9, 14.4], 1.4], [.6, [6.08, 8.9, 11.6, 13.9], .9], [2.9, [6.02, 8.6, 11.5, 13.5], .5]].map(([h, us, out], r) => us.map((u, c) => { const w = k.p(rows[i] - (c ? out * (.6 + rnd(r, c, 1)) : 0) + (c === 3 ? 1.5 : 0), side * u, floor(rows[i]) + h + (c ? rnd(r, c, 2) * 1.2 : 0)); return [w[0] - o[0], w[1], w[2] - o[2]]; })).concat([T]);
      const at = G.map((R, r) => R.map((w, c) => { v.push(...w.map(r3)); col.push(...A.map((x, z) => r3(mix(x, B[z], rnd(r, c, 3) + .5) * .9))); return v.length / 3 - 1; }));
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const [x, y, z, w] = [at[r][c], at[r][c + 1], at[r + 1][c], at[r + 1][c + 1]]; ix.push(...(side > 0 ? [x, y, z, y, w, z] : [x, z, y, y, z, w])); }
    }
    for (let i = 0; i + 1 < I.length; i++) for (let j = 0; j < 7 && !gone(i); j++) { const [a, b, c, d] = [I[i][j], I[i][j + 1], I[i + 1][j], I[i + 1][j + 1]]; ix.push(...(side > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); }
  }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: col, tex: 'solid', color: '#ffffff', flatShading: true, solid: false, edgeGrinding: false, nm: 'cave' });
}
/** The rock under the gully where it is cut off: everything below its round. `face` -1 looks at whoever comes, 1 looks after him. `solid`: nobody gets out of the boiling water in under the gully (what stops him lies lower than the edge and behind it: no wheel ever touches it, and whoever steps off the edge is pushed out, not in). */
function sill(k, s, y, face, color, solid = false) {
  const half = Array.from({ length: 7 }, (_, i) => { const e = i / 6 * PI / 2; return [3 + 3 * sin(e), 3 - 3 * cos(e)]; }), P = [[-13.2, 3], [-9, 3], ...half.map(([u, h]) => [-u, h]).reverse(), ...half, [7, 3], [7.6, 1.4]], up = (d, at = s) => P.map(([u, h]) => k.p(at, u, y + h - d)), low = at => P.map(([u]) => k.p(at, u, -4));
  sheet(k, face < 0 ? [low(s), up(0)] : [up(0), low(s)], { color, flat: true, solid: false, nm: 'sill of rock' });
  if (solid) sheet(k, [low(s - face * .34), up(.4, s - face * .34)], { solid: true, solidSides: true, doubleSided: true, invisible: true, castShadow: false, edgeGrinding: false, nm: 'sill of rock (solid)' });
}
/** Points of rock from one place to another, each [from, to, thickness]: stalactites, crystals. */
function shards(k, list, more) {
  const o = list[0][0], v = [], ix = [];
  for (const [a, b, r] of list) {
    const d = b.map((q, i) => q - a[i]), len = hypot(...d), f = d.map(q => q / len), up = abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0], c = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], l = hypot(...c), R = c.map(q => q / l), T = [R[1] * f[2] - R[2] * f[1], R[2] * f[0] - R[0] * f[2], R[0] * f[1] - R[1] * f[0]], m = v.length / 3, n = 5;
    for (const [t, q] of [[0, 1], [.62, .74], [1, 0]]) for (let i = 0; i < (q ? n : 1); i++) { const e = i / n * 2 * PI; v.push(...a.map((x, z) => r3(x - o[z] + d[z] * t + (R[z] * cos(e) + T[z] * sin(e)) * r * q))); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(m + i, m + j, m + n + i, m + j, m + n + j, m + n + i, m + n + i, m + n + j, m + 2 * n); }
  }
  return k.add({ t: 'mesh', p: o.map(r3), vertices: v, indices: ix, tex: 'solid', flatShading: true, doubleSided: true, solid: false, castShadow: false, edgeGrinding: false, ...more });
}
/** A spout that breathes: it shoots up beside his way and sinks back. (What moves may not glow in this game; its normals all point upwards instead, so that it stays white on every side.) */
function geyser(k, s, u, y, { r = 1.1, amp = 3.2, speed = 1.5, phase = 0 } = {}) {
  const own = k.seed++, n = 9, v = [], ix = [], up = [], col = [], white = rgb('#ffffff'), blue = rgb('#a9dfe4'), prof = [[1.2, -15], [.85, -6], [.75, -2.6], [1, -1], [1.7, -.2], [1.95, .7], [1.2, 1.6], [.2, 2]];
  prof.forEach(([q, h], j) => { for (let i = 0; i < n; i++) { const e = i / n * 2 * PI, w = q * r * (1 + (rand(own, i, j) - .5) * .5); v.push(r3(cos(e) * w), r3(h + (j > 2 && j < 7 ? (rand(own, i, j, 1) - .5) * .9 : 0)), r3(sin(e) * w)); up.push(0, 1, 0); col.push(...white.map((c, z) => r3(mix(blue[z], c, smooth((h + 5) / 5) * .7 + rand(own, i, j, 2) * .3)))); } });
  for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
  k.add({ t: 'mover', p: k.p(s, u, y), s: [2, 2, 2], axis: 'y', amp, speed, phase, tex: 'solid', color: '#ffffff', vertices: v, indices: ix, normals: up, colors: col, grindTopTriangles: 0, nm: 'spout' });
}
/** A pot between two pieces of the gully where the sea boils up: it throws whoever falls into it up and on. `y`: the floor of the gully behind it, a metre and a half lower than the brink before it (a board sticks to whatever lies less than 1.4 m under the edge it leaves). */
function pot(k, s0, s1, y, { up = 5 } = {}) {
  const own = k.seed++, s = (s0 + s1) / 2; k.bounce(s, 0, y - .05, { w: 12.4, d: s1 - s0 + .75, up, color: C.foam, nm: 'boiling water' });
  sheet(k, [-.02, .22, .45, .7, .97, 1].map((t, i) => Array.from({ length: 21 }, (_, j) => { const u = mix(-12.3, 12.3, j / 20) * (i === 5 ? .36 : 1); return k.p(mix(s0, s1, t) + (i === 5 ? 1.2 + rand(own, j) * 1.3 : 0), u, y + (i ? .14 : -.6) + (i === 5 ? 0 : (i ? 1.05 : .5) * smooth((abs(u) - 3.1) / 1.1) + rand(own, i, j) * .4)); })), { color: '#e4f8f6', emissive: '#5f8f90', flat: true, solid: false, castShadow: false, nm: 'foam of the pot' });
  fall(k, s, -12, y - .6, y + 25, 4.2); geyser(k, s, -8.6, y + 8, { phase: s }); // (the right side is free: there he sees the sea)
}

/** A trunk across one half of the gully, from the wall to a metre beyond the middle: he carves round its end or hops over it. It lies slanting, so that whoever runs into it slides along it into the open half and loses nothing but speed (steeper than 40 degrees it would throw him). What stops him is one unbroken unseen wall inside it, a hand lower than its back: a short hop is enough. */
function trunk(k, s, side, F, { slant = 11, over = 1, r = .4, h = .55 } = {}) {
  const at = q => [mix(s - slant / 2, s + slant / 2, q), mix(side * 5.2, -side * over, q)], n = 14, m = 8, o = k.p(...at(.5), 0), v = [], ix = [], col = [], P = Array.from({ length: n + 1 }, (_, i) => { const [S, U] = at(i / n); return k.p(S, U, F(S) + r - .02); });
  for (let i = 0; i < n; i++) {
    const [a, b] = [P[i], P[i + 1]], l = hypot(b[0] - a[0], b[2] - a[2]), x = [(a[2] - b[2]) / l, (b[0] - a[0]) / l], c = rgb(i % 4 === 2 ? '#fff3da' : i % 2 ? '#7a4f35' : '#8a5c3e'), g = v.length / 3;
    for (const p of [a, b]) for (let j = 0; j < m; j++) { const e = (j + .5) / m * 2 * PI; v.push(r3(p[0] - o[0] + x[0] * cos(e) * r), r3(p[1] + sin(e) * r), r3(p[2] - o[2] + x[1] * cos(e) * r)); col.push(...c.map(r3)); }
    for (let j = 0; j < m; j++) { const e = g + j, f = g + (j + 1) % m; ix.push(e, e + m, f, f, e + m, f + m); } if (i === 0 || i === n - 1) for (let j = 1; j + 1 < m; j++) ix.push(...(i ? [g + m, g + m + j + 1, g + m + j] : [g, g + j, g + j + 1]));
  }
  k.add({ t: 'mesh', p: [r3(o[0]), 0, r3(o[2])], vertices: v, indices: ix, colors: col, tex: 'solid', color: '#ffffff', flatShading: true, doubleSided: true, solid: false, edgeGrinding: false, nm: 'trunk across the gully' });
  const Q = [0, .25, .5, .75, 1].map(q => k.p(...at(q), 0)), low = min(F(s - slant / 2), F(s + slant / 2)) - .3; k.add({ t: 'coastwall', p: [Q[0][0], r3(low), Q[0][2]], w: .7, rise: r3(F(s) + h - low), nm: 'trunk (solid)', pts: Q.map(q => [r3(q[0] - Q[0][0]), r3(q[2] - Q[0][2])]) });
}

/** The way through: the gully's floor at some metres from the start, the two pots, and the line that swings from side to side (straight at the pots): the water runs along it and the fruit lies on it. */
const LIP = 4.8, RISE = 2.6, FLOOR = [[8.75, LIP - RISE], [30, 2.3], [44, 2.45], [47, 3.05], [51.6, 1.55], [72, 1.2], [90, 1.25], [93, 2], [98.2, .5], [116, .4], [131, .5], [146.4, 2.2]], POTS = [[47, 51.6], [93, 98.2]], WINDOW = [40, 58, 86, 104];
/** The trunks the tide has left in the gully, [metres on, side of the wall it leans on]: always across the half where no fruit lies. */
const TRUNKS = [[38, 1], [82, -1], [126, 1]];
const way = a => ({ F: line(FLOOR.map(([s, y]) => [a + s, y])), U: s => (s > a + POTS[0][1] && s < a + POTS[1][0] ? -1.9 : 1.9) * sin((s - a - 49) / 7) * min(1, ...POTS.map(([p, q]) => smooth((max(a + p - s, s - a - q) - 5) / 9))) });

export default { id: 'tunnel', name: 'The Tide Tunnel', spine: [[12, 0], [28, -42], [18, 0], [28, -48], [18, 0], [24, 42], [10, 0], [10, 0, 'The green door']], parts(k, a, b) {
  const { F, U } = way(a), [P1, P2] = POTS.map(q => q.map(s => a + s)), pieces = [[a + FLOOR[0][0], P1[0]], [P1[1], P2[0]], [P2[1], b - 1.6]];
  const tone = s => s < P1[1] - .1 ? ['#6b9c8b', '#4a776b'] : s < P2[1] - .1 ? ['#5f8db2', '#4a6d96'] : ['#86a97a', '#5b8260'];
  for (const [p, q] of pieces) {
    // (beside the pots, where the way is straight, its walls are only half as high: over the right one he sees the sea. The pieces overlap a little, else a slit shows between them. No deck beside the rim: he would climb out onto it and fall behind the gully)
    const cuts = [p, ...WINDOW.map(d => a + d).filter(s => s > p && s < q), q]; cuts.slice(1).forEach((e, i) => { const s = cuts[i], z = e < q ? e + .3 : e; k.halfpipe(s, z, [[s, F(s)], ...FLOOR.map(([d, y]) => [a + d, y]).filter(([d]) => d > s + .1 && d < z - .1), [z, F(z)]], { step: 3, deck: 0, ...(e - s < 8 ? { lipRise: 0 } : {}), nm: 'gully' }); });
    k.ground(p + 1.2, q - 1.2, -7.6, 7.6, s => F(s) - .3, { sand: false, cuts: 2, step: 2, color: '#3f6a63', nm: 'bed of the gully' });
    sill(k, p - .04, F(p), -1, p < a + 10 ? tone(p)[1] : OPEN[1], p > a + 10); sill(k, q + .04, F(q), 1, q > b - 2 ? tone(q)[1] : OPEN[1], q < b - 2);
  }
  for (const [s, y] of FLOOR) k.y(a + s, y);
  for (const side of [-1, 1]) { k.fence(a + 9, b - 2.6, side, { u: [[a + 9, 6.4], ...[P1, P2].flatMap(([p, q]) => [[p - 7, 6.4], [p - .8, 4.8], [q + .6, 4.8], [q + 6, 6.4]]), [b - 2.6, 6.4]], y: -1, h: 38 }); k.fence(b - 2.6, b + 34, side, { u: [[b - 2.6, 6.4], [b + 22, 12]], y: 0, h: 18 }); }
  vault(k, a + 8.7, b - 1.7, F, [P1, P2], tone, { before: 7, after: 6, open: 1 });
  rocks(k, 'custardshoreboulder', [[a + 60.6, 12.4, -3, 7.4, 11, 7, 40, '#5580a6'], [a + 107.2, 12.4, -4, 7.4, 10.6, 7, 160, '#6f9468']]); // (they are the ends of the next cave's wall: without them it looks as thin as paper)
  pot(k, ...P1, F(P1[1])); pot(k, ...P2, F(P2[1]));
  // what boils over runs down the next piece to a puddle where the floor is lowest
  for (const [p, q] of pieces.slice(1)) {
    const low = a + (q > b - 3 ? 115 : 78), wide = s => s > low ? 2.7 * max(0, 1 - ((s - low) / 6) ** 2) ** .5 : 1.1 + 1.6 * max(smooth((p + 4 - s) / 3), smooth((s - low + 7) / 7)), end = low + 5.6; stream(k, p + .8, end, F, { l: s => U(s) - wide(s), r: s => U(s) + wide(s), color: '#74d9dd', nm: 'water running over' });
    lathe(k, end - .1, U(end), F(end), [[.02, .13], [.9, .12], [1.35, .06], [1.5, -.05]], { n: 11, wob: .35, nm: 'foam' }); // (it seeps away under a patch of foam)
  }
  for (const [s, side] of TRUNKS) trunk(k, a + s, side, F);

  // the red gate: the boards end at a lip across his way. On foot he is put on his board here and looks down the gully until he presses on; a rider drops straight in.
  // (the game knows such a lip only along the axes of the world: it lies 14 degrees askew to his way, and the boards reach under it on one side)
  k.add({ t: 'vertramp', vkind: 'half', sideOn: true, p: k.p(a + 9, -.4, LIP - RISE), yaw: Math.round(k.yaw(a + 9, 90) / 90) * 90, len: 8, w: 1, rise: RISE, wallRise: [0, RISE], wallDeck: [0, 2], arc: 90, tex: 'solid', color: COLOR.pipe, nm: 'the lip' });
  k.beams([[k.p(a + 5.1, -3.2, LIP), k.p(a + 7.05, 4.5, LIP), .13]], { color: '#efe0bd', nm: 'edge of the lip' });
  { // (its last boards turn with it, one after another: so nothing is askew any more)
    const own = 1705, o = k.p(a + 5, 0, 0), v = [], ix = [], n = 5; for (let i = 0; i < n; i++) {
      const [t, e] = [i / n, (i + .9) / n], L = q => a + mix(3.75, 5, q), R = q => a + mix(3.75, 6.95, q), l = -3.45 + (rand(own, i) - .5) * .5, r = 3.9 + (rand(own, i, 1) - .5) * .7, m = v.length / 3;
      for (const h of [LIP + .06, LIP - .14]) for (const [s, u] of [[L(t), l], [R(t), r], [R(e), r], [L(e), l]]) { const w = k.p(s, u, h); v.push(r3(w[0] - o[0]), r3(h), r3(w[2] - o[2])); }
      ix.push(...[0, 1, 2, 0, 2, 3, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4].map(q => q + m));
    }
    k.add({ t: 'mesh', p: [r3(o[0]), 0, r3(o[2])], vertices: v, indices: ix, tex: 'solid', color: COLOR.board ?? '#c08a54', flatShading: true, doubleSided: true, solid: false, edgeGrinding: false, nm: 'the last boards' });
  }
  k.y(a + 5, LIP); k.y(a + 5.9, LIP);
  k.ground(a + 2.5, a + 5.4, -13, 13, 4.75, { sand: false, cuts: 4, step: 2.4, color: '#8a5e48', nm: 'floor of the gate' }); for (const side of [-1, 1]) k.fence(a - 1, a + 9.7, side, { u: [[a - 1, 7], [a + 2.2, 4.1], [a + 6.6, 4.1], [a + 9.7, 4.6]], y: 1, h: 15 });
  rocks(k, 'custardshoreboulder', [[a + 8, -7.6, 1.6, 6.4, 5.4, 5, 20, RED.color2], [a + 7.6, 7.8, 1.6, 6.8, 6.6, 5, 140, RED.color2]]);

  // first the green cave with its yellow sponges, then the blue one with its crystals, then moss and leaves
  const ledge = (s, side, h = 6.7) => [s, side * 7.1, F(s) + h];
  for (const [s, side, z] of [[15, -1, 2], [19.5, 1, 1.5], [24, -1, 1.6], [29, 1, 2.1], [34, -1, 2.2], [37, 1, 1.5]]) k.model('hollowglowfungus', ...ledge(a + s, side, 6.3), [2.1 * z, 2.1 * z, 1.7 * z], { turn: s * 40, color: '#ffd85c', nm: 'glowing sponge' });
  const own = k.seed++, q = (i, j) => rand(own, i, j) - .5;
  shards(k, [12, 16, 19, 23, 26, 31, 35, 63, 68, 72, 77, 81].map((s, i) => { const u = q(i, 1) * 9, h = F(a + s) + 15.4 - abs(u) * .35, l = 2.6 + (q(i, 2) + .5) * 2.6; return [k.p(a + s, u, h), k.p(a + s + q(i, 3), u + q(i, 4), h - l), .7 + (q(i, 5) + .5) * .6]; }), { color: '#3b5a58', nm: 'stalactites' });
  shards(k, [[62, 1], [66, -1], [71, 1], [75.5, -1], [80, 1], [84, -1]].flatMap(([s, side], i) => Array.from({ length: 5 }, (_, j) => { const l = 1.4 + (q(i, j) + .5) * 2.4, [e, u, y] = ledge(a + s + (j - 2) * .55, side); return [k.p(e, u + side * .3 * q(i, j + 9), y - .5), k.p(e + (j - 2) * .5, u - side * (.5 + q(i, j + 20)) * 1.1, y - .5 + l), .26 + l * .1]; })), { color: '#ff9ec4', emissive: '#7a2f55', nm: 'crystals' });
  for (const [s, side, z] of [[109, 1, 1.1], [114, -1, .9], [119, 1, .8], [126, -1, 1.1], [131, 1, 1], [139, -1, .9]]) k.model('mapbanana', ...ledge(a + s, side, 6.2), z, { turn: s * 70, color: COLOR.leaf, nm: 'broad leaves' });
  for (const [s, side, d] of [[106, -1, 4], [112, 1, 3.4], [122, 1, 4.4], [129, -1, 3.6], [136, 1, 4]]) k.model('bayvine', a + s, side * 5.9, F(a + s) + 7 - d, [3.6, d, 1.2], { turn: side * -90, color: COLOR.vine, nm: 'hanging vine' });
}, route(k, a, b) {
  const { F, U } = way(a);
  k.do({ do: 'slide', s: a + 0, to: a + 16, board: true, how: 'up' }); k.do({ do: 'ride', s: b + 1, line: [[20, 0], [31, -1.9], [43, -1.9], [48, 0], [70, 0], [76, 1.9], [88, 1.9], [93, 0], [112, 0], [119, -1.9], [132, -1.9], [140, 0], [152, 0]].map(([s, u]) => [a + s, u]), board: true });
  for (const [p, q] of [[14, 43], [57, 89], [104, 140]]) k.trail(a + p, a + q, F, { u: U, gap: 3.6 });
  for (const [p, q] of POTS) k.arc(a + p - 2, a + q + 3, F(a + p), F(a + q), { up: 3.4, n: 3 });
  for (const [s, side] of [[25, -1], [73, -1], [119, 1]]) for (let i = 0; i < 4; i++) k.fruit(a + s + (i - 1.5) * 3, side * (5.3 + .5 * sin((i + .5) / 4 * PI)), F(a + s) + 1.2 + 2.4 * sin((i + .5) / 4 * PI)); // high on the outer wall
  // (crates stand on the fruit's side and behind the trunks: whoever hops has something too)
  for (const [s, u, n, high] of [[24, -2.2, 2, 1], [43.2, 2.6, 1, 2], [65, -2, 2, 1], [89, -2.6, 2, 1], [109, 2, 2, 1], [133, 2.6, 1, 2], [138.5, -2.2, 2, 1]]) k.crates(a + s, u, F(a + s), n, high);
} };
