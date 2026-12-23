// Blockout scenery: plain volumes with vertex colours, drawn only (no collision) unless told otherwise.
import * as THREE from 'three';
import { r2, r3 } from './kit.mjs';
const hex = h => { const c = new THREE.Color(parseInt(h.slice(1), 16)); return [c.r, c.g, c.b].map(r3); };
export const TINT = { trunk: '#8f8277', trunkDark: '#6f655d', leaf: '#94a68a', leafLight: '#a9b89c', leafDark: '#7b8d74', timber: '#b98a58', timberDark: '#8d6540', roof: '#a08a6a', dark: '#4a4440', rock: '#9aa1a6', far: '#b4c2bb', farther: '#c3d0cd' };
/** Collects simple volumes in one mesh. Coordinates are local: x right, y up, z back (toward the viewer of a forward course). */
export class Shape {
  constructor() { this.v = []; this.n = []; this.c = []; this.i = []; }
  face(pts, colour) { const c = typeof colour === 'string' ? hex(colour) : colour, a = new THREE.Vector3(...pts[0]), n = new THREE.Vector3(...pts[1]).sub(a).cross(new THREE.Vector3(...pts[2]).sub(a)).normalize(), at = this.v.length / 3; for (const p of pts) { this.v.push(...p.map(r2)); this.c.push(...c.map(r2)); } for (let k = 1; k + 1 < pts.length; k++) this.i.push(at, at + k, at + k + 1); return this; }
  /** A box by centre and size, turned by yaw then tilted about its own x and z (degrees). */
  box(p, s, colour, yaw = 0, tx = 0, tz = 0) { const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(tx * Math.PI / 180, yaw * Math.PI / 180, tz * Math.PI / 180, 'YXZ')), new THREE.Vector3(1, 1, 1)), q = (x, y, z) => new THREE.Vector3(x * s[0] / 2, y * s[1] / 2, z * s[2] / 2).applyMatrix4(m).toArray();
    for (const f of [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]]) this.face(f.map(a => q(...a)), colour); return this; }
  /** A tapered column between two points. */
  cone(a, b, r0, r1, sides, colour, cap = true, turn = 0) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), u = Math.abs(d.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s = new THREE.Vector3().crossVectors(d, u).normalize(), t = new THREE.Vector3().crossVectors(s, d), at = (C, r, k) => { const g = (k / sides + turn) * Math.PI * 2; return C.clone().addScaledVector(s, Math.cos(g) * r).addScaledVector(t, Math.sin(g) * r).toArray(); };
    for (let k = 0; k < sides; k++) this.face(r1 > .001 ? [at(A, r0, k), at(A, r0, k + 1), at(B, r1, k + 1), at(B, r1, k)].reverse() : [at(A, r0, k + 1), at(A, r0, k), B.toArray()], colour); if (cap && r1 > .001) this.face(Array.from({ length: sides }, (_, k) => at(B, r1, k)).reverse(), colour); return this; }
  /** A faceted leaf mass: flattened icosphere. */
  blob(p, r, squash, colour, seed = 0) { const g = new THREE.IcosahedronGeometry(1, 1), q = g.attributes.position, wob = (x, y, z) => 1 + .09 * Math.sin(x * 5.1 + seed) * Math.cos(z * 4.3 + seed * 1.7) + .05 * Math.sin(y * 6 + seed); for (let k = 0; k < q.count; k += 3) { const tri = [0, 1, 2].map(j => { const x = q.getX(k + j), y = q.getY(k + j), z = q.getZ(k + j), w = wob(x, y, z); return [p[0] + x * r * w, p[1] + y * r * squash * w, p[2] + z * r * w]; }); this.face(tri, colour); } return this; }
  /** Writes the mesh at world p. */
  put(k, nm, p, o = {}) { return k.add({ t: 'mesh', p: p.map(r3), vertices: this.v, indices: this.i, colors: this.c, solid: false, vert: false, tex: 'solid', nm, ...o }); }
}
/** Smooth shared-vertex volumes in one plain colour: small files, soft shading. */
export class Soft {
  constructor() { this.v = []; this.i = []; }
  /** Rings of `sides` points joined in a tube; each ring is [centre, radius]. */
  tube(rings, sides, turn = 0) { const at = this.v.length / 3; for (const [c, r] of rings) for (let k = 0; k < sides; k++) { const g = (k / sides) * Math.PI * 2 + turn; this.v.push(r2(c[0] + Math.sin(g) * r), r2(c[1]), r2(c[2] + Math.cos(g) * r)); }
    for (let q = 0; q + 1 < rings.length; q++) for (let k = 0; k < sides; k++) { const a = at + q * sides + k, b = at + q * sides + (k + 1) % sides; this.i.push(a, b, b + sides, a, b + sides, a + sides); } return this; }
  /** A leaf mass: a lumpy dome, flat underneath; `sides` around. */
  blob(p, r, squash, seed = 0, sides = 8) { const at = this.v.length / 3, P = (x, y, z) => { const w = 1 + .12 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + seed * 1.7) + .05 * Math.sin(y * 5 + seed); this.v.push(r2(p[0] + x * r * w), r2(p[1] + y * r * squash * w), r2(p[2] + z * r * w)); }; P(0, 1, 0);
    for (const [q, y] of [[.62, .8], [1, .16], [.78, -.42]]) for (let k = 0; k < sides; k++) { const g = (k + (y < .5 ? .5 : 0)) / sides * Math.PI * 2 + seed; P(Math.sin(g) * q, y, Math.cos(g) * q); } P(0, -.5, 0); const R = (q, k) => at + 1 + q * sides + (k + sides) % sides;
    for (let k = 0; k < sides; k++) { this.i.push(at, R(0, k), R(0, k + 1)); this.i.push(R(0, k), R(1, k), R(0, k + 1), R(1, k), R(1, k + 1), R(0, k + 1)); this.i.push(R(1, k), R(2, k), R(1, k + 1), R(2, k), R(2, k + 1), R(1, k + 1)); this.i.push(at + 1 + 3 * sides, R(2, k + 1), R(2, k)); } return this; }
  put(k, nm, p, color, o = {}) { return k.add({ t: 'mesh', p: p.map(r2), vertices: this.v, indices: this.i, color, solid: false, vert: false, tex: 'solid', nm, ...o }); }
}
/** A tree: root flare, bare trunk, then leaf masses that start above `clear` metres. One object, coloured by its vertices. */
export function tree(k, nm, x, z, ground, o = {}) {
  const H = o.H ?? 16, R = o.R ?? .8, clear = o.clear ?? H * .5, seed = o.seed ?? x * 1.3 + z * .7, lean = o.lean ?? [Math.sin(seed) * .07, Math.cos(seed * 1.7) * .07], at = y => [lean[0] * y, y, lean[1] * y];
  const s = new Soft().tube([[at(-.6), R * 2], [at(.5), R * 1.45], [at(1.9), R], [at(H * .5), R * .72], [at(H * .84), R * .34]], o.sides ?? 7, seed), wood = s.v.length / 3, n = o.masses ?? 3, W = o.W ?? H * .3; for (let i = 0; i < n; i++) { const a = seed + i * 2.4, q = i / Math.max(1, n - 1), y = clear + W * .4 + (H - clear - W * .4) * q * .8, d = W * .5 * (1 - q * .8); s.blob([lean[0] * y + Math.sin(a) * d, y, lean[1] * y + Math.cos(a) * d], W * (.86 - .26 * q), .66, seed + i); }
  const paint = [hex(o.trunk ?? TINT.trunk), hex(o.leaf ?? [TINT.leaf, TINT.leafDark, TINT.leafLight][Math.abs(Math.round(seed * 7)) % 3])].map(c => c.map(r2)), colors = []; for (let i = 0; i < s.v.length / 3; i++) colors.push(...paint[i < wood ? 0 : 1]);
  k.add({ t: 'mesh', p: [x, ground, z].map(r2), vertices: s.v, indices: s.i, colors, solid: false, vert: false, tex: 'solid', nm, ...o.o });
}
/** A forest edge seen from afar: one long curtain with a lumpy top, `out` metres to one side of a line. o.taper = [metres at the start, metres at the end] over which it rounds off to the ground: for ends that stand free, which otherwise show as a straight cut. */
export function treeline(k, nm, line, side, out, o = {}) {
  const v = [], i = [], high = o.h ?? 15, amp = o.amp ?? 3.5, base = o.base ?? -1, seed = o.seed ?? 1, a0 = line[0], O = typeof out === 'function' ? out : () => out, room = reach(line, side, 14), [ta, tb] = o.taper ?? [0, 0], s0 = line[0].s, s1 = line[line.length - 1].s, round = s => [[ta, s - s0], [tb, s1 - s]].reduce((m, [w, d]) => w && d < w ? m * Math.sqrt(Math.max(.01, 1 - (1 - d / w) ** 2)) : m, 1); let n = 0, last = null, gap = true;
  line.forEach((q, j) => { const w = O(q.s); if (w > room(j) - 4) { gap = true; return; } const x = q.x - side * q.tz * w, z = q.z + side * q.tx * w; if (last && Math.hypot(x - last[0], z - last[1]) < 2.4 && j < line.length - 1) return; last = [x, z]; const m = round(q.s), lump = (Math.abs(Math.sin(n * .62 + seed)) * amp + Math.sin(n * .23 + seed * 2) * amp * .7) * m, y = q.h + base, h = high * m; v.push(r2(x - a0.x), r2(y - a0.h), r2(z - a0.z), r2(x - a0.x), r2(y + h * .7 + lump * .6 - a0.h), r2(z - a0.z), r2(x - a0.x - side * q.tz * 3), r2(y + h + lump - a0.h), r2(z - a0.z + side * q.tx * 3)); if (n && !gap) { const b = n * 3, a = b - 3; for (const e of [0, 1]) side > 0 ? i.push(a + e, a + e + 1, b + e + 1, a + e, b + e + 1, b + e) : i.push(a + e, b + e + 1, a + e + 1, a + e, b + e, b + e + 1); } n++; gap = false; });
  if (!i.length) return null; return k.add({ t: 'mesh', p: [r2(a0.x), r2(a0.h), r2(a0.z)], vertices: v, indices: i, color: o.color ?? TINT.far, solid: false, vert: false, tex: 'solid', nm, ...o.o });
}
/** A treehouse on a great tree: `deck` height, `size` of the hut, facing yaw. Colour marks it as the landmark. */
export function treehouse(k, nm, x, z, ground, o = {}) {
  const H = o.deck ?? 9, w = o.w ?? 6, d = o.d ?? 5, h = o.h ?? 3.2, R = o.R ?? 1.7, T = o.T ?? H + 13, s = new Shape(), lantern = '#ffd27a';
  s.cone([0, -.8, 0], [0, 2.4, 0], R * 1.9, R * 1.1, 10, TINT.trunkDark, false); s.cone([0, 2.4, 0], [0, T, 0], R * 1.1, R * .5, 10, TINT.trunk, false);
  for (const [a, l] of [[.5, 1], [2.4, .9], [4.3, 1.1]]) s.cone([0, H - 3.4, 0], [Math.sin(a) * w * .55 * l, H - .4, Math.cos(a) * w * .55 * l], .34, .22, 6, TINT.timberDark, false);
  s.box([0, H - .2, 0], [w + 3, .4, d + 3], TINT.timber); for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box([px * (w / 2 + 1.35), H + .5, pz * (d / 2 + 1.35)], [.22, 1.4, .22], TINT.timberDark);
  s.box([0, H + 1.05, d / 2 + 1.35], [w + 2.7, .16, .16], TINT.timberDark).box([-w / 2 - 1.35, H + 1.05, 0], [.16, .16, d + 2.7], TINT.timberDark).box([w / 2 + 1.35, H + 1.05, 0], [.16, .16, d + 2.7], TINT.timberDark);
  s.box([0, H + h / 2, -.3], [w, h, d], TINT.timber); s.box([w * .22, H + 1.15, d / 2 - .28], [1.4, 2.3, .12], TINT.dark); s.box([-w * .22, H + h * .58, d / 2 - .28], [1.5, 1.1, .12], lantern); s.box([w / 2 + .02, H + h * .58, -.5], [.12, 1.1, 1.5], lantern);
  const e = .9, y0 = H + h, y1 = H + h + w * .42, X = w / 2 + e, Z = d / 2 + e; for (const q of [1, -1]) s.face(q > 0 ? [[X, y0 - .3, Z - .3], [X, y0 - .3, -Z - .3], [0, y1, -Z - .3], [0, y1, Z - .3]] : [[-X, y0 - .3, -Z - .3], [-X, y0 - .3, Z - .3], [0, y1, Z - .3], [0, y1, -Z - .3]], TINT.roof); s.face([[-X, y0 - .3, Z - .3], [X, y0 - .3, Z - .3], [0, y1, Z - .3]], TINT.timberDark).face([[X, y0 - .3, -Z - .3], [-X, y0 - .3, -Z - .3], [0, y1, -Z - .3]], TINT.timberDark).face([[X, y0 - .3, -Z - .3], [X, y0 - .3, Z - .3], [-X, y0 - .3, Z - .3], [-X, y0 - .3, -Z - .3]], TINT.dark);
  for (let i = 0; i < 9; i++) s.box([-w * .2, .6 + i * (H - .8) / 8, d / 2 + 2.05 - (1 - i / 8) * -.6], [1.1, .12, .12], TINT.timberDark); for (const q of [-.75, .35]) s.cone([-w * .2 + q + .2, 0, d / 2 + 2.65], [-w * .2 + q + .2, H, d / 2 + 2.05], .07, .07, 5, TINT.timberDark, false);
  const leaves = new Soft(); for (let i = 0; i < 6; i++) { const a = i * 1.05 + .4; leaves.blob([Math.sin(a) * 3.6, T - 1 + (i % 3) * 1.3, Math.cos(a) * 3.6 - 1.2], 4.4, .62, i); } leaves.blob([0, T + 2.8, -.8], 4.6, .62, 9); leaves.put(k, nm + ' leaves', [x, ground, z], o.leaf ?? TINT.leaf, { yaw: o.yaw ?? 0, ...o.o });
  return s.put(k, nm, [x, ground, z], { yaw: o.yaw ?? 0, ...o.o });
}
/** Banks swept along a line: `side` -1 left or 1 right, `profile` [[out, up], ...] measured from the line; one colour per band. Both ends reach o.lap = .25 m further, so that no crack shows between two banks. o.blend: [s => 0..1, other colours] fades to a second set along the line. */
export function bank(k, nm, line, side, profile, colours, o = {}) {
  const P = typeof profile === 'function' ? profile : () => profile, m = line[line.length >> 1], c = [m.x, m.h, m.z], v = [], col = [], idx = [], step = o.step ?? 1, room = reach(line, side), picks = line.map((q, i) => [q, Math.max(1, room(i) - 1.5)]).filter((q, i) => i % step === 0 || i === line.length - 1).map(([q, most], i, all) => { const e = (i === 0 ? -1 : i === all.length - 1 ? 1 : 0) * (o.lap ?? .25); return [e ? { ...q, x: q.x + q.tx * e, z: q.z + q.tz * e } : q, most]; }), bands = P(0, line[0]).length - 1;
  for (let j = 0; j < bands; j++) { const at = v.length / 3, k0 = hex(colours[j % colours.length]).map(r2), kb = o.blend && hex(o.blend[1][j % o.blend[1].length]).map(r2); picks.forEach(([q, most], i) => { const A = P(q.s, q), m = kb ? Math.min(1, Math.max(0, o.blend[0](q.s))) : 0, kc = kb ? k0.map((n, z) => r2(n + (kb[z] - n) * m)) : k0; for (const [far, up] of [A[j], A[j + 1]]) { const out = Math.min(far, most); v.push(r2(q.x - side * q.tz * out - c[0]), r2(q.h + up - c[1]), r2(q.z + side * q.tx * out - c[2])); col.push(...kc); } if (i) { const b = at + i * 2, a = b - 2; side > 0 ? idx.push(a, b + 1, b, a, a + 1, b + 1) : idx.push(a, b, b + 1, a, b + 1, a + 1); } }); }
  return k.add({ t: 'mesh', p: c.map(r2), vertices: v, indices: idx, colors: col, solid: false, vert: false, tex: 'solid', nm, ...o.o });
}
/** An invisible course boundary along a line, `out` metres to one side; from `down` below the line to `up` above it. */
export function guard(k, nm, line, side, out, o = {}) {
  const pts = [], O = typeof out === 'function' ? out : () => out, a = line[0], low = Math.min(...line.map(q => q.h)) - (o.down ?? 1); let last = null;
  line.forEach((q, i) => { const w = O(q.s), x = q.x - side * q.tz * w, z = q.z + side * q.tx * w; if (last && i < line.length - 1 && Math.hypot(x - last[0], z - last[1]) < (o.gap ?? 3)) return; last = [x, z]; pts.push([r3(x - a.x), r3(z - a.z)]); });
  return k.add({ t: 'wallpath', p: [r3(a.x), r3(low), r3(a.z)], pts, w: .3, rise: r3(Math.max(...line.map(q => q.h)) - low + (o.up ?? 24)), invisible: true, containment: true, edgeGrinding: false, nm });
}
/** How far one side of a line may reach before it folds over itself on the inside of a bend: metres, Infinity on straights and on the outside. */
export function reach(line, side, span = 6) {
  const out = line.map(() => Infinity), turn = (a, b) => { let d = Math.atan2(b.tx, -b.tz) - Math.atan2(a.tx, -a.tz); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  line.forEach((q, i) => { let a = i, b = i; while (a > 0 && q.s - line[a].s < span) a--; while (b < line.length - 1 && line[b].s - q.s < span) b++; const k = turn(line[a], line[b]) / Math.max(.1, line[b].s - line[a].s) * side; if (k > 1e-4) out[i] = 1 / k; }); // heading grows clockwise: positive = turning right
  return i => out[i];
}
export const BANKS = ['#8d7a60', '#a3b590', '#8d7a60', '#97a988', '#8a9c7e'], hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** Banks, invisible edges, trees and a far forest edge along one stretch of a forward section, the same way everywhere.
 *  line: from S.line or S.road (its height is the path's height). o.half: distance from the line to the path's edge, number or s => [left, right]. o.sides: 'both' | 'left' | 'right'.
 *  o.guard: false leaves the edges open (deliberate drops). o.foot: how far the bank's face goes down. o.trees: { every: 9, out: [7, 18], H: [14, 21], clear: 6.5 } or false. o.far: false for no forest edge.
 *  At a seam between sections use half 6 and the seam's height, so neighbours join. */
export function dress(S, line, o = {}) {
  const H = typeof o.half === 'function' ? o.half : () => [o.half ?? 6, o.half ?? 6], sides = { both: [-1, 1], left: [-1], right: [1] }[o.sides ?? 'both'], id = o.id ?? '', T = o.trees === false ? null : { every: 9, out: [7, 18], H: [14, 21], clear: 6.5, R: [.6, 1], ...o.trees }, base = o.seed ?? (line[0].x * .37 + line[0].z * .11);
  for (const s of sides) { const w = q => H(q)[s < 0 ? 0 : 1], sn = s < 0 ? 'left' : 'right', [r1, r2v] = o.rise ?? [.6, 1.7];
    bank(S.k, S.nm(`${sn} bank${id}`), line, s, q => { const e = w(q); return [[e, -(o.foot ?? 5)], [e, r1], [e + 2.8, r1 + .3], [e + 3, r2v], [e + 8, r2v + .5], [e + (o.wide ?? 34), r2v + 2.4]]; }, BANKS);
    if (o.guard !== false) guard(S.k, S.nm(`${sn} edge${id}`), line, s, q => w(q) + .1, { down: o.foot ?? 5, up: 22, gap: 2.5 });
    if (o.far !== false) treeline(S.k, S.nm(`${sn} forest edge${id}`), line, s, q => w(q) + 32, { h: 16, base: 3, color: '#a9bbab', seed: base + s });
    if (T) { const room = reach(line, s); let next = T.every * .3 + hash(base + s) * T.every, n = 0; for (let j = 0; j < line.length; j++) { const q = line[j]; if (q.s < next) continue; next += T.every * (.75 + .5 * hash(base + n * 3.1 + s)); n++; if ((o.keep ?? []).some(([a, b, k]) => q.s > a && q.s < b && (!k || k === sn))) continue; const u = hash(base * 1.7 + n * 5.3 + s * 2), out = w(q.s) + T.out[0] + u * (T.out[1] - T.out[0]); if (out > room(j) - 3) continue; const v = hash(n * 9.1 + base), up = out - w(q.s) < 8 ? r2v + .3 : r2v + .8;
      tree(S.k, S.nm('tree'), q.x - s * q.tz * out, q.z + s * q.tx * out, q.h + up, { H: T.H[0] + v * (T.H[1] - T.H[0]), R: T.R[0] + v * (T.R[1] - T.R[0]), clear: T.clear, seed: base + n * 1.9 + s }); } } }
}
/** Posts and a top rail through [[f, r, h], ...]; drawn only. */
export function fence(S, nm, pts, o = {}) {
  const { gap = 1.8, high = 1, colour = TINT.timberDark, thick = .16 } = o, s = new Shape(), O = S.F.p(...pts[0]), at = q => { const p = S.F.p(...q); return [p[0] - O[0], p[1] - O[1], p[2] - O[2]]; };
  for (let i = 0; i + 1 < pts.length; i++) { const a = at(pts[i]), b = at(pts[i + 1]), L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / gap)), mid = [0, 1, 2].map(j => (a[j] + b[j]) / 2), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]) * 180 / Math.PI, tilt = -Math.atan2(b[1] - a[1], L) * 180 / Math.PI;
    for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n; s.box([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + high / 2, a[2] + (b[2] - a[2]) * t], [thick, high, thick], colour, yaw); } s.box([mid[0], mid[1] + high, mid[2]], [thick * .9, thick * .9, Math.hypot(L, b[1] - a[1])], colour, yaw, tilt); }
  return s.put(S.k, S.nm(nm), O, o.o);
}
/** A round log or post between a and b ([f, r, h] of its axis), radius R; drawn only. */
export function log(S, nm, a, b, R, o = {}) { const A = S.F.p(...a), B = S.F.p(...b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; const s = new Shape(); const n = o.sides ?? 9, L = Math.hypot(...d), e = d.map(v => v / L * .02), end = o.end ?? '#c9a878'; s.cone([0, 0, 0], d, R, o.R1 ?? R, n, o.colour ?? TINT.trunk, false).cone(d, d.map((v, i) => v + e[i]), o.R1 ?? R, (o.R1 ?? R) * .97, n, end).cone([0, 0, 0], e.map(v => -v), R, R * .97, n, end); return s.put(S.k, S.nm(nm), A, o.o); }
/** A rounded boulder, drawn only: keep it off the path. */
export function boulder(S, nm, f, r, h, R, o = {}) { const s = new Soft(); s.blob([0, R * .35, 0], R, o.squash ?? .75, f * 1.3 + r); return s.put(S.k, S.nm(nm), S.F.p(f, r, h), o.colour ?? TINT.rock, o.o); }
/** A painted arrow lying on the ground, pointing along the section (turn in degrees). */
export function arrow(S, nm, f, r, h, o = {}) { const L = o.len ?? 2.4, W = o.w ?? 1.8, a = (o.turn ?? 0) * Math.PI / 180, q = [[-L / 2, -W * .18], [L * .1, -W * .18], [L * .1, -W / 2], [L / 2, 0], [L * .1, W / 2], [L * .1, W * .18], [-L / 2, W * .18]].map(([x, y]) => [f + x * Math.cos(a) - y * Math.sin(a), r + x * Math.sin(a) + y * Math.cos(a)]); return S.sheet(nm, q, h + .03, o.colour ?? '#fff3d6'); }
/** The sea, its foam, the wet and dry sand along the whole side-scroll: straight along world X from x0 to x1. */
export function shore(k, x0, x1, o = {}) {
  const top = o.top ?? 0, z0 = o.edge ?? 1.7, B = (nm, a, b, h0, h1, col) => k.sheet('Shore · ' + nm, [[x0, a], [x1, a], [x1, b], [x0, b]], (x, z) => Math.abs(z - a) < .01 ? h0 : h1, col, { edgeGrinding: false });
  B('dry sand', z0 - .4, z0 + 1.9, top - .3, top - 1, '#e6cf9c'); B('wet sand', z0 + 1.9, z0 + 3, top - 1, top - 1.34, '#bfa072'); B('foam', z0 + 2.9, z0 + 3.4, top - 1.28, top - 1.3, '#f4fbfb'); B('shallows', z0 + 3.4, z0 + 7, top - 1.3, top - 1.3, '#7cc3d8'); k.sheet('Shore · sea', [[x0 - 260, z0 + 3.2], [x1 + 260, z0 + 3.2], [x1 + 260, z0 + 260], [x0 - 260, z0 + 260]], top - 1.31, '#4d9fc7');
}
/** The landmark: one giant tree with a hut and a round balcony high up. Drawn only. o: deck (height of the balcony above `ground`), R0/R1 trunk radius at the foot and at the deck, ring [inner, outer] radius of the balcony (null for none), hut { a: degrees round the trunk (0 = toward -Z, 90 = +X), out, w, d, h }, crown height T, W crown radius. */
export function greatTree(k, nm, x, z, ground, o = {}) {
  const D = o.deck ?? 22, R0 = o.R0 ?? 8, R1 = o.R1 ?? 4.6, T = o.T ?? D + 22, W = o.W ?? 11, P = [x, ground, z];
  new Soft().tube([[[0, -4, 0], R0 * 1.45], [[0, .6, 0], R0 * 1.08], [[0, 5, 0], (R0 + R1) * .55], [[0, D, 0], R1], [[0, T - 3, 0], R1 * .72]], 14).put(k, nm, P, o.trunk ?? TINT.trunk);
  const l = new Soft(); for (let i = 0; i < 9; i++) { const g = i * .72 + .2; l.blob([Math.sin(g) * W * (i % 3 === 1 ? .62 : 1), T - 5 + i % 3 * 3.6, Math.cos(g) * W * (i % 3 === 1 ? .62 : 1)], W * .82, .5, i, 9); } l.blob([0, T + 5, 0], W * 1.05, .5, 3, 10); l.put(k, nm + ' leaves', P, o.leaf ?? TINT.leaf);
  const s = new Shape(), ring = o.ring === undefined ? [R1 - .4, R1 + 4.2] : o.ring, n = 18; // balcony
  if (ring) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, q = (g, r, y) => [Math.sin(g) * r, y, -Math.cos(g) * r], [r0, r1] = ring; s.face([q(a, r0, D), q(a, r1, D), q(b, r1, D), q(b, r0, D)].reverse(), TINT.timber).face([q(a, r1, D), q(a, r1, D - .6), q(b, r1, D - .6), q(b, r1, D)].reverse(), TINT.timberDark).face([q(a, r0, D - .6), q(b, r0, D - .6), q(b, r1, D - .6), q(a, r1, D - .6)].reverse(), TINT.dark);
    if (i % 1 === 0) { const p = q(a, r1 - .2, D + .6); s.box(p, [.22, 1.3, .22], TINT.timberDark, -a * 180 / Math.PI); const m = q((a + b) / 2, (r1 - .2) * Math.cos(Math.PI / n), D + 1.15); s.box(m, [2 * (r1 - .2) * Math.sin(Math.PI / n), .18, .16], TINT.timberDark, -(a + b) * 90 / Math.PI); } if (i % 3 === 0) s.cone(q(a, R1 * .9, D - 5), q(a, r1 - .8, D - .6), .4, .28, 6, TINT.timberDark, false); }
  for (const h of o.huts ?? [{ a: 180, out: R1 + 1.2, w: 8, d: 6.5, h: 4 }]) { const g = h.a * Math.PI / 180, c = [Math.sin(g) * h.out, (h.y ?? D), -Math.cos(g) * h.out], yaw = -h.a + 180, m = new THREE.Matrix4().makeRotationY(yaw * Math.PI / 180), q = (a, b, e) => { const v = new THREE.Vector3(a, b, e).applyMatrix4(m); return [v.x + c[0], v.y + c[1], v.z + c[2]]; }, B = (p, z2, col) => s.box(q(...p), z2, col, yaw), w = h.w, d = h.d, H = h.h; // front faces outward from the trunk
    B([0, H / 2, 0], [w, H, d], TINT.timber); B([w * .22, 1.2, d / 2 + .05], [1.6, 2.4, .14], TINT.dark); B([-w * .22, H * .56, d / 2 + .05], [2, 1.4, .14], '#ffd27a'); for (const q2 of [-1, 1]) B([q2 * (w / 2 + .05), H * .56, 0], [.14, 1.4, 2], '#ffd27a');
    const X = w / 2 + 1, Z = d / 2 + 1, y0 = H - .3, y1 = H + w * .46; s.face([[X, y0, Z], [X, y0, -Z], [0, y1, -Z], [0, y1, Z]].map(p => q(...p)), h.roof ?? '#b5764f').face([[-X, y0, -Z], [-X, y0, Z], [0, y1, Z], [0, y1, -Z]].map(p => q(...p)), h.roof ?? '#b5764f').face([[-X, y0, Z], [X, y0, Z], [0, y1, Z]].map(p => q(...p)), TINT.timberDark).face([[X, y0, -Z], [-X, y0, -Z], [0, y1, -Z]].map(p => q(...p)), TINT.timberDark).face([[X, y0, -Z], [X, y0, Z], [-X, y0, Z], [-X, y0, -Z]].map(p => q(...p)), TINT.dark); }
  return s.put(k, nm + ' house', P);
}
// ---- The signs every ride shares ----
/** "Start holding Jump here": one pale strip across the road, flush with it. s = where (road coordinates), half = the road's half width there, h = its height. */
export function holdStrip(S, s, half, h) { const w = typeof half === 'number' ? [half, half] : half; return S.sheet('hold strip', S.on([[s, -w[0] + .3], [s + .7, -w[0] + .3], [s + .7, w[1] - .3], [s, w[1] - .3]]), h + .03, '#fff1cc', { castShadow: false }); }
/** Two pale posts at the front corners of a landing: "you come down between these". s = the landing's near lip, half = its half width (or [left, right]), h = its height. */
export function goalposts(S, s, half, h, o = {}) { const w = typeof half === 'number' ? [half, half] : half, q = new Shape(), O = S.F.p(...S.at(s + 1.2, 0, h)); for (const [k, r] of [[-1, w[0]], [1, w[1]]]) { const p = S.F.p(...S.at(s + 1.2, k * (r + (o.out ?? 1.4)), h)), a = [p[0] - O[0], -1, p[2] - O[2]], H = o.high ?? 8; q.cone(a, [a[0], H, a[2]], .42, .3, 9, '#efe6cf').cone([a[0], H - 1.7, a[2]], [a[0], H - .7, a[2]], .52, .5, 9, '#f08a35'); } return q.put(S.k, S.nm('landing posts'), O); }
/** A chasm across the whole world, from lip s0 to lip s1 (road coordinates, straight stretch): the deadly floor, the four rim walls beside the road and the two far ends. Lay the road pieces yourself, with void: true, ending exactly at s0 and starting exactly at s1.
 *  h0, h1: road heights before and after. half0, half1: road half widths at the lips, number or [left, right]. wide: how far it runs to each side. ragged: metres the side rims wander, for a torn look. kind 'dark' (a life), or 'none' when you lay your own floor. */
