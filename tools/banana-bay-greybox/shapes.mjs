// Banana Bay as fourteen postcards: a massing. Every place is a function; `m` counts metres from the start of that place.
import { Coast, COLOR, SEA, SIZE, curve, line, mix, smooth, clamp, rand, r3 } from './coast.mjs';
export const DEG = Math.PI / 180, TAU = Math.PI * 2;

// ------------------------------------------------------------------ colours --
export const C = {
  bone: '#f0e7d0', dune: '#efe3c0', wet: '#8a6b54', wet2: '#735844', orange: '#dd9560', orange2: '#c87f4e', turf: '#a5bd72', turf2: '#8fab62', cream: '#e6c998', cream2: '#d3b07c',
  blue: '#8ba0a0', blue2: '#738a8d', violet: '#6f5b74', violet2: '#5c4a63', chalk: '#ece6d8', chalk2: '#d9d0bd', tar: '#6d4e3a', tar2: '#5a4030', basalt: '#6a7385', basalt2: '#545c6e', clay: '#c9704a', clay2: '#b05c3b', brown: '#a86f55', brown2: '#8d5a46',
  gold: '#efc873', gold2: '#dcae5c', banana: '#f4cb3a', peel: '#fbf1cd', lagoon: '#69d2c6', ink: '#1f5f8f', foam: '#f4fbfb', lamp: '#ffd489', red: '#d9503c', timber: '#c99a63', timber2: '#a9794a',
};

// ------------------------------------------------------------------ vectors --
export const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, t) => a.map(v => v * t), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
export const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
/** A place to build in: gives the world point of [right, up, forward], turned, rolled (+ lifts the right side) and pitched (+ lifts the front). */
export const frame = (k, s, u, y, { turn = 0, roll = 0, pitch = 0 } = {}) => {
  const o = k.p(s, u, y), h = k.yaw(s, turn) * DEG, cr = Math.cos(roll * DEG), sr = Math.sin(roll * DEG), cp = Math.cos(pitch * DEG), sp = Math.sin(pitch * DEG);
  return ([x, v, f]) => { const a = x * cr - v * sr, b = x * sr + v * cr, c = f * cp - b * sp, d = f * sp + b * cp; return [o[0] + Math.cos(h) * a - Math.sin(h) * c, o[1] + d, o[2] - Math.sin(h) * a - Math.cos(h) * c]; };
};
export const arc3 = (a, b, c, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return add(add(mul(a, (1 - t) ** 2), mul(b, 2 * t * (1 - t))), mul(c, t * t)); });

