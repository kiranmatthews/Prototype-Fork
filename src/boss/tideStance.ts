import * as THREE from 'three';
import { type Limb } from './tideBones';
import { rigPlan, type RigSpec } from './tideProxy';
import { shellOf, type Place, type Shell, type Surface } from './tideSurface';

// HOW A MODEL STANDS. What comes out of a generator is nearly in the pose of its reference picture and never quite: an arm
// ten degrees lower, a leg a hand's breadth longer. The joints of a rig do not move for it, so before it can be given any
// weights it is found out how the model is held; and tideFit.ts then bends the model, not the rig, till both are the same.
//
// It is our own grey body that is moved about here till it lies in the model's skin: each arm and leg by where it grows out of him, which way its
// two halves point, how long they are, and how its hand or foot is turned; the head by its place, its turn and its size; and all of it together.

/** An arm or a leg, as one would say it. */
export const limbName = (l: Limb): string => `${l.upper.endsWith('_l') ? 'left' : 'right'} ${l.fold > 0 ? 'leg' : 'arm'}`;

/** What a grey body may do to fit into a model: joints that go as one, and by which numbers. */
interface Block {
  readonly kind: 'limb' | 'head'; readonly name: string; readonly limb?: Limb;
  /** Its first number, and how many it has. */ readonly from: number; readonly count: number;
  /** Its first part (a limb has three). */ readonly part: number;
  /** Where it begins, where it folds and where it ends, bound; which way its halves go, how long they are, and what is square to each of them. */
  readonly at: THREE.Vector3; readonly mid: THREE.Vector3; readonly end: THREE.Vector3;
  readonly up: THREE.Vector3; readonly low: THREE.Vector3; readonly long: readonly [number, number]; readonly round: readonly THREE.Vector3[];
}

/** The numbers of all of it, before those of the blocks: moved (3), turned (3), how much bigger (1), and how much more so across and through (2). */
const WHOLE = 9, LIMB = 13, HEAD = 7;
/** How far each of a block's numbers goes before it takes some persuading: metres are in shares of the body's size, the rest are radians and logarithms. */
const EASY_LIMB = [.012, .012, .012, .45, .45, .1, .35, .35, .1, .3, .3, .3, .05], EASY_HEAD = [.012, .012, .012, .2, .2, .2, .06];

/** A place on the grey body, whose it is, and how much. */
interface Mark { readonly p: THREE.Vector3; readonly n: THREE.Vector3; readonly part: readonly number[]; readonly share: readonly number[] }

/** What was found of one of them, for people: how far from ours it was held (degrees), how much longer it is, and how well it lies now (m). */
export interface Held { readonly name: string; readonly off: number; readonly longer: number; readonly left: number }

export class Stance {
  /** All the numbers there are; at nothing it stands as it is bound. */
  readonly x: Float64Array;
  readonly blocks: readonly Block[]; readonly parts: number;
  private readonly shell: Shell;
  /** Each joint's parts, and how much of it goes with each. */
  private readonly goes: readonly (readonly (readonly [number, number])[])[];
  private readonly marks: Mark[] = []; private readonly of: Mark[][] = [];
  private readonly now: THREE.Matrix4[]; private readonly then: THREE.Matrix4[];

