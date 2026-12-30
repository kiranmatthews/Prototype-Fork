import * as THREE from 'three';
import { blockGeometry, clamp, Dice, fbm, INK, join, Kit, lerp, noise3, smooth, sweep, type GroveModel, type GroveModelSpec, type SweepRing } from './model';

// THE GIANTS OF THE GROVE: Old Nightmare, whose mouth is the way out; the Big One; and the sappers' powder shed.

type V3 = readonly [number, number, number];
/** A place along a limb, and how thick it is there. */
type Knot = readonly [number, number, number, number];

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Color(), _d = new THREE.Color();
const ink = (color: string): THREE.Color => new THREE.Color(color);

// ---- carving: a body is a distance, below nought inside it; a net is drawn over it ------------------------------------

type Field = (x: number, y: number, z: number) => number;
/** Two bodies that have grown together over `k` metres; and what is left where the second is cut out of the first. */
const grow = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const cut = (a: number, b: number, k: number): number => -grow(-a, b, k);
/** An egg about a middle. */
const egg = (x: number, y: number, z: number, rx: number, ry: number, rz: number): number => {
  const a = Math.hypot(x / rx, y / ry, z / rz), b = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return b < 1e-6 ? -Math.min(rx, ry, rz) : a * (a - 1) / b;
};

