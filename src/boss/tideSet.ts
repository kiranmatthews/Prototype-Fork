import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KING } from '../levels/king-tide';
import type { V3 } from './tideBones';
import { Buoy, greyPiece, type SetId } from './tidePropRock';
import { tideGrey } from './tideProxy';
import { sandHeight } from './tideSea';
import type { TideScene } from './tideTypes';

// WHAT THE FIGHT IS PLAYED ROUND: the rock with his throne on it, what lies about on the beach, the sandbank he ends on, and the buoy.
// None of it has bones. Each is a piece by itself with a grey body, and a plain model takes its place by one line in the table below.
// Nobody who stands on the rock stands on this: what is solid is the level's. So a model has to keep to the measurements of the
// grey one wherever that would be seen, and each piece says which those are. One that does not is refused, says why, and the grey one stays.

/** The whole switch: a piece's id, and its file under public/. Empty: all of it grey. (A whole address will do as well.) */
export const TIDE_SET: Partial<Record<SetId, string>> = {
  // rock: 'enemies/king-tide/rock.glb',
};

const { rock: ROCK, sea: SEA, bank: BANK, bar: BAR } = KING;
/** The most triangles a model may have. */
export const TRIANGLES = 30000;
/** A hand: so much higher or lower than it is taken for may a thing be that is stood or sat on (m). */
export const HAND = .1;
/** The rider goes no further than this in the first round (|x|, |z|): nothing that cannot be walked into may lie there. And in the flood nothing that lies on the beach may stand out of the water: so high it may be (m). */
export const WALKED = [BAR.x - 1.5, BAR.z - 1.6] as const, LOW = SEA.flood - .2;
/** How far down the foot of a thing has to go: into the sand, or so deep under the lowest sea that its end is not seen (m). */
export const FOOT = SEA.low - .7;
/** How much of the rock's top he can stand on, how far something may stand out in front of it, and what is low enough down there not to matter (m). */
export const RIM = { stood: ROCK.r - .15, out: .3, low: .9 };
/** The bank: how much of it he sits on (m). */
export const SEAT = 1.6;
const cm = (d: number): string => `${Math.round(Math.abs(d) * 100)} cm`, m = (d: number): string => `${d.toFixed(2)} m`;

export interface SetPiece {
  readonly id: SetId;
  readonly name: string;
  /** Where its own origin is in the level. (The buoy's goes along with it.) */
  readonly at: V3;
  /** Something that is stood or sat on: how high that is over its origin and how far out it goes, and where its edge is, if that is seen (m). */
  readonly stood?: { readonly top: number; readonly reach: number; readonly edge?: number };
  /** What is wrong with a model of it, besides what is wrong with any. */
  wrong(body: Body): string[];
}

