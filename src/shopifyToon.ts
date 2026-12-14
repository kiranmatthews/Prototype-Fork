import * as THREE from 'three';
import {pinTorsoBones, smoothToonGeometry, toonTorso} from './character/shopifyToonGeometry';
import type {SceneRenderCallback} from './frozenScenePass';
import {UNITY_SMAA_SOURCES, loadUnitySmaaLookup} from './unitySmaa';
import {PARK_SCALE} from './shopifySkate/riderScale';
import {
  BLOOM_DOWN_FRAGMENT, BLOOM_FIRST_FRAGMENT, BLOOM_UP_FRAGMENT, INK_FRAGMENT, LINEAR_TAIL, SCREEN_VERTEX,
  TILE_DILATE_FRAGMENT, TILE_SUMMARY_FRAGMENT, TOON_LIGHT, TOON_PARS,
} from './shopifyToonShaders';

// The archived Shopify skate build's way of drawing a frame, for a park of its
// own in the main game.
//
// The main game draws its world straight to a multisampled screen. That build
// does not: it draws the world once, with no multisampling, into three images
// side by side (colour, a flat colour per surface, a few line flags) and a
// depth image; finds the ink lines between surfaces from those, skipping every
// four-by-four tile that holds one surface only; blooms what is bright from a
// quarter-size copy; and anti-aliases the finished picture in three cheap
// screen passes. This runs the same frame on the main game's renderer while a
// Shopify park is the level, and stands down everywhere else.
//
// What is drawn into the three images is decided per material as it draws: a
// park's own materials (shopifyParkShaders.ts) write all three; a lit material
// of the main game's (the rider, his board) is given the archive's two-tone
// light and a surface colour of its own for as long as the park is the level;
// anything else (the sky, sparks, sprites) writes colour only.
//
// The rider's own materials are never changed for it. The game draws his small
// rigid pieces as one mesh for as long as the material they share is exactly
// as it was made (character/rigidMeshBatch.ts), and one changed here would
// break them up again: each of his pieces is drawn in a copy of its material
// that follows the original, and only the copies carry the archive's light.
// Nor is a material the game shares between pieces, which the HUD may draw in
// its own light in the same frame: a pickup in the park wears such a copy too.

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];
interface Binding {
  compile: THREE.Material['onBeforeCompile'];
  key: THREE.Material['customProgramCacheKey'];
  wrappedCompile: THREE.Material['onBeforeCompile'];
  wrappedKey: THREE.Material['customProgramCacheKey'];
  index: THREE.IUniform<number>;
  flags: THREE.IUniform<number>;
  shadowed: THREE.IUniform<number>;
  live: boolean;
  dispose: () => void;
}
/** A copy of a material of the rider's (or of one the game shares), the state of the original it was last made from, and
 * the frame it last followed it in. */
interface StandIn { copy: THREE.Material; version: number; frame: number; dispose: () => void }
interface ProgramProperties {
  __version?: number;
  currentProgram?: {program: WebGLProgram; getUniforms(): {setValue(gl: WebGL2RenderingContext, name: string, value: unknown): void}};
}

/** The archive's line: its widths are given for a picture this many pixels tall, and are thinner on a smaller one. */
const INK = {tall: 1800, width: 1.7, floor: .75, wobble: 2.1, spread: 1.57, fadeFrom: 60, fadeTo: 250} as const;
/** A character's line neither wobbles (2) nor keeps its full width (4). */
const CHARACTER_LINE = 6;
const MARK = '|shopify-toon-v1';
const TILE = 4;
/** How many halvings the bloom takes below a quarter of the picture. */
const BLOOM_LEVELS = {desktop: 7, touch: 3} as const;
/** The archive never draws more pixels than a 4K screen holds, nor more than this many to a point of a touch screen:
 * past either it draws its picture smaller and lets it be spread over the screen. */
const PIXEL_BUDGET = 3840 * 2160, TOUCH_PIXEL_RATIO = 1.75;

/** What a copy of a material keeps for itself. */
const OWN_FIELDS: ReadonlySet<string> = new Set(['uuid', 'name', 'type', 'version', 'userData', 'defines', 'onBeforeCompile', 'customProgramCacheKey']);
/** Has a copy take every plain value, colour and picture its original now holds: a game changes those on a live
 * material without saying so. (What a material must be remade for, it says, and the copy is made again.) */
