import * as THREE from 'three';
import type { Sheet } from './tideFit';
import { rigPlan, type RigSpec } from './tideProxy';
import type { BoneSet } from './tideBones';
import { handoff } from './tideRigNotes';
import { Body, HAND } from './tideSet';
import { greyBody, type FittedMesh } from './tideSkin';
import { limbName } from './tideStance';
import { facings, LIT, meshOf, rimAt, shellOf, Surface, type Place } from './tideSurface';

// WHAT IS TO BE EXPECTED OF A SKIN, before anybody has seen it move. First where it will tear: how much longer each edge of it gets in what the rig really does. A
// skin that was made in one piece is drawn out between two joints that part, and the only way to know how far is to go through the acts. And then, of one that was
// weighted somewhere else, what its joints do not tell: they may all be where they belong, and its mesh be twice as big, or turned inside out. None of this is in the game.

/** One moment of an act: what every joint does to the points it carries, out of the bind pose. */
export interface Moment { readonly name: string; readonly t: number; readonly moves: Float32Array }
/** The pose a rig is in now, as such a moment. */
export function moment(set: BoneSet, name: string, t: number): Moment {
  const { plan } = set, moves = new Float32Array(plan.table.length * 16), m = new THREE.Matrix4();
  plan.table.forEach((_, i) => { m.compose(set.p[i], set.q[i], set.s[i]).multiply(plan.inverses[i]).toArray(moves, i * 16); }); return { name, t, moves };
}

/** A place where it is seen to be drawn out: how many times its length (at the worst), between which two joints (that which the one end of it has more of, and the other), in which act and
 * when; how many edges; and where that is then (level space), and which way it looks. */
export interface Tear { readonly times: number; readonly between: readonly [string, string]; readonly act: string; readonly t: number; readonly edges: number; readonly at: THREE.Vector3; readonly looks: THREE.Vector3 }
export interface Strain { /** For each point, how far the worst edge at it is drawn out (1: not at all). */ readonly points: Float32Array; readonly tears: readonly Tear[] }

/** Longer than this many times itself, and by more than this share of the whole body, an edge shows; if it can be seen from where the fight is filmed: in front of him, and well above. What is drawn
 * out between his thighs, behind the sail, nobody ever sees. */
const TIMES = 4, SHOWS = .05, FILMED = new THREE.Vector3(0, .6, .8);

