// The tide's own parts, on top of the coast kit: foam, pale lagoons, tide pools, spouts, shafts of light, market stalls.
import { COLOR, SEA, SIZE, curve, line, mix, smooth, clamp, rand, r3 } from './coast.mjs';
export const { sin, cos, PI, max, min, abs, hypot, round, ceil } = Math, DEG = PI / 180;
export const C = {
  foam: '#f1fbfa', pale: '#eafadf', glow: '#c9fff6', wet: '#9a8471', wet2: '#7f6c5c', chalk: '#e8dcc2', chalk2: '#cfbd9e', blue: '#6d8c9c', blue2: '#587686', coral: '#f0897b', coral2: '#f6b48a', dark: '#6b5a4e',
  red: '#e9674e', yellow: '#f2c14e', white: '#fbf3df', teal: '#3fb8b0', jade: '#7fb48f', moss: '#8ea25f', dusk: '#b87f5f', dusk2: '#9c6a50',
};

/** Boards with the line he runs on them. */
export function W(k, s0, s1, y, o = {}) {
  const Y = line(y), inner = Array.isArray(y) ? y.filter(([s]) => s > s0 + .5 && s < s1 - .5) : typeof y === 'function' ? Array.from({ length: max(0, ceil((s1 - s0) / 5) - 1) }, (_, i) => { const s = mix(s0, s1, (i + 1) / ceil((s1 - s0) / 5)); return [s, y(s)]; }) : [];
  k.y(s0 + .2, Y(s0)); inner.forEach(([s, v]) => k.y(s, v)); k.y(s1 - .2, Y(s1)); return k.walk(s0, s1, y, o);
}
/** A row of boards from `s` on, each [length, gap after it, step up after the gap, options]. Gives where it ends. */
export function row(k, s, y, list, o = {}) { let end = s; for (const [len, gap = 0, step = 0, more = {}] of list) { W(k, s, s + len, y, { ...o, ...more }); end = s + len; s = end + gap; y += step; } return end; }