/** The same line with more knots in it: no corner is left. */
function supple(knots: readonly Knot[], count: number): Knot[] {
  const line = new THREE.CatmullRomCurve3(knots.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1), at = t * (knots.length - 1), k = Math.min(knots.length - 2, Math.floor(at)), p = line.getPoint(t);
    return [p.x, p.y, p.z, lerp(knots[k][3], knots[k + 1][3], at - k)] as const;
  });
}
/** A limb as a distance. Far from it only a safe guess is given. */
function limbField(knots: readonly Knot[], count = 9): Field {
  const line = supple(knots, count), box = new THREE.Box3();
  for (const [x, y, z, r] of line) { box.expandByPoint(_v.set(x - r, y - r, z - r)); box.expandByPoint(_v.set(x + r, y + r, z + r)); }
  const mid = box.getCenter(new THREE.Vector3()), reach = box.getSize(new THREE.Vector3()).length() / 2;
  return (x, y, z) => {
    const far = Math.hypot(x - mid.x, y - mid.y, z - mid.z) - reach;
    if (far > 2) return far;
    let best = 1e9;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
      const t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
      best = Math.min(best, Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - a[3] - (b[3] - a[3]) * t);
    }
    return best;
  };
}
/** How far a place of a picture is from an outline in it (below nought: inside). */
function outline(points: readonly (readonly [number, number])[]): (x: number, y: number) => number {
  return (x, y) => {
    let d = 1e9, inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[i], [bx, by] = points[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
      d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
      if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside ? -d : d;
  };
}
const slope = (f: Field, x: number, y: number, z: number, out: THREE.Vector3, e = .07): THREE.Vector3 => {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  return out.set(a - b - c + d, -a - b + c + d, -a + b - c + d).normalize();
};
/** Marks along an axis: from, to, step, and so on outward. */
const marks = (...runs: readonly (readonly [number, number, number])[]): number[] => {
  const out: number[] = [];
  for (const [from, to, step] of runs) { const n = Math.max(1, Math.round((to - from) / step)); for (let i = out.length ? 1 : 0; i <= n; i++) out.push(from + (to - from) * i / n); }
  return out;
};
/** The skin of a carved body: one corner in every cell it runs through, drawn onto it and lit by its own slope, so that it is
 * round where the body is round. The marks need not be even: close together where the eye rests. */
function skin(f: Field, X: readonly number[], Y: readonly number[], Z: readonly number[], floor: number,
  paint: (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => void): THREE.BufferGeometry {
  const nx = X.length, ny = Y.length, nz = Z.length, id = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  const at = new Float32Array(nx * ny * nz), cell = new Int32Array(nx * ny * nz).fill(-1), P: number[] = [], N: number[] = [], C: number[] = [], index: number[] = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) at[id(i, j, k)] = f(X[i], Y[j], Z[k]);
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const, v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0;
    for (let q = 0; q < 8; q++) { v[q] = at[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (v[q] < 0) inside++; }
    if (!inside || inside === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of EDGES) if (v[a] < 0 !== v[b] < 0) {
      const t = v[a] / (v[a] - v[b]);
      x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); n++;
    }
    _v.set(lerp(X[i], X[i + 1], x / n), lerp(Y[j], Y[j + 1], y / n), lerp(Z[k], Z[k + 1], z / n));
    const most = .45 * Math.min(X[i + 1] - X[i], Y[j + 1] - Y[j], Z[k + 1] - Z[k]);
    for (let q = 0; q < 2; q++) { const off = f(_v.x, _v.y, _v.z); if (Math.abs(off) < .015) break; slope(f, _v.x, _v.y, _v.z, _n, .1); _v.addScaledVector(_n, -clamp(off, -most, most)); }
    slope(f, _v.x, _v.y, _v.z, _n);
    cell[id(i, j, k)] = P.length / 3; P.push(_v.x, _v.y, _v.z); N.push(_n.x, _n.y, _n.z);
    paint(_v, _n, _c); C.push(_c.r, _c.g, _c.b);
  }
  const apart = (a: number, b: number): number => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  const quad = (a: number, b: number, c: number, d: number, out: boolean): void => {
    if (a < 0 || b < 0 || c < 0 || d < 0 || Math.max(P[a * 3 + 1], P[b * 3 + 1], P[c * 3 + 1], P[d * 3 + 1]) < floor) return;
    if (!out) [b, d] = [d, b];
    if (apart(a, c) < apart(b, d)) index.push(a, b, c, a, c, d); else index.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = at[id(i, j, k)] < 0;
    if (a !== at[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], a);
    if (a !== at[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], a);
    if (a !== at[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(index); return g;
}

type Brush = (p: THREE.Vector3, t: number, w: number, c: THREE.Color) => void;
/** A limb swept through its knots. */
const limb = (knots: readonly Knot[], rings: number, sides: number, paint: Brush, lobe?: (t: number, w: number) => number): THREE.BufferGeometry =>
  sweep(supple(knots, rings).map(([x, y, z, radius]): SweepRing => ({ at: new THREE.Vector3(x, y, z), radius })), sides, '#fff', lobe, paint);
/** A leaf, a splinter, a tuft: a long diamond, thick enough to be seen from both sides. `belly` is how far along it is widest. */
function blade(at: V3, tip: V3, wide: number, thick: number, face: V3, foot: THREE.Color, point: THREE.Color, belly = .4): THREE.BufferGeometry {
  const a = new THREE.Vector3(...at), b = new THREE.Vector3(...tip), along = b.clone().sub(a).normalize(), side = new THREE.Vector3(...face).cross(along).normalize(), up = along.clone().cross(side), m = a.clone().lerp(b, belly);
  const rim = [m.clone().addScaledVector(side, wide / 2), m.clone().addScaledVector(up, thick / 2), m.clone().addScaledVector(side, -wide / 2), m.clone().addScaledVector(up, -thick / 2)];
  const P: number[] = [], C: number[] = [], middle = foot.clone().lerp(point, belly);
  for (let i = 0; i < 4; i++) { const q = rim[i], r = rim[(i + 1) % 4];
    for (const [p, c] of [[a, foot], [r, middle], [q, middle], [b, point], [q, middle], [r, middle]] as const) { P.push(p.x, p.y, p.z); C.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}

// ---- Old Nightmare ----------------------------------------------------------------------------------------------------

/** The trunk by height: half its width, half its depth, and where its middle has wandered to. */
const TRUNK = ([
  [-1.5, 7.3, 6.3, 0, 0], [0, 6.7, 5.7, 0, 0], [2.5, 6.0, 5.1, .05, 0], [5, 5.6, 4.8, .1, 0], [7.5, 5.3, 4.6, .1, 0], [9.5, 4.85, 4.35, 0, 0], [11.5, 4.6, 4.2, -.05, 0], [13.2, 4.7, 4.1, -.1, -.1],
  [14.8, 4.2, 3.6, -.1, -.3], [16.2, 3.3, 2.9, -.2, -.4], [17.6, 2.1, 2.1, -.3, -.4], [19, .9, .9, -.4, -.4], [21, .3, .3, -.4, -.4],
] as const);
const [WIDE, DEEP, OFF_X, OFF_Z] = [1, 2, 3, 4].map(k => {
  // (read off a fine ruler: this is asked a million times)
  const line = new THREE.CatmullRomCurve3(TRUNK.map(row => new THREE.Vector3(row[0], row[k], 0)), false, 'centripetal'), out = new Float32Array(231), p = new THREE.Vector3();
  let t = 0; for (let i = 0; i < out.length; i++) { const y = -1.5 + i * .1; while (t < 1 && line.getPoint(t, p).x < y) t += .0005; out[i] = line.getPoint(Math.min(1, t), p).y; }
  return out;
});
const ruled = (table: Float32Array, y: number): number => { const at = clamp((y + 1.5) * 10, 0, 228.99), i = at | 0; return table[i] + (table[i + 1] - table[i]) * (at - i); };

/** His eyes (the one wide open under a raised brow, the other screwed up), and his grin: the whole of it is seen in front, a way goes on through it. */
const EYES = [{ x: -2.1, y: 11.15, rx: 1.28, ry: 1.2, turn: .12 }, { x: 2.2, y: 10.95, rx: 1.2, ry: .84, turn: -.22 }] as const;
const EYE_Z = 3.75, GAPE = 3.0;
const MOUTH: readonly (readonly [number, number])[] = [[3.3, -3], [3.3, .8], [3.55, 2.6], [4.0, 4.4], [4.55, 6.2], [5.15, 8.3], [4.25, 7.65], [3.3, 6.95], [2.2, 6.35], [.9, 5.95], [-.4, 5.85], [-1.7, 6.05], [-2.8, 6.45], [-3.8, 6.95], [-4.85, 7.35], [-4.4, 5.6], [-3.9, 4.0], [-3.5, 2.4], [-3.3, .8], [-3.3, -3]];
const ALCOVES = [[-3.35, 1.7], [3.35, 1.4]] as const;
/** Where he burns: a flame in each eye and one in each cheek. */
export const NIGHTMARE_FIRES: readonly { at: [number, number, number]; scale: number }[] = [
  { at: [-2.1, 10.28, 3.3], scale: .54 }, { at: [2.25, 10.34, 3.35], scale: .48 },
  { at: [-3.3, .1, 1.7], scale: .85 }, { at: [3.3, .1, 1.4], scale: .85 },
];

/** What stops a body that walks at him. The way through his mouth is left open. */
export const NIGHTMARE_COLLIDERS: readonly { centre: [number, number, number]; size: [number, number, number] }[] = [
  { centre: [-5.25, 4, -.1], size: [4.5, 8, 10.6] }, { centre: [5.25, 4, -.1], size: [4.5, 8, 10.6] }, { centre: [0, 11.2, 0], size: [9.4, 11.4, 8.6] },
  { centre: [-7.0, 1.6, 7.0], size: [2.1, 3.2, 5.0] }, { centre: [6.6, 1.6, 7.0], size: [2.2, 3.2, 4.8] }, { centre: [-4.7, 1.3, 5.9], size: [2.2, 2.6, 1.5] }, { centre: [4.7, 1.3, 5.9], size: [2.2, 2.6, 1.5] },
  { centre: [-8.5, 1.3, 1.0], size: [2.4, 2.6, 7.0] }, { centre: [8.5, 1.3, 1.6], size: [2.4, 2.6, 7.0] },
];

const ROOTS: readonly (readonly Knot[])[] = [
  [[3.9, 3.9, 2.4, 1.3], [6.2, 3.3, 4.4, 1.05], [6.9, 2.1, 6.6, .82], [6.6, .8, 8.2, .58], [6.1, -.7, 9.4, .16]],
  [[4.6, 3.4, 1.0, 1.35], [7.0, 3.0, 2.3, 1.0], [8.7, 1.6, 3.7, .75], [9.6, -.6, 4.9, .2]],
  [[4.8, 3.0, -.8, 1.3], [7.4, 2.4, -1.2, .95], [9.1, 1.2, -1.1, .66], [9.8, -.7, -.6, .2]],
  [[4.2, 3.2, -2.4, 1.3], [6.0, 2.4, -4.4, 1.0], [7.4, 1.1, -6.0, .68], [8.0, -.7, -7.0, .2]],
  [[-3.9, 3.6, 2.4, 1.3], [-6.0, 2.8, 4.6, 1.08], [-7.0, 2.4, 6.4, .84], [-7.4, 1.0, 8.2, .6], [-7.0, -.7, 9.6, .16]],
  [[-4.6, 3.5, 1.0, 1.35], [-7.0, 3.3, 1.9, 1.05], [-8.8, 1.8, 2.6, .76], [-9.8, -.6, 3.5, .2]],
  [[-4.8, 3.0, -.8, 1.3], [-7.3, 2.2, -1.5, .95], [-8.9, 1.1, -2.0, .66], [-9.7, -.7, -2.2, .2]],
  [[-4.2, 3.2, -2.4, 1.3], [-6.2, 2.5, -4.2, 1.0], [-7.3, 1.2, -6.0, .68], [-7.6, -.7, -7.2, .2]],
  // (short toes beside the mouth)
  [[4.5, 2.6, 3.2, 1.1], [5.3, 1.5, 5.0, .8], [5.9, -.7, 6.4, .22]],
  [[-4.5, 2.4, 3.3, 1.1], [-5.2, 1.4, 5.2, .82], [-5.6, -.7, 6.7, .22]],
];
/** The great limbs, from where they leave him. The antlers stand up over his head; the arms are held up to frighten. */
const ANTLERS: readonly (readonly Knot[])[] = [
  [[1.6, 14.2, -.3, 1.9], [3.6, 16.8, -.3, 1.4], [6.2, 18.5, -.2, 1.0], [7.6, 20.8, 0, .76], [7.0, 23.4, .3, .5], [7.7, 26.4, .5, .07]],
  [[-1.6, 14.2, -.3, 1.9], [-3.9, 17.0, -.3, 1.45], [-6.0, 19.4, -.2, 1.05], [-6.5, 22.0, 0, .78], [-8.0, 24.0, .2, .5], [-7.6, 27.0, .5, .07]],
];
const ARMS: readonly (readonly Knot[])[] = [
  [[3.4, 11.9, -.5, 1.35], [5.9, 12.4, .1, .95], [7.9, 14.0, .9, .7], [8.5, 15.8, 1.7, .62]],
  [[-3.4, 12.2, -.5, 1.35], [-5.8, 12.2, .2, .95], [-7.9, 13.0, 1.0, .72], [-9.0, 14.6, 1.7, .62]],
];
const BROWS: readonly (readonly Knot[])[] = [
  [[-4.7, 13.5, 1.2, .7], [-3.5, 14.1, 3.6, .95], [-2.0, 13.3, 4.75, 1.08], [-.75, 12.0, 5.1, .85]],
  [[4.8, 12.6, 1.2, .7], [3.5, 12.8, 3.6, 1.0], [2.0, 12.2, 4.95, 1.05], [.75, 11.6, 5.25, .85]],
];
const NOSE: readonly Knot[] = [[0, 12.2, 3.9, .75], [.02, 11.0, 5.2, .88], [.05, 10.1, 6.4, .92], [-.1, 9.35, 7.3, .9], [-.75, 8.35, 7.7, .74], [-1.4, 7.25, 7.6, .7]];
/** What is carved of a limb together with the trunk: a sleeve of old bark. The limb itself is swept, and comes out of it. */
const sleeveOf = (knots: readonly Knot[]): Knot[] => {
  const [a, b, c] = knots, k = .42;
  return [a, [b[0], b[1], b[2], b[3] * 1.1], [lerp(b[0], c[0], k), lerp(b[1], c[1], k), lerp(b[2], c[2], k), lerp(b[3], c[3], k) * 1.12]];
};
const outOf = (knots: readonly Knot[]): Knot[] => {
  const [a, b] = knots;
  return [[lerp(a[0], b[0], .6), lerp(a[1], b[1], .6), lerp(a[2], b[2], .6), b[3] * .8], [b[0], b[1], b[2], b[3] * .92], ...knots.slice(2)];
};

/** Everything that is asked about him, once. */
const old = (() => {
  const roots = ROOTS.map(knots => limbField(sleeveOf(knots), 7)), high = [...ANTLERS, ...ARMS].map(knots => limbField(sleeveOf(knots), 7)), brows = BROWS.map(knots => limbField(knots)), nose = limbField([NOSE[0], NOSE[1], [.04, 10.3, 6.1, .98]], 7), stump = limbField([[-.3, 15, -.4, 1.7], [-.5, 17.5, -.5, 1.35], [-.9, 19.3, -.5, 1.05]]);
  const mouth = outline(MOUTH);
  /** The grain of the bark: a line of it is where this is constant. It runs up him, and round his eyes and his mouth as water runs round a stone. */
  const grain = (s: number, y: number): number => {
    let g = s;
    for (const [x, v, r] of [[EYES[0].x, EYES[0].y, 1.75], [EYES[1].x, EYES[1].y, 1.6], [.1, 3.2, 4.9]] as const) { const dx = s - x, dy = y - v; g -= r * r * dx / Math.max(r * r, dx * dx + dy * dy); }
    return g;
  };
  const around = (x: number, y: number, z: number): number => Math.atan2(x - ruled(OFF_X, y), z - ruled(OFF_Z, y)) * 4.9;
  /** Him before he was given a face. */
  const hull: Field = (x, y, z) => {
    const a = ruled(WIDE, y), b = ruled(DEEP, y), u = Math.abs(x - ruled(OFF_X, y)) / a, w = Math.abs(z - ruled(OFF_Z, y)) / b;
    let d = (Math.pow(Math.pow(u, 2.35) + Math.pow(w, 2.35), 1 / 2.35) - 1) * Math.min(a, b) * .95;
    if (y < 7) for (const root of roots) d = grow(d, root(x, y, z), 1.1);
    if (y > 8) { for (const arm of high) d = grow(d, arm(x, y, z), 1.0); d = grow(d, stump(x, y, z), .8); }
    // Cheeks pushed up by the grin, the higher on the side he winks with.
    if (z > 0) { d = grow(d, egg(x - 3.6, y - 9.35, z - 2.7, 1.35, 1.1, 1.6), .7); d = grow(d, egg(x + 3.65, y - 8.6, z - 2.7, 1.3, 1.15, 1.6), .7); }
    if (d > 1.5 || d < -4) return d;
    const s = around(x, y, z), front = smooth((z + 1) / 3);
    if (front > 0 && y < 10) { const lip = mouth(x, y); d -= .4 * front * Math.exp(-(((lip - .45) / .4) ** 2)); }
    const ridge = Math.abs(((grain(s, y) / 1.5 + .2 * noise3(s * .3, y * .22, 3)) % 1 + 1) % 1 - .5) * 2;
    return d + .26 * (1 - smooth(ridge / .75)) - .13 - .24 * noise3(x * .42, y * .3, z * .42);
  };
  const cave: Field = (x, y, z) => {
    const w = GAPE + .12 * Math.sin(z * 2.3), r = 1.7, qx = Math.abs(x) - w + r, qy = y - 5.35 - .12 * Math.sin(z * 2.3) + r;
    let d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    if (y < 4) for (const [ax, az] of ALCOVES) d = grow(d, egg(x - ax, y - .7, z - az, 1.15, 2.2, 1.35), .5);
    return d;
  };
  const socket = (x: number, y: number, z: number): number => {
    let d = 1e3;
    if (z > 0 && y > 8.5 && y < 14) for (const eye of EYES) { const dx = x - eye.x, dy = y - eye.y, c = Math.cos(eye.turn), s = Math.sin(eye.turn); d = Math.min(d, egg(dx * c + dy * s, dy * c - dx * s, z - EYE_Z, eye.rx, eye.ry, 2.0)); }
    return d;
  };
  const relief = (x: number, y: number, z: number): number => y > 5 && z > -1 ? Math.min(brows[0](x, y, z), brows[1](x, y, z), nose(x, y, z)) : 1e3;
  const body: Field = (x, y, z) => {
    const skin = hull(x, y, z); let d = skin;
    if (y < 6.8) d = cut(d, cave(x, y, z), .3);
    if (y < 9.5 && z > .5) d = cut(d, Math.max(mouth(x, y), 1.4 - z, -(skin + 3)), .5);
    if (y > 8.5 && y < 14 && z > 0) d = cut(d, socket(x, y, z), .3);
    if (y > 5 && z > -1) { const lump = .12 * noise3(x * .9, y * .9, z * .9); d = grow(d, brows[0](x, y, z) + lump, .4); d = grow(d, brows[1](x, y, z) + lump, .4); d = grow(d, nose(x, y, z) + lump, .55); }
    return Math.max(d, -Math.max(Math.abs(x) - 2.66, y - 4.7));
  };
  /** Where a line from (x, y, z) meets a body. */
  const meet = (f: Field, from: V3, way: V3, far: number): THREE.Vector3 | null => {
    let t = 0;
    for (let i = 0; i < 60 && t < far; i++) { const d = Math.abs(f(from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t)); if (d < .02) break; t += d * .7; }
    return t < far ? new THREE.Vector3(from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t) : null;
  };
  return { hull, body, cave, socket, mouth, relief, grain, around, meet };
})();

const WOOD = { dark: ink(INK.barkDark), mid: ink(INK.bark), pale: ink(INK.barkPale), heart: ink(INK.heart), bone: ink(INK.bone), moss: ink(INK.mossBlue), mossPale: ink(INK.moss), mossDark: ink(INK.mossDark), leaf: ink(INK.leaf), violet: ink(INK.leafViolet), soot: ink('#2a1518'), warm: ink('#6e2c1a'), lit: ink('#c4642a') };
/** How the fires in him light a place. */
const embers = (x: number, y: number, z: number): number => { let glow = 0; for (const { at, scale } of NIGHTMARE_FIRES) glow += Math.exp(-(((x - at[0]) ** 2 + (y - at[1] - 1.2 * scale) ** 2 + (z - at[2]) ** 2) / (4.2 * scale + .6))); return glow; };
/** His bark: dark in the folds, pale on the ridges, damp at the foot, moss on what looks up; and warm where he is hollow. */
function barkOf(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color): void {
  const { x, y, z } = p, open = clamp(Math.min(old.body(x + n.x * .4, y + n.y * .4, z + n.z * .4) / .4, old.body(x + n.x * 1.3, y + n.y * 1.3, z + n.z * 1.3) / 1.2), 0, 1);
  const s = old.around(x, y, z), ridge = Math.abs(((old.grain(s, y) / 1.5 + .2 * noise3(s * .3, y * .22, 3)) % 1 + 1) % 1 - .5) * 2, blotch = .5 + .5 * fbm(x * .35, y * .3, z * .35);
  const deep = -old.hull(x, y, z), front = smooth((z - .5) / 3) * smooth((15.5 - y) / 3);
  c.copy(WOOD.dark).lerp(WOOD.mid, smooth(open * 1.15 - .1) * (.55 + .45 * smooth(ridge * 1.3))).lerp(WOOD.pale, clamp((.18 + .5 * front) * smooth((open - .55) / .4) * smooth((ridge - .25) / .6) * (.6 + .7 * blotch), 0, 1));
  c.multiplyScalar(lerp(.62, 1, smooth((y + .5) / 3.5)));
  c.lerp(blotch > .5 ? WOOD.moss : WOOD.mossDark, clamp(smooth((n.y - .25) / .5) * smooth((blotch - .3) / .3) * .9 + .55 * smooth((1.6 + 1.4 * blotch - y) / 1.6), 0, .85) * (deep > .4 ? 0 : 1));
  const hollow = smooth((deep - .12) / .55);
  if (hollow > 0) {
    const glow = embers(x, y, z);
    _d.copy(WOOD.soot).lerp(WOOD.warm, clamp(.25 + .5 * open + glow * .6, 0, 1)).lerp(WOOD.lit, clamp(glow * .75 * (.4 + .6 * open), 0, .8));
    c.lerp(_d, hollow);
  }
}
/** Bark on a limb that stands free of him: long ridges, moss on top of it, and the end of it pale where it is a claw. */
const limbBark = (seed: number, claw = 0, tone = 1): Brush => (p, t, w, c) => {
  const ridge = .5 + .5 * Math.sin(w * 3 + t * 5 + seed), blotch = .5 + .5 * fbm(p.x * .5 + seed, p.y * .4, p.z * .5);
  c.copy(WOOD.dark).lerp(WOOD.mid, .35 + .65 * ridge).lerp(WOOD.pale, .42 * ridge * blotch).multiplyScalar(tone * lerp(.6, 1, smooth((p.y + .4) / 2.4)));
  if (p.y < 3.5) c.lerp(WOOD.mossDark, .55 * smooth((1.3 + blotch - p.y) / 1.3) * (1 - claw * smooth((t - .6) / .2)));
  if (claw) c.lerp(WOOD.bone, claw * smooth((t - .74) / .16));
  // (it is dark where it comes out of him)
  if (t < .6 && p.y < 21) c.multiplyScalar(lerp(.38, 1, smooth((old.hull(p.x, p.y, p.z) - .02) / .45)));
};
const ridged = (seed: number, by = .13, twist = 5): (t: number, w: number) => number => (t, w) => 1 + by * Math.sin(w * 3 + t * twist + seed) + .06 * Math.sin(t * 19 + seed * 3);

/** A cord of bark lying on him, following the grain: half a tube, pointed at both ends. */
function cord(line: readonly THREE.Vector3[], up: readonly THREE.Vector3[], thick: number, tone: number): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [], index: number[] = [], n = line.length, side = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    _t.subVectors(line[Math.min(n - 1, i + 1)], line[Math.max(0, i - 1)]).normalize(); side.crossVectors(_t, up[i]).normalize();
    const t = i / (n - 1), r = thick * Math.sqrt(Math.max(.02, Math.sin(Math.PI * clamp(t, .02, .98)))) * (1 + .18 * Math.sin(i * 2.1 + thick * 40));
    for (const [across, high, k] of [[1.15, -.35, 0], [.55, .62, .75], [-.55, .62, 1], [-1.15, -.35, 0]] as const) {
      _v.copy(line[i]).addScaledVector(side, across * r).addScaledVector(up[i], high * r); P.push(_v.x, _v.y, _v.z);
      _c.copy(WOOD.dark).lerp(WOOD.pale, k * tone).multiplyScalar(lerp(.55, 1, smooth(_v.y / 3))); if (_v.y < 3) _c.lerp(WOOD.mossDark, .45 * smooth((2.2 - _v.y) / 1.6)); C.push(_c.r, _c.g, _c.b);
    }
    if (i) for (let j = 0; j < 3; j++) { const a = (i - 1) * 4 + j, b = i * 4 + j; index.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
/** Cords that wind along a limb. */
function wound(knots: readonly Knot[], count: number, thick: number, tone: number, seed: number, from = .04, to = .9): THREE.BufferGeometry[] {
  const steps = Math.max(6, knots.length * 2 + 1), line = supple(knots, steps), side = new THREE.Vector3(), up = new THREE.Vector3(), out: THREE.BufferGeometry[] = [], frames: [THREE.Vector3, THREE.Vector3][] = [];
  _t.set(line[1][0] - line[0][0], line[1][1] - line[0][1], line[1][2] - line[0][2]).normalize(); side.set(Math.abs(_t.y) > .9 ? 1 : 0, Math.abs(_t.y) > .9 ? 0 : 1, 0).cross(_t).normalize();
  for (let i = 0; i < steps; i++) { const a = line[Math.max(0, i - 1)], b = line[Math.min(steps - 1, i + 1)]; _t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); side.addScaledVector(_t, -side.dot(_t)).normalize(); up.crossVectors(_t, side); frames.push([side.clone(), up.clone()]); }
  for (let q = 0; q < count; q++) {
    const a = Math.floor(steps * (from + .12 * (q % 3) / 2)), b = Math.ceil(steps * (to - .16 * ((q * 2) % 3) / 2)), path: THREE.Vector3[] = [], over: THREE.Vector3[] = [];
    for (let i = a; i < b; i++) { const w = q / count * Math.PI * 2 + seed + .5 * Math.sin(i * .8 + q * 2), n = frames[i][0].clone().multiplyScalar(Math.cos(w)).addScaledVector(frames[i][1], Math.sin(w)); path.push(new THREE.Vector3(line[i][0], line[i][1], line[i][2]).addScaledVector(n, line[i][3] * .98)); over.push(n); }
    if (path.length > 3) out.push(cord(path, over, thick * (.75 + .5 * ((q * 7) % 5) / 4), tone));
  }
  return out;
}
/** Is this place of his hull still there, and not grown over? */
const bare = (p: THREE.Vector3): boolean => old.relief(p.x, p.y, p.z) > .22 && Math.abs(old.body(p.x, p.y, p.z)) < .12;
/** The lines of his face, drawn from in front: x and y of each, and how thick it lies. */
const LINES: readonly (readonly [number, ...(readonly [number, number])[]])[] = [
  // the lip, a little over the teeth
  [.36, [-5.0, 8.1], [-3.7, 7.55], [-2.6, 7.0], [-1.4, 6.6], [-.3, 6.42]], [.38, [-.6, 6.4], [.9, 6.5], [2.2, 6.92], [3.4, 7.6], [4.6, 8.6]],
  // the folds of the grin: from beside the nose, out over the corners of the mouth and down the jaws
  [.34, [-.95, 9.5], [-1.7, 8.5], [-3.0, 7.95], [-4.5, 8.35], [-5.3, 7.9], [-5.2, 6.3]], [.34, [1.0, 9.6], [1.7, 8.55], [2.8, 8.2], [4.1, 8.95], [5.2, 9.2], [5.5, 7.6]],
  [.22, [-1.1, 7.9], [-2.0, 7.55], [-3.1, 7.6]], [.22, [.9, 7.5], [1.9, 7.6], [2.9, 7.95]],
  // under the eyes
  [.27, [-3.6, 10.9], [-3.05, 10.05], [-2.0, 9.68], [-1.05, 9.95]], [.2, [-3.5, 10.1], [-2.6, 9.4], [-1.5, 9.3]], [.29, [.95, 10.1], [1.7, 9.85], [2.7, 10.05], [3.5, 10.75]], [.2, [1.4, 9.4], [2.4, 9.45], [3.3, 9.95]],
  // at the outer corners of them
  [.2, [-3.6, 11.5], [-4.2, 11.8], [-4.7, 12.4]], [.2, [-3.7, 11.0], [-4.3, 10.9], [-4.8, 10.4], [-5.1, 9.4]], [.2, [3.5, 11.1], [4.1, 11.3], [4.7, 11.8]], [.2, [3.6, 10.7], [4.3, 10.4], [4.9, 10.5]],
  // the jaws beside the mouth
  [.3, [-3.7, .2], [-3.95, 1.9], [-4.3, 3.6], [-4.8, 5.2], [-5.2, 6.9]], [.24, [-4.4, .3], [-4.6, 1.8], [-5.0, 3.6], [-5.4, 5.0]], [.3, [3.7, .2], [3.95, 2.2], [4.4, 4.0], [4.95, 6.0], [5.4, 7.8]], [.24, [4.3, .3], [4.6, 2.0], [5.0, 3.6], [5.4, 5.4]],
  // his shoulders, where the roots leave him
  [.27, [5.5, 5.0], [6.1, 4.35], [6.7, 3.5], [7.1, 2.3]], [.24, [5.3, 3.9], [5.8, 3.2], [6.2, 2.3], [6.4, 1.3]], [.27, [-5.5, 4.7], [-6.1, 4.0], [-6.7, 3.2], [-7.1, 2.1]], [.24, [-5.3, 3.6], [-5.8, 2.9], [-6.2, 2.1], [-6.4, 1.2]],
  // up the brow: they part over the bridge of the nose
  [.3, [-.35, 12.9], [-.5, 14.0], [-.6, 15.4], [-.5, 16.6]], [.27, [.4, 12.9], [.5, 14.2], [.3, 15.6], [.1, 17.0]], [.3, [-1.5, 14.2], [-1.7, 15.2], [-1.5, 16.4], [-1.0, 17.8]], [.3, [1.5, 13.5], [1.6, 14.7], [1.3, 16.0], [.6, 17.6]],
  [.26, [-2.8, 14.9], [-2.7, 15.8], [-2.9, 16.8]], [.26, [2.7, 13.9], [2.6, 15.0], [2.7, 16.2]], [.2, [-1.0, 13.9], [-1.1, 14.9], [-1.0, 15.9]], [.2, [1.0, 13.3], [1.1, 14.3], [.9, 15.4]],
];
function lines(dice: Dice): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const [thick, ...points] of LINES) {
    const path = supple(points.map(([x, y]) => [x, y, 0, 0] as const), points.length * 3 - 1), line: THREE.Vector3[] = [], up: THREE.Vector3[] = [];
    for (const [x, y] of path) {
      const p = old.meet(old.hull, [x, y, 9.5], [0, 0, -1], 9.5);
      if (!p || old.relief(p.x, p.y, p.z) < .02 || old.body(p.x, p.y, p.z) > .2) continue;
      line.push(p); up.push(slope(old.hull, p.x, p.y, p.z, new THREE.Vector3(), .3));
    }
    if (line.length > 3) out.push(cord(line, up, thick, dice.range(.6, .95)));
  }
  return out;
}
/** The cords of his bark, all the way round. */
function cords(dice: Dice): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let j = -11; j <= 11; j++) {
    const g = (j + .5) * .98 + dice.range(-.12, .12), line: THREE.Vector3[] = [], up: THREE.Vector3[] = []; let left = Math.floor(dice.range(5, 12));
    const flush = (): void => { if (line.length > 3) out.push(cord(line, up, dice.range(.17, .3), dice.range(.45, .85))); line.length = up.length = 0; left = Math.floor(dice.range(6, 13)); };
    for (let y = .2 + dice.range(0, .5); y < 15.2; y += .72) {
      let a = -15, b = 15; for (let q = 0; q < 26; q++) { const m = (a + b) / 2; if (old.grain(m, y) < g) a = m; else b = m; }
      const turn = a / 4.9, x0 = ruled(OFF_X, y), z0 = ruled(OFF_Z, y), p = Math.abs(turn) < 3 ? old.meet(old.hull, [x0 + Math.sin(turn) * 9, y, z0 + Math.cos(turn) * 9], [-Math.sin(turn), 0, -Math.cos(turn)], 8) : null;
      if (!p || !bare(p) || p.z > .5 && y < 13.5 || line.length && p.distanceTo(line[line.length - 1]) > 1.7) { flush(); if (!p) continue; }
      if (!bare(p) || p.z > .5 && y < 13.5) continue;
      line.push(p); up.push(slope(old.hull, p.x, p.y, p.z, new THREE.Vector3(), .3));
      if (--left < 1) { flush(); y -= .3; }
    }
    flush();
  }
  return out;
}
/** A splinter of a tooth, faceted: it hangs from (or stands on) `at`. */
function tooth(at: V3, tip: V3, wide: number, dice: Dice): THREE.BufferGeometry {
  const a = new THREE.Vector3(...at), b = new THREE.Vector3(...tip), bow = new THREE.Vector3(dice.range(-.12, .12), 0, dice.range(.05, .2)), rings: SweepRing[] = [[0, .5], [.3, .5], [.62, .3], [.95, .05]].map(([t, r]) => ({ at: a.clone().lerp(b, t).addScaledVector(bow, Math.sin(t * Math.PI)), radius: r * wide }));
  const turn = dice.range(0, 6), g = sweep(rings, 5, '#fff', (t, w) => 1 + .22 * Math.sin(w * 2 + turn + t * 2), (_p, t, w, c) => { c.copy(WOOD.heart).lerp(WOOD.bone, .72 * smooth((t - .15) / .6)).multiplyScalar(lerp(.55, 1.02, smooth(t / .45)) * (.88 + .14 * Math.sin(w * 3 + turn))); }).toNonIndexed();
  g.computeVertexNormals(); return g;
}

/** A twig, a finger, a tine: it starts one way and curls another. */
const twigKnots = (from: V3, way: V3, long: number, thick: number, curl: V3): Knot[] => {
  const w = new THREE.Vector3(...way).normalize(), at = (along: number, over: number, r: number): Knot => [from[0] + w.x * along * long + curl[0] * over * long, from[1] + w.y * along * long + curl[1] * over * long, from[2] + w.z * along * long + curl[2] * over * long, r * thick];
  return [at(-.08, 0, 1), at(.32, .02, .74), at(.42, .05, .84), at(.72, .2, .5), at(.95, .5, .05)];
};
const twig = (from: V3, way: V3, long: number, thick: number, curl: V3, seed: number, sides = 5, rings = 6, claw = .55): THREE.BufferGeometry => limb(twigKnots(from, way, long, thick, curl), rings, sides, limbBark(seed, claw), ridged(seed, .1));
/** Rags of dead leaves that hang from a place. */
function tatter(at: THREE.Vector3, long: number, count: number, dice: Dice, moss = false): THREE.BufferGeometry[] {
  return Array.from({ length: count }, (_, i) => {
    const turn = dice.range(0, Math.PI * 2), out = dice.range(.05, .3), l = long * dice.range(.5, 1), a: V3 = [at.x + Math.cos(turn) * out, at.y + .1, at.z + Math.sin(turn) * out];
    const foot = moss ? WOOD.mossDark : WOOD.dark.clone().lerp(WOOD.leaf, .5), point = (moss ? WOOD.moss.clone().lerp(WOOD.mossPale, dice.next() * .6) : WOOD.leaf.clone().lerp(WOOD.violet, dice.next())).multiplyScalar(dice.range(.8, 1.2));
    return blade(a, [a[0] + Math.cos(turn) * l * .22 + dice.range(-.1, .1), a[1] - l, a[2] + Math.sin(turn) * l * .22], (moss ? .26 : .36) * (.7 + .3 * l) * dice.range(.8, 1.2), .07, [Math.cos(turn + i), .2, Math.sin(turn + i)], foot, point, dice.range(.35, .6));
  });
}
/** A limb that broke off aslant: the torn wood looks the way `face` says, and its far edge is drawn out by `slant`. */
function snapped(knots: readonly Knot[], rings: number, sides: number, paint: Brush, lobe: (t: number, w: number) => number, face: V3, slant: number, dice: Dice): THREE.BufferGeometry[] {
  const bark = limb(knots, rings, sides, paint, lobe), at = bark.getAttribute('position') as THREE.BufferAttribute, line = supple(knots, rings), [ex, ey, ez, r] = line[rings - 1], [qx, qy, qz] = line[rings - 2];
  const way = new THREE.Vector3(ex - qx, ey - qy, ez - qz).normalize(), front = new THREE.Vector3(...face), end = new THREE.Vector3(ex, ey, ez), first = (rings - 1) * sides, rim: THREE.Vector3[] = [];
  front.addScaledVector(way, -front.dot(way)).normalize();
  for (let j = 0; j < sides; j++) {
    const p = new THREE.Vector3().fromBufferAttribute(at, first + j), k = _v.subVectors(p, end).dot(front) / r;
    p.addScaledVector(way, -k * slant + (j % 2 ? .24 : -.1) * r * dice.range(.5, 1.3)); at.setXYZ(first + j, p.x, p.y, p.z); rim.push(p);
  }
  at.setXYZ(rings * sides + 1, ex - way.x * r, ey - way.y * r, ez - way.z * r); bark.computeVertexNormals();
  // (the wood in it: pale at the edge where it tore last, dark to the heart)
  const P: number[] = [], C: number[] = [], out = way.clone().multiplyScalar(slant).addScaledVector(front, r).normalize(), shades = [WOOD.bone.clone().multiplyScalar(.95), WOOD.heart.clone().multiplyScalar(1.05), WOOD.heart.clone().multiplyScalar(.7), WOOD.warm.clone().multiplyScalar(.8)], radii = [.97, .74, .4, 0];
  const point = (j: number, k: number): THREE.Vector3 => end.clone().lerp(rim[j % sides], radii[k] * (k && k < 3 ? 1 + .12 * Math.sin(j * 2.4 + k) : 1)).addScaledVector(out, .05 + (k === 1 ? .06 : k === 3 ? -.12 : 0));
  for (let k = 0; k < 3; k++) for (let j = 0; j < sides; j++) for (const [a, b] of (k < 2 ? [[j, k], [j + 1, k], [j, k + 1], [j + 1, k], [j + 1, k + 1], [j, k + 1]] : [[j, k], [j + 1, k], [j, k + 1]])) { const v = point(a, b); P.push(v.x, v.y, v.z); C.push(shades[b].r, shades[b].g, shades[b].b); }
  const wood = new THREE.BufferGeometry(); wood.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wood.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); wood.computeVertexNormals();
  return [bark, wood];
}
/** How a broken end looks: pale wood torn into spikes, round a place, along a way. */
function torn(at: V3, way: V3, wide: number, long: number, count: number, dice: Dice): THREE.BufferGeometry[] {
  const w = new THREE.Vector3(...way).normalize(), side = new THREE.Vector3(0, 0, 1).cross(w).normalize(), up = w.clone().cross(side);
  return Array.from({ length: count }, (_, i) => {
    const turn = i / count * Math.PI * 2 + dice.range(-.25, .25), r = wide * (i % 3 === 2 ? .3 : .72), a = new THREE.Vector3(...at).addScaledVector(side, Math.cos(turn) * r).addScaledVector(up, Math.sin(turn) * r), b = a.clone().addScaledVector(w, long * dice.range(.45, 1)).addScaledVector(side, Math.cos(turn) * .12 * long).addScaledVector(up, Math.sin(turn) * .12 * long);
    return tooth([a.x - w.x * .25, a.y - w.y * .25, a.z - w.z * .25], [b.x, b.y, b.z], wide * dice.range(.55, .8), dice);
  });
}

