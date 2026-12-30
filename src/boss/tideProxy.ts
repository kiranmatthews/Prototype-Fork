import * as THREE from 'three';
import { planRig, type JointSpec, type Limb, type RigPlan, type V3 } from './tideBones';

// KING TIDE'S GREY BODIES. A proxy is one skinned mesh lofted round a rig's bind pose: sleeves for trunks and limbs, blobs,
// boards, ropes and balls, each closed and each with its own colour in its points. How much of a point belongs to which
// bone is a matter of WHERE it is in the bind pose, so two pieces that meet move together, and nothing opens at a joint.
//
// Everything is written in the table's own metres; a rig built bigger gets a bigger proxy.

export type Weights = Readonly<Record<string, number>>;
/** One bone, a fixed share of several, or a share by place (`ring`: which ring of the loft the point is on). */
export type Weigh = string | Weights | ((p: THREE.Vector3, ring: number) => Weights);
export type Colour = THREE.ColorRepresentation | ((p: THREE.Vector3, out: THREE.Color) => void);
/** What closes a loft: nothing, a cap that is shaded round with the side, or a flat one with a hard edge. */
export type Cap = 'none' | 'round' | 'flat';

/** What a rig is: its table, and how its grey body is made. A skin takes the body's place, never the table's. */
export interface RigSpec {
  /** Names its file and its line in TIDE_SKINS. */
  readonly id: string;
  /** For people. */
  readonly name: string;
  readonly joints: readonly JointSpec[];
  readonly size?: number;
  proxy(build: SkinBuilder): void;
}
export const rigPlan = (spec: RigSpec): RigPlan => planRig(spec.joints, spec.size ?? 1);

/** One ring of a loft: its middle, its two radii along two directions square to each other, and how square its corners are (2 round, 3 and more a rounded box). */
export interface Ring { readonly c: THREE.Vector3; readonly x: THREE.Vector3; readonly z: THREE.Vector3; readonly rx: number; readonly rz: number; readonly k?: number }

/** 0 up to `a`, 1 from `b` on, easing between. */
export const ease = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** So much of one share and the rest of another. */
export function share(a: Weights, b: Weights, t: number): Weights {
  const out: Record<string, number> = {}; for (const n in a) out[n] = a[n] * (1 - t); for (const n in b) out[n] = (out[n] ?? 0) + b[n] * t; return out;
}
const v3 = (v: V3): THREE.Vector3 => new THREE.Vector3(v[0], v[1], v[2]);
/** Any direction square to this one, forward if it can be. */
function square(along: THREE.Vector3, front = new THREE.Vector3(0, 0, 1)): THREE.Vector3 {
  const z = front.clone().addScaledVector(along, -front.dot(along)); if (z.lengthSq() < 1e-4) z.set(1, 0, 0).addScaledVector(along, -along.x); return z.normalize();
}

/** The share of each bone of a chain by how far along it a point lies: each hands over to the next within `blend` metres of the joint between them. */
export function alongChain(plan: RigPlan, ids: readonly string[], blend: number): (p: THREE.Vector3) => Weights {
  const joints = ids.map(id => new THREE.Vector3().setFromMatrixPosition(need(plan, id))), last = plan.table[plan.index.get(ids[ids.length - 1])!]; joints.push(v3(last.tail).multiplyScalar(plan.size));
  const way = new Way(joints);
  return p => {
    const t = way.measure(p), out: Record<string, number> = {}; let left = 1;
    for (let i = ids.length - 1; i > 0; i--) { const w = ease(way.starts[i] - blend, way.starts[i] + blend, t) * left; out[ids[i]] = w; left -= w; }
    out[ids[0]] = left; return out;
  };
}
function need(plan: RigPlan, id: string): THREE.Matrix4 { const m = plan.bind.get(id); if (!m) throw new Error(`Proxy: the rig has no ${id}`); return m; }

