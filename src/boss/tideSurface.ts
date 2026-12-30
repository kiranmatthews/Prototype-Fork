import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { greyBody } from './tideSkin';
import { rigPlan, type RigSpec } from './tideProxy';
import { handoff } from './tideRigNotes';

// A SURFACE TO MEASURE AGAINST, for bringing a model without bones on to a rig (tideFit.ts). What is asked of it is always
// the same: the nearest place on it that faces the same way. Without that condition the inside of an arm would find the
// belly it hangs beside, for that is nearer than the arm of a slimmer body; with it the belly looks the other way, and is no answer.
//
// None of this is in the game: only the review page and the tests use it.

/** The nearest place on a surface: on which triangle, how far off, and the share its three corners have in it. */
export interface Place { face: number; d: number; a: number; b: number; c: number; readonly at: THREE.Vector3 }

export class Surface {
  private readonly tree: MeshBVH; private readonly geometry = new THREE.BufferGeometry();
  private readonly hit: Place = { face: -1, d: 0, a: 1, b: 0, c: 0, at: new THREE.Vector3() };

  /** Three numbers to a point, for where it is and for which way it looks; three points to a triangle. All of it is kept, none of it is written to. */
  constructor(readonly P: Float32Array, readonly N: Float32Array, readonly F: Uint32Array) {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.geometry.setIndex(new THREE.BufferAttribute(F, 1));
    // (`indirect`: the triangles stay in the order they came in, for what is known of each goes by its number)
    this.tree = new MeshBVH(this.geometry, { indirect: true, verbose: false });
  }

  /** The nearest place no further than `most` whose face looks at least so much (`same`, a cosine) the way (nx, ny, nz) does; of two as near, the one that does so more. The answer is good until the next question. */
  near(x: number, y: number, z: number, nx: number, ny: number, nz: number, most: number, same: number): Place | null {
    const { P, N, F, hit, tree } = this; let best = most * most; hit.face = -1;
    const gap = (box: THREE.Box3): number => { const { min, max } = box, dx = Math.max(min.x - x, 0, x - max.x), dy = Math.max(min.y - y, 0, y - max.y), dz = Math.max(min.z - z, 0, z - max.z); return dx * dx + dy * dy + dz * dz; };
    tree.shapecast({
      boundsTraverseOrder: gap, intersectsBounds: (_box, _leaf, score) => score! < best,
      intersectsRange: (from, count) => {
        for (let i = from; i < from + count; i++) {
          const f = tree.resolveTriangleIndex(i), i0 = F[f * 3] * 3, i1 = F[f * 3 + 1] * 3, i2 = F[f * 3 + 2] * 3;
          // Ericson's nearest point of a triangle: at a corner, on an edge, or within.
          const ax = P[i0], ay = P[i0 + 1], az = P[i0 + 2], ux = P[i1] - ax, uy = P[i1 + 1] - ay, uz = P[i1 + 2] - az, vx = P[i2] - ax, vy = P[i2 + 1] - ay, vz = P[i2 + 2] - az, px = x - ax, py = y - ay, pz = z - az;
          const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz;
          const d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4; let b = 0, c = 0;
          if (d1 <= 0 && d2 <= 0) { /* the first corner */ } else if (d3 >= 0 && d4 <= d3) b = 1; else if (d6 >= 0 && d5 <= d6) c = 1;
          else if (vc <= 0 && d1 >= 0 && d3 <= 0) b = d1 / (d1 - d3); else if (vb <= 0 && d2 >= 0 && d6 <= 0) c = d2 / (d2 - d6);
          else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { c = (d4 - d3) / (d4 - d3 + d5 - d6); b = 1 - c; } else { const s = 1 / (va + vb + vc); b = vb * s; c = vc * s; }
          if (!(b >= 0 && c >= 0)) continue; // (a triangle that is none)
          const qx = ax + ux * b + vx * c, qy = ay + uy * b + vy * c, qz = az + uz * b + vz * c, d = (x - qx) ** 2 + (y - qy) ** 2 + (z - qz) ** 2; if (d >= best) continue;
          const a = 1 - b - c, mx = N[i0] * a + N[i1] * b + N[i2] * c, my = N[i0 + 1] * a + N[i1 + 1] * b + N[i2 + 1] * c, mz = N[i0 + 2] * a + N[i1 + 2] * b + N[i2 + 2] * c,
            alike = (mx * nx + my * ny + mz * nz) / (Math.hypot(mx, my, mz) || 1);
          if (alike < same) continue;
          const far = d * (2 - alike); if (far >= best) continue;
          best = far; hit.face = f; hit.d = Math.sqrt(d); hit.a = a; hit.b = b; hit.c = c; hit.at.set(qx, qy, qz);
        }
        return false;
      },
    });
    return hit.face < 0 ? null : hit;
  }

