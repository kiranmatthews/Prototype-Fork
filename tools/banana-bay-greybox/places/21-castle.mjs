// The finale: rest on the sand · S S LONG on boards round the lagoon · rest · two parasols, over the front wall · S S from tower to tower, LONG down over the moat · crab, crates, over the drawbridge at full speed · through the gate.
// The high way: up on the red bucket and along the side wall to the keep. The low way: past the beach cabins, in through the breach the tide has made, and up out of the yard by a ladder or a bouncy crate.
// The last way round: over the sand pies onto the wall of the court, and along it past the drawbridge.
import { COLOR, SEA, curve, mix, smooth, r3 } from '../coast.mjs';
import { C, DEG, W, bucket, bunting, palms, wall, rocks, sin, cos, PI, abs, max } from '../sea.mjs';
import { tube } from '../shapes.mjs';
import { land, rows, under, lookDown } from './20-ride.mjs';
const WALL = '#e2c184', WET = '#bb9359', TRIM = '#f0d8a2', DOOR = '#8a5f3e', GOLD = '#dcb27c', GOLD2 = '#c4935f', CLOTHS = [C.red, C.white, C.yellow, C.white, C.teal, C.white];
// the boards round the lagoon: each rises a little to its brink, so that whoever still has the speed of the ride is carried across
const DECKS = [[[15, 1.42], [19, 1.6], [26.4, 2.5]], [[29.4, 2.2], [33.3, 2.25], [37.2, 2.6]], [[40.4, 2.2], [44.2, 2.3], [48.4, 2.7]], [[53.5, 2.4], [58, 2.6], [64.4, 2.6]]];
/** Pies of sand in the court: [s, u, radius, height, a paper flag]. */
const PIES = [[120.8, -7, 1.25, .95], [121.8, -9.9, 1.4, 1.8, C.yellow], [118.6, 9.3, 1.55, 2.2, C.red], [123, 7.1, 1.1, .95], [124, 9.8, 1.35, 1.75, C.teal]];
const rgb = h => [1, 3, 5].map(i => r3((parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2));
/** Several bodies in one part, each in its own colour: boxes, turned profiles, sheets. Places are [s, u, y]. */
function shape(k, s0, u0 = 0) {
  const o = k.p(s0, u0, 0), v = [], ix = [], cs = [], n = () => v.length / 3;
  const dot = ([s, u, y], c) => { const q = k.p(s, u, y); v.push(r3(q[0] - o[0]), q[1], r3(q[2] - o[2])); cs.push(...rgb(c)); return n() - 1; }, quad = (a, b, c, d) => ix.push(a, b, c, b, d, c);
  const M = {
    /** A box `w` across, `h` high and `d` along, its foot at y, turned `turn` degrees. */
    box(s, u, y, w, h, d, c, turn = 0) {
      const A = turn * DEG, e = n(); for (const q of [0, h]) for (const z of [-d / 2, d / 2]) for (const x of [-w / 2, w / 2]) dot([s + x * sin(A) + z * cos(A), u + x * cos(A) - z * sin(A), y + q], c);
      quad(e, e + 1, e + 4, e + 5); quad(e + 2, e + 6, e + 3, e + 7); quad(e + 1, e + 3, e + 5, e + 7); quad(e, e + 4, e + 2, e + 6); quad(e + 4, e + 5, e + 6, e + 7); return M;
    },
    /** A profile [[radius, height, colour], …] turned about the upright axis; a sharp change of colour takes two points at one height. */
    turn(s, u, y, prof, { sides = 14 } = {}) {
      const e = n(); for (const [r, h, c] of prof) for (let i = 0; i < sides; i++) { const A = (i + .5) / sides * 2 * PI; dot([s + sin(A) * r, u + cos(A) * r, y + h], c); }
      for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < sides; i++) { const a = e + j * sides, q = (i + 1) % sides; quad(a + i, a + q, a + sides + i, a + sides + q); } return M;
    },
    /** Rows of points in one colour, seen from both sides. */
    sheet(grid, c) { const e = n(), m = grid[0].length; for (const q of grid.flat()) dot(q, c); for (let j = 0; j + 1 < grid.length; j++) for (let i = 0; i + 1 < m; i++) { const a = e + j * m + i; quad(a, a + 1, a + m, a + m + 1); } return M; },
    /** Teeth in a row across the way at s, between |u| = `from` and `to`. */
    row(s, y, from, to, { l = -1, r = 1 } = {}) { for (let u = from + .7; u < to; u += 2.5) for (const q of [l, r]) if (q) M.box(s, q * u, y, 1.4, 1.1, .8, TRIM); return M; },
    /** A tower turned out of a bucket: broad foot, a rim, teeth, and if wanted a roof and a flag. */
    tower(s, u, y, r, h, { cone, flag, teeth = 8 } = {}) {
      M.turn(s, u, y, [[r * 1.1, 0, WET], [r * 1.1, h * .16, WET], [r * 1.08, h * .16, WALL], [r, h * .84, WALL], [r * 1.12, h * .86, TRIM], [r * 1.12, h, TRIM], [.01, h, TRIM]], { sides: 12 });
      for (let i = 0; i < teeth; i++) { const g = (i + .5) / teeth * 360; M.box(s + cos(g * DEG) * r * .96, u + sin(g * DEG) * r * .96, y + h, r * .46, r * .3, .6, TRIM, -g); }
      if (cone) M.turn(s, u, y + h, [[r * .84, 0, cone], [.05, r * 1.9, cone]], { sides: 10 }); if (flag) M.flag(s, u, y + h + (cone ? r * 1.8 : 0), flag); return M;
    },
    flag(s, u, y, c, up = 3, z = 1) { M.box(s, u, y, .2 * z, up, .2 * z, COLOR.post); return M.sheet([[[s, u, y + up], [s, u + 2.2 * z, y + up - .6 * z]], [[s, u, y + up - 1.4 * z], [s, u + 2.2 * z, y + up - .8 * z]]], c); },
    /** A long cloth hung before a wall, notched at its foot. */
    banner(s, u, y0, y1, w, c) { for (const i of [-1, 0, 1]) { const [p, q] = [i - .5, i + .5].map(v => v * w / 3), foot = v => y0 + 1.6 * (1 - abs(v) / w * 2); M.sheet([[[s, u + p, y1], [s, u + q, y1]], [[s, u + p, foot(p)], [s, u + q, foot(q)]]], i ? c : C.yellow); } return M; },
    /** What a child presses into the wet wall, as big as he is: a striped shell, a starfish. */
    shell(s, u, y, r, c) { const at = (g, q, out) => [s - out, u + sin(g * DEG) * q, y - r * .55 + cos(g * DEG) * q]; for (let i = 0; i < 7; i++) { const g = (i - 3) * 23; M.sheet([[at(g - 11.5, r * 1.1, .1), at(g, r * 1.2, .26), at(g + 11.5, r * 1.1, .1)], [0, 0, 0].map(() => at(0, 0, .16))], i % 2 ? C.white : c); } return M; },
    star(s, u, y, r, c) { const at = (g, q, out) => [s - out, u + sin(g * DEG) * q, y + cos(g * DEG) * q]; for (let i = 0; i < 5; i++) M.sheet([[at(i * 72 - 36, r * .42, .08), at(i * 72, r, .06), at(i * 72 + 36, r * .42, .08)], [0, 0, 0].map(() => at(0, 0, .34))], c); return M; },
    /** A round striped parasol on its pole, and a striped towel: `n` stripes from s0 to s1, side by side across the way. */
    shade(s, u, y, r, h, c) { M.box(s, u, y, .24, h + 1.5, .24, C.white); const at = (i, q, v) => [s + sin(i / 6 * PI) * q, u + cos(i / 6 * PI) * q, y + v]; for (let i = 0; i < 12; i++) M.sheet([[0, h + 1.4], [r, h], [r, h - .5]].map(([q, v]) => [at(i, q, v), at(i + 1, q, v)]), i % 2 ? C.white : c); return M; },
    towel(s0, s1, u, y, w, c, n = 5, lean = 0) { for (let i = 0; i < n; i++) M.sheet([s0, s1].map((s, j) => [i, i + 1].map(q => [s, u + (q / n - .5) * w + j * lean, y(s)])), i % 2 ? C.white : c); return M; },
    /** A striped beach cabin, its door turned `turn` degrees from facing him. */
    cabin(s, u, y, turn, c) {
      const A = turn * DEG, at = (x, z, h) => [s + x * sin(A) + z * cos(A), u + x * cos(A) - z * sin(A), y + h]; M.box(s, u, y, 3.4, 3, 3, C.white, turn);
      for (const x of [-1.36, 0, 1.36]) { const [p, q] = at(x, -1.5, 0); M.box(p, q, y, .68, 3, .12, c, turn); } for (const x of [-1.7, 1.7]) for (const z of [-1, .2]) { const [p, q] = at(x, z, 0); M.box(p, q, y, .12, 3, .6, c, turn); }
      const [p, q] = at(.68, -1.56, 0); M.box(p, q, y, .66, 2.1, .1, DOOR, turn); M.sheet([[at(-1.7, -1.5, 3), at(1.7, -1.5, 3)], [at(0, -1.5, 4.7), at(0, -1.5, 4.7)]], c); return M.sheet([[at(-2.05, -1.9, 2.75), at(0, -1.9, 4.8), at(2.05, -1.9, 2.75)], [at(-2.05, 1.7, 2.75), at(0, 1.7, 4.8), at(2.05, 1.7, 2.75)]], COLOR.hull);
    },
    add(more = {}) {
      const at = i => v.slice(i * 3, i * 3 + 3), big = ([a, b, c]) => { const [A, B, D] = [a, b, c].map(at), p = B.map((x, i) => x - A[i]), q = D.map((x, i) => x - A[i]); return Math.hypot(p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]) > .002; }; // (a sliver has no direction, and whoever touches it is lost)
      return k.add({ t: 'mesh', p: o, vertices: v, indices: Array.from({ length: ix.length / 3 }, (_, i) => ix.slice(i * 3, i * 3 + 3)).filter(big).flat(), colors: cs, tex: 'solid', color: '#ffffff', flatShading: true, doubleSided: true, solid: false, edgeGrinding: false, ...more });
    },
  };
  return M;
}
/** A giant parasol, square like the ones on a market stall; its flat head, from s0 to s1, throws him up. */
function parasol(k, s0, s1, y, c, up, w = 5.6) {
  const s = (s0 + s1) / 2, d = s1 - s0; k.bounce(s, 0, y, { w, d, up, color: c, nm: 'parasol' }); const M = shape(k, s), at = (q, t, out, h) => { const x = t * 2 - 1, U = w / 2 + out, D = d / 2 + out * .5, [a, b] = [[x * U, -D], [U, x * D], [-x * U, D], [-U, -x * D]][q]; return [s + b, a, y + h]; };
  for (let q = 0; q < 4; q++) for (let i = 0; i < 5; i++) M.sheet([[-.05, -.15], [1.7, -1.25], [1.7, -1.85]].map(([r, h]) => [at(q, i / 5, r, h), at(q, (i + 1) / 5, r, h)]), i % 2 ? C.white : c);
  return M.box(s, 0, -3, .5, y + 2.6, .5, C.white).add({ nm: 'parasol' });
}

