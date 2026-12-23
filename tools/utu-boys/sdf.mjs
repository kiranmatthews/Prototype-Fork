// A small sculpting kit: solid shapes as distance functions, melted together, meshed, shaded and weighted to bones.
// Everything is in metres, in the model's bind pose. Used by sculpt.mjs; nothing here ships with the game.

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rgb = hex => [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); // linear
export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const tint = (c, k) => c.map(v => v * k);

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise, 0..1. */
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const at = (i, j, k) => hash(X + i, Y + j, Z + k);
  return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v), lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v), w);
}

/** A turn (radians about X, then Y, then Z), as the inverse that takes a point into the shape's own frame. */
const turned = ([a = 0, b = 0, c = 0]) => {
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  return (x, y, z) => { // inverse of Rz·Ry·Rx
    let X = cc * x + sc * y, Y = -sc * x + cc * y, Z = z;
    [X, Z] = [cb * X - sb * Z, sb * X + cb * Z];
    return [X, ca * Y + sa * Z, -sa * Y + ca * Z];
  };
};
const placed = (c, rot, f) => { const r = rot && turned(rot); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; return r ? f(...r(x, y, z)) : f(x, y, z); }; };

export const ball = (c, r) => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
export const egg = (c, r, rot) => placed(c, rot, (x, y, z) => { const a = x / r[0], b = y / r[1], d = z / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1; });
export const box = (c, h, round = 0, rot) => placed(c, rot, (x, y, z) => { const a = Math.abs(x) - h[0] + round, b = Math.abs(y) - h[1] + round, d = Math.abs(z) - h[2] + round; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - round; });
/** A tapering sausage from a to b. */
export const cone = (a, b, ra, rb) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    x -= a[0]; y -= a[1]; z -= a[2];
    const t = x * bx + y * by + z * bz, w = t - l2, qx = x * l2 - bx * t, qy = y * l2 - by * t, qz = z * l2 - bz * t, x2 = qx * qx + qy * qy + qz * qz, y2 = t * t * l2, z2 = w * w * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(w) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - ra;
  };
};
/** A ring lying in XZ (before `rot`): big radius (x and z), thickness (across and up). */
export const ring = (c, R, r, rot, Rz = R, up = r) => placed(c, rot, (x, y, z) => { const k = Math.hypot(x / R, z / Rz) || 1e-6, m = (R + Rz) / 2; return Math.hypot((k - 1) * m, y * r / up) - r; });
/** A drum standing on Y (before `rot`). */
export const drum = (c, r, h, round = 0, rot) => placed(c, rot, (x, y, z) => { const a = Math.hypot(x, z) - r + round, b = Math.abs(y) - h + round; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - round; });
/** Everything on the far side of a plane through p, whose normal points at what is kept out. */
export const half = (p, n) => { const l = Math.hypot(...n); return (x, y, z) => ((x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2]) / l; };
export const grown = (f, by) => (x, y, z) => f(x, y, z) - by;
export const both = (...f) => (x, y, z) => { let d = -1e9; for (const g of f) d = Math.max(d, g(x, y, z)); return d; };
export const any = (...f) => (x, y, z) => { let d = 1e9; for (const g of f) d = Math.min(d, g(x, y, z)); return d; };
export const less = (f, ...cut) => (x, y, z) => { let d = f(x, y, z); for (const g of cut) d = Math.max(d, -g(x, y, z)); return d; };

const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

/** One piece of a model, meshed by itself: shapes melted together, then cut.
 *  shape: { f, k: how far it melts into the ones before it, color: [r,g,b] | (x,y,z)=>[r,g,b], skin: (x,y,z,add)=>void } */
