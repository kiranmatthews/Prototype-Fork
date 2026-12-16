import * as THREE from 'three';

// What a level leaves on the graphics chip after the player has left it.
//
// Level.dispose frees everything a level owned, but two kinds of graphics
// memory outlive it, and both grew with every level the player visited:
//
// - Shader programs. Three keeps every program a material has ever compiled
//   until the material itself is disposed. A material that lives across levels
//   (the rider, the sky, the shared crates and fruit, the passes) compiles a
//   new program whenever a level's fog, lights or shadows differ, and keeps
//   the old one. Each costs the graphics process memory, with its vertex-array
//   objects.
// - Shared textures. Art that several levels share is built once and kept for
//   the whole session (`userData.shared`), so Level.dispose skips it. Its copy
//   on the chip stays too, even when the level the player is now in never
//   draws it: the metal crates' 2048-pixel pictures stay resident after Codex
//   Lab, for example.
//
// So once the new level has been prepared and drawn for a moment, one sweep
// lets go of programs nothing has used since the change and of the chip copy
// of shared textures that only the levels left behind used. A program is
// compiled again, and a texture uploads again from the picture the game keeps,
// the next time something draws it: on returning to that level its loading
// warm-up does this before the level is shown, the same as on a first visit.
//
// What counts as in use since the change: every material in the scene now,
// every material drawn since the change (passes, the HUD, other scenes), every
// program created since the change and every texture bound since it, which
// includes the loading warm-up's uploads. Only materials that were in the scene
// at the change and are gone from it now give up everything; a material still
// in use keeps the program it is on. Textures are dropped through the same
// path a graphics reset uses (a `dispose` event marked `graphicsReset`), which
// frees Three's chip copy and keeps the texture, its picture and its owner.
//
// Checking thousands of materials takes longer than a frame can spare, so the
// sweep takes about 2 ms of each frame until it is done, and anything drawn or
// bound before it ends still counts as in use. A transition or another level
// change finishes it at once, behind the loading screen. Program deletions
// follow, a few per frame.
//
// tools/test-graphics-residency.mjs checks the rules and the Three internals
// they depend on; tools/test-graphics-residency-browser.mjs checks them on a
// real WebGL context.

/** One of Three's compiled programs, as its program cache holds it. */
interface CompiledProgram {
  id: number;
  usedTimes: number;
  destroy(): void;
}

/** What Three keeps per material (WebGLRenderer's `properties`). */
interface MaterialRecord {
  programs?: Map<string, CompiledProgram>;
  currentProgram?: CompiledProgram;
  uniforms?: Record<string, { value?: unknown } | undefined>;
  __version?: number;
}

/** What Three keeps per texture. */
interface TextureRecord {
  __webglInit?: boolean;
  __webglTexture?: object | null;
}

/** The parts of a WebGLRenderer the sweep reads, wraps and frees through. */
export interface ResidentRenderer {
  properties: { get(object: object): object };
  info: { programs: unknown[] | null };
  state: { bindTexture: (...args: any[]) => unknown };
  renderBufferDirect: (...args: any[]) => unknown;
  getContext(): { isContextLost(): boolean };
}

export interface GraphicsResidencyOptions {
  /** The scenes whose objects are in use: the game world. */
  roots: () => readonly THREE.Object3D[];
  /**
   * Frames drawn outside loading before the sweep, and milliseconds. On a
   * phone the time decides; the frames matter where drawing is slow.
   */
  frames?: number;
  settleMs?: number;
  /**
   * Programs deleted on the chip per frame. Three walks every geometry's
   * vertex arrays for each, so the sweep's frame deletes a few and the
   * following frames the rest.
   */
  deletesPerFrame?: number;
  /** Milliseconds of each frame the sweep may take; it carries on in the next. */
  frameBudgetMs?: number;
  now?: () => number;
}

export interface GraphicsResidencySweep {
  /** Programs given up, and how many of those the chip actually deleted. */
  programsReleased: number;
  programsDeleted: number;
  /** Shared textures whose chip copy was dropped, and roughly what it held. */
  texturesReleased: number;
  texturesReleasedBytes: number;
  /** Materials that left the scene with the previous level and gave up everything. */
  retiredMaterials: number;
  /** Materials in use that were checked for programs they no longer use. */
  activeMaterials: number;
  /** Time the sweep took, and the frames it was spread over. */
  ms: number;
  frames: number;
}