  /** `uneven`: it may be stretched more one way than another, as a log or a pole may and a body may not. */
  constructor(spec: RigSpec, private readonly uneven: boolean, places = 1500) {
    this.shell = shellOf(spec);
    const { table, limbs, index, below, bind, parent } = rigPlan(spec), at = (id: string): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(bind.get(id)!), blocks: Block[] = [],
      goes: [number, number][][] = table.map(() => []);
    let from = WHOLE, part = 1;
    const square = (v: THREE.Vector3): THREE.Vector3[] => {
      const a = new THREE.Vector3(0, 0, 1).addScaledVector(v, -v.z); if (a.lengthSq() < .01) a.set(1, 0, 0).addScaledVector(v, -v.x); a.normalize(); return [a, new THREE.Vector3().crossVectors(v, a)];
    };
    for (const limb of limbs) {
      const a = at(limb.upper), b = at(limb.lower), c = at(limb.end), up = b.clone().sub(a), low = c.clone().sub(b), long = [up.length(), low.length()] as const; up.normalize(); low.normalize();
      blocks.push({ kind: 'limb', name: limbName(limb), limb, from, count: LIMB, part, at: a, mid: b, end: c, up, low, long, round: [...square(up), ...square(low)] });
      const all = (id: string, ...to: [number, number][]): void => { const i = index.get(id); if (i !== undefined) goes[i] = to; };
      for (const id of [limb.upper, limb.twist[0]]) all(id, [part, 1]); for (const id of [limb.lower, limb.twist[1]]) all(id, [part + 1, 1]); all(limb.half, [part, .5], [part + 1, .5]); if (limb.ends) { all(limb.ends[0], [0, .5], [part, .5]); all(limb.ends[1], [part + 1, .5], [part + 2, .5]); }
      const end = index.get(limb.end)!; for (const i of [end, ...below[end]]) goes[i] = [[part + 2, 1]]; from += LIMB; part += 3;
    }
    const head = index.get('head'); if (head !== undefined && limbs.length) {
      const p = at('head'); blocks.push({ kind: 'head', name: 'head', from, count: HEAD, part, at: p, mid: p, end: p, up: new THREE.Vector3(0, 1, 0), low: new THREE.Vector3(0, 1, 0), long: [1, 1], round: [] });
      for (const i of [head, ...below[head]]) goes[i] = [[part, 1]]; const neck = parent[head]; if (/^neck/.test(table[neck].id)) goes[neck] = [[0, .5], [part, .5]]; from += HEAD; part++;
    }
    this.blocks = blocks; this.goes = goes.map(g => g.length ? g : [[0, 1]]); this.parts = part; this.x = new Float64Array(from); this.now = Array.from({ length: part }, () => new THREE.Matrix4());
    this.then = Array.from({ length: part }, () => new THREE.Matrix4());
    // (a hand is small, and says more of how an arm is held than all the rest of it: each block has its own share of the places looked at)
    const { surface, J, W } = this.shell, all = surface.spread(places * 3), every = all.map(place => this.mark(place, surface, J, W)),
      block = (m: Mark): number => blocks.findIndex(b => m.part.some((p, i) => p >= b.part && p < b.part + (b.kind === 'limb' ? 3 : 1) && m.share[i] > .5));
    const groups = new Map<number, Mark[]>(); for (const m of every) { const b = block(m); (groups.get(b) ?? groups.set(b, []).get(b)!).push(m); }
    for (const list of groups.values()) { const want = Math.round(places / groups.size), step = Math.max(1, list.length / want); for (let i = 0; i < list.length; i += step) this.marks.push(list[Math.floor(i)]); }
    this.of = blocks.map(b => this.marks.filter(m => m.part.some(p => p >= b.part && p < b.part + (b.kind === 'limb' ? 3 : 1))));
  }

  private mark(place: Place, surface: Surface, J: Uint16Array, W: Float32Array): Mark {
    const { F } = surface, n = surface.facing(place, new THREE.Vector3()).normalize(), sum = new Map<number, number>(), shares = [place.a, place.b, place.c];
    for (let k = 0; k < 3; k++) {
      const v = F[place.face * 3 + k];
      for (let i = 0; i < 4; i++) { const w = W[v * 4 + i] * shares[k]; if (w > 0) for (const [part, share] of this.goes[J[v * 4 + i]]) sum.set(part, (sum.get(part) ?? 0) + w * share); }
    }
    return { p: place.at.clone(), n, part: [...sum.keys()], share: [...sum.values()] };
  }

  // ---- from the numbers to where everything is

