import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { BoneSet, TIDE_CONTRACT } from './tideBones';
import type { Fitted, Run, Sheet } from './tideFit';
import { rigPlan, type RigSpec } from './tideProxy';
import { handoff, LIMIT, role } from './tideRigNotes';
import { exportRig, greyBody } from './tideSkin';

// WHAT GOES OUT of the review page, and may come back: a rig's bind pose with all that is to be said of it, all of them in one archive, pictures of
// one to make a model from, and a fitted model as a file that the game takes as it is. None of this is in the game.

type Json = Record<string, unknown>;

// ---- a rig, to be modelled on

/** What is said of a rig and its joints inside its file. */
const notesOf = (spec: RigSpec): NonNullable<Parameters<typeof exportRig>[1]> => {
  const n = handoff(spec.id);
  return { rig: { name: spec.name, what: n.what, budget: n.budget, limit: LIMIT, squash: n.squash, holds: n.holds, seen: n.seen }, joints: Object.fromEntries(spec.joints.map(j => [j.id, { kind: role(j) }])) };
};
export const bindFile = (spec: RigSpec): Promise<ArrayBuffer> => exportRig(spec, notesOf(spec));
export const bindName = (spec: RigSpec): string => `${spec.id}-bind.glb`;
const sizes = new WeakMap<RigSpec, { readonly size: THREE.Vector3; readonly triangles: number }>();
/** How big it is (m), and of how many triangles its grey body is. */
export function measured(spec: RigSpec): { readonly size: THREE.Vector3; readonly triangles: number } {
  let m = sizes.get(spec); if (!m) { const body = greyBody(spec), g = body.geometry(); sizes.set(spec, m = { size: g.boundingBox!.getSize(new THREE.Vector3()), triangles: body.triangles }); g.dispose(); }
  return m;
}

const round = (v: number): number => Math.round(v * 1e4) / 1e4;
/** One rig's line in rigs.json. */
export function indexOf(spec: RigSpec): Json {
  const { size, triangles } = measured(spec), n = handoff(spec.id), k = spec.size ?? 1;
  return { id: spec.id, name: spec.name, file: bindName(spec), size: size.toArray().map(round), greyTriangles: triangles, askFor: n.budget, atOnce: n.many, what: n.what, squash: n.squash, holds: n.holds, seen: n.seen,
    ...(n.own.length ? { onlyIfSeparate: n.own } : {}), goesToPieces: !!n.apart,
    joints: spec.joints.map((j, index) => ({ index, name: j.id, parent: j.parent, kind: role(j), head: j.head.map(v => round(v * k)), tail: j.tail.map(v => round(v * k)) })) };
}
const README = (count: number): string => [
  'King Tide   /   Bind poses for skinning', '',
  `${count} rigs. Each GLB holds one skeleton with its sockets, and its grey body weighted to it, in the bind pose. Nothing in it moves: the game does that.`,
  'Metres. +Y is up, +Z is forward, +X is the character\'s left.', '',
  'A model WITHOUT bones, as Tripo and Meshy make them: do not rig it. Drop it on the review page, which fits it to the rig and gives it back as a file for the game.',
  'A model you weight yourself in Blender: keep every joint\'s name and place. Their order, their roll, the units and the way up do not matter.',
  'Paint trunk and head to the leaves (pelvis_vol, chest_vol, belly_vol, head_vol), not to the bones above them: only leaves squash. In the hinges of arms and legs: shoulder, elbow, wrist, knee.',
  'Eyes and lids are things of their own. Keep those of the grey body: they are weighted already.',
  'Never key or scale a bone. Paint nothing to the root or to a socket. Every point belongs to a joint, and to four at the most.', `No model over ${LIMIT.toLocaleString('en-US')} triangles. No orange and no cyan on anything: those two colours belong to the fight.`,
  'Export as GLB, without Draco.', '', 'rigs.json lists size, triangles, squash, sockets and every joint. The guide is docs/KING_TIDE_SKINNING.md.', ''].join('\n');
