import * as THREE from 'three';
import type { BuriedCharges, FieldLamp } from '../buriedCharges';
import { glowTexture } from '../boss/gorgonKit';
import type { LabFire, LabFires } from '../labFires';
import type { CustomComponent } from '../level';
import type { Storm } from '../storm';
import { FIELDS } from '../levels/nightmare-grove/fields';
import { groveMaterial, noise3, smooth, type GroveModel, type GroveModelSpec } from './model';
import { GroveLight } from './lamplight';
import { GROVE_AIR } from './air';
import { craterGeometry, haloMaterial } from './chargeArt';
import { GROVE_GEAR } from './gear';
import { GROVE_JUNGLE } from './jungle';
import { GROVE_MINE } from './mine';
import { GROVE_PLACES } from './places';
import { PAPER, SHEETS, paintSheet, sheetCloth, sheetFrame, sheetHelp, sheetPixels, sheetPlace } from './prints';
import { GROVE_RUINS } from './ruins';
import { GroveSky } from './sky';
import { GROVE_TOWN } from './town';
import { GROVE_GROWTH } from './undergrowth';
import { GROVE_VEHICLES } from './vehicles';
import { BIG_LAMP, GROVE_YARD, bigLamp } from './yard';

// NIGHTMARE GROVE, set down in a level. Every piece is an ordinary `decor` component: `p` is the middle of its foot, `vr`
// the variant, `w` the scale, `yaw` its turn and `amp` a lean. For play the pieces of one shape are drawn together, a
// stretch of the course at a time; for the editor each is a thing of its own.

/** What can be set down, in the order the editor lists it. */
export const GROVE_KINDS = [
  'grovebanyan', 'groveroots', 'grovebamboo', 'groverubber', 'grovetall', 'groveroof', 'grovecorner', 'groveliana', 'grovewall', 'grovelimed',
  'grovebanana', 'grovenipa', 'groveareca', 'grovecoconut', 'grovetaro', 'grovefern', 'grovereed', 'groveshoot', 'grovecreeper', 'groverush', 'grovelily', 'grovelotus', 'grovesnarl', 'groverock', 'grovelitter', 'grovefrangipani', 'grovebough',
  'grovepole', 'grovewires', 'grovekm', 'grovebags', 'grovedrum', 'groveammo', 'grovejerry', 'grovetorch', 'grovecampfire', 'grovelantern', 'grovecorduroy', 'groveduck', 'grovewire', 'grovetrestle', 'grovebarrier', 'groveponcho', 'groveplunger', 'grovereel', 'grovejar', 'groveroller', 'grovelamppost',
  'grovefront', 'grovevilla', 'grovehall', 'grovegate', 'grovetube', 'grovestreetlamp', 'grovecart', 'grovestall', 'groveawning', 'grovekerb',
  'grovecar', 'grovetrailer', 'grovemoped', 'grovebicycle',
  'grovebasin', 'grovehut', 'groveboat', 'groveraft', 'grovejetty', 'grovenets', 'grovebund',
  'groveload', 'grovetarp', 'grovetruss', 'groverail', 'grovepier', 'grovetunnel',
  'grovedoors', 'grovebiglamp', 'grovegiantfoot',
  'grovetrack', 'groveskip', 'grovesaddle', 'grovebuffer', 'grovesignal', 'grovederrick', 'groveshed', 'grovemagazine', 'grovepipe', 'grovebasalt', 'grovedead',
  // a clue on paper; light with nothing to be seen of it; the night over the mountains
  'grovesheet', 'groveshine', 'grovesky',
] as const;
export type GroveKind = (typeof GROVE_KINDS)[number];
const KINDS: ReadonlySet<string> = new Set(GROVE_KINDS);
export const isGroveKind = (kind: string | undefined): kind is GroveKind => kind !== undefined && KINDS.has(kind);

export const GROVE_MODELS: Readonly<Record<string, GroveModelSpec>> = { ...GROVE_JUNGLE, ...GROVE_GROWTH, ...GROVE_GEAR, ...GROVE_TOWN, ...GROVE_VEHICLES, ...GROVE_PLACES, ...GROVE_AIR, ...GROVE_RUINS, ...GROVE_YARD, ...GROVE_MINE };
const NAMES: Partial<Record<GroveKind, string>> = { grovesheet: 'clue on paper', groveshine: 'light without a lamp', grovesky: 'night over the mountains' };
export const GROVE_LABELS = Object.fromEntries(GROVE_KINDS.map(kind => [kind, `grove · ${NAMES[kind] ?? GROVE_MODELS[kind].label.toLowerCase()}`])) as Record<GroveKind, string>;
/** How many shapes `vr` picks from. */
export const groveVariants = (kind: GroveKind): number => kind === 'grovesheet' ? SHEETS.length : GROVE_MODELS[kind]?.variants ?? 1;

