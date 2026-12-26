import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AssetCache } from '../assetLifetime';
import { sceneryLoads } from '../assetLoadQueue';
import { ENEMY_ELASTICITY_PROFILES, enemyElasticPulse } from './elasticity';
import { LEAPER, leaperPitch } from './leaper';
import { ease } from './motion';
import { FIN } from './specialists';
import { paintEnemy } from './livery';
import type { EnemyAnimationFrame, EnemyVisual, EnemyVisualDiagnostics } from './types';

/**
 * THE HARBOUR MARLIN, a show-off. The model (`tools/enemies/extract_marlin.mjs`) has no motion of its own: its bones are stations
 * along the fish, and they are laid along a curve here, every step, so that it can stretch like an arrow, bend like a banana and
 * be stamped flat without ever being scaled as a whole. Where it is and which way it faces is the rules' business (`leaper.ts`).
 */

/** Fish and water are painted by their corners. The toon look draws a line round every numbered part of such a surface. */
function painted(name: string): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }); material.name = name;
  material.onBeforeCompile = shader => { shader.vertexShader = 'attribute float rigidPart;\n' + shader.vertexShader; };
  material.customProgramCacheKey = () => 'marlin-parts'; return material;
}

// ---------------------------------------------------------------- the model, shared by all marlins of a level
interface Model { geometry: THREE.BufferGeometry; material: THREE.Material; bones: { name: string; at: THREE.Vector3 }[]; inverses: THREE.Matrix4[] }
const SPINE = ['tail', 'back4', 'back3', 'back2', 'back1', 'chest', 'neck', 'head'] as const;
const PARTS = ['tailUp', 'tailDown', 'jaw', 'bill', 'billTip', 'tongue', 'finLeft', 'finRight', 'eyeLeft', 'eyeRight', 'pupilLeft', 'pupilRight', 'lidLeft', 'lidRight', 'sail0', 'sail1', 'sail2', 'sail3', 'sail4', 'sail5'] as const;
const SAIL = PARTS.slice(-6), SIDES = [{ fin: 'finLeft', eye: 'eyeLeft', pupil: 'pupilLeft', lid: 'lidLeft' }, { fin: 'finRight', eye: 'eyeRight', pupil: 'pupilRight', lid: 'lidRight' }];
const models = new AssetCache<string, Model>(async (url, _dependency, wanted) => {
  const gltf = await sceneryLoads.run(() => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url), wanted);
  let skin: THREE.SkinnedMesh | undefined;
  gltf.scene.traverse(node => { if ((node as THREE.SkinnedMesh).isSkinnedMesh) skin = node as THREE.SkinnedMesh; });
  const found = skin?.skeleton.bones.map(bone => bone.name) ?? [];
  for (const name of [...SPINE, ...PARTS]) if (!found.includes(name)) throw new Error(`Marlin model: no bone ${name}`);
  const { geometry, skeleton } = skin!, part = geometry.getAttribute('_part');
  for (const material of [skin!.material].flat()) material.dispose();
  if (part) { geometry.setAttribute('rigidPart', part); geometry.deleteAttribute('_part'); }
  const material = painted('Marlin');
  geometry.userData.shared = material.userData.shared = true;
  return { geometry, material, bones: skeleton.bones.map(bone => ({ name: bone.name, at: bone.position.clone() })), inverses: skeleton.boneInverses };
}, model => { model.geometry.dispose(); model.material.dispose(); });

// ---------------------------------------------------------------- what it can do with itself
/** Angles in radians, sizes as factors, `up` in metres. `bend` is an arch with its back up, `nod` and `turn` are its head's. */
const CALM = {
  pitch: 0, yaw: 0, roll: 0, up: 0, bend: 0, sway: 0, tailBend: 0, tailSway: 0, nod: 0, turn: 0, wave: 0,
  long: 1, thick: 1, wide: 1, puff: 0, sail: 1, lean: 0, flutter: 0, fork: 0, finUp: 0, finBack: 0, finBeat: 0,
  jaw: 0, whip: 0, tongue: 0, eye: 1, pop: 0, pupil: 1, ahead: 0, above: 0, lid: .3, wink: 0, scowl: 0,
};
type Pose = typeof CALM;
const KEYS = Object.keys(CALM) as (keyof Pose)[];
const E = ENEMY_ELASTICITY_PROFILES.leaper;
/** 0 before `a`, 1 from `b` on; and that with an end to it. */
const span = (n: number, a: number, b: number): number => ease((n - a) / (b - a)), hold = (n: number, a: number, b: number, c: number, d: number): number => span(n, a, b) * (1 - span(n, c, d));
/** A squash, its rebound and its settling, between two steps. */
const spring = (n: number, from: number, to: number): number => enemyElasticPulse((n - from) / 60, (to - from) / 60);

/** The leap, in steps of 1/60 s (60 in all). `viewer` is the side of it he is seen from, -1 .. 1. */
function leapPose(p: Pose, n: number, climb: number, viewer: number): void {
  const rise = 1 - span(n, 16, 23), show = hold(n, 17, 21, 29, 34), over = hold(n, 28, 34, 47, 55), dive = span(n, 47, 55);
  const snap = spring(n, 16, 32) * E.rebound, flick = spring(n, 22, 37) * E.anticipation, pat = spring(n, 30, 46) * E.landing;
  p.pitch = leaperPitch(climb) * (1 - .3 * over) + .1 * show; p.pitch += (1.42 - p.pitch) * .92 * rise; // (straight up through the water, whatever its path)
  p.up = .75 * over * Math.abs(Math.sin(leaperPitch(climb))); // (its back is where the rules let him land)
  p.long = 1 + .3 * rise + .12 * dive + .06 * show + .1 * snap - .05 * pat; p.thick = 1 - .15 * rise - .06 * dive - .08 * snap + .06 * pat; p.wide = p.thick;
  p.bend = -.42 * show + 1.35 * over + .12 * rise; p.tailBend = .6 * flick + .25 * over; p.nod = -.12 * show + .1 * over; p.wave = .5 * rise + .2 * show; p.tailSway = .3 * rise;
  p.roll = -viewer * (.16 * show + .3 * over); p.yaw = viewer * .1 * show; p.turn = viewer * (.42 * show + .12 * over);
  p.puff = over; p.sail = .07 + 1.11 * hold(n, 17, 20, 26, 32) - .3 * snap * show; p.lean = .4 * rise + .9 * over; p.flutter = .25 * rise + .2 * over + .1 * show;
  p.fork = 1.05 * (1 - span(n, 18, 22)) + .35 * dive; p.finBack = .85 * rise + .3 * over + .7 * dive; p.finUp = 1.15 * show - .1 * over; p.finBeat = show;
  p.jaw = .55 * show; p.whip = -.2 * snap;
  p.lid = .25 + .8 * show; p.wink = -(viewer || 1) * hold(n, 23, 25, 31, 33); p.scowl = .3 * rise; p.ahead = -.12 * show; p.above = .1 * show + .5 * over; p.pupil = 1 + .15 * show;
}
/** He came down on its back, `feet` over its middle: stamped flat, then all eyes, then a stone. */
function bonkPose(p: Pose, n: number, viewer: number, feet: number): void {
  const flat = 1 - span(n, 4, 9), back = spring(n, 5, 23) * E.landing, limp = span(n, 6, 15), rattle = Math.sin(n * 1.9) * (1 - span(n, 6, 28)), roll = span(n, 12, 34);
  p.up = Math.max(0, feet - .2) * (1 - span(n, 2, 10));
  p.pitch = .12 * rattle - .85 * roll; p.roll = -viewer * (.25 + .5 * roll) + .14 * rattle;
  p.long = 1 - .2 * flat - .12 * back; p.thick = 1 - .62 * flat + .26 * back; p.wide = 1 + .6 * flat - .18 * back;
  p.bend = -1.3 * flat - .85 * limp + .35 * back; p.tailBend = -.55 * limp; p.nod = -.25 * flat; p.wave = .5 * rattle + .2 * limp;
  p.sail = .1 + .5 * limp; p.lean = .7 - .8 * limp; p.flutter = .6 * limp; p.finUp = .9 * flat + 1.25 * limp; p.finBack = .2 * limp; p.finBeat = 1.6 * limp;
  p.jaw = .95 - .25 * limp; p.whip = -.5 * flat + .25 * back; p.tongue = 1; p.eye = 1.65 - .2 * limp; p.pop = .1 * flat + .05 * limp; p.pupil = .55; p.lid = 1.5; p.above = .5 * flat - .1 * limp; p.fork = -.2 * flat;
}
/** Spun away: bent like a boomerang, and round and round. */
function flungPose(p: Pose, n: number): void {
  const hit = spring(n, 0, 24) * E.defeat;
  p.pitch = .2; p.roll = n * .42; p.bend = 1.05; p.tailBend = .45; p.long = 1 + .2 * hit; p.thick = 1 - .22 * hit; p.wide = p.thick;
  p.sail = .7; p.lean = .4; p.flutter = .5; p.finUp = .8; p.finBeat = 1; p.jaw = .8; p.tongue = 1; p.eye = 1.45; p.pop = .05; p.pupil = .55; p.lid = 1.5; p.wave = .4;
}

