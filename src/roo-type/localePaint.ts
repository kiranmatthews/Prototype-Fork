import type { RooAtlasGlyph } from './bake';
import { individualFrame, individualReady, loadIndividual } from './individualArt';
import { localePages, individualIndex } from './localeGlyphs';
import { goldToBonusUncompressed } from './bonusGrade';

type Palette = 'counter' | 'bonus';
interface Page { neutral: HTMLImageElement; light: HTMLImageElement | null }
interface Tile { canvas: HTMLCanvasElement; href?: string }
const pages = new Map<number, Page>();
const pending = new Map<number, Promise<boolean>>();
const roots = new Map<number, string>();
const tiles = new Map<string, Tile>();
let tileBytes = 0;
const tileBudget = 32 * 1024 * 1024;

function decoded(url: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const image = new Image();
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
    roots.set(index, base);
    const file = localePages[index][0], root = base + 'fonts/roo-locales/';
    request = Promise.all([decoded(root + file), decoded(root + file.replace('glyphs-', 'lights-').replace(/\.[^.]+$/, '.webp'))])
      .then(([neutral, light]) => {
        if (!neutral) return false;
        pages.set(index, { neutral, light });
        return true;
      });
    pending.set(index, request);
  }
  return request;
}

if (typeof window !== 'undefined') window.addEventListener('online', async () => {
  const retry = [...pending.keys()].filter(index => !pages.get(index)?.light);
  for (const index of retry) pending.delete(index);
  if ((await Promise.all(retry.map(index => loadLocalePage(index, roots.get(index)!)))).some(Boolean)) {
    window.dispatchEvent(new Event('roo-locale-recovered'));
  }
});

function tileFor(g: RooAtlasGlyph, palette: Palette, frame: number): Tile {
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
  const native = individualIndex(g.page!);
  if (native >= 0) return individualFrame(native, palette, frame);
  // Chrome uses a different downsampling kernel for a large decoded image and a small canvas.
  // Rasterize all three states from the same sized tile so a glint cannot move a stroke edge.
  return { image: tileFor(g, palette, frame).canvas, x: 0, y: 0, width: g.width, height: g.height };
}

export function localeGlyphSvg(g: RooAtlasGlyph, palette: Palette, frame: number) {
  const native = individualIndex(g.page!);
  if (native >= 0) {
    const {image,x,y,width,height} = individualFrame(native, palette, frame);
    return {href:image.src, x, y, width:image.naturalWidth, height:image.naturalHeight, cropWidth:width, cropHeight:height};
  }
  const tile = tileFor(g, palette, frame);
  tile.href ??= tile.canvas.toDataURL();
  return { href: tile.href, x: 0, y: 0, width: g.width, height: g.height, cropWidth:g.width, cropHeight:g.height };
}