/** Whatever lies on the sand: on it, out of the way, and under the flood. */
const lies = (at: V3) => (body: Body): string[] => {
  const out: string[] = [], [x0, y0, z0] = at; let least = Infinity, deepest = -Infinity, high = -Infinity, into = 0;
  body.points((x, y, z) => {
    const over = y + y0 - sandHeight(x + x0, z + z0); least = Math.min(least, over); deepest = Math.max(deepest, over); high = Math.max(high, y + y0);
    into = Math.max(into, Math.min(WALKED[0] - Math.abs(x + x0), WALKED[1] - Math.abs(z + z0)));
  });
  if (least > .05) out.push(`it hangs ${cm(least)} over the sand`); if (deepest < .05) out.push('all of it is under the sand');
  if (into > 0) out.push(`it reaches ${cm(into)} into the sand the player walks on, and he would go through it`);
  if (high > LOW) out.push(`it is ${m(high)} high over the flat sand: more than ${m(LOW)} stands out of the flood`); return out;
};
/** Something that is stood or sat on: level, whole and bare as far as that goes. */
function level(body: Body, { top, reach }: NonNullable<SetPiece['stood']>): string[] {
  const at: [number, number][] = [[0, 0]]; for (let r = reach; r > .2; r -= .45) { const n = Math.ceil(r * 2 * Math.PI / .45); for (let i = 0; i < n; i++) at.push([Math.sin(i / n * Math.PI * 2) * r, Math.cos(i / n * Math.PI * 2) * r]); }
  const is = body.heights(at), off = is.map(y => Math.abs(y - top)), k = off.reduce((w, d, i) => d > off[w] ? i : w, 0); if (off[k] <= HAND) return [];
  const where = `${m(Math.hypot(...at[k]))} from the middle, ${side(...at[k])}`;
  return [is[k] < top - 1 ? `its top has a hole, or ends too soon, or its faces look down: there is nothing ${where}, and it is to be level out to ${m(reach)}`
    : `its top is to be level at ${m(top)} out to ${m(reach)}, to within a hand: it is ${cm(is[k] - top)} too ${is[k] > top ? 'high' : 'low'} ${where}`];
}
/** As the player sees it, and as a modelling program has it. */
const side = (x: number, z: number): string => Math.abs(x) > Math.abs(z) ? (x > 0 ? 'on the right (+X)' : 'on the left (-X)') : z > 0 ? 'in front (+Z)' : 'at the back (-Z)';
/** It goes down far enough on every side that is seen, no nearer to its middle than `r`. */
function rooted(body: Body, y: number, r: number): string[] {
  const turns = Array.from({ length: 27 }, (_, i) => (i - 13) / 13 * 2.3), out = body.outline(y, turns), k = out.findIndex(d => d < r);
  return k < 0 ? [] : [`its foot does not go down to ${m(y)} ${side(Math.sin(turns[k]), Math.cos(turns[k]))}: it would end over the ground, or be seen to end in the water`];
}
/** Nothing in front of the rock's edge: it is what the player jumps at. */
function open(body: Body): string[] {
  let out = 0; const past = (x: number, y: number, z: number): void => { const r = Math.hypot(x, z); if (y > RIM.low && z > .17 * r) out = Math.max(out, r - ROCK.r); };
  body.points(past); const at: [number, number][] = []; for (let r = ROCK.r + RIM.out + .05; r < ROCK.r + 6; r += .5) for (let i = -15; i <= 15; i++) at.push([Math.sin(i * .092) * r, Math.cos(i * .092) * r]);
  body.heights(at).forEach((y, i) => past(at[i][0], y, at[i][1]));
  return out > RIM.out ? [`it stands out ${cm(out)} past the edge of its top in front: more than ${cm(RIM.out)} hides that edge, or catches whoever falls off it`] : [];
}

/** What lies on the sand has its origin on it. */
const onSand = (x: number, z: number): V3 => [x, Math.round(sandHeight(x, z) * 100) / 100, z];
const TABLE = { top: ROCK.top, reach: RIM.stood, edge: ROCK.r }, SITS = { top: 0, reach: SEAT };
const lying = (id: SetId, name: string, at: V3): SetPiece => ({ id, name, at, wrong: lies(at) });
export const SET: readonly SetPiece[] = [
  { id: 'rock', name: 'The rock his throne stands on', at: [ROCK.x, 0, ROCK.z], stood: TABLE, wrong: body => [...level(body, TABLE), ...open(body), ...rooted(body, FOOT, 3)] },
  lying('boulders', 'Boulders at the foot of the rock', [ROCK.x, 0, ROCK.z]),
  lying('trunk_left', 'Dead tree, on the left', onSand(-18.5, -7)),
  lying('trunk_right', 'Dead tree, on the right', onSand(19.5, 2.7)),
  lying('planks', 'Planks and branches, all over the beach', [0, 0, 0]),
  lying('net', 'Net over a stake', onSand(18.2, -11.8)),
  { id: 'bank', name: 'The sandbank he ends on', at: BANK, stood: SITS, wrong: body => [...level(body, SITS), ...rooted(body, FOOT - BANK[1], 2)] },
  { id: 'buoy', name: 'The buoy', at: [0, 0, 0], wrong: body => {
    const { min, max } = body.box, wide = Math.max(max.x - min.x, max.z - min.z), off = Math.hypot(min.x + max.x, min.z + max.z) / 2;
    return Math.abs(wide - 1.32) > .3 || Math.abs(max.y - 1.72) > .35 || Math.abs(min.y + .55) > .25 || off > .15
      ? ['it is to stand upright round its origin, 1.32 m wide, from 0.55 m under that to 1.72 m over it: it rolls on its belly and swims by that'] : [];
  } },
];

/** How far a model may reach past the grey one on every side (m): the rock and what lies there may be richer, not anywhere else. */
const MORE = 2.5;