/** A line through some points: how far along it a point is. It runs straight on past both ends. */
class Way {
  readonly starts: number[] = [0];
  private readonly runs: { from: THREE.Vector3; dir: THREE.Vector3; length: number }[] = [];
  constructor(points: readonly THREE.Vector3[]) {
    for (let i = 0; i + 1 < points.length; i++) { const dir = points[i + 1].clone().sub(points[i]), length = dir.length(); dir.divideScalar(length || 1); this.runs.push({ from: points[i], dir, length }); this.starts.push(this.starts[i] + length); }
  }
  get length(): number { return this.starts[this.starts.length - 1]; }
  measure(p: THREE.Vector3): number {
    let best = Infinity, at = 0;
    this.runs.forEach((r, i) => {
      let t = _v.copy(p).sub(r.from).dot(r.dir); if (i > 0) t = Math.max(0, t); if (i < this.runs.length - 1) t = Math.min(r.length, t);
      const d = _v.addScaledVector(r.dir, -t).lengthSq(); if (d < best - 1e-9) { best = d; at = this.starts[i] + t; }
    });
    return at;
  }
  at(t: number, out: THREE.Vector3): THREE.Vector3 { const i = this.run(t), r = this.runs[i]; return out.copy(r.from).addScaledVector(r.dir, t - this.starts[i]); }
  /** Which way it goes there; round a corner, within `blend` of it, between the two. */
  dir(t: number, blend: number, out: THREE.Vector3): THREE.Vector3 {
    const i = this.run(t); out.copy(this.runs[i].dir);
    for (let k = 1; k < this.runs.length; k++) if (Math.abs(t - this.starts[k]) < blend) out.copy(this.runs[k - 1].dir).lerp(this.runs[k].dir, ease(-blend, blend, t - this.starts[k])).normalize();
    return out;
  }
  private run(t: number): number { let i = 0; while (i < this.runs.length - 1 && t > this.starts[i + 1]) i++; return i; }
}

/** A value along something, from a list of [where, how much]: eased between them. */
const reading = (list: readonly (readonly [number, number])[], t: number): number => {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t <= list[i][0]) { const [a, x] = list[i - 1], [b, y] = list[i]; return x + (y - x) * ease(a, b, t); }
  return list[list.length - 1][1];
};

export interface LimbShape {
  /** Radius by how far down from the shoulder or hip it is (m); below 0 is inside the body. The hinge's own rings are put in between. */
  readonly r: readonly (readonly [number, number])[];
  /** What moves the end that is inside him. */
  readonly root: Weights;
  /** How far either side of the shoulder, the elbow and the wrist one bone hands over to the next (m). */
  readonly blend: readonly [number, number, number];
  readonly segs?: number;
  readonly k?: number;
}

export interface BoardShape {
  /** Where its foot is, and its axes: along it, and out of its face. */
  readonly at: V3; readonly along: V3; readonly face: V3;
  readonly length: number; readonly thick: number;
  /** Half its width by how far along it is (0..1). */
  readonly half: readonly (readonly [number, number])[];
  /** It bows out of its face by this much at its far end (m). */
  readonly bow?: number;
  /** Broken off at that end: how deep the teeth are (m), and which break it is. */
  readonly snapped?: number; readonly seed?: number;
  readonly steps?: number; readonly across?: number;
}

/** Puts a proxy together, a piece at a time. */
export class SkinBuilder {
  readonly plan: RigPlan;
  private readonly P: number[] = []; private readonly N: number[] = []; private readonly C: number[] = [];
  private readonly J: number[] = []; private readonly W: number[] = []; private readonly F: number[] = [];
  /** What it is made of, for the checks: each piece's name and its run of triangles. */
  readonly pieces: { readonly part: string; readonly from: number; to: number }[] = [];

  constructor(table: readonly JointSpec[], private readonly size = 1) { this.plan = planRig(table, 1); }

  get triangles(): number { return this.F.length / 3; }
  /** Where a joint is, and its axes, in the bind pose. */
  at(id: string): THREE.Vector3 { return new THREE.Vector3().setFromMatrixPosition(need(this.plan, id)); }
  frame(id: string): THREE.Matrix4 { return need(this.plan, id).clone(); }
  /** A share by how far along a chain of bones: see `alongChain`. */
  along(ids: readonly string[], blend: number): (p: THREE.Vector3) => Weights { return alongChain(this.plan, ids, blend); }

  // ---- pieces