const flat = { solid: false, tex: 'solid', castShadow: false, edgeGrinding: false, doubleSided: true };
/** A collar of foam about something that stands in the water. */
export function ring(k, s, u, w, d = w, { wide = .8, y = SEA + .07, color = C.foam } = {}) {
  const n = 22, own = k.seed++, h = k.at(s).h * DEG, v = [], ix = [];
  for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; for (const r of [.84, 1 + (.25 + rand(own, i) * .95) * wide * 2 / max(w, d)]) { const x = cos(a) * w / 2 * r, z = sin(a) * d / 2 * r; v.push(r3(cos(h) * x + sin(h) * z), 0, r3(-sin(h) * x + cos(h) * z)); } }
  for (let i = 0; i < n; i++) { const a = i * 2, b = (i + 1) % n * 2; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  return k.add({ t: 'mesh', p: k.p(s, u, y), vertices: v, indices: ix, color, nm: 'foam', ...flat });
}
/** A ragged line of foam along the course at `u`. */
export function surf(k, s0, s1, u, { wide = 1, y = SEA + .07, color = C.foam } = {}) {
  const U = curve(u), n = max(1, ceil((s1 - s0) / 2.4)), own = k.seed++, o = k.p((s0 + s1) / 2, 0, y), v = [], ix = [];
  for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n), a = U(s) - .35 * wide, b = U(s) + (.25 + rand(own, i) * .9) * wide; for (const q of [a, b]) { const p = k.p(s, q, y); v.push(r3(p[0] - o[0]), 0, r3(p[2] - o[2])); } }
  for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, color, nm: 'surf', ...flat });
}
/** The pale bottom of shallow water: what makes it turquoise and tells him he may fall in. */
export function lagoon(k, s0, s1, l, r, { y = -2.2, color = C.pale, step = 6, cuts = 8, nm = 'lagoon floor', ...more } = {}) { return k.ground(s0, s1, l, r, typeof y === 'function' ? y : (s, u) => y + sin(s * .17 + u * .11) * .18, { color, cuts, step, nm, ...more }); }
/** A beach from the foot of the cliff down into the water at `shore`; gives its height. */
export function beach(k, s0, s1, foot, shore, { top = 1.5, out = 22, carve, cuts = 16, step = 3, color = COLOR.sand, foam = true } = {}) {
  const A = curve(foot), E = curve(shore), Y = (s, u) => { const e = E(s), t = clamp((u + 12) / (e + 12), 0, 1), y = mix(top, SEA, smooth(t)) - max(0, u - e) * .16 + sin(s * .13) * .12 + sin(u * .35 + s * .07) * .08; return carve ? carve(s, u, y) : y; };
  k.ground(s0, s1, s => -A(s) - 6, s => E(s) + out, Y, { cuts, step, color }); if (foam) surf(k, s0, s1, shore, { wide: 1.3 }); return Y;
}
const rgb = h => { const n = parseInt(h.slice(1), 16), f = v => (v / 255) ** 2.2; return [f(n >> 16), f(n >> 8 & 255), f(n & 255)]; }, blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** A smooth skin like k.ground, coloured point by point: `tint(s, u, y)` gives a list of [colour, how much of it] laid over `color`. */
export function skin(k, s0, s1, l, r, Y, { color = COLOR.sand, tint, cuts = 16, step = 3, nm = 'ground', ...more } = {}) {
  const all = max(1, ceil((s1 - s0) / step)), parts = ceil(all * cuts * 6 / 12000); if (parts > 1) { let last; for (let i = 0; i < parts; i++) last = skin(k, mix(s0, s1, i / parts), mix(s0, s1, (i + 1) / parts), l, r, Y, { color, tint, cuts, step, nm, ...more }); return last; }
  const L = curve(l), R = curve(r), n = max(1, ceil((s1 - s0) / step - .001)), o = k.p((s0 + s1) / 2, 0, 0), v = [], ix = [], cs = [], base = rgb(color);
  for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n); for (let j = 0; j <= cuts; j++) { const u = mix(L(s), R(s), j / cuts), y = Y(s, u), q = k.p(s, u, y); v.push(r3(q[0] - o[0]), q[1], r3(q[2] - o[2])); cs.push(...(tint ? tint(s, u, y).reduce((c, [h, t]) => blend(c, rgb(h), clamp(t, 0, 1)), base) : base).map(r3)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < cuts; j++) { const a = i * (cuts + 1) + j, b = a + 1, c = a + cuts + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, colors: cs, tex: 'solid', color: '#ffffff', edgeGrinding: false, nm, ...more });
}
/** Rock with pools worn into it. A pool is [s, u, radius, depth, how wide]; `base(s, u)` the height of the dry rock. */
export function pools(k, s0, s1, l, r, base, list, { color = '#b89d80', cuts = 30, step = 1.4, nm = 'wave-cut rock' } = {}) {
  const near = (s, u) => { let q = 9; for (const [a, b, z, , wide = 1] of list) q = min(q, hypot(s - a, (u - b) / wide) / z + .06 * sin(s * 1.1 + u * .7)); return q; };
  const Y = (s, u) => { let y = base(s, u); for (const [a, b, q, deep = 1.4, wide = 1] of list) { const d = hypot(s - a, (u - b) / wide) / q + .06 * sin(s * 1.1 + u * .7); y = mix(y + .3 * max(0, 1 - abs(d - 1.12) / .16), SEA - deep, 1 - smooth((d - .82) / .2)); } return y; };
  skin(k, s0, s1, l, r, Y, { color, cuts, step, nm, tint: (s, u, y) => { const d = near(s, u); return [[C.wet2, .75 * (1 - smooth((d - 1.1) / .35))], [C.wet2, smooth((.55 - y) / .6)], [C.pale, y < SEA - .1 ? smooth((SEA - .1 - y) / .5) : 0], ['#d9c19d', .5 * smooth((y - 1) / 1.2)]]; } }); return Y;
}
/** A stepping rock: a flat top he stands on, sculpted below, foam about its foot. */
export function stone(k, s, u, y, { w = 3.4, d = w, h = y + 3, rock = C.wet, cap = COLOR.cap, foam = true, nm = 'stepping rock' } = {}) {
  const own = k.seed++, turn = Math.abs(w / d - 1) > .15 ? (rand(own) < .5 ? 0 : 180) : rand(own) * 360, n = 14, pts = Array.from({ length: n }, (_, i) => { const a = -i / n * PI * 2, q = .94 + rand(own, i) * .12; return [r3(cos(a) * w / 2 * q), r3(sin(a) * d / 2 * q)]; });
  k.model('crowngrottofloor', s, u, y - h - .22, [w * 1.08, h, d * 1.08], { turn, color: rock, nm }); if (foam) ring(k, s, u, w * 1.08, d * 1.08);
  return k.add({ t: 'platform', p: k.p(s, u, y - .2), s: [w, .4, d], pts: k.turned(pts, k.at(s).h), tex: 'solid', color: cap, edgeGrinding: false, nm: `${nm} top` });
}
/** Turns a profile [[radius, height], …] about the upright axis: spouts, shafts of light. */
export function lathe(k, s, u, y, prof, { n = 10, color = C.foam, wob = 0, lean = [0, 0], ...more } = {}) {
  const own = k.seed++, v = [], ix = [], h = k.at(s).h * DEG;
  prof.forEach(([r, up], j) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2, q = r * (1 + (rand(own, i, j) - .5) * wob), x = cos(a) * q + lean[0] * up, z = sin(a) * q - lean[1] * up; v.push(r3(cos(h) * x + sin(h) * z), r3(up + (rand(own, i, j, 1) - .5) * wob * .8), r3(-sin(h) * x + cos(h) * z)); } });
  for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
  return k.add({ t: 'mesh', p: k.p(s, u, y), vertices: v, indices: ix, color, ...flat, ...more });
}
/**
 * White water that shoots up: a column `tall` metres high, round puffs on its head. The upper half of every puff is wound inside out: the eye then
 * sees the far side of it instead of the near one, white in white, the outline is the same (an upright collar on the lower half hides the slit between the two) - and no face
 * looks up, so nothing ever stands on it: he flies through.
 */