/** All of them, with an index and a word to go with it. `told`: how many are done. */
export async function archive(rigs: readonly RigSpec[], told: (done: number) => void = () => { /* nobody asks */ }): Promise<Uint8Array> {
  const { zipSync, strToU8 } = await import('three/examples/jsm/libs/fflate.module.js'), files: Record<string, Uint8Array> = {};
  for (const [i, spec] of rigs.entries()) { files[bindName(spec)] = new Uint8Array(await bindFile(spec)); told(i + 1); }
  // (a joint to a line)
  const index = JSON.stringify({ game: 'King Tide', contract: TIDE_CONTRACT, units: 'metres', up: '+Y', forward: '+Z', left: '+X', limit: LIMIT, rigs: rigs.map(indexOf) }, null,
    1).replace(/\[[^[\]{}"]*\]|\{\n\s*"index"[^}]*\}/g, s => s.replace(/\s+/g, ' '));
  files['rigs.json'] = strToU8(`${index}\n`); files['README.txt'] = strToU8(README(rigs.length)); return zipSync(files, { level: 4 });
}

// ---- pictures of it, to make a model from
//
// They go through an image model first, and what comes back is what the generator gets. So the four sides of a thing are on ONE sheet: drawn anew one by one they would come back as four
// different creatures. The sheet is cut up again here (`cut`), which is why it is written down where each of them stands on it.

/** How far up its arms are held in a picture for a generator (radians): there is to be daylight under them. An arm that lies on the belly in the picture grows on to it in the model, and
 * is drawn out into a wing whenever it is raised; the fitting brings it down again. */
export const OPEN = .5;
/** Round about (degrees, 0 in front of it, a quarter turn: its own left side). */
const SIDES = { front: 0, left: 90, back: 180, right: 270 } as const;
type SideOf = keyof typeof SIDES;
interface Shot { readonly name: string; readonly round: number; /** How far down it looks (degrees). */ readonly down: number; /** So many metres across. */ readonly wide: number }

/** A grey body as it stands in its pictures. What is raw inside of it is left out: that is seen only once it has broken. For a generator (`open`) its arms are up, and it has no eyes: those of a
 * generator are of one piece with the head and can neither look nor blink, so ours are put in, and any that are painted on would be seen beside them. */
export function posed(spec: RigSpec, open: boolean): { readonly set: BoneSet; readonly mesh: THREE.SkinnedMesh; readonly box: THREE.Box3 } {
  const set = new BoneSet(rigPlan(spec)), body = greyBody(spec), shape = body.geometry(), { eyes, apart } = handoff(spec.id), without = [...apart ?? [], ...open ? eyes : []], mesh = new THREE.SkinnedMesh(shape, new THREE.MeshLambertMaterial({ vertexColors: true })); mesh.frustumCulled = false;
  if (without.length) { const all = shape.index!.array; shape.setIndex(body.pieces.filter(p => !without.includes(p.part)).flatMap(p => Array.from(all.subarray(p.from, p.to)))); }
  set.object.add(mesh); mesh.bind(set.skeleton, new THREE.Matrix4()); set.begin(); if (open) for (const l of set.plan.limbs) if (l.fold < 0) set.turn(l.upper, 0, 0, l.upper.endsWith('_l') ? OPEN : -OPEN); set.commit(); set.snap(); set.object.updateMatrixWorld(true);
  return { set, mesh, box: new THREE.Box3().setFromObject(mesh, true) };
}
const gone = ({ set, mesh }: ReturnType<typeof posed>): void => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); set.dispose(); };

/** Where on the sheet each side stands: its middle, and from where to where it is cut out (shares of the sheet, from its upper left corner); and how many metres the sheet is across. In two rows or
 * all in one, whichever leaves them larger, with room between them: whoever draws them anew does not hit the same spot to the point. */
export function layout(box: THREE.Box3): { readonly wide: number; readonly at: Readonly<Record<SideOf, { readonly x: number; readonly y: number; readonly from: readonly [number, number]; readonly to: readonly [number, number] }>> } {
  const { x, y, z } = box.getSize(new THREE.Vector3()), GAP = .035, two = Math.max(x + z, 2 * y) / (1 - 3 * GAP), one = Math.max(2 * (x + z) / (1 - 5 * GAP), y / (1 - 2 * GAP)), rows = two <= one ? [['front', 'left'], ['back', 'right']] as const : [['front', 'left', 'back', 'right']] as const, wide = Math.min(two, one), at: Partial<Record<SideOf, unknown>> = {};
  rows.forEach((row, r) => {
    const widths = row.map(n => n === 'front' || n === 'back' ? x : z), gap = (wide - widths.reduce((s, w) => s + w, 0)) / (row.length + 1); let from = 0, left = gap;
    row.forEach((n, i) => { const to = i === row.length - 1 ? wide : left + widths[i] + gap / 2; at[n] = { x: (left + widths[i] / 2) / wide, y: (r + .5) / rows.length + (rows.length === 2 ? (r ? -1 : 1) * (wide - 2 * y) / 12 / wide : 0), from: [from / wide, r / rows.length], to: [to / wide, (r + 1) / rows.length] }; from = to; left += widths[i] + gap; });
  });
  return { wide, at: at as ReturnType<typeof layout>['at'] };
}

export interface Picture { readonly name: string; readonly picture: Blob }
const saved = (from: HTMLCanvasElement, name: string): Promise<Picture> => new Promise((done, no) => from.toBlob(b => { if (b) done({ name, picture: b }); else no(new Error('the picture could not be made')); }, 'image/png'));
const canvasOf = (w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] => { const o = document.createElement('canvas'); o.width = w; o.height = h; const c = o.getContext('2d', { willReadFrequently: true })!; c.imageSmoothingQuality = 'high'; return [o, c]; };

/** The pictures of a rig's grey body. `open`: as a generator is to have it, and with them what to say to whoever draws them; otherwise as it is bound. */
export async function portraits(spec: RigSpec, open: boolean, size?: number): Promise<Picture[]> {
  const body = posed(spec, open); try { return await pictures({ id: spec.id, object: body.set.object, box: body.box, above: handoff(spec.id).above, say: open ? words(spec) : '', one: open && !handoff(spec.id).above ? words(spec, true) : '' }, size); } finally { gone(body); }
}
/** Whatever has its pictures taken: how it stands there, how much room it takes up, whether it is looked down on, and what is to be said of it; and of the one picture of it at a slant, where that has to do for a generator that takes no more. (It need not have a rig.) */
export interface Sitter { readonly id: string; readonly object: THREE.Object3D; readonly box: THREE.Box3; readonly above: boolean; readonly say: string; readonly one?: string }
/** It, with nothing round it and no shadow under it: its four sides at one scale, one by one and on a sheet; at a slant, from a little above, or from well above what is looked down on; and that
 * from straight above as well. */
export async function pictures({ id, object, box, above, say, one = '' }: Sitter, size = 2048): Promise<Picture[]> {
  const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), out: Picture[] = [];
  const world = new THREE.Scene(), key = new THREE.DirectionalLight('#ffffff', 1.35), rim = new THREE.DirectionalLight('#ffffff', .6), eye = new THREE.OrthographicCamera(); world.background = new THREE.Color('#c3c8cb');
  try {
    renderer.setPixelRatio(1); renderer.setSize(size, size, false); world.add(object, new THREE.HemisphereLight('#ffffff', '#b9b9bd', 1.7), key, rim);
    const mid = box.getCenter(new THREE.Vector3()), [x, y, z] = box.getSize(new THREE.Vector3()).toArray(), far = Math.hypot(x, y, z), flat = Math.max(x, y, z) * 1.06, round = Math.max(y, Math.hypot(x, z)) * 1.05, sheet = layout(box), [all, c] = canvasOf(size);
    const shots: Shot[] = [...Object.entries(SIDES).map(([name, round]) => ({ name, round, down: 0, wide: flat })), { name: 'three-quarter', round: 35, down: above ? 38 : 13, wide: round }, ...(above ? [{ name: 'top', round: 0, down: 90, wide: flat }] : [])];
    c.fillStyle = `#${(world.background as THREE.Color).getHexString()}`; c.fillRect(0, 0, size, size);
    for (const { name, round: about, down, wide } of shots) {
      const a = THREE.MathUtils.degToRad(about), d = THREE.MathUtils.degToRad(down), half = wide / 2; Object.assign(eye, { left: -half, right: half, top: half, bottom: -half, near: far * .1, far: far * 4 }); eye.updateProjectionMatrix();
      eye.position.set(Math.sin(a) * Math.cos(d), Math.sin(d), Math.cos(a) * Math.cos(d)).multiplyScalar(far * 2).add(mid); eye.up.set(0, down === 90 ? 0 : 1, down === 90 ? -1 : 0); eye.lookAt(mid);
      // (the light goes round with the lens: every side is as plain as the front)
      key.position.set(Math.sin(a - .55), 1.1, Math.cos(a - .55)).multiplyScalar(far).add(mid); key.target.position.copy(mid); key.target.updateMatrixWorld();
      rim.position.set(Math.sin(a + 2.3), .8, Math.cos(a + 2.3)).multiplyScalar(far).add(mid); rim.target = key.target;
      renderer.render(world, eye); out.push(await saved(canvas, `${id}-${name}.png`)); if (!(name in SIDES)) continue;
      const to = sheet.at[name as SideOf], [w, h] = [about % 180 ? z : x, y].map(v => v * 1.03), px = size / wide, on = size / sheet.wide; c.drawImage(canvas, size / 2 - w * px / 2, size / 2 - h * px / 2, w * px, h * px, to.x * size - w * on / 2, to.y * size - h * on / 2, w * on, h * on);
    }
    if (!above) out.unshift(await saved(all, `${id}-sheet.png`)); for (const [name, text] of [['words', say], ['words-one', one]]) if (text) out.push({ name: `${id}-${name}.txt`, picture: new Blob([text], { type: 'text/plain' }) }); return out;
  } finally { object.removeFromParent(); renderer.dispose(); renderer.forceContextLoss(); }
}
/** What to say to an image model along with the picture of a rig; and of anything else. `one`: not with its sheet, but with the one picture of it at a slant, once the sheet has been drawn: that goes along, and they are to be one and the same. */
export const words = (spec: RigSpec, one = false): string => { const { what, above, eyes } = handoff(spec.id); return asks(what, above, rigPlan(spec).limbs.length > 0, eyes.length > 0, one); };
export function asks(what: string, above: boolean, arms = false, eyes = false, one = false): string {
  return [`Redraw this plain grey model as a finished piece of game art.`, '',
    one ? 'The picture shows one thing, seen at a slant. The other picture, that goes with it, is the finished sheet: the same thing from four sides, as it has been drawn already. Redraw only the grey one.' : above ? 'The picture shows one thing, seen at a slant from above.' : 'The picture is a sheet with four views of the same thing at one scale: its front, its left side, its back and its right side.',
    `What it is: ${what}`, '',
    `Keep: ${above || one ? 'the angle' : 'the four views, each where it stands on the sheet and as large as it is there'}, the pose, the proportions, the outline and the plain grey background. ${one ? 'And keep the likeness of the finished sheet: the same shapes, the same colours, and nothing on it that is not there. ' : above ? '' : 'All four have to show the very same thing. '}`.trim(),
    ...(arms ? ['Keep the arms where they are, with the background showing between them and the body. Nothing may join the two.'] : []),
    ...(eyes ? ['NO EYES. Smooth skin where they would be: nothing drawn, shut or hollow there. They are made apart and put in later.'] : []),
    'The look: Crash Bandicoot 4. Large, clear, sculpted cartoon shapes, hand-painted colour, soft even light. No single hairs or threads, and nothing thinner than a finger.',
    `Leave out: orange and cyan (in the game they have a meaning), writing, shadows on the ground, and everything that is not in ${one ? 'either picture' : 'the picture'}.`, ''].join('\n');
}
/** A sheet that has been drawn anew, of whatever size, back into its four sides: each on a square of its own, all at one scale. What is round it there goes on from its own edge: a background is seldom the same all over, and in one plain colour it would stand in a frame. */
export async function cut(spec: RigSpec, open: boolean, sheet: Blob): Promise<Picture[]> {
  const body = posed(spec, open), { wide, at } = layout(body.box), longest = Math.max(...body.box.getSize(new THREE.Vector3()).toArray()) * 1.12; gone(body);
  const image = await createImageBitmap(sheet), { width: w, height: h } = image; if (Math.abs(w / h - 1) > .04) throw new Error(`it is ${w} × ${h}, and the sheet was square: have it drawn as a square again, or cut it by hand`);
  const [all, a] = canvasOf(w, h); a.drawImage(image, 0, 0); image.close(); const size = Math.round(longest / wide * w);
  return Promise.all(Object.entries(at).map(([name, { x, y, from, to }]) => {
    const [one, c] = canvasOf(size), [fx, fy, tx, ty] = [from[0] * w, from[1] * h, to[0] * w, to[1] * h].map(Math.round), dx = Math.round(size / 2 - x * w), dy = Math.round(size / 2 - y * h);
    c.drawImage(all, fx, fy, tx - fx, ty - fy, fx + dx, fy + dy, tx - fx, ty - fy); outward(c, size, fx + dx + 3, fy + dy + 3, tx + dx - 3, ty + dy - 3); return saved(one, `${spec.id}-${name}.png`);
  }));
}
/** All that lies outside of these borders gets the colour of the nearest place on them, evened out along the edge, or every speck there would be drawn out into a line. */
function outward(c: CanvasRenderingContext2D, size: number, x0: number, y0: number, x1: number, y1: number): void {
  const [l, t, r, b] = [Math.max(0, x0), Math.max(0, y0), Math.min(size, x1) - 1, Math.min(size, y1) - 1], image = c.getImageData(0, 0, size, size), { data: D } = image, from = D.slice(), wide = Math.round(size * .02);
  /** Along one edge: at each place the mean of what is a little to both sides of it. */
  const edge = (n: number, at: (i: number) => number): Float64Array => {
    const sums = new Float64Array((n + 1) * 3), out = new Float64Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) sums[i * 3 + 3 + k] = sums[i * 3 + k] + from[at(i) + k];
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - wide), z = Math.min(n, i + wide + 1); for (let k = 0; k < 3; k++) out[i * 3 + k] = (sums[z * 3 + k] - sums[a * 3 + k]) / (z - a); } return out;
  };
  const pixel = (x: number, y: number): number => (y * size + x) * 4, across = r - l + 1, down = b - t + 1, top = edge(across, i => pixel(l + i, t)), foot = edge(across, i => pixel(l + i, b)), left = edge(down, i => pixel(l, t + i)), right = edge(down, i => pixel(r, t + i));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (x >= l && x <= r && y >= t && y <= b) continue; const u = Math.min(across - 1, Math.max(0, x - l)), v = Math.min(down - 1, Math.max(0, y - t)), [side, i] = y < t ? [top, u] : y > b ? [foot, u] : x < l ? [left, v] : [right, v], o = pixel(x, y); for (let k = 0; k < 3; k++) D[o + k] = side[i * 3 + k]; D[o + 3] = 255;
  }
  c.putImageData(image, 0, 0);
}
/** Several files in one. */
export async function together(files: readonly Picture[]): Promise<Uint8Array> {
  const { zipSync } = await import('three/examples/jsm/libs/fflate.module.js'), all: Record<string, Uint8Array> = {}; for (const f of files) all[f.name] = new Uint8Array(await f.picture.arrayBuffer());
  return zipSync(all, { level: 0 });
}

