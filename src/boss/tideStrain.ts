import * as THREE from 'three';
import type { Sheet } from './tideFit';
import { rigPlan, type RigSpec } from './tideProxy';
import type { BoneSet } from './tideBones';

// WHERE A SKIN WILL TEAR: how much longer each edge of it gets in what the rig really does. A skin that was made in one piece is drawn out between two joints
// that part, and the only way to know how far is to go through the acts. None of this is in the game.

/** One moment of an act: what every joint does to the points it carries, out of the bind pose. */
export interface Moment { readonly name: string; readonly t: number; readonly moves: Float32Array }
/** The pose a rig is in now, as such a moment. */
export function moment(set: BoneSet, name: string, t: number): Moment {
  const { plan } = set, moves = new Float32Array(plan.table.length * 16), m = new THREE.Matrix4();
  plan.table.forEach((_, i) => { m.compose(set.p[i], set.q[i], set.s[i]).multiply(plan.inverses[i]).toArray(moves, i * 16); }); return { name, t, moves };
}

/** A place where it is drawn out: how many times its length (at the worst), between which two joints (that which the one end of it has more of, and the other), in which act and
 * when; how many edges, and where that is in the bind pose. */
export interface Tear { readonly times: number; readonly between: readonly [string, string]; readonly act: string; readonly t: number; readonly edges: number; readonly at: THREE.Vector3 }
export interface Strain { /** For each point, how far the worst edge at it is drawn out (1: not at all). */ readonly points: Float32Array; readonly tears: readonly Tear[] }

/** Longer than this many times itself, and by more than this share of the whole body, an edge shows. */
const TIMES = 4, SHOWS = .05;

export function strain(spec: RigSpec, sheet: Sheet, moments: readonly Moment[], size: number): Strain {
  const { P, F, J, W } = sheet, count = P.length / 3, { table } = rigPlan(spec), worst = new Float32Array(count).fill(1), first = new Map<string, number>(),
    same = Uint32Array.from({ length: count }, (_, i) => {
      const key = `${P[i * 3].toFixed(5)},${P[i * 3 + 1].toFixed(5)},${P[i * 3 + 2].toFixed(5)}`, at = first.get(key); if (at === undefined) first.set(key, i); return at ?? i;
    });
  const edges: number[] = [], seen = new Set<number>();
  for (let i = 0; i < F.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = same[F[i + k]], b = same[F[i + (k + 1) % 3]], key = Math.min(a, b) * count + Math.max(a, b); if (a !== b && !seen.has(key)) { seen.add(key); edges.push(a, b); }
  }
  // (points of the same joints in the same shares go together, whatever they do: only the others are looked at)
  const like = (a: number, b: number): boolean => { for (let k = 0; k < 4; k++) if (J[a * 4 + k] !== J[b * 4 + k] || Math.abs(W[a * 4 + k] - W[b * 4 + k]) > .02) return false; return true; },
    some: number[] = [];
  for (let i = 0; i < edges.length; i += 2) if (!like(edges[i], edges[i + 1])) some.push(edges[i], edges[i + 1]);
  const long = new Float32Array(some.length / 2), most = new Float32Array(long.length).fill(1), when = new Int32Array(long.length), Q = new Float32Array(P.length), who = [...new Set(some)];
  for (let e = 0; e < long.length; e++) { const a = some[e * 2] * 3, b = some[e * 2 + 1] * 3; long[e] = Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); }
  moments.forEach(({ moves: M }, n) => {
    for (const v of who) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; let px = 0, py = 0, pz = 0;
      for (let k = 0; k < 4; k++) {
        const w = W[v * 4 + k]; if (!w) continue; const o = J[v * 4 + k] * 16; px += w * (M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12]);
        py += w * (M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]); pz += w * (M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14]);
      }
      Q[v * 3] = px; Q[v * 3 + 1] = py; Q[v * 3 + 2] = pz;
    }
    for (let e = 0; e < long.length; e++) {
      const a = some[e * 2] * 3, b = some[e * 2 + 1] * 3, l = Math.hypot(Q[a] - Q[b], Q[a + 1] - Q[b + 1], Q[a + 2] - Q[b + 2]), k = l / Math.max(long[e], size * .002);
      if (k > most[e] && l - long[e] > size * SHOWS * .2) { most[e] = k; when[e] = n; }
    }
  });
  // Together by the two joints that draw them apart; each of those told once, with the worst of it.
  const has = (v: number, j: number): number => { let w = 0; for (let k = 0; k < 4; k++) if (J[v * 4 + k] === j) w += W[v * 4 + k]; return w; },
    more = (a: number, b: number): string => {
      let best = J[a * 4], most = -1; for (let k = 0; k < 4; k++) { const j = J[a * 4 + k], d = has(a, j) - has(b, j); if (W[a * 4 + k] > 0 && d > most) { most = d; best = j; } } return table[best].id;
    },
    found = new Map<string, { e: number; n: number; between: [string, string] }>();
  for (let e = 0; e < long.length; e++) {
    const a = some[e * 2], b = some[e * 2 + 1]; worst[a] = Math.max(worst[a], most[e]); worst[b] = Math.max(worst[b], most[e]); if (most[e] < TIMES || long[e] * (most[e] - 1) < size * SHOWS) continue;
    const between = [more(a, b), more(b, a)].sort() as [string, string], key = between.join(), f = found.get(key); if (!f) found.set(key, { e, n: 1, between }); else { f.n++; if (most[e] > most[f.e]) f.e = e; }
  }
  for (let v = 0; v < count; v++) worst[v] = worst[same[v]];
  const tears = [
    ...found.values()].map(({ e, n, between }): Tear => ({ times: most[e], between, act: moments[when[e]].name, t: moments[when[e]].t, edges: n,
      at: new THREE.Vector3().fromArray(P, some[e * 2] * 3) })).sort((a, b) => b.edges * b.times - a.edges * a.times);
  return { points: worst, tears };
}
