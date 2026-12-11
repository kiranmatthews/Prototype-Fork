import * as THREE from 'three';
import { ROO_ATLAS_METRICS } from './roo-type/atlas-metrics';
import { layoutRooAtlas, rooAtlasGlyphRect } from './roo-type/atlasLayout';
import { localeLoadingWord } from './roo-type/localeGlyphs';
import { individualArtDirectory } from './roo-type/individualArt';
import { releaseImageUrl } from './releaseImageUrls';

const metrics = ROO_ATLAS_METRICS.counter;
const english = layoutRooAtlas(metrics, 'LOADING', -.065)!;
function capHeight(width: number, height: number, wordWidth = english.width): number {
  return Math.min(height * .18, width * .80 / wordWidth);
}

/** Make one transparent word texture for scripts outside the shipped Roo atlas.
 * This path also runs in the independent OffscreenCanvas loading worker. */
function nativeTitleTexture(text: string): THREE.CanvasTexture {
  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const font = '900 224px system-ui, sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 32;
  canvas.height = 288;
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  const gold = ctx.createLinearGradient(0, 40, 0, 250);
  gold.addColorStop(0, '#fff2ae'); gold.addColorStop(.48, '#ffcc4b'); gold.addColorStop(1, '#ec751a');
  ctx.strokeStyle = '#763407'; ctx.lineWidth = 10; ctx.fillStyle = gold;
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Select the individual word texture or the original v10 atlas for this title. */
export function loadingTitleAtlasUrl(width: number, height: number, text = 'LOADING'): string {
  const word = localeLoadingWord(text);
  if (word) return import.meta.env.BASE_URL + 'fonts/roo-individual/' + word.file;
  const cap = capHeight(width, height);
  const suffix = cap <= 128 ? '-cap128' : cap <= 256 ? '-cap256' : '';
  return releaseImageUrl(`${import.meta.env.BASE_URL}fonts/roo-counter-v${metrics.version}${suffix}.png`);
}

export interface LoadingTitleDiagnostics {
  text: string;
  ready: boolean;
  seconds: number;
  /** Normalized viewport bounds, including this frame's bounce and padding. */
  bounds: { left: number; top: number; right: number; bottom: number };
}

/** One draw with animated atlas glyphs or a native-script word. */
export class LoadingTitle {
  private geometry = new THREE.BufferGeometry();
  private positions: THREE.BufferAttribute;
  private rects: ReturnType<typeof rooAtlasGlyphRect>[];
  private wordWidth: number;
  private centreX: number;
  private centreY: number;
  private material = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);
  private texture: THREE.Texture | null = null;
  private seconds = 0;
  private disposed = false;
  private pending: Promise<void> | null = null;
  private request: AbortController | null = null;
  private url = '';
  private bounds = { left: .5, top: .5, right: .5, bottom: .5 };

  constructor(readonly text = 'LOADING') {
    const word = localeLoadingWord(text);
    const run = layoutRooAtlas(metrics, text, -.065, undefined, word?.language);
    const layout = word || !run?.glyphs.some(entry => entry.glyph.page !== undefined) ? run : null;
    if (layout) {
      this.wordWidth = layout.width;
      this.rects = layout.glyphs.map(entry => rooAtlasGlyphRect(metrics, entry));
      this.centreX = (layout.min + layout.max) / 2;
      const top = Math.min(...layout.glyphs.map(g => g.glyph.inkTop ?? 0));
      const bottom = Math.max(...layout.glyphs.map(g => g.glyph.inkBottom ?? 1));
      this.centreY = (top + bottom) / 2;
    } else {
      this.texture = nativeTitleTexture(text);
      this.material.map = this.texture;
      this.wordWidth = this.texture.image.width / 224;
      const height = this.texture.image.height / 224;
      this.rects = [{ x: 0, y: 0, width: this.wordWidth, height }];
      this.centreX = this.wordWidth / 2;
      this.centreY = height / 2;
    }
    this.positions = new THREE.BufferAttribute(new Float32Array(this.rects.length * 12), 3).setUsage(THREE.DynamicDrawUsage);
    const uv = new Float32Array(this.rects.length * 8), indices: number[] = [];
    for (let i = 0; i < this.rects.length; i++) {
      const glyph = layout?.glyphs[i].glyph;
      const frame = word?.rects[i] ?? (glyph && [glyph.x, glyph.y, glyph.width, glyph.height]);
      const width = word?.width ?? metrics.width, height = word?.height ?? metrics.height;
      const x = frame ? frame[0] / width : 0, y = frame ? 1 - frame[1] / height : 1;
      const w = frame ? frame[2] / width : 1, h = frame ? frame[3] / height : 1;
      uv.set([x, y, x, y - h, x + w, y - h, x + w, y], i * 8);
      const v = i * 4;
      indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
    this.geometry.setAttribute('position', this.positions);
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geometry.setIndex(indices);
    this.mesh.name = 'Roo PNG loading title';
    this.mesh.renderOrder = 10;
    this.mesh.frustumCulled = false;
    this.mesh.visible = !!this.texture;
  }

  get diagnostics(): LoadingTitleDiagnostics {
    return { text: this.text, ready: !!this.texture, seconds: this.seconds, bounds: { ...this.bounds } };
  }

  prepare(url: string): Promise<void> {
    if (this.disposed || this.texture instanceof THREE.CanvasTexture || this.url === url) return this.pending ?? Promise.resolve();
    this.url = url;
    this.pending = this.load(url);
    return this.pending;
  }

  private async load(url: string): Promise<void> {
    this.request?.abort();
    const request = new AbortController();
    this.request = request;
    // Worker animation starts independently. Allow a cold hosted atlas to
    // arrive while it moves, with bounded cancellation for offline fallback.
    const timeout = setTimeout(() => request.abort(), 15000);
    try {
      const file = localeLoadingWord(this.text)?.file;
      if (file) {
        const fonts = new URL('../', new URL(url, globalThis.location.href));
        const directory = await individualArtDirectory(fonts, fetch, {signal:request.signal, priority:'high'});
        url = new URL(file, directory).href;
      }
      let texture: THREE.Texture;
      if (typeof createImageBitmap === 'function') {
        const response = await fetch(url, { signal: request.signal, priority: 'high' });
        if (!response.ok) throw new Error(`Loading atlas HTTP ${response.status}`);
        const image = await createImageBitmap(await response.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none' });
        texture = new THREE.Texture(image);
        texture.flipY = false;
      } else {
        // Older main-thread fallbacks can still display the same PNG artwork.
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.decoding = 'async';
        await new Promise<void>((resolve, reject) => {
          const clean = (): void => { image.onload = image.onerror = null; request.signal.removeEventListener('abort', abort); };
          const abort = (): void => { clean(); image.src = ''; reject(new Error('Loading atlas cancelled')); };
          request.signal.addEventListener('abort', abort, { once: true });
          image.onload = () => { clean(); resolve(); };
          image.onerror = () => { clean(); reject(new Error('Loading atlas unavailable')); };
          image.src = url;
        });
        texture = new THREE.Texture(image);
      }
      if (this.disposed || this.request !== request || request.signal.aborted) { this.releaseTexture(texture); return; }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      if (this.texture) this.releaseTexture(this.texture);
      this.texture = texture;
      this.material.map = texture;
      this.material.needsUpdate = true;
      this.mesh.visible = true;
    } catch {
      // Offline/missing art must not hold up the existing loading readiness gate.
      // Retain a successfully loaded resolution when an upgrade fails.
    } finally {
      clearTimeout(timeout);
      if (this.request === request) this.request = null;
    }
  }

  update(dt: number, width: number, height: number, viewHeight: number): void {
    this.seconds += Math.max(0, Math.min(.1, dt));
    const cap = capHeight(width, height, this.wordWidth), scale = cap / height * viewHeight;
    const aspect = width / height;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (let i = 0; i < this.rects.length; i++) {
      const rect = this.rects[i];
      const phase = ((this.seconds - i * .095) % 2.8 + 2.8) % 2.8;
      let lift = 0, stretch = 1, tilt = 0;
      if (phase < .12) stretch -= .06 * Math.sin(Math.PI * phase / .12);
      else if (phase < .72) {
        const t = (phase - .12) / .60;
        lift = .17 * Math.sin(Math.PI * t);
        stretch += .055 * Math.sin(2 * Math.PI * t);
        tilt = .025 * Math.sin(2 * Math.PI * t);
      } else if (phase < .90) stretch -= .04 * Math.sin(Math.PI * (phase - .72) / .18);
      const squash = 1 / Math.sqrt(stretch);
      const pivotX = rect.x + rect.width / 2, pivotY = rect.y + rect.height;
      const cos = Math.cos(tilt), sin = Math.sin(tilt);
      for (let corner = 0; corner < 4; corner++) {
        const x = ((corner >= 2 ? rect.width : 0) - rect.width / 2) * squash;
        const y = (corner === 0 || corner === 3 ? rect.height : 0) * stretch;
        const px = (pivotX - this.centreX + x * cos - y * sin) * scale;
        const py = (this.centreY - pivotY + lift + x * sin + y * cos) * scale;
        this.positions.setXYZ(i * 4 + corner, px, py, 1);
        const nx = .5 + px / (viewHeight * aspect), ny = .5 - py / viewHeight;
        left = Math.min(left, nx); right = Math.max(right, nx);
        top = Math.min(top, ny); bottom = Math.max(bottom, ny);
      }
    }
    this.positions.needsUpdate = true;
    Object.assign(this.bounds, { left, top, right, bottom });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.request?.abort(); this.request = null;
    this.mesh.removeFromParent();
    this.geometry.dispose(); this.material.dispose();
    if (this.texture) this.releaseTexture(this.texture);
    this.texture = null;
  }

  private releaseTexture(texture: THREE.Texture): void {
    texture.dispose();
    (texture.image as ImageBitmap)?.close?.();
  }
}