/** What came of trying a file on. */
export interface SetReport { ok: boolean; /** Why it cannot stand there; and what is odd about it, but will do. */ readonly errors: string[]; readonly warnings: string[]; meshes: number; triangles: number; }

/** A model as triangles, in its own metres, and what there is to be asked of it. */
export class Body {
  readonly box = new THREE.Box3();
  private readonly P: Float32Array; private readonly both: Uint8Array;
  readonly triangles: number;
  constructor(meshes: readonly THREE.Mesh[]) {
    const P: number[] = [], both: number[] = [], v = new THREE.Vector3();
    for (const mesh of meshes) {
      const at = mesh.geometry.getAttribute('position'), { index, groups } = mesh.geometry, paint = [mesh.material].flat(), n = index ? index.count : at.count, flip = mesh.matrixWorld.determinant() < 0;
      for (let i = 0; i + 2 < n; i += 3) {
        const own = groups.length ? groups.find(g => i >= g.start && i < g.start + g.count)?.materialIndex ?? 0 : 0; both.push(paint[own]?.side === THREE.DoubleSide ? 1 : 0);
        for (const k of flip ? [0, 2, 1] : [0, 1, 2]) { v.fromBufferAttribute(at, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld); P.push(v.x, v.y, v.z); this.box.expandByPoint(v); }
      }
    }
    this.P = Float32Array.from(P); this.both = Uint8Array.from(both); this.triangles = both.length;
  }
  points(each: (x: number, y: number, z: number) => void): void { const { P } = this; for (let i = 0; i < P.length; i += 3) each(P[i], P[i + 1], P[i + 2]); }
  /** The highest face that is seen from above at each of these places (x, z); -Infinity where there is none. */
  heights(at: readonly (readonly [number, number])[]): number[] {
    const { P, both } = this, out = at.map(() => -Infinity);
    for (let i = 0, n = 0; i < P.length; i += 9, n++) {
      const ax = P[i], az = P[i + 2], bx = P[i + 3], bz = P[i + 5], cx = P[i + 6], cz = P[i + 8], area = (cx - ax) * (bz - az) - (bx - ax) * (cz - az); if (Math.abs(area) < 1e-10 || area < 0 && !both[n]) continue;
      const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
      at.forEach(([x, z], k) => {
        if (x < x0 || x > x1 || z < z0 || z > z1) return; const u = ((x - ax) * (bz - az) - (bx - ax) * (z - az)) / area, w = ((cx - ax) * (z - az) - (x - ax) * (cz - az)) / area;
        if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) return; out[k] = Math.max(out[k], P[i + 1] + (P[i + 4] - P[i + 1]) * w + (P[i + 7] - P[i + 1]) * u);
      });
    }
    return out;
  }
  /** Cut through at a height: how far out it goes on each of these bearings (0: +Z, a quarter turn: +X); 0 where it is not. */
  outline(y: number, turns: readonly number[]): number[] {
    const { P } = this, out = turns.map(() => 0), way = turns.map(a => [Math.sin(a), Math.cos(a)] as const), cut: number[] = [];
    for (let i = 0; i < P.length; i += 9) {
      cut.length = 0; for (let k = 0; k < 3; k++) { const a = i + k * 3, b = i + (k + 1) % 3 * 3, p = P[a + 1] - y, q = P[b + 1] - y; if (p < 0 !== q < 0) { const t = p / (p - q); cut.push(P[a] + (P[b] - P[a]) * t, P[a + 2] + (P[b + 2] - P[a + 2]) * t); } }
      if (cut.length < 4) continue; const [ax, az, bx, bz] = cut, dx = bx - ax, dz = bz - az;
      way.forEach(([x, z], k) => { const d = x * dz - z * dx; if (Math.abs(d) < 1e-9) return; const r = (ax * dz - az * dx) / d, t = (ax * z - az * x) / d; if (r > out[k] && t >= -1e-6 && t <= 1 + 1e-6) out[k] = r; });
    }
    return out;
  }
}