/** The tines of his antlers: whose, how far up it, which way, how long, how they curl. */
const TINES: readonly (readonly [0 | 1, number, V3, number, V3, number])[] = [
  [0, .33, [-.45, 1, .15], 3.4, [-.1, .4, .1], 5], [0, .45, [1, .25, .2], 3.9, [0, .75, .1], 6], [0, .6, [-.8, .75, .1], 3.0, [.1, .6, 0], 5], [0, .71, [1, .3, .1], 3.0, [-.1, .7, 0], 5], [0, .83, [-.8, .6, .2], 2.0, [.1, .5, 0], 5],
  [1, .31, [.5, 1, .1], 3.2, [.15, .3, .1], 5], [1, .43, [-1, .2, .3], 4.1, [0, .8, 0], 6], [1, .56, [.8, .8, .1], 3.2, [-.1, .55, .1], 5], [1, .69, [-1, .1, .1], 2.4, [0, .8, 0], 5], [1, .82, [.9, .5, .1], 2.2, [-.2, .5, 0], 5],
];
/** The fingers of his hands. */
const FINGERS: readonly (readonly [0 | 1, V3, number, V3])[] = ([0, 1] as const).flatMap(i => ([[-.85, .75, 2.6], [-.15, 1, 3.2], [.5, .85, 3.0], [1.0, .15, 2.1]] as const).map(([out, high, long]) => { const s = i ? -1 : 1; return [i, [s * out, high, .35], long, [-s * .22, -.12, .62]] as const; }));

