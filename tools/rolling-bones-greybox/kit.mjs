// Geometry kit of the grey boxes that began with Ripcord River: a spine measured in metres, and
// plain coloured shapes hung on it. Everything returns level components.
//
// Course coordinates are (s, u, y): s runs along the spine, u is metres to the
// RIGHT of a rider travelling down it, y is world height. Heading 0 looks along
// -Z and turns clockwise seen from above, so 90 looks along +X.

export const rad = d => d * Math.PI / 180;
export const deg = r => r * 180 / Math.PI;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
export const n2 = v => { const r = Math.round(v * 100) / 100; return r === 0 ? 0 : r; };
const n3 = v => { const r = Math.round(v * 1000) / 1000; return r === 0 ? 0 : r; };
/** Repeatable noise: the same seed always builds the same rock. */
export const hash = (...k) => { let h = 2166136261; for (const v of k.join('|')) { h ^= v.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
export const range = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

/** Paint that shines by itself, so that a mark on the road is read at night: colour -> how much of it glows. */
export const GLOW = new Map();
const shine = (color, extra) => GLOW.has(color) && !extra?.emissive ? { emissive: shade(color, GLOW.get(color) - 1) } : {};

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const toHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
export const shade = (c, k) => toHex(hex(c).map(v => k >= 0 ? v + (1 - v) * k : v * (1 + k)));
export const mix = (a, b, t) => { const p = hex(a), q = hex(b); return toHex(p.map((v, i) => lerp(v, q[i], t))); };
// Vertex colours are read as linear light by the renderer; component colours are sRGB.
const linear = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4), srgb = v => v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055;
/** The same picture in shorter numbers: the brightest tone of a mesh becomes its `color`, and the corners carry only how much darker they are.
 * A browser keeps about five million characters of edited levels, and an edited copy of this one has to fit. */
export function slim(c) {
  if (c.t !== 'mesh') return c; const o = { ...c };
  if (o.normals) o.normals = o.normals.map(n2);
  if (o.colors && o.color === '#ffffff') {
    const top = [0, 1, 2].map(k => { let m = 0; for (let i = k; i < o.colors.length; i += 3) m = Math.max(m, o.colors[i]); return Math.min(255, Math.ceil(srgb(m) * 255)); }), light = top.map(v => linear(v / 255));
    o.color = `#${top.map(v => v.toString(16).padStart(2, '0')).join('')}`;
    o.colors = o.colors.map((v, i) => { const q = light[i % 3] ? Math.min(1, v / light[i % 3]) : 1; return q < .1 ? n3(q) : n2(q); });
  }
  return o;
}

/** The plan of the course: straights and eased bends, sampled every half metre. */
export class Plan {
  constructor({ x = 0, z = 0, heading = 0, step = .5 } = {}) { this.step = step; this.x = [x]; this.z = [z]; this.h = [heading]; this.marks = {}; }
  get length() { return (this.x.length - 1) * this.step; }
  mark(name) { this.marks[name] = this.length; return this; }
  /** `turn` degrees (right is positive) spread over `length` metres; the bend eases in and out over a quarter of it. */
  go(length, turn = 0) {
    const n = Math.round(length / this.step), h0 = this.h[this.h.length - 1], k = .25;
    const turned = t => { const peak = 1 / (1 - k); // trapezoid of curvature, integrated
      if (t < k) return peak * t * t / (2 * k); if (t > 1 - k) return 1 - peak * (1 - t) ** 2 / (2 * k); return peak * (t - k / 2); };
    for (let i = 1; i <= n; i++) {
      const a = rad(h0 + turn * turned((i - .5) / n)), j = this.x.length - 1;
      this.x.push(this.x[j] + Math.sin(a) * this.step); this.z.push(this.z[j] - Math.cos(a) * this.step); this.h.push(h0 + turn * turned(i / n));
    }
    return this;
  }
  /** Position and heading at s; past either end the course runs straight on. */
  at(s) {
    const last = this.x.length - 1, f = s / this.step;
    if (f <= 0 || f >= last) { const j = f <= 0 ? 0 : last, d = (f - j) * this.step, a = rad(this.h[j]); return { x: this.x[j] + Math.sin(a) * d, z: this.z[j] - Math.cos(a) * d, h: this.h[j] }; }
    const i = Math.floor(f), t = f - i; return { x: lerp(this.x[i], this.x[i + 1], t), z: lerp(this.z[i], this.z[i + 1], t), h: lerp(this.h[i], this.h[i + 1], t) };
  }
  world(s, u = 0) { const p = this.at(s), a = rad(p.h); return [p.x + Math.cos(a) * u, p.z + Math.sin(a) * u]; }
  /** Nearest station to a world point (search near `guess` when given). */
  station(x, z, guess) { let best = 1e9, k = 0; const a = guess === undefined ? 0 : Math.max(0, Math.floor((guess - 80) / this.step)), b = guess === undefined ? this.x.length : Math.min(this.x.length, Math.ceil((guess + 80) / this.step)); for (let i = a; i < b; i++) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < best) { best = d; k = i; } } return k * this.step; }
}