// ------------------------------------------------------------------- skins --
/** Rings of world points (all the same number) become one smooth skin. */
export function loft(k, rings, { closed = true, caps = true, color = COLOR.rock, flat = false, solid = false, nm = 'shape', ...more } = {}) {
  const o = rings[0][0].map(r3), n = rings[0].length, v = [], ix = [], m = closed ? n : n - 1;
  for (const ring of rings) for (const p of ring) v.push(...p.map((q, i) => r3(q - o[i])));
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < m; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
  if (caps && closed) for (const [j, flip] of [[0, 1], [rings.length - 1, 0]]) { const c = mul(rings[j].reduce(add), 1 / n), q = v.length / 3; v.push(...c.map((w, i) => r3(w - o[i]))); for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(...(flip ? [q, b, a] : [q, a, b])); } }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color, flatShading: flat, doubleSided: true, solid, edgeGrinding: false, nm, ...more });
}
/** A round thing with a changing thickness along a line of world points: tusk, mast, root, trunk. */
export function tube(k, path, rad, { sides = 9, ...more } = {}) {
  const R = typeof rad === 'function' ? rad : () => rad, n = path.length; let N = null;
  return loft(k, path.map((p, i) => {
    const t = norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
    N = norm(N ? sub(N, mul(t, dot(N, t))) : (up => sub(up, mul(t, dot(up, t))))(Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]));
    const B = cross(t, N), r = Math.max(.02, R(i / (n - 1)));
    return Array.from({ length: sides }, (_, q) => { const a = q / sides * TAU; return add(p, add(mul(B, Math.cos(a) * r), mul(N, Math.sin(a) * r))); });
  }), more);
}
/** A soft lump, `size` [right, up, forward], built in a frame about [x, y, z] of that frame. */
export function lump(k, F, c, size, { rough = .06, n = 14, m = 9, pow = 1, seed = 1, ...more } = {}) {
  const sg = (v, e) => Math.sign(v) * Math.abs(v) ** e, rings = [];
  for (let j = 0; j <= m; j++) { const f = -Math.PI / 2 + Math.PI * mix(.03, .97, j / m); rings.push(Array.from({ length: n }, (_, i) => { const e = i / n * TAU, q = 1 + (rand('lump', seed, i, j) - .5) * 2 * rough; return F([c[0] + sg(Math.cos(f), pow) * sg(Math.cos(e), pow) * size[0] / 2 * q, c[1] + sg(Math.sin(f), pow) * size[1] / 2 * q, c[2] + sg(Math.cos(f), pow) * sg(Math.sin(e), pow) * size[2] / 2 * q]); })); }
  return loft(k, rings, more);
}
/** A flat or bent sheet through a grid of world points: sail, roof, flag, water. */
export const sheet = (k, rows, more) => loft(k, rows, { closed: false, caps: false, ...more });

