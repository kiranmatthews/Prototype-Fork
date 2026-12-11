import { releaseImageUrl } from '../releaseImageUrls';
import { trackPresentationImage } from '../presentationLoading';
import { ROO_ATLAS_METRICS } from './atlas-metrics';
import { layoutRooAtlas as layoutWithPairs, rooAtlasGlyphRect } from './atlasLayout';
import type { RooAtlasGlyph, RooAtlasMetrics } from './bake';
import { getLanguage } from '../i18n/locale';
import { loadLocalePage, localePageReady, localeGlyphImage } from './localePaint';
import { individualIndex } from './localeGlyphs';
import type { RooPairSpacing } from './kerning';
export { rooAtlasGlyphRect } from './atlasLayout';
import { getRooAppearance, rooLightPosition, rooLightWeights } from './settings';
import { displayAtlasCap, type RooAtlasCap } from './resolution';

export interface RooAtlasStyle {
  /** Fixed, font-wide cap-band height in output pixels. */
  size: number;
  palette?: 'bonus' | 'counter';
  tracking?: number;
  language?: string;
  /** Override for before/after proofs; omitted uses the saved pair adjustments. */
  pairSpacing?: RooPairSpacing;
  align?: CanvasTextAlign;
  maxWidth?: number;
  alpha?: number;
  /** -1 left, 0 neutral, +1 right. Omit for gentle automatic lighting. */
  lightPosition?: number;
}
type Palette = 'bonus' | 'counter';
export function layoutRooAtlas(metrics:RooAtlasMetrics,raw:string,tracking=0,pairSpacing=getRooAppearance().pairSpacing,language: string=getLanguage()) {
  return layoutWithPairs(metrics,raw,tracking,pairSpacing,language);
}
let images: Record<Palette,HTMLImageElement[]>={bonus:[],counter:[]};
let loading:Promise<void>|null=null;
let cap = displayAtlasCap(), revision = 0;
let degraded = false;
export const ROO_ATLAS_EVENT = 'roo-atlas-resolution-change';

export function rooAtlasDiagnostics() {
  return { cap, revision, ready: rooAtlasPaletteReady('bonus') && rooAtlasPaletteReady('counter'), degraded, decodedBytes: [...new Set(Object.values(images).flat())].reduce((sum, image) => sum + image.naturalWidth * image.naturalHeight * 4, 0) };
}

export const rooAtlasPaletteReady = (palette: Palette): boolean => !!images[palette][0]?.naturalWidth;

async function decodedAtlas(palette: Palette, frame: number, size: RooAtlasCap): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const image = new Image(); image.decoding = 'async';
    const url = atlasUrl(palette, frame, size);
    trackPresentationImage(image, url);
    image.onload = async () => {
      // A load event can precede image decoding on Safari. Do not publish an
      // SVG/Canvas atlas until its pixels can actually be painted.
      try { await image.decode?.(); } catch { /* Loaded pixels remain usable. */ }
      resolve(image.naturalWidth ? image : null);
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

export function loadRooAtlases():Promise<void> {
  if(typeof Image==='undefined')return Promise.resolve();
  if(!loading) loading=(async()=>{
    const requested = displayAtlasCap();
    const next: typeof images = {bonus:[],counter:[]};
    let incomplete = false;
    // Six simultaneous full-size decodes used to add ~190 MiB at startup.
    for (const palette of ['bonus','counter'] as const) {
      let size = requested, neutral = await decodedAtlas(palette, 0, size);
      // A stale/offline cache can contain another resolution. A missing light
      // frame must never throw away the successfully decoded neutral letters.
      for (const fallback of [128,256,512] as const) {
        if (neutral) break;
        if (fallback === requested) continue;
        size = fallback; neutral = await decodedAtlas(palette, 0, size);
      }
      if (!neutral) { incomplete = true; continue; }
      if (size !== requested) incomplete = true;
      next[palette][0] = neutral;
      for (let frame=1;frame<(ROO_ATLAS_METRICS[palette].lightFrames??1);frame++) {
        const light = await decodedAtlas(palette,frame,size);
        if (!light) incomplete = true;
        next[palette][frame] = light ?? neutral;
      }
    }
    degraded = incomplete;
    // Publish once, retaining an existing good palette if an upgrade failed.
    if ((['bonus','counter'] as const).some(p=>next[p][0])) {
      for (const palette of ['bonus','counter'] as const) if (next[palette][0]) images[palette] = next[palette];
      cap=requested;revision++;
      window.dispatchEvent(new Event(ROO_ATLAS_EVENT));
    }
  })();
  return loading;
}

if (typeof window !== 'undefined') {
  window.addEventListener('roo-locale-recovered',()=>{revision++;window.dispatchEvent(new Event(ROO_ATLAS_EVENT));});
  window.addEventListener('online', async () => {
    await loading;
    if(degraded){loading=null;await loadRooAtlases();}
  });
  let resizeTimer: ReturnType<typeof setTimeout>;
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(async()=>{
      await loading;
      if(displayAtlasCap()!==cap){loading=null;await loadRooAtlases();}
    },300);
  });
}
let atlasBase=import.meta.env.BASE_URL;
export function setRooAtlasBase(base:string):void { atlasBase=base; }
function atlasUrl(palette:Palette,frame:number,size:RooAtlasCap){return releaseImageUrl(`${atlasBase}fonts/roo-${palette}-v${ROO_ATLAS_METRICS[palette].version}${frame?'-light'+frame:''}${size===512?'':'-cap'+size}.png`);}
export function rooAtlasUrl(palette:Palette,frame=0){return images[palette][frame]?.src ?? atlasUrl(palette,frame,cap);}
type AtlasLayout = NonNullable<ReturnType<typeof layoutRooAtlas>>;
function missingPages(layout: AtlasLayout): number[] {
  const missing = new Set<number>();
  for (const { glyph } of layout.glyphs) if (glyph.page !== undefined && !localePageReady(glyph.page)) missing.add(glyph.page);
  return [...missing];
}
export async function prepareRooLayout(layout: AtlasLayout): Promise<boolean> {
  return (await Promise.all(missingPages(layout).map(index => loadLocalePage(index, atlasBase)))).every(Boolean);
}

