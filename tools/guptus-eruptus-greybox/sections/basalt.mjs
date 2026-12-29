// The rock of the two board scenes (03 and 04): basalt columns side by side, ground whose edges wander, blocks of any outline, and lines of light.
import { hash, n2, range, shade } from '../kit.mjs';
import { shine } from '../look.mjs';

/** What a number, or a function of the station, gives at s. */
const at = (v, s) => typeof v === 'function' ? v(s) : v;

/** Ground from a to b whose edges and height may change on the way: `left` and `right` in metres from the line, `y` over the start of the section. `front: false` where it goes on from other ground: a face there would show as a dark seam. */
export function ground(c, nm, a, b, { left, right, y = s => c.h(s), thick = 1.2, color = c.C.floor, side = c.C.rock, ds = 2, front = true, ...extra }) {
  c.course.group = c.id;
  c.course.ground(nm, c.from + a, c.from + b, { edge: S => [at(left, S - c.from), at(right, S - c.from)], y: S => at(y, S - c.from) + c.y0, depth: thick, color, sideColor: side, ds: Math.min(ds, (b - a) / 2), front, extra });
}

/** A block of rock over an outline of [s, u] corners, from height y0 to y1. It stops him and carries him. */
export const rock = (c, nm, corners, y0, y1, { color = c.C.rock, ...extra } = {}) => c.draw(nm, body => body.prism(corners.map(([s, u]) => { const [x, , z] = c.p(s, u); return [x, z]; }), y0 + c.y0, y1 + c.y0, color), { solid: true, ...extra });

/** Upright six-sided pipes of basalt, only drawn unless `solid`: a list of [s, u, foot, head, radius], heights over the start of the section. */
export function pillars(c, nm, list, { color = c.C.rock, tint = .14, ...extra } = {}) {
  c.draw(nm, body => list.forEach(([s, u, foot, head, r = 1.35], i) => { const [x, y, z] = c.p(s, u, { y: foot }); if (head - foot > .4) body.drum([x, y, z], r, r * .97, head - foot, 6, shade(color, (hash(nm, i) - .5) * 2 * tint), { turn: (c.yaw(s) + 30) * Math.PI / 180 }); }), { castShadow: false, ...extra });
}
/**
 * A row of them side by side from a to b. Their faces stand in the plane `u` or up to .4 m behind it, the rock on the far side (`side`: -1 left, 1 right). They reach from `foot`
 * to about `head` (numbers or functions of s), `rough` metres more or less; every further row stands behind the last and higher.
 */
export function organ(c, nm, a, b, { u, side = -1, foot, head, rough = 2.5, wide = 2.4, rows = 1, ...extra }) {
  const q = (...k) => hash(nm, ...k), list = [];
  for (let row = 0; row < rows; row++) range(a + wide / 2, b - wide / 2, wide).forEach((s, i) => list.push([s + row * wide / 2, at(u, s) + side * (wide * .58 + .4 * q(i, row, 'in') + row * wide * .9), at(foot, s), at(head, s) + row * rough * 1.6 + (q(i, row, 'top') - .5) * 2 * rough, wide * .58]));
  pillars(c, nm, list, extra);
}

/** An unseen wall along the way from a to b, its face `u` metres from the line (`side`: which way the rock is). Whoever runs into it goes on beside it. */
export function fence(c, nm, a, b, { u, side, low = 3, high = 9 }) {
  const P = range(a, b, 3).map(s => c.p(s, at(u, s) + side * .5, { lift: -low })), o = P[0];
  c.put({ t: 'wallpath', nm, p: o, pts: P.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2]), 0, n2(q[1] - o[1])]), w: 1, rise: low + high, invisible: true, containment: true });
}

/** A square timber from point p to point q, w metres thick. */
export function beam(body, p, q, w, hex) {
  const d = q.map((v, k) => v - p[k]), long = Math.hypot(...d), flat = Math.hypot(d[0], d[2]), a = flat ? [d[2] / flat, 0, -d[0] / flat] : [1, 0, 0];
  const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]].map(v => v / long), at = (o, i, j) => o.map((v, k) => v + (i * a[k] + j * b[k]) * w / 2);
  for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) body.quad(at(p, i + j, j - i), at(p, i - j, j + i), at(q, i - j, j + i), at(q, i + j, j - i), hex);
}

/** Lines of light on the ground, one mesh for all of them: [s, from u, to u, y, metres deep] across the way. */
export const lights = (c, nm, list, hex = c.C.edge) => c.draw(nm, body => { for (const [s, u0, u1, y, deep = .35] of list) body.quad(...[[s, u0], [s, u1], [s + deep, u1], [s + deep, u0]].map(([q, u]) => c.p(q, u, { y: at(y, q) + .05 })), hex); }, shine(hex));