// ---- a fitted model
//
// The file is put together here, and not by three's exporter, for that would draw every picture anew and save it again:
// here a model's materials and pictures go over byte for byte, with all that is said of them.

interface GltfJson { materials?: Json[]; textures?: Json[]; samplers?: Json[]; images?: { bufferView?: number; uri?: string; mimeType?: string; name?: string }[];
  bufferViews?: { byteOffset?: number; byteLength: number }[]; extensionsUsed?: string[]; extensionsRequired?: string[] }

/** A fitted model on a rig's bones, as a GLB. `from`: the file it came in, for its materials. */
export function skinFile(spec: RigSpec, fitted: Fitted, from: From): ArrayBuffer {
  const plan = rigPlan(spec), out = new Glb();
  const nodes: Json[] = [{ name: `${spec.id}_rig`, children: [1, plan.table.length + 1], extras: { rig: spec.id, contract: TIDE_CONTRACT, units: 'metres' } }];
  // (`+ 1`: the joints come after the one that holds them all)
  plan.table.forEach((s, i) => {
    const { p, q } = plan.rest[i], children = plan.table.flatMap((_, k) => plan.parent[k] === i ? [k + 1] : []);
    nodes.push({ name: s.id, translation: p.toArray(), rotation: q.toArray(), ...(children.length ? { children } : {}) });
  });
  const binds = new Float32Array(plan.table.length * 16); plan.inverses.forEach((m, i) => m.toArray(binds, i * 16));
  const materials = materialsOf(from), grey = fitted.sheets.some(s => s.ours) ? materials.push({ name: `${spec.id}_ours`, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .7 } }) - 1 : -1;
  const primitives = fitted.sheets.flatMap(sheet => strokes(out, sheet, from, sheet.ours ? grey : undefined));
  nodes.push({ name: `${spec.id}_skin`, mesh: 0, skin: 0 });
  const pictures = picturesOf(out, from);
  return out.file({
    ...HEAD, nodes, meshes: [{ name: `${spec.id}_model`, primitives }], skins: [{ joints: plan.table.map((_, i) => i + 1), skeleton: 1, inverseBindMatrices: out.numbers(binds, 'MAT4') }],
    ...(materials.length ? { materials } : {}), ...pictures,
  });
}
/** A model without bones that has been brought to where it belongs, as a GLB: metres, Y up, its origin that of the grey one. */
export function plainFile(id: string, sheet: Plain, from: From): ArrayBuffer {
  const out = new Glb(), primitives = strokes(out, sheet, from), materials = materialsOf(from), pictures = picturesOf(out, from);
  return out.file({ ...HEAD, nodes: [{ name: id, mesh: 0, extras: { piece: id, units: 'metres' } }], meshes: [{ name: `${id}_model`, primitives }], ...(materials.length ? { materials } : {}), ...pictures });
}
/** A surface is drawn once for each material on it: of however many parts it came, all that is painted alike is one here. (All points of it have the same said of them: tideFit.ts, `readLoose`. And a program that numbers its materials means the same by two that differ in nothing but the name.) */
function joined({ F, runs }: Pick<Plain, 'F' | 'runs'>, from: From): { readonly material: number; readonly F: Uint32Array }[] {
  const list = ((from.parser?.json ?? {}) as GltfJson).materials ?? [], by = new Map<string, Run[]>(); for (const r of runs) { const key = JSON.stringify({ ...list[r.material], name: '' }), own = by.get(key); if (own) own.push(r); else by.set(key, [r]); }
  return [...by.values()].map(own => { const all = new Uint32Array(own.reduce((n, r) => n + r.to - r.from, 0)); let at = 0; for (const r of own) { all.set(F.subarray(r.from, r.to), at); at += r.to - r.from; } return { material: own[0].material, F: all }; });
}
const strokes = (out: Glb, sheet: Plain & Partial<Pick<Sheet, 'J' | 'W'>>, from: From, paint?: number): Json[] => {
  const attributes = points(out, sheet); return joined(sheet, from).map(({ material, F }) => ({ attributes, indices: out.numbers(F, 'SCALAR', 34963), ...((paint ?? material) >= 0 ? { material: paint ?? material } : {}) }));
};
/** How many times the game draws what a file from here holds. */
export const draws = (sheets: readonly Pick<Plain, 'F' | 'runs'>[], from: From): number => sheets.reduce((n, s) => n + joined(s, from).length, 0);
const HEAD = { asset: { version: '2.0', generator: 'King Tide rig review' }, scene: 0, scenes: [{ nodes: [0] }] };
type From = Pick<GLTF, 'scene'> & { parser?: GLTF['parser'] };
/** A surface with nothing said of any joints. */
export type Plain = Pick<Sheet, 'P' | 'N' | 'F' | 'more' | 'runs'>;
const materialsOf = (from: From): Json[] => structuredClone(((from.parser?.json ?? {}) as GltfJson).materials ?? []);
/** The pictures of a file, byte for byte, and all that is said of them. */
function picturesOf(out: Glb, from: From): Json {
  const source = (from.parser?.json ?? {}) as GltfJson, body = (from.parser?.extensions as { KHR_binary_glTF?: { body?: ArrayBuffer } } | undefined)?.KHR_binary_glTF?.body;
  const images = (source.images ?? []).map(({ bufferView, ...image }) => {
    if (bufferView === undefined || !body) return image; const v = source.bufferViews![bufferView]; return { ...image, bufferView: out.bytes(new Uint8Array(body, v.byteOffset ?? 0, v.byteLength)) };
  });
  const said = (list?: string[]): string[] => (list ?? []).filter(n => /^(KHR_materials|KHR_texture|EXT_texture)/.test(n)), used = said(source.extensionsUsed), required = said(source.extensionsRequired);
  return { ...(images.length ? { images, textures: structuredClone(source.textures ?? []), ...(source.samplers ? { samplers: structuredClone(source.samplers) } : {}) } : {}),
    ...(used.length ? { extensionsUsed: used } : {}), ...(required.length ? { extensionsRequired: required } : {}) };
}
function points(out: Glb, s: Plain & Partial<Pick<Sheet, 'J' | 'W'>>): Json {
  const uv = (name: string): string => `TEXCOORD_${Number(name.slice(2) || 0)}`, attributes: Json = { POSITION: out.numbers(s.P, 'VEC3', 34962, true), NORMAL: out.numbers(s.N, 'VEC3', 34962) };
  if (s.J && s.W) { attributes.JOINTS_0 = out.numbers(s.J, 'VEC4', 34962); attributes.WEIGHTS_0 = out.numbers(s.W, 'VEC4', 34962); }
  for (const e of s.more) attributes[e.name === 'color' ? 'COLOR_0' : uv(e.name)] = out.numbers(e.data, `VEC${e.size}` as 'VEC2', 34962); return attributes;
}