/** The rideable height of the course: terraces laid end to end. A step between
 * two terraces is a real ledge. `bump(s, u)` adds rollers, humps and lumps. */
export class Relief {
  constructor(y) { this.y = y; this.parts = []; }
  get end() { return this.parts.length ? this.parts[this.parts.length - 1].b : 0; }
  start(s) { this.parts.push({ a: s, b: s, ya: this.y, yb: this.y, bump: null }); return this; }
  /** Ground up to station `b`, ending `dy` metres from where it began. */
  to(b, dy = 0, bump = null, ease = false) { const a = this.end, ya = this.y; this.y += dy; this.parts.push({ a, b, ya, yb: this.y, bump, ease }); return this; }
  /** A ledge: the next ground starts `h` metres lower. */
  drop(h) { this.y -= h; return this; }
  part(s, before = false) { let k = this.parts.length - 1; while (k > 0 && (before ? this.parts[k].a >= s : this.parts[k].a > s)) k--; return this.parts[k]; }
  at(s, u = 0, before = false) { const p = this.part(s, before); return this.of(p, s, u); }
  of(p, s, u = 0) { const t = p.b > p.a ? clamp((s - p.a) / (p.b - p.a), 0, 1) : 0; return lerp(p.ya, p.yb, p.ease ? smooth(t) : t) + (p.bump ? p.bump(s, u, p) : 0); }
}

