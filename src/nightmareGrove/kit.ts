import * as THREE from 'three';
import type { CustomComponent } from '../level';
import { Dice, INK, Kit, groveMaterial, noise3, type GroveModel, type GroveModelSpec } from './model';
import { GROVE_GROWTH } from './growth';
import { GROVE_TREES } from './trees';
import { GROVE_WORKS } from './works';
import { BIG_ONE, GROVE_LANDMARKS } from './landmarks';
import { craterGeometry } from './chargeArt';
import type { LabFire, LabFires } from '../labFires';
import { paintPrint, PRINT_COUNT, PRINT_SIZE } from './prints';
import { GroveSky } from './sky';

// NIGHTMARE GROVE, set down in a level. Every piece is an ordinary `decor` component: `p` is the middle of its foot, `vr`
// the variant, `w` the scale, `yaw` its turn and `amp` a lean. For play the pieces of one shape are drawn together, a
// stretch of the course at a time; for the editor each is a thing of its own.

/** What can be set down, in the order the editor lists it. */
export const GROVE_KINDS = [
  'grovetree', 'grovesnag', 'grovestump', 'grovefarwood',
  'grovefern', 'grovegrass', 'grovecaps', 'grovebramble', 'groveroot', 'groverock', 'grovestone', 'groveleaves', 'grovechips', 'grovetracks',
  'grovebags', 'groveboard', 'grovebrazier', 'grovecampfire', 'grovefence', 'groveduck', 'grovecart', 'groveopenbox', 'grovekeg', 'grovereel',
  'grovespade', 'grovehat', 'grovelamp', 'grovetent', 'grovesign', 'groveplunger', 'grovekerb',
  'groveshack', 'grovebigone', 'grovenightmare',
  'groveprint', 'grovesky',
] as const;
export type GroveKind = (typeof GROVE_KINDS)[number];
const KINDS: ReadonlySet<string> = new Set(GROVE_KINDS);
export const isGroveKind = (kind: string | undefined): kind is GroveKind => kind !== undefined && KINDS.has(kind);

export const GROVE_MODELS: Readonly<Record<string, GroveModelSpec>> = { ...GROVE_TREES, ...GROVE_GROWTH, ...GROVE_WORKS, ...GROVE_LANDMARKS };
export const GROVE_LABELS = Object.fromEntries(GROVE_KINDS.map(kind => [kind, `grove · ${kind === 'groveprint' ? 'printed sheet' : kind === 'grovesky' ? 'night sky' : GROVE_MODELS[kind].label.toLowerCase()}`])) as Record<GroveKind, string>;
/** How many shapes `vr` picks from. */
export const groveVariants = (kind: GroveKind): number => kind === 'groveprint' ? PRINT_COUNT : GROVE_MODELS[kind]?.variants ?? 1;
/** A sheet that is not told its size. */
export const PRINT_DEFAULT: readonly [number, number, number] = [10.2, 1, 6.5];

/** Metres of the course drawn as one: a stretch out of the picture costs nothing. */
const STRETCH = 48;
/** Those a player would notice standing in rows get a shade of their own. */
const SHADED = new Set(['grovetree', 'grovesnag', 'grovefarwood', 'grovefern', 'grovegrass', 'grovebramble', 'groveroot', 'groverock', 'grovestone', 'groveleaves']);

// A shape is worked out once and kept: the editor builds the level anew at every change.
const built = new Map<string, GroveModel>();
function model(kind: string, variant: number): GroveModel {
  const key = `${kind}:${variant}`; let made = built.get(key);
  if (!made) built.set(key, made = GROVE_MODELS[kind].build(variant));
  return made;
}

interface Batch { model: GroveModel; sway: boolean; cast: boolean; places: THREE.Matrix4[]; shades: number[]; name: string }
interface Sheet { material: THREE.MeshLambertMaterial; index: number }
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

export class GroveKit {
  readonly root = new THREE.Group();
  private readonly lit: THREE.MeshLambertMaterial;
  private readonly leafy: THREE.MeshLambertMaterial;
  private readonly glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private readonly earth = new THREE.MeshLambertMaterial({ vertexColors: true });
  /** Old Nightmare is what the whole course leads to: the air hides him later than anything else. */
  private readonly giant: THREE.MeshLambertMaterial;
  private readonly giantGlow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private readonly wanted = new Map<string, Batch>();
  private readonly drawn: THREE.InstancedMesh[] = [];
  private readonly sheets = new Map<number, Sheet>();
  private readonly own: { dispose(): void }[] = [];
  /** Pieces that go up with a field of charges (`minefieldTrap`), and what they leave. */
  private readonly mined: { object: THREE.Object3D; field: number; left?: THREE.Object3D }[] = [];
  /** The fuses that are long enough to be seen burning: from the end of each down to where it goes in. */
  private readonly fuses: { field: number; line: THREE.CatmullRomCurve3; flame?: LabFire }[] = [];
  private sky: GroveSky | null = null;
  private painted = false;