export function chasm(S, nm, s0, s1, o) {
  const { h0, h1, wide = 26, depth = 7, up = 2.2, back = 5, ragged = 1.2, kind = 'dark' } = o, two = v => typeof v === 'number' ? [v, v] : v, a = two(o.half0 ?? 6), b = two(o.half1 ?? 6), low = Math.min(h0, h1), T = S.sub(s0, h0), L = s1 - s0, zig = (k, i) => ragged * (((i * 7 + k * 5) % 4) / 3 - .35);
  if (kind !== 'none') T.pit(nm, [[-ragged - .4, -wide], [L + ragged + .4, -wide], [L + ragged + .4, wide], [-ragged - .4, wide]], { rim: low, depth, kind });
  for (const [e, w, h, k] of [[0, a, h0, -1], [L, b, h1, 1]]) for (const s of [-1, 1]) { const r0 = w[s < 0 ? 0 : 1], n = 4, front = Array.from({ length: n + 1 }, (_, i) => [e - k * (i ? zig(s + k, i) : 0), s * (r0 + (wide - r0) * i / n)]), out = [...front, [e + k * back, s * wide], [e + k * back, s * r0]]; T.floor(`${nm} rim`, out, { h: h + up, bottom: low - depth - .5, pal: 'bank', void: true, edgeGrinding: false }); }
  for (const s of [-1, 1]) T.floor(`${nm} end`, [[-back, s * wide], [L + back, s * wide], [L + back, s * (wide + 5)], [-back, s * (wide + 5)]], { h: Math.max(h0, h1) + up + 1.5, bottom: low - depth - .5, pal: 'bank', void: true, edgeGrinding: false });
}
