import * as THREE from 'three';
import { PARK_SHADOW_FADE, PARK_VERTEX } from '../../shopifyParkShaders';
import { PARK_SCALE } from '../../shopifySkate/riderScale';
import { seeded, toonSheets } from '../../toonSheets';
import { TOON_FRAGMENT, TOON_PATTERNS, type ToonPattern } from './patterns';

// PAINTS OF OUR OWN ON THE TOON PARKS' SURFACE SHADER.
//
// The shader (shopifyParkShaders.ts) reads what a surface looks like from a table, by a number each corner carries, and
// writes the surface's id beside its colour, from which shopifyToon.ts finds the ink lines. This makes such a table from
// looks written here by name, and gives geometry the corners' numbers. It reads sheets of its own (toonSheets.ts).
// The look's metre is PARK_SCALE of the level's, as in the archive: sizes in a look are in the LOOK's metres.

type Pair = readonly [number, number];
export interface ToonLook {
  /** Concrete, or a painted board, in this colour. */
  colour?: string;
  /** Its joints: a slab's size, how wide the line is (.018), how much darker (.42), how far slabs differ in tone (.035). */
  slab?: Pair; line?: number; dark?: number; tint?: number;
  /** Without the grain of concrete; without stains. */
  grain?: false; stains?: false;
  /** Laid out by the surface's own uv, not over the map and up the walls. */
  uv?: true;
  /** A halftone of dots: how much of the colour a dot keeps, and how far apart they are (.07). */
  dotShade?: number; dots?: number;
  /** One of our own patterns (toonPatterns.ts): its figure `a` on its ground `b`, its accent `c` (`a` unless it says), its
   * cells this wide.
   * `flow`: so many metres a second it runs up the surface, or down it (below 0). `glow`: how much light of its own it has. */
  pattern?: { kind: ToonPattern; a: string; b: string; c?: string; cell: number; flow?: number; glow?: number };
  wood?: 'planks' | 'plywood';
  /** One flat colour (with `glow`: light of its own, linear, above 1 to bloom). */
  flat?: string; glow?: string; power?: number;
  /** Cut rock: every face of it takes the light by itself. */
  facets?: true;
  /** Polished metal. */
  metal?: string;
  /** Ribbed steel sheets, screwed on. */
  steel?: string;
}
export type SurfaceId = readonly [number, number, number];
interface Paint { code: number; tint: THREE.Color; glow: THREE.Color | null; facets: boolean }

/** What the shader's concrete comes to on average: a look's colour is given over it. */
const MEAN = [.701, .546, .402] as const, SLOT = 32, TILE = 8;
/** ... and what its deck of boards does. */
const PLANK = [.273, .127, .0525] as const;
const linear = (c: string): THREE.Color => new THREE.Color(c);

/** The nth surface id: every byte triple once, never the three that mean something else to the ink (the clear colour,
 * "no line here" and "a line only at a step in depth"). */
export function surfaceId(n: number): SurfaceId {
  let v = Math.imul(n + 1, 0x9E3779B1) >>> 8;
  if (v === 0 || v === 0x00FF00 || v === 0x0000FF) v = 0x654321;
  return [v >>> 16, v >>> 8 & 255, v & 255];
}

