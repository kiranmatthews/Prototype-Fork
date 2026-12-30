import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ease, rigPlan, type RigSpec } from './tideProxy';
import { handoff } from './tideRigNotes';
import { Stance, type Held } from './tideStance';
import { strain, type Moment } from './tideStrain';
import { greyBody } from './tideSkin';
import { clear, facings, level, shellOf, Surface, type Shell } from './tideSurface';

// A MODEL WITHOUT BONES, BROUGHT ON TO A RIG. What a generator gives is one unrigged mesh with a picture on it, of some size,
// turned some way, nearly in the pose of its reference. It is made a skin of here, in four steps:
//
//   1  found its place: turned upright and to the front, brought to size (`place`), by trying it every way against our grey body;
//   2  understood: how its arms, legs and head are held (tideStance.ts);
//   3  given weights: each point takes those of the nearest place on the grey body that faces the same way. Where there is
//      none, because the model has something there that we have not, or two limbs lie close, they flow in along its own skin from
//      where there are some; and then all of them are smoothed;
//   4  bent the rest of the way into the bind pose, by those weights, so that every joint lies inside the limb it moves.
//
// What comes out is a skin like any other: tideHandoff.ts writes it to a file, and the game takes that (tideSkin.ts).
// None of this is in the game.

/** A model as it came: all its surfaces as one, where its file has them. */
export interface Loose {
  readonly P: Float32Array; readonly N: Float32Array; readonly F: Uint32Array;
  /** Which way its points look as its file has it, with an edge where that has one. (`N` is smooth all over: that is for measuring.) */
  readonly look: Float32Array;
  /** Whatever else its points have: where each is on the picture, its colour. */
  readonly more: readonly Extra[];
  /** Runs of triangles, and the material of each, by its number in the file (-1: none). */
  readonly runs: readonly Run[];
  /** For each point the first that is in the same place: where a picture is cut they are several, and the skin is one. */
  readonly same: Uint32Array;
  /** The things it consists of that do not touch: for each point which, and how many. */
  readonly thing: Uint32Array; readonly things: number;
  readonly surface: Surface; readonly size: number;
  /** What had to be put right; and how many crumbs that hung in the air beside it were left out. */
  readonly notes: readonly string[]; readonly crumbs: number;
}
export interface Extra { readonly name: string; readonly size: number; readonly data: Float32Array }
export interface Run { readonly from: number; readonly to: number; readonly material: number }

/** A little further: bigger (1: as found), turned to its left, over forward and to its right (degrees), and moved to its left, up and forward (m). */
export interface Nudge { size: number; turn: number; tilt: number; roll: number; side: number; up: number; front: number }
export const still = (): Nudge => ({ size: 1, turn: 0, tilt: 0, roll: 0, side: 0, up: 0, front: 0 });
/** When it is no model of this rig, so that nothing can be told from where it lies: so much of our grey body has nothing of it anywhere near; or half as much, and half of the model is further off than this share of its
 * size. (A hat with another brim than ours leaves some of ours bare as well, but it lies close by.) */
const BARE = .2, FAR = .03;
export interface Placed {
  /** From the file's space to the rig's. */ readonly matrix: THREE.Matrix4;
  /** 0 it lies on our grey body all over .. 1 nowhere. */ readonly miss: number;
  /** Turned another way it would do nearly as well: look whether it is the right one. */ readonly unsure: boolean;
  /** It is probably no model of this rig. */ readonly lost: boolean;
}

export interface FitOptions {
  /** Bend it into the rig's pose. */ readonly bend: boolean;
  /** It lies exactly where it should: nothing but its limbs are looked for. */ readonly fixed: boolean;
  /** Our own eyes are put in, for they act. (Not said: unless the model has some that are things by themselves.) */
  readonly eyes?: boolean;
  /** What colour the model has at a place on its pictures (false: that is not known). */ readonly colour?: (material: number, u: number, v: number, out: THREE.Color) => boolean;
  /** What the rig does (tideStrain.ts): where a skin of one piece would be drawn out too far by it, its weights are let run into each other more. */
  readonly moments?: readonly Moment[];
}
export interface FitReport {
  triangles: number; points: number;
  /** How its limbs were held. */ held: Held[];
  /** What it was pulled out or pressed to along one axis beside the other two, to be as ours is there: 0 across, 1 up, 2 front to back; and so many times. (Only what has no limbs.) */ stretched: { readonly axis: 0 | 1 | 2; readonly times: number } | null;
  /** How far the middle point and the 95th of a hundred are from our grey body (m), what share of them are further than is good, and by which joints. */
  middle: number; most: number; astray: number; readonly far: { joint: string; share: number }[];
  /** The share of its points that took their weights from their neighbours. */ flowed: number;
  /** What it consists of; and which of those are held stiff, being small. */ things: number; stiff: number;
  /** Joints that only a thing of its own may have, and there is none. */ readonly still: string[];
  /** Ours are put in; how much of what it has there is of another colour than its skin (0..1): eyes that are painted on, and neither look nor blink; and whether our lids have that of its skin: none may have been found. */ eyes: boolean; painted: number; lids: boolean;
  /** By how much at the most its top was levelled, if it is stood on, and its bark pressed back behind the light round its rim (m). */ evened: number; pressed: number;
  /** It was cut into the pieces the rig goes to. */ cut: boolean;
  readonly warnings: string[];
}
/** A surface in the bind pose, its points numbered by the rig's joints, four of them to each. `ours`: it is of the grey body, and its colour is in its points. */
export interface Sheet {
  readonly P: Float32Array; readonly N: Float32Array; readonly F: Uint32Array; readonly J: Uint16Array; readonly W: Float32Array;
  readonly more: readonly Extra[]; readonly runs: readonly Run[]; readonly ours: boolean;
}
/** A skin. */
export interface Fitted { readonly sheets: readonly Sheet[]; readonly report: FitReport }

const V = (): THREE.Vector3 => new THREE.Vector3();

// ---- 0 what is in the file

