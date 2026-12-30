// The rock of the upper line of the page: a cliff of standing basalt columns, and the unseen walls that keep him on a line seen square on.
import { clamp, hash, lerp, mix, n2, shade } from '../kit.mjs';
import { PAINT } from '../look.mjs';

/**
 * A cliff of standing columns along a path of [s, u] points, its faces to the right of the way along it. `foot` and `head` are heights over the start of the
 * section, numbers or functions of s; the heads stand unevenly, up to `ragged` metres under it. `hole(s, u)` may leave a [low, high] out of a column; `down` lets the foot go down into the dark.
 * Only a picture: what stops him is drawn on its own.
 */
export function columns(c, nm, path, { foot, head, wide = 1.8, ragged = 1.4, hole = () => null, down = true, color = PAINT.rock } = {}) {
  const high = (f, s) => typeof f === 'function' ? f(s) : f;
  return c.draw(nm, B => {
    let before = null;
    for (let i = 1; i < path.length; i++) {
      const [[s0, u0], [s1, u1]] = [path[i - 1], path[i]], n = Math.max(1, Math.round(Math.hypot(s1 - s0, u1 - u0) / wide));
      for (let k = 0; k < n; k++) {
        const at = t => [lerp(s0, s1, t), lerp(u0, u1, t)], [a, b, m] = [at(k / n), at((k + 1) / n), at((k + .5) / n)], A = c.p(...a), Z = c.p(...b), l = Math.hypot(Z[0] - A[0], Z[2] - A[2]), d = [(Z[0] - A[0]) / l, (Z[2] - A[2]) / l];
        const roll = hash(nm, i, k), out = .3 * hash(nm, i, k, 'out'), P = (t, back) => [A[0] + d[0] * t * l + d[1] * back, A[2] + d[1] * t * l - d[0] * back], ring = [P(0, .7), P(.24, out), P(.76, out), P(1, .7)];
        const lo = high(foot, m[0]), hi = high(head, m[0]) - ragged * roll, gap = hole(...m), tint = shade(color, (roll - .5) * .14), Y = y => y + c.y0, up = ([x, z], y) => [x, Y(y), z];
        const face = (p, q, from, to) => { // three bands: the foot goes down into the dark
          const cuts = [from, ...[lo + 5, lo + 11].filter(y => y > from + .1 && y < to - .1), to];
          for (let j = 1; j < cuts.length; j++) { const mid = (cuts[j - 1] + cuts[j]) / 2; B.quad(up(p, cuts[j - 1]), up(q, cuts[j - 1]), up(q, cuts[j]), up(p, cuts[j]), down ? mix(tint, PAINT.dark, clamp(.75 - (mid - lo) / 15, 0, .7)) : tint); }
        };
        for (const [from, to] of gap ? [[lo, gap[0]], [gap[1], hi]] : [[lo, hi]]) if (to - from > .2) { for (let j = 1; j < 4; j++) face(ring[j - 1], ring[j], from, to); if (before && k === 0) face(before, ring[0], from, to); }
        const cap = [...ring, P(1, 2.6), P(0, 2.6)].map(q => up(q, hi)), light = shade(tint, .12); for (let j = 1; j + 1 < cap.length; j++) B.add([cap[0], cap[j], cap[j + 1]], [0, 1, 2], light);
        before = ring[3];
      }
    }
  }, { castShadow: false });
}

/** An unseen wall through [s, u] points, from `low` to `high` over the start of the section: on a line seen square on, Up and Down would still walk him off its edge. */
export function keep(c, points, low, high, nm = 'Holds him on the line') {
  const P = points.map(([s, u]) => c.p(s, u, { y: low })), o = P[0];
  return c.put({ t: 'wallpath', nm, p: o, pts: P.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2])]), w: .6, rise: n2(high - low), invisible: true, containment: true });
}

/** A plain box for the drawing body of a section: s from a to b, u from l to r, y from low to high. `faces` names the ones that are seen: right, left, near, far, top, under. */
export function slab(B, c, [a, b], [l, r], [low, high], color, faces = ['right', 'near', 'far', 'top']) {
  const q = (s, u, y) => c.p(s, u, { y }), side = {
    right: [q(a, r, low), q(b, r, low), q(b, r, high), q(a, r, high)], left: [q(b, l, low), q(a, l, low), q(a, l, high), q(b, l, high)],
    near: [q(a, l, low), q(a, r, low), q(a, r, high), q(a, l, high)], far: [q(b, r, low), q(b, l, low), q(b, l, high), q(b, r, high)],
    top: [q(a, l, high), q(a, r, high), q(b, r, high), q(b, l, high)], under: [q(a, r, low), q(a, l, low), q(b, l, low), q(b, r, low)],
  };
  for (const f of faces) B.quad(...side[f], color); return B;
}
