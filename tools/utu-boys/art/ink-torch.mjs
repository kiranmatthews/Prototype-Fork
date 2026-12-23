// TORCH'S INK, second hand: the same man (engines, fire, and his mum), fewer things and each of them bigger.
//
//   node tools/utu-boys/art/ink-torch.mjs [folder] [flat] [proof] [only=armL|armR|chest]     writes ink-torch.json there (or beside this file); "flat" adds a
//   picture of every sheet, "proof" says how far the outlines stray from it, "only" draws one; FINE=1 before it: a rough quick look
//
// HOW THE ARMS LIE. They are drawn upright, the way they hang: u goes round the arm (0..1087, and the two edges are one line
// at the inner back of it), v down it (0 the shoulder, 1000 the wrist). An arm is round, so of anything wider than 380 the
// ends are out of sight: one motif to a side, no wider than that.
//   left arm: outside u 700, front 390. On his bike, turned to the rider, he shows the lens u 550 to 880, middle 715, for the
//     whole of the fight: there stand his own sign, the spark plug for a torch, and under it the koala's skull. The piston
//     and the dice are on the front, for when he stands with his arms out.
//   right arm: outside u 300, front 740. The lens sees it only while he rides in: MUM and NO BRAKES outside, the eight ball
//     in front.
//   A plaited band covers v 227 to 301 of both, the glove begins at about 930, the collar ends at about 40.
// On his belly there is a fuel gauge. His navel is its hub, and it says that he is full.
//
// WHAT READS AT FORTY DOTS. Pale things on solid black, with no line round them; black flames with a thin red heart; red ones
// with a heavy black side. A line round a line round a line is mud.
//
// WHAT MAY NOT BE ON HIM: nothing that rolls in on itself, no hook, no woven, saw-toothed or "tribal" band (a row of short
// flames along his belt was one, and is gone), no two jagged strokes side by side. A flame stands on something, ends in one
// point, and that points up; the colour between two black flames runs through to the wrist, so that nothing hangs down.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// ======== THE DRAWING TABLE
// Shapes are laid down with four paints (bare, black, red, green) on a fine grid of cells and traced into plain outlines at
// the end, so that bare fur can be painted like any other colour.

const K = +(process.env.FINE ?? 2); // cells a unit (FINE=1: a quick look)
const INK = { bare: 0, black: 1, red: 2, green: 3 };
const COLOUR = { black: '#1a1722', red: '#7c1f2c', green: '#44603a' };

// ---- transforms: [a b c d e f] as in svg
const I = [1, 0, 0, 1, 0, 0];
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const T = (x, y, r = 0, s = 1, sy = s) => { const a = r * Math.PI / 180, c = Math.cos(a), q = Math.sin(a); return [c * s, q * s, -q * sy, c * sy, x, y]; };
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

