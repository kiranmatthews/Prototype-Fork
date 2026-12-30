import * as THREE from 'three';
import { KING } from '../levels/king-tide';
import type { V3 } from './tideBones';
import { place, type Loose, type Placed } from './tideFit';
import type { Plain } from './tideHandoff';
import { BUOY_AT, greyPiece, type SetId } from './tidePropRock';
import type { RigSpec } from './tideProxy';
import { Body, FOOT, HAND, LOW, RIM, SEAT, SET, TRIANGLES, tryPiece, WALKED, type SetPiece, type SetReport } from './tideSet';

// WHAT WHOEVER MODELS THE BEACH HAS TO KNOW of each piece of it, the grey ones as files to model over, and how a model that came in some size and turned some way is
// brought to where the grey one is. For the review page and the guide: none of this is in the game. What a model may not do is checked when it is loaded (tideSet.ts), by the
// same numbers as are said here.

interface Told { /** Triangles to ask a generator for. */ readonly budget: number; readonly what: string;
  /** What to say of it to whoever draws it, for a generator to make it from; nothing where that is no good: it makes one thing at a time, and nothing as thin as a cord. Those are made by hand. */ readonly draw: string;
  readonly seen: string; readonly rules: readonly string[]; }
const m = (v: number): string => `${Math.abs(v).toFixed(2)} m`, cm = (v: number): string => `${Math.round(v * 100)} cm`;
const ON_SAND = [`It lies on the sand, sunk in a little. The sand slopes away outside of the logs, so take the heights of the grey one.`,
  `Nothing of it higher than ${m(LOW)} over the flat sand: when the sea comes in all of this has to be gone.`,
  `Nothing of it nearer to the middle of the beach than ${m(WALKED[0])} to the sides and ${m(WALKED[1])} up and down: there the player walks, and he would go through it.`];
const { rock: ROCK, sea: SEA } = KING;
const NOTES: Readonly<Record<SetId, Told>> = {
  rock: { budget: 15000, what: 'A stump of layered rock with a clean round table on it, three taller stacks close behind that and a low one on either side. His throne of three logs stands in the middle of the table. In the last round the player lands on it, and the finale begins there.',
    draw: 'A big stump of layered sea rock, grey with a touch of violet, as the waves have cut it: five uneven slabs one on the other, and on top a clean, level, round, bare table with a plain pale edge all round. Close behind the table three taller stacks of the same rock, and to the left and to the right of it a low stump. Three thin pale lines run round all of it where the sea has stood; below the lowest it is dark and green with weed. Nothing stands or lies on the table.',
    seen: 'From the front and above, in every round. As the sea rises less of it is left: 4.8 m of it stand out at first, 3 m in the flood and 1.8 m in the race. Never from behind.',
    rules: [`The table: level at ${m(ROCK.top)} over the origin, to within ${cm(HAND)}, out to ${m(RIM.stood)} from the middle on every side, and bare. That is what is stood on, and the solid it stands for is ${m(ROCK.r)} in radius. Its edge is what the player jumps at: make it plain.`,
      `In front (+Z) nothing higher than ${m(RIM.low)} stands out more than ${cm(RIM.out)} past that edge: it would hide it, or catch whoever falls.`,
      `Its foot goes down to ${m(FOOT)} under the origin on every side: into the sand in front, and under the lowest sea at the sides.`,
      `The three pale lines are where the sea has stood, at 0.6, ${SEA.flood} and ${SEA.race} m. The sea comes back to the upper two: keep them there, or leave them out.`] },
  boulders: { budget: 3000, what: 'Six blocks that have broken off the rock and lie at its foot, to the left and to the right of it.', draw: '', seen: 'In the opening, the first round and the ending, half in the water.', rules: [...ON_SAND, 'All six are one file, each where the grey one lies.'] },
  trunk_left: { budget: 3000, what: 'A bleached dead tree as the sea throws it up, with three stubs of branches.', draw: 'A dead tree as the sea throws it up, lying on its side: a thick trunk, bent once, bleached to a pale grey-brown, sawn or broken off at both ends, with three stubs of branches. No bark, no leaves, no roots.',
    seen: 'At the left edge of the picture, in the opening, the first round and the ending.', rules: ON_SAND },
  trunk_right: { budget: 2000, what: 'A smaller one, with one branch.', draw: 'A small dead tree as the sea throws it up, lying on its side: a trunk, bent once, bleached to a pale grey-brown, broken off at both ends, with one stub of a branch. No bark, no leaves, no roots.', seen: 'At the right edge of the picture, seldom.', rules: ON_SAND },
  planks: { budget: 800, what: 'Three planks and two branches, each by itself, all over the beach.', draw: '', seen: 'Small, in the opening, the first round and the ending.', rules: [...ON_SAND, 'All five are one file, each where the grey one lies.'] },
  net: { budget: 3000, what: 'A torn fishing net over a stake, with six corks on the line where it ends.', draw: '', seen: 'At the right edge of the picture, in the opening, the first round and the ending.', rules: [...ON_SAND, 'A net on a flat card with a cut-out picture will do. Give that material two sides.'] },
  bank: { budget: 2000, what: 'A bare hump of sand, far out. The sea takes him there, and he sits on it and slaps his belly to no purpose.', draw: 'A low, bare hump of sand, level in the middle and running out thin all round: dry and pale on top, wet and darker towards its edge. Nothing grows or lies on it.',
    seen: 'Small, behind the rock, in the opening and the ending. The last picture of him is there.',
    rules: [`Its origin is where he sits, the middle of its top: level at 0 to within ${cm(HAND)}, out to ${m(SEAT)}, and bare.`, `Its edge goes down to ${m(FOOT - KING.bank[1])} under the origin on every side: that is under the lowest sea.`, 'The colour of the wet and the dry sand, as on the beach.'] },
  buoy: { budget: 1500, what: 'A fat buoy with a pole and a lamp on it. It lies on its side in the sand until the water comes. Then it gets up and swims, nodding, through all the rest of the fight.',
    draw: 'A fat old buoy, standing upright: a round belly, dark iron at the bottom, faded green round the middle and dirty white above; on it a thick white pole, and on that a dark lamp under a blunt lid. Chipped, and crusted with salt.',
    seen: 'At the left edge of the picture, all through the fight, from every side.',
    rules: ['Upright, its axis on the origin and the origin where it swims: 1.32 m wide, from 0.55 m under the origin to 1.72 m over it.', 'Its lamp is as thick as ours, 0.4 m or so: it rests on that when it lies.', 'No orange on it, and no cyan.'] },
};