  /** Rings joined in a row. Its faces are turned outward whichever way the rings are written. */
  loft(part: string, rings: readonly Ring[], segs: number, colour: Colour, weigh: Weigh, caps: Cap | readonly [Cap, Cap] = 'round'): this {
    const [first, last] = typeof caps === 'string' ? [caps, caps] : caps, start = this.open(part), n = rings.length;
    const out = _v.subVectors(rings[n - 1].c, rings[0].c).dot(_w.crossVectors(rings[0].x, rings[0].z)) < 0;
    const face = (a: number, b: number, c: number): void => { if (out) this.F.push(a, b, c); else this.F.push(a, c, b); };
    const ring = (i: number): number => {
      const r = rings[i], at = this.P.length / 3, e = 2 / (r.k ?? 2);
      for (let s = 0; s < segs; s++) {
        const a = s / segs * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
        this.point(_p.copy(r.c).addScaledVector(r.x, Math.sign(c) * Math.abs(c) ** e * r.rx).addScaledVector(r.z, Math.sign(d) * Math.abs(d) ** e * r.rz), colour, weigh, i);
      }
      return at;
    };
    const rows = rings.map((_r, i) => ring(i));
    for (let i = 0; i + 1 < n; i++) for (let s = 0; s < segs; s++) { const t = (s + 1) % segs, a = rows[i] + s, b = rows[i] + t, c = rows[i + 1] + s, d = rows[i + 1] + t; face(a, c, b); face(b, c, d); }
    for (const [cap, i] of [[first, 0], [last, n - 1]] as const) {
      if (cap === 'none') continue;
      const row = cap === 'flat' ? ring(i) : rows[i], mid = this.point(_p.copy(rings[i].c), colour, weigh, i);
      for (let s = 0; s < segs; s++) { const a = row + s, b = row + (s + 1) % segs; if (i) face(a, mid, b); else face(a, b, mid); }
    }
    return this.shut(start);
  }

  /** A sleeve that stands upright: [height, how far forward, half its width, half its depth], from the bottom up. */
  sleeve(part: string, rows: readonly (readonly [number, number, number, number])[], segs: number, colour: Colour, weigh: Weigh, k = 2.1): this {
    return this.loft(part, rows.map(([y, z, rx, rz]) => ({ c: new THREE.Vector3(0, y, z), x: _X, z: _Z, rx, rz, k })), segs, colour, weigh);
  }

  /** An arm or a leg in one sleeve, from inside the body to the wrist or ankle and as far past it as `r` goes. */
  limb(part: string, limb: Limb, shape: LimbShape, colour: Colour): this {
    const way = new Way([this.at(limb.upper), this.at(limb.lower), this.at(limb.end)]), a = way.starts[1], b = way.starts[2], [, hinge, wrist] = shape.blend, half = this.plan.index.has(limb.half);
    // Rings where the radius is given, and enough of them round the hinge for it to bend and not fold.
    const at = new Set(shape.r.map(([t]) => t)); for (const k of half ? [-1, -.5, 0, .5, 1] : [-.8, -.4, 0, .4, .8]) at.add(a + k * hinge); for (const k of [-.7, .7]) at.add(b + k * wrist);
    const end = shape.r[shape.r.length - 1][0], ts = [...at].filter(t => t <= end).sort((p, q) => p - q).filter((t, i, all) => i === 0 || t - all[i - 1] > hinge * .12);
    const rings = ts.map((t): Ring => { const c = way.at(t, new THREE.Vector3()), y = way.dir(t, hinge * .6, new THREE.Vector3()), z = square(y), r = reading(shape.r, t); return { c, x: new THREE.Vector3().crossVectors(z, y), z, rx: r, rz: r, k: shape.k }; });
    return this.loft(part, rings, shape.segs ?? 14, colour, this.limbShares(limb, shape.root, shape.blend));
  }