// ---------------------------------------------------------------- how a pose becomes bones
const ALONG = [-1, -.8, -.58, -.36, -.14, .08, .3, .52], STANDS = 5;
/** How the joints share out a bend of the whole body, one of its rear and one of its head; and how much each station gives when
 * it is squashed. */
const WHOLE = [.12, .16, .17, .17, .15, .13, .1], REAR = [.42, .34, .24, 0, 0, 0, 0], FRONT = [0, 0, 0, 0, 0, .35, .65], GIVES = [.2, .4, .7, .95, 1, 1, .9, .55], PUFF = [0, 0, .25, .8, 1, .95, .6, 0];
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), LOOK = [new THREE.Vector3(1, .06, .42).normalize(), new THREE.Vector3(-1, .06, .42).normalize()];
const v = new THREE.Vector3(), w = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), r = new THREE.Quaternion(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), m = new THREE.Matrix4(), size = new THREE.Vector3();

class Rig {
  readonly mesh: THREE.SkinnedMesh; readonly skeleton: THREE.Skeleton;
  private readonly bones = new Map<string, THREE.Bone>(); private readonly rest = new Map<string, THREE.Vector3>();
  private readonly at = SPINE.map(() => new THREE.Vector3()); private readonly way = SPINE.map(() => new THREE.Quaternion()); private readonly spine: THREE.Bone[]; private readonly sail: THREE.Bone[]; private readonly foot: THREE.Vector3[];
  constructor(model: Model) {
    const bones = model.bones.map(({ name, at }) => { const bone = new THREE.Bone(); bone.name = name; bone.position.copy(at); bone.updateMatrix(); bone.matrixAutoUpdate = false; this.bones.set(name, bone); this.rest.set(name, at); return bone; });
    this.mesh = new THREE.SkinnedMesh(model.geometry, model.material); this.mesh.name = 'Marlin'; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.skeleton = new THREE.Skeleton(bones, model.inverses); this.mesh.bind(this.skeleton, new THREE.Matrix4());
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, .1), 2.6); // (however it bends; so that it is not measured, and is left out where it cannot be seen)
    this.spine = SPINE.map(name => this.bones.get(name)!); this.sail = SAIL.map(name => this.bones.get(name)!); this.foot = SAIL.map(name => this.rest.get(name)!);
  }
  addTo(body: THREE.Object3D): void { body.add(this.mesh, ...this.skeleton.bones); }

  /** A part that sits on another: carried by station `on`, turned by `turned` about its own foot. */
  private carry(name: string, on: number, turned: THREE.Quaternion, scale: number, out = 0): THREE.Matrix4 {
    const bone = this.bones.get(name)!; v.copy(this.rest.get(name)!); v.z -= ALONG[on]; v.x += out; v.applyMatrix4(this.spine[on].matrix);
    bone.matrix.compose(v, q.copy(this.way[on]).multiply(turned), size.setScalar(scale)); bone.matrixWorldNeedsUpdate = true; return bone.matrix;
  }
  /** One that sits on such a part. */
  private carryOn(name: string, on: string, turned: THREE.Quaternion, forward = 0): void {
    const bone = this.bones.get(name)!; v.copy(this.rest.get(name)!).sub(this.rest.get(on)!); v.z += forward;
    bone.matrix.copy(this.bones.get(on)!.matrix).multiply(m.compose(v, turned, one)); bone.matrixWorldNeedsUpdate = true;
  }

  /** Lays the next station along the curve: the one before joint `j`, or behind it. */
  private joint(p: Pose, time: number, j: number, on: boolean): void {
    const { at, way } = this, ripple = Math.sin(time * 26 + j * .95) * p.wave * .16 * (1.25 - j * .15);
    turn.setFromEuler(euler.set(WHOLE[j] * p.bend + REAR[j] * p.tailBend + FRONT[j] * p.nod + ripple * .7, WHOLE[j] * p.sway + REAR[j] * p.tailSway * Math.sin(time * 26 + j) + FRONT[j] * p.turn + ripple, 0));
    const from = on ? j : j + 1, to = on ? j + 1 : j, half = (ALONG[j + 1] - ALONG[j]) * p.long * (on ? .5 : -.5);
    way[to].copy(way[from]).multiply(on ? turn : turn.invert()); at[to].copy(at[from]).add(v.set(0, 0, half).applyQuaternion(way[from])).add(v.set(0, 0, half).applyQuaternion(way[to]));
  }
  pose(p: Pose, time: number): void {
    const { at, way, spine } = this;
    at[STANDS].set(0, .02 * p.puff, ALONG[STANDS] * p.long); way[STANDS].identity();
    for (let j = STANDS; j < 7; j++) this.joint(p, time, j, true);
    for (let j = STANDS - 1; j >= 0; j--) this.joint(p, time, j, false);
    for (let i = 0; i < 8; i++) { const long = i === 7 ? 1 + (p.long - 1) * .5 : p.long;
      spine[i].matrix.compose(at[i], way[i], size.set(1 + (p.wide - 1) * GIVES[i] + .1 * p.puff * PUFF[i], 1 + (p.thick - 1) * GIVES[i] + .16 * p.puff * PUFF[i], long)); spine[i].matrixWorldNeedsUpdate = true; }
    this.carry('jaw', 7, turn.setFromAxisAngle(X, p.jaw), 1); this.carryOn('tongue', 'jaw', turn.setFromAxisAngle(X, -.35 * p.tongue + .25 * p.tongue * Math.sin(time * 31)), .16 * p.tongue);
    this.carry('bill', 7, turn.setFromAxisAngle(X, p.whip * .45), 1); this.carryOn('billTip', 'bill', turn.setFromAxisAngle(X, p.whip * .8));
    this.carry('tailUp', 0, turn.setFromAxisAngle(X, -p.fork), 1); this.carry('tailDown', 0, turn.setFromAxisAngle(X, p.fork), 1);
    for (let i = 0; i < 2; i++) { const k = i ? -1 : 1, side = SIDES[i], beat = Math.sin(time * 34 + i * .6) * .22 * p.finBeat;
      this.carry(side.fin, 6, turn.setFromAxisAngle(Z, k * (p.finUp + beat)).multiply(r.setFromAxisAngle(Y, k * p.finBack)), 1);
      this.carry(side.eye, 7, turn.identity(), p.eye, k * p.pop);
      // (a small pupil still has to lie on the eye: what it loses in width it gains in height)
      const look = LOOK[i], tall = Math.max(1, Math.sqrt(Math.max(.2, 1.03 - p.pupil * p.pupil * .282)) / .847), e = this.carry(side.pupil, 7, turn.setFromAxisAngle(Y, -k * p.ahead).multiply(r.setFromAxisAngle(Z, k * p.above)), p.eye, k * p.pop), s = p.pupil, d = tall - s;
      e.multiply(m.set(s + d * look.x * look.x, d * look.x * look.y, d * look.x * look.z, 0, d * look.x * look.y, s + d * look.y * look.y, d * look.y * look.z, 0, d * look.x * look.z, d * look.y * look.z, s + d * look.z * look.z, 0, 0, 0, 0, 1));
      this.carry(side.lid, 7, turn.setFromAxisAngle(Z, k * (p.lid - Math.max(0, k * p.wink) * 1.9)).multiply(r.setFromAxisAngle(X, p.scowl)), p.eye * (1 - .15 * ease((p.lid - 1.1) / .3)), k * p.pop); // (wide open: they are gone into the eyes)
    }
    // The sail stands on the back between two stations, and is drawn up, laid back and waved from there.
    for (let i = 0; i < SAIL.length; i++) { const bone = this.sail[i], foot = this.foot[i]; let j = 0; while (j < 6 && foot.z > ALONG[j + 1]) j++;
      const t = ease((foot.z - ALONG[j]) / (ALONG[j + 1] - ALONG[j])), a = spine[j].matrix.elements, b = spine[j + 1].matrix.elements, e = bone.matrix.elements; v.set(0, foot.y, foot.z - ALONG[j]).applyMatrix4(spine[j].matrix); w.set(0, foot.y, foot.z - ALONG[j + 1]).applyMatrix4(spine[j + 1].matrix);
      for (let c = 0; c < 12; c++) e[c] = a[c] * (1 - t) + b[c] * t; v.lerp(w, t); e[12] = v.x; e[13] = v.y; e[14] = v.z;
      const up = p.sail / Math.max(.4, 1 + (p.thick - 1) * GIVES[j]), wave = Math.sin(time * 30 - i * 1.1) * p.flutter * .3;
      bone.matrix.multiply(m.set(1, wave, 0, 0, 0, up, 0, 0, 0, -p.lean * up, 1, 0, 0, 0, 0, 1)); bone.matrixWorldNeedsUpdate = true; }
  }
}