/** Looks a file over for a piece. Changes nothing in it. */
export function tryPiece(piece: SetPiece, scene: THREE.Object3D): { report: SetReport; meshes: THREE.Mesh[]; body: Body } {
  const report: SetReport = { ok: true, errors: [], warnings: [], meshes: 0, triangles: 0 }, meshes: THREE.Mesh[] = []; let bones = false;
  scene.updateMatrixWorld(true); scene.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) bones = true; if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const body = new Body(meshes), size = body.box.getSize(new THREE.Vector3()), grey = greyBox(piece), own = grey.getSize(new THREE.Vector3()), draws = meshes.reduce((n, o) => n + [o.material].flat().length, 0);
  report.meshes = meshes.length; report.triangles = body.triangles;
  if (!body.triangles) report.errors.push('there is no mesh in the file');
  else if (bones) report.errors.push('it has bones, and this piece has none: export it without its armature');
  else if (!Number.isFinite(size.length())) report.errors.push('some of its points are nowhere');
  else {
    if (body.triangles > TRIANGLES) report.errors.push(`${body.triangles.toLocaleString('en-US')} triangles: ${TRIANGLES.toLocaleString('en-US')} is the most a model may have`);
    // A wrong unit or a wrong way up makes everything else wrong with it: that alone is said then.
    const times = size.length() / own.length(), swapped = Math.abs(Math.log(size.z / own.y)) + Math.abs(Math.log(size.y / own.z)), straight = Math.abs(Math.log(size.y / own.y)) + Math.abs(Math.log(size.z / own.z)),
      measures = `it measures ${sizes(size)}, and the grey one ${sizes(own)}`;
    if (times > 3 || times < 1 / 3) report.errors.push(`${measures}: metres are wanted`);
    else if (straight > 1 && swapped < straight * .4) report.errors.push(`${measures}: it lies on its back, and Y is to be up`);
    else {
      const past = Math.max(...(['x', 'y', 'z'] as const).map(k => Math.max(body.box.max[k] - grey.max[k], grey.min[k] - body.box.min[k]))), wrong = piece.wrong(body); report.errors.push(...wrong);
      if (!wrong.length && past > MORE) report.errors.push(`it reaches ${m(past)} further than the grey one: is its origin where it should be?`);
    }
    if (draws > 3) report.warnings.push(`${draws} meshes and materials, and each is drawn by itself: join them`);
  }
  report.ok = !report.errors.length; return { report, meshes, body };
}
const sizes = (s: THREE.Vector3): string => `${s.toArray().map(v => v.toFixed(v < 10 ? 2 : 1)).join(' x ')} m`;
function greyBox(piece: SetPiece): THREE.Box3 { const g = greyPiece(piece.id, piece.at); g.computeBoundingBox(); g.dispose(); return g.boundingBox!; }

const complained = new Set<string>();
function complain(what: string): void { if (!complained.has(what)) { complained.add(what); console.warn(`King Tide: ${what}`); } }

/** A file's material as this level can light it. (There is nothing round here for metal to mirror, and a model that is to be left unlit would shine by night; nor is a rock of glass, whatever the edges of its picture say.) */
function suited(material: THREE.Material): THREE.Material {
  const { map, color, vertexColors, side, alphaTest } = material as THREE.MeshStandardMaterial, bare = (material as THREE.MeshBasicMaterial).isMeshBasicMaterial,
    own = (bare ? new THREE.MeshStandardMaterial({ name: material.name, map, color, vertexColors, side, alphaTest, roughness: .85 }) : material.clone()) as THREE.MeshPhysicalMaterial;
  own.metalness = 0; if (own.isMeshPhysicalMaterial) own.transmission = 0; if (material.transparent) { own.transparent = false; own.depthWrite = true; own.alphaTest = .5; }
  for (const picture of [own.map, own.normalMap, own.roughnessMap]) if (picture) picture.anisotropy = 4; return own;
}

/** One piece in its place: grey from the first moment, a model once that has loaded and will do. */
export class SetSlot {
  /** Stands at the piece's origin. */
  readonly object = new THREE.Group();
  /** Settles when what is to stand there stands there. It never fails: a bad file is a warning and the grey one. */
  readonly ready: Promise<void>;
  report: SetReport | null = null;
  /** The highest of it over its origin (m); and what room the grey one takes up round that. */
  top = 0; readonly box: THREE.Box3;
  private readonly grey: THREE.Mesh; private worn: THREE.Mesh[] = []; private own: Pick<GLTF, 'scene'> | null = null; private gone = false;