/** Metres of the course drawn as one: a stretch out of the picture costs nothing. */
const STRETCH = 32;
/** A clue's lamp comes on when he is so near to it, and hands over to the next as he passes. The last of a field is turned low when
 * he has left it behind, for by then it stands large beside the lens; it can still be read until it is out of the picture. */
const LIT_FROM = 30, HANDS_OVER = -.5, LEFT_BEHIND = 1, OUT_OF_SIGHT = 9, LOW = .3;
/** What hangs right across the road is read at a ride: it is lit from further off. */
export const litFrom = (index: number): number | undefined => SHEETS[index].size[0] > 8 ? 46 : undefined;
/** A sheet whose lamp is broken shows what is on it in a stroke of lightning, and holds that for so long (seconds), and so long it takes to
 * be black again: the light itself is gone too soon to read by. */
const GLIMPSE = { from: .4, hold: .4, fade: 1.15 } as const;
/** The ink goes on before the paper can be seen at all: from here on it hangs in the dark as paper, not as a blank. But a sheet
 * takes as long as a picture to draw, so all that hang in the next field are inked before he is on mined ground, one at a time. */
const INKED_FROM = 64, INKED_AHEAD = 150, INKED_EVERY = .16;
/** What stands on flat ground by itself, and gives no light. There is no sun to throw a shadow, and without the dark under it a thing hangs in the air. */
const STANDS: ReadonlySet<string> = new Set(['grovejar', 'groveroller', 'grovelamppost', 'grovefrangipani', 'grovedrum', 'groveammo', 'grovejerry', 'grovetrestle', 'grovebarrier', 'groveplunger', 'grovereel', 'grovebags', 'grovekm', 'grovepole', 'grovestreetlamp', 'grovecart', 'grovestall', 'grovecar', 'grovetrailer', 'grovemoped', 'grovebicycle', 'grovebasin', 'grovenets', 'groveskip', 'grovesaddle', 'grovebuffer', 'grovesignal', 'grovepipe']);
/** Plaster and pavement are pale, and stand where the lamps are: at night they must not be what one sees first. */
const DULL: Readonly<Record<string, number>> = { grovefront: .62, grovekerb: .45, grovevilla: .76, grovehall: .8, grovegate: .7, grovehut: .8, grovebasin: .8, groveboat: .8, grovejetty: .8, grovepole: .8 };
/** So many falls in a field, and the paper shows the way step by step. */
const HELP_AFTER = 2;

/** The one clue he needs where he is, `s` metres down the course, of all that hang there, and how brightly it is lit; there is
 * never a second one. */
export function clueAt<T extends { field: number; s: number; far?: number }>(sheets: readonly T[], s: number): readonly [T, number] | null {
  const notice = sheets.find(sheet => sheet.field === 0 && s < sheet.s + HANDS_OVER && s > sheet.s - LIT_FROM); if (notice) return [notice, 1];
  const field = FIELDS.find(f => s < f.to + .5), own = field ? sheets.filter(sheet => sheet.field === field.id).sort((a, b) => a.s - b.s) : [], one = own.find(sheet => s < sheet.s + HANDS_OVER) ?? own[own.length - 1];
  if (one && s > one.s - (one.far ?? LIT_FROM) && s < one.s + LEFT_BEHIND) return [one, 1];
  const past = sheets.find(sheet => s >= sheet.s + HANDS_OVER && s < sheet.s + OUT_OF_SIGHT); // (nothing new to read yet: the one beside him, turned low)
  return past ? [past, LOW] : null;
}

// A shape is worked out once and kept: the editor builds the level anew at every change.
const built = new Map<string, GroveModel>();
function model(kind: string, variant: number): GroveModel {
  const key = `${kind}:${variant}`; let made = built.get(key);
  if (!made) built.set(key, made = GROVE_MODELS[kind].build(variant));
  return made;
}