  /** `batched`: one mesh for all the pieces of a shape. Otherwise `add` gives back an object for each. */
  constructor(parent: THREE.Object3D, private readonly batched: boolean, clock: { value: number }) {
    this.root.name = 'Nightmare Grove'; this.root.userData.assetBatchRoot = this.root.userData.shared = true; this.root.userData.solidSurface = 'none';
    parent.add(this.root);
    this.lit = groveMaterial(clock); this.leafy = groveMaterial(clock); this.leafy.defines = { GROVE_SWAY: '' };
    this.giant = groveMaterial(clock); this.giant.defines = { GROVE_SWAY: '' };
    seenFromAfar(this.giant, .74); seenFromAfar(this.giantGlow, .3);
    this.own.push(this.lit, this.leafy, this.glow, this.earth, this.giant, this.giantGlow);
  }

  /** Sets one piece down. In the editor the object is given back, to be hung in the level and picked. */
  add(c: CustomComponent): THREE.Object3D | null {
    const kind = c.dkind as GroveKind;
    if (kind === 'grovesky') {
      this.sky ??= new GroveSky(this.root);
      return null;
    }
    if (kind === 'groveprint') return this.hang(this.print(c), c);
    const spec = GROVE_MODELS[kind], variant = wrap(c.vr, spec.variants), shape = model(kind, variant);
    const cast = c.castShadow ?? spec.castShadow !== false, sway = spec.sway !== undefined;
    const place = new THREE.Matrix4().compose(_p.set(...c.p), _q.setFromEuler(_e.set(0, THREE.MathUtils.degToRad(c.yaw ?? 0), THREE.MathUtils.degToRad(c.amp ?? 0), 'YXZ')), _s.setScalar(c.w ?? 1));
    const shade = SHADED.has(kind) ? .93 + .13 * noise3(c.p[0] * .9 + 31, c.p[2] * .7) : 1;
    if (this.batched && kind !== 'grovenightmare' && c.minefieldTrap === undefined) {
      const key = `${kind}:${variant}:${cast}:${Math.floor(c.p[2] / STRETCH)}`;
      let batch = this.wanted.get(key);
      if (!batch) this.wanted.set(key, batch = { model: shape, sway, cast, places: [], shades: [], name: `${GROVE_LABELS[kind]} ${variant}` });
      batch.places.push(place); batch.shades.push(shade);
      return null;
    }
    const piece = new THREE.Group(), far = kind === 'grovenightmare';
    for (const [geometry, material] of [[shape.geometry, far ? this.giant : sway ? this.leafy : this.lit], [shape.glow, far ? this.giantGlow : this.glow]] as const) {
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, material); mark(mesh, cast && geometry === shape.geometry); piece.add(mesh);
    }
    piece.applyMatrix4(place); piece.name = GROVE_LABELS[kind];
    if (kind === 'grovebigone' && c.minefieldTrap !== undefined) this.fuses.push({ field: c.minefieldTrap, line: new THREE.CatmullRomCurve3(BIG_ONE.fuse.map(p => new THREE.Vector3(...p).applyMatrix4(place))) });
    return this.hang(piece, c);
  }
  private hang(piece: THREE.Object3D, c: CustomComponent): THREE.Object3D | null {
    if (c.minefieldTrap !== undefined && this.batched) {
      const hole = craterGeometry(31), left = new THREE.Mesh(hole, this.earth), wide = Math.max(...(GROVE_MODELS[c.dkind as string]?.size ?? [4])) * .43 * (c.w ?? 1);
      left.position.set(...c.p); left.scale.set(wide, wide * .55, wide); left.visible = false; mark(left, false); this.root.add(left); this.own.push(hole);
      this.mined.push({ object: piece, field: c.minefieldTrap, left });
    }
    if (!this.batched) return piece;
    this.root.add(piece);
    return null;
  }

  /** All the pieces are in: draw those of a shape together. */
  flush(): void {
    for (const { model: shape, sway, cast, places, shades, name } of this.wanted.values()) for (const [geometry, material] of [[shape.geometry, sway ? this.leafy : this.lit], [shape.glow, this.glow]] as const) {
      if (!geometry) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, places.length);
      places.forEach((place, i) => { mesh.setMatrixAt(i, place); mesh.setColorAt(i, _c.setScalar(shades[i])); });
      mesh.name = name; mark(mesh, cast && geometry === shape.geometry); mesh.raycast = () => {};
      mesh.computeBoundingSphere(); mesh.updateMatrixWorld(true);
      this.root.add(mesh); this.drawn.push(mesh);
    }
    this.wanted.clear();
  }

  // -------------------------------------------------------------------------------------------------- the printed sheets
  /** A sheet of canvas pegged to the ground, its head toward -Z: `s` is its size across and along, `amp` how steeply it lies. */
  private print(c: CustomComponent): THREE.Object3D {
    const [wide, , long] = c.s ?? PRINT_DEFAULT, index = wrap(c.vr, PRINT_COUNT);
    let sheet = this.sheets.get(index);
    if (!sheet) {
      // (it gives back a little more light than falls on it: it is what the whole field is read from)
      const material = new THREE.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: .07, color: '#efe5cb' });
      this.sheets.set(index, sheet = { material, index }); this.own.push(material);
    }
    const piece = new THREE.Group(), cloth = clothGeometry(wide, long, index), pegs = pegGeometry(wide, long, index); this.own.push(cloth, pegs);
    const face = new THREE.Mesh(cloth, sheet.material); mark(face, false); piece.add(face);
    const iron = new THREE.Mesh(pegs, this.lit); mark(iron, false); piece.add(iron);
    piece.position.set(...c.p); piece.rotation.set(THREE.MathUtils.degToRad(c.amp ?? 0), THREE.MathUtils.degToRad(c.yaw ?? 0), 0, 'YXZ'); piece.name = `${GROVE_LABELS.groveprint} ${index + 1}`;
    return piece;
  }
  /** The ink goes on when the level is first looked at: a run without a picture needs no canvas. */
  private ink(): void {
    this.painted = true;
    for (const { material, index } of this.sheets.values()) {
      const canvas = document.createElement('canvas'); [canvas.width, canvas.height] = PRINT_SIZE;
      const pen = canvas.getContext('2d'); if (!pen) continue;
      paintPrint(pen, index);
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; texture.name = `Printed sheet ${index + 1}`;
      material.color.setScalar(.86); material.map = material.emissiveMap = texture; material.needsUpdate = true; this.own.push(texture);
    }
  }

  /** Called for every picture. `gone` answers whether the charges of a field have gone off. */
  view(time: number, camera: THREE.Camera, reach: number, gone: (field: number) => boolean): void {
    if (!this.painted) this.ink();
    this.sky?.view(time, camera);
    for (const { object, field, left } of this.mined) { object.visible = !gone(field); if (left) left.visible = !object.visible; }
    // What the air has swallowed is not drawn.
    for (const mesh of this.drawn) mesh.visible = camera.position.distanceTo(mesh.boundingSphere!.center) - mesh.boundingSphere!.radius < reach;
  }

  /** A lit fuse burns down with one of the Fire Lab's flames at its end. `left` answers how much of a field's fuse there is yet. */
  burn(fires: () => LabFires, left: (field: number) => number | null): void {
    for (const fuse of this.fuses) {
      const rest = left(fuse.field);
      if (rest === null) { if (fuse.flame) fuse.flame.on = false; continue; }
      fuse.flame ??= fires().add('torch', fuse.line.getPoint(0), .62); fuse.flame.on = true;
      fuse.line.getPointAt(Math.min(1, 1 - rest), fuse.flame.at);
    }
  }

  dispose(): void {
    this.root.removeFromParent(); this.sky?.dispose();
    for (const mesh of this.drawn) mesh.dispose();
    for (const thing of this.own) thing.dispose();
    // (the shapes themselves stay in `built`; only what the graphics card holds of them is let go)
    for (const { geometry, glow } of built.values()) { geometry.dispose(); glow?.dispose(); }
    this.drawn.length = this.own.length = this.mined.length = this.fuses.length = 0; this.sheets.clear();
  }
}