// ---- paths into lists of points
const NUM = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;
function flatten(d, m = I, tol = .2) {
  if (Array.isArray(d)) return (Array.isArray(d[0]?.[0]) ? d : [d]).map(p => Object.assign(p.map(q => ap(m, q[0], q[1])), { closed: p.closed ?? true }));
  const out = []; let cur = null, x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, last = '';
  const push = (px, py) => cur.push(ap(m, px, py));
  const cubic = (x1, y1, x2, y2, x3, y3) => {
    const a = ap(m, x, y), b = ap(m, x1, y1), c = ap(m, x2, y2), e = ap(m, x3, y3);
    const bend = Math.max(Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]), Math.hypot(b[0] - 2 * c[0] + e[0], b[1] - 2 * c[1] + e[1])), n = Math.max(1, Math.min(120, Math.ceil(Math.sqrt(.75 * bend / tol))));
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t; cur.push([A * a[0] + B * b[0] + C * c[0] + D * e[0], A * a[1] + B * b[1] + C * c[1] + D * e[1]]); }
    x = x3; y = y3;
  };
  const arc = (rx, ry, rot, big, sweep, ex, ey) => {
    if (!rx || !ry) { x = ex; y = ey; push(x, y); return; }
    const f = rot * Math.PI / 180, c = Math.cos(f), s = Math.sin(f), dx = (x - ex) / 2, dy = (y - ey) / 2, X = c * dx + s * dy, Y = -s * dx + c * dy; rx = Math.abs(rx); ry = Math.abs(ry);
    const l = X * X / (rx * rx) + Y * Y / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * Y * Y - ry * ry * X * X) / (rx * rx * Y * Y + ry * ry * X * X))) * (big === sweep ? -1 : 1), CX = q * rx * Y / ry, CY = -q * ry * X / rx;
    const ox = c * CX - s * CY + (x + ex) / 2, oy = s * CX + c * CY + (y + ey) / 2, a0 = Math.atan2((Y - CY) / ry, (X - CX) / rx); let da = Math.atan2((-Y - CY) / ry, (-X - CX) / rx) - a0;
    if (sweep && da < 0) da += Math.PI * 2; if (!sweep && da > 0) da -= Math.PI * 2;
    const n = Math.max(2, Math.ceil(Math.abs(da) * Math.sqrt(Math.max(rx, ry) * Math.hypot(m[0], m[1]) / tol) / 2.8)); for (let i = 1; i <= n; i++) { const a = a0 + da * i / n; push(c * rx * Math.cos(a) - s * ry * Math.sin(a) + ox, s * rx * Math.cos(a) + c * ry * Math.sin(a) + oy); }
    x = ex; y = ey;
  };
  for (const [, C, rest] of d.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
    let n = (rest.match(NUM) ?? []).map(Number); const rel = C !== C.toUpperCase(), c = C.toUpperCase(); let first = true;
    if (c === 'A') n = (rest.replace(/([\d.+-]+[\s,]+[\d.+-]+[\s,]+[\d.+-]+[\s,]+)([01])[\s,]*([01])[\s,]*/g, '$1$2 $3 ').match(NUM) ?? []).map(Number);
    if (c === 'Z') { if (cur) { cur.closed = true; x = sx; y = sy; } last = c; continue; }
    const take = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[c];
    for (let i = 0; i + take <= n.length; i += take) {
      const a = n.slice(i, i + take), bx = rel ? x : 0, by = rel ? y : 0;
      if (c === 'M' && first) { x = a[0] + bx; y = a[1] + by; sx = x; sy = y; cur = []; cur.closed = false; out.push(cur); push(x, y); }
      else {
        if (last === 'Z' && cur.closed) { cur = []; cur.closed = false; out.push(cur); push(x, y); }
        if (c === 'M' || c === 'L') { x = a[0] + bx; y = a[1] + by; push(x, y); }
        else if (c === 'H') { x = a[0] + bx; push(x, y); } else if (c === 'V') { y = a[0] + by; push(x, y); }
        else if (c === 'C') { cx = a[2] + bx; cy = a[3] + by; cubic(a[0] + bx, a[1] + by, cx, cy, a[4] + bx, a[5] + by); }
        else if (c === 'S') { const px = 'CS'.includes(last) ? 2 * x - cx : x, py = 'CS'.includes(last) ? 2 * y - cy : y; cx = a[0] + bx; cy = a[1] + by; cubic(px, py, cx, cy, a[2] + bx, a[3] + by); }
        else if (c === 'Q' || c === 'T') { let qx, qy, ex, ey; if (c === 'Q') { [qx, qy, ex, ey] = [a[0] + bx, a[1] + by, a[2] + bx, a[3] + by]; } else { qx = 'QT'.includes(last) ? 2 * x - cx : x; qy = 'QT'.includes(last) ? 2 * y - cy : y; ex = a[0] + bx; ey = a[1] + by; } cx = qx; cy = qy; cubic(x + (qx - x) * 2 / 3, y + (qy - y) * 2 / 3, ex + (qx - ex) * 2 / 3, ey + (qy - ey) * 2 / 3, ex, ey); }
        else if (c === 'A') arc(a[0], a[1], a[2], a[3], a[4], a[5] + bx, a[6] + by);
      }
      first = false; last = c;
    }
  }
  return out;
}
/** Half a shape, from its top on the middle line down the right side to its bottom: the whole of it. */
const both = (d) => { const p = flatten(d)[0]; const q = p.map(([x, y]) => [-x, y]).reverse(); const o = [...p, ...q]; o.closed = true; return [o]; };
const mirror = (d) => flatten(d).map(p => Object.assign(p.map(([x, y]) => [-x, y]), { closed: p.closed }));
const disc = (x, y, r, ry = r) => `M${x - r} ${y}A${r} ${ry} 0 1 1 ${x + r} ${y}A${r} ${ry} 0 1 1 ${x - r} ${y}Z`;
const box = (x, y, w, h, r = 0) => r ? `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
/** A line of changing thickness through points: [[x, y, width], ...] (a smooth curve through all of them). */
function brush(pts, n = 14) {
  const P = pts, c = [], g = (a, b, c2, d, t) => .5 * (2 * b + (c2 - a) * t + (2 * a - 5 * b + 4 * c2 - d) * t * t + (3 * b - a - 3 * c2 + d) * t * t * t);
  for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], e = P[i + 1], f = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const t = j / n; c.push([g(a[0], b[0], e[0], f[0], t), g(a[1], b[1], e[1], f[1], t), Math.max(0, g(a[2], b[2], e[2], f[2], t))]); } } c.push(P[P.length - 1]);
  const l = [], r = []; c.forEach(([x, y, w], i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / h, ny = (b[0] - a[0]) / h; l.push([x + nx * w / 2, y + ny * w / 2]); r.push([x - nx * w / 2, y - ny * w / 2]); });
  const o = [...l, ...r.reverse()]; o.closed = true; return [o];
}

// ---- masks: a patch of cells anywhere on the plane
class Mask {
  constructor(x, y, w, h) { this.x = x; this.y = y; this.w = Math.max(1, w); this.h = Math.max(1, h); this.d = new Uint8Array(this.w * this.h); }
  static of(polys, rule = 'nonzero', pad = 2) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of polys) for (const [x, y] of p) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    if (x1 < x0) return new Mask(0, 0, 1, 1);
    const X = Math.floor(x0 * K) - pad, Y = Math.floor(y0 * K) - pad, m = new Mask(X, Y, Math.ceil(x1 * K) + pad - X, Math.ceil(y1 * K) + pad - Y); m.scan(polys, rule); return m;
  }
  scan(polys, rule) {
    const rows = Array.from({ length: this.h }, () => null);
    for (const p of polys) for (let i = 0, n = p.length; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n]; let ax = a[0] * K - this.x, ay = a[1] * K - this.y, bx = b[0] * K - this.x, by = b[1] * K - this.y, dir = 1; if (ay === by) continue; if (ay > by) { [ax, ay, bx, by] = [bx, by, ax, ay]; dir = -1; }
      const from = Math.max(0, Math.ceil(ay - .5)), to = Math.min(this.h - 1, Math.ceil(by - .5) - 1), s = (bx - ax) / (by - ay); for (let y = from; y <= to; y++) (rows[y] ??= []).push([ax + (y + .5 - ay) * s, dir]);
    }
    for (let y = 0; y < this.h; y++) { const r = rows[y]; if (!r) continue; r.sort((a, b) => a[0] - b[0]); let w = 0; for (let i = 0; i + 1 < r.length; i++) { w += r[i][1]; if (rule === 'evenodd' ? i % 2 === 0 : w !== 0) { const f = Math.max(0, Math.ceil(r[i][0] - .5)), t = Math.min(this.w, Math.ceil(r[i + 1][0] - .5)); if (t > f) this.d.fill(1, y * this.w + f, y * this.w + t); } } }
  }
  at(x, y) { x -= this.x; y -= this.y; return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  grown(p) { const m = new Mask(this.x - p, this.y - p, this.w + 2 * p, this.h + 2 * p); for (let y = 0; y < this.h; y++) m.d.set(this.d.subarray(y * this.w, (y + 1) * this.w), (y + p) * m.w + p); return m; }
  /** Everything within r units of it (or, r < 0, only what is that far inside). */
  grow(r) {
    if (!r) return this; const R = Math.abs(r) * K, m = this.grown(r > 0 ? Math.ceil(R) + 2 : 2), d = edt(m, r > 0 ? 1 : 0), q = R * R; for (let i = 0; i < d.length; i++) m.d[i] = r > 0 ? (d[i] <= q ? 1 : 0) : (d[i] > q ? 1 : 0); return m;
  }
  or(...o) { let x0 = this.x, y0 = this.y, x1 = this.x + this.w, y1 = this.y + this.h; for (const m of o) { x0 = Math.min(x0, m.x); y0 = Math.min(y0, m.y); x1 = Math.max(x1, m.x + m.w); y1 = Math.max(y1, m.y + m.h); } const r = new Mask(x0, y0, x1 - x0, y1 - y0); for (const m of [this, ...o]) for (let y = 0; y < m.h; y++) for (let x = 0, i = y * m.w, j = (y + m.y - y0) * r.w + m.x - x0; x < m.w; x++, i++, j++) if (m.d[i]) r.d[j] = 1; return r; }
  minus(...o) { const r = this.copy(); for (const m of o) for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.d[y * r.w + x] && m.at(x + r.x, y + r.y)) r.d[y * r.w + x] = 0; return r; }
  and(...o) { const r = this.copy(); for (const m of o) for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.d[y * r.w + x] && !m.at(x + r.x, y + r.y)) r.d[y * r.w + x] = 0; return r; }
  copy() { const r = new Mask(this.x, this.y, this.w, this.h); r.d.set(this.d); return r; }
  move(dx, dy) { const r = this.copy(); r.x += Math.round(dx * K); r.y += Math.round(dy * K); return r; }
  /** Its holes stopped up, those smaller than `most` square units (a slit between two flames is a mistake, a gap is open at the top). */
  filled(most) {
    const { w, h } = this, r = this.copy(), seen = new Uint8Array(w * h), q = new Int32Array(w * h), big = most * K * K;
    for (let i = 0; i < seen.length; i++) { if (seen[i] || r.d[i]) continue; let n = 1, k = 0, open = false; q[0] = i; seen[i] = 1; while (k < n) { const j = q[k++], y = j / w | 0, x = j - y * w; if (!x || !y || x === w - 1 || y === h - 1) open = true; for (const o of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y ? j - w : -1, y < h - 1 ? j + w : -1]) if (o >= 0 && !seen[o] && !r.d[o]) { seen[o] = 1; q[n++] = o; } } if (!open && n < big) for (let j = 0; j < n; j++) r.d[q[j]] = 1; }
    return r;
  }
  /** Its sharp corners taken off (r units), outside and inside. */
  soft(r, inside = r) { let m = this; if (r) m = m.grow(-r).grow(r); if (inside) m = m.grow(inside).grow(-inside); return m; }
}
/** Squared distance (cells) to the nearest cell that holds v (Felzenszwalb and Huttenlocher). */
function edt(m, v) {
  const { w, h, d } = m, INF = 1e12, f = new Float64Array(w * h), n = Math.max(w, h), a = new Float64Array(n), z = new Float64Array(n + 1), p = new Int32Array(n), o = new Float64Array(n);
  for (let i = 0; i < f.length; i++) f[i] = d[i] === v ? 0 : INF;
  const line = len => { let k = 0; p[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < len; q++) { let s; while (true) { const r = p[k]; s = (a[q] + q * q - a[r] - r * r) / (2 * q - 2 * r); if (s <= z[k] && k > 0) k--; else break; } if (s <= z[k]) { p[k] = q; z[k + 1] = INF; } else { k++; p[k] = q; z[k] = s; z[k + 1] = INF; } } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = p[k]; o[q] = (q - r) * (q - r) + a[r]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) a[y] = f[y * w + x]; line(h); for (let y = 0; y < h; y++) f[y * w + x] = o[y]; }
  for (let y = 0; y < h; y++) { const s = y * w; for (let x = 0; x < w; x++) a[x] = f[s + x]; line(w); for (let x = 0; x < w; x++) f[s + x] = o[x]; }
  return f;
}
/** The inside of an outline. */
const area = (d, m = I, rule = 'nonzero') => Mask.of(flatten(d, m), rule);
/** A line along an outline, w thick (in its own measure, before m). */
function line(d, w, m = I, { cap = 'round', join = 'round' } = {}) {
  const s = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), r = w * s / 2, polys = [], ring = (x, y) => { const n = Math.max(10, Math.ceil(r * 1.6)), o = []; for (let i = 0; i < n; i++) o.push([x + r * Math.cos(i * 2 * Math.PI / n), y + r * Math.sin(i * 2 * Math.PI / n)]); return o; };
  for (const p0 of flatten(d, m)) {
    const p = p0.filter((q, i) => !i || Math.hypot(q[0] - p0[i - 1][0], q[1] - p0[i - 1][1]) > 1e-6); if (p0.closed && p.length > 1 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1e-6) p.pop();
    const n = p.length, segs = p0.closed ? n : n - 1; if (n === 1) { polys.push(ring(...p[0])); continue; }
    for (let i = 0; i < segs; i++) {
      let [ax, ay] = p[i], [bx, by] = p[(i + 1) % n]; const l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l; if (cap === 'square' && !p0.closed) { if (!i) { ax -= ux * r; ay -= uy * r; } if (i === segs - 1) { bx += ux * r; by += uy * r; } }
      polys.push([[ax - uy * r, ay + ux * r], [bx - uy * r, by + ux * r], [bx + uy * r, by - ux * r], [ax + uy * r, ay - ux * r]].reverse());
    }
    for (let i = 0; i < n; i++) {
      const end = !p0.closed && (i === 0 || i === n - 1); if (end) { if (cap === 'round') polys.push(ring(...p[i])); continue; }
      if (join === 'round') { polys.push(ring(...p[i])); continue; }
      const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), u = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], v = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], cr = u[0] * v[1] - u[1] * v[0], q = cr > 0 ? -1 : 1;
      const p1 = [b[0] - q * u[1] * r, b[1] + q * u[0] * r], p2 = [b[0] - q * v[1] * r, b[1] + q * v[0] * r], mx = -q * (u[1] + v[1]), my = q * (u[0] + v[0]), ml = Math.hypot(mx, my), long = ml > 1e-6 ? r / (ml / 2) : 0, tip = long && long < r * 4 ? [b[0] + mx / ml * long, b[1] + my / ml * long] : null;
      const o = tip ? [b, p1, tip, p2] : [b, p1, p2]; const A = o.reduce((s2, q2, j) => { const e = o[(j + 1) % o.length]; return s2 + q2[0] * e[1] - e[0] * q2[1]; }, 0); polys.push(A > 0 ? o.reverse() : o);
    }
  }
  // (every piece turns the same way round, so they add up)
  for (const q of polys) { let A = 0; for (let j = 0; j < q.length; j++) { const e = q[(j + 1) % q.length]; A += q[j][0] * e[1] - e[0] * q[j][1]; } if (A < 0) q.reverse(); }
  return Mask.of(polys, 'nonzero');
}

// ---- a sheet
class Sheet {
  /** w, h in units; round: it goes all the way round something, its left and right edge meet. */
  constructor(w, h, round = false) { this.w = w; this.h = h; this.W = Math.round(w * K); this.H = Math.round(h * K); this.round = round; this.c = new Uint8Array(this.W * this.H); }
  put(m, ink, clip) { const v = INK[ink]; for (let y = 0; y < m.h; y++) { const Y = y + m.y; if (Y < 0 || Y >= this.H) continue; for (let x = 0; x < m.w; x++) { if (!m.d[y * m.w + x]) continue; let X = x + m.x; if (clip && !clip.at(X, Y)) continue; if (this.round) X = ((X % this.W) + this.W) % this.W; else if (X < 0 || X >= this.W) continue; this.c[Y * this.W + X] = v; } } return this; }
  /** Crumbs swept up: anything smaller than `least` square units takes the paint of what lies round it. */
  clean(least = 90) {
    const { W, H, c } = this, seen = new Uint8Array(W * H), q = new Int32Array(W * H), big = least * K * K; let swept = 0;
    for (let i = 0; i < c.length; i++) { if (seen[i]) continue; let n = 1, h = 0; const v = c[i], round = [0, 0, 0, 0]; q[0] = i; seen[i] = 1;
      while (h < n) { const j = q[h++], y = j / W | 0, x = j - y * W; for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (Y < 0 || Y >= H) continue; const Z = this.round ? (X + W) % W : X; if (Z < 0 || Z >= W) continue; const o = Y * W + Z; if (c[o] !== v) { round[c[o]]++; continue; } if (!seen[o]) { seen[o] = 1; q[n++] = o; } } }
      if (n < big) { const to = round.indexOf(Math.max(...round)); for (let j = 0; j < n; j++) c[q[j]] = to; swept++; } }
    return swept;
  }
  share() { const n = [0, 0, 0, 0]; for (const v of this.c) n[v]++; return n.map(v => +(v / this.c.length).toFixed(3)); }
  /** A picture of it: [width, height, rgb]; `per` units a dot. */
  picture(per = 1, fur = [139, 132, 138]) {
    const RGB = [fur, ...['black', 'red', 'green'].map(k => [1, 3, 5].map(i => parseInt(COLOUR[k].slice(i, i + 2), 16)))], s = per * K, w = Math.floor(this.W / s), h = Math.floor(this.H / s), o = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, n = 0; for (let j = Math.floor(y * s); j < Math.floor((y + 1) * s); j++) for (let i = Math.floor(x * s); i < Math.floor((x + 1) * s); i++) { const q = RGB[this.c[j * this.W + i]]; r += q[0]; g += q[1]; b += q[2]; n++; } const k = (y * w + x) * 3; o[k] = r / n; o[k + 1] = g / n; o[k + 2] = b / n; }
    return [w, h, o];
  }
}
function png(file, [w, h, rgb]) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), crc = b => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const raw = Buffer.alloc(h * (w * 3 + 1)); for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

// ---- tracing: the edge of a paint into curves
/** All of one paint on a sheet as outlines; `turn` puts a point of the sheet where it belongs in the finished drawing. */
function trace(s, ink, turn = (x, y) => [x, y], { under = [], tol = .4, least = 40 } = {}) {
  const v = INK[ink], M = 8 * K, W = s.W + 2 * M, H = s.H + 2 * M, on = new Uint8Array(W * H), take = new Set([v]);
  const cell = (x, y) => { x -= M; y -= M; x = s.round ? ((x % s.W) + s.W) % s.W : Math.max(0, Math.min(s.W - 1, x)); return s.c[Math.max(0, Math.min(s.H - 1, y)) * s.W + x]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (take.has(cell(x, y))) on[y * W + x] = 1;
  if (under.length) { // (a colour runs on a little under the black round it, so that no fur shows between them)
    const reach = 3 * K, m = new Mask(0, 0, W, H); m.d.set(on); const g = edt(m, 1), set = new Set(under.map(k => INK[k])); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!on[i] && g[i] <= reach * reach && set.has(cell(x, y))) on[i] = 1; }
  }
  // soften (a small tent), then walk the half-way line
  const f = new Float32Array(W * H), g = new Float32Array(W * H), k3 = [.25, .5, .25];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f[y * W + x] = k3[0] * on[y * W + Math.max(0, x - 1)] + k3[1] * on[y * W + x] + k3[2] * on[y * W + Math.min(W - 1, x + 1)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = k3[0] * f[Math.max(0, y - 1) * W + x] + k3[1] * f[y * W + x] + k3[2] * f[Math.min(H - 1, y + 1) * W + x];
  for (let x = 0; x < W; x++) g[x] = g[(H - 1) * W + x] = 0; for (let y = 0; y < H; y++) g[y * W] = g[y * W + W - 1] = 0;
  const next = new Map(), key = (x, y, h) => (y * W + x) * 2 + h, where = new Map(), lerp = (a, b) => (.5 - a) / (b - a);
  const pt = (x, y, side) => { let kx = x, ky = y, h; if (side === 0) h = 1; else if (side === 1) { kx = x + 1; h = 0; } else if (side === 2) { ky = y + 1; h = 1; } else h = 0; const q = key(kx, ky, h); if (!where.has(q)) where.set(q, h ? [kx + lerp(g[ky * W + kx], g[ky * W + kx + 1]), ky] : [kx, ky + lerp(g[ky * W + kx], g[(ky + 1) * W + kx])]); return q; };
  const TAB = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = g[y * W + x], b = g[y * W + x + 1], c = g[(y + 1) * W + x + 1], d = g[(y + 1) * W + x], n = (a > .5 ? 1 : 0) | (b > .5 ? 2 : 0) | (c > .5 ? 4 : 0) | (d > .5 ? 8 : 0); if (!n || n === 15) continue;
    const e = n === 5 ? ((a + b + c + d) / 4 > .5 ? [[3, 2], [1, 0]] : [[3, 0], [1, 2]]) : n === 10 ? ((a + b + c + d) / 4 > .5 ? [[0, 3], [2, 1]] : [[0, 1], [2, 3]]) : TAB[n]; for (const [p, q] of e) next.set(pt(x, y, p), pt(x, y, q));
  }
  const loops = []; for (const start of next.keys()) { if (!next.has(start)) continue; const l = []; let q = start; while (next.has(q)) { l.push(where.get(q)); const n = next.get(q); next.delete(q); q = n; } if (l.length > 8) loops.push(l.map(([x, y]) => [(x + .5 - M) / K, (y + .5 - M) / K])); }
  let d = '';
  for (const l of loops) { let A = 0; for (let i = 0; i < l.length; i++) { const b = l[(i + 1) % l.length]; A += l[i][0] * b[1] - b[0] * l[i][1]; } if (Math.abs(A / 2) < least) continue; d += write(curves(l, tol), turn); }
  return d;
}
/** Written on whole units. A handle is set on the grid where it keeps its direction, rather than where it is nearest: that is what keeps a round thing round. */
function write(cs, turn) {
  const p = q => { const [a, b] = turn(...q); return [Math.round(a), Math.round(b)]; }, s0 = p(cs[0][0]); let o = `M${s0[0]} ${s0[1]}`, at = s0, last = '';
  const handle = (from, to, at) => { const f = turn(...from), q = turn(...to), d = sub(q, f), h = Math.hypot(...d); if (h < 1) return at; const t = unit(d), x = Math.round(at[0] + d[0]), y = Math.round(at[1] + d[1]); let best = [x, y], cost = 1e9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const v = [x + i - at[0], y + j - at[1]], along = dot(v, t), c = Math.abs(v[0] * t[1] - v[1] * t[0]) + .3 * Math.abs(along - h); if (along > 0 && c < cost) { cost = c; best = [x + i, y + j]; } } return best; };
  for (const c of cs) {
    const e = p(c.at(-1)); if (c.length === 2) { if (e[0] === at[0] && e[1] === at[1]) continue; o += e[1] === at[1] ? `H${e[0]}` : e[0] === at[0] ? `V${e[1]}` : `L${e[0]} ${e[1]}`; last = 'L'; } else { const a = handle(c[0], c[1], at), b = handle(c[3], c[2], e); o += (last === 'C' ? ' ' : 'C') + `${a[0]} ${a[1]} ${b[0]} ${b[1]} ${e[0]} ${e[1]}`; last = 'C'; } at = e;
  }
  return o + 'Z';
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], unit = a => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1], bent = (u, v) => Math.atan2(u[0] * v[1] - u[1] * v[0], dot(u, v)), apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The line through some points, the way they run: its middle, its direction, how it bends (y = c x x + e, off to its side), how far they stray from the straight. */
function through(p) {
  const n = p.length, m = [0, 0]; for (const q of p) { m[0] += q[0] / n; m[1] += q[1] / n; } let xx = 0, xy = 0, yy = 0; for (const q of p) { const x = q[0] - m[0], y = q[1] - m[1]; xx += x * x; xy += x * y; yy += y * y; }
  const a = .5 * Math.atan2(2 * xy, xx - yy); let t = [Math.cos(a), Math.sin(a)]; if (dot(t, sub(p[n - 1], p[0])) < 0) t = [-t[0], -t[1]]; const side = [t[1], -t[0]];
  let far = 0, s2 = 0, s4 = 0, ds = 0; for (const q of p) { const v = sub(q, m), x = dot(v, t), d = dot(v, side); far = Math.max(far, Math.abs(d)); s2 += x * x; s4 += x ** 4; ds += d * x * x; }
  const den = s4 - s2 * s2 / n, c = den > 1e-9 ? ds / den : 0, long = apart(p[0], p[n - 1]); return { m, t, side, c, e: -c * s2 / n, far, sag: Math.abs(c) * long * long / 4 };
}
/** How a side runs into its corner: the points of it from the corner on (the near end first): a point of it there and its direction, away from the corner. */
function near(p) { const f = through(p), c = p.length > 15 ? f.c : 0, e = p.length > 15 ? f.e : 0, x = dot(sub(p[0], f.m), f.t); return { m: [0, 1].map(i => f.m[i] + f.t[i] * x + f.side[i] * (c * x * x + e)), t: unit([0, 1].map(i => f.t[i] + f.side[i] * 2 * c * x)) }; }
/** A closed run of points into straight pieces and cubic curves, its corners kept: they are put back where its two sides meet (the grid of cells has blunted them). */
function curves(l, tol) {
  const H = .5, P = []; let left = 0; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length], L = apart(a, b); let d = left; for (; d < L; d += H) P.push([a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L]); left = d - L; }
  const n = P.length, at = i => P[((i % n) + n) % n], some = (i, j) => { const o = []; for (let k = i; i <= j ? k <= j : k >= j; k += i <= j ? 1 : -1) o.push(at(k)); return o; }; if (n < 12) return [[P[0], P[n >> 1]], [P[n >> 1], P[0]]];
  tol = Math.max(.16, Math.min(tol, n * H / 110)); // (a small thing is drawn finer)
  // where it turns sharply
  const turn = P.map((_, i) => Math.abs(bent(sub(at(i - 1), at(i - 5)), sub(at(i + 5), at(i + 1))))), sharp = [];
  for (let i = 0; i < n; i++) { if (turn[i] < .7) continue; let top = true; for (let j = -5; j <= 5 && top; j++) { const o = turn[((i + j) % n + n) % n]; if (j && (o > turn[i] || (o === turn[i] && j < 0))) top = false; } if (top) sharp.push(i); }
  // every corner: where its two sides meet, how it is come to and how it is left. (Where the piece that is missing out there is wide, it is no corner but a round end. A corner has no direction to keep: null.)
  const look = list => list.map((i, k) => {
    const N = list.length, back = N > 1 ? (i - list[(k + N - 1) % N] + n) % n : n >> 1, on = N > 1 ? (list[(k + 1) % N] - i + n) % n : n >> 1, r = d => Math.max(5, Math.min(26, d - 2)), A = near(some(i - 2, i - r(back))), Z = near(some(i + 2, i + r(on))), come = [-A.t[0], -A.t[1]], w = Math.abs(bent(come, Z.t)), x = Math.sin(bent(come, Z.t)), most = Math.max(.8, Math.min(7, .8 * Math.tan(Math.min(w, 3.1) / 2)));
    let p = at(i), off = w > 1.6 && apart(at(i - 4), at(i + 4)) > 1.8 ? 99 : 0; if (Math.abs(x) > .12) { const v = sub(Z.m, A.m), s = (v[0] * Z.t[1] - v[1] * Z.t[0]) / x, q = [A.m[0] + come[0] * s, A.m[1] + come[1] * s]; off = apart(q, p); if (off < most) p = q; }
    return { i, p, come: null, go: null, off, most, hard: 2, w };
  });
  const knots0 = look(sharp).filter(k => k.off < k.most && k.w > .5), knots = knots0.length ? look(knots0.map(k => k.i)) : [(t => ({ i: 0, p: P[0], come: t, go: t, hard: 1 }))(through(some(-6, 6)).t)];
  const out = [];
  knots.forEach((a, k) => {
    const b = knots[(k + 1) % knots.length]; let e = b.i; if (e <= a.i) e += n; let q = e - b.hard > a.i + a.hard ? some(a.i + a.hard, e - b.hard) : []; if (q.length < 3) { out.push([a.p, b.p]); return; }
    for (let turn = 0; turn < 5; turn++) q = q.map((v, i) => i && i < q.length - 1 ? [(q[i - 1][0] + 2 * v[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * v[1] + q[i + 1][1]) / 4] : v); // (the steps of the grid)
    const run = [a.p, ...q, b.p], m = run.length - 1, whole = through(q); if (whole.far < .3 && whole.sag < .075 && apart(a.p, b.p) > 1 && Math.abs(bent(unit(sub(b.p, a.p)), whole.t)) < .12) { out.push([a.p, b.p]); return; }
    // what is straight for more than 24 units is drawn straight (a wide bow is not), and the rest is fitted in between
    let from = 0, p0 = a.p, t0 = a.go; const flat = (i, j) => { const f = through(run.slice(Math.max(1, i), Math.min(m, j + 1))); return f.far < .28 && f.sag < .055 ? f : null; };
    const bow = (j, p1, t1) => { if (j > from) fit([p0, ...run.slice(from + 1, j), p1], t0, t1 && [-t1[0], -t1[1]], tol, out, 0); };
    for (let i = 0; i + 48 <= m;) {
      let f = flat(i, i + 48); if (!f) { i += 2; continue; } let j = i + 48; while (j < m) { const g = flat(i, Math.min(m, j + 8)); if (!g) break; f = g; j = Math.min(m, j + 8); }
      const on = v => { const s = dot(sub(v, f.m), f.t); return [f.m[0] + f.t[0] * s, f.m[1] + f.t[1] * s]; }, s = i ? i + 2 : 0, z = j < m ? j - 2 : m, ps = s ? on(run[s]) : a.p, pz = z < m ? on(run[z]) : b.p;
      if (s > from) bow(s, ps, f.t); out.push([ps, pz]); from = z; p0 = pz; t0 = f.t; i = z + 10;
    }
    if (from < m) bow(m, b.p, b.come);
  });
  return out;
}
/** Cubic curves through points, from the first to the last. t1, t2: the directions at its two ends, inwards, or null: whatever suits it. */
function fit(p, t1, t2, tol, out, depth) {
  const n = p.length, a = p[0], b = p[n - 1]; if (n < 3) { out.push([a, b]); return; }
  let u = [0]; for (let i = 1; i < n; i++) u.push(u[i - 1] + apart(p[i], p[i - 1])); const len = u[n - 1]; u = u.map(v => v / len);
  let best, err, split;
  for (let turn = 0; turn < 8; turn++) { best = bez(p, u, t1, t2, len); [err, split] = worst(p, u, best); if (err < tol) { out.push(best); return; } if (err > tol * 30) break; u = better(p, u, best); }
  if (depth > 24 || n < 8) { out.push(best); return; }
  // cut where it is worst, or close by where the line runs over a whole unit
  split = Math.max(2, Math.min(n - 3, split)); let to = split, cost = 1e9; for (let i = Math.max(2, split - 8); i <= Math.min(n - 3, split + 8); i++) { const c = Math.hypot(p[i][0] - Math.round(p[i][0]), p[i][1] - Math.round(p[i][1])) + Math.abs(i - split) * .02; if (c < cost) { cost = c; to = i; } }
  const g = Math.min(10, to, n - 1 - to), c = g > 3 ? through(p.slice(to - g, to + g + 1)).t : unit(sub(p[to + g], p[to - g])); fit(p.slice(0, to + 1), t1, [-c[0], -c[1]], tol, out, depth + 1); fit(p.slice(to), c, t2, tol, out, depth + 1);
}
const B = (c, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t; return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]]; };
/** The one curve that lies closest to all the points: each handle is one unknown (how long) if its direction is given, two if it is free. */
function bez(p, u, t1, t2, len) {
  const a = p[0], b = p.at(-1), few = p.length < 7, seg = apart(a, b), dir = v => v ?? null, one = few && !t1 ? unit(sub(p[Math.min(2, p.length - 1)], a)) : dir(t1), two = few && !t2 ? unit(sub(p[Math.max(0, p.length - 3)], b)) : dir(t2);
  const base = [...(one ? [[one, 1]] : [[[1, 0], 1], [[0, 1], 1]]), ...(two ? [[two, 2]] : [[[1, 0], 2], [[0, 1], 2]])], N = base.length, M = Array.from({ length: N }, () => new Float64Array(N + 1));
  for (let i = 0; i < p.length; i++) { const t = u[i], s = 1 - t, w = [s * s * s, 3 * t * s * s, 3 * t * t * s, t * t * t], q = [0, 1].map(k => p[i][k] - a[k] * (w[0] + w[1]) - b[k] * (w[2] + w[3])); for (let r = 0; r < N; r++) { const [vr, kr] = base[r]; for (let c = 0; c < N; c++) M[r][c] += w[kr] * w[base[c][1]] * dot(vr, base[c][0]); M[r][N] += w[kr] * dot(vr, q); } }
  let ok = true; for (let c = 0; c < N && ok; c++) { let k = c; for (let r = c + 1; r < N; r++) if (Math.abs(M[r][c]) > Math.abs(M[k][c])) k = r; if (Math.abs(M[k][c]) < 1e-9) { ok = false; break; } [M[c], M[k]] = [M[k], M[c]]; for (let r = 0; r < N; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let j = c; j <= N; j++) M[r][j] -= f * M[c][j]; } }
  const x = ok ? M.map((r, i) => r[N] / r[i]) : [], h1 = ok ? (one ? [one[0] * x[0], one[1] * x[0]] : [x[0], x[1]]) : null, h2 = ok ? (two ? [two[0] * x[N - 1], two[1] * x[N - 1]] : [x[N - 2], x[N - 1]]) : null;
  const chord = unit(sub(b, a)), good = (h, t, away) => { const l = Math.hypot(...h); return l > 1e-3 * seg && l < 2 * len && dot(h, t ?? away) > (t ? 0 : -.5 * l); };
  if (!ok || !good(h1, one, chord) || !good(h2, two, [-chord[0], -chord[1]])) { const s1 = one ?? unit(sub(p[Math.min(6, p.length - 1)], a)), s2 = two ?? unit(sub(p[Math.max(0, p.length - 7)], b)); return [a, [a[0] + s1[0] * seg / 3, a[1] + s1[1] * seg / 3], [b[0] + s2[0] * seg / 3, b[1] + s2[1] * seg / 3], b]; }
  return [a, [a[0] + h1[0], a[1] + h1[1]], [b[0] + h2[0], b[1] + h2[1]], b];
}
function worst(p, u, c) { let m = 0, s = p.length >> 1; for (let i = 1; i < p.length - 1; i++) { const q = B(c, u[i]), d = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); if (d > m) { m = d; s = i; } } return [m, s]; }
function better(p, u, c) { return u.map((t, i) => { const q = B(c, t), s = 1 - t, d1 = [3 * s * s * (c[1][0] - c[0][0]) + 6 * s * t * (c[2][0] - c[1][0]) + 3 * t * t * (c[3][0] - c[2][0]), 3 * s * s * (c[1][1] - c[0][1]) + 6 * s * t * (c[2][1] - c[1][1]) + 3 * t * t * (c[3][1] - c[2][1])], d2 = [6 * s * (c[2][0] - 2 * c[1][0] + c[0][0]) + 6 * t * (c[3][0] - 2 * c[2][0] + c[1][0]), 6 * s * (c[2][1] - 2 * c[1][1] + c[0][1]) + 6 * t * (c[3][1] - 2 * c[2][1] + c[1][1])], e = [q[0] - p[i][0], q[1] - p[i][1]], den = dot(d1, d1) + dot(e, d2); return Math.max(0, Math.min(1, den ? t - dot(e, d1) / den : t)); }); }

// ======== THE MOTIFS
// Every one is drawn upright round its own middle and stamped on a sheet through a transform m. On solid black a thing is
// simply left bare, with no line round it: that is what still reads when an arm is forty dots thick.
const D = Math.PI / 180;
const pol = (a, r, cx = 0, cy = 0) => [cx + r * Math.sin(a * D), cy - r * Math.cos(a * D)]; // a: degrees from straight up, clockwise
const arcPts = (a0, a1, r, cx = 0, cy = 0, step = 5) => { const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / step)); return Array.from({ length: n + 1 }, (_, i) => pol(a0 + (a1 - a0) * i / n, r, cx, cy)); };
const flip = (k, d) => k > 0 ? d : mirror(d);
const poly = p => [p];
const all = (...m) => m[0].or(...m.slice(1));

/** A solid thing: bare round it (halo), a black outline (w), and its own fill. */
function stamp(s, shape, { w = 14, halo = 0, fill = 'bare' } = {}) { if (halo) s.put(shape.grow(w + halo), 'bare'); if (w) s.put(shape.grow(w), 'black'); if (fill) s.put(shape, fill); return shape; }

// ---- letters: heavy slab ones from a wanted poster, 100 high
const slab = (...b) => b.map(([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
const spur = (x, k, y = 50, r = 9) => [[x, y - r], [x + k * r * .9, y], [x, y + r]];
const LETTER = {
  ' ': [54, []],
  M: [124, [...slab([0, 0, 40, 17], [84, 0, 40, 17], [0, 83, 48, 17], [76, 83, 48, 17], [11, 0, 25, 100], [88, 0, 25, 100]), [[20, 0], [44, 0], [62, 44], [80, 0], [104, 0], [71, 82], [53, 82]], spur(11, -1), spur(113, 1)]],
  U: [108, [...slab([0, 0, 48, 17], [62, 0, 46, 17], [11, 0, 26, 64], [74, 0, 23, 64]), 'M11 60C11 90 28 102 54 102C80 102 97 90 97 60L74 60C74 75 67 83 56 83C44 83 37 75 37 60Z', spur(11, -1, 44), spur(97, 1, 44)]],
  E: [94, [...slab([0, 0, 90, 18], [0, 82, 94, 18], [11, 0, 27, 100], [30, 41, 34, 18], [72, 0, 18, 34], [76, 66, 18, 34], [52, 30, 14, 40]), spur(11, -1)]],
  F: [90, [...slab([0, 0, 90, 18], [0, 83, 50, 17], [11, 0, 27, 100], [30, 42, 34, 18], [72, 0, 18, 35], [52, 31, 14, 40]), spur(11, -1)]],
  N: [118, [...slab([0, 0, 42, 17], [74, 0, 44, 17], [0, 83, 46, 17], [11, 0, 22, 100], [85, 0, 22, 100]), [[12, 0], [42, 0], [107, 100], [77, 100]], spur(11, -1, 56), spur(107, 1, 44)]],
  B: [102, [...slab([0, 0, 30, 17], [0, 83, 30, 17], [11, 0, 26, 100]), '@M20 0H63C86 0 96 10 96 26C96 38 90 46 80 49C94 53 102 62 102 75C102 92 90 100 66 100H20ZM36 17V41H57C67 41 71 37 71 29C71 21 67 17 57 17ZM36 58V83H59C71 83 76 79 76 70.5C76 62 71 58 59 58Z', spur(11, -1)]],
  R: [108, [...slab([0, 0, 30, 17], [0, 83, 47, 17], [11, 0, 26, 100], [74, 83, 34, 17]), '@M20 0H65C89 0 99 11 99 29C99 47 87 58 67 58H20ZM36 17V42H58C69 42 74 38 74 29.5C74 21 69 17 58 17Z', [[46, 52], [74, 50], [101, 100], [73, 100]], spur(11, -1)]],
  A: [114, [...slab([0, 83, 44, 17], [68, 83, 46, 17], [38, 0, 36, 15], [32, 58, 48, 16]), [[46, 0], [69, 0], [106, 100], [78, 100]], [[45, 0], [66, 0], [36, 100], [9, 100]]]],
  K: [112, [...slab([0, 0, 47, 17], [0, 83, 47, 17], [11, 0, 26, 100], [66, 0, 44, 17], [68, 83, 44, 17]), [[34, 66], [34, 46], [76, 6], [102, 6], [60, 52]], [[46, 48], [68, 40], [105, 100], [76, 100]], spur(11, -1)]],
  S: [90, ['~M77 31C76 18 64 12.5 47 12.5C29 12.5 14.5 18 14.5 31C14.5 45 29 48 46 51C64 54 77 57 77 70C77 83 62 87.5 45 87.5C28 87.5 14 82 13 69', ...slab([70, 4, 14, 33], [5, 63, 14, 33])]],
  O: [104, ['M52 -2C84 -2 104 20 104 50C104 80 84 102 52 102C20 102 0 80 0 50C0 20 20 -2 52 -2ZM52 17C36 17 28 32 28 50C28 68 36 83 52 83C68 83 76 68 76 50C76 32 68 17 52 17Z']],
};
/** The same poster's narrow letters, for the longer word: [width, outline, holes...], 100 high. */
const NARROW = {
  B: [60, 'M0 0H38C52 0 58 8 58 24C58 37 53 44 46 48C55 52 60 60 60 74C60 92 52 100 38 100H0V84H5V16H0ZM26 17V41H32C37 41 38 38 38 29C38 20 37 17 32 17ZM26 57V83H33C38 83 39 80 39 70C39 60 38 57 33 57Z'],
  R: [64, 'M0 0H38C53 0 59 9 59 29C59 43 55 50 48 54L60 84H64V100H42L28 60H26V84H31V100H0V84H5V16H0ZM26 17V44H32C38 44 39 40 39 30C39 20 38 17 32 17Z'],
  A: [66, 'M20 0H46L61 84H66V100H39V84H42L40 72H26L24 84H28V100H0V84H5ZM33 26L28.5 56H37.5Z'],
  K: [66, 'M0 0H31V16H26V38L41 16H36V0H64V16H59L42 44L60 84H66V100H39V84H41L26 58V84H31V100H0V84H5V16H0Z'],
  E: [58, 'M0 0H56V31H41V17H26V41H33V33H46V67H33V58H26V83H42V68H58V100H0V84H5V16H0Z'],
  S: [60, '~M47 32C47 19 41 12 30 12C18 12 12 19 12 29C12 41 19 45 30 50C41 55 48 60 48 71C48 82 42 88 30 88C18 88 12 81 12 68', 'M40 3H58V35H45Z', 'M1 65H15L20 97H1Z'],
};
const narrow = (text, m, h, gap = 9) => { const k = h / 100, wide = [...text].map(c => NARROW[c][0]), full = wide.reduce((a, b) => a + b, 0) + gap * (text.length - 1), out = []; let x = -full / 2; [...text].forEach((c, i) => { const q = mul(m, T(x * k, -h / 2, 0, k)); for (const d of NARROW[c].slice(1)) out.push(d[0] === '~' ? line(d.slice(1), 22, q, { cap: 'butt' }) : area(d, q, 'evenodd')); x += wide[i] + gap; }); return all(...out); };
/** A word on a line or on a bow: its middle at (0, 0); `h` high, `r`: the bow's radius (its middle below, or above if r < 0). */
function word(text, m, h, { r = 0, gap = 9, squeeze = 1, plain = false } = {}) {
  const k = h / 100, wide = [...text].map(c => LETTER[c][0] * squeeze), full = wide.reduce((a, b) => a + b, 0) + gap * (text.length - 1); let x = -full / 2; const out = [];
  [...text].forEach((c, i) => { const mid = (x + wide[i] / 2) * k, a = r ? mid / r : 0, at = r ? T(Math.sin(a) * r, r - Math.cos(a) * r, a / D) : T(mid, 0), q = mul(mul(m, at), T(-wide[i] / 2 * k, -h / 2, 0, k * squeeze, k)); for (const p of LETTER[c][1]) if (!plain || typeof p === 'string' || p.length > 3) out.push(typeof p !== 'string' ? area(poly(p), q) : p[0] === '~' ? line(p.slice(1), 25, q, { cap: 'butt' }) : area(p.replace('@', ''), q, c === 'O' || p[0] === '@' ? 'evenodd' : 'nonzero')); x += wide[i] + gap; });
  return all(...out);
}

// ---- the hot-rod skull: a koala's (round ears with a torn fringe, the long nose hole), racing goggles pushed up. For solid black.
function skull(s, m, { aura = 22 } = {}) {
  const A = (d, r) => area(d, m, r), L = (d, k, o) => line(d, k, m, o);
  const head = A(both('M0 -146C56 -146 98 -116 102 -60C104 -32 94 -14 98 6C102 28 90 44 77 51C68 56 65 64 64 78L61 120C59 140 47 150 32 151L0 153'));
  // ears: round and woolly, clear of the head; what is dark inside them is a wedge with its point outwards (a round one, cut by the head, leaves a C with a bulb at its end)
  const c = [128, -96], ear = k => all(A(flip(k, disc(...c, 52))), ...[-44, -10, 24, 58, 92, 126, 160].map((a, i) => A(flip(k, disc(...pol(a, 46, ...c), i % 2 ? 17 : 19)))));
  const ears = ear(1).or(ear(-1)), whole = ears.or(head); if (aura) s.put(whole.grow(aura), 'black');
  s.put(ears, 'bare'); for (const k of [1, -1]) s.put(A(flip(k, 'M84 -130L108 -122C124 -116 137 -106 148 -90C136 -88 125 -80 115 -64L84 -52Z')), 'black');
  s.put(head.grow(13), 'black'); s.put(head, 'bare');
  // sockets under a hard brow, a red spark in each; the nose of a koala is most of his face
  const socket = 'M23 4C18 -16 26 -28 42 -35L82 -52C92 -56 96 -47 94 -34C91 -6 77 15 55 17C37 18 27 14 23 4Z';
  for (const d of [socket, mirror(socket)]) s.put(A(d), 'black'); for (const k of [1, -1]) { s.put(A(disc(k * 57, -12, 17)), 'red'); s.put(A(disc(k * 57 - 4, -16, 6)), 'bare'); }
  s.put(A(both('M0 -10C12 -10 20 8 25 33C29 57 18 70 0 70')), 'black'); s.put(L('M0 74V55', 9), 'bare');
  // his teeth: two big ones in front, and a jaw that is shut over the rest
  const inside = head.grow(-8), mouth = A(both('M0 88L66 78C65 96 62 108 55 118L0 127')).and(inside); s.put(mouth, 'black');
  for (const k of [1, -1]) for (const [x, y, wd, h] of [[4, 80, 27, 41], [39, 76, 20, 31]]) s.put(A(box(k > 0 ? x : -x - wd, y, wd, h, 6)), 'bare');
  for (const x of [-26, 0, 26]) s.put(A(poly([[x - 5, 118], [x + 5, 118], [x, 141]])), 'black');
  // his cheeks have caved in
  for (const k of [1, -1]) s.put(A(flip(k, 'M112 4L104 22L76 40L92 50L112 40Z')), 'black');
  // goggles
  s.put(A('M-116 -88C-76 -106 -38 -112 0 -112C38 -112 76 -106 116 -88L112 -60C76 -78 38 -84 0 -84C-38 -84 -76 -78 -112 -60Z').and(head.grow(13)), 'black');
  const glass = r => all(...[43, -43].map(x => A(disc(x, -114, r)))); s.put(glass(52), 'black'); s.put(glass(38.5), 'bare'); s.put(glass(25), 'black'); for (const x of [43, -43]) s.put(L(`M${x - 10} -107L${x + 6} -124`, 10), 'bare');
  return whole;
}

/** A koala's face, r big: the one-spot on his dice. */
function koala(s, m, r, ink = 'black') { const un = ink === 'black' ? 'bare' : 'black', O = (x, y, a, b = a) => area(disc(r * x, r * y, r * a, r * b), m); s.put(O(-.8, -.46, .46).or(O(.8, -.46, .46), O(0, .08, .86, .8)), ink); s.put(O(0, .1, .67, .61), un); s.put(O(0, .26, .23, .37), ink); for (const k of [-1, 1]) s.put(O(k * .4, -.1, .18), ink); }

// ---- a die, thrown: turn = [round its upright, tipped to us, rolled], degrees
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
function die(s, m, { turn = [38, 30, -14], h = 62, show = { top: 5, front: 1, right: 3, left: 4 }, dark = 'right', halo = 12, w = 13, aura = 0 } = {}) {
  const [a, b, c] = turn.map(v => v * D), rot = ([x, y, z]) => { [x, z] = [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)]; [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)]; [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)]; return [x, y, z]; };
  const F = { front: [[0, 0, 1], [1, 0, 0], [0, 1, 0]], right: [[1, 0, 0], [0, 0, -1], [0, 1, 0]], left: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], top: [[0, 1, 0], [1, 0, 0], [0, 0, -1]], bottom: [[0, -1, 0], [1, 0, 0], [0, 0, 1]] };
  const seen = Object.entries(F).filter(([, [n]]) => rot(n)[2] > .02).map(([name, [n, u, v]]) => { const p = (i, j, k = 1) => { const q = rot([0, 1, 2].map(o => (n[o] * k + u[o] * i + v[o] * j) * h)); return [q[0], -q[1]]; }; return { name, p, all: area(poly([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)]), m), face: area(poly([p(-.93, -.93), p(.93, -.93), p(.93, .93), p(-.93, .93)]), m) }; });
  const whole = seen[0].all.or(...seen.slice(1).map(q => q.all)).grow(1).soft(13, 0); if (aura) s.put(whole.grow(w + halo + aura), 'black'); if (halo) s.put(whole.grow(w + halo), 'bare'); s.put(whole.grow(w), 'black');
  for (const q of seen) { const f = q.face.grow(-1.5).soft(9, 0).and(whole), ink = q.name === dark ? 'black' : 'bare'; s.put(f, ink); if (show[q.name] === 1) { const o = q.p(0, 0), a = q.p(1, 0), b = q.p(0, 1); koala(s, mul(m, [a[0] - o[0], a[1] - o[1], o[0] - b[0], o[1] - b[1], o[0], o[1]]), .7, ink === 'black' ? 'bare' : 'black'); } else for (const [i, j] of PIPS[show[q.name] ?? 6]) s.put(area(poly(Array.from({ length: 24 }, (_, t) => q.p(i * .5 + .2 * Math.cos(t * 15 * D), j * .5 + .2 * Math.sin(t * 15 * D)))), m), ink === 'black' ? 'bare' : 'black'); }
  return whole;
}

// ---- a piston on its rod, head up: one, and as big as the arm lets it be
function piston(s, m, { halo = 12, w = 14 } = {}) {
  const A = (d, r) => area(d, m, r), L = (d, k, o) => line(d, k, m, o), P = (sh, o) => stamp(s, sh, { w, ...o });
  const crown = A('M-78 -176C-78 -186 -72 -191 -62 -192C-20 -197 20 -197 62 -192C72 -191 78 -186 78 -176V-60C78 -52 73 -48 65 -48H46C38 -68 -38 -68 -46 -48H-65C-73 -48 -78 -52 -78 -60Z'), rod = A('M-20 -92H20L30 92H-30Z'), end = all(A(disc(0, 132, 58)), A(box(-76, 108, 152, 48, 9)));
  const whole = all(crown, rod, end); if (halo) s.put(whole.grow(w + halo), 'bare');
  P(rod); s.put(A('M-7 -46H7L12 66H-12Z'), 'black'); P(end); s.put(A(disc(0, 132, 33)), 'black'); for (const k of [1, -1]) s.put(L(`M${k * 33} 132H${k * 80}`, 10, { cap: 'butt' }), 'black');
  P(crown); for (const y of [-160, -130]) s.put(L(`M-80 ${y}H80`, 14, { cap: 'butt' }), 'black'); s.put(A(disc(-4, -92, 17)), 'black');
  // the light comes from the left
  s.put(crown.minus(crown.move(-20, -3)), 'black'); s.put(L('M-40 162A50 50 0 0 0 0 176', 8), 'black');
  return whole;
}

// ---- fire
/** One lick of fire, from its foot to its tip: [x, y, width], ... */
const lick = p => area(brush(p, 16));
/** The fire inside a fire: the same strokes, `h` as high and `k` as wide. It stays narrower than the fire at the foot too, so that the colour stands on the wrist and only ever points up. */
const inner = (p, { h = .6, k = .5, foot = 1000 } = {}) => p.map(([x, y, w]) => [x, y > foot ? y : foot - (foot - y) * h, w * k]);
/** What burns inside it: a leaf that is pointed at both ends, `k` as wide, its tip `cut` of the last stretch lower. */
const core = (p, k = .42, cut = .35, from = 1) => { const q = p.slice(from).map(([x, y, w]) => [x, y, w * k]), a = q.at(-2), b = q.at(-1); q[q.length - 1] = [b[0] + (a[0] - b[0]) * cut, b[1] + (a[1] - b[1]) * cut, 0]; q[0][2] = 0; return lick(q); };

// ---- his own sign: a spark plug for a torch, its fire standing on the electrode and blown back a little as he rides
const TORCHFIRE = 'M0 2C-32 2 -66 -12 -84 -42C-102 -72 -94 -98 -80 -122C-70 -140 -72 -158 -86 -180C-60 -172 -44 -156 -40 -134C-38 -124 -28 -122 -24 -132C-16 -154 -30 -186 22 -234C16 -200 34 -186 46 -162C52 -150 54 -142 53 -132C54 -122 64 -120 69 -130C76 -144 82 -162 106 -184C98 -156 104 -138 104 -112C108 -78 98 -44 74 -20C54 -2 28 2 0 2Z';
const TORCHGLOW = 'M0 0C-20 0 -36 -14 -36 -36C-36 -60 -14 -72 6 -116C10 -86 36 -66 36 -36C36 -14 20 0 0 0Z';
function torch(s, m, { w = 14 } = {}) {
  const A = (d, r) => area(d, m, r), L = (d, k, o) => line(d, k, m, o), P = (sh, o) => stamp(s, sh, { w, ...o });
  const thread = A(box(-36, 6, 72, 66)), nut = A('M-68 86L-56 74H56L68 86V124L56 136H-56L-68 124Z'), neck = A(box(-46, 138, 92, 22, 4)), pot = A('M-42 170H42L38 190L42 194L34 226H-34L-42 194L-38 190Z'), cap = A(box(-16, 236, 32, 20, 6)), fire = A(TORCHFIRE);
  P(cap); P(pot); s.put(L('M-50 192H50', 10, { cap: 'butt' }).and(pot), 'black'); P(neck);
  P(thread); for (let i = 0; i < 4; i++) s.put(L(`M-40 ${26 + i * 15}L40 ${14 + i * 15}`, 8, { cap: 'butt' }).and(thread), 'black');
  P(nut); for (const k of [1, -1]) s.put(L(`M${k * 27} 70V140`, 10, { cap: 'butt' }).and(nut), 'black'); s.put(A(box(27, 70, 22, 70)).and(nut), 'black'); s.put(L('M20 201V220', 9), 'black');
  s.put(fire.grow(1), 'black'); s.put(fire.grow(-15), 'red'); s.put(A(TORCHGLOW), 'bare'); s.put(L('M0 8V-26', 15), 'black'); return all(thread, nut, neck, pot, cap, fire);
}

// ---- mum's heart
function heart(s, m, { halo = 12, w = 15, aura = 0 } = {}) {
  const A = (d, r) => area(d, m, r), H = both('M0 -52C16 -98 60 -112 92 -96C126 -78 132 -34 112 4C92 40 40 74 0 112'), body = A(H);
  // the fire that comes out of it
  const fire = A('M-14 -40C-60 -60 -78 -92 -66 -128C-60 -146 -66 -160 -74 -172C-46 -166 -34 -148 -34 -128C-24 -146 -24 -178 -2 -206C-2 -176 18 -160 22 -134C30 -146 32 -160 28 -174C54 -156 62 -128 58 -104C54 -76 40 -54 16 -40Z');
  if (aura) s.put(body.or(fire).grow(w + halo + aura), 'black'); s.put(body.or(fire).grow(w + halo), 'bare'); s.put(fire.grow(w * .5), 'black'); s.put(fire.grow(-w * .5), 'red'); s.put(A('M-10 -40C-44 -60 -46 -92 -36 -116C-28 -100 -20 -96 -14 -98C-12 -116 -8 -134 2 -148C6 -124 14 -112 24 -100C32 -84 32 -58 14 -40Z'), 'black');
  s.put(body.grow(w), 'black'); s.put(body, 'red'); s.put(body.minus(body.move(-24, -15).soft(0)), 'black');
  s.put(A(brush([[-99, -46, 0], [-92, -63, 10], [-78, -76, 12], [-60, -85, 0]])), 'bare');
  return body;
}
/** A paper band with a word on it, its ends folded back behind it and cut like a swallow's tail. */
function scroll(s, m, text, { long = 300, h = 74, r = 420, letter = .66, halo = 12, w = 13, tail = 60, notch = 26, drop = 26, squeeze = 1, gap = 9 } = {}) {
  const at = (x, y) => { const a = x / r; return [Math.sin(a) * (r - y), r - Math.cos(a) * (r - y)]; }, strip = (x0, x1, y0, y1) => { const o = [], n = 14; for (let i = 0; i <= n; i++) o.push(at(x0 + (x1 - x0) * i / n, y0)); for (let i = n; i >= 0; i--) o.push(at(x0 + (x1 - x0) * i / n, y1)); return o; };
  const X = long / 2, H = h / 2, body = area(poly(strip(-X, X, -H, H)), m), tails = [1, -1].map(k => { const q = strip(k * (X - 26), k * (X + tail), -H + drop, H + drop); q.splice(q.length / 2, 0, at(k * (X + tail - notch), drop)); return area(poly(q), m); });
  const whole = body.or(...tails); s.put(whole.grow(w + halo), 'bare'); for (const t of tails) { s.put(t.grow(w), 'black'); s.put(t, 'bare'); }
  // (behind the band it is dark)
  for (const k of [1, -1]) s.put(area(poly([at(k * (X + 14), -H + drop), at(k * (X - 30), -H + drop), at(k * (X - 30), H + drop), at(k * (X - 4), H + drop)]), m).and(whole.grow(w)), 'black');
  s.put(body.grow(w), 'black'); s.put(body, 'bare'); s.put(word(text, m, h * letter, { r, squeeze, gap }), 'black'); return whole;
}

// ---- an eight ball
function ball(s, m, { r = 92, halo = 12, aura = 0 } = {}) {
  const A = (d, q) => area(d, m, q), L = (d, k, o) => line(d, k, m, o), b = A(disc(0, 0, r)); if (aura) s.put(b.grow(halo + aura), 'black'); s.put(b.grow(halo), 'bare'); s.put(b, 'black');
  s.put(A(disc(r * .16, -r * .1, r * .5)), 'bare'); s.put(L(disc(r * .16, -r * .28, r * .13), r * .13), 'black'); s.put(L(disc(r * .16, r * .06, r * .17), r * .13), 'black');
  s.put(A(brush([[-r * .5, r * .5, 1], [-r * .76, r * .06, r * .13], [-r * .62, -r * .46, r * .15], [-r * .28, -r * .74, 1]])), 'bare'); return b;
}

// ---- gum
function leaf(s, m, { len = 150, w = 44, bend = 34, ink = 'green', line: lw = 11, halo = 10 } = {}) {
  const l = k => `C${-w * .62 * k} ${-len * .22} ${-w * .5 * k + bend * .1} ${-len * .7} ${bend} ${-len}`, r = k => `C${(w * .75 + bend * .5) * k} ${-len * .66} ${w * .72 * k} ${-len * .22} 0 0Z`, sh = area('M0 0' + l(1) + r(1), m); s.put(sh.grow(lw + halo), 'bare'); s.put(sh.grow(lw), 'black'); s.put(sh, ink);
  s.put(sh.minus(area('M0 0' + l(1.4) + r(.5), m)), 'black'); s.put(area(brush([[0, 0, 11], [w * .02 + bend * .1, -len * .45, 9], [bend * .82, -len * .9, 2]]), m), 'black'); return sh;
}

/** A spark in the air: four thin points. */
const spark = (m, r = 26) => area(`M0 ${-r}C${r * .12} ${-r * .3} ${r * .3} ${-r * .12} ${r * .8} 0C${r * .3} ${r * .12} ${r * .12} ${r * .3} 0 ${r}C${-r * .12} ${r * .3} ${-r * .3} ${r * .12} ${-r * .8} 0C${-r * .3} ${-r * .12} ${-r * .12} ${-r * .3} 0 ${-r}Z`, m);

// ======== THE BODY
const U = 1087, V = 1000, rad = Math.PI / 180;
const ONCE = area(box(0, -10, U, V + 20)), sparks = (s, list, ink = 'black') => { for (const [x, y, r, t = 0] of list) s.put(spark(T(x, y, t), r), ink); };
/** Strokes that go all the way round an arm, as one: `r`, how round the crotches between them are; `make`: lick or core; `more`: masks to go with them. */
function round(list, { r = 10, make = lick, more = [] } = {}) {
  const o = []; for (const d of [-U, 0, U]) { for (const p of list) if (p.some(q => q[0] + d > -330 && q[0] + d < U + 330)) o.push(make(p.map(([x, y, w]) => [x + d, y, w]))); for (const q of more) o.push(q.move(d, 0)); }
  const frame = area(box(-340, -60, U + 680, V + 200)); return all(...o).and(frame).soft(0, r).filled(9000);
}
/** A gap of bare fur between two things, open at the top, round at the bottom. */
const gap = (u0, u1, v) => area(box(u0, -200, u1 - u0, v + 200, (u1 - u0) / 2 - 1));

// ---- his left arm: the one the fight sees. On his bike, turned to the rider, he shows the lens u 550 to 880 of it, middle 715.
function left() {
  const s = new Sheet(U, V, true);
  // a black fire up the whole arm, blown a little to his back: it carries the torch and the skull, the piston and the dice.
  // (the first stroke of each is the tall one, the others branch off it)
  const tall = [
    [[[552, 1100, 230], [562, 780, 170], [540, 620, 136], [568, 480, 112], [546, 350, 90], [576, 230, 66], [560, 130, 36], [592, 14, 0]], [[572, 520, 78], [614, 400, 58], [604, 300, 38], [632, 184, 0]], [[540, 500, 72], [498, 390, 48], [510, 304, 28], [492, 216, 0]]],
    [[[906, 1100, 250], [922, 780, 200], [896, 620, 156], [924, 480, 122], [908, 350, 98], [942, 230, 74], [926, 128, 40], [960, 8, 0]], [[906, 520, 80], [850, 400, 60], [862, 300, 38], [832, 176, 0]], [[930, 500, 80], [982, 390, 56], [970, 290, 32], [1000, 176, 0]]],
    [[[226, 1100, 220], [214, 780, 170], [238, 620, 130], [214, 480, 102], [234, 350, 82], [208, 230, 58], [226, 140, 30], [194, 36, 0]], [[214, 540, 78], [160, 430, 54], [174, 336, 30], [146, 232, 0]], [[238, 480, 64], [280, 370, 42], [272, 290, 22], [288, 206, 0]]],
    [[[48, 1100, 220], [62, 780, 160], [38, 620, 120], [70, 470, 92], [48, 330, 64], [76, 200, 38], [58, 70, 0]], [[38, 620, 80], [-12, 500, 54], [2, 396, 28], [-24, 286, 0]], [[66, 600, 74], [114, 490, 48], [100, 390, 26], [124, 290, 0]]],
  ], fire = round(tall.flat(), { r: 9, more: [area(box(580, 262, 300, 900, 30)), area(box(238, 262, 280, 900, 30)), area(box(50, 470, 200, 700, 60)), area(box(-20, 850, U + 40, 300))] }).minus(...[[284, 350, 330], [422, 497, 326], [626, 676, 322], [772, 841, 326]].map(g => gap(...g)));
  s.put(fire, 'black', ONCE); s.put(round(tall.map(f => f[0]), { r: 0, make: p => core(p, .4, .45, 3) }), 'red', ONCE);
  // and a red one before it, from the wrist, a line of fur round it and black at its heart
  const low = [
    [[568, 1100, 200], [566, 990, 178], [574, 890, 130], [552, 786, 88], [578, 690, 50], [554, 600, 0]], [[882, 1100, 200], [884, 990, 178], [876, 890, 130], [898, 786, 88], [872, 690, 50], [896, 600, 0]], [[725, 1100, 170], [725, 990, 150], [728, 900, 100], [720, 830, 40]],
    [[1030, 1100, 170], [1030, 990, 150], [1038, 890, 112], [1016, 780, 80], [1040, 680, 48], [1022, 590, 22], [1046, 496, 0]], [[146, 1100, 200], [146, 990, 174], [138, 890, 130], [162, 780, 88], [142, 690, 48], [164, 620, 22], [152, 556, 0]],
    [[290, 1100, 160], [290, 990, 140], [298, 910, 92], [282, 850, 48], [296, 792, 0]], [[426, 1100, 160], [426, 990, 138], [434, 900, 92], [418, 834, 50], [432, 768, 0]],
  ], red = round(low, { r: 12 });
  s.put(red.grow(10), 'bare', ONCE); s.put(red, 'red', ONCE); s.put(round(low.map((p, i) => inner(p, { h: [.7, .7, .8, .7, .7, .64, .64][i], k: .54 })), { r: 3 }), 'black', ONCE);
  die(s, T(236, 606), { h: 57, show: { top: 6, front: 4, left: 2, right: 3 }, dark: 'left', halo: 0, aura: 12 }); die(s, T(364, 706), { h: 62, turn: [-32, 26, 16], show: { top: 2, front: 1, left: 4, right: 3 }, dark: 'right' });
  torch(s, T(722, 240)); piston(s, T(386, 244, 0, .98), { halo: 0 }); skull(s, T(725, 684, 0, 1.08));
  return s;
}
// ---- his right arm (the outside of it is on the left of the drawing): a red fire, and his mum in it. When he rides in he shows u 200 to 480 of it.
function right() {
  const s = new Sheet(U, V, true);
  const tall = [
    [[[40, 1100, 300], [40, 990, 280], [54, 800, 224], [26, 640, 176], [62, 490, 136], [42, 350, 104], [80, 230, 74], [60, 128, 40], [96, 12, 0]], [[62, 600, 110], [136, 470, 70], [120, 356, 40], [154, 232, 0]], [[26, 620, 110], [-48, 480, 70], [-30, 366, 40], [-62, 246, 0]]],
    [[[752, 1100, 300], [752, 990, 280], [740, 800, 236], [768, 640, 196], [746, 490, 156], [782, 350, 118], [750, 230, 86], [780, 126, 50], [748, 4, 0]], [[784, 580, 120], [866, 450, 88], [848, 330, 60], [890, 210, 32], [870, 104, 0]], [[752, 540, 120], [706, 420, 96], [680, 312, 68], [696, 208, 44], [664, 116, 20], [664, 34, 0]]],
    [[[968, 1100, 190], [968, 990, 170], [978, 800, 116], [956, 660, 88], [984, 530, 62], [964, 420, 40], [988, 320, 20], [972, 222, 0]]],
    [[[560, 1100, 190], [560, 990, 170], [570, 830, 126], [550, 710, 92], [576, 610, 58], [560, 530, 28], [580, 456, 0]]],
  ], fire = round(tall.flat(), { r: 12 });
  // (the light comes from the left: every flame has a heavy black side to the right)
  const lit = m => { const q = m.grow(-15); return q.and(q.move(-13, -4)); };
  s.put(fire, 'black', ONCE); s.put(lit(fire), 'red', ONCE);
  // black flames in it, by hand: every one leaves a broad edge of red
  s.put(round([
    [[44, 1100, 184], [44, 990, 176], [58, 830, 146], [32, 690, 110], [66, 560, 74], [48, 446, 40], [78, 322, 0]], [[20, 820, 70], [-20, 690, 58], [-54, 560, 46], [-38, 462, 24], [-58, 370, 0]],
    [[752, 1100, 176], [752, 990, 170], [742, 830, 134], [766, 680, 104], [746, 550, 70], [778, 436, 36], [756, 318, 0]], [[776, 770, 70], [812, 630, 54], [854, 500, 42], [844, 396, 22], [864, 306, 0]],
    [[968, 1100, 72], [968, 990, 70], [976, 850, 46], [962, 746, 26], [974, 650, 0]], [[562, 1100, 72], [562, 990, 70], [568, 870, 48], [556, 780, 28], [568, 690, 0]],
  ], { r: 3 }).and(fire.grow(-22).or(area(box(-20, 960, U + 40, 200)))), 'black', ONCE);
  // the dark ground his mum stands on, and three flames before it
  s.put(round([[[331, 1100, 452], [331, 860, 446], [329, 760, 430], [322, 660, 300], [322, 560, 120]]], { r: 12 }), 'black', ONCE);
  const low = [[[190, 1100, 150], [190, 990, 140], [200, 900, 104], [180, 838, 58], [196, 770, 0]], [[320, 1100, 146], [320, 990, 136], [310, 910, 98], [328, 852, 52], [314, 796, 0]], [[450, 1100, 150], [450, 990, 140], [440, 900, 104], [460, 836, 58], [444, 766, 0]]];
  s.put(round(low, { r: 9 }), 'red', ONCE); s.put(round(low.map(p => inner(p, { h: .56, k: .42 }).map(([x, y, w]) => [x + 6, y, w])), { r: 3 }), 'black', ONCE);
  s.put(word('NO', T(412, 134), 150), 'black'); s.put(narrow('BRAKES', T(412, 374), 108, 8), 'black');
  ball(s, T(730, 706), { r: 98 });
  for (const [r, len, bend] of [[-58, 226, 44], [58, 226, -44], [-122, 226, 40], [122, 226, -40]]) leaf(s, T(320 + (r > 0 ? 20 : -20), 662, r), { len, w: 76, bend });
  heart(s, T(320, 660)); scroll(s, T(320, 676, -3), 'MUM', { long: 250, h: 82, letter: .77, r: 380, tail: 60, notch: 17 });
  return s;
}
// ---- his belly: seen from the front, x from his right to his left
function belly() {
  const s = new Sheet(1000, 813), X = 500, Y = 700, at = (a, r) => [X + r * Math.sin(a * rad), Y - r * Math.cos(a * rad)], cut = (r, y) => area(disc(X, Y, r)).and(area(box(0, 0, 1000, y)));
  // a fire behind it
  const licks = [
    [[420, 560, 120], [396, 430, 104], [432, 330, 68], [398, 232, 32], [424, 140, 0]], [[590, 560, 120], [614, 420, 98], [576, 310, 60], [612, 214, 28], [588, 118, 0]], [[500, 520, 110], [508, 410, 90], [482, 340, 48], [508, 272, 0]],
    [[320, 640, 100], [288, 500, 84], [322, 400, 52], [290, 310, 22], [308, 246, 0]], [[690, 640, 100], [714, 500, 84], [682, 396, 52], [716, 306, 22], [698, 240, 0]], [[296, 752, 30], [254, 690, 68], [226, 606, 66], [242, 520, 38], [206, 440, 0]], [[704, 752, 30], [746, 690, 68], [776, 606, 66], [760, 520, 38], [798, 440, 0]],
  ], fire = all(...licks.map(lick)).soft(0, 11);
  s.put(fire, 'black'); s.put(all(...licks.map(p => core(p, .46, .45, 0))), 'red');
  // the gauge: a dark dial in a pale rim, its hub is his navel
  const rim = cut(222, 738); s.put(rim.grow(28), 'bare'); s.put(rim.grow(15), 'black'); s.put(rim, 'bare'); s.put(cut(196, 725), 'black');
  const tick = (a, r0, r1, w) => s.put(line([Object.assign([at(a, r0), at(a, r1)], { closed: false })], w, undefined, { cap: 'butt' }), 'bare');
  for (const a of [-76, -38, 0, 38, 76]) tick(a, 182, 146, 17); for (const a of [-57, -19, 19, 57]) tick(a, 182, 161, 11);
  s.put(word('E', T(410, 631), 65, { plain: true }), 'bare'); s.put(word('F', T(591, 631), 65, { plain: true }), 'bare');
  // a petrol pump, so that nobody takes it for the oil
  const pump = T(498, 603, 0, .86); s.put(area(box(-28, -36, 42, 74, 5), pump), 'bare'); s.put(area(box(-20, -27, 26, 22, 2), pump), 'black'); s.put(area(box(-34, 34, 54, 10, 2), pump), 'bare'); s.put(line('M14 4C30 2 26 30 34 28C44 26 38 -2 38 -14L24 -30', 9, pump), 'bare');
  // past the F
  const hand = area([[at(-3, 20), at(87, 172), at(177, 20)]]); s.put(hand.grow(8), 'bare'); s.put(hand, 'red');
  s.put(area(disc(X, Y, 39)), 'bare'); s.put(area(disc(X, Y, 28)), 'black'); s.put(area(disc(X, Y, 12)), 'bare');
  return s;
}

// ======== THE SHEETS, as the body wants them: his arms lie on their sides, and his right one the other way round
const args = process.argv.slice(2), folder = args.find(a => !/^(flat|proof|only=.*|as:.*)$/.test(a)) ?? fileURLToPath(new URL('.', import.meta.url)), only = args.find(a => a.startsWith('only='))?.slice(5), out = {};
for (const [name, make, view, turn] of [['armL', left, [1000, U], (u, v) => [v, U - u]], ['armR', right, [1000, U], (u, v) => [V - v, u]], ['chest', belly, [1000, 813], (x, y) => [x, y]]]) {
  if (only && only !== name) continue; const s = make();
  s.clean(); if (args.includes('flat')) png(`${folder}/flat_${name}.png`, s.picture(1, name === 'chest' ? [205, 196, 190] : undefined));
  out[name] = { view, layers: ['red', 'green', 'black'].map(ink => ({ d: trace(s, ink, turn, { under: ink === 'black' ? [] : ['black'] }), fill: COLOUR[ink], rule: 'evenodd' })).filter(l => l.d) };
  if (args.includes('proof')) { // how far the outlines stray from what was drawn
    const M = 8, m = Mask.of(flatten(trace(s, 'black')), 'evenodd'), was = new Mask(0, 0, s.W, s.H); for (let i = 0; i < s.c.length; i++) was.d[i] = s.c[i] === 1 ? 1 : 0; const inn = edt(was, 0), off = edt(was, 1), miss = [0, 0, 0]; let far = 0;
    for (let y = M; y < s.H - M; y++) for (let x = M; x < s.W - M; x++) { const i = y * s.W + x, on = m.at(x, y); if (on === was.d[i]) continue; const d = Math.sqrt(on ? off[i] : inn[i]) / K; far = Math.max(far, d); miss[d <= .75 ? 0 : d <= 1.5 ? 1 : 2]++; }
    console.log(`${name}: of ${s.c.length} cells ${miss[0]} are off by a hair, ${miss[1]} by a unit, ${miss[2]} by more; the furthest by ${far.toFixed(1)}`);
  }
  const [bare, black, red, green] = s.share().map(v => Math.round(v * 100)); console.log(`${name}: ${black} % black, ${red} % red, ${green} % green, ${bare} % bare fur`);
}
writeFileSync(`${folder}/ink-torch.json`, JSON.stringify(out)); console.log('ink-torch.json', JSON.stringify(out).length, 'bytes');