function nightmare(): GroveModel {
  const dice = new Dice(0x0dd317e), parts: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], hung: THREE.BufferGeometry[] = [];
  parts.push(skin(old.body, marks([-7.7, -5.6, .7], [-5.6, 5.6, .4], [5.6, 7.7, .7]), marks([-1.1, 0, .55], [0, 14, .4], [14, 20.2, .62]), marks([-6.3, 1.4, .86], [1.4, 8.3, .4]), -.5, barkOf));
  parts.push(...cords(dice), ...lines(dice));
  // Roots like the fingers of a hand that has hold of the ground.
  ROOTS.forEach((knots, i) => parts.push(limb(outOf(knots), knots.length * 2 + 1, 8, limbBark(i * 1.7), ridged(i * 1.7)), ...wound(outOf(knots), 4, .17, .62, i + .4, 0)));
  // The teeth of the upper jaw: they hang from its edge, and none hangs in the way.
  const edge = (x: number): number => { const line = MOUTH.slice(5, 15); for (let i = 0; i < line.length - 1; i++) if (x <= line[i][0] && x >= line[i + 1][0]) return lerp(line[i][1], line[i + 1][1], (line[i][0] - x) / (line[i][0] - line[i + 1][0])); return 6; };
  for (const [x, long, wide] of [[-4.3, 1.1, .7], [-3.5, 1.75, 1.0], [-2.5, 1.55, 1.1], [-1.55, 1.05, .85], [-.72, 1.15, .75], [.95, 1.2, 1.0], [1.95, 1.4, .95], [2.9, 1.95, 1.1], [3.75, 1.7, .95], [4.45, 1.3, .7]] as const) {
    const y = edge(x) + .35, face = old.meet(old.hull, [x, y + .2, 9], [0, 0, -1], 8)?.z ?? 4, low = Math.abs(x) < 3.4 ? 4.68 : 4.2;
    parts.push(tooth([x, y, face - .5], [x + dice.range(-.16, .16), Math.max(low, y - .35 - long), face - .55 + dice.range(-.1, .15)], wide, dice));
  }
  // Stubs in the sides of it, and two that grow up from below.
  for (const s of [-1, 1]) for (const [y, z, long] of s < 0 ? [[1.4, 3.9, .55], [2.65, 3.8, .7], [3.95, 3.5, .8]] : [[1.9, 3.8, .6], [3.35, 3.7, .8]] as const) {
    const wall = old.meet(old.body, [0, y, z], [s, 0, 0], 6); if (!wall) continue;
    // (square to the wall it grows in, a little upward)
    const n = slope(old.body, wall.x, wall.y, wall.z, new THREE.Vector3(), .3), tip = wall.clone().addScaledVector(n, long).add(_v.set(0, .22, 0)); tip.x = s * Math.max(2.72, Math.abs(tip.x)); wall.addScaledVector(n, -.34);
    parts.push(tooth([wall.x, wall.y - .1, wall.z], [tip.x, tip.y, tip.z], .82, dice));
  }
  for (const [x, tall, lean] of [[-3.95, 2.5, .5], [4.0, 1.9, .55]] as const) parts.push(limb([[x * 1.02, -.6, 5.0, .5], [x * 1.04, .5, 5.75, .52], [x, tall * .62, 5.95, .36], [x - Math.sign(x) * lean, tall, 5.6, .05]], 7, 6, (_p, t, w, c) => { c.copy(WOOD.heart).lerp(WOOD.bone, .75 * smooth((t - .2) / .6)).multiplyScalar(lerp(.42, 1, smooth((t - .05) / .5)) * (.86 + .14 * Math.sin(w * 3 + t * 4))); }));
  // His nose: a branch that broke off, and a twig that did not.
  const nose = [[...NOSE[1].slice(0, 3), .72] as unknown as Knot, ...NOSE.slice(2)];
  parts.push(...snapped(nose, 11, 11, limbBark(4, 0, 1.15), ridged(4, .1, 3), [-.1, .2, 1], 1.1, dice), ...wound(nose, 7, .17, .9, .5, .12, .97));
  parts.push(twig([-.05, 10.0, 7.15], [.12, 1, .5], 1.5, .17, [.3, .1, .1], 3, 5, 6, 0), blade([.12, 11.0, 7.72], [.95, 11.35, 8.05], .5, .1, [0, .6, 1], WOOD.leaf, WOOD.mossPale), blade([.2, 11.15, 7.8], [-.35, 11.95, 8.0], .46, .1, [0, .3, 1], WOOD.leaf, WOOD.mossPale));
  // Antlers and arms, and what is left of the top of him.
  const place = (knots: readonly Knot[], t: number): Knot => supple(knots, 41)[Math.round(t * 40)];
  const grownOn = (knots: readonly Knot[], t: number, way: V3, long: number, curl: V3, seed: number, sides = 5): void => { const [x, y, z, r] = place(knots, t); parts.push(twig([x, y, z], way, long, r * .85, curl, seed, sides)); };
  for (const [i, knots] of ANTLERS.entries()) parts.push(limb(outOf(knots), 14, 8, limbBark(i * 2 + .4, .4), ridged(i + 2)), ...wound(outOf(knots).slice(0, 5), 4, .17, .55, i));
  for (const [i, knots] of ARMS.entries()) parts.push(limb(outOf(knots), 9, 8, limbBark(i * 3 + 1), ridged(i + 5)), ...wound(outOf(knots), 4, .15, .6, i + 2));
  for (const [side, t, way, long, curl, sides] of TINES) grownOn(ANTLERS[side], t, way, long, curl, t * 40 + side, sides);
  for (const [side, way, long, curl] of FINGERS) { const [x, y, z] = ARMS[side][3]; parts.push(twig([x, y - .1, z], way, long, .42, curl, long * 9 + side, 6, 7, .8)); }
  parts.push(...torn([-.9, 19.3, -.5], [-.15, 1, 0], .95, 2.0, 8, dice));
  // Rags of leaves under the limbs; moss for eyebrows.
  for (const knots of ANTLERS) for (let t = .26; t < .92; t += .075) { const [x, y, z, r] = place(knots, t + dice.range(-.03, .03)); hung.push(...tatter(new THREE.Vector3(x, y - r * .7, z), dice.range(2.0, 3.9), 5, dice)); }
  for (const knots of ARMS) for (let t = .36; t < 1; t += .1) { const [x, y, z, r] = place(knots, t); hung.push(...tatter(new THREE.Vector3(x, y - r * .7, z), dice.range(1.8, 3.4), 5, dice, dice.next() < .35)); }
  for (const knots of BROWS) for (let i = 0; i < 45; i++) {
    // (three rows, thickest in the middle of the brow, each tuft lit as the brow under it is)
    const row = i % 3, t = .05 + (Math.floor(i / 3) + row / 3) / 14.6 * .9, [x, y, z, r] = place(knots, t), s = Math.sign(x), w = [1.35, .75, .15][row], out = new THREE.Vector3(s * .12, Math.sin(w), Math.cos(w)), l = dice.range(.85, 1.5) * (.7 + .5 * Math.sin(t * Math.PI)), a = new THREE.Vector3(x - s * .1, y, z).addScaledVector(out, r * .93);
    const tip: V3 = [a.x + s * l * dice.range(.35, .75), a.y - l * [.05, .5, .8][row] + .1, a.z + l * [.45, .35, .12][row]], g = blade([a.x, a.y, a.z], tip, dice.range(.6, .9), .3, [out.x, out.y, out.z], WOOD.mossDark.clone().lerp(WOOD.moss, .5), WOOD.moss.clone().lerp(WOOD.mossPale, dice.range(.1, .75)).multiplyScalar(dice.range(.95, 1.35)), .5), n = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let q = 0; q < n.count; q++) { _n.fromBufferAttribute(n, q).multiplyScalar(.45).add(out).normalize(); n.setXYZ(q, _n.x, _n.y, _n.z); }
    parts.push(g);
  }
  // The glow at the back of his eyes: a bowl of it, brightest over the coals. It is what is seen of them when the fires are too far to burn.
  for (const eye of EYES) {
    const P: number[] = [], C: number[] = [], heart = ink('#b84c1c'), rim = ink('#83300f'), c = Math.cos(eye.turn), s = Math.sin(eye.turn), at = (r: number, w: number): V3 => {
      const u = Math.cos(w) * r * eye.rx * .86, v = Math.sin(w) * r * eye.ry * .86; return [eye.x + u * c - v * s, eye.y + v * c + u * s, EYE_Z - 1.72 * Math.sqrt(Math.max(0, 1 - r * r * .74))];
    };
    for (let k = 0; k < 3; k++) for (let j = 0; j < 14; j++) for (const [r, w] of k ? [[k, j], [k + 1, j], [k + 1, j + 1], [k, j], [k + 1, j + 1], [k, j + 1]] : [[0, 0], [1, j], [1, j + 1]]) {
      const p = at(r / 3, w / 14 * Math.PI * 2); P.push(...p); _c.copy(heart).lerp(rim, smooth((Math.hypot(p[0] - eye.x, (p[1] - eye.y + .35) * 1.2) - .1) / 1.0)); C.push(_c.r, _c.g, _c.b);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); glow.push(g);
  }
  // What burns: coals and the ends of sticks, under every flame.
  for (const { at: [x, y, z], scale } of NIGHTMARE_FIRES) for (let i = 0; i < 6; i++) {
    const w = i / 6 * Math.PI * 2 + dice.range(-.3, .3), r = scale * dice.range(.28, .5), size = scale * dice.range(.3, .46), g = new THREE.IcosahedronGeometry(size, 0).scale(1, .7, 1).rotateY(w * 3).translate(x + Math.cos(w) * r, y - (y > 5 ? .12 : 0) + size * .1, z + Math.sin(w) * r), n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3), p = g.getAttribute('position'); for (let q = 0; q < n; q++) { _c.set('#2a1c1c').lerp(WOOD.lit, clamp(1.2 - Math.hypot(p.getX(q) - x, p.getZ(q) - z) / (scale * .5), 0, .85)); col.set([_c.r, _c.g, _c.b], q * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g);
  }
  // (what hangs stirs, the more the further it is from where it hangs; each leaf is so many corners)
  const geometry = join([...parts, ...hung]), up = geometry.getAttribute('position'), sway = new Float32Array(up.count), LEAF = 24;
  for (let i = up.count - hung.length * LEAF; i < up.count; i += LEAF) {
    let top = -Infinity; for (let k = i; k < i + LEAF; k++) top = Math.max(top, up.getY(k));
    for (let k = i; k < i + LEAF; k++) sway[k] = .13 * smooth((top - up.getY(k)) / 3.4);
  }
  geometry.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
  // And his throat: the heat at the bottom of it, going up into the dark. Nobody gets so far: the way out is between the teeth.
  {
    const P: number[] = [], C: number[] = [], index: number[] = [], across = 14, up = 12;
    for (let i = 0; i <= up; i++) for (let j = 0; j <= across; j++) {
      const u = j / across * 2 - 1, v = i / up, x = u * 3.7, y = -.5 + v * 7.2, lick = .16 * noise3(u * 3.1, v * 2.2, 4) + .1 * noise3(u * 7, v * 4, 9), heat = clamp(1.06 - v * 1.35 - .34 * Math.abs(u) + lick, 0, 1);
      P.push(x, y, -4.4 + 1.5 * u * u + .25 * lick);
      _c.set('#160708').lerp(_d.set('#6d1508'), smooth(share(heat, .0, .45))).lerp(_d.set('#e0541a'), smooth(share(heat, .4, .8))).lerp(_d.set('#ffb64e'), smooth(share(heat, .74, 1)) * .8); C.push(_c.r, _c.g, _c.b);
      if (i < up && j < across) { const k = i * (across + 1) + j; index.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(index); g.computeVertexNormals(); glow.push(g);
  }
  return { geometry, glow: join(glow) };
}
/** How far `v` has come from `a` to `b`, 0..1. */
const share = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);
// ---- the Big One ------------------------------------------------------------------------------------------------------

