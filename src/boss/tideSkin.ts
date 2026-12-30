import * as THREE from 'three';
import { GLTFLoader, type GLTF, type GLTFLoaderPlugin, type GLTFParser } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { BoneSet, TIDE_CONTRACT, type JointSpec, type RigPlan } from './tideBones';
import { SkinBuilder, rigPlan, tideGrey, tidePaint, type RigSpec } from './tideProxy';

// WHAT KING TIDE'S BONES WEAR. Every rig comes in its grey proxy; a modelled skin takes its place by one line in the table
// below. A skin is hung on the bones BY NAME, with our own inverse binds: whatever a modelling program did to the joints'
// order, their axes, the units or the way up does not matter, only where the joints are. One that does not fit is refused,
// says why, and the proxy stays on.

/** The whole switch: a rig's id, and its file under public/. Empty: all of it grey. (The review page writes a line of its own in here to try one on, which is why a whole address will do as well.) */
export const TIDE_SKINS: Partial<Record<string, string>> = {
  // king: 'enemies/king-tide/king.glb',
};

const MOVED = .02, TRIANGLES = 30000;

/** What came of trying a file on. */
export interface SkinReport {
  ok: boolean;
  /** Why it cannot be worn; and what is odd about it, but will do. */
  readonly errors: string[]; readonly warnings: string[];
  meshes: number; triangles: number;
  /** Bones the file has not; and bones it has that the rig has not. */
  readonly missing: string[]; readonly extra: string[];
  /** It has no bones, or somebody else's: no skin of this rig, but a model that may be fitted to it. `unbound`: our joints are all in it, and its mesh does not hang on them. */
  foreign: boolean; unbound: boolean;
  /** Meshes of it that hang on no joint, and are left out. */ readonly stiff: string[];
}
/** A mesh of a skin, ready to be bound: whose points are numbered by OUR bones. */
export interface FittedMesh { readonly name: string; readonly geometry: THREE.BufferGeometry; readonly material: THREE.Material | THREE.Material[]; readonly bind: THREE.Matrix4 }

