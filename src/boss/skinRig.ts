import * as THREE from 'three';
import { Kit } from './gorgonKit';

// BONES FIRST. Whatever in this fight a modeller will one day put a skin on, a glove or a pumpkin, is made in this one way:
//
//   a TABLE of joints   where each begins and ends at rest, in the model's own space, and which way its front is. The bones,
//                       the grey box and the file a modeller is given all come out of it, and nothing else says any of it;
//   SOCKETS             the named places where other things meet it (a grip, a knot, the point of a blade), each hung on a
//                       bone. The fight asks for a socket and never for a number;
//   the GREY BOX        one skinned mesh, every piece of it weighted to one bone, at the size the finished thing will be;
//   and a DRESS         a finished model with the same bones, by name (hankWardrobe says which). It is looked over before it is
//                       put on, and the grey box stays until it fits. Nothing in the fight can tell which of the two is being drawn.
//
// Space: metres, Y up, a front to +Z, and _l to +X, which is its own left. A bone's +Y runs down it to the next, and its +Z is
// its front (the back of a hand, the top of a foot). The _r side is the _l side's places mirrored; a turn about X then goes the
// same way on both, and one about Y or Z goes the other.
//
// A bone is never scaled, unless its name ends in _vol: those have nothing hanging from them, and carry the bulk of a trunk or a
// belly, to be squashed as it likes. Anything else grows longer by its child being moved.
//
// (No audio, no page and no loader up here: the tool that writes the files out runs in plain Node.)

export type V3 = readonly [number, number, number];

export interface Joint<J extends string = string> {
  id: J; parent: J | null;
  /** Both ends at rest, model space. */
  head: V3; tail: V3;
  /** Which way its front is; it is squared up to the run of the bone. */
  front: V3;
}
export interface Socket<J extends string = string> {
  on: J;
  /** Model space, at rest. */
  at: V3;
  /** Its +Y (what goes in at it, or comes out) and its +Z. Along the bone's own, if it is all the same. */
  out?: V3; front?: V3;
}
export interface RigPlan<J extends string = string, S extends string = string> {
  id: string;
  joints: readonly Joint<J>[];
  sockets: Readonly<Record<S, Socket<J>>>;
  /** Triangles a finished model is allowed. */
  budget: number;
  /** For whoever models it. */
  note: string;
}

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1);

/** The frame of a bone at rest. */
export function restFrame(head: V3, tail: V3, front: V3, out = new THREE.Matrix4()): THREE.Matrix4 {
  _y.set(tail[0] - head[0], tail[1] - head[1], tail[2] - head[2]);
  if (_y.lengthSq() < 1e-10) _y.set(0, 1, 0);
  _y.normalize(); _z.fromArray(front).addScaledVector(_y, -_z.dot(_y));
  if (_z.lengthSq() < 1e-8) _z.set(Math.abs(_y.z) < .9 ? 0 : 1, 0, Math.abs(_y.z) < .9 ? 1 : 0).addScaledVector(_y, -_z.dot(_y));
  _z.normalize(); _x.crossVectors(_y, _z);
  return out.makeBasis(_x, _y, _z).setPosition(head[0], head[1], head[2]);
}

/** Both sides of a list of `_l` joints. */
export function bothSides<J extends string>(left: readonly Joint<J>[]): Joint<J>[] {
  const flip = (v: V3): V3 => [-v[0], v[1], v[2]], other = (id: J | null): J | null => (id && id.endsWith('_l') ? id.slice(0, -1) + 'r' : id) as J | null;
  return [...left, ...left.map(j => ({ id: other(j.id)!, parent: other(j.parent), head: flip(j.head), tail: flip(j.tail), front: flip(j.front) }))];
}