// ---------------------------------------------------------------- the water it throws about
/** The column's sides and rings (the last of them close its head; when it falls apart, so many make one lump), the drops there can
 * be, the rings that run outwards and the points they stand up in, the heads of foam on the column and round its foot; how fast
 * drops fall, which of them are drawn as round as foam, and how large the one is that leaves the tip of a splash; and for how many steps it still gets its shape when nobody sees it. */
const ROUND = 16, RINGS = 60, DOME = 9, LUMP = 12, DROPS = 60, WAVES = 3, WAVE_ROUND = 42, WAVE_EDGE = 6, POINTS = 7, FOAM = 10, BOIL = 8, FALL = 34, HEAVY = .2, TIP = .4, UNSEEN = 12;
const WHITE = [.9, .96, 1] as const, BLUE = [.3, .7, .92] as const, STREAKS = [2, 3, 4, 10, 11];
/** How far under the top of its leap the spout stops. The levels put that top between a foot under the deck he leaps from and a metre
 * over it: either way its head stands in the gap where he looks, and what stands over the gap is clear of it. */
export const SPOUT_SHORT = 1.6;

/** What every marlin's water shares: the paint, and the shapes of a drop and of a head of foam. */
let kit: { users: number; paint: THREE.Material; drop: THREE.BufferGeometry; foam: THREE.BufferGeometry } | undefined;
function ball(detail: number): THREE.BufferGeometry {
  const rough = new THREE.IcosahedronGeometry(1, detail); rough.deleteAttribute('uv'); const shape = mergeVertices(rough), count = shape.getAttribute('position').count; rough.dispose(); shape.userData.shared = true;
  shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3)); shape.setAttribute('rigidPart', new THREE.BufferAttribute(new Float32Array(count), 1)); return shape;
}
function takeKit(): NonNullable<typeof kit> {
  if (!kit) { kit = { users: 0, paint: painted('Marlin water'), drop: ball(1), foam: ball(3) }; kit.paint.userData.shared = true; }
  kit.users++; return kit;
}
function returnKit(): void { if (kit && --kit.users === 0) { kit.paint.dispose(); kit.drop.dispose(); kit.foam.dispose(); kit = undefined; } }

class Water {
  /** Everything below is measured from the point of the surface where the spout stands, and does not turn with the fish. */
  readonly sea = new THREE.Group();
  readonly column: THREE.Mesh<THREE.BufferGeometry, THREE.Material>; readonly drops: THREE.InstancedMesh; readonly foam: THREE.InstancedMesh;
  /** How high the column stands now, and whether the fish is still in it. */
  top = 0;
  /** Steps since a camera last drew any of it, or of its fish: what nobody sees is not given a new shape. (Its sphere is far larger
   * than the water: it is in shape again before it comes into the picture.) */
  unseen = 0;
  get closed(): boolean { return this.mode === 'spout'; }
  private readonly origin = new THREE.Vector3(NaN, 0, 0); private readonly place: Float32Array; private readonly facing: Float32Array;
  private mode: 'none' | 'spout' | 'fall' | 'plume' = 'none'; private speed = 0; private age = 0; private stout = 1; private reach = 0; private fallen = 0; private grown = 0; private clock = 0; private owed = 0; private seed = 1; private drawn = false;
  /** Where the column stands on the surface, and how it leans: this far aside at this height. */
  private footX = 0; private footZ = 0; private asideX = 0; private asideZ = 0; private asideAt = 1; private bulge = -99;
  private readonly drop = { x: new Float32Array(DROPS), y: new Float32Array(DROPS), z: new Float32Array(DROPS), vx: new Float32Array(DROPS), vy: new Float32Array(DROPS), vz: new Float32Array(DROPS), size: new Float32Array(DROPS), life: new Float32Array(DROPS), age: new Float32Array(DROPS).fill(-1) }; private nextDrop = 0;
  private readonly wave = Array.from({ length: WAVES }, () => ({ age: -1, life: 1, x: 0, y: 0, z: 0, from: 0, to: 1, thick: .1, tall: 0, falls: 0 }));
  private readonly ringY = new Float32Array(RINGS); private readonly ringR = new Float32Array(RINGS);
  private readonly shared = takeKit();