export class Piece {
  constructor(name, surface, h) { Object.assign(this, { name, surface, h, shapes: [], cuts: [], bump: null, paint: null, lower: 1e9, box: [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]] }); }
  add(f, box, { k = 0, color, skin, soft }) { this.shapes.push({ f, k, color, skin, soft }); for (let i = 0; i < 3; i++) { this.box[0][i] = Math.min(this.box[0][i], box[0][i]); this.box[1][i] = Math.max(this.box[1][i], box[1][i]); } return this; }
  cut(f, k = 0, color = null) { this.cuts.push({ f, k, color }); return this; }
  d(x, y, z) {
    let d = 1e9;
    for (const s of this.shapes) d = smin(d, s.f(x, y, z), s.k);
    if (this.bump && Math.abs(d) < 1) d += this.bump(x, y, z);
    for (const c of this.cuts) d = -smin(-d, c.f(x, y, z), c.k);
    return d;
  }
}

/** Surface nets over the piece, each point then drawn onto the surface itself. */
export function mesh(piece) {
  const { h, box } = piece, pad = 3, o = box[0].map(v => v - pad * h), n = box[1].map((v, i) => Math.ceil((v + pad * h - o[i]) / h) + 1), [nx, ny, nz] = n;
  if (!(nx * ny * nz < 4e7)) throw new Error(`${piece.name}: a grid of ${n} at ${h}, box ${JSON.stringify(box)}`);
  const g = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[id(i, j, k)] = piece.d(o[0] + i * h, o[1] + j * h, o[2] + k * h);
  const at = new Int32Array(nx * ny * nz).fill(-1), P = [], Q = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0; const v = [];
    for (let c = 0; c < 8; c++) { const d = g[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(d); if (d < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of EDGES) if ((mask >> a & 1) !== (mask >> b & 1)) { const t = v[a] / (v[a] - v[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); m++; }
    at[id(i, j, k)] = P.length / 3; P.push(o[0] + (i + x / m) * h, o[1] + (j + y / m) * h, o[2] + (k + z / m) * h);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? Q.push(a, d, c, b) : Q.push(a, b, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (s !== g[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !s);
    if (s !== g[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !s);
    if (s !== g[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !s);
  }
  const e = h * .35, N = new Float32Array(P.length);
  const slope = (x, y, z) => { const a = piece.d(x + e, y, z) - piece.d(x - e, y, z), b = piece.d(x, y + e, z) - piece.d(x, y - e, z), c = piece.d(x, y, z + e) - piece.d(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
  for (let i = 0; i < P.length; i += 3) {
    for (let pass = 0; pass < 2; pass++) { const s = slope(P[i], P[i + 1], P[i + 2]), d = clamp(piece.d(P[i], P[i + 1], P[i + 2]) / Math.max(.6, s[3]), -h * .5, h * .5); for (let a = 0; a < 3; a++) P[i + a] -= s[a] * d; }
    const s = slope(P[i], P[i + 1], P[i + 2]); for (let a = 0; a < 3; a++) N[i + a] = s[a];
  }
  const T = [];
  const at3 = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], far = (a, b) => Math.hypot(...at3(a).map((v, i) => v - at3(b)[i]));
  for (let i = 0; i < Q.length; i += 4) { const [a, b, c, d] = Q.slice(i, i + 4); far(a, c) < far(b, d) ? T.push(a, b, c, a, c, d) : T.push(a, b, d, b, c, d); }
  // (crumbs: anything smaller than a couple of dozen triangles that hangs on nothing)
  const root = Int32Array.from({ length: P.length / 3 }, (_, i) => i), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, size = new Map();
  for (let i = 0; i < T.length; i += 3) { const a = find(T[i]); root[find(T[i + 1])] = a; root[find(T[i + 2])] = a; }
  for (let i = 0; i < T.length; i += 3) size.set(find(T[i]), (size.get(find(T[i])) ?? 0) + 1);
  const kept = []; for (let i = 0; i < T.length; i += 3) if (size.get(find(T[i])) >= 48) kept.push(T[i], T[i + 1], T[i + 2]);
  return { P: Float32Array.from(P), N, T: kept };
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