function slotRow(look: ToonLook): Float32Array {
  const row = new Float32Array(SLOT), base = look.colour ? linear(look.colour).toArray() : [1, 1, 1], slab = look.slab ?? [3.2, 3.2], own = look.wood === 'planks' && look.colour ? PLANK : MEAN;
  // 0: the colour over the material's own; laid over the map (0) or by the uv (2)
  row.set([base[0] / own[0], base[1] / own[1], base[2] / own[2], look.uv ? 2 : 0], 0);
  // 1: slab; picture (6 boards, 8 plywood); joints 1 + grain 2 + stains 4
  row.set([slab[0], slab[1], look.wood === 'planks' ? 6 : look.wood === 'plywood' ? 8 : 0, (look.slab ? 1 : 0) + (look.grain === false ? 0 : 2) + (look.stains === false ? 0 : 4)], 4);
  // 2: a picture's place in the atlas (we have none): how a pattern runs and glows; 3: a picture's size, the dots' spacing and shade
  row.set([look.pattern?.flow ?? 0, look.pattern?.glow ?? 0, 1, 1], 8);
  row.set(look.wood === 'planks' ? [5.04, 9.2] : look.wood === 'plywood' ? [2.44, -1.22] : [1, 1], 12);
  row.set([look.dots ?? .07, look.dotShade ?? 1], 14);
  // 4: joint width and darkness, slabs' tone, what is painted over it; 5 to 7: that paint
  row.set([look.line ?? .018, look.dark ?? .42, look.tint ?? .035, look.pattern ? 10 + TOON_PATTERNS.indexOf(look.pattern.kind) : 0], 16);
  if (look.pattern) {
    const { a, b, c = a, cell } = look.pattern, A = linear(a), B = linear(b), C = linear(c);
    row.set([A.r, A.g, A.b, 1, B.r, B.g, B.b, cell, C.r, C.g, C.b, 0], 20);
  }
  return row;
}
function table(rows: readonly Float32Array[], floats: number): THREE.DataTexture {
  const count = Math.max(1, rows.length), data = new Float32Array(count * floats);
  rows.forEach((row, i) => data.set(row, i * floats));
  const texture = new THREE.DataTexture(data, floats / 4, count, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter; texture.needsUpdate = true;
  return texture;
}

export interface MaterialOptions {
  defines?: Record<string, string>; uniforms?: Record<string, THREE.IUniform>;
  vertexShader?: string; fragmentShader?: string;
  /** Seen from both sides. */
  double?: boolean;
  /** Laid on another surface: blended, with no line of its own. */
  decal?: boolean;
}

/** Spots on the ground (red and green; nothing almost everywhere): red small ones, 51 to a tile of 5.6 m and 2 to 12 cm
 * across; green large ones, 16 to a tile of 18.9 m and up to 46 cm. Each a lopsided soft ellipse of its own strength. */
function stains(size = 1024): THREE.DataTexture {
  const rand = seeded(37), data = new Uint8Array(size * size * 2);
  for (const [channel, count, metres, least, most] of [[0, 51, 5.6, .02, .125], [1, 16, 18.9, .04, .46]]) for (let k = 0; k < count; k++) {
    const r = (least + (most - least) * rand() ** 1.6) / 2 / metres * size, squash = .55 + rand() * .45, turn = rand() * Math.PI, cx = rand() * size, cy = rand() * size, strength = .25 + rand() * .42;
    const lobes = [rand() * 6.28, rand() * 6.28, rand() * 6.28], c = Math.cos(turn), s = Math.sin(turn), reach = Math.ceil(r * 1.6 + 2);
    for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
      const u = (x * c + y * s) / r, v = (y * c - x * s) / (r * squash), a = Math.atan2(v, u);
      const edge = 1 + .16 * Math.sin(a * 2 + lobes[0]) + .1 * Math.sin(a * 3 + lobes[1]) + .06 * Math.sin(a * 5 + lobes[2]);
      const cover = Math.min(1, Math.max(0, (edge - Math.hypot(u, v)) * r / 1.6 + .5));
      if (cover > 0) { const at = (((cy + y | 0) + size) % size * size + ((cx + x | 0) + size) % size) * 2 + channel; data[at] = Math.max(data[at], Math.round(cover * strength * 255)); }
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGFormat); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 8; texture.generateMipmaps = true; texture.colorSpace = THREE.NoColorSpace; texture.unpackAlignment = 1; texture.needsUpdate = true;
  return texture;
}

export class ToonPaints {
  /** Seconds: moves everything that moves. */
  readonly time: THREE.IUniform<number> = { value: 0 };
  /** The uniforms every material here shares. */
  readonly shared: Record<string, THREE.IUniform>;
  readonly noise: THREE.DataTexture;
  private readonly paints = new Map<string, Paint>();
  private readonly materials = new Map<string, THREE.ShaderMaterial>();
  private readonly owned = new Set<{ dispose(): void }>();
  private surfaces = 0;

  constructor(looks: Readonly<Record<string, ToonLook>>, sun: THREE.Vector3) {
    const slots: Float32Array[] = [], tiles: Float32Array[] = [], white = new THREE.Color(1, 1, 1);
    for (const [name, look] of Object.entries(looks)) {
      let code = 1000, tint = white;
      if (look.metal !== undefined) { code = 4000; tint = linear(look.metal); }
      else if (look.flat !== undefined) tint = linear(look.flat);
      else if (look.steel !== undefined) {
        const c = linear(look.steel); code = 3000 + tiles.length;
        tiles.push(Float32Array.from([c.r, c.g, c.b, 3, look.uv ? 1 : 0, 1, 0, 0]));
      } else { code = slots.length; slots.push(slotRow(look)); }
      this.paints.set(name, { code, tint, glow: look.glow ? linear(look.glow).multiplyScalar(look.power ?? 1) : null, facets: look.facets === true });
    }
    const sheets = toonSheets(), one = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); one.needsUpdate = true;
    const slotTable = table(slots, SLOT), tileTable = table(tiles, TILE);
    this.noise = sheets.noise;
    const spots = stains();
    for (const t of [...Object.values(sheets), spots, one, slotTable, tileTable]) this.own(t);
    this.shared = {
      uTime: this.time, uParkScale: { value: PARK_SCALE }, uParkInverse: { value: new THREE.Matrix4().makeScale(1 / PARK_SCALE, 1 / PARK_SCALE, 1 / PARK_SCALE) },
      uSlots: { value: slotTable }, uTiles: { value: tileTable }, uConcrete: { value: sheets.concrete }, uNoise: { value: sheets.noise }, uStains: { value: spots },
      uPlywood: { value: sheets.plywood }, uAtlas: { value: one }, uLogos: { value: one },
      uShade: { value: linear('#9ba8d8') }, uStain: { value: linear('#8a7a70') }, uSunFallback: { value: sun.clone().normalize() },
      uInkFlags: { value: 0 }, uShadowFade: { value: PARK_SHADOW_FADE },
    };
  }

  own<T extends { dispose(): void }>(thing: T): T { this.owned.add(thing); return thing; }
  /** A surface id nothing else here has. */
  nextId(): SurfaceId { return surfaceId(this.surfaces++); }
  has(name: string): boolean { return this.paints.has(name) || /^#[0-9a-f]{6}$/i.test(name); }
  /** What a corner in this paint carries. A name the look has not is shown in a colour nobody would choose. */
  paint(name: string): Paint {
    let paint = this.paints.get(name);
    if (!paint) this.paints.set(name, paint = { code: 1000, tint: linear(this.has(name) ? name : '#ff00ff'), glow: null, facets: false });
    return paint;
  }

  /** One of the park shader's materials with our sheets and table. `key` names it: asked for again, it is the same one. */
  material(key: string, options: MaterialOptions = {}): THREE.ShaderMaterial {
    let material = this.materials.get(key);
    if (material) return material;
    material = new THREE.ShaderMaterial({
      name: `Toon paint ${key}`, vertexShader: options.vertexShader ?? PARK_VERTEX, fragmentShader: options.fragmentShader ?? TOON_FRAGMENT, lights: true, fog: true,
      defines: { ...options.defines }, side: options.double ? THREE.DoubleSide : THREE.FrontSide,
      uniforms: { ...THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]), ...this.shared, ...options.uniforms },
    });
    if (options.decal) { material.transparent = true; material.depthWrite = false; material.polygonOffset = true; material.polygonOffsetFactor = -1; material.polygonOffsetUnits = -4; }
    material.userData.shopifyInk = true; // (it writes a surface and line flags beside its colour: shopifyToon.ts)
    this.materials.set(key, material);
    return material;
  }

  dispose(): void { for (const m of this.materials.values()) m.dispose(); for (const o of this.owned) o.dispose(); this.materials.clear(); this.owned.clear(); }
}