/** A single coloured body made of plain shapes, split into components small enough for the level format. */
export class Body {
  constructor(name, { color = '#b8b4ab', group } = {}) { this.name = name; this.color = color; this.group = group; this.parts = []; }
  add(vertices, indices, color = this.color) { this.parts.push({ v: vertices, i: indices, c: color }); return this; }
  /** Box by centre, size and yaw; `lean` tips it about its own long axis. */
  box([x, y, z], [w, h, d], yaw = 0, color, { taper = 1, tilt = 0, roll = 0 } = {}) {
    const a = rad(yaw), c = Math.cos(a), q = Math.sin(a), ct = Math.cos(rad(tilt)), st = Math.sin(rad(tilt)), cr = Math.cos(rad(roll)), sr = Math.sin(rad(roll)), v = [];
    for (const [i, j, k] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) {
      const f = j > 0 ? taper : 1; let px = i * w / 2 * f, py = j * h / 2, pz = k * d / 2 * f;
      [px, py] = [px * cr - py * sr, px * sr + py * cr]; [py, pz] = [py * ct - pz * st, py * st + pz * ct];
      v.push([x + px * c + pz * q, y + py, z - px * q + pz * c]);
    }
    return this.add(v, [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 3, 7, 6, 3, 6, 2, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3], color);
  }
  /** Upright prism over a footprint given anticlockwise or clockwise as [x, z] points. */
  prism(points, y0, y1, color, { top = 1, dx = 0, dz = 0, capBottom = false } = {}) {
    const n = points.length; let area = 0; points.forEach((p, i) => { const q = points[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
    const ring = area > 0 ? [...points].reverse() : points, cx = ring.reduce((a, p) => a + p[0], 0) / n, cz = ring.reduce((a, p) => a + p[1], 0) / n;
    const v = [...ring.map(([x, z]) => [x, y0, z]), ...ring.map(([x, z]) => [cx + dx + (x - cx) * top, y1, cz + dz + (z - cz) * top])], i = [];
    for (let k = 0; k < n; k++) { const m = (k + 1) % n; i.push(k, m, n + m, k, n + m, n + k); }
    for (let k = 1; k < n - 1; k++) { i.push(n, n + k, n + k + 1); if (capBottom) i.push(0, k + 1, k); }
    return this.add(v, i, color);
  }
  /** Round-ish column, cone or drum. */
  drum([x, y, z], r0, r1, h, sides, color, { turn = 0, dx = 0, dz = 0 } = {}) {
    const ring = r => Array.from({ length: sides }, (_, k) => { const a = turn + k * 2 * Math.PI / sides; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const v = [], i = []; for (const [px, pz] of ring(r0)) v.push([x + px, y, z + pz]);
    if (r1 > .001) for (const [px, pz] of ring(r1)) v.push([x + dx + px, y + h, z + dz + pz]); else v.push([x + dx, y + h, z + dz]);
    for (let k = 0; k < sides; k++) { const m = (k + 1) % sides; if (r1 > .001) i.push(k, sides + k, sides + m, k, sides + m, m); else i.push(k, sides, m); }
    if (r1 > .001) for (let k = 1; k < sides - 1; k++) i.push(sides, sides + k + 1, sides + k);
    return this.add(v, i, color);
  }
  /** Low-poly blob for tree crowns, bushes and rounded rocks. */
  blob([x, y, z], [rx, ry, rz], color, seed = 0, rough = .16, half = false) {
    const t = (1 + Math.sqrt(5)) / 2, base = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    const l = Math.hypot(1, t), spin = hash(seed, 's') * 6.28, c = Math.cos(spin), q = Math.sin(spin);
    const v = base.map((p, k) => { const f = 1 + (hash(seed, k) - .5) * 2 * rough, X = p[0] / l, Y = p[1] / l, Z = p[2] / l; return [x + (X * c + Z * q) * rx * f, y + (half ? Math.max(Y, -.35) : Y) * ry * f, z + (-X * q + Z * c) * rz * f]; });
    return this.add(v, [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1], color);
  }
  /** Turns everything drawn so far by `degrees` about a line through `pivot` (right-handed about `axis`). */
  turn(degrees, axis, pivot) {
    const a = rad(degrees), c = Math.cos(a), q = Math.sin(a), l = Math.hypot(...axis), [x, y, z] = axis.map(k => k / l), d = 1 - c;
    const m = [[c + x * x * d, x * y * d - z * q, x * z * d + y * q], [y * x * d + z * q, c + y * y * d, y * z * d - x * q], [z * x * d - y * q, z * y * d + x * q, c + z * z * d]];
    for (const part of this.parts) part.v = part.v.map(p => { const r = p.map((k, i) => k - pivot[i]); return m.map((row, i) => row[0] * r[0] + row[1] * r[1] + row[2] * r[2] + pivot[i]); });
    return this;
  }
  /** Free quads, each given by four corners seen anticlockwise from outside. */
  quad(a, b, c, d, color) { return this.add([a, b, c, d], [0, 1, 2, 0, 2, 3], color); }

  /** Level components. Solid bodies stop a rider at their upright faces and carry them on their tops. */
  emit({ solid = false, edges = false, limit = 3600, origin, ...extra } = {}) {
    const out = []; let batch = [];
    const flush = () => {
      if (!batch.length) return;
      const o = origin ? origin.map(n2) : batch[0].v[0].map(Math.round), v = [], i = [], c = []; const flat = batch.every(p => p.c === batch[0].c);
      for (const p of batch) { const base = v.length / 3, tint = flat ? null : hex(p.c).map(k => n3(linear(k)));
        for (const q of p.v) { v.push(n2(q[0] - o[0]), n2(q[1] - o[1]), n2(q[2] - o[2])); if (tint) c.push(...tint); }
        for (const k of p.i) i.push(k + base); }
      out.push({ t: 'mesh', p: o, vertices: v, indices: i, ...(flat ? {} : { colors: c }), tex: 'solid', color: flat ? batch[0].c : '#ffffff', flatShading: true,
        ...(solid ? { solidSides: true, ...(edges ? {} : { edgeGrinding: false }) } : { solid: false }), ...extra, ...(this.group ? { grp: this.group } : {}), nm: this.name });
      batch = [];
    };
    let count = 0, corners = 0; // the level format takes at most 4,096 triangles in one mesh
    for (const part of this.parts) { if ((count + part.v.length > limit || corners + part.i.length > 12200) && !extra.cue && !extra.turning) { flush(); count = corners = 0; } batch.push(part); count += part.v.length; corners += part.i.length; }
    if (corners > 12288) console.warn(`${this.name}: ${corners / 3} triangles in one moving body, the format allows 4,096`);
    flush(); return out;
  }
}

/** Everything that hangs on one plan and one relief. */
export class Course {
  constructor(plan, relief) { this.plan = plan; this.relief = relief; this.out = []; this.group = undefined; this.floors = []; this.sides = []; this.bounds = []; }
  put(...components) { for (const c of components.flat(3)) if (c) this.out.push(this.group && c.grp === undefined ? { ...c, grp: this.group } : c); return this; }
  y(s, u = 0, before = false) { return this.relief.at(s, u, before); }
  /** World point at (s, u), `lift` metres over the ground there, or at an absolute height. */
  p(s, u = 0, lift = 0, y) { const [x, z] = this.plan.world(s, u); return [n2(x), n2((y ?? this.y(s, u)) + lift), n2(z)]; }
  yaw(s) { return n2(-this.plan.at(s).h); }

  /** Rideable ground between two stations of ONE terrace. `edge(s)` gives [left, right] in metres, `cols` the cross samples.
   * The top carries smooth ride normals; the sides are real walls down to `depth` below. */
  ground(name, a, b, { edge, w = 16, color = '#c4bfb4', side, depth = 7, cols = 2, ds = 2, y, caps = true, front = true, chunk = 56, band = 4, sideColor, rims = [1, 1], extra = {} } = {}) {
    // `rims`: can its left and its right edge be ground? 0 for a side that ends at a wall: there the edge lies hidden in the corner, and a grind on it runs along inside the wall and out at its end.
    const edges = edge ?? (() => [-w / 2, w / 2]), part = this.relief.part((a + b) / 2); if (!y && (part.a > a + .01 || part.b < b - .01)) console.warn(`${name} (${a} to ${b}) runs over more than one terrace: only ${part.a} to ${part.b} has the right height`);
    const h = y ?? ((s, u) => this.relief.of(part, s, u)), out = []; if (extra.solid !== false) this.floors.push({ a, b, at: edges });
    for (let i = 0, cuts = range(a, b, chunk); i < cuts.length - 1; i++) {
      const S = range(cuts[i], cuts[i + 1], ds), nu = cols, base = this.plan.world((cuts[i] + cuts[i + 1]) / 2, 0), oy = Math.round(h((cuts[i] + cuts[i + 1]) / 2, 0)), o = [Math.round(base[0]), oy, Math.round(base[1])];
      const v = [], nm = [], idx = [], tints = [], P = (s, u, yy) => { const [x, z] = this.plan.world(s, u); return [x - o[0], (yy ?? h(s, u)) - o[1], z - o[2]]; };
      const paint = c => hex(c).map(k => n3(linear(k))), // Bumps vanish from the front in a flat colour, so a crest is painted lighter and a trough darker.
        tint = (s, u, k) => { const b = !y && part.bump ? clamp(part.bump(s, u, part) * .2, -.1, .1) : 0; return paint(shade(color, k + Math.round(b * 50) / 50)); }, wallTop = paint(sideColor ?? shade(color, -.26)), wallFoot = paint(shade(sideColor ?? color, sideColor ? -.35 : -.6));
      const push = (q, n, tint) => { v.push(...q.map(n2)); nm.push(...n.map(n3)); tints.push(...tint); return v.length / 3 - 1; };
      const cross = (p, q) => { const r = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...r) || 1; return r.map(k => k / l); }, sub = (p, q) => p.map((k, j) => k - q[j]);
      const uAt = (s, j) => { const [l, r] = edges(s); return lerp(l, r, j / (nu - 1)); };
      for (const s of S) for (let j = 0; j < nu; j++) { const u = uAt(s, j), e = .6, s0 = clamp(s - e, a + .001, b - .001), s1 = clamp(s + e, a + .001, b - .001);
        const along = sub(P(s1, u), P(s0, u)), across = sub(P(s, u + e), P(s, u - e)); let n = cross(across, along); if (n[1] < 0) n = n.map(k => -k); push(P(s, u), n, tint(s, u, Math.floor(s / band + .001) % 2 ? .035 : -.05)); }
      for (let r = 0; r < S.length - 1; r++) for (let j = 0; j < nu - 1; j++) { const k = r * nu + j; idx.push(k, k + 1, k + nu + 1, k, k + nu + 1, k + nu); }
      const steep = Math.min(...S.flatMap((_, r) => range(0, nu - 1, 1).map(j => nm[(r * nu + j) * 3 + 1]))) < .91; // over 24°: a flight at it is quicker than the ordinary landing check, so its face is swept
      const top = idx.length / 3, one = !rims[0] !== !rims[1]; if (one) for (let r = 0; r < S.length - 1; r++) { const k = r * nu + (rims[0] ? nu - 2 : 0); idx.push(...(rims[0] ? [k, k + 1, k + nu + 1] : [k, k + nu + 1, k + nu])); } // (an edge that belongs to two triangles is none to the game)
      const face = (...q) => { const n = cross(sub(q[1], q[0]), sub(q[3], q[0])), k = v.length / 3, m = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4; for (const p of q) push(p, n, p[1] > m ? wallTop : wallFoot); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      const low = s => (typeof depth === 'function' ? depth(s) : h(s, 0) - depth);
      for (let r = 0; r < S.length - 1; r++) { const s = S[r], q = S[r + 1], R = uAt(s, nu - 1), R1 = uAt(q, nu - 1), L = uAt(s, 0), L1 = uAt(q, 0);
        face(P(s, R), P(s, R, low(s)), P(q, R1, low(q)), P(q, R1)); face(P(s, L, low(s)), P(s, L), P(q, L1), P(q, L1, low(q))); }
      const cap = (s, front) => { for (let j = 0; j < nu - 1; j++) { const u0 = uAt(s, j), u1 = uAt(s, j + 1), A = P(s, u0), B = P(s, u0, low(s)), C = P(s, u1, low(s)), D = P(s, u1); front ? face(D, C, B, A) : face(A, B, C, D); } };
      if (caps && front && i === 0) cap(S[0], false); if (caps && i === cuts.length - 2) cap(S[S.length - 1], true);
      out.push({ t: 'mesh', p: o, vertices: v, indices: idx, normals: nm, colors: tints, tex: 'solid', color: '#ffffff', solidSides: true, ...(steep && extra.solid !== false ? { sweptLanding: true } : {}), smoothCollision: true, ...(one ? {} : rims[0] ? { grindTopTriangles: top } : { grindTopTriangles: top, edgeGrinding: false }), ...extra, nm: name });
    }
    this.put(out); return out;
  }

  /** How far out his middle may come at a station: a third of a metre over the inner face of a wall he can see, so that he can still ride and grind along its top; otherwise just inside the edge of the floor. */
/** For the test riders: something in the way. `k`: block (steer), hop (jump or steer), lip (jump), ring (steer, also in the air), drop (nothing). `m`: stations of its marks on the road, `mu` where across. */
  note(k, n, s0, s1, u0, u1, o = {}) { (this.hz ??= []).push({ n, k, s0: n2(s0), s1: n2(s1), u: [n2(u0), n2(u1)], h: 1, ...o }); return this; }
  limit(s, e) {
    let floor = 0, wall = Infinity, top = 0; for (const k of this.floors) if (s > k.a - .01 && s < k.b + .01) floor = Math.max(floor, k.at(s)[e > 0 ? 1 : 0] * e);
    for (const k of this.sides) if (k.side === e && s > k.a - .01 && s < k.b + .01 && k.at(s) * e < wall) { wall = k.at(s) * e; top = k.seen ? .22 : -9; }
    return wall < Infinity ? floor ? Math.max(Math.min(wall + .35, floor - .17), wall + top) : wall + .35 : floor ? floor - .17 : 0;
  }
  /** The course boundary: an unseen wall down both sides, for the rider who hops over a low wall or tumbles into a high one. He slides along it, it never throws him, and he can neither grab it nor ride it.
   * It follows `limit`; `wide` lists stretches where it stands further out, `narrow` stretches where it stands further in: [from, to, side or 0 for both, metres].
   * `open` leaves it out wherever the floor is missing on that side: there he can see that he may fall. `early` and `late` carry it on into the face of a gate, to the back of the recess above its door, so that nobody climbs round its end.
   * Laid down by `finish`, once every wall of the neighbours is known. */
  bound(a, b, o = {}) { this.bounds.push([this.group, a, b, o]); return this; }
  finish() { for (const [group, ...k] of this.bounds.splice(0)) { this.group = group; this.barrier(...k); } this.group = undefined; }
  barrier(a, b, { sides = [-1, 1], wide = [], narrow = [], ds = 2, below = 7, above = 20, thick = 2, open = false, early = 0, late = 0 } = {}) {
    if (open) { for (const e of sides) { let from = null; for (const s of range(a, b, 1)) { const on = this.limit(s, e) > 0 && s < b; if (on && from === null) from = s; if (!on && from !== null) { if (s - from > 3) this.barrier(from, s < b ? s - 1 : b, { sides: [e], wide, narrow, ds, below, above, thick, early: from > a ? 0 : early, late: s < b ? 0 : late }); from = null; } } } return this; }
    for (const e of sides) {
      const S = range(a, b, ds), L = S.map(s => { let l = this.limit(s, e); for (const [p, q, side, u] of wide) if (side !== -e && s >= p && s <= q) l = Math.max(l, u); for (const [p, q, side, u] of narrow) if (side !== -e && l && s >= p && s <= q) l = Math.min(l, u); return l; });
      for (let i = 0; i < L.length; i++) if (!L[i]) { let p = i - 1, q = i; while (q < L.length && !L[q]) q++; L[i] = p < 0 ? L[q] : q >= L.length ? L[p] : lerp(L[p], L[q], 1 / (q - p)); } // over a gap: from one side of it to the other
      for (let i = L.length - 2; i >= 0; i--) L[i] = Math.min(L[i], L[i + 1] + .4 * (S[i + 1] - S[i])); // where the way narrows it leads him in over some metres
      if (early) { S.unshift(a - early); L.unshift(L[0]); } if (late) { S.push(b + late); L.push(L[L.length - 1]); }
      let P = S.map((s, i) => { const [x, z] = this.plan.world(s, e * (L[i] + thick / 2 + .32)); return [x, z, Math.min(this.y(s, 0), this.y(s, 0, true)) - below]; });
      const thin = (i, j, keep) => { let far = .05, at = -1; const [ax, az, ay] = P[i], [bx, bz, by] = P[j], l = Math.hypot(bx - ax, bz - az) || 1; for (let k = i + 1; k < j; k++) { const [x, z, y] = P[k], t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l / l, d = Math.max(Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l, Math.abs(y - lerp(ay, by, t)) / 40); if (d > far) { far = d; at = k; } } if (at < 0) return; thin(i, at, keep); keep.push(at); thin(at, j, keep); };
      const keep = [0]; thin(0, P.length - 1, keep); keep.push(P.length - 1); P = keep.map(k => P[k]); const o = P[0];
      this.put({ t: 'wallpath', p: o.length ? [n2(o[0]), n2(o[2]), n2(o[1])] : o, pts: P.map(([x, z, y]) => [n2(x - o[0]), n2(z - o[1]), 0, n2(y - o[2])]), w: thick, rise: above + below, containment: true, invisible: true, nm: `Course boundary, ${e < 0 ? 'left' : 'right'}` });
    }
    return this;
  }

  /** A block standing on the course, squared to it. Its foot sinks `sink` metres so bumps never show under it. */
  block(body, s, u, [w, h, d], { yaw = 0, color, sink = .6, y, taper, tilt, roll } = {}) { const [x, z] = this.plan.world(s, u), foot = (y ?? this.y(s, u)) - sink; return body.box([x, foot + (h + sink) / 2, z], [w, h + sink, d], -this.plan.at(s).h + yaw, color, { taper, tilt, roll }); }

  /** Polygon in course coordinates to a world footprint. */
  foot(points) { return points.map(([s, u]) => this.plan.world(s, u)); }

  /** A continuous upright wall along the course: smooth to slide on, real to touch. `u(s)` is its inner face. */
  wall(name, a, b, { u, side, thick = 1.6, h = 3.2, y, base, color = '#9a958a', ds = 4, chunk = 64, inner = false, extra = {} } = {}) {
    // Its height is measured from the road at its own foot: beside a banked road the wall climbs with the bank. The last cut still belongs to the terrace it runs along.
    const at = typeof u === 'function' ? u : () => u; if (extra.solid !== false) this.sides.push({ a, b, side, at, seen: !extra.invisible }); const out = [], foot = s => typeof y === 'function' ? y(s) : this.y(s, at(s), s >= b - .01 && s > a), top = s => foot(s) + (typeof h === 'function' ? h(s) : h), low = s => base === undefined ? foot(s) - 3 : typeof base === 'function' ? base(s) : base;
    for (let i = 0, cuts = range(a, b, chunk); i < cuts.length - 1; i++) {
      const S = range(cuts[i], cuts[i + 1], ds), o3 = this.p((cuts[i] + cuts[i + 1]) / 2, 0), o = o3.map(Math.round), v = [], idx = [];
      const P = (s, uu, yy) => { const [x, z] = this.plan.world(s, uu); return [x - o[0], yy - o[1], z - o[2]]; };
      for (const s of S) { const near = at(s), far = near + side * thick; for (const q of [P(s, near, low(s)), P(s, near, top(s)), P(s, far, top(s)), P(s, far, low(s))]) v.push(...q.map(n2)); }
      const f = side > 0 ? (p, q, r, t) => idx.push(p, q, r, p, r, t) : (p, q, r, t) => idx.push(p, r, q, p, t, r);
      for (let r = 0; r < S.length - 1; r++) { const k = r * 4; for (const [p, q] of [[0, 1], [1, 2], [2, 3]]) f(k + p, k + q, k + 4 + q, k + 4 + p);
        if (inner) idx.push(...(side > 0 ? [k + 1, k + 2, k + 6] : [k + 1, k + 6, k + 2])); } // The game takes as a grind edge what belongs to one triangle only. The outer edge is listed twice, so that he can only ride the inner one and comes off it inside.
      f(0, 3, 2, 1); const e = (S.length - 1) * 4; f(e, e + 1, e + 2, e + 3);
      out.push({ t: 'mesh', p: o, vertices: v, indices: idx, tex: 'solid', color, flatShading: true, ...(extra.solid === false ? {} : { solidSides: true }), edgeGrinding: false, ...extra, nm: name });
    }
    this.put(out); return out;
  }

  /** Paint: a thin coloured strip lying on the ground along (s, u) points. */
  paint(name, points, width, color, { lift = .035, y, extra = {} } = {}) {
    const P = points.map(([s, u]) => { const [x, z] = this.plan.world(s, u); return [x, (y ? y(s, u) : this.y(s, u)) + lift, z]; });
    return this.put(strip(name, P, width, color, { ...shine(color, extra), ...extra }));
  }
  /** Solid painted polygons (arrows, chevrons, hatching) that follow the ground. */
  decal(name, polygons, color, { lift = .04, y, extra = {} } = {}) {
    const b = new Body(name, { color }); for (const poly of polygons) { const q = poly.map(([s, u]) => { const [x, z] = this.plan.world(s, u); return [x, (y ? y(s, u) : this.y(s, u)) + lift, z]; }); const i = []; for (let k = 1; k < q.length - 1; k++) i.push(0, k, k + 1); b.add(q, i, color); }
    return this.put(b.emit({ doubleSided: true, castShadow: false, ...shine(color, extra), ...extra }));
  }

  rail(name, points, { color = '#f2c12e', ...extra } = {}) { const o = points[0]; return this.put({ t: 'rail', p: o.map(n2), pts: points.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2]), 0, n2(q[1] - o[1])]), tex: 'solid', color, ...extra, nm: name }); }
  fruit(points, name = 'Fruit line') { return this.put(points.map(p => ({ t: 'wumpa', p: p.map(n2), nm: name }))); }
  crate(s, u, { kind = 'wood', lift = 0, y, ...extra } = {}) { const q = this.p(s, u, lift, y); return this.put({ t: 'crate', p: q, kind, nm: `Box at ${Math.round(s - this.start)} m`, ...extra }); }
}

/** Flat ribbon through world points, laid level across its travel. */
export function strip(name, P, width, color, extra = {}) {
  const v = [], idx = [], o = P[0].map(Math.round);
  P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, w = typeof width === 'function' ? width(i / (P.length - 1)) / 2 : width / 2;
    v.push(n2(q[0] - dz / l * w - o[0]), n2(q[1] - o[1]), n2(q[2] + dx / l * w - o[2]), n2(q[0] + dz / l * w - o[0]), n2(q[1] - o[1]), n2(q[2] - dx / l * w - o[2])); });
  for (let i = 0; i < P.length - 1; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1);
  return { t: 'mesh', p: o, vertices: v, indices: idx, tex: 'solid', color, solid: false, doubleSided: true, castShadow: false, ...extra, nm: name };
}