/** What the file calls it. (The loader gives a second `hat` another name; it may be the bone.) */
const called = (o: THREE.Object3D | null | undefined): string => o ? (o.userData.name as string | undefined) || o.name : '';
/** ...and a mesh of more than one material, which comes as so many, all under what was the one. */
const titled = (o: THREE.Object3D): string => (o.userData.name as string | undefined) || ((o.parent as THREE.Group | null)?.isGroup && o.parent?.userData.name as string | undefined) || o.name;
/** No model in the game has more triangles than this, whatever it was allowed. */
const MOST = 30000;
/** A joint that is out by more than this is spoken of (m); by more than so much of its own bone's length, though never for less than the one nor for more than the other of these (m), and it would bend him in the wrong place. */
const OUT = .02, SLACK = .2, LEAST = .025, FAR = .1;
/** What of a grey box is a mesh of its own in a finished model, because things happen to that alone: the name of it, and where in the grey box it is (in its index, or its corners if it has none). A rig that has any says so with a `pieces`. */
export interface Piece { name: string; from: number; count: number }
const piecesOf = (rig: object): readonly Piece[] => (rig as { pieces?: () => readonly Piece[] }).pieces?.() ?? [];
const boxOf = (g: THREE.BufferGeometry): THREE.Box3 => { if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox!; };
/** Whose root that is. */
const RIGS = new WeakMap<THREE.Object3D, SkinRig>();
/** A leaf that is pressed flat is a sheet, and is lit as one: its normals go by the inverse of what is done to it. */
const SHEETS = THREE.ShaderChunk.skinnormal_vertex.replace('objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;', 'objectNormal = transpose( inverse( mat3( skinMatrix ) ) ) * objectNormal;');

export class SkinRig<J extends string = string, S extends string = string> {
  /** The rig that an object is the root of, if it is one. */
  static of(o: THREE.Object3D): SkinRig | undefined { return RIGS.get(o); }
  /** The model's space. The fight puts this where the thing is; no bone holds travel. */
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  /** Each bone's place and turn under its parent at rest. */
  readonly rest: { p: THREE.Vector3; q: THREE.Quaternion }[] = [];
  /** ...and its length. */
  readonly length: number[] = [];
  readonly skeleton: THREE.Skeleton;
  /** The grey box; null until `grey`. */
  proxy: THREE.SkinnedMesh | null = null;
  /** A finished model is on. */
  dressed = false;
  /** The whole of it lit up in one colour: red, green, blue, how much. */
  readonly flash = new THREE.Vector4(1, 1, 1, 0);
  /** How much of its own colour is seen whatever the light does: all over, and besides that where it faces the lens. (Nearly all of this is looked at against the sky.) */
  readonly fill = new THREE.Vector2();
  /** How bright what is a lamp on it shines, and how hot what goes hot on it is, and in what colour. In a finished model that is whatever has the material called `Lamp`, and the one called `Hot`. (Said before anything is
   * drawn on it: another's may be put in place of these, to go up and down together.) */
  glow = { value: 1 }; heat = { value: 0 };
  readonly blush = new THREE.Color(1, .16, .1);
  /** Drawn over the air that is lit (`AirMarks`) and not through it, however far behind that it is: what has to be seen whatever is lit. (Said before anything is drawn on it.) */
  over = false;
  private readonly index = new Map<J, number>();
  private readonly spots = new Map<S, THREE.Object3D>();
  private readonly frames: THREE.Matrix4[] = [];
  // The last two steps, for what is drawn between them.
  private readonly p0: THREE.Vector3[] = []; private readonly p1: THREE.Vector3[] = [];
  private readonly q0: THREE.Quaternion[] = []; private readonly q1: THREE.Quaternion[] = [];
  private readonly s0: THREE.Vector3[] = []; private readonly s1: THREE.Vector3[] = [];
  private readonly at0 = new THREE.Vector3(); private readonly at1 = new THREE.Vector3(); private readonly turn0 = new THREE.Quaternion(); private readonly turn1 = new THREE.Quaternion();
  private fresh = true;
  private gone = false;