  constructor(readonly piece: SetPiece, paint: THREE.Material, url = TIDE_SET[piece.id]) {
    const g = greyPiece(piece.id, piece.at); g.computeBoundingBox(); this.box = g.boundingBox!; this.top = this.box.max.y; this.grey = this.stand(new THREE.Mesh(g, paint), `${piece.id}_grey`);
    this.object.name = piece.name; this.object.position.set(...piece.at); this.ready = url ? this.fetch(url) : Promise.resolve();
  }
  /** Is it a model that stands there? And everything that is drawn of it now. */
  get dressed(): boolean { return this.worn.length > 0; }
  get meshes(): readonly THREE.Mesh[] { return this.dressed ? this.worn : [this.grey]; }

  private async fetch(url: string): Promise<void> {
    try {
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url.includes(':') ? url : `${import.meta.env.BASE_URL}${url}`);
      if (this.gone) { strip(gltf); return; } const { ok, errors } = this.wear(gltf); if (!ok) { complain(`${url} will not do for ${this.piece.id}: ${errors.join('; ')}`); strip(gltf); }
    } catch (error) { const said = String(error instanceof Error ? error.message : error); if (!this.gone) complain(`${url}: ${/draco/i.test(said) ? 'export it without Draco compression' : said}`); }
  }
  /** Put a model there. Whatever stands there stays if it will not do; if it will, it belongs to this. */
  wear(gltf: Pick<GLTF, 'scene'>): SetReport {
    const { report, meshes, body } = tryPiece(this.piece, gltf.scene); this.report = report; if (!report.ok) return report; this.bare(); this.own = gltf; this.top = body.box.max.y; this.grey.visible = false;
    // (each as its file has it stand, in one move: whatever its nodes, or a packed file's, are turned and scaled by)
    this.worn = meshes.map(o => { const paint = [o.material].flat().map(suited), mesh = this.stand(new THREE.Mesh(o.geometry, Array.isArray(o.material) ? paint : paint[0]), `${this.piece.id}_model`); mesh.matrixAutoUpdate = false; mesh.matrix.copy(o.matrixWorld); return mesh; });
    return report;
  }
  /** Back to the grey one. */
  bare(): void { for (const o of this.worn) { o.removeFromParent(); for (const own of [o.material].flat()) own.dispose(); } this.worn = []; if (this.own) strip(this.own); this.own = null; this.grey.visible = true; this.top = this.box.max.y; }
  private stand(mesh: THREE.Mesh, name: string): THREE.Mesh { mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.visualOnly = true; this.object.add(mesh); return mesh; }
  dispose(): void { this.gone = true; this.bare(); this.grey.geometry.dispose(); this.object.removeFromParent(); }
}
function strip({ scene }: Pick<GLTF, 'scene'>): void {
  scene.traverse(o => { const mesh = o as THREE.Mesh; if (!mesh.isMesh) return; mesh.geometry.dispose(); for (const own of [mesh.material].flat()) { for (const t of Object.values(own)) if (t instanceof THREE.Texture) t.dispose(); own.dispose(); } });
}

/** The sea has been dark for so long before what lies under it is left out of the picture (s): it takes a while to be so. And so deep it has to lie (m). */
const DARK = 1.6, UNDER = .2;

/** All of it. */
export class TideSet {
  readonly root = new THREE.Group(); readonly slots: readonly SetSlot[]; readonly ready: Promise<void>;
  private readonly paint = tideGrey(); private readonly buoy: Buoy; private dark = 0;
  constructor() {
    this.root.name = 'Rock and leavings'; this.paint.name = 'tide-shore'; this.slots = SET.map(piece => new SetSlot(piece, this.paint)); this.root.add(...this.slots.map(s => s.object));
    this.buoy = new Buoy(this.slots.find(s => s.piece.id === 'buoy')!.object); this.ready = Promise.all(this.slots.map(s => s.ready)).then(() => undefined);
  }
  step(dt: number, scene: TideScene, cut: boolean): void {
    this.buoy.step(dt, scene, cut); const { deep, level: sea, front } = scene.water; this.dark = deep < 1 || front !== null ? 0 : cut ? DARK : this.dark + dt;
    for (const { object, piece, top } of this.slots) if (piece.id !== 'buoy') object.visible = this.dark < DARK || piece.at[1] + top > sea - UNDER;
  }
  present(alpha: number): void { this.buoy.present(alpha); }
  dispose(): void { for (const s of this.slots) s.dispose(); this.paint.dispose(); this.root.removeFromParent(); }
}