/** A ball of `radius` rolling over `height(s)` at `pace`: it bridges hollows, rolls over lips and flies off ledges.
 * `pace` may change along the way (`pace(s)`). Returns the height of its lowest point at every station. */
export function rollBall(height, a, b, { radius = 8.2, pace = 22, gravity = 24, step = .5 } = {}) {
  const S = [], out = [], paceAt = typeof pace === 'function' ? pace : () => pace; let c = null, v = 0; const reach = Math.min(radius, 6);
  for (let s = a; s <= b + 1e-6; s += step) {
    const pace = paceAt(s), dt = step / pace;
    let rest = -Infinity; for (let d = -reach; d <= reach; d += .5) { const q = s + d; if (q < a || q > b) continue; const y = height(q); rest = Math.max(rest, y + Math.sqrt(radius * radius - d * d)); }
    if (c === null) c = rest;
    else { const free = c + v * dt - gravity * dt * dt / 2; if (free > rest) { c = free; v -= gravity * dt; } else { const before = c; c = rest; v = Math.min((rest - before) / dt, pace * .4); } }
    S.push(s); out.push(c - radius);
  }
  return s => { const f = clamp((s - a) / step, 0, out.length - 1), i = Math.min(out.length - 2, Math.floor(f)); return lerp(out[i], out[i + 1], f - i); };
}
