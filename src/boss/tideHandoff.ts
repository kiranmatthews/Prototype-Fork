import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { BoneSet, TIDE_CONTRACT } from './tideBones';
import type { Fitted, Sheet } from './tideFit';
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
  return { rig: { name: spec.name, budget: n.budget, limit: LIMIT, squash: n.squash, holds: n.holds, seen: n.seen }, joints: Object.fromEntries(spec.joints.map(j => [j.id, { kind: role(j) }])) };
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
  return { id: spec.id, name: spec.name, file: bindName(spec), size: size.toArray().map(round), greyTriangles: triangles, askFor: n.budget, atOnce: n.many, squash: n.squash, holds: n.holds, seen: n.seen,
    ...(n.own.length ? { onlyIfSeparate: n.own } : {}), goesToPieces: !!n.apart,
    joints: spec.joints.map((j, index) => ({ index, name: j.id, parent: j.parent, kind: role(j), head: j.head.map(v => round(v * k)), tail: j.tail.map(v => round(v * k)) })) };
}
const README = (count: number): string => [
  'King Tide   /   Bind poses for skinning', '',
  `${count} rigs. Each GLB holds one skeleton with its sockets, and its grey body weighted to it, in the bind pose. Nothing in it moves: the game does that.`,
  'Metres. +Y is up, +Z is forward, +X is the character\'s left.', '',
  'A model WITHOUT bones, as Tripo and Meshy make them: do not rig it. Drop it on the review page, which fits it to the rig and gives it back as a file for the game.',
  'A model you weight yourself in Blender: keep every joint\'s name and place. Their order, their roll, the units and the way up do not matter.',
  'Paint trunk and head to the leaves (pelvis_vol, chest_vol, belly_vol, head_vol), not to the bones above them: only leaves squash.',
  'Never key or scale a bone. Paint nothing to a socket. Four bones to a point at the most.', `No model over ${LIMIT.toLocaleString('en-US')} triangles. No orange and no cyan on anything: those two colours belong to the fight.`,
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

const ANGLES = { front: 0, left: 90, back: 180, right: 270, 'three-quarter': 35 } as const;
/** How far up its arms are held in a picture for a generator (radians): there is to be daylight under them. An arm that lies on the belly in the picture grows on to it in the model, and
 * is drawn out into a wing whenever it is raised; the fitting brings it down again. */
export const OPEN = .5;
/** The grey body of a rig from all sides, at one scale, with nothing round it and no shadow under it; and four of them on one sheet. `open`: its arms well up; otherwise as it is bound. */
export async function portraits(spec: RigSpec, open: boolean, size = 1536): Promise<{ name: string; picture: Blob }[]> {
  const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), set = new BoneSet(rigPlan(spec)),
    material = new THREE.MeshLambertMaterial({ vertexColors: true }), mesh = new THREE.SkinnedMesh(greyBody(spec).geometry(), material), out: { name: string; picture: Blob }[] = [];
  const world = new THREE.Scene(), key = new THREE.DirectionalLight('#ffffff', 1.9), rim = new THREE.DirectionalLight('#ffffff', .9), eye = new THREE.OrthographicCamera();
  world.background = new THREE.Color('#c3c8cb'); mesh.frustumCulled = false;
  const save = (from: HTMLCanvasElement, name: string): Promise<void> => new Promise((done, no) => from.toBlob(b => {
    if (b) { out.push({ name: `${spec.id}-${name}.png`, picture: b }); done(); } else no(new Error('the picture could not be made'));
  }, 'image/png'));
  try {
    renderer.setPixelRatio(1); renderer.setSize(size, size, false); set.object.add(mesh); mesh.bind(set.skeleton, new THREE.Matrix4()); set.begin();
    if (open) for (const l of set.plan.limbs) if (l.fold < 0) set.turn(l.upper, 0, 0, l.upper.endsWith('_l') ? OPEN : -OPEN); set.commit(); set.snap();
    world.add(set.object, new THREE.HemisphereLight('#ffffff', '#b9b9bd', 1.9), key, rim);
    set.object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh, true), mid = box.getCenter(new THREE.Vector3()), far = box.getSize(new THREE.Vector3()).length(),
      wide = Math.max(box.max.y - box.min.y, Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z)) / 2 * 1.05, sheet = document.createElement('canvas'), c = sheet.getContext('2d')!, half = size / 2;
    sheet.width = sheet.height = size;
    Object.assign(eye, { left: -wide, right: wide, top: wide, bottom: -wide, near: far * .1, far: far * 4 }); eye.updateProjectionMatrix();
    for (const [name, round] of Object.entries(ANGLES)) {
      const a = THREE.MathUtils.degToRad(round), down = name === 'three-quarter' ? .22 : 0; eye.position.set(Math.sin(a) * Math.cos(down), Math.sin(down), Math.cos(a) * Math.cos(down)).multiplyScalar(far * 2).add(mid); eye.lookAt(mid);
      // (the light goes round with the lens: every side is as plain as the front)
      key.position.set(Math.sin(a - .55), 1.1, Math.cos(a - .55)).multiplyScalar(far).add(mid); key.target.position.copy(mid); key.target.updateMatrixWorld();
      rim.position.set(Math.sin(a + 2.3), .8, Math.cos(a + 2.3)).multiplyScalar(far).add(mid); rim.target = key.target;
      renderer.render(world, eye); await save(canvas, name); const at = ['front', 'left', 'back', 'three-quarter'].indexOf(name); if (at >= 0) c.drawImage(canvas, at % 2 * half, Math.floor(at / 2) * half, half, half);
    }
    await save(sheet, 'sheet'); return out;
  } finally { mesh.geometry.dispose(); material.dispose(); set.dispose(); renderer.dispose(); renderer.forceContextLoss(); }
}
/** Several files in one. */
export async function together(files: readonly { readonly name: string; readonly picture: Blob }[]): Promise<Uint8Array> {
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
export function skinFile(spec: RigSpec, fitted: Fitted, from: Pick<GLTF, 'scene'> & { parser?: GLTF['parser'] }): ArrayBuffer {
  const plan = rigPlan(spec), out = new Glb(), source = (from.parser?.json ?? {}) as GltfJson, body = (from.parser?.extensions as { KHR_binary_glTF?: { body?: ArrayBuffer } } | undefined)?.KHR_binary_glTF?.body;
  const nodes: Json[] = [{ name: `${spec.id}_rig`, children: [1, plan.table.length + 1], extras: { rig: spec.id, contract: TIDE_CONTRACT, units: 'metres' } }];
  // (`+ 1`: the joints come after the one that holds them all)
  plan.table.forEach((s, i) => {
    const { p, q } = plan.rest[i], children = plan.table.flatMap((_, k) => plan.parent[k] === i ? [k + 1] : []);
    nodes.push({ name: s.id, translation: p.toArray(), rotation: q.toArray(), ...(children.length ? { children } : {}) });
  });
  const binds = new Float32Array(plan.table.length * 16); plan.inverses.forEach((m, i) => m.toArray(binds, i * 16));
  const materials = structuredClone(source.materials ?? []), grey = fitted.sheets.some(s => s.ours) ? materials.push({ name: `${spec.id}_ours`, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .7 } }) - 1 : -1;
  const primitives = fitted.sheets.flatMap(sheet => {
    const attributes = points(out, sheet);
    return sheet.runs.map(run => ({ attributes, indices: out.numbers(sheet.F.subarray(run.from, run.to), 'SCALAR', 34963),
      ...(sheet.ours ? { material: grey } : run.material >= 0 ? { material: run.material } : {}) }));
  });
  nodes.push({ name: `${spec.id}_skin`, mesh: 0, skin: 0 });
  const images = (source.images ?? []).map(({ bufferView, ...image }) => {
    if (bufferView === undefined || !body) return image; const v = source.bufferViews![bufferView]; return { ...image, bufferView: out.bytes(new Uint8Array(body, v.byteOffset ?? 0, v.byteLength)) };
  });
  const said = (list?: string[]): string[] => (list ?? []).filter(n => /^(KHR_materials|KHR_texture|EXT_texture)/.test(n)), used = said(source.extensionsUsed), required = said(source.extensionsRequired);
  return out.file({
    asset: { version: '2.0', generator: 'King Tide rig review' }, scene: 0, scenes: [{ nodes: [0] }], nodes, meshes: [{ name: `${spec.id}_model`, primitives }],
      skins: [{ joints: plan.table.map((_, i) => i + 1), skeleton: 1, inverseBindMatrices: out.numbers(binds, 'MAT4') }],
    ...(materials.length ? { materials } : {}),
      ...(images.length ? { images, textures: structuredClone(source.textures ?? []), ...(source.samplers ? { samplers: structuredClone(source.samplers) } : {}) } : {}),
      ...(used.length ? { extensionsUsed: used } : {}), ...(required.length ? { extensionsRequired: required } : {}),
  });
}
function points(out: Glb, s: Sheet): Json {
  const uv = (name: string): string => `TEXCOORD_${Number(name.slice(2) || 0)}`,
    attributes: Json = { POSITION: out.numbers(s.P, 'VEC3', 34962, true), NORMAL: out.numbers(s.N, 'VEC3', 34962), JOINTS_0: out.numbers(s.J, 'VEC4', 34962), WEIGHTS_0: out.numbers(s.W, 'VEC4', 34962) };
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