  constructor() {
    const body = RINGS * ROUND * 2, count = body + WAVES * WAVE_ROUND * WAVE_EDGE, colour = new Float32Array(count * 3), part = new Float32Array(count), index: number[] = [];
    this.place = new Float32Array(count * 3); this.facing = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { // (a ring is white outside and blue inside, and there is a line between the two)
      const edge = i - body, inside = edge % WAVE_EDGE < WAVE_EDGE / 2; colour.set((edge < 0 ? STREAKS.includes((i % (ROUND * 2)) >> 1) : inside) ? BLUE : WHITE, i * 3); part[i] = edge < 0 ? 0 : 1 + Math.floor(edge / WAVE_ROUND / WAVE_EDGE) + (inside ? WAVES : 0);
    }
    for (let k = 0; k + 1 < RINGS; k++) for (let s = 0; s < ROUND; s++) { const a = (k * ROUND + s) * 2, b = a + ROUND * 2; index.push(a, b, a + 1, a + 1, b, b + 1); }
    for (let j = 0; j < WAVES; j++) for (let s = 0; s < WAVE_ROUND; s++) for (const t of [0, 1, 3, 4]) { const at = body + j * WAVE_ROUND * WAVE_EDGE, a = at + s * WAVE_EDGE + t, c = at + (s + 1) % WAVE_ROUND * WAVE_EDGE + t; index.push(a, c, a + 1, a + 1, c, c + 1); }
    const geometry = new THREE.BufferGeometry(); geometry.setIndex(index);
    geometry.setAttribute('position', new THREE.BufferAttribute(this.place, 3).setUsage(THREE.DynamicDrawUsage)); geometry.setAttribute('normal', new THREE.BufferAttribute(this.facing, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3)); geometry.setAttribute('rigidPart', new THREE.BufferAttribute(part, 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 13); geometry.boundingBox = new THREE.Box3(new THREE.Vector3(-5, -1, -5), new THREE.Vector3(5, 16, 5));
    this.column = new THREE.Mesh(geometry, this.shared.paint); this.column.name = 'Spout'; this.column.castShadow = true; this.column.userData.receiveShadow = false; // (white water with shadows on it only looks dirty)
    this.column.onBeforeRender = () => { this.unseen = 0; };
    const many = (name: string, shape: THREE.BufferGeometry, most: number): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(shape, this.shared.paint, most); mesh.name = name; mesh.count = 0; mesh.userData.castShadow = mesh.userData.receiveShadow = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3); mesh.boundingSphere = geometry.boundingSphere; mesh.boundingBox = geometry.boundingBox; return mesh; };
    this.drops = many('Drops', this.shared.drop, DROPS); this.foam = many('Foam', this.shared.foam, FOAM + BOIL);
    this.sea.name = 'Marlin water'; this.sea.visible = false; this.sea.add(this.column, this.drops, this.foam);
  }

  private chance(): number { this.seed = this.seed * 48271 % 2147483647; return this.seed / 2147483647; }
  private between(a: number, b: number): number { return a + (b - a) * this.chance(); }
  /** The middle of the column at a height. */
  private middleX(y: number): number { return this.footX + this.asideX * Math.min(1.4, Math.max(0, y) / this.asideAt) ** 1.4 + Math.sin(y * .95 - this.clock * 15) * (.12 + .015 * y) * ease(y / 2.5); }
  private middleZ(y: number): number { return this.footZ + this.asideZ * Math.min(1.4, Math.max(0, y) / this.asideAt) ** 1.4 + Math.sin(y * .8 - this.clock * 12 + 1) * (.1 + .01 * y) * ease(y / 2.5); }

  private throwDrop(x: number, y: number, z: number, out: number, up: number, size: number, life: number, round = this.chance() * Math.PI * 2): void {
    const d = this.drop, i = this.nextDrop; this.nextDrop = (i + 1) % DROPS;
    d.x[i] = x; d.y[i] = y; d.z[i] = z; d.vx[i] = Math.cos(round) * out; d.vz[i] = Math.sin(round) * out; d.vy[i] = up; d.size[i] = size; d.life[i] = life; d.age[i] = 0;
  }
  private runWave(x: number, y: number, z: number, from: number, to: number, thick: number, tall: number, life: number, falls = 0): void {
    let oldest = this.wave[0]; for (const wave of this.wave) if (wave.age < 0) { oldest = wave; break; } else if (wave.age / wave.life > oldest.age / oldest.life) oldest = wave;
    oldest.age = 0; oldest.life = life; oldest.x = x; oldest.y = y; oldest.z = z; oldest.from = from; oldest.to = to; oldest.thick = thick; oldest.tall = tall; oldest.falls = falls;
  }
  /** A spray from any point (of the group's own space). */
  spray(at: THREE.Vector3, count: number): void { for (let i = 0; i < count; i++) this.throwDrop(at.x - this.origin.x, at.y - this.origin.y, at.z - this.origin.z, this.between(2, 7), this.between(-1, 8), this.between(.07, .18), this.between(.35, .6)); }
  /** What he stamps out of its mouth, a little every step. `up`: how far over the group its body lies, `facing`: the way the group is turned. */
  spit(at: THREE.Vector3, up: number, facing: number): void {
    const x = at.x - this.origin.x + Math.sin(facing) * 1.1, z = at.z - this.origin.z + Math.cos(facing) * 1.1;
    for (let i = 0; i < 3; i++) this.throwDrop(x, at.y - this.origin.y + up - .08, z, this.between(8, 13), this.between(1.5, 5), this.between(.09, .19), this.between(.3, .5), Math.PI / 2 - facing + this.between(-.16, .16));
  }
  /** The column's head flies apart, and what is left of it comes down. */
  burst(): void {
    if (this.mode !== 'spout') return;
    const x = this.middleX(this.top), z = this.middleZ(this.top);
    // (a heavy drop leaves each point of the crown, the light ones fly up out of its middle)
    for (let i = 0; i < POINTS * 4; i++) { const heavy = i % 4 === 0, round = i / POINTS / 4 * Math.PI * 2 + (heavy ? 0 : this.between(-.1, .1)), r = heavy ? .6 : .4;
      this.throwDrop(x + Math.cos(round) * r, this.top + (heavy ? 0 : this.between(.05, .45)), z + Math.sin(round) * r, heavy ? this.between(3.6, 5) : this.between(3, 6.5), heavy ? this.between(4.5, 6.5) : this.between(3.5, 8.5), heavy ? this.between(.21, .3) : this.between(.08, .17), heavy ? .6 : this.between(.4, .7), round); }
    this.runWave(x, this.top - .35, z, .55, 1.8, .17, .95, .45, 1.5); this.runWave(this.footX, .04, this.footZ, .9, 3, .2, .3, .7);
    this.mode = 'fall'; this.speed = this.fallen = 0; this.age = 0; this.reach = this.top;
  }
  /** Something went in, or was thrown in. */
  splash(at: THREE.Vector3, hard: boolean): void {
    const x = at.x - this.origin.x, z = at.z - this.origin.z;
    for (let i = 0; i < (hard ? 30 : 9); i++) this.throwDrop(x, .1, z, hard ? this.between(.8, 4.5) : this.between(.5, 2), hard ? this.between(10, 22) : this.between(3, 7), hard ? this.between(.1, .32) : this.between(.06, .13), hard ? this.between(.6, 1.1) : .5);
    this.runWave(x, .04, z, hard ? 1.1 : .3, hard ? 3.4 : 1.9, hard ? .26 : .13, hard ? 1.6 : .25, hard ? .8 : .55);
    if (!hard) return;
    this.mode = 'plume'; this.age = 0; this.footX = x; this.footZ = z; this.asideX = this.asideZ = this.fallen = 0; this.top = .1; this.reach = 7;
  }

  /** `surface`: the height of the water in the world, `over`: the fish's middle over it, `tip`: the end of its bill, `high`: its whole leap. */
  update(dt: number, group: THREE.Object3D, state: string, steps: number, surface: number, over: number, tip: number, high: number): void {
    this.clock += dt; this.age += dt; if (dt > 0) this.unseen++;
    if (state === 'spout' && (this.mode !== 'spout' || Number.isNaN(this.origin.x))) this.stand(group, surface, high);
    else if (Number.isNaN(this.origin.x)) this.origin.set(group.position.x, surface, group.position.z);
    const reach = Math.max(1.5, high - SPOUT_SHORT), warn = LEAPER.warn * 60; this.bulge = -99;
    if (this.mode === 'spout') {
      if (state === 'spout') { // up it comes, boils, and holds its breath
        const s = Math.min(1, steps / warn), hush = ease((steps - warn + 7) / 7); this.top = reach * (1 - (1 - s) ** 2.8) * (1 - .06 * hush); this.stout = 1 + .16 * hush; this.grown = s;
        this.owed += dt * (s > .15 ? 42 : 0); for (; this.owed >= 1; this.owed--) { const round = this.chance() * Math.PI * 2, r = .7; this.throwDrop(this.middleX(this.top) + Math.cos(round) * r, this.top - .2, this.middleZ(this.top) + Math.sin(round) * r, this.between(2.4, 5), this.between(2, 6.5), this.between(.07, .15), .8, round); }
      } else if (state === 'leap') { // it is in there
        const push = ease((tip - reach + 3) / 3); this.top = reach * (1 - .06 * (1 - push)) + .3 * push; this.stout = 1.16 - .2 * push; this.bulge = over; this.lean(group, over);
        if (tip > this.top + .15) this.burst();
      } else { this.mode = 'fall'; this.speed = this.fallen = 0; this.age = 0; this.reach = this.top; }
    } else if (this.mode === 'fall') { this.speed += 42 * dt; this.fallen += this.speed * dt; this.top = this.reach - this.fallen * .8; this.stout = Math.max(0, 1 - (this.age / .8) ** 2); if (state === 'leap' && this.age < .3) this.bulge = over; } // (it is on its way out; when it comes down again it is beside it)
    else if (this.mode === 'plume') { const rise = .15; if (this.age >= rise && this.fallen === 0) { // (the drop is the one that stood there: as large, and as white)
        this.fallen = 1; if (this.nextDrop % 3 === 1) this.nextDrop++; const i = this.nextDrop; this.throwDrop(this.middleX(this.reach), this.reach - TIP, this.middleZ(this.reach), .6, 5, TIP, .8); this.drop.age[i] = .05; }
      this.top = this.reach * (this.age < rise ? 1 - (1 - this.age / rise) ** 2 : 1) - 24 * Math.max(0, this.age - rise) ** 2; this.stout = Math.max(.4, 1.25 - this.age * 1.4); }
    if (this.mode === 'none' || this.mode !== 'spout' && (this.top < .25 || this.stout <= 0)) { this.mode = 'none'; this.top = 0; }

    const d = this.drop; let wet = this.mode !== 'none';
    for (let i = 0; i < DROPS; i++) if (d.age[i] >= 0) { d.age[i] += dt; d.vy[i] -= FALL * dt; d.x[i] += d.vx[i] * dt; d.y[i] += d.vy[i] * dt; d.z[i] += d.vz[i] * dt; if (d.y[i] < -.2 || d.age[i] > d.life[i]) d.age[i] = -1; else wet = true; }
    for (const wave of this.wave) if (wave.age >= 0) { wave.age += dt; if (wave.age >= wave.life) wave.age = -1; else wet = true; }
    if (wet && !this.sea.visible) this.unseen = 0; // (it is only just there)
    this.sea.visible = wet; if (!wet) { this.drops.count = this.foam.count = 0; return; }
    this.sea.quaternion.copy(group.quaternion).invert(); this.sea.position.copy(this.origin).sub(group.position).applyQuaternion(this.sea.quaternion);
    if (this.unseen > UNSEEN) return;
    this.drawColumn(); this.drawWaves(); this.drawDrops();
    this.column.geometry.attributes.position.needsUpdate = this.column.geometry.attributes.normal.needsUpdate = true;
  }
  /** A new spout, here. (Drops still in the air stay where they are.) */
  private stand(group: THREE.Object3D, surface: number, high: number): void {
    const { x, y, z } = this.origin, d = this.drop, { boundingSphere, boundingBox } = this.column.geometry; boundingSphere!.center.y = high / 2; boundingSphere!.radius = high / 2 + 7; boundingBox!.max.y = high + 4; this.origin.set(group.position.x, surface, group.position.z);
    if (!Number.isNaN(x)) { for (let i = 0; i < DROPS; i++) { d.x[i] += x - this.origin.x; d.y[i] += y - this.origin.y; d.z[i] += z - this.origin.z; } for (const wave of this.wave) { wave.x += x - this.origin.x; wave.y += y - this.origin.y; wave.z += z - this.origin.z; } }
    this.mode = 'spout'; this.age = this.owed = this.top = this.footX = this.footZ = this.asideX = this.asideZ = 0; this.asideAt = 1; this.runWave(0, .04, 0, .3, 1.6, .2, .5, .6);
  }
  private lean(group: THREE.Object3D, over: number): void { if (over < 1) return; this.asideX = group.position.x - this.origin.x - this.footX; this.asideZ = group.position.z - this.origin.z - this.footZ; this.asideAt = over; }

  /** How thick it is at a height, where the fish is in it also (`now` is where that piece of it is by now), and round at its head. */
  private girth(y: number, now: number, high: number, headR: number, to: number): number {
    if (this.mode === 'plume') { // a jet with one drop on its tip, and no foam: nobody is to take it for a new spout
      const jet = 1.05 * this.stout * Math.max(0, 1 - Math.max(0, y) / high) ** 1.15 * (1 + .1 * Math.sin(y * 3 - this.clock * 20)); return this.fallen > 0 ? jet : Math.max(jet, TIP * Math.sqrt(Math.max(0, 1 - ((y - high) / TIP + 1) ** 2)));
    }
    const body = .5 * this.stout + (this.mode === 'fall' ? 0 : .42 * Math.exp(-Math.max(0, y) / .5)), head = headR * Math.exp(-(((high - .6 - y) / .8) ** 2)), gulp = 1 + .11 * Math.sin(y * 2.5 - this.clock * 17) * ease(y / 1.5), fish = .84 * Math.exp(-(Math.abs((now - this.bulge + .55) / 1.9) ** 3));
    return ((body ** 5 + head ** 5) * gulp ** 5 + fish ** 5) ** .2 * (y > to ? Math.sqrt(Math.max(0, 1 - ((y - to) / headR / .95) ** 2)) : 1);
  }
  private drawColumn(): void {
    const { place, facing, ringY, ringR, top, clock } = this;
    if (this.mode === 'none') { if (this.drawn) place.fill(0, 0, RINGS * ROUND * 6); this.drawn = false; return; }
    this.drawn = true;
    const falls = this.mode === 'fall', round = this.mode === 'plume' ? 1 : .95, torn = falls ? ease(this.age * 6) : 0, high = falls ? this.reach : top, headR = Math.min(.74 * this.stout, .2 + high * .25), straight = RINGS - DOME, from = -.3, to = Math.max(from + .1, high - headR);
    for (let k = 0; k < RINGS; k++) {
      if (falls) { // as it stood, but in lumps that draw themselves together into drops with a tail, the lowest of them first and fastest
        const j = Math.floor(k / LUMP), t = (k % LUMP) / (LUMP - 1), pitch = (high - from) / (RINGS - 1), stood = from + pitch * k, middle = from + pitch * (j * LUMP + (LUMP - 1) / 2), long = 1 + Math.min(.3, this.speed * .025);
        const round = middle - Math.cos(Math.PI * t) * pitch * LUMP * .5 * (1 + (.85 * FAT[j] ** .6 * long - 1) * torn) * (.5 + .5 * this.stout), y = stood + (round - stood) * torn - this.fallen * (1 - .05 * j);
        ringY[k] = Math.max(from, y); ringR[k] = y < from ? 0 : this.girth(stood, y, high, headR, to) * (1 + (1.3 * FAT[j] / Math.sqrt(long) * Math.sin(Math.PI * (1 - (1 - t) ** (1 + .8 * torn))) ** .9 - 1) * torn);
      } else { const a = k < straight ? 0 : (k - straight + 1) / DOME * Math.PI / 2, y = k < straight ? from + (to - from) * k / (straight - 1) : to + Math.sin(a) * headR * round; ringY[k] = y; ringR[k] = this.girth(y, y, high, headR, to); }
    }
    ringR[RINGS - 1] = 0;
    let i = 0;
    for (let k = 0; k < RINGS; k++) {
      const y = ringY[k], r = ringR[k], apart = falls ? torn * Math.sin(Math.floor(k / LUMP) * 2.3 + .6) : 0, x = this.middleX(y) + .24 * apart, z = this.middleZ(y) - .12 * apart, a = Math.max(0, k - 1), b = Math.min(RINGS - 1, k + 1), slope = k === RINGS - 1 ? 9 : -(ringR[b] - ringR[a]) / Math.max(.02, ringY[b] - ringY[a]), level = 1 / Math.sqrt(1 + slope * slope), twist = y * .5 - clock * 3.4;
      for (let s = 0; s <= ROUND; s++) {
        const round = s / ROUND * Math.PI * 2, c = Math.cos(round + twist), e = Math.sin(round + twist), wide = r * (1 + .12 * Math.sin(2 * round + y * 1.3 - clock * 6) + .05 * Math.sin(5 * round - y * 2) + torn * .06 * Math.sin(3 * round + y * 3.7));
        const px = x + c * wide, pz = z + e * wide, nx = c * level, ny = slope * level, nz = e * level;
        for (const j of s === 0 ? FIRST : s === ROUND ? LAST : BOTH) { const o = (i + (s + ROUND - 1) % ROUND * 2 + 1) * 3, n = (i + s % ROUND * 2) * 3, to = j ? o : n; place[to] = px; place[to + 1] = y; place[to + 2] = pz; facing[to] = nx; facing[to + 1] = ny; facing[to + 2] = nz; }
      }
      i += ROUND * 2;
    }
  }
  /** Rings that run outwards, stand up in points like a crown while they are young, and break up into pieces at the end. */
  private drawWaves(): void {
    const { place, facing } = this; let i = RINGS * ROUND * 6;
    for (const wave of this.wave) {
      const t = wave.age < 0 ? 0 : wave.age / wave.life, on = wave.age >= 0 ? 1 : 0, r = on * (wave.from + (wave.to - wave.from) * (1 - (1 - t) ** 2)), thick = on * wave.thick * Math.min(1, .4 + t * 6), tall = on * wave.tall * Math.sin(Math.PI * Math.min(1, .12 + t * 1.05)), y = wave.y - wave.falls * t * t;
      for (let s = 0; s < WAVE_ROUND; s++) { const round = s / WAVE_ROUND * Math.PI * 2, c = Math.cos(round), e = Math.sin(round), left = ease((1 - t) * 2.9 - .6 * (.5 + .5 * Math.cos(round * 5 + 2 + wave.x))), point = left * tall * (.25 + .75 * (.5 + .5 * Math.cos(round * POINTS)) ** 1.25 * (.78 + .22 * Math.sin(round * 3 + 1)));
        for (let k = 0; k < WAVE_EDGE; k++) { const out = k === 1 ? -1 : k === 4 ? 1 : 0, up = out ? 0 : k === 2 || k === 3 ? 1 : -1, far = r + out * thick * left + (up > 0 ? point * .55 : 0); place[i] = wave.x + c * far; place[i + 1] = y + up * thick * left * .8 + (up > 0 ? point : 0); place[i + 2] = wave.z + e * far; facing[i] = c * out; facing[i + 1] = up * .6 + .25; facing[i + 2] = e * out; i += 3; } }
    }
  }
  /** One more of these at `v`, this large and so much taller than broad, turned by `q`. */
  private put(mesh: THREE.InstancedMesh, size: number, blue: boolean, tall = 1): void {
    const paint = blue ? BLUE : WHITE, broad = size / Math.sqrt(tall), at = mesh.count++; w.set(broad, size * tall, broad); mesh.setMatrixAt(at, m.compose(v, q, w)); mesh.instanceColor!.setXYZ(at, paint[0], paint[1], paint[2]);
  }
  private drawDrops(): void {
    const d = this.drop, { clock, top, drops, foam } = this; drops.count = foam.count = 0; q.identity();
    if (this.mode === 'spout') { // foam on its head: large in the middle, small round the edge
      const x = this.middleX(top), z = this.middleZ(top), on = ease(this.grown * 5);
      for (let i = 0; i < FOAM; i++) { const a = i * 2.4 + clock * 2.6, out = Math.sqrt(i / FOAM), r = .82 * out * this.stout, size = (.5 - .22 * out + .05 * Math.sin(clock * 13 + i * 2)) * on; if (size > .02) { v.set(x + Math.cos(a) * r, top + .06 - .42 * out * out + .09 * Math.sin(clock * 11 + i * 1.7), z + Math.sin(a) * r); this.put(foam, size, i % 4 === 3); } }
    }
    if (this.mode !== 'none') for (let i = 0; i < BOIL; i++) { const a = i / BOIL * Math.PI * 2 + .3 * Math.sin(clock * 3 + i), on = ease(this.age * 6) * Math.min(1, top / 2), size = (.3 + .12 * Math.sin(clock * 12 + i * 2.1)) * on; if (size > .02) { v.set(this.footX + Math.cos(a) * 1.05, .02 + .1 * Math.sin(clock * 9 + i * 1.3), this.footZ + Math.sin(a) * 1.05); this.put(foam, size, false); } }
    for (let i = 0; i < DROPS; i++) if (d.age[i] >= 0) {
      const fast = Math.sqrt(d.vx[i] ** 2 + d.vy[i] ** 2 + d.vz[i] ** 2); if (fast > .5) q.setFromUnitVectors(Y, v.set(d.vx[i] / fast, d.vy[i] / fast, d.vz[i] / fast)); else q.identity();
      v.set(d.x[i], d.y[i], d.z[i]); this.put(d.size[i] > HEAVY && foam.count < FOAM + BOIL ? foam : drops, d.size[i] * Math.min(1, .5 + d.age[i] * 12) * (1 - (d.age[i] / d.life[i]) ** 2), i % 3 === 1, 1 + Math.min(.8, fast * .05));
    }
    drops.instanceMatrix.needsUpdate = drops.instanceColor!.needsUpdate = foam.instanceMatrix.needsUpdate = foam.instanceColor!.needsUpdate = true;
  }
  reset(): void {
    this.mode = 'none'; this.top = this.speed = this.age = this.clock = this.owed = this.nextDrop = this.grown = 0; this.seed = 1; this.stout = 1; this.origin.x = NaN; this.drop.age.fill(-1); for (const wave of this.wave) wave.age = -1;
    this.place.fill(0); this.drawn = false; this.drops.count = this.foam.count = 0; this.sea.visible = false;
  }
  dispose(): void { this.sea.removeFromParent(); this.sea.clear(); this.column.geometry.dispose(); this.drops.dispose(); this.foam.dispose(); returnKit(); }
}
/** Which side of a seam a corner is on; and how fat the lumps are, from the lowest up. */
const FIRST = [0], LAST = [1], BOTH = [0, 1], FAT = [.8, 1.05, .72, .95, 1.15];