/** Hangs a skinned file on a rig by the names of its joints. Reads the file; changes nothing in it. */
export function fitSkin(plan: RigPlan, gltf: Pick<GLTF, 'scene'> & { parser?: GLTF['parser']; userData?: GLTF['userData'] }): { report: SkinReport; meshes: FittedMesh[] } {
  const report: SkinReport = { ok: true, errors: [], warnings: [], meshes: 0, triangles: 0, missing: [], extra: [], foreign: false, unbound: false, stiff: [] }, { stiff } = report, meshes: FittedMesh[] = [], found: THREE.SkinnedMesh[] = [], seen = new Set<string>(), used = new Set<string>();
  const wrong = (what: string): void => { report.ok = false; report.errors.push(what); }, many = (n: number, what: string): string => `${n.toLocaleString('en-US')} ${what}${n === 1 ? '' : 's'}`;
  gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.SkinnedMesh).skeleton) found.push(o as THREE.SkinnedMesh); else if ((o as THREE.Mesh).isMesh) stiff.push(o.name || 'a mesh'); });
  const contract = rootNote(gltf.scene); if (contract !== null && contract < TIDE_CONTRACT) report.warnings.push(`made for contract ${contract}, this is ${TIDE_CONTRACT}: export the bind pose again`);
  const placeOf = (id: string): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(plan.bind.get(id)!);
  const known = plan.table.filter(s => s.kind !== 'root').length;
  if (!found.length) {
    const names = new Set<string>(); gltf.scene.traverse(o => { names.add(written(o, gltf.parser)); }); report.foreign = true; report.unbound = plan.table.filter(s => names.has(s.id)).length >= Math.min(6, known);
    wrong(report.unbound && stiff.length ? `our joints are in the file, but ${stiff.slice(0, 3).join(', ')} is not bound to them` : 'there is no skinned mesh in the file');
  } else if (stiff.length) report.warnings.push(`${stiff.slice(0, 4).join(', ')} ${stiff.length === 1 ? 'is' : 'are'} in the file and not bound to any joint: ${stiff.length === 1 ? 'it is' : 'they are'} left out`);
  // (as three reads a file it gives each point without weights to the first joint: `counting` has been there before it)
  let bare = Number(gltf.userData?.bare ?? 0); const first = found[0]?.skeleton.bones[0], stuck = new Map<string, number>();
  for (const src of found) {
    const label = src.name || 'a mesh', { bones, boneInverses } = src.skeleton, names = bones.map(b => written(b, gltf.parser)), SI = src.geometry.getAttribute('skinIndex'), SW = src.geometry.getAttribute('skinWeight');
    if (!SI || !SW) { wrong(`${label}: its points have no weights`); continue; }
    for (const n of names) if (plan.index.has(n)) seen.add(n);
    // Where each joint stood when the mesh was bound, in the mesh's own space; and the one move, turn and scale that takes those places to ours.
    const stood = boneInverses.map(m => new THREE.Matrix4().copy(m).invert()), mine = names.map((_n, j) => j).filter(j => plan.index.has(names[j]));
    if (mine.length < Math.min(6, known)) { report.foreign = true; wrong(`${label}: only ${mine.length} of its joints have names this rig knows (${names.slice(0, 4).join(', ')} ...)`); continue; }
    let bind = alike(mine.map(j => plan.bind.get(names[j])!.clone().multiply(boneInverses[j])));
    if (!bind) {
      const found = similarity(mine.map(j => new THREE.Vector3().setFromMatrixPosition(stood[j])), mine.map(j => placeOf(names[j])), 1 / stood[mine[0]].getMaxScaleOnAxis()); bind = found.matrix;
      if (!found.sure) report.warnings.push(`${label}: its joints lie in a line, and their axes were changed: look whether it is the right way round`);
    }
    const at = stood.map(m => new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(bind)), carries = new Set<number>();
    for (let i = 0; i < SI.count; i++) for (let k = 0; k < 4; k++) if (SW.getComponent(i, k) > 1e-4) carries.add(SI.getComponent(i, k));
    const moved = mine.map(j => ({ n: names[j], d: at[j].distanceTo(placeOf(names[j])), j })).filter(m => m.d > MOVED && carries.has(m.j)).sort((a, b) => b.d - a.d);
    if (moved.length) wrong(`${label}: ${moved.length} joint${moved.length > 1 ? 's' : ''} moved from the bind pose: ${moved.slice(0, 4).map(m => `${m.n} by ${(m.d * 100).toFixed(1)} cm`).join(', ')}`);
    const near = (j: number, is: (id: string) => boolean): JointSpec | undefined => plan.table.find(s => (s.kind === 'bone' || s.kind === 'vol') && !names.includes(s.id) && is(s.id) && placeOf(s.id).distanceTo(at[j]) < MOVED);
    // Every joint of the file to one of ours. One of the artist's own rides on whatever of ours it hangs from.
    const renamed: string[] = [], to = names.map((n, j) => {
      const own = plan.index.get(n); if (own !== undefined) { if (carries.has(j)) used.add(n); return own; }
      if (!carries.has(j) || n === NOBODY) return 0;
      const like = near(j, s => plain(s) === plain(n)) ?? near(j, () => true);
      if (like) { renamed.push(`${n} looks like ${like.id}, renamed`); seen.add(like.id); used.add(like.id); return plan.index.get(like.id)!; }
      let up = bones[j].parent; while (up && !plan.index.has(written(up, gltf.parser))) up = up.parent;
      if (!up) { wrong(`${label}: ${n} carries skin and hangs from nothing this rig has`); return NOWHERE; }
      const host = written(up, gltf.parser); if (!report.extra.includes(n)) { report.extra.push(n); report.warnings.push(`${n} is not one of ours: it rides on ${host}`); }
      return plan.index.get(host)!;
    });
    if (renamed.length) wrong(`${label}: ${renamed.slice(0, 4).join('; ')}${renamed.length > 4 ? `; and ${renamed.length - 4} more like that` : ''}`);
    const J = new Uint16Array(SI.count * 4), W = new Float32Array(SI.count * 4), nobody = names.indexOf(NOBODY);
    for (let i = 0; i < SI.count; i++) {
      let sum = 0; for (let k = 0; k < 4; k++) sum += SW.getComponent(i, k);
      if (sum < .5 || (nobody >= 0 && SI.getX(i) === nobody)) { bare++; W[i * 4] = 1; continue; }
      let still = 0, on = 0; for (let k = 0; k < 4; k++) { const j = to[SI.getComponent(i, k)], w = SW.getComponent(i, k) / sum; if (j === NOWHERE) continue; J[i * 4 + k] = j; W[i * 4 + k] = w; if (w && /root|socket/.test(plan.table[j].kind)) { still += w; on = j; } }
      if (still > .5) stuck.set(plan.table[on].id, (stuck.get(plan.table[on].id) ?? 0) + 1);
    }
    if (src.geometry.getAttribute('skinWeight_1') ?? src.geometry.getAttribute('weights_1')) report.warnings.push(`${label}: more than four bones on a point; the rest are left out`);
    const geometry = src.geometry.clone(); geometry.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); geometry.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    report.meshes++; report.triangles += (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
    meshes.push({ name: label, geometry, material: src.material, bind });
  }
  if (bare) { wrong(`${many(bare, 'point')} ${bare === 1 ? 'has' : 'have'} no weights: each has to belong to a joint`); if (first) stuck.delete(written(first, gltf.parser)); }
  for (const [id, n] of stuck) wrong(`${many(n, 'point')} ${n === 1 ? 'hangs' : 'hang'} on ${id}: nothing may be painted to the root or to a socket`);
  if (report.triangles > TRIANGLES) wrong(`${many(report.triangles, 'triangle')}: ${TRIANGLES.toLocaleString('en-US')} is the most a model may have`);
  if (found.length) for (const s of plan.table) if (s.kind === 'bone' || s.kind === 'vol') { if (!seen.has(s.id)) report.missing.push(s.id); }
  if (report.missing.length) report.warnings.push(`not in the file: ${report.missing.slice(0, 8).join(', ')}${report.missing.length > 8 ? ` and ${report.missing.length - 8} more` : ''}`);
  const idle = plan.table.filter(s => s.kind === 'vol' && seen.has(s.id) && !used.has(s.id)).map(s => s.id);
  if (idle.length) report.warnings.push(`nothing is painted to ${idle.slice(0, 8).join(', ')}${idle.length > 8 ? ` and ${idle.length - 8} more` : ''}: it will not squash there`);
  if (!report.ok) { for (const m of meshes) m.geometry.dispose(); meshes.length = 0; }
  return { report, meshes };
}
/** What Blender hangs those points on that nobody has painted: a joint of its own, of this name. */
const NOBODY = 'neutral_bone', NOWHERE = -1;
/** Counts the points of a file that have no weights, before three makes them the first joint's and nobody can tell any more. */
const counting = (parser: GLTFParser): GLTFLoaderPlugin => {
  let bare = 0; return { name: 'TIDE_bare', beforeRoot: async () => {
    const { meshes = [] } = parser.json as { meshes?: { primitives: { attributes: Record<string, number> }[] }[] };
    for (const at of new Set(meshes.flatMap(m => m.primitives.map(p => p.attributes.WEIGHTS_0)))) if (at !== undefined) {
      const w = await parser.getDependency('accessor', at) as THREE.BufferAttribute; for (let i = 0; i < w.count; i++) if (!(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) > 1e-4)) bare++;
    }
  }, afterRoot: async gltf => { gltf.userData.bare = bare; } };
};
const loader = (): GLTFLoader => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(counting);