function drawGlyph(ctx: CanvasRenderingContext2D, glyph: RooAtlasGlyph, palette: Palette, frame: number,
  x: number, y: number, width: number, height: number) {
  if (glyph.page !== undefined) {
    const source = localeGlyphImage(glyph, palette, frame);
    ctx.drawImage(source.image, source.x, source.y, source.width, source.height, x, y, width, height);
    return;
  }
  const image = images[palette][frame], metrics = ROO_ATLAS_METRICS[palette];
  const scaleX = image.naturalWidth / metrics.width, scaleY = image.naturalHeight / metrics.height;
  ctx.drawImage(image, glyph.x * scaleX, glyph.y * scaleY, glyph.width * scaleX, glyph.height * scaleY, x, y, width, height);
}

/** Uses the existing Canvas2D/CRT pass: no new WebGL context, mesh, or per-frame bake. */
interface RooTextRaster {
  canvas: HTMLCanvasElement;
  phase: number;
  lights: Array<HTMLCanvasElement | undefined>;
  bytes: number;
}
export class RooAtlasPainter {
  private cache=new Map<string,RooTextRaster>();
  private cacheBytes=0;
  private frameCanvas:HTMLCanvasElement|null=null;
  private revision=-1;
  constructor(){void loadRooAtlases();}
  get ready(){return rooAtlasPaletteReady('bonus')&&rooAtlasPaletteReady('counter');}
  get lightingReady(){return (['bonus','counter'] as const).every(p=>[0,1,2].every(i=>!!images[p][i]));}
  private release(item: RooTextRaster): void {
    item.canvas.width=item.canvas.height=1;
    for (const light of item.lights) if (light) light.width=light.height=1;
  }
  dispose(){for(const item of this.cache.values())this.release(item);this.cache.clear();this.cacheBytes=0;if(this.frameCanvas)this.frameCanvas.width=this.frameCanvas.height=1;this.frameCanvas=null;}

