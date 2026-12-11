import * as THREE from 'three';
import {GLTFLoader, type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {warehouseTextureLoader} from './warehouseTextureLoader';
import {PARK_SCALE} from './shopifySkate/riderScale';
import {PARK_FRAGMENT, PARK_SHADOW_FADE, PARK_VERTEX, WATER_FRAGMENT, WATER_VERTEX} from './shopifyParkShaders';
import {touchControlsRequested} from './touch';

// The picture of a park of the archived Shopify skate build, drawn by the
// main game.
//
// The archive's level file holds the whole park twice: the pieces its author
// modelled, and the same pieces merged for drawing (one mesh of every surface,
// one of the decals, one of the glass, and the palms and plants that sway),
// with a table of the looks its vertices name. This reads that file as the
// archive does: it keeps the merged meshes and the few pieces left out of
// them, drops the merged pieces' sources, the collision-only shapes and the
// rail lines, and dresses what is left in shopifyParkShaders.ts's looks from
// the file's own table. Nothing of the archive's goals, characters, pickups
// or screens' pictures is read.

export interface ShopifyParkVisual {
  /** In the level's own metres. */
  root: THREE.Object3D;
  drawn: number; triangles: number;
  /** How many pieces cast a shadow as shapes of their own. */
  casters: number;
  update(dt: number): void;
  dispose(): void;
}

const ASSETS = 'skate/assets/';
const MODELS: Readonly<Record<string, string>> = {beach: 'beach-BNRVQRXQ.glb'};
const FILES = {
  concrete: 'concrete_base-udzs4FVA.ktx2', noise: 'noise-Ck9lD19L.webp', stains: 'stains-CINJ9cVm.ktx2',
  plywood: 'plywood_grain-DxeOx71s.ktx2', logos: 'Logos_and_Patterns-DzGGCOfc.ktx2',
} as const;

/** The kinds a vertex's code names, a thousand apart, over the slot of its look. */
const KIND = {concrete: 0, flat: 1, textured: 2, tiles: 3, metal: 4} as const;
const SLOT_TEXELS = 8, TILE_TEXELS = 2;
/** The mean colour of the archive's concrete, which a look's base colour is given against. */
const CONCRETE_MEAN = [.701, .546, .402] as const;
/** Pickups and goal markers the archive models into its level. */
const GOAL_PIECE = /powerup|collectible|pickup|goal_|checkpoint/i;
const COLLISION_PIECE = /^(?:collider_|invisible)/i;
// The hints of how to play that the archive paints on its ground, by the piece each was modelled as: one set for
// keys and one for a touch screen. A hint's corners are found in the merged decals within two millimetres.
const HINT_PIECE = /^controls[-_ ]?(tap|joystick|wasd|space)/i;
const TOUCH_HINTS: ReadonlySet<string> = new Set(['tap', 'joystick']);
const HINT_CELL = .01, HINT_NEAR = .002;
// The open sea's sheet, wider than anything is drawn from anywhere in a park, and how far off the archive's sea has
// gone to its horizon's colour (both in the park's own metres).
const SEA_SPAN = 6000, SEA_FADE = 1400;

type Json = Record<string, unknown>;
interface Look {
  kind?: string; name?: string; side?: string; mapping?: string; outline?: string;
  settings?: Json; paint?: Json; chevron?: Json; rack?: Json;
  image?: {rect?: number[]; size?: number[]; grain?: boolean; procedural?: string; lines?: string; shared?: string};
  pattern?: string; color?: string; screws?: boolean; emissive?: string; emissiveIntensity?: number;
}

const colour = (value: unknown, fallback: string) => new THREE.Color(typeof value === 'string' ? value : fallback);
const number = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const lookOf = (material: THREE.Material | undefined): Look | null => {
  const source = material?.userData?.bfcm_json;
  if (typeof source !== 'string') return source && typeof source === 'object' ? source as Look : null;
  try { return JSON.parse(source) as Look; } catch { return null; }
};

/** One look of the archive's concrete as eight texels: its tint, slabs, image, dots, joints and paint. */
function slotRow(look: Look): Float32Array {
  const row = new Float32Array(SLOT_TEXELS * 4), s = look.settings ?? {};
  const tint = typeof s.baseColor === 'string'
    ? colour(s.baseColor, '#ffffff').toArray().map((v, i) => v / CONCRETE_MEAN[i])
    : colour(s.tint, '#fffbfc').toArray();
  const slab = Array.isArray(s.slabSize) ? s.slabSize as number[] : [3.2, 3.2];
  const joints = typeof s.joints === 'boolean' ? s.joints : number(s.lineDarkness, .42) > 0;
  const grain = typeof s.grain === 'boolean' ? s.grain : true;
  const stains = typeof s.stains === 'boolean' ? s.stains : number(s.stainOpacity, .6) > 0;
  let dotSpacing = number(s.dotSpacing, .07), dotShade = number(s.dotShade, 1);
  let imageMode = 0, rect = [0, 0, 1, 1], size = [1, 1];
  if (look.kind === 'image' && look.image) {
    const image = look.image;
    imageMode = (image.grain ? 2 : 1) + (image.lines === 'plywood' ? 6 : image.procedural === 'planks' ? 4 : image.shared === 'wearable_logos' ? 2 : 0);
    if (image.rect?.length === 4) rect = image.rect;
    if (image.size?.length === 2) size = image.size;
  }
  const mapping = look.kind === 'servers' || look.mapping === 'uv' ? 2 : 0;
  row.set([tint[0], tint[1], tint[2], mapping], 0);
  row.set([slab[0], slab[1], imageMode, +joints + 2 * +grain + 4 * +stains], 4);
  row.set(rect, 8);
  let overlay = 0;
  if (look.kind === 'painted' && look.paint) {
    const p = look.paint, a = colour(p.colorA, '#e8846f'), b = colour(p.colorB, '#46557f');
    overlay = 1;
    row.set([a.r, a.g, a.b, number(p.pattern, 0)], 20);
    row.set([b.r, b.g, b.b, number(p.checkerSize, .3)], 24);
    row.set([number(p.period, 2.1), number(p.seamV, -1), number(p.seamWidth, .02), number(p.seamDarkness, .6)], 28);
  } else if (look.kind === 'chevron') {
    const c = look.chevron ?? {}, a = colour(c.colorA, '#79c3b7'), b = colour(c.colorB, '#f0d6bb'), third = colour(c.colorC, '#e98b77');
    overlay = 2;
    if (c.dotShade !== undefined && s.dotShade === undefined) { dotSpacing = number(c.dotSpacing, .07); dotShade = number(c.dotShade, .86); }
    row.set([a.r, a.g, a.b, number(c.stripeWidth, .46)], 20);
    row.set([b.r, b.g, b.b, number(c.slope, .62)], 24);
    row.set([third.r, third.g, third.b, 0], 28);
  } else if (look.kind === 'servers') {
    const r = look.rack ?? {}, frame = colour(r.frame, '#34266e'), led = colour(r.led, '#b44dff'), accent = colour(r.accent, '#1fc8ff');
    overlay = 3;
    row.set([frame.r, frame.g, frame.b, 0], 20); row.set([led.r, led.g, led.b, 0], 24); row.set([accent.r, accent.g, accent.b, 0], 28);
  }
  row.set([size[0], size[1], dotSpacing, dotShade], 12);
  row.set([number(s.lineWidth, -1), number(s.lineDarkness, -1), number(s.slabTint, -1), overlay], 16);
  return row;
}

function tileRow(look: Look): Float32Array {
  const row = new Float32Array(TILE_TEXELS * 4), c = colour(look.color, '#aaa59c');
  row.set([c.r, c.g, c.b, look.pattern === 'metal' ? 3 : 2], 0);
  row.set([look.mapping === 'uv' ? 1 : 0, look.screws === false ? 0 : 1, 0, 0], 4);
  return row;
}

function table(rows: Float32Array[], texels: number): THREE.DataTexture {
  const data = new Float32Array(Math.max(1, rows.length) * texels * 4);
  rows.forEach((row, i) => data.set(row, i * texels * 4));
  const texture = new THREE.DataTexture(data, texels, Math.max(1, rows.length), THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/** A texture that tiles over the ground, read through its own mips. */
function tiling<T extends THREE.Texture>(texture: T, coloured = false): T {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  texture.colorSpace = coloured ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  // (a sheet that came without its own mips has them made)
  if (!texture.mipmaps?.length && !(texture as unknown as THREE.CompressedTexture).isCompressedTexture) texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** What the archive's exporter says of a piece: the group it is outlined with, whether it casts a shadow. */
interface Said { outline?: string | null; cast?: boolean | null }
const saidOf = (node: THREE.Object3D): Said | null => {
  const source = node.userData.bfcm_obj;
  if (typeof source !== 'string') return source && typeof source === 'object' ? source as Said : null;
  try { return JSON.parse(source) as Said; } catch { return null; }
};
/** Where the exporter's word on a piece is kept: on the piece, or on what carries it. */
const holderOf = (mesh: THREE.Object3D): THREE.Object3D =>
  mesh.userData.bfcm_obj || !mesh.parent ? mesh : mesh.parent.userData.bfcm_obj ? mesh.parent : mesh;
/** The archive's run of surface colours: hues a golden ratio apart, every other one darker. As bytes. */
function surfaceColour(n: number): number[] {
  const hue = (n * .61803398875) % 1, value = n % 2 === 0 ? 1 : .55, sector = Math.floor(hue * 6), f = hue * 6 - sector;
  const a = value * (1 - .85), b = value * (1 - f * .85), c = value * (1 - (1 - f) * .85);
  const rgb = [[value, c, a], [b, value, a], [a, value, c], [a, b, value], [c, a, value], [value, a, b]][sector % 6];
  return rgb.map(v => Math.round(v * 255));
}

/** A piece kept for its shadow, and whether both its faces cast one. */
interface Caster { mesh: THREE.Mesh; double: boolean }

const meshesOf = (node: THREE.Object3D): THREE.Mesh[] => {
  const list: THREE.Mesh[] = [];
  node.traverse(child => { if ((child as THREE.Mesh).isMesh) list.push(child as THREE.Mesh); });
  return list;
};
const named = (node: THREE.Object3D | null, test: RegExp): boolean => {
  for (let at = node; at; at = at.parent) if (test.test(at.name)) return true;
  return false;
};

class Park implements ShopifyParkVisual {
  readonly root = new THREE.Group();
  drawn = 0; triangles = 0; casters = 0;
  private readonly time = {value: 0};
  private readonly inverse = {value: new THREE.Matrix4()};
  private readonly horizon = {value: new THREE.Color('#b3e1e4')};
  private readonly reach = {value: SEA_FADE};
  private readonly shared: Record<string, THREE.IUniform>;
  private readonly materials = new Map<string, THREE.ShaderMaterial>();
  private readonly owned = new Set<{dispose(): void}>();
  private readonly slots: Float32Array[] = [];
  private readonly slotOf = new Map<string, number>();
  private readonly tiles: Float32Array[] = [];
  private readonly tileOf = new Map<string, number>();
  /** The file's table of surface colours, by the key the archive's loader gives a piece, and those made up past it. */
  private readonly surfaces: Record<string, number[] | undefined>;
  private madeUp = 0;
  private readonly painted = new Map<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();

  constructor(private readonly gltf: GLTF, textures: Record<keyof typeof FILES | 'atlas', THREE.Texture>) {
    this.root.name = 'Shopify park'; this.root.scale.setScalar(PARK_SCALE);
    this.root.add(gltf.scene);
    this.surfaces = {...(gltf.scene.userData.bfcm_ids as Record<string, number[]> | undefined)};
    const materialDefs = (gltf.parser.json.materials ?? []) as {name?: string; extras?: Json}[];
    const defined = (index: number): Look | null => {
      const source = materialDefs[index]?.extras?.bfcm_json;
      try { return typeof source === 'string' ? JSON.parse(source) as Look : null; } catch { return null; }
    };
    // The level's own table first: its merged mesh names these slots by number.
    const uber = gltf.scene.children.find(child => child.userData.bfcm_uber);
    const listed = uber?.userData.bfcm_uber as {concrete?: number[]; tiles?: number[]; groups?: {double?: boolean}[]} | undefined;
    for (const index of listed?.concrete ?? []) {
      const look = defined(index) ?? {};
      this.slotOf.set(materialDefs[index]?.name ?? `#${index}`, this.slots.length); this.slots.push(slotRow(look));
    }
    for (const index of listed?.tiles ?? []) {
      const look = defined(index) ?? {};
      this.tileOf.set(materialDefs[index]?.name ?? `#${index}`, this.tiles.length); this.tiles.push(tileRow(look));
    }
    this.shared = {
      uTime: this.time, uParkInverse: this.inverse, uParkScale: {value: PARK_SCALE},
      uSlots: {value: null}, uTiles: {value: null},
      uConcrete: {value: textures.concrete}, uNoise: {value: textures.noise}, uStains: {value: textures.stains},
      uAtlas: {value: textures.atlas}, uLogos: {value: textures.logos}, uPlywood: {value: textures.plywood},
      uShade: {value: new THREE.Color('#9ba8d8')}, uStain: {value: new THREE.Color('#8a7a70')},
      uSunFallback: {value: new THREE.Vector3(-.4005, .4067, .8211)}, uInkFlags: {value: 0}, uShadowFade: {value: PARK_SHADOW_FADE},
    };
    for (const texture of Object.values(textures)) this.owned.add(texture);
    this.dress(uber, listed?.groups ?? []);
    // (after every piece that adds a look of its own to the table)
    this.shared.uSlots.value = table(this.slots, SLOT_TEXELS); this.shared.uTiles.value = table(this.tiles, TILE_TEXELS);
    this.owned.add(this.shared.uSlots.value as THREE.Texture); this.owned.add(this.shared.uTiles.value as THREE.Texture);
    // Nothing in the park moves but in its shaders: its pieces are placed once.
    this.root.updateMatrixWorld(true);
    gltf.scene.traverse(node => { node.matrixAutoUpdate = false; });
    this.inverse.value.copy(this.root.matrixWorld).invert();
  }

  private material(key: string, make: () => {defines?: Record<string, string>; uniforms?: Record<string, THREE.IUniform>; double?: boolean;
    decal?: boolean}): THREE.ShaderMaterial {
    let material = this.materials.get(key);
    if (material) return material;
    const options = make();
    material = new THREE.ShaderMaterial({
      name: `Shopify park ${key}`, vertexShader: PARK_VERTEX, fragmentShader: PARK_FRAGMENT, lights: true, fog: true,
      uniforms: {...THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]), ...this.shared, ...options.uniforms},
      defines: {...options.defines}, side: options.double ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (options.decal) {
      material.transparent = true; material.depthWrite = false;
      material.polygonOffset = true; material.polygonOffsetFactor = -1; material.polygonOffsetUnits = -4;
    }
    // (it writes a surface and line flags of its own beside its colour: shopifyToon.ts)
    material.userData.shopifyInk = true;
    this.materials.set(key, material);
    return material;
  }

  /** The surface colour the archive gives a piece that carries none in its vertices: its outline group's, else its
   * node's (or its part of a node's), from the file's table. */
  private surface(mesh: THREE.Mesh, from: THREE.Material | undefined, look: Look | null): number[] {
    const associations = this.gltf.parser.associations as Map<unknown, {nodes?: number; primitives?: number; materials?: number} | undefined>;
    const said = saidOf(holderOf(mesh)), own = associations.get(mesh), isNode = own?.nodes !== undefined;
    const node = isNode ? own!.nodes : mesh.parent ? associations.get(mesh.parent)?.nodes : undefined;
    let key = said?.outline ? `g:${said.outline}` : node == null ? `u:${mesh.uuid}`
      : said !== null || isNode || own?.primitives === undefined ? `n:${node}` : `n:${node}/p${own.primitives}`;
    if (look?.outline === 'separate') key += `/m${(from && associations.get(from)?.materials) ?? -1}`;
    return this.surfaces[key] ??= surfaceColour(170000 + this.madeUp++);
  }

  /** Gives a piece its surface colour in its vertices, as the park's merged meshes carry theirs. */
  private paint(mesh: THREE.Mesh, from: THREE.Material | undefined, look: Look | null): void {
    const geometry = mesh.geometry;
    if (geometry.getAttribute('color_1') && !this.painted.has(geometry)) return;
    const colour = this.surface(mesh, from, look), key = colour.join(), copies = this.painted.get(geometry) ?? new Map<string, THREE.BufferGeometry>();
    this.painted.set(geometry, copies);
    let wears = copies.get(key);
    if (!wears) {
      // One shape may stand in several places, each a surface of its own: the first wears its colour on the shape
      // itself, the others on a copy that shares everything else with it.
      wears = geometry;
      if (copies.size) {
        wears = new THREE.BufferGeometry();
        for (const [name, attribute] of Object.entries(geometry.attributes)) if (name !== 'color_1') wears.setAttribute(name, attribute);
        wears.setIndex(geometry.index); wears.groups = geometry.groups; wears.userData = geometry.userData;
        wears.boundingBox = geometry.boundingBox; wears.boundingSphere = geometry.boundingSphere;
      }
      const count = geometry.getAttribute('position').count, bytes = new Uint8Array(count * 4);
      for (let i = 0; i < count; i++) bytes.set([colour[0], colour[1], colour[2], 255], i * 4);
      wears.setAttribute('color_1', new THREE.BufferAttribute(bytes, 4, true));
      copies.set(key, wears);
    }
    mesh.geometry = wears;
  }

  /** A piece drawn with one look everywhere: a slot of the table, a flat colour, or a metal. */
  private uniform(code: number, tint: THREE.Color, emissive: THREE.Color, double: boolean, map: THREE.Texture | null): THREE.ShaderMaterial {
    const key = `one|${code}|${tint.getHexString()}|${emissive.getHexString()}|${+double}|${map?.uuid ?? ''}`;
    return this.material(key, () => ({double, defines: {PARK_UNIFORM: '', ...(map ? {PARK_MAP: ''} : {})},
      uniforms: {uColor: {value: tint}, uEmissive: {value: emissive}, uCode: {value: code}, ...(map ? {uMap: {value: map}} : {})}}));
  }

  private slot(name: string, look: Look): number {
    let slot = this.slotOf.get(name);
    if (slot === undefined) { this.slotOf.set(name, slot = this.slots.length); this.slots.push(slotRow(look)); }
    return slot;
  }

  private keep(mesh: THREE.Mesh, material: THREE.Material, shadows = true, from?: THREE.Material, look: Look | null = null): void {
    if (!material.transparent) this.paint(mesh, from, look);
    mesh.material = material;
    mesh.castShadow = shadows; mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    this.drawn++;
    const count = mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count;
    this.triangles += count / 3 * ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1);
  }

  private dress(uber: THREE.Object3D | undefined, groups: {double?: boolean}[]): void {
    const scene = this.gltf.scene, drop: THREE.Object3D[] = [], merged = new Set<THREE.Object3D>(), seas: THREE.Mesh[] = [];
    const whole: THREE.Mesh[] = [], casters: Caster[] = [], sheets: THREE.Mesh[] = [];
    const white = new THREE.Color(1, 1, 1), black = new THREE.Color(0, 0, 0);
    if (uber) meshesOf(uber).forEach((mesh, i) => {
      merged.add(mesh); whole.push(mesh);
      const double = groups[i]?.double === true;
      this.keep(mesh, this.material(`uber|${+double}`, () => ({double})));
    });
    for (const sway of scene.children.filter(child => child.userData.bfcm_sway)) for (const mesh of meshesOf(sway)) {
      merged.add(mesh);
      const geometry = mesh.geometry;
      // The loader hands an instanced palm's foot over as one per palm: mark it as stepping once a palm.
      const origin = geometry.getAttribute('_palm_origin') ?? geometry.getAttribute('_PALM_ORIGIN');
      if (!origin || !geometry.getAttribute('_palm_sway')) { drop.push(mesh); continue; }
      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const feet = new Float32Array(origin.count * 3);
        for (let i = 0; i < origin.count; i++) feet.set([origin.getX(i), origin.getY(i), origin.getZ(i)], i * 3);
        geometry.deleteAttribute('_PALM_ORIGIN');
        geometry.setAttribute('_palm_origin', new THREE.InstancedBufferAttribute(feet, 3));
      }
      // (a frond bends out of the box it stands in; and the archive's palms and plants cast no shadow)
      this.keep(mesh, this.material('sway', () => ({double: true, defines: {PARK_SWAY: ''}})), false);
      mesh.frustumCulled = false;
    }
    for (const decals of scene.children.filter(child => child.userData.bfcm_decals)) for (const mesh of meshesOf(decals)) {
      merged.add(mesh);
      const from = mesh.material as THREE.MeshStandardMaterial, mask = from.emissiveMap;
      if (!from.map || !mask || !mesh.geometry.getAttribute('_decal_mask')) { drop.push(mesh); continue; }
      // (the mask sheet holds coverage, not colour)
      mask.colorSpace = THREE.NoColorSpace; mask.needsUpdate = true;
      for (const sheet of [from.map, mask]) { sheet.anisotropy = 8; this.owned.add(sheet); }
      this.keep(mesh, this.material('decals', () => ({decal: true, defines: {PARK_DECAL: ''},
        uniforms: {uDecal: {value: from.map}, uDecalMask: {value: mask}}})), false);
      mesh.renderOrder = 2;
      sheets.push(mesh);
    }
    for (const glass of scene.children.filter(child => child.userData.bfcm_glass)) for (const mesh of meshesOf(glass)) {
      merged.add(mesh);
      const from = mesh.material as THREE.MeshStandardMaterial;
      if (from.map) this.owned.add(from.map);
      // A solar panel is its own picture; a building's glass is the sky it faces, here as polished metal's bands.
      this.keep(mesh, from.map
        ? this.uniform(KIND.flat * 1000, white, black, true, from.map)
        : this.uniform(KIND.metal * 1000, new THREE.Color('#71bfb4'), black, true, null), false);
    }
    scene.traverse(node => {
      const mesh = node as THREE.Mesh;
      if (merged.has(node) || node === scene) return;
      if ((node as THREE.Line).isLine || (node as THREE.Points).isPoints) { drop.push(node); return; }
      if (!mesh.isMesh) return;
      const geometry = mesh.geometry, flags = geometry.userData ?? {};
      const from = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
      if (flags.uberMerged || flags.decalMerged || flags.glassMerged || flags.uberJoined || !geometry.getAttribute('normal')
        || named(mesh, COLLISION_PIECE) || COLLISION_PIECE.test(from?.name ?? '') || named(mesh, GOAL_PIECE) || GOAL_PIECE.test(from?.name ?? '')) {
        // (a piece merged into the park's one mesh is not drawn again, but its shadow is still its own to cast)
        if (flags.uberMerged && saidOf(holderOf(mesh))?.cast !== false && !named(mesh, COLLISION_PIECE) && !named(mesh, GOAL_PIECE)) {
          const side = lookOf(from)?.side;
          casters.push({mesh, double: side ? side === 'double' : from?.side === THREE.DoubleSide});
        }
        drop.push(mesh); return;
      }
      const look = lookOf(from) ?? {}, double = look.side ? look.side === 'double' : from.side === THREE.DoubleSide;
      // (the exporter says which pieces cast no shadow)
      const casts = saidOf(holderOf(mesh))?.cast !== false;
      if (look.kind === 'water') { this.keep(mesh, this.water(look), false); seas.push(mesh); return; }
      if (geometry.getAttribute('_uber_color') && geometry.getAttribute('_uber_emissive')) {
        this.keep(mesh, this.material(`uber|${+double}`, () => ({double})), casts, from, look);
        return;
      }
      if (/^LED_screen/.test(from.name)) {
        const tint = colour(look.kind === 'plain' ? look.color : look.settings?.baseColor, '#1d1f22');
        this.keep(mesh, this.material(`screen|${tint.getHexString()}`, () => ({defines: {PARK_UNIFORM: '', PARK_SCREEN: ''},
          uniforms: {uColor: {value: white}, uEmissive: {value: black}, uCode: {value: KIND.flat * 1000},
            uScreenA: {value: tint}, uScreenB: {value: new THREE.Color('#5433eb')}}})), false, from, look);
        return;
      }
      switch (look.kind) {
        case 'floor': case 'concrete': case 'painted': case 'chevron': case 'image': case 'servers':
          this.keep(mesh, this.uniform(KIND.concrete * 1000 + this.slot(from.name, look), white, black, double, null), casts, from, look);
          return;
        case 'tiles': {
          let slot = this.tileOf.get(from.name);
          if (slot === undefined) { this.tileOf.set(from.name, slot = this.tiles.length); this.tiles.push(tileRow(look)); }
          this.keep(mesh, this.uniform(KIND.tiles * 1000 + slot, white, black, double, null), casts, from, look);
          return;
        }
        case 'decal': drop.push(mesh); return;
        case 'plain':
          this.keep(mesh, this.uniform(KIND.flat * 1000, colour(look.color, '#ffffff'),
            colour(look.emissive, '#000000').multiplyScalar(number(look.emissiveIntensity, 1)), double, from.map ?? null), casts, from, look);
          if (from.map) this.owned.add(from.map);
          return;
        default:
          // A piece the archive gives its own shader (a shoreline's wash, a pennant): its plain colour stands in.
          if (/shoreline/i.test(from.name)) { drop.push(mesh); return; }
          this.keep(mesh, this.uniform(KIND.flat * 1000, from.color?.clone() ?? white, black, double, from.map ?? null), casts, from, look);
          if (from.map) this.owned.add(from.map);
      }
    });
    // A piece that goes may carry pieces that stay (a pole merged into the park's one mesh, its banners not):
    // they are handed to whatever carried it, where they stand.
    scene.updateMatrixWorld(true);
    if (this.cast(casters)) for (const mesh of whole) mesh.castShadow = false;
    this.hint(sheets, touchControlsRequested());
    for (const node of drop) {
      const parent = node.parent;
      if (parent) for (const child of [...node.children]) parent.attach(child);
      node.removeFromParent();
      (node as THREE.Mesh).geometry?.dispose();
    }
    for (const sea of seas) this.open(sea);
    // What is left of the file's own materials is no longer worn by anything.
    scene.traverse(node => { const mesh = node as THREE.Mesh; if (mesh.isMesh) this.owned.add(mesh.geometry); });
  }

  /** The archive never draws its whole park into a shadow map: only the pieces its author modelled that reach into
   * the light's box, as bare shapes. Here they are one batch for each way a piece faces, from which the renderer
   * leaves out every piece outside the box by itself, and nothing but a shadow map is ever drawn from them. */
  private cast(pieces: Caster[]): boolean {
    const scene = this.gltf.scene, toScene = new THREE.Matrix4().copy(scene.matrixWorld).invert();
    const place = new THREE.Matrix4(), point = new THREE.Vector3();
    let made = false;
    for (const double of [false, true]) {
      const list = pieces.filter(piece => piece.double === double);
      if (!list.length) continue;
      let vertices = 0, indices = 0;
      for (const {mesh} of list) {
        const count = mesh.geometry.getAttribute('position').count;
        vertices += count; indices += mesh.geometry.index?.count ?? count;
      }
      // (it writes nothing into a picture, should a renderer without shopifyToon.ts's hook ever draw it there)
      const material = new THREE.MeshBasicMaterial({name: 'Shopify park shadow casters', side: double ? THREE.DoubleSide : THREE.FrontSide,
        colorWrite: false, depthWrite: false, depthTest: false});
      const batch = new THREE.BatchedMesh(list.length, vertices, indices, material);
      batch.name = `Shopify park shadow casters (${double ? 'two-sided' : 'one-sided'})`;
      for (const {mesh} of list) {
        const from = mesh.geometry.getAttribute('position'), count = from.count, positions = new Float32Array(count * 3);
        place.multiplyMatrices(toScene, mesh.matrixWorld);
        for (let i = 0; i < count; i++) point.fromBufferAttribute(from, i).applyMatrix4(place).toArray(positions, i * 3);
        const order = mesh.geometry.index ? Uint32Array.from(mesh.geometry.index.array) : Uint32Array.from({length: count}, (_, i) => i);
        // (a mirrored piece's faces turn over as it is placed: they are turned back)
        if (place.determinant() < 0) for (let i = 0; i + 2 < order.length; i += 3) { const a = order[i]; order[i] = order[i + 2]; order[i + 2] = a; }
        const piece = new THREE.BufferGeometry();
        piece.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        piece.setIndex(new THREE.BufferAttribute(order, 1));
        batch.addInstance(batch.addGeometry(piece));
      }
      batch.perObjectFrustumCulled = true; batch.sortObjects = false; batch.frustumCulled = false;
      batch.castShadow = true; batch.receiveShadow = false;
      batch.userData.shopifyShadowOnly = true;
      // Its pieces are told apart for the light alone (a renderer names no scene when it draws a shadow map).
      const list_ = batch.onBeforeRender;
      batch.onBeforeRender = (renderer, drawn, camera, geometry, wears, group) => {
        if (drawn === null) list_.call(batch, renderer, drawn, camera, geometry, wears, group);
      };
      scene.add(batch);
      this.owned.add(batch); this.owned.add(material);
      this.casters += list.length;
      made = true;
    }
    return made;
  }

  /** The archive shows a player the hints of their own device only. The other set's pieces are found in the merged
   * decals by where they were modelled, and each of their faces is closed up to nothing, as the archive closes it. */
  private hint(sheets: THREE.Mesh[], touch: boolean): number {
    const scene = this.gltf.scene, toScene = new THREE.Matrix4().copy(scene.matrixWorld).invert();
    const place = new THREE.Matrix4(), point = new THREE.Vector3(), cells = new Map<string, number[]>();
    const cell = (value: number) => Math.floor(value / HINT_CELL);
    scene.traverse(node => {
      const said = HINT_PIECE.exec(String(node.userData.name ?? node.name));
      if (!said || TOUCH_HINTS.has(said[1].toLowerCase()) === touch) return;
      for (const mesh of meshesOf(node)) {
        const positions = mesh.geometry.getAttribute('position');
        if (!positions) continue;
        place.multiplyMatrices(toScene, mesh.matrixWorld);
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i).applyMatrix4(place);
          const key = `${cell(point.x)},${cell(point.y)},${cell(point.z)}`, held = cells.get(key);
          if (held) held.push(point.x, point.y, point.z); else cells.set(key, [point.x, point.y, point.z]);
        }
      }
    });
    if (!cells.size) return 0;
    const hidden = (x: number, y: number, z: number): boolean => {
      const cx = cell(x), cy = cell(y), cz = cell(z);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const held = cells.get(`${cx + dx},${cy + dy},${cz + dz}`);
        if (held) for (let i = 0; i < held.length; i += 3)
          if (Math.abs(held[i] - x) < HINT_NEAR && Math.abs(held[i + 1] - y) < HINT_NEAR && Math.abs(held[i + 2] - z) < HINT_NEAR) return true;
      }
      return false;
    };
    let closed = 0;
    for (const mesh of sheets) {
      const positions = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
      if (!positions || !index) continue;
      place.multiplyMatrices(toScene, mesh.matrixWorld);
      const marked = new Uint8Array(positions.count), order = index.array as Uint16Array | Uint32Array;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(place);
        marked[i] = +hidden(point.x, point.y, point.z);
      }
      let changed = false;
      for (let i = 0; i + 2 < order.length; i += 3) {
        const first = order[i];
        if (!marked[first] || !marked[order[i + 1]] || !marked[order[i + 2]]) continue;
        order[i + 1] = order[i + 2] = first;
        closed++; changed = true;
      }
      if (changed) index.needsUpdate = true;
    }
    return closed;
  }

  private water(look: Look): THREE.ShaderMaterial {
    let material = this.materials.get('water');
    if (material) return material;
    const s = look.settings ?? {};
    material = new THREE.ShaderMaterial({
      name: 'Shopify park water', vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT,
      uniforms: {uTime: this.time, uParkInverse: this.inverse, uNoise: this.shared.uNoise,
        uShallow: {value: colour(s.shallow, '#45cdd0')}, uDeep: {value: colour(s.deep, '#1c8cc2')}, uFoam: {value: colour(s.foam, '#eefcfb')},
        uShore: {value: new THREE.Vector4(number(s.shoreZ, -72), number(s.depthNear, 4), number(s.depthFar, 160), 0)},
        uHorizon: this.horizon, uReach: this.reach},
    });
    material.userData.shopifyInk = true;
    this.materials.set('water', material);
    return material;
  }

  /** The archive's sea stops where its painted horizon starts. Here it runs on under the level's own sky, as far as is drawn. */
  private open(sea: THREE.Mesh): void {
    const scene = this.gltf.scene;
    const box = new THREE.Box3().setFromBufferAttribute(sea.geometry.getAttribute('position') as THREE.BufferAttribute)
      .applyMatrix4(new THREE.Matrix4().copy(scene.matrixWorld).invert().multiply(sea.matrixWorld));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(SEA_SPAN, SEA_SPAN).rotateX(-Math.PI / 2), sea.material);
    sheet.name = 'Shopify park open sea';
    // (a hair under the sea it carries on from, which is painted the same wherever the two lie together)
    sheet.position.set((box.min.x + box.max.x) / 2, box.max.y - .02, (box.min.z + box.max.z) / 2);
    sheet.receiveShadow = false; sheet.castShadow = false;
    scene.add(sheet);
    this.drawn++; this.triangles += 2;
    // The sea goes to the colour the level's own sky has at the horizon, by the distance the archive's does,
    // and has got there where the level stops drawing.
    sea.onBeforeRender = sheet.onBeforeRender = (renderer, drawnScene, camera) => {
      const haze = (drawnScene.fog as THREE.Fog | null)?.color ?? drawnScene.background;
      if ((haze as THREE.Color | null)?.isColor) (haze as THREE.Color).getRGB(this.horizon.value,
        renderer.getRenderTarget() === null ? renderer.outputColorSpace : THREE.ColorManagement.workingColorSpace);
      this.reach.value = Math.min(SEA_FADE, ((camera as THREE.PerspectiveCamera).far ?? Infinity) / PARK_SCALE);
    };
  }

  update(dt: number): void {
    this.time.value += dt;
    this.inverse.value.copy(this.root.matrixWorld).invert();
  }

  dispose(): void {
    for (const material of this.materials.values()) material.dispose();
    for (const item of this.owned) item.dispose();
    this.materials.clear(); this.owned.clear();
  }
}

