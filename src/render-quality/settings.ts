export const RENDER_QUALITY_STORAGE_KEY = "solProtoRenderQuality.v1";
// Keep the fork-owned storage key so existing preferences and local reset work.
export const RENDER_QUALITY_VERSION = 3;
export const RENDER_BASE_HEIGHTS = [480, 720, 900, 1080] as const;
export const RENDER_OUTPUT_MULTIPLIERS = [1, 2, 3] as const;

export type RenderBaseHeight = (typeof RENDER_BASE_HEIGHTS)[number];
export type RenderOutputMultiplier =
  (typeof RENDER_OUTPUT_MULTIPLIERS)[number];
export type RegularRenderResolution = 480 | 720 | 1080 | "max";

export interface RenderQualityState {
  enabled: boolean;
  baseHeight: RenderBaseHeight;
  outputMultiplier: RenderOutputMultiplier;
  fixed60: boolean;
}

export interface RenderQualitySizes {
  viewportWidth: number;
  viewportHeight: number;
  inputWidth: number;
  inputHeight: number;
  outputWidth: number;
  outputHeight: number;
}

export interface RenderQualityStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface RenderQualitySettingsOptions {
  storage?: RenderQualityStorage | null;
  loadStored?: boolean;
  persistChanges?: boolean;
}

export type RenderQualityListener = (
  state: Readonly<RenderQualityState>,
  revision: number,
) => void;

const DEFAULTS: Readonly<RenderQualityState> = Object.freeze({
  enabled: false, // MAX/native until a fixed-resolution preset is selected.
  baseHeight: 720,
  outputMultiplier: 1,
  fixed60: true,
});

function browserStorage(): RenderQualityStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isBaseHeight(value: unknown): value is RenderBaseHeight {
  return (
    typeof value === "number" &&
    RENDER_BASE_HEIGHTS.includes(value as RenderBaseHeight)
  );
}

function isOutputMultiplier(value: unknown): value is RenderOutputMultiplier {
  return (
    typeof value === "number" &&
    RENDER_OUTPUT_MULTIPLIERS.includes(value as RenderOutputMultiplier)
  );
}

function parseState(value: unknown): RenderQualityState | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (row.version !== 1 && row.version !== 2 && row.version !== RENDER_QUALITY_VERSION) return null;
  const baseHeight = row.version !== RENDER_QUALITY_VERSION && row.baseHeight === 540
    ? 480 : row.baseHeight;
  if (
    typeof row.enabled !== "boolean" ||
    !isBaseHeight(baseHeight) ||
    !isOutputMultiplier(row.outputMultiplier) ||
    typeof row.fixed60 !== "boolean"
  )
    return null;
  return {
    enabled: row.enabled,
    baseHeight,
    // Retain V1's hidden-scale migration. The lowest preset always uses 1x,
    // including old 540p settings and saved V3 authoring overrides.
    outputMultiplier: row.version === 1 || baseHeight === 480 ? 1 : row.outputMultiplier,
    fixed60: row.fixed60,
  };
}

function validDimension(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.round(value)) : 1;
}

export class RenderQualitySettings {
  private state: RenderQualityState = { ...DEFAULTS };
  private readonly listeners = new Set<RenderQualityListener>();
  private readonly storage: RenderQualityStorage | null;
  private readonly persistChanges: boolean;
  revision = 1;

  constructor(options: RenderQualitySettingsOptions = {}) {
    this.storage =
      options.storage === undefined ? browserStorage() : options.storage;
    this.persistChanges = options.persistChanges ?? true;
    if ((options.loadStored ?? true) && this.storage) {
      try {
        const json = this.storage.getItem(RENDER_QUALITY_STORAGE_KEY);
        if (json) {
          const parsed = parseState(JSON.parse(json) as unknown);
          if (parsed) this.state = parsed;
        }
      } catch {
        // A corrupt preference must never block the game from starting.
      }
    }
  }

  get enabled(): boolean {
    return this.state.enabled;
  }

  get baseHeight(): RenderBaseHeight {
    return this.state.baseHeight;
  }

  get outputMultiplier(): RenderOutputMultiplier {
    return this.state.outputMultiplier;
  }

