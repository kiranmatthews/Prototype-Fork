import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'vite';
const root = new URL('../', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const metrics = await json('public/fonts/roo-locales/metrics.json');
assert.deepEqual(await json('src/roo-type/locale-metrics.json'), metrics, 'runtime and portable metrics must agree');
const core = await json('public/fonts/roo-counter-v10.json');
const dialogue = await json('public/characters/storm-head/dialogue.json');
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
try {
  const { layoutRooAtlas, rooAtlasGlyphRect } = await server.ssrLoadModule('/src/roo-type/atlasLayout.ts');
  const { localeLoadingWord, rooDisplayText, individualIndex } = await server.ssrLoadModule('/src/roo-type/localeGlyphs.ts');
  const { LoadingTitle, loadingTitleAtlasUrl } = await server.ssrLoadModule('/src/loadingTitle.ts');
  const make = (text, language) => layoutRooAtlas(core, text, 0, {}, language);
  const codes = ['fr', 'de', 'es', 'pt-BR', 'ja', 'zh-Hans'];
  let lines = 0;
  for (const code of codes) {
    const catalog = await json('src/i18n/messages/' + code + '.json');
    const strings = [...Object.values(catalog), ...dialogue.subtitles.map(cue => cue.translations[code])];
    for (const text of strings) for (const line of text.split(/\r?\n/)) {
      const run = make(line, code);
      assert.ok(run, code + ' missing glyph in ' + line);
      if (metrics.pages.length === 0 || ['fr','de','es','pt-BR'].includes(code)) {
        assert.ok(run.glyphs.every(({glyph}) => glyph.page === undefined || individualIndex(glyph.page) >= 0),
          code + ' needs an individual painting for ' + line);
      }
      for (const entry of run.glyphs) assert.ok(Object.values(rooAtlasGlyphRect(core, entry)).every(Number.isFinite));
      lines++;
    }
    const word = rooDisplayText(catalog.LOADING);
    const run = make(word, code);
    if (run.glyphs.some(entry => entry.glyph.page !== undefined)) {
      assert.equal(localeLoadingWord(word)?.language, code);
      const wordTexture = localeLoadingWord(word).file;
      assert.ok(loadingTitleAtlasUrl(1920, 1080, word).endsWith('roo-individual/' + wordTexture));
      const title = new LoadingTitle(word);
      assert.equal(title.mesh.geometry.getAttribute('position').count, run.glyphs.length * 4);
      title.dispose();
    }
  }
  assert.deepEqual(make('E\u0301', 'fr'), make('É', 'fr'));
  const painted = (await json('src/roo-type/individual-metrics.json')).glyphs;
  const paintedKeys = Object.keys(painted);
  if (painted['jp/「'] && painted['jp/」']) {
    const opening = make('「', 'ja').glyphs[0].glyph;
    const closing = make('」', 'ja').glyphs[0].glyph;
    assert.ok(opening.inkLeft > closing.inkLeft + .35 && opening.inkTop < closing.inkTop - .2,
      'Japanese quotation marks occupy opposite corners of their cells');
    assert.equal(opening.advance, closing.advance);
    assert.ok(Math.abs(opening.advance - 1.02) < .005);
  }
  for (const [smallChar, fullChar] of ['っつ','ッツ','ぁあ','ぃい','ぅう','ぇえ','ぉお',
    'ァア','ィイ','ゥウ','ェエ','ォオ','ゃや','ゅゆ','ょよ','ャヤ','ュユ','ョヨ']) {
    if (!painted['jp/' + smallChar] || !painted['jp/' + fullChar]) continue;
    const small = make(smallChar, 'ja').glyphs[0].glyph;
    const full = make(fullChar, 'ja').glyphs[0].glyph;
    assert.ok(small.height < full.height && small.inkTop > full.inkTop, smallChar + ' sits lower than ' + fullChar);
    assert.equal(small.advance, full.advance, smallChar + ' keeps a full character advance');
  }
  const supplied = new Set([...Object.keys(metrics.glyphs), ...Object.keys(painted)]);
  for (const [superscript, digit] of [['²','2'],['³','3']]) {
    if (!painted['common/' + superscript]) continue;
    const raised = make(superscript, 'fr').glyphs[0].glyph;
    const normal = make(digit, 'fr').glyphs[0].glyph;
    assert.ok(raised.inkBottom < normal.inkBottom - .2 && raised.advance < normal.advance, superscript + ' is raised and compact');
  }
  for (const [key, entry] of Object.entries(painted)) {
    const [region, char] = key.split('/');
    const drawn = make(char, region === 'sc' ? 'zh-Hans' : 'ja').glyphs[0].glyph;
    assert.equal(drawn.capPixels, 512, key);
    assert.equal(paintedKeys[individualIndex(drawn.page)], key, 'regional master for ' + key);
    assert.equal(drawn.width, entry[1], key);
    if (/^[！－＋？，：／（）～]$/u.test(char)) {
      assert.ok(Math.abs(drawn.advance - 1.02) < .005, key + ' keeps its fullwidth advance');
    }
    const other = region === 'sc' ? 'jp' : 'sc';
    if (region !== 'common' && !supplied.has(other + '/' + char)) {
      assert.equal(make(char, other === 'sc' ? 'zh-Hans' : 'ja').glyphs[0].glyph, drawn, 'language picker ' + key);
    }
  }
  assert.ok(make('日　語','ja').width > make('日語','ja').width + 1);
  assert.ok(make('«\u202fÉ\u202f»','fr').width < make('« É »','fr').width);
  for (const text of ['ÑÇŒÆÄẞÃÕ', '¿¡«»…—×', '한국어', '日本語', '简体中文']) assert.ok(make(text, 'en'), text);
  let alternates = 0;
  for (const [key, [page,x,y,w,h]] of Object.entries(metrics.glyphs)) {
    const [, pw, ph] = metrics.pages[page];
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= pw && y+h <= ph, key);
  }
  for (const key of supplied) {
    const [region,char] = key.split('/');
    if (region==='jp' && supplied.has('sc/'+char)) {
      assert.notEqual(make(char, 'ja').glyphs[0].glyph, make(char, 'zh-Hans').glyphs[0].glyph);
      alternates++;
    }
  }
  for (const [file] of metrics.pages) for (const asset of [file, file.replace('glyphs-', 'lights-').replace('.avif', '.webp')]) {
    assert.ok((await stat(new URL('public/fonts/roo-locales/'+asset, root))).size > 0);
  }
  assert.ok(alternates > 0);
  console.log('PASS', lines, 'localized lines,', Object.keys(painted).length, 'individual glyphs,', alternates, 'regional pairs, NFC and loading geometry');
} finally { await server.close(); }