export function plume(own, tall, z, deep) {
  const v = [], ix = [], colors = [], A = rgb('#86cbe2'), B = rgb('#ffffff'), R = (...q) => rand(own, ...q);
  const ring = (n, rows) => { const o = v.length / 3; rows.forEach(([r, h, white, x = 0, y = 0], j) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, q = r * (1 + (R(i, Math.round(x * 9), Math.round(y * 9)) - .5) * .2); v.push(r3(x + cos(a) * q), r3(h), r3(y + sin(a) * q)); colors.push(...blend(A, B, clamp(white, 0, 1)).map(r3)); } });
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const p = o + j * n + i, q = o + j * n + (i + 1) % n; if (rows[j + 1][0] >= rows[j][0] - .01) ix.push(p, p + n, q, q, p + n, q + n); else ix.push(p, q, p + n, q, q + n, p + n); } };
  const puff = (x, h, y, r, n = 9) => { for (const half of [[[.02, -.95, .3], [.6, -.8, .45], [.92, -.4, .7], [1, 0, .9], [1.01, .56, 1]], [[1, -.02, .9], [.97, .5, 1], [.78, .82, 1], [.42, 1, 1], [.02, 1.05, 1]]]) ring(n, half.map(([q, up, white]) => [q * r, h + up * r, white * clamp(.35 + h / tall, 0, 1), x, y])); };
  ring(10, [[.62 * z, -deep, .1], [.64 * z, tall * .2, .35], [.7 * z, tall * .46, .7], [.95 * z, tall * .74, .85]]); puff(0, tall * .98, 0, 1.12 * z, 11);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + R(i, 1) * .7; puff(cos(a) * .92 * z, tall * (.72 + R(i, 2) * .16), sin(a) * .92 * z, (.62 + R(i, 3) * .28) * z); }
  return { vertices: v, indices: ix, normals: v.map((_, i) => i % 3 === 1 ? 1 : 0), colors, tex: 'solid', color: '#ffffff' };
}
/** A blowhole: the sea breathes out under him and throws him up about `up` metres. */
export function blowhole(k, s, u, y, { up = 5, w = 4.2, d = w, tall = up * .6, rock = true } = {}) {
  if (rock) for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + .3, q = w * .62; k.model('treehousemossrock', s + sin(a) * q, u + cos(a) * q, SEA - 1.6, [2, 1.9 + rand('b', s, i) * .5, 1.7], { turn: rand('bt', s, i) * 360, color: C.wet2, nm: 'blowhole rim' }); }
  ring(k, s, u, w * 1.2, d * 1.2, { wide: 1.6 }); k.add({ t: 'mover', p: k.p(s, u, y), s: [2, .1, 2], yaw: 0, axis: 'y', amp: r3(tall * .2), speed: 2.1, phase: r3(rand(s, u) * 6), ...plume(k.seed++, tall, clamp(w / 4.6, .8, 1.3), tall * .2 + .7), nm: 'jet of sea' });
  k.add({ t: 'platform', p: k.p(s, u, y - .42 - 1.7), s: [w - .3, 3.4, d - .3], yaw: k.yaw(s), tex: 'solid', color: C.wet, edgeGrinding: false, nm: 'blowhole rock' }); // nobody gets under it
  return k.bounce(s, u, y, { w, d, up, color: C.foam, nm: 'blowhole' });
}
/** Water running down the middle of a slide, or anywhere else along the course: `y(s, u)` or [[s, y], …] is what it runs over. */
export function stream(k, s0, s1, y, { l = -1.5, r = 1.5, step = 1.8, cuts = 4, color = '#8fdde2', nm = 'running water' } = {}) {
  const Y = typeof y === 'function' ? y : (q => s => q(s))(line(y)), L = curve(l), R = curve(r); return skin(k, s0, s1, s => L(s) - .35 * sin(s * .9), s => R(s) + .35 * sin(s * .7 + 2), (s, u) => Y(s, u) + .07, { color, cuts, step, nm, solid: false, castShadow: false, doubleSided: true, opacity: .82, tint: (s, u) => { const t = (u - L(s)) / (R(s) - L(s) || 1); return [[C.foam, .9 * smooth((abs(t - .5) - .26) / .2)], [C.foam, .5 * smooth((sin(s * 1.3 + u * 2) - .55) / .3)]]; } });
}
/** A shaft of daylight falling through a hole in a roof. */
export const beam = (k, s, u, y0, y1, r0 = 3, r1 = 2, lean = [0, 0]) => lathe(k, s, u, y0, [[r0, 0], [r1, y1 - y0]], { n: 12, color: '#fff7dc', opacity: .13, lean, emissive: '#8a7f5c', nm: 'shaft of light' });
/** Coral and weed on the bottom, seen through the water. */
export function corals(k, s0, s1, l, r, y = -2.1, n = 10) { const own = k.seed++, L = curve(l), R = curve(r); for (let i = 0; i < n; i++) { const q = j => rand(own, i, j), s = mix(s0, s1, (i + q(1)) / n), z = 1 + q(3) * 1.2; k.model(q(4) < .6 ? 'coastfoliage' : 'sunnyhibiscus', s, mix(L(s), R(s), q(2)), y, [1.7 * z, .75 * z, 1.7 * z], { turn: q(5) * 360, color: q(6) < .55 ? C.coral : C.coral2, nm: 'coral' }); } }
/** Loose rocks in the water with foam about them, `h` metres out of it. */
export function reef(k, s0, s1, l, r, { n = round((s1 - s0) / 6), h = 1.6, w = 5, color = C.wet, kind = 'custardshoreboulder' } = {}) {
  const own = k.seed++, L = curve(l), R = curve(r);
  for (let i = 0; i < n; i++) { const q = j => rand(own, i, j), s = mix(s0, s1, (i + q(1) * .9) / n), u = mix(L(s), R(s), q(2)), z = w * (.6 + q(3) * .9), up = h * (.5 + q(4)); k.model(kind, s, u, SEA - 1.2, [z, up + 1.2, z * (.8 + q(5) * .4)], { turn: q(6) * 360, color: q(7) < .5 ? color : C.wet2, nm: 'reef rock' }); ring(k, s, u, z * .96, z * .9, { wide: 1.1 }); }
}
/** Posts out of the water, some with a lantern: a jetty's old bones, and a frame for the picture. */
export function piles(k, list, { h = 3, base = -3, t = .24, color = COLOR.post } = {}) { return k.beams(list.map(([s, u, up = h, lean = 0]) => [k.p(s, u, base), k.p(s + lean * .4, u + lean, up), t]), { color, nm: 'old piles' }); }
/** A market stall: four posts and a plank roof he can run on, `up` metres over the deck, a cloth hung before it. */
export function stall(k, s, u, y, { w = 5, d = 5, up = 3.4, cloth = C.red, base = -2.6, side = 0, nm = 'stall roof' } = {}) {
  k.beams([-1, 1].flatMap(a => [-1, 1].map(b => [k.p(s + a * (d / 2 - .3), u + b * (w / 2 - .3), base), k.p(s + a * (d / 2 - .3), u + b * (w / 2 - .3), y + up - .1), .17])), { nm: 'stall posts' });
  k.walk(s - d / 2, s + d / 2, y + up, { u, w, posts: false, nm }); drape(k, s - d / 2 - .15, u, y + up - .35, w + .5, 1.5, cloth); if (side) drape(k, s, u + side * (w / 2 + .2), y + up - .35, d + .4, 1.7, cloth, 90);
}
/** A hanging cloth, `w` wide and `h` long, its top at `y`. */
export function drape(k, s, u, y, w, h, color = C.red, turn = 0) {
  const a = k.yaw(s, turn) * DEG, n = max(2, round(w / 1.1)), v = [], ix = []; for (let i = 0; i <= n; i++) { const x = (i / n - .5) * w, f = i % 2 ? .16 : -.12; for (const [q, out] of [[0, 0], [-h * .55, .22], [-h - (i % 2 ? 0 : .28), .3]]) v.push(r3(cos(a) * x + sin(a) * (f + out)), r3(q), r3(-sin(a) * x + cos(a) * (f + out))); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const q = i * 3 + j; ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
  return k.add({ t: 'mesh', p: k.p(s, u, y), vertices: v, indices: ix, color, ...flat, castShadow: true, flatShading: true, nm: 'cloth' });
}
/** A line of small flags slung between two places (each [s, u, y]). */
export function bunting(k, a, b, { sag = 1.2, n = 9, colors = [C.red, C.yellow, C.white, C.teal] } = {}) {
  const A = k.p(...a), B = k.p(...b), at = t => A.map((v, i) => mix(v, B[i], t) - (i === 1 ? sag * 4 * t * (1 - t) : 0)), ropes = []; for (let i = 0; i < 6; i++) ropes.push([at(i / 6), at((i + 1) / 6), .04]); k.beams(ropes, { color: COLOR.rope, nm: 'flag line' });
  const dx = B[0] - A[0], dz = B[2] - A[2], l = hypot(dx, dz) || 1; for (let c = 0; c < colors.length; c++) { const v = [], ix = []; for (let i = c; i < n; i += colors.length) { const p = at((i + .5) / n), m = v.length / 3; v.push(p[0] - dx / l * .42, p[1], p[2] - dz / l * .42, p[0] + dx / l * .42, p[1], p[2] + dz / l * .42, p[0], p[1] - .95, p[2]); ix.push(m, m + 1, m + 2); } if (v.length) k.add({ t: 'mesh', p: A.map(r3), vertices: v.map((q, i) => r3(q - A[i % 3])), indices: ix, color: colors[c], ...flat, nm: 'flags' }); }
}
/** A net stretched between four poles over the water: it throws him up. */
export function netpad(k, s, u, y, { w = 6, d = 6, up = 5, color = C.white } = {}) { k.beams([-1, 1].flatMap(a => [-1, 1].map(b => [k.p(s + a * (d / 2 + .3), u + b * (w / 2 + .3), -3), k.p(s + a * (d / 2 + .5), u + b * (w / 2 + .5), y + 1.6), .2])), { nm: 'net poles' }); return k.bounce(s, u, y, { w, d, up, color, nm: 'fishing net' }); }
/** Slabs of one rock kind set by hand: [s, u, y, w, h, d, turn, color]. */
export function rocks(k, kind, list) { for (const [s, u, y, w, h, d, turn = 0, color = COLOR.rock] of list) k.model(kind, s, u, y, [w, h, d], { turn, color, nm: 'cliff' }); }
/** Several palms: [s, u, size, turn] on ground `y`. */
export function palms(k, y, list) { const Y = typeof y === 'function' ? y : () => y; for (const [s, u, z = 1.2, turn] of list) k.palm(s, u, Y(s, u) - .1, { k: z, ...(turn === undefined ? {} : { turn }) }); }

/** Falling water across his way or beside it, thin enough to see through. */
export function veil(k, s, u, y0, y1, w = 5, { turn = 0, opacity = .5, spread = 1.25, nm = 'veil of water' } = {}) {
  const v = [], ix = [], n = 7, m = 6, a = k.yaw(s, turn) * DEG, own = k.seed++;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, x = (i / m - .5) * w * mix(1, spread, t), out = 1.1 * Math.sqrt(t) + (rand(own, i) - .5) * .6; v.push(r3(cos(a) * x + sin(a) * out), r3((y0 - y1) * t), r3(-sin(a) * x + cos(a) * out)); }
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const q = j * (m + 1) + i; ix.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); }
  return k.add({ t: 'mesh', p: k.p(s, u, y1), vertices: v, indices: ix, color: '#e9f8fb', emissive: '#7f9da6', opacity, ...flat, flatShading: true, nm });
}
/** A hut on legs over the water: like k.hut, with posts down to the bottom. `y` is the height of the deck beside it. */
export function stilthut(k, s, u, y, { kind = 'treehousecrabshack', size = 1, turn = 0, color = COLOR.hut, sunk = .9, box = .72, deep = -3.2 } = {}) {
  const z = SIZE[kind].map(v => v * size); k.hut(s, u, y - sunk * size, { kind, k: size, turn, color, box });
  const a = turn * DEG, at = (x, d) => [s + sin(a) * x - cos(a) * d, u + cos(a) * x + sin(a) * d], list = []; for (const x of [-.36, 0, .36]) for (const d of [-.36, .36]) { const [p, q] = at(x * z[0], d * z[2]); list.push([k.p(p, q, deep), k.p(p, q, y - sunk * size + .5), .22]); } k.beams(list, { nm: 'hut posts' });
}
/** Lantern posts along a jetty. */
export function lamps(k, list, y, z = 1) { for (const [s, u] of list) k.model('baylamp', s, u, y, [.9 * z, 4.8 * z, .8 * z], { turn: u > 0 ? 180 : 0, color: COLOR.post, nm: 'lantern' }); }
/** The cliff again, with both its colours free and nothing behind it unless asked: slabs `u` out along one side, from `base`, `h` high. */
export function wall(k, s0, s1, { side = -1, u = 9, h = 20, base = -1, step = 10.5, back = false, green = .6, color = COLOR.rock, color2 = COLOR.rock2, size = 1, kind = 'sunnycliff', sway = 24, nm = 'cliff' } = {}) {
  const U = curve(u), H = curve(h), B = curve(base), own = k.seed++, n = max(1, round((s1 - s0) / (step * size)));
  for (let i = 0; i <= n; i++) {
    const s = mix(s0, s1, i / n), r = q => rand(own, i, q), high = H(s) * (.82 + r(1) * .32), w = (13.5 + r(2) * 4) * size, d = (8 + r(3) * 3) * size, out = side * (U(s) + d * .34 + r(4) * 1.4 * size), lo = B(s);
    k.model(kind, s, out, lo, [w, high, d], { turn: side * -90 + (r(5) - .5) * sway, color: i % 3 === 1 ? color2 : color, nm });
    if (back && i % 2 === 0) k.model(i % 4 ? 'custardgorgecliff' : 'sunnycliff', s + 4, side * (U(s) + (21 + r(6) * 5) * size), lo, [(38 + r(7) * 10) * size, high * (1.12 + r(8) * .42), (26 + r(9) * 6) * size], { turn: side * -90 + (r(10) - .5) * 18, color: color2, nm: `${nm} behind` });
    if (r(11) < green) { const top = lo + high * .96; if (r(12) < .5) k.palm(s + r(13) * 4 - 2, out + side * 1.6, top - .6, { k: .8 + r(14) * .5, turn: side * -90 + (r(15) - .5) * 120 }); else k.model('mapbanana', s + r(13) * 5 - 2.5, out + side * .8, top - .7, .9 + r(14) * .8, { turn: r(15) * 360, color: COLOR.bush, nm: 'broad leaves' });
      if (r(16) < .6) k.model('bayvine', s + r(17) * 6 - 3, side * (U(s) - .2 + r(4) * 1.4 * size), lo + high * (.5 + r(18) * .2), [3.4, high * .3, 1.6], { turn: side * -90 + (r(19) - .5) * 20, color: COLOR.vine, nm: 'hanging vine' }); }
  }
}
/** A face of rock across his way with a mouth in it `gap` wide and `clear` high; the rock behind stands clear of what lies inside. */
export function mouth(k, s, y, { left = 40, right = 34, h = 26, gap = 12, clear = 11, deep = 11, color = COLOR.rock, color2 = COLOR.rock2, low = .5, sink = 3, green = .7, lintel = 0, behind = true, nm = 'headland' } = {}) {
  const own = k.seed++, r = (i, q) => rand(own, i, q); k.model('treehousecavearch', s, 0, y - 3.2, [gap * 2.5, clear * 1.62, deep], { color: color2, nm: 'mouth' });
  for (const [side, far] of [[-1, left], [1, right]]) { const n = max(1, round((far - gap / 2) / 12.5));
    for (let i = 0; i < n; i++) { const q = i + (side > 0 ? 20 : 0), u = side * (gap / 2 + 7.2 + i * 12.5), fall = side > 0 ? 1 - low * (i / n) ** 1.2 : 1, high = h * fall * (.86 + r(q, 1) * .26);
      k.model('sunnycliff', s + r(q, 3) * 2 + 2.5, u, y - sink, [15 + r(q, 2) * 4, high, 9 + r(q, 4) * 4], { turn: side * -(8 + i * 9) + (r(q, 5) - .5) * 14, color: i % 2 ? color : color2, nm });
      if (behind) k.model('custardgorgecliff', s + 17, side * (gap / 2 + 20 + i * 15), y - sink, [32, high * (1.02 + r(q, 6) * .2), 22], { turn: side * 90, color: i % 2 ? color2 : color, nm: `${nm} behind` });
      if (r(q, 7) < green) k.palm(s + 6 + r(q, 8) * 5, u, y - sink + high * .95, { k: .8 + r(q, 9) * .5 }); } }
  if (lintel) { k.model('custardgorgecliff', s + 9, 0, y + clear + 1.2, [gap * 2.7, lintel, 20], { color, nm: `${nm} over the way` }); if (green) k.palm(s + 5, -3, y + clear + lintel, { k: 1.1 }); }
  if (green) for (const [u, d] of [[gap * .33, 7], [-gap * .38, 6]]) k.model('bayvine', s - deep * .32, u, y + clear - d + 1.4, [3.8, d, 2], { color: COLOR.vine, nm: 'hanging vine' });
}
/** Falling water beside his way, white and thick. */
export const fall = (k, s, u, y0, y1, w = 5, o = {}) => veil(k, s, u, y0, y1, w, { turn: u < 0 ? 90 : -90, opacity: .9, nm: 'waterfall', ...o });
/** A round spar from one place to another ([s, u, y] each): a mast he runs up, a yard, a trunk. */
export function spar(k, a, b, d = 1.5, { color = COLOR.trunk, solid = true, n = 8, d1 = d, nm = 'mast' } = {}) {
  const A = k.p(...a), B = k.p(...b), v = B.map((q, i) => q - A[i]), L = hypot(...v), f = v.map(q => q / L), w = hypot(f[0], f[2]) || 1, x = [f[2] / w, 0, -f[0] / w], y = [f[1] * x[2], f[2] * x[0] - f[0] * x[2], -f[1] * x[0]], P = [], ix = [], m = max(1, round(L / 6));
  if (y[1] < 0) y.forEach((_, i) => { y[i] *= -1; x[i] *= -1; });
  for (let j = 0; j <= m; j++) { const t = j / m, r = mix(d, d1, t) / 2; for (let i = 0; i < n; i++) { const q = (i + .5) / n * 2 * PI, c = cos(q) * r, e = sin(q) * r; for (let z = 0; z < 3; z++) P.push(r3(v[z] * t + x[z] * c + y[z] * e)); } }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = j * n + i, q = j * n + (i + 1) % n; ix.push(p, q, p + n, q, q + n, p + n); }
  for (let i = 1; i + 1 < n; i++) { ix.push(0, i + 1, i); const e = m * n; ix.push(e, e + i, e + i + 1); }
  return k.add({ t: 'mesh', p: A, vertices: P, indices: ix, tex: 'solid', color, flatShading: true, solid, doubleSided: true, edgeGrinding: false, nm });
}
/** A sea stack: slabs of cliff in a ring `r` about a core, trees on its head, surf at its foot. */
export function sister(k, s, u, { r = 10, h = 28, base = -6, color = COLOR.rock, color2 = COLOR.rock2, n = 7, trees = 3, foam = true, nm = 'sea stack' } = {}) {
  const own = k.seed++, q = (...v) => rand(own, ...v), turn = q(0) * 6;
  for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + turn, d = r * .72, R = r - d * .36, w = 2 * PI * r / n * (1.25 + q(i, 1) * .25), high = h * (.86 + q(i, 2) * .26); k.model('sunnycliff', s + sin(a) * R, u + cos(a) * R, base, [w, high, d], { turn: a / DEG + 90 + (q(i, 3) - .5) * 16, color: i % 3 === 1 ? color2 : color, nm }); }
  k.model('custardgorgecliff', s, u, base, [r * 1.7, h * .97, r * 1.7], { turn: q(9) * 90, color: color2, nm: `${nm} core` });
  for (let i = 0; i < trees; i++) { const a = i / trees * 2 * PI + 1 + turn, R = r * .5; k.palm(s + sin(a) * R, u + cos(a) * R, base + h * .95, { k: 1 + q(i, 5) * .6 }); k.model('mapbanana', s + sin(a + 1) * r * .66, u + cos(a + 1) * r * .66, base + h * .93, 1.1 + q(i, 6) * .7, { turn: q(i, 7) * 360, color: COLOR.bush, nm: 'broad leaves' }); }
  if (foam) ring(k, s, u, r * 2.16, r * 2.16, { wide: 2.6 });
}
/** Still water higher than the sea, which he can swim in: pale floor, swimming water, and one sheet of bright water over it (without `swimDepth` of its own: the game cuts such water into small triangles, and then hairline cracks run across it). */
export function pond(k, s0, s1, l, r, y, { deep = 3, floor = C.pale, color = '#93dde0', opacity = .8, ...more } = {}) {
  lagoon(k, s0 - 1, s1 + 1, s => curve(l)(s) - 1, s => curve(r)(s) + 1, { y: y - deep, color: floor, ...more }); k.swim(s0, s1, l, r, { y, depth: 6, nm: 'pool' });
  const L = curve(l), R = curve(r), n = max(1, ceil((s1 - s0) / 4)), o = k.p((s0 + s1) / 2, 0, y), v = [], ix = []; for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n); for (const u of [L(s), R(s)]) { const q = k.p(s, u, y); v.push(r3(q[0] - o[0]), 0, r3(q[2] - o[2])); } }
  for (let i = 0; i < n; i++) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, color, opacity, nm: 'pool water', ...flat });
}
/** A deck hung on four ropes from whatever is above it. */
export function hung(k, s0, s1, y, { u = 0, w = 5, up = 9.4, ...o } = {}) { W(k, s0, s1, y, { u, w, posts: false, nm: 'hanging deck', ...o }); const Y = line(y); k.beams([s0 + .4, s1 - .4].flatMap(s => [-1, 1].map(q => [k.p(s, u + q * (w / 2 - .15), Y(s) - .2), k.p(s, u + q * (w / 2 + .5), Y(s) + up), .07])), { color: COLOR.rope, nm: 'hanging ropes' }); }
/** A mangrove: a broad tree on a tent of roots in the water. */
export function mangrove(k, s, u, { r = 4.6, up = 3.2, size = 1, color = '#5d9150', n = 7, turn = rand('mg', s, u) * 360, bark = '#8d7358', deep = -2.2 } = {}) {
  const list = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + turn * DEG, q = .85 + rand('mr', s, u, i) * .35, at = (R, y) => k.p(s + sin(a) * R, u + cos(a) * R, y); list.push([at(.35, up + .5), at(r * .58 * q, up * .62), .46], [at(r * .56 * q, up * .66), at(r * q, deep), .36]); }
  k.beams(list, { color: bark, nm: 'mangrove roots' }); k.model('countryumbrellapine', s, u, up - .5, [16 * size, 11.5 * size, 15 * size], { turn, color, nm: 'mangrove' });
}
/** A bank of sand along `mid`, `w` wide on either side, with channels [[from, to], …] washed through it; gives its height. */
export function sandbar(k, s0, s1, mid, w, channels, { top = .75, deep = -2.2, out = 22 } = {}) {
  const M = curve(mid), H = curve(w), cut = s => channels.reduce((q, [a, b]) => max(q, smooth((s - a + 2.5) / 5) * smooth((b + 2.5 - s) / 5)), 0), Y = (s, u) => { const d = abs(u - M(s)), z = H(s) * (1 + .18 * sin(s * .31)), t = smooth((d - z * .55) / (z * 1.1)); return mix(mix(top, SEA - 1.1, cut(s)), deep, t) + .06 * sin(s * .5 + u); };
  skin(k, s0, s1, s => M(s) - out, s => M(s) + out, Y, { cuts: 26, step: 2.4, nm: 'sandbar', beachSand: true, tint: (s, u, y) => [['#cdbb8a', .75 * smooth((.25 - y) / .5)], [C.pale, smooth((-.5 - y) / .5)]] }); return Y;
}
/** A round tower of sand (or anything): battlements, a flag. */
export function tower(k, s, u, y, { r = 3, h = 8, color = COLOR.sand, color2 = COLOR.wetsand, teeth = 8, flag, cone = false, solid = true } = {}) {
  const nm = 'sand tower', more = { solid, castShadow: true, flatShading: true, doubleSided: false }; lathe(k, s, u, y, [[r * 1.16, -.5], [r * 1.1, h * .06], [r, h * .1], [r * .96, h * .8], [r * 1.14, h * .86], [r * 1.14, h], [.01, h]], { n: 14, color, nm, ...more });
  for (let i = 0; i < teeth; i++) { const a = (i + .5) / teeth * 2 * PI; k.add({ t: 'platform', p: k.p(s + sin(a) * r, u + cos(a) * r, y + h + .5), s: [r * .42, 1, .7], yaw: k.yaw(s, a / DEG + 90), tex: 'solid', color: color2, edgeGrinding: false, solid, nm: 'battlement' }); }
  if (cone) lathe(k, s, u, y + h, [[r * .82, 0], [.05, r * 2]], { n: 12, color: typeof cone === 'string' ? cone : color2, nm: 'tower roof', castShadow: true }); if (flag) { const t = y + h + (cone ? r * 2 : 0); k.beams([[k.p(s, u, t - .4), k.p(s, u, t + 3.4), .13]], { nm: 'flag pole' }); drape(k, s, u + .95, t + 3.3, 1.8, 1.2, flag); }
}
/** A giant's bucket, and the spade stuck in the sand beside it. */
export function bucket(k, s, u, y, { r = 3, h = 6, color = C.red, color2 = C.yellow } = {}) {
  lathe(k, s, u, y - .4, [[r * .74, 0], [r, h], [r * 1.1, h], [r * 1.1, h * 1.07], [r * .94, h * 1.07], [r * .9, h * .9], [.01, h * .88]], { n: 16, color, nm: 'bucket', castShadow: true, flatShading: false });
  const at = i => { const a = i / 8 * PI; return k.p(s, u + cos(a) * r * 1.06, y + h * .92 + sin(a) * r * 1.1); }; k.beams(Array.from({ length: 8 }, (_, i) => [at(i), at(i + 1), .28]), { color: C.white, nm: 'bucket handle' });
}
export function spade(k, s, u, y, { h = 9, lean = 1.6, color = C.teal, color2 = C.yellow } = {}) { k.beams([[k.p(s, u, y + 1.6), k.p(s, u + lean, y + h), .55], [k.p(s - 1.2, u + lean, y + h), k.p(s + 1.2, u + lean, y + h), .6]], { color: color2, nm: 'spade' }); k.add({ t: 'platform', p: k.p(s, u - .1, y + 1), s: [.5, 4.4, 3.4], yaw: k.yaw(s), tex: 'solid', color, solid: false, edgeGrinding: false, nm: 'spade blade' }); }
/** Cliffs out in the world instead of along the course: the land behind a bay. `pts` are [x, z] in metres, in the direction of travel; the face looks to the right of that way. */
export function mainland(k, pts, { h = 30, base = -4, size = 1.35, step = 12, green = .8, color = COLOR.rock, color2 = COLOR.rock2 } = {}) {
  const own = k.seed++, seg = []; let all = 0; for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], l = hypot(q[0] - p[0], q[1] - p[1]); seg.push({ p, q, l, from: all }); all += l; } const n = round(all / (step * size)), H = curve(h), decor = (dkind, p, s, yaw, c, nm) => k.add({ t: 'decor', dkind, p: p.map(r3), s: s.map(r3), yaw: r3(yaw), scenerySolid: false, solid: false, color: c, nm });
  for (let i = 0; i <= n; i++) {
    const r = q => rand(own, i, q), d = all * i / n, g = seg.find(v => d <= v.from + v.l + .001) ?? seg.at(-1), t = (d - g.from) / g.l, x = mix(g.p[0], g.q[0], t), z = mix(g.p[1], g.q[1], t), a = Math.atan2(g.p[0] - g.q[0], g.p[1] - g.q[1]), right = [cos(a), -sin(a)], deg = a / DEG, high = H(d) * (.8 + r(1) * .36), back = m => [x - right[0] * m, z - right[1] * m];
    decor('sunnycliff', [x, base, z], [(14 + r(2) * 5) * size, high, (9 + r(3) * 3) * size], deg + 90 + (r(4) - .5) * 26, i % 3 === 1 ? color2 : color, 'mainland');
    if (i % 2 === 0) { const [bx, bz] = back(20 * size); decor('custardgorgecliff', [bx, base, bz], [44 * size, high * (1.15 + r(5) * .4), 28 * size], deg + 90 + (r(6) - .5) * 16, color2, 'mainland behind'); }
    if (r(7) < green) { const q = 1.1 + r(8) * .7, yaw = r(9) * 360, [px, pz] = back(2 + r(10) * 5), y = base + high * .95; decor('baytrunk', [px, y - .2, pz], SIZE.baytrunk.map(v => v * q), yaw, COLOR.trunk, 'palm trunk'); decor('baycrown', [px + cos(yaw * DEG) * .65 * q, y - .2 + 7 * q, pz - sin(yaw * DEG) * .65 * q], SIZE.baycrown.map(v => v * q), yaw, COLOR.leaf, 'palm crown'); }
  }
}
/** What lies behind white water: a niche in the rock with gold in it, and the fall that hides it. `u` is the niche; the water falls on the course's side of it. */
export function cache(k, s, u, y, { w = 9, h = 7.4, y1 = 20, wide = 5, out = 3.4, color = COLOR.rock2, low = SEA } = {}) {
  const side = Math.sign(u); k.model('treehousecavearch', s, u, y - .8, [w, h, 5.4], { turn: side * -90, color, nm: 'niche' }); k.model('crowntreasurehoard', s, u + side * .8, y, [3, 2.2, 2.4], { turn: side * -90, color: C.yellow, nm: 'gold behind the water' }); fall(k, s, u - side * out, low, y1, wide);
}
/** A shallow pipe across the way (recipes/board.mjs, "the pop"): he rolls in at `lip`, is thrown up on the far side and comes down just behind it, with no button and at any speed; runners run through. Any heading. The floor before it ends at `from`, the floor behind it begins at `to`. */
export function pop(k, lip, y, { rise = 3, arc = 60, half = 1.5, deck = 1.5, len = 9, color = COLOR.pipe, nm = 'pop pipe', ...more } = {}) {
  const A = arc * DEG, reach = rise * sin(A) + half, up = rise * (1 - cos(A)), mid = lip + reach, out = mid + reach, a = k.p(mid, -len / 2, y - up), b = k.p(mid, len / 2, y - up);
  k.add({ t: 'vertramp', vkind: 'half', p: a, pts: [[0, 0, 0, 0], [r3(b[0] - a[0]), r3(b[2] - a[2]), 0, 0]], w: half, rise, arc, arcSteps: 14, deck, rails: false, tex: 'solid', color, nm, ...more });
  return { from: r3(lip - deck), out: r3(out), to: r3(out + deck) };
}
/** A wall round the outside of a bend (recipes/board.mjs, "bend wall"), here on a road that falls: `y` is the road's height along the course, `side` 1 the sea side of a left bend. He rides up it and comes back down. */
export function bendwall(k, s0, s1, side, y, { u = 3.5, rise = 3, arc = 86, deck = 1.2, color = COLOR.pipe, nm = 'bend wall', ...more } = {}) {
  const Y = line(y), n = max(2, round((s1 - s0) / 4)), S = Array.from({ length: n + 1 }, (_, i) => side > 0 ? s1 + (s0 - s1) * i / n : s0 + (s1 - s0) * i / n), o = k.p(S[0], side * u, Y(S[0]));
  return k.add({ t: 'vertramp', vkind: 'quarter', p: o, pts: S.map(s => { const q = k.p(s, side * u, Y(s)); return [r3(q[0] - o[0]), r3(q[2] - o[2]), 0, r3(q[1] - o[1])]; }), curve: 'corner', w: 0, rise, arc, arcSteps: 16, deck, rails: true, hangLock: true, tex: 'solid', color, nm, ...more });
}