/** How high it leaps where nobody says so. */
const DRY = 4.6;

/** The same harbour rig drives a different performance at the waterline.
 * The dorsal fan opens before launch, then trails the accelerating body. */
export function createSkimmerVisual(url?: string): EnemyVisual {
  const file = (url ?? `${import.meta.env.BASE_URL}enemies/marlin.glb`).replace(/skimmer\.glb$/, 'marlin.glb');
  const group = new THREE.Group(), body = new THREE.Group();
  group.name = 'Enemy_skimmer'; body.name = 'Ripplefin'; group.add(body);
  const diagnostics: EnemyVisualDiagnostics = {
    kind: 'skimmer', status: 'loading', url: file, clips: ['Swim', 'Flare', 'Rush', 'Turn', 'Bonk', 'Flung'],
    activeClip: null, mappedNodes: {}, skinnedMeshes: 0, meshes: 0, animationTime: 0, gaitPhase: 0, state: 'swim',
  };
  group.userData.enemyVisual = diagnostics;
  const ink = painted('Ripplefin'), pose = {...CALM}, from = {...CALM};
  paintEnemy(ink, 'skimmer');
  const lease = models.acquire(file), profile = ENEMY_ELASTICITY_PROFILES.skimmer;
  let rig: Rig | undefined, disposed = false, beat = 0, strokeAtHit = 0, state = 'swim', since = 1;
  const ready = lease.promise.then(model => {
    if (disposed) return;
    rig = new Rig(model);
    rig.mesh.material = ink;
    rig.addTo(body);
    rig.pose(pose, beat);
    diagnostics.status = 'ready';
    diagnostics.skinnedMeshes = diagnostics.meshes = 1;
    diagnostics.mappedNodes = { torso: 'chest', head: 'head', jaw: 'jaw', tail: 'tail' };
  }).catch(error => {
    if (disposed) return;
    diagnostics.status = 'error'; diagnostics.error = String(error);
    group.userData.assetError = true;
  });
  return {
    group, body, ready, diagnostics, getMuzzlePosition: () => false,
    update(dt, frame) {
      if (disposed) return;
      const next = frame.alive ? frame.state : frame.flung ? 'flung' : 'bonk';
      if (next !== state) {
        if(!frame.alive)strokeAtHit=beat;
        state = next; since = 0; Object.assign(from, pose);
      }
      since += dt;
      const t = frame.stateTime;
      diagnostics.state = frame.state; diagnostics.animationTime += dt;
      diagnostics.activeClip = state === 'return' || state === 'recover' ? 'Turn' : state[0].toUpperCase() + state.slice(1);
      Object.assign(pose, CALM);
      if (!frame.alive) {
        // The smaller fin throws its tail against the surface before
        // rolling belly-up. Delay the fork behind the seven spine joints.
        const slap=Math.sin(21*since)*(1-ease((since-.16)/.32));
        const roll=ease((since-.07)/.35), drift=ease((since-.31)/.31);
        const hit=enemyElasticPulse(since,.38)*profile.defeat;
        pose.tailBend=-.85*slap;
        pose.tailSway=1.17*slap;
        pose.bend=.52*slap;pose.nod=-.37*slap;
        pose.pitch=-.17*slap-.33*drift;
        pose.roll=(frame.flung?-1:1)*roll*2.67+.17*slap;
        pose.up=.19*Math.sin(roll*Math.PI)-(frame.flung?0:.71*drift);
        pose.long=1+.125*hit;pose.thick=1-.15*hit;pose.wide=pose.thick;
        pose.finUp=1.25*roll;pose.finBack=.84*drift;
        pose.fork=.57*slap;pose.sail=.5*(1-roll);
        pose.jaw=.61+.22*slap;pose.tongue=roll;pose.eye=1.32;pose.lid=1.4;pose.pupil=.49;
        // The swimming vertebrae also depend on stroke phase. A blend of
        // angles alone would snap the tail sideways at the instant of impact.
        const coast=Math.min(since,.53);
        beat=strokeAtHit+coast*(1-coast/1.06);
        diagnostics.activeClip='Tail slap';
      } else {
        const rush = state === 'rush', rest = state === 'recover';
        const up = state === 'flare' ? ease(t / FIN.warning) : rush ? 1 - ease(t / .19) : 0;
        const dash = rush ? Math.sin(Math.PI * Math.min(1,t / FIN.rush)) : 0;
        const turn = rest ? Math.sin(Math.PI * Math.min(1,t / FIN.recovery)) : 0;
        const give = rush ? enemyElasticPulse(t,.4)*profile.rebound : rest ? -enemyElasticPulse(t,.52)*profile.landing : 0;
        const stretch = -.105 * profile.anticipation * up + .095 * give;
        beat += dt * (.43 + .6 * dash + up * .27);
        pose.sway = .33 * Math.sin(beat * 17) + .7 * turn;
        pose.tailSway = .55 + .26 * dash + .35 * up;
        pose.tailBend = .32 * turn + .11 * up;
        pose.roll = .08 * Math.sin(beat * 13) - .48 * turn;
        pose.turn = .09 * Math.sin(frame.lookYaw ?? 0) * (1 - dash);
        pose.sail = .36 + .81 * up - .22 * dash;
        pose.lean = .14 + .65 * dash; pose.flutter = .19 + .17 * dash;
        pose.finUp = .18 + .78 * up; pose.finBack = .85 * dash; pose.finBeat = .44;
        pose.pitch = .14 * up - .19 * turn; pose.nod = .29 * turn;
        pose.jaw = .1 + .51 * up + .25 * dash; pose.lid = .67 + .48 * up - .55 * turn;
        pose.eye = 1 + .23 * up; pose.pupil = 1 - .31 * up; pose.scowl = .53 * dash;
        pose.long = 1 + stretch; pose.wide = 1 - stretch * .52; pose.thick = 1 - stretch * .82;
      }
      const mix = ease(since / (frame.alive ? .093 : .04));
      if (mix < 1) for (const key of KEYS) pose[key] = from[key] + (pose[key] - from[key]) * mix;
      body.position.y = pose.up;
      body.rotation.set(-pose.pitch, pose.yaw, pose.roll);
      rig?.pose(pose, beat);
    },
    reset() {
      Object.assign(pose, CALM); Object.assign(from, CALM);
      body.position.set(0,0,0); body.rotation.set(0,0,0);
      strokeAtHit = beat = diagnostics.animationTime = 0; state = diagnostics.state = 'swim'; since = 1;
      diagnostics.activeClip = null;
    },
    dispose() {
      if (disposed) return;
      disposed = true; group.removeFromParent(); body.clear(); group.clear();
      rig?.skeleton.dispose(); rig = undefined; ink.dispose(); lease.release(); diagnostics.status = 'disposed';
    },
  };
}