  /** How it looks there (not of unit length). */
  facing(at: Place, out: THREE.Vector3): THREE.Vector3 {
    const { N, F } = this, i = F[at.face * 3] * 3, j = F[at.face * 3 + 1] * 3, k = F[at.face * 3 + 2] * 3;
    return out.set(N[i] * at.a + N[j] * at.b + N[k] * at.c, N[i + 1] * at.a + N[j + 1] * at.b + N[k + 1] * at.c, N[i + 2] * at.a + N[j + 2] * at.b + N[k + 2] * at.c);
  }

  /** So many places spread evenly over all of it, the same ones each time: the triangle and the shares of its corners. */
  spread(count: number): Place[] {
    const { P, F } = this, n = F.length / 3, sums = new Float64Array(n + 1), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), out: Place[] = [];
    for (let f = 0; f < n; f++) { a.fromArray(P, F[f * 3] * 3); b.fromArray(P, F[f * 3 + 1] * 3).sub(a); c.fromArray(P, F[f * 3 + 2] * 3).sub(a); sums[f + 1] = sums[f] + b.cross(c).length() / 2; }
    for (let i = 0, f = 0; i < count; i++) {
      const at = (i + .5) / count * sums[n]; while (f < n - 1 && sums[f + 1] <= at) f++;
      const u = Math.sqrt((i * .754877666 + .31) % 1), v = (i * .569840291 + .57) % 1, place: Place = { face: f, d: 0, a: 1 - u, b: u * (1 - v), c: u * v, at: new THREE.Vector3() };
      place.at.fromArray(P, F[f * 3] * 3).multiplyScalar(place.a).addScaledVector(b.fromArray(P, F[f * 3 + 1] * 3), place.b).addScaledVector(c.fromArray(P, F[f * 3 + 2] * 3), place.c); out.push(place);
    }
    return out;
  }

  /** Whether it is seen there, or lies within something else of it, as the end of an arm does that was stuck into a chest. */
  seen(at: Place): boolean {
    const way = this.facing(at, new THREE.Vector3()).normalize(), ray = new THREE.Ray(at.at.clone(), way); let round = 0;
    // (out of it once more often than into it: it was inside. What the ray begins on is not counted.)
    for (const hit of this.tree.raycast(ray, THREE.DoubleSide)) if (hit.distance > 1e-6 && hit.faceIndex !== at.face) round += Math.sign(hit.face!.normal.dot(way)); return round <= 0;
  }

  /** How far it is from there to it, that way (of unit length); Infinity if it is not there. */
  reach(from: THREE.Vector3, way: THREE.Vector3): number { return this.tree.raycastFirst(new THREE.Ray(from, way), THREE.DoubleSide)?.distance ?? Infinity; }

  /** What it shuts in (m³): below nothing, and it is inside out. */
  get volume(): number { const { P, F } = this; let sum = 0; for (let i = 0; i < F.length; i += 3) sum += solid(P, F[i] * 3, F[i + 1] * 3, F[i + 2] * 3); return sum; }
  dispose(): void { this.geometry.dispose(); }
}
const solid = (P: Float32Array, a: number, b: number, c: number): number => (P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c])) / 6;

/** Which way every point of a surface looks: the mean of the faces round it, the larger ones more. `same`: points that are one point (its number for each), as where a texture is cut. */
export function facings(P: Float32Array, F: Uint32Array, same?: Uint32Array): Float32Array {
  const N = new Float32Array(P.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = (i: number): number => (same ? same[F[i]] : F[i]) * 3;
  for (let i = 0; i < F.length; i += 3) {
    a.fromArray(P, F[i] * 3); b.fromArray(P, F[i + 1] * 3).sub(a); c.fromArray(P, F[i + 2] * 3).sub(a); b.cross(c);
    for (let k = 0; k < 3; k++) { const o = at(i + k); N[o] += b.x; N[o + 1] += b.y; N[o + 2] += b.z; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  if (same) for (let i = same.length - 1; i >= 0; i--) if (same[i] !== i) for (let k = 0; k < 3; k++) N[i * 3 + k] = N[same[i] * 3 + k];
  return N;
}

/** A shape as a mesh, for whoever measures those. (Whoever asks for it disposes of its geometry.) */
export function meshOf({ P, F }: { readonly P: Float32Array; readonly F: Uint32Array }): THREE.Mesh { return new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)).setIndex(new THREE.BufferAttribute(F, 1)), new THREE.MeshBasicMaterial()); }