const KINDS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 } as const;
/** Puts a GLB together. */
class Glb {
  private readonly views: Json[] = []; private readonly accessors: Json[] = []; private readonly parts: Uint8Array[] = []; private size = 0;
  bytes(data: Uint8Array, target?: number): number {
    const at = this.size; this.views.push({ buffer: 0, byteOffset: at, byteLength: data.byteLength, ...(target ? { target } : {}) }); this.parts.push(data); this.size += data.byteLength;
    const pad = (4 - this.size % 4) % 4; if (pad) { this.parts.push(new Uint8Array(pad)); this.size += pad; } return this.views.length - 1;
  }
  numbers(data: Float32Array | Uint32Array | Uint16Array, type: keyof typeof KINDS, target?: number, bounds = false): number {
    const n = KINDS[type], view = this.bytes(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), target),
      range = (pick: (...v: number[]) => number, start: number): number[] => { const r = Array<number>(n).fill(start); for (let i = 0; i < data.length; i++) r[i % n] = pick(r[i % n], data[i]); return r; };
    this.accessors.push({ bufferView: view, componentType: data instanceof Float32Array ? 5126 : data instanceof Uint32Array ? 5125 : 5123, count: data.length / n, type,
      ...(bounds ? { min: range(Math.min, Infinity), max: range(Math.max, -Infinity) } : {}) });
    return this.accessors.length - 1;
  }
  file(json: Json): ArrayBuffer {
    const text = new TextEncoder().encode(JSON.stringify({ ...json, accessors: this.accessors, bufferViews: this.views, buffers: [{ byteLength: this.size }] })),
      long = text.byteLength + (4 - text.byteLength % 4) % 4, all = new Uint8Array(28 + long + this.size), head = new DataView(all.buffer);
    [0x46546c67, 2, all.byteLength, long, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true)); all.fill(32, 20, 20 + long); all.set(text, 20); head.setUint32(20 + long, this.size, true);
    head.setUint32(24 + long, 0x004e4942, true); let at = 28 + long; for (const p of this.parts) { all.set(p, at); at += p.byteLength; } return all.buffer;
  }
}