// ------------------------------------------------------------------- parts --
/** A model anywhere in the world. */
export const put = (k, dkind, p, size, yaw, color, nm = dkind) => k.add({ t: 'decor', dkind, p: p.map(r3), s: size.map(r3), yaw: r3(yaw), scenerySolid: false, solid: false, color, nm });
/** Writes down where he lands, for check.mjs: `by` is how he gets there. */
export const land = (k, s0, s1, y0, y1 = y0, more = {}) => { (k.floors ??= []).push({ s0, s1, y0, y1, u: 0, w: 5, by: 'hop', sec: k.group, ...more }); };
/** A boardwalk he runs on, written down. */
export function board(k, s0, s1, y, o = {}) { const { by, note = true, ...m } = o, Y = line(y), U = curve(m.u ?? 0); if (note) land(k, s0, s1, Y(s0), Y(s1), { u: U((s0 + s1) / 2), w: m.w ?? 6.4, by: by ?? 'hop', kind: 'boards' }); return k.walk(s0, s1, y, { u: 0, ...m }); }
/** A loose board: it shakes for 1.3 s before it drops. */
export const loose = (k, s, u, y, o = {}) => k.plank(s, u, y, { shake: 1.3, ...o });
/** Boards that lie ACROSS the way at `s`, from `u0` to `u1`. */
export function pier(k, s, u0, u1, y, { w = 5, base = -2.6, color = COLOR.board, posts = true, nm = 'cross pier', ...more } = {}) {
  const o = k.p(s, u0, y), n = Math.max(1, Math.round(Math.abs(u1 - u0) / 4)), pts = Array.from({ length: n + 1 }, (_, i) => { const q = k.p(s, mix(u0, u1, i / n), y); return [r3(q[0] - o[0]), r3(q[2] - o[2]), 0, 0]; });
  return k.add({ t: 'woodpath', p: o, pts, w, widths: pts.map(() => w), structureStyle: 'beach', rails: false, supports: posts, scaffold: posts, terrainSupports: false, supportBaseY: base, supportDepth: 5, spacing: .72, baySpacing: 4.4, tex: 'plank', color, nm, ...more });
}
/** A solid post of any outline with a flat top at `y`: `n` sides, `r` (or [across, along]) in radius, `deep` downwards. */
export function drum(k, s, u, y, r, { n = 14, deep = 4, color = COLOR.cap, spin = 0, wob = .04, by = 'hop', note = true, nm = 'round stone', ...more } = {}) {
  const [a, b] = Array.isArray(r) ? r : [r, r], own = k.seed++, pts = Array.from({ length: n }, (_, i) => { const e = -(i + spin) / n * TAU, q = 1 + (rand(own, i) - .5) * 2 * wob; return [r3(Math.cos(e) * a * q), r3(Math.sin(e) * b * q)]; });
  if (note) land(k, s - b, s + b, y, y, { u, w: 2 * a, by, kind: nm });
  return k.add({ t: 'platform', p: k.p(s, u, y - deep / 2), s: [2 * a, deep, 2 * b], pts: k.turned(pts, k.at(s).h), tex: 'solid', color, edgeGrinding: false, nm, ...more });
}
/** A palm drawn as one stroke: from its foot to its head, `ds` on, `du` across and `h` up. */
export function leanpalm(k, s, u, y, { ds = 0, du = 3, h = 9, r = .55, crown = 1.15, bend = .62, leaf = COLOR.leaf, nuts = false, trunk = COLOR.trunk } = {}) {
  const F = frame(k, s, u, y), a = F([0, -.4, 0]), c = F([du, h, ds]), b = F([du * (1 - bend) * .5, h * .72, ds * (1 - bend) * .5]), path = arc3(a, b, c, 14);
  tube(k, path, t => r * mix(1.35, .62, smooth(t * 1.15)) * (1 + .1 * ((t * 14) % 1)) + (t < .06 ? r * .5 : 0), { sides: 8, color: trunk, nm: 'palm trunk' });
  put(k, 'baycrown', add(c, [0, -1.05 * crown, 0]), SIZE.baycrown.map(v => v * crown), k.yaw(s, rand('lp', s, u) * 360), leaf, 'palm crown');
  if (nuts) for (let i = 0; i < 3; i++) { const e = i / 3 * TAU; lump(k, F, [du + Math.cos(e) * .5 * crown, h - .55 * crown, ds + Math.sin(e) * .5 * crown], [.7, .75, .7].map(v => v * crown), { color: '#8a5f3c', n: 8, m: 5, nm: 'coconut' }); }
  return c;
}
/** A wall of rock along one side made of any model, its top at a height over the sea: `kinds` [name, …], `cols` two colours. */
export function crag(k, s0, s1, { side = -1, u = 9, top = 22, base = -2, step = 11, w = 15, d = 9, kinds = ['sunnycliff'], cols = [COLOR.rock, COLOR.rock2], back = true, green = 0, jig = .14, over = 0, backs = ['custardgorgecliff'], nm = 'rock wall' } = {}) {
  const U = curve(u), T = curve(top), B = curve(base), own = k.seed++, n = Math.max(1, Math.round((s1 - s0) / step));
  for (let i = 0; i <= n; i++) {
    const s = mix(s0, s1, i / n), q = j => rand(own, i, j), b = B(s), hi = (T(s) - b) * (1 - jig + q(1) * jig * 2), uu = side * (U(s) + d * .36 + q(2) * 1.5 - over);
    k.model(kinds[i % kinds.length], s, uu, b, [w * (.95 + q(3) * .25), hi, d * (.9 + q(4) * .3)], { turn: side * -90 + (q(5) - .5) * 20, color: cols[i % 3 === 1 ? 1 : 0], nm });
    if (back && i % 2 === 0) k.model(backs[(i >> 1) % backs.length], s + step * .4, side * (U(s) + 20 + q(6) * 5), b, [w * 2.7, hi * (1.1 + q(7) * .35), 26], { turn: side * -90 + (q(8) - .5) * 16, color: cols[1], nm: `${nm} behind` });
    if (q(9) < green) { if (q(10) < .5) k.palm(s + q(11) * 3, uu + side * 1.4, b + hi * .95 - .5, { k: .8 + q(12) * .5 }); else k.model('mapbanana', s + q(11) * 4 - 2, uu, b + hi * .95 - .6, 1 + q(12) * .8, { turn: q(13) * 360, color: COLOR.bush, nm: 'broad leaves' }); if (q(14) < .6) k.model('bayvine', s + q(15) * 5 - 2.5, side * (U(s) - over - .2), b + hi * (.55 + q(16) * .2), [3.6, hi * .28, 1.6], { turn: side * -90, color: COLOR.vine, nm: 'hanging vine' }); }
  }
}
/** A bank (dune, turf, clay) along one side: a smooth ridge `h` metres over `y`, from `u0` out to `u1`. It hides the road behind it. */
export function bank(k, s0, s1, side, { u0 = 7, u1 = 26, h = 4, y = 1.6, color = C.dune, rough = .35, taper = 12, nm = 'dune', sand = true } = {}) {
  const Y = curve(y), H = curve(h), A = curve(u0), B = curve(u1), own = k.seed++, f = (s, t) => { const e = smooth((s - s0) / taper) * smooth((s1 - s) / taper), wave = 1 + rough * (Math.sin(s * .21 + own) * .5 + Math.sin(s * .093 + own * 2.1) * .5); return Y(s) - .5 + (H(s) * wave * e + .5) * smooth(t / .42) * (1 - .25 * smooth((t - .6) / .4)) - (t >= .999 ? 3 : 0); };
  const [l, r] = side < 0 ? [s => -B(s), s => -A(s)] : [A, B];
  return k.ground(s0, s1, l, r, (s, u) => f(s, (Math.abs(u) - A(s)) / (B(s) - A(s))), { color, cuts: 9, step: 4, sand, nm });
}
/** A sheet of coloured water a hand over the sea: lagoon, pool, ink. */
export const pool = (k, s0, s1, l, r, color = C.lagoon, { y = SEA + .05, opacity = .8, nm = 'lagoon' } = {}) => k.ground(s0, s1, l, r, () => y, { color, cuts: 1, step: 8, sand: false, solid: false, opacity, castShadow: false, nm });
/** A lamp that glows. */
export function lamp(k, s, u, y, { size = 1, post = 0 } = {}) { const F = frame(k, s, u, y); lump(k, F, [0, 0, 0], [.8 * size, 1.05 * size, .8 * size], { color: C.lamp, emissive: '#ffb648', n: 8, m: 5, rough: 0, castShadow: false, nm: 'lamp' }); if (post) k.beams([[F([0, -post, 0]), F([0, -.4 * size, 0]), .13], [F([-.5 * size, .62 * size, 0]), F([.5 * size, .62 * size, 0]), .12]], { nm: 'lamp post' }); }
/**
 * A wooden boat in a frame: `L` long, `B` wide, `D` deep. `from`…`to` (-1 stern … 1 bow) says how much of it there is; its gunwale is at height 0
 * amidships. Gives the frame back for its mast and sail.
 */