export default { id: 'castle', name: 'The Sandcastle', spine: [[26, 10], [38, -40], [83, 0, 'The castle gate'], [18, -20]], parts(k, a, b) {
  const m = v => a + v, block = (s0, s1, u0, u1, y0, y1, color = WALL, nm = 'castle wall', more = {}) => k.add({ t: 'platform', p: k.p(m((s0 + s1) / 2), (u0 + u1) / 2, (y0 + y1) / 2), s: [u1 - u0, y1 - y0, s1 - s0].map(r3), yaw: k.yaw(m((s0 + s1) / 2)), tex: 'solid', color, edgeGrinding: false, nm, ...more });
  /** A round body he stands on and slides round. (A mesh with upright sides: a platform drawn with points is only a floor, and he walks into it.) */
  const round = (s, u, r, y0, y1, color = WALL, nm = 'tower', more = {}) => { const n = 14, ring = y => Array.from({ length: n }, (_, i) => { const A = (i + .5) / n * 2 * PI; return [r3(cos(A) * r), r3(y), r3(sin(A) * r)]; }), side = Array.from({ length: n }, (_, i) => { const q = (i + 1) % n; return [i, n + i, q, q, n + i, n + q]; }), top = Array.from({ length: n - 2 }, (_, i) => [n, n + i + 2, n + i + 1]); return k.add({ t: 'mesh', p: k.p(m(s), u, y0), vertices: [...ring(0), ...ring(y1 - y0)].flat(), indices: [...side, ...top].flat(), tex: 'solid', color, flatShading: true, solid: true, solidSides: true, edgeGrinding: false, nm, ...more }); }, core = (s, u, r, y0, y1) => round(s, u, r, y0, y1, WALL, 'tower (solid)', { invisible: true });
  // sand and lagoon in one skin: the beach the ride ends on, the lagoon the boards cross, the yard, the moats
  const shore = curve([[0, 18], [13, 15], [23, -4], [29, -10], [84, -10]]), inside = curve([[78, -2.5], [87, 1.5], [103, 1.5], [105.5, -2.6], [141.2, -2.6], [141.5, 1.5], [150, 2.3], [180, 2.6]]); // (the last moat is deep right up to the court: on a slope of sand whoever came on his board would roll back for ever)
  const Y = (s, u) => { s -= a; const beach = mix(1.4, -2.5, smooth((u - shore(s) + 4) / 9)) - 4.4 * (1 - smooth((s + 9 + 1.4 * sin(u * .4)) / 7)), castle = abs(u) < 15 ? inside(s) : u < 0 ? 1.4 : mix(-2.6, 2.4, smooth((s - 146) / 12) * (1 - smooth((u - 26) / 14))); return mix(beach, castle, smooth((s - 77) / 2)) - 5 * smooth((u - 44) / 14) + .07 * sin(s * .6 + u * .45); };
  const tint = (s, u, y) => [[COLOR.wetsand, .8 * smooth((.5 - y) / .5)], [WET, abs(u) < 12 && s > m(86) && s < m(107) ? .85 : 0], [C.pale, smooth((-.45 - y) / .6)], [COLOR.deep, smooth((-3.2 - y) / 3)]], U = [-46, -34, -24, -18, -15.2, -14.8, -12, -9, -6, -3, 1, 5, 9, 12, 14.8, 15.2, 20, 28, 40, 50, 60];
  land(k, rows(m(-10), m(77), 3), U, Y, { color: COLOR.sand, tint, nm: 'beach', beachSand: true }); land(k, rows(m(77), b + 34, 3), U, Y, { color: COLOR.sand, tint, nm: 'castle sand', beachSand: true });
  wall(k, m(-2), m(178), { u: [[m(-2), 20], [m(20), 21], [m(84), 23], [m(150), 24], [m(178), 22]], h: [[m(0), 22], [m(150), 32]], back: true, green: .7, color: GOLD, color2: GOLD2 });
  // everybody's beach: parasols and towels left lying
  const camp = shape(k, m(9)), spots = [[2.5, -10.2, 2.7, C.yellow], [10.4, -13, 3, C.red], [6.5, 10.6, 2.8, C.teal]]; for (const [s, u, h, c] of spots) { camp.shade(m(s), u, 1.3, 2.7, h, c).towel(m(s - 1.4), m(s + 1.6), u + (u < 0 ? 2.6 : -2.6), q => Y(q, u) + .1, 1.7, c, 5, .5); k.add({ t: 'platform', p: k.p(m(s), u, 2.4), s: [.3, 2.4, .3], yaw: k.yaw(m(s)), tex: 'solid', color: C.white, edgeGrinding: false, nm: 'parasol pole' }); } camp.add({ nm: 'parasols on the beach', castShadow: true });
  // the first bar: boards round the lagoon, striped cabins on a promenade along the shore, the line of floats where the swimming ends
  DECKS.forEach((at, i) => { const Y = at.map(([s, h]) => [m(s), h]); W(k, Y[0][0], Y.at(-1)[0], Y, { base: -3 }); if (i) under(k, Y[0][0], Y.at(-1)[0], Y); else for (const q of [-1, 1]) k.fence(m(q < 0 ? 18.5 : 14.5), m(26.3), q, { u: [[m(14.5), 4.3], [m(18), 3.75]], y: -4, h: 7.5, thick: .3, nm: 'side of the pier' }); }); k.pennants(m(48.2), 2.7, { w: 6.4 }); k.fence(m(26), m(66), 1, { u: -13.6, y: -4, h: 5.86, thick: 7.06, nm: 'under the boards' }); under(k, m(62), m(68), 1.9, { w: 7, u: -13.6 });
  k.walk(m(15), m(68), [[m(15), 1.43], [m(21), 1.9], [m(68), 1.9]], { u: -13.6, w: 7, base: -3, nm: 'promenade' }); const row = shape(k, m(44)); [23.4, 28.8, 34.2, 39.6, 45, 50.4, 55.8, 61.2, 66].forEach((s, i) => row.cabin(m(s), -15.4, 1.9, i ? 62 : 30, [C.red, C.teal, C.yellow][i % 3])); for (let s = 22; s < 68; s += 5) row.box(m(s), -10.35, 1.9, .32, .7, .32, C.white).box(m(s), -10.35, 2.6, .42, .22, .42, C.red);
  row.box(m(73), -14.5, -.4, .5, 4.4, 3.4, C.teal).add({ nm: 'beach cabins', solid: true, solidSides: true }); k.beams([[k.p(m(73), -14.6, 3.4), k.p(m(73), -16.6, 13.4), .5], [k.p(m(71.6), -16.6, 13.4), k.p(m(74.4), -16.6, 13.4), .55]], { color: C.yellow, nm: 'spade' });
  k.swim(m(10), m(82), [[m(10), 6], [m(18), -2], [m(26), -10], [m(82), -10]], [[m(18), 14.6], [m(60), 14.6], [m(76), 21.4], [m(82), 21.4]]); k.swim(m(82), m(88.3), 12.4, 21.4); const buoys = shape(k, m(42), 14); for (let s = 5, i = 0; s < 80; s += 3, i++) buoys.turn(m(s), 14.3, SEA, [[.01, -.4], [.5, 0], [.01, .45]].map(q => [...q, i % 2 ? C.white : C.red]), { sides: 6 }).sheet([s, s + 3].map(q => [14.26, 14.34].map(u => [m(q), u, SEA + .06])), COLOR.rope); buoys.add({ nm: 'line of floats', castShadow: false });
  // the edges: beyond the floats, behind the cabins, along the outer walls, round the end
  k.fence(m(-2), m(88), 1, { u: [[m(-2), 8.4], [m(4), 14.2], [m(60), 14.2], [m(76), 19.6], [m(84.5), 19.6], [m(88), 14.7]], y: -4 }); k.fence(m(88), m(143.6), 1, { u: [[m(138), 15.4], [m(141), 14.4], [m(143), 12.6]], y: -4 }); k.fence(m(-2), m(80), -1, { u: [[m(-2), 17], [m(20), 17], [m(25), 15.6], [m(66), 15.6], [m(71), 18], [m(80), 18]], y: -4 }); k.fence(m(80), m(143.6), -1, { u: [[m(138), 15.4], [m(141), 14.4], [m(143), 12.6]], y: -4 });
  for (const q of [-1, 1]) k.fence(m(143.6), b + 12, q, { u: 12.2, y: 0 }); k.add({ t: 'wall', p: k.p(b + 11, 0, -4), s: [26, 30, .6], yaw: k.yaw(b + 11), invisible: true, nm: 'edge of the course' });
  k.railing(m(-3), m(26), [[m(-3), 1.6], [m(3), 1.4], [m(15), 1.4], [m(19), 1.6], [m(26), 2.45]], [[m(-3), 7.7], [m(4), 6.9], [m(10), 5.3], [m(15), 3.9], [m(18), 3.4], [m(26), 3.4]]); k.railing(m(16), m(26), [[m(16), 1.45], [m(19), 1.6], [m(26), 2.45]], -3.4); // (ropes that lead a rider who comes off the wall at full speed onto the boards)
  // giants play here: a ball adrift, a spade in the sand, a bucket beside the boards that keeps the castle for later, and the red one the towers were turned out of
  bucket(k, m(18.5), -6.2, 1.2, { r: 2.9, h: 5.4, color: C.yellow }); round(18.5, -6.2, 2.6, .5, 6.2, WALL, 'sand in the bucket');
  const ball = shape(k, m(34), 24); for (let i = 0; i < 6; i++) ball.sheet(Array.from({ length: 8 }, (_, j) => [0, .5, 1].map(q => { const e = j / 7 * PI, A = (i + q) / 6 * 2 * PI; return [m(34) + sin(e) * cos(A) * 4 + cos(e) * 1.6, 24 + sin(e) * sin(A) * 4, 2.6 + cos(e) * 3.7 - sin(e) * cos(A) * 1.6]; })), CLOTHS[i]); ball.add({ nm: 'beach ball' });
  shape(k, m(84), 15.6).turn(m(84), 15.6, -2.8, [[4.9, 0, C.white], [4.9, 1.1, C.white], [4.5, 1.1, C.red], [3.6, 9.36, C.red], [3.6, 9.38, C.red]], { sides: 16 }).add({ nm: 'red bucket' }); round(84, 15.6, 3.5, -2.8, 6.6, C.red, 'red bucket');
  // two giant parasols before the wall, and the wall: shut, but for the breach the tide has made
  parasol(k, m(65.9), m(72), 1.9, C.red, 4); parasol(k, m(72.2), m(79.6), 1.9, C.yellow, 6.2); under(k, m(66), m(79.5), 1.6, { w: 5.4 }); block(79.55, 80.1, -2.8, 2.8, -3, 1.88, WET, 'ledge before the wall'); // (both heads on one level and shut against the wall: nobody gets stuck between them)
  block(80, 86.2, -16, -10.2, -3, 5.6); block(80, 86.2, -5.8, 13, -3, 5.6); // (the breach is open to the sky: the lens goes through it with him, and it shows from afar)
  const trim = shape(k, m(100)), tops = shape(k, m(100)), band = (s, u, w, y, h, c, out = .12) => trim.box(m(s - out / 2), u, y, w, h, out, c); band(80, -13.1, 5.8, -3, 3.5, WET); band(80, 3.4, 18.4, -3, 3.5, WET); band(80, -13.1, 5.8, 5.1, .5, TRIM, .2); band(80, 3.6, 18.8, 5.1, .5, TRIM, .2); trim.row(m(80.5), 5.6, 4.2, 12.8, { l: 0 }); for (const s of [80.5, 85.7]) for (const u of [-4.9, -11.1, -14]) trim.box(m(s), u, 5.6, 1.4, 1.1, .8, TRIM); tops.tower(m(83), -17, -2.6, 4, 12.6, { cone: C.teal, flag: C.yellow });
  tops.box(m(79.98), 0, -.8, 4.6, 4.6, .3, DOOR); for (const y of [.6, 2.6]) tops.box(m(79.98), 0, y, 4.9, .35, .44, COLOR.iron); for (const x of [-1.5, -.5, .5, 1.5]) tops.box(m(79.88), x, -.8, .08, 4.6, .3, COLOR.hull);
  tops.shell(m(80), -4.15, 2.9, 1.35, C.red).shell(m(80), 4.15, 2.9, 1.35, C.red).star(m(80), 8.2, 2.7, 1.5, C.yellow).star(m(80), -13, 2.7, 1.5, C.yellow).shell(m(88.72), 0, 3.4, 1.35, C.teal).shell(m(141.6), 0, 13.2, 1.25, C.red);
  // the tower in the yard, the keep, the long one over the moat, the court
  block(86.2, 90.4, -3.4, 3.4, .5, 3.3, WET, 'heap of wet sand'); // (whoever falls short of the tower is not lost to sight behind the wall, and is up again with one jump)
  round(92.6, 0, 3.7, -3, 5.3); tops.turn(m(92.6), 0, 0, [[3.86, 0, WET], [3.86, 2.2, WET], [3.74, 2.2, WALL], [3.74, 4.65, WALL], [3.86, 4.65, TRIM], [3.86, 5.29, TRIM]]); block(99.2, 102, -8, 8, -3, 5); block(102, 107.6, -8, 8, -3, 3.8); land(k, [m(101.98), m(106.6), m(107.6)], [-8, -2.6, 2.6, 8], s => 3.82 + 1.18 * max(0, (m(106.6) - s) / 4.62), { color: WET, nm: 'way down to the brink' }); band(99.2, 0, 16, 4.5, .5, TRIM, .2); trim.row(m(99.7), 5, 3.2, 4.5, { l: 0 }).row(m(99.7), 5, 6, 7.8).row(m(107.1), 3.8, 4.2, 7.8); for (const q of [-1, 1]) for (const [s, h] of [[104, 1.9], [106, 1.3]]) trim.box(m(s), q * 7.6, 3.8, .8, h, 1.4, TRIM); // (the floor runs down to the brink, so that he sees the moat, the court and the towel over its edge in time)
 
  for (const [q, c] of [[-1, C.red], [1, C.teal]]) { tops.tower(m(106.2), q * 12.3, -2.6, 2.7, 15, { cone: c, flag: C.yellow, teeth: 6 }); core(106.2, q * 12.3, 2.75, -3, 12); } k.pennants(m(107.6), 3.8, { w: 7 });
  for (const q of [-1, 1]) { block(86.2, 143.6, q < 0 ? -15.6 : 12, q < 0 ? -12 : 15.6, -3, 5); block(100, 102, q < 0 ? -12 : 8, q < 0 ? -8 : 12, -3, 5); for (const s of [109.6, 112.3, 115, 117.7, 120.4, 128.5, 131.2, 133.9, 136.6]) trim.box(m(s), q * 12.5, 5, .8, 1.1, 1.4, TRIM); for (let s = 89; s < 99; s += 2.6) trim.box(m(s), q * 15.2, 5, .8, 1.1, 1.4, TRIM); }
  for (const u of [6.6, 9.1, 11.3]) for (const q of [-1, 1]) trim.box(m(113.6), q * u, 2.4, 1.4, 1.1, .8, TRIM); block(113.2, 131, -12, 12, -3, 2.4, TRIM, 'court'); block(138, 158, -12, 12, -3, 2.4, TRIM, 'court'); for (const s of [113.2, 138]) band(s, 0, 24, -3, 5.05, WET), band(s, 0, 24, 2.05, .34, TRIM, .2); // (dark right up to the lip, so that he sees the moat before he sees its water)
  // what was turned out of the small bucket: pies along both sides of the court, and up over them onto the walls, which lead across the last moat
  const pies = shape(k, m(122)); for (const [s, u, r, h, c] of PIES) { pies.turn(m(s), u, 2.4, [[r * 1.12, 0, WALL], [r, h - .28, WALL], [r * 1.02, h - .28, TRIM], [r * .98, h, TRIM], [.01, h, TRIM]], { sides: 12 }); round(s, u, r, 2, 2.4 + h, WALL, 'sand pie', { invisible: true }); if (c) pies.flag(m(s + .3), u - Math.sign(u) * -.5, 2.4 + h, c, 1.5, .5); } pies.add({ nm: 'sand pies', castShadow: true });
  k.swim(m(106), m(116), -12.4, 12.4); k.swim(m(130), m(139), -12.4, 12.4); k.ladder(m(99.2), -4.4, 5, 3.5);
  block(130.4, 138.6, -2.9, 2.9, 2.06, 2.43, '#e3b777', 'drawbridge', { tex: 'wood' }); // (it lies down: raised, it threw back whoever came on his board, and hid the end from everybody)
  // the great gate, with a banana for a weathercock, and the cliff that closes the bay
  for (const [q, c] of [[-1, C.red], [1, C.teal]]) { tops.tower(m(144.5), q * 9.6, 2.2, 4.6, 16, { cone: c, flag: C.yellow }); core(144.5, q * 9.6, 4.8, 1, 14); } core(83, -17, 4.1, -3, 9); round(97.3, 8, 1.55, 1, 3.3, WALL, 'sand pie'); // (the pie: the step up out of the right half of the yard)
  for (const q of [-1, 1]) trim.box(m(143.25), q * 3.02, 2.4, .6, .95, 7.4, TRIM, q * 27); trim.add({ nm: 'battlements', solid: true, solidSides: true, castShadow: true }); tops.add({ nm: 'castle towers', castShadow: true });
  const gate = shape(k, m(144.5)), arc = Array.from({ length: 11 }, (_, i) => [-4.9 * cos(i / 10 * PI), 7 + 4.9 * sin(i / 10 * PI)]); for (const s of [141.6, 147.4]) gate.sheet([arc.map(([u, y]) => [m(s), u, y]), arc.map(([u]) => [m(s), u, 14.6])], WALL); gate.sheet([141.6, 147.4].map(s => arc.map(([u, y]) => [m(s), u, y])), WET); gate.box(m(144.5), 0, 14.6, 11, 1, 6.6, TRIM).row(m(141.6), 15.6, .4, 4.8).add({ nm: 'gate arch', castShadow: true });
  tube(k, Array.from({ length: 9 }, (_, i) => { const A = (i / 8 - .5) * 2.5; return k.p(m(144.5), sin(A) * 4.6, 22.6 - cos(A) * 4.6); }), t => .12 + .95 * sin(PI * t) ** .6, { sides: 7, color: '#ffd23e', emissive: '#a87a10', nm: 'golden banana' });
  k.add({ t: 'gate', p: k.p(b - 18, 0, 2.42), yaw: k.yaw(b - 18) });
  // the arrival: cloths on the towers, a towel rolled out to the pad, and behind it the thing the castle was built for
  const feast = shape(k, m(146)); feast.towel(m(138.4), m(151.4), 0, () => 2.43, 4.6, C.red).towel(m(112.9), m(115.6), 0, () => 2.44, 5, C.red).towel(m(112.89), m(112.9), 0, s => s < m(112.895) ? .7 : 2.44, 5, C.red); for (const [q, c] of [[-1, C.red], [1, C.teal]]) { feast.banner(m(139.3), q * 9.3, 5.6, 14, 2.7, c).banner(m(103.1), q * 12.3, 7, 11.4, 1.9, c).shade(m(153), q * 7.4, 2.4, 3.6, 4.6, q < 0 ? C.yellow : C.red); } feast.box(m(157), .8, 11.5, .55, 1, .55, DOOR).add({ nm: 'cloths and parasols', castShadow: true });
  round(157, 0, 4.2, 1, 3.2, TRIM, 'plinth'); round(157, 0, 2.7, 1, 4.2, WALL, 'plinth'); tube(k, Array.from({ length: 11 }, (_, i) => { const A = (i / 10 - .5) * 2.5; return k.p(m(157), 2.2 - cos(A) * 4.1, 8 + sin(A) * 4.1); }), t => .16 + 1.2 * sin(PI * t) ** .55, { sides: 8, color: '#ffd23e', emissive: '#a87a10', castShadow: true, nm: 'the golden banana' });
  rocks(k, 'sunnycliff', Array.from({ length: 7 }, (_, i) => [b + 22, (i - 3) * 13, -1, 17, 28 + 5 * sin(i * 2.3), 10, 0, i % 2 ? GOLD : GOLD2])); k.add({ t: 'platform', p: k.p(b + 27, 0, 6), s: [84, 16, 2], yaw: k.yaw(b + 27), tex: 'solid', color: GOLD2, edgeGrinding: false, nm: 'rock behind the rocks' }); palms(k, 27, [[b + 22, -9, 1.6], [b + 22, 13, 1.4]]); palms(k, Y, [[m(5), -18.5, 1.9, 20], [m(160), -13, 2, 20], [m(161), 12, 1.8, 170]]);
  for (const q of [-1, 1]) bunting(k, [m(106.2), q * 11.4, 12.4], [m(141), q * 7, 15.6], { sag: 3, n: 20 });
  // what he takes on the way, and two crabs: one in the yard, one before the drawbridge
  for (const [s, u] of [[24, -11.4], [25, -11.4], [46.6, -11.6], [47.6, -11.6]]) k.crate(m(s), u, 1.9); k.crates(m(61.6), -2.2, 2.6, 1, 2); for (const [s, u] of [[82.6, 15.6], [84.2, 14.6], [84.2, 16.6]]) k.crate(m(s), u, 6.6); for (const [s, u] of [[96.4, -9.4], [97.4, -9.4], [97.4, -8.4]]) k.crate(m(s), u, 1.5); k.crate(m(96.9), 5.4, 1.5, 'bouncy');
  for (const q of [-1, 1]) k.crates(m(128.6), q * 4.6, 2.4, 2, 2); k.crate(m(128.6), 4.6, 4.32);
  k.enemy('grunt', m(93.4), 9, 1.5, { range: 2 }); k.enemy('grunt', m(126), 0, 2.4, { range: 3 });
  k.trail(m(4), m(18), 1.5, { gap: 4.6 }); k.trail(m(131.5), m(140), 2.5, { gap: 2.1 }); for (const s of [89, 92, 95, 98]) k.fruit(m(s), 13.4, 5); for (const u of [8, 10.5]) k.fruit(m(83), u, 5.6); for (const [s, u, y] of [[120.8, -7, 3.35], [121.8, -9.9, 4.2], [124, -13.4, 5], [128.5, -13.6, 5], [133, -13.6, 5], [137, -13.6, 5]]) k.fruit(m(s), u, y); for (const s of [18, 21, 31, 34, 37, 54, 57, 60]) k.fruit(m(s), -11.8, 1.9); for (const s of [78, 82, 86]) k.fruit(m(s), -8, s > 84 ? 1.2 : -.9);
  k.checkpoint(m(60.4), 2, 2.6, 'The Sandcastle');
  // seen from above in the yard: over its whole floor up to the walls' height, and high over the breach and both halves, so that a jump there does not swing the lens
  lookDown(k, m(83.6), m(102), -15, 15, 3.9, { ease: 2.2 }); lookDown(k, m(80), m(104), -13, -3, 8, { ease: 5 }); lookDown(k, m(84), m(103), 3, 12, 8, { ease: 4 });
}, route(k, a, b) {
  const m = v => a + v; for (const [s, y] of [[-1, 1.7], [4, 1.4], [14, 1.4], [84, 5.6], [92.6, 5.3], [101.5, 5], [106.8, 3.8], [116.4, 2.4], [130, 2.4], [139, 2.4], [161, 2.4]]) k.y(m(s), y);
  k.do({ do: 'recipe', nm: 'off the board', s: m(2), to: m(3), u1: 0, y: 1.4, steps: [{ do: 'walkto', back: -6, u: 0 }] }); k.run(m(26)); k.hop(m(26.4), m(31), 2.2); k.run(m(36.8)); k.hop(m(37.2), m(42), 2.2); k.run(m(48)); k.hop(m(48.4), m(56), 2.6); k.run(m(64)); k.springs(m(64.4), [[m(69), 0], [m(76), 0]], m(82), 5.6, { jump: true });
  k.run(m(85.8)); k.hop(m(86.2), m(91), 5.3); k.run(m(95.9)); k.hop(m(96.3), m(101), 5); k.run(m(107.2)); k.hop(m(107.6), m(116.5), 2.4); k.run(m(126)); k.run(m(140)); k.run(b - 22); k.do({ do: 'gate', s: b - 14 });
  const over = [{ do: 'run', s: m(107.2), u: 0 }, { do: 'hop', s: m(107.6), to: m(116.5), y: 2.4, u: 0, u1: 0, double: false }], steps = (nm, s, to, u1, y, list) => ({ do: 'recipe', nm, s: m(s), to: m(to), u1, y, steps: list });
  k.side('castle: over the pies and along the wall', [m(115.6), -2, 2.4], [steps('pies', 121, 122, -13.4, 5, [{ do: 'walkto', back: .2, u: -4.4 }, { do: 'sidehop', back: .2, u: -5.75, u1: -7, y: 3.35 }, { do: 'sidehop', back: -.8, u: -8.25, u1: -9.9, y: 4.2 }, { do: 'sidehop', back: -1.4, u: -11.3, u1: -13.4, y: 5 }]), { do: 'run', s: m(138.6), u: -13.4 }, { do: 'run', s: m(139.4), u: -9.6 }, { do: 'run', s: m(141), u: -2 }, { do: 'run', s: b - 22, u: 0 }, { do: 'gate', s: b - 14 }]);
  k.side('castle: over the bucket', [m(83), 2, 5.6], [steps('bucket', 84, 87, 13.5, 5, [{ do: 'walkto', u: 9.6 }, { do: 'sidehop', back: 0, u: 12, u1: 13.8, y: 6.6 }, { do: 'walkto', back: -1.4, u: 13.9 }]), { do: 'run', s: m(98), u: 13.6 }, { do: 'run', s: m(101), u: 11 }, ...over]);
  k.side('castle: past the cabins and through the breach', [m(6), -4, 1.4], [{ do: 'run', s: m(13.5), u: -11.8 }, { do: 'run', s: m(67), u: -11.8 }, { do: 'swim', s: m(80), u: -8 }, { do: 'run', s: m(88), u: -8 }, { do: 'run', s: m(94.8), u: -5.4 }, { do: 'up', s: m(99.2), u: -4.4, y: 5 }, ...over]);
} };
