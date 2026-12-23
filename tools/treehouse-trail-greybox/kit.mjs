// Authoring kit for the Treehouse Trail greybox: route frames, solid floors with holes, stones, banks, kickers, arcs.
import * as THREE from 'three';
import { frameAt } from './spine.mjs';
import Clip from 'clipper-lib';
export const r2 = v => { const n = Math.round(v * 100) / 100; return Object.is(n, -0) ? 0 : n; };
export const r3 = v => { const n = Math.round(v * 1000) / 1000; return Object.is(n, -0) ? 0 : n; };
const BLACK = [.006, .006, .009];
const hex = h => { const n = parseInt(h.slice(1), 16), c = new THREE.Color(n); return [c.r, c.g, c.b].map(r3); }; // linear values, as a vertex colour needs them
export const PAL = { // [top, side, side at depth]
  sand: ['#efdcae', '#c49a62', '#4c4034'], path: ['#d9ba8a', '#8a6844', '#33291f'], grass: ['#a9c97f', '#7b6242', '#2f281f'], moss: ['#8fb673', '#6a6446', '#2b2b20'],
  rock: ['#bcc5ce', '#6d7781', '#2c3238'], stone: ['#cbd2d8', '#74808b', '#2f363d'], wood: ['#d9a066', '#85552f', '#3a2618'], deck: ['#e0ad74', '#8d5c34', '#4a301c'],
  kick: ['#f08a35', '#a34f17', '#6b3410'], bank: ['#93a585', '#776a55', '#3b342b'], leaf: ['#7fb069', '#557a45', '#2e4326'],
};
export const COL = { water: '#4d9fc7', shallow: '#7cc3d8', foam: '#f4fbfb', wet: '#bfa072', dry: '#e6cf9c', creek: '#58a6cc', dark: '#141318', mud: '#5b4634', rail: '#f2c230', crumble: '#c98f58' };
/** Options for a floor that is only drawn. Behind a hidden edge nothing solid with a flat top may stand: a ledge grab reaches past the edge and pulls him out of the course. */
export const DRAWN = { solid: false, solidSides: undefined, grindTopTriangles: undefined, smoothCollision: undefined, flatShading: true };
/** A flat frame along the route: heading is degrees clockwise from -Z (90 = +X). f forward, r right. */
export class Frame {
  constructor(x, z, heading = 0, h = 0) { Object.assign(this, { x, z, heading, h }); const a = heading * Math.PI / 180; this.sin = Math.sin(a); this.cos = Math.cos(a); if (Math.abs(this.sin) < 1e-12) this.sin = 0; if (Math.abs(this.cos) < 1e-12) this.cos = 0; }
  at(f, r = 0) { return [this.x + f * this.sin + r * this.cos, this.z - f * this.cos + r * this.sin]; }
  p(f, r, h) { const [x, z] = this.at(f, r); return [r3(x), r3(h), r3(z)]; }
  next(f, r = 0, turn = 0, h = this.h) { const [x, z] = this.at(f, r); return new Frame(x, z, this.heading + turn, h); }
}
export const area = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const [x, z] = pts[i], [X, Z] = pts[(i + 1) % pts.length]; a += x * Z - X * z; } return a / 2; };
/** Outline helpers in any 2-D frame. */
export const rect = (f0, f1, r0, r1) => [[f0, r0], [f1, r0], [f1, r1], [f0, r1]];
export const ngon = (f, r, R, n = 8, turn = 0, sf = 1, sr = 1) => Array.from({ length: n }, (_, i) => { const a = turn * Math.PI / 180 + i / n * Math.PI * 2; return [f + R * sf * Math.cos(a), r + R * sr * Math.sin(a)]; });
export const arc = (f, r, R, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [f + R * Math.cos(a), r + R * Math.sin(a)]; });
export const ringArc = (f, r, R0, R1, a0, a1, n = 14) => [...arc(f, r, R1, a0, a1, n), ...arc(f, r, R0, a1, a0, n)];
const CK = 1000, toC = q => { const c = q.map(([x, y]) => ({ X: Math.round(x * CK), Y: Math.round(y * CK) })); return Clip.Clipper.Orientation(c) ? c : c.reverse(); }, unC = q => q.map(p => [p.X / CK, p.Y / CK]), many = q => typeof q[0][0] === 'number' ? [q] : q;
const clip = (type, a, b) => { const c = new Clip.Clipper(), t = new Clip.PolyTree(), P = Clip.PolyType, N = Clip.PolyFillType.pftNonZero; c.AddPaths(many(a).map(toC), P.ptSubject, true); if (b?.length) c.AddPaths(many(b).map(toC), P.ptClip, true); c.Execute(Clip.ClipType[type], t, N, N); return Clip.JS.PolyTreeToExPolygons(t).map(e => ({ outline: unC(e.outer), holes: e.holes.map(unC) })); };
/** Shapes added together, minus other shapes: [{ outline, holes }, ...] whatever way they overlap. One outline or a list for both. */
export const cut = (solids, cuts = []) => clip('ctDifference', solids, cuts.length ? cuts : null);
/** The part two shapes share. */
export const overlap = (a, b) => clip('ctIntersection', a, b);
/** An outline made larger (d > 0) or smaller (d < 0) all round, corners kept sharp. */
export function grow(outline, d) { const o = new Clip.ClipperOffset(3, .25), out = []; o.AddPath(toC(outline), Clip.JoinType.jtMiter, Clip.EndType.etClosedPolygon); o.Execute(out, d * CK); return out.map(unC)[0] ?? []; }
/** A leaf: a round end of radius .242 L at the near side and two straight sides running to a point; L = its length, tilt = degrees the tip leans to the right. (f, r) = its middle. */
export function leaf(f, r, L = 9, tilt = 0) { const R = .2422 * L, D = L - R, a = Math.acos(R / D) * 180 / Math.PI, m = (D - R) / 2, c = Math.cos(tilt * Math.PI / 180), s = Math.sin(tilt * Math.PI / 180); return [...arc(0, 0, R, a, 360 - a, 14), [D, 0]].map(([x, y]) => [f + (x - m) * c - y * s, r + (x - m) * s + y * c]); }
/** A slot across the path, `w` wide square to itself, turned `turn` degrees (its right end lies further on), crossing the centre line at f. */
export function slot(f, w, turn = 0, half = 8) { const t = Math.tan(turn * Math.PI / 180), e = w / 2 / Math.cos(turn * Math.PI / 180); return [[f - e - half * t, -half], [f + e - half * t, -half], [f + e + half * t, half], [f - e + half * t, half]]; }
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / q)) : 0; return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
/** Distance from a point to the rim of an outline. */
export const rimDist = (p, outline) => Math.min(...outline.map((a, i) => segDist(p, a, outline[(i + 1) % outline.length])));
/** Rounds the corners of an outline. */
export function rounded(pts, rad, steps = 3) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i], [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n], a = Math.hypot(px - x, py - y), b = Math.hypot(nx - x, ny - y), d = Math.min(rad, a / 2.2, b / 2.2);
    if (d < .05) { out.push([x, y]); continue; }
    const A = [x + (px - x) / a * d, y + (py - y) / a * d], B = [x + (nx - x) / b * d, y + (ny - y) / b * d];
    for (let k = 0; k <= steps; k++) { const t = k / steps, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * x + t * t * B[0], u * u * A[1] + 2 * u * t * y + t * t * B[1]]); }
  }
  return out;
}
export class Course {
  constructor() { this.c = []; this.grp = undefined; this.stats = {}; }
  add(o) { if (this.grp !== undefined && o.grp === undefined) o.grp = this.grp; this.c.push(o); return o; }
  /** Solid prism from a world-space outline with holes. top may be a number or a height function (x,z) for sloped tops. Returns the component. */
  prism(nm, outline, holes, top, bottom, pal, o = {}) {
    const [capHex, sideHex, deepHex] = Array.isArray(pal) ? pal : PAL[pal], cap = hex(capHex), side = hex(sideHex), deep = hex(deepHex ?? '#2a2622');
    const H = typeof top === 'function' ? top : () => top, B = typeof bottom === 'function' ? bottom : () => bottom;
    let out = outline.slice(); if (area(out) > 0) out.reverse(); // seen from above, x right z down: negative area = counter-clockwise from above
    const hs = (holes ?? []).map(h => area(h) < 0 ? h.slice().reverse() : h.slice());
    const cx = r3(out.reduce((s, q) => s + q[0], 0) / out.length), cz = r3(out.reduce((s, q) => s + q[1], 0) / out.length), cy = r3(H(cx, cz));
    const v = [], col = [], idx = [];
    const V = (x, y, z, c) => { v.push(r3(x - cx), r3(y - cy), r3(z - cz)); col.push(...c); return v.length / 3 - 1; };
    const flat = [...out, ...hs.flat()], tris = THREE.ShapeUtils.triangulateShape(out.map(q => new THREE.Vector2(...q)), hs.map(h => h.map(q => new THREE.Vector2(...q))));
    const base = flat.map(([x, z]) => V(x, H(x, z), z, cap));
    for (const [a, b, c] of tris) { const [A, B2, C] = [flat[a], flat[b], flat[c]]; const up = (B2[1] - A[1]) * (C[0] - A[0]) - (B2[0] - A[0]) * (C[1] - A[1]) > 0; idx.push(base[a], ...(up ? [base[b], base[c]] : [base[c], base[b]])); }
    const topTris = tris.length;
    const wall = ring => { for (let i = 0; i < ring.length; i++) { const [x, z] = ring[i], [X, Z] = ring[(i + 1) % ring.length]; const y0 = H(x, z), y1 = H(X, Z), b0 = B(x, z), b1 = B(X, Z);
      const lip = Math.min(.32, (y0 - b0) * .3); // a bright lip, then the body darkening with depth
      const a = V(x, y0, z, cap), b = V(X, y1, Z, cap), a2 = V(x, y0 - lip, z, cap.map(n => r3(n * .82))), b2 = V(X, y1 - lip, Z, cap.map(n => r3(n * .82)));
      if (typeof o.void === 'function' ? o.void((x + X) / 2, (z + Z) / 2) : o.void) { const d = typeof o.void === 'number' ? o.void : 1.05, m0 = Math.max(b0, y0 - lip - d), m1 = Math.max(b1, y1 - lip - d), s2 = side.map(n => r3(n * .42)); // deadly: black within a metre
        const a3 = V(x, y0 - lip, z, s2), b3 = V(X, y1 - lip, Z, s2), am = V(x, m0, z, BLACK), bm = V(X, m1, Z, BLACK), a4 = V(x, b0, z, BLACK), b4 = V(X, b1, Z, BLACK); idx.push(a, a2, b2, a, b2, b, a3, am, bm, a3, bm, b3, am, a4, b4, am, b4, bm); continue; }
      const a3 = V(x, y0 - lip, z, side), b3 = V(X, y1 - lip, Z, side), a4 = V(x, b0, z, deep), b4 = V(X, b1, Z, deep);
      idx.push(a, a2, b2, a, b2, b, a3, a4, b4, a3, b4, b3); } };
    wall(out); hs.forEach(wall);
    if (o.under) { const dn = flat.map(([x, z]) => V(x, B(x, z), z, deep)); for (const [a, b, c] of tris) { const [A, B2, C] = [flat[a], flat[b], flat[c]]; const up = (B2[1] - A[1]) * (C[0] - A[0]) - (B2[0] - A[0]) * (C[1] - A[1]) > 0; idx.push(dn[a], ...(up ? [dn[c], dn[b]] : [dn[b], dn[c]])); } }
    const { under, void: _, ...rest } = o;
    if (rest.smoothCollision && !rest.normals) { const n = new Float64Array(v.length); for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], p = [v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]], q = [v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]], m = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; for (const e of [a, b, c]) for (let j = 0; j < 3; j++) n[e + j] += m[j]; } rest.normals = []; for (let i = 0; i < n.length; i += 3) { const L = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; rest.normals.push(r3(n[i] / L), r3(n[i + 1] / L), r3(n[i + 2] / L)); } } // sloped ground: the game imports smoothCollision only together with normals
    return this.add({ t: 'mesh', p: [cx, cy, cz], vertices: v, indices: idx, colors: col, solidSides: true, grindTopTriangles: topTris, flatShading: true, tex: 'solid', nm, ...rest });
  }

  /** A road swept along sampled points (from spline): left/right half widths may vary with s. Vertical sides, smooth ride. */
  ribbon(nm, line, half, depth, pal = 'path', o = {}) {
    const [capHex, sideHex, deepHex] = Array.isArray(pal) ? pal : PAL[pal], cap = hex(capHex), side = hex(sideHex), deep = hex(deepHex ?? '#2a2622'), H = typeof half === 'function' ? half : () => [half, half], D = typeof depth === 'function' ? depth : () => depth;
    const m = line[line.length >> 1], c = [r3(m.x), r3(m.h), r3(m.z)], v = [], nn = [], col = [], idx = [];
    const V = (x, y, z, n, k) => { v.push(r3(x - c[0]), r3(y - c[1]), r3(z - c[2])); nn.push(...n.map(r3)); col.push(...k); return v.length / 3 - 1; };
    const fade = o.fade, to = fade && (Array.isArray(fade[1]) ? fade[1] : PAL[fade[1]]).map(q => hex(q)), at = (q, k, j) => fade ? k.map((n, i) => r3(n + (to[j][i] - n) * Math.max(0, Math.min(1, fade[0](q.s))))) : k; if (fade) { o = { ...o }; delete o.fade; } // o.fade: [s => 0..1, second palette] colours running from one palette into another
    const L = [], R = []; line.forEach((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], run = Math.hypot(b.x - a.x, b.z - a.z) || 1, g = (b.h - a.h) / run, k = 1 / Math.hypot(1, g), n = [-g * k * q.tx, k, -g * k * q.tz], [wl, wr] = H(q.s, q);
      L.push([q.x + q.tz * wl, q.h, q.z - q.tx * wl]); R.push([q.x - q.tz * wr, q.h, q.z + q.tx * wr]); L[i].i = V(...L[i], n, at(q, cap, 0)); R[i].i = V(...R[i], n, at(q, cap, 0)); L[i].d = R[i].d = q.h - D(q.s, q); L[i].q = R[i].q = q; });
    for (let i = 0; i + 1 < line.length; i++) idx.push(L[i].i, R[i].i, R[i + 1].i, L[i].i, R[i + 1].i, L[i + 1].i); const top = idx.length / 3;
    const wall = (A, B) => { const dx = B[0] - A[0], dz = B[2] - A[2], m = Math.hypot(dx, dz) || 1, n = [-dz / m, 0, dx / m], lip = .3, dim = q => at(q, cap, 0).map(x => r3(x * .82));
      const a = V(A[0], A[1], A[2], n, at(A.q, cap, 0)), b = V(B[0], B[1], B[2], n, at(B.q, cap, 0)), a2 = V(A[0], A[1] - lip, A[2], n, dim(A.q)), b2 = V(B[0], B[1] - lip, B[2], n, dim(B.q)), a3 = V(A[0], A[1] - lip, A[2], n, at(A.q, side, 1)), b3 = V(B[0], B[1] - lip, B[2], n, at(B.q, side, 1)), a4 = V(A[0], A.d, A[2], n, at(A.q, deep, 2)), b4 = V(B[0], B.d, B[2], n, at(B.q, deep, 2)); idx.push(a, a2, b2, a, b2, b, a3, a4, b4, a3, b4, b3); };
    const ring = [...R, ...L.slice().reverse()]; for (let i = 0; i < ring.length; i++) wall(ring[i], ring[(i + 1) % ring.length]);
    return this.add({ t: 'mesh', p: c, vertices: v, normals: nn, indices: idx, colors: col, solidSides: true, smoothCollision: true, grindTopTriangles: top, vert: false, tex: 'solid', nm, ...o });
  }
  /** A road like ribbon(), with shapes cut out of it. cuts and solid are outlines in road coordinates [s, r]: metres along the line, metres right of it. Returns { place(s, r) => world [x, h, z], pieces }. */
  cutRoad(nm, line, half, depth, pal, cuts, o = {}) {
    const [capHex, sideHex, deepHex] = Array.isArray(pal) ? pal : PAL[pal], cap = hex(capHex), side = hex(sideHex), deep = hex(deepHex ?? '#2a2622'), H = typeof half === 'function' ? half : () => [half, half], D = typeof depth === 'function' ? depth : () => depth, { deadly = [], ...rest } = o;
    const N = line.length, S = line.map(q => r3(q.s)), wid = line.map(q => H(q.s, q)), slope = line.map((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(N - 1, i + 1)], run = Math.hypot(b.x - a.x, b.z - a.z) || 1, g = (b.h - a.h) / run, k = 1 / Math.hypot(1, g); return [-g * k * q.tx, k, -g * k * q.tz]; });
    const at = s => { let i = 0; while (i + 2 < N && S[i + 1] < s - 1e-6) i++; return [i, Math.max(0, Math.min(1, (s - S[i]) / (S[i + 1] - S[i] || 1)))]; }, mix = (a, b, t) => a + (b - a) * t;
    const place = (s, r) => { const [i, t] = at(s), a = line[i], b = line[i + 1], ex = s < S[0] ? s - S[0] : s > S[N - 1] ? s - S[N - 1] : 0, A = [a.x - a.tz * r, a.z + a.tx * r], B = [b.x - b.tz * r, b.z + b.tx * r], q = ex < 0 ? a : b; return [mix(A[0], B[0], t) + q.tx * ex, mix(a.h, b.h, t), mix(A[1], B[1], t) + q.tz * ex]; };
    const m = line[N >> 1], c = [r3(m.x), r3(m.h), r3(m.z)], v = [], nn = [], col = [], idx = [], V = (p, dy, n, k) => { v.push(r3(p[0] - c[0]), r3(p[1] + dy - c[1]), r3(p[2] - c[2])); nn.push(...n.map(r3)); col.push(...k); return v.length / 3 - 1; };
    for (let i = 0; i + 1 < N; i++) { const [l0, r0] = wid[i], [l1, r1] = wid[i + 1], cell = [[S[i], -l0], [S[i + 1], -l1], [S[i + 1], r1], [S[i], r0]];
      for (const { outline, holes } of cut(cell, cuts)) { const flat = [...outline, ...holes.flat()], id = flat.map(([s, r]) => { const t = (s - S[i]) / (S[i + 1] - S[i]); return V(place(s, r), 0, [0, 1, 2].map(j => mix(slope[i][j], slope[i + 1][j], t)), cap); });
        for (const [a, b, e] of THREE.ShapeUtils.triangulateShape(outline.map(q => new THREE.Vector2(...q)), holes.map(h => h.map(q => new THREE.Vector2(...q))))) { const [A, B, C] = [flat[a], flat[b], flat[e]], up = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0; if (Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) < 1e-5) continue; idx.push(id[a], ...(up ? [id[e], id[b]] : [id[b], id[e]])); } } } // s forward, r right, up: s x r points down, so flip
    const top = idx.length / 3, whole = [...line.map((q, i) => [S[i], -wid[i][0]]), ...line.map((q, i) => [S[i], wid[i][1]]).reverse()], pieces = cut(whole, cuts), dim = cap.map(x => r3(x * .82));
    const wall = (ring, isHole) => { const pts = []; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; pts.push(a); const inner = S.filter(s => (s - a[0]) * (s - b[0]) < -1e-6).sort((p, q) => (p - q) * Math.sign(b[0] - a[0])); for (const s of inner) { const t = (s - a[0]) / (b[0] - a[0]); pts.push([s, mix(a[1], b[1], t)]); } }); const turn = area(ring) > 0 ? 1 : -1;
      for (let i = 0; i < pts.length; i++) { let a = pts[i], b = pts[(i + 1) % pts.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .002) continue; if ((turn > 0) === isHole) [a, b] = [b, a]; const A = place(...a), B = place(...b), dx = B[0] - A[0], dz = B[2] - A[2], M = Math.hypot(dx, dz) || 1, n = [dz / M, 0, -dx / M], black = deadly.length && deadly.some(d => rimDist([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d) < .02), dA = D(a[0]), dB = D(b[0]), lip = -.3;
        const e = [[A, 0, cap], [B, 0, cap], [A, lip, dim], [B, lip, dim]], f = black ? [[A, lip, side.map(x => r3(x * .42))], [B, lip, side.map(x => r3(x * .42))], [A, -1.35, BLACK], [B, -1.35, BLACK], [A, -dA, BLACK], [B, -dB, BLACK]] : [[A, lip, side], [B, lip, side], [A, -dA, deep], [B, -dB, deep]], I = e.map(([p, y, k]) => V(p, y, n, k)), J = f.map(([p, y, k]) => V(p, y, n, k)), quad = (p, q, u, w) => idx.push(p, q, w, p, w, u); quad(I[0], I[1], I[2], I[3]); for (let k = 0; k + 3 < J.length; k += 2) quad(J[k], J[k + 1], J[k + 2], J[k + 3]); } };
    for (const { outline, holes } of pieces) { wall(outline, false); holes.forEach(h => wall(h, true)); }
    this.add({ t: 'mesh', p: c, vertices: v, normals: nn, indices: idx, colors: col, solidSides: true, smoothCollision: true, grindTopTriangles: top, vert: false, tex: 'solid', nm, ...rest }); return { place, pieces };
  }
  /** Flat visual sheet (water, foam, pit floor, markings). y may be a function. */
  sheet(nm, outline, y, color, o = {}) {
    let out = outline.slice(); if (area(out) > 0) out.reverse(); const H = typeof y === 'function' ? y : () => y;
    const cx = r3(out.reduce((s, q) => s + q[0], 0) / out.length), cz = r3(out.reduce((s, q) => s + q[1], 0) / out.length), cy = r3(H(cx, cz)), v = [], idx = [];
    for (const [x, z] of out) v.push(r3(x - cx), r3(H(x, z) - cy), r3(z - cz));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(out.map(q => new THREE.Vector2(...q)), [])) { const A = out[a], B = out[b], C = out[c]; idx.push(a, ...((B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) > 0 ? [b, c] : [c, b])); }
    return this.add({ t: 'mesh', p: [cx, cy, cz], vertices: v, indices: idx, solid: false, tex: 'solid', color, castShadow: false, nm, ...o });
  }
  /** Launch wedge along a frame: f0 is its foot. */
  kicker(nm, F, f0, r, len, rise, w, base = F.h, pal = 'kick') {
    const out = [[f0, r - w / 2], [f0 + len, r - w / 2], [f0 + len, r + w / 2], [f0, r + w / 2]].map(q => F.at(...q)), [x0, z0] = F.at(f0, r), dx = F.sin, dz = -F.cos;
    const m = this.prism(nm, out, [], (x, z) => base + Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / len)) * rise, base - .3, pal, { vert: false });
    return m;
  }
  crate(F, f, r, h, kind = 'wood', o = {}) { return this.add({ t: 'crate', p: F.p(f, r, h), kind, nm: 'Crate', ...o }); }
  fruit(F, f, r, h, nm = 'Fruit') { return this.add({ t: 'wumpa', p: F.p(f, r, h), nm }); }
  /** Fruit along a jump: from f0 to f1 rising to `up` above the straight line between the two feet heights. */
  arcFruit(F, f0, f1, r0, r1, h0, h1, up, n = 5, nm = 'Fruit arc') { for (let i = 0; i < n; i++) { const t = n === 1 ? .5 : i / (n - 1); this.fruit(F, f0 + (f1 - f0) * t, r0 + (r1 - r0) * t, h0 + (h1 - h0) * t + .9 + up * 4 * t * (1 - t), nm); } }
  tree(x, y, z, h = 20, kind = 'trialsv2treea', yaw = (x * 37 + z * 11) % 360, o = {}) { return this.add({ t: 'decor', dkind: kind, p: [r2(x), r2(y), r2(z)], s: [r2(h), r2(h), r2(h * .9)], yaw: r2(yaw), nm: 'Tree', ...o }); }
  lane(F, pts, nm = 'Lane') { for (const [f, r, h] of pts) this.add({ t: 'camnode', p: F.p(f, r, h ?? F.h), nm }); }
}
/** Samples a smooth centre line through knots [f, r, h] of a frame (or world [x, z, h] when F is null): returns [{x,z,h,tx,tz,s}], about `gap` metres apart. */
export function spline(F, knots, gap = 2) {
  const P = knots.map(([f, r, h]) => { const [x, z] = F ? F.at(f, r) : [f, r]; return new THREE.Vector3(x, h ?? F?.h ?? 0, z); });
  const flat = new THREE.CatmullRomCurve3(P, false, 'centripetal'), L = flat.getLength(), n = Math.max(2, Math.round(L / gap)); flat.arcLengthDivisions = 600; flat.updateArcLengths();
  const out = []; for (let i = 0; i <= n; i++) { const q = flat.getPointAt(i / n), t = flat.getTangentAt(i / n), m = Math.hypot(t.x, t.z) || 1; out.push({ x: q.x, z: q.z, h: q.y, tx: t.x / m, tz: t.z / m, s: L * i / n }); } return out;
}