  /** The shares a limb's sleeve has, for whatever else is to go with it: a cuff, a band. */
  limbShares(limb: Limb, root: Weights, blend: readonly [number, number, number]): (p: THREE.Vector3) => Weights {
    const way = new Way([this.at(limb.upper), this.at(limb.lower), this.at(limb.end)]), a = way.starts[1], b = way.starts[2], [r, h, w] = blend, has = (n: string): boolean => this.plan.index.has(n);
    const half = has(limb.half), t0 = has(limb.twist[0]), t1 = has(limb.twist[1]);
    return p => {
      const t = way.measure(p), inside = 1 - ease(-r, r * .9, t), hand = ease(b - w, b + w * .7, t);
      const past = half ? ease(a - h, a - h * .1, t) : ease(a - h, a + h, t), over = half ? ease(a + h * .1, a + h, t) : past; // (into the hinge, and out of it)
      const soft0 = t0 ? .9 * (1 - ease(a - 1.6 * h, a - .7 * h, t)) : 0, soft1 = t1 ? .9 * ease(a + .7 * h, a + 1.6 * h, t) : 0, out: Record<string, number> = {};
      const upper = 1 - past, lower = over * (1 - hand);
      out[limb.upper] = upper * (1 - soft0); if (t0) out[limb.twist[0]] = upper * soft0;
      if (half) out[limb.half] = past * (1 - over);
      out[limb.lower] = lower * (1 - soft1); if (t1) out[limb.twist[1]] = lower * soft1;
      out[limb.end] = over * hand;
      return share(out, root, inside);
    };
  }

