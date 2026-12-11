import data from './locale-metrics.json';
import { individualRecords, individualCap } from './individualArt';
import type { RooAtlasGlyph } from './bake';

export const localePages = data.pages as [string, number, number][];
const painted = new Map<string, RooAtlasGlyph>();
for (const [index, [key, [,width,height,left,top,advance]]] of individualRecords.entries()) {
  painted.set(key, {page: localePages.length + index, capPixels: individualCap, x:0, y:0, width, height,
    left, top, advance, inkLeft:left, inkRight:left+width/individualCap, inkTop:top, inkBottom:top+height/individualCap});
}
export const individualIndex = (page: number) => page - localePages.length;
const records: Record<string, number[]> = data.glyphs;
const glyphs = new Map<string, RooAtlasGlyph>();
export const localeCharacters = () => [...new Set([...Object.keys(records), ...painted.keys()].map(key => key.slice(key.indexOf('/') + 1)))];

const space = (advance: number): RooAtlasGlyph => ({x:0,y:0,width:0,height:0,left:0,top:0,inkLeft:0,inkRight:0,advance});
const scriptSpaces: Record<string, RooAtlasGlyph> = {'\u3000':space(1.02),'\u202f':space(.2)};

/** Unicode alone cannot distinguish the JP and SC forms of a shared Han character. */
export function localeGlyph(char: string, language: string): RooAtlasGlyph | undefined {
  if (scriptSpaces[char]) return scriptSpaces[char];
  const first = language.startsWith('zh') ? 'sc' : 'jp';
  const regional = painted.get(first + '/' + char) ?? painted.get('common/' + char);
  if (regional) return regional;
  for (const region of ['common', first, first === 'jp' ? 'sc' : 'jp']) {
    const key = region + '/' + char;
    const drawing = painted.get(key);
    if (drawing) return drawing;
    const record = records[key];
    if (!record) continue;
    let glyph = glyphs.get(key);
    if (!glyph) {
      const [page, x, y, width, height, bearingX, bearingY, step] = record;
      const left = bearingX / 1000, top = bearingY / 1000;
      glyph = { page, capPixels: data.cap, x, y, width, height, left, top,
        advance: step / 1000, inkLeft: left, inkRight: left + width / data.cap,
        inkTop: top, inkBottom: top + height / data.cap };
      glyphs.set(key, glyph);
    }
    return glyph;
  }
}
export const rooDisplayText = (raw: string) => raw.normalize('NFC').toUpperCase().replace(/\u00a0/g, ' ');

interface LoadingWords {
  width: number; height: number;
  words: Record<string, { language: string; rects: number[][] }>;
}
export function localeLoadingWord(text: string) {
  const sheet = (data as typeof data & { loading?: LoadingWords }).loading;
  const word = sheet?.words[rooDisplayText(text)];
  return sheet && word ? { ...word, width: sheet.width, height: sheet.height } : undefined;
}