const deg = Math.PI / 180;
/** One stretch of the course. Everything is given in its own frame: f metres forward, r metres right, h = height in the world. */
/** Road coordinates of a frame with a walk (s along the centre line, r right of it) to the frame's own f, r. */
export function roadAt(F, s, r = 0) { if (!F.walk) return [s, r]; const G = frameAt(F.walk, s), [x, z] = G.at(0, r); return [(x - F.x) * F.sin - (z - F.z) * F.cos, (x - F.x) * F.cos + (z - F.z) * F.sin]; }
export function roadPath(F, knots, gap = 6) { const out = []; knots.forEach((a, i) => { const b = knots[i + 1]; if (!b) return out.push([...roadAt(F, a[0], a[1]), a[2]]); const n = Math.max(1, Math.round(Math.abs(b[0] - a[0]) / gap)); for (let k = 0; k < n; k++) { const t = k / n; out.push([...roadAt(F, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), a[2] === undefined ? undefined : a[2] + (b[2] - a[2]) * t]); } }); return out; }
export class Section {
  /** F: a Frame; id: short name used in component names. */
  constructor(k, F, id) { Object.assign(this, { k, F, id }); }
  w(pts) { return pts.map(([f, r]) => this.F.at(f, r)); }
  // ---- Road coordinates: s = metres along the section's own centre line (which may bend), r = metres right of it. On straight sections s = f.
  /** Road to frame: [f, r], or [f, r, h] when h is given. */
  at(s, r = 0, h) { const [f, q] = roadAt(this.F, s, r); return h === undefined ? [f, q] : [f, q, h]; }
  /** An outline drawn in road coordinates, bent along the centre line: [[f, r], ...] for floor, ground, sheet, pit. */
  on(outline, step = 1.5) { const out = []; outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length], n = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / step)); for (let k = 0; k < n; k++) out.push(this.at(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)); }); return out.filter((q, i) => { const o = out[(i + 1) % out.length], p = out[(i + out.length - 1) % out.length]; return Math.abs((q[0] - p[0]) * (o[1] - p[1]) - (q[1] - p[1]) * (o[0] - p[0])) > 1e-4; }); }
  /** Knots [[s, r, h], ...] in road coordinates, bent along the centre line, one every `gap` metres: for line, road, lane, B.along. */
  path(knots, gap = 6) { return roadPath(this.F, knots, gap); }
  /** A straight work frame laid at s on the centre line: build there with sub.ground, sub.box, sub.kicker ... in its own f, r (f from s onward). */
  sub(s, h = this.F.h) { const q = new Section(this.k, frameAt(this.F.walk, s, h), this.id); q.next = this.next; return q; }
  nm(s) { return `${this.id} · ${s}`; }
  add(o) { return this.k.add(o); }
  /** Solid ground cut from an outline [[f, r], ...]. o: h (top, number or (f, r) => height), holes: [outline...], depth (sides reach h - depth), bottom (or an absolute height), pal. void: true wherever its edge drops into a DEADLY pit: the walls turn black within two metres (harmless holes keep their brown walls, that is the colour code). */
  floor(nm, outline, o = {}) {
    const { h = 0, holes = [], depth = 6, bottom, pal = 'grass', ...rest } = o, F = this.F, local = (x, z) => [(x - F.x) * F.sin - (z - F.z) * F.cos, (x - F.x) * F.cos + (z - F.z) * F.sin];
    const top = typeof h === 'function' ? (x, z) => h(...local(x, z)) : h, low = bottom ?? (typeof h === 'function' ? (x, z) => h(...local(x, z)) - depth : h - depth);
    return this.k.prism(this.nm(nm), this.w(outline), holes.map(q => this.w(q)), top, low, pal, { ...(typeof h === 'function' ? { flatShading: undefined, smoothCollision: true, vert: false } : {}), ...rest });
  }
  /** Ground with shapes cut out of it, all at one height (h: a number, or a flat slope (f, r) => height). THE tool for pits of any shape.
   *  solid: an outline or a list of them (joined). cuts: [{ at: outline, kind: 'dark' | 'wade' | 'mud' | 'water' | 'none', depth, nm }, ...]; let a cut run .3 m past the path's edge where it should reach the bank. Cuts may cross edges, touch and overlap.
   *  Lays the right pit under every cut (dark: deadly, black walls; wade, mud: harmless, brown walls). banks: false for decks in the air (otherwise black curtains hang where a deadly cut meets the bank). add: [outline, ...] islands put back inside the cuts, at the same height. Returns the pieces. */
  ground(nm, solid, cuts = [], o = {}) {
    const { add = [], depth = 6, ...rest } = o, C = cuts.map(c => Array.isArray(c) ? { at: c, kind: 'dark' } : { kind: 'dark', ...c }), rim = typeof o.h === 'function' ? null : o.h ?? 0, deadly = C.filter(c => c.kind === 'dark' || c.kind === 'water').map(c => c.at), F = this.F;
    const local = (x, z) => [(x - F.x) * F.sin - (z - F.z) * F.cos, (x - F.x) * F.cos + (z - F.z) * F.sin], black = (x, z) => { const q = local(x, z); return deadly.some(d => rimDist(q, d) < .02); };
    const pieces = [...cut(solid, C.map(c => c.at)), ...add.map(outline => ({ outline, holes: [] }))]; pieces.forEach((q, i) => this.floor(pieces.length > 1 ? `${nm} ${i + 1}` : nm, q.outline, { ...rest, depth, holes: q.holes, void: i >= pieces.length - add.length ? deadly.length > 0 : black }));
    C.forEach((c, i) => { if (c.kind === 'none') return; const at = c.at, m = at.reduce((s, q) => [s[0] + q[0] / at.length, s[1] + q[1] / at.length], [0, 0]); this.pit(c.nm ?? `${nm} pit ${i + 1}`, grow(at, .1), { rim: rim ?? o.h(...m), depth: c.depth ?? (c.kind === 'wade' ? 1.9 : c.kind === 'mud' ? 1.8 : 5), kind: c.kind, water: c.water, color: c.color }); });
    if (o.banks !== false && deadly.length) { const H = typeof o.h === 'function' ? o.h : () => rim, v = [], col = [], idx = [], side = hex(PAL.path[1]).map(n => r3(n * .42)), rims = many(solid), [ox, oz] = F.at(...rims[0][0]), oy = H(...rims[0][0]); // black curtains where a deadly cut meets the bank
      for (const d of deadly) for (const { outline } of overlap(d, solid)) outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05 || !rims.some(q => rimDist(m, q) < .02) || rims.length > 1 && cut(rims, []).every(q => rimDist(m, q.outline) > .02)) return;
        const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], s2 = area(outline) > 0 ? 1 : -1, e = .02 * s2, A = [a[0] + n[0] * e, a[1] + n[1] * e], B = [b[0] + n[0] * e, b[1] + n[1] * e], at = v.length / 3; for (const [q, dy, c] of [[A, 0, side], [B, 0, side], [A, -1.05, BLACK], [B, -1.05, BLACK], [A, -depth, BLACK], [B, -depth, BLACK]]) { const [x, z] = F.at(...q); v.push(r3(x - ox), r3(H(...q) + dy - oy), r3(z - oz)); col.push(...c); }
        for (const [p1, p2, p3, p4] of [[0, 1, 3, 2], [2, 3, 5, 4]]) s2 > 0 ? idx.push(at + p1, at + p3, at + p2, at + p1, at + p4, at + p3) : idx.push(at + p1, at + p2, at + p3, at + p1, at + p3, at + p4); });
      if (idx.length) this.add({ t: 'mesh', p: [r3(ox), r3(oy), r3(oz)], vertices: v, indices: idx, colors: col, solid: false, vert: false, tex: 'solid', castShadow: false, nm: this.nm(nm + ' pit sides') }); }
    return pieces;
  }
  /** The outline [[f, r], ...] of a strip along a line (from S.line), half: number, [left, right] or s => [left, right]; from, to: metres along it. For ground on curves. */
  strip(line, half, from = -1e9, to = 1e9) { const F = this.F, H = typeof half === 'function' ? half : Array.isArray(half) ? () => half : () => [half, half], L = [], R = [], local = (x, z) => [(x - F.x) * F.sin - (z - F.z) * F.cos, (x - F.x) * F.cos + (z - F.z) * F.sin], end = line[line.length - 1].s, pick = s => { const i = Math.max(1, line.findIndex(q => q.s >= s - 1e-6)), a = line[i - 1], b = line[i < 1 ? line.length - 1 : i], t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0, m = (p, q) => p + (q - p) * t; return { x: m(a.x, b.x), z: m(a.z, b.z), tx: m(a.tx, b.tx), tz: m(a.tz, b.tz), s }; };
    const a = Math.max(0, from), b = Math.min(end, to); for (const q of [pick(a), ...line.filter(q => q.s > a + .05 && q.s < b - .05), pick(b)]) { const [l, r] = H(q.s, q); L.push(local(q.x + q.tz * l, q.z - q.tx * l)); R.push(local(q.x - q.tz * r, q.z + q.tx * r)); } return [...L, ...R.reverse()]; }
  /** A smooth road through knots [[f, r, h], ...] (or along a line you already have); half: half width, or [left, right], or s => [left, right]. Returns its sampled line for banks, guards and trees.
   *  cuts: shapes cut out of it, as in ground(), but in ROAD coordinates [s, r]: metres along the line from its first knot, metres right of it. Then the returned line also has place(s, r) => [f, r, h] for putting things on the road. */
  road(nm, knots, o = {}) {
    const { half = 4.5, depth = 6, pal = 'path', gap = 2, cuts, banks, ...rest } = o, line = Array.isArray(knots[0]) ? spline(this.F, knots, gap) : knots, H = typeof half === 'function' ? half : Array.isArray(half) ? () => half : () => [half, half];
    if (!cuts?.length) { this.k.ribbon(this.nm(nm), line, H, depth, pal, rest); return line; }
    const C = cuts.map(c => Array.isArray(c) ? { at: c, kind: 'dark' } : { kind: 'dark', ...c }), deadly = C.filter(c => c.kind === 'dark' || c.kind === 'water').map(c => c.at), F = this.F, local = ([x, , z]) => [(x - F.x) * F.sin - (z - F.z) * F.cos, (x - F.x) * F.cos + (z - F.z) * F.sin], { place } = this.k.cutRoad(this.nm(nm), line, H, depth, pal, C.map(c => c.at), { deadly, ...rest });
    C.forEach((c, i) => { if (c.kind === 'none') return; const big = grow(c.at, .1), fine = []; big.forEach((a, j) => { const b = big[(j + 1) % big.length], n = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / 2)); for (let k = 0; k < n; k++) fine.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }); const w = fine.map(q => place(...q)), rim = Math.min(...w.map(q => q[1]));
      this.pit(c.nm ?? `${nm} pit ${i + 1}`, w.map(local), { rim, depth: c.depth ?? (c.kind === 'wade' ? 1.6 : c.kind === 'mud' ? 1.1 : 5), kind: c.kind, water: c.water, color: c.color }); });
    if (banks !== false && deadly.length) { const v = [], col = [], idx = [], side = hex(PAL.path[1]).map(n => r3(n * .42)), [ox, oy, oz] = place(line[0].s, 0), whole = [...line.map(q => [r3(q.s), -H(q.s, q)[0]]), ...line.map(q => [r3(q.s), H(q.s, q)[1]]).reverse()]; // black curtains where a deadly cut meets the bank
      for (const d of deadly) for (const { outline } of overlap(d, whole)) outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05 || rimDist(m, whole) > .02) return; const s2 = area(outline) > 0 ? 1 : -1, n = [-(b[1] - a[1]) / L * .02 * s2, (b[0] - a[0]) / L * .02 * s2], at = v.length / 3; for (const [q, dy, c] of [[a, 0, side], [b, 0, side], [a, -1.05, BLACK], [b, -1.05, BLACK], [a, -(typeof depth === 'function' ? depth(a[0]) : depth), BLACK], [b, -(typeof depth === 'function' ? depth(b[0]) : depth), BLACK]]) { const p = place(q[0] + n[0], q[1] + n[1]); v.push(r3(p[0] - ox), r3(p[1] + dy - oy), r3(p[2] - oz)); col.push(...c); }
          for (const [p1, p2, p3, p4] of [[0, 1, 3, 2], [2, 3, 5, 4]]) s2 > 0 ? idx.push(at + p1, at + p3, at + p2, at + p1, at + p4, at + p3) : idx.push(at + p1, at + p2, at + p3, at + p1, at + p3, at + p4); });
      if (idx.length) this.add({ t: 'mesh', p: [r3(ox), r3(oy), r3(oz)], vertices: v, indices: idx, colors: col, solid: false, vert: false, tex: 'solid', castShadow: false, nm: this.nm(nm + ' pit sides') }); }
    line.place = (s, r) => { const p = place(s, r), [f, r2v] = local(p); return [f, r2v, p[1]]; }; return line;
  }
  /** Just the line, for banks, guards, trees. */
  line(knots, gap = 3) { return spline(this.F, knots, gap); }
  /** A box: the only shape the BOARD can clamber up (steps of .27 to 1.25 m). f, r = centre, h = top, size = [length along f, thickness, width along r]. */
  box(nm, f, r, h, [lf, th, wr], pal = 'grass', o = {}) { return this.add({ t: 'platform', p: this.F.p(f, r, h - th / 2), s: [wr, th, lf], ...(this.F.heading % 360 ? { yaw: r3(-this.F.heading) } : {}), tex: 'solid', color: Array.isArray(pal) ? pal[0] : PAL[pal]?.[0] ?? pal, nm: this.nm(nm), ...o }); }
  /** A stepping stone: n-sided top of radius R across the flats, `turn` degrees. */
  stone(nm, f, r, h, R, o = {}) { const { n = 8, turn = 180 / (o.n ?? 8), depth = 6, pal = 'stone', sf = 1, sr = 1, ...rest } = o; return this.floor(nm, ngon(f, r, R / Math.cos(Math.PI / n), n, turn, sf, sr), { h, depth, pal, ...rest }); }
  /** Orange launch wedge: foot at f0, `len` long, rising `rise` from `base`. */
  kicker(nm, f0, r, o = {}) { const { len = 4, rise = 1, w = 5, base = 0, turn = 0, pal = 'kick' } = o; return this.k.kicker(this.nm(nm), turn ? this.F.next(f0, r, turn, base) : this.F, turn ? 0 : f0, turn ? 0 : r, len, rise, w, base, pal); }
  /** Straight or bent grind rail through [[f, r, h], ...] (h = height of the bar). */
  rail(nm, pts, o = {}) { const [a] = pts, A = this.F.p(...a); return this.add({ t: 'rail', p: A, pts: pts.map(([f, r, h]) => { const q = this.F.p(f, r, h); return [r3(q[0] - A[0]), r3(q[2] - A[2]), 0, r3(q[1] - A[1])]; }), color: COL.rail, nm: this.nm(nm), ...o }); }
  /** What waits under a hole or gap. kind: 'dark' (deadly black pit), 'water' (deadly deep water), 'wade' (ankle-deep, harmless, solid), 'mud' (harmless floor). rim = height of the edge, depth = how far down the visible floor lies. */
  pit(nm, outline, o = {}) {
    const { rim = 0, depth = 5, kind = 'dark', color } = o, w = this.w(outline), y = rim - depth;
    if (kind === 'wade' || kind === 'mud') { this.k.prism(this.nm(nm + ' floor'), w, [], y, y - 1.5, kind === 'mud' ? [COL.mud, '#3b2d21', '#241b14'] : ['#9ab9a8', '#5d7a78', '#33484a'], { edgeGrinding: false }); if (kind === 'wade') this.k.sheet(this.nm(nm + ' water'), w, y + (o.water ?? .35), color ?? COL.creek, { opacity: undefined }); return; }
    this.k.sheet(this.nm(nm + (kind === 'water' ? ' water' : ' floor')), w, y, color ?? (kind === 'water' ? COL.creek : COL.dark));
    const cx = w.reduce((s, q) => s + q[0], 0) / w.length, cz = w.reduce((s, q) => s + q[1], 0) / w.length, X = w.map(q => q[0]), Z = w.map(q => q[1]);
    this.add({ t: 'pit', p: [r3(cx), r3(y + (o.kill ?? .6)), r3(cz)], s: [r3(Math.max(...X) - Math.min(...X)), .5, r3(Math.max(...Z) - Math.min(...Z))], pts: w.map(([x, z]) => [r3(x - cx), r3(z - cz)]), invisible: true, nm: this.nm(nm + ' reset') });
  }
  /** Water that gives a second chance: touching it puts him back on the last safe ground, no life lost. h = water level. Lay it wider than the gap (nobody may land beside it). */
  splash(nm, outline, h, o = {}) { const { back, ...rest } = o; return this.sheet(nm, outline, h, COL.creek, { solid: true, outOfBounds: true, vert: false, edgeGrinding: false, ...(back ? { to: this.F.p(...back), exitYaw: r3(this.F.heading % 360) } : {}), ...rest }); }
  /** A plank that shakes, falls and comes back after ten seconds. h = top. */
  /** A round slab (or any outline about 0,0 in f, r) that drifts round a circle and carries him: a raft, a turning log slice. (f, r) = centre of the circle, orbit = its radius, period = seconds for one turn, phase = 0..1 where it starts, clockwise seen from above unless back: true. */
  raft(nm, f, r, h, R, o = {}) {
    const { orbit = 0, period = 35, phase = 0, back = false, depth = .7, pal = 'deck', n = 12, outline, spin, ...rest } = o, q = this.floor(nm, outline ?? ngon(0, 0, R / Math.cos(Math.PI / n), n, 180 / n), { h, depth, pal, under: true }), [x, z] = this.F.at(f, r), v = q.vertices.map((y, i) => i % 3 === 1 ? r3(y + depth / 2) : y);
    const { vertices, indices, colors, nm: name, grp } = q; for (const key of Object.keys(q)) delete q[key]; const w = 2 * Math.PI / period;
    return Object.assign(q, { t: 'mover', p: [r3(x), r3(h), r3(z)], s: [r3(2 * R), depth, r3(2 * R)], axis: 'y', amp: 0, orbit: [orbit, back ? -orbit : orbit].map(Math.abs), speed: r3(w), phase: r3((phase * 2 * Math.PI)), vertices: v, indices, colors, tex: 'solid', nm: name, ...(grp ? { grp } : {}), ...(spin ? { spin } : {}), ...rest });
  }
  crumble(nm, f, r, h, [lf, wr], o = {}) { return this.add({ t: 'crumble', p: this.F.p(f, r, h), s: [wr, .45, lf], ...(this.F.heading % 360 ? { yaw: r3(-this.F.heading) } : {}), shake: .7, tex: 'solid', color: COL.crumble, nm: this.nm(nm), ...o }); }
  crate(f, r, h, kind = 'wood', o = {}) { return this.add({ t: 'crate', p: this.F.p(f, r, h), kind, nm: this.nm('crate'), ...o }); }
  /** Crates in a run: list of [f, r, h, kind?]. */
  crates(list, o = {}) { for (const [f, r, h, kind = 'wood'] of list) this.crate(f, r, h, kind, o); }
  /** n crates in file along a way, about u metres along it and v to its right: place(u, v) => [f, r, h]. Crates always stand square to the world, so their spacing follows the heading: they touch and never overlap. */
  file(place, u, v, n = 2, o = {}) { const [A, B] = [-.5, .5].map(e => this.F.p(...place(u + e, v))), x = Math.abs(B[0] - A[0]), z = Math.abs(B[2] - A[2]), d = 1.2 / Math.max(x, z); for (let i = 0; i < n; i++) this.crate(...place(u + (i - (n - 1) / 2) * d, v), 'wood', o); }
  /** Fruit at [f, r, h] (h = the ground under it; it floats .9 above). */
  fruit(list, nm = 'fruit') { for (const [f, r, h] of list) this.add({ t: 'wumpa', p: this.F.p(f, r, h + .9), nm: this.nm(nm) }); }
  /** A line of fruit from a to b, both [f, r, ground h]. */
  fruitLine(a, b, n, nm = 'fruit line') { for (let i = 0; i < n; i++) { const t = n === 1 ? .5 : i / (n - 1); this.fruit([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]], nm); } }
  /** Fruit drawing a jump from a to b (both [f, r, feet h]), `up` metres at the top of the arc (2.1 tap, 2.8 full, 4.4 double). */
  fruitArc(a, b, up = 2, n = 5, nm = 'fruit arc') { for (let i = 0; i < n; i++) { const t = n === 1 ? .5 : i / (n - 1); this.fruit([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + up * 4 * t * (1 - t) * .85]], nm); } }
  /** foe: 'grunt' (crab) or 'turtle' and so on; it walks `range` metres each way along world X (so: along the path on the shore, across it in the forest). */
  enemy(foe, f, r, h, o = {}) { return this.add({ t: 'enemy', p: this.F.p(f, r, h), foe, range: 1.5, speed: 1.6, nm: this.nm(foe), ...o }); }
  checkpoint(f, r, h) { return this.add({ t: 'checkpoint', p: this.F.p(f, r, h), nm: this.nm('checkpoint') }); }
  crystal(f, r, h) { return this.add({ t: 'crystal', p: this.F.p(f, r, h), nm: this.nm('crystal') }); }
  /** The glowing lift to the bonus room; back = where he returns to, [f, r, h]. */
  bonus(f, r, h, back) { return this.add({ t: 'bonusplatform', p: this.F.p(f, r, h), to: this.F.p(...back), nm: this.nm('bonus lift') }); }
  /** The stopwatch that starts a time trial: beside the line, a few metres after the start. */
  clock(f, r, h) { return this.add({ t: 'clock', p: this.F.p(f, r, h), nm: this.nm('trial clock') }); }
  gate(f, r, h) { return this.add({ t: 'gate', p: this.F.p(f, r, h), yaw: r3(-this.F.heading), nm: this.nm('finish gate') }); }
  /** Camera and control lane: nodes [[f, r, h], ...] in travel order. None inside the side-scroll zone or on the bend. */
  lane(pts) { for (const [f, r, h] of pts) this.add({ t: 'camnode', p: this.F.p(f, r, h), nm: this.nm('lane') }); }
  /** An invisible wall between two points [f, r], from height h0 up `rise`. */
  hold(nm, a, b, h0, rise = 24) { const A = this.F.p(a[0], a[1], h0), B = this.F.p(b[0], b[1], h0); return this.add({ t: 'wallpath', p: A, pts: [[0, 0], [r3(B[0] - A[0]), r3(B[2] - A[2])]], w: .3, rise, invisible: true, containment: true, edgeGrinding: false, nm: this.nm(nm) }); }
  /** Flat paint or water, no collision. h may be (f, r) => height. */
  sheet(nm, outline, h, color, o = {}) { const F = this.F, local = (x, z) => [(x - F.x) * F.sin - (z - F.z) * F.cos, (x - F.x) * F.cos + (z - F.z) * F.sin]; return this.k.sheet(this.nm(nm), this.w(outline), typeof h === 'function' ? (x, z) => h(...local(x, z)) : h, color, o); }
  /** A camera framing for part of the course: centre [f, r, h], size [along f, height, along r], looking along the section with dist, pitch (down), fov, and turn (degrees the eye sits to the left of straight behind). */
  view(nm, [f, r, h], [lf, up, wr], o = {}) { const { dist = 13, pitch = 28, fov = 49, turn = 0, feather = 8, target = 1.3 } = o, H = (this.F.heading + turn) * deg, T = this.F.p(f, r, h), c = Math.cos(pitch * deg), P = [T[0] - Math.sin(H) * c * dist, T[1] + Math.sin(pitch * deg) * dist, T[2] + Math.cos(H) * c * dist]; const turned = Math.abs(Math.sin(this.F.heading * deg)) > .7;
    return this.add({ t: 'camnode', p: T, s: turned ? [lf, up, wr] : [wr, up, lf], ...(turned || !(this.F.heading % 90) ? {} : { yaw: r3(-this.F.heading) }), radius: feather, cameraView: true, cameraPresentationOnly: true, cameraPosition: P.map(r3), cameraTarget: T, cameraFollowDistance: dist, cameraKeepDistance: true, cameraFollowTargetHeight: target, cameraFov: fov, nm: this.nm(nm) }); }
  /** Shore: a block of running ground from f0 to f1 at height h, r -5 to 1.7, its front standing in the beach. */
  block(nm, f0, f1, h, pal = 'sand', o = {}) { return this.floor(nm, rect(f0, f1, -5, 1.7), { h, bottom: -1, pal, ...o }); }
  /** Shore: the sea runs up the beach into the gap between two blocks. Harmless pool (bed at h `bed`, he climbs out by himself up to 2.4 m), or splash: true = he may not stand in it: it puts him back before the gap, no life lost (for board gaps). water = its level. */
  inlet(nm, f0, f1, o = {}) {
    const { bed = 0, water = .3, splash = false, back = -9 } = o, mouth = (a, b, dy, col, e = 0) => this.sheet(nm + (e ? ' foam' : ' mouth'), [[a, 1.6], [b, 1.6], [b + (b === f1 || e > 0 ? 1.1 : -1.1), 4.72], [a + (a === f0 || e < 0 ? -1.1 : 1.1), 4.72]], (f, r) => (r < 2 ? water : -1.24) + dy, col, { castShadow: false });
    if (splash) this.splash(nm, rect(f0 - .05, f1 + .05, back, 1.62), water); else { this.k.prism(this.nm(nm + ' bed'), this.w(rect(f0 - .06, f1 + .06, -5, 1.6)), [], bed, -1, ['#c4a56b', '#c4a56b', '#a98a56'], { edgeGrinding: false }); this.sheet(nm + ' water', rect(f0 - .06, f1 + .06, -5, 1.62), water, COL.creek, { castShadow: false }); }
    mouth(f0, f1, 0, COL.creek); this.sheet(nm + ' foam', [[f0, 1.62], [f0 + .16, 1.62], [f0 - .85, 4.74], [f0 - 1.2, 4.74]], (f, r) => (r < 2 ? water : -1.24) + .02, COL.foam, { castShadow: false }); this.sheet(nm + ' foam', [[f1 - .16, 1.62], [f1, 1.62], [f1 + 1.2, 4.74], [f1 + .85, 4.74]], (f, r) => (r < 2 ? water : -1.24) + .02, COL.foam, { castShadow: false });
  }
  /** The whole side-scroll: travel zone, shoreline camera and the two hidden walls that hold the play line, from f = f0 to f1 (the start of the bend). Called once, by the first section. */
  side(f0, f1, o = {}) {
    const { dist = 18, pitch = 15, behind = 14, fov = 49, past = 12, reach = 27, low = -14 } = o, F = this.F, mid = (f0 + f1) / 2, th = pitch * deg, y = behind * deg, [tx, tz] = F.at(mid, 0), T = [tx, 5, tz];
    this.add({ t: 'zone', p: F.p((f0 + f1 + past) / 2, 0, 0), s: [f1 + past - f0, 1, 60], dir: 'E', nm: this.nm('side-scroll zone') });
    this.add({ t: 'camnode', p: F.p((f0 - 40 + f1 + reach) / 2, 0, 8), s: [f1 + reach - f0 + 40, 90, 90], radius: 15, cameraView: true, cameraPresentationOnly: true, cameraPosition: [T[0] - dist * Math.cos(th) * Math.sin(y), T[1] + dist * Math.sin(th), T[2] + dist * Math.cos(th) * Math.cos(y)].map(r3), cameraTarget: T.map(r3), cameraFollowDistance: dist, cameraKeepDistance: true, ...(dist > 18 ? { cameraTelephoto: true } : {}), cameraFov: fov, nm: this.nm('shoreline camera') }); // the game keeps a shot within 18 m unless it is marked as a long lens
    for (const r of [-1.1, 1.05]) this.hold(r < 0 ? 'play line, inland side' : 'play line, sea side', [f0, r], [f1, r], low, o.high ?? 50);
  }
}