export function strain(spec: RigSpec, sheet: Sheet, moments: readonly Moment[], size: number): Strain {
  const { P, F, J, W } = sheet, count = P.length / 3, plan = rigPlan(spec), { table } = plan, worst = new Float32Array(count).fill(1), first = new Map<string, number>(),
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
  const long = new Float32Array(some.length / 2), most = new Float32Array(long.length).fill(1), Q = new Float32Array(P.length), who = [...new Set(some)];
  for (let e = 0; e < long.length; e++) { const a = some[e * 2] * 3, b = some[e * 2 + 1] * 3; long[e] = Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); }
  for (const { moves: M } of moments) {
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
      if (k > most[e] && l - long[e] > size * SHOWS * .2) most[e] = k;
    }
  }
  for (let e = 0; e < long.length; e++) for (const v of [some[e * 2], some[e * 2 + 1]]) worst[v] = Math.max(worst[v], most[e]); for (let v = 0; v < count; v++) worst[v] = worst[same[v]];
  // Of those that are drawn out too far, the worst moment in which one sees it. (An edge looks the way its faces do.)
  const bad = new Map<number, { e: number; faces: number[] }>(); for (let e = 0; e < long.length; e++) if (most[e] >= TIMES && long[e] * (most[e] - 1) >= size * SHOWS) { const a = some[e * 2], b = some[e * 2 + 1]; bad.set(Math.min(a, b) * count + Math.max(a, b), { e, faces: [] }); }
  if (bad.size) for (let i = 0; i < F.length; i += 3) for (let k = 0; k < 3; k++) { const a = same[F[i + k]], b = same[F[i + (k + 1) % 3]]; bad.get(Math.min(a, b) * count + Math.max(a, b))?.faces.push(i); }
  const at = (v: number, M: Float32Array, out: THREE.Vector3): THREE.Vector3 => {
    const [x, y, z] = P.subarray(v * 3, v * 3 + 3); out.set(0, 0, 0);
    for (let k = 0; k < 4; k++) { const w = W[v * 4 + k], o = J[v * 4 + k] * 16; if (w) { out.x += w * (M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12]); out.y += w * (M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]); out.z += w * (M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14]); } } return out;
  };
  /** Something of the skin itself stands between that place and the lens. */
  const stands = new Map<Float32Array, Float32Array>(), covered = (from: THREE.Vector3, M: Float32Array): boolean => {
    let S = stands.get(M); if (!S) { stands.set(M, S = new Float32Array(P.length)); for (let v = 0; v < count; v++) at(v, M, _v).toArray(S, v * 3); } const { x: dx, y: dy, z: dz } = FILMED, ox = from.x + dx * size * .012, oy = from.y + dy * size * .012, oz = from.z + dz * size * .012;
    for (let i = 0; i < F.length; i += 3) {
      const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, ux = S[b] - S[a], uy = S[b + 1] - S[a + 1], uz = S[b + 2] - S[a + 2], vx = S[c] - S[a], vy = S[c + 1] - S[a + 1], vz = S[c + 2] - S[a + 2];
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, d = ux * px + uy * py + uz * pz; if (Math.abs(d) < 1e-12) continue; const tx = ox - S[a], ty = oy - S[a + 1], tz = oz - S[a + 2], g = (tx * px + ty * py + tz * pz) / d; if (g < 0 || g > 1) continue;
      const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, h = (dx * qx + dy * qy + dz * qz) / d; if (h >= 0 && g + h <= 1 && (vx * qx + vy * qy + vz * qz) / d > 0) return true;
    }
    return false;
  };
  // Together by what draws them apart, the left arm and the trunk, say; each of those told once, with the worst of it.
  const has = (v: number, j: number): number => { let w = 0; for (let k = 0; k < 4; k++) if (J[v * 4 + k] === j) w += W[v * 4 + k]; return w; },
    more = (a: number, b: number): string => {
      let best = J[a * 4], most = -1; for (let k = 0; k < 4; k++) { const j = J[a * 4 + k], d = has(a, j) - has(b, j); if (W[a * 4 + k] > 0 && d > most) { most = d; best = j; } } return table[best].id;
    }, part = (id: string): string => { const l = plan.limbs.find(l => { const j = plan.index.get(l.upper)!; return table[j].id === id || plan.below[j].includes(plan.index.get(id)!); }); return l ? limbName(l) : id.replace(/^(pelvis|spine|chest|belly).*/, 'trunk'); },
    found = new Map<string, Tear>(), p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), looks = new THREE.Vector3();
  for (const { e, faces } of bad.values()) {
    const a = some[e * 2], b = some[e * 2 + 1]; let own: Tear | null = null; const between = [more(a, b), more(b, a)].sort() as [string, string], key = between.map(part).sort().join(), f = found.get(key);
    for (const { name, t, moves: M } of moments) {
      const times = at(a, M, p).distanceTo(at(b, M, q)) / Math.max(long[e], size * .002); if (times < TIMES || long[e] * (times - 1) < size * SHOWS || times <= (own?.times ?? 0)) continue;
      looks.set(0, 0, 0); for (const i of faces) { at(F[i], M, r); looks.add(at(F[i + 1], M, u).sub(r).cross(at(F[i + 2], M, _v).sub(r)).normalize()); } if (looks.normalize().dot(FILMED) > .1 && !covered(r.copy(p).lerp(q, .5), M)) own = { times, between, act: name, t, edges: 1, at: r.clone(), looks: looks.clone() };
    }
    if (own) found.set(key, { ...(f && f.times > own.times ? f : own), edges: (f?.edges ?? 0) + 1 });
  }
  // (one edge that is drawn out is a streak; and the coarser the skin is, the more there is to see of each)
  const enough = 1.6 * Math.sqrt(F.length / 3 / 8000), tears = [...found.values()].filter(t => t.edges > enough).sort((a, b) => b.edges * b.times - a.edges * a.times);
  return { points: worst, tears };
}

// ---- a skin that was weighted elsewhere

/** A mesh of a rigged file, its points where they are bound. */
export function sheetOf({ geometry: g, bind }: FittedMesh): Sheet {
  const at = g.getAttribute('position'), look = g.getAttribute('normal'), P = new Float32Array(at.count * 3), N = new Float32Array(P.length), turn = new THREE.Matrix3().getNormalMatrix(bind), v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).applyMatrix4(bind).toArray(P, i * 3); if (look) v.fromBufferAttribute(look, i).applyMatrix3(turn).normalize().toArray(N, i * 3); }
  const F = Uint32Array.from({ length: g.index ? g.index.count : at.count }, (_, i) => g.index ? g.index.getX(i) : i);
  return { P, N, F, J: g.getAttribute('skinIndex').array as Uint16Array, W: g.getAttribute('skinWeight').array as Float32Array, more: [], runs: [{ from: 0, to: F.length, material: -1 }], ours: false };
}

