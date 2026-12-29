// What the scenery files share: where the mountain stands, where the roads run round it, and how its rock is laid and painted. Nearly all of it is a picture that neither
// carries him nor stops him (FIRM in 90-mountain.mjs tells where it does). Heights are metres over the sea; bearings are degrees seen from the crater's middle, 0 north and 90 east.
import { clamp, hash, lerp, mix, rad, shade } from '../kit.mjs';
import { PAINT, facets, rgb } from '../look.mjs';

/** The mountain's middle, [x, z]: the round runs in a ring of 54 m about it. */
export const middle = c => c.line.plan.world(c.line.marks['15-round/kerb'], -54);
/** A scene by its number: where it begins on the line, and what its file tells the others. */
export const scene = (plan, k) => plan.sections.find(s => s.key.startsWith(k));
/** The world point at that bearing, r metres from the middle, y metres up. */
export const spot = (c, bearing, r, y) => { const [x, z] = middle(c), a = rad(bearing); return [x + Math.sin(a) * r, y, z - Math.cos(a) * r]; };
/** [bearing, metres from the middle] of a world point; `near` is the bearing it should lie next to, for turns past north. */
export const polar = (c, x, z, near = 180) => { const [a, b] = middle(c), t = Math.atan2(x - a, b - z) * 180 / Math.PI; return [near + ((t - near + 540) % 360 + 360) % 360 - 180, Math.hypot(x - a, z - b)]; };
/** A trigger across the way at a station of the whole course: [x, y, z, across, high, along, yaw]. */
export const hoop = (c, S, w, h, l = 3) => [...c.line.world(S), w, h, l, -c.line.plan.at(S).h].map(v => Math.round(v * 100) / 100);
/** Between the entries of a table [[at, …numbers], …] in rising order. */
export const between = (table, at) => { let i = 1; while (i < table.length - 1 && table[i][0] < at) i++; const [p, q] = [table[i - 1], table[i]], t = clamp((at - p[0]) / (q[0] - p[0]), 0, 1); return p.slice(1).map((v, k) => Array.isArray(v) ? v.map((n, j) => lerp(n, q[k + 1][j], t)) : lerp(v, q[k + 1], t)); };

/** The way a face looks, as a vector of length one; and how far that is upward: 1 is a floor, 0 a wall. */
const facing = (a, b, c) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); return l < 1e-3 ? undefined : n.map(v => v / l); };
export const upward = (a, b, c) => facing(a, b, c)?.[1] ?? 0;

/** Rock laid face by face: every face keeps one flat colour, and is seen from the side on which its corners run anticlockwise. */
export class Rock {
  constructor(seed, paint) { this.seed = seed; this.paint = paint; this.faces = []; }
  tri(a, b, c, hex, light = 0) {
    const way = facing(a, b, c), mid = a.map((v, i) => (v + b[i] + c[i]) / 3), tone = hash(this.seed, this.faces.length) - .5;
    if (way) this.faces.push([a, b, c, rgb(shade(shade(hex ?? this.paint(mid, way), light), tone * .11))]); return this;
  }
  /** Four corners, cut along the shorter diagonal. */
  quad(a, b, c, d, hex, light) { const far = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])); return far(a, c) <= far(b, d) ? this.tri(a, b, c, hex, light).tri(a, c, d, hex, light) : this.tri(b, c, d, hex, light).tri(b, d, a, hex, light); }
  /** An upright column of basalt round [x, z], six-sided and w metres across: only its sides away from the mountain are drawn, its broken head, and its foot if it hangs. */
  column([x, z], w, low, high, hex, { out, turn = 0, foot = false, tilt = 0 } = {}) {
    const r = w / Math.sqrt(3), P = Array.from({ length: 6 }, (_, k) => { const a = rad(turn + 60 * k); return [x + Math.sin(a) * r, z - Math.cos(a) * r]; }), up = k => high + tilt * Math.sin(rad(60 * k + turn)) * r, at = (k, y) => [P[k % 6][0], y, P[k % 6][1]];
    for (let k = 0; k < 6; k++) { const m = [(P[k][0] + P[(k + 1) % 6][0]) / 2 - x, (P[k][1] + P[(k + 1) % 6][1]) / 2 - z]; if (out && m[0] * out[0] + m[1] * out[1] < -.05) continue; this.quad(at(k + 1, low), at(k, low), at(k, up(k)), at(k + 1, up(k + 1)), hex); }
    for (let k = 1; k < 5; k++) { this.tri(at(0, up(0)), at(k + 1, up(k + 1)), at(k, up(k)), shade(hex, .14)); if (foot) this.tri(at(0, low), at(k, low), at(k + 1, low), hex); } return this;
  }
  /** Lays it into the course in as many meshes as the format needs (1365 loose faces to one). Decimetres are fine enough for rock and keep the file small. */
  put(c, nm, extra = {}) {
    const d = v => Math.round(v * 10) / 10, all = this.faces.map(([p, q, r, k]) => [p.map(d), q.map(d), r.map(d), k]);
    for (let i = 0; i < all.length; i += 1300) c.put({ nm: `${nm}${i ? ` ${i / 1300 + 1}` : ''}`, ...facets(all.slice(i, i + 1300), { color: '#ffffff', solid: false, castShadow: false, ...extra }) });
    return this;
  }
}

/** The colour of the mountain at a height: dark at the foot, navy, moonlit grey-blue at the top. Flat ground is ash and a little paler. */
export const stone = ([, y], [, up]) => { const t = clamp(y / 157, 0, 1), base = t < .4 ? mix(PAINT.rockLow, PAINT.rock, t / .4) : mix(PAINT.rock, PAINT.rockHigh, (t - .4) / .6); return up > .5 ? mix(base, PAINT.rockHigh, .35) : base; };