  draw(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,style:RooAtlasStyle):boolean {
    if(this.revision!==revision){this.dispose();this.revision=revision;}
    const palette=style.palette??'counter',image=images[palette][0],metrics=ROO_ATLAS_METRICS[palette];
    if(!image||!Number.isFinite(style.size)||style.size<=0)return false;
    const tracking=(style.tracking??0)/style.size+getRooAppearance().tracking;
    const language=style.language??getLanguage();
    const layout=layoutRooAtlas(metrics,text,tracking,style.pairSpacing,language);
    if(!layout)return false;
    const missing=missingPages(layout);
    if(missing.length){for(const page of missing)void loadLocalePage(page,atlasBase);return false;}
    const size=Math.min(style.size,style.maxWidth&&layout.width>0?style.maxWidth/layout.width:style.size);
    if(size<=0)return true;
    let left=x-layout.min*size;
    if(style.align==='center')left-=layout.width*size/2;
    else if(style.align==='right'||style.align==='end')left-=layout.width*size;
    ctx.save();ctx.globalAlpha*=Math.min(1,Math.max(0,style.alpha??1));ctx.shadowColor='transparent';
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    const phase=this.lightingReady?Math.round((style.lightPosition??rooLightPosition())*256)/256:0;
    const placed=layout.glyphs.map(entry=>({glyph:entry.glyph,rect:rooAtlasGlyphRect(metrics,entry)}));
    if(!this.lightingReady||placed.length===0)for(const {glyph,rect}of placed){
      drawGlyph(ctx,glyph,palette,0,left+rect.x*size,y-size/2+rect.y*size,rect.width*size,rect.height*size);
    }else{
      const minX=Math.min(...placed.map(p=>p.rect.x)),minY=Math.min(...placed.map(p=>p.rect.y));
      const width=(Math.max(...placed.map(p=>p.rect.x+p.rect.width))-minX)*size;
      const height=(Math.max(...placed.map(p=>p.rect.y+p.rect.height))-minY)*size;
      const transform=ctx.getTransform(),ratio=Math.max(1,Math.min(3,Math.hypot(transform.a,transform.b)));
      const key=JSON.stringify([palette,language,text,size,tracking,ratio,layout.glyphs.map(entry=>entry.x)]);let item=this.cache.get(key);
      if(!item){const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(width*ratio));canvas.height=Math.max(1,Math.ceil(height*ratio));item={canvas,phase:NaN,lights:[],bytes:canvas.width*canvas.height*4};this.cache.set(key,item);this.cacheBytes+=item.bytes;}
      if(item.phase!==phase){
        // Keep both intermediate surfaces on one raster backend. Chrome can
        // otherwise change downsampling during GPU/CPU transfers at small rims.
        const mix=item.canvas.getContext('2d',{willReadFrequently:true})!;mix.setTransform(1,0,0,1,0,0);mix.clearRect(0,0,item.canvas.width,item.canvas.height);
        mix.imageSmoothingEnabled=true;mix.imageSmoothingQuality='high';
        const paintedMask = placed.some(({glyph}) => glyph.page !== undefined && individualIndex(glyph.page) >= 0);
        mix.globalCompositeOperation = paintedMask ? 'copy' : 'lighter';
        const budget=cap===512?16*1048576:4*1048576;
        const rasterBytes=item.canvas.width*item.canvas.height*4;
        // Text layout is static while its three authored light images shimmer.
        // Cache those exact rasters once instead of resampling every glyph from
        // the large atlas on each phase. Count all three against the existing
        // budget; oversized text retains the shared-scratch fallback.
        const cacheLights=rasterBytes*4<=budget;
        for(const [frame,weight]of rooLightWeights(phase).entries()){
          const neutralMask = paintedMask && frame === 0;
          if (weight === 0 && !neutralMask) continue;
          if (paintedMask && frame > 0) mix.globalCompositeOperation = 'source-atop';
          mix.globalAlpha = neutralMask ? 1 : weight;
          let light=item.lights[frame];
          if(!light){
            if(cacheLights){
              light=document.createElement('canvas');
              light.width=item.canvas.width;light.height=item.canvas.height;
              item.lights[frame]=light;item.bytes+=rasterBytes;this.cacheBytes+=rasterBytes;
            }else{
              this.frameCanvas??=document.createElement('canvas');
              if(this.frameCanvas.width<item.canvas.width)this.frameCanvas.width=item.canvas.width;
              if(this.frameCanvas.height<item.canvas.height)this.frameCanvas.height=item.canvas.height;
              light=this.frameCanvas;
            }
            const frameCtx=light.getContext('2d',{willReadFrequently:true})!;
            frameCtx.setTransform(1,0,0,1,0,0);frameCtx.clearRect(0,0,item.canvas.width,item.canvas.height);frameCtx.setTransform(ratio,0,0,ratio,0,0);
            frameCtx.imageSmoothingEnabled=true;frameCtx.imageSmoothingQuality='high';frameCtx.globalCompositeOperation='source-over';frameCtx.globalAlpha=1;
            for(const {glyph,rect}of placed)drawGlyph(frameCtx,glyph,palette,frame,(rect.x-minX)*size,(rect.y-minY)*size,rect.width*size,rect.height*size);
            if (paintedMask && frame !== 0) {
              // Keep the painted RGB. The neutral raster supplies edge coverage once,
              // so two rounded half-alpha values cannot thicken a fine stroke.
              const color = frameCtx.getImageData(0, 0, item.canvas.width, item.canvas.height);
              for (let alpha = 3; alpha < color.data.length; alpha += 4) color.data[alpha] = 255;
              frameCtx.putImageData(color, 0, 0);
            }
          }
          mix.drawImage(light,0,0,item.canvas.width,item.canvas.height,0,0,item.canvas.width,item.canvas.height);
        }
        item.phase=phase;
      }
      ctx.drawImage(item.canvas,left+minX*size,y-size/2+minY*size,item.canvas.width/ratio,item.canvas.height/ratio);
      this.cache.delete(key);this.cache.set(key,item);
      const budget=cap===512?16*1048576:4*1048576;
      while(this.cache.size>32||this.cacheBytes>budget){const oldest=this.cache.keys().next().value!;const old=this.cache.get(oldest)!;this.cacheBytes-=old.bytes;this.release(old);this.cache.delete(oldest);}
    }
    ctx.restore();return true;
  }
}