  constructor(readonly plan: RigPlan<J, S>) {
    this.root.name = plan.id; RIGS.set(this.root, this as unknown as SkinRig);
    plan.joints.forEach((joint, i) => {
      if (this.index.has(joint.id)) throw new Error(`${plan.id}: two joints called ${joint.id}`);
      const up = joint.parent === null ? -1 : this.index.get(joint.parent) ?? NaN;
      if (Number.isNaN(up)) throw new Error(`${plan.id}: ${joint.id} is listed before ${joint.parent}`);
      const bone = new THREE.Bone(), frame = restFrame(joint.head, joint.tail, joint.front), p = new THREE.Vector3(), q = new THREE.Quaternion();
      bone.name = joint.id; this.index.set(joint.id, i); this.bones.push(bone); this.frames.push(frame);
      (up < 0 ? _m.copy(frame) : _m.copy(this.frames[up]).invert().multiply(frame)).decompose(p, q, _x);
      this.rest.push({ p, q }); this.length.push(Math.hypot(joint.tail[0] - joint.head[0], joint.tail[1] - joint.head[1], joint.tail[2] - joint.head[2]));
      bone.position.copy(p); bone.quaternion.copy(q); (up < 0 ? this.root : this.bones[up]).add(bone);
      this.p0.push(p.clone()); this.p1.push(p.clone()); this.q0.push(q.clone()); this.q1.push(q.clone()); this.s0.push(_one.clone()); this.s1.push(_one.clone());
    });
    for (const [name, spot] of Object.entries<Socket<J>>(plan.sockets) as [S, Socket<J>][]) {
      const i = this.index.get(spot.on); if (i === undefined) throw new Error(`${plan.id}: socket ${name} hangs on ${spot.on}, which is no joint`);
      const node = new THREE.Object3D(), j = plan.joints[i]; node.name = `socket:${name}`;
      const out = spot.out ?? [j.tail[0] - j.head[0], j.tail[1] - j.head[1], j.tail[2] - j.head[2]] as const;
      restFrame(spot.at, [spot.at[0] + out[0], spot.at[1] + out[1], spot.at[2] + out[2]], spot.front ?? j.front, _m).premultiply(new THREE.Matrix4().copy(this.frames[i]).invert());
      _m.decompose(node.position, node.quaternion, _x); this.bones[i].add(node); this.spots.set(name, node);
    }
    this.skeleton = new THREE.Skeleton(this.bones, this.bindInverses());
  }

  /** Every bone's inverse at rest, out of the table: good at any time, whatever the pose. (Never `bind(skeleton)` with nothing after it: that takes them from the pose it is in.) */
  bindInverses(): THREE.Matrix4[] { return this.frames.map(frame => frame.clone().invert()); }
  bone(id: J): THREE.Bone { const i = this.index.get(id); if (i === undefined) throw new Error(`${this.plan.id} has no ${id}`); return this.bones[i]; }
  at(id: J): number { return this.index.get(id) ?? -1; }
  /** Where a socket is, in the world, and which way things go in at it. It is where the bones are now: of the step while the fight is stepped, as drawn once `present` has been. */
  socket(name: S, out: THREE.Vector3, way?: THREE.Vector3): THREE.Vector3 {
    const node = this.spots.get(name)!; node.updateWorldMatrix(true, false);
    if (way) way.set(0, 1, 0).transformDirection(node.matrixWorld);
    return out.setFromMatrixPosition(node.matrixWorld);
  }
  socketNode(name: S): THREE.Object3D { return this.spots.get(name)!; }

  /** All of it as in the table. */
  toRest(): void { this.bones.forEach((bone, i) => { bone.position.copy(this.rest[i].p); bone.quaternion.copy(this.rest[i].q); bone.scale.set(1, 1, 1); }); }

  // ---------------------------------------------------------------- between steps --