  /** Where each part goes, from where it is bound. */
  private pose(x: Float64Array, out: THREE.Matrix4[], only?: Block): void {
    const size = this.shell.size; if (!only) out[0].identity();
    for (const b of only ? [only] : this.blocks) {
      const o = b.from, at = _a.copy(b.at).add(_b.set(x[o], x[o + 1], x[o + 2]).multiplyScalar(size));
      if (b.kind === 'head') { const k = Math.exp(x[o + 6]); about(out[b.part], b.at, turn(_q, x[o + 3], x[o + 4], x[o + 5]), k, at); continue; }
      const [r0, r1, r2, r3] = b.round, up = _q.setFromUnitVectors(b.up, _c.copy(b.up).addScaledVector(r0, Math.tan(clamp(x[o + 3]))).addScaledVector(r1, Math.tan(clamp(x[o + 4]))).normalize()),
        k1 = Math.exp(x[o + 5]), k2 = Math.exp(x[o + 8]);
      along(out[b.part], b.at, up, b.up, k1, at); const mid = _d.copy(b.up).multiplyScalar(b.long[0] * k1).applyQuaternion(up).add(at);
      const low = _r.setFromUnitVectors(b.low, _c.copy(b.low).addScaledVector(r2, Math.tan(clamp(x[o + 6]))).addScaledVector(r3, Math.tan(clamp(x[o + 7]))).normalize()).premultiply(up); along(out[b.part + 1], b.mid, low, b.low, k2, mid);
      const end = _e.copy(b.low).multiplyScalar(b.long[1] * k2).applyQuaternion(low).add(mid); about(out[b.part + 2], b.end, turn(_s, x[o + 9], x[o + 10], x[o + 11]).premultiply(low), Math.exp(x[o + 12]), end);
    }
  }
  /** All of it together, on top of that. */
  private whole(x: Float64Array, out: THREE.Matrix4): THREE.Matrix4 {
    const s = this.shell.size, k = Math.exp(x[6]); return out.compose(_a.set(x[0], x[1], x[2]).multiplyScalar(s), turn(_q, x[3], x[4], x[5]), _b.set(k * Math.exp(x[7]), k, k * Math.exp(x[8])));
  }

  /** Where each joint takes what hangs on it, from the bind pose to the model's: its parts mixed by how much of it goes with each. */
  moves(): THREE.Matrix4[] {
    this.pose(this.x, this.now);
    return this.goes.map(list => {
      if (list.length === 1) return this.now[list[0][0]].clone(); const m = new THREE.Matrix4(), e = m.elements; e.fill(0);
      for (const [part, share] of list) this.now[part].elements.forEach((v, i) => { e[i] += v * share; }); return m;
    });
  }
  /** And all of it together. */
  placed(): THREE.Matrix4 { return this.whole(this.x, new THREE.Matrix4()); }
  /** That has been seen to: it lies where it should. */
  settled(): void { this.x.fill(0, 0, WHOLE); }

  // ---- looking for it