export interface PieceInfo extends Told { readonly piece: SetPiece; readonly id: SetId; readonly name: string; readonly at: V3; readonly size: V3; readonly triangles: number; readonly box: { readonly min: V3; readonly max: V3 };
  /** The grey one hung on a single joint, for that is what a model can be measured against (tideFit.ts). It is no rig, and nobody is told that it is one. */ readonly body: RigSpec; }
/** The grey one by itself, round its own origin. (Whoever asks for it disposes of it.) */
export function greyMesh(piece: SetPiece): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const g = greyPiece(piece.id, piece.at), o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: `${piece.id}_grey`, vertexColors: true, roughness: .85, metalness: 0 })); g.computeBoundingBox(); o.name = `${piece.id}_grey`; o.castShadow = o.receiveShadow = true; return o;
}
let all: PieceInfo[] | null = null;
/** All the pieces there are, and what is to be said of each. */
export function setPieces(): readonly PieceInfo[] {
  const to = (v: THREE.Vector3): V3 => v.toArray().map(n => Math.round(n * 100) / 100) as unknown as V3;
  return all ??= SET.map(piece => {
    const { id, name } = piece, g = greyPiece(id, piece.at); g.computeBoundingBox(); g.dispose(); const { min, max } = g.boundingBox!;
    return { ...NOTES[id], piece, id, name, at: id === 'buoy' ? BUOY_AT : piece.at, size: to(max.clone().sub(min)), triangles: g.getAttribute('position').count / 3, box: { min: to(min), max: to(max) },
      body: { id, name, joints: (['root', 'bone'] as const).map((kind, i) => ({ id: kind, parent: i ? 'root' : null, kind, head: [0, 0, 0], tail: [0, 1, 0], front: [0, 0, 1] })), proxy: build => { build.solid(id, greyPiece(id, piece.at), '#ffffff', 'bone'); } } };
  });
}
/** The grey one as a GLB to model over: metres, Y up, the player on the side of +Z; and everything that is said of it here, which a modelling program shows with it. */
export async function exportPiece(id: SetId): Promise<ArrayBuffer> {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'), info = setPieces().find(p => p.id === id)!, mesh = greyMesh(info.piece), root = new THREE.Group(); root.name = `${id}_piece`; root.add(mesh);
  root.userData = { piece: id, name: info.name, units: 'metres', up: '+Y', front: '+Z', standsAt: info.at, size: info.size, box: info.box, budget: info.budget, most: TRIANGLES, bones: 'none', what: info.what, seen: info.seen, rules: info.rules };
  try { return await new GLTFExporter().parseAsync(root, { binary: true }) as ArrayBuffer; } finally { mesh.geometry.dispose(); mesh.material.dispose(); }
}
/** What is said of all of them, to go along with them. */
export const readAll = (): string => ['King Tide   /   The rock and the beach', '', 'Plain models without bones. Each GLB holds the grey one, round its own origin. Metres. +Y is up, and the player looks from +Z and from above.', `No model over ${TRIANGLES.toLocaleString('en-US')} triangles. No orange and no cyan on anything: those two colours belong to the fight.`, '',
  ...setPieces().flatMap(p => [`${p.id}: ${p.name}. ${p.size.map(v => v.toFixed(2)).join(' x ')} m, ${p.budget.toLocaleString('en-US')} triangles.`, `  ${p.what}`, ...p.rules.map(r => `  - ${r}`), '']), 'The guide is docs/KING_TIDE_SKINNING.md.', ''].join('\n');