export function boat(k, F, { L = 11, B = 4.4, D = 2.1, from = -1, to = 1, color = COLOR.hull, trim = C.red, sheer = .22, ribs = 0, skin = true, seats = 3, nm = 'boat' } = {}) {
  const half = t => B / 2 * (t < 0 ? 1 - .42 * Math.abs(t) ** 2.6 : Math.max(.02, 1 - t ** 2.3)), rise = t => D * sheer * (t > 0 ? 2.1 * t * t : 1.1 * t * t), keel = t => -D * (t > .55 ? 1 - .75 * smooth((t - .55) / .45) : 1);
  const at = (t, a, out = 0) => { const b = half(t) + out, x = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .75 * b, up = Math.abs(a) / (Math.PI / 2); return F([x, mix(keel(t) - out, rise(t), up ** 2.2), t * L / 2]); };
  const T = Array.from({ length: 17 }, (_, i) => mix(from, to, i / 16)), ring = (t, out = 0) => Array.from({ length: 13 }, (_, i) => at(t, mix(-Math.PI / 2, Math.PI / 2, i / 12), out));
  if (skin) { sheet(k, T.map(t => ring(t)), { color, nm }); if (from <= -.99) sheet(k, [ring(-1), ring(-1).map(() => F([0, -D * .3, -L / 2]))], { color, nm: `${nm} stern` }); }
  for (const q of [-1, 1]) tube(k, T.map(t => at(t, q * Math.PI / 2, .06)), .028 * D + .1, { sides: 6, color: trim, nm: `${nm} rail` });
  for (let i = 0; i < ribs; i++) { const t = mix(from + .06, to - .08, i / Math.max(1, ribs - 1)); tube(k, ring(t, .12).map((p, j, all) => j === 0 || j === all.length - 1 ? add(p, [0, D * .16, 0]) : p), .05 * D + .1, { sides: 5, color: C.timber2, nm: `${nm} rib` }); }
  if (seats) k.beams(Array.from({ length: seats }, (_, i) => { const t = mix(-.6, .45, i / Math.max(1, seats - 1)); return [F([-half(t) * .96, -.22 * D, t * L / 2]), F([half(t) * .96, -.22 * D, t * L / 2]), .16]; }), { color: C.timber2, nm: `${nm} thwart` });
  return F;
}
/** Posts, beams and two roof planes over the way, from `s0` to `s1`: a gable that he goes under. */
export function gable(k, s0, s1, y, { half = 10, eave = 7.4, ridge = 12.5, u = 0, color = C.red, post = COLOR.post, foot = -2.6, bays = 3, nm = 'shed' } = {}) {
  const list = []; for (let i = 0; i <= bays; i++) { const s = mix(s0, s1, i / bays), P = (uu, h) => k.p(s, u + uu, h); for (const q of [-1, 1]) list.push([P(q * half, foot), P(q * half, y + eave), .3], [P(q * half, y + eave - 2.4), P(q * (half - 3.2), y + eave + (ridge - eave) * .3), .16], [P(q * (half + 1.2), y + eave - .5), P(0, y + ridge), .2]); list.push([P(-half, y + eave), P(half, y + eave), .2], [P(0, y + eave), P(0, y + ridge), .16]); }
  k.beams(list, { color: post, nm: `${nm} frame` });
  for (const q of [-1, 1]) sheet(k, Array.from({ length: 7 }, (_, i) => Array.from({ length: 5 }, (_, j) => k.p(mix(s0 - 1.6, s1 + 1.6, i / 6), u + q * mix(0, half + 2, j / 4), y + mix(ridge + .3, eave - .7, j / 4) + (i % 2 ? .12 : 0)))), { color, flat: true, nm: `${nm} roof` });
}
/** A house on legs with a flat roof he runs over: walls, corner posts, a cloth edge. */
export function flatroof(k, s0, s1, u, y, { w = 7, base = -2.6, wall = COLOR.hut, cloth = COLOR.cloth, floor = 2.2, by = 'drop' } = {}) {
  board(k, s0, s1, y, { u, w, posts: false, by, color: COLOR.board }); const s = (s0 + s1) / 2;
  k.add({ t: 'wall', p: k.p(s, u, floor), s: [r3(w - 1.4), r3(y - floor - .3), r3(s1 - s0 - 1.4)], yaw: k.yaw(s), tex: 'solid', color: wall, nm: 'house' });
  pier(k, s, u - w / 2 - 1, u + w / 2 + 1, floor, { w: s1 - s0 + 1, base, nm: 'house deck' });
  for (const q of [s0 - .1, s1 + .1]) sheet(k, [0, 1, 2].map(i => Array.from({ length: 6 }, (_, j) => k.p(q + (q < s ? -1 : 1) * i * .8, u + mix(-w / 2 - .3, w / 2 + .3, j / 5), y - .3 - i * .42))), { color: cloth, nm: 'awning edge' });
}