  /** Something round, or nearly: `k` over 2 squares it off. `turn` is about its own middle (radians, x then y then z). */
  blob(part: string, at: V3, r: number | V3, colour: Colour, weigh: Weigh, { k = 2, turn = [0, 0, 0] as V3, segs = 14, rows = 9 } = {}): this {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2])), x = _X.clone().applyQuaternion(q), y = _Y.clone().applyQuaternion(q), z = _Z.clone().applyQuaternion(q), e = 2 / k, rings: Ring[] = [];
    // (the first and last rings are all but points: the poles are shaded round)
    for (let i = 0; i <= rows; i++) { const a = -Math.PI / 2 + Math.PI * Math.min(1 - .012, Math.max(.012, i / rows)), c = Math.cos(a) ** e, s = Math.sign(a) * Math.abs(Math.sin(a)) ** e; rings.push({ c: v3(at).addScaledVector(y, s * ry), x, z, rx: rx * c, rz: rz * c, k }); }
    return this.loft(part, rings, segs, colour, weigh);
  }
  ball(part: string, at: V3, r: number, colour: Colour, weigh: Weigh, segs = 14, rows = 9): this { return this.blob(part, at, r, colour, weigh, { segs, rows }); }

  /** A rope, a pole, a tusk: along a curve through some points, thick as `r` says by how far along it is (0..1). `loop` closes it on itself. */
  tube(part: string, points: readonly V3[], r: number | readonly (readonly [number, number])[], colour: Colour, weigh: Weigh, { segs = 8, steps = 0, loop = false, caps = 'round' as Cap | readonly [Cap, Cap], flat = 1 } = {}): this {
    const straight = points.length === 2, curve = straight ? new THREE.LineCurve3(v3(points[0]), v3(points[1])) : new THREE.CatmullRomCurve3(points.map(v3), loop, 'centripetal');
    const n = steps || (straight ? (typeof r === 'number' ? 1 : r.length * 2) : points.length * 3), rings: Ring[] = [], y = curve.getTangentAt(0), z = square(y), z0 = z.clone(), y0 = y.clone(), q = new THREE.Quaternion();
    const wide = (t: number): number => typeof r === 'number' ? r : reading(r, t), frames: { c: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3; t: number }[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, to = curve.getTangentAt(t); z.applyQuaternion(q.setFromUnitVectors(y, to)); y.copy(to); frames.push({ c: curve.getPointAt(t), y: to, z: z.clone(), t }); }
    // A ring carried round a loop comes back turned: that much is let out along the way.
    const spare = loop ? Math.atan2(_v.crossVectors(z, z0).dot(y0), z.dot(z0)) : 0;
    for (const f of frames) { if (spare) f.z.applyAxisAngle(f.y, spare * f.t); const w = wide(f.t); rings.push({ c: f.c, x: new THREE.Vector3().crossVectors(f.z, f.y), z: f.z, rx: w, rz: w * flat }); }
    if (!loop) return this.loft(part, rings, segs, colour, weigh, caps);
    return this.hoop(part, rings.slice(0, -1), segs, colour, weigh);
  }
  /** Rings joined in a circle. */
  private hoop(part: string, rings: readonly Ring[], segs: number, colour: Colour, weigh: Weigh): this {
    const start = this.open(part), from = this.P.length / 3, n = rings.length;
    rings.forEach((r, i) => { for (let s = 0; s < segs; s++) { const a = s / segs * Math.PI * 2; this.point(_p.copy(r.c).addScaledVector(r.x, Math.cos(a) * r.rx).addScaledVector(r.z, Math.sin(a) * r.rz), colour, weigh, i); } });
    const out = _v.subVectors(rings[1].c, rings[0].c).dot(_w.crossVectors(rings[0].x, rings[0].z)) < 0;
    for (let i = 0; i < n; i++) for (let s = 0; s < segs; s++) {
      const j = (i + 1) % n, t = (s + 1) % segs, a = from + i * segs + s, b = from + i * segs + t, c = from + j * segs + s, d = from + j * segs + t;
      if (out) this.F.push(a, c, b, b, c, d); else this.F.push(a, b, c, b, d, c);
    }
    return this.shut(start);
  }

  /** A block with its edges cut: `size` whole, middle at `at`. Flat faces, hard edges. */
  slab(part: string, at: V3, size: V3, colour: Colour, weigh: Weigh, { cut = .02, turn = [0, 0, 0] as V3 } = {}): this {
    const [x, y, z] = size.map(v => v / 2), c = Math.min(cut, x * .9, y * .9, z * .9), start = this.open(part), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2])), o = v3(at);
    const face = (...corners: V3[]): void => {
      const [a, b, d] = corners.map(v3), wound = b.clone().sub(a).cross(d.clone().sub(a)).dot(a) > 0 ? corners : corners.slice().reverse();
      this.polygon(wound.map(p => v3(p).applyQuaternion(q).add(o)), colour, weigh);
    };
    for (const s of [1, -1]) {
      face([s * x, -y + c, -z + c], [s * x, y - c, -z + c], [s * x, y - c, z - c], [s * x, -y + c, z - c]);
      face([-x + c, s * y, -z + c], [x - c, s * y, -z + c], [x - c, s * y, z - c], [-x + c, s * y, z - c]);
      face([-x + c, -y + c, s * z], [x - c, -y + c, s * z], [x - c, y - c, s * z], [-x + c, y - c, s * z]);
      for (const t of [1, -1]) {
        face([s * x, t * (y - c), -z + c], [s * (x - c), t * y, -z + c], [s * (x - c), t * y, z - c], [s * x, t * (y - c), z - c]);
        face([s * x, -y + c, t * (z - c)], [s * (x - c), -y + c, t * z], [s * (x - c), y - c, t * z], [s * x, y - c, t * (z - c)]);
        face([-x + c, s * y, t * (z - c)], [-x + c, s * (y - c), t * z], [x - c, s * (y - c), t * z], [x - c, s * y, t * (z - c)]);
        for (const u of [1, -1]) face([s * x, t * (y - c), u * (z - c)], [s * (x - c), t * y, u * (z - c)], [s * (x - c), t * (y - c), u * z]);
      }
    }
    return this.shut(start);
  }

  /** A board, a paddle's blade, a fin: flat, any outline, and as often divided along its length as it has to bend. */
  plank(part: string, shape: BoardShape, colour: Colour, weigh: Weigh): this {
    const { length, thick, half, bow = 0, snapped = 0, seed = 1, steps = 8, across = snapped ? 6 : 2 } = shape, start = this.open(part);
    const y = v3(shape.along).normalize(), z = square(y, v3(shape.face)), x = new THREE.Vector3().crossVectors(y, z), o = v3(shape.at), teeth = breakLine(across, snapped, seed), worn = Math.min(length, snapped * 3);
    const at = (i: number, j: number, s: number): THREE.Vector3 => {
      const t = i / steps, u = j / across, w = reading(half, t), e = Math.max(.35, Math.min(1, w / (thick * 1.2)));
      const up = t * length - (snapped ? teeth[j] * Math.max(0, 1 - (1 - t) * length / worn) : 0); // (the break is let in over the last of it, so that no two rows cross)
      return new THREE.Vector3().copy(o).addScaledVector(y, up).addScaledVector(x, (u * 2 - 1) * w).addScaledVector(z, s * thick / 2 * e + bow * (up / length) ** 2);
    };
    // Its two faces, its two edges, its foot and its end: each has points of its own, so that every edge is a hard one.
    const sheet = (n: number, m: number, p: (i: number, j: number) => THREE.Vector3, ring: (i: number) => number): void => {
      const from = this.P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) this.point(p(i, j), colour, weigh, ring(i));
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = from + i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; this.F.push(a, b, d, a, d, c); }
    };
    sheet(steps, across, (i, j) => at(i, j, 1), i => i); sheet(steps, across, (i, j) => at(i, across - j, -1), i => i);
    sheet(steps, 1, (i, j) => at(i, across, j ? -1 : 1), i => i); sheet(steps, 1, (i, j) => at(i, 0, j ? 1 : -1), i => i);
    sheet(1, across, (i, j) => at(0, j, i ? 1 : -1), () => 0); sheet(1, across, (i, j) => at(steps, j, i ? -1 : 1), () => steps);
    return this.shut(start);
  }

  /** Any solid of three's, where `matrix` puts it. (It is used up.) */
  solid(part: string, geometry: THREE.BufferGeometry, colour: Colour, weigh: Weigh, matrix?: THREE.Matrix4): this {
    if (matrix) geometry.applyMatrix4(matrix);
    const start = this.open(part), from = this.P.length / 3, p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), flip = !!matrix && matrix.determinant() < 0;
    // (a point that only empty faces meet at, as in the middle of a disc, looks nowhere: any way will do, but it has to be one)
    for (let i = 0; i < p.count; i++) { this.point(_p.fromBufferAttribute(p, i), colour, weigh, 0); const x = n.getX(i), y = n.getY(i), z = n.getZ(i); if (x * x + y * y + z * z > .25) this.N.push(x, y, z); else this.N.push(0, 1, 0); }
    const ix = geometry.index, count = ix ? ix.count : p.count, at = (i: number): number => from + (ix ? ix.getX(i) : i);
    for (let i = 0; i < count; i += 3) if (flip) this.F.push(at(i), at(i + 2), at(i + 1)); else this.F.push(at(i), at(i + 1), at(i + 2));
    geometry.dispose(); this.pieces[start].to = this.F.length; return this;
  }

  // ---- out

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), P = new Float32Array(this.P); if (this.size !== 1) for (let i = 0; i < P.length; i++) P[i] *= this.size;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.W, 4)); g.setIndex(this.F);
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }

  // ---- points

  private open(part: string): number { this.pieces.push({ part, from: this.F.length, to: this.F.length }); return this.pieces.length - 1; }
  /** A piece is whole: shade it round, over its own points only. */
  private shut(piece: number): this {
    const { P, N, F } = this, own = this.pieces[piece]; own.to = F.length; while (N.length < P.length) N.push(0);
    const first = F.slice(own.from).reduce((a, i) => Math.min(a, i), P.length / 3);
    for (let i = own.from; i < own.to; i += 3) {
      _a.fromArray(P, F[i] * 3); _b.fromArray(P, F[i + 1] * 3).sub(_a); _c.fromArray(P, F[i + 2] * 3).sub(_a); _b.cross(_c);
      for (let k = 0; k < 3; k++) { const at = F[i + k] * 3; N[at] += _b.x; N[at + 1] += _b.y; N[at + 2] += _b.z; }
    }
    for (let at = first * 3; at < N.length; at += 3) { const l = Math.hypot(N[at], N[at + 1], N[at + 2]) || 1; N[at] /= l; N[at + 1] /= l; N[at + 2] /= l; }
    return this;
  }
  private polygon(points: readonly THREE.Vector3[], colour: Colour, weigh: Weigh): void {
    const from = this.P.length / 3; for (const p of points) this.point(p, colour, weigh, 0); for (let i = 1; i + 1 < points.length; i++) this.F.push(from, from + i, from + i + 1);
  }
  /** One point: its colour, and the four bones that have the most of it. */
  private point(p: THREE.Vector3, colour: Colour, weigh: Weigh, ring: number): number {
    if (typeof colour === 'function') colour(p, _colour); else _colour.set(colour);
    const w = typeof weigh === 'string' ? null : typeof weigh === 'function' ? weigh(_p2.copy(p), ring) : weigh;
    this.P.push(p.x, p.y, p.z); this.C.push(_colour.r, _colour.g, _colour.b);
    const most = (w ? Object.entries(w) : [[weigh as string, 1] as [string, number]]).filter(([, k]) => k > .004).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = most.reduce((s, [, k]) => s + k, 0);
    if (!most.length) throw new Error(`Proxy: a point at ${p.toArray().map(v => v.toFixed(2))} belongs to nothing`);
    for (let i = 0; i < 4; i++) {
      const id = most[i]?.[0], j = id === undefined ? 0 : this.plan.index.get(id); if (j === undefined) throw new Error(`Proxy: the rig has no ${id}`);
      if (id !== undefined && this.plan.table[j].kind === 'socket') throw new Error(`Proxy: ${id} is a socket and carries nothing`);
      this.J.push(j); this.W.push(id === undefined ? 0 : most[i][1] / sum);
    }
    return this.P.length / 3 - 1;
  }
}