/** A joint's name as the file has it: three takes the dots out, and adds a number to one it has met before. */
function written(o: THREE.Object3D, parser?: GLTF['parser']): string {
  const node = parser?.associations.get(o)?.nodes, name = (node === undefined ? undefined : (parser!.json as { nodes?: { name?: string }[] }).nodes?.[node]?.name) ?? o.name;
  return name.replace(/^.*[:|]/, '');
}
/** `Jaw.001` and `jaw` are the same word. */
const plain = (n: string): string => n.toLowerCase().replace(/[._-]?\d{3}$/, '').replace(/\W|_/g, '');
function rootNote(scene: THREE.Object3D): number | null { let n: number | null = null; scene.traverse(o => { if (typeof o.userData.contract === 'number') n = o.userData.contract; }); return n; }

/** The one matrix all of these are, or null if they are not the same: a file whose joints still have our axes says outright where its mesh stood. */
function alike(all: readonly THREE.Matrix4[]): THREE.Matrix4 | null {
  const a = all[0].elements; for (const m of all) for (let i = 0; i < 16; i++) if (Math.abs(m.elements[i] - a[i]) > 2e-4 * Math.max(1, Math.abs(a[i]))) return null;
  return all[0].clone();
}

/** The turn, the one scale and the move that take the points `a` nearest to `b` (Horn's quaternions). Points in a line leave the turn about it open, and are not `sure`: the least one is
 * taken. Points all in one place say nothing of the scale either: that is `scale`. */