/** A turf (or rock) slab he runs on: a rolling top between lateral lines, ragged ends, and a skirt of rock all round, `deep` metres down. */
export function slab(k, s0, s1, l, r, y, { color = C.turf, side = COLOR.rock2, deep = 5, rag = .5, cuts = 10, step = 3, nm = 'turf', by = 'hop', note = true } = {}) {
  const L = curve(l), R = curve(r), Y = typeof y === 'function' ? y : () => y, own = k.seed++, n = Math.max(2, Math.ceil((s1 - s0) / step)), e = (u, q) => (Math.sin(u * .9 + own + q * 2) * .6 + Math.sin(u * .37 + own * 1.7 + q) * .4) * rag * smooth((Math.abs(u) - 2) / 3), S = (i, u) => mix(s0 + e(u, 0), s1 + e(u, 1), i / n), U = (i, j) => mix(L(mix(s0, s1, i / n)), R(mix(s0, s1, i / n)), j / cuts);
  const rows = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: cuts + 1 }, (_, j) => { const u = U(i, j), q = S(i, u); return k.p(q, u, Y(q, u)); }));
  sheet(k, rows, { color, solid: true, nm, edgeGrinding: false }); if (note) land(k, s0, s1, Y(s0, 0), Y(s1, 0), { w: 12, by, kind: nm });
  const rim = [...rows[0], ...rows.slice(1).map(q => q[cuts]), ...rows[n].slice(0, -1).reverse(), ...rows.slice(1, -1).reverse().map(q => q[0])], c = mul(rim.reduce(add), 1 / rim.length), dn = (p, d, q) => [mix(p[0], c[0], q), p[1] - d, mix(p[2], c[2], q)];
  loft(k, [rim.map(p => dn(p, .02, -.004)), rim.map((p, i) => dn(p, .7 + rand(own, i) * .5, -.012)), rim.map((p, i) => dn(p, deep * .5, .012 + rand(own, i, 1) * .015)), rim.map((p, i) => dn(p, deep, .03 + rand(own, i, 2) * .02))], { caps: false, color: side, solid: true, nm: `${nm} side` });
}
/** Big blocks of rock under and behind things: [s, u, width, depth, turn, top?]. */
export const mass = (k, m, list, { top = 22, base = -2, kind = 'custardgorgecliff', cols = [COLOR.rock, COLOR.rock2], nm = 'massif' } = {}) => list.forEach(([s, u, w, d, turn = 0, t = top], i) => k.model(kind, m(s), u, base, [w, t - base, d], { turn, color: cols[i % 2], nm }));
/** An oval of colour lying flat about a world point: lagoon, ink, a far plain. */
export function disc(k, p, rx, rz = rx, { y = SEA + .05, color = C.lagoon, opacity = .8, yaw = 0, n = 36, wob = .05, solid = false, nm = 'lagoon', ...more } = {}) {
  const own = k.seed++, a = yaw * DEG, v = [0, 0, 0], ix = []; for (let i = 0; i < n; i++) { const e = i / n * TAU, q = 1 + (Math.sin(e * 3 + own) + Math.sin(e * 5 + own * 2)) * wob, x = Math.cos(e) * rx * q, z = Math.sin(e) * rz * q; v.push(r3(Math.cos(a) * x + Math.sin(a) * z), 0, r3(-Math.sin(a) * x + Math.cos(a) * z)); ix.push(0, 1 + (i + 1) % n, 1 + i); }
  return k.add({ t: 'mesh', p: [r3(p[0]), r3(y), r3(p[2])], vertices: v, indices: ix, tex: 'solid', color, ...(opacity < 1 ? { opacity } : {}), solid, castShadow: false, edgeGrinding: false, nm, ...more });
}
/** A smooth hill standing about a world point: `rx` by `rz` metres, `h` high over `y`. It closes the view and is no floor. */
export function mound(k, p, rx, rz, h, { y = 0, color = C.turf2, yaw = 0, rough = .12, steep = 1.1, rings = 10, n = 34, nm = 'hill', ...more } = {}) {
  const own = k.seed++, a = yaw * DEG, v = [0, r3(h), 0], ix = [];
  for (let j = 1; j <= rings; j++) for (let i = 0; i < n; i++) { const t = j / rings, e = i / n * TAU, q = 1 + (Math.sin(e * 3 + own) * .5 + Math.sin(e * 5 + own * 2.3) * .5) * rough, x = Math.cos(e) * rx * t * q, z = Math.sin(e) * rz * t * q, up = h * (1 - smooth((t - .12) / .88) ** steep) * (1 + rough * .8 * Math.sin(e * 4 + t * 5 + own)) - (j === rings ? 2.5 : 0); v.push(r3(Math.cos(a) * x + Math.sin(a) * z), r3(up), r3(-Math.sin(a) * x + Math.cos(a) * z)); }
  for (let i = 0; i < n; i++) ix.push(0, 1 + (i + 1) % n, 1 + i); for (let j = 0; j < rings - 1; j++) for (let i = 0; i < n; i++) { const g = 1 + j * n + i, b = 1 + j * n + (i + 1) % n; ix.push(g, b, g + n, b, b + n, g + n); }
  return k.add({ t: 'mesh', p: [r3(p[0]), r3(y), r3(p[2])], vertices: v, indices: ix, tex: 'solid', color, doubleSided: true, solid: false, edgeGrinding: false, nm, ...more });
}
/** A house on its own little deck beside the way. */
export function house(k, s, u, kind, K, turn, color, { y = 1.6, deck = 7.6, half = 4.4 } = {}) { k.model(kind, s, u, y, K, { turn, color, nm: 'stilt house' }); pier(k, s, u - half, u + half, y + .3, { w: deck, nm: 'house deck' }); }
/** Boards pinned to the rock on their left, with their struts. */
export function pinned(k, s0, s1, y, o = {}) { const { side = -1, ...m } = o; board(k, s0, s1, y, { w: 5, posts: false, ...m }); k.struts(s0, s1, y, { u: m.u ?? 0, w: m.w ?? 5, side, drop: 4 }); }
/** A stone ring standing across the way: the hole's radius `r`, its centre at height `y`. */
export function ring(k, s, u, y, r, { thick = 4.2, foot = 1.5, deep = 1.5, turn = 0, color = C.cream, nm = 'stone ring' } = {}) {
  const F = frame(k, s, u, y, { turn }), n = 40, m = 12, own = k.seed++, v = [], ix = [];
  for (let i = 0; i < n; i++) { const e = i / n * TAU, down = Math.max(0, -Math.sin(e)), t = thick * (1 + foot * down ** 2 * .5) * (1 + .13 * Math.sin(e * 5 + own) + .08 * Math.sin(e * 11 + own * 3)); for (let j = 0; j < m; j++) { const a = j / m * TAU, q = 1 + (rand(own, i, j) - .5) * .16, out = r + t * (.92 + Math.cos(a) * .98 * q), z = Math.sin(a) * t * deep * .8 * q; v.push(...F([Math.cos(e) * out, Math.sin(e) * out, z])); } }
  const o = v.slice(0, 3).map(r3); for (let i = 0; i < v.length; i++) v[i] = r3(v[i] - o[i % 3]);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = (i + 1) % n * m + j, d = (i + 1) % n * m + (j + 1) % m; ix.push(a, c, b, b, c, d); }
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color, doubleSided: true, solid: false, edgeGrinding: false, nm });
}