/** The dark under each shape; in the editor the drawings too: they come back at every change. */
const feet = new Map<string, THREE.Matrix4>(), drawings = new Map<number, HTMLCanvasElement>();
/** Paper without ink: every sheet has a picture from the start, or its shader would be made anew when the ink goes on. */
let plain: THREE.DataTexture | null = null;
function bare(): THREE.DataTexture { if (!plain) { plain = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); plain.colorSpace = THREE.SRGBColorSpace; plain.needsUpdate = true; } return plain; }

/** Dark in the middle and gone at the edge, with no edge to be seen: a hard one would look like a hole. */
function softSpot(own: { dispose(): void }[]): THREE.DataTexture {
  const n = 48, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.min(1, Math.hypot(x + .5 - n / 2, y + .5 - n / 2) / (n / 2)); data.fill(Math.round(255 * smooth(1 - r) ** 1.35), (y * n + x) * 4, (y * n + x) * 4 + 4); }
  const spot = new THREE.DataTexture(data, n, n); spot.name = 'Dark under a thing'; spot.magFilter = spot.minFilter = THREE.LinearFilter; spot.needsUpdate = true; own.push(spot);
  return spot;
}
/** A box of the game: where it is, and whether it is there. */
interface Box { alive: boolean; pending?: boolean; box: THREE.Box3 }
interface Batch { model: GroveModel; places: THREE.Matrix4[]; shades: number[]; name: string }
interface Sheet { index: number; field: number; s: number; /** Its own reach, if it is seen from further off than others; and whether its lamp is broken. */ far?: number; dark: boolean; group: THREE.Group; cloth: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; lamp: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; lampAt: THREE.Vector3; on: number; ink: { value: number }; painted: boolean }
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color(), _m = new THREE.Matrix4();
const GONE = new THREE.Matrix4().makeScale(0, 0, 0), MARKS = 14;