  /** How badly the grey body lies in the model as it is held now: 0 all of it on its skin .. 1 none of it within `reach` (m). `of`: that block alone. */
  private misses(x: Float64Array, model: Surface, reach: number, of: readonly Mark[], block?: Block): number {
    this.pose(x, this.now, block); const g = this.whole(x, _m); let sum = 0;
    for (const m of of) { this.move(m, this.now, g, _p, _n); const hit = model.near(_p.x, _p.y, _p.z, _n.x, _n.y, _n.z, reach, .3); sum += hit ? (hit.d / reach) ** 2 : 1; }
    return sum / Math.max(1, of.length);
  }
  private move(m: Mark, parts: readonly THREE.Matrix4[], g: THREE.Matrix4, p: THREE.Vector3, n: THREE.Vector3): void {
    p.set(0, 0, 0); n.set(0, 0, 0);
    for (let i = 0; i < m.part.length; i++) {
      const e = parts[m.part[i]].elements, w = m.share[i], { x, y, z } = m.p, a = m.n.x, b = m.n.y, c = m.n.z; p.x += w * (e[0] * x + e[4] * y + e[8] * z + e[12]);
      p.y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); p.z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); n.x += w * (e[0] * a + e[4] * b + e[8] * c); n.y += w * (e[1] * a + e[5] * b + e[9] * c);
      n.z += w * (e[2] * a + e[6] * b + e[10] * c);
    }
    p.applyMatrix4(g); n.transformDirection(g);
  }

  /** Each arm and leg in turn, held every way it might be: the nearest guess to begin from. Without it, one that is held far off is never found. */
  guess(model: Surface, reach: number): void {
    const { x } = this;
    this.blocks.forEach((b, i) => {
      if (b.kind !== 'limb') return; const marks = this.of[i].filter((_, k) => k % 2 === 0), far = b.limb!.fold > 0 ? 3 : 5;
      for (const [at, step] of [[b.from + 3, .14], [b.from + 6, .15]] as const) {
        let best = Infinity, u = 0, v = 0;
        for (let p = -far; p <= far; p++) for (let q = -far; q <= far; q++) {
          x[at] = p * step; x[at + 1] = q * step; const miss = this.misses(x, model, reach, marks, b) + .0016 * (p * p + q * q); if (miss < best) { best = miss; u = p * step; v = q * step; }
        }
        x[at] = u; x[at + 1] = v;
      }
    });
  }

  /** Nearer and nearer: `steps` times over, each place on the grey body is drawn to the nearest of the model's skin that looks its way. `fixed`: all of it together stays where it is. */
  settle(model: Surface, reach: number, steps: number, fixed = false): void {
    const { x, marks, blocks } = this, size = this.shell.size, n = x.length, A = new Float64Array(n * n), B = new Float64Array(n), g = new THREE.Matrix4(), h = new THREE.Matrix4(),
      J = Array.from({ length: n }, () => new Float64Array(marks.length * 3)), Q = new Float64Array(marks.length * 7), own = 14, tight = reach * .35;
    for (let step = 0; step < steps; step++) {
      A.fill(0); B.fill(0); this.pose(x, this.now); this.whole(x, g);
      marks.forEach((m, i) => {
        this.move(m, this.now, g, _p, _n); const hit = model.near(_p.x, _p.y, _p.z, _n.x, _n.y, _n.z, reach, .3), o = i * 7; Q[o + 6] = 0; if (!hit) return;
        // Square to the skin it is drawn hard, along it hardly at all; and what is far off does not count for much.
        model.facing(hit, _w).normalize().add(_n).normalize(); Q[o] = _p.x - hit.at.x; Q[o + 1] = _p.y - hit.at.y; Q[o + 2] = _p.z - hit.at.z; Q[o + 3] = _w.x; Q[o + 4] = _w.y; Q[o + 5] = _w.z;
        Q[o + 6] = 1 / (1 + (hit.d / tight) ** 2) ** 2;
      });
      // What each number does to each place, tried out.
      const tries = (from: number, count: number, move: (y: Float64Array) => void, list: readonly number[]): void => {
        for (let k = from; k < from + count; k++) {
          const was = x[k], by = 1e-4; x[k] = was + by; move(x); x[k] = was; const row = J[k];
          for (const i of list) {
            this.move(marks[i], this.then, h, _p, _n); row[i * 3] = _p.x; row[i * 3 + 1] = _p.y; row[i * 3 + 2] = _p.z; this.move(marks[i], this.now, g, _p, _n); row[i * 3] = (row[i * 3] - _p.x) / by;
            row[i * 3 + 1] = (row[i * 3 + 1] - _p.y) / by; row[i * 3 + 2] = (row[i * 3 + 2] - _p.z) / by;
          }
        }
      };
      const each = marks.map((_, i) => i), where = new Map(marks.map((m, i) => [m, i])); this.now.forEach((m, i) => this.then[i].copy(m)); tries(0, fixed ? 0 : WHOLE, y => { this.whole(y, h); }, each); h.copy(g);
      blocks.forEach((b, i) => { tries(b.from, b.count, y => { this.pose(y, this.then, b); }, this.of[i].map(m => where.get(m)!)); this.pose(x, this.then, b); });
      const has: number[][] = marks.map(() => fixed ? [] : Array.from({ length: WHOLE }, (_, k) => k)); blocks.forEach((b, i) => { for (const m of this.of[i]) for (let k = 0; k < b.count; k++) has[where.get(m)!].push(b.from + k); });
      const scale = 1 / (size * .012) ** 2, slide = .06;
      marks.forEach((_, i) => {
        const w = Q[i * 7 + 6] * scale; if (!w) return; const o = i * 7, list = has[i], off = Q[o] * Q[o + 3] + Q[o + 1] * Q[o + 4] + Q[o + 2] * Q[o + 5];
        for (const a of list) {
          const ax = J[a][i * 3], ay = J[a][i * 3 + 1], az = J[a][i * 3 + 2], an = ax * Q[o + 3] + ay * Q[o + 4] + az * Q[o + 5]; B[a] -= w * (an * off + slide * (ax * Q[o] + ay * Q[o + 1] + az * Q[o + 2]));
          for (const b of list) if (b <= a) { const bx = J[b][i * 3], by = J[b][i * 3 + 1], bz = J[b][i * 3 + 2]; A[a * n + b] += w * (an * (bx * Q[o + 3] + by * Q[o + 4] + bz * Q[o + 5]) + slide * (ax * bx + ay * by + az * bz)); }
        }
      });
      // Nothing goes further from where it is bound than there is a reason for.
      const holds = (k: number, easy: number): void => { const w = own / (easy * easy); A[k * n + k] += w; B[k] -= w * x[k]; };
      for (let k = 0; k < WHOLE; k++) if (fixed) { A[k * n + k] += 1; B[k] = 0; } else holds(k, k < 7 ? 9 : this.uneven ? .3 : 1e-4);
      blocks.forEach(b => { for (let k = 0; k < b.count; k++) holds(b.from + k, (b.kind === 'limb' ? EASY_LIMB : EASY_HEAD)[k]); });
      const by = solve(A, B, n); let most = 0; for (let k = 0; k < n; k++) { const go = THREE.MathUtils.clamp(by[k], -.3, .3); x[k] += go; most = Math.max(most, Math.abs(go)); } if (most < 1e-4) break;
    }
  }

  /** What was found, block by block. */
  told(model: Surface, reach: number): Held[] {
    return this.blocks.map((b, i) => {
      const { x } = this, o = b.from, left = Math.sqrt(this.misses(x, model, reach, this.of[i])) * reach, deg = 180 / Math.PI;
      return b.kind === 'head' ? { name: b.name, off: Math.hypot(x[o + 3], x[o + 4], x[o + 5]) * deg, longer: Math.exp(x[o + 6]) - 1, left }
        : { name: b.name, off: Math.hypot(x[o + 3], x[o + 4]) * deg, longer: (Math.exp(x[o + 5]) * b.long[0] + Math.exp(x[o + 8]) * b.long[1]) / (b.long[0] + b.long[1]) - 1, left };
    });
  }
  /** How badly all of it lies there still. */
  miss(model: Surface, reach: number): number { return this.misses(this.x, model, reach, this.marks); }
}