/** One stick is this thick, half of it; nine of them, three by three, squeezed together by their belts. How high each stands along the bundle, from the back left to the front right. */
const STICK = 1.76, PITCH = [3.5, 3.3] as const, HIGH = [6.5, 6.6, 5.8, 6.1, 6.25, 5.2, 5.6, 5.1, 4.7] as const;
/** How it lies in its hole: over to the right, and a little toward whoever comes. */
const LIES = new THREE.Matrix4().makeTranslation(-.85, 0, -.35).multiply(new THREE.Matrix4().makeRotationX(.12)).multiply(new THREE.Matrix4().makeRotationZ(-16 * Math.PI / 180));
const lies = (x: number, y: number, z: number): [number, number, number] => { const p = new THREE.Vector3(x, y, z).applyMatrix4(LIES); return [p.x, p.y, p.z]; };
const stickAt = (i: number): readonly [number, number, number] => [(i % 3 - 1) * PITCH[0], HIGH[i], (Math.floor(i / 3) - 1) * PITCH[1]];
const FUSE: readonly Knot[] = [[0, 5.9, 0, .44], [.05, 6.8, .05, .42], [-.5, 7.6, .35, .39], [-1.2, 8.3, .3, .37], [-1.25, 9.15, -.1, .36], [-.35, 9.6, -.1, .34], [.45, 9.15, .25, .31]];
/** The fuse from its burning end down to where it goes in; the way every stick points; and the nine stick ends one could
 * stand on: the middle of each, and how far it reaches. */