/** A white jet of sea out of the rock, and the pad that throws him. */
export function blowhole(k, s, u, y, { up = 6.5, high = 7, r = 2.1 } = {}) {
  drum(k, m0(s), u, y, [r, r], { n: 6, spin: .5, deep: 8, color: C.basalt2, wob: .02, note: false, nm: 'blowhole' }); const F = frame(k, s, u, y);
  tube(k, [F([0, -.4, 0]), F([.1, high * .4, 0]), F([-.1, high * .8, 0]), F([0, high, 0])], t => .55 + t * 1.1, { sides: 9, color: C.foam, opacity: .8, castShadow: false, nm: 'jet' });
  for (let i = 0; i < 6; i++) { const e = i / 6 * TAU; lump(k, F, [Math.cos(e) * 1.5, high - .3 - (i % 2) * .9, Math.sin(e) * 1.5], [1.7, 1.2, 1.7], { color: C.foam, n: 8, m: 5, seed: i, castShadow: false, nm: 'spray' }); }
  k.bounce(s, u, y + .12, { w: 3, d: 3, up, color: C.foam, nm: 'blowhole' });
}
export const m0 = s => s;
/** The two hand ropes of a hanging bridge with their hangers, along a line of heights. */
export function handropes(k, s0, s1, y, { w = 3.6, high = 1.25, every = 3, u = 0, nm = 'bridge rope' } = {}) {
  const Y = line(y), n = Math.max(2, Math.round((s1 - s0) / every));
  for (const q of [-1, 1]) { const top = Array.from({ length: n + 1 }, (_, i) => k.p(mix(s0, s1, i / n), u + q * w / 2, Y(mix(s0, s1, i / n)) + high)), low = top.map(p => [p[0], p[1] - high, p[2]]); tube(k, top, .075, { sides: 5, color: COLOR.rope, nm }); tube(k, low, .06, { sides: 5, color: COLOR.rope, nm }); k.beams(top.map((p, i) => [low[i], p, .05]), { color: COLOR.rope, nm }); }
}
/** The skull: brow, eyes, cheeks, teeth and the jaw lying open on the sand. `F` stands on the deck in the middle of the mouth. */
export function skull(k, F, { color = C.chalk, dark = '#3b3230', lampEye = true } = {}) {
  const o = { color, nm: 'skull' };
  lump(k, F, [0, 20, 7], [33, 25, 19], { rough: .02, n: 22, m: 14, seed: 3, ...o });
  for (const q of [-1, 1]) {
    lump(k, F, [q * 8.6, 19.6, -.6], [13, 4.6, 7], { rough: .03, seed: 11 + q, ...o }); lump(k, F, [q * 12.6, 11.6, 2.4], [9.4, 7.6, 11], { rough: .04, seed: 21 + q, ...o }); lump(k, F, [q * 5, 10.2, 1], [9, 5.4, 8], { rough: .04, seed: 25 + q, ...o });
    tube(k, [F([q * 14, 10.4, 5]), F([q * 13.6, 5, 4.4]), F([q * 12.4, 0, 2.6]), F([q * 10.4, -3.4, -1.2]), F([q * 6.8, -4.6, -6.4]), F([q * .2, -5, -9.2])], t => 3.5 - 1.3 * t, { sides: 12, ...o, nm: 'skull jaw' });
    lump(k, F, [q * 7.1, 15.6, -1.9], [8.8, 7.6, 7], { color: dark, rough: .03, n: 16, m: 10, seed: 31 + q, nm: 'eye socket' }); lump(k, F, [q * 1.15, 11.7, -2.7], [1.9, 3.8, 3.4], { color: dark, rough: .02, n: 10, m: 7, nm: 'nose' });
    for (let i = 0; i < 4; i++) { const x = q * (1.25 + i * 2.35), z = -2.6 + i * i * .34; lump(k, F, [x, 7.9 + i * .12, z], [2.15, 3.3, 1.9], { color: '#fbf6e8', pow: .55, n: 10, m: 7, rough: .02, nm: 'tooth' }); if (i > 0) lump(k, F, [q * (2.9 + i * 2.05), -1.9 + i * .3, -8 + i * i * .62], [1.9, 2.7, 1.7], { color: '#fbf6e8', pow: .55, n: 10, m: 7, rough: .02, nm: 'tooth' }); }
  }
  if (lampEye) lump(k, F, [-7.1, 15.4, -5], [2.6, 2.8, 2.4], { color: C.lamp, emissive: '#ffb648', rough: 0, n: 10, m: 7, castShadow: false, nm: 'lamp in the eye' });
}