export async function loadShopifyParkVisual(name: string): Promise<ShopifyParkVisual> {
  const file = MODELS[name], compressed = warehouseTextureLoader();
  if (!file) throw new Error(`no Shopify park is called "${name}"`);
  if (!compressed) throw new Error('the compressed texture loader is not ready');
  const base = import.meta.env.BASE_URL + ASSETS;
  const plain = new THREE.TextureLoader();
  const [gltf, concrete, noise, stains, plywood, logos] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(compressed).loadAsync(base + file),
    compressed.loadAsync(base + FILES.concrete), plain.loadAsync(base + FILES.noise), compressed.loadAsync(base + FILES.stains),
    compressed.loadAsync(base + FILES.plywood), compressed.loadAsync(base + FILES.logos),
  ]);
  // The sheet of pictures some looks show a part of is in the file, though none of its materials names it.
  const sheet = (gltf.scene.userData.bfcm as {atlas?: number} | undefined)?.atlas;
  const atlas = typeof sheet === 'number'
    ? await gltf.parser.loadImageSource(sheet, compressed).catch(() => null) : null;
  return new Park(gltf, {
    concrete: tiling(concrete), noise: tiling(noise), stains: tiling(stains), plywood: tiling(plywood),
    logos: tiling(logos, true), atlas: tiling(atlas ?? new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), true),
  });
}