  /** At the start of a step: the bones back where the last step left them (what is drawn is somewhere between two of them). */
  recall(): void {
    if (this.fresh) return;
    this.bones.forEach((bone, i) => { bone.position.copy(this.p1[i]); bone.quaternion.copy(this.q1[i]); bone.scale.copy(this.s1[i]); });
    this.root.position.copy(this.at1); this.root.quaternion.copy(this.turn1);
  }
  /** At the end of a step: this is how it stands. */
  keep(): void {
    for (let i = 0; i < this.bones.length; i++) {
      const bone = this.bones[i]; this.p0[i].copy(this.p1[i]); this.q0[i].copy(this.q1[i]); this.s0[i].copy(this.s1[i]);
      this.p1[i].copy(bone.position); this.q1[i].copy(bone.quaternion); this.s1[i].copy(bone.scale);
      if (this.fresh) { this.p0[i].copy(bone.position); this.q0[i].copy(bone.quaternion); this.s0[i].copy(bone.scale); }
    }
    this.at0.copy(this.at1); this.turn0.copy(this.turn1); this.at1.copy(this.root.position); this.turn1.copy(this.root.quaternion);
    if (this.fresh) { this.at0.copy(this.at1); this.turn0.copy(this.turn1); this.fresh = false; }
  }
  /** It has been put somewhere, and has not gone there: nothing is drawn on the way. */
  cut(): void { this.fresh = true; }
  present(alpha: number): void {
    if (this.fresh) return;
    const a = THREE.MathUtils.clamp(alpha, 0, 1);
    for (let i = 0; i < this.bones.length; i++) {
      const bone = this.bones[i]; bone.position.lerpVectors(this.p0[i], this.p1[i], a); bone.quaternion.slerpQuaternions(this.q0[i], this.q1[i], a); bone.scale.lerpVectors(this.s0[i], this.s1[i], a);
    }
    this.root.position.lerpVectors(this.at0, this.at1, a); this.root.quaternion.slerpQuaternions(this.turn0, this.turn1, a);
  }

  // ---------------------------------------------------------------- what is drawn --