/** Something that is stood or sat on: how high that is over its origin and how far out it goes, and where its edge is, if that is seen (m). */
export interface Stood { readonly top: number; readonly reach: number; readonly edge?: number }
/** It is evened out by no more than this (m), and that a little past where it is stood on, for triangles reach over that: what is further off is no top that has come out uneven, but something else. */
export const EVEN = .4; const PAST = .35;
/** What comes out of a generator is never quite level: what is stood on is made so, and by how much at the most (m) is what comes back. `under`: near its edge nothing is lifted that lies further than this under it. (A log has bark there, and ropes close under the rim: those are no part of its top.) */
export function level(P: Float32Array, N: Float32Array, { top, reach }: Stood, under = EVEN): number {
  let most = 0;
  for (let i = 0; i < P.length; i += 3) {
    const r = Math.hypot(P[i], P[i + 2]), up = P[i + 1] - top; if (r >= reach + PAST || Math.abs(up) >= EVEN || N[i + 1] <= 0 || (r > reach - .2 && up < -under)) continue;
    if (r < reach) most = Math.max(most, Math.abs(up)); P[i + 1] = top; if (N[i + 1] > .8) { N[i] = N[i + 2] = 0; N[i + 1] = 1; }
  }
  return most;
}
/** How far out the light round the rim of a log goes, so far under its top (m): it is drawn over the bark, and lies closest to it up there (tideProps.ts). What tells the player to get off a log, or on to it, is that. */
export const rimAt = (edge: number, down: number): number => edge + .029 + down * .253;
/** So far down it is seen (m); and bark that stands out before it by no more than this is pressed back behind it: what stands out further is a branch, or another shape. By how much at the most (m) is what comes back. */
export const LIT = .3; const BARK = .3;
export function clear(P: Float32Array, { top, edge }: Stood): number {
  let most = 0; if (edge) for (let i = 0; i < P.length; i += 3) {
    const r = Math.hypot(P[i], P[i + 2]), down = top - P[i + 1], to = rimAt(edge, down) - .01; if (down < -.001 || down > LIT || r <= to || r > to + BARK) continue; most = Math.max(most, r - to); P[i] *= to / r; P[i + 2] *= to / r;
  }
  return most;
}

/** What of a grey body can be seen: its outside, with none of what is hidden in it (the root of an arm in the chest, the faces two pieces of a log turn to each other, the white inside
 * of a coconut, what shuts a hat from below). No model has those, and one that was looked for on them would be called lost. */
export interface Shell {
  readonly surface: Surface;
  /** All of it, what is hidden as well: for a model that is made of things as ours is. */
  readonly whole: Surface;
  /** The bones of each point and the shares they have in it, four to a point, by the joint's number. */
  readonly J: Uint16Array; readonly W: Float32Array;
  /** What each triangle is a part of (`arm`, `eye`), as tideProxy.ts names its pieces. */
  readonly part: readonly string[];
  readonly box: THREE.Box3;
  /** From corner to corner of that (m): what everything is measured in. */
  readonly size: number;
}

const shells = new WeakMap<RigSpec, Map<string, Shell>>();
/** `without`: joints whose things are left out, as if they were not there. */
export function shellOf(spec: RigSpec, without: readonly string[] = []): Shell {
  let all = shells.get(spec); if (!all) shells.set(spec, all = new Map()); const key = without.join(); let s = all.get(key); if (!s) all.set(key, s = makeShell(spec, without)); return s;
}

