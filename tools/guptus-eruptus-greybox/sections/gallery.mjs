// What the tube and the gallery behind it share: rock drawn along the road, and boxes with a colour for each face, whether they stand or fall.
import { hash, range, shade } from '../kit.mjs';
import { rgb } from '../look.mjs';

/** For rock and whatever else is only seen; for what he stands on or is stopped by. */
export const SEEN = { solid: false, castShadow: false }, FIRM = { solid: true, solidSides: true, edgeGrinding: false };

/**
 * Rock along the road from a to b: `rows(s)` gives its points [metres to the right, metres up] at a station, from left to right for a wall that looks in at him, and with
 * `outside` for one that looks away. Only that side is drawn, so no lens is ever blind behind it. `paint(height)` may name a colour.
 */
export function rock(c, nm, a, b, rows, { outside = false, paint = () => c.C.rock } = {}) {
  const S = range(a, b, 2.4), R = S.map(rows), P = S.map((s, i) => R[i].map(([u, y]) => c.p(s, u, { y })));
  return c.draw(nm, B => { for (let i = 1; i < S.length; i++) for (let k = 1; k < R[i].length; k++) { const q = [P[i][k - 1], P[i][k], P[i - 1][k], P[i - 1][k - 1]]; B.quad(...(outside ? q.reverse() : q), shade(paint((R[i][k][1] + R[i][k - 1][1]) / 2), (hash(nm, i, k) - .5) * .12)); } }, SEEN);
}
/** The face of the rock at station s between two such rows of as many points: round an opening, or at the end of a wall. It looks back at him, or `ahead`. */
export function face(c, nm, s, inner, outer, ahead) {
  const [I, O] = [inner, outer].map(q => q.map(([u, y]) => c.p(s, u, { y })));
  return c.draw(nm, B => { for (let k = 1; k < I.length; k++) { const q = [I[k - 1], I[k], O[k], O[k - 1]]; B.quad(...(ahead ? q.reverse() : q), shade(c.C.rock, (hash(nm, s, k) - .5) * .16)); } }, SEEN);
}

const n2 = v => Math.round(v * 100) / 100 || 0;
/** Corners in the order that lets a face look up, as seen in the plan: x right, z toward the viewer. */
const upward = q => q.reduce((a, [x, z], i) => { const [u, v] = q[(i + 1) % q.length]; return a + x * v - u * z; }, 0) < 0 ? q : [...q].reverse();
/** Flat marks [colour, [x, z], …], as `cracks` in look.mjs makes them, turned into faces that lie at height y, or that stand on the side over the drop, x metres out. */
export const lying = (marks, y) => marks.map(([hex, ...q]) => [hex, ...upward(q).map(([x, z]) => [x, y, z])]);
export const standing = (marks, x) => marks.map(([hex, ...q]) => [hex, ...upward(q).map(([a, b]) => [x, -b, -a])]);
/**
 * A box [across, up, along] round the point (s, u, y), turned with the road, with a colour for each face: `top`, `under`, `sea` the one on his right, `lens` the one he runs toward,
 * `side` the rest. `marks` are more faces, [colour, [x, y, z], …], from its middle.
 */
export function box(c, nm, s, u, y, [w, h, l], { top, side, sea = side, under = side, lens = side, marks = [] }, extra = {}) {
  const X = w / 2, Y = h / 2, Z = l / 2, V = [], C = [], I = [], face = (hex, ...q) => { const n = V.length / 3; for (const p of q) { V.push(...p.map(n2)); C.push(...rgb(hex)); } for (let i = 1; i + 1 < q.length; i++) I.push(n, n + i, n + i + 1); };
  face(top, [-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z]); face(under, [-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z]); face(sea, [X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z]);
  face(side, [-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z]); face(lens, [X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z]); face(side, [-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z]);
  for (const m of marks) face(...m); return c.add('mesh', nm, s, u, { y, yaw: c.yaw(s), vertices: V, colors: C, indices: I, tex: 'solid', color: '#ffffff', flatShading: true, ...extra });
}