/** A mesh of the picture alone, its shadows as asked for whatever pass sets shadows later (main.ts `applyShadowFlags`). */
export function picture(geometry: THREE.BufferGeometry, material: THREE.Material, name: string, casts: boolean): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name; mesh.castShadow = casts; mesh.receiveShadow = true;
  mesh.userData.visualOnly = true; mesh.userData.castShadow = casts;
  return mesh;
}

/** A piece of a painted surface, in the level's metres: `at` its place, its uv metres along and up it. */
export interface ToonPart { at?: readonly number[]; vertices: ArrayLike<number>; normals?: ArrayLike<number>; uvs?: ArrayLike<number>; indices: ArrayLike<number> }

/** A part with a corner of its own for each corner of each face. */
function faceted(part: ToonPart): ToonPart {
  const { vertices: v, uvs, indices } = part, corners: number[] = [], flat: number[] = [];
  for (let i = 0; i < indices.length; i++) { const k = indices[i]; corners.push(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]); flat.push(uvs?.[k * 2] ?? 0, uvs?.[k * 2 + 1] ?? 0); }
  return { ...part, vertices: corners, uvs: flat, indices: Array.from({ length: corners.length / 3 }, (_, i) => i), normals: undefined };
}

/** Painted pieces drawn as one mesh: each keeps its paint and its line. */
export class ToonBatch {
  private readonly position: number[] = []; private readonly normal: number[] = []; private readonly uv: number[] = [];
  private readonly tint: number[] = []; private readonly code: number[] = []; private readonly ink: number[] = []; private readonly index: number[] = [];
  constructor(private readonly paints: ToonPaints) {}
  get triangles(): number { return this.index.length / 3; }

