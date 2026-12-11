import type { RooAtlasGlyph, RooAtlasMetrics } from './bake';
import type { RooPairSpacing } from './kerning';
import { ROO_PAIR_SPACING_DEFAULTS } from './kerning-defaults';
import { localeGlyph, rooDisplayText } from './localeGlyphs';

interface PlacedGlyph {
  char: string; glyph: RooAtlasGlyph; x: number; y: number; sx: number; sy: number;
}

/** Coordinates use the same cap band for the original and regional artwork. */
export function layoutRooAtlas(metrics: RooAtlasMetrics, raw: string, tracking = 0,
  pairSpacing: RooPairSpacing = ROO_PAIR_SPACING_DEFAULTS, language = 'en') {
  const text = rooDisplayText(raw), glyphs: PlacedGlyph[] = [];
  const optical = metrics.layouts?.[text];
  let min = Infinity, max = -Infinity;
  if (optical) {
    let shift = 0;
    for (const [i, entry] of optical.glyphs.entries()) {
      const glyph = metrics.glyphs[entry.char];
      if (!glyph) return null;
      if (i) shift += pairSpacing[text.slice(i - 1, i + 1)] ?? 0;
      const sx = entry.width / (glyph.inkRight - glyph.inkLeft);
      const sy = entry.height / ((glyph.inkBottom ?? 1) - (glyph.inkTop ?? 0));
      const left = entry.x + i * tracking + shift;
      min = Math.min(min, left); max = Math.max(max, left + entry.width);
      glyphs.push({ char: entry.char, glyph, x: left - glyph.inkLeft * sx, y: entry.y - (glyph.inkTop ?? 0) * sy, sx, sy });
    }
  } else {
    const chars = [...text];
    let pen = 0;
    for (const [i, char] of chars.entries()) {
      const glyph = metrics.glyphs[char] ?? localeGlyph(char, language);
      if (!glyph) return null;
      if (glyph.width) {
        glyphs.push({ char, glyph, x: pen, y: 0, sx: 1, sy: 1 });
        min = Math.min(min, pen + glyph.inkLeft); max = Math.max(max, pen + glyph.inkRight);
      }
      const pair = char + (chars[i + 1] ?? '');
      pen += glyph.advance + (metrics.kern[pair] ?? 0) + (pairSpacing[pair] ?? 0) + tracking;
    }
  }
  if (!Number.isFinite(min)) min = max = 0;
  return { glyphs, min, max, width: max - min };
}

export function rooAtlasGlyphRect(metrics: RooAtlasMetrics, entry: PlacedGlyph) {
  const g = entry.glyph, cap = g.capPixels ?? metrics.capPixels;
  return { x: entry.x + g.left * entry.sx, y: entry.y + g.top * entry.sy,
    width: g.width / cap * entry.sx, height: g.height / cap * entry.sy };
}