export const BIG_ONE: { fuse: [number, number, number][]; along: [number, number, number]; tops: [number, number, number, number][] } = {
  fuse: FUSE.map(([x, y, z]) => lies(x, y, z)).reverse(), along: lies(0, 1, 0).map((v, i) => v - lies(0, 0, 0)[i]) as [number, number, number],
  tops: HIGH.map((_, i) => [...lies(...stickAt(i)), STICK * .97] as [number, number, number, number]),
};
const PAPER = { red: ink(INK.tnt), deep: ink(INK.tntDark), fill: ink(INK.tntCap), pale: ink('#e6c79c'), strap: ink(INK.strap), chalk: ink(INK.chalk), dug: ink(INK.dug), dugDark: ink(INK.dugDark), mound: ink(INK.mound), rock: ink('#837d80'), rockDark: ink('#4a464e') };
const BELTS = [.75, 4.05] as const;

function sheet(rows: number, columns: number, at: (u: number, v: number) => V3, color: (u: number, v: number, p: THREE.Vector3, c: THREE.Color) => void, keep?: (u: number, v: number) => boolean, loop = false): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [], index: number[] = [], across = loop ? columns : columns + 1;
  for (let i = 0; i <= rows; i++) for (let j = 0; j < across; j++) { const u = j / columns, v = i / rows; _v.set(...at(u, v)); color(u, v, _v, _c); P.push(_v.x, _v.y, _v.z); C.push(_c.r, _c.g, _c.b); }
  for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) if (!keep || keep((j + .5) / columns, (i + .5) / rows)) { const a = i * across + j, b = i * across + (j + 1) % across; index.push(a, b, a + across, b, b + across, a + across); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

function bigOne(): GroveModel {
  const dice = new Dice(0x7a11ed), bundle: THREE.BufferGeometry[] = [], ground: THREE.BufferGeometry[] = [], SIDES = 20, TORN = 6;
  const height = (x: number, y: number, z: number): number => LIES.elements[1] * x + LIES.elements[5] * y + LIES.elements[9] * z + LIES.elements[13];
  // (w runs from +Z, where one comes from, round by +X)
  const tear = (i: number, w: number, y: number): boolean => { const away = Math.atan2(Math.sin(w + .5), Math.cos(w + .5)); return i === TORN && Math.abs(away) < .8 && y > HIGH[i] - .98 + .95 * Math.abs(away) + .14 * Math.sin(away * 13); };
  /** How far out the paper is: it is drawn in under the belts, creased, and lapped over itself along one side. */
  const paper = (i: number, w: number, y: number): number => {
    let r = STICK + .05 * noise3(w * 2.6 + i * 9, y * .9, i) + .035 * noise3(w * 5 + y * 1.6, y * 2.1, i * 3);
    for (const belt of BELTS) r -= .1 * Math.exp(-(((y - belt) / .62) ** 2));
    const lap = Math.atan2(Math.sin(w - 1.3 - i * .6), Math.cos(w - 1.3 - i * .6)); if (lap > 0 && lap < .5) r += .06 * (1 - lap / .5);
    return r - (tear(i, w, y) ? .13 : 0);
  };
  HIGH.forEach((high, i) => {
    const [cx, , cz] = stickAt(i), own = dice.range(.92, 1.1), turn = i * .14, low = -2.5, levels = i === TORN ? [...marks([low, high - 1.1, .9], [high - 1.1, high - .22, .2])] : marks([low, high - .22, .88]), rows = levels.length - 1;
    const hidden = (w: number, y: number): boolean => HIGH.some((h, k) => { const [ox, , oz] = stickAt(k); return k !== i && y < h - .5 && Math.hypot(cx + Math.sin(w) * (STICK + .12) - ox, cz + Math.cos(w) * (STICK + .12) - oz) < STICK; });
    const at = (w: number, r: number, y: number): V3 => [cx + Math.sin(w) * r, y, cz + Math.cos(w) * r];
    const red = (w: number, y: number, c: THREE.Color): void => {
      const up = height(cx + Math.sin(w) * STICK, y, cz + Math.cos(w) * STICK), blotch = fbm(w * 1.6 + i * 5, y * .55, i), scuff = noise3(w * 4 + i * 7, y * 1.7, 5);
      c.copy(PAPER.red).lerp(PAPER.deep, clamp(.28 + .55 * blotch, 0, .7)).multiplyScalar(own * lerp(.72, 1.08, smooth((y + 1) / 5)));
      for (const belt of BELTS) c.multiplyScalar(1 - .38 * Math.exp(-(((y - belt + .15) / .62) ** 2)));
      if (scuff > .52) c.lerp(PAPER.pale, .3 * smooth((scuff - .52) / .2));
      if (tear(i, w, y)) c.copy(PAPER.pale).multiplyScalar(.82 + .16 * Math.sin(w * 11));
      c.lerp(PAPER.dug, .75 * smooth((.85 + .7 * blotch - up) / .8)).lerp(WOOD.mossPale, .7 * smooth((1.35 + 2.2 * blotch - up) / .7) * smooth((blotch + .12) / .3) * (i === 8 ? .35 : 1));
    };
    bundle.push(sheet(rows, SIDES, (u, v) => { const w = u * Math.PI * 2 + turn, y = levels[Math.round(v * rows)]; return at(w, paper(i, w, y), y); }, (u, v, _p, c) => red(u * Math.PI * 2 + turn, levels[Math.round(v * rows)], c), (u, v) => { const w = u * Math.PI * 2 + turn, y = levels[Math.ceil(v * rows)]; return height(cx + Math.sin(w) * STICK, y, cz + Math.cos(w) * STICK) > -.9 && !hidden(w, y); }, true));
    // The rolled rim of the paper, the pale filling in it, and the dark heart.
    const rim = [[1, -.22], [1.012, -.08], [.965, .07], [.87, .06], [.83, -.03]] as const;
    bundle.push(sheet(4, SIDES, (u, v) => { const w = u * Math.PI * 2 + turn, [r, y] = rim[Math.round(v * 4)], out = v ? STICK * r : paper(i, w, high - .22); return at(w, out - (tear(i, w, high) ? .14 : 0), high + y + (v > 0 && v < 1 ? .04 * noise3(w * 4, i * 3, 1) : 0) - (tear(i, w, high) ? .1 : 0)); },
      (u, v, _p, c) => { const w = u * Math.PI * 2 + turn; red(w, high - .22, c); if (!tear(i, w, high)) c.lerp(PAPER.chalk, [.04, .16, .3, .2, 0][Math.round(v * 4)]).multiplyScalar(v === 1 ? .6 : 1); }, undefined, true));
    const filling = [[.835, -.03, .66], [.78, 0, 1], [.44, .02, 1.12], [.47, .012, .7], [.25, .02, .8], [.245, .015, .35]] as const;
    for (const [from, to] of [[0, 2], [3, 5]] as const) bundle.push(sheet(to - from, SIDES, (u, v) => { const w = u * Math.PI * 2 + turn, k = from + Math.round(v * (to - from)), [r, y] = filling[k]; return at(w, STICK * r * (k > 1 && k < 4 ? 1 + .06 * Math.sin(w * 2 + i) : 1), high + y); },
      (u, v, _p, c) => { const k = from + Math.round(v * (to - from)); c.copy(k > 4 ? PAPER.deep : PAPER.fill).multiplyScalar(filling[k][2] * own * (.95 + .09 * noise3(Math.sin(u * 6.28) * 2 + i, Math.cos(u * 6.28) * 2, k))); }, undefined, true));
    const hub: number[] = [], tint: number[] = []; for (let j = 0; j < SIDES; j += 2) { for (const k of [j, j + 2]) hub.push(...at(k / SIDES * Math.PI * 2 + turn, STICK * .25, high + .017)); hub.push(cx, high - .02, cz); for (let k = 0; k < 3; k++) tint.push(PAPER.deep.r * .4, PAPER.deep.g * .4, PAPER.deep.b * .4); }
    const heart = new THREE.BufferGeometry(); heart.setAttribute('position', new THREE.Float32BufferAttribute(hub, 3)); heart.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); heart.computeVertexNormals(); bundle.push(heart);
  });
  // (it is dark between them)
  for (let i = 0; i < 9; i++) for (const k of [i % 3 < 2 ? i + 1 : -1, i + 3]) if (k > 0 && k < 9) { const [ax, ay, az] = stickAt(i), [bx, by, bz] = stickAt(k), top = Math.min(ay, by) - .8, along = k === i + 1; bundle.push(new Kit().box(along ? .2 : 1.7, top + 1, along ? 1.7 : .2, '#22100f', { x: (ax + bx) / 2, y: (top - 1) / 2, z: (az + bz) / 2 }).build()); }
  // The paper that came away hangs from the foot of the tear, its white side out at the curl.
  const [tx, , tz] = stickAt(TORN), curl = (u: number, v: number): V3 => { const w = -.5 + (u - .5) * .95, a = v * 3.3, r = STICK + .02 + .3 * (1 - Math.cos(a)) + .05 * Math.sin(u * 9), y = HIGH[TORN] - .95 + .42 * Math.sin(a) - v * .18 + .55 * Math.abs(u - .5); return [tx + Math.sin(w) * r, y, tz + Math.cos(w) * r]; };
  bundle.push(sheet(5, 6, curl, (u, v, _p, c) => c.copy(PAPER.pale).multiplyScalar(lerp(.7, 1.02, v) * (.95 + .06 * Math.sin(u * 14)))), sheet(5, 6, (u, v) => { const [x, y, z] = curl(1 - u, v); return [x, y - .03, z - .02]; }, (_u, v, _p, c) => c.copy(PAPER.red).multiplyScalar(lerp(.75, 1.05, v))));
  // What it says on the front of it, one letter to a stick.
  const LETTERS: Record<string, readonly (readonly [number, number, number, number, number, number, number, number])[]> = {
    // (each stroke: four corners, left foot, right foot, right head, left head)
    T: [[-.78, .52, .78, .5, .8, 1, -.8, .97], [-.24, -1, .22, -1, .24, .52, -.22, .52]],
    N: [[-.8, -1, -.38, -1, -.38, 1, -.8, .98], [.38, -1, .8, -.98, .8, 1, .38, 1], [.32, -1, .5, -.55, -.32, 1, -.5, .55]],
  };
  ['T', 'N', 'T'].forEach((letter, k) => { const i = 6 + k, [cx, , cz] = stickAt(i); for (const q of LETTERS[letter]) bundle.push(sheet(3, 4, (u, v) => {
    const x = lerp(lerp(q[0], q[2], u), lerp(q[6], q[4], u), v) * 1.2 + .03 * noise3(v * 6, k, u * 3), y = 2.42 + lerp(lerp(q[1], q[3], u), lerp(q[7], q[5], u), v) * .98 + .03 * noise3(u * 7, k, v * 3), w = x / STICK + [.1, -.02, -.12][k], r = paper(i, w, y) + .045; return [cx + Math.sin(w) * r, y, cz + Math.cos(w) * r];
  }, (u, v, p, c) => { const worn = noise3(p.x * 2.4, p.y * 2.4, 8); c.copy(PAPER.chalk).multiplyScalar(.92 + .06 * Math.sin(u * 5 + v * 3)).lerp(PAPER.red, worn > .35 ? .55 : 0); })); });
  // Two belts of canvas, taut from stick to stick, with a buckle each.
  const hull: [number, number, number, number][] = [];
  for (const [sx, sz, from] of [[1, 1, 0], [1, -1, 1], [-1, -1, 2], [-1, 1, 3]] as const) for (let q = 0; q <= 6; q++) { const w = (from + q / 6) * Math.PI / 2; hull.push([sx * PITCH[0] + Math.sin(w) * STICK, sz * PITCH[1] + Math.cos(w) * STICK, Math.sin(w), Math.cos(w)]); if (q === 6) { const [ex, ez] = [[1, -1], [-1, -1], [-1, 1], [1, 1]][from]; for (const k of [1 / 3, 2 / 3]) hull.push([lerp(sx, ex, k) * PITCH[0] + Math.sin(w) * STICK, lerp(sz, ez, k) * PITCH[1] + Math.cos(w) * STICK, Math.sin(w), Math.cos(w)]); } }
  for (const [b, belt] of BELTS.entries()) {
    const across = [[-.5, 0], [-.52, .13], [-.36, .17], [.36, .17], [.52, .13], [.5, 0]] as const, tones = [.45, .78, 1.02, 1.1, .95, .6];
    bundle.push(sheet(5, hull.length, (u, v) => { const [x, z, nx, nz] = hull[Math.round(u * hull.length) % hull.length], [y, out] = across[Math.round(v * 5)]; return [x + nx * out, belt + y + .1 * Math.sin(u * 19 + b * 2), z + nz * out]; },
      (u, v, p, c) => { const up = height(p.x, p.y, p.z), k = Math.round(v * 5); c.copy(PAPER.strap).multiplyScalar(tones[k] * (.9 + .14 * noise3(u * 40, k, b))).lerp(PAPER.dugDark, .75 * smooth((1.2 - up) / .9)); }, undefined, true));
    if (!b) continue;
    const z = PITCH[1] + STICK + .22, kit = new Kit(new Dice(5)), x = -1.75;
    for (const [w, h, dx, dy] of [[1.6, .24, 0, .7], [1.6, .24, 0, -.7], [.24, 1.3, -.72, 0], [.24, 1.3, .72, 0]] as const) kit.block(w, h, .24, .06, INK.ironPale, { x: x + dx, y: belt + dy, z }, .08);
    kit.block(1.0, .17, .18, .05, INK.brass, { x: x + .3, y: belt + .02, z: z + .12, ry: -.1 });
    // (the end of the belt, through the buckle and lying back along it)
    kit.block(1.5, .92, .12, .04, INK.strap, { x: x - 1.25, y: belt - .06, z: z + .06, rz: -.06, ry: .06 }).block(.4, .6, .12, .04, INK.strap, { x: x - 2.05, y: belt - .1, z: z + .01, rz: -.06, ry: .12 });
    bundle.push(kit.build());
  }
  // The fuse: a rope of three strands, as thick as a tree, its end burnt once already.
  bundle.push(sweep(supple(FUSE, 29).map(([x, y, z, radius]) => ({ at: new THREE.Vector3(x, y, z), radius })), 9, INK.rope, (t, w) => 1 + .17 * Math.cos(w * 3 - t * 36), (_p, t, w, c) => { const strand = .5 + .5 * Math.cos(w * 3 - t * 36); c.multiplyScalar(lerp(.5, 1.12, strand) * lerp(.72, 1, smooth(t / .15))); if (t > .9) c.lerp(_d.set(INK.scorch), smooth((t - .9) / .07)); }));
  const tipAt = FUSE[6]; for (let i = 0; i < 6; i++) { const w = i / 6 * Math.PI * 2; bundle.push(blade([tipAt[0] - .08, tipAt[1] + .1, tipAt[2]], [tipAt[0] + .3 + Math.cos(w) * .3, tipAt[1] - .55 + Math.sin(w) * .2, tipAt[2] + .1 + Math.sin(w) * .35], .17, .12, [0, 0, 1], ink(INK.scorch), ink(INK.rope).multiplyScalar(.7))); }
  // A nest: somebody trusts it.
  {
    const [x, y, z] = stickAt(1), nx = x + .5, nz = z - .5, straw = ink(INK.dry).lerp(PAPER.strap, .35), nest = new Kit(new Dice(9)), woven = new THREE.TorusGeometry(.68, .27, 5, 13).rotateX(Math.PI / 2), p = woven.getAttribute('position');
    for (let q = 0; q < p.count; q++) { _v.fromBufferAttribute(p, q); const k = 1 + .1 * noise3(_v.x * 3, _v.y * 4, _v.z * 3); p.setXYZ(q, _v.x * k, _v.y * k * 1.15, _v.z * k); } woven.computeVertexNormals();
    nest.add(woven, straw, { x: nx, y: y + .24, z: nz }, 0, (v, c) => { c.multiplyScalar(clamp(.72 + v.y * .9 + .3 * Math.sin(Math.atan2(v.z, v.x) * 14 + v.y * 16), .4, 1.3)); });
    for (let i = 0; i < 12; i++) { const w = i * .53, a: V3 = [nx + Math.sin(w) * .8, y + .08 + .36 * dice.next(), nz + Math.cos(w) * .8]; bundle.push(blade(a, [a[0] + Math.sin(w + 1.6) * 1.0, a[1] + dice.range(-.05, .35), a[2] + Math.cos(w + 1.6) * 1.0], .12, .1, [0, 1, 0], straw.clone().multiplyScalar(.55), straw.clone().multiplyScalar(1.25))); }
    nest.ball(.55, INK.barkDark, { x: nx, y: y + .12, z: nz, sy: .3 }, [8, 4]);
    for (const [ex, ez, ry] of [[-.2, .08, .4], [.2, .14, 1.4], [.02, -.22, 2.6]] as const) nest.ball(.21, '#bfd8da', { x: nx + ex, y: y + .4, z: nz + ez, sy: 1.25, rz: .35, ry }, [8, 6], .05);
    bundle.push(nest.build());
  }
  const model = join(bundle).applyMatrix4(LIES);
  // The hole it lies in: earth pushed up all round, highest where it leans, with turf and boulders thrown out of it.
  const reach = (w: number): number => { const s = Math.abs(Math.sin(w)), c = Math.abs(Math.cos(w)); return Math.min(5.55 / Math.max(.01, s), 5.35 / Math.max(.01, c), 6.75); }, AROUND = 42, OUT = [-.8, -.15, .3, .75, 1.3, 1.95], UP = [.1, .7, 1.15, 1.1, .42, -.35];
  const earth = (w: number, k: number): V3 => {
    const n = fbm(Math.sin(w) * 2.6 + 4, Math.cos(w) * 2.6, k * .35), front = Math.exp(-(((Math.atan2(Math.sin(w - .3), Math.cos(w - .3))) / .75) ** 2)), lean = Math.sin(w) * .3 - .45 * front, r = reach(w) + OUT[k] * (1 + .35 * n) + .3 * n + (k > 3 ? .3 * noise3(w * 6, 3, k) : 0), y = UP[k] * (1 + lean) * (1 + .9 * n) + (k > 0 && k < 5 ? .3 * noise3(w * 3.2, k * 1.3, 2) + .22 * noise3(w * 8, k * 2.3, 6) : 0);
    return [Math.sin(w) * r * .97 - .55, k === 5 ? -.35 : y, Math.cos(w) * r - .2];
  };
  ground.push(sheet(5, AROUND, (u, v) => earth(u * Math.PI * 2, Math.round((1 - v) * 5)), (_u, v, p, c) => {
    const k = Math.round((1 - v) * 5), n = fbm(p.x * .6, p.z * .6, 3); c.copy(PAPER.dugDark).lerp(PAPER.dug, smooth(p.y / 1.5 + .4 * n)).lerp(PAPER.mound, k > 3 ? .5 : 0).multiplyScalar(k < 2 ? .7 : 1.05 + .2 * n); if (k > 2) c.lerp(WOOD.mossPale, .7 * smooth((n + .02) / .25));
  }, undefined, true));
  const kit = new Kit(new Dice(31));
  for (let i = 0; i < 12; i++) {
    const w = i / 12 * Math.PI * 2 + dice.range(-.16, .16), [x, y, z] = earth(w, i % 3 ? 3 : 4), front = Math.cos(w - .3) > .75, size = front ? dice.range(.42, .62) : i % 3 === 1 ? dice.range(.95, 1.3) : dice.range(.5, .8), seed = i * 7.3, g = new THREE.IcosahedronGeometry(size, size > .85 ? 1 : 0), p = g.getAttribute('position');
    for (let q = 0; q < p.count; q++) { _v.fromBufferAttribute(p, q); const k = 1 + .3 * noise3(_v.x / size * 1.3 + seed, _v.y / size * 1.3, _v.z / size * 1.3); p.setXYZ(q, _v.x * k * 1.15, _v.y * k * .82, _v.z * k); }
    g.computeVertexNormals(); kit.add(g, PAPER.rock, { x, y: y + size * .22, z, ry: seed, rz: dice.range(-.3, .3) }, .12, (v, c) => { c.lerp(PAPER.rockDark, .7 * smooth((.1 - v.y / size) / .8)).lerp(WOOD.mossPale, .8 * smooth((v.y / size - .28) / .3)); });
  }
  for (const [w, far, wide, tilt] of [[-.62, 4, 1.5, .5], [1.25, 3, 2.0, .9], [1.9, 3, 1.5, .7], [4.0, 3, 1.5, .55], [4.9, 3, 1.9, .5], [5.75, 3, 1.4, .7]] as const) {
    const [x, y, z] = earth(w, far), slab = blockGeometry(wide * .72, .78, 1.1, .2);
    kit.add(slab, PAPER.dug, { x: x + Math.sin(w) * .1, y: y + .22, z: z + Math.cos(w) * .1, ry: w, rx: -tilt, rz: dice.range(-.12, .12) }, .1, (v, c) => { if (v.y > .17) c.copy(WOOD.mossPale).multiplyScalar(.9); else c.lerp(PAPER.dugDark, .5); });
  }
  // (clods)
  for (let i = 0; i < 11; i++) { const w = i * 2.4 + dice.range(-.3, .3), [x, y, z] = earth(w, 3 + i % 3), size = dice.range(.16, .38); kit.add(new THREE.IcosahedronGeometry(size, 0).rotateX(i).rotateY(i * 2.1).scale(1.2, .8, 1), i % 4 ? PAPER.mound : PAPER.dug, { x: x + Math.sin(w) * (i % 3 === 2 ? .1 : 0), y: Math.max(y, 0) + size * .3, z: z + Math.cos(w) * (i % 3 === 2 ? .1 : 0) }, .15); }
  return { geometry: join([model, ...ground, kit.build()]) };
}