/** Any number picks one of `of`. */
const wrap = (vr: number | undefined, of: number): number => ((Math.floor(vr ?? 0) % of) + of) % of;
/** Seen, never touched. */
function mark(mesh: THREE.Mesh, cast: boolean): void {
  Object.assign(mesh.userData, { visualOnly: true, solidSurface: 'none', edgeGrinding: false, castShadow: cast });
  mesh.castShadow = cast; mesh.receiveShadow = true;
}
/** The air never takes more than `most` of it. */
function seenFromAfar(material: THREE.Material, most: number): void {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ${most.toFixed(2)} * smoothstep(45.0, 240.0, vFogDepth));
    #endif`);
  };
  material.customProgramCacheKey = () => `${key.call(material)} seen from afar ${most}`;
}

function clothGeometry(wide: number, long: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(wide, long, 26, 17).rotateX(-Math.PI / 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), pinned = Math.min(1, Math.min(wide / 2 - Math.abs(x), long / 2 - Math.abs(z)) / .5);
    // (it lies over small stones, and its hem lifts a finger between two pegs)
    p.setY(i, .012 + .035 * pinned * (.5 + .5 * noise3(x * .8 + seed * 7, z * .9)) + .02 * (1 - pinned) * (.5 + .5 * Math.cos(x / wide * Math.PI * 4 + Math.PI)));
  }
  g.computeVertexNormals();
  return g;
}
function pegGeometry(wide: number, long: number, seed: number): THREE.BufferGeometry {
  const kit = new Kit(new Dice(seed * 13 + 7));
  for (const x of [-1, 0, 1]) for (const z of [-1, 1]) {
    const px = x * (wide / 2 - .13), pz = z * (long / 2 - .12);
    kit.tube(.05, .055, .2, 7, INK.iron, { x: px, y: .09, z: pz, rx: z * .16, rz: -x * .16 }, .1);
    kit.tube(.1, .085, .05, 8, INK.ironPale, { x: px - x * .02, y: .2, z: pz + z * .03, rx: z * .16, rz: -x * .16 }, .1);
  }
  return kit.build();
}
