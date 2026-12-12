import type { RooAtlasGlyph } from './bake';
import { individualFrame } from './individualArt';

export { individualReady as localePageReady, loadIndividual as loadLocalePage } from './individualArt';
type Palette = 'counter' | 'bonus';

export function localeGlyphImage(g: RooAtlasGlyph, palette: Palette, frame: number) {
  const {canvas} = individualFrame(g.page!, palette, frame);
  return {image: canvas, x: 0, y: 0, width: canvas.width, height: canvas.height};
}

export function localeGlyphSvg(g: RooAtlasGlyph, palette: Palette, frame: number) {
  const tile = individualFrame(g.page!, palette, frame);
  tile.href ??= tile.canvas.toDataURL();
  const {width, height} = tile.canvas;
  return {href: tile.href, x: 0, y: 0, width, height, cropWidth: width, cropHeight: height};
}