// ---- the powder shed --------------------------------------------------------------------------------------------------

function shack(): GroveModel {
  const dice = new Dice(0x5ead), kit = new Kit(new Dice(77)), W = 2.05, D = 1.55, H = 2.65, RIDGE = 3.95, grey = ink('#93867a'), worn = ink(INK.timber).lerp(grey, .5), pale = ink(INK.timberPale).lerp(grey, .35), dark = ink(INK.timberDark);
  /** A board standing on end, not one like the next: from `low` to `high`, its top cut aslant. */
  const board = (w: number, low: number, high: number, place: { x: number; z: number; ry?: number }, soft = true, tone = 0): void => {
    const h = high - low, own = dice.next(), g = soft ? blockGeometry(w, h, .13, .035) : new THREE.BoxGeometry(w, h, .1);
    kit.add(g, own < .25 ? pale : own > .8 ? dark.clone().lerp(worn, .5) : worn, { ...place, y: (low + high) / 2, rz: dice.range(-.025, .025), x: place.x + dice.range(-.01, .01), z: place.z + dice.range(-.03, .03) }, .12, (v, c) => {
      const y = v.y + (low + high) / 2; c.multiplyScalar(lerp(.6, 1.05, smooth((y + .1) / 1.3)) * (1 - tone)); if (y < .8) c.lerp(WOOD.mossDark, .5 * smooth((.7 - y) / .6));
    });
  };
  const roofAt = (x: number): number => RIDGE - (RIDGE - H) * Math.abs(x) / W;
  // Front: boards on both sides of the doorway and over it, up into the gable. Then the sides and the back.
  for (let i = 0; i < 9; i++) { const x = -W + (i + .5) * W * 2 / 9, door = x > -.95 && x < .65; board(.445, door ? 2.25 : -.3 + dice.range(0, .1), roofAt(Math.abs(x) + .24) + .02, { x, z: D }, !door); }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) board(.42, -.3, H - .1, { x: s * W, z: -D + (i + .5) * D * 2 / 7, ry: Math.PI / 2 }, false);
  for (let i = 0; i < 8; i++) { const x = -W + (i + .5) * W * 2 / 8; board(.49, -.3, roofAt(Math.abs(x) + .26) + .02, { x, z: -D, ry: Math.PI }, false); }
  // It is dark in there; something red stands in the dark.
  kit.add(new THREE.BoxGeometry(W * 2 - .16, H + .4, D * 2 - .3), '#120c14', { y: H / 2 - .3, z: -.02 });
  kit.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-W + .1, 0], [W - .1, 0], [0, RIDGE - H - .1]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: D * 2 - .3, bevelEnabled: false }), '#120c14', { y: H - .1, z: -D + .13 });
  for (const [x, h, tilt] of [[.2, 1.0, .1], [.44, .86, -.06], [.05, .78, .2]] as const) kit.tube(.13, .13, h, 7, INK.tnt, { x, y: h / 2, z: D + .02, rz: tilt }, .08, true).tube(.09, .13, .05, 7, INK.tntCap, { x: x - Math.sin(tilt) * h / 2, y: h + .02, z: D + .02, rz: tilt });
  for (const [x, z] of [[-W, D], [W, D], [-W, -D], [W, -D]] as const) kit.block(.3, H + .1, .3, .06, dark, { x: x * 1.01, y: H / 2 - .25, z: z * 1.05, ry: .1 * x, rz: .03 * z }, .1);
  kit.block(1.95, .26, .24, .06, dark, { x: -.15, y: 2.26, z: D + .1, rz: -.05 }, .05).box(.22, 2.3, .22, dark, { x: -1.02, y: 1.1, z: D + .09, rz: .03 }).box(.22, 2.3, .22, dark, { x: .75, y: 1.1, z: D + .09, rz: -.02 });
  // The door, open a hand and a half, hung on one hinge and a half; a skull on it, so that nobody can say he was not told.
  const door = new Kit(new Dice(12)), chalk = ink(INK.chalk).multiplyScalar(.95), black = '#241b1f';
  for (let i = 0; i < 4; i++) door.add(blockGeometry(.4, 2.05 - (i % 2) * .07, .1, .03), i % 2 ? worn : pale, { x: .2 + i * .405, y: 1.04 + (i % 2) * .03 }, .1, (v, c) => { c.multiplyScalar(lerp(.6, 1.05, smooth((v.y + 1.1) / 1))); });
  for (const y of [.38, 1.76]) door.box(1.6, .2, .07, dark, { x: .81, y, z: .075 }).box(.95, .09, .05, INK.iron, { x: .4, y, z: .13 });
  const paint = (points: readonly (readonly [number, number])[], z: number, color: THREE.ColorRepresentation, x = 0, y = 0, turn = 0): void => { door.add(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))), { depth: .035, bevelEnabled: false, curveSegments: 1, steps: 1 }), color, { x: .82 + x, y: 1.12 + y, z, rz: turn }); };
  const bone: [number, number][] = [[-.55, -.045], [-.6, -.12], [-.69, -.1], [-.67, 0], [-.7, .09], [-.61, .12], [-.55, .05], [.55, .045], [.6, .12], [.69, .1], [.67, 0], [.7, -.09], [.61, -.12], [.55, -.05]];
  paint(bone, .055, chalk, 0, -.2, .5); paint(bone, .06, chalk, 0, -.2, -.55);
  paint([[-.16, -.3], [.17, -.3], [.19, -.12], [.33, -.02], [.37, .18], [.29, .37], [.12, .47], [-.1, .48], [-.28, .39], [-.37, .2], [-.34, -.01], [-.19, -.11]], .075, chalk);
  paint([[-.26, .03], [-.1, .0], [-.06, .13], [-.15, .22], [-.27, .17]], .085, black); paint([[.09, .01], [.24, .04], [.26, .16], [.15, .23], [.06, .13]], .085, black); paint([[-.05, -.09], [.06, -.09], [.01, .02]], .085, black);
  for (const x of [-.08, .01, .1]) paint([[-.014, -.3], [.014, -.3], [.014, -.17], [-.014, -.17]], .085, black, x);
  const leaf = door.build().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(-.98, -.02, D + .2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -.55, -.05)), new THREE.Vector3(1, 1, 1)));
  // The roof: sheets of tin, one over the other, mended with what there was.
  const tin = [ink('#66727f'), ink('#77838f'), ink('#5c6470'), ink('#7a6a62')], roof: THREE.BufferGeometry[] = [], slant = Math.atan2(RIDGE - H, W), long = Math.hypot(RIDGE - H, W) + .55;
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) {
    const z0 = -D - .45 + q * 1.32, wide = 1.45, lift = q % 2 * .05, out = long + [-.12, .1, -.02][(q + (s > 0 ? 1 : 0)) % 3], color = tin[(q * 2 + (s > 0 ? 1 : 0)) % 4], bow = dice.range(-.04, .05);
    const at = (u: number, v: number, under: number): V3 => { const z = z0 + u * wide, d = v * out, h = .055 * (Math.round(u * 12) % 2 ? 1 : -1) + lift + bow * Math.sin(v * Math.PI) - under - (v > .9 ? .05 * (q + 1) : 0); return [s * (Math.cos(slant) * d - .05 + Math.sin(slant) * h), RIDGE + .1 - Math.sin(slant) * d + Math.cos(slant) * h, z]; };
    const tone = (u: number, v: number, p: THREE.Vector3, c: THREE.Color): void => { const rust = noise3(p.x * 1.6 + q * 3, p.z * 1.6, 4); c.copy(color).multiplyScalar(Math.round(u * 12) % 2 ? 1.12 : .72).lerp(_d.set('#6d4b3c'), .7 * smooth((rust - .1) / .3) + .3 * smooth((v - .75) / .25)); };
    roof.push(sheet(2, 12, (u, v) => at(s > 0 ? u : 1 - u, v, 0), (u, v, p, c) => tone(s > 0 ? u : 1 - u, v, p, c)), sheet(1, 6, (u, v) => { const [x, y, z] = at(s > 0 ? 1 - u : u, v, .1); return [x, y, z]; }, (_u, _v, _p, c) => c.set('#2b2a33')));
  }
  kit.block(.34, .16, D * 2 + .95, .05, '#59636e', { y: RIDGE + .19, z: .0, rz: .1 }, .05);
  for (const [s, d, z, w, l, turn, color] of [[1, 1.15, .62, .85, .7, .2, '#8d7f63'], [-1, 1.35, -.35, 1.0, .75, -.25, '#7f8a96'], [-1, .8, .9, .3, 1.7, .5, INK.timberPale]] as const) {
    const g = new THREE.BoxGeometry(l, .07, w).rotateY(turn), x = s * Math.cos(slant) * d, y = RIDGE + .24 - Math.sin(slant) * d; kit.add(g, color, { x, y, z, rz: -s * slant }, .05);
    if (l < 1) for (const [a, b] of [[-.35, -.35], [.35, .35], [.35, -.35], [-.35, .35]] as const) kit.add(new THREE.OctahedronGeometry(.05), INK.ironPale, { x: x + a * l * Math.cos(slant), y: y + .045 - s * a * l * Math.sin(slant), z: z + b * w });
  }
  // A stovepipe, that has had a knock.
  kit.tube(.19, .19, 1.3, 9, '#3f4650', { x: 1.02, y: 3.75, z: -.7, rz: -.05 }, 0, true).tube(.24, .24, .12, 9, '#5f6873', { x: 1.05, y: 4.05, z: -.7, rz: -.05 }).tube(.18, .18, .62, 9, '#4a525d', { x: 1.2, y: 4.52, z: -.7, rz: -.38 }).tube(.03, .36, .24, 9, '#5f6873', { x: 1.34, y: 4.92, z: -.7, rz: -.38 }).tube(.36, .36, .09, 9, '#6d4b3c', { x: .99, y: 3.42, z: -.7, rz: -.5 });
  // Stones under its corners, and a step.
  for (const [x, z, r] of [[-W, D, .42], [W, D, .46], [W, -D, .4], [-W, -D, .44]] as const) kit.add(new THREE.IcosahedronGeometry(r, 0).scale(1.1, .7, 1), PAPER.rock, { x: x * 1.06, y: -.02, z: z * 1.08, ry: x + z }, .1);
  kit.block(1.7, .2, .55, .06, pale, { x: -.1, y: .06, z: D + .42, ry: .05, rz: .02 }, .05);
  // All of it leans, and sags in the middle.
  const g = join([kit.build(), leaf, ...roof]), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.max(0, y); p.setX(i, p.getX(i) + k * .11 - .25 + .012 * k * k); p.setZ(i, p.getZ(i) + k * .03); p.setY(i, y - k * .025 * (p.getX(i) > 0 ? p.getX(i) : 0) * .6); }
  g.scale(.93, .93, .93); g.computeBoundingBox(); g.computeBoundingSphere(); return { geometry: g };
}

export const GROVE_LANDMARKS: Record<string, GroveModelSpec> = {
  grovenightmare: { label: 'Old Nightmare', variants: 1, size: [20.6, 28, 17], build: nightmare, sway: .13 },
  grovebigone: { label: 'The Big One', variants: 1, size: [15.2, 11.8, 15], build: bigOne },
  groveshack: { label: 'Powder shed', variants: 1, size: [5.1, 5, 4.5], build: shack },
};