export function similarity(a: readonly THREE.Vector3[], b: readonly THREE.Vector3[], scale = 1): { matrix: THREE.Matrix4; sure: boolean } {
  const n = a.length, middle = (l: readonly THREE.Vector3[]): THREE.Vector3 => l.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(n), ma = middle(a), mb = middle(b),
    p = a.map(v => v.clone().sub(ma)), q = b.map(v => v.clone().sub(mb));
  const S = Array.from({ length: 3 }, () => [0, 0, 0]); let va = 0, vb = 0;
  p.forEach((u, i) => { const w = q[i].toArray(), t = u.toArray(); va += u.lengthSq(); vb += w[0] ** 2 + w[1] ** 2 + w[2] ** 2; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) S[r][c] += t[r] * w[c]; });
  const turn = new THREE.Quaternion(), one = va < 1e-12 || vb < 1e-12; if (!one) scale = Math.sqrt(vb / va);
  const far = p.reduce((m, v, i) => v.lengthSq() > p[m].lengthSq() ? i : m, 0), line = p[far].clone().normalize();
  const spread = p.reduce((m, v) => Math.max(m, new THREE.Vector3().crossVectors(v, line).length()), 0), sure = !one && spread > .01 * p[far].length();
  if (one) turn.identity();
  else if (!sure) turn.setFromUnitVectors(line, q[far].clone().normalize());
  else {
    const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S,
      best = mostOf([[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, yy - xx - zz, yz + zy], [xy - yx, zx + xz, yz + zy, zz - xx - yy]]);
    turn.set(best[1], best[2], best[3], best[0]).normalize();
  }
  return { matrix: new THREE.Matrix4().compose(mb.sub(ma.applyQuaternion(turn).multiplyScalar(scale)), turn, new THREE.Vector3(scale, scale, scale)), sure };
}
/** The eigenvector of a symmetric 4 x 4 with the greatest value (Jacobi's rotations). */
function mostOf(m: number[][]): number[] {
  const e = m.map((_r, i) => m.map((_c, j) => Number(i === j)));
  for (let sweep = 0; sweep < 24; sweep++) for (let p = 0; p < 3; p++) for (let q = p + 1; q < 4; q++) {
    if (Math.abs(m[p][q]) < 1e-15) continue;
    const th = (m[q][q] - m[p][p]) / (2 * m[p][q]), t = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
    for (let k = 0; k < 4; k++) { const a = m[k][p], b = m[k][q]; m[k][p] = c * a - s * b; m[k][q] = s * a + c * b; }
    for (let k = 0; k < 4; k++) { const a = m[p][k], b = m[q][k]; m[p][k] = c * a - s * b; m[q][k] = s * a + c * b; const u = e[k][p], v = e[k][q]; e[k][p] = c * u - s * v; e[k][q] = s * u + c * v; }
  }
  const top = m.reduce((a, r, i) => r[i] > m[a][a] ? i : a, 0); return e.map(r => r[top]);
}

// ---- what is shared between two of a kind, and freed with the last of them

