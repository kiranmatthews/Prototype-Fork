import metrics from './individual-metrics.json';
import { displayAtlasCap, type RooAtlasCap } from './resolution';

export type IndividualRecord = [string, number, number, number, number, number, number, string];
export const individualRecords = Object.entries(metrics.glyphs) as Array<[string, IndividualRecord]>;
export const individualCap = metrics.cap;

export async function fontArtSources(fonts: URL, fetcher: typeof fetch = fetch, options?: RequestInit) {
  const descriptor = new URL('roo-locales/individual-source.json', fonts);
  const response = await fetcher(descriptor, options);
  if (!response.ok) throw Error('Individual font source unavailable');
  const { base, pages = './' } = await response.json() as {base: string; pages?: string};
  return {paintings: new URL(base, descriptor), pages: new URL(pages, descriptor)};
}

interface Tile { canvas: HTMLCanvasElement; href?: string }
interface Painting {
  image?: HTMLImageElement;
  cap: RooAtlasCap;
  used: number;
  bytes: number;
  frames: Map<number, Tile>;
}
const paintings = new Map<number, Painting>();
const directories = new Map<string, ReturnType<typeof fontArtSources>>();
const requests = new Map<string, Promise<boolean>>();
const failures = new Map<number, string>();
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let retryDelay = 3000;

function scheduleRetry() {
  if (retryTimer === undefined && failures.size && navigator.onLine) retryTimer = setTimeout(retryPaintings, retryDelay);
}

async function retryPaintings() {
  clearTimeout(retryTimer);
  retryTimer = undefined;
  if (!navigator.onLine || !failures.size) return;
  const retry = [...failures];
  failures.clear();
  retryDelay = Math.min(60000, retryDelay * 2);
  const loaded = await Promise.all(retry.map(([index, base]) => loadIndividual(index, base)));
  if (loaded.some(Boolean)) window.dispatchEvent(new Event('roo-locale-recovered'));
  if (!failures.size) retryDelay = 3000;
  scheduleRetry();
}

export function gameFontArtSources(base: string) {
  const fonts = new URL('fonts/', new URL(base, document.baseURI));
  let directory = directories.get(fonts.href);
  if (!directory) {
    directory = fontArtSources(fonts).catch(error => { directories.delete(fonts.href); throw error; });
    directories.set(fonts.href, directory);
  }
  return directory;
}

export function individualReady(index: number): boolean {
  const art = paintings.get(index);
  if (!art || art.cap < displayAtlasCap()) return false;
  art.used = performance.now();
  return true;
}

function releaseIdlePaintings() {
  let bytes = 0;
  for (const item of paintings.values()) bytes += item.bytes;
  if (bytes <= 96*1024*1024) return;
  const cutoff = performance.now() - 10000;
  for (const [id, item] of [...paintings].sort((a, b) => a[1].used - b[1].used)) {
    if (item.used >= cutoff || bytes <= 96*1024*1024) break;
    paintings.delete(id);
    bytes -= item.bytes;
  }
}

export function loadIndividual(index: number, base: string): Promise<boolean> {
  if (individualReady(index)) return Promise.resolve(true);
  const cap = displayAtlasCap(), key = index + '/' + cap;
  const pending = requests.get(key);
  if (pending) return pending;
  if (failures.has(index)) return Promise.resolve(false);
  const request = (async () => {
    try {
      const name = individualRecords[index][1][0];
      const url = new URL(cap === individualCap ? name : name.replace('.webp', '-cap' + cap + '.webp'), (await gameFontArtSources(base)).paintings);
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.decoding = 'async';
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(Error('Individual font image unavailable'));
        image.src = url.href;
      });
      try { await image.decode?.(); } catch { /* A completed load still has drawable pixels on Safari. */ }
      if (!image.naturalWidth || image.naturalWidth % 3 || image.naturalHeight % 2) throw Error('Incomplete painted font strip');
      if ((paintings.get(index)?.cap ?? 0) <= cap) {
        paintings.set(index, {image, cap, used:performance.now(), bytes:image.naturalWidth*image.naturalHeight*4, frames:new Map()});
      }
      failures.delete(index);
      releaseIdlePaintings();
      return true;
    } catch {
      failures.set(index, base);
      scheduleRetry();
      return false;
    } finally { requests.delete(key); }
  })();
  requests.set(key, request);
  return request;
}

if (typeof window !== 'undefined') window.addEventListener('online', retryPaintings);

export function individualFrame(index: number, palette: 'counter' | 'bonus', frame: number): Tile {
  const painting = paintings.get(index)!;
  painting.used = performance.now();
  const slot = frame + (palette === 'bonus' ? 3 : 0);
  const cached = painting.frames.get(slot);
  if (cached) return cached;
  const image = painting.image!, strideX = image.naturalWidth / 3, strideY = image.naturalHeight / 2;
  const gutter = metrics.gutter;
  const canvas = document.createElement('canvas');
  canvas.width = strideX - 2*gutter;
  canvas.height = strideY - 2*gutter;
  // An exact one-to-one crop gives every glisten the same sampling origin at every display size.
  const ctx = canvas.getContext('2d', {willReadFrequently:true})!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, frame*strideX+gutter, (palette === 'bonus' ? strideY : 0)+gutter,
    canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  const tile = {canvas};
  painting.frames.set(slot, tile);
  painting.bytes += canvas.width * canvas.height * 4;
  if (painting.frames.size === 6) {
    painting.bytes -= image.naturalWidth * image.naturalHeight * 4;
    painting.image = undefined;
  }
  releaseIdlePaintings();
  return tile;
}