const clamp = (a: number): number => Math.max(-1.3, Math.min(1.3, a));
const turn = (out: THREE.Quaternion, x: number, y: number, z: number): THREE.Quaternion => { const a = Math.hypot(x, y, z); return a < 1e-9 ? out.identity() : out.setFromAxisAngle(_t.set(x / a, y / a, z / a), a); };
/** Turned and made bigger about a point, which goes to another. */
function about(out: THREE.Matrix4, from: THREE.Vector3, q: THREE.Quaternion, k: number, to: THREE.Vector3): void {
  out.makeRotationFromQuaternion(q); const e = out.elements; for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[i] *= k; shift(out, from, to);
}
/** Turned about it, and drawn out along a line through it. */
function along(out: THREE.Matrix4, from: THREE.Vector3, q: THREE.Quaternion, line: THREE.Vector3, k: number, to: THREE.Vector3): void {
  const { x, y, z } = line, j = k - 1;
  out.makeRotationFromQuaternion(q).multiply(_k.set(1 + j * x * x, j * x * y, j * x * z, 0, j * x * y, 1 + j * y * y, j * y * z, 0, j * x * z, j * y * z, 1 + j * z * z, 0, 0, 0, 0, 1)); shift(out, from, to);
}
function shift(m: THREE.Matrix4, from: THREE.Vector3, to: THREE.Vector3): void {
  const e = m.elements; e[12] = to.x - (e[0] * from.x + e[4] * from.y + e[8] * from.z); e[13] = to.y - (e[1] * from.x + e[5] * from.y + e[9] * from.z);
  e[14] = to.z - (e[2] * from.x + e[6] * from.y + e[10] * from.z);
}

/** A x = B, by Cholesky; only the lower half of A is looked at. */
function solve(A: Float64Array, B: Float64Array, n: number): Float64Array {
  for (let i = 0; i < n; i++) {
    A[i * n + i] *= 1.0005;
    for (let j = 0; j <= i; j++) { let s = A[i * n + j]; for (let k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k]; A[i * n + j] = i === j ? Math.sqrt(Math.max(1e-12, s)) : s / A[j * n + j]; }
  }
  const y = new Float64Array(n); for (let i = 0; i < n; i++) { let s = B[i]; for (let k = 0; k < i; k++) s -= A[i * n + k] * y[k]; y[i] = s / A[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= A[k * n + i] * y[k]; y[i] = s / A[i * n + i]; } return y;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3();
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = new THREE.Quaternion(), _m = new THREE.Matrix4(), _k = new THREE.Matrix4();