class Shared<T> {
  private readonly held = new Map<unknown, { what: T; users: number }>();
  constructor(private readonly free: (what: T) => void) {}
  take(key: unknown, make: () => T): T { let h = this.held.get(key); if (!h) this.held.set(key, h = { what: make(), users: 0 }); h.users++; return h.what; }
  drop(key: unknown): void { const h = this.held.get(key); if (h && --h.users <= 0) { this.held.delete(key); this.free(h.what); } }
}
const proxies = new Shared<THREE.BufferGeometry>(g => g.dispose());
const files = new Shared<Promise<{ gltf: GLTF; report: SkinReport; meshes: FittedMesh[] }>>(load => void load.then(f => { strip(f.gltf, f.meshes); }, () => { /* nothing came of it */ }));
/** Everything of a file given back, and what was made of it. */
export function strip({ scene }: Pick<GLTF, 'scene'>, meshes: readonly FittedMesh[] = []): void {
  for (const m of meshes) m.geometry.dispose();
  scene.traverse(o => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return; mesh.geometry.dispose();
    for (const m of [mesh.material].flat()) { for (const t of Object.values(m)) if (t instanceof THREE.Texture) t.dispose(); m.dispose(); }
  });
}

/** A file's material as this level can light it, for one rig's own use. There is nothing round here for metal to mirror, and it would be black wherever no lamp strikes it: and metal is what a
 * generator calls everything it makes, and a file that says nothing of it. Some of them say instead that it is to be left unlit: then he would shine by night. Nor is anybody made of
 * glass, whatever the edges of his picture say. */
export function suited(material: THREE.Material): THREE.Material {
  const { map, normalMap, roughnessMap, color, vertexColors, side, alphaTest } = material as THREE.MeshStandardMaterial, bare = (material as THREE.MeshBasicMaterial).isMeshBasicMaterial,
    own = bare ? new THREE.MeshStandardMaterial({ name: material.name, map, color, vertexColors, side, alphaTest, roughness: .8 }) : material.clone();
  (own as THREE.MeshStandardMaterial).metalness = 0; if ((own as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) (own as THREE.MeshPhysicalMaterial).transmission = 0;
  if (material.transparent) { own.transparent = false; own.depthWrite = true; own.alphaTest = .5; }
  for (const picture of [map, normalMap, roughnessMap]) if (picture) picture.anisotropy = 4; return own;
}

/** A file as a table names it: under public/, or a whole address. */
export const fetchSkin = (url: string): Promise<GLTF> => loader().loadAsync(url.includes(':') ? url : `${import.meta.env.BASE_URL}${url}`);
/** Read a skin's bytes. */
export async function readSkin(bytes: ArrayBuffer): Promise<GLTF> { return loader().parseAsync(bytes, ''); }

const complained = new Set<string>();
/** Said once, however many of a kind have the same thing wrong with them. */
export function complain(what: string): void { if (!complained.has(what)) { complained.add(what); console.warn(`King Tide: ${what}`); } }

/** A file that could not be read. */
export function unread(url: string, error: unknown): void { const said = String(error instanceof Error ? error.message : error); complain(`${url}: ${/draco/i.test(said) ? 'export it without Draco compression' : said}`); }

/** What one rig wears: the proxy from the first moment, a skin once it has loaded and fits. Nobody who poses the bones has to know which. */
export class SkinSlot {
  /** Settles when it wears what it is going to. It never fails: a bad skin is a warning and the proxy. */
  readonly ready: Promise<void>;
  /** Lights up whatever is worn: rgb, and how much of it (w). */
  readonly flash = new THREE.Vector4(1, 1, 1, 0);
  /** Whoever is behind it and has to be seen through it: where he is, and how much of it goes before him (w). */
  readonly veil = new THREE.Vector4(0, 0, 0, 0);
  report: SkinReport | null = null;
  private readonly grey: THREE.MeshLambertMaterial;
  private readonly proxy: THREE.SkinnedMesh;
  private readonly painted: THREE.Material[] = [];
  private worn: THREE.SkinnedMesh[] = [];
  private own: { gltf: Pick<GLTF, 'scene'>; meshes: FittedMesh[] } | null = null;
  private gone = false;

  constructor(readonly spec: RigSpec, readonly set: BoneSet, private readonly url = TIDE_SKINS[spec.id]) {
    this.grey = tideGrey(this.flash, this.veil); this.grey.name = `${spec.id}_grey`;
    this.proxy = this.hang(`${spec.id}_proxy`, proxies.take(spec, () => greyBody(spec).geometry()), this.grey, new THREE.Matrix4());
    this.ready = url ? this.fetch(url) : Promise.resolve();
  }

  /** Is it a modelled skin it has on? */
  get dressed(): boolean { return this.worn.length > 0; }
  /** Everything that is drawn of it now. */
  get meshes(): readonly THREE.SkinnedMesh[] { return this.dressed ? this.worn : [this.proxy]; }

  private async fetch(url: string): Promise<void> {
    try {
      const file = await files.take(url, async () => {
        const gltf = await fetchSkin(url); return { gltf, ...fitSkin(this.set.plan, gltf) };
      });
      if (this.gone) return;
      this.report = file.report; if (file.report.ok) this.put(file.meshes); else complain(`${url} does not fit ${this.spec.id}: ${file.report.errors.join('; ')}`);
    } catch (error) { if (!this.gone) unread(url, error); }
  }

  /** Try a skin on that somebody has at hand. The proxy stays if it does not fit. */
  wear(gltf: GLTF): SkinReport {
    const { report, meshes } = fitSkin(this.set.plan, gltf); this.report = report;
    if (report.ok) { this.bare(); this.own = { gltf, meshes }; this.put(meshes); }
    return report;
  }
  private put(meshes: readonly FittedMesh[]): void {
    this.undress();
    this.worn = meshes.map(m => {
      const paint = [m.material].flat().map(material => { const own = tidePaint(suited(material), this.flash, this.veil); this.painted.push(own); return own; });
      return this.hang(`${this.spec.id}_skin`, m.geometry, Array.isArray(m.material) ? paint : paint[0], m.bind);
    });
    this.proxy.visible = false;
  }
  /** Back into the grey. */
  bare(): void { this.undress(); if (this.own) strip(this.own.gltf, this.own.meshes); this.own = null; this.proxy.visible = true; }
  private undress(): void { for (const m of this.worn) m.removeFromParent(); this.worn = []; for (const m of this.painted) m.dispose(); this.painted.length = 0; }

  private hang(name: string, geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], bind: THREE.Matrix4): THREE.SkinnedMesh {
    const mesh = new THREE.SkinnedMesh(geometry, material); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.visualOnly = true;
    // (three measures a skinned mesh once, in whatever pose it happens to be)
    mesh.frustumCulled = false; this.set.object.add(mesh); mesh.bind(this.set.skeleton, bind); return mesh;
  }

  dispose(): void {
    this.gone = true; this.bare(); this.proxy.removeFromParent(); this.grey.dispose(); proxies.drop(this.spec);
    if (this.url) files.drop(this.url);
  }
}