function follow(copy: THREE.Material, original: THREE.Material): void {
  const to = copy as unknown as Record<string, unknown>, from = original as unknown as Record<string, unknown>;
  for (const key of Object.keys(from)) {
    const value = from[key], held = to[key];
    if (value === held || OWN_FIELDS.has(key)) continue;
    if (value === null || typeof value !== 'object') { if (typeof value !== 'function') to[key] = value; continue; }
    if ((value as THREE.Texture).isTexture) to[key] = value;
    else if ((value as THREE.Color).isColor && (held as THREE.Color | null)?.isColor) (held as THREE.Color).copy(value as THREE.Color);
    else if ((value as THREE.Vector2).isVector2 && (held as THREE.Vector2 | null)?.isVector2) (held as THREE.Vector2).copy(value as THREE.Vector2);
  }
}

const lit = (material: THREE.Material): boolean => {
  const m = material as THREE.MeshLambertMaterial & THREE.MeshPhongMaterial & THREE.MeshStandardMaterial & THREE.MeshToonMaterial;
  return !!(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial || m.isMeshToonMaterial);
};

/** The archive's light and line outputs, written into a lit material's own shader. */
function applyToon(shader: Shader, binding: Binding, boneColor: THREE.IUniform<THREE.Color>): void {
  if (shader.fragmentShader.includes('shopifyInkId') || !shader.fragmentShader.includes('#include <opaque_fragment>')) return;
  const main = /void\s+main\s*\(\s*\)\s*\{/;
  if (!main.test(shader.vertexShader) || !main.test(shader.fragmentShader)) return;
  shader.uniforms.shopifyInkIndex = binding.index;
  shader.uniforms.shopifyInkFlags = binding.flags;
  shader.uniforms.shopifyShadowed = binding.shadowed;
  // The rider's small rigid parts are drawn as one mesh (character/rigidMeshBatch.ts): each keeps a surface of its own.
  let part = shader.vertexShader.includes('attribute float rigidPart') ? 'rigidPart' : '0.';
  if (shader.defines?.SHOPIFY_STRETCH) {
    // Before rigidMeshBatch applies the part's animated normal matrix.
    shader.vertexShader = 'attribute vec3 shopifyNormalDelta;\n' + shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\nobjectNormal += shopifyNormalDelta * rigidState[int(rigidPart)].x;',
    );
  }
  if (shader.defines?.SHOPIFY_TORSO) {
    shader.uniforms.shopifyBoneColor = boneColor;
    shader.vertexShader = 'attribute float shopifyBonePart;\n' + shader.vertexShader;
    part = 'shopifyBonePart';
  }
  shader.vertexShader = shader.vertexShader.replace(main, found => `flat varying float vShopifyPart;\n${found}\n  vShopifyPart = ${part};`);
  shader.fragmentShader = shader.fragmentShader.replace(main, found => `${TOON_PARS}\n${found}`)
    .replace('#include <opaque_fragment>', `${TOON_LIGHT}\n#include <opaque_fragment>`);
}

function screenMaterial(name: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>,
  vertexShader = SCREEN_VERTEX, defines: Record<string, string> = {}): THREE.RawShaderMaterial {
  return new THREE.RawShaderMaterial({name, glslVersion: THREE.GLSL3, uniforms, vertexShader, fragmentShader, defines,
    blending: THREE.NoBlending, depthTest: false, depthWrite: false, toneMapped: false});
}

function image(name: string, type: THREE.TextureDataType, filter: THREE.MagnificationTextureFilter): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(1, 1, {type, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, stencilBuffer: false});
  target.texture.name = name; target.texture.generateMipmaps = false; target.texture.colorSpace = THREE.NoColorSpace;
  return target;
}