  add(part: ToonPart, look: string, id: SurfaceId): void {
    const { code, tint, glow, facets } = this.paints.paint(look), { at = [0, 0, 0], vertices: v, uvs, indices } = facets ? faceted(part) : part, first = this.position.length / 3, count = v.length / 3;
    let normals = part.normals;
    if (!normals || normals.length !== v.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from(v), 3)); g.setIndex(Array.from(indices)); g.computeVertexNormals();
      normals = g.getAttribute('normal').array;
    }
    for (let i = 0; i < count; i++) {
      this.position.push(v[i * 3] + at[0], v[i * 3 + 1] + at[1], v[i * 3 + 2] + at[2]);
      this.normal.push(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
      this.uv.push((uvs?.[i * 2] ?? 0) / PARK_SCALE, (uvs?.[i * 2 + 1] ?? 0) / PARK_SCALE);
      const tone = facets ? 1 + (Math.imul(first / 3 + (i / 3 | 0), 0x9E3779B1) >>> 24) / 255 * .26 - .13 : 1; // (no two faces of a rock are quite alike)
      this.tint.push(tint.r * tone, tint.g * tone, tint.b * tone);
      // (its first three are light of its own; in a concrete look, the size of a sheet of plywood: 0 = the usual)
      this.code.push(glow?.r ?? 0, glow?.g ?? 0, glow?.b ?? 0, code);
      this.ink.push(id[0], id[1], id[2], 255);
    }
    for (let i = 0; i < indices.length; i++) this.index.push(first + indices[i]);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), set = (name: string, list: number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    set('position', this.position, 3); set('normal', this.normal, 3); set('uv', this.uv, 2); set('_uber_color', this.tint, 3); set('_uber_emissive', this.code, 4);
    g.setAttribute('color_1', new THREE.BufferAttribute(Uint8Array.from(this.ink), 4, true)); g.setIndex(this.index);
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
  mesh(name: string, casts: boolean, double = false): THREE.Mesh | null {
    return this.index.length ? picture(this.paints.own(this.geometry()), this.paints.material(double ? 'surface, both sides' : 'surface', { double }), name, casts) : null;
  }
}
