import type { RooAtlasGlyph } from './bake';
import { gameFontArtSources, individualFrame, individualReady, loadIndividual } from './individualArt';
import { localePages, individualIndex } from './localeGlyphs';
import { goldToBonusUncompressed } from './bonusGrade';

type Palette = 'counter' | 'bonus';
interface Page { neutral: HTMLImageElement; light: HTMLImageElement | null }
interface Tile { canvas: HTMLCanvasElement; href?: string }
const pages = new Map<number, Page>();
const pending = new Map<number, Promise<boolean>>();
const failures = new Map<number, string>();
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let retryDelay = 3000;
const tiles = new Map<string, Tile>();
let tileBytes = 0;
const tileBudget = 32 * 1024 * 1024;

function decoded(url: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = async () => {
      try { await image.decode(); } catch { /* A completed load can still be drawn. */ }
      resolve(image.naturalWidth ? image : null);
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

export const localePageReady = (index: number) => individualIndex(index) >= 0 ? individualReady(individualIndex(index)) : pages.has(index);
export function loadLocalePage(index: number, base: string): Promise<boolean> {
  const native = individualIndex(index);
  if (native >= 0) return loadIndividual(native, base);
  let request = pending.get(index);
  if (!request) {
    const file = localePages[index][0];
    const lights = file.replace('glyphs-', 'lights-').replace(/\.[^.]+$/, '.webp');
    request = gameFontArtSources(base).then(async source => {
      const [neutral, light] = await Promise.all([
        pages.get(index)?.neutral ?? decoded(new URL(file, source.pages).href),
        decoded(new URL(lights, source.pages).href),
      ]);
      if (!neutral) return false;
      pages.set(index, {neutral, light});
      return true;
    }).catch(() => false).then(ready => {
      if (!pages.get(index)?.light) {
        failures.set(index, base);
        scheduleRetry();
      }
      return ready;
    });
    pending.set(index, request);
  }
  return request;
}

function scheduleRetry() {
  if (retryTimer === undefined && failures.size && navigator.onLine) retryTimer = setTimeout(retryPages, retryDelay);
}

async function retryPages() {
  clearTimeout(retryTimer);
  retryTimer = undefined;
  if (!navigator.onLine || !failures.size) return;
  const retry = [...failures];
  failures.clear();
  retryDelay = Math.min(60000, retryDelay * 2);
  const recovered = await Promise.all(retry.map(async ([index, base]) => {
    const before = pages.get(index);
    pending.delete(index);
    await loadLocalePage(index, base);
    const after = pages.get(index);
    return after && (!before || (!before.light && after.light));
  }));
  if (recovered.some(Boolean)) window.dispatchEvent(new Event('roo-locale-recovered'));
  if (!failures.size) retryDelay = 3000;
  scheduleRetry();
}

if (typeof window !== 'undefined') window.addEventListener('online', retryPages);

function tileFor(g: RooAtlasGlyph, palette: Palette, frame: number): Tile {
  const native = individualIndex(g.page!);
  if (native >= 0) return individualFrame(native, palette, frame);
  const page = pages.get(g.page!)!;
  if (!page.light) frame = 0;
  const key = [g.page, g.x, g.y, palette, frame].join('/');
  const hit = tiles.get(key);
  if (hit) { tiles.delete(key); tiles.set(key, hit); return hit; }
  let canvas = document.createElement('canvas');
  canvas.width = g.width; canvas.height = g.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(page.neutral, g.x, g.y, g.width, g.height, 0, 0, g.width, g.height);
  if (frame && page.light) {
    const pixels = ctx.getImageData(0, 0, g.width, g.height);
    const scaleX = page.light.naturalWidth / page.neutral.naturalWidth;
    const scaleY = page.light.naturalHeight / page.neutral.naturalHeight;
    ctx.drawImage(page.light, g.x * scaleX, g.y * scaleY, g.width * scaleX, g.height * scaleY, 0, 0, g.width, g.height);
    const mask = ctx.getImageData(0, 0, g.width, g.height).data;
    for (let p = 0; p < pixels.data.length; p += 4) {
      if (!pixels.data[p + 3]) continue;
      const gain = mask[p + frame - 1] / 255;
      for (let c = p; c < p + 3; c++) pixels.data[c] += (255 - pixels.data[c]) * gain;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  if (palette === 'bonus') canvas = goldToBonusUncompressed(canvas);
  const tile: Tile = { canvas };
  tiles.set(key, tile); tileBytes += canvas.width * canvas.height * 4;
  while (tileBytes > tileBudget && tiles.size > 1) {
    const oldest = tiles.keys().next().value!, previous = tiles.get(oldest)!.canvas;
    tiles.delete(oldest); tileBytes -= previous.width * previous.height * 4;
  }
  return tile;
}

export function localeGlyphImage(g: RooAtlasGlyph, palette: Palette, frame: number) {
  const canvas = tileFor(g, palette, frame).canvas;
  return {image:canvas, x:0, y:0, width:canvas.width, height:canvas.height};
}

export function localeGlyphSvg(g: RooAtlasGlyph, palette: Palette, frame: number) {
  const tile = tileFor(g, palette, frame);
  tile.href ??= tile.canvas.toDataURL();
  const {width,height} = tile.canvas;
  return {href:tile.href, x:0, y:0, width, height, cropWidth:width, cropHeight:height};
}