export class GroveKit {
  readonly root = new THREE.Group();
  private readonly solid: THREE.MeshLambertMaterial;
  private readonly leafy: THREE.MeshLambertMaterial;
  private readonly glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
  private readonly wanted = new Map<string, Batch>();
  private readonly drawn: THREE.InstancedMesh[] = [];
  private readonly sheets: Sheet[] = [];
  private readonly own: { dispose(): void }[] = [];
  /** Pieces that go up with a field of charges (`minefieldTrap`), and what they leave. */
  private readonly mined: { object: THREE.Object3D; at: THREE.Vector3; field: number; left?: THREE.Object3D; flame?: LabFire }[] = [];
  /** The big lamps: each goes out with the field's own lamp that hangs in the same place (`lamps` of its minefield). */
  private readonly big: { at: THREE.Vector3; hung: THREE.Group; glass: THREE.MeshBasicMaterial; lamp: FieldLamp | null | undefined }[] = [];
  private shine: THREE.InstancedMesh | null = null;
  private sky: GroveSky | null = null;
  /** The damp air round each lamp; and on the paper the firefly that sits where he is, and the marks that help him. */
  private air: THREE.InstancedMesh | null = null; private flies: THREE.InstancedMesh | null = null;
  private readonly soft: THREE.ShaderMaterial;
  private readonly dark = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2600 });
  private readonly standing: THREE.Matrix4[] = [];
  private under: THREE.InstancedMesh | null = null;
  private then = 0;
  private inked = 0;

  /** `batched`: one mesh for all the pieces of a shape. Otherwise `add` gives back an object for each. */
  constructor(parent: THREE.Object3D, private readonly batched: boolean, private readonly clock: { value: number }, private readonly light: GroveLight) {
    this.root.name = 'Nightmare Grove'; this.root.userData.assetBatchRoot = this.root.userData.shared = this.root.userData.noShadow = true; this.root.userData.solidSurface = 'none';
    parent.add(this.root);
    this.solid = groveMaterial(clock, light); this.leafy = groveMaterial(clock, light, true); this.soft = haloMaterial();
    this.own.push(this.solid, this.leafy, this.glow, this.soft, this.dark);
    if (!batched) GroveLight.keep = true;
  }
  private parts(shape: GroveModel): [THREE.BufferGeometry, THREE.Material][] {
    return ([[shape.geometry, this.solid], [shape.leaf, this.leafy], [shape.glow, this.glow]] as const).filter((part): part is [THREE.BufferGeometry, THREE.MeshLambertMaterial] => part[0] !== undefined);
  }

  /** Sets one piece down. In the editor the object is given back, to be hung in the level and picked. */
  add(c: CustomComponent): THREE.Object3D | null {
    const kind = c.dkind as GroveKind;
    // (`p`: where the bridge stands; `pts`: from where to where along the course the leaves are open, at least two of them)
    if (kind === 'grovesky') { this.sky ??= new GroveSky(this.root, c.p[0], c.pts as [number, number][] | undefined, -c.p[2]); return null; }
    if (kind === 'grovesheet') return this.keep(this.sheet(c), c);
    if (kind === 'grovebiglamp' && this.batched) return this.keep(this.lantern(c), c);
    if (kind === 'groveshine') {
      this.light.add(_p.set(...c.p), c.color ?? '#ffb45a', c.w ?? 3, c.rise ?? 14, false);
      if (this.batched) return null;
      const lit = new THREE.MeshBasicMaterial({ color: c.color ?? '#ffb45a', toneMapped: false }), sign = new THREE.Mesh(new THREE.OctahedronGeometry(.3), lit); sign.position.set(...c.p); sign.name = GROVE_LABELS.groveshine; this.own.push(sign.geometry, lit); mark(sign);
      return sign;
    }
    const spec = GROVE_MODELS[kind], variant = wrap(c.vr, spec.variants), shape = model(kind, variant);
    const place = new THREE.Matrix4().compose(_p.set(...c.p), _q.setFromEuler(_e.set(0, THREE.MathUtils.degToRad(c.yaw ?? 0), THREE.MathUtils.degToRad(c.amp ?? 0), 'YXZ')), _s.setScalar(c.w ?? 1));
    for (const lamp of shape.lamps ?? []) this.light.add(_p.set(...lamp.at).applyMatrix4(place), lamp.colour, lamp.power * Math.min(1.4, c.w ?? 1), lamp.reach, lamp.seen);
    if (this.batched && STANDS.has(kind)) this.standing.push(this.foot(kind, variant, shape).premultiply(place));
    if (this.batched && c.minefieldTrap === undefined) {
      const key = `${kind}:${variant}:${Math.floor(c.p[2] / STRETCH)}`;
      let batch = this.wanted.get(key);
      if (!batch) this.wanted.set(key, batch = { model: shape, places: [], shades: [], name: `${GROVE_LABELS[kind]} ${variant}` });
      batch.places.push(place); batch.shades.push(DULL[kind] ?? (shape.leaf ? .9 + .2 * (.5 + .5 * noise3(c.p[0] * .9 + 31, c.p[2] * .7)) : 1));
      return null;
    }
    const piece = new THREE.Group();
    for (const [geometry, material] of this.parts(shape)) { const mesh = new THREE.Mesh(geometry, material); mark(mesh); piece.add(mesh); }
    piece.applyMatrix4(place); piece.name = GROVE_LABELS[kind];
    return this.keep(piece, c);
  }
  /** The big lamp over a gap. It hangs on a hook, and when it goes out it swings. */
  private lantern(c: CustomComponent): THREE.Object3D {
    const { model: frame, swinging, glass } = bigLamp(wrap(c.vr, 2)), group = new THREE.Group(), hung = new THREE.Group(), material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
    for (const [geometry, look, parent] of [[frame.geometry!, this.solid, group], [swinging, this.solid, hung], [glass, material, hung]] as const) { const mesh = new THREE.Mesh(geometry, look); mark(mesh); parent.add(mesh); this.own.push(geometry); } this.own.push(material);
    group.add(hung); hung.position.y = 4.75; group.position.set(...c.p); group.rotation.y = THREE.MathUtils.degToRad(c.yaw ?? 0); group.name = GROVE_LABELS.grovebiglamp;
    this.big.push({ at: new THREE.Vector3(c.p[0], c.p[1] + BIG_LAMP.high, c.p[2]), hung, glass: material, lamp: undefined });
    return group;
  }
  /** They burn until their field says that he has come past them. The light they throw is one of those that move: it has to go out. */
  private burning(charges: BuriedCharges | null, at: THREE.Vector3): void {
    if (!this.big.length) return;
    const near = this.big.filter(lamp => Math.abs(lamp.at.z - at.z) < 90), shine = this.shine ??= this.halos(this.big.length);
    for (const [i, one] of this.big.entries()) {
      if (one.lamp === undefined && charges) one.lamp = charges.lamps.find(lamp => Math.hypot(lamp.at.x - one.at.x, lamp.at.z - one.at.z) < 1.5) ?? null;
      const out = one.lamp?.out ?? -1, left = out < 0 ? 1 : Math.max(0, 1 - out / .4) * (.55 + .45 * Math.cos(out * 60)), swing = out < 0 ? .03 * Math.sin(this.clock.value * 1.1 + i * 2) : .34 * Math.sin(out * 3.4) * Math.exp(-out * .55);
      one.hung.rotation.set(swing * .4, 0, swing); one.glass.color.setScalar(.02 + 1.25 * left);
      const slot = near.indexOf(one); if (slot >= 0 && slot < 2) this.light.moving(3 + slot, one.at, BIG_LAMP.power * left, BIG_LAMP.colour, BIG_LAMP.reach);
      shine.setMatrixAt(i, left > .01 ? _m.makeScale(2.1, 2.1, 2.1).setPosition(one.at) : GONE); shine.setColorAt(i, _c.set(BIG_LAMP.colour).multiplyScalar(.42 * left));
    }
    for (let slot = near.length; slot < 2; slot++) this.light.moving(3 + slot, at, 0, BIG_LAMP.colour, BIG_LAMP.reach);
    shine.instanceMatrix.needsUpdate = true; if (shine.instanceColor) shine.instanceColor.needsUpdate = true;
  }
  /** The dark under a thing: a flat square with soft edges, as large as what of it is near the ground. */
  private foot(kind: string, variant: number, shape: GroveModel): THREE.Matrix4 {
    const key = `${kind}:${variant}`; let foot = feet.get(key);
    if (!foot) {
      const at = shape.geometry?.getAttribute('position'), low = new THREE.Box3();
      if (at) for (let i = 0; i < at.count; i++) if (at.getY(i) < .34) low.expandByPoint(_p.fromBufferAttribute(at, i));
      if (low.isEmpty()) low.setFromCenterAndSize(_p.set(0, 0, 0), _s.setScalar(.6));
      low.getCenter(_p); low.getSize(_s); foot = new THREE.Matrix4().compose(_p.setY(.03), _q.identity(), _s.set(_s.x * .72 + .26, 1, _s.z * .72 + .26)); feet.set(key, foot);
    }
    return foot.clone();
  }
  /** The same under the boxes, wherever they are just now. */
  private boxes(boxes: readonly Box[], camera: THREE.Camera): void {
    const flat = this.under ??= this.darks(this.standing.length + boxes.length, 'Dark under what stands'); let n = this.standing.length;
    for (const { alive, pending, box: { min, max } } of boxes) {
      if (!alive || pending || Math.abs(min.z - camera.position.z) > 70) continue;
      flat.setMatrixAt(n++, _m.makeScale((max.x - min.x) * .74, 1, (max.z - min.z) * .74).setPosition((min.x + max.x) / 2, min.y + .03, (min.z + max.z) / 2));
    }
    if (n === flat.count && n === this.standing.length) return;
    flat.count = n; flat.instanceMatrix.needsUpdate = true;
  }
  private darks(count: number, name: string): THREE.InstancedMesh {
    this.dark.alphaMap ??= softSpot(this.own); const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mesh = new THREE.InstancedMesh(flat, this.dark, Math.max(1, count)); this.own.push(flat);
    this.standing.forEach((place, i) => mesh.setMatrixAt(i, place)); mesh.count = this.standing.length;
    mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.name = name; mark(mesh); mesh.raycast = () => {}; this.root.add(mesh); this.drawn.push(mesh);
    return mesh;
  }
  private keep(piece: THREE.Object3D, c: CustomComponent): THREE.Object3D | null {
    if (c.minefieldTrap !== undefined && this.batched) {
      const hole = craterGeometry(31), left = new THREE.Mesh(hole, this.solid), wide = Math.max(...(GROVE_MODELS[c.dkind as string]?.size ?? [4])) * .55 * (c.w ?? 1);
      left.position.set(...c.p); left.scale.set(wide, wide * .5, wide); left.visible = false; mark(left); this.root.add(left); this.own.push(hole);
      this.mined.push({ object: piece, at: piece.position.clone(), field: c.minefieldTrap, left });
    }
    if (!this.batched) return piece;
    this.root.add(piece);
    return null;
  }

  /** All the pieces are in: draw those of a shape together. */
  flush(): void {
    for (const { model: shape, places, shades, name } of this.wanted.values()) for (const [geometry, material] of this.parts(shape)) {
      const mesh = new THREE.InstancedMesh(geometry, material, places.length);
      places.forEach((place, i) => { mesh.setMatrixAt(i, place); mesh.setColorAt(i, _c.setScalar(geometry === shape.glow ? 1 : shades[i])); });
      mesh.name = name; mark(mesh); mesh.raycast = () => {};
      mesh.computeBoundingSphere(); mesh.updateMatrixWorld(true);
      this.root.add(mesh); this.drawn.push(mesh);
    }
    this.wanted.clear();
    this.sheets.sort((a, b) => a.s - b.s);
  }

  // ---------------------------------------------------------------------------------------------------- the clues
  /** A sheet of paper in its frame: `p` is its middle, `yaw` how far it is turned to the lane, `amp` how far it leans back. */
  private sheet(c: CustomComponent): THREE.Object3D {
    const index = wrap(c.vr, SHEETS.length), group = new THREE.Group(), { model: frame, lamp: glass, lampAt } = sheetFrame(index), cloth = sheetCloth(index);
    // (paper is seen by its own lamp only: whatever burns near it, it is as light as it was meant to be, and the air takes nothing from it)
    const paper = new THREE.MeshBasicMaterial({ color: 0x000000, map: bare(), transparent: true, alphaTest: .4, side: THREE.DoubleSide, fog: false, toneMapped: false }), shine = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide, fog: false });
    const ink = { value: 0 };
    paper.onBeforeCompile = shader => {
      shader.uniforms.groveClock = this.clock;
      shader.uniforms.groveInk = ink;
      shader.vertexShader = `uniform float groveClock; attribute float aSway;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z += aSway * (sin(groveClock * 1.7 + position.x * .9) * .7 + sin(groveClock * 2.9 + position.y * 1.6) * .3);');
      // Lightning catches the paper on the other frames too. Keep its torn outline, but let only the active drawing stand out.
      shader.fragmentShader = `uniform float groveInk;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(diffuse * vec3(.82, .77, .65), diffuseColor.rgb, groveInk);`);
    };
    paper.customProgramCacheKey = () => 'grove-paper-v2';
    for (const [geometry, material] of this.parts(frame)) { const mesh = new THREE.Mesh(geometry, material); mark(mesh); group.add(mesh); this.own.push(geometry); }
    const face = new THREE.Mesh(cloth, paper), lamp = new THREE.Mesh(glass, shine); mark(face); mark(lamp); group.add(face, lamp); this.own.push(cloth, glass, paper, shine);
    group.position.set(...c.p); group.rotation.set(-THREE.MathUtils.degToRad(c.amp ?? 0), THREE.MathUtils.degToRad(c.yaw ?? 0), 0, 'YXZ'); group.updateMatrixWorld(true); group.name = `${GROVE_LABELS.grovesheet} ${index}`;
    // (one that hangs by another field than its own, or in another course, is lit for whoever comes near)
    const own = FIELDS[SHEETS[index].field - 1], s = -c.p[2], field = own && s > own.from - 12 && s < own.to + 2 ? own.id : 0;
    this.sheets.push({ index, field, s, far: litFrom(index), dark: SHEETS[index].kind === 'dark', group, cloth: face, lamp, lampAt: new THREE.Vector3(...lampAt).applyMatrix4(group.matrixWorld), on: 0, ink, painted: false });
    return group;
  }
  /** The ink goes on when he comes near: a run without a picture needs no canvas. */
  private paint(sheet: Sheet): void {
    sheet.painted = true;
    let canvas = drawings.get(sheet.index);
    if (!canvas) {
      canvas = document.createElement('canvas'); [canvas.width, canvas.height] = sheetPixels(sheet.index);
      const pen = canvas.getContext('2d'); if (!pen) return;
      paintSheet(pen, sheet.index); if (!this.batched) drawings.set(sheet.index, canvas);
    }
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; texture.name = `Clue ${sheet.index}`;
    sheet.cloth.material.map = texture; this.own.push(texture);
  }
  /** How much of a page without a lamp is to be seen: all of it in a stroke and a little after, then less and less. */
  private glimpse = 0; private held = 0;
  private readSheets(time: number, camera: THREE.Camera, at: THREE.Vector3, falls: number, inspect: boolean, flash = 0): void {
    const s = -at.z, [now, much] = clueAt(this.sheets, s) ?? [null, 0], dt = THREE.MathUtils.clamp(time - this.then, 0, .1); this.then = time;
    if (flash > GLIMPSE.from) { this.held = GLIMPSE.hold; this.glimpse = 1; } else if ((this.held -= dt) <= 0) this.glimpse = Math.max(0, this.glimpse - dt / GLIMPSE.fade);
    let shown: Sheet | null = null;
    if (time > this.inked + INKED_EVERY || time < this.inked) {
      const next = FIELDS.some(f => s > f.from - 2 && s < f.to) ? undefined : this.sheets.find(sheet => !sheet.painted && sheet.s > s - OUT_OF_SIGHT && sheet.s < s + INKED_AHEAD);
      if (next) { this.paint(next); this.inked = time; }
    }
    for (const sheet of this.sheets) {
      const want = inspect ? 1 : sheet === now ? much : 0;
      sheet.on = inspect ? 1 : want > sheet.on ? Math.min(want, sheet.on + dt * 2.6) : Math.max(want, sheet.on - dt * 3.5);
      if (!sheet.painted && (sheet.on > 0 || sheet.s - s < INKED_FROM && s - sheet.s < OUT_OF_SIGHT)) this.paint(sheet);
      // (one that he has passed is out of his way; and one that stands large in the picture is not as bright as from afar)
      const close = 1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(sheet.group.position), 11, 20);
      sheet.cloth.material.opacity = 1 - THREE.MathUtils.smoothstep(s - sheet.s, 1.2, 4.6) * (1 - Math.min(1, sheet.on * 4)); // (and is gone before it stands as a black sheet before half the picture)
      const light = sheet.dark && !inspect ? sheet === now ? smooth(this.glimpse) : 0 : smooth(sheet.on);
      sheet.ink.value = .04 + .96 * light;
      sheet.cloth.material.color.set(PAPER).multiplyScalar(Math.max(.26 * flash * (1 - .5 * close), (s > sheet.s ? .005 : .012) + .988 * light * (1 - .6 * close)));
      sheet.lamp.material.color.setScalar(.03 + (sheet.dark ? 0 : .97 * smooth(sheet.on)));
      // (what hangs over the road is out of his way as soon as he is through below it: it would stand between the lens and the next one)
      if (sheet.far) sheet.group.visible = inspect || s < sheet.s + 4.6;
      if (sheet === now) shown = sheet;
    }
    const lamp = shown ?? this.sheets.find(sheet => sheet.on > 0);
    this.light.moving(1, lamp?.lampAt ?? _p.set(0, -99, 0), lamp && !inspect ? 5.5 * (lamp.dark ? .9 * this.glimpse : lamp.on) : 0, lamp?.dark ? '#dfe9ff' : '#ffcf8a', 13);
    this.flies ??= this.halos(MARKS + 1);
    const flies = this.flies, put = (i: number, spot: readonly [number, number] | null, size: number, colour: THREE.Color): void => {
      if (!spot || !shown) { flies.setMatrixAt(i, GONE); return; }
      const [w, h] = SHEETS[shown.index].size; _p.set((spot[0] - .5) * w, (.5 - spot[1]) * h, .1).applyMatrix4(shown.group.matrixWorld);
      flies.setMatrixAt(i, _m.makeScale(size, size, size).setPosition(_p)); flies.setColorAt(i, colour);
    };
    const field = shown && shown.field ? FIELDS[shown.field - 1] : null, lit = shown ? Math.min(1, smooth(shown.on) * 3) : 0, here = shown && field && lit > .5 && s > field.from - 14 ? sheetPlace(shown.index, at.x - this.light.middleAt(s), s - field.from) : null;
    put(0, here && [here[0] + .006 * Math.sin(time * 2.3), here[1] + .006 * Math.cos(time * 1.7)], .3, _c.setRGB(1, .78, .3).multiplyScalar(1.5 * lit));
    const help = shown && falls >= HELP_AFTER ? sheetHelp(shown.index) : [], step = time * 2.2 % (help.length + 3);
    for (let i = 0; i < MARKS; i++) put(i + 1, help[i] ?? null, .42, _c.setRGB(1, .7, .25).multiplyScalar(lit * (.12 + .9 * Math.max(0, 1 - Math.abs(step - i - .5) / 1.2))));
    flies.instanceMatrix.needsUpdate = true; if (flies.instanceColor) flies.instanceColor.needsUpdate = true;
    flies.visible = shown !== null && lit > .05;
  }
  private halos(count: number): THREE.InstancedMesh {
    this.soft.uniforms.map.value ??= glowTexture(64, .1);
    const plane = new THREE.PlaneGeometry(2, 2), mesh = new THREE.InstancedMesh(plane, this.soft, Math.max(1, count)); this.own.push(plane); // (one at least: without a colour there is no shader)
    for (let i = 0; i < mesh.count; i++) { mesh.setMatrixAt(i, GONE); mesh.setColorAt(i, _c.setScalar(0)); }
    mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.name = 'Soft lights'; mark(mesh); mesh.raycast = () => {}; this.root.add(mesh); this.drawn.push(mesh);
    return mesh;
  }

  // ---------------------------------------------------------------------------------------------------- every picture
  /** `at`: where the player is. `inspect`: the course is being looked over in the editor. `storm`: the level's own, for the clouds. */
  view(time: number, camera: THREE.Camera, reach: number, at: THREE.Vector3, charges: BuriedCharges | null, boxes: readonly Box[] = [], inspect = false, storm?: Storm): void {
    for (const mesh of this.drawn) if (mesh.boundingSphere) mesh.visible = camera.position.distanceTo(mesh.boundingSphere.center) - mesh.boundingSphere.radius < reach; // (what the air has swallowed is not drawn)
    if (!this.air) {
      const seen = this.light.lamps.filter(lamp => lamp.seen); this.air = this.halos(seen.length);
      seen.forEach((lamp, i) => { const size = .45 + .38 * Math.sqrt(lamp.power); this.air!.setMatrixAt(i, _m.makeScale(size, size, size).setPosition(lamp.at)); this.air!.setColorAt(i, _c.copy(lamp.colour).multiplyScalar(.1 + .012 * lamp.power)); });
    }
    this.boxes(boxes, camera); this.burning(charges, at);
    this.readSheets(time, camera, at, charges?.falls.get(FIELDS.find(f => -at.z < f.to + .5)?.id ?? 0) ?? 0, inspect, storm?.flash);
    this.sky?.view(time, camera, inspect ? -Infinity : -at.z, storm);
    for (const { object, field, left } of this.mined) { object.visible = !charges?.gone(field); if (left) left.visible = !object.visible; }
  }

  /** A load that has been lit rattles, and burns at the top with one of the Fire Lab's flames, higher and higher. */
  burn(fires: () => LabFires, charges: BuriedCharges | null): void {
    for (const load of this.mined) {
      const left = charges?.fuse(load.field) ?? null;
      if (left === null) { if (load.flame) load.flame.on = false; load.object.position.copy(load.at); this.light.moving(2, load.at, 0, '#ff5a1c', 16); continue; }
      const gone = 1 - left, high = (GROVE_MODELS.groveload?.size[1] ?? 1.5) * .8, shake = .012 + .04 * gone, n = this.clock.value * 41;
      load.object.position.set(load.at.x + shake * Math.sin(n), load.at.y + shake * (1 + Math.sin(n * 1.7)), load.at.z + shake * Math.cos(n * 1.3));
      load.flame ??= fires().add('torch', load.at.clone().setY(load.at.y + high), .5); load.flame.on = true; load.flame.burn = .45 + .75 * gone;
      this.light.moving(2, _p.copy(load.at).setY(load.at.y + 1.6), 5 + 12 * gone, '#ff6a24', 16);
    }
  }

  dispose(): void {
    this.root.removeFromParent(); this.sky?.dispose();
    (this.soft.uniforms.map.value as THREE.Texture | null)?.dispose();
    for (const mesh of this.drawn) mesh.dispose();
    for (const thing of this.own) thing.dispose();
    // (the shapes themselves stay in `built`; only what the graphics card holds of them is let go)
    for (const shape of built.values()) for (const part of [shape.geometry, shape.leaf, shape.glow]) part?.dispose();
    this.drawn.length = this.own.length = this.mined.length = this.sheets.length = this.big.length = 0;
  }
}

/** Any number picks one of `of`. */
const wrap = (vr: number | undefined, of: number): number => ((Math.floor(vr ?? 0) % of) + of) % of;
/** Seen, never touched; and it throws no shadow: there is no light here strong enough for one but the fires, and theirs is in the field. */
function mark(mesh: THREE.Mesh): void {
  Object.assign(mesh.userData, { visualOnly: true, solidSurface: 'none', edgeGrinding: false, castShadow: false, noShadow: true });
  mesh.castShadow = false; mesh.receiveShadow = false;
}