export interface GraphicsResidencyDiagnostics {
  /** A level changed and its sweep has not run or not finished deleting yet. */
  pending: boolean;
  sweeps: number;
  programsReleased: number;
  programsDeleted: number;
  texturesReleased: number;
  texturesReleasedBytes: number;
  last: GraphicsResidencySweep | null;
  /** Three no longer looks the way this module expects: nothing is freed. */
  disabled: string | null;
}

const asMaterials = (value: unknown): THREE.Material[] =>
  Array.isArray(value) ? value.filter(Boolean) : value ? [value as THREE.Material] : [];

/** Each material an object draws with, including its shadow materials. */
function eachMaterial(object: THREE.Object3D, visit: (material: THREE.Material) => void): void {
  for (const material of asMaterials((object as THREE.Mesh).material)) visit(material);
  if (object.customDepthMaterial) visit(object.customDepthMaterial);
  if (object.customDistanceMaterial) visit(object.customDistanceMaterial);
  const scene = object as THREE.Scene;
  if (scene.isScene && scene.overrideMaterial) visit(scene.overrideMaterial);
}

function eachUniformTexture(uniforms: MaterialRecord['uniforms'] | undefined, visit: (texture: THREE.Texture) => void): void {
  if (!uniforms) return;
  for (const name in uniforms) {
    const value = uniforms[name]?.value;
    if ((value as THREE.Texture | undefined)?.isTexture) visit(value as THREE.Texture);
    else if (Array.isArray(value)) for (const item of value) if ((item as THREE.Texture | undefined)?.isTexture) visit(item);
  }
}

/** A picture Three can send to the chip again. */
function restorablePicture(image: unknown): boolean {
  if (!image || typeof image !== 'object') return false;
  if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) return image.width > 0 && image.height > 0; // closed: 0×0
  if (typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement) return image.complete && image.naturalWidth > 0;
  if (typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement) return image.width > 0 && image.height > 0;
  if (typeof OffscreenCanvas !== 'undefined' && image instanceof OffscreenCanvas) return image.width > 0 && image.height > 0;
  const data = (image as { data?: ArrayBufferView | null; width?: number }).data;
  return !!data && data.byteLength > 0 && ((image as { width?: number }).width ?? 0) > 0;
}

/** Whether dropping this texture's chip copy can be undone from what it keeps. */
export function canReuploadTexture(texture: THREE.Texture): boolean {
  if (texture.isRenderTargetTexture || (texture as THREE.DepthTexture).isDepthTexture ||
    (texture as THREE.VideoTexture).isVideoTexture || (texture as THREE.FramebufferTexture).isFramebufferTexture) return false;
  if (texture.version === 0) return false; // never had a picture to send
  if ((texture as THREE.CompressedTexture).isCompressedTexture) {
    const levels = texture.mipmaps as Array<{ data?: ArrayBufferView | null }> | undefined;
    return Array.isArray(levels) && levels.length > 0 && levels.every(level => !!level?.data && level.data.byteLength > 0);
  }
  const image = texture.image as unknown;
  if ((texture as THREE.CubeTexture).isCubeTexture) return Array.isArray(image) && image.length === 6 && image.every(restorablePicture);
  return restorablePicture(image);
}

/** Roughly what a texture holds on the chip. */
function textureBytes(texture: THREE.Texture): number {
  const levels = texture.mipmaps as Array<{ data?: ArrayBufferView | null }> | undefined;
  if ((texture as THREE.CompressedTexture).isCompressedTexture && Array.isArray(levels)) {
    return levels.reduce((sum, level) => sum + (level?.data?.byteLength ?? 0), 0);
  }
  const image = texture.image as { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number } | null;
  const width = image?.naturalWidth || image?.width || 0, height = image?.naturalHeight || image?.height || 0;
  const faces = (texture as THREE.CubeTexture).isCubeTexture ? 6 : 1;
  return Math.round(width * height * 4 * faces * (texture.generateMipmaps ? 4 / 3 : 1));
}