/** A rig's grey body, for whoever wants to count it. */
export function greyBody(spec: RigSpec): SkinBuilder { const build = new SkinBuilder(spec.joints, spec.size); spec.proxy(build); return build; }

/** A rig's bind pose as a GLB to model a skin on: its bones and sockets, and the proxy hung on them. `notes`: what else is to be said of it, and of its joints by their names; a modelling program shows it with them. */
export async function exportRig(spec: RigSpec, notes: { readonly rig?: object; readonly joints?: Readonly<Record<string, object>> } = {}): Promise<ArrayBuffer> {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const set = new BoneSet(rigPlan(spec)), material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0 }), mesh = new THREE.SkinnedMesh(greyBody(spec).geometry(), material);
  // (nothing here may share its name with a bone: a loader would rename the bone)
  set.object.name = `${spec.id}_rig`; mesh.name = `${spec.id}_proxy`; material.name = `${spec.id}_grey`; set.object.userData = { rig: spec.id, contract: TIDE_CONTRACT, units: 'metres', ...notes.rig };
  for (const bone of set.bones) Object.assign(bone.userData, notes.joints?.[bone.name]);
  try {
    set.object.add(mesh); set.object.updateMatrixWorld(true); mesh.bind(set.skeleton, new THREE.Matrix4());
    return await new GLTFExporter().parseAsync(set.object, { binary: true, onlyVisible: false }) as ArrayBuffer;
  } finally { mesh.geometry.dispose(); material.dispose(); set.dispose(); }
}