export class ShopifyToonPipeline {
  /** Whether this device can hold the colour image the frame is built in. */
  readonly supported: boolean;
  /** The most pixels the world is drawn into: a larger screen is filled from a picture of this many. */
  pixelBudget = PIXEL_BUDGET;
  private readonly tiled: boolean;
  private readonly world: THREE.WebGLRenderTarget;
  private readonly tiles: THREE.WebGLRenderTarget[] = [];
  private readonly bloomDown: THREE.WebGLRenderTarget[] = [];
  private readonly bloomUp: THREE.WebGLRenderTarget[] = [];
  /** The inked picture, eight bits a colour and already as a screen takes it: the archive anti-aliases that. */
  private readonly inked = image('Shopify toon · inked', THREE.UnsignedByteType, THREE.LinearFilter);
  private readonly edges = image('Shopify toon · edges', THREE.UnsignedByteType, THREE.LinearFilter);
  private readonly weights = image('Shopify toon · blend weights', THREE.UnsignedByteType, THREE.LinearFilter);
  private readonly lookups: THREE.Texture[] = [];
  private readonly materials: Record<'summary' | 'dilate' | 'ink' | 'bloomFirst' | 'bloomDown' | 'bloomUp' | 'edge' | 'weight' | 'blend' | 'blendLinear',
    THREE.RawShaderMaterial>;
  private readonly triangle: THREE.Mesh;
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly full = new THREE.Vector2(1, 1);
  private readonly tileCount = new THREE.Vector2(1, 1);
  private readonly texel = new THREE.Vector2(1, 1);
  private readonly size = new THREE.Vector2();
  private readonly bindings = new Map<THREE.Material, Binding>();
  private readonly standIns = new Map<THREE.Material, StandIn>();
  private readonly uncopied = new WeakSet<THREE.Material>();
  private readonly surfaces = new WeakMap<THREE.Object3D, number>();
  private characters = new WeakMap<THREE.Object3D, boolean>();
  private readonly innerDraw: THREE.WebGLRenderer['renderBufferDirect'];
  private readonly draw: THREE.WebGLRenderer['renderBufferDirect'];
  private readonly clearColour = new Float32Array([0, 0, 0, 1]);
  private readonly haze = new THREE.Color();
  private character: THREE.Object3D | null = null;
  private riderBatches: THREE.Object3D | null = null;
  private readonly boneColor = {value: new THREE.Color()};
  private readonly riderSurfaces: {mesh: THREE.Mesh; source: THREE.BufferGeometry; toon: THREE.BufferGeometry}[] = [];
  private nextSurface = 0;
  private width = 0;
  private height = 0;
  private drawing = false;
  private allBuffers = true;
  private frames = 0;
  private disposed = false;

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly touch = false) {
    const half = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float');
    this.supported = renderer.capabilities.isWebGL2 !== false && half;
    // (the tiles hold a surface as one whole number of twenty-four bits, which wants a full float to be exact)
    this.tiled = renderer.extensions.has('EXT_color_buffer_float');
    this.world = new THREE.WebGLRenderTarget(1, 1, {count: 3, type: THREE.HalfFloatType, format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, samples: 0,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)});
    this.world.textures.forEach((texture, i) => {
      texture.name = `Shopify toon · ${['colour', 'surface', 'line flags'][i]}`; texture.generateMipmaps = false;
      texture.colorSpace = THREE.NoColorSpace;
      if (i > 0) { texture.type = THREE.UnsignedByteType; texture.minFilter = texture.magFilter = THREE.NearestFilter; }
    });
    for (let i = 0; i < 3; i++) this.tiles.push(image(`Shopify toon · tiles ${i}`, THREE.FloatType, THREE.NearestFilter));
    const levels = touch ? BLOOM_LEVELS.touch : BLOOM_LEVELS.desktop;
    for (let i = 0; i < levels; i++) {
      this.bloomDown.push(image(`Shopify toon · bloom down ${i}`, THREE.HalfFloatType, THREE.LinearFilter));
      if (i < levels - 1) this.bloomUp.push(image(`Shopify toon · bloom up ${i}`, THREE.HalfFloatType, THREE.LinearFilter));
    }
    const [colour, surface, flags] = this.world.textures, depth = this.world.depthTexture;
    const coeffs = {value: new THREE.Vector4(0, -1, 0, 1)};
    // (a park of the archive's is drawn this much larger in the main game: the line's distances are the archive's)
    const world = {value: PARK_SCALE};
    const smaa = UNITY_SMAA_SOURCES;
    this.materials = {
      summary: screenMaterial('Shopify toon · tile summary', TILE_SUMMARY_FRAGMENT,
        {tId: {value: surface}, tInfo: {value: flags}, tDepth: {value: depth}, uFull: {value: this.full}, uDepthCoeffs: coeffs, uWorld: world}),
      dilate: screenMaterial('Shopify toon · tile spread', TILE_DILATE_FRAGMENT, {tTiles: {value: null}, uTiles: {value: this.tileCount}}),
      ink: screenMaterial('Shopify toon · ink and bloom', INK_FRAGMENT, {
        tColor: {value: colour}, tBloom: {value: this.bloomUp[0].texture}, tId: {value: surface}, tInfo: {value: flags}, tDepth: {value: depth},
        tTiles0: {value: this.tiles[1].texture}, tTiles1: {value: this.tiles[2].texture}, uFull: {value: this.full}, uDepthCoeffs: coeffs, uWorld: world,
        uTanHalf: {value: new THREE.Vector2(1, 1)}, uCamWorld: {value: new THREE.Matrix4()},
        uWidth: {value: INK.width}, uFloor: {value: INK.floor}, uWobble: {value: INK.wobble}, uReachMax: {value: 1000},
        uTiled: {value: this.tiled ? 1 : 0}, uFade: {value: new THREE.Vector2(INK.fadeFrom, INK.fadeTo)},
      }),
      bloomFirst: screenMaterial('Shopify toon · bloom from the picture', BLOOM_FIRST_FRAGMENT, {tSource: {value: colour}}),
      bloomDown: screenMaterial('Shopify toon · bloom down', BLOOM_DOWN_FRAGMENT, {tSource: {value: null}}),
      bloomUp: screenMaterial('Shopify toon · bloom up', BLOOM_UP_FRAGMENT, {tSource: {value: null}, tSupport: {value: null}}),
      edge: screenMaterial('Shopify toon · SMAA edges', smaa.edgeFragment, {tColor: {value: this.inked.texture}, uResolution: {value: this.texel}},
        smaa.edgeVertex, {SMAA_DISPLAY_INPUT: ''}),
      weight: screenMaterial('Shopify toon · SMAA weights', smaa.weightsFragment,
        {tEdges: {value: this.edges.texture}, tArea: {value: null}, tSearch: {value: null}, uResolution: {value: this.texel}}, smaa.weightsVertex),
      blend: screenMaterial('Shopify toon · SMAA blend', smaa.neighborFragment,
        {tColor: {value: this.inked.texture}, tBlend: {value: this.weights.texture}, uResolution: {value: this.texel}}, smaa.neighborVertex),
      blendLinear: screenMaterial('Shopify toon · SMAA blend to the game\'s screen effects',
        smaa.neighborFragment.replace(/void\s+main\s*\(\s*\)/, 'void smaaMain()') + LINEAR_TAIL,
        {tColor: {value: this.inked.texture}, tBlend: {value: this.weights.texture}, uResolution: {value: this.texel}}, smaa.neighborVertex),
    };
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    this.triangle = new THREE.Mesh(geometry, this.materials.ink);
    this.triangle.frustumCulled = false;

    // Every draw of the frame passes here: where the world's images are the target, the material decides what is written.
    this.innerDraw = renderer.renderBufferDirect;
    this.draw = (camera, scene, geometry, material, object, group) => {
      // (a piece of a park that is there for its shadow alone is drawn into shadow maps and nowhere else)
      if (scene !== null && object.userData.shopifyShadowOnly === true) return;
      if (this.drawing && renderer.getRenderTarget() === this.world) {
        material = this.wears(material, object);
        this.buffers(this.dress(material, object));
      }
      this.innerDraw.call(renderer, camera, scene, geometry, material, object, group);
    };
    renderer.renderBufferDirect = this.draw;
  }

  /** The artist hands can finish loading and replace the batches on the same rider. */
  setCharacter(root: THREE.Object3D | null): void {
    if (root === this.character && (!this.riderBatches || this.riderBatches.parent)) return;
    this.riderBatches = null;
    for (const {toon} of this.riderSurfaces) toon.dispose();
    this.riderSurfaces.length = 0;
    this.character = root; this.characters = new WeakMap();
    root?.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const data = node.userData;
      if (data.characterRenderProxy) this.riderBatches = node.parent;
      // Keep the live arm colour and leave the original batched sources untouched.
      if (node.material.name === 'character-bone-clay' && !data.characterRenderProxy) this.boneColor.value = node.material.color;
      if (node.geometry.hasAttribute('normal')) return;
      if (!data.meshyHeadRuntime && !data.meshyTorsoRuntime && !data.meshyShortsRuntime &&
          !data.stretchableBonePart && !data.characterRenderProxy) return;
      const source = node.geometry;
      this.riderSurfaces.push({mesh: node, source, toon: data.meshyTorsoRuntime ? toonTorso(source) : smoothToonGeometry(source)});
    });
  }

  private setRiderGeometry(active: boolean): void {
    for (const {mesh, source, toon} of this.riderSurfaces) {
      // While the batch owns the draw, its disabled originals must keep
      // their geometry for the batch's per-frame validation.
      if (!mesh.layers.mask && mesh.geometry === source) continue;
      // ClothWind paints these only on the first movement with a loaded fabric texture.
      if (active && source.hasAttribute('clothWeight') && !toon.hasAttribute('clothWeight')) {
        toon.setAttribute('clothNormal', source.getAttribute('clothNormal').clone());
        toon.setAttribute('clothWeight', source.getAttribute('clothWeight').clone());
        pinTorsoBones(toon);
      }
      mesh.geometry = active ? toon : source;
    }
  }

  /** (`width` and `height` are of the picture the world is drawn into, which a large screen is filled from) */
  get diagnostics(): {supported: boolean; tiled: boolean; width: number; height: number; frames: number; toonMaterials: number;
    riderCopies: number; bloomLevels: number} {
    return {supported: this.supported, tiled: this.tiled, width: this.width, height: this.height, frames: this.frames,
      toonMaterials: this.bindings.size, riderCopies: this.standIns.size, bloomLevels: this.bloomDown.length};
  }

  private ensureLookups(): void {
    if (this.lookups.length) return;
    this.lookups.push(loadUnitySmaaLookup('area.png', 'Shopify toon · SMAA area'), loadUnitySmaaLookup('search.png', 'Shopify toon · SMAA search'));
    this.materials.weight.uniforms.tArea.value = this.lookups[0]; this.materials.weight.uniforms.tSearch.value = this.lookups[1];
  }

  /** Draws the scene as the archive would, into `target` (or the screen). A SceneRenderCallback. */
  readonly render: SceneRenderCallback = (renderer, scene, camera, target) => {
    if (!this.supported || this.disposed || renderer !== this.renderer) return false;
    if (target) this.size.set(target.width, target.height); else renderer.getDrawingBufferSize(this.size);
    this.fit();
    this.ensureLookups();
    const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear, background = scene.background;
    renderer.autoClear = false;
    try {
      this.drawWorld(scene, camera, background);
      this.finish(camera as THREE.PerspectiveCamera, target);
      this.frames++;
    } finally {
      scene.background = background;
      renderer.setRenderTarget(previous);
      renderer.autoClear = autoClear;
    }
    return true;
  };

  /** Leaving the park: the main game's materials take their own light again and the images are let go. */
  release(): void {
    this.setCharacter(null);
    if (!this.bindings.size && !this.standIns.size && !this.width) return;
    for (const [material, binding] of [...this.bindings]) this.unbind(material, binding);
    for (const [material, standIn] of [...this.standIns]) this.forget(material, standIn);
    for (const target of this.targets()) target.dispose();
    this.width = this.height = 0;
  }

  /** Has every material of the scene made ready as this frame will draw it, so nothing is compiled in the middle of play. */
  async warm(scene: THREE.Scene, camera: THREE.Camera): Promise<void> {
    if (!this.supported || this.disposed) return;
    const renderer = this.renderer, previous = renderer.getRenderTarget();
    if (!this.width) { renderer.getDrawingBufferSize(this.size); this.fit(); }
    this.ensureLookups();
    // A piece drawn in a copy of its material wears the copy while the programs are made, and no longer.
    const own: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    scene.traverse(node => {
      const mesh = node as THREE.Mesh;
      // (only what the camera is shown: the rider's batched parts stay behind their batch, as they are)
      if (!mesh.isMesh || mesh.userData.shopifyShadowOnly === true || !mesh.layers.test(camera.layers)) return;
      const worn = (material: THREE.Material): THREE.Material => {
        const drawn = material ? this.wears(material, mesh) : material;
        if (drawn) this.dress(drawn, mesh);
        return drawn;
      };
      const drawn = Array.isArray(mesh.material) ? mesh.material.map(worn) : worn(mesh.material);
      if (Array.isArray(drawn) ? drawn.some((material, i) => material !== (mesh.material as THREE.Material[])[i]) : drawn !== mesh.material) {
        own.push([mesh, mesh.material]); mesh.material = drawn;
      }
    });
    let waiting: Set<THREE.Material>;
    try {
      // (a program is made for the image it draws into: the world's own)
      renderer.setRenderTarget(this.world);
      this.setRiderGeometry(true);
      waiting = renderer.compile(scene, camera) as unknown as Set<THREE.Material>;
      // The frame's own passes too: each for an image of this frame, but the one that may be the screen's.
      const screen = renderer.outputColorSpace === THREE.SRGBColorSpace ? this.materials.blend : null;
      for (const material of Object.values(this.materials)) {
        renderer.setRenderTarget(material === screen ? null : this.inked);
        this.triangle.material = material;
        for (const made of renderer.compile(this.triangle, this.flat) as unknown as Set<THREE.Material>) waiting.add(made);
      }
    } finally {
      this.setRiderGeometry(false);
      for (const [mesh, material] of own) mesh.material = material;
      renderer.setRenderTarget(previous);
    }
    const until = performance.now() + 8000;
    await new Promise<void>(resolve => {
      const check = (): void => {
        for (const material of [...waiting]) {
          const program = (renderer.properties.get(material) as {currentProgram?: {isReady(): boolean}}).currentProgram;
          if (!program || program.isReady()) waiting.delete(material);
        }
        if (!waiting.size || performance.now() > until || this.disposed) resolve(); else setTimeout(check, 10);
      };
      check();
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.release();
    this.disposed = true;
    if (this.renderer.renderBufferDirect === this.draw) this.renderer.renderBufferDirect = this.innerDraw;
    for (const material of Object.values(this.materials)) material.dispose();
    for (const texture of this.lookups) texture.dispose();
    this.world.depthTexture?.dispose();
    this.triangle.geometry.dispose();
  }

  private targets(): THREE.WebGLRenderTarget[] {
    return [this.world, ...this.tiles, ...this.bloomDown, ...this.bloomUp, this.inked, this.edges, this.weights];
  }

  /** Sizes the frame's images for the picture in `size`: as large as it, or as large as the archive would draw it. */
  private fit(): void {
    const ratio = this.renderer.getPixelRatio();
    const scale = Math.min(1, Math.sqrt(this.pixelBudget / Math.max(1, this.size.x * this.size.y)),
      this.touch && ratio > TOUCH_PIXEL_RATIO ? TOUCH_PIXEL_RATIO / ratio : 1);
    this.resize(Math.max(1, Math.round(this.size.x * scale)), Math.max(1, Math.round(this.size.y * scale)));
  }

  private resize(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    this.width = width; this.height = height;
    this.full.set(width, height); this.texel.set(1 / width, 1 / height);
    this.tileCount.set(Math.ceil(width / TILE), Math.ceil(height / TILE));
    this.world.setSize(width, height);
    for (const target of [this.inked, this.edges, this.weights]) target.setSize(width, height);
    for (const target of this.tiles) target.setSize(this.tileCount.x, this.tileCount.y);
    // The archive's sizes: a half, then a half again for the first image, and a half more for each after it.
    let w = Math.max(1, Math.round(width * .5)), h = Math.max(1, Math.round(height * .5));
    this.bloomDown.forEach((target, i) => {
      w = Math.max(1, Math.round(w * .5)); h = Math.max(1, Math.round(h * .5));
      target.setSize(w, h); this.bloomUp[i]?.setSize(w, h);
    });
  }

  private drawWorld(scene: THREE.Scene, camera: THREE.Camera, background: THREE.Scene['background']): void {
    const renderer = this.renderer, gl = renderer.getContext() as WebGL2RenderingContext, state = renderer.state;
    renderer.setRenderTarget(this.world);
    state.buffers.color.setMask(true); state.buffers.depth.setMask(true);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]); this.allBuffers = true;
    // What nothing covers is the level's haze, as the game's own clear would leave it; it has no surface and no line flags.
    const haze = (background as THREE.Color | null)?.isColor ? background as THREE.Color : (scene.fog as THREE.Fog | null)?.color;
    if (haze) this.haze.copy(haze); else renderer.getClearColor(this.haze);
    this.clearColour.set([this.haze.r, this.haze.g, this.haze.b, 1]);
    gl.clearBufferfv(gl.COLOR, 0, this.clearColour);
    gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 1]);
    gl.clearBufferfv(gl.COLOR, 2, [.5, .5, 0, 1]);
    gl.clearBufferfv(gl.DEPTH, 0, [1]);
    scene.background = null;
    this.drawing = true;
    try {
      // The original Meshy geometry is shared with other views of the rider.
      this.setRiderGeometry(true);
      renderer.render(scene, camera);
    } finally {
      this.setRiderGeometry(false);
      this.drawing = false;
      scene.background = background;
      renderer.setRenderTarget(this.world);
      this.buffers(true);
    }
  }

  private finish(camera: THREE.PerspectiveCamera, target: THREE.WebGLRenderTarget | null): void {
    const m = this.materials, ink = m.ink.uniforms;
    const scale = Math.min(1, this.height / INK.tall);
    const width = INK.width * scale, floor = INK.floor * scale, wobble = INK.wobble * scale;
    const reach = Math.max(Math.max(width, floor) * INK.spread, 1) + wobble + 1;
    ink.uWidth.value = width; ink.uFloor.value = floor; ink.uWobble.value = wobble; ink.uReachMax.value = reach;
    const inverse = camera.projectionMatrixInverse.elements, projection = camera.projectionMatrix.elements;
    (ink.uDepthCoeffs.value as THREE.Vector4).set(inverse[10], inverse[14], inverse[11], inverse[15]);
    (ink.uTanHalf.value as THREE.Vector2).set(1 / projection[0], 1 / projection[5]);
    (ink.uCamWorld.value as THREE.Matrix4).copy(camera.matrixWorld);
    if (this.tiled) {
      this.pass(m.summary, this.tiles[0]);
      m.dilate.uniforms.tTiles.value = this.tiles[0].texture; this.pass(m.dilate, this.tiles[1]);
      if (Math.fround(reach) > 4) { m.dilate.uniforms.tTiles.value = this.tiles[1].texture; this.pass(m.dilate, this.tiles[2]); }
    }
    const down = this.bloomDown, up = this.bloomUp, last = down.length - 1;
    this.pass(m.bloomFirst, down[0]);
    for (let i = 1; i <= last; i++) { m.bloomDown.uniforms.tSource.value = down[i - 1].texture; this.pass(m.bloomDown, down[i]); }
    for (let i = last - 1; i >= 0; i--) {
      m.bloomUp.uniforms.tSource.value = i === last - 1 ? down[last].texture : up[i + 1].texture;
      m.bloomUp.uniforms.tSupport.value = down[i].texture;
      this.pass(m.bloomUp, up[i]);
    }
    this.pass(m.ink, this.inked);
    this.pass(m.edge, this.edges);
    this.pass(m.weight, this.weights);
    // The last pass is the picture itself: straight to the screen, which takes it as it is, or on to the game's own
    // screen effects, which take light.
    this.pass(target === null && this.renderer.outputColorSpace === THREE.SRGBColorSpace ? m.blend : m.blendLinear, target);
  }

  private pass(material: THREE.Material, target: THREE.WebGLRenderTarget | null): void {
    this.triangle.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.triangle, this.flat);
  }

  /** Which of the three images the next draw writes: all of them, or the colour alone. */
  private buffers(all: boolean): void {
    if (all === this.allBuffers) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    gl.drawBuffers(all ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2] : [gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
    this.allBuffers = all;
  }

  /** Has a material ready for the world's images, and says whether it writes a surface and line flags of its own. */
  private dress(material: THREE.Material, object: THREE.Object3D): boolean {
    if (material.userData.shopifyInk === true) return !material.transparent;
    if (!lit(material)) return false;
    const binding = this.bind(material);
    const character = this.isCharacter(object);
    const index = this.surface(object), flags = character ? CHARACTER_LINE : 0, shadowed = character ? 0 : 1;
    if (binding.index.value !== index || binding.flags.value !== flags || binding.shadowed.value !== shadowed) {
      binding.index.value = index; binding.flags.value = flags; binding.shadowed.value = shadowed;
      // One material may be worn by several objects drawn one after another, between which the renderer sends
      // nothing again: a program still in use from the last draw is told directly. One the renderer has yet to
      // turn to is left alone. Turning to it, the renderer sends it every value of the material's, these among
      // them, with this frame's camera and lights; a program put in use here first would be sent none of those.
      const properties = this.renderer.properties.get(material) as ProgramProperties, program = properties.currentProgram;
      if (program && properties.__version === material.version) {
        const gl = this.renderer.getContext() as WebGL2RenderingContext;
        if (gl.getParameter(gl.CURRENT_PROGRAM) === program.program) {
          const uniforms = program.getUniforms();
          uniforms.setValue(gl, 'shopifyInkIndex', index); uniforms.setValue(gl, 'shopifyInkFlags', flags);
          uniforms.setValue(gl, 'shopifyShadowed', shadowed);
        }
      }
    }
    return !material.transparent;
  }

  /** What a piece is drawn in: its own material, or a copy that follows it for a piece of the rider and for a material
   * the game shares between pieces (`userData.shared`), which may be drawn elsewhere in the same frame in a light of
   * its own: the HUD's icon of a pickup lying in the park wears the pickup's material. */
  private wears(material: THREE.Material, object: THREE.Object3D): THREE.Material {
    if (material.userData.shopifyInk === true || !lit(material) || this.uncopied.has(material)
      || (material.userData.shared !== true && !this.isCharacter(object))) return material;
    let standIn = this.standIns.get(material);
    if (!standIn) {
      let copy: THREE.Material;
      // (a material that cannot be copied is none the game draws as one mesh, which copies it too: it is changed itself)
      try { copy = material.clone(); } catch { this.uncopied.add(material); return material; }
      const entry: StandIn = {copy, version: material.version, frame: -1, dispose: () => { this.forget(material, entry); }};
      copy.name = material.name;
      // (a copy leaves its original's own shader changes behind)
      copy.onBeforeCompile = material.onBeforeCompile; copy.customProgramCacheKey = material.customProgramCacheKey;
      this.standIns.set(material, standIn = entry);
      material.addEventListener('dispose', entry.dispose);
    }
    const copy = standIn.copy;
    if (standIn.version !== material.version) {
      // The original has been remade since: so is the copy, from it, with whatever shader changes it has now.
      const binding = this.bindings.get(copy);
      if (binding && (binding.compile !== material.onBeforeCompile || binding.key !== material.customProgramCacheKey)) this.unbind(copy, binding);
      if (!this.bindings.has(copy)) { copy.onBeforeCompile = material.onBeforeCompile; copy.customProgramCacheKey = material.customProgramCacheKey; }
      try { copy.copy(material); copy.name = material.name; } catch { follow(copy, material); }
      copy.needsUpdate = true;
      standIn.version = material.version; standIn.frame = this.frames;
    } else if (standIn.frame !== this.frames) {
      follow(copy, material);
      standIn.frame = this.frames;
    }
    // Apply after follow(), which also copies the original flat shading.
    const data = object.userData;
    if ((data.characterPart || data.riggedCartoonHandSurface || data.riggedCartoonHandDecoration || data.characterRenderProxy)
        && 'flatShading' in copy && this.isCharacter(object)) {
      copy.flatShading = false;
      copy.defines ??= {};
      copy.defines.SHOPIFY_RIDER = 1;
      if (data.meshyHeadRuntime) copy.defines.SHOPIFY_SKULL = 1;
      if (data.meshyTorsoRuntime) copy.defines.SHOPIFY_TORSO = 1;
      if (data.characterRenderProxy && material.name === 'character-bone-clay') copy.defines.SHOPIFY_STRETCH = 1;
    }
    return copy;
  }

  private forget(material: THREE.Material, standIn: StandIn): void {
    material.removeEventListener('dispose', standIn.dispose);
    if (this.standIns.get(material) === standIn) this.standIns.delete(material);
    standIn.copy.dispose();
  }

  private surface(object: THREE.Object3D): number {
    let index = this.surfaces.get(object);
    // (thirty-two apart: a batch of rigid parts counts on from its own number, one per part)
    if (index === undefined) this.surfaces.set(object, index = 2000 + (this.nextSurface++ % 240) * 32);
    return index;
  }

  private isCharacter(object: THREE.Object3D): boolean {
    let known = this.characters.get(object);
    if (known === undefined) {
      known = false;
      for (let at: THREE.Object3D | null = object; at && !known; at = at.parent) known = at === this.character;
      this.characters.set(object, known);
    }
    return known;
  }

  private bind(material: THREE.Material): Binding {
    const existing = this.bindings.get(material);
    if (existing) {
      if (existing.wrappedCompile === material.onBeforeCompile && existing.wrappedKey === material.customProgramCacheKey) return existing;
      // Another effect has put its own hook round this one since: it is still in there if the key it gives says so.
      if (material.customProgramCacheKey().includes(MARK)) return existing;
      this.unbind(material, existing);
    }
    const compile = material.onBeforeCompile, key = material.customProgramCacheKey;
    const boneColor = this.boneColor;
    const binding: Binding = {
      compile, key, live: true, index: {value: 0}, flags: {value: 0}, shadowed: {value: 1},
      wrappedCompile(this: THREE.Material, shader, renderer) {
        compile.call(this, shader, renderer);
        if (binding.live) applyToon(shader, binding, boneColor);
      },
      wrappedKey(this: THREE.Material): string {
        const original = key === THREE.Material.prototype.customProgramCacheKey ? compile.toString() : key.call(this);
        return binding.live ? original + MARK : original;
      },
      dispose: () => { this.unbind(material, binding); },
    };
    this.bindings.set(material, binding);
    material.onBeforeCompile = binding.wrappedCompile;
    material.customProgramCacheKey = binding.wrappedKey;
    material.addEventListener('dispose', binding.dispose);
    material.needsUpdate = true;
    return binding;
  }

  /** A material goes back to its own light. A hook another effect has since put round this one stays, and finds this one idle. */
  private unbind(material: THREE.Material, binding: Binding): void {
    binding.live = false;
    if (material.onBeforeCompile === binding.wrappedCompile) material.onBeforeCompile = binding.compile;
    if (material.customProgramCacheKey === binding.wrappedKey) material.customProgramCacheKey = binding.key;
    material.removeEventListener('dispose', binding.dispose);
    if (this.bindings.get(material) === binding) this.bindings.delete(material);
    material.needsUpdate = true;
  }
}