export class GraphicsResidency {
  private pending = false;
  /** The newest program that existed at the change. Anything newer stays. */
  private boundary = -1;
  /** Materials in the scene at the change: the levels left behind and what lives on. */
  private previous = new Set<THREE.Material>();
  /**
   * Drawn since the change; once the sweep starts, also the scenes' materials.
   * Held only until the sweep has finished.
   */
  private drawn = new Set<THREE.Material>();
  private usedPrograms = new Set<CompiledProgram>();
  private boundTextures = new WeakSet<object>();
  private frames = 0;
  private settledAt: number | null = null;
  /** A sweep spread over frames: each step does a little and yields. */
  private job: Generator<void, GraphicsResidencySweep | null, void> | null = null;
  private jobFrames = 0;
  /** Released programs no material or cache can reach any more, still to delete. */
  private readonly deletions: CompiledProgram[] = [];
  /** The program cache they came from: a restored context replaces it. */
  private deletionsFrom: unknown[] | null = null;
  private readonly frameTarget: number;
  private readonly settleMs: number;
  private readonly deletesPerFrame: number;
  private readonly frameBudgetMs: number;
  private readonly now: () => number;
  private draw: ((...args: any[]) => unknown) | null = null;
  private drawWatch: ((...args: any[]) => unknown) | null = null;
  private bindState: ResidentRenderer['state'] | null = null;
  private bind: ((...args: any[]) => unknown) | null = null;
  private bindWatch: ((...args: any[]) => unknown) | null = null;
  private readonly stats: GraphicsResidencyDiagnostics = {
    pending: false, sweeps: 0, programsReleased: 0, programsDeleted: 0,
    texturesReleased: 0, texturesReleasedBytes: 0, last: null, disabled: null,
  };

  constructor(private readonly renderer: ResidentRenderer, private readonly options: GraphicsResidencyOptions) {
    this.frameTarget = options.frames ?? 12;
    this.settleMs = options.settleMs ?? 1500;
    this.deletesPerFrame = Math.max(1, options.deletesPerFrame ?? 8);
    this.frameBudgetMs = options.frameBudgetMs ?? 2;
    this.now = options.now ?? (() => performance.now());
  }

  diagnostics(): GraphicsResidencyDiagnostics {
    return {
      ...this.stats, pending: this.pending || this.deletions.length > 0,
      last: this.stats.last && { ...this.stats.last },
    };
  }

  /**
   * The previous level is about to be disposed; the next one is built. Call
   * while the previous level is still in the scene.
   */
  levelChanged(): void {
    if (this.job) this.sweep(); // finish the last level's sweep; loading hides the time
    if (this.stats.disabled) return;
    for (const root of this.options.roots()) root.traverse(object => eachMaterial(object, material => this.previous.add(material)));
    let newest = -1;
    for (const program of this.renderer.info.programs ?? []) newest = Math.max(newest, (program as CompiledProgram).id);
    this.boundary = newest;
    // Only use by the level now loading counts. A change before the last
    // sweep ran keeps the earlier level's materials among those to retire.
    this.drawn.clear();
    this.usedPrograms.clear();
    this.boundTextures = new WeakSet();
    this.frames = 0;
    this.settledAt = null;
    this.pending = true;
    this.watch();
  }

  /** After a game-world frame is drawn. `loading` while a transition still prepares it. */
  frameDrawn(loading: boolean): void {
    if (this.renderer.getContext().isContextLost()) return;
    if (this.job) {
      if (loading) this.sweep(); // a transition began: finish behind it
      else this.advance();
      return;
    }
    if (this.deletions.length) this.deleteSome();
    if (!this.pending) return;
    if (this.bindState !== this.renderer.state) this.watch(); // a restored context brings new state
    if (loading) {
      this.frames = 0;
      this.settledAt = null;
      return;
    }
    const now = this.now();
    this.settledAt ??= now;
    if (++this.frames < this.frameTarget || now - this.settledAt < this.settleMs) return;
    this.job = this.steps();
    this.jobFrames = 0;
    this.advance();
  }

  /** Free what nothing has used since the change, all at once. Normally frameDrawn spreads it. */
  sweep(): GraphicsResidencySweep | null {
    if (!this.pending) return null;
    if (!this.job) { this.job = this.steps(); this.jobFrames = 0; }
    return this.run(Infinity);
  }

