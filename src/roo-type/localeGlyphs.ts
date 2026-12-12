import individualData from './individual-metrics.json';
import { individualRecords, individualCap } from './individualArt';
import type { RooAtlasGlyph } from './bake';

const painted = new Map<string, RooAtlasGlyph>();
for (const [index, [key, [,width,height,left,top,advance]]] of individualRecords.entries()) {
  painted.set(key, {page: index, capPixels: individualCap, x:0, y:0, width, height,
    left, top, advance, inkLeft:left, inkRight:left+width/individualCap, inkTop:top, inkBottom:top+height/individualCap});
}
export const individualIndex = (page: number) => Number.isInteger(page) && page >= 0 && page < individualRecords.length ? page : -1;
export const localeCharacters = () => [...new Set([...painted.keys()].map(key => key.slice(key.indexOf('/') + 1)))];

const space = (advance: number): RooAtlasGlyph => ({x:0,y:0,width:0,height:0,left:0,top:0,inkLeft:0,inkRight:0,advance});
const scriptSpaces: Record<string, RooAtlasGlyph> = {'\u3000':space(1.02),'\u202f':space(.2)};

/** Unicode alone cannot distinguish the JP and SC forms of a shared Han character. */
export function localeGlyph(char: string, language: string): RooAtlasGlyph | undefined {
  if (scriptSpaces[char]) return scriptSpaces[char];
  const first = language.startsWith('zh') ? 'sc' : 'jp';
  return painted.get(first + '/' + char)
    ?? painted.get('common/' + char)
    ?? painted.get((first === 'jp' ? 'sc/' : 'jp/') + char);
}
export const rooDisplayText = (raw: string) => raw.normalize('NFC').toUpperCase().replace(/\u00a0/g, ' ');

interface LoadingWord {
  language: string; width: number; height: number; rects: number[][]; file: string;
}
const loadingWords: Record<string, LoadingWord> = individualData.loadingWords;
export function localeLoadingWord(text: string): LoadingWord | undefined {
  return loadingWords[rooDisplayText(text)];
}