  get fixed60(): boolean {
    return this.state.fixed60;
  }

  get regularResolution(): RegularRenderResolution | "custom" {
    if (!this.state.enabled) return "max";
    if (this.state.outputMultiplier !== 1 || this.state.baseHeight === 900)
      return "custom";
    return this.state.baseHeight;
  }

  snapshot(): Readonly<RenderQualityState> {
    return Object.freeze({ ...this.state });
  }

  setEnabled(enabled: boolean): boolean {
    return this.replace({ ...this.state, enabled });
  }

  setBaseHeight(baseHeight: RenderBaseHeight): boolean {
    if (!isBaseHeight(baseHeight)) throw new Error("Unsupported base height");
    return this.replace({ ...this.state, baseHeight });
  }

  setOutputMultiplier(outputMultiplier: RenderOutputMultiplier): boolean {
    if (!isOutputMultiplier(outputMultiplier))
      throw new Error("Unsupported CRT output multiplier");
    return this.replace({ ...this.state, outputMultiplier });
  }

  setFixed60(fixed60: boolean): boolean {
    return this.replace({ ...this.state, fixed60 });
  }

  /** Fixed physical short edge, at 1x, on every device and orientation.
   * Null restores the native device-resolution path. */
  setRegularResolution(baseHeight: RenderBaseHeight | null): boolean {
    if (baseHeight !== null && !isBaseHeight(baseHeight))
      throw new Error("Unsupported base height");
    return this.replace(baseHeight === null
      ? { ...this.state, enabled: false }
      : { ...this.state, enabled: true, baseHeight, outputMultiplier: 1 });
  }

  reset(): void {
    this.replace({ ...DEFAULTS }, true);
  }

  computeSizes(
    viewportWidth: number,
    viewportHeight: number,
    outputMultiplier = this.state.outputMultiplier,
  ): RenderQualitySizes {
    const vw = validDimension(viewportWidth);
    const vh = validDimension(viewportHeight);
    // "720p" means a 720-pixel short edge: landscape 1280x720 becomes
    // portrait 720x1280. Rotation transposes the buffer, preserving its pixel
    // count and density; DPR never enters this physical-pixel calculation.
    const shortEdge = this.state.baseHeight;
    const inputWidth = vw <= vh ? shortEdge : validDimension(shortEdge * vw / vh);
    const inputHeight = vh <= vw ? shortEdge : validDimension(shortEdge * vh / vw);
    // The lowest preset is a hard 1x path, including explicit caller overrides.
    const multiplier = shortEdge === 480 ? 1 : outputMultiplier;
    return {
      viewportWidth: vw,
      viewportHeight: vh,
      inputWidth,
      inputHeight,
      outputWidth: inputWidth * multiplier,
      outputHeight: inputHeight * multiplier,
    };
  }

  subscribe(listener: RenderQualityListener, emitCurrent = false): () => void {
    this.listeners.add(listener);
    if (emitCurrent) listener(this.snapshot(), this.revision);
    return () => this.listeners.delete(listener);
  }

  private replace(next: RenderQualityState, force = false): boolean {
    if (next.baseHeight === 480 && next.outputMultiplier !== 1)
      next = { ...next, outputMultiplier: 1 };
    if (
      !force &&
      next.enabled === this.state.enabled &&
      next.baseHeight === this.state.baseHeight &&
      next.outputMultiplier === this.state.outputMultiplier &&
      next.fixed60 === this.state.fixed60
    )
      return false;
    this.state = next;
    this.revision += 1;
    this.persist();
    const snapshot = this.snapshot();
    for (const listener of Array.from(this.listeners)) listener(snapshot, this.revision);
    return true;
  }

  private persist(): void {
    if (!this.persistChanges || !this.storage) return;
    try {
      this.storage.setItem(
        RENDER_QUALITY_STORAGE_KEY,
        JSON.stringify({ version: RENDER_QUALITY_VERSION, ...this.state }),
      );
    } catch {
      // Rendering remains usable when browser storage is unavailable/full.
    }
  }
}

export const renderQualitySettings = new RenderQualitySettings();