// ---- a model of it that came in some size, turned some way

/** It is evened out by no more than this (m), and that a little past where it is stood on: what is further off is no table that has come out uneven, but something else. */
const EVEN = .4, PAST = .35;
/** What stands out in front of the rock is pressed back to so far past its edge, if it is no more than so much (m). */
const BACK = RIM.out - .12, STICKS = .9;
/** A table ends where it is so much lower or higher than in its middle; what stands behind it may come in over its edge by so much; and is pressed back to so far outside of that (m). */
const DROP = .3, IN = .6, CLEAR = .1;

/** Laid over the grey one. And if it is stood on: that brought to its height, under the middle, and as wide as it has to be. */
export function seat({ body, piece: { stood } }: PieceInfo, model: Loose): Placed {
  const placed = place(body, model); if (placed.lost || !stood) return placed; const { x, y, z, r, least } = tableOf(new Body([solid(moved(model, placed.matrix))]), stood.top); if (!r) return placed;
  // (as wide as ours, and where its edge comes in furthest there is still room for whoever stands there)
  const k = THREE.MathUtils.clamp(Math.max((stood.edge ?? r) / r, (stood.reach + .1) / least), .8, 1.3);
  return { ...placed, matrix: new THREE.Matrix4().makeTranslation(0, stood.top - y, 0).multiply(new THREE.Matrix4().makeScale(k, 1, k)).multiply(new THREE.Matrix4().makeTranslation(-x, 0, -z)).multiply(placed.matrix) };
}
/** The round place on it that is about as high as this: its middle, its height, and how far out it goes before it falls away (0: there is none), all round and where that is least. */
function tableOf(body: Body, top: number): { x: number; y: number; z: number; r: number; least: number } {
  const ways = Array.from({ length: 48 }, (_, i) => i / 24 * Math.PI), rows = Array.from({ length: 160 }, (_, i) => .4 + i * .05), at = { x: 0, y: top, z: 0, r: 0, least: 0 };
  // From its middle out on every side to where it falls away (not where something stands on its edge); the circle through all of those; and again from the middle of that.
  for (let pass = 0; pass < 4; pass++) {
    const high = body.heights(ways.flatMap(a => rows.map(r => [at.x + Math.sin(a) * r, at.z + Math.cos(a) * r] as const))), near = high.filter((h, i) => i % rows.length < 16 && Math.abs(h - top) < 1.5).sort((a, b) => a - b), y = near[near.length >> 1]; if (y === undefined) return { ...at, r: 0 };
    const edge = ways.flatMap((a, i) => { const k = rows.findIndex((_r, k) => Math.abs(high[i * rows.length + k] - y) > DROP); return k < 0 || high[i * rows.length + k] > y ? [] : [[at.x + Math.sin(a) * rows[k], at.z + Math.cos(a) * rows[k]] as const]; }).filter(([a, b]) => !at.r || Math.abs(Math.hypot(a - at.x, b - at.z) - at.r) < .6);
    if (edge.length < 16) return { ...at, r: 0 }; const c = circle(edge); Object.assign(at, c, { y, least: edge.map(([a, b]) => Math.hypot(a - c.x, b - c.z)).sort((a, b) => a - b)[1] });
  }
  return at;
}
/** The circle that lies nearest to these places. */
function circle(at: readonly (readonly [number, number])[]): { x: number; z: number; r: number } {
  const n = at.length, mx = at.reduce((s, p) => s + p[0], 0) / n, mz = at.reduce((s, p) => s + p[1], 0) / n; let xx = 0, xz = 0, zz = 0, xw = 0, zw = 0, w = 0; for (const [a, b] of at) { const x = a - mx, z = b - mz, d = x * x + z * z; xx += x * x; xz += x * z; zz += z * z; xw += x * d; zw += z * d; w += d; }
  const det = 2 * (xx * zz - xz * xz) || 1, x = (xw * zz - zw * xz) / det, z = (zw * xx - xw * xz) / det; return { x: x + mx, z: z + mz, r: Math.sqrt(x * x + z * z + w / n) };
}
export interface Seated { readonly sheet: Plain; readonly report: SetReport; /** By how much at the most what is stood on was levelled, and what stood over its edge or out in front of it was pressed back (m). */ readonly evened: number; readonly pressed: number; }
/** The model where this puts it, and what is to be said of it there. `even`: what comes out of a generator is never quite level; what is stood on is made so, and is kept clear, and the rock in front of it. */
export function seated({ piece }: PieceInfo, model: Loose, m: THREE.Matrix4, even: boolean): Seated {
  const sheet = moved(model, m), { P, N } = sheet, { stood } = piece; let evened = 0, pressed = 0;
  // Where something stands up out of the table, on every bearing: from there on all of it goes outward, the last of the table as well.
  const wall = Array<number>(72).fill(Infinity), way = (i: number): number => (Math.round(Math.atan2(P[i], P[i + 2]) / Math.PI * 36) + 72) % 72;
  if (even && stood?.edge) for (let i = 0; i < P.length; i += 3) { const r = Math.hypot(P[i], P[i + 2]); if (P[i + 1] > stood.top + EVEN / 2 && r > stood.edge - IN && r < stood.edge + CLEAR) for (const k of [71, 0, 1]) { const at = (way(i) + k) % 72; wall[at] = Math.min(wall[at], r - .12); } }
  if (even && stood) for (let i = 0; i < P.length; i += 3) {
    const r = Math.hypot(P[i], P[i + 2]), up = P[i + 1] - stood.top; if (r < stood.reach + PAST && Math.abs(up) < EVEN && N[i + 1] > 0) { if (r < stood.reach) evened = Math.max(evened, Math.abs(up)); P[i + 1] = stood.top; if (N[i + 1] > .8) { N[i] = N[i + 2] = 0; N[i + 1] = 1; } }
    if (stood.edge === undefined) continue; let to = r;
    // (what stands behind the table; and what is in front of it, from a little below where that begins to matter, for triangles reach over that)
    if (up > -EVEN && r < stood.edge + CLEAR && r > wall[way(i)]) to = stood.edge + CLEAR; else if (up < EVEN && P[i + 1] > RIM.low - .5 && P[i + 2] > .1 * r && r > stood.edge + BACK && r < stood.edge + BACK + STICKS) to = stood.edge + BACK;
    if (to !== r) { pressed = Math.max(pressed, Math.abs(to - r)); P[i] *= to / r; P[i + 2] *= to / r; }
  }
  const own = solid(sheet), { report } = tryPiece(piece, own); own.geometry.dispose(); return { sheet, report, evened, pressed };
}
/** Its points, there. */
function moved(model: Loose, m: THREE.Matrix4): Plain {
  const P = new Float32Array(model.P.length), N = new Float32Array(P.length), turn = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3();
  for (let i = 0; i < P.length; i += 3) { v.fromArray(model.P, i).applyMatrix4(m).toArray(P, i); v.fromArray(model.look, i).applyMatrix3(turn).normalize().toArray(N, i); } return { P, N, F: model.F, more: model.more, runs: model.runs };
}
/** A shape to be measured. */
function solid({ P, F }: Plain): THREE.Mesh { return new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)).setIndex(new THREE.BufferAttribute(F, 1)), new THREE.MeshBasicMaterial()); }