/** Where a board broke: how much is missing across it. The same break for the same seed. */
function breakLine(across: number, deep: number, seed: number): number[] {
  let n = Math.imul(seed | 0, 0x9e3779b1) | 1; const dice = (): number => { n ^= n << 13; n ^= n >>> 17; n ^= n << 5; return (n >>> 0) / 4294967296; };
  return Array.from({ length: across + 1 }, (_, i) => deep ? deep * (i % 2 ? .55 + .45 * dice() : .45 * dice()) : 0);
}

const _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _p = new THREE.Vector3(), _p2 = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _colour = new THREE.Color();

// ---- the paint

/** Nobody is behind it who has to be seen. */
const OPAQUE = new THREE.Vector4(0, 0, 0, 0);
/** Lights a whole body up for a moment: rgb, and how much of it (w), in any material. And lets somebody be seen who is behind it: where he is, and how much of it goes before him (w): a hole as
 * wide as he is, with a net for an edge. Numbers, not a new program: every material this has been done to shares the one its kind has. */
export function tidePaint<M extends THREE.Material>(material: M, flash: THREE.Vector4, veil = OPAQUE): M {
  material.onBeforeCompile = shader => {
    shader.uniforms.tideFlash = { value: flash }; shader.uniforms.tideVeil = { value: veil };
    shader.vertexShader = `varying vec3 tideHere;\n${shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ntideHere = mvPosition.xyz;')}`;
    shader.fragmentShader = `uniform vec4 tideFlash, tideVeil; varying vec3 tideHere;
      float tideNet(vec2 p) { vec2 q = mod(p, 2.); return q.x * .5 + q.y * .75 - q.x * q.y; }
      ${shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (tideVeil.w > 0.) {
        vec3 him = (viewMatrix * vec4(tideVeil.xyz, 1.)).xyz; vec2 off = (tideHere.xy * him.z / tideHere.z - him.xy) * vec2(1., .74), dot_ = floor(gl_FragCoord.xy);
        if (tideHere.z > him.z + .7 && tideVeil.w * (1. - smoothstep(1., 1.5, length(off))) > tideNet(dot_) + .25 * tideNet(floor(dot_ / 2.)) + .03) discard;
      }`).replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, tideFlash.rgb, tideFlash.w);\n#include <opaque_fragment>')}`;
  };
  material.customProgramCacheKey = () => 'tide-flash';
  return material;
}

/** What the grey bodies are painted with: the colour in the points, lit, shadowed and hazed as the level's own plain solids are. */
export const tideGrey = (flash = new THREE.Vector4(1, 1, 1, 0), veil?: THREE.Vector4): THREE.MeshLambertMaterial => tidePaint(new THREE.MeshLambertMaterial({ vertexColors: true }), flash, veil);