function makeShell(spec: RigSpec, without: readonly string[]): Shell {
  const body = greyBody(spec), g = body.geometry(), P = g.getAttribute('position').array as Float32Array, N = g.getAttribute('normal').array as Float32Array, all = Uint32Array.from(g.index!.array),
    box = g.boundingBox!.clone(), size = box.getSize(new THREE.Vector3()).length();
  const { index } = rigPlan(spec), skinned = g.getAttribute('skinIndex').array, most = g.getAttribute('skinWeight').array, no = new Set(without.map(id => index.get(id)));
  // (a piece is out if its first point belongs to such a joint: they are all of one bone)
  const pieces = body.pieces.map(p => ({ ...p, out: no.has(skinned[all[p.from] * 4]) && most[all[p.from] * 4] > .45 })), solids = closedParts(P, all, pieces.filter(p => !p.out)),
    part = body.pieces.flatMap(p => Array<string>((p.to - p.from) / 3).fill(p.part)), own = new Int32Array(all.length / 3).fill(-1);
  solids.forEach((s, i) => { for (const [from, to] of s.runs) own.fill(i, from / 3, to / 3); });
  // A face is hidden if just before it is the inside of something else; or, in a thing of open pieces that only together are closed, of itself.
  const { apart, hollow } = handoff(spec.id), keep: number[] = [], out = size * 7e-4;
  for (let f = 0; f < own.length; f++) {
    if (own[f] < 0 || apart?.includes(part[f]) || (part[f] === hollow && N[all[f * 3] * 3 + 1] < -.98)) continue;
    const [i, j, k] = [all[f * 3] * 3, all[f * 3 + 1] * 3, all[f * 3 + 2] * 3], at = (c: number): number => (P[i + c] + P[j + c] + P[k + c]) / 3 + (N[i + c] + N[j + c] + N[k + c]) / 3 * out, x = at(0),
      y = at(1), z = at(2);
    if (!solids.some((s, n) => (n !== own[f] || !s.whole) && s.holds(x, y, z))) keep.push(f);
  }
  const F = Uint32Array.from(keep.flatMap(f => [all[f * 3], all[f * 3 + 1], all[f * 3 + 2]]));
  return { surface: new Surface(P, N, F), whole: new Surface(P, N, all), J: Uint16Array.from(g.getAttribute('skinIndex').array), W: g.getAttribute('skinWeight').array as Float32Array, part: keep.map(f => part[f]), box, size };
}

/** Something with an inside. */
interface Solid { readonly whole: boolean; readonly runs: readonly (readonly [number, number])[]; holds(x: number, y: number, z: number): boolean }
/** The pieces that are closed, each by itself; and all the others together, for the faces of a log are closed only as one. */
export function closedParts(P: Float32Array, F: Uint32Array, pieces: readonly { readonly from: number; readonly to: number }[]): Solid[] {
  const loose: [number, number][] = [], out: Solid[] = [], key = (i: number): string => `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`;
  const solid = (whole: boolean, runs: [number, number][]): Solid => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const [from, to] of runs) for (let i = from; i < to; i++) for (let c = 0; c < 3; c++) { const v = P[F[i] * 3 + c]; lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v); }
    return { whole, runs, holds: (x, y, z) => {
      if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) return false; let round = 0;
      // Straight on along +Z: how often it goes out of it, less how often it comes in.
      for (const [from, to] of runs) for (let i = from; i < to; i += 3) {
        const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, ax = P[a] - x, ay = P[a + 1] - y, bx = P[b] - x, by = P[b + 1] - y, cx = P[c] - x, cy = P[c + 1] - y, u = bx * cy - by * cx, v = cx * ay - cy * ax, w = ax * by - ay * bx;
        if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue; const sum = u + v + w; if (Math.abs(sum) < 1e-14) continue;
        if ((P[a + 2] * u + P[b + 2] * v + P[c + 2] * w) / sum > z) round += sum > 0 ? 1 : -1;
      }
      return round > 0;
    } };
  };
  for (const { from, to } of pieces) {
    const edges = new Map<string, number>();
    for (let i = from; i < to; i += 3) for (let k = 0; k < 3; k++) {
      const u = key(F[i + k]), v = key(F[i + (k + 1) % 3]); if (u !== v) { const e = u < v ? `${u}|${v}` : `${v}|${u}`; edges.set(e, (edges.get(e) ?? 0) + (u < v ? 1 : -1)); }
    }
    if ([...edges.values()].every(n => n === 0)) out.push(solid(true, [[from, to]])); else loose.push([from, to]);
  }
  if (loose.length) out.push(solid(false, loose)); return out;
}