  /** Run the sweep for this frame's share of time. */
  private advance(): void {
    this.run(this.now() + this.frameBudgetMs);
  }

  /** Step the sweep until it ends or `until` passes. Returns its result once it ends. */
  private run(until: number): GraphicsResidencySweep | null {
    const job = this.job;
    if (!job) return null;
    this.jobFrames++;
    try {
      let step = job.next();
      while (!step.done && this.now() < until) step = job.next();
      if (!step.done) return null;
      this.job = null;
      return step.value;
    } catch (error) {
      // Housekeeping must not break the frame: stop freeing instead.
      this.job = null;
      this.stats.disabled = `sweep failed: ${error instanceof Error ? error.message : String(error)}`;
      console.warn('[graphics residency] turned off:', error);
      return null;
    } finally {
      this.deleteSome();
    }
  }

  /** The sweep, yielding every few dozen materials so frames can share it out. */
  private *steps(): Generator<void, GraphicsResidencySweep | null, void> {
    const result: GraphicsResidencySweep = {
      programsReleased: 0, programsDeleted: 0, texturesReleased: 0, texturesReleasedBytes: 0,
      retiredMaterials: 0, activeMaterials: 0, ms: 0, frames: 0,
    };
    // Time spent in the sweep itself, not in the frames between its steps.
    let time = 0, mark = this.now();
    const pause = (): void => { time += this.now() - mark; };
    const resume = (): void => { mark = this.now(); };
    try {
      const programs = this.renderer.info.programs;
      if (!Array.isArray(programs)) {
        this.stats.disabled = 'renderer.info.programs is not the program cache';
        return null;
      }
      const properties = this.renderer.properties;
      const record = (material: THREE.Material): MaterialRecord => properties.get(material) as MaterialRecord;
      if (this.deletionsFrom !== programs) {
        this.deletions.length = 0; // the lost context's, which Three dropped too
        this.deletionsFrom = programs;
      }
      // In use: drawn since the change, or in the scenes now. Draws while the
      // sweep is spread over frames keep adding to it.
      const inUse = this.drawn;
      const inUseTextures = new Set<THREE.Texture>(); // the scenes' own
      for (const root of this.options.roots()) {
        root.traverse(object => eachMaterial(object, material => inUse.add(material)));
        const scene = root as THREE.Scene;
        if (scene.isScene) {
          for (const value of [scene.background, scene.environment]) {
            if ((value as THREE.Texture | null)?.isTexture) inUseTextures.add(value as THREE.Texture);
          }
        }
      }
      const texturesOf = (material: THREE.Material, visit: (texture: THREE.Texture) => void): void => {
        for (const key of Object.keys(material)) {
          const value = (material as unknown as Record<string, unknown>)[key];
          if ((value as THREE.Texture | null)?.isTexture) visit(value as THREE.Texture);
        }
        eachUniformTexture((material as THREE.ShaderMaterial).uniforms, visit);
        // onBeforeCompile hands extra textures to the program through these.
        eachUniformTexture(record(material).uniforms, visit);
      };
      const release = (material: THREE.Material, keepCurrent: boolean): void => {
        const entry = record(material), cache = entry.programs;
        if (!cache || cache.size === 0) return;
        for (const [key, program] of cache) {
          // Checked when the material's turn comes, so a draw while the
          // sweep is spread out still counts.
          if (program.id > this.boundary || this.usedPrograms.has(program)) continue;
          if (keepCurrent && program === entry.currentProgram) continue;
          const index = programs.indexOf(program);
          if (index < 0) continue; // not this cache's: leave it to Three
          cache.delete(key);
          result.programsReleased++;
          // WebGLPrograms.releaseProgram, which Three does not expose.
          if (--program.usedTimes === 0) {
            programs[index] = programs[programs.length - 1];
            programs.pop();
            this.deletions.push(program); // out of every cache: deleted over the next frames
            result.programsDeleted++;
          }
          if (program === entry.currentProgram) {
            // The next draw must pick (or compile) a program again.
            entry.currentProgram = undefined;
            entry.__version = undefined;
          }
        }
      };
      let count = 0;
      const due = (): boolean => ++count % 48 === 0;
      // A graphics reset between steps replaces Three's caches: what was
      // found so far describes the lost context, so the sweep stops there.
      const reset = (): boolean => this.renderer.properties !== properties || this.renderer.info.programs !== programs;

      const candidates = new Set<THREE.Texture>();
      for (const material of this.previous) {
        if (due()) { pause(); yield; resume(); if (reset()) return null; }
        if (inUse.has(material)) continue;
        result.retiredMaterials++;
        release(material, false);
        texturesOf(material, texture => {
          if (texture.userData?.shared !== true || candidates.has(texture)) return;
          const chip = properties.get(texture) as TextureRecord;
          if (chip.__webglInit === true && chip.__webglTexture && canReuploadTexture(texture)) candidates.add(texture);
        });
      }
      for (const material of inUse) {
        if (due()) { pause(); yield; resume(); if (reset()) return null; }
        result.activeMaterials++;
        release(material, true);
      }
      // Anything in use keeps its textures. Only worth finding out when
      // something could be dropped.
      if (candidates.size) {
        for (const material of inUse) {
          if (due()) { pause(); yield; resume(); if (reset()) return null; }
          texturesOf(material, texture => candidates.delete(texture));
        }
      }
      for (const texture of inUseTextures) candidates.delete(texture);
      // Three frees its copy; the game's listeners keep the texture.
      const event = { type: 'dispose' as const, graphicsReset: true };
      for (const texture of candidates) {
        const chip = properties.get(texture) as TextureRecord;
        if (chip.__webglInit !== true || !chip.__webglTexture || this.boundTextures.has(chip.__webglTexture)) continue;
        result.texturesReleasedBytes += textureBytes(texture);
        texture.dispatchEvent(event);
        result.texturesReleased++;
      }
    } finally {
      this.unwatch();
      this.pending = false;
      this.previous.clear();
      this.drawn.clear();
      this.usedPrograms.clear();
      this.boundTextures = new WeakSet();
    }
    pause();
    result.ms = Math.round(time * 10) / 10;
    result.frames = this.jobFrames;
    this.stats.sweeps++;
    this.stats.programsReleased += result.programsReleased;
    this.stats.programsDeleted += result.programsDeleted;
    this.stats.texturesReleased += result.texturesReleased;
    this.stats.texturesReleasedBytes += result.texturesReleasedBytes;
    this.stats.last = result;
    return result;
  }