export function createLeaperVisual(url?: string): EnemyVisual {
  // (the roster's own pages ask for a file by the kind's name)
  const file = (url ?? `${import.meta.env.BASE_URL}enemies/marlin.glb`).replace(/leaper\.glb$/, 'marlin.glb');
  const group = new THREE.Group(); group.name = 'Enemy_leaper';
  const body = new THREE.Group(); body.name = 'Enemy_leaper_Aim'; body.visible = false; group.add(body);
  const water = new Water(); group.add(water.sea);
  const diagnostics: EnemyVisualDiagnostics = { kind: 'leaper', status: 'loading', url: file, clips: ['Spout', 'Leap', 'Bonk', 'Flung'], activeClip: null, mappedNodes: { torso: body.name },
    skinnedMeshes: 0, meshes: 3, animationTime: 0, gaitPhase: 0, state: 'under' };
  group.userData.enemyVisual = diagnostics;

  const pose: Pose = { ...CALM }, from: Pose = { ...CALM };
  /** Where it was last seen, and which way it faced: the rules move it to its next place the moment it is under. */
  const lastAt = new THREE.Vector3(), lastWay = new THREE.Quaternion();
  let rig: Rig | undefined, disposed = false, state = 'under', since = 1, dead = -1, sinking = -1, fall = 0, lift = 0, feet = LEAPER.girth / 2, clock = 0;

  const show = (dt: number, frame: EnemyAnimationFrame): void => {
    const steps = frame.stateTime * 60, now = frame.alive ? frame.state : 'gone', dry = frame.overWater === undefined;
    // (the roster's own pages know of no water and move it nowhere: there it leaps a little way up from their floor)
    if (dry) { const u = Math.min(1, frame.stateTime / LEAPER.air); lift = now === 'leap' ? 4 * DRY * u * (1 - u) : now === 'bonk' ? Math.max(.3, lift - dt * 14 * frame.stateTime) : now === 'gone' ? .5 : -2; }
    const over = dry ? lift : frame.overWater!, high = dry ? DRY : frame.leapHeight ?? LEAPER.depth, surface = group.position.y - (dry ? 0 : over), climb = dry ? 4 * LEAPER.depth * (1 - 2 * frame.stateTime / LEAPER.air) : frame.verticalVelocity;
    if (now !== state) {
      Object.assign(from, pose); since = 0;
      if (now === 'under' && (state === 'leap' || state === 'bonk') && body.visible) { sinking = 0; water.splash(lastAt, state === 'bonk'); }
      if (now === 'leap' || now === 'bonk') sinking = -1;
      if (now === 'gone') { dead = 0; water.burst(); water.spray(group.position, 14); }
      state = now;
    }
    since += dt; if (dead >= 0) dead += dt;
    const viewer = -Math.sin(group.rotation.y); // (the game looks at its levels from +Z)
    Object.assign(pose, CALM);
    if (now === 'gone') {
      if (frame.flung) flungPose(pose,Math.min(dead,.72)*60);
      else {
        bonkPose(pose, dead*60, viewer, feet);
        // A takedown away from the sea has no physics fall of its own.
        // Let the bill and dorsal fin trail the drop back to the water.
        const drop=ease((dead-.11)/.48);
        pose.up-=Math.max(0,over+.29)*drop;
        pose.pitch+=.64*drop;
        pose.roll+=1.25*drop;
        if(dead>=.49 && dead-dt<.49)water.splash(v.copy(group.position).setY(surface),false);
      }
    }
    else if (now === 'bonk') bonkPose(pose, steps, viewer, feet);
    else if (now === 'leap') { const lies = leaperPitch(climb); feet = (LEAPER.length * Math.abs(Math.sin(lies)) + LEAPER.girth * Math.cos(lies)) / 2; leapPose(pose, steps, climb, viewer); }
    else if (sinking >= 0) Object.assign(pose, from);
    const mix = ease(since / (now === 'bonk' || now === 'gone' ? .03 : .06)); if (mix < 1 && now !== 'leap') for (const key of KEYS) pose[key] = from[key] + (pose[key] - from[key]) * mix;

    water.update(dt, group, now, steps, surface, over, over + (now === 'leap' ? 1.65 * Math.sin(pose.pitch) : 0), high);
    if (now === 'bonk' && dt > 0 && steps < 5.5) water.spit(group.position, pose.up + (dry ? lift : 0), group.rotation.y);
    if (sinking >= 0) { sinking += dt; lastAt.y += fall * dt; if (sinking > .1) sinking = -1; }
    else if (now === 'leap' || now === 'bonk') { lastAt.copy(group.position); lastWay.copy(group.quaternion); fall = Math.min(climb, -12); }
    const seen = body.visible; body.visible = now === 'gone' || now === 'bonk' || sinking >= 0 || now === 'leap' && !water.closed && over > -1.5; if (body.visible && !seen) water.unseen = 0;
    body.position.set(0, pose.up + (dry ? lift : 0), 0); body.rotation.set(-pose.pitch, pose.yaw, pose.roll);
    if (sinking >= 0) { q.copy(group.quaternion).invert(); body.position.copy(lastAt).sub(group.position); body.position.y += pose.up; body.position.applyQuaternion(q); body.quaternion.premultiply(r.copy(q).multiply(lastWay)); }
    if (body.visible && rig && water.unseen <= UNSEEN) rig.pose(pose, clock-Math.max(0,dead-(frame.flung?.72:.57)));
  };

  const lease = models.acquire(file);
  const ready = lease.promise.then(model => {
    if (disposed) return;
    rig = new Rig(model); rig.addTo(body); rig.pose(pose, clock); rig.mesh.onBeforeRender = () => { water.unseen = 0; };
    diagnostics.status = 'ready'; diagnostics.skinnedMeshes = 1; diagnostics.meshes = 4; diagnostics.mappedNodes = { torso: 'chest', head: 'head', jaw: 'jaw', tail: 'tail' };
  }).catch(error => {
    if (disposed) return;
    diagnostics.status = 'error'; diagnostics.error = error instanceof Error ? error.message : String(error); group.userData.assetError = true;
    const responseUrl = (error as { response?: { url?: string } })?.response?.url;
    if (responseUrl !== '' && typeof window !== 'undefined') console.warn('Enemy leaper asset failed to load', error);
  });

  return {
    group, body, ready, diagnostics,
    getMuzzlePosition: () => false,
    update(dt: number, frame: EnemyAnimationFrame): void {
      if (disposed) return;
      clock += dt; diagnostics.animationTime += dt; diagnostics.state = frame.state;
      show(dt, frame);
      // (its leap begins, for the ear also, when it is through the water)
      diagnostics.activeClip = !frame.alive ? frame.flung?'Flung':'Belly flop' : frame.state === 'bonk' ? 'Bonk' : frame.state === 'spout' || frame.state === 'leap' && water.closed ? 'Spout' : frame.state === 'leap' ? 'Leap' : null;
    },
    reset(): void {
      body.visible = false; body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); water.reset(); Object.assign(pose, CALM); Object.assign(from, CALM);
      state = 'under'; since = 1; dead = sinking = -1; fall = clock = 0; diagnostics.animationTime = 0; diagnostics.state = 'under'; diagnostics.activeClip = null;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true; group.removeFromParent(); body.clear(); group.clear(); rig?.skeleton.dispose(); rig = undefined; water.dispose(); lease.release(); diagnostics.status = 'disposed';
    },
  };
}