  /** The grey box. `draw` is given a kit for each bone, and builds in the model's own space, at rest. */
  grey(draw: (kit: (on: J) => Kit) => void, material: THREE.Material = this.paint()): THREE.SkinnedMesh {
    const kits = new Map<J, Kit>(), kit = (on: J): Kit => { let k = kits.get(on); if (!k) { if (!this.index.has(on)) throw new Error(`${this.plan.id}: nothing called ${on} to draw on`); kits.set(on, k = new Kit()); } return k; };
    draw(kit);
    const parts = [...kits].map(([on, k]) => ({ i: this.index.get(on)!, g: k.build() })), count = parts.reduce((n, { g }) => n + g.getAttribute('position').count, 0);
    const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3), index = new Uint16Array(count * 4), weight = new Float32Array(count * 4);
    let v = 0;
    for (const { i, g } of parts) {
      const n = g.getAttribute('position').count;
      position.set(g.getAttribute('position').array, v * 3); normal.set(g.getAttribute('normal').array, v * 3); color.set(g.getAttribute('color').array, v * 3);
      for (let k = v; k < v + n; k++) { index[k * 4] = i; weight[k * 4] = 1; }
      v += n; g.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4)); g.computeBoundingSphere();
    const mesh = this.proxy = new THREE.SkinnedMesh(g, material); mesh.name = `Proxy ${this.plan.id}`; this.hang(mesh);
    return mesh;
  }
  private hang(mesh: THREE.SkinnedMesh): void {
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    if (this.over) { mesh.renderOrder = 6; for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.transparent = true; }
    this.root.add(mesh); mesh.bind(this.skeleton, new THREE.Matrix4());
  }

  /** Flat paint, of the grey box's own colours. */
  paint(all = this.fill.x, lens = this.fill.y): THREE.MeshLambertMaterial { this.fill.set(all, lens); return this.fit(new THREE.MeshLambertMaterial({ vertexColors: true })); }

  /** What goes on a rig, the grey box's paint or a modeller's own: it can be lit up all over (`flash`), it is never quite dark (`fill`), and what is pressed flat is lit as flat. */
  fit<M extends THREE.Material>(m: M): M {
    const flash = { value: this.flash }, fill = { value: this.fill }, before = m.onBeforeCompile, plain = before === THREE.Material.prototype.onBeforeCompile, key = plain ? '' : m.customProgramCacheKey(), lit = !(m as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    const lamp = /^lamp/i.test(m.name), hot = /^hot/i.test(m.name), { glow, heat } = this, blush = { value: this.blush };
    m.onBeforeCompile = (shader, renderer) => {
      if (!plain) before.call(m, shader, renderer); shader.uniforms.uFlash = flash; shader.uniforms.uFill = fill; if (lamp) shader.uniforms.uGlow = glow; if (hot) { shader.uniforms.uHeat = heat; shader.uniforms.uBlush = blush; } shader.vertexShader = shader.vertexShader.replace('#include <skinnormal_vertex>', SHEETS);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 uFlash; uniform vec2 uFill;${lamp ? ' uniform float uGlow;' : ''}${hot ? ' uniform float uHeat; uniform vec3 uBlush;' : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${lamp ? '\ntotalEmissiveRadiance *= uGlow;' : ''}`)
        .replace('#include <opaque_fragment>', `${lit ? 'outgoingLight += diffuseColor.rgb * (uFill.x + uFill.y * max(0., dot(normalize(vViewPosition), normal)));\n' : ''}${lamp && !lit ? 'outgoingLight *= uGlow;\n' : ''}${hot ? 'outgoingLight = mix(outgoingLight, uBlush, uHeat);\n' : ''}outgoingLight = mix(outgoingLight, uFlash.rgb, uFlash.a);\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `skin-rig ${key}${lamp ? ' lamp' : ''}${hot ? ' hot' : ''}`; return m;
  }

  /**
   * A finished model in place of the grey box: a .glb whose skinned meshes have these bones, by name, in any order, at rest as in
   * the table. What is not skinned at all goes whole on the bone it hangs from or is called after, or on the only one there is: a
   * hat needs no more than to be a hat. One that is weighted to a bone there is not, has a joint in another place, is another size,
   * or is over its budget by half again, is refused and it is said why; what is drawn until then, and if it never comes, is the grey
   * box. What is only a little out is worn, and said all the same. A grey box that was left in the file (`Proxy ...`) is not worn with
   * what was modelled over it. `alike` are others of the same plan, to go about in the same one. Its own materials are kept, and fitted.
   */
  async dress(url: string, alike: readonly SkinRig<J, S>[] = []): Promise<boolean> {
    // (loads nothing where there is nothing to draw with)
    if (typeof WebGL2RenderingContext === 'undefined') return false;
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
      const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url), odd: string[] = []; let found: THREE.Mesh[] = [];
      if (this.gone) return false;
      scene.updateMatrixWorld(true); scene.traverse(o => { if ((o as THREE.Mesh).isMesh) found.push(o as THREE.Mesh); }); if (!found.length) throw new Error('there is nothing in it to draw');
      // (the grey box alone, with the pieces it comes in, is worn as it is)
      const pieces = new Set(piecesOf(this).map(piece => piece.name)), left = found.filter(mesh => /^proxy[ _]/i.test(titled(mesh)));
      if (left.length && found.some(mesh => !left.includes(mesh) && !pieces.has(titled(mesh).replace(/\.\d+$/, '')))) { found = found.filter(mesh => !left.includes(mesh)); odd.push(`the grey box was left in it, and is passed over (${[...new Set(left.map(titled))].join(', ')})`); }
      const skins = found.map(mesh => ({ name: titled(mesh), cloth: mesh.material, ...this.measured(mesh, odd) })), triangles = Math.round(skins.reduce((n, skin) => n + skin.triangles, 0)), { budget } = this.plan;
      if (triangles > MOST) throw new Error(`${triangles} triangles, and no model has more than ${MOST} (${budget} were asked for)`); if (triangles > budget * 1.5) throw new Error(`${triangles} triangles, where ${budget} were asked for`); if (triangles > budget) odd.push(`it has ${triangles} triangles, where ${budget} were asked for`);
      if (this.proxy) {
        const all = new THREE.Box3(), size = (box: THREE.Box3): number => box.getSize(_x).length(), own = this.proxy.geometry; for (const { g } of skins) all.union(boxOf(g)); const big = size(all) / size(boxOf(own)), times = `it is ${big.toFixed(2)} times the size of its grey box`;
        if (big < .5 || big > 2) throw new Error(times); if (big < .75 || big > 1.25) odd.push(times);
      }
      for (const rig of [this, ...alike]) {
        // (the paint is each one's own, for one may flash and the others not; and what is painted with the same is fitted once)
        const fitted = new Map<THREE.Material, THREE.Material>(), own = (m: THREE.Material): THREE.Material => { let fit = fitted.get(m); if (!fit) fitted.set(m, fit = rig.fit(rig === this ? m : m.clone())); return fit; };
        for (const { name, g, cloth } of skins) { const mesh = new THREE.SkinnedMesh(g, Array.isArray(cloth) ? cloth.map(own) : own(cloth)); mesh.name = name; rig.hang(mesh);
          // (and is drawn in the same turn as the grey box, over what that was drawn over)
          const was = rig.proxy; if (was) { mesh.renderOrder = was.renderOrder; if (!Array.isArray(was.material) && was.material.transparent) for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.transparent = true; } }
        if (rig.proxy) rig.proxy.visible = false; rig.dressed = true;
      }
      if (odd.length) console.warn(`[${this.plan.id}] is worn, but: ${odd.join('; ')}. ${url}`);
      return true;
    } catch (error) { console.warn(`[${this.plan.id}] keeping its grey box: ${url}`, error); return false; }
  }
  /** What is in a file, made to hang on these bones: its weights by their numbers here, and its shape as it stands there at rest, whatever space it was bound in and however it was packed. What is a little wrong with it goes in `odd`. */
  private measured(mesh: THREE.Mesh, odd: string[]): { g: THREE.BufferGeometry; triangles: number } {
    // (one shape may be drawn on many bones, and is laid out for each of them: so it is a copy that is, of what is changed)
    const g = new THREE.BufferGeometry(), whole = mesh.geometry; for (const [name, was] of Object.entries(whole.attributes)) g.setAttribute(name, was); g.setIndex(whole.index); for (const { start, count: n, materialIndex } of whole.groups) g.addGroup(start, n, materialIndex);
    const skin = (mesh as THREE.SkinnedMesh).isSkinnedMesh ? mesh as THREE.SkinnedMesh : null, count = g.getAttribute('position').count, own = new Uint16Array(count * 4), share = new Float32Array(count * 4), lay: THREE.Matrix4[] = [], from = new Uint16Array(count * 4); let over = false;
    if (!skin) {
      let on = this.bones.length === 1 ? 0 : -1; for (let o: THREE.Object3D | null = mesh; o && on < 0; o = o.parent) on = this.index.get(called(o) as J) ?? -1;
      if (on < 0) throw new Error(`${titled(mesh) || 'a mesh'} has no skin, and hangs from none of these bones`);
      lay.push(mesh.matrixWorld); over = mesh.matrixWorld.determinant() < 0; for (let i = 0; i < count; i++) { own[i * 4] = on; share[i * 4] = 1; }
    } else {
      const { bones, boneInverses } = skin.skeleton, index = g.getAttribute('skinIndex'), weight = g.getAttribute('skinWeight'), used = new Map<number, number>(); let bare = 0;
      for (let i = 0; i < count; i++) {
        let some = false; for (let k = 0; k < 4; k++) {
          const b = index.getComponent(i, k), w = weight.getComponent(i, k); if (w <= .001) continue;
          const to = used.get(b) ?? this.index.get(called(bones[b]) as J) ?? -1; if (to < 0) throw new Error(`it is weighted to ${called(bones[b])}, and there is no such bone`);
          used.set(b, to); own[i * 4 + k] = to; from[i * 4 + k] = b; share[i * 4 + k] = w; some = true;
        } if (!some) bare++;
      }
      if (bare) throw new Error(`${bare} corners of ${titled(skin) || 'it'} are weighted to nothing`);
      // (a joint that is somewhere else would bend it in the wrong place. Each is told by how far it is out from the one before it, or all that hangs from a wrong one would be wrong as well; and against its own length, for a knuckle is not a thigh)
      const off = new Map<number, THREE.Vector3>(), seen = new Set<number>(); for (const bone of bones) { const i = this.index.get(called(bone) as J); if (i !== undefined) off.set(i, new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld).sub(_y.fromArray(this.plan.joints[i].head))); }
      for (const to of used.values()) for (let i = to; i >= 0 && !seen.has(i);) {
        const { id, parent } = this.plan.joints[i], up = parent === null ? -1 : this.index.get(parent)!, d = _x.copy(off.get(i) ?? _z.set(0, 0, 0)).sub(off.get(up) ?? _z.set(0, 0, 0)).length(), told = `its ${id} is ${d.toFixed(2)} m from where it is in the table`; seen.add(i); i = up;
        if (d > THREE.MathUtils.clamp(this.length[this.index.get(id)!] * SLACK, LEAST, FAR)) throw new Error(told); if (d > OUT && !odd.includes(told)) odd.push(told);
      }
      bones.forEach((bone, b) => { lay[b] = new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, boneInverses[b]).multiply(skin.bindMatrix); }); for (const b of used.keys()) { over = lay[b].determinant() < 0; break; }
    }
    /** `as`: a place, the way out of a surface, or a way along it. */
    const laid = (name: string, as: 'place' | 'out' | 'along'): void => {
      const was = g.getAttribute(name); if (!was) return; const size = was.itemSize, now = new Float32Array(count * size), turn = as === 'out' ? lay.map(m => new THREE.Matrix3().getNormalMatrix(m)) : [];
      for (let i = 0; i < count; i++) {
        _z.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = share[i * 4 + k]; if (!w) continue; const b = from[i * 4 + k]; _x.set(was.getX(i), was.getY(i), was.getZ(i)); if (as === 'place') _x.applyMatrix4(lay[b]); else if (as === 'out') _x.applyMatrix3(turn[b]).normalize(); else _x.transformDirection(lay[b]); _z.addScaledVector(_x, w); }
        if (as !== 'place') _z.normalize(); now[i * size] = _z.x; now[i * size + 1] = _z.y; now[i * size + 2] = _z.z; if (size > 3) now[i * size + 3] = over ? -was.getW(i) : was.getW(i);
      }
      g.setAttribute(name, new THREE.BufferAttribute(now, size));
    };
    for (let i = 0; i < count; i++) { const sum = share[i * 4] + share[i * 4 + 1] + share[i * 4 + 2] + share[i * 4 + 3]; for (let k = 0; k < 4; k++) share[i * 4 + k] /= sum; }
    laid('position', 'place'); laid('normal', 'out'); laid('tangent', 'along'); g.setAttribute('skinIndex', new THREE.BufferAttribute(own, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(share, 4));
    // (what was mirrored is the other way round by now, and would be seen from inside: every triangle of it is turned)
    if (over) { const n = g.index?.count ?? count, turned = new Uint32Array(n); for (let i = 0; i < n; i++) { const j = i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i; turned[i] = g.index ? g.index.getX(j) : j; } g.setIndex(new THREE.BufferAttribute(turned, 1)); }
    g.computeBoundingBox(); g.computeBoundingSphere(); return { g, triangles: (g.index?.count ?? count) / 3 };
  }

  dispose(): void { this.gone = true; this.skeleton.dispose(); this.root.removeFromParent(); }
}