  private deleteSome(): void {
    if (!this.deletions.length) return;
    // After a graphics reset they belong to the lost context, which Three has
    // dropped with its own programs: deleting them now would be an error.
    if (this.renderer.info.programs !== this.deletionsFrom) { this.deletions.length = 0; return; }
    for (const program of this.deletions.splice(0, this.deletesPerFrame)) program.destroy();
  }

  /** Note what is drawn and bound until the sweep. */
  private watch(): void {
    const renderer = this.renderer;
    if (!this.drawWatch) {
      const draw = renderer.renderBufferDirect;
      const watch = (...args: any[]): unknown => {
        const drawn = draw.apply(renderer, args);
        const material = args[3] as THREE.Material | undefined;
        if (material && this.pending) {
          this.drawn.add(material);
          const program = (renderer.properties.get(material) as MaterialRecord).currentProgram;
          if (program) this.usedPrograms.add(program);
        }
        return drawn;
      };
      this.draw = draw;
      this.drawWatch = watch;
      renderer.renderBufferDirect = watch;
    }
    if (this.bindState !== renderer.state) {
      this.unwatchBinds();
      const state = renderer.state, bind = state.bindTexture;
      const watch = (...args: any[]): unknown => {
        const texture = args[1] as object | null | undefined;
        if (texture && this.pending) this.boundTextures.add(texture);
        return bind.apply(state, args);
      };
      this.bindState = state;
      this.bind = bind;
      this.bindWatch = watch;
      state.bindTexture = watch;
    }
  }

  private unwatch(): void {
    if (this.drawWatch && this.renderer.renderBufferDirect === this.drawWatch && this.draw) this.renderer.renderBufferDirect = this.draw;
    this.draw = this.drawWatch = null;
    this.unwatchBinds();
  }

  private unwatchBinds(): void {
    if (this.bindState && this.bindWatch && this.bindState.bindTexture === this.bindWatch && this.bind) this.bindState.bindTexture = this.bind;
    this.bindState = null;
    this.bind = this.bindWatch = null;
  }
}