/** How a skin lies on our grey body. */
export interface Lie {
  /** What share of it is well off ours; what share has its faces turned inwards; and what share goes with another limb than it lies on: `with` which, mostly, and lying `on` which. */
  readonly off: number; readonly inward: number; readonly strange: number; readonly with: string; readonly on: string;
  /** How much bigger than ours it is (0: as big), and how far from where ours is (m). */
  readonly bigger: number; readonly away: THREE.Vector3;
  /** Our grey body is in the file itself: `alone`, or `beside` what is meant to take its place. */
  readonly grey: 'no' | 'alone' | 'beside';
  /** Points of an eye or a lid that hang together with the skin of the face: so many edges would be drawn out between them whenever he blinks. */
  readonly lids: number;
  /** What is wrong with its top, if it is stood on. */ readonly top: readonly Fault[];
}
/** Something that is wrong with a skin, for whoever made it; `bad`: as it is it cannot stay. */
export interface Fault { readonly bad: boolean; readonly text: string }

export function lies(spec: RigSpec, sheets: readonly Sheet[]): Lie {
  const plan = rigPlan(spec), shell = shellOf(spec), { surface: ours, size } = shell, points = sheets.reduce((n, s) => n + s.P.length / 3, 0), P = new Float32Array(points * 3), J = new Uint16Array(points * 4), W = new Float32Array(points * 4), faces: number[] = [];
  let at = 0; for (const s of sheets) { P.set(s.P, at * 3); J.set(s.J, at * 4); W.set(s.W, at * 4); for (const v of s.F) faces.push(at + v); at += s.P.length / 3; }
  const F = Uint32Array.from(faces), skin = new Surface(P, facings(P, F), F), limbs = plan.limbs.map(l => { const j = plan.index.get(l.upper)!; return new Set([j, ...plan.below[j]]); }), names = [...plan.limbs.map(limbName), 'trunk'];
  /** How much of a place belongs to each limb, and last how much to none. */
  const whose = (of: Surface, J: ArrayLike<number>, W: ArrayLike<number>, p: Place): number[] => {
    const out = limbs.map(() => 0); for (const [k, share] of [p.a, p.b, p.c].entries()) for (let q = of.F[p.face * 3 + k] * 4, end = q + 4; q < end; q++) limbs.forEach((l, i) => { if (l.has(J[q])) out[i] += W[q] * share; });
    return [...out, 1 - out.reduce((s, w) => s + w, 0)];
  };
  const most = (list: readonly number[]): number => list.indexOf(Math.max(...list)), places = skin.spread(1500), wrong = new Map<string, number>(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(); let off = 0, inward = 0, strange = 0, known = 0;
  for (const p of places) {
    // (whether a face is drawn goes by the order of its corners, and not by what is said of its normals)
    const [i, j, k] = [0, 1, 2].map(c => F[p.face * 3 + c] * 3), { x, y, z } = p.at; a.fromArray(P, i); n.fromArray(P, j).sub(a).cross(b.fromArray(P, k).sub(a)).normalize();
    const any = ours.near(x, y, z, n.x, n.y, n.z, size, -2); if (!any || any.d > size * .035) off++; if (!any) continue; if (ours.facing(any, b).dot(n) < 0) { inward++; n.negate(); }
    const hit = ours.near(x, y, z, n.x, n.y, n.z, size * .05, .3); if (!hit) continue; const should = whose(ours, shell.J, shell.W, hit), on = most(should); if (should[on] < .95) continue;
    known++; const does = whose(skin, J, W, p); if (does[on] < .3) { strange++; const key = `${names[most(does)]}|${names[on]}`; wrong.set(key, (wrong.get(key) ?? 0) + 1); }
  }
  // How big it is, and where: by the box round it, and by how its skin is spread about. A tusk makes the one bigger, a fold in the sail or a pair of eyes the other: what both say is so. (By how much, the box says better: but only once both of them say it.)
  const spread = (s: Surface): { mid: THREE.Vector3; wide: number } => { const l = s.spread(1500), mid = l.reduce((sum, p) => sum.add(p.at), new THREE.Vector3()).divideScalar(l.length); return { mid, wide: Math.sqrt(l.reduce((sum, p) => sum + p.at.distanceToSquared(mid), 0) / l.length) }; };
  const both = (x: number, y: number): number => x * y <= 0 ? 0 : Math.abs(x) < Math.abs(y) ? x : y, his = spread(skin), own = spread(ours), box = new THREE.Box3().setFromArray(P), much = box.getSize(a).length() / size - 1, least = both(much, his.wide / own.wide - 1), big = Math.abs(least) > (limbs.length ? BIG.body : BIG.thing) ? much : least;
  // (what has been moved has moved at both its ends and in its middle; what is only higher, with its feet where they were, has not)
  const { min, max } = box, { min: from, max: to } = shell.box, moved = (k: 'x' | 'y' | 'z'): number => both(both(min[k] - from[k], max[k] - to[k]), his.mid[k] - own.mid[k]), away = new THREE.Vector3(moved('x'), moved('y'), moved('z')), [pair] = [...wrong].sort((x, y) => y[1] - x[1]), [goes, lying] = pair?.[0].split('|') ?? ['', ''];
  // (eyes and lids that are things by themselves have no edge in common with the head)
  const turns = plan.table.map(s => /^(eye|lid|squint)_/.test(s.id)), blinks = (v: number): number => { let w = 0; for (let k = 0; k < 4; k++) if (turns[J[v * 4 + k]]) w += W[v * 4 + k]; return w; }; let lids = 0;
  if (handoff(spec.id).eyes.length) for (let i = 0; i < F.length; i += 3) for (let k = 0; k < 3; k++) if (Math.abs(blinks(F[i + k]) - blinks(F[i + (k + 1) % 3])) > .45) lids++;
  skin.dispose(); return { top: tops(spec, sheets), lids, off: off / places.length, inward: inward / places.length, strange: strange / Math.max(1, known), with: goes, on: lying, bigger: big, away, grey: greyIn(spec, P, F.length) };
}
/** Is every point of our grey body in it, to the millimetre? Nobody hits upon those by himself. */
function greyIn(spec: RigSpec, P: Float32Array, corners: number): Lie['grey'] {
  const g = greyBody(spec).geometry(), own = g.getAttribute('position').array, has = new Set<string>(), key = (x: number, y: number, z: number): string => `${x},${y},${z}`; let found = 0, of = 0;
  for (let i = 0; i < P.length; i += 3) has.add(key(Math.round(P[i] * 500), Math.round(P[i + 1] * 500), Math.round(P[i + 2] * 500)));
  for (let i = 0; i < own.length; i += 9, of++) { const [x, y, z] = [0, 1, 2].map(k => Math.round(own[i + k] * 500)); if ([0, -1, 1].some(p => [0, -1, 1].some(q => [0, -1, 1].some(r => has.has(key(x + p, y + q, z + r)))))) found++; }
  const all = g.index!.count; g.dispose(); return found < of * .9 ? 'no' : corners <= all ? 'alone' : 'beside';
}
/** So much bigger or smaller than its bones a mesh may be, for nobody models to the point; and a thing without limbs a good deal more: a fin may be longer than ours, and point to the side. */
const BIG = { body: .065, thing: .3 };
/** A log is stood on: the player stands where its top is meant to be, whatever the model has there. What stands up out of it is in his way, however thin; but it is no hole where the bark has a crack: so what is low is only what is so for a hand's breadth round about as well. And what stands out before the light round its rim hides that. */
export function tops(spec: RigSpec, sheets: readonly Sheet[]): Fault[] {
  const { stood } = handoff(spec.id); if (!stood) return []; const { top, reach, edge = reach } = stood, own = sheets.map(meshOf), body = new Body(own), out: Fault[] = [], m = (d: number): string => `${d.toFixed(2)} m`, cm = (d: number): string => d < 1 ? `${Math.round(d * 100)} cm` : m(d); for (const o of own) o.geometry.dispose();
  const side = (x: number, z: number): string => Math.hypot(x, z) < .2 ? '' : Math.abs(x) > Math.abs(z) ? (x > 0 ? ', on the right (+X)' : ', on the left (-X)') : z > 0 ? ', in front (+Z)' : ', at the back (-Z)';
  // Down on it all over (not along the seams where it is cut up: those all run through the middle, and past some of them one sees nothing); and every point that stands up, for a peg goes between.
  const at: [number, number][] = [[.03, .05]]; for (let r = reach; r > .2; r -= .25) { const n = Math.ceil(r * 2 * Math.PI / .25); for (let i = 0; i < n; i++) at.push([Math.sin((i + .31) / n * Math.PI * 2) * r, Math.cos((i + .31) / n * Math.PI * 2) * r]); }
  const near = [[0, 0], [HAND, 0], [-HAND, 0], [0, HAND], [0, -HAND]], all = body.heights(at.flatMap(([x, z]) => near.map(([u, w]) => [x + u, z + w] as const))), is = at.map((_, i) => Math.max(...all.slice(i * near.length, (i + 1) * near.length))); body.points((x, y, z) => { if (y > top + HAND && Math.hypot(x, z) < reach) { at.push([x, z]); is.push(y); } });
  const k = is.reduce((w, y, i) => Math.abs(y - top) > Math.abs(is[w] - top) ? i : w, 0), [x, z] = at[k], off = is[k] - top, where = `${m(Math.hypot(x, z))} from the middle${side(x, z)}`;
  if (Math.abs(off) > HAND) out.push({ bad: true, text: off < -1 ? `Its top has a hole, or ends too soon: there is nothing ${where}, and it is to be level out to ${m(reach)}. The player would stand in the air.` : `Its top is to be level at 0 out to ${m(reach)}, to within a hand: it is ${cm(Math.abs(off))} too ${off > 0 ? 'high' : 'low'} ${where}. The player would stand in ${off > 0 ? 'it' : 'the air'}.` });
  const turns = Array.from({ length: 72 }, (_, i) => i / 36 * Math.PI); let most = 0, way = 0;
  for (const down of [.1, .4, .7].map(k => k * LIT)) body.outline(top - down, turns).forEach((r, i) => { const past = r - rimAt(edge, down); if (past > most) { most = past; way = turns[i]; } });
  if (most > .05) out.push({ bad: false, text: `Its bark, or a branch, stands out ${cm(most)} too far close under the top${side(Math.sin(way), Math.cos(way))}: it hides the light round the rim there, and that is what tells the player to get off it, or on to it.` });
  return out;
}

/** What is wrong with a rigged file though every joint of it fits. */
export function faults(spec: RigSpec, lie: Lie): Fault[] {
  const out: Fault[] = [], bad = (text: string): void => { out.push({ bad: true, text }); }, { size } = shellOf(spec), percent = (k: number): string => `${Math.round(k * 100)} %`, limbs = rigPlan(spec).limbs.length > 0, { x, y, z } = lie.away;
  if (lie.grey === 'beside') bad('Our own grey body is still in it, and the two would flicker through each other. Take it out before you export.');
  if (lie.inward > .5) bad('It is inside out: its faces look inwards. In Blender: Edit Mode, select all, Mesh, Normals, Recalculate Outside.');
  // (of a thing that breaks half the faces are inside: where those are says nothing)
  if (!handoff(spec.id).apart) {
    const [far, where] = ([[x, 'to the left of'], [-x, 'to the right of'], [y, 'over'], [-y, 'under'], [z, 'in front of'], [-z, 'behind']] as const).reduce((a, b) => b[0] > a[0] ? b : a);
    const times = 1 + lie.bigger, big = Math.max(times, 1 / times);
    if (Math.abs(lie.bigger) > (limbs ? BIG.body : BIG.thing)) bad(`It is about ${big > 2 ? `${big.toFixed(big < 10 ? 1 : 0)} times` : percent(Math.abs(lie.bigger))} ${times > 1 ? 'bigger' : 'smaller'} than its bones. Scale the two together, or neither.`);
    else if (lie.strange > .1 && far < size * .06) bad(`${percent(lie.strange)} of it goes with a limb it does not lie on: what lies on the ${lie.on} goes with the ${lie.with}. Left and right were taken for each other, or the mesh was turned without its bones.`);
    else if (far > size * (limbs ? .022 : .08)) bad(`It stands ${far < 1 ? `${Math.round(far * 100)} cm` : `${far.toFixed(1)} m`} ${where} its bones. Move the two together, or neither.`);
    else if (lie.off > (limbs ? .15 : .4)) bad(`${percent(lie.off)} of it stands well off our grey body. Fit the model to that, and leave the bones where they are.`);
  }
  if (lie.lids > 20 && lie.grey !== 'alone') out.push({ bad: false, text: 'Its lids are of one piece with its face, and will tear out of it when he blinks. Give eyes and lids meshes of their own (or keep those of the grey body), or paint all that is in eye_*, lid_* and squint_* to head_vol.' });
  return [...out, ...lie.top];
}

const _v = new THREE.Vector3();