export function readLoose(gltf: Pick<GLTF, 'scene'> & { parser?: GLTF['parser'] }): Loose {
  const meshes: THREE.Mesh[] = [], notes: string[] = []; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry.getAttribute('position')) meshes.push(m); });
  if (!meshes.length) throw new Error('there is no mesh in the file');
  const P: number[] = [], L: number[] = [], F: number[] = [], runs: Run[] = [], names = new Map<string, number>(), v = V(), l = V(), u = V();
  for (const m of meshes) for (const [name, a] of Object.entries(m.geometry.attributes)) if (/^(uv\d?|color)$/.test(name)) names.set(name, Math.max(names.get(name) ?? 0, a.itemSize));
  const more = [...names].map(([name, size]) => ({ name, size, data: [] as number[] }));
  for (const m of meshes) {
    const { geometry: g } = m, from = P.length / 3, at = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : at.count, flip = m.matrixWorld.determinant() < 0, looks = g.getAttribute('normal'),
      turn = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), bones = (m as THREE.SkinnedMesh).isSkinnedMesh ? m as THREE.SkinnedMesh : null;
    bones?.skeleton.update();
    for (let i = 0; i < at.count; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z); l.set(0, 0, 0);
      if (looks) { l.fromBufferAttribute(looks, i); if (bones) { bones.applyBoneTransform(i, l.add(u.fromBufferAttribute(at, i))); l.sub(bones.applyBoneTransform(i, u)); } l.applyMatrix3(turn).normalize(); }
      L.push(l.x, l.y, l.z); for (const e of more) { const a = g.getAttribute(e.name); for (let k = 0; k < e.size; k++) e.data.push(a ? k < a.itemSize ? a.getComponent(i, k) : 1 : e.name === 'color' ? 1 : 0); }
    }
    const groups = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }], all = [m.material].flat();
    for (const { start, count, materialIndex = 0 } of groups) { const begin = F.length;
    for (let i = start; i + 2 < Math.min(n, start + count); i += 3) { const [a, b, c] = [0, 1, 2].map(k => from + (ix ? ix.getX(i + k) : i + k)); if (flip) F.push(a, c, b);
    else F.push(a, b, c); } runs.push({ from: begin, to: F.length, material: gltf.parser?.associations.get(all[materialIndex] ?? all[0])?.materials ?? -1 }); }
  }
  if (!F.length) throw new Error('its mesh is empty'); let whole = thingsOf(P, F); const crumbs = crumbsOf(P, F, whole);
  if (crumbs.size) {
    const to = new Int32Array(P.length / 3).fill(-1), all = P.length / 3; let n = 0; for (let i = 0; i < all; i++) if (!crumbs.has(whole.thing[i])) to[i] = n++;
    const sift = (list: number[], size: number): void => { for (let i = 0; i < all; i++) if (to[i] >= 0) for (let k = 0; k < size; k++) list[to[i] * size + k] = list[i * size + k]; list.length = n * size; }; let f = 0;
    for (const [i, r] of runs.entries()) { const from = f; for (let k = r.from; k < r.to; k += 3) if (to[F[k]] >= 0) for (let c = 0; c < 3; c++) F[f++] = to[F[k + c]]; runs[i] = { ...r, from, to: f }; } F.length = f;
    sift(P, 3); sift(L, 3); for (const e of more) sift(e.data, e.size); whole = thingsOf(P, F);
  }
  const { same, thing, things, size } = whole;
  const points = Float32Array.from(P), faces = Uint32Array.from(F); let surface = new Surface(points, facings(points, faces, same), faces);
  if (surface.volume < 0) {
    for (let i = 0; i < faces.length; i += 3) { const k = faces[i + 1]; faces[i + 1] = faces[i + 2]; faces[i + 2] = k; } surface.dispose(); surface = new Surface(points, facings(points, faces, same), faces);
    notes.push('It was inside out, and has been turned.');
  }
  // (some files have it the wrong way round, or not at all)
  const { N } = surface, look = Float32Array.from(L), agree = (i: number): number => look[i] * N[i] + look[i + 1] * N[i + 1] + look[i + 2] * N[i + 2]; let sum = 0;
  for (let i = 0; i < look.length; i += 3) sum += agree(i); if (sum < 0) for (let i = 0; i < look.length; i++) look[i] = -look[i];
  for (let i = 0; i < look.length; i += 3) if (agree(i) < -.2 || !(look[i] || look[i + 1] || look[i + 2])) for (let k = 0; k < 3; k++) look[i + k] = N[i + k];
  return { P: points, N, F: faces, look, more: more.map(e => ({ name: e.name, size: e.size, data: Float32Array.from(e.data) })), runs: runs.filter(r => r.to > r.from), same, thing, things, surface, size, notes, crumbs: crumbs.size };
}
/** One point in one place, however many the file has there; and what hangs together by those. */
function thingsOf(P: readonly number[], F: readonly number[]): Pick<Loose, 'same' | 'thing' | 'things' | 'size'> {
  const box = new THREE.Box3(), v = V(); for (let i = 0; i < P.length; i += 3) box.expandByPoint(v.fromArray(P, i)); const size = box.getSize(v).length(); if (!(size > 0)) throw new Error('its mesh is empty');
  const count = P.length / 3, same = new Uint32Array(count), first = new Map<string, number>(), fine = 2e5 / size;
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(P[i * 3] * fine)},${Math.round(P[i * 3 + 1] * fine)},${Math.round(P[i * 3 + 2] * fine)}`, at = first.get(key); if (at === undefined) first.set(key, i); same[i] = at ?? i;
  }
  const up = Uint32Array.from({ length: count }, (_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < F.length; i += 3) { const a = root(same[F[i]]); up[root(same[F[i + 1]])] = a; up[root(same[F[i + 2]])] = root(a); }
  const numbers = new Map<number, number>(), thing = Uint32Array.from({ length: count }, (_, i) => { const r = root(same[i]); let n = numbers.get(r); if (n === undefined) numbers.set(r, n = numbers.size); return n; });
  return { same, thing, things: numbers.size, size };
}
/** What a generator drops beside a model: small things that touch nothing and hang in the air. (A buckle or a tooth is as small, but it is on something, or in it.) */
function crumbsOf(P: readonly number[], F: readonly number[], { thing, things, size }: Pick<Loose, 'thing' | 'things' | 'size'>): Set<number> {
  const out = new Set<number>(); if (things < 2) return out; const boxes = Array.from({ length: things }, () => new THREE.Box3()), at = V(), n = V(); thing.forEach((t, v) => boxes[t].expandByPoint(at.fromArray(P, v * 3)));
  const small = boxes.map(b => b.getSize(at).length() < size * .03), least = small.map(() => Infinity); if (!small.includes(true) || !small.includes(false)) return out;
  const points = Float32Array.from(P), rest = Uint32Array.from(F.filter((_, i) => !small[thing[F[i - i % 3]]])), body = new Surface(points, facings(points, rest), rest);
  thing.forEach((t, v) => { if (!small[t] || least[t] < 0) return; at.fromArray(points, v * 3); const hit = body.near(at.x, at.y, at.z, 0, 1, 0, size, -2)!; least[t] = body.facing(hit, n).dot(at.sub(hit.at)) < 0 ? -1 : Math.min(least[t], hit.d); });
  body.dispose(); least.forEach((d, t) => { if (small[t] && d > size * .0015) out.add(t); }); return out;
}

// ---- 1 its place

/** Turned every way it might be, brought to our size, and laid over the grey body; the best of them drawn in closer; and the best of those. `from`: that is already nearly it. */
export function place(spec: RigSpec, model: Loose, from?: THREE.Matrix4): Placed {
  const shell = shellOf(spec), { size } = shell, uneven = !rigPlan(spec).limbs.length, near = (list: readonly Try[]): Found[] => list.map(({ matrix, odd }) => {
    const m = matrix.clone(), stance = new Stance(spec, uneven, 700), how = (at: THREE.Matrix4): Found => {
      const there = moved(model, at), miss = stance.miss(there, size * .06), far = distances(shell, there), of = grown(at), found = { matrix: at, odd, miss, big: _b.setFromArray(there.P).getSize(_v).length() / size - 1,
        // (the more it has to be stretched, the less likely it is meant to lie like that)
        score: uneven ? (miss + far.reduce((s, d) => s + Math.min(1, d / (size * .06)) ** 2, 0) / far.length) * (.5 + .5 * Math.max(...of) / Math.min(...of)) : miss, unsure: false, lost: miss > BARE || (miss > BARE * .6 && far[far.length >> 1] > size * FAR) };
      there.dispose(); return found;
    };
    const before = uneven ? how(matrix) : null;
    for (const [n, r] of [.12, .06, .035].entries()) {
      const there = moved(model, m); if (n === 0) stance.guess(there, size * .09); stance.settle(there, size * r, n ? 10 : 14); m.premultiply(stance.placed().invert()); stance.settled(); there.dispose();
    }
    // (a thing without limbs has nothing to be held by: a hat whose brim lies otherwise than ours is blown up till the two meet somewhere. Then all of it is too big, and it lay better as it was.)
    const after = how(m); return before && before.score < after.score && after.big > Math.max(.06, before.big) ? before : after;
  });
  const first = from ? [{ matrix: from, odd: 1 }] : ways(shell, model, UPRIGHT); let done = near(first); const best = (): void => { done.sort((a, b) => (a.score + .01) * a.odd - (b.score + .01) * b.odd); };
  // (nearly every file stands, lies or is upside down: only if none of that is anything it is tried leaning as well)
  best(); if (!from && done[0].miss > .05) { done = [...done, ...near(ways(shell, model, LEANING))]; best(); }
  // (one that is lost has been drawn to whatever it met first: better it stands there in its full height, for somebody to move)
  if (!from && done[0].lost) return { matrix: first[0].matrix, miss: done[0].miss, unsure: false, lost: true };
  // (several of them may have come to the same place)
  const turned = (m: THREE.Matrix4): THREE.Quaternion => { const q = new THREE.Quaternion(); m.decompose(V(), q, V()); return q; }, [{ matrix, miss, lost }] = done,
    other = done.find(d => turned(d.matrix).angleTo(turned(matrix)) > .35);
  return { matrix, miss, lost, unsure: !uneven && !!other && other.miss < miss * 1.25 + .004 };
}
/** Where it has come to: how well that is, our skin asked and its own; and how much better than the others it has to be, to be believed. */
interface Found extends Placed { readonly score: number; readonly odd: number; /** By how much all of it is bigger than the grey body (0: just as big). */ readonly big: number }
/** How far places all over the model are from our skin (m), the nearest first. */
function distances(shell: Shell, model: Surface): number[] {
  const n = V(); return model.spread(400).map(p => { model.facing(p, n).normalize(); return shell.surface.near(p.at.x, p.at.y, p.at.z, n.x, n.y, n.z, shell.size * .3, .3)?.d ?? Infinity; }).sort((a, b) => a - b);
}
/** One way it may lie; and how much better than the others that has to be, to be believed. */
interface Try { readonly matrix: THREE.Matrix4; readonly odd: number }
/** What may be up in a file: one of its axes; or something between them. */
const UPS = [0, 1, -1].flatMap(x => [1, 0, -1].flatMap(y => [0, 1, -1].map(z => new THREE.Vector3(x, y, z)))).filter(v => v.lengthSq() > 0), UPRIGHT = UPS.filter(v => v.lengthSq() < 1.5), LEANING = UPS.filter(v => v.lengthSq() > 1.5);
/** The best four of all the ways it may be turned with one of these up. */
function ways(shell: Shell, model: Loose, ups: readonly THREE.Vector3[]): Try[] {
  const { surface: grey, size, box } = shell, { surface: skin } = model, reach = size * .12, ours = grey.spread(240), all = skin.spread(240), open = all.filter(p => skin.seen(p)),
    theirs = open.length < 60 ? all : open, back = new THREE.Quaternion(), p = V(), q = V();
  const mid = (l: typeof ours): THREE.Vector3 => l.reduce((s, p) => s.add(p.at), V()).divideScalar(l.length), a = mid(theirs), b = mid(ours),
    wide = (l: typeof ours, m: THREE.Vector3): number => Math.sqrt(l.reduce((s, p) => s + p.at.distanceToSquared(m), 0) / l.length), facing = (s: Surface, l: typeof ours): THREE.Vector3[] => l.map(p => s.facing(p, V()).normalize()),
    n = facing(grey, ours), m = facing(skin, theirs);
  // Two guesses at how big it is and where its middle lies: by how its skin is spread about, and by the box round it. The one is out for a thing with a brim or a foot, the other for one with crumbs about it.
  const spread: Seat = { a, b, k: wide(ours, b) / wide(theirs, a) }, boxed = (turn: THREE.Quaternion): Seat => {
    const e = _m.makeRotationFromQuaternion(turn).elements, { P } = model, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i += 3) for (let c = 0; c < 3; c++) { const v = e[c] * P[i] + e[c + 4] * P[i + 1] + e[c + 8] * P[i + 2]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
    const from = new THREE.Vector3(...lo), to = new THREE.Vector3(...hi); return { a: from.clone().add(to).multiplyScalar(.5).applyQuaternion(back.copy(turn).invert()), b: box.getCenter(V()), k: size / to.sub(from).length() };
  };
  const misses = (turn: THREE.Quaternion, { a, b, k }: Seat, every: number): number => {
    back.copy(turn).invert(); let sum = 0, of = 0;
    for (let j = 0; j < ours.length; j += every, of++) {
      p.copy(ours[j].at).sub(b).divideScalar(k).applyQuaternion(back).add(a); q.copy(n[j]).applyQuaternion(back); const hit = skin.near(p.x, p.y, p.z, q.x, q.y, q.z, reach / k, .3);
      sum += hit ? (hit.d * k / reach) ** 2 : 1;
    }
    for (let j = 0; j < theirs.length; j += every, of++) {
      p.copy(theirs[j].at).sub(a).applyQuaternion(turn).multiplyScalar(k).add(b); q.copy(m[j]).applyQuaternion(turn); const hit = grey.near(p.x, p.y, p.z, q.x, q.y, q.z, reach, .3);
      sum += hit ? (hit.d / reach) ** 2 : 1;
    }
    return sum / of;
  };
  // Which way is up is as a rule as the file has it: there has to be a good reason for another. (And a log is the same from all sides: then as it came is as good as any.)
  const rough = ups.flatMap(up => Array.from({ length: 24 }, (_, y) => {
    const turn = new THREE.Quaternion().setFromAxisAngle(_Y, y / 24 * Math.PI * 2).multiply(back.setFromUnitVectors(p.copy(up).normalize(), _Y)),
      odd = (up.lengthSq() > 1.5 ? 2 : up.y === 1 ? 1 : 1.3) + .04 * Math.min(y, 24 - y) / 12;
    return [spread, boxed(turn)].map(seat => ({ turn, seat, odd, miss: (misses(turn, seat, 3) + .02) * odd }));
  }).flat()).sort((x, y) => x.miss - y.miss).slice(0, 24);
  const fine = rough.map(o => ({ ...o, miss: (misses(o.turn, o.seat, 1) + .02) * o.odd })).sort((x, y) => x.miss - y.miss), few: typeof fine = [];
  for (const t of fine) if (few.length < 4 && t.miss < fine[0].miss * 1.6 + .02 && few.every(f => f.turn.angleTo(t.turn) > .45)) few.push(t);
  return few.map(({ turn, odd, seat: { a, b, k } }) => ({ odd, matrix: new THREE.Matrix4().compose(b.clone().sub(a.clone().multiplyScalar(k).applyQuaternion(turn)), turn, V().setScalar(k)) }));
}
/** This place of the model comes to that of the rig, and it is made so many times as big. */
interface Seat { readonly a: THREE.Vector3; readonly b: THREE.Vector3; readonly k: number }
/** The model's skin, over there. */
function moved(model: Loose, m: THREE.Matrix4): Surface {
  const P = new Float32Array(model.P.length), N = new Float32Array(P.length), n = new THREE.Matrix3().getNormalMatrix(m), v = V();
  for (let i = 0; i < P.length; i += 3) { v.fromArray(model.P, i).applyMatrix4(m).toArray(P, i); v.fromArray(model.N, i).applyMatrix3(n).normalize().toArray(N, i); } return new Surface(P, N, model.F);
}
/** How many times as big a thing is made along the rig's own axes: across, up, and front to back. */
export function grown(m: THREE.Matrix4): readonly [number, number, number] { const e = m.elements, along = (i: number): number => Math.hypot(e[i], e[i + 4], e[i + 8]); return [along(0), along(1), along(2)]; }
/** Where it lies once it has been helped along by hand: all of that about the middle of the grey body. */
export function nudged(spec: RigSpec, placed: THREE.Matrix4, n: Nudge): THREE.Matrix4 {
  const { box } = shellOf(spec), mid = box.getCenter(V()), rad = Math.PI / 180, turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(n.tilt * rad, n.turn * rad, n.roll * rad, 'YXZ'));
  return new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z).premultiply(new THREE.Matrix4().compose(mid.clone().add(_v.set(n.side, n.up, n.front)), turn, V().setScalar(n.size))).multiply(placed);
}

// ---- 2, 3, 4: a skin of it

export function fit(spec: RigSpec, model: Loose, placed: THREE.Matrix4, options: FitOptions = { bend: true, fixed: false }): Fitted {
  const plan = rigPlan(spec), shell = shellOf(spec), { size } = shell, { own, apart, eyes, round, stood } = handoff(spec.id), { table } = plan, count = model.P.length / 3, joints = table.length;
  const report: FitReport = { triangles: model.F.length / 3, points: new Set(model.same).size, held: [], stretched: null, middle: 0, most: 0, astray: 0, far: [], flowed: 0, things: model.things, stiff: 0, still: [], eyes: false, painted: 0, lids: false, evened: 0, pressed: 0, cut: false, warnings: [...model.notes] };
  // How it stands.
  let at = placed.clone(), here = moved(model, at); const stance = new Stance(spec, !plan.limbs.length); let moves: THREE.Matrix4[] | null = null;
  if (options.bend && plan.limbs.length) {
    stance.guess(here, size * .09);
    for (const r of [.08, .05, .03]) { stance.settle(here, size * r, 12, options.fixed); if (!options.fixed) { at = stance.placed().invert().multiply(at); stance.settled(); here.dispose(); here = moved(model, at); } }
    report.held = stance.told(here, size * .06); moves = stance.moves();
  }
  if (!plan.limbs.length) {
    const of = grown(at), times = of.map((v, i) => v / Math.sqrt(of[(i + 1) % 3] * of[(i + 2) % 3])), axis = times.reduce((a, t, i) => Math.abs(Math.log(t)) > Math.abs(Math.log(times[a])) ? i : a, 0) as 0 | 1 | 2; report.stretched = { axis, times: times[axis] };
  }

  // Its points, one in one place; and who is next to whom.
  const ones = [...new Set(model.same)], number = new Int32Array(count).fill(-1); ones.forEach((v, i) => { number[v] = i; }); const next: number[][] = ones.map(() => []);
  {
    const seen = new Set<number>();
    for (let i = 0; i < model.F.length; i += 3) for (let k = 0; k < 3; k++) {
      const a = number[model.same[model.F[i + k]]], b = number[model.same[model.F[i + (k + 1) % 3]]]; if (a === b) continue; const key = Math.min(a, b) * ones.length + Math.max(a, b);
      if (!seen.has(key)) { seen.add(key); next[a].push(b); next[b].push(a); }
    }
  }

  const looks = model.look.slice(), turn = new THREE.Matrix3().getNormalMatrix(at); for (let i = 0; i < looks.length; i += 3) _v.fromArray(looks, i).applyMatrix3(turn).normalize().toArray(looks, i);
  if (stood) { const Q = here.P.slice(); report.evened = level(Q, looks, stood, .2); report.pressed = clear(Q, stood); here.dispose(); here = new Surface(Q, facings(Q, model.F, model.same), model.F); }
  let W = new Float32Array(ones.length * joints), P: Float32Array = here.P, look: Float32Array = looks, off = new Float32Array(ones.length), sure = new Uint8Array(ones.length);
  // What moves by itself (an eye, a lid, a float on its rope, the bell in its cage) can only do so in a model where it is a thing by itself. There all of it goes with its joint; where
  // it is one with what is behind it, it is asked what is behind it, as if we had nothing there either. (Both lids in one: they go with the upper, for that is the one that blinks.)
  const plain = own.length ? shellOf(spec, own) : shell, mine = own.map(id => plan.index.get(id)!), alone = new Int32Array(model.things).fill(-1), eyed = new Int32Array(ones.length).fill(-1);
  // First against the grey body held as the model is; then, bent into the bind pose by what came of that, against the grey body as it is bound.
  for (let round = 0; round < (moves ? 2 : 1); round++) {
    const N = round ? facings(P, model.F, model.same) : here.N, reach = size * .05, bound = round || !moves; off = new Float32Array(ones.length); sure = new Uint8Array(ones.length); W = new Float32Array(ones.length * joints);
    const ask = (from: Shell, who: readonly number[], hidden = false): void => {
      const all = hidden ? from.whole : from.surface, body = bound ? all : held(from, all, moves!);
      for (const i of who) {
        const o = ones[i] * 3, hit = body.near(P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2], size * .3, .45), d = hit ? hit.d : size * .3; off[i] = from === shell ? d : Math.min(off[i], d);
        W.fill(0, i * joints, (i + 1) * joints); sure[i] = 0; if (!hit || hit.d > reach) continue;
        sure[i] = 1; for (const [k, share] of [hit.a, hit.b, hit.c].entries()) { const c = body.F[hit.face * 3 + k] * 4; for (let q = 0; q < 4; q++) W[i * joints + from.J[c + q]] += from.W[c + q] * share; }
      }
      if (body !== all) body.dispose();
    };
    ask(shell, [...ones.keys()]); if (model.things > 1) hides(model, ones, off, who => ask(shell, who, true), W, sure, joints); eyed.fill(-1);
    for (const S of eyes.length ? ['l', 'r'] : []) {
      // (the tip of a tusk may come up before an eye: of all that lies there the largest piece is the face)
      const list = mine.filter(j => /^(eye|lid|squint)/.test(table[j].id) && table[j].id.endsWith(S)), there = ones.map((_, i) => list.reduce((s, j) => s + W[i * joints + j], 0) > .4); for (const i of largest(there, next)) eyed[i] = plan.index.get(`eye_${S}`)!;
    }
    if (mine.length) {
      if (!round) {
        const all = new Float64Array(model.things), sums = mine.map(() => new Float64Array(model.things));
        ones.forEach((v, i) => { all[model.thing[v]]++; mine.forEach((j, m) => { sums[m][model.thing[v]] += W[i * joints + j]; }); });
        all.forEach((n, t) => {
          let most = 0, sum = 0; sums.forEach((s, m) => { const share = s[t] * (/^squint/.test(own[m]) ? .7 : 1); sum += s[t]; if (share > most) { most = share; alone[t] = mine[m]; } });
          if (sum < n * .6) alone[t] = -1;
        });
        report.still.push(...own.filter((_, m) => !alone.includes(mine[m])));
      }
      ones.forEach((v, i) => { const j = alone[model.thing[v]]; if (j >= 0) { W.fill(0, i * joints, (i + 1) * joints); W[i * joints + j] = 1; sure[i] = 1; } });
      ask(plain, [...ones.keys()].filter(i => alone[model.thing[ones[i]]] < 0 && mine.some(j => W[i * joints + j] > 0)));
    }
    if (!apart) {
      strays(plan.limbs.map(l => [plan.index.get(l.upper)!, ...plan.below[plan.index.get(l.upper)!]]), W, joints, sure, next, model, ones); flow(W, joints, sure, next, here.P, ones);
      smooth(W, joints, next, 3); stiffen(model, ones, W, joints, here.P, size * .1, round ? report : null);
    }
    if (moves) [P, look] = bent(here.P, looks, W, joints, moves, model.same, number);
  }
  if (moves) plant(plan.limbs.filter(l => l.fold > 0).map(l => [plan.index.get(l.end)!, ...plan.below[plan.index.get(l.end)!]]), P, W, joints, model.same, number, shell.box.min.y);

  // Our eyes go in unless it has some that can move: things by themselves. (Painted ones are covered. They look at nothing.)
  const made = mine.some(j => /^eye/.test(table[j].id) && alone.includes(j)), about = eyes.length && options.colour ? along(seats(spec, eyed, P, ones), next, P, ones, eyeSize(spec)).far : null, N = about ? facings(P, model.F, model.same) : P,
    plainly = (i: number): boolean => { const o = ones[i] * 3, hit = shell.surface.near(P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2], size * .05, .3); return !!hit && round.includes(shell.part[hit.face]); }, face = about ? complexion(model, eyed, number, about, plainly, options.colour!) : null;
  report.painted = face?.painted ?? 0; report.lids = !!face; report.eyes = options.eyes ?? (eyes.length > 0 && !made); if (report.eyes) sink(spec, P, eyed, model.same, number, next, ones);

  // How well it lies.
  const far = [...off].sort((a, b) => a - b), limit = size * .035, by = new Map<number, number>(); report.middle = far[far.length >> 1]; report.most = far[Math.floor(far.length * .95)]; let astray = 0;
  off.forEach((d, i) => { if (d <= limit) return; astray++; let best = 0; for (let j = 1; j < joints; j++) if (W[i * joints + j] > W[i * joints + best]) best = j; by.set(best, (by.get(best) ?? 0) + 1); });
  report.astray = astray / ones.length; report.flowed = 1 - sure.reduce((s, v) => s + v, 0) / ones.length;
  report.far.push(...[...by].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([j, k]) => ({ joint: table[j].id, share: k / ones.length })));
  if (apart) { const sheets = [goesApart(spec, shell, model, P, look, report), ...ours(spec, apart).map(o => reaching(o, shell, here))]; here.dispose(); report.triangles = sheets.reduce((sum, o) => sum + o.F.length / 3, 0); return { sheets, report }; }
  here.dispose();
  const sheet = (): Sheet => {
    const [J4, W4] = four(W, joints, ones.length), J = new Uint16Array(count * 4), Wv = new Float32Array(count * 4);
    for (let v = 0; v < count; v++) { const i = number[model.same[v]]; for (let k = 0; k < 4; k++) { J[v * 4 + k] = J4[i * 4 + k]; Wv[v * 4 + k] = W4[i * 4 + k]; } }
    return { P, N: look, F: model.F, J, W: Wv, more: model.more, runs: model.runs, ours: false };
  };
  if (options.moments?.length) for (let pass = 0; pass < 3; pass++) { const { points } = strain(spec, sheet(), options.moments, size); if (!relax(W, joints, next, Float32Array.from(ones, v => points[v]))) break; }
  const sheets = [sheet(), ...report.eyes ? ours(spec, eyes, face?.skin) : []]; report.triangles = sheets.reduce((sum, o) => sum + o.F.length / 3, 0); return { sheets, report };
}
/** How big our eyes are (m, from the middle). */
function eyeSize(spec: RigSpec): number {
  const plan = rigPlan(spec), { surface: { P, F }, J, part } = shellOf(spec); let r = 0; part.forEach((name, f) => { if (name === 'eye') r = Math.max(r, _v.fromArray(P, F[f * 3] * 3).distanceTo(_w.setFromMatrixPosition(plan.bind.get(plan.table[J[F[f * 3] * 4]].id)!))); }); return r;
}
/** Where the skin round our eyes is looked for: from what the model has in their place. One that was made without eyes, as it should be, may have nothing there at all: its face lies behind ours. Then it is whatever comes nearest to them. */
function seats(spec: RigSpec, eyed: Int32Array, P: Float32Array, ones: readonly number[]): number[] {
  const has = [...eyed.keys()].filter(i => eyed[i] >= 0); if (has.length) return has; const { bind } = rigPlan(spec), reach = eyeSize(spec) * 1.15, at = ['eye_l', 'eye_r'].map(id => V().setFromMatrixPosition(bind.get(id)!));
  return [...ones.keys()].filter(i => { _v.fromArray(P, ones[i] * 3); return at.some(eye => eye.distanceTo(_v) < reach); });
}
/** Where our eyes are to go, what the model has is pressed in behind them; and the skin round that goes along, less and less, so that it ends in a socket and not in rags. */
function sink(spec: RigSpec, P: Float32Array, eyed: Int32Array, same: Uint32Array, number: Int32Array, next: readonly number[][], ones: readonly number[]): void {
  const plan = rigPlan(spec), deep = eyeSize(spec) * .8, wide = deep * .6, by = new Float32Array(ones.length * 3), there = [...eyed.keys()].filter(i => eyed[i] >= 0), { far, from } = along(there, next, P, ones, wide);
  for (const i of there) { _w.setFromMatrixPosition(plan.bind.get(plan.table[eyed[i]].id)!); const d = _v.fromArray(P, ones[i] * 3).sub(_w).length(); if (d > deep) _v.multiplyScalar(deep / d - 1).toArray(by, i * 3); }
  for (let v = 0; v < same.length; v++) { const i = number[same[v]]; if (from[i] < 0) continue; const k = 1 - ease(0, wide, far[i]); for (let c = 0; c < 3; c++) P[v * 3 + c] += by[from[i] * 3 + c] * k; }
}
/** A face with so much of another colour than its skin where our eyes are to be has eyes painted on it. (Half of what lies there may be eyelid.) */
export const PAINTED = .1;
/** What colour the skin round our eyes has, for our lids to have it too; and how much of what lies where the eyes will be has another. `near`: how far each point is from there (m), if it is near; `plain`: there
 * is nothing there but plain skin on our own body. If it has eyes painted on it they may be larger than ours, or a little lower: what hangs together with them in the same colours, on plain skin, is `eyed`
 * then as well. (His snout is as pale as the white of an eye.) Null: nothing round there has a colour that is known. */
function complexion(model: Loose, eyed: Int32Array, number: Int32Array, near: Float64Array, plain: (point: number) => boolean, colour: NonNullable<FitOptions['colour']>): { skin: THREE.Color; painted: number } | null {
  const uv = model.more.find(e => e.name === 'uv'), own = model.more.find(e => e.name === 'color'), faces: { at: number[]; c: number[]; eye: boolean }[] = [], c = new THREE.Color();
  for (const r of model.runs) for (let i = r.from; i < r.to; i += 3) {
    const t = [0, 1, 2].map(k => model.F[i + k]), at = t.map(v => number[model.same[v]]), mean = (e: Extra, k: number): number => t.reduce((s, v) => s + e.data[v * e.size + k], 0) / 3;
    if (!at.every(v => Number.isFinite(near[v])) || !colour(r.material, uv ? mean(uv, 0) : 0, uv ? mean(uv, 1) : 0, c)) continue;
    // (as the eye sees it: a step in the dark counts for as much as one in the light)
    if (own) { c.r *= mean(own, 0); c.g *= mean(own, 1); c.b *= mean(own, 2); } faces.push({ at, c: c.convertLinearToSRGB().toArray(), eye: at.every(v => eyed[v] >= 0) });
  }
  const there = faces.filter(f => f.eye), round = faces.filter(f => !f.eye && f.at.every(v => eyed[v] >= 0 || plain(v))), of = round.length > 8 || !there.length ? round : there; if (!of.length) return null;
  const skin = [0, 1, 2].map(k => of.map(f => f.c[k]).sort((x, y) => x - y)[of.length >> 1]), apart = (x: readonly number[], y: readonly number[]): number => Math.max(...x.map((v, k) => Math.abs(v - y[k])));
  const paint = there.filter(f => apart(f.c, skin) > .17), painted = there.length ? paint.length / there.length : 0;
  if (painted >= PAINTED) for (let more = true, left = round.filter(f => apart(f.c, skin) > .17 && paint.some(p => apart(p.c, f.c) < .07)); more;) {
    more = false; left = left.filter(f => { const eye = f.at.map(v => eyed[v]).find(j => j >= 0); if (eye === undefined) return true; for (const v of f.at) eyed[v] = eye; more = true; return false; });
  }
  return { skin: new THREE.Color().fromArray(skin).convertSRGBToLinear(), painted };
}
/** Pieces of the grey body, as they are, to go with a model. `lids`: these in another colour. */
function ours(spec: RigSpec, parts: readonly string[], lids?: THREE.Color): Sheet[] {
  if (!parts.length) return []; const body = greyBody(spec), g = body.geometry(), index = g.index!.array, F: number[] = []; for (const p of body.pieces) if (parts.includes(p.part)) for (let i = p.from; i < p.to; i++) F.push(index[i]);
  const paint = g.getAttribute('color'); if (lids) for (const p of body.pieces) if (p.part === 'lid') for (let i = p.from; i < p.to; i++) paint.setXYZ(index[i], lids.r, lids.g, lids.b);
  const used = [...new Set(F)], to = new Map(used.map((v, i) => [v, i])),
    take = (name: string, n: number): number[] => { const a = g.getAttribute(name); return used.flatMap(v => Array.from({ length: n }, (_, k) => a.getComponent(v, k))); };
  const sheet: Sheet = { P: Float32Array.from(take('position', 3)), N: Float32Array.from(take('normal', 3)), F: Uint32Array.from(F, v => to.get(v)!), J: Uint16Array.from(take('skinIndex', 4)),
    W: Float32Array.from(take('skinWeight', 4)), more: [{ name: 'color', size: 3, data: Float32Array.from(take('color', 3)) }], runs: [{ from: 0, to: F.length, material: -1 }], ours: true };
  g.dispose(); return [sheet];
}

/** The grey body's outside, held as the model is. */
function held(shell: Shell, of: Surface, moves: readonly THREE.Matrix4[]): Surface {
  const { P, N, F } = of, Q = new Float32Array(P.length), M = new Float32Array(P.length), m = new THREE.Matrix4(), v = V();
  for (let i = 0; i < P.length / 3; i++) { mix(m, moves, shell.J, shell.W, i * 4); v.fromArray(P, i * 3).applyMatrix4(m).toArray(Q, i * 3); v.fromArray(N, i * 3).transformDirection(m).toArray(M, i * 3); } return new Surface(Q, M, F);
}
function mix(out: THREE.Matrix4, moves: readonly THREE.Matrix4[], J: ArrayLike<number>, W: ArrayLike<number>, at: number): THREE.Matrix4 {
  const e = out.elements; e.fill(0); for (let k = 0; k < 4; k++) { const w = W[at + k]; if (!w) continue; const m = moves[J[at + k]].elements; for (let i = 0; i < 16; i++) e[i] += m[i] * w; } return out;
}

/** Of a model that is made of things as ours is, some are half hidden: an eyeball in its socket, an arm that begins in the chest. Such a thing lies nowhere near what is seen of
 * ours, and all along what is not: it is asked about that. */
function hides(model: Loose, ones: readonly number[], off: Float32Array, ask: (who: readonly number[]) => void, W: Float32Array, sure: Uint8Array, joints: number): void {
  const lists: number[][] = Array.from({ length: model.things }, () => []); ones.forEach((v, i) => lists[model.thing[v]].push(i));
  const was = off.slice(), w = W.slice(), s = sure.slice(), mean = (of: Float32Array, list: readonly number[]): number => list.reduce((sum, i) => sum + of[i], 0) / list.length; ask([...ones.keys()]);
  for (const list of lists) if (mean(off, list) > .35 * mean(was, list)) for (const i of list) { off[i] = was[i]; sure[i] = s[i]; W.set(w.subarray(i * joints, (i + 1) * joints), i * joints); }
}
/** A spot of one limb in the middle of something else is a mistake, wherever it came from: whoever stands there is asked again by way of his neighbours. */
function strays(limbs: readonly (readonly number[])[], W: Float32Array, joints: number, sure: Uint8Array, next: readonly number[][], model: Loose, ones: readonly number[]): void {
  if (!limbs.length) return; const of = new Uint8Array(sure.length);
  of.forEach((_, i) => { if (!sure[i]) { of[i] = 255; return; } limbs.forEach((list, l) => { let s = 0; for (const j of list) s += W[i * joints + j]; if (s > .5) of[i] = l + 1; }); });
  const seen = new Uint8Array(sure.length), spots: { of: number; list: number[]; touches: boolean; thing: number }[] = [];
  for (let i = 0; i < of.length; i++) { if (seen[i] || of[i] === 255) continue; const list = [i]; seen[i] = 1; let touches = false;
  for (let k = 0; k < list.length; k++) for (const n of next[list[k]]) { if (of[n] !== of[i]) touches = true;
  else if (!seen[n]) { seen[n] = 1; list.push(n); } } spots.push({ of: of[i], list, touches, thing: model.thing[ones[i]] }); }
  const most = new Map<number, number>(); for (const s of spots) most.set(s.of, Math.max(most.get(s.of) ?? 0, s.list.length));
  for (const s of spots) if (s.touches && s.list.length < most.get(s.of)! * (s.of ? .3 : .08)) for (const i of s.list) sure[i] = 0;
}

/** Whoever has no weights takes them from the nearest along the skin who has; and then settles between his neighbours. */
function flow(W: Float32Array, joints: number, sure: Uint8Array, next: readonly number[][], P: Float32Array, ones: readonly number[]): void {
  const starts = [...sure.keys()].filter(i => sure[i]); if (!starts.length) throw new Error('none of it lies anywhere near the grey body: turn it, bring it to size and try again');
  const { from } = along(starts, next, P, ones);
  // (a thing no part of which is near us goes with whatever of ours is nearest to it)
  const lost = [...from.keys()].filter(i => from[i] < 0);
  if (lost.length) {
    const at = V(), b = V(); let best = 0, least = Infinity; for (const i of lost) at.add(_v.fromArray(P, ones[i] * 3)); at.divideScalar(lost.length);
    for (const i of starts) { const d = b.fromArray(P, ones[i] * 3).distanceToSquared(at); if (d < least) { least = d; best = i; } } for (const i of lost) from[i] = best;
  }
  const open = [...sure.keys()].filter(i => !sure[i]); for (const i of open) for (let j = 0; j < joints; j++) W[i * joints + j] = W[from[i] * joints + j];
  smooth(W, joints, next, 60, open);
}
/** How far it is to each point along the skin from the nearest of these (m), and which that is; no further than `most`. */
function along(starts: readonly number[], next: readonly number[][], P: Float32Array, ones: readonly number[], most = Infinity): { far: Float64Array; from: Int32Array } {
  const far = new Float64Array(ones.length).fill(Infinity), from = new Int32Array(ones.length).fill(-1), heap = new Heap(); for (const i of starts) { far[i] = 0; from[i] = i; heap.push(0, i); }
  for (;;) {
    const top = heap.pop(); if (!top) return { far, from }; const [d, i] = top; if (d > far[i]) continue;
    for (const n of next[i]) {
      const a = ones[i] * 3, b = ones[n] * 3, go = d + Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); if (go < far[n] && go <= most) { far[n] = go; from[n] = from[i]; heap.push(go, n); }
    }
  }
}
/** Of all the points for which this is so, the most that hang together. */
function largest(so: readonly boolean[], next: readonly number[][]): number[] {
  const seen = new Uint8Array(so.length); let most: number[] = [];
  for (let i = 0; i < so.length; i++) { if (!so[i] || seen[i]) continue; const list = [i]; seen[i] = 1; for (let k = 0; k < list.length; k++) for (const n of next[list[k]]) if (so[n] && !seen[n]) { seen[n] = 1; list.push(n); } if (list.length > most.length) most = list; } return most;
}
/** Each between itself and its neighbours, so many times over. */
function smooth(W: Float32Array, joints: number, next: readonly number[][], times: number, only?: readonly number[]): void {
  const who = only ?? [...next.keys()], now = new Float32Array(who.length * joints);
  for (let t = 0; t < times; t++) {
    who.forEach((i, a) => {
      const o = a * joints, n = next[i]; for (let j = 0; j < joints; j++) now[o + j] = 0; for (const b of n) for (let j = 0, q = b * joints; j < joints; j++) now[o + j] += W[q + j];
      const k = n.length ? .5 / n.length : 0, own = n.length ? .5 : 1; for (let j = 0, q = i * joints; j < joints; j++) now[o + j] = now[o + j] * k + W[q + j] * own;
    });
    who.forEach((i, a) => { W.set(now.subarray(a * joints, (a + 1) * joints), i * joints); });
  }
}
/** Where it is drawn out too far, and a little round that, each is let run into its neighbours more: the way from one joint to the other is made longer. False: there is no such place. */
function relax(W: Float32Array, joints: number, next: readonly number[][], drawn: Float32Array): boolean {
  let much = drawn.map(k => THREE.MathUtils.clamp((k - 2.5) / 5, 0, 1)); if (!much.some(k => k > .1)) return false;
  for (let ring = 0; ring < 4; ring++) much = much.map((k, i) => next[i].reduce((m, n) => Math.max(m, much[n] * .85), k)); const who = [...much.keys()].filter(i => much[i] > .05), was = W.slice();
  for (let t = 0; t < 6; t++) { was.set(W); smooth(W, joints, next, 1, who); for (const i of who) for (let j = 0, o = i * joints; j < joints; j++) W[o + j] = was[o + j] + (W[o + j] - was[o + j]) * much[i]; } return true;
}
/** A small thing that touches nothing (a float, a buckle, a tooth) keeps its shape: all of it goes as the mean of it would. */
function stiffen(model: Loose, ones: readonly number[], W: Float32Array, joints: number, P: Float32Array, small: number, report: FitReport | null): void {
  if (model.things < 2) return; const lists: number[][] = Array.from({ length: model.things }, () => []); ones.forEach((v, i) => lists[model.thing[v]].push(i)); const box = new THREE.Box3(); let n = 0;
  for (const list of lists) {
    box.makeEmpty(); for (const i of list) box.expandByPoint(_v.fromArray(P, ones[i] * 3)); if (box.getSize(_v).length() > small) continue; n++; const mean = new Float64Array(joints);
    for (const i of list) for (let j = 0; j < joints; j++) mean[j] += W[i * joints + j] / list.length; for (const i of list) for (let j = 0; j < joints; j++) W[i * joints + j] = mean[j];
  }
  if (report) report.stiff = n;
}

/** Out of the pose it was made in, into ours: where its points are, and which way they look. */
function bent(P: Float32Array, look: Float32Array, W: Float32Array, joints: number, moves: readonly THREE.Matrix4[], same: Uint32Array, number: Int32Array): [Float32Array, Float32Array] {
  const out = new Float32Array(P.length), turned = new Float32Array(P.length), m = new THREE.Matrix4(), e = m.elements;
  for (let v = 0; v < same.length; v++) {
    e.fill(0); const o = number[same[v]] * joints; for (let j = 0; j < joints; j++) { const w = W[o + j]; if (w > 1e-4) moves[j].elements.forEach((x, i) => { e[i] += x * w; }); } const k = 1 / e[15]; for (let i = 0; i < 16; i++) e[i] *= k;
    // (what turns a point back by the inverse turns the way it looks by the transpose)
    const [x, y, z] = look.subarray(v * 3, v * 3 + 3); _v.set(e[0] * x + e[1] * y + e[2] * z, e[4] * x + e[5] * y + e[6] * z, e[8] * x + e[9] * y + e[10] * z).normalize().toArray(turned, v * 3);
    if (same[v] === v) _v.fromArray(P, v * 3).applyMatrix4(m.invert()).toArray(out, v * 3); else out.copyWithin(v * 3, same[v] * 3, same[v] * 3 + 3);
  }
  return [out, turned];
}
/** The soles of its feet on the ground, exactly: that is the one place where a hand's breadth is seen. */
function plant(feet: readonly (readonly number[])[], P: Float32Array, W: Float32Array, joints: number, same: Uint32Array, number: Int32Array, ground: number): void {
  for (const list of feet) {
    let low = Infinity; const share = (v: number): number => { let s = 0; const o = number[v] * joints; for (const j of list) s += W[o + j]; return s; };
    for (let v = 0; v < same.length; v++) if (same[v] === v && share(v) > .9) low = Math.min(low, P[v * 3 + 1]); if (!Number.isFinite(low)) continue;
    for (let v = 0; v < same.length; v++) P[v * 3 + 1] += (ground - low) * share(same[v]);
  }
}

/** The four that have the most of each point. */
function four(W: Float32Array, joints: number, n: number): [Uint16Array, Float32Array] {
  const J4 = new Uint16Array(n * 4), W4 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const o = i * joints; let sum = 0;
    for (let k = 0; k < 4; k++) {
      let best = -1, most = .008;
      for (let j = 0; j < joints; j++) { const w = W[o + j]; if (w > most && !(k > 0 && J4[i * 4] === j) && !(k > 1 && J4[i * 4 + 1] === j) && !(k > 2 && J4[i * 4 + 2] === j)) { most = w; best = j; } }
      if (best < 0) break; J4[i * 4 + k] = best; W4[i * 4 + k] = most; sum += most;
    }
    for (let k = 0; k < 4; k++) W4[i * 4 + k] /= sum || 1; if (!sum) W4[i * 4] = 1;
  }
  return [J4, W4];
}

// ---- a thing that goes to pieces

/** A log flies apart in six wedges, a coconut in four. One skin over all of it would be drawn out between them like dough: so it is cut where the grey one is, each part is given to its own
 * piece alone, and the raw faces the cut leaves open are ours. Things that lie on a heap have no such borders: there each triangle goes whole with whichever is nearest. */
function goesApart(spec: RigSpec, shell: Shell, model: Loose, P: Float32Array, N: Float32Array, report: FitReport): Sheet {
  const plan = rigPlan(spec), { table } = plan, wedges = borders(spec, shell), out = { P: [] as number[], N: [] as number[], F: [] as number[], J: [] as number[], more: model.more.map(() => [] as number[]) },
    runs: Run[] = [], wide = [6, ...model.more.map(e => e.size)].reduce((s, n) => s + n, 0);
  report.cut = true;
  const point = (v: number): Float64Array => {
    const p = new Float64Array(wide); for (let k = 0; k < 3; k++) { p[k] = P[v * 3 + k]; p[3 + k] = N[v * 3 + k]; } let o = 6;
    for (const e of model.more) { for (let k = 0; k < e.size; k++) p[o++] = e.data[v * e.size + k]; } return p;
  };
  const put = (p: Float64Array, joint: number): number => {
    out.P.push(p[0], p[1], p[2]); const l = Math.hypot(p[3], p[4], p[5]) || 1; out.N.push(p[3] / l, p[4] / l, p[5] / l); out.J.push(joint); let o = 6;
    model.more.forEach((e, i) => { for (let k = 0; k < e.size; k++) out.more[i].push(p[o++]); }); return out.J.length - 1;
  };
  const part = (poly: Float64Array[], a: number, side: 1 | -1): Float64Array[] => {
    const x = Math.cos(a), z = -Math.sin(a), away = (p: Float64Array): number => side * (p[0] * x + p[2] * z), keep: Float64Array[] = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], d = away(p), e = away(q); if (d >= 0) keep.push(p); if (d >= 0 !== e >= 0) { const t = d / (d - e); keep.push(p.map((v, k) => v + (q[k] - v) * t)); }
    });
    return keep;
  };
  const known = new Map<number, number>(), near = (v: Float64Array): number => { const hit = shell.surface.near(v[0], v[1], v[2], v[3], v[4], v[5], shell.size, -2); return hit ? shell.J[shell.surface.F[hit.face * 3] * 4] : 0; };
  for (const run of model.runs) {
    const from = out.F.length;
    for (let i = run.from; i < run.to; i += 3) {
      const tri = [0, 1, 2].map(k => model.F[i + k]), corner = tri.map(point); let mid: Float64Array;
      if (!wedges) {
        mid = corner[0].map((v, k) => (v + corner[1][k] + corner[2][k]) / 3);
        const joint = near(mid), at = tri.map((v, k) => { const key = v * table.length + joint; let n = known.get(key); if (n === undefined) known.set(key, n = put(corner[k], joint)); return n; });
        out.F.push(at[0], at[1], at[2]); continue;
      }
      for (const w of wedges) {
        // (a wedge is less than half of the whole: what is right of its one border and left of its other)
        const poly = part(part(corner, w.from, 1), w.to, -1); if (poly.length < 3) continue;
        const at = poly.map(p => {
          const k = corner.indexOf(p); if (k < 0) return put(p, w.joint); const key = tri[k] * table.length + w.joint; let n = known.get(key); if (n === undefined) known.set(key, n = put(p, w.joint)); return n;
        });
        for (let k = 1; k + 1 < at.length; k++) out.F.push(at[0], at[k], at[k + 1]);
      }
    }
    if (out.F.length > from) runs.push({ from, to: out.F.length, material: run.material });
  }
  const n = out.J.length, J = new Uint16Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { J[i * 4] = out.J[i]; W[i * 4] = 1; }
  return { P: Float32Array.from(out.P), N: Float32Array.from(out.N), F: Uint32Array.from(out.F), J, W, more: model.more.map((e, i) => ({ name: e.name, size: e.size, data: Float32Array.from(out.more[i]) })), runs, ours: false };
}
/** Our raw faces reach to our own skin: over a slimmer model they would stand out of it, and under a thicker bark they would leave a gap. So each point of them goes as far out from the axis, and at the top and the
 * foot as far up and down, as the model does there; and stays a hair inside. */
function reaching(raw: Sheet, { surface: ours, box, size }: Shell, skin: Surface): Sheet {
  const P = raw.P.slice(), hair = size * .002, { min, max } = box, tall = max.y - min.y, from = V(), way = V();
  // (from outside in, and beside the seam: a ray along that would find its way between two pieces)
  const out = (s: Surface, x: number, y: number, z: number, dx: number, dy: number, dz: number): number => Math.max(...[-.004, .003].map(e => size - s.reach(from.set(x + dx * size + dz * e, y + dy * size + e, z + dz * size - dx * e), way.set(-dx, -dy, -dz))));
  for (let i = 0; i < P.length; i += 3) {
    const [x, y, z] = raw.P.subarray(i, i + 3), d = Math.hypot(x, z), at = THREE.MathUtils.clamp(y, min.y + tall * .03, max.y - tall * .03), up = y > max.y - tall * .05 ? 1 : y < min.y + tall * .05 ? -1 : 0; let k = 1;
    if (d > size * .01) { const a = out(ours, 0, at, 0, x / d, 0, z / d), b = out(skin, 0, at, 0, x / d, 0, z / d); if (a > 0 && b > 0) k = THREE.MathUtils.clamp((b - hair) / a, .5, 1.8); } P[i] *= k; P[i + 2] *= k;
    if (up) { const a = out(ours, x * .99, 0, z * .99, 0, up, 0), b = out(skin, P[i] * .99, 0, P[i + 2] * .99, 0, up, 0); if (Number.isFinite(a) && Number.isFinite(b)) P[i + 1] += up * THREE.MathUtils.clamp(b - hair - a, -tall * .2, tall * .2); }
  }
  return { ...raw, P };
}
/** Where the pieces of a thing meet that is made in wedges round +Y: from which bearing to which each of them goes (0: +Z, a quarter turn: +X). Null if it is not. */
export function borders(spec: RigSpec, shell: Shell): { joint: number; from: number; to: number }[] | null {
  const { P, F } = shell.surface, at = new Map<number, { lo: number; hi: number }>(), plan = rigPlan(spec), far = shell.box.max.x * .4;
  for (const v of new Set(F)) { const j = shell.J[v * 4], x = P[v * 3], z = P[v * 3 + 2]; if (Math.hypot(x, z) < far) continue;
  const o = plan.bind.get(plan.table[j].id)!.elements, own = Math.atan2(o[12], o[14]), a = Math.atan2(Math.sin(Math.atan2(x, z) - own), Math.cos(Math.atan2(x, z) - own)), w = at.get(j);
  if (!w) at.set(j, { lo: a, hi: a });
  else { w.lo = Math.min(w.lo, a); w.hi = Math.max(w.hi, a); } }
  const list = [...at].map(([joint, w]) => { const o = plan.bind.get(plan.table[joint].id)!.elements, own = Math.atan2(o[12], o[14]); return { joint, from: own + w.lo, to: own + w.hi }; }),
    round = list.reduce((s, w) => s + w.to - w.from, 0);
  if (list.length < 3 || Math.abs(round - Math.PI * 2) > .25 || list.some(w => w.to - w.from > 3)) return null;
  // (each goes a hair into the next: they meet in the middle of that)
  list.sort((a, b) => a.from - b.from);
  return list.map((w, i) => {
    const before = list[(i + list.length - 1) % list.length], after = list[(i + 1) % list.length], near = (a: number, b: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) / 2;
    return { joint: w.joint, from: near(w.from, before.to), to: near(w.to, after.from) };
  });
}

/** The least first. */
class Heap {
  private readonly d: number[] = []; private readonly v: number[] = [];
  get size(): number { return this.d.length; }
  push(d: number, v: number): void { const { d: D, v: X } = this; let i = D.length; D.push(d); X.push(v); while (i > 0) { const up = (i - 1) >> 1; if (D[up] <= d) break; D[i] = D[up]; X[i] = X[up]; i = up; } D[i] = d; X[i] = v; }
  pop(): [number, number] | null {
    const { d: D, v: X } = this; if (!D.length) return null; const top: [number, number] = [D[0], X[0]], d = D.pop()!, v = X.pop()!, n = D.length;
    if (n) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= n) break; if (k + 1 < n && D[k + 1] < D[k]) k++; if (D[k] >= d) break; D[i] = D[k]; X[i] = X[k]; i = k; } D[i] = d; X[i] = v; } return top;
  }
}

const _Y = new THREE.Vector3(0, 1, 0), _v = V(), _w = V(), _m = new THREE.Matrix4(), _b = new THREE.Box3();
